"""Editable microscopy illustrations at two explicitly different detail levels.

The Gram-stained optical field shows morphology and stain variation only.
The subsequent cutaway explains structures which are not resolved in that view.
References: https://www.ncbi.nlm.nih.gov/sites/books/NBK26880/
https://www.ncbi.nlm.nih.gov/books/NBK579948/
"""
import math
import random

import numpy as np
from manim import *


def capsule(length, diameter, color, opacity=1, stroke=0, stroke_color=None):
    # RoundedRectangle's corner radius can leave straight-looking end caps;
    # explicit semicircles retain a biological rod silhouette at every zoom.
    r = diameter/2
    half = (length-diameter)/2
    pts = [np.array([half+r*math.cos(t), r*math.sin(t), 0])
           for t in np.linspace(-PI/2, PI/2, 15)]
    pts += [np.array([-half+r*math.cos(t), r*math.sin(t), 0])
            for t in np.linspace(PI/2, 3*PI/2, 15)]
    body = VMobject(fill_color=color, fill_opacity=opacity,
                    stroke_color=stroke_color or color, stroke_width=stroke)
    body.set_points_as_corners([*pts, pts[0]])
    return body


# --------------------------------------------------------------------------- optical field
FIELD_UM = 12.0          # field-of-view diameter in micrometres
FIELD_PX = 1100          # raster resolution of the field image


def _gaussian_blur(image, sigma):
    """Separable-equivalent Gaussian blur by FFT (numpy only, wraps at edges,
    which is harmless because the canvas has a wide empty margin)."""
    if sigma <= 0:
        return image
    h, w = image.shape
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None, :]
    kernel = np.exp(-2*(math.pi*sigma)**2*(fx**2+fy**2))
    return np.real(np.fft.ifft2(np.fft.fft2(image)*kernel))


def _smooth_noise(rng, shape, sigma, amplitude=1.):
    noise = _gaussian_blur(rng.standard_normal(shape), sigma)
    return amplitude*noise/(noise.std()+1e-9)


def _capsule_distance(cell, ux, uy):
    """Signed distance (µm) from points to a cell outline, with curvature and,
    for dividing cells, a shallow central constriction."""
    ca, sa = math.cos(cell["angle"]), math.sin(cell["angle"])
    lx = (ux-cell["pos"][0])*ca+(uy-cell["pos"][1])*sa
    ly = -(ux-cell["pos"][0])*sa+(uy-cell["pos"][1])*ca
    ly = ly-cell["bend"]*lx**2
    half = cell["length"]/2-cell["width"]/2
    radius = cell["width"]/2*np.ones_like(lx)
    if cell["dividing"]:
        radius = radius*(1-.38*np.exp(-(lx/.2)**2))
    dx = np.clip(np.abs(lx)-half, 0, None)
    return np.hypot(dx, ly)-radius, lx, ly, dx


def _cell_layout(seed):
    """Gram-stained E. coli smear: rods 1.4-2.8 µm long and 0.55-0.75 µm wide,
    some dividing (longer, with a constriction), some end-to-end pairs and small
    groups, a few slightly out of the focal plane. Cells never overlap."""
    rng = random.Random(seed)
    grid = np.linspace(-FIELD_UM/2, FIELD_UM/2, 240)
    gx, gy = np.meshgrid(grid, grid)
    occupied = np.zeros_like(gx, dtype=bool)
    cells = []
    attempts = 0
    while len(cells) < 17 and attempts < 4000:
        attempts += 1
        if cells and rng.random() < .35:
            other = rng.choice(cells)
            if rng.random() < .55:   # end-to-end, as after division
                d = np.array([math.cos(other["angle"]), math.sin(other["angle"])])*rng.choice((-1, 1))
                angle = other["angle"]+rng.uniform(-.35, .35)
                pos = other["pos"]+d*(other["length"]/2+1.15)
            else:                    # side by side in a small group
                t = rng.uniform(0, TAU)
                pos = other["pos"]+np.array([math.cos(t), math.sin(t)])*rng.uniform(.9, 1.3)
                angle = other["angle"]+rng.uniform(-.6, .6)
        else:
            t, rad = rng.uniform(0, TAU), (FIELD_UM/2-1.4)*math.sqrt(rng.random())
            pos = np.array([math.cos(t), math.sin(t)])*rad
            angle = rng.uniform(0, PI)
        dividing = rng.random() < .2
        cell = {"pos": pos, "angle": angle,
                "length": rng.uniform(2.4, 3.0) if dividing else min(2.8, max(1.4, rng.gauss(2.0, .35))),
                "width": rng.uniform(.55, .75), "dividing": dividing,
                "stain": rng.uniform(.8, 1.15), "bend": rng.uniform(-.05, .05),
                "defocus": (rng.choice([1, 1, 2]) if rng.random() < .25 else 0)}
        if np.hypot(*pos)+cell["length"]/2 > FIELD_UM/2-.5 or pos[1] < -FIELD_UM/2*.55:
            continue
        d = _capsule_distance(cell, gx, gy)[0]
        footprint = d < .12
        if (footprint & occupied).any():
            continue
        occupied |= footprint
        cells.append(cell)
    return cells


