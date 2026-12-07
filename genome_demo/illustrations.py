"""Hand-built vector illustrations and the bright background plate.

Everything is drawn from primitives in this file: no external images.
All drawings are schematic, not anatomical or structural models.
"""
from pathlib import Path
import math
import random
import numpy as np
from manim import *

ROOT = Path(__file__).resolve().parents[1]
BACKGROUND = ROOT / "assets" / "background.png"

INK, SLATE, STEEL, LIGHT = "#10223A", "#334155", "#64748B", "#CBD5E1"
SKIN, HAIR, COAT, COAT_LINE = "#F3C6A0", "#3B2A26", "#FFFFFF", "#94A3B8"
PINK, PINK_DARK, PINK_LIGHT = "#F472B6", "#BE185D", "#FCE7F3"
VIOLET, VIOLET_DARK = "#8B5CF6", "#5B21B6"


# --------------------------------------------------------------------------- background
def ensure_background(width=1920, height=1080):
    """Soft daylight gradient, colour glows, faint hexagon lattice, DNA helix and a
    navy subtitle strip. Regenerated only if missing."""
    if BACKGROUND.exists():
        return BACKGROUND
    from PIL import Image, ImageDraw, ImageFilter
    BACKGROUND.parent.mkdir(parents=True, exist_ok=True)
    y = np.linspace(0, 1, height)[:, None, None]
    top, bottom = np.array([248, 251, 255]), np.array([224, 236, 249])
    image = np.repeat(top*(1-y)+bottom*y, width, axis=1)
    xx, yy = np.meshgrid(np.arange(width), np.arange(height))
    for (cx, cy, r, color, alpha) in ((1700, 120, 620, (20, 184, 166), .22),
                                      (150, 950, 700, (139, 92, 246), .16),
                                      (980, -160, 520, (59, 130, 246), .12),
                                      (1500, 980, 480, (244, 114, 182), .10)):
        weight = alpha*np.exp(-((xx-cx)**2+(yy-cy)**2)/(2*(r/1.6)**2))[..., None]
        image = image*(1-weight)+np.array(color)*weight
    base = Image.fromarray(image.clip(0, 255).astype("uint8"), "RGB").convert("RGBA")
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    # Hexagon lattice, stronger toward the corners.
    size = 38
    for row in range(-1, height//int(size*1.5)+2):
        for col in range(-1, width//int(size*math.sqrt(3))+2):
            cx = col*size*math.sqrt(3)+(row % 2)*size*math.sqrt(3)/2
            cy = row*size*1.5
            corner = min(1, (abs(cx-width/2)/(width/2))**2+(abs(cy-height/2)/(height/2))**2)
            a = int(10+26*corner)
            points = [(cx+size*math.cos(math.radians(60*k+30)), cy+size*math.sin(math.radians(60*k+30))) for k in range(7)]
            draw.line(points, fill=(37, 99, 235, a), width=1)
    # Faint double helix along the right edge.
    for t in np.linspace(0, 1, 320):
        yv = 120+t*800
        phase = t*7*math.pi
        x1, x2 = 1810+46*math.sin(phase), 1810-46*math.sin(phase)
        draw.ellipse((x1-3, yv-3, x1+3, yv+3), fill=(13, 148, 136, 55))
        draw.ellipse((x2-3, yv-3, x2+3, yv+3), fill=(124, 58, 237, 55))
    for t in np.linspace(0, 1, 34):
        yv = 120+t*800
        phase = t*7*math.pi
        draw.line((1810+46*math.sin(phase), yv, 1810-46*math.sin(phase), yv), fill=(100, 116, 139, 40), width=2)
    overlay = overlay.filter(ImageFilter.GaussianBlur(.6))
    base = Image.alpha_composite(base, overlay)
    # Header wash and subtitle strip (manim y=-3.0 is pixel 945).
    strip = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sd = ImageDraw.Draw(strip)
    sd.rectangle((0, 0, width, 104), fill=(255, 255, 255, 120))
    for i in range(18):
        sd.rectangle((0, 950-i, width, 950-i), fill=(16, 34, 58, int(80*(1-i/18))))
    sd.rectangle((0, 950, width, height), fill=(16, 34, 58, 240))
    base = Image.alpha_composite(base, strip)
    base.convert("RGB").save(BACKGROUND)
    return BACKGROUND


# --------------------------------------------------------------------------- helpers
def poly(points, fill, stroke=None, width=0, opacity=1):
    return Polygon(*[np.array([x, y, 0]) for x, y in points], fill_color=fill, fill_opacity=opacity,
                   stroke_color=stroke or fill, stroke_width=width)


def rrect(w, h, center, fill, stroke=None, width=0, radius=.08, opacity=1):
    return RoundedRectangle(width=w, height=h, corner_radius=radius, fill_color=fill, fill_opacity=opacity,
                            stroke_color=stroke or fill, stroke_width=width).move_to([center[0], center[1], 0])


def limb(a, b, color, width, outline=None):
    parts = VGroup()
    if outline:
        parts.add(Line([*a, 0], [*b, 0], color=outline, stroke_width=width+4, cap_style=CapStyleType.ROUND))
    parts.add(Line([*a, 0], [*b, 0], color=color, stroke_width=width, cap_style=CapStyleType.ROUND))
    return parts


def flask(x, y, liquid, scale=1.0):
    glass = poly([(x-.12*scale, y+.75*scale), (x+.12*scale, y+.75*scale), (x+.12*scale, y+.42*scale),
                  (x+.42*scale, y), (x-.42*scale, y), (x-.12*scale, y+.42*scale)],
                 "#E0F2FE", "#7DD3FC", 2, .55)
    fluid = poly([(x-.3*scale, y+.13*scale), (x+.3*scale, y+.13*scale), (x+.4*scale, y+.01*scale), (x-.4*scale, y+.01*scale)],
                 liquid, liquid, 0, .85)
    return VGroup(glass, fluid)


# --------------------------------------------------------------------------- lab scene
def lab_scene():
    """Scientist at a light microscope, flat-illustration style. Returns (group, eyepiece_dot)."""
    rng = random.Random(7)
    back = VGroup()
    # Shelf with flasks and a sequencer monitor.
    back.add(Line([-6.2, 1.15, 0], [-2.4, 1.15, 0], color=LIGHT, stroke_width=10))
    for x, color in ((-5.6, "#14B8A6"), (-4.75, "#8B5CF6"), (-3.9, "#F59E0B"), (-3.05, "#F472B6")):
        back.add(flask(x, 1.2, color, .9))
    monitor = VGroup(rrect(2.6, 1.7, (4.75, .55), "#0F172A", "#475569", 3, .12),
                     rrect(.18, .5, (4.75, -.55), STEEL), rrect(1.0, .1, (4.75, -.82), SLATE))
    bars = VGroup()
    for i in range(22):
        base = "ACGT"[rng.randrange(4)]
        color = {"A": "#22C55E", "C": "#F59E0B", "G": "#3B82F6", "T": "#F43F5E"}[base]
        h = rng.uniform(.15, .9)
        bars.add(Rectangle(width=.07, height=h, fill_color=color, fill_opacity=.95, stroke_width=0)
                 .move_to([3.7+i*.1, .05+h/2, 0]))
    monitor.add(bars, Text("ACGT", font="Consolas", font_size=16, color="#94A3B8").move_to([4.75, 1.18, 0]))
    back.add(monitor)
    # Scientist (behind the table edge).
    person = VGroup()
    torso = poly([(-.35, 1.45), (.5, 1.42), (.82, .45), (.72, -1.7), (-.75, -1.7), (-.7, .45)], COAT, COAT_LINE, 2.5)
    collar = poly([(.02, 1.45), (.38, 1.43), (.26, 1.05)], "#93C5FD", "#60A5FA", 1.5)
    lapel = Line([.26, 1.05, 0], [.55, -.4, 0], color=COAT_LINE, stroke_width=2)
    pocket = rrect(.38, .05, (.28, .3), COAT_LINE)
    neck = rrect(.26, .3, (.22, 1.55), SKIN)
    head = Circle(radius=.42, fill_color=SKIN, fill_opacity=1, stroke_width=0).move_to([.42, 1.98, 0])
    c = np.array([.40, 2.02])
    hair_pts = [tuple(c+.45*np.array([math.cos(t), math.sin(t)])) for t in np.linspace(.42*math.pi, 1.38*math.pi, 18)]
    hair = poly(hair_pts+[(.18, 1.85), (.3, 2.12), (.55, 2.25)], HAIR, HAIR)
    ear = Circle(radius=.08, fill_color="#E9AE86", fill_opacity=1, stroke_width=0).move_to([.3, 1.93, 0])
    glasses = Line([.72, 2.04, 0], [.88, 2.04, 0], color=INK, stroke_width=3)
    upper_arm = limb((.25, 1.2), (.95, .2), COAT, 30, COAT_LINE)
    fore_arm = limb((.95, .2), (1.55, -.2), COAT, 26, COAT_LINE)
    hand = Circle(radius=.12, fill_color=SKIN, fill_opacity=1, stroke_width=0).move_to([1.62, -.24, 0])
    person.add(torso, collar, lapel, pocket, neck, head, hair, ear, glasses, upper_arm, fore_arm, hand)
    # Microscope.
    scope = VGroup()
    scope.add(rrect(2.2, .32, (1.95, -1.36), SLATE, radius=.1))
    scope.add(poly([(2.6, -1.2), (2.98, -1.2), (2.98, .95), (2.3, 1.55), (2.04, 1.3), (2.62, .82)], "#475569"))
    glow = VGroup(*(Circle(radius=r, fill_color="#FDE68A", fill_opacity=o, stroke_width=0).move_to([1.8, -.78, 0])
                    for r, o in ((.42, .18), (.28, .35), (.14, .9))))
    scope.add(glow)
    scope.add(rrect(1.7, .12, (1.88, -.22), "#1E293B", radius=.03))
    dish = VGroup(Ellipse(width=.95, height=.16, fill_color="#BFE9FF", fill_opacity=.9, stroke_color="#60A5FA",
                          stroke_width=2).move_to([1.78, -.1, 0]))
    dish.add(*(Dot([1.78+rng.uniform(-.3, .3), -.1+rng.uniform(-.03, .03), 0], radius=.018, color=PINK) for _ in range(9)))
    scope.add(dish)
    scope.add(rrect(.26, .48, (1.8, .28), STEEL, radius=.04))
    scope.add(rrect(.75, .22, (1.9, .6), SLATE, radius=.08))
    scope.add(limb((1.95, .72), (1.28, 1.72), "#475569", 34))
    scope.add(limb((1.28, 1.72), (1.08, 2.02), "#1E293B", 26))
    scope.add(Circle(radius=.22, fill_color="#1E293B", fill_opacity=1, stroke_color="#94A3B8", stroke_width=2).move_to([2.8, -.42, 0]))
    eyepiece = Dot([1.06, 2.05, 0], radius=.001, fill_opacity=0)
    scope.add(eyepiece)
    # Table in front of everything.
    table = VGroup(rrect(12.6, .16, (0, -1.58), "#94A3B8", radius=.04),
                   rrect(12.2, 1.0, (0, -2.16), "#E2E8F0", "#CBD5E1", 2, .02))
    rack = VGroup(rrect(1.4, .12, (-4.3, -1.2), "#94A3B8", radius=.03))
    for i, color in enumerate(("#14B8A6", "#8B5CF6", "#F59E0B", "#F472B6", "#3B82F6")):
        x = -4.85+i*.27
        rack.add(rrect(.16, .75, (x, -1.05), "#F1F5F9", "#94A3B8", 1.5, .07, .8),
                 rrect(.12, .3, (x, -1.25), color, radius=.05))
    group = VGroup(back, person, scope, rack, table)
    return group, eyepiece


# --------------------------------------------------------------------------- micro scales
def microscope_field(center=ORIGIN, radius=2.25, seed=3):
    """Bright-field view through the eyepiece: rod-shaped bacteria (Gram stain colours)."""
    rng = random.Random(seed)
    center = np.array(center)
    disc = Circle(radius=radius, fill_color="#FFF7E6", fill_opacity=1, stroke_width=0).move_to(center)
    halo = VGroup(*(Circle(radius=radius-i*.05, stroke_color="#F59E0B", stroke_opacity=.05, stroke_width=10).move_to(center)
                    for i in range(6)))
    rods = VGroup()
    placed = []
    while len(rods) < 18:
        p = center+np.array([rng.uniform(-1, 1), rng.uniform(-1, 1), 0])*(radius-.55)
        if np.linalg.norm(p-center) > radius-.5 or any(np.linalg.norm(p-q) < .62 for q in placed):
            continue
        placed.append(p)
        rod = RoundedRectangle(width=rng.uniform(.72, 1.0), height=.28, corner_radius=.14, fill_color=PINK,
                               fill_opacity=.88, stroke_color=PINK_DARK, stroke_width=1.6).move_to(p)
        rod.rotate(rng.uniform(0, PI))
        rods.add(rod)
    rim = Circle(radius=radius+.18, stroke_color="#0F172A", stroke_width=26, fill_opacity=0).move_to(center)
    return VGroup(disc, halo, rods, rim), rods


def phage_glyph(center, size=.24):
    hexagon = RegularPolygon(6, radius=size, fill_color=VIOLET, fill_opacity=1, stroke_color=VIOLET_DARK,
                             stroke_width=2).move_to(center)
    facets = VGroup(*(Line(center, np.array(center)+size*np.array([math.cos(a), math.sin(a), 0]), color=VIOLET_DARK,
                           stroke_width=1.2) for a in np.arange(0, TAU, TAU/3)+PI/6))
    knobs = VGroup(*(Dot(np.array(center)+size*1.28*np.array([math.cos(a), math.sin(a), 0]), radius=size*.17,
                         color=VIOLET_DARK) for a in np.arange(0, TAU, TAU/6)))
    return VGroup(knobs, hexagon, facets)


def bacterium_closeup(seed=5):
    """One E. coli cell, membrane, nucleoid and ribosomes; returns (cell, docking points)."""
    rng = random.Random(seed)
    outer = RoundedRectangle(width=10.4, height=2.7, corner_radius=1.35, fill_color=PINK, fill_opacity=.95,
                             stroke_color=PINK_DARK, stroke_width=6).move_to([0, -1.05, 0])
    inner = RoundedRectangle(width=10.0, height=2.3, corner_radius=1.15, fill_color=PINK_LIGHT, fill_opacity=1,
                             stroke_color="#F9A8D4", stroke_width=3).move_to([0, -1.05, 0])
    nucleoid = VMobject(stroke_color="#DB2777", stroke_width=3, stroke_opacity=.55)
    nucleoid.set_points_smoothly([np.array([x, -1.05+.45*math.sin(2.3*x)+rng.uniform(-.2, .2), 0])
                                  for x in np.linspace(-3.6, 3.6, 22)])
    ribosomes = VGroup(*(Dot([rng.uniform(-4.4, 4.4), -1.05+rng.uniform(-.85, .85), 0], radius=.045, color="#EC4899")
                         for _ in range(60)))
    dock = [np.array([x, .3+.22, 0]) for x in (-3.6, -1.7, .2, 2.1, 3.9)]
    return VGroup(outer, inner, nucleoid, ribosomes), dock


def capsid_3d(center=ORIGIN, scale=1.15, angle=.0):
    """Shaded icosahedron with the 12 vertex spikes of φX174 (schematic)."""
    phi = (1+math.sqrt(5))/2
    v = np.array([(0, a, b*phi) for a in (-1, 1) for b in (-1, 1)] +
                 [(a, b*phi, 0) for a in (-1, 1) for b in (-1, 1)] +
                 [(b*phi, 0, a) for a in (-1, 1) for b in (-1, 1)], dtype=float)
    ca, sa = math.cos(angle), math.sin(angle)
    rot = np.array([[.85, 0, .526], [.2, .925, -.323], [-.486, .38, .788]])@np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]])
    r = v@rot.T
    faces = [(i, j, k) for i in range(12) for j in range(i+1, 12) for k in range(j+1, 12)
             if all(abs(np.linalg.norm(v[a]-v[b])-2) < .01 for a, b in ((i, j), (j, k), (i, k)))]
    center = np.array(center)
    shapes = VGroup()
    light = np.array([-.4, .6, .7])/np.linalg.norm([-.4, .6, .7])
    for f in sorted(faces, key=lambda f: r[list(f)][:, 2].mean()):
        n = np.cross(r[f[1]]-r[f[0]], r[f[2]]-r[f[0]])
        n = n/np.linalg.norm(n)
        if n@r[list(f)].mean(axis=0) < 0:
            n = -n
        if n[2] <= 0:
            continue
        shade = .35+.65*max(0, n@light)
        color = interpolate_color(ManimColor(VIOLET_DARK), ManimColor("#C4B5FD"), shade)
        shapes.add(Polygon(*[center+scale*np.array([r[i][0], r[i][1], 0]) for i in f], fill_color=color, fill_opacity=1,
                           stroke_color="#EDE9FE", stroke_width=1.5))
    spikes = VGroup()
    for p in r:
        if p[2] < -.3:
            continue
        base, tip = center+scale*np.array([p[0], p[1], 0]), center+scale*1.22*np.array([p[0], p[1], 0])
        spikes.add(Line(base, tip, color=VIOLET_DARK, stroke_width=5), Dot(tip, radius=.09*scale, color="#A78BFA"))
    return VGroup(spikes, shapes)


