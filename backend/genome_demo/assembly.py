"""Reference-free, single-strand educational assemblers.

Coordinates are deliberately never passed to either assembler. Edges in the
de Bruijn graph are DISTINCT k-mers; observations are coverage weights, not
independent genome copies to traverse. Output is maximal nonbranching unitigs.
"""
from collections import Counter
from dataclasses import dataclass
import random
import networkx as nx


@dataclass(frozen=True)
class Contig:
    sequence: str
    circular: bool = False


def simulate_reads(reference, coverage=30, length=100, seed=42, error=0.0):
    if not 0 <= error <= 1 or not 1 <= length <= len(reference) or coverage <= 0:
        raise ValueError("Invalid simulation parameters")
    rng = random.Random(seed)
    count = round(len(reference) * coverage / length)
    starts = [rng.randrange(len(reference)) for _ in range(count)]
    reads = [(reference * 2)[s:s + length] for s in starts]
    # Separate RNG makes datasets nested by error rate on identical read starts.
    noise = random.Random(seed + 1000)
    mutated = []
    for read in reads:
        chars = []
        for base in read:
            draw, alternative = noise.random(), noise.randrange(3)
            chars.append("".join(b for b in "ACGT" if b != base)[alternative]
                         if draw < error else base)
        mutated.append("".join(chars))
    order = list(range(count))
    rng.shuffle(order)
    return [mutated[i] for i in order], [starts[i] for i in order]


def overlap_length(a, b, minimum=31):
    """Find every possible suffix-prefix match, returning the longest.

    str.find is a per-pair optimization; we still visit ALL ordered read pairs.
    The final `minimum` bases of a must occur within b's prefix of the overlap.
    """
    best, start = 0, 0
    while True:
        pos = b.find(a[-minimum:], start, len(b))
        if pos < 0:
            return best
        size = pos + minimum
        if size <= len(a) and a[-size:] == b[:size]:
            best = max(best, size)
        start = pos + 1


def build_overlap(reads, minimum=31):
    unique = list(dict.fromkeys(reads))
    graph = nx.DiGraph()
    graph.add_nodes_from((i, {"sequence": read}) for i, read in enumerate(unique))
    for i, a in enumerate(unique):
        for j, b in enumerate(unique):
            if i == j:
                continue
            size = overlap_length(a, b, minimum)
            if size:
                graph.add_edge(i, j, overlap=size)
    graph.graph["ordered_pairs"] = len(unique) * (len(unique) - 1)
    return graph


def assemble_overlap(graph):
    """Greedy strongest-overlap path cover, allowing circular components.

    This is a stated heuristic, not a claim to solve Hamiltonian path optimally.
    """
    successor, predecessor = {}, {}
    edges = sorted(graph.edges(data="overlap"), key=lambda e: (-e[2], e[0], e[1]))
    for u, v, _ in edges:
        if u not in successor and v not in predecessor:
            successor[u], predecessor[v] = v, u
    seen, output = set(), []
    starts = [n for n in graph if n not in predecessor] + list(graph)
    for first in starts:
        if first in seen:
            continue
        sequence, current = graph.nodes[first]["sequence"], first
        seen.add(first)
        circular = False
        while current in successor:
            nxt = successor[current]
            if nxt == first:
                size = graph.edges[current, nxt]["overlap"]
                sequence = sequence[:-size] if size else sequence
                circular = True
                break
            if nxt in seen:
                break
            sequence += graph.nodes[nxt]["sequence"][graph.edges[current, nxt]["overlap"]:]
            seen.add(nxt)
            current = nxt
        output.append(Contig(sequence, circular))
    return output


def build_debruijn(reads, k=31):
    if k < 2 or any(len(read) < k for read in reads):
        raise ValueError("k must be between 2 and the shortest read length")
    counts = Counter(read[i:i+k] for read in reads for i in range(len(read)-k+1))
    graph = nx.DiGraph(k=k, observations=sum(counts.values()))
    for mer, count in sorted(counts.items()):
        graph.add_edge(mer[:-1], mer[1:], weight=count, kmer=mer)
    return graph


def _walk(graph, u, v):
    path = [(u, v)]
    visited = {u}
    while graph.in_degree(v) == 1 and graph.out_degree(v) == 1 and v not in visited:
        visited.add(v)
        w = next(iter(graph.successors(v)))
        path.append((v, w))
        u, v = v, w
    return path


def spell(path):
    return path[0][0] + "".join(v[-1] for _, v in path)