def _render_field(path, seed):
    """Bright-field transmission image: Beer-Lambert absorption of a pink-red
    counterstain, uneven illumination, dye debris, defocus blur and sensor noise."""
    from PIL import Image
    rng = np.random.default_rng(seed)
    n = FIELD_PX
    px = n/FIELD_UM
    yy, xx = np.mgrid[0:n, 0:n]
    ux, uy = (xx-n/2)/px, (n/2-yy)/px            # micrometres, y up
    cells = _cell_layout(seed)
    layers = {}
    for cell in cells:
        d, lx, ly, dx = _capsule_distance(cell, ux, uy)
        inside = 1/(1+np.exp(d/.035))
        rim = np.exp(-((d+.05)/.05)**2)                     # slightly darker edge
        centre = np.exp(-(ly/(cell["width"]*.3))**2)*np.clip(1-dx/.25, 0, 1)
        od = cell["stain"]*(inside*(.8-.12*centre)+.16*rim*inside)
        layers.setdefault(cell["defocus"], np.zeros((n, n)))
        layers[cell["defocus"]] += od
    mottling = 1+_smooth_noise(rng, (n, n), 6, .07)
    total = np.zeros((n, n))
    for level, od in layers.items():
        total += _gaussian_blur(od*mottling, (1.6, 4.5, 8.0)[level])
    # Dye debris: crystal-violet specks and faint pink smears on the slide.
    debris_v, debris_p = np.zeros((n, n)), np.zeros((n, n))
    for _ in range(28):
        x, y = rng.integers(0, n, 2)
        r = rng.uniform(1.0, 2.6)
        debris_v += np.exp(-((xx-x)**2+(yy-y)**2)/(2*r*r))*rng.uniform(.12, .4)
    for _ in range(6):   # a few irregular dye flakes
        x, y = rng.integers(0, n, 2)
        for _ in range(5):
            ox, oy = rng.normal(0, 3, 2)
            r = rng.uniform(1.5, 3)
            debris_v += np.exp(-((xx-x-ox)**2+(yy-y-oy)**2)/(2*r*r))*rng.uniform(.15, .35)
    for _ in range(14):
        x, y = rng.integers(0, n, 2)
        r = rng.uniform(25, 70)
        debris_p += np.exp(-((xx-x)**2+(yy-y)**2)/(2*r*r))*rng.uniform(.03, .08)
    debris_v = _gaussian_blur(debris_v, 1.2)
    # Illumination: warm halogen light, slightly uneven, falling off to the edge.
    rr = np.hypot(ux, uy)/(FIELD_UM/2)
    illum = (1-.16*rr**2.4)*(1+_smooth_noise(rng, (n, n), 90, .025))
    light = np.array([.985, .955, .93])
    absorb_cell = np.array([.30, 1.45, .88])               # safranin: absorbs green
    absorb_violet = np.array([.95, 1.25, .45])
    absorb_pink = np.array([.15, .9, .55])
    rgb = np.empty((n, n, 3))
    for k in range(3):
        rgb[..., k] = light[k]*illum*np.exp(-total*absorb_cell[k]-debris_v*absorb_violet[k]-debris_p*absorb_pink[k])
    rgb += rng.normal(0, .012, rgb.shape)
    rgb = np.clip(rgb, 0, 1)
    # Circular field stop with a soft edge.
    edge = np.clip((FIELD_UM/2-np.hypot(ux, uy))*px/2.5, 0, 1)
    shade = np.clip(1-.55*np.exp(-(FIELD_UM/2-np.hypot(ux, uy))*px/14), 0, 1)
    rgb *= shade[..., None]
    rgba = np.dstack([rgb, edge])
    Image.fromarray((rgba*255).astype("uint8"), "RGBA").save(path)
    return cells


