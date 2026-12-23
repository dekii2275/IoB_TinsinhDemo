"""Render the annotated opening at full resolution for layout review.

Run: python -m manim render -s -r 1920,1080 backend/scripts/preview_laboratory.py LaboratoryPreview
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from genome_demo.video.scenes import FilmScene, pill
from genome_demo.video.laboratory import lab_scene


class LaboratoryPreview(FilmScene):
    number = 1

    def construct(self):
        from genome_demo.video.scenes import txt, TEAL
        self.add(txt("φX174: BỘ GEN ADN ĐẦU TIÊN",30).move_to([0,2.76,0]))
        lab, _ = lab_scene()
        self.add(lab, pill("KÍNH HIỂN VI QUANG HỌC",TEAL,width=3.35).move_to([-4.42,-1.97,0]))
