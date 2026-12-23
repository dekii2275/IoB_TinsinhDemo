"""Minimal FASTA reading shared by experiments, scenes and verification."""
from genome_demo.paths import PHIX_FASTA


def read_fasta(path):
    """Return the sequence of every record, in file order."""
    sequences = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith(">"):
            sequences.append([])
        elif line.strip():
            sequences[-1].append(line.strip())
    return ["".join(parts) for parts in sequences]


def load_reference(path=PHIX_FASTA):
    return read_fasta(path)[0]