def microscope_field(center=ORIGIN, radius=2.25, seed=3):
    """Gram-stained bright-field view of E. coli, 12 µm field diameter.

    The field is a raster rendered here from a simple optical model (stain
    absorption, defocus, illumination, debris), cached under assets/.
    Returns (field, rods): field is a Group (image, ruler, rim, rods) and rods
    holds invisible outlines at every cell, used as zoom/focus targets."""
    from pathlib import Path
    path = Path(__file__).resolve().parents[1]/"assets"/f"ecoli_brightfield_s{seed}.png"
    cells = _cell_layout(seed)
    if not path.exists():
        _render_field(path, seed)
    center = np.array(center, dtype=float)
    units = radius/(FIELD_UM/2)
    image = ImageMobject(str(path)).scale_to_fit_width(2*radius).move_to(center)
    rods = VGroup()
    for cell in cells:
        outline = capsule(cell["length"]*units, cell["width"]*units, "#FFFFFF", 0)
        outline.rotate(cell["angle"]).move_to(center+units*np.array([*cell["pos"], 0]))
        outline.set_stroke(opacity=0)
        rods.add(outline)
    scale_center = center+np.array([radius*.42, -radius*.8, 0])
    line = Line(scale_center+LEFT*units, scale_center+RIGHT*units, color="#2B2230", stroke_width=3)
    ticks = VGroup(*(Line(p+UP*.035, p+DOWN*.035, color="#2B2230", stroke_width=2)
                     for p in (line.get_start(), line.get_end())))
    caption = Text("2 µm", font="Segoe UI", font_size=12, color="#2B2230").next_to(line, UP, buff=.055)
    ruler = VGroup(line, ticks, caption)
    rim = VGroup(Circle(radius=radius+.05, stroke_color="#1F2937", stroke_width=7).move_to(center),
                 Circle(radius=radius+.01, stroke_color="#6B7280", stroke_width=1.2).move_to(center))
    field = OpticalField(image, ruler, rim, rods)
    field.units_per_micron = units
    field.scale_bar = line
    return field, rods


class OpticalField(Group):
    """Group of an image and vector overlays that can fade as one."""
    def set_opacity(self, opacity, family=True):
        for m in self.submobjects:
            m.set_opacity(opacity)
        return self

    def fade(self, darkness=.5, family=True):
        return self.set_opacity(1-darkness)


def _smooth_walk(rng, n, ax, ay, center, step=.11):
    """Bounded random walk, smoothed: a tangled closed-ish fibre for the nucleoid."""
    pts, p, heading = [], np.array([-ax*.8, 0.]), 0.
    for _ in range(n):
        heading += rng.gauss(0, .55)
        q = p+step*np.array([math.cos(heading), math.sin(heading)])
        if (q[0]/ax)**2+(q[1]/ay)**2 > 1:
            heading += PI*rng.uniform(.6, 1.4)
            continue
        p = q
        pts.append(center+np.array([p[0], p[1], 0]))
    return pts


