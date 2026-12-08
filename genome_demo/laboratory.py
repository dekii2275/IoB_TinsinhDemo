"""Photorealistic opening plate with editable Vietnamese annotations.

The synthetic photograph is a visual illustration, not experimental evidence.
Optical details and all teaching labels remain separate, editable Manim layers.
"""
from pathlib import Path

import numpy as np
from manim import *

PLATE = Path(__file__).resolve().parents[1] / "assets" / "laboratory_realistic_v2.png"
INK, MUTED, TEAL = "#10223A", "#5B6F88", "#0D9488"


def text(value, size, color=INK):
    return Text(value, font="Segoe UI", font_size=size, color=color)


def panel(width, height, center, color, radius=.12):
    return RoundedRectangle(width=width, height=height, corner_radius=radius,
                            fill_color=color, fill_opacity=1, stroke_width=0).move_to(center)


def lab_scene():
    """Return (mixed raster/vector Group, eyepiece marker).

    All optical landmarks are children of the group, so the focus target follows
    the same entrance, drift and zoom transformations as the photograph.
    """
    photo = ImageMobject(str(PLATE)).scale_to_fit_height(4.95)
    photo.move_to([6.55-photo.width/2, -.18, 0])
    left, top = photo.get_left()[0], photo.get_top()[1]

    def point(u, v):
        return np.array([left+u*photo.width, top-v*photo.height, 0])

    shadow = panel(13.1, 4.95, [.035, -.235, 0], "#CFDCE6")
    paper = panel(13.1, 4.95, [0, -.18, 0], "#FFFFFF")
    copy = VGroup()

    def left_text(value, size, y, color=INK):
        item = text(value, size, color)
        if item.width > left+6.55-.7:
            item.scale_to_fit_width(left+6.55-.7)
        item.move_to([-6.16+item.width/2, y, 0])
        copy.add(item)
        return item

    left_text("Quan sát\nvi khuẩn E. coli", 29, 1.16)
    left_text("dưới kính hiển vi quang học", 18, .22, MUTED)
    copy.add(Line([-6.15, -.29, 0], [left-.38, -.29, 0], color="#DCE7ED", stroke_width=1))
    for number, title, detail, y in (
        ("01", "Đặt mẫu", "Lam kính dưới vật kính", -.69),
        ("02", "Lấy nét", "Điều chỉnh núm tiêu cự", -1.35),
    ):
        copy.add(panel(.38, .38, [-5.96, y, 0], "#E1F3F0", .08),
                 text(number, 13, TEAL).move_to([-5.96, y, 0]))
        heading = text(title, 18).move_to([-5.57, y+.10, 0], aligned_edge=LEFT)
        caption = text(detail, 13, MUTED).move_to([-5.57, y-.17, 0], aligned_edge=LEFT)
        copy.add(heading, caption)

    left_text("Ảnh minh họa tạo bằng AI", 11, -2.40, MUTED)

    eyepiece = Dot(point(.455, .264), radius=.001, fill_opacity=0)
    stage_point = point(.577, .574)
    annotations = VGroup()
    for title, uv, label_v, width in (
        ("Thị kính", (.455, .264), .19, 1.32),
        ("Vật kính", (.574, .515), .39, 1.38),
        ("Lam kính chứa mẫu", (.577, .574), .61, 2.35),
    ):
        target = point(*uv)
        anchor = point(.845, label_v)
        start = anchor+LEFT*(width/2+.06)
        elbow = np.array([start[0]-.22, target[1], 0])
        leader = VMobject(stroke_color="#C8FAF0", stroke_width=1.6)
        leader.set_points_as_corners([start, elbow, target])
        plate = panel(width, .36, anchor, "#153A43", .06)
        caption = text(title, 13, "#FFFFFF").move_to(anchor)
        annotations.add(leader, Dot(target, radius=.032, color="#99F6E4"), plate, caption)

    # An outlined highlight avoids recoloring or distorting the photograph.
    focus = Ellipse(width=.59, height=.19, stroke_color="#5EEAD4", stroke_width=2,
                    fill_opacity=0).move_to(stage_point)
    lab = Group(shadow, paper, photo, copy, annotations, focus, eyepiece)
    lab.stage_highlight = focus
    lab.eyepiece = eyepiece
    return lab, eyepiece