# --------------------------------------------------------------------------- genome ring
# Gene coordinates (1-based, inclusive) from the NCBI RefSeq NC_001422.1 feature
# table; classic φX174 gene letters. Lane 1 holds genes that overlap lane 0.
GENES = [  # (letter, start, end, lane, colour)
    ("A", 3981, 136, 0, "#F59E0B"), ("C", 133, 393, 0, "#A78BFA"), ("D", 390, 848, 0, "#3B82F6"),
    ("J", 848, 964, 0, "#EAB308"), ("F", 1001, 2284, 0, "#14B8A6"), ("G", 2395, 2922, 0, "#22C55E"),
    ("H", 2931, 3917, 0, "#6366F1"), ("B", 5075, 51, 1, "#FB7185"), ("K", 51, 221, 1, "#F97316"),
    ("E", 568, 843, 1, "#EC4899"),
]
BASE_COLOURS = {"A": "#16A34A", "T": "#E11D48", "G": "#2563EB", "C": "#D97706"}


def _angle(position, length):
    """Genome position -> angle; position 1 at the top, running clockwise."""
    return PI/2 - TAU*(position-1)/length


def dna_ring(sequence, center=ORIGIN, radius=1.45, count=120, genes=True):
    """Circular single-stranded DNA: one sugar-phosphate backbone with unpaired
    bases pointing inward (colours sample the real sequence) and the gene map
    as outer arcs. Returns a VGroup with .geo (rotate this) and .labels
    (gene letters that stay upright and follow their arcs)."""
    c = np.array(center, dtype=float)
    L = len(sequence)
    halo = VGroup(*(Circle(radius=radius*f, stroke_width=0, fill_color=col, fill_opacity=o).move_to(c)
                    for f, col, o in ((1.42, "#BAE6FD", .16), (1.2, "#99F6E4", .18), (.93, "#FFFFFF", .7))))
    ring_pt = lambda r, a: c+r*np.array([math.cos(a), math.sin(a), 0])
    backbone = ParametricFunction(lambda t: ring_pt(radius+.025*math.sin(count*t/2), t),
                                  t_range=[0, TAU, TAU/720], color="#1E3A5F", stroke_width=7)
    shine = ParametricFunction(lambda t: ring_pt(radius+.025*math.sin(count*t/2)+.012, t),
                               t_range=[0, TAU, TAU/720], color="#7DD3FC", stroke_width=2)
    beads, sticks, tips = VGroup(), VGroup(), VGroup()
    step = L//count
    for i in range(count):
        a = _angle(i*step+1, L)
        colour = BASE_COLOURS.get(sequence[i*step], INK)
        inner = radius-(.17 if i % 2 else .23)
        sticks.add(Line(ring_pt(radius-.03, a), ring_pt(inner, a), color=colour, stroke_width=3.2,
                        cap_style=CapStyleType.ROUND))
        tips.add(Dot(ring_pt(inner, a), radius=.036, color=colour))
        beads.add(Dot(ring_pt(radius, a), radius=.022, color="#E0F2FE"))
    geo = VGroup(sticks, tips, backbone, shine, beads)
    labels = VGroup()
    if genes:
        arcs, anchors = VGroup(), VGroup()
        for letter, start, end, lane, colour in GENES:
            span = ((end-start) % L)+1
            r = radius+.17+.15*lane
            gap = .012
            arcs.add(Arc(radius=r, start_angle=_angle(start, L)-gap, angle=-(TAU*span/L-2*gap),
                         arc_center=c, color=colour, stroke_width=8))
            mid = _angle(start+span/2, L)
            anchor = Dot(ring_pt(radius+.5+.17*lane, mid), radius=.001, fill_opacity=0, stroke_width=0)
            anchors.add(anchor)
            tag = Text(letter, font="Segoe UI", font_size=17, color=colour, weight=BOLD).move_to(anchor)
            tag.add_updater(lambda m, a=anchor: m.move_to(a.get_center()))
            labels.add(tag)
        geo.add(arcs, anchors)
    group = VGroup(halo, geo, labels)
    group.geo, group.labels = geo, labels
    return group


