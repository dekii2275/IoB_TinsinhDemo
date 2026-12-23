"""FFmpeg access and media inspection shared by the render, audio and verify scripts."""
import re
import shutil

import av
import imageio_ffmpeg

from genome_demo.paths import OUTPUT, TOOLS

FFMPEG = TOOLS / "ffmpeg.exe"


def ensure_ffmpeg():
    """Copy the bundled FFmpeg into .tools on first use."""
    TOOLS.mkdir(exist_ok=True)
    if not FFMPEG.exists():
        shutil.copy2(imageio_ffmpeg.get_ffmpeg_exe(), FFMPEG)
    return FFMPEG


def edition_output(edition=""):
    if edition and not re.fullmatch(r"[a-zA-Z0-9_-]+", edition):
        raise ValueError("Edition must contain only letters, numbers, hyphens or underscores")
    return OUTPUT/edition if edition else OUTPUT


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
