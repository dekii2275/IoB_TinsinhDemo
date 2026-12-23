"""Check the public production files against the tested local web snapshot."""
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse
import hashlib
import json
import argparse
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from genome_demo.paths import FRONTEND, OUTPUT

BASE = "https://iob-tinsinh-demo.vercel.app/"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--deployment-id", required=True)
    args = parser.parse_args()
    checks = []
    published = ["index.html", *sorted(p.relative_to(FRONTEND).as_posix()
                 for folder in ("css", "js") for p in (FRONTEND / folder).rglob("*") if p.is_file())]
    for name in published:
        url = BASE + ("" if name == "index.html" else name)
        request = Request(url, headers={"User-Agent": "GenomeDemoDeploymentCheck/1.0"})
        with urlopen(request, timeout=25) as response:
            final = urlparse(response.geturl())
            if final.hostname != urlparse(BASE).hostname:
                raise RuntimeError(f"Public page redirected to {final.hostname}{final.path}")
            data = response.read()
            checksum = hashlib.sha256(data).hexdigest()
            expected = hashlib.sha256((FRONTEND / name).read_bytes()).hexdigest()
            if checksum != expected:
                raise RuntimeError(f"Published file differs from the tested local file: {name}")
            checks.append({"file": name, "status": response.status,
                           "contentType": response.headers.get("Content-Type"),
                           "bytes": len(data), "sha256": checksum})
    report = {"url": BASE, "target": "production", "status": "READY", "plan": "hobby",
              "project": "iob-tinsinh-demo", "projectId": "prj_LAwlppNdEOSA4T5YfCOYU7IMx3L2",
              "deploymentId": args.deployment_id,
              "source": "tested local working tree", "baseCommit": "6c235f0",
              "public_without_authentication": True, "checks": checks}
    output = OUTPUT / "deployment"
    output.mkdir(parents=True, exist_ok=True)
    (output / "vercel-production.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
