"""Run both assemblers on the other genomes (30x, k=31, no errors).

Usage: python backend/scripts/run_other_genomes.py <phix174|human_mt|lambda|ecoli|chr21> debruijn,overlap
Overlap on ecoli/chr21 takes several minutes. Results go to results/other_<genome>.json.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import argparse
import gc
import json
import statistics
import time
import tracemalloc
from genome_demo.assembly import (
    assemble_debruijn, assemble_overlap, build_debruijn, build_overlap, graph_stats, simulate_reads,
)
from genome_demo.evaluation import evaluate
from genome_demo.fasta import load_reference
from genome_demo.paths import DATA, PHIX_FASTA, RESULTS

GENOMES = {
    "phix174": PHIX_FASTA,
    "human_mt": DATA / "demo_genomes" / "human_mt.fasta",
    "lambda": DATA / "demo_genomes" / "lambda.fasta",
    "ecoli": DATA / "demo_genomes" / "ecoli.fasta",
    "chr21": DATA / "demo_genomes" / "human_chr21.fasta",
}
# algorithm: (build, assemble, timed repeats)
ALGORITHMS = {
    "debruijn": (build_debruijn, assemble_debruijn, 3),
    "overlap": (build_overlap, assemble_overlap, 1),
}
K = 31


def measure(reads, reference, algorithm):
    build, assemble, repeats = ALGORITHMS[algorithm]
    times = []
    for _ in range(repeats):
        gc.collect()
        start = time.perf_counter()
        graph = build(reads, K)
        contigs = assemble(graph)
        times.append((time.perf_counter() - start) * 1000)
        del graph, contigs
    # Memory is traced in a separate pass so it does not bias the timings.
    tracemalloc.start()
    graph = build(reads, K)
    contigs = assemble(graph)
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    evaluation = evaluate(contigs, reference)
    del evaluation["covered"], evaluation["alignments"]
    return {"runtime_ms": statistics.median(times), "peak_mib": peak / 1024**2,
            **graph_stats(graph), **evaluation}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("genome", choices=GENOMES)
    parser.add_argument("algorithms", help="comma separated: " + ",".join(ALGORITHMS))
    args = parser.parse_args()
    algorithms = args.algorithms.split(",")
    if unknown := set(algorithms) - set(ALGORITHMS):
        parser.error(f"unknown algorithm: {', '.join(sorted(unknown))}")
    reference = load_reference(GENOMES[args.genome]).upper()
    reads, _ = simulate_reads(reference)
    result = {"genome": args.genome, "length": len(reference), "reads": len(reads),
              "nonACGT": sum(base not in "ACGT" for base in reference)}
    shown = ("runtime_ms", "peak_mib", "contigs", "n50", "genome_fraction", "identity", "branching_nodes")
    for algorithm in algorithms:
        row = result[algorithm] = measure(reads, reference, algorithm)
        print(args.genome, algorithm, {key: row[key] for key in shown}, flush=True)
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / f"other_{args.genome}.json").write_text(json.dumps(result, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
