"""Generate Vietnamese TTS, synchronized subtitles and an original ambient bed."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import argparse
import asyncio
import json
import subprocess
import shutil
import textwrap
import wave
import numpy as np
import av
import edge_tts
import imageio_ffmpeg
from genome_demo.story import DURATIONS, NARRATION, RATES, TITLES
from scripts.render_video import edition_output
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
    rate = RATES[index]
    if target.exists() and metadata.exists() and not force:
        cached = json.loads(metadata.read_text(encoding="utf-8"))
        if cached.get("text") == NARRATION[index] and cached.get("rate","+0%") == rate and cached.get("voice") == voice:
            return
    communicate = edge_tts.Communicate(NARRATION[index], voice, rate=rate, boundary="SentenceBoundary")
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
    metadata.write_text(json.dumps({"voice":voice,"rate":rate,"text":NARRATION[index],"events":events},
                                   ensure_ascii=False, indent=2),encoding="utf-8")


def stamp(seconds):
    ms = round(seconds*1000)
    return f"{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}"


def ass_stamp(seconds):
    cs = round(seconds*100)
    return f"{cs//360000}:{cs//6000%60:02d}:{cs//100%60:02d}.{cs%100:02d}"


STARTS = np.concatenate(([0], np.cumsum(DURATIONS)[:-1])).astype(float)
# Per-scene score: loudness, pulse rate (beats per second) and major-key weight.
# Tension builds through the race (5) and the errors (7); the climax (9) turns major.
SCORE_GAIN = [1.0, 1.0, 1.05, 1.15, 1.4, 1.1, 1.3, 1.15, 1.75, 1.35]
SCORE_PULSE = [.4, .4, .5, .5, 1.6, .5, .8, .5, .4, .4]
SCORE_MAJOR = [0, 0, 0, .2, .2, .2, 0, .5, 1, 1]


def _scene_curve(values, t):
    """Per-scene values, eased across a 2 s window at every scene boundary."""
    knots_t, knots_v = [], []
    for start, duration, value in zip(STARTS, DURATIONS, values):
        knots_t += [start+1, start+duration-1]
        knots_v += [value, value]
    return np.interp(t, knots_t, knots_v)


def make_ambient(target):
    sr = 48000
    minor = (110., 164.8138, 220., 261.6256)   # A minor
    major = (130.8128, 196., 261.6256, 329.6276)  # C major
    phase = 0.
    with wave.open(str(target), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(sr)
        for start in range(0,TOTAL,10):
            t = np.arange(start*sr,min(start+10,TOTAL)*sr,dtype=np.float64)/sr
            envelope = np.minimum(1,t/4)*np.minimum(1,(TOTAL-t)/5)*_scene_curve(SCORE_GAIN,t)
            weight = _scene_curve(SCORE_MAJOR,t)
            left = np.zeros(len(t))
            right = np.zeros(len(t))
            for j, (lo, hi) in enumerate(zip(minor, major)):
                modulation = .55+.45*np.sin(2*np.pi*(.018+j*.005)*t+j)
                for hz, w in ((lo, 1-weight), (hi, weight)):
                    left += .006*w*modulation*np.sin(2*np.pi*hz*t+.2*np.sin(.3*t))
                    right += .006*w*modulation*np.sin(2*np.pi*(hz+.12)*t+.2*np.sin(.3*t))
            # Soft pulses whose tempo follows the story (continuous phase).
            rate = _scene_curve(SCORE_PULSE,t)
            beats = phase+np.cumsum(rate)/sr
            phase = beats[-1]
            beat = np.mod(beats,1)/np.maximum(rate,1e-3)
            pitch = 440*(1-weight)+523.2511*weight
            pulse = .008*np.exp(-beat*5)*np.sin(2*np.pi*pitch*t)
            left += pulse
            right += pulse
            stereo = np.stack((left*envelope,right*envelope),axis=1)
            out.writeframes((np.clip(stereo,-1,1)*32767).astype("<i2").tobytes())


# --------------------------------------------------------------------------- sound effects
# All effects are synthesized here (no samples). Scenes log cue times while
# rendering (output/sfx/sceneNN.json); this mixes them under the narration.
def _env(n, attack, sr):
    a = max(1, int(attack*sr))
    env = np.ones(n)
    env[:a] = np.linspace(0, 1, a)
    return env


def synth(name, sr=48000, rng=np.random.default_rng(7)):
    if name in ("whoosh", "whoosh_soft"):
        n = int(.75*sr)
        noise = rng.standard_normal(n)
        # One-pole low-pass whose cutoff sweeps up then down.
        t = np.arange(n)/n
        cutoff = 300+2600*np.sin(np.pi*t)**2
        alpha = 1-np.exp(-2*np.pi*cutoff/sr)
        y = np.zeros(n)
        acc = 0.
        for i in range(n):
            acc += alpha[i]*(noise[i]-acc)
            y[i] = acc
        y *= np.sin(np.pi*t)**1.5
        y *= .5 if name == "whoosh_soft" else 1
        return y/np.max(np.abs(y))*.11
    if name == "tick":
        n = int(.05*sr); t = np.arange(n)/sr
        return .07*np.sin(2*np.pi*1800*t)*np.exp(-t*90)
    if name == "pop":
        n = int(.12*sr); t = np.arange(n)/sr
        f = 700-350*t/.12
        return .09*np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*30)*_env(n,.004,sr)
    if name == "beep":
        n = int(.22*sr); t = np.arange(n)/sr
        return .05*(np.sin(2*np.pi*988*t)+.4*np.sin(2*np.pi*1976*t))*np.exp(-t*12)*_env(n,.005,sr)
    if name == "ding":
        n = int(1.6*sr); t = np.arange(n)/sr
        y = sum(a*np.sin(2*np.pi*f*t)*np.exp(-t*d) for f,a,d in ((1046.5,.6,3),(2093,.25,5),(3140,.12,7)))
        return .09*y*_env(n,.003,sr)
    if name == "glitch":
        n = int(.35*sr); t = np.arange(n)/sr
        square = np.sign(np.sin(2*np.pi*(180+80*np.sin(2*np.pi*23*t))*t))
        gate = (np.sin(2*np.pi*31*t) > -.2).astype(float)
        return .045*square*gate*np.exp(-t*6)
    if name == "drop":
        n = int(.6*sr); t = np.arange(n)/sr
        f = 520*np.exp(-t*3.2)+90
        return .08*np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*4)*_env(n,.005,sr)
    if name == "riser":
        n = int(3.2*sr); t = np.arange(n)/sr
        f = 180*2**(t*1.1)
        tone = np.sin(2*np.pi*np.cumsum(f)/sr)
        hiss = rng.standard_normal(n)*.25
        return .05*(tone+hiss)*(t/t[-1])**2
    if name in ("chord", "chord_soft"):
        n = int(4.5*sr); t = np.arange(n)/sr
        y = sum(np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t) for f in (261.63,329.63,392.,523.25))
        env = np.minimum(1,t/.04)*np.exp(-t*.9)
        return (.05 if name == "chord" else .03)*y*env
    if name == "sparkle":
        n = int(.4*sr); t = np.arange(n)/sr
        f = rng.choice((1568.,1760.,2093.,2349.))
        return .04*np.sin(2*np.pi*f*t)*np.exp(-t*12)*_env(n,.002,sr)
    raise ValueError(f"Unknown sound effect {name}")


def make_effects(target, sr=48000, cue_folder=None):
    track = np.zeros((int(TOTAL*sr)+sr, 2))
    folder = cue_folder or ROOT / "output" / "sfx"
    count = 0
    cache = {}
    for index, start in enumerate(STARTS):
        path = folder / f"scene{index+1:02d}.json"
        if not path.exists():
            print(f"  (no sound-effect cues for scene {index+1}; render it first)", flush=True)
            continue
        for event in json.loads(path.read_text(encoding="utf-8")):
            name = event["name"]
            if name not in cache or name == "sparkle":
                cache[name] = synth(name)
            sound = cache[name]*event.get("gain",1.)
            pan = event.get("pan",0.)
            at = int((start+event["t"])*sr)
            end = min(len(track), at+len(sound))
            track[at:end,0] += sound[:end-at]*(1-max(0,pan))
            track[at:end,1] += sound[:end-at]*(1+min(0,pan))
            count += 1
    track = track[:int(TOTAL*sr)]
    with wave.open(str(target), "wb") as out:
        out.setnchannels(2); out.setsampwidth(2); out.setframerate(sr)
        out.writeframes((np.clip(track,-1,1)*32767).astype("<i2").tobytes())
    return count


def caption_chunks(sentence, width=104):
    """Avoid the one-word, quarter-second tails produced by greedy wrapping."""
    chunks = textwrap.wrap(sentence, width=width, break_long_words=False, break_on_hyphens=False)
    if len(chunks)>1 and len(chunks[-1])<34:
        words=chunks[-2].split()
        tail=chunks[-1].split()
        while len(" ".join(tail))<34 and len(words)>3:
            tail.insert(0,words.pop())
        chunks[-2],chunks[-1]=" ".join(words)," ".join(tail)
    return chunks


async def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice", default="vi-VN-HoaiMyNeural")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--edition", default="")
    args = parser.parse_args()
    AUDIO.mkdir(parents=True,exist_ok=True)
    if not Path(FFMPEG).exists():
        Path(FFMPEG).parent.mkdir(exist_ok=True)
        shutil.copy2(imageio_ffmpeg.get_ffmpeg_exe(),FFMPEG)
    output = edition_output(args.edition)
    output.mkdir(parents=True,exist_ok=True)
    audio_work = output/"audio" if args.edition else AUDIO
    audio_work.mkdir(exist_ok=True)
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
        destination = audio_work / f"scene{index+1:02d}.wav"
        run(["-i",source,"-af",f"atempo={tempo},adelay=1100,apad",
             "-t",allotted,"-ar",48000,"-ac",1,"-c:a","pcm_s16le",destination])
        metadata = json.loads(source.with_suffix(".json").read_text(encoding="utf-8"))
        for event in metadata["events"]:
            beginning = offset+lead+event["offset"]/1e7/tempo
            span = event["duration"]/1e7/tempo
            # Split long spoken sentences into legible two-line cues. Boundaries
            # come from TTS; internal splits distribute by spoken word count.
            chunks = caption_chunks(event["text"])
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
                  "Style: Default,Segoe UI Semibold,38,&H00FFFFFF,&H000000FF,&H00100804,&H00100804,0,0,0,0,100,100,0,0,1,2.4,0,2,80,80,22,1\n\n"
                  "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
    ass_events = [f"Dialogue: 0,{ass_stamp(a)},{ass_stamp(b)},Default,,0,0,0,,"+t.replace("\n",r"\N") for a,b,t in cues]
    (output/"subtitles.vi.ass").write_text(ass_header+"\n".join(ass_events)+"\n",encoding="utf-8")
    filelist = audio_work / "concat.txt"
    filelist.write_text("\n".join(f"file 'scene{i+1:02d}.wav'" for i in range(10))+"\n",encoding="utf-8")
    narration = audio_work / "narration.wav"
    run(["-f","concat","-safe",0,"-i",filelist,"-af","loudnorm=I=-18:TP=-2:LRA=7",
         "-ar",48000,"-ac",2,"-c:a","pcm_s16le",narration])
    ambient = audio_work / "ambient_original.wav"
    make_ambient(ambient)
    effects = audio_work / "effects.wav"
    print(f"Sound effects: {make_effects(effects,cue_folder=output/'sfx')} cues",flush=True)
    run(["-i",narration,"-i",ambient,"-i",effects,"-filter_complex",
         "[0:a][1:a][2:a]amix=inputs=3:normalize=0,alimiter=limit=0.95:level=false[a]",
         "-map","[a]","-t",TOTAL,"-ar",48000,"-c:a","pcm_s16le",output/"soundtrack.wav"])
    (output/"timeline.json").write_text(json.dumps(timeline,ensure_ascii=False,indent=2),encoding="utf-8")
    (output/"narration.vi.txt").write_text("\n\n".join(f"{i+1:02d}. {TITLES[i]}\n{t}" for i,t in enumerate(NARRATION)),encoding="utf-8")
    print(f"Soundtrack: {duration(output/'soundtrack.wav'):.3f}s, {len(cues)} subtitle cues",flush=True)

if __name__ == "__main__":
    asyncio.run(main())
