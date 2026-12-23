"""Download only the requested NCBI reference, and record provenance."""
from pathlib import Path
import sys
import hashlib
import json
import urllib.request
from datetime import datetime, timezone

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from genome_demo.paths import PHIX_FASTA

URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=NC_001422.1&rettype=fasta&retmode=text"

def main():
    request = urllib.request.Request(URL, headers={"User-Agent": "GenomeAssemblyEducation/1.0"})
    raw = urllib.request.urlopen(request, timeout=60).read().decode("utf-8")
    sequence = "".join(line.strip() for line in raw.splitlines() if not line.startswith(">"))
    if not raw.startswith(">NC_001422.1") or len(sequence) != 5386 or set(sequence) - set("ACGT"):
        raise ValueError("Unexpected reference: accession, length or nucleotide validation failed")
    target = PHIX_FASTA
    target.parent.mkdir(exist_ok=True)
    target.write_text(raw, encoding="utf-8")
    metadata = {"accession": "NC_001422.1", "name": "Escherichia phage phiX174",
                "length": len(sequence), "topology": "circular", "molecule": "ssDNA",
                "source": URL, "downloaded_utc": datetime.now(timezone.utc).isoformat(),
                "sequence_sha256": hashlib.sha256(sequence.encode()).hexdigest()}
    target.with_suffix(".json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"Verified {metadata['accession']}: {len(sequence)} nt, SHA256 {metadata['sequence_sha256']}")

if __name__ == "__main__":
    main()