def assemble_debruijn(graph):
    used, contigs = set(), []
    for node in sorted(graph):
        if graph.in_degree(node) == 1 and graph.out_degree(node) == 1:
            continue
        for nxt in sorted(graph.successors(node)):
            path = _walk(graph, node, nxt)
            used.update(path)
            contigs.append(Contig(spell(path)))
    for u, v in sorted(graph.edges):
        if (u, v) in used:
            continue
        path = _walk(graph, u, v)
        used.update(path)
        sequence = spell(path)
        circular = path[-1][1] == path[0][0]
        if circular:
            sequence = sequence[:-(graph.graph["k"] - 1)]
        contigs.append(Contig(sequence, circular))
    return contigs


def clean_graph(graph, max_length=62, max_support=3):
    """Conservative short tip and simple bubble pruning using edge support.

    A tip needs a branch attachment and a dead end. A bubble needs the SAME
    source and sink, sequence similarity >= 90%, and >= 3x support imbalance.
    Neither routine consults the reference. No blanket abundance filtering.
    """
    cleaned = graph.copy()
    removed_tips, removed_bubbles, records = 0, 0, []
    for _ in range(6):
        changed = False
        # Work in both directions to detect prefix and suffix tips.
        for reverse in (False, True):
            view = cleaned.reverse(copy=False) if reverse else cleaned
            for root in list(view):
                if root not in view or view.out_degree(root) < 2:
                    continue
                for nxt in list(view.successors(root)):
                    path = _walk(view, root, nxt)
                    if (len(path) <= max_length and view.out_degree(path[-1][1]) == 0
                            and view.in_degree(path[-1][1]) == 1
                            and max(view.edges[e]["weight"] for e in path) <= max_support):
                        edges = [(v, u) for u, v in path] if reverse else path
                        cleaned.remove_edges_from(edges)
                        records.append({"kind": "tip", "edges": edges})
                        removed_tips += 1
                        changed = True
        for root in list(cleaned):
            if cleaned.out_degree(root) < 2:
                continue
            paths = [_walk(cleaned, root, n) for n in list(cleaned.successors(root))]
            for i, left in enumerate(paths):
                for right in paths[i+1:]:
                    if left[-1][1] != right[-1][1] or max(len(left), len(right)) > max_length:
                        continue
                    a, b = spell(left), spell(right)
                    if len(a) != len(b) or sum(x == y for x, y in zip(a, b))/len(a) < .9:
                        continue
                    if not all(cleaned.has_edge(*e) for e in left + right):
                        continue
                    wl = sum(cleaned.edges[e]["weight"] for e in left)/len(left)
                    wr = sum(cleaned.edges[e]["weight"] for e in right)/len(right)
                    weak, low, high = (left, wl, wr) if wl < wr else (right, wr, wl)
                    if low <= max_support and high >= 3*low:
                        cleaned.remove_edges_from(weak)
                        records.append({"kind": "bubble", "edges": weak})
                        removed_bubbles += 1
                        changed = True
        cleaned.remove_nodes_from(list(nx.isolates(cleaned)))
        if not changed:
            break
    return cleaned, {"tips_removed": removed_tips, "bubbles_removed": removed_bubbles,
                     "records": records}


def kmer_histogram(graph):
    """How many distinct k-mers were observed exactly c times, for each count c."""
    return Counter(data["weight"] for _, _, data in graph.edges(data=True))


def abundance_threshold(histogram):
    """First local minimum (the valley) after count 1 in the k-mer count histogram.

    Error k-mers pile up at low counts; true k-mers form a second peak near the
    k-mer coverage. The valley between the two separates them without using the
    reference. Returns the smallest count that is kept.
    """
    top = max(histogram)
    for c in range(2, top):
        if histogram.get(c, 0) < histogram.get(c-1, 0) and histogram.get(c, 0) <= histogram.get(c+1, 0):
            return c
    raise ValueError("k-mer histogram has no valley between error and true peaks")


def filter_abundance(graph, minimum):
    """Drop every k-mer edge seen fewer than `minimum` times, then isolated vertices."""
    filtered = graph.copy()
    filtered.remove_edges_from([(u, v) for u, v, d in graph.edges(data=True) if d["weight"] < minimum])
    filtered.remove_nodes_from(list(nx.isolates(filtered)))
    return filtered


def graph_stats(graph):
    return {"nodes": graph.number_of_nodes(), "edges": graph.number_of_edges(),
            "branching_nodes": sum(graph.in_degree(n) > 1 or graph.out_degree(n) > 1 for n in graph),
            "components": nx.number_weakly_connected_components(graph)}
