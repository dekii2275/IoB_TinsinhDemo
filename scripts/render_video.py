"""Render/resume individual scenes, assemble MP4, burn Vietnamese subtitles."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import av
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont
from genome_demo.story import DURATIONS,TITLES


def edition_output(edition=""):
    if edition and not re.fullmatch(r"[a-zA-Z0-9_-]+", edition):
        raise ValueError("Edition must contain only letters, numbers, hyphens or underscores")
    return ROOT/"output"/edition if edition else ROOT/"output"


def probe(path):
    with av.open(str(path)) as container:
        info={"duration":container.duration/av.time_base,"streams":[]}
        for stream in container.streams:
            context=stream.codec_context
            row={"type":stream.type,"codec":context.name if context else "unknown"}
            if stream.type=="video":
                row.update(width=stream.width,height=stream.height,frames=stream.frames,
                           fps=float(stream.average_rate),duration=float(stream.duration*stream.time_base))
            if stream.type=="audio":
                row.update(sample_rate=stream.codec_context.sample_rate,
                           channels=stream.codec_context.channels)
            info["streams"].append(row)
        return info


def poster(video,destination,seconds):
    with av.open(str(video)) as container:
        stream=container.streams.video[0]
        container.seek(int(seconds/stream.time_base),stream=stream,backward=True)
        for frame in container.decode(stream):
            if float(frame.pts*stream.time_base)>=seconds:
                frame.to_image().save(destination)
                return
    raise RuntimeError(f"No frame at {seconds}s in {video}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser=argparse.ArgumentParser()
    parser.add_argument("--quality",choices=("preview","full"),default="full")
    parser.add_argument("--scenes",nargs="+",type=int,default=list(range(1,11)))
    parser.add_argument("--skip-render",action="store_true")
    parser.add_argument("--force",action="store_true")
    parser.add_argument("--edition",default="",help="Keep a named export and its renders separate from the original")
    args=parser.parse_args()
    full=args.quality=="full"
    width,height,fps=(1920,1080,30) if full else (960,540,15)
    tools=ROOT/".tools"
    tools.mkdir(exist_ok=True)
    ffmpeg=tools/"ffmpeg.exe"
    if not ffmpeg.exists():
        shutil.copy2(imageio_ffmpeg.get_ffmpeg_exe(),ffmpeg)
    environment=os.environ.copy()
    environment["PATH"]=str(tools)+os.pathsep+environment.get("PATH","")
    environment["PYTHONIOENCODING"]="utf-8"
    environment["PYTHONPATH"]=str(ROOT)
    out=edition_output(args.edition)
    out.mkdir(parents=True,exist_ok=True)
    media=ROOT/"media"/args.edition if args.edition else ROOT/"media"
    folder=media/"videos"/"scenes"/f"{height}p{fps}"
    environment["GENOME_DEMO_OUTPUT"]=str(out)
    def run(arguments):
        subprocess.run([str(ffmpeg),"-hide_banner","-loglevel","error","-y",*map(str,arguments)],
                       cwd=ROOT,check=True,env=environment)
    sources=[ROOT/"genome_demo"/"scenes.py",ROOT/"genome_demo"/"illustrations.py",
             ROOT/"genome_demo"/"laboratory.py",
             ROOT/"genome_demo"/"microscopy.py",
             ROOT/"genome_demo"/"visual_theme.py",
             ROOT/"results"/"experiments.json",ROOT/"manim.cfg",
             *sorted((ROOT/"assets").glob("*.png"))]
    fingerprint=hashlib.sha256(b"".join(p.read_bytes() for p in sources)).hexdigest()
    for number in args.scenes:
        if not 1<=number<=10:
            parser.error("Scene numbers must be between 1 and 10")
        target=folder/f"Scene{number:02d}.mp4"
        signature=target.with_suffix(".sha256")
        if not args.skip_render:
            if not args.force and target.exists() and signature.exists() and signature.read_text()==fingerprint:
                print(f"Using rendered Scene{number:02d}",flush=True)
            else:
                log=out/f"render_scene{number:02d}_{args.quality}.log"
                print(f"Rendering Scene{number:02d}: {TITLES[number-1]} ({DURATIONS[number-1]}s)",flush=True)
                command=[sys.executable,"-m","manim","render","--format","mp4","-r",f"{width},{height}",
                         "--fps",str(fps),"--verbosity","ERROR","--progress_bar","none",
                         "--media_dir",str(media),
                         "genome_demo/scenes.py",f"Scene{number:02d}"]
                with log.open("w",encoding="utf-8") as handle:
                    result=subprocess.run(command,cwd=ROOT,env=environment,stdout=handle,stderr=subprocess.STDOUT)
                if result.returncode:
                    print(log.read_text(encoding="utf-8",errors="replace")[-6000:])
                    raise RuntimeError(f"Render failed; see {log}")
                signature.write_text(fingerprint)
        if not target.exists():
            raise FileNotFoundError(target)
        metadata=probe(target)
        video=next(s for s in metadata["streams"] if s["type"]=="video")
        if abs(video["duration"]-DURATIONS[number-1])>1/fps+.002:
            raise ValueError(f"Scene{number:02d}: wrong duration {video['duration']}")
        print(f"Verified Scene{number:02d}: {video['width']}x{video['height']}, {video['frames']} frames",flush=True)
    if sorted(args.scenes)!=list(range(1,11)):
        return
    soundtrack=out/"soundtrack.wav"
    subtitles=out/"subtitles.vi.srt"
    if not soundtrack.exists() or not subtitles.exists():
        print("Visual scenes ready. Run scripts/build_audio.py, then render_video.py --skip-render to finalize.",flush=True)
        return
    filelist=out/f"video_concat_{args.quality}.txt"
    filelist.write_text("\n".join(f"file '{(folder/f'Scene{i:02d}.mp4').as_posix()}'" for i in range(1,11)),encoding="utf-8")
    silent=out/("visuals_1080p.mp4" if full else "visuals_preview.mp4")
    run(["-f","concat","-safe",0,"-i",filelist,"-c","copy","-an",silent])
    final=out/("From_Fragments_to_Genome_1080p.mp4" if full else "From_Fragments_to_Genome_preview.mp4")
    # ASS has an explicit 1920x1080 coordinate system, so font size and safe
    # margins remain correct at every resolution. Relative path avoids the
    # Windows drive-colon escape issue in FFmpeg's filter expression.
    subtitle_path=(out/"subtitles.vi.ass").relative_to(ROOT).as_posix()
    subtitle_filter=f"tpad=stop_mode=clone:stop_duration=1,ass={subtitle_path}"
    print("Mixing speech + ambient, burning subtitles and writing chapters",flush=True)
    chapterfile=out/"chapters.ffmetadata"
    chapterlines=[";FFMETADATA1","title=From Fragments to Genome","artist=Bin · Đức · Duyên"]
    start=0
    for index,seconds in enumerate(DURATIONS):
        chapterlines.extend(["[CHAPTER]","TIMEBASE=1/1000",f"START={start*1000}",f"END={(start+seconds)*1000}",f"title={index+1:02d}. {TITLES[index]}"])
        start+=seconds
    chapterfile.write_text("\n".join(chapterlines)+"\n",encoding="utf-8")
    # Captions are already burned into the picture. Keep the editable SRT as a
    # sidecar: an embedded text track can be auto-enabled by MP4 players, showing
    # the same sentence a second time over the illustration.
    run(["-i",silent,"-i",soundtrack,"-f","ffmetadata","-i",chapterfile,
         "-map","0:v:0","-map","1:a:0","-map_metadata","2","-map_chapters","2",
         "-vf",subtitle_filter,"-c:v","libx264","-preset","fast","-crf","19","-pix_fmt","yuv420p",
         "-c:a","aac","-b:a","192k",
         "-t",sum(DURATIONS),"-movflags","+faststart",final])
    metadata=probe(final)
    metadata["file"]=final.name
    metadata["bytes"]=final.stat().st_size
    metadata["sha256"]=hashlib.file_digest(final.open("rb"),"sha256").hexdigest()
    (out/"video_info.json").write_text(json.dumps(metadata,indent=2),encoding="utf-8")
    # Actual decoded frames for visual QA, including burned-in subtitles.
    stills=out/"stills"
    stills.mkdir(exist_ok=True)
    offset=0
    for index,seconds in enumerate(DURATIONS):
        poster(final,stills/f"scene{index+1:02d}.jpg",offset+seconds-3)
        offset+=seconds
    sheet=Image.new("RGB",(1920,1300),"#091321")
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf",22)
    for index in range(10):
        x=(index%2)*960
        y=(index//2)*260
        frame=Image.open(stills/f"scene{index+1:02d}.jpg").resize((460,259))
        # Arrange two 960-wide cells, with a readable scene label beside each.
        sheet.paste(frame,(x,y))
        draw.text((x+480,y+85),f"{index+1:02d}\n"+"\n".join(TITLES[index].split(" / ")),font=font,fill="#F0F6FF")
    sheet.save(out/"storyboard.jpg",quality=93)
    poster(final,out/"poster.jpg",4.4)
    print(f"DONE: {final}\n{json.dumps(metadata,indent=2)}",flush=True)

if __name__=="__main__":
    main()
