"""Generate Vietnamese TTS, synchronized subtitles and an original ambient bed."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import argparse
import asyncio
import json
import math
import re
import subprocess
import shutil
import textwrap
import wave
import numpy as np
import av
import edge_tts
import imageio_ffmpeg
from genome_demo.story import DURATIONS, NARRATION, TITLES
TOTAL = sum(DURATIONS)

FFMPEG = str(ROOT / ".tools" / "ffmpeg.exe")
AUDIO = ROOT / "assets" / "audio"


def run(args):
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *map(str,args)], check=True)


def duration(path):
    with av.open(str(path)) as container:
        return float(container.duration / av.time_base)


async def speech(index, voice, force):
    target = AUDIO / f"scene{index+1:02d}.mp3"
    metadata = target.with_suffix(".json")
    if target.exists() and metadata.exists() and not force:
        return
    communicate = edge_tts.Communicate(NARRATION[index], voice, rate="+0%", boundary="SentenceBoundary")
    events = []
    with target.with_suffix(".part").open("wb") as handle:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                handle.write(chunk["data"])
            elif chunk["type"] == "SentenceBoundary":
                events.append({k: chunk[k] for k in ("offset", "duration", "text")})
    if not events:
        raise RuntimeError("TTS returned no timing metadata; refusing to invent subtitle timestamps")
    target.with_suffix(".part").replace(target)
    metadata.write_text(json.dumps({"voice":voice,"text":NARRATION[index],"events":events},
                                   ensure_ascii=False, indent=2),encoding="utf-8")


def stamp(seconds):
    ms = round(seconds*1000)
    return f"{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}"


def ass_stamp(seconds):
    cs = round(seconds*100)
    return f"{cs//360000}:{cs//6000%60:02d}:{cs//100%60:02d}.{cs%100:02d}"


def make_ambient(target):
    sr = 48000
    with wave.open(str(target), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(sr)
        for start in range(0,TOTAL,10):
            t = np.arange(start*sr,min(start+10,TOTAL)*sr,dtype=np.float64)/sr
            envelope = np.minimum(1,t/4)*np.minimum(1,(TOTAL-t)/5)
            left = np.zeros(len(t))
            right = np.zeros(len(t))
            for j, hz in enumerate((110.,164.8138,220.,261.6256)):
                modulation = .55+.45*np.sin(2*np.pi*(.018+j*.005)*t+j)
                left += .006*modulation*np.sin(2*np.pi*hz*t+.2*np.sin(.3*t))
                right += .006*modulation*np.sin(2*np.pi*(hz+.12)*t+.2*np.sin(.3*t))
            # Sparse soft pulses composed here; no external music or samples.
            beat = np.mod(t,2.5)
            pulse = .008*np.exp(-beat*5)*np.sin(2*np.pi*440*t)
            left += pulse
            right += pulse
            stereo = np.stack((left*envelope,right*envelope),axis=1)
            out.writeframes((np.clip(stereo,-1,1)*32767).astype("<i2").tobytes())


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice", default="vi-VN-HoaiMyNeural")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    AUDIO.mkdir(parents=True,exist_ok=True)
    if not Path(FFMPEG).exists():
        Path(FFMPEG).parent.mkdir(exist_ok=True)
        shutil.copy2(imageio_ffmpeg.get_ffmpeg_exe(),FFMPEG)
    output = ROOT / "output"
    output.mkdir(exist_ok=True)
    for index in range(10):
        print(f"Vietnamese narration {index+1}/10",flush=True)
        for attempt in range(4):
            try:
                await speech(index,args.voice,args.force)
                break
            except (edge_tts.exceptions.EdgeTTSException, OSError, asyncio.TimeoutError) as exc:
                if attempt == 3:
                    raise
                print(f"TTS temporary failure, retry {attempt+1}: {type(exc).__name__}",flush=True)
                await asyncio.sleep(3*(attempt+1))
    cues, timeline, offset = [], [], 0.
    for index, allotted in enumerate(DURATIONS):
        source = AUDIO / f"scene{index+1:02d}.mp3"
        measured = duration(source)
        # Preserve natural speed, compress only when necessary to fit the scene.
        tempo = max(1., measured/(allotted-2.4))
        if tempo > 1.6:
            raise RuntimeError(f"Scene {index+1} narration too long ({measured:.1f}s); shorten story.py")
        lead = 1.1
        destination = AUDIO / f"scene{index+1:02d}.wav"
        run(["-i",source,"-af",f"atempo={tempo},adelay=1100,apad",
             "-t",allotted,"-ar",48000,"-ac",1,"-c:a","pcm_s16le",destination])
        metadata = json.loads(source.with_suffix(".json").read_text(encoding="utf-8"))
        for event in metadata["events"]:
            beginning = offset+lead+event["offset"]/1e7/tempo
            span = event["duration"]/1e7/tempo
            # Split long spoken sentences into legible two-line cues. Boundaries
            # come from TTS; internal splits distribute by spoken word count.
            chunks = textwrap.wrap(event["text"], width=110, break_long_words=False, break_on_hyphens=False)
            total_words = sum(len(c.split()) for c in chunks)
            elapsed = 0
            for chunk in chunks:
                fraction = len(chunk.split())/total_words
                cues.append((beginning+span*elapsed, beginning+span*(elapsed+fraction),
                             "\n".join(textwrap.wrap(chunk, width=58,break_long_words=False,break_on_hyphens=False))))
                elapsed += fraction
        timeline.append({"scene":index+1,"title":TITLES[index],"start":offset,
                         "duration":allotted,"speech_seconds":measured,"tempo":tempo,"lead":lead})
        offset += allotted
    # The service occasionally reports a sentence duration extending a few
    # milliseconds beyond the next sentence's offset. Prevent stacked captions.
    cues.sort(key=lambda cue:cue[0])
    cues = [(a,min(b,cues[i+1][0]-.015) if i+1<len(cues) else min(b,TOTAL),t)
            for i,(a,b,t) in enumerate(cues)]
    if any(b<=a for a,b,_ in cues):
        raise ValueError("Invalid TTS cue ordering")
    subtitle = output / "subtitles.vi.srt"
    subtitle.write_text("\n\n".join(f"{i+1}\n{stamp(a)} --> {stamp(b)}\n{t}" for i,(a,b,t) in enumerate(cues))+"\n",encoding="utf-8")
    ass_header = ("[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nWrapStyle: 2\n\n"
                  "[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
                  "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, "
                  "MarginL, MarginR, MarginV, Encoding\n"
                  "Style: Default,Segoe UI,34,&H00F8F8F8,&H000000FF,&H00100804,&H00100804,0,0,0,0,100,100,0,0,1,2,0,2,90,90,28,1\n\n"
                  "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
    ass_events = [f"Dialogue: 0,{ass_stamp(a)},{ass_stamp(b)},Default,,0,0,0,,"+t.replace("\n",r"\N") for a,b,t in cues]
    (output/"subtitles.vi.ass").write_text(ass_header+"\n".join(ass_events)+"\n",encoding="utf-8")
    filelist = AUDIO / "concat.txt"
    filelist.write_text("\n".join(f"file 'scene{i+1:02d}.wav'" for i in range(10))+"\n",encoding="utf-8")
    narration = AUDIO / "narration.wav"
    run(["-f","concat","-safe",0,"-i",filelist,"-af","loudnorm=I=-18:TP=-2:LRA=7",
         "-ar",48000,"-ac",2,"-c:a","pcm_s16le",narration])
    ambient = AUDIO / "ambient_original.wav"
    make_ambient(ambient)
    run(["-i",narration,"-i",ambient,"-filter_complex",
         "[0:a][1:a]amix=inputs=2:normalize=0,alimiter=limit=0.95:level=false[a]",
         "-map","[a]","-t",TOTAL,"-ar",48000,"-c:a","pcm_s16le",output/"soundtrack.wav"])
    (output/"timeline.json").write_text(json.dumps(timeline,ensure_ascii=False,indent=2),encoding="utf-8")
    (output/"narration.vi.txt").write_text("\n\n".join(f"{i+1:02d}. {TITLES[i]}\n{t}" for i,t in enumerate(NARRATION)),encoding="utf-8")
    print(f"Soundtrack: {duration(output/'soundtrack.wav'):.3f}s, {len(cues)} subtitle cues",flush=True)

if __name__ == "__main__":
    asyncio.run(main())
