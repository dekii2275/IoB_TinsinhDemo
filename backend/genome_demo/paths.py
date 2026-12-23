"""Project locations. The only module that knows the directory layout."""
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent
FRONTEND = ROOT / "frontend"
ASSETS = ROOT / "assets"
DATA = ROOT / "data"
MEDIA = ROOT / "media"
OUTPUT = ROOT / "output"
RESULTS = ROOT / "results"
TOOLS = ROOT / ".tools"
PHIX_FASTA = DATA / "NC_001422.1.fasta"