def bacterium_closeup(seed=5, dark=False):
    """Didactic cutaway of a Gram-negative rod (E. coli), roughly 3 µm frame.

    Outside -> inside: fimbriae and flagella, outer membrane (bilayer), thin
    peptidoglycan wall, inner membrane (bilayer), cytoplasm with ribosomes and
    polysomes, and the nucleoid as a tangled DNA fibre without a membrane.
    Envelope thickness is exaggerated so each layer is visible."""
    rng = random.Random(seed)
    center = np.array([0,-1.05,0])

    # Appendages first so the body covers their roots.
    appendages = VGroup()
    outline = capsule(10.4,2.7,"#000000",0).move_to(center)
    def flagellum(base, direction, length):
        base = center+np.array([*base, 0])
        d = np.array(direction, dtype=float); d /= np.linalg.norm(d)
        perp = np.array([-d[1], d[0], 0])
        phase = rng.uniform(0, TAU)
        pts = [base+d*u+perp*.11*math.sin(u*5.2+phase)*min(1,u/.4) for u in np.linspace(0,length,90)]
        f = VMobject(stroke_color="#8E4A6E",stroke_width=2.2,stroke_opacity=.85)
        f.set_points_smoothly(pts)
        return f
    # Peritrichous flagella, cut by the frame; kept clear of the subtitle band.
    for base,direction,length in (((5.18,.15),(1,.12,0),1.9),((4.85,-.85),(.85,-.38,0),1.6),
                                  ((-5.18,0.),(-1,.08,0),1.9),((-4.8,-.9),(-.85,-.4,0),1.6),
                                  ((1.6,-1.33),(.55,-.3,0),1.0),((-2.2,-1.33),(-.6,-.3,0),1.0)):
        appendages.add(flagellum(base,direction,length))
    for i in range(150):
        t = i/150+rng.uniform(-.002,.002)
        p = outline.point_from_proportion(t % 1)
        q = outline.point_from_proportion((t+.002) % 1)
        tangent = (q-p)/max(1e-6,np.linalg.norm(q-p))
        normal = np.array([tangent[1],-tangent[0],0])
        if np.dot(normal,p-center) < 0:
            normal = -normal
        length = rng.uniform(.1,.19)
        appendages.add(Line(p,p+normal*length,color="#B0597F",stroke_width=1.1,stroke_opacity=.75))

    # Envelope: outer membrane, periplasm + peptidoglycan, inner membrane.
    shell = VGroup(capsule(10.4,2.7,"#C1567F").move_to(center),
                   capsule(10.26,2.56,"#E7A0B6").move_to(center))
    def bilayer(length, diameter, colour, heads):
        group = VGroup(capsule(length,diameter,colour,0,2.2,colour).move_to(center),
                       capsule(length-.1,diameter-.1,colour,0,2.2,colour).move_to(center))
        ring = capsule(length-.05,diameter-.05,"#000000",0).move_to(center)
        dots = VGroup(*(Dot(ring.point_from_proportion(k/heads),radius=.014,color=colour)
                        for k in range(heads)))
        return VGroup(group,dots)
    outer = bilayer(10.4,2.7,"#7A2852",300)
    wall = VGroup(capsule(10.0,2.34,"#F0C59A",1,1.2,"#A77853").move_to(center),
                  DashedVMobject(capsule(10.0,2.34,"#000000",0,1.6,"#A77853").move_to(center),
                                 num_dashes=160,dashed_ratio=.55))
    membrane = VGroup(capsule(9.82,2.16,"#F2C9D6",1).move_to(center),
                      bilayer(9.82,2.16,"#8D345F",290))
    cytoplasm = capsule(9.62,1.96,"#FBE4E2",1,0).move_to(center)
    texture = VGroup()
    for _ in range(320):
        x,y = rng.uniform(-4.6,4.6),rng.uniform(-.85,.85)
        if (abs(x)>4.0 and (abs(x)-4.0)**2+y**2>.8**2):
            continue
        texture.add(Dot(center+np.array([x,y,0]),radius=rng.uniform(.008,.018),
                        color="#D99AA9",fill_opacity=rng.uniform(.25,.55)))

    # Nucleoid: a paler region holding one long tangled DNA fibre.
    cloud = VGroup(*(Ellipse(width=6.0*f,height=1.35*f,fill_color="#E9DDF4",fill_opacity=.28,
                             stroke_width=0).move_to(center) for f in (1,.85,.7)))
    walk_rng = random.Random(seed+11)
    fibre = VMobject(stroke_color="#6E4FA3",stroke_width=1.5,stroke_opacity=.85)
    fibre.set_points_smoothly(_smooth_walk(walk_rng,900,2.75,.56,center))
    nucleoid = VGroup(cloud,fibre)

    # Ribosomes (large + small subunit), denser outside the nucleoid, and a few
    # polysomes: several ribosomes reading one mRNA.
    ribosomes = VGroup()
    def ribosome(p, angle=0):
        u = np.array([math.cos(angle),math.sin(angle),0])
        return VGroup(Dot(p,radius=.036,color="#B05C64"),Dot(p+u*.034,radius=.024,color="#DB8C8C"))
    count = 0
    while count < 150:
        x,y = rng.uniform(-4.5,4.5),rng.uniform(-.8,.8)
        if abs(x)>3.95 and (abs(x)-3.95)**2+y**2>.78**2:
            continue
        inside = (x/3.0)**2+(y/.68)**2 < 1
        if inside and rng.random() < .8:
            continue
        ribosomes.add(ribosome(center+np.array([x,y,0]),rng.uniform(0,TAU)))
        count += 1
    for x0,y0 in ((-3.75,.45),(3.4,-.5),(-.6,-.78),(2.9,.55)):
        mrna_pts = [center+np.array([x0+.11*k,y0+.08*math.sin(k*.9),0]) for k in range(9)]
        mrna = VMobject(stroke_color="#4B7F8C",stroke_width=1.3).set_points_smoothly(mrna_pts)
        ribosomes.add(mrna,*(ribosome(mrna_pts[k]+UP*.045,PI/2) for k in range(1,9,2)))

    labels = VGroup()
    def annotation(value, position, target, color="#513B57"):
        if dark:
            color = "#F7C676" if color=="#885D3C" else "#C5B8D9"
        label = Text(value,font="Segoe UI",font_size=16 if dark else 14,color=color).move_to(position)
        start = label.get_bottom()+DOWN*.06
        leader = VMobject(stroke_color=color,stroke_width=1.2,stroke_opacity=.8)
        leader.set_points_as_corners([start,[start[0],target[1]+.12,0],target])
        labels.add(leader,Dot(target,radius=.025,color=color),label)
    annotation("Màng ngoài",[-4.05,1.14,0],np.array([-4.05,.28,0]))
    annotation("Thành peptidoglycan",[-1.85,1.38,0],np.array([-2.9,.12,0]),"#885D3C")
    annotation("Màng sinh chất",[.9,1.14,0],np.array([1.35,.03,0]))
    def tag(value, position, color):
        text = Text(value,font="Segoe UI",font_size=14,color=color).move_to(position)
        back = RoundedRectangle(width=text.width+.16,height=text.height+.1,corner_radius=.05,
                                fill_color="#FFF7F7",fill_opacity=.88,stroke_width=0).move_to(text)
        return VGroup(back,text)
    labels.add(tag("Vùng nhân\n(ADN)",[-3.25,-1.1,0],"#674490"),tag("Ribosome",[3.7,-1.1,0],"#8E5255"))
    labels.add(Line([-2.75,-1.1,0],[-2.2,-1.1,0],color="#9272B3",stroke_width=1),
               Line([3.7,-1.3,0],[3.45,-1.52,0],color="#AD7475",stroke_width=1))
    flag_point = appendages[2].point_from_proportion(.6)
    flag_colour = "#D3A0C0" if dark else "#8E4A6E"
    labels.add(Text("Roi",font="Segoe UI",font_size=14,color=flag_colour).move_to(flag_point+UP*.5),
               Line(flag_point+UP*.36,flag_point+UP*.1,color=flag_colour,stroke_width=1))
    dock = [np.array([x,.52,0]) for x in (-3.6,-1.7,.2,2.1,3.9)]
    cell = VGroup(appendages,shell,outer,wall,membrane,cytoplasm,texture,nucleoid,ribosomes,labels)
    return cell,dock
