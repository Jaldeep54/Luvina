"""Renders LUVINA's placeholder product art and satin backdrops.

Usage: python3 scripts/render_images.py [bra|brief|yoga|cami|satin|fabric]
Replace the output in public/images with real photography when it is ready.
"""
import sys, os
import numpy as np, cv2, cairocffi as cairo
from scipy.ndimage import distance_transform_edt

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "images")
os.makedirs(OUT, exist_ok=True)
SHADES = {"ivory": "E6DACA", "blush": "D8AA9B", "clay": "A8674E", "cocoa": "613A2C", "mulberry": "6E2039", "kajal": "2A2327"}
USE = {"bra": ["blush", "clay", "cocoa", "ivory", "kajal"], "brief": ["clay", "blush", "cocoa", "kajal"],
       "yoga": ["mulberry", "clay", "kajal"], "cami": ["mulberry", "blush", "ivory", "kajal"]}
S = 1.6
W, H = int(1000 * S), int(1250 * S)
blur = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s * S)
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32) / S


def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def draw(fn):
    s = cairo.ImageSurface(cairo.FORMAT_A8, W, H); c = cairo.Context(s); c.scale(S, S)
    c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND); fn(c)
    return np.frombuffer(bytes(s.get_data()), np.uint8).reshape(H, s.get_stride())[:, :W].astype(np.float32) / 255


def half(cx, pts, k=1.0, oy=0.0):
    """Closed symmetric shape. pts: start (x,y) then ('l',x,y) / ('c',x1,y1,x2,y2,x,y), top centre to bottom centre."""
    def f(c):
        P = lambda sx, *a: [cx + sx * k * v if i % 2 == 0 else oy + k * v for i, v in enumerate(a)]
        c.move_to(*P(1, *pts[0])); cur = pts[0]; seg = []
        for p in pts[1:]:
            (c.line_to if p[0] == 'l' else c.curve_to)(*P(1, *p[1:])); seg.append((cur, p)); cur = p[-2:]
        for a, p in reversed(seg):
            if p[0] == 'l': c.line_to(*P(-1, *a))
            else: c.curve_to(*P(-1, p[3], p[4], p[1], p[2], *a))
        c.close_path(); c.fill()
    return f


def line(pts, w, cx=500, k=1.0, oy=0.0, dash=None, sides=(1, -1)):
    def f(c):
        c.set_line_width(w)
        if dash: c.set_dash(dash)
        for s in sides:
            P = lambda *a: [cx + s * k * v if i % 2 == 0 else oy + k * v for i, v in enumerate(a)]
            c.move_to(*P(*pts[0]))
            for p in pts[1:]: (c.line_to if p[0] == 'l' else c.curve_to)(*P(*p[1:]))
            c.stroke()
    return f


def noise(seed, sx, sy, amp=1.0):
    r = np.random.default_rng(seed).standard_normal((max(4, int(1250 / sy)) + 3, max(4, int(1000 / sx)) + 3)).astype(np.float32)
    return cv2.resize(r, (W, H), interpolation=cv2.INTER_CUBIC) * amp


def dome(x, y, rx, ry, z):
    d = ((XX - x) / rx) ** 2 + ((YY - y) / ry) ** 2
    return z * np.exp(-d * 1.35)


