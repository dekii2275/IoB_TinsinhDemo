"""Ten Manim scenes. All non-toy counters are read from experiments.json.

On-screen text is Vietnamese. Every scene opens with a title zoom and closes
with a "camera push" (content scales up and fades), so consecutive scene
files cut together as one continuous zoom-through transition.
"""
from pathlib import Path
import json
import math
import random
import numpy as np
from manim import *
from genome_demo.assembly import simulate_reads
from genome_demo.story import DURATIONS, TITLES
from genome_demo import illustrations as art
BACKGROUND = art.ensure_background()

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "results" / "experiments.json").read_text(encoding="utf-8"))
REF = "".join(l.strip() for l in (ROOT/"data"/"NC_001422.1.fasta").read_text().splitlines() if not l.startswith(">"))
BG, PANEL, BORDER = "#EEF4FB", "#FFFFFF", "#C9D6E6"
FG, MUTED = "#10223A", "#5B6F88"
TEAL, PURPLE, RED, GOLD, BLUE = "#0D9488", "#7C3AED", "#E11D48", "#D97706", "#2563EB"
PINK_TEXT, VIOLET_TEXT = "#BE185D", "#6D28D9"
BASE = {"A":"#16A34A","T":"#E11D48","G":"#2563EB","C":"#D97706"}
FONT = "Segoe UI"
config.background_color = BG


def vn(value, decimals=0):
    """Vietnamese number format: dot for thousands, comma for decimals."""
    text = f"{value:,.{decimals}f}"
    return text.replace(",", "§").replace(".", ",").replace("§", ".")


def txt(text, size=24, color=FG, width=None, **kwargs):
    obj = Text(str(text), font=kwargs.pop("font",FONT), font_size=size, color=color, **kwargs)
    if width and obj.width > width:
        obj.scale_to_fit_width(width)
    return obj


def label(text, position, size=24, color=FG, width=None):
    return txt(text,size,color,width).move_to(position)


def box(width, height, center, color=BORDER, fill=PANEL, radius=.16, shadow=True):
    card = RoundedRectangle(width=width,height=height,corner_radius=radius,
                            stroke_color=color,stroke_width=1.5,fill_color=fill,fill_opacity=1).move_to(center)
    if not shadow:
        return card
    drop = RoundedRectangle(width=width,height=height,corner_radius=radius,stroke_width=0,
                            fill_color="#1E3A5F",fill_opacity=.08).move_to(center).shift([.04,-.07,0])
    return VGroup(drop,card)


def metric(title, value, unit="", color=TEAL, width=3.6, height=1.3):
    bg = box(width,height,ORIGIN)
    head = label(title.upper(), [0,height*.28,0],16,MUTED,width-.35)
    main = label(value,[0,-.03,0],34,color,width-.35)
    foot = label(unit,[0,-height*.33,0],15,MUTED,width-.35)
    return VGroup(bg,head,main,foot)


def dna(sequence, size=28, spacing=.04):
    return VGroup(*(txt(base,size,BASE.get(base,FG),font="Consolas") for base in sequence)).arrange(RIGHT,buff=spacing)


def pill(text, color=TEAL, width=None):
    text_obj = txt(text,16,color)
    bg = box(width or text_obj.width+.36,.42,ORIGIN,color=color,fill=PANEL,radius=.12,shadow=False)
    return VGroup(bg,text_obj)


def arrow_between(a,b,color=TEAL,width=2,tip=.12,buff=.12):
    return Arrow(a,b,buff=buff,color=color,stroke_width=width,max_tip_length_to_length_ratio=tip)


def graph_view(name, center=ORIGIN, width=5.2, height=3.2, color=TEAL):
    payload = json.loads((ROOT/"results"/"graphs"/f"{name}.json").read_text(encoding="utf-8"))
    positions = {n["id"]:np.array([n["x"]*width/2,n["y"]*height/2,0])+center for n in payload["nodes"]}
    lines = VGroup(*(Line(positions[e["source"]],positions[e["target"]],
                          color=color,stroke_width=.8,stroke_opacity=.45) for e in payload["edges"]))
    dots = VGroup(*(Dot(positions[n["id"]],radius=.024 if not n["branch"] else .038,
                       color=color if not n["branch"] else GOLD) for n in payload["nodes"]))
    return VGroup(lines,dots),payload


def chart(rows, field, title, unit, center, width=5.8, height=2.8):
    """Measured line chart with a zero baseline and explicit numeric tick labels."""
    x0,y0 = center[0]-width/2,center[1]-height/2
    y_max = max(r[field] for r in rows)*1.15 or 1
    axes = VGroup(Line([x0,y0,0],[x0+width,y0,0],color=BORDER),
                  Line([x0,y0,0],[x0,y0+height,0],color=BORDER))
    for value in (0,y_max/2,y_max):
        y = y0+height*value/y_max
        axes.add(Line([x0,y,0],[x0+width,y,0],color=BORDER,stroke_width=.7))
        axes.add(label(vn(value),[x0-.3,y,0],13,MUTED))
    axes.add(label(f"{title} ({unit})",[center[0],y0+height+.4,0],22,width=width))
    series = VGroup()
    for algorithm,color in (("overlap",PURPLE),("debruijn",TEAL)):
        subset = [r for r in rows if r["algorithm"]==algorithm]
        points = [np.array([x0+width*(r["coverage"]-5)/25,y0+height*r[field]/y_max,0]) for r in subset]
        group = VGroup(*(Line(a,b,color=color,stroke_width=3) for a,b in zip(points,points[1:])),
                       *(Dot(p,color=color,radius=.055) for p in points))
        series.add(group)
    for coverage in (5,10,20,30):
        axes.add(label(f"{coverage}x",[x0+width*(coverage-5)/25,y0-.25,0],16,MUTED))
    return axes,series


class FilmScene(Scene):
    number = 0
    title = ""
    INTRO, OUTRO = .8, .8

    @property
    def seconds(self):
        return DURATIONS[self.number-1]

    def setup(self):
        self.camera.background_color = BG
        self.add(ImageMobject(str(BACKGROUND)).scale_to_fit_height(config.frame_height).move_to(ORIGIN))
        self.add(txt("PHÒNG LẮP RÁP GEN",18,TEAL).move_to([-5.45,3.55,0]))
        self.add(txt("TỪ MẢNH GHÉP ĐẾN BỘ GEN",16,MUTED).move_to([0,3.55,0]))
        self.add(txt(f"{self.number:02d} / 10",18,MUTED).move_to([6.0,3.55,0]))
        self.add(Line([-6.65,3.22,0],[6.65,3.22,0],color=BORDER,stroke_width=1))
        self.add(Line([-6.65,-2.97,0],[6.65,-2.97,0],color=BORDER,stroke_width=1))
        if self.number > 1:
            self.add(Line([-6.65,-2.97,0],[-6.65+13.3*(self.number-1)/10,-2.97,0],color=TEAL,stroke_width=3))
        # Subtitle band is intentionally reserved below y=-3.1.
        self.chrome = list(self.mobjects)
        self.finished = False
        self.events = []

    def sfx(self, name, delay=0., gain=1., pan=0.):
        """Log a sound-effect cue (seconds from scene start) for build_audio.py."""
        self.events.append({"t":round(self.time+delay,3),"name":name,"gain":gain,"pan":pan})

    @staticmethod
    def _frames(seconds):
        # Manim renders ceil(run_time*fps) frames; snapping to whole frames keeps
        # self.time equal to the real frame count, so scene lengths stay exact.
        fps = config.frame_rate
        return max(1,round(seconds*fps))/fps-1e-6

    def play(self,*animations,**kwargs):
        if "run_time" in kwargs:
            kwargs["run_time"] = self._frames(kwargs["run_time"])
        return super().play(*animations,**kwargs)

    def wait(self,duration=DEFAULT_WAIT_TIME,**kwargs):
        # A frozen-frame wait writes floor(duration*fps) frames; rendering it as a
        # normal animation keeps the frame count equal to self._frames().
        kwargs.setdefault("frozen_frame",False)
        return super().wait(self._frames(duration),**kwargs)

    def construct(self):
        self.chapter = txt(self.title or TITLES[self.number-1],30,width=12.6).move_to([0,2.76,0])
        progress = Line([-6.65+13.3*(self.number-1)/10,-2.97,0],[-6.65+13.3*self.number/10,-2.97,0],
                        color=TEAL,stroke_width=3)
        self.sfx("whoosh_soft",gain=.6)
        self.play(FadeIn(self.chapter,scale=1.25),Create(progress),run_time=self.INTRO)
        self.chrome += [self.chapter,progress]
        self.body()
        self.finish()
        folder = ROOT/"output"/"sfx"
        folder.mkdir(parents=True,exist_ok=True)
        (folder/f"scene{self.number:02d}.json").write_text(json.dumps(self.events,indent=1),encoding="utf-8")

    def body(self):
        raise NotImplementedError

    # --- camera-style helpers (content layer only; header/footer stay fixed) ---
    def content(self):
        return [m for m in self.mobjects if m not in self.chrome and not isinstance(m,ValueTracker)]

    def push_out(self, mobjects, factor=1.35, center=ORIGIN):
        """Animations that fly content toward the viewer and fade it away."""
        return [m.animate.scale(factor,about_point=np.array(center)).set_opacity(0) for m in mobjects]

    def zoom_swap(self, new=None, run_time=.9, factor=1.35, center=ORIGIN, extra=(), new_scale=None):
        old = self.content()
        animations = self.push_out(old,factor,center)
        if new is not None:
            animations.append(FadeIn(new,scale=new_scale or (.7 if factor >= 1 else 1.5)))
        self.sfx("whoosh",gain=.8 if run_time >= .8 else .55)
        self.play(*animations,*extra,run_time=run_time)
        self.remove(*old)

    def clear_content(self,run_time=.75):
        if self.content():
            self.zoom_swap(None,run_time)

    def drift(self, seconds, factor=1.04, center=ORIGIN):
        """Slow Ken Burns push so long holds never look frozen."""
        items = self.content()
        if seconds <= 0:
            return
        if not items or seconds < 1.2:
            self.wait(seconds)
            return
        self.play(*(m.animate.scale(factor,about_point=np.array(center)) for m in items),
                  run_time=seconds,rate_func=linear)

    def note(self,text,color=MUTED):
        return label(text,[0,-2.65,0],16,color,12.8)

    def finish(self):
        if self.finished:
            return
        self.finished = True
        remaining = self.seconds-self.time-self.OUTRO
        if remaining < -.02:
            raise ValueError(f"Scene {self.number} is {-remaining:.2f}s too long")
        self.drift(remaining,1.035)
        old = self.content()
        self.sfx("whoosh",gain=.7)
        self.play(*self.push_out(old,1.4),FadeOut(self.chapter,scale=.85),run_time=self.OUTRO,rate_func=rush_into)
        self.remove(*old)