# --------------------------------------------------------------------------- sequencer
def sequencer(center=ORIGIN):
    """Generic benchtop short-read sequencer (no real product). Returns
    (group, slot_point, screen) where screen is the dark display rectangle."""
    x, y = center[0], center[1]
    body = VGroup(rrect(4.3, 3.3, (x+.05, y-.08), "#1E3A5F", radius=.28, opacity=.1),
                  rrect(4.3, 3.3, (x, y), "#F8FAFC", "#94A3B8", 2.5, .28))
    lid = rrect(4.3, .55, (x, y+1.375), "#E2E8F0", "#94A3B8", 2.5, .2)
    screen = rrect(2.25, 1.45, (x-.8, y+.2), "#0F172A", "#475569", 3, .1)
    rng = random.Random(11)
    bars = VGroup()
    for i in range(16):
        h = rng.uniform(.12, .6)
        base = "ACGT"[rng.randrange(4)]
        bars.add(Rectangle(width=.08, height=h, stroke_width=0, fill_opacity=.95,
                           fill_color=BASE_COLOURS[base]).move_to([x-1.6+i*.11, y-.25+h/2, 0]))
    status = Text("SẴN SÀNG", font="Segoe UI", font_size=14, color="#5EEAD4").move_to([x-.8, y+.68, 0])
    door = VGroup(rrect(1.3, 1.45, (x+1.38, y+.2), "#E2E8F0", "#94A3B8", 2, .12),
                  rrect(.95, .12, (x+1.38, y+.45), "#334155", radius=.04),
                  Text("flow cell", font="Segoe UI", font_size=12, color=STEEL).move_to([x+1.38, y+.1, 0]))
    leds = VGroup(*(Dot([x-1.6+i*.22, y-1.15, 0], radius=.05, color="#14B8A6" if i < 5 else LIGHT)
                    for i in range(8)))
    strip = rrect(3.7, .06, (x, y-.85), "#14B8A6", radius=.03)
    feet = VGroup(rrect(.6, .14, (x-1.5, y-1.72), SLATE, radius=.05), rrect(.6, .14, (x+1.5, y-1.72), SLATE, radius=.05))
    group = VGroup(feet, body, lid, screen, bars, status, door, strip, leds)
    group.status, group.leds = status, leds
    return group, np.array([x+1.38, y+.45, 0]), screen


def cluster(center, colour="#94A3B8", size=.22, seed=0, n=14):
    """A bridge-amplified cluster: many copies of one fragment, drawn as a dot cloud."""
    rng = random.Random(seed)
    c = np.array(center, dtype=float)
    dots = VGroup(*(Dot(c+np.array([rng.gauss(0, size*.38), rng.gauss(0, size*.38), 0]), radius=size*.12,
                        color=colour) for _ in range(n)))
    glow = Circle(radius=size, stroke_width=0, fill_color=colour, fill_opacity=.18).move_to(c)
    return VGroup(glow, dots)
