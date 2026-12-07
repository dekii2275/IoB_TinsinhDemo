"""Run the five experiments. All displayed numbers originate here."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import csv
import gc
import hashlib
import json
import platform
import statistics
import time
import tracemalloc
from datetime import datetime, timezone
import networkx as nx
import numpy as np
from genome_demo.assembly import (
    simulate_reads, build_overlap, assemble_overlap, build_debruijn,
    assemble_debruijn, clean_graph, graph_stats,
    kmer_histogram, abundance_threshold, filter_abundance,
)
from genome_demo.evaluation import evaluate

OUT = ROOT / "results"


def save_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def measured(reads, algorithm, k=31, repeats=3):
    build, assemble = ((build_overlap, assemble_overlap) if algorithm == "overlap"
                       else (build_debruijn, assemble_debruijn))
    times = []
    for _ in range(repeats):
        gc.collect()
        start = time.perf_counter()
        graph = build(reads, k)
        contigs = assemble(graph)
        times.append((time.perf_counter()-start)*1000)
        del graph, contigs
    # Memory is measured in a SEPARATE pass so tracing does not bias runtimes.
    gc.collect()
    tracemalloc.start()
    graph = build(reads, k)
    contigs = assemble(graph)
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    return graph, contigs, {"runtime_ms": statistics.median(times),
                            "runtime_samples_ms": times,
                            "peak_python_mib": peak/1024**2}


def export_graph(graph, name, limit=100):
    """Connected breadth-first view of real edges, never a synthetic big graph."""
    selected, visited = [], set()
    for root in sorted(graph, key=str):
        if root in visited:
            continue
        queue = [root]
        visited.add(root)
        while queue and len(selected) < limit:
            node = queue.pop(0)
            selected.append(node)
            for other in sorted(set(graph.successors(node)) | set(graph.predecessors(node)), key=str):
                if other not in visited:
                    visited.add(other)
                    queue.append(other)
        if len(selected) >= limit:
            break
    subgraph = graph.subgraph(selected)
    if not selected:
        positions = {}
    else:
        positions = nx.spring_layout(subgraph, seed=42, iterations=100)
    indices = {node: i for i, node in enumerate(selected)}
    payload = {"name": name, "full": graph_stats(graph),
               "sample_nodes": len(selected), "sample_edges": subgraph.number_of_edges(),
               "nodes": [{"id": indices[n], "label": str(n),
                          "x": float(positions[n][0]), "y": float(positions[n][1]),
                          "branch": graph.in_degree(n)>1 or graph.out_degree(n)>1}
                         for n in selected],
               "edges": [{"source": indices[u], "target": indices[v],
                          "weight": d.get("weight", d.get("overlap", 1))}
                         for u, v, d in subgraph.edges(data=True)]}
    save_json(OUT / "graphs" / f"{name}.json", payload)


def fasta(path, contigs):
    with path.open("w", encoding="utf-8") as handle:
        for i, contig in enumerate(contigs):
            handle.write(f">contig_{i+1} length={len(contig.sequence)} circular={contig.circular}\n")
            handle.write("\n".join(contig.sequence[j:j+80] for j in range(0,len(contig.sequence),80))+"\n")


def cleaning_experiment(graph, reference, error):
    """Tip/bubble pruning alone, then k-mer abundance filtering followed by pruning."""
    cleaned,changes = clean_graph(graph)
    histogram = kmer_histogram(graph)
    threshold = abundance_threshold(histogram)
    filtered = filter_abundance(graph,threshold)
    final,final_changes = clean_graph(filtered)
    final_contigs = assemble_debruijn(final)
    after_contigs = assemble_debruijn(cleaned)
    result = {"error":error, "parameters":{"max_length":62,"max_support":3},
              "before":{**graph_stats(graph), **evaluate(assemble_debruijn(graph),reference)},
              "after":{**graph_stats(cleaned), **evaluate(after_contigs,reference)},**changes,
              "abundance":{"histogram":{str(c):n for c,n in sorted(histogram.items())},
                           "threshold":threshold,
                           "rule":"first local minimum of the k-mer count histogram after count 1",
                           "removed_kmers":sum(n for c,n in histogram.items() if c < threshold),
                           "filtered":{**graph_stats(filtered), **evaluate(assemble_debruijn(filtered),reference)},
                           "final":{**graph_stats(final), **evaluate(final_contigs,reference)},
                           "final_tips_removed":final_changes["tips_removed"],
                           "final_bubbles_removed":final_changes["bubbles_removed"]}}
    export_graph(cleaned,"cleaned")
    export_graph(final,"filtered")
    fasta(OUT/"cleaned_contigs.fasta",after_contigs)
    fasta(OUT/"filtered_contigs.fasta",final_contigs)
    save_json(OUT/"cleaning_records.json",changes)
    return result


def refresh_cleaning():
    """Refresh pruning results without remeasuring timings under render load."""
    data = json.loads((OUT/"experiments.json").read_text(encoding="utf-8"))
    reference = "".join(l.strip() for l in (ROOT/"data"/"NC_001422.1.fasta").read_text().splitlines() if not l.startswith(">"))
    noisy,_ = simulate_reads(reference,error=.01)
    data["cleaning"] = cleaning_experiment(build_debruijn(noisy),reference,.01)
    save_json(OUT/"experiments.json",data)
    a = data["cleaning"]["abundance"]
    print({"tips_removed":data["cleaning"]["tips_removed"],"threshold":a["threshold"],
           "final":{k:a["final"][k] for k in ("contigs","n50","genome_fraction","identity")}})


def main():
    OUT.mkdir(exist_ok=True)
    ref_path = ROOT / "data" / "NC_001422.1.fasta"
    reference = "".join(l.strip() for l in ref_path.read_text().splitlines() if not l.startswith(">"))
    assert len(reference) == 5386
    reads, positions = simulate_reads(reference)
    fasta(ROOT / "data" / "reads_30x.fasta", [type("Read", (), {"sequence": r, "circular": False}) for r in reads])
    save_json(ROOT / "data" / "simulation_truth.json", {"seed":42, "starts":positions,
              "note":"Evaluation/visualization only. Never passed to assemblers."})
    data = {"reference": json.loads(ref_path.with_suffix(".json").read_text()),
            "config": {"read_length":100, "coverage":30, "k":31, "seed":42,
                       "reads":len(reads), "effective_coverage":len(reads)*100/len(reference),
                       "strand_model":"forward only", "minimum_contig_bp":100,
                       "minimum_overlap":31},
            "method": {"runtime":"Median of 3 runs, graph construction + assembly; excludes alignment and I/O",
                       "memory":"Peak Python allocations via tracemalloc in a separate pass, MiB; not whole-process RSS",
                       "alignment":"Exhaustive circular ungapped alignment, both orientations, >=95% identity; contigs >=100 bp",
                       "overlap":"All ordered pairs of distinct read sequences, then greedy strongest-overlap path cover",
                       "debruijn":"Distinct k-mer edges with multiplicity weights, maximal nonbranching unitigs",
                       "cleaning":"Short low-support tips and simple similar bubbles; then k-mer abundance filter at the histogram valley; no reference guidance"},
            "environment": {"python":sys.version, "platform":platform.platform(),
                            "processor":platform.processor(), "networkx":nx.__version__,
                            "numpy":np.__version__, "created_utc":datetime.now(timezone.utc).isoformat()},
            "benchmark":[], "k_sweep":[], "coverage_sweep":[], "error_sweep":[]}
    baseline = {}
    for coverage in (5, 10, 20, 30):
        subset, _ = simulate_reads(reference, coverage=coverage)
        for algorithm in ("overlap", "debruijn"):
            print(f"Benchmark {algorithm} {coverage}x ({len(subset)} reads)", flush=True)
            graph, contigs, metrics = measured(subset, algorithm)
            row = {"algorithm":algorithm, "coverage":coverage, "reads":len(subset),
                   **metrics, **graph_stats(graph), **evaluate(contigs, reference)}
            data["benchmark"].append(row)
            if coverage == 30:
                baseline[algorithm] = row
                export_graph(graph, algorithm)
                fasta(OUT / f"{algorithm}_contigs.fasta", contigs)
        save_json(OUT / "experiments.partial.json", data)
    data["baseline"] = baseline
    for k in (5, 11, 21, 31, 51, 81):
        print(f"k sweep: {k}", flush=True)
        graph = build_debruijn(reads, k)
        contigs = assemble_debruijn(graph)
        data["k_sweep"].append({"k":k, **graph_stats(graph), **evaluate(contigs, reference)})
        if k in (5,31,81):
            export_graph(graph, f"k{k}")
    for coverage in (2,5,10,30,50):
        subset, _ = simulate_reads(reference, coverage=coverage)
        graph = build_debruijn(subset)
        data["coverage_sweep"].append({"coverage":coverage, **graph_stats(graph),
                                     **evaluate(assemble_debruijn(graph), reference)})
    for error in (0,.005,.01,.02,.03):
        print(f"Error sweep: {error:.1%}", flush=True)
        noisy, _ = simulate_reads(reference, error=error)
        graph = build_debruijn(noisy)
        data["error_sweep"].append({"error":error, **graph_stats(graph)})
        if error in (0,.01,.03):
            export_graph(graph, f"error{round(error*100)}")
        if error == .01:
            print("Cleaning and evaluating 1% error graph", flush=True)
            data["cleaning"] = cleaning_experiment(graph, reference, error)
    data["reads_sha256"] = hashlib.sha256("\n".join(reads).encode()).hexdigest()
    save_json(OUT / "experiments.json", data)
    flat = []
    for group in ("benchmark","k_sweep","coverage_sweep","error_sweep"):
        for row in data[group]:
            flat.append({"experiment":group, **{k:v for k,v in row.items() if not isinstance(v,(dict,list))}})
    fields = list(dict.fromkeys(k for row in flat for k in row))
    with (OUT / "metrics.csv").open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(flat)
    print(json.dumps({"baseline": {k:{m:v[m] for m in ("runtime_ms","peak_python_mib","genome_fraction","n50","contigs")}
                                    for k,v in baseline.items()},
                      "cleaning":{k:data["cleaning"][k] for k in ("tips_removed","bubbles_removed")}}, indent=2))

if __name__ == "__main__":
    if sys.argv[1:] == ["--cleaning-only"]:
        refresh_cleaning()
    elif len(sys.argv) == 1:
        main()
    else:
        raise SystemExit("Usage: run_experiments.py [--cleaning-only]")