class Scene01(FilmScene):
    number = 1

    def badge(self, text):
        return VGroup(label("KHUNG HÌNH",[5.55,2.18,0],13,MUTED),pill(text,BLUE,width=2.0).move_to([5.55,1.82,0]))

    def swap_badge(self, old, text):
        new = self.badge(text)
        return new,[FadeOut(old,shift=UP*.15),FadeIn(new,shift=UP*.15)]

    def gel(self, center):
        """Sanger ladder for the first 30 bases. Shortest fragments run farthest,
        so the sequence reads from the bottom of the gel upward."""
        cx,cy = center[0],center[1]
        panel = box(2.3,3.5,center)
        lanes = {"A":-.78,"C":-.26,"G":.26,"T":.78}
        heads = VGroup(*(txt(b,22,BASE[b],font="Consolas").move_to([cx+x,cy+1.48,0]) for b,x in lanes.items()))
        caption = label("bản gel Sanger · đọc từ dưới lên",[cx,cy-1.98,0],15,MUTED)
        bands = VGroup(*(RoundedRectangle(width=.4,height=.05,corner_radius=.02,stroke_width=0,
                                          fill_color=BASE[b],fill_opacity=.95)
                         .move_to([cx+lanes[b],cy-1.45+i*.088,0]) for i,b in enumerate(REF[:30])))
        arrow = Arrow([cx+1.32,cy-1.4,0],[cx+1.32,cy+1.1,0],buff=0,color=MUTED,stroke_width=2,
                      max_tip_length_to_length_ratio=.08)
        return VGroup(VGroup(panel,heads,caption,arrow),bands)

    def body(self):
        # 1. Lab: a (generic, illustrated) scientist at a light microscope.
        lab,eyepiece = art.lab_scene()
        lab.scale_to_fit_height(4.75).move_to([-.2,-.25,0])
        tag = pill("PHÒNG THÍ NGHIỆM  ·  hình minh họa",TEAL).move_to([-4.5,2.05,0])
        badge = self.badge("≈ 2 m")
        self.play(LaggedStart(*(FadeIn(part,scale=.92) for part in lab),lag_ratio=.12),FadeIn(tag),FadeIn(badge),run_time=1.3)
        chrome = self.chrome
        self.chrome = chrome+[badge]
        self.play(Indicate(lab[2][2],color="#FDE68A",scale_factor=1.25),run_time=1.0)
        self.drift(.6,1.04,eyepiece.get_center())

        # 2. Bright-field view of E. coli (light microscope).
        field,rods = art.microscope_field([0,-.1,0],2.25)
        field_label = VGroup(label("vi khuẩn E. coli",[-4.6,.4,0],26,PINK_TEXT),
                             label("dạng que, dài khoảng 2 µm",[-4.6,-.05,0],18,MUTED),
                             label("kính hiển vi quang học",[-4.6,-.45,0],16,MUTED))
        badge2,swap = self.swap_badge(badge,"≈ 30 µm")
        arrival = VGroup(field,field_label)
        self.zoom_swap(arrival,run_time=1.2,factor=10,center=eyepiece.get_center(),new_scale=.12,extra=swap)
        self.remove(arrival)
        self.add(field,field_label)
        self.chrome = chrome+[badge2]
        self.play(*(r.animate.shift([random.Random(i).uniform(-.08,.08),random.Random(i+50).uniform(-.08,.08),0])
                    .rotate(random.Random(i+9).uniform(-.25,.25)) for i,r in enumerate(rods)),run_time=1.2,rate_func=there_and_back)

        # 3. Resolution limit: light cannot resolve φX174, so switch to an electron microscope.
        self.play(field.animate.scale(.8).move_to([-3.5,-.1,0]),FadeOut(field_label),run_time=.8)
        x0 = -.6
        scale_nm = 5.6/200
        ruler = VGroup(
            label("GIỚI HẠN PHÂN GIẢI",[x0+2.8,1.45,0],22),
            label("kính hiển vi quang học  ≈ 200 nm",[x0+2.8,.92,0],18,MUTED),
            Line([x0,.5,0],[x0+200*scale_nm,.5,0],color=GOLD,stroke_width=16),
            label("φX174  ≈ 25 nm  (nhỏ hơn khoảng 8 lần)",[x0+2.8,-.1,0],18,VIOLET_TEXT),
            Line([x0,-.52,0],[x0+25*scale_nm,-.52,0],color=PURPLE,stroke_width=16),
            label("kính hiển vi điện tử: phân giải dưới 1 nm",[x0+2.8,-1.12,0],18,TEAL))
        glyph = art.phage_glyph([x0+25*scale_nm+.35,-.52,0],.16)
        self.play(FadeIn(ruler[0]),FadeIn(ruler[1]),GrowFromEdge(ruler[2],LEFT),run_time=1.1)
        self.play(FadeIn(ruler[3]),GrowFromEdge(ruler[4],LEFT),FadeIn(glyph,scale=.5),run_time=1.0)
        switch = pill("→  CHUYỂN SANG KÍNH HIỂN VI ĐIỆN TỬ",TEAL).move_to([x0+2.8,-1.75,0])
        self.play(FadeIn(ruler[5]),FadeIn(switch,scale=1.2),run_time=.9)
        self.drift(1.1,1.02,[1.5,0,0])

        # 4. Electron-microscope scale: one bacterium, φX174 particles land on it.
        target = min(rods,key=lambda r:np.linalg.norm(r.get_center()-np.array([-3.2,-.1,0])))
        cell,dock = art.bacterium_closeup()
        phages = VGroup(*(art.phage_glyph(p,.24) for p in dock))
        offsets = [np.array([random.Random(i).uniform(-.6,.6),1.3,0]) for i in range(len(dock))]
        title3 = label("φX174 bám vào bề mặt vi khuẩn",[-3.6,2.0,0],24,VIOLET_TEXT)
        badge3,swap = self.swap_badge(badge2,"≈ 3 µm")
        self.zoom_swap(cell,run_time=1.1,factor=7,center=target.get_center(),new_scale=.2,extra=swap)
        self.chrome = chrome+[badge3]
        self.play(LaggedStart(*(FadeIn(g,shift=-o) for g,o in zip(phages,offsets)),lag_ratio=.15),
                  FadeIn(title3,shift=DOWN*.1),run_time=1.5)
        self.add(self.note("Kiểu ảnh hiển vi điện tử  ·  ảnh thật là đen trắng, màu ở đây là tô minh họa  ·  φX174 được vẽ to hơn tỉ lệ thật"))
        callout = VGroup(Line(dock[4]+UP*.42,dock[4]+UP*.95,color=VIOLET_TEXT,stroke_width=2),
                         label("≈ 25 nm",dock[4]+UP*1.15,18,VIOLET_TEXT))
        self.play(FadeIn(callout,shift=DOWN*.1),run_time=.6)
        self.drift(1.4,1.03,dock[2])

        # 5. One phage: shaded capsid; label its proteins.
        center = np.array([-1.6,.0,0])
        angle = ValueTracker(0)
        capsid = art.capsid_3d(center,1.05,0)
        badge4,swap = self.swap_badge(badge3,"≈ 100 nm")
        self.zoom_swap(capsid,run_time=1.0,factor=8,center=dock[2],new_scale=.15,extra=swap)
        self.chrome = chrome+[badge4]
        capsid.add_updater(lambda m: m.become(art.capsid_3d(center,1.05,angle.get_value())))
        self.play(angle.animate.set_value(.9),run_time=1.0,rate_func=smooth)
        capsid.clear_updaters()
        self.remove(angle)
        face = capsid[1][-1].get_center()
        tip = max((d for d in capsid[0] if isinstance(d,Dot)),key=lambda d:d.get_center()[0]+.3*d.get_center()[1]).get_center()
        rows = [("protein F","60 bản sao · ghép thành vỏ 20 mặt",[3.6,1.35,0],face),
                ("protein G","12 gai, mỗi gai gồm 5 protein",[3.6,.25,0],tip),
                ("protein H","12 bản sao · mở đường cho ADN vào tế bào",[3.6,-.85,0],None)]
        notes = VGroup()
        for name,desc,pos,point in rows:
            item = VGroup(label(name,np.array(pos)+UP*.18,22,VIOLET_TEXT),label(desc,np.array(pos)+DOWN*.2,16,MUTED,4.2))
            notes.add(item)
            if point is not None:
                start = np.array([item.get_left()[0]-.12,pos[1],0])
                notes.add(Line(start,point,color=VIOLET_TEXT,stroke_width=1.8).add_tip(tip_length=.14))
        half = capsid[1].width/2
        bar = VGroup(Line(center+[-half,-2.12,0],center+[half,-2.12,0],color=FG,stroke_width=3),
                     Line(center+[-half,-2.04,0],center+[-half,-2.2,0],color=FG,stroke_width=3),
                     Line(center+[half,-2.04,0],center+[half,-2.2,0],color=FG,stroke_width=3),
                     label("≈ 25 nm",center+[0,-2.36,0],16,MUTED))
        self.play(LaggedStart(*(FadeIn(n,shift=LEFT*.15) for n in notes),lag_ratio=.25),FadeIn(bar),run_time=1.6)
        self.add(self.note("Sơ đồ cấu trúc  ·  không phải mô hình nguyên tử"))
        self.drift(.7,1.02,center)

        # 6. Through the capsid: the circular ssDNA genome.
        ring = art.dna_ring(REF,[0,.15,0],1.45)
        inside = VGroup(label("ADN VÒNG",UP*.4,22,TEAL),label("mạch đơn",DOWN*.1,26))
        badge5,swap = self.swap_badge(badge4,"5.386 nt")
        arrival = VGroup(ring,inside)
        self.zoom_swap(arrival,run_time=1.2,factor=3.5,center=center,new_scale=.3,extra=swap)
        self.remove(arrival)
        self.add(ring,inside)
        self.chrome = chrome+[badge5]
        rc = np.array([3.3,.15,0])
        name = label("φX174",[-3.3,1.6,0],60,FG)
        kind = label("thực khuẩn thể của vi khuẩn E. coli",[-3.3,.9,0],20,MUTED)
        cards = VGroup(metric("Chiều dài bộ gen","5.386","nucleotide",TEAL,width=3.0,height=1.2),
                       metric("Mã NCBI","NC_001422.1","trình tự tham chiếu",BLUE,width=3.4,height=1.2)
                       ).arrange(RIGHT,buff=.3).move_to([-3.3,-.2,0])
        jnote = label("protein J (60 bản sao) giữ ADN gọn trong vỏ",[-3.3,-1.2,0],17,VIOLET_TEXT)
        self.play(ring.animate.move_to(rc),inside.animate.move_to(rc+UP*.05),
                  FadeIn(name,shift=RIGHT*.3),FadeIn(kind,shift=RIGHT*.3),
                  LaggedStart(*(FadeIn(c,scale=.85) for c in cards),lag_ratio=.3),FadeIn(jnote),run_time=1.3)
        self.add(self.note("Escherichia phage φX174  ·  NCBI RefSeq NC_001422.1  ·  vòng màu bên ngoài: các gen A–K, đúng vị trí trên bộ gen"))
        self.play(Rotate(ring.geo,angle=-TAU/6,about_point=rc),run_time=2.5,rate_func=linear)

        # 7. 1977: Sanger's gel; today φX174 is still a sequencing control.
        year = label("1977",[-3.7,1.45,0],88,GOLD)
        who = label("Frederick Sanger",[-3.7,.55,0],28)
        what = label("bộ gen ADN đầu tiên\nđược đọc trọn vẹn",[-3.7,-.1,0],19,MUTED)
        gel = self.gel([-.15,.35,0])
        self.play(*(FadeOut(m,shift=LEFT*.4) for m in (name,kind,cards,jnote)),
                  FadeIn(year,scale=1.6),FadeIn(who,shift=UP*.15),FadeIn(what,shift=UP*.15),FadeIn(gel[0],scale=.9),
                  Rotate(ring.geo,angle=-TAU/24,about_point=rc),run_time=1.2)
        self.play(LaggedStart(*(FadeIn(b,shift=UP*.05) for b in gel[1]),lag_ratio=.06),
                  Rotate(ring.geo,angle=-TAU/14,about_point=rc),run_time=1.8)
        x0,x1,y = -5.6,-2.6,-1.25
        line = Line([x0,y,0],[x1,y,0],color=BORDER,stroke_width=4)
        then_dot,now_dot = Dot([x0,y,0],radius=.09,color=GOLD),Dot([x1,y,0],radius=.09,color=TEAL)
        then_text = VGroup(txt("1977",19,GOLD),txt("lần đầu giải trình tự",14,MUTED)).arrange(DOWN,buff=.05).next_to(then_dot,DOWN,buff=.12)
        now_text = VGroup(txt("NGÀY NAY",19,TEAL),txt("mẫu đối chứng trên máy giải trình tự",14,MUTED)).arrange(DOWN,buff=.05).next_to(now_dot,DOWN,buff=.12)
        self.play(FadeIn(then_dot,scale=2),FadeIn(then_text),Create(line),FadeIn(now_dot,scale=2),FadeIn(now_text),
                  Rotate(ring.geo,angle=-TAU/24,about_point=rc),run_time=1.0)
        self.play(Flash(now_dot,color=TEAL,line_length=.18),Rotate(ring.geo,angle=-TAU/8,about_point=rc),run_time=3.2,rate_func=linear)

        # 8. Title card: the ring moves centre stage.
        others = [m for m in self.content() if m is not ring]
        self.play(*(FadeOut(m,shift=LEFT*.4) for m in others),FadeOut(badge5),
                  ring.animate.scale(1.05).move_to([0,.15,0]),run_time=1.2)
        self.chrome = chrome
        hero = txt("TỪ MẢNH GHÉP\nĐẾN BỘ GEN",34,line_spacing=.85,width=1.95).move_to([0,.15,0])
        sub = label("Đồ thị chồng lấp  ·  Đồ thị De Bruijn",[0,-2.55,0],20,MUTED)
        self.sfx("chord_soft")
        self.play(FadeIn(hero,scale=1.3),FadeIn(sub,shift=UP*.15),run_time=1.0)