class Scene:
    def __init__(s):
        s.lum = np.ones((H, W), np.float32); s.spec = np.zeros((H, W), np.float32); s.a = np.zeros((H, W), np.float32); s.shadow = np.zeros((H, W), np.float32)

    def layer(s, mask, z=0, edge=26, puff=20, sheen=.12, gloss=18, dark=1.0, seams=None, hems=None, occl=.35):
        dt = distance_transform_edt(mask > .5).astype(np.float32) / S
        t = np.clip(dt / edge, 0, 1); h = puff * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)); h = blur(h, 2.2) + z
        if hems is not None: h = h - 2.6 * blur(hems, 1.3)
        gy, gx = np.gradient(h * S); gx, gy = gx, gy
        n = 1 / np.sqrt(1 + gx * gx + gy * gy); nx, ny = -gx * n, -gy * n
        dot = lambda l: np.clip((nx * l[0] + ny * l[1] + n * l[2]) / np.linalg.norm(l), 0, 1)
        L = .36 + .60 * dot((-.55, -.62, .85)) + .16 * dot((.9, .1, .5))
        L -= .10 * np.exp(-dt / 7)
        if seams is not None: L *= 1 - .22 * blur(seams, .6)
        hv = np.array((-.36, -.46, 1.35)); sp = dot(hv) ** gloss * sheen
        # contact shadow this layer throws on what is already painted
        sh = np.roll(blur(mask, 9), (int(9 * S), int(5 * S)), (0, 1)) * occl
        s.lum = s.lum * (1 - sh * s.a * (1 - mask))
        s.lum = s.lum * (1 - mask) + L * dark * mask; s.spec = s.spec * (1 - mask) + sp * dark * mask
        s.a = np.maximum(s.a, mask)

    def paint(s, col, grain, lace=None):
        bg_t = rgb("EFE6DC") * .80 + col * .20
        g = 1.03 - .16 * np.clip(np.hypot((XX - 380) / 900, (YY - 380) / 1100), 0, 1.2) ** 1.6
        sh = .42 * np.roll(blur(s.a, 34), (int(40 * S), int(26 * S)), (0, 1)) + .24 * np.roll(blur(s.a, 8), (int(8 * S), int(5 * S)), (0, 1))
        bg = bg_t[None, None] * (g * (1 - np.clip(sh, 0, .7)))[..., None]
        warm = np.array([1.0, .93, .88], np.float32)
        lift = .035 if col.mean() < .25 else 0
        L = (s.lum + grain * .035)[..., None]
        shade = np.clip(L, 0, 1.4) ** np.array([1.0, 1.12, 1.16], np.float32)
        fg = (col + lift) * shade * 1.10 + s.spec[..., None] * (warm * .6 + col * .4)
        a = s.a[..., None]; im = bg * (1 - a) + fg * a
        im += np.random.default_rng(1).normal(0, .006, (H, W, 1))
        return np.clip(im, 0, 1)


