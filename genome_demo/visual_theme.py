"""Cinematic, code-drawn art direction; the original right-hand helix is retained."""
from pathlib import Path
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
BG, PANEL, BORDER = "#091321", "#12253A", "#31485F"
FG, MUTED = "#F0F6FF", "#A5B8CE"
TEAL, PURPLE, RED, GOLD, BLUE = "#50DCC8", "#B69AFF", "#FF6885", "#F7C676", "#80B8FF"
BASE = {"A": "#65DCAA", "T": "#FF829B", "G": "#87BCFF", "C": "#F7C676"}


def background(width=1920, height=1080):
    target = ROOT / "assets" / "background_cinematic_v1.png"
    if target.exists():
        return target
    xx, yy = np.meshgrid(np.arange(width), np.arange(height))
    plate = np.zeros((height, width, 3), dtype=np.float32)
    plate[:] = (8, 16, 29)
    for cx, cy, radius, colour, strength in (
        (1500, 350, 740, (17, 72, 80), .52),
        (100, 830, 720, (48, 30, 87), .42),
        (820, 180, 680, (24, 45, 73), .4),
    ):
        weight = strength*np.exp(-((xx-cx)**2+(yy-cy)**2)/(2*(radius/1.6)**2))[..., None]
        plate = plate*(1-weight)+np.array(colour)*weight
    base = Image.fromarray(plate.clip(0, 255).astype("uint8")).convert("RGBA")
    overlay = Image.new("RGBA", (width, height))
    draw = ImageDraw.Draw(overlay)
    # The same position, size, phase and rungs as the existing right-hand DNA.
    # Only its colours/contrast adapt to the darker plate.
    sx, sy = width/1920, height/1080
    for t in np.linspace(0, 1, 320):
        y = (120+t*800)*sy
        phase = t*7*math.pi
        for x, colour in ((1810+46*math.sin(phase), (80, 220, 200, 90)),
                          (1810-46*math.sin(phase), (182, 154, 255, 85))):
            x *= sx
            draw.ellipse((x-3*sx, y-3*sy, x+3*sx, y+3*sy), fill=colour)
    for t in np.linspace(0, 1, 34):
        y = (120+t*800)*sy
        phase = t*7*math.pi
        draw.line(((1810+46*math.sin(phase))*sx, y,
                   (1810-46*math.sin(phase))*sx, y), fill=(133, 166, 191, 60), width=2)
    # Sparse structure at the left edge leaves the teaching area uncluttered.
    for i in range(13):
        y = (130+i*64)*sy
        draw.line((0, y, 34*sx, y), fill=(128, 184, 255, 35), width=1)
    overlay = overlay.filter(ImageFilter.GaussianBlur(.45))
    base = Image.alpha_composite(base, overlay)
    strip = Image.new("RGBA", (width, height))
    sd = ImageDraw.Draw(strip)
    sd.rectangle((0, 950*sy, width, height), fill=(5, 11, 21, 245))
    base = Image.alpha_composite(base, strip)
    base.convert("RGB").save(target)
    return target
