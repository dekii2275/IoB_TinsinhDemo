"""Static QA plates for the optical field, resolution comparison and cutaway.

python -m manim render -s -r 1920,1080 backend/scripts/preview_microscopy.py OpticalPreview ResolutionPreview CellCutawayPreview
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import numpy as np
from manim import *
from genome_demo.video.scenes import Scene01, label, pill, art, TEAL, MUTED, PINK_TEXT, VIOLET_TEXT, GOLD, PURPLE


class OpticalPreview(Scene01):
    def construct(self):
        self.add(label("φX174: BỘ GEN ADN ĐẦU TIÊN",[0,2.76,0],30))
        field,_ = art.microscope_field([0,-.1,0],2.25)
        self.add(field,self.badge("≈ 12 µm",caption="TRƯỜNG NHÌN"))
        self.add(label("vi khuẩn E. coli",[-4.6,.65,0],26,PINK_TEXT),
                 label("trực khuẩn, dài khoảng 2 µm",[-4.6,.18,0],18,MUTED),
                 pill("GRAM ÂM: BẮT MÀU HỒNG",PINK_TEXT).move_to([-4.6,-.42,0]))


class ResolutionPreview(Scene01):
    def construct(self):
        self.add(label("φX174: BỘ GEN ADN ĐẦU TIÊN",[0,2.76,0],30))
        field,_ = art.microscope_field([0,-.1,0],2.25)
        self.add(field.scale(.8).move_to([-3.5,-.1,0]),self.badge("≈ 12 µm",caption="TRƯỜNG NHÌN"))
        x0,scale = -.6,5.6/200
        self.add(label("GIỚI HẠN PHÂN GIẢI",[2.2,1.45,0],22),
                 label("kính hiển vi quang học ≈ 200 nm",[2.2,.92,0],18,MUTED),
                 Line([x0,.5,0],[x0+200*scale,.5,0],color=GOLD,stroke_width=16),
                 label("φX174 ≈ 25 nm",[2.2,-.1,0],18,VIOLET_TEXT),
                 Line([x0,-.52,0],[x0+25*scale,-.52,0],color=PURPLE,stroke_width=16),
                 art.phage_glyph(np.array([x0+25*scale+.35,-.52,0]),.16),
                 label("kính hiển vi điện tử  < 1 nm",[2.2,-1.12,0],18,TEAL),
                 pill("CẦN KÍNH HIỂN VI ĐIỆN TỬ",TEAL).move_to([2.2,-1.75,0]))


class CellCutawayPreview(Scene01):
    def construct(self):
        self.add(label("φX174: BỘ GEN ADN ĐẦU TIÊN",[0,2.76,0],30))
        cell,dock = art.bacterium_closeup()
        self.add(cell,*(art.phage_glyph(p,.24) for p in dock),self.badge("≈ 3 µm"),
                 label("φX174 bám vào bề mặt vi khuẩn",[-3.6,2.0,0],24,VIOLET_TEXT),
                 label("E. coli, hình cắt dọc",[-4.6,1.57,0],18,PINK_TEXT))