def save(im, name, w=1000, q=84):
    im = (np.clip(im, 0, 1)[..., ::-1] * 255).astype(np.uint8)
    im = cv2.resize(im, (w, round(w * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(OUT, name + ".webp"), im, [cv2.IMWRITE_WEBP_QUALITY, q])


def body(cx, hw, z=60): return z * np.sqrt(np.clip(1 - ((XX - cx) / hw) ** 2, 0, 1))
knit = lambda: np.sin(XX * 2.1) * .5 + np.sin(YY * 1.5 + np.sin(XX * 2.1)) * .4


def bra_shapes(kind):
    if kind == "bra":
        front = [(0, 590), ('c', 95, 585, 150, 500, 172, 380), ('l', 186, 190), ('l', 240, 190), ('c', 244, 330, 240, 470, 345, 590), ('c', 352, 660, 346, 740, 330, 838), ('c', 220, 868, 100, 874, 0, 874)]
        back = [(0, 470), ('c', 90, 465, 160, 380, 186, 180), ('l', 240, 180), ('c', 246, 400, 270, 520, 335, 600), ('l', 326, 830), ('l', 0, 830)]
    else:
        front = [(0, 520), ('c', 80, 515, 128, 450, 142, 360), ('l', 150, 190), ('l', 236, 190), ('c', 226, 360, 240, 470, 335, 570), ('c', 345, 680, 342, 760, 326, 860), ('c', 220, 886, 100, 890, 0, 890)]
        back = [(0, 330), ('c', 60, 325, 120, 270, 150, 180), ('l', 236, 180), ('c', 236, 400, 260, 500, 330, 590), ('l', 320, 850), ('l', 0, 850)]
    return front, back


def add_bra(s, kind, cx=500, k=1.0, oy=0.0):
    f, b = bra_shapes(kind); m = draw(half(cx, f, k, oy)); mb = draw(half(cx, b, k, oy))
    s.layer(mb, z=-body(cx, 370 * k, 40 * k), edge=10, puff=6, dark=.60, sheen=.02)
    Y = lambda y: oy + k * y
    z = body(cx, 372 * k, 95 * k) + dome(cx - 165 * k, Y(655), 135 * k, 125 * k, 62 * k) + dome(cx + 165 * k, Y(655), 135 * k, 125 * k, 62 * k)
    z += noise(3, 60, 170, 1.3 * k) * np.clip((YY - Y(740)) / 60, 0, 1)
    neck = [p if i else p for i, p in enumerate(f[:3])]
    inset = [(0, 604 if kind == "bra" else 534), ('c', 104, 598, 164, 505, 186, 380) if kind == "bra" else ('c', 90, 528, 142, 455, 156, 360), ('l', *((200, 190) if kind == "bra" else (164, 190)))]
    under = [(0, 800 if kind == "bra" else 806), ('c', 110, 800, 220, 794, 338, 764 if kind == "bra" else 774)]
    hem = draw(line(inset, 2.2 * k, cx, k, oy)) + draw(line(under, 3 * k, cx, k, oy)); hem = np.clip(hem, 0, 1) * m
    if kind == "yoga":
        arc = [(52, 806), ('c', 60, 690, 150, 600, 272, 520)]; hem = np.clip(hem + draw(line(arc, 2.4 * k, cx, k, oy)) * m, 0, 1)
    rib = np.where(YY > Y(803) - ((XX - cx) / (338 * k)) ** 2 * 34 * k, .35 * np.sin(XX / k * 1.05), 0) * m
    s.layer(m, z=z + rib, edge=16 * k, puff=11 * k, sheen=.10 if kind == "bra" else .17, gloss=14, hems=hem, seams=hem)


def add_leggings(s, cx, oy, k):
    p = [(0, 8), ('c', 60, 8, 110, 4, 142, 0), ('c', 148, 60, 176, 130, 186, 215), ('c', 192, 330, 160, 440, 146, 540), ('c', 146, 620, 128, 720, 112, 800), ('c', 95, 806, 75, 806, 56, 802), ('c', 52, 700, 36, 620, 38, 520), ('c', 30, 420, 14, 350, 0, 300)]
    m = draw(half(cx, p, k, oy)); Y = lambda y: oy + k * y
    back = draw(lambda c: (c.save(), c.translate(cx, Y(4)), c.scale(142 * k, 15 * k), c.arc(0, 0, 1, 0, 7), c.restore(), c.fill()))
    s.layer(back, dark=.5, edge=6, puff=3, sheen=0)
    leg = np.abs(XX - cx); t = np.clip((YY - Y(250)) / (120 * k), 0, 1); t = t * t * (3 - 2 * t)
    lc = (92 - 10 * np.clip((YY - Y(300)) / (500 * k), 0, 1)) * k; hw = (102 - 62 * np.clip((YY - Y(280)) / (520 * k), 0, 1)) * k
    tube = 60 * k * np.sqrt(np.clip(1 - ((leg - lc) / (hw * 1.05)) ** 2, 0, 1))
    z = body(cx, 200 * k, 80 * k) * (1 - t) + tube * t
    z += noise(9, 70 * k, 26 * k, 1.5 * k) * (np.exp(-((YY - Y(530)) / (45 * k)) ** 2) + np.exp(-((YY - Y(770)) / (40 * k)) ** 2) + .7 * np.exp(-((YY - Y(300)) / (40 * k)) ** 2))
    hem = np.clip(draw(line([(0, 92), ('c', 70, 92, 120, 88, 162, 80)], 3 * k, cx, k, oy)) + draw(line([(0, 92), ('l', 0, 300)], 1.8 * k, cx, k, oy)) + draw(line([(46, 780), ('l', 122, 778)], 2.4 * k, cx, k, oy)), 0, 1) * m
    s.layer(m, z=z, edge=14 * k, puff=8 * k, sheen=.17, gloss=14, hems=hem, seams=hem)


def lace_band(pts_fn, w, step=17):
    """Scalloped lace following a polyline; returns (solid, holes)."""
    P = np.array(pts_fn, np.float32); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    n = max(2, int(round(d[-1] / step))); q = np.linspace(0, d[-1], n * 1 + 1)
    c0 = np.c_[np.interp(q, d, P[:, 0]), np.interp(q, d, P[:, 1])]; tg = np.gradient(c0, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]; nm = np.c_[-tg[:, 1], tg[:, 0]]
    def solid(c):
        c.set_line_width(w); c.move_to(*c0[0]); [c.line_to(*p) for p in c0[1:]]; c.stroke()
        for p, m in zip(c0, nm): c.arc(*(p + m * w * .5), step * .56, 0, 7); c.fill()
    def holes(c):
        for i, (p, m, t) in enumerate(zip(c0, nm, tg)):
            o = p + m * w * .42
            for a in range(6):
                r = a * np.pi / 3; c.arc(o[0] + np.cos(r) * step * .29, o[1] + np.sin(r) * step * .29, step * .095, 0, 7); c.fill()
            for v in (-.05, -.33):
                for u in (-.25, .25): 
                    o2 = p + m * w * v + t * step * u; c.arc(*o2, step * .13, 0, 7); c.fill()
    return draw(solid), draw(holes)


def bez(p0, p1, p2, p3, n=60):
    t = np.linspace(0, 1, n)[:, None]; p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def folds(seed, cx, spread, amp, y0, y1):
    """Hanging folds that open out towards the hem."""
    t = np.clip((YY - y0) / (y1 - y0), 0, 1); u = (XX - cx) / (1 + spread * t)
    r = np.random.default_rng(seed); z = 0
    for f in (.021, .034, .055): z = z + np.sin(u * f + r.uniform(0, 6) + .9 * np.sin(YY * .004 + r.uniform(0, 6))) / (f * 45)
    return blur(z * amp * t ** 1.6, 6)


def add_cami(s):
    cx = 500
    # shorts
    p = [(0, 838), ('l', 176, 830), ('c', 196, 900, 224, 990, 246, 1092), ('c', 180, 1118, 90, 1120, 26, 1108), ('c', 22, 1060, 12, 1020, 0, 1000)]
    m = draw(half(cx, p)); lc = np.abs(XX - cx)
    z = body(cx, 262, 70) + folds(5, cx, .25, 11, 820, 1110) + 16 * np.exp(-((lc - 125) / 80) ** 2) / (1 + np.exp(-(YY - 1000) / 28))
    s.layer(m, z=z, edge=12, puff=6, sheen=.5, gloss=26)
    for sg in (1, -1):
        c = bez((cx + sg * 246, 1090), (cx + sg * 180, 1116), (cx + sg * 90, 1118), (cx + sg * 26, 1106))
        if sg < 0: c = c[::-1]
        a, h = lace_band(c[::-1], 26); lm = np.clip(a - h * .85, 0, 1)
        s.layer(lm, z=z, edge=4, puff=2, sheen=.12, dark=1.06, occl=.2)
    # straps and back
    for sg in (1, -1):
        s.layer(draw(lambda c: (c.set_line_width(7), c.move_to(cx + sg * 150, 372), c.curve_to(cx + sg * 146, 280, cx + sg * 128, 190, cx + sg * 118, 130), c.stroke())), edge=4, puff=3, sheen=.4)
        s.layer(draw(lambda c: (c.set_line_width(6), c.move_to(cx + sg * 118, 130), c.curve_to(cx + sg * 112, 230, cx + sg * 104, 330, cx + sg * 100, 440), c.stroke())), edge=4, puff=3, dark=.6, sheen=.1)
    s.layer(draw(half(cx, [(0, 452), ('c', 90, 448, 170, 455, 216, 480), ('l', 200, 600), ('l', 0, 620)])), dark=.48, edge=6, puff=4, sheen=.05)
    f = [(0, 520), ('c', 40, 470, 110, 420, 150, 368), ('c', 176, 420, 200, 462, 232, 490), ('c', 222, 600, 226, 700, 268, 868), ('c', 180, 900, 90, 906, 0, 906)]
    m = draw(half(cx, f)); t = np.clip((YY - 560) / 300, 0, 1)
    z = body(cx, 285, 90) + (dome(395, 545, 105, 95, 40) + dome(605, 545, 105, 95, 40)) + folds(11, cx, .5, 15, 560, 900)
    z += 3.2 * np.sin((YY - 520) * .06 + np.sqrt((XX - cx) ** 2 + 900) * .03) * np.exp(-((YY - 640) / 60) ** 2) * np.exp(-((XX - cx) / 160) ** 2)
    s.layer(m, z=z, edge=12, puff=7, sheen=.55, gloss=26, occl=.5)
    for sg in (1, -1):
        c = bez((cx, 520), (cx + sg * 40, 470), (cx + sg * 110, 420), (cx + sg * 150, 368))
        a, h = lace_band(c if sg > 0 else c[::-1], 30); lm = np.clip(a - h * .85, 0, 1)
        s.layer(lm, z=z, edge=4, puff=2, sheen=.12, dark=1.08, occl=.25)
    c = np.r_[bez((cx - 268, 868), (cx - 180, 900), (cx - 90, 906), (cx, 906)), bez((cx, 906), (cx + 90, 906), (cx + 180, 900), (cx + 268, 868))[1:]]
    a, h = lace_band(c, 26); s.layer(np.clip(a - h * .85, 0, 1), z=z, edge=4, puff=2, sheen=.12, dark=1.06, occl=.3)


def add_brief(s):
    cx = 500
    back = draw(lambda c: (c.save(), c.translate(cx, 300), c.scale(222, 26), c.arc(0, 0, 1, 0, 7), c.restore(), c.fill()))
    s.layer(back, dark=.5, edge=8, puff=4, sheen=0)
    f = [(0, 322), ('c', 90, 322, 180, 316, 222, 298), ('c', 222, 420, 272, 530, 304, 690), ('c', 306, 720, 306, 740, 304, 758), ('c', 215, 790, 120, 880, 86, 985), ('c', 60, 996, 30, 998, 0, 998)]
    m = draw(half(cx, f))
    z = body(cx, 322, 120) + dome(cx, 640, 210, 170, 16) + noise(4, 90, 30, .7) * np.exp(-((YY - 850) / 90) ** 2)
    top = YY - (322 - 24 * ((XX - cx) / 222) ** 2)
    rib = np.where(top < 86, .5 * np.sin(XX * .95), 0)
    hem = np.clip(draw(line([(0, 408), ('c', 100, 408, 190, 400, 236, 386)], 3)) + draw(line([(296, 742), ('c', 205, 772, 106, 866, 72, 976)], 2.2)) + draw(line([(112, 409), ('c', 100, 560, 120, 700, 176, 814)], 2)), 0, 1) * m
    s.layer(m, z=z + rib, edge=16, puff=11, sheen=.15, gloss=14, hems=hem, seams=hem)


def satin(w, h, seed=2, zoom=1.0):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); x /= h; y /= h; x *= zoom; y *= zoom
    r = np.random.default_rng(seed); u = x * .78 + y * .62; v = -x * .62 + y * .78
    wx = .16 * np.sin(2.1 * u + 1.0) + .07 * np.sin(4.3 * u + 2.6 * v + .6); wv = v + wx + .05 * np.sin(6.1 * u - 1.9 * v)
    z = 0
    for f, a in ((5.2, .060), (9.1, .026), (15.7, .0105), (27, .0036)):
        ph = r.uniform(0, 6); q = np.sin(f * wv + ph + .8 * np.sin(1.7 * u + ph)); z = z + a * (np.sign(q) * np.abs(q) ** .82 if f < 10 else q) * (.62 + .38 * np.sin(1.3 * u + ph * 2))
    z = 2.1 * cv2.GaussianBlur(z.astype(np.float32), (0, 0), h / 300)
    gy, gx = np.gradient(z, zoom / h); n = 1 / np.sqrt(1 + gx * gx + gy * gy); nx, ny = -gx * n, -gy * n
    d = lambda l: np.clip((nx * l[0] + ny * l[1] + n * l[2]) / np.linalg.norm(l), 0, 1)
    ao = np.clip(.5 + (z - cv2.GaussianBlur(z, (0, 0), h / 16)) * 5, 0, 1)
    L = (.16 + 1.0 * d((-.5, -.62, .75))) * (.55 + .5 * ao); sp = .42 * d((-.45, -.55, 1.0)) ** 22 + .16 * d((.7, .3, .8)) ** 12
    return L, sp * (.5 + .6 * ao)


def tint(L, sp, col, seed=1):
    lift = .03 if col.mean() < .25 else 0
    im = (col + lift) * np.clip(L, 0, 1.4)[..., None] ** np.array([1, 1.14, 1.18], np.float32) * 1.22 + sp[..., None] * (np.array([1, .92, .86], np.float32) * .55 + col * .55)
    return im + np.random.default_rng(seed).normal(0, .007, L.shape + (1,))


def main(which):
    for k in ("bra", "brief", "yoga", "cami"):
        if which and k not in which: continue
        s = Scene()
        if k == "bra": add_bra(s, "bra", oy=60, k=1.02)
        elif k == "brief": add_brief(s)
        elif k == "yoga": add_bra(s, "yoga", cx=318, k=.60, oy=60); add_leggings(s, 665, 230, 1.16)
        else: add_cami(s)
        g = knit() if k != "cami" else np.sin((XX + YY) * 2.2) * .25
        for c in USE[k]: save(s.paint(rgb(SHADES[c]), g), f"{k}-{c}")
    if not which or "satin" in which:
        L, sp = satin(2000, 1250)
        for c, h in SHADES.items(): save(tint(L * 1.16, sp * 1.9, rgb(h))[30:-30, 48:-48], f"satin-{c}", 1900, 80)
    if not which or "fabric" in which:
        L, sp = satin(1000, 1250, 7, .75); y, x = np.mgrid[0:1250, 0:1000].astype(np.float32)
        for k in USE:
            if k == "cami": tex, m = np.sin((x + y) * 1.5) * .012, 1.0
            else:
                p = {"bra": 11, "brief": 9, "yoga": 13}[k]; sx, sy = x / p, y / (p * .78)
                v = np.abs(((sx % 1) - .5)) * 1.1; tex = .13 * (np.cos(2 * np.pi * (sy + v)) * .55 + np.cos(2 * np.pi * sx) * .45); m = .22
            for c in USE[k]: save(tint(L * (.75 if k != "cami" else 1.25) + .32 * (k != "cami") + tex, sp * m, rgb(SHADES[c]))[30:-30, 24:-24], f"fabric-{k}-{c}", 1000, 80)


if __name__ == "__main__": main(sys.argv[1:])