class Scene02(FilmScene):
    number = 2

    def body(self):
        rng = random.Random(42)
        # The ring from the previous scene settles back into view.
        ring = art.dna_ring(REF,[0,.15,0],1.45).scale(1.05)
        self.play(FadeIn(ring,scale=1.45),run_time=.8)
        pool = simulate_reads(REF)[0]

        # 1. The sample goes into a generic, illustrated short-read sequencer.
        machine,slot,_ = art.sequencer([2.7,-.2,0])
        tag = pill("MÁY GIẢI TRÌNH TỰ  ·  hình minh họa",TEAL).move_to([2.7,2.05,0])
        sample = label("mẫu ADN φX174",[-3.6,-1.55,0],22,VIOLET_TEXT)
        self.play(ring.animate.scale(.62).move_to([-3.6,.25,0]),FadeIn(machine,shift=LEFT*.4),
                  FadeIn(tag,shift=DOWN*.1),FadeIn(sample,shift=UP*.1),run_time=1.1)
        running = txt("ĐANG GIẢI TRÌNH TỰ",14,"#5EEAD4").move_to(machine.status)
        self.sfx("pop",delay=1.0)
        self.play(ring.animate(path_arc=-PI/3).scale(.06).move_to(slot),FadeOut(sample),run_time=1.1,rate_func=rush_into)
        self.remove(ring)
        self.sfx("beep")
        self.play(Transform(machine.status,running),*(d.animate.set_color(TEAL) for d in machine.leds),
                  Indicate(machine[6],color=TEAL,scale_factor=1.06),run_time=.8)

        # 2. Inside: fragment the DNA, then clonally amplify each fragment into a cluster.
        off = VGroup(*(pill(t,MUTED,width=3.6) for t in ("1 · CẮT NHỎ ADN","2 · NHÂN BẢN THÀNH CỤM","3 · ĐỌC TỪNG BASE"))
                     ).arrange(RIGHT,buff=.3).move_to([0,2.05,0])
        on = VGroup(*(pill(t,TEAL,width=3.6).move_to(o) for t,o in
                      zip(("1 · CẮT NHỎ ADN","2 · NHÂN BẢN THÀNH CỤM","3 · ĐỌC TỪNG BASE"),off)))
        n,x0,yl = 48,-5.6,1.0
        w = 11.2/n
        strand = VGroup(*(Line([x0+i*w,yl,0],[x0+(i+1)*w,yl,0],color=BASE[REF[i*112]],stroke_width=8)
                          for i in range(n)))
        strand_label = label("bộ gen (minh họa, không theo tỉ lệ)",[0,1.45,0],15,MUTED)
        self.zoom_swap(VGroup(off,strand,strand_label),run_time=1.0,factor=6,center=slot)
        self.remove(off)
        self.add(off)
        base_chrome = self.chrome
        self.chrome = base_chrome+[off,on]
        bounds = [0]
        while bounds[-1] < n:
            bounds.append(min(n,bounds[-1]+rng.choice([5,6,7])))
        cuts = VGroup(*(Line([x0+b*w,yl+.22,0],[x0+b*w,yl-.22,0],color=GOLD,stroke_width=4) for b in bounds[1:-1]))
        frags = VGroup(*(VGroup(*strand[a:b]) for a,b in zip(bounds,bounds[1:])))
        self.add(on)
        on.set_opacity(0)
        self.play(on[0].animate.set_opacity(1),LaggedStart(*(Create(c) for c in cuts),lag_ratio=.1),run_time=.8)
        self.remove(strand)
        self.add(frags)
        self.play(FadeOut(cuts),FadeOut(strand_label),
                  *(f.animate.shift([(i-len(frags)/2)*.12,rng.uniform(-.3,.3),0]).rotate(rng.uniform(-.25,.25))
                    for i,f in enumerate(frags)),run_time=1.0)
        cell = VGroup(box(11.6,1.9,[0,-1.05,0],color="#93C5FD",fill="#F0F9FF"),
                      *(RoundedRectangle(width=11.1,height=.62,corner_radius=.28,stroke_color="#BAE6FD",stroke_width=1.5,
                                         fill_color="#E0F2FE",fill_opacity=1).move_to([0,y,0]) for y in (-.7,-1.4)))
        cell_label = label("flow cell  ·  tấm kính phủ đầy điểm gắn",[-3.6,-.05,0],16,BLUE)
        spots = [np.array([rng.uniform(-5.2,5.2),rng.choice((-.7,-1.4))+rng.uniform(-.15,.15),0]) for _ in range(40)]
        targets = [art.cluster(p,"#94A3B8",.17,seed=i,n=10) for i,p in enumerate(spots)]
        self.play(FadeIn(cell,shift=UP*.2),FadeIn(cell_label),run_time=.6)
        self.play(on[1].animate.set_opacity(1),
                  *(ReplacementTransform(f,targets[i]) for i,f in enumerate(frags)),
                  LaggedStart(*(FadeIn(t,scale=.3) for t in targets[len(frags):]),lag_ratio=.03),run_time=1.4)
        self.add(self.note("Mỗi mảnh dài vài trăm nucleotide  ·  được nhân bản tại chỗ thành một cụm hàng nghìn bản sao giống nhau"))

        # 3. Sequencing by synthesis: each cycle adds one fluorescent base, a camera reads the colours.
        grid = VGroup()
        for r in range(3):
            for c in range(5):
                grid.add(art.cluster([-5.3+c*1.05+(.25 if r%2 else 0),1.0-r*1.05,0],"#94A3B8",.36,seed=10+r*5+c,n=18))
        picks = [1,7,13]
        marks = VGroup(*(VGroup(Circle(radius=.46,color=FG,stroke_width=2).move_to(grid[k]),
                                label(str(i+1),grid[k].get_center()+[.42,.38,0],15,FG)) for i,k in enumerate(picks)))
        panel = VGroup(box(5.6,2.9,[3.35,.05,0]),label("ĐOẠN ĐỌC ĐANG HÌNH THÀNH",[3.35,1.2,0],16,MUTED))
        rows_y = [.55,-.2,-.95]
        panel.add(*(label(f"cụm {i+1}",[1.1,y,0],17,FG) for i,y in enumerate(rows_y)))
        cycle = label("chu kỳ 0",[-3.2,-1.95,0],18,MUTED)
        self.zoom_swap(VGroup(grid,marks,panel,cycle),run_time=1.0,factor=3,center=spots[0])
        self.play(on[2].animate.set_opacity(1),run_time=.4)
        sequences = [rng.choice(pool) for _ in grid]
        for k,i in enumerate(picks):
            sequences[i] = pool[k*3]
        self.add(self.note("Mỗi chu kỳ: gắn 1 nucleotide phát huỳnh quang  →  camera chụp ảnh  →  màu cho biết base  ·  minh họa nguyên lý"))
        for step in range(8):
            letters = [txt(sequences[i][step],24,BASE[sequences[i][step]],font="Consolas")
                       .move_to([1.95+step*.42,y,0]) for i,y in zip(picks,rows_y)]
            new_cycle = label(f"chu kỳ {step+1}",[-3.2,-1.95,0],18,MUTED)
            self.sfx("tick",gain=.8)
            self.play(*(g.animate.set_color(BASE[sequences[i][step]]) for i,g in enumerate(grid)),
                      *(FadeIn(l,scale=1.6) for l in letters),Transform(cycle,new_cycle),run_time=.38)
            self.play(*(g.animate.set_color("#94A3B8") for g in grid),run_time=.18)
        dots_more = label("…  tới 100 base",[5.45,-1.35,0],15,MUTED)
        self.play(FadeIn(dots_more),run_time=.4)

        # 4. Output: thousands of short reads with no positions attached.
        lines = VGroup(*(dna(pool[rng.randrange(len(pool))][:44],15,spacing=.02) for _ in range(12))
                       ).arrange(DOWN,buff=.08,aligned_edge=LEFT).move_to([0,-.25,0])
        term = VGroup(RoundedRectangle(width=lines.width+.7,height=lines.height+.5,corner_radius=.16,fill_color="#0F172A",
                                       fill_opacity=1,stroke_color="#475569",stroke_width=2).move_to([0,-.25,0]),
                      label("ĐẦU RA  ·  các đoạn đọc ngắn, không kèm vị trí trên bộ gen",[0,2.05,0],18,FG))
        self.zoom_swap(term,run_time=.9,factor=.4,center=[-2,0,0],extra=[FadeOut(off),FadeOut(on)])
        self.chrome = base_chrome
        self.remove(off,on)
        self.play(LaggedStart(*(FadeIn(l,shift=LEFT*.3) for l in lines),lag_ratio=.12),run_time=1.4)
        self.wait(.7)

        # The idea in miniature: reads are overlapping short pieces of the genome.
        letters = dna(REF[:36],27,spacing=.06).move_to([0,1.65,0])
        head = label("BỘ GEN GỐC  ·  36 nucleotide đầu tiên",[0,2.2,0],15,MUTED)
        self.zoom_swap(VGroup(letters,head),run_time=1.0,factor=1.6)
        starts = [0,4,10,15,20,24]
        reads = VGroup()
        for i,s in enumerate(starts):
            y = .75-(i%3)*.62
            piece = dna(REF[s:s+12],27,spacing=.06)
            piece.move_to([letters[s:s+12].get_center()[0],y,0])
            frame = SurroundingRectangle(piece,buff=.08,color=TEAL,corner_radius=.06,stroke_width=1.5)
            reads.add(VGroup(frame,piece))
        tag = pill("mỗi đoạn đọc = một mảnh ngắn, các mảnh chồng lên nhau",TEAL).move_to([0,-1.4,0])
        self.play(LaggedStart(*(AnimationGroup(TransformFromCopy(letters[s:s+12],r[1]),Create(r[0]))
                                for s,r in zip(starts,reads)),lag_ratio=.28),run_time=2.6)
        self.play(FadeIn(tag,shift=UP*.1),run_time=.5)

        # Zoom out to the real dataset: 1,616 reads x 100 nt piled on the genome.
        _,true_starts = simulate_reads(REF)
        x0,x1,y_base = -6.1,6.1,-1.0
        scale = (x1-x0)/len(REF)
        ends = []
        pile = VGroup()
        for s in sorted(true_starts):
            if s+100 > len(REF):
                continue
            row = next((i for i,e in enumerate(ends) if e < s),len(ends))
            if row == len(ends):
                ends.append(0)
            ends[row] = s+100+15
            pile.add(Line([x0+s*scale,y_base+row*.06,0],[x0+(s+100)*scale,y_base+row*.06,0],
                          color=TEAL,stroke_width=2.2,stroke_opacity=.85))
        rows = {}
        for line in pile:
            rows.setdefault(round(line.get_start()[1],3),[]).append(line)
        axis = VGroup(Line([x0,y_base-.18,0],[x1,y_base-.18,0],color=BLUE,stroke_width=6),
                      label("bộ gen gốc",[x0+.55,y_base-.38,0],14,BLUE))
        self.zoom_swap(axis,run_time=1.0,factor=.25,center=[0,.6,0])
        tracker = ValueTracker(0)
        counter = label("0",[4.3,-2.03,0],34,TEAL)
        counter.add_updater(lambda m: m.become(label(vn(tracker.get_value()),[4.3,-2.03,0],34,TEAL)))
        cards = VGroup(metric("Độ dài đoạn đọc","100","nucleotide",BLUE,width=3.4,height=1.0).move_to([-4.3,-2.0,0]),
                       metric("Độ phủ","30x","mỗi vị trí được đọc ~30 lần",GOLD,width=3.4,height=1.0).move_to([0,-2.0,0]),
                       VGroup(box(3.4,1.0,[4.3,-2.0,0]),label("SỐ ĐOẠN ĐỌC",[4.3,-1.72,0],16,MUTED)))
        self.play(FadeIn(cards),run_time=.4)
        self.add(counter)
        self.play(LaggedStart(*(Create(VGroup(*rows[k])) for k in sorted(rows)),lag_ratio=.12),
                  tracker.animate.set_value(len(true_starts)),run_time=3.0)
        counter.clear_updaters()
        self.add(self.note("Mô phỏng trên một mạch ADN  ·  chưa có lỗi đọc  ·  seed 42  ·  đoạn đọc không vẽ theo tỉ lệ thật"))
        self.drift(1.2,1.03)

        # Shuffle: positions are lost.
        self.play(*(l.animate.move_to([rng.uniform(-6,6),rng.uniform(-2.3,2.2),0]).rotate(rng.uniform(-PI,PI))
                    for l in pile),
                  FadeOut(axis),FadeOut(cards),FadeOut(counter),run_time=2.0,rate_func=smooth)

        # Zoom into the chaos: only bare strings remain.
        snippets = rng.sample(pool,16)
        jumble = VGroup()
        for i,read in enumerate(snippets):
            x = -4.95+(i%4)*3.3+rng.uniform(-.25,.25)
            y = 1.75-(i//4)*.98+rng.uniform(-.12,.12)
            piece = dna(read[:10],21,spacing=.04)
            card = VGroup(box(piece.width+.4,.52,ORIGIN,color=TEAL,fill="#E6FAF6",radius=.08),piece).move_to([x,y,0])
            card.rotate(rng.uniform(-.14,.14))
            jumble.add(card)
        self.zoom_swap(jumble,run_time=1.3,factor=2.4,center=[0,0,0])
        self.play(*(c.animate.shift([rng.uniform(-.18,.18),rng.uniform(-.1,.1),0]).rotate(rng.uniform(-.08,.08))
                    for c in jumble),run_time=2.0,rate_func=there_and_back_with_pause)

        # The question.
        question = label("Làm sao ghép lại thành bộ gen?",[0,.3,0],46,FG,12)
        self.sfx("ding",gain=.5)
        self.play(jumble.animate.set_opacity(.22),FadeIn(question,scale=1.3),run_time=1.2)
        self.play(Circumscribe(question,color=TEAL,buff=.2,time_width=.6),run_time=1.6)
        self.add(self.note("Thuật toán chỉ nhận các chuỗi ký tự  ·  vị trí gốc được giữ riêng để kiểm chứng"))


class Scene03(FilmScene):
    number,title = 3,"THUẬT TOÁN 1  /  ĐỒ THỊ CHỒNG LẤP"

    def body(self):
        # 1. The natural idea, on three reads.
        tag=pill("CÁCH TỰ NHIÊN NHẤT  ·  VÍ DỤ NHỎ",PURPLE).move_to([0,2.1,0])
        strings=["ATGCGTA","CGTACGA","ACGATTC"]
        groups=VGroup(*(VGroup(box(3.6,1.15,[x,.6,0],color=PURPLE),
                            dna(s,27).move_to([x,.55,0]),
                            label(f"ĐOẠN ĐỌC {i+1}",[x,1.02,0],14,MUTED))
                        for i,(x,s) in enumerate(zip((-4.35,0,4.35),strings))))
        self.play(FadeIn(tag),LaggedStart(*(FadeIn(g,scale=.8) for g in groups),lag_ratio=.3),run_time=1.2)
        arrows=VGroup(arrow_between([-2.55,.6,0],[-1.8,.6,0],PURPLE),
                      arrow_between([1.8,.6,0],[2.55,.6,0],PURPLE))
        self.play(Indicate(groups[0][1][3:],color=GOLD),Indicate(groups[1][1][:4],color=GOLD),run_time=1.0)
        self.sfx("pop")
        self.play(Create(arrows[0]),run_time=.5)
        self.play(Indicate(groups[1][1][3:],color=GOLD),Indicate(groups[2][1][:4],color=GOLD),run_time=1.0)
        self.sfx("pop")
        self.play(Create(arrows[1]),run_time=.5)
        merged=dna("ATGCGTACGATTC",36).move_to([0,-1.05,0])
        tip=label("đuôi đoạn này = đầu đoạn kia   →   nối lại",[0,-1.85,0],23,PURPLE)
        self.play(Write(merged),FadeIn(tip),run_time=1.2)
        self.drift(1.2,1.03,[0,-1.05,0])

        # 2. Scale it up: every ordered pair of distinct reads must be compared.
        row=DATA["baseline"]["overlap"]
        n=row["nodes"]
        pairs=n*(n-1)
        side,size,cx,cy=28,.118,-3.3,-.05
        cells=VGroup()
        for r in range(side):
            for c in range(side):
                cells.add(Square(size*.84,stroke_width=0,fill_color=BORDER if r!=c else BG,fill_opacity=.7)
                          .move_to([cx+(c-side/2+.5)*size,cy-(r-side/2+.5)*size,0]))
        axes=VGroup(label("đoạn đọc  →",[cx,cy+side*size/2+.25,0],15,MUTED),
                    label("đoạn đọc  →",[cx-side*size/2-.28,cy,0],15,MUTED).rotate(PI/2))
        tracker=ValueTracker(0)
        counter=label("0",[3.3,.35,0],60,PURPLE)
        counter.add_updater(lambda m: m.become(label(vn(tracker.get_value()),[3.3,.35,0],60,PURPLE)))
        side_text=VGroup(label("SỐ CẶP CẦN SO SÁNH",[3.3,1.25,0],20,MUTED),
                         label(f"{vn(n)} đoạn khác nhau  ×  {vn(n-1)}",[3.3,-.45,0],22,FG),
                         label("gấp đôi số đoạn đọc  →  gấp bốn số cặp",[3.3,-1.0,0],18,GOLD))
        self.zoom_swap(VGroup(cells,axes,side_text[0]),run_time=.9)
        self.add(counter)
        order=sorted((c for i,c in enumerate(cells) if i//side!=i%side),key=lambda c:c.get_center()[0]-c.get_center()[1])
        for i in range(20):
            self.sfx("tick",delay=i*.14,gain=.45+.025*i)
        def fill(_,alpha):
            for c in order[:int(alpha*len(order))]:
                c.set_fill(PURPLE,.85)
        self.play(UpdateFromAlphaFunc(cells,fill),tracker.animate.set_value(pairs),run_time=2.8,rate_func=rush_into)
        counter.clear_updaters()
        self.remove(tracker)
        self.play(FadeIn(side_text[1],shift=UP*.1),FadeIn(side_text[2],shift=UP*.1),Flash(counter,color=PURPLE,line_length=.25),run_time=.8)
        per=pairs/(side*side-side)
        self.add(self.note(f"Mỗi ô ≈ {vn(per)} cặp  ·  đã gộp các đoạn đọc trùng nhau  ·  chồng lấp tối thiểu 31 bp"))
        self.drift(2.4,1.03,[cx,cy,0])

        # 3. The real overlap graph as an arc diagram: reads in layout order, one arc per overlap.
        payload=json.loads((ROOT/"results"/"graphs"/"overlap.json").read_text(encoding="utf-8"))
        ids=[nd["id"] for nd in sorted(payload["nodes"],key=lambda nd:nd["x"])]
        gx0,gx1,gy=-6.0,.9,-.35
        pos={k:np.array([gx0+(gx1-gx0)*i/(len(ids)-1),gy,0]) for i,k in enumerate(ids)}
        heaviest=max(e["weight"] for e in payload["edges"])
        arcs=VGroup()
        lookup={}
        for e in payload["edges"]:
            a_,b_=pos[e["source"]],pos[e["target"]]
            arc=ArcBetweenPoints(a_,b_,angle=-PI*.8 if a_[0]<b_[0] else PI*.8,color=PURPLE,
                                 stroke_width=.6+1.4*e["weight"]/heaviest,stroke_opacity=.28)
            arcs.add(arc)
            lookup[(e["source"],e["target"])]=(arc,e["weight"])
        dots=VGroup(*(Dot(pos[k],radius=.035,color=FG) for k in ids))
        caption=label(f"100 đoạn đọc mẫu  ·  {vn(payload['sample_edges'])} cung = {vn(payload['sample_edges'])} chồng lấp",[-2.55,-2.2,0],16,MUTED)
        stats=VGroup(metric("Số cạnh chồng lấp",vn(row['edges']),"trên toàn bộ 1.415 đỉnh",PURPLE,width=3.9),
                     metric("Đỉnh rẽ nhánh",f"{vn(row['branching_nodes'])} / {vn(row['nodes'])}","đỉnh nào cũng có nhiều lối đi",RED,width=3.9)
                     ).arrange(DOWN,buff=.25).move_to([4.5,.45,0])
        greedy=label("→ chọn tham lam: chồng lấp dài nhất trước",[4.5,-1.35,0],18,GOLD,4.2)
        self.zoom_swap(None,run_time=.8)
        self.sfx("glitch",gain=.5,delay=.6)
        self.play(FadeIn(dots),Create(arcs,lag_ratio=.002),FadeIn(caption),FadeIn(stats,shift=LEFT*.3),run_time=2.0)
        self.add(self.note("ĐỒ THỊ THẬT, sơ đồ cung  ·  độ dày cung = độ dài chồng lấp  ·  ghép theo heuristic, không giải tối ưu đường Hamilton"))
        self.play(Indicate(stats[1],color=RED,scale_factor=1.05),run_time=1.0)
        self.drift(1.2,1.02)
        # Greedy walk: from each read take the longest overlap to a read not yet used.
        out={}
        for (u,v),(arc,w) in lookup.items():
            out.setdefault(u,[]).append((w,v,arc))
        node,seen,path=ids[0],{ids[0]},[]
        while len(path)<40:
            options=[o for o in out.get(node,[]) if o[1] not in seen]
            if not options:
                break
            w,node,arc=max(options)
            seen.add(node)
            path.append(arc)
        marker=Dot(pos[ids[0]],radius=.09,color=GOLD)
        self.play(FadeIn(greedy,shift=UP*.1),FadeIn(marker,scale=2),arcs.animate.set_stroke(opacity=.12),run_time=.6)
        steps=max(1,len(path))
        for i in range(0,steps,3):
            self.sfx("tick",delay=i*3.4/steps,gain=.5)
        self.play(Succession(*(AnimationGroup(arc.animate.set_stroke(GOLD,width=3,opacity=1),
                                              marker.animate.move_to(arc.get_end()))
                               for arc in path)),run_time=3.4,rate_func=linear)


class Scene04(FilmScene):
    number,title = 4,"THUẬT TOÁN 2  /  ĐỒ THỊ DE BRUIJN"

    def body(self):
        # 0. The twist.
        year=label("2001",[0,.95,0],80,GOLD)
        who=label("Pevzner, Tang & Waterman",[0,.05,0],26)
        idea=label("Đừng so từng cặp đoạn đọc  ·  hãy cắt chúng thành k-mer",[0,-.65,0],22,TEAL,12)
        self.sfx("chord_soft",gain=.7)
        self.play(FadeIn(year,scale=1.5),FadeIn(who,shift=UP*.1),run_time=1.0)
        self.play(FadeIn(idea,shift=UP*.1),run_time=.6)
        self.wait(1.6)

        # 1. Toy example: sliding window, k = 3.
        tag=pill("VÍ DỤ NHỎ  ·  k = 3",TEAL).move_to([0,2.12,0])
        read=dna("ATGACG",40,spacing=.12).move_to([-3.4,1.15,0])
        subtitle=label("CỬA SỔ TRƯỢT",[-3.4,1.8,0],16,MUTED)
        self.zoom_swap(VGroup(tag,read,subtitle),run_time=.8)
        window=SurroundingRectangle(read[:3],buff=.1,color=TEAL,corner_radius=.06)
        self.play(Create(window),run_time=.5)
        mers=VGroup()
        for i,mer in enumerate(("ATG","TGA","GAC","ACG")):
            card=VGroup(box(1.35,.75,[-5.5+1.48*i,-.05,0],color=TEAL),
                        dna(mer,24).move_to([-5.5+1.48*i,-.05,0]))
            if i:
                self.play(window.animate.move_to(VGroup(*read[i:i+3]).get_center()),run_time=.5)
            self.sfx("pop",gain=.7)
            self.play(FadeIn(card,shift=DOWN*.2),run_time=.5)
            mers.add(card)
        mapping=VGroup(label("ATG",[3.4,1.5,0],40,TEAL),
                       label("AT",[1.8,.35,0],32),label("TG",[5,.35,0],32),
                       arrow_between([2.3,.35,0],[4.5,.35,0],TEAL),
                       label("tiền tố (k − 1)",[1.8,-.25,0],17,MUTED),
                       label("hậu tố (k − 1)",[5,-.25,0],17,MUTED))
        self.play(FadeIn(mapping,scale=.8),run_time=1)
        counts=label("k-mer giống nhau tự gộp lại  ·  không cần so cặp nào",[0,-1.45,0],24,GOLD)
        self.play(FadeIn(counts),Indicate(mers[0],color=GOLD),run_time=1.2)
        self.drift(1.0,1.04)

        # 2. Walk the toy graph.
        nodes=VGroup(*(VGroup(Circle(radius=.36,color=TEAL,fill_color=PANEL,fill_opacity=1).move_to([x,.6+(i%2)*.5,0]),
                            label(s,[x,.6+(i%2)*.5,0],24))
                        for i,(x,s) in enumerate(zip((-5.2,-2.6,0,2.6,5.2),("AT","TG","GA","AC","CG")))))
        edges=VGroup(*(arrow_between(a.get_right(),b.get_left(),TEAL,buff=.13) for a,b in zip(nodes,nodes[1:])))
        self.zoom_swap(None,run_time=.75)
        self.play(LaggedStart(*(FadeIn(n,scale=.5) for n in nodes),lag_ratio=.1),Create(edges),run_time=1.6)
        output=dna("ATGACG",44).move_to([0,-1.2,0])
        marker=Dot(nodes[0].get_center(),radius=.1,color=GOLD)
        self.add(marker)
        for i in range(5):
            self.sfx("tick",delay=i*.75,gain=.6)
        self.play(LaggedStart(*(FadeIn(base) for base in output),lag_ratio=.18),
                  Succession(*(marker.animate.move_to(n.get_center()) for n in nodes[1:])),run_time=3.6)
        self.play(FadeOut(marker),run_time=.3)
        self.add(self.note("Mỗi k-mer phân biệt là một cạnh  ·  số lần quan sát là trọng số hỗ trợ, không phải số bản sao"))
        self.drift(1.0,1.04)

        # 3. The real graph: no branching at all.
        graph,meta=graph_view("debruijn",np.array([-3.5,.0,0]),5.4,3.6)
        overlap=DATA["baseline"]["overlap"]
        observations=DATA["config"]["reads"]*(DATA["config"]["read_length"]-DATA["config"]["k"]+1)
        stats=VGroup(metric("Cạnh k-mer phân biệt",vn(meta['full']['edges']),f"gộp từ {vn(observations)} lần quan sát (k = 31)",TEAL),
                     metric("Đỉnh rẽ nhánh",vn(meta['full'].get('branching_nodes',0)),
                            f"đồ thị chồng lấp: {vn(overlap['branching_nodes'])}",TEAL),
                     label("Đi theo đường không rẽ nhánh  →  contig",[0,0,0],22,MUTED,5.3)).arrange(DOWN,buff=.25).move_to([3.6,.1,0])
        self.zoom_swap(None,run_time=.75)
        self.play(FadeIn(graph,scale=.6),FadeIn(stats,shift=LEFT*.3),run_time=1.6)
        self.sfx("ding",gain=.6)
        self.play(Indicate(stats[1],color=TEAL,scale_factor=1.06),run_time=1.0)
        self.add(self.note(f"ĐỒ THỊ THẬT  ·  hiển thị {meta['sample_nodes']} / {vn(meta['full']['nodes'])} đỉnh  ·  đoạn đọc dài 100 bp"))


class Scene05(FilmScene):
    number = 5

    def body(self):
        a,b=DATA["baseline"]["overlap"],DATA["baseline"]["debruijn"]
        common=label("CÙNG BỘ GEN  ·  CÙNG ĐOẠN ĐỌC  ·  CÙNG MÁY TÍNH  ·  độ phủ 30x",[0,2.1,0],18,MUTED)
        x0,x1=-4.2,5.3
        tracker=ValueTracker(0)
        lanes=VGroup()
        runners=VGroup()
        flags=VGroup()
        for y,name,row,color in ((1.05,"DE BRUIJN",b,TEAL),(-.45,"CHỒNG LẤP",a,PURPLE)):
            lanes.add(label(name,[-5.55,y,0],19,color,width=2.0),
                      Line([x0,y,0],[x1,y,0],color=BORDER,stroke_width=18))
            runner=VGroup(Circle(radius=.3,stroke_width=0,fill_color=color,fill_opacity=.2),Dot(radius=.16,color=color)).move_to([x0,y,0])
            runner.add_updater(lambda m,ms=row["runtime_ms"],y=y: m.move_to([x0+(x1-x0)*min(1,tracker.get_value()/ms),y,0]))
            runners.add(runner)
            flag=label(f"{vn(row['runtime_ms'])} ms",[x1-.6,y+.45,0],22,color)
            flag.set_opacity(0)
            flag.add_updater(lambda m,ms=row["runtime_ms"]: m.set_opacity(1 if tracker.get_value()>=ms else 0))
            flags.add(flag)
        finish=DashedLine([x1,1.6,0],[x1,-1.0,0],color=FG,stroke_width=3,dash_length=.1)
        clock=label("0 ms",[0,-1.55,0],40,FG)
        clock.add_updater(lambda m: m.become(label(f"{vn(tracker.get_value())} ms",[0,-1.55,0],40,FG)))
        self.play(FadeIn(common),FadeIn(lanes),Create(finish),FadeIn(runners),run_time=1.0)
        self.add(clock,flags)
        self.wait(.6)
        T=4.2
        self.sfx("beep")
        self.sfx("ding",delay=T*b["runtime_ms"]/a["runtime_ms"],pan=-.3)
        self.sfx("ding",delay=T,gain=.8,pan=.3)
        self.play(tracker.animate.set_value(a["runtime_ms"]),run_time=T,rate_func=linear)
        for m in (*runners,*flags,clock):
            m.clear_updaters()
        self.remove(tracker)
        ratio=a['runtime_ms']/b['runtime_ms']
        verdict=label(f"chậm gấp {vn(ratio,1)} lần",[2.4,-1.55,0],30,PURPLE)
        self.play(clock.animate.move_to([-2.4,-1.55,0]),FadeIn(verdict,scale=1.3),run_time=.7)
        self.add(self.note("Trung vị 3 lần chạy  ·  dựng đồ thị + lắp ráp, không tính I/O  ·  bộ đếm là bản phát lại theo tỉ lệ"))
        self.drift(1.6,1.03)

        # The gap grows with coverage: pairs grow with the square of the read count.
        axes,lines=chart(DATA["benchmark"],"runtime_ms","Thời gian chạy theo độ phủ","ms",[-.6,.2,0],8.4,2.7)
        legend=VGroup(pill("CHỒNG LẤP",PURPLE),pill("DE BRUIJN",TEAL)).arrange(DOWN,buff=.2).move_to([5.3,.9,0])
        self.zoom_swap(VGroup(axes,legend),run_time=.9)
        self.play(Create(lines),run_time=2.2)
        low=[r for r in DATA["benchmark"] if r["coverage"]==5]
        lo_o=next(r for r in low if r["algorithm"]=="overlap")["runtime_ms"]
        lo_d=next(r for r in low if r["algorithm"]=="debruijn")["runtime_ms"]
        mem=label(f"Bộ nhớ Python cao nhất ở 30x: {vn(a['peak_python_mib'],1)} MiB  so với  {vn(b['peak_python_mib'],1)} MiB",
                  [-.6,-1.85,0],17,MUTED,9)
        note5=label(f"5x: chồng lấp nhanh hơn\n{vn(lo_o)} ms  so với  {vn(lo_d)} ms",[-2.8,1.15,0],16,PURPLE)
        self.play(FadeIn(note5,shift=DOWN*.1),FadeIn(mem),run_time=.8)
        self.wait(2.2)
        gap=label(f"× {vn(ratio,1)}",[2.85,1.45,0],30,PURPLE)
        self.sfx("pop")
        self.play(FadeIn(gap,scale=1.6),Indicate(lines[0],color=PURPLE,scale_factor=1.02),run_time=.8)


class Scene06(FilmScene):
    number = 6

    def body(self):
        panels=VGroup()
        for x,k in zip((-4.5,0,4.5),(5,31,81)):
            row=next(r for r in DATA["k_sweep"] if r["k"]==k)
            graph,_=graph_view(f"k{k}",np.array([x,.75,0]),3.3,2.0,color=GOLD if k==5 else TEAL)
            panel=VGroup(box(4.1,4.25,[x,.05,0]),label(f"k = {k}",[x,1.83,0],30,TEAL),graph,
                         label(f"{vn(row['branching_nodes'])} đỉnh rẽ nhánh",[x,-.65,0],18,MUTED,3.65),
                         label(f"{row['contigs']} contig   ·   N50 {vn(row['n50'])}",[x,-1.2,0],20,FG,3.65),
                         label(f"Tỷ lệ bộ gen {vn(row['genome_fraction'],1)}%",[x,-1.68,0],18,TEAL,3.65))
            panels.add(panel)
        self.play(LaggedStart(*(FadeIn(p,scale=.75) for p in panels),lag_ratio=.25),run_time=2.0)
        self.add(self.note("ĐO THỰC TẾ  ·  cùng bộ đoạn đọc 30x  ·  contig ≥100 bp  ·  mỗi hình hiển thị 100 đỉnh"))
        stamps=[("QUÁ NGẮN  ·  rối thành búi",RED,"glitch"),("VỪA ĐỦ  ·  gỡ rối",TEAL,"ding"),("QUÁ DÀI  ·  đứt 5 mảnh",GOLD,"drop")]
        waits=[1.2,3.6,1.8]
        for panel,(text,color,sound),pause in zip(panels,stamps,waits):
            self.wait(pause)
            stamp=pill(text,color,width=3.5).move_to(panel[2].get_center()).rotate(.05)
            self.sfx(sound,gain=.7)
            self.play(FadeIn(stamp,scale=1.5),Indicate(panel[1],color=color,scale_factor=1.15),run_time=.5)


class Scene07(FilmScene):
    number = 7

    def body(self):
        clean=dna("ACGTACGATGCTAGCTACGA",36).move_to([0,1.05,0])
        self.play(FadeIn(clean,scale=.7),run_time=1.2)
        error=txt("G",36,RED,font="Consolas").move_to(clean[7])
        self.sfx("glitch")
        self.play(ReplacementTransform(clean[7],error),Flash(clean[7].get_center(),color=RED),run_time=.6)
        self.play(Wiggle(VGroup(*clean[:7],error,*clean[8:]),scale_value=1.04),run_time=.4)
        affected=SurroundingRectangle(VGroup(*clean[2:7],error,*clean[8:14]),buff=.15,color=RED)
        self.play(Create(affected),run_time=.8)
        statement=label("1 base đọc sai  →  tới k = 31 k-mer giả",[0,-.2,0],32,RED,12)
        self.play(FadeIn(statement,scale=1.2),run_time=.8)
        self.drift(2.2,1.05,[0,1.05,0])
        panels=VGroup()
        for x,rate,color in zip((-4.5,0,4.5),(0,1,3),(TEAL,GOLD,RED)):
            row=next(r for r in DATA["error_sweep"] if math.isclose(r["error"],rate/100))
            graph,_=graph_view(f"error{rate}",np.array([x,.6,0]),3.3,2.0,color)
            panel=VGroup(box(4.1,4.3,[x,.05,0]),label(f"LỖI {rate}%",[x,1.83,0],29,color),graph,
                         label(f"{vn(row['nodes'])} đỉnh",[x,-.7,0],24,color,3.7),
                         label(f"{vn(row['edges'])} cạnh",[x,-1.19,0],22,FG,3.7),
                         label(f"{vn(row['branching_nodes'])} đỉnh rẽ nhánh",[x,-1.7,0],19,MUTED,3.7))
            panels.add(panel)
        self.zoom_swap(None,run_time=.75)
        for i in range(3):
            self.sfx("pop",delay=.9*i,gain=.6+.2*i)
        self.play(LaggedStart(*(FadeIn(p,scale=.75) for p in panels),lag_ratio=.35),run_time=2.6)
        self.add(self.note("Số liệu trên toàn đồ thị  ·  hình hiển thị 100 đỉnh liên thông  ·  cùng vị trí đọc, seed 42, k = 31, độ phủ 30x"))
        self.wait(1.0)
        fraction=DATA["cleaning"]["before"]["genome_fraction"]
        stamp=pill(f"chỉ ráp được {vn(fraction,2)}% bộ gen",RED,width=3.6).move_to(panels[1][2].get_center()).rotate(-.05)
        self.sfx("drop")
        self.play(FadeIn(stamp,scale=1.6),run_time=.6)
        self.wait(2.6)
        self.sfx("glitch",gain=.7)
        self.play(Wiggle(panels[2],scale_value=1.05,rotation_angle=.03),panels[0].animate.set_opacity(.35),run_time=1.4)


class Scene08(FilmScene):
    number = 8

    def body(self):
        result = DATA["cleaning"]
        abundance = result["abundance"]
        hist = {int(c):n for c,n in abundance["histogram"].items()}
        threshold = abundance["threshold"]
        top = max(hist)
        peak = max((c for c in hist if c >= threshold),key=lambda c:hist[c])

        # 1. k-mer count histogram (log scale): error k-mers vs true k-mers.
        x0,step,base,height = -5.55,.395,-1.55,3.15
        log_max = math.log10(max(hist.values())+1)
        def bar_x(c): return x0+(c-1)*step
        def bar_h(c): return max(.02,height*math.log10(hist.get(c,0)+1)/log_max)
        bars = VGroup(*(Rectangle(width=.3,height=bar_h(c),stroke_width=0,fill_opacity=.9,
                                  fill_color=RED if c < threshold else TEAL).move_to([bar_x(c),base+bar_h(c)/2,0])
                        for c in range(1,top+1)))
        axis = VGroup(Line([x0-.3,base,0],[bar_x(top)+.3,base,0],color=MUTED,stroke_width=2),
                      *(label(str(c),[bar_x(c),base-.25,0],15,MUTED) for c in (1,5,10,15,20,25) if c <= top),
                      label("số lần một k-mer xuất hiện",[0,base-.6,0],17,MUTED))
        head = pill("SỐ K-MER THEO SỐ LẦN XUẤT HIỆN  ·  thang log",BLUE).move_to([0,2.1,0])
        self.play(FadeIn(head),Create(axis[0]),FadeIn(axis[1:]),
                  LaggedStart(*(GrowFromEdge(b,DOWN) for b in bars),lag_ratio=.03),run_time=1.6)
        self.drift(3.0,1.02,[0,base,0])
        error_note = VGroup(label("k-mer do lỗi",[-3.0,.72,0],24,RED),
                            label(f"{vn(hist[1])} k-mer chỉ gặp 1 lần",[-3.0,.34,0],16,MUTED))
        error_arrow = Arrow(error_note.get_left()+LEFT*.1,bars[0].get_top()+RIGHT*.15,buff=.08,color=RED,stroke_width=2,
                            max_tip_length_to_length_ratio=.12)
        true_note = VGroup(label("k-mer đúng",[bar_x(peak)+2.2,1.35,0],24,TEAL),
                           label(f"đỉnh ở khoảng {peak} lần",[bar_x(peak)+2.2,.97,0],16,MUTED))
        self.play(FadeIn(error_note,shift=DOWN*.1),GrowArrow(error_arrow),run_time=1.0)
        self.wait(.2)
        self.play(FadeIn(true_note,shift=DOWN*.1),Indicate(bars[peak-1],color=TEAL),run_time=1.0)
        self.drift(3.8,1.02,[0,base,0])

        # 2. Threshold at the valley; drop everything rarer.
        cut_x = (bar_x(threshold-1)+bar_x(threshold))/2
        cut = DashedLine([cut_x,base,0],[cut_x,1.75,0],color=GOLD,stroke_width=3,dash_length=.08)
        cut_label = label(f"ngưỡng = {threshold}  ·  chỗ trũng",[0,1.62,0],20,GOLD)
        cut_label.move_to([cut_x+.18+cut_label.width/2,1.62,0])
        self.play(Create(cut),FadeIn(cut_label,shift=LEFT*.1),Indicate(bars[threshold-1],color=GOLD),
                  error_note.animate.set_opacity(.35),error_arrow.animate.set_opacity(.35),run_time=1.2)
        self.wait(.6)
        dropped = bars[:threshold-1]
        gone = label(f"bỏ {vn(abundance['removed_kmers'])} k-mer hiếm",[0,1.2,0],20,RED)
        gone.move_to([cut_x+.18+gone.width/2,1.2,0])
        self.sfx("drop")
        self.play(*(b.animate.stretch_to_fit_height(.001,about_edge=DOWN).set_opacity(.15) for b in dropped),
                  FadeIn(gone,shift=UP*.1),FadeOut(error_note),FadeOut(error_arrow),run_time=1.4)
        self.add(self.note(f"Ngưỡng là chỗ trũng đầu tiên của biểu đồ  ·  chọn từ dữ liệu, không dùng bộ gen tham chiếu"))
        self.drift(2.2,1.02,[0,base,0])

        # 3. Remaining tips and bubbles (schematic).
        tag=pill("SƠ ĐỒ  ·  TRỌNG SỐ MINH HỌA",GOLD).move_to([0,2.1,0])
        positions={"S":(-5,.1,0),"A":(-2.7,1,0),"B":(-2.7,-.8,0),"T":(-.4,.1,0),"U":(1.8,.1,0),"TIP":(1.8,1.3,0)}
        nodes={key:VGroup(Dot(p,radius=.16,color=TEAL if key!="TIP" else RED),
                          label("cụt" if key=="TIP" else key,np.array(p)+DOWN*.4,17,MUTED))
               for key,p in positions.items()}
        good=VGroup(*(Line(positions[a],positions[b],color=TEAL,stroke_width=4) for a,b in (("S","A"),("A","T"),("T","U"))))
        weak=VGroup(*(Line(positions[a],positions[b],color=RED,stroke_width=3) for a,b in (("S","B"),("B","T"))))
        tip=Line(positions["T"],positions["TIP"],color=RED,stroke_width=3)
        rules=VGroup(label("CẮT NHÁNH CỤT",[4.6,1.0,0],23,TEAL),label("ngắn + hỗ trợ thấp",[4.6,.55,0],18,MUTED),
                     label("GỘP BONG BÓNG",[4.6,-.35,0],23,TEAL),label("cùng điểm đầu và cuối\nnhánh yếu bị bỏ",[4.6,-1.0,0],18,MUTED))
        sketch = VGroup(tag,good,weak,tip,*nodes.values(),rules)
        self.zoom_swap(sketch,run_time=.8)
        self.sfx("pop",delay=.5)
        self.play(Indicate(tip,color=RED),run_time=.5)
        self.play(FadeOut(tip),FadeOut(nodes["TIP"]),run_time=.5)
        self.sfx("pop",delay=.5)
        self.play(Indicate(weak,color=RED),run_time=.5)
        self.play(FadeOut(weak),FadeOut(nodes["B"]),run_time=.5)
        self.drift(.5,1.03)

        # 4. Measured result on 1% error reads.
        rows = ((-4.5,"TRƯỚC",result["before"],"error1",RED,None),
                (0,"CHỈ CẮT TỈA",result["after"],"cleaned",GOLD,None),
                (4.5,f"LỌC ≥{threshold} + CẮT TỈA",abundance["final"],"filtered",TEAL,True))
        panels = VGroup()
        for x,name,row,graphname,color,best in rows:
            graph,_ = graph_view(graphname,np.array([x,.75,0]),3.3,1.7,color)
            contig_text = f"{row['contigs']} contig  ·  N50 {vn(row['n50'])} bp"
            panel = VGroup(box(4.1,4.3,[x,.05,0],color=color if best else BORDER),
                           label(name,[x,1.83,0],24,color,3.8),graph,
                           label(f"{vn(row['nodes'])} đỉnh",[x,-.42,0],20,FG,3.7),
                           label(f"Tỷ lệ bộ gen {vn(row['genome_fraction'],2)}%",[x,-.95,0],22,color,3.7),
                           label(contig_text,[x,-1.42,0],17,MUTED,3.7),
                           label(f"Độ đồng nhất {vn(row['identity'],2)}%",[x,-1.8,0],16,MUTED,3.7))
            panels.add(panel)
        self.zoom_swap(None,run_time=.6)
        self.play(LaggedStart(*(FadeIn(p,scale=.8) for p in panels),lag_ratio=.3),run_time=1.6)
        self.add(self.note(f"ĐO THỰC TẾ, lỗi 1%  ·  contig dài {vn(abundance['final']['n50'])} nt do hai đầu chồng lên nhau ở chỗ nối vòng",GOLD))
        self.sfx("ding")
        self.play(Circumscribe(panels[2],color=TEAL,buff=.06,time_width=.5),Indicate(panels[2][4],color=TEAL),run_time=1.6)


class Scene09(FilmScene):
    number = 9

    def body(self):
        a,b=DATA["baseline"]["overlap"],DATA["baseline"]["debruijn"]
        ring=art.dna_ring(REF,[0,.05,0],1.45)
        halo,geo,labels=ring
        sticks,tips,backbone,shine,beads,arcs,anchors=geo
        L=len(REF)

        # 1. Walk the single path: the contig grows base by base.
        xs=np.linspace(-5.6,5.6,len(tips))
        walk=VGroup(*(t.copy().scale(1.35).move_to([x,.95,0]) for t,x in zip(tips,xs)))
        head=label("CONTIG DE BRUIJN  ·  đi theo con đường duy nhất",[-2.6,1.55,0],18,TEAL)
        tracker=ValueTracker(0)
        count=label("0 nt",[4.6,1.55,0],24,TEAL)
        count.add_updater(lambda m: m.become(label(f"{vn(tracker.get_value())} nt",[4.6,1.55,0],24,TEAL)))
        self.play(FadeIn(head,shift=DOWN*.1),run_time=.5)
        self.add(count)
        self.sfx("riser",delay=1.3)
        self.play(LaggedStart(*(FadeIn(d,scale=2.2) for d in walk),lag_ratio=.02),
                  tracker.animate.set_value(L),run_time=4.4,rate_func=linear)
        count.clear_updaters()
        self.remove(tracker)
        self.drift(2.6,1.02,[0,.95,0])

        # 2. Lay it beside the reference genome: identical base for base.
        ref=Line([-5.6,.35,0],[5.6,.35,0],color=BLUE,stroke_width=9)
        ref_label=label("BỘ GEN GỐC  ·  NC_001422.1",[-3.9,-.05,0],17,BLUE)
        scan=Line([-5.6,1.2,0],[-5.6,.15,0],color=GOLD,stroke_width=4)
        match=label(f"khớp {vn(L)} / {vn(L)}  ·  100%",[3.6,-.05,0],20,GOLD)
        self.play(Create(ref),FadeIn(ref_label),run_time=.7)
        self.play(scan.animate.shift(RIGHT*11.2),run_time=1.6,rate_func=smooth)
        self.sfx("ding",gain=.7)
        self.play(FadeIn(match,scale=1.3),FadeOut(scan),run_time=.6)
        self.drift(1.2,1.02,[0,.6,0])

        # 3. Curl it shut: the genome closes into its ring and every gene returns.
        self.play(*(FadeOut(m) for m in (ref,ref_label,match,head,count)),
                  *(d.animate(path_arc=-PI*.55).move_to(t.get_center()).scale(1/1.35) for d,t in zip(walk,tips)),
                  run_time=2.0)
        self.remove(walk)
        self.add(tips)
        centre=VGroup(label(f"{vn(L)} / {vn(L)}",[0,.3,0],24,GOLD,1.9),label("nt  ·  khớp 100%",[0,-.18,0],18,TEAL,1.9))
        self.sfx("chord")
        self.play(FadeIn(halo,scale=.6),FadeIn(sticks),Create(backbone),FadeIn(shine),FadeIn(beads),
                  FadeIn(centre,scale=1.3),run_time=1.1)
        self.add(anchors)
        for i in range(len(arcs)):
            self.sfx("sparkle",delay=.22*i,gain=.8)
        self.play(LaggedStart(*(AnimationGroup(Create(arc),FadeIn(tag,scale=1.6)) for arc,tag in zip(arcs,labels)),
                  lag_ratio=.22),run_time=2.8)
        self.drift(.8,1.02,[0,.05,0])

        # 4. Both algorithms reach the same genome; one is slower.
        cards=VGroup()
        for x,name,row,color in ((-4.75,"DE BRUIJN",b,TEAL),(4.75,"CHỒNG LẤP",a,PURPLE)):
            cards.add(VGroup(box(2.9,2.0,[x,.05,0],color=color),label(name,[x,.72,0],20,color),
                             label(f"{row['contigs']} contig  ·  {vn(row['genome_fraction'],0)}%",[x,.2,0],20,FG),
                             label(f"{vn(row['runtime_ms'])} ms",[x,-.3,0],30,color),
                             label(f"độ đồng nhất {vn(row['identity'],0)}%",[x,-.72,0],15,MUTED)))
        self.play(LaggedStart(*(FadeIn(c,shift=UP*.2) for c in cards),lag_ratio=.4),run_time=1.2)
        self.add(self.note("CHUẨN: 0% lỗi  ·  đối chiếu trên bộ gen vòng, cả hai chiều, cho phép xoay điểm bắt đầu  ·  vòng gen: tọa độ NCBI"))


class Scene10(FilmScene):
    number,title = 10,"TỪ 1977 ĐẾN HÔM NAY"

    def body(self):
        b=DATA["baseline"]["debruijn"]
        ring=art.dna_ring(REF,[0,.2,0],1.0)
        self.play(FadeIn(ring,scale=.6),run_time=1.0)
        then=VGroup(box(3.3,2.6,[-4.6,.15,0],color=GOLD),label("1977",[-4.6,.95,0],48,GOLD),
                    label("nhóm của Sanger",[-4.6,.25,0],20),
                    label("nhiều năm làm việc\nđọc trình tự trên gel",[-4.6,-.45,0],16,MUTED))
        now=VGroup(box(3.3,2.6,[4.6,.15,0],color=TEAL),label("HÔM NAY",[4.6,.95,0],38,TEAL),
                   label(f"{vn(DATA['config']['reads'])} mảnh ghép",[4.6,.25,0],20),
                   label(f"lắp ráp De Bruijn: {vn(b['runtime_ms'])} ms\n(đo trên máy tính của dự án)",[4.6,-.45,0],16,MUTED))
        self.play(FadeIn(then,shift=RIGHT*.3),run_time=.8)
        self.wait(1.6)
        self.sfx("ding",gain=.6)
        self.play(FadeIn(now,shift=LEFT*.3),run_time=.8)
        self.drift(4.4,1.03,[0,.2,0])
        hero=label("TỪ NHỮNG MẢNH GHÉP\nĐẾN MỘT BỘ GEN",[0,.75,0],52,FG,12)
        self.sfx("chord_soft")
        self.zoom_swap(hero,run_time=1.0)
        credits=label("Bin  ·  Đức  ·  Duyên",[0,-.95,0],30)
        self.play(FadeIn(credits,shift=UP*.15),run_time=1.0)
        self.add(self.note("Lắp ráp bộ gen bằng thuật toán đồ thị  ·  φX174 / NC_001422.1  ·  thí nghiệm tái lập được, seed 42"))
