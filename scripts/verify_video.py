"""Check the delivered media and its scientific inputs without rerunning timings."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import hashlib
import argparse
import json
import subprocess
import wave
import numpy as np
import srt
from scripts.render_video import probe,edition_output
from genome_demo.assembly import Contig
from genome_demo.evaluation import evaluate
from genome_demo.story import DURATIONS
TOTAL = sum(DURATIONS)


def read_fasta(path):
    sequences=[]
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith(">"):
            sequences.append("")
        elif line.strip():
            sequences[-1]+=line.strip()
    return sequences


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser=argparse.ArgumentParser()
    parser.add_argument("--edition",default="")
    args=parser.parse_args()
    output=edition_output(args.edition)
    movie=output/"From_Fragments_to_Genome_1080p.mp4"
    report={"checks":[],"video":probe(movie)}
    def check(condition,message):
        if not condition:
            raise AssertionError(message)
        report["checks"].append(message)
        print(f"PASS: {message}",flush=True)
    video=next(s for s in report["video"]["streams"] if s["type"]=="video")
    check((video["width"],video["height"],video["fps"])==(1920,1080,30),"1920x1080, 30 fps")
    check(video["frames"]==TOTAL*30,f"Exactly {TOTAL*30:,} video frames / {TOTAL} seconds")
    check(abs(report["video"]["duration"]-TOTAL)<.1,f"Container duration is {TOTAL} seconds")
    check(any(s["type"]=="audio" and s["channels"]==2 for s in report["video"]["streams"]),"Stereo audio stream")
    check(not any(s["type"]=="subtitle" for s in report["video"]["streams"]),
          "No embedded text track duplicating the burned-in Vietnamese captions")
    print("Decoding complete video/audio for corruption check...",flush=True)
    decoded=subprocess.run([str(ROOT/".tools"/"ffmpeg.exe"),"-hide_banner","-v","error","-i",str(movie),
                            "-map","0:v:0","-map","0:a:0","-f","null","-"],
                           stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,text=True)
    check(decoded.returncode==0 and not decoded.stderr.strip(),"Full video + audio decode without errors")
    cues=list(srt.parse((output/"subtitles.vi.srt").read_text(encoding="utf-8")))
    check(len(cues)>40,"Vietnamese subtitles present")
    check(all(0<=c.start.total_seconds()<c.end.total_seconds()<=TOTAL for c in cues),"All subtitle cues inside the video")
    check(all(b.start>=a.end for a,b in zip(cues,cues[1:])),"Subtitle cues do not overlap")
    timeline=json.loads((output/"timeline.json").read_text(encoding="utf-8"))
    check(len(timeline)==10 and sum(r["duration"] for r in timeline)==TOTAL,f"Ten chapters total {TOTAL} seconds")
    narration=output/"audio"/"narration.wav" if args.edition else ROOT/"assets"/"audio"/"narration.wav"
    with wave.open(str(narration)) as source:
        check(source.getsampwidth()==2,"Narration WAV is PCM16")
        audio=np.frombuffer(source.readframes(source.getnframes()),dtype="<i2").astype(float)/32768
        audio=audio.reshape(-1,source.getnchannels()).mean(axis=1)
        sr=source.getframerate()
    levels=[]
    for scene in timeline:
        samples=audio[round(scene["start"]*sr):round((scene["start"]+scene["duration"])*sr)]
        levels.append(float(np.sqrt(np.mean(samples**2))))
    check(all(level>.025 for level in levels),"Audible narration in all ten chapters")
    report["narration_rms_by_scene"]=levels
    reference=read_fasta(ROOT/"data"/"NC_001422.1.fasta")[0]
    provenance=json.loads((ROOT/"data"/"NC_001422.1.json").read_text(encoding="utf-8"))
    check(len(reference)==5386 and hashlib.sha256(reference.encode()).hexdigest()==provenance["sequence_sha256"],
          "NCBI reference length and SHA-256 match recorded provenance")
    experiments=json.loads((ROOT/"results"/"experiments.json").read_text(encoding="utf-8"))
    for algorithm in ("overlap","debruijn"):
        sequences=read_fasta(ROOT/"results"/f"{algorithm}_contigs.fasta")
        actual=evaluate([Contig(s) for s in sequences],reference)
        expected=experiments["baseline"][algorithm]
        check(all(actual[k]==expected[k] for k in ("genome_fraction","identity","n50","contigs")),
              f"{algorithm}: saved contigs reproduce displayed assembly metrics")
    check(all((output/"stills"/f"scene{i:02d}.jpg").exists() for i in range(1,11)),"Decoded QA still from each chapter")
    report["passed"]=True
    report["sha256"]=hashlib.file_digest(movie.open("rb"),"sha256").hexdigest()
    (output/"verification.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(f"Verified {movie}",flush=True)

if __name__=="__main__":
    main()
