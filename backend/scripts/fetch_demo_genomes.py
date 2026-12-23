"""Download versioned NCBI references and real excerpts for the browser demo."""
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from datetime import datetime, timezone
import hashlib
import json
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from genome_demo.paths import DATA, FRONTEND

RECORDS = [
    ("human_mt", "NC_012920.1", "Ty thể người", 16569, "circular", None),
    ("lambda", "NC_001416.1", "Phage Lambda", 48502, "linear", None),
    ("ecoli", "NC_000913.3", "E. coli K-12 MG1655", 4639675, "linear", (1, 100000)),
    ("human_chr21", "NC_000021.9", "Người · NST 21", 46709983, "linear", (20000001, 20100000)),
]


def main():
    library = {}
    for key, accession, name, total, topology, region in RECORDS:
        params = dict(db="nuccore", id=accession, rettype="fasta", retmode="text")
        if region:
            params.update(seq_start=region[0], seq_stop=region[1])
        url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?" + urlencode(params)
        request = Request(url, headers={"User-Agent": "GenomeAssemblyEducation/1.0"})
        with urlopen(request, timeout=45) as response:
            raw = response.read().decode("utf-8")
        seq = "".join(line.strip() for line in raw.splitlines() if not line.startswith(">"))
        expected = region[1] - region[0] + 1 if region else total
        if not raw.startswith(">" + accession) or len(seq) != expected or set(seq) - set("ACGTN"):
            raise ValueError(f"Unexpected reference: {accession}, length={len(seq)}, bases={sorted(set(seq))}")
        provenance = dict(accession=accession, referenceLength=total, topology=topology,
                          source=url, recordUrl=f"https://www.ncbi.nlm.nih.gov/nuccore/{accession}",
                          downloadedUtc=datetime.now(timezone.utc).isoformat())
        data_dir = DATA / "demo_genomes"
        data_dir.mkdir(parents=True, exist_ok=True)
        (data_dir / f"{key}.fasta").write_text(raw, encoding="utf-8")
        for length in ([50000, 100000] if region else [len(seq)]):
            excerpt = seq[:length]
            entry_key = f"{key}_{length}" if region else key
            start = region[0] if region else 1
            library[entry_key] = dict(provenance, name=name, seq=excerpt,
                length=length, start=start, end=start + length - 1, excerpt=bool(region), ambiguous=excerpt.count("N"),
                sequenceSha256=hashlib.sha256(excerpt.encode()).hexdigest())
        print(f"Verified {accession}: {len(seq)} nt")
        time.sleep(.4)
    manifest = {key: {k: v for k, v in entry.items() if k != "seq"} for key, entry in library.items()}
    (DATA / "demo_genomes/manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    (FRONTEND / "js/data/genomes.js").write_text("// Real, versioned NCBI references. Provenance: data/demo_genomes/manifest.json\n"
        + "export const GENOME_LIBRARY = " + json.dumps(library, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    main()
