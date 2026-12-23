import random
import sys
import unittest
from pathlib import Path
import networkx as nx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from genome_demo.assembly import (Contig, simulate_reads, build_debruijn, assemble_debruijn,
                                  build_overlap, assemble_overlap, overlap_length, clean_graph,
                                  kmer_histogram, abundance_threshold, filter_abundance)
from genome_demo.evaluation import evaluate, reverse_complement


class AssemblyTests(unittest.TestCase):
    def setUp(self):
        rng = random.Random(5)
        self.reference = "".join(rng.choices("ACGT", k=500))

    def test_circular_reconstruction_from_shuffled_reads(self):
        reads, _ = simulate_reads(self.reference, coverage=40, length=60)
        for build, assemble in ((build_overlap,assemble_overlap),(build_debruijn,assemble_debruijn)):
            contigs = assemble(build(reads,21))
            result = evaluate(contigs, self.reference)
            self.assertEqual(result["genome_fraction"],100)
            self.assertEqual(result["identity"],100)
            self.assertEqual(result["n50"],500)
            self.assertEqual(result["contigs"],1)

    def test_rotation_and_reverse_complement_are_equivalent(self):
        rotated = self.reference[173:]+self.reference[:173]
        for sequence in (rotated, reverse_complement(rotated)):
            result = evaluate([Contig(sequence, True)], self.reference)
            self.assertEqual(result["genome_fraction"],100)
            self.assertEqual(result["identity"],100)

    def test_overlap_agrees_with_brute_force(self):
        rng = random.Random(9)
        for _ in range(200):
            a,b = ("".join(rng.choices("ACGT",k=15)) for i in range(2))
            expected = max([i for i in range(3,16) if a[-i:]==b[:i]] or [0])
            self.assertEqual(overlap_length(a,b,3),expected)

    def test_abundance_threshold_is_histogram_valley(self):
        histogram = {1:900, 2:60, 3:8, 4:3, 5:9, 6:40, 7:80, 8:30}
        self.assertEqual(abundance_threshold(histogram), 4)

    def test_abundance_filter_recovers_noisy_genome(self):
        reads,_ = simulate_reads(self.reference, coverage=40, length=60, error=.01)
        graph = build_debruijn(reads, k=21)
        threshold = abundance_threshold(kmer_histogram(graph))
        filtered = filter_abundance(graph, threshold)
        self.assertTrue(all(d["weight"] >= threshold for _,_,d in filtered.edges(data=True)))
        result = evaluate(assemble_debruijn(filtered), self.reference)
        self.assertGreaterEqual(result["genome_fraction"], 99)
        self.assertEqual(result["identity"], 100)

    def test_cleaner_prunes_weak_tip_but_keeps_strong_tip(self):
        graph = nx.DiGraph(k=3)
        graph.add_edge("AA","AC",weight=20)
        graph.add_edge("AC","CC",weight=20)
        graph.add_edge("AA","AT",weight=1)
        cleaned, report = clean_graph(graph, max_length=5)
        self.assertFalse(cleaned.has_edge("AA","AT"))
        self.assertTrue(cleaned.has_edge("AA","AC"))
        self.assertEqual(report["tips_removed"],1)

    def test_noisy_simulation_uses_identical_read_starts(self):
        clean, starts = simulate_reads(self.reference, length=60)
        noisy, noisy_starts = simulate_reads(self.reference, length=60, error=.03)
        self.assertEqual(starts, noisy_starts)
        self.assertNotEqual(clean,noisy)

    def test_bubble_is_not_misclassified_as_a_tip(self):
        source, left, right, sink = "A"*30, "A"*29+"C", "A"*29+"T", "A"*29+"G"
        graph = nx.DiGraph(k=31)
        graph.add_edge(source,left,weight=18)
        graph.add_edge(left,sink,weight=18)
        graph.add_edge(source,right,weight=2)
        graph.add_edge(right,sink,weight=2)
        cleaned,report = clean_graph(graph)
        self.assertEqual(report["tips_removed"],0)
        self.assertEqual(report["bubbles_removed"],1)
        self.assertTrue(cleaned.has_edge(source,left))
        self.assertFalse(cleaned.has_edge(source,right))

    def test_rejects_unrelated_assembly(self):
        result = evaluate([Contig("A"*200)], self.reference)
        self.assertEqual(result["genome_fraction"],0)
        self.assertIsNone(result["identity"])

if __name__ == "__main__":
    unittest.main()
