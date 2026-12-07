"""Circular, both-orientation, end-to-end ungapped alignment.

    This is appropriate for this simulator's substitution-only errors. Exact
    hits are preferred. Otherwise ALL circular starts in BOTH orientations are
    scored, with >=95% identity required. This is not QUAST or an indel aligner.
    Genome fraction is the union of reference positions covered by accepted
    alignments, and identity is length weighted. Contigs <100 bp are excluded.
"""
import numpy as np


def reverse_complement(seq):
    return seq.translate(str.maketrans("ACGT", "TGCA"))[::-1]


def align_circular(sequence, reference):
    if not sequence:
        return None
    n, length = len(reference), len(sequence)
    extended = reference * ((length + n - 1)//n + 1)
    for strand, query in (("+", sequence), ("-", reverse_complement(sequence))):
        pos = extended.find(query, 0, n+length-1)
        if 0 <= pos < n:
            return {"start": pos, "length": length, "matches": length, "strand": strand,
                    "identity": 100.0}
    best = None
    for strand, query in (("+", sequence), ("-", reverse_complement(sequence))):
        ref_array = np.frombuffer(extended.encode("ascii"), dtype=np.uint8)
        scores = np.zeros(n, dtype=np.int32)
        # O(genome length * contig length), bounded temporary allocations.
        for i, char in enumerate(query.encode("ascii")):
            scores += ref_array[i:i+n] == char
        pos = int(scores.argmax())
        match = int(scores[pos])
        if best is None or match > best["matches"]:
            best = {"start": pos, "length": length, "matches": match, "strand": strand,
                    "identity": 100*match/length}
    return best if best["identity"] >= 95 else None


def evaluate(contigs, reference, minimum=100):
    raw_count = len(contigs)
    contigs = [c for c in contigs if len(c.sequence) >= minimum]
    lengths = sorted((len(c.sequence) for c in contigs), reverse=True)
    total, cumulative, n50 = sum(lengths), 0, 0
    for length in lengths:
        cumulative += length
        if cumulative >= total/2:
            n50 = length
            break
    covered = np.zeros(len(reference), dtype=bool)
    aligned, matches, alignments = 0, 0, []
    for index, contig in enumerate(contigs):
        alignment = align_circular(contig.sequence, reference)
        if alignment:
            for i in range(alignment["length"]):
                covered[(alignment["start"] + i) % len(reference)] = True
            matches += alignment["matches"]
            aligned += alignment["length"]
            alignments.append({"contig": index, **alignment})
    return {"contigs": len(contigs), "raw_contigs": raw_count, "n50": n50,
            "assembly_bp": total, "genome_fraction": float(covered.mean()*100),
            "identity": 100*matches/aligned if aligned else None,
            "aligned_bp": aligned, "unaligned_contigs": len(contigs)-len(alignments),
            "alignments": alignments, "covered": covered.astype(int).tolist()}
