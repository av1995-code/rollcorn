"""Draws the 3D venue at the head of every page (public/venue-*.webp). Needs numpy and Pillow.

Invented places, not pictures of real ones: every seat, board and lamp is worked out here by tracing rays, so there is
no photographer to credit and no mark on them but this site's own.
Run it only when a picture should change:

    python3 tools/make_venues.py                 every venue, a few at a time
    python3 tools/make_venues.py volleyball      one, or several
    python3 tools/make_venues.py --quick         small drafts, into the folder named by OUT
"""
import math
import multiprocessing
import os
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PUBLIC = pathlib.Path(__file__).resolve().parent.parent / "public"
FONT = next(f for f in ("/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf", "/System/Library/Fonts/Supplemental/Impact.ttf")
            if pathlib.Path(f).exists())
F = np.float32
GOLD, BLACK, WHITE = (255, 205, 0), (14, 14, 15), (240, 241, 238)
G = np.array([1.0, .55, .006], F)                    # the gold, as light


def V(*a):
    return np.array(a, F)


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def noise(a, b, k=0):
    v = np.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453
    return (v - np.floor(v)).astype(F)


def rnd(i, j, k=0):
    """A steady random number for a pair of whole numbers."""
    h = (np.asarray(i).astype(np.int64) * 374761393 + np.asarray(j).astype(np.int64) * 668265263 + k * 974634777).astype(np.uint32)
    h = (h ^ (h >> 13)) * np.uint32(1274126177)
    return ((h ^ (h >> 16)) & 0xffffff).astype(F) / 16777216


def cloud(x, y, k=0, octaves=4):
    """Soft, natural unevenness, about 0 to 1."""
    out, amp, tot = 0, 1.0, 0
    for o in range(octaves):
        i, j = np.floor(x), np.floor(y); u, v = x - i, y - j
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        out = out + amp * ((rnd(i, j, k + o) * (1 - u) + rnd(i + 1, j, k + o) * u) * (1 - v) + (rnd(i, j + 1, k + o) * (1 - u) + rnd(i + 1, j + 1, k + o) * u) * v)
        tot += amp; amp *= .55; x, y = x * 2.13 + 11.7, y * 2.13 + 5.3
    return (out / tot).astype(F)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- pictures laid on surfaces

class Tex:
    """A drawing in metres. (x0, z0) is its corner; x runs right and z up the picture's height."""

    def __init__(self, x0, z0, w, h, px, fill):
        self.x0, self.z0, self.w, self.h, self.px = x0, z0, w, h, px
        self.im = Image.new("RGB", (int(w * px), int(h * px)), fill)
        self.d = ImageDraw.Draw(self.im)
        self.a = None

    def p(self, x, z):
        return ((x - self.x0) * self.px, (z - self.z0) * self.px)

    def rect(self, x0, z0, x1, z1, fill):
        (a, b), (c, d) = self.p(min(x0, x1), min(z0, z1)), self.p(max(x0, x1), max(z0, z1))
        self.d.rectangle([a, b, c, d], fill=fill)

    def frame(self, x0, z0, x1, z1, fill, t=.05):
        for a in ((x0, z0, x1, z0 + t), (x0, z1 - t, x1, z1), (x0, z0, x0 + t, z1), (x1 - t, z0, x1, z1)):
            self.rect(*a, fill)

    def line(self, pts, fill, t=.05):
        self.d.line([self.p(*q) for q in pts], fill=fill, width=max(1, round(t * self.px)), joint="curve")

    def disc(self, x, z, r, fill):
        a, b = self.p(x - r, z - r); c, d = self.p(x + r, z + r)
        self.d.ellipse([a, b, c, d], fill=fill)

    def ring(self, x, z, r, fill, t=.05, a0=0, a1=360):
        n = max(8, int(abs(a1 - a0) / 2))
        self.line([(x + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), z + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)], fill, t)

    def poly(self, pts, fill):
        self.d.polygon([self.p(*q) for q in pts], fill=fill)

    def stamp(self, mask, x, z, fill):
        a, b = self.p(x, z)
        self.im.paste(fill, (int(a - mask.width / 2), int(b - mask.height / 2)), mask)

    def text(self, s, x, z, size, fill, turn=0, flip=False):
        """Letters `size` tall. turn is in degrees; flip mirrors them, for a floor seen from +z looking to -z."""
        f = ImageFont.truetype(FONT, int(size * self.px * 1.36))
        l, t, r, b = f.getbbox(s)
        m = Image.new("L", (r - l + 4, b - t + 4)); ImageDraw.Draw(m).text((2 - l, 2 - t), s, font=f, fill=255)
        if flip:
            m = m.transpose(Image.FLIP_TOP_BOTTOM)
        self.stamp(m.rotate(turn, expand=True), x, z, fill)

    def mark(self, x, z, size, flip=True, turn=0):
        m = MARK.resize((int(size * 1.3 * self.px),) * 2, Image.LANCZOS)
        if flip:
            m = m.transpose(Image.FLIP_TOP_BOTTOM)
        m = m.rotate(turn, expand=True, resample=Image.BICUBIC)
        a, b = self.p(x, z)
        self.im.paste(m.convert("RGB"), (int(a - m.width / 2), int(b - m.height / 2)), m.split()[3])

    def at(self, x, z):
        if self.a is None:
            self.a = (np.asarray(self.im, F) / 255) ** 2.0
        u, v = (x - self.x0) * self.px - .5, (z - self.z0) * self.px - .5
        h, w = self.a.shape[:2]
        i, j = np.floor(u), np.floor(v)
        fu, fv = (u - i)[..., None].astype(F), (v - j)[..., None].astype(F)
        i, j = i.astype(int), j.astype(int)
        g = lambda jj, ii: self.a[np.clip(jj, 0, h - 1), np.clip(ii, 0, w - 1)]
        return (g(j, i) * (1 - fu) + g(j, i + 1) * fu) * (1 - fv) + (g(j + 1, i) * (1 - fu) + g(j + 1, i + 1) * fu) * fv

    def has(self, x, z):
        return (x >= self.x0) & (x < self.x0 + self.w) & (z >= self.z0) & (z < self.z0 + self.h)


def load_mark():
    m = Image.open(PUBLIC / "mark-512.png").convert("RGBA")
    a = np.asarray(m).copy()
    if a[2, 2, 3] == 255:                            # a black plate behind it: keep what is bright
        a[..., 3] = np.clip(a[..., :3].max(-1).astype(int) * 2 - 40, 0, 255)
    return Image.fromarray(a).crop(Image.fromarray(a).getbbox())


MARK = load_mark()
MARK = MARK.resize((512, 512)) if MARK.width == MARK.height else (lambda s: (s.paste(MARK, ((s.width - MARK.width) // 2, (s.height - MARK.height) // 2)), s)[1])(Image.new("RGBA", (max(MARK.size),) * 2))


def ribbon(s="ROLL CORN", bright=1.0):
    """The lit band round a deck: the name again and again, gold on black. Returns f(along, up 0..1)."""
    t = Tex(0, 0, 14, 1, 40, (6, 6, 6))
    t.text(s, 4.2, .5, .62, GOLD); t.rect(8.6, .42, 13.4, .58, GOLD)
    return lambda a, v: t.at(np.mod(a, 14), 1 - v) * 3.0 * bright


# ---------------------------------------------------------------- solid things

class Box:
    def __init__(self, lo, hi, col, glow=None, face=None, shine=0.0, shadow=True):
        self.lo, self.hi, self.col, self.glow, self.face, self.shine, self.shadow = V(*lo), V(*hi), V(*col), glow, face, shine, shadow

    def hit(self, o, d):
        inv = 1 / np.where(np.abs(d) < 1e-7, 1e-7, d)
        a, b = (self.lo - o) * inv, (self.hi - o) * inv
        n, f = np.minimum(a, b), np.maximum(a, b)
        t0, t1 = n.max(-1), f.min(-1)
        return np.where((t0 < t1) & (t0 > 1e-3), t0, np.inf).astype(F)

    def normal(self, p):
        c, h = (self.lo + self.hi) / 2, (self.hi - self.lo) / 2
        q = (p - c) / h
        k = np.abs(q).argmax(-1)
        n = np.zeros_like(p); n[np.arange(len(p)), k] = np.sign(q[np.arange(len(p)), k])
        return n


class Rod:
    """A round bar from a to b."""

    def __init__(self, a, b, r, col, glow=None, shine=.4, shadow=True):
        self.a, self.b, self.r, self.col, self.glow, self.face, self.shine, self.shadow = V(*a), V(*b), r, V(*col), glow, None, shine, shadow

    def hit(self, o, d):
        ba, oa = self.b - self.a, o - self.a
        baba, bard, baoa, rdoa, oaoa = ba @ ba, d @ ba, oa @ ba, (d * oa).sum(-1), (oa * oa).sum(-1)
        a = baba - bard * bard
        b = baba * rdoa - baoa * bard
        c = baba * oaoa - baoa * baoa - self.r ** 2 * baba
        h = b * b - a * c
        t = (-b - np.sqrt(np.maximum(h, 0))) / np.where(np.abs(a) < 1e-9, 1e-9, a)
        y = baoa + t * bard
        ok = (h > 0) & (y > 0) & (y < baba) & (t > 1e-3)
        out = np.where(ok, t, np.inf)
        for e in (self.a, self.b):                    # rounded ends
            oc = o - e
            b2 = (d * oc).sum(-1); c2 = (oc * oc).sum(-1) - self.r ** 2
            h2 = b2 * b2 - c2
            t2 = -b2 - np.sqrt(np.maximum(h2, 0))
            out = np.where((h2 > 0) & (t2 > 1e-3) & (t2 < out), t2, out)
        return out.astype(F)

    def normal(self, p):
        ba = self.b - self.a
        s = np.clip(((p - self.a) @ ba) / (ba @ ba), 0, 1)[..., None]
        return unit(p - self.a - s * ba)


class Ball(Rod):
    def __init__(self, c, r, col, shine=.3):
        super().__init__(c, V(*c) + V(0, 1e-3, 0), r, col, shine=shine)


class Sheet:
    """A flat, see-through thing (a net, a pane of glass): corner, two edges, and look(u, v) -> colour, cover."""

    def __init__(self, p, u, v, look):
        self.p, self.u, self.v, self.look = V(*p), V(*u), V(*v), look

    def over(self, o, d, far):
        n = np.cross(self.u, self.v)
        dn = d @ n
        t = ((self.p - o) @ n) / np.where(np.abs(dn) < 1e-9, 1e-9, dn)
        q = o + d * t[..., None] - self.p
        a, b = (q @ self.u) / (self.u @ self.u), (q @ self.v) / (self.v @ self.v)
        ok = (t > 1e-3) & (t < far) & (a >= 0) & (a <= 1) & (b >= 0) & (b <= 1)
        col, cover = self.look(a[ok], b[ok])
        return ok, col, cover, t


def hoop(x, z, face, side=1):
    """A basket standing at (x, z), facing `face` (+1 or -1) along z: glass, rim, net, padded post."""
    s = face
    parts = [Box((x - .17, 0, z - s * 2.6 - .2), (x + .17, 2.4, z - s * 2.6 + .2), (.02, .02, .022)),
             Box((x - .55, 0, min(z - s * 2.4, z - s * 4.6)), (x + .55, .75, max(z - s * 2.4, z - s * 4.6)), (.03, .03, .032)),
             Rod((x, 2.3, z - s * 2.6), (x, 3.25, z - s * .5), .09, (.05, .05, .055)),
             Rod((x, .7, z - s * 4.2), (x, 3.2, z - s * 1.0), .06, (.05, .05, .055)),
             Box((x - .93, 2.86, z - s * .42 - .05), (x + .93, 2.92, z - s * .42 + .05), (.9, .55, .01)),
             Box((x - .1, 2.98, min(z - s * .4, z - s * .22)), (x + .1, 3.1, max(z - s * .4, z - s * .22)), (.7, .2, .02))]
    n, r = 22, .228
    ring = [(x + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]
    parts += [Rod((a[0], 3.05, a[1]), (b[0], 3.05, b[1]), .013, (1.0, .24, .02)) for a, b in zip(ring, ring[1:])]
    for i in range(n):                                # the net: two spirals drawn in to a waist
        for turn in (1, -1):
            p = None
            for k in range(5):
                rr = r * (1 - .42 * smooth(k / 4, 0, .8)); an = 2 * math.pi * (i + turn * k * .5) / n
                q = (x + rr * math.cos(an), 3.05 - k * .105, z + rr * math.sin(an))
                if p and i % 2 == 0:
                    parts.append(Rod(p, q, .0045, (.9, .9, .88), shadow=False))
                p = q

    def glass(u, v):
        w, h = 1.83, 1.07
        a, b = u * w, v * h
        edge = (np.minimum(a, w - a) < .05) | (np.minimum(b, h - b) < .05)
        sq = (np.abs(a - w / 2) < .305) & (b > .15) & (b < .61) & ~((np.abs(a - w / 2) < .255) & (b > .2) & (b < .56))
        c = np.full(u.shape + (3,), .55, F)
        return c, np.where(edge | sq, .95, .10 + .10 * smooth(u + v, .7, 1.2)).astype(F)
    return parts, [Sheet((x - .915, 2.9, z - s * .38), (1.83, 0, 0), (0, 1.07, 0), glass)]


# ---------------------------------------------------------------- the stands

def bowl(hx, hz, rad, cz=0.0, steps=(), openz=None):
    """A bowl round a rounded rectangle. steps is a list of (outer distance, height there at start, slope).
    Gives where(x, z) -> distance outside the floor, distance along the rows; and height(x, z)."""
    def dist(x, z):
        qx, qz = np.abs(x) - hx, np.abs(z - cz) - hz
        return np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - rad

    def along(x, z):
        qx, qz = np.abs(x) - hx, np.abs(z - cz) - hz
        side = qx > qz
        arc = (rad + 14) * math.pi / 2                 # one unbroken measure round the bowl, growing to the right seen from inside
        zz, turn = z - cz, np.arctan2(qz, qx) / (math.pi / 2)
        a = np.where(side, np.where(x < 0, zz + hz, 2 * hz + 2 * arc + 2 * hx + hz - zz),
                     np.where(zz > 0, 2 * hz + arc + x + hx, 4 * hz + 3 * arc + 2 * hx + hx - x))
        bend = np.where(x < 0, np.where(zz > 0, 2 * hz + turn * arc, -turn * arc),
                        np.where(zz > 0, 2 * hz + arc + 2 * hx + (1 - turn) * arc, 4 * hz + 2 * arc + 2 * hx + turn * arc))
        return np.where((qx > 0) & (qz > 0), bend, a)

    def height(x, z):
        d = dist(x, z)
        h = np.zeros_like(d)
        for d0, y0, sl in steps:
            h = np.where(d >= d0, y0 + (d - d0) * sl, h)
        if openz is not None:
            h = np.where((z < openz) & (d > 0), 0, h)
        return h.astype(F)
    return dist, along, height


def crowd(d, a, y, S):
    """People standing at their seats, the row in front over the row behind; sections mostly gold or mostly black,
    with stairs between them and the odd way out."""
    rowd, seatw, secw = S.get("row", .82), S.get("seat", .54), S.get("section", 9.5)
    sec = np.floor(a / secw); part = a / secw - sec
    gold = sec % 2 == S.get("gold", 0)
    u, s = d / rowd, a / seatw
    out = np.full(d.shape + (3,), .006, F)
    for back in (0, 1):                               # their own row, then the heads of the row in front
        row = np.floor(u) - back; q = u - row
        seat = np.floor(s + .5 * (row % 2)); fs = s + .5 * (row % 2) - seat - .5
        r = [rnd(row, seat, k) for k in range(9)]
        tall = 1.22 + .42 * r[0]
        x = fs - (r[1] - .5) * .30
        shirt = np.where((r[2] < np.where(gold, .80, .10))[:, None], G * (.42 + .62 * r[3][:, None]) * V(1, 1, 1),
                         np.where((r[2] < np.where(gold, .91, .84))[:, None], V(.030, .030, .034) * (.5 + 2.2 * r[3][:, None]),
                                  np.where((r[2] < .95)[:, None], V(.62, .62, .60) * (.5 + .5 * r[3][:, None]), V(.16, .17, .19))))
        skin = V(.50, .30, .20) * (.22 + .95 * r[4][:, None] ** .8)
        hair = np.where((r[5] < .42)[:, None], shirt * .9, np.where((r[5] < .8)[:, None], V(.035, .022, .015), V(.20, .12, .05)))
        neck = tall - .40
        wide = .44 * np.sqrt(np.clip(1 - np.clip((q - neck + .24) / .30, 0, 1) ** 2.4, 0, 1))
        body = np.clip((wide - np.abs(x)) * 14, 0, 1) * (q < neck + .06)
        hx, hy = x / .195, (q - tall + .20) / .22
        rr = np.hypot(hx, hy); head = np.clip((1 - rr) * 6, 0, 1)
        up = r[6] < S.get("cheer", .16)
        arm = np.clip((.075 - np.abs(np.abs(x) - .30 - .05 * np.clip(q - neck, 0, 1))) * 18, 0, 1) * (q > neck - .25) * (q < tall + .16) * up
        side = .72 + .5 * np.clip(.5 + x * 1.1, 0, 1)                                   # lit from one side, and from above
        c = shirt * ((.30 + .75 * np.clip(q / neck, 0, 1) ** 1.4) * side)[:, None]
        face = np.where((hy > .12)[:, None], hair, skin) * (.45 + .6 * np.clip(.5 + hx * .35 + hy * .35, 0, 1))[:, None]
        here = (r[7] > .035)
        for m, col in ((body, c), (arm, skin * .9), (head, face)):
            m = (m * here)[:, None]
            out = out * (1 - m) + col * m
    stair = (part < .085)
    fr = u - np.floor(u)
    out = np.where(stair[:, None], (np.where(fr < .5, .070, .030) + .10 * (fr < .1))[:, None] * V(1, .97, .90), out)
    out = np.where(((np.abs(part - .0425) < .0045))[:, None], .16, out)                 # the rail up the middle of the stairs
    for d0, d1 in S.get("doors", ()):
        door = (d > d0) & (d < d1) & (np.abs(part - .54) < .13) & (sec % 2 == 0)
        inn = (np.abs(part - .54) < .115) & (d < d1 - .45)
        glow = np.clip((d1 - d) / (d1 - d0), 0, 1)
        out = np.where(door[:, None], np.where(inn[:, None], (.02 + .30 * glow ** 2)[:, None] * V(1, .80, .50), .10), out)
    spark = rnd(np.floor(u), np.floor(s), 21) > S.get("flash", .9990)
    out = np.where((spark & (np.abs(fr - .5) < .3))[:, None], 9.0, out)
    fall = np.clip(S.get("near", 1.1) - d / S.get("fade", 60), .16, 1.2) * (.62 + .76 * cloud(a * .07, d * .11, 31, 3))
    for d0, d1 in S.get("under", ()):                 # in the shade of the deck above
        fall = fall * np.where(d < d1, 1 - .82 * smooth(d, d0, d1), 1)
    return out * (fall * S.get("light", 1.0) * 1.12)[:, None]


# ---------------------------------------------------------------- the tracer

def march(o, d, height, far):
    """Where each ray meets the ground or the stands: a walk forward, then a search between the last two steps."""
    n = len(d)
    t, lo, done = np.full(n, .3, F), np.full(n, .3, F), np.zeros(n, bool)
    live = np.arange(n)
    for _ in range(420):
        p = o[live] + d[live] * t[live, None]
        gap = p[:, 1] - height(p[:, 0], p[:, 2])
        hit = gap <= 0
        done[live[hit]] = True
        go = live[~hit]
        lo[go] = t[go]
        t[go] += np.clip(gap[~hit] * .5, .07, 6)
        live = go[t[go] < far]
        if not len(live):
            break
    k = np.nonzero(done)[0]
    a, b = lo[k], t[k]
    for _ in range(11):
        m = (a + b) / 2
        p = o[k] + d[k] * m[:, None]
        under = p[:, 1] <= height(p[:, 0], p[:, 2])
        b = np.where(under, m, b); a = np.where(under, a, m)
    out = np.full(n, np.inf, F); out[k] = b
    return out


def reach(q):
    if isinstance(q, Box):
        return q.lo, q.hi
    return np.minimum(q.a, q.b) - q.r, np.maximum(q.a, q.b) + q.r


def solids(o, d, prims, far=np.inf):
    t, who = np.full(len(d), far, F), np.full(len(d), -1, np.int32)
    inv = 1 / np.where(np.abs(d) < 1e-7, 1e-7, d)
    for g in range(0, len(prims), 12):
        ends = [reach(q) for q in prims[g:g + 12]]
        lo, hi = np.min([e[0] for e in ends], 0), np.max([e[1] for e in ends], 0)
        a, b = (lo - o) * inv, (hi - o) * inv
        near, away = np.minimum(a, b).max(-1), np.maximum(a, b).min(-1)
        k = np.nonzero((near <= away) & (away > 0) & (near < t))[0]
        if not len(k):
            continue
        ok, dk = o[k], d[k]
        for i, q in enumerate(prims[g:g + 12], g):
            h = q.hit(ok, dk)
            m = h < t[k]
            t[k[m]] = h[m]; who[k[m]] = i
    return t, who


def lit(S, p, n=None):
    """How much light reaches p from each lamp, with the solid things in the way."""
    total = np.zeros(len(p), F)
    casts = [q for q in S["prims"] if q.shadow]
    rng = np.random.default_rng(len(p))
    for pos, power in S["lights"]:
        v = V(*pos) + rng.normal(0, S.get("soft", .9), p.shape).astype(F) - p
        r = np.linalg.norm(v, axis=-1, keepdims=True); l = (v / r).astype(F)
        cos = l[:, 1] if n is None else np.clip((l * n).sum(-1), 0, 1)
        see = np.ones(len(p), F)
        if casts:
            t, _ = solids(p + l * .02, l, casts)
            see[t < r[:, 0]] = 0
        total += power * see * cos
    return total


def look(S, o, d, deep=0):
    """The light coming back along each ray."""
    far = S.get("far", 500)
    tg = march(o, d, S["height"], far)
    ts, who = solids(o, d, S["prims"], far)
    out = S["sky"](o, d).astype(F)
    t = np.minimum(tg, ts)
    p = o + d * np.where(np.isfinite(t), t, 0)[:, None]
    dist = S["dist"](p[:, 0], p[:, 2])

    k = np.nonzero((tg < ts) & (p[:, 1] > .02) & (dist > -.4))[0]         # the stands
    if len(k):
        x, y, z = p[k, 0], p[k, 1], p[k, 2]
        dd, a = dist[k], S["along"](x, z)
        c = crowd(dd, a, y, S)
        c[y < S["height"](x, z) - .45] = .016                              # a sheer face: bare concrete
        for d0, d1, y0, y1, face in S.get("bands", ()):
            m = (dd > d0) & (dd < d1) & (y >= y0) & (y <= y1)
            if m.any():
                c[m] = face(a[m], (y[m] - y0) / (y1 - y0))
        out[k] = c

    k = np.nonzero((tg < ts) & ~((p[:, 1] > .02) & (dist > -.4)))[0]       # the floor
    if len(k):
        q = p[k]
        base, gloss = S["ground"](q[:, 0], q[:, 2])
        e = S.get("ambient", .35) + lit(S, q + V(0, .01, 0))
        c = base * (e * S["pool"](q[:, 0], q[:, 2]) * (1 - .55 * smooth(dist[k], -1.6, 0)))[:, None]      # dimmer in under the wall
        m = np.nonzero(gloss > .01)[0]
        if len(m) and deep == 0:
            j = q[m]
            rough = S.get("rough", .012)
            rng = np.random.default_rng(int(abs(d[0, 0]) * 1e6) + len(m))
            back = 0
            for _ in range(3):
                r = d[k][m] * V(1, -1, 1) + rng.normal(0, 1, (len(m), 3)).astype(F) * V(rough, rough * 2.2, rough)
                r[:, 1] = np.abs(r[:, 1]) + 1e-3
                back = back + np.minimum(look(S, j + V(0, .015, 0), unit(r).astype(F), 1), 1.6) / 3
            up = np.clip(-d[k][m][:, 1], 0, 1)
            fres = gloss[m] * (.10 + .90 * (1 - up) ** 4)
            c[m] = c[m] * (1 - fres[:, None] * .5) + back * fres[:, None]
        out[k] = c

    k = np.nonzero((ts <= tg) & (who >= 0))[0]                             # the solid things
    if len(k):
        for i in np.unique(who[k]):
            g = k[who[k] == i]; q = S["prims"][i]
            n = q.normal(p[g]).astype(F)
            col = q.face(p[g], n) if q.face else np.broadcast_to(q.col, (len(g), 3))
            if q.glow is not None:
                out[g] = col * q.glow
                continue
            e = lit(S, p[g] + n * .01, n)
            half = unit(V(0, 1, 0) - d[g] * V(1, .4, 1))
            spec = np.clip((half * n).sum(-1), 0, 1) ** 24 * q.shine
            out[g] = col * (S.get("ambient", .35) * (.7 + .3 * n[:, 1]) + e)[:, None] + spec[:, None] * .7
    hazed = np.isfinite(t) & (np.minimum(t, far) < far)
    air = np.clip((np.where(hazed, t, 0) - S.get("clear", 40)) / S.get("haze", 700), 0, .35)[:, None]
    out = out * (1 - air) + air * V(*S.get("air", (.12, .12, .13)))
    for s in S.get("sheets", ()):
        ok, col, cover, _ = s.over(o, d, np.minimum(t, far))
        out[ok] = out[ok] * (1 - cover[:, None]) + col * cover[:, None]
    for top, r0, foot, r1, power in S.get("beams", ()) if deep == 0 else ():   # light hanging in the air, lamp to floor
        top, foot = V(*top), V(*foot)
        ax = foot - top; ln = np.linalg.norm(ax); ax = ax / ln
        end = np.minimum(t, far)
        mid = np.einsum("ij,ij->i", (top + foot) / 2 - o, d)
        a0, a1 = np.maximum(mid - ln * .75, .1), np.minimum(mid + ln * .75, end)
        got = np.zeros(len(d), F)
        for i in range(26):
            tt = a0 + (a1 - a0) * (i + .5) / 26
            q = o + d * tt[:, None] - top
            h = q @ ax
            rr = np.linalg.norm(q - h[:, None] * ax, axis=-1)
            rad = r0 + (r1 - r0) * np.clip(h / ln, 0, 1)
            got += np.where((h > 0) & (h < ln) & (a1 > a0), np.exp(-(rr / rad) ** 2 * 2.2) * (r0 + .8) ** 2 / (rad + .8) ** 2 * (a1 - a0) / 26, 0)
        out += (got * power)[:, None] * V(1, .97, .9)
    return (out, np.minimum(t, far)) if deep == 0 else out


def blur(a, s):
    H, W = a.shape[:2]
    k = max(1, int(s / 3)); g = np.exp(-.5 * (np.arange(-12, 13) / (s / k)) ** 2); g = (g / g.sum()).astype(F)

    def one(ch):
        q = np.asarray(Image.fromarray(ch).resize((max(1, W // k), max(1, H // k)), Image.BOX))
        for _ in range(2):
            q = np.stack([np.convolve(np.pad(r, 12), g, "valid") for r in q]).T
        return np.asarray(Image.fromarray(q.astype(F)).resize((W, H), Image.BICUBIC))
    return np.stack([one(np.ascontiguousarray(a[..., i], F)) for i in range(3)], -1)


def focus(img, away, S):
    """What is nearer or farther than the subject goes soft, as through a long lens."""
    H, W = img.shape[:2]
    at, much = S.get("focus", 25), S.get("lens", .0011) * W
    soft = np.minimum(np.abs(1 - at / np.maximum(away, .3)), 1.6) * much
    steps = [0] + [r for r in (1.2, 2.2, 3.6, 5.5, 8.5) if r < soft.max() * 1.3 + .1]
    if len(steps) == 1:
        return img
    layers = [img]
    for r in steps[1:]:
        n = int(math.ceil(r)) + 1; g = np.arange(-n, n + 1)
        k = np.clip(r + .5 - np.hypot(*np.meshgrid(g, g)), 0, 1); k /= k.sum()
        w = np.clip(soft / r * 2 - .5, .02, 1).astype(F)
        size = (H + 2 * n, W + 2 * n); kf = np.fft.rfft2(k, size)

        def conv(ch):
            return np.fft.irfft2(np.fft.rfft2(np.pad(ch, n, mode="edge")[:size[0], :size[1]], size) * kf, size)[2 * n:, 2 * n:].astype(F)
        den = conv(w)
        layers.append(np.stack([conv(img[..., i] * w) / den for i in range(3)], -1))
    out = img.copy()
    for i in range(1, len(steps)):
        m = np.clip((soft - steps[i - 1]) / (steps[i] - steps[i - 1]), 0, 1)[..., None]
        out = np.where(soft[..., None] > steps[i - 1], layers[i - 1] * (1 - m) + layers[i] * m, out)
    return out


def film(x):
    return np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1)


def render(S, W, H):
    cam, aim, fov = V(*S["cam"]), V(*S["aim"]), S["fov"]
    f = unit(aim - cam); r = unit(np.cross(V(0, 1, 0), f)); u = np.cross(f, r)
    img, away = np.zeros((H, W, 3), F), np.zeros((H, W), F)
    band = max(8, 260000 // W)
    for y0 in range(0, H, band):
        ys = np.arange(y0, min(H, y0 + band))
        rng = np.random.default_rng(y0)
        i, j = np.meshgrid(np.arange(W) + .5, ys + .5)
        i, j = i + rng.uniform(-.5, .5, i.shape), j + rng.uniform(-.5, .5, i.shape)
        sx, sy = (i / W * 2 - 1) * fov, (1 - j / H * 2) * fov * H / W
        d = unit(f + sx[..., None] * r + sy[..., None] * u).astype(F).reshape(-1, 3)
        o = np.broadcast_to(cam, d.shape).astype(F)
        c, t = look(S, o, d)
        img[ys], away[ys] = c.reshape(len(ys), W, 3), t.reshape(len(ys), W)
    img = focus(np.minimum(img, 14), away, S)
    lamps = np.zeros_like(img)
    for pos, size, power in S.get("lamps", ()):
        p = V(*pos) - cam; zc = p @ f
        if zc < 1:
            continue
        ln = np.linalg.norm(p); o1, d1 = cam[None], (p / ln)[None].astype(F)
        if solids(o1, d1, [q for q in S["prims"] if isinstance(q, Box)])[0][0] < ln - 2 or march(o1, d1, S["height"], ln - 2)[0] < ln - 2:
            continue
        qx, qy = (p @ r / zc / fov + 1) / 2 * W, (1 - (p @ u / zc) / (fov * H / W)) / 2 * H
        s = max(.9, W / fov / zc * size / 2)
        x0, x1, y0, y1 = max(0, int(qx - s - 2)), min(W, int(qx + s + 3)), max(0, int(qy - s - 2)), min(H, int(qy + s + 3))
        if x1 > x0 and y1 > y0:
            gy, gx = np.mgrid[y0:y1, x0:x1]
            m = np.clip(s + .5 - np.hypot(gx + .5 - qx, gy + .5 - qy), 0, 1)[..., None]
            lamps[y0:y1, x0:x1] = np.maximum(lamps[y0:y1, x0:x1], m * np.array(S.get("lamp", (1, 1.0, 1.04)), F) * power * 1.6)
    halo = blur(lamps, W * .003) * .55 + blur(lamps, W * .014) * .28 + blur(lamps, W * .07) * S.get("glare", 1.2)
    img = img + lamps + halo
    img += blur(np.clip(img - .9, 0, 4), W * .005) * .22 + blur(np.clip(img - .9, 0, 4), W * .025) * .10
    yy, xx = np.mgrid[0:H, 0:W]
    img = img * (1 - .30 * smooth(np.hypot((xx / W - .5) * 1.0, (yy / H - .5) * .62), .28, .66))[..., None]
    img = film(img * S.get("expose", 1.45) * .72)
    lum = (img @ V(.25, .65, .10))[..., None]
    img = lum + (img - lum) * 1.02
    img = np.clip(img, 0, 1) ** (1 / 2.1)
    img = img + (1 - lum) * V(-.004, 0, .010) * .8                              # cool in the shadows
    img += np.random.default_rng(3).normal(0, .005, (H, W, 1))
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))


# ---------------------------------------------------------------- arenas

def roof(top, cam_lights=()):
    """An arena's dark ceiling, with its trusses."""
    def sky(o, d):
        up = np.maximum(d[:, 1], 1e-4)
        t = (top - o[:, 1]) / up
        x, z = o[:, 0] + d[:, 0] * t, o[:, 2] + d[:, 2] * t
        bar = (np.abs(np.mod(x + 200, 9) - 4.5) < .22) | (np.abs(np.mod(z + 200, 12) - 6) < .3) | (np.abs(np.mod(x + z + 200, 9) - 4.5) < .08)
        c = np.where(bar, .035, .010) * np.exp(-t / 70)
        c = np.where(d[:, 1] > 1e-4, c, .008)
        return (c[:, None] * V(1, 1, 1.12)).astype(F)
    return sky


def arena(hx, hz, **kw):
    """The bowl, roof, ribbon and lamps shared by the indoor sports. The floor inside hx, hz is theirs."""
    rb = ribbon()
    dist, along, height = bowl(hx - 3, hz - 3, 3, steps=[(0, 1.1, 0), (.25, .5, .40), (17, 9.2, 0), (18.6, 11.2, .62), (38, 24.5, 0)])
    wall = Tex(0, 0, 12, 1, 60, BLACK); wall.text("ROLL CORN", 3, .5, .5, GOLD); wall.rect(0, 0, 12, .07, GOLD)
    S = dict(dist=dist, along=along, height=height, sky=roof(29), far=130, clear=30, haze=420, air=(.06, .06, .066),
             bands=[(-.4, .3, 0, 1.15, lambda a, v: wall.at(np.mod(a, 12), 1 - v) * .8),
                    (16.6, 18.9, 7.0, 9.1, lambda a, v: np.full(a.shape + (3,), .02, F)),
                    (37.6, 999, 0, 99, lambda a, v: np.full(a.shape + (3,), .012, F)),
                    (16.6, 18.9, 9.1, 11.25, lambda a, v: np.where((v > .28)[:, None], rb(a, np.clip((v - .28) / .72, 0, 1)), .015))],
             light=.62, fade=46, under=((9, 17),), doors=((9.0, 11.8), (27, 30)), near=1.12, row=.84, seat=.55, section=8.5, ambient=.22, pool=lambda x, z: np.ones_like(x),
             lights=[((x, 26, z), .21) for x in (-hx * .8, hx * .8) for z in (-hz * .75, hz * .75)], prims=[], sheets=[],
             lamps=[((x + i * 1.1, 26.5, z), .62, 6.5) for x in (-hx - 1, -4, 4, hx + 1) for z in np.linspace(-hz * 1.1, hz * 1.1, 5) for i in (-1, 0, 1)], glare=.7)
    S.update(kw)
    return S


def cube(y, w, h, big="ROLL CORN", z=0.0, x=0.0):
    """The scoreboard over the middle: four lit screens in a black frame, hung from the roof."""
    t = Tex(0, 0, 10, 6, 60, (7, 7, 8))
    t.rect(.25, .25, 9.75, 4.4, (22, 18, 4))
    for i in range(60):                               # planted rows running to the horizon
        q = -14 + i * .8
        t.line([(5 + (q - 5) * .16, 2.2), (q, 4.4)], (120, 92, 0), .05)
    t.rect(.25, .25, 9.75, 2.2, (10, 10, 11))
    t.text("ROLL", 3.0, 1.25, 1.35, GOLD); t.text("CORN", 7.0, 1.25, 1.35, WHITE)
    t.rect(.25, 4.6, 9.75, 5.75, GOLD); t.text(big, 5, 5.17, .74, BLACK)

    def face(p, n):
        u = np.where(np.abs(n[:, 2]) > .5, (p[:, 0] - x) * -np.sign(n[:, 2]), (p[:, 2] - z) * np.sign(n[:, 0])) / w
        v = (y + h - p[:, 1]) / h
        c = t.at((np.clip(u, -.5, .5) + .5) * 10, np.clip(v, 0, 1) * 6)
        return np.where((np.abs(n[:, 1]) > .5)[:, None], .01, c * 1.9)
    parts = [Box((x - w / 2, y, z - w / 2), (x + w / 2, y + h, z + w / 2), (0, 0, 0), glow=1.0, face=face, shadow=False),
             Box((x - w * .4, y - .5, z - w * .4), (x + w * .4, y - .05, z + w * .4), (.9, .56, .01), glow=1.1, shadow=False)]
    return parts + [Rod((x + a, y + h, z + b), (x + a * 1.2, 29, z + b * 1.2), .05, (.03, .03, .03), shadow=False) for a in (-w * .4, w * .4) for b in (-w * .4, w * .4)]


def maple(t, x0, z0, x1, z1, a=(206, 158, 98), seed=5, plank=.11, run=2.6):
    """Boards, running with z."""
    rng = np.random.default_rng(seed)
    x = x0
    while x < x1:
        z = z0 - rng.uniform(0, run)
        while z < z1:
            k, n = rng.normal(1, .055), run * rng.uniform(.6, 1.2)
            if z + n > z0:
                t.rect(x, max(z, z0), min(x + plank, x1), min(z + n, z1), tuple(int(np.clip(c * k + rng.normal(0, 3), 0, 255)) for c in a))
            z += n
        x += plank


def court(paint, apron, stain=None, px=70):
    """A basketball floor: 15.24 by 28.65 m, baskets at each end of z."""
    w, l = 15.24, 28.65
    t = Tex(-w / 2 - 3.4, -l / 2 - 3.6, w + 6.8, l + 7.2, px, apron)
    maple(t, -w / 2, -l / 2, w / 2, l / 2)
    if stain:                                         # darker boards inside the arc
        for s in (-1, 1):
            pts = [(6.3 * math.cos(a) * 1.0, s * (l / 2 - 1.6) - s * 6.6 * math.sin(a)) for a in np.linspace(0, math.pi, 60)]
            m = Image.new("L", t.im.size); ImageDraw.Draw(m).polygon([t.p(*q) for q in [(6.6, s * l / 2)] + [(6.6 * math.cos(a), s * (l / 2 - 1.6) - s * 6.75 * math.sin(a)) for a in np.linspace(0, math.pi, 60)] + [(-6.6, s * l / 2)]], fill=120)
            t.im.paste(stain, (0, 0), m)
        t.d = ImageDraw.Draw(t.im)
    L = WHITE if stain is None else BLACK
    for s in (-1, 1):
        e = s * l / 2
        t.rect(-1.83, e, 1.83, e - s * 5.79, paint)
        t.frame(-1.83, min(e, e - s * 5.79), 1.83, max(e, e - s * 5.79), WHITE)
        t.ring(0, e - s * 5.79, 1.83, L if stain else WHITE)
        for m in (2.13, 2.45, 3.4, 4.3):
            for q in (-1, 1):
                t.rect(q * 1.83, e - s * m, q * 1.99, e - s * (m + .1), WHITE)
        t.line([(6.6, e), (6.6, e - s * 2.98)], L); t.line([(-6.6, e), (-6.6, e - s * 2.98)], L)
        t.ring(0, e - s * 1.6, 6.75, L, a0=(-168 if s > 0 else 12), a1=(-12 if s > 0 else 168))
        t.ring(0, e - s * 1.6, 1.22, WHITE, a0=(-180 if s > 0 else 0), a1=(0 if s > 0 else 180))
    t.rect(-w / 2, -.025, w / 2, .025, L); t.ring(0, 0, 1.83, L)
    t.frame(-w / 2, -l / 2, w / 2, l / 2, WHITE, .06)
    return t, w, l


def floor(t, shine, out=(.012, .012, .013)):
    def ground(x, z):
        on = t.has(x, z)
        c = np.empty(x.shape + (3,), F); c[:] = out
        c[on] = t.at(x[on], z[on])
        return c * 1.25, np.where(on, shine, .25).astype(F)
    return ground


def bench(x, z0, n, face):
    """A row of black and gold chairs by the floor."""
    out = []
    for i in range(n):
        z = z0 + i * .62
        out += [Box((x - .24, .42, z - .24), (x + .24, .5, z + .24), (.03, .03, .032)),
                Box((x + face * .22 - .03, .5, z - .23), (x + face * .22 + .03, .98, z + .23), (.85, .52, .01) if i % 2 else (.03, .03, .032))]
    return out


def ear_ball(x, z, r, y=None):
    return Ball((x, r if y is None else y, z), r, (.75, .26, .05))


def mens_basketball():
    t, w, l = court(BLACK, (16, 16, 17))
    t.mark(0, 0, 5.4)
    for s in (-1, 1):
        t.text("ROLL CORN", 0, s * (l / 2 + 1.7), 1.3, GOLD, turn=0, flip=True)
    a, g = hoop(0, l / 2 - 1.6, -1)
    b, h = hoop(0, -l / 2 + 1.6, 1)
    S = arena(12.6, 19.2, cam=(-4.9, 1.25, 4.6), aim=(-4.0, 2.35, 12.0), fov=.80, ground=floor(t, .75), rough=.008, focus=9, lens=.0022)
    S["prims"] = a + b + cube(13.5, 6.4, 4.2, z=4) + bench(9.4, 3, 12, 1) + [ear_ball(-1.1, 8.3, .121)]
    S["sheets"] = g + h
    return S


def womens_basketball():
    t, w, l = court(GOLD, GOLD, stain=(120, 74, 30))
    t.mark(0, 0, 5.6, turn=90)
    for s in (-1, 1):
        t.text("ROLL CORN", s * (w / 2 + 1.55), 0, 1.5, BLACK, turn=90, flip=True)
        t.text("ROLL CORN", 0, s * (l / 2 + 1.7), 1.3, BLACK, turn=0, flip=True)
    a, g = hoop(0, l / 2 - 1.6, -1)
    b, h = hoop(0, -l / 2 + 1.6, 1)
    S = arena(12.6, 19.2, cam=(-17.5, 9.4, -13.0), aim=(-.4, 3.1, 2.6), fov=.80, ground=floor(t, .5), rough=.012, gold=1, light=.68, focus=24, lens=.0010)
    S["prims"] = a + b + cube(13.0, 6.4, 4.2) + bench(9.6, -10, 13, 1) + bench(9.6, 3, 13, 1)
    S["sheets"] = g + h
    base = S["height"]
    S["height"] = lambda x, z: np.where((x < -9) & (z < 9), 0, base(x, z)).astype(F)      # room for the camera
    return S


def wrestling():
    t = Tex(-11, -11, 22, 22, 90, (15, 15, 16))
    t.rect(-6.4, -6.4, 6.4, 6.4, (20, 20, 22))
    t.disc(0, 0, 5.05, GOLD); t.disc(0, 0, 4.90, (24, 24, 26))
    t.disc(0, 0, 1.62, GOLD); t.disc(0, 0, 1.52, (24, 24, 26))
    t.mark(0, 0, 1.75, flip=True)
    t.rect(-.5, -.42, .5, -.37, WHITE); t.rect(-.5, .37, .5, .42, WHITE)
    for a in (-2.13, 2.13):                           # the seams of the mat
        t.rect(a - .012, -6.4, a + .012, 6.4, (9, 9, 10))
    t.frame(-6.4, -6.4, 6.4, 6.4, GOLD, .12)
    for turn, x, z in ((0, 0, -5.72), (0, 0, 5.72), (90, -5.72, 0), (90, 5.72, 0)):
        t.text("ROLL CORN", x, z, .62, GOLD, turn=turn, flip=True)
    S = arena(10.5, 12.5, cam=(-6.6, 3.0, -9.4), aim=(-1.2, 1.55, 2.0), fov=.80, ground=floor(t, .16), rough=.05, focus=11, lens=.0020)
    S["lights"] = [((0, 21, 0), .78), ((-7, 20, 7), .16), ((7, 20, -7), .16)]
    S["ambient"] = .03; S["light"] = .17; S["flash"] = .9968
    S["pool"] = lambda x, z: .16 + 1.9 * (1 - smooth(np.hypot(x, z), 5.2, 8.6))
    S["beams"] = [((0, 23, 0), .7, (0, 0, 0), 5.4, .5)]
    S["lamps"] = [((i * .7, 23, j * .7), .5, 8) for i in (-1, 0, 1) for j in (-1, 0, 1)] + [((x, 24, z), .3, 1.6) for x in (-14, 14) for z in (-10, 0, 10, 20)]
    S["glare"] = .9; S["expose"] = 1.6
    S["prims"] = bench(7.8, -3, 9, 1) + bench(-7.8, 1.0, 7, -1) + [Box((-1.2, 0, 8.1), (1.2, .74, 8.8), (.02, .02, .022)), Box((-1.25, .74, 8.05), (1.25, .8, 8.85), (.8, .5, .01))]
    return S


def volleyball():
    t = Tex(-10.4, -14.6, 20.8, 29.2, 70, (17, 17, 18))
    t.rect(-4.5, -9, 4.5, 9, (222, 176, 14))
    maple(t, -4.5, -9, 4.5, 9, a=(214, 168, 104), seed=8)
    m = Image.new("L", t.im.size); ImageDraw.Draw(m).rectangle([*t.p(-4.5, -3), *t.p(4.5, 3)], fill=150)
    t.im.paste((255, 190, 0), (0, 0), m); t.d = ImageDraw.Draw(t.im)
    t.frame(-4.5, -9, 4.5, 9, WHITE, .06)
    for z in (-3, 0, 3):
        t.rect(-4.5, z - .025, 4.5, z + .025, WHITE)
    for s in (-1, 1):
        t.text("ROLL CORN", 0, s * 11.2, 1.4, GOLD, turn=0, flip=True)
        t.text("ROLL CORN", s * 6.6, 0, 1.2, GOLD, turn=90, flip=True)
    S = arena(11.0, 15.4, cam=(-7.6, 2.2, -6.6), aim=(-.2, 2.45, 1.8), fov=.80, ground=floor(t, .55), rough=.010, gold=1, focus=9.5, lens=.0020)

    def net(u, v):
        a, b = u * 9.6, v * 1.0
        mesh = (np.abs(np.mod(a, .1) - .05) > .043) | (np.abs(np.mod(b, .1) - .05) > .043)
        tape = (b > .93) | (b < .05)
        c = np.where(tape[:, None], .95, .30).astype(F)
        c = np.where(((b > .93) & (np.abs(np.mod(a, 2.4) - 1.2) < .5))[:, None], G * .8, c)
        return np.broadcast_to(c, u.shape + (3,)).astype(F), np.where(tape, 1.0, np.where(mesh, .55, .05)).astype(F)
    S["sheets"] = [Sheet((-4.8, 1.43, 0), (9.6, 0, 0), (0, 1.0, 0), net)]
    pr = []
    for s in (-1, 1):
        pr += [Rod((s * 5.4, 0, 0), (s * 5.4, 2.55, 0), .05, (.5, .5, .52)), Rod((s * 5.4, .1, 0), (s * 5.4, 1.9, 0), .13, (.02, .02, .022)),
               Rod((s * 5.4, 2.4, 0), (s * 4.8, 2.4, 0), .008, (.5, .5, .5)), Rod((s * 5.4, 1.45, 0), (s * 4.8, 1.45, 0), .008, (.5, .5, .5))]
        pr += [Rod((s * 4.5, 1.43 + i * .18, 0), (s * 4.5, 1.43 + (i + 1) * .18, 0), .012, (.9, .55, .01) if i % 2 else (.9, .9, .9), shadow=False) for i in range(10)]
    pr += [Box((5.9, 0, -.45), (6.7, .3, .45), (.03, .03, .032)), Rod((6.3, .2, -.3), (6.3, 1.7, -.3), .04, (.5, .5, .5)), Rod((6.3, .2, .3), (6.3, 1.7, .3), .04, (.5, .5, .5)), Box((6.0, 1.45, -.4), (6.6, 1.55, .4), (.85, .52, .01))]
    pr += bench(9.0, -9.5, 10, 1) + bench(9.0, 3.5, 10, 1)

    def panels(p, n):
        c = np.floor((np.arctan2(n[:, 1], n[:, 0]) + n[:, 2] * 1.2) * 1.6)
        return np.where((c % 2 == 0)[:, None], V(.9, .9, .87), V(.95, .56, .01)).astype(F)
    ball = Ball((-1.5, 3.75, -.9), .125, (1, 1, 1)); ball.face = panels
    S["prims"] = pr + [ball] + cube(13.2, 6.0, 4.0, z=2)
    return S


# ---------------------------------------------------------------- outdoors

def evening(low, high, glow=None, stars=True, clouds=.5):
    def sky(o, d):
        up = np.clip(d[:, 1] * 2.4, 0, 1)[:, None]
        c = (1 - up) * V(*low) + up * V(*high)
        if glow is not None:
            c = c + V(*glow) * (np.exp(-np.clip(d[:, 1], 0, 1) * 9) * (.35 + .65 * np.clip(d[:, 2] * .7 + d[:, 0] * .7, 0, 1)))[:, None]
        if clouds:                                    # thin cloud, lit from under by the sun that has gone
            hgt = np.maximum(d[:, 1], .02) + .10
            k = smooth(cloud(d[:, 0] / hgt * 1.1 + 3, d[:, 2] / hgt * 2.6, 40, 5), .47, .78) * smooth(d[:, 1], .0, .10)
            c = c + (k * clouds)[:, None] * (V(*low) * 1.3 + (V(*glow) * .30 if glow is not None else 0))
        if stars:
            a, b = np.floor(np.arctan2(d[:, 0], d[:, 2]) * 500), np.floor(d[:, 1] * 500)
            c = c + ((noise(a, b, 5) > .9985) * noise(a, b, 9) * .35 * up[:, 0])[:, None]
        return c.astype(F)
    return sky


def tower(x, z, h, rows=4, cols=7, aim=(0, 0), size=.75, gap=1.35, foot=0.0, power=3.4):
    """A light mast: the pole, and its lamps for the glow."""
    v = np.array([aim[0] - x, aim[1] - z], float); v /= np.linalg.norm(v)
    sx, sz = -v[1], v[0]
    lamps = [((x + sx * (i - (cols - 1) / 2) * gap, h + j * gap, z + sz * (i - (cols - 1) / 2) * gap), size, power) for i in range(cols) for j in range(rows)]
    return [Rod((x, foot, z), (x, h + rows * gap * .8, z), .35, (.05, .05, .055), shadow=False)], lamps


def grass(x, z, stripe, a=(.030, .062, .019), b=(.056, .102, .032)):
    """Mown grass: stripe 0 to 1 is how far it is brushed toward us; then clumps, blades and wear."""
    k = .55 + .50 * cloud(x * .22, z * .22, 1, 3) + .55 * (cloud(x * 9, z * 3.5, 2, 3) - .5) + .50 * (rnd(np.floor(x * 38), np.floor(z * 13), 3) - .5)
    c = V(*a) * (1 - stripe)[:, None] + V(*b) * stripe[:, None]
    dry = cloud(x * .09, z * .09, 6, 3)[:, None]
    return (c * np.clip(k, .2, 2)[:, None] * (1 + (dry - .5) * V(.5, .15, .1))).astype(F)


def bands_of(v, edge=.04):
    """A soft-edged stripe pattern: 0 and 1 by turns as v counts up."""
    q = np.mod(v, 2)
    return (smooth(q, 0, edge) - smooth(q, 1, 1 + edge)).astype(F)


def dirt(x, z, col=(.235, .108, .050)):
    k = .42 + .55 * cloud(x * .35, z * .35, 1, 4) + .55 * (cloud(x * 6, z * 6, 2, 4) - .5) + .30 * (rnd(np.floor(x * 45), np.floor(z * 45), 5) - .5)
    rake = .05 * np.sin((x * .8 + z) * 26 + 3 * cloud(x * .8, z * .8, 7, 2))
    return (V(*col) * np.clip(k * 1.25 + rake, .15, 2)[:, None]).astype(F)


def ballpark(fence, side, base, plate_r, mound_r, skin, stands, wall_h, wall_text):
    """A diamond with home at the origin and centre field along +z."""
    q = math.sqrt(.5)

    def dist(x, z):
        ang = np.arctan2(np.abs(x), np.maximum(z, 1e-3))
        b = np.hypot(x, z) - (fence[1] + (fence[0] - fence[1]) * np.clip(ang / (math.pi / 4), 0, 1) ** 1.6)
        a = (np.abs(x) - z) * q - side
        return np.maximum(a, np.where(z > 0, b, -99))

    def along(x, z):
        a = (np.abs(x) - z) * q - side
        ang = np.arctan2(x, np.maximum(z, 1e-3))
        r = np.hypot(x, z)
        b = r - (fence[1] + (fence[0] - fence[1]) * np.clip(np.abs(ang) / (math.pi / 4), 0, 1) ** 1.6)
        return np.where(a > b, 300 - (np.abs(x) + z) * q * np.sign(x), 800 + ang * fence[1])

    def height(x, z):
        d = dist(x, z)
        h = np.zeros_like(d)
        for d0, y0, sl in stands:
            h = np.where(d >= d0, y0 + (d - d0) * sl, h)
        return np.where((z < side * .9) & (d > -3), 0, h).astype(F)
    far = fence[1] * .9
    wt = Tex(-far, 0, far * 2, wall_h, 40, (13, 13, 14))
    for i in range(int(far * 2 / 1.5)):               # the pads
        wt.rect(-far + i * 1.5, 0, -far + i * 1.5 + .04, wall_h, (5, 5, 5))
    wt.rect(-far, 0, far, wall_h * .09, GOLD)
    for k, n in zip((-.70, -.38, 0, .38, .70), wall_text):
        wt.text(n, k * fence[1], wall_h * .55, wall_h * .5, GOLD)
    for k in (-.54, -.19, .19, .54):
        wt.text("ROLL CORN", k * fence[1], wall_h * .55, wall_h * .46, WHITE)

    def ground(x, z):
        r, u, v = np.hypot(x, z), (z + x) * q, (z - x) * q                     # u runs up the first-base line, v the third
        fair = (u > 0) & (v > 0)
        mow = .5 * bands_of(x / 5.2 + 400) + .5 * bands_of(z / 5.2 + 400)
        c = grass(x, z, mow)
        ragged = .22 * (cloud(x * 1.6, z * 1.6, 8, 3) - .5)
        mz = np.hypot(x, z - base * q * .98)                                   # the infield skin is an arc round the mound
        inside = (u > base * .06) & (v > base * .06) & (u < base * .93) & (v < base * .93)
        arc = mz + ragged < base * 1.06
        clay = arc & (u > -base * .05) & (v > -base * .05) & (~inside if not skin else True)
        clay |= (r + ragged < plate_r)
        clay |= (np.abs(v) < 1.0) & (u > 0) & (u < base * 1.1) | (np.abs(u) < 1.0) & (v > 0) & (v < base * 1.1)
        dd = dist(x, z)
        clay |= dd + ragged > -4.6
        clay |= mz + ragged < mound_r
        c = np.where(clay[:, None], dirt(x, z), c)
        chalk = ((np.abs(v) < .06) & (u > 1.6) | (np.abs(u) < .06) & (v > 1.6)) & (dd < 0)
        bx = (np.abs(np.abs(x) - 1.1) < .62) & (np.abs(z) < .95) & ~((np.abs(np.abs(x) - 1.1) < .55) & (np.abs(z) < .88))
        plate = (np.abs(x) < .22) & (np.abs(z) < .22) & (z > np.abs(x) - .22)
        circle = skin & (np.abs(mz - mound_r) < .05)
        c = np.where((chalk | bx | plate | circle)[:, None], (.58 + .3 * cloud(x * 7, z * 7, 9, 2))[:, None], c)
        return c.astype(F), np.zeros_like(x)
    bags = []
    for bx, bz in ((base * q, base * q), (0, base * 2 * q), (-base * q, base * q)):
        bags.append(Box((bx - .22, 0, bz - .22), (bx + .22, .11, bz + .22), (.95, .95, .92)))
    bags.append(Box((-.31, .0, base * q * .98 - .08), (.31, .13 if skin else .3, base * q * .98 + .08), (.9, .9, .88)))
    return dict(dist=dist, along=along, height=height, ground=ground, prims=bags, bands=[(-.5, .9, 0, wall_h, lambda a, v: wt.at(a - 800, (1 - v) * wall_h) * .8)])


def board(x, z, y, w, h, lines, wing=False):
    """A free-standing scoreboard facing home."""
    t = Tex(0, 0, w, h, max(12, int(900 / w)), (8, 8, 9))
    t.rect(0, 0, w, h * .26, GOLD); t.text(lines[0], w / 2, h * .13, h * .16, BLACK)
    t.rect(w * .03, h * .31, w * .97, h * .95, (17, 15, 6))
    t.text(lines[1], w / 2, h * .63, h * .42, GOLD)

    def face(p, n):
        c = t.at(w / 2 + (p[:, 0] - x), np.clip(y + h - p[:, 1], 0, h))
        return np.where((n[:, 2] < -.5)[:, None], c * 1.7, .02).astype(F)
    return [Box((x - w / 2, y, z), (x + w / 2, y + h, z + 1.4), (0, 0, 0), glow=1.0, face=face, shadow=False)] + [Rod((x + a, 0, z + .7), (x + a, y, z + .7), .4, (.03, .03, .032), shadow=False) for a in (-w * .33, w * .33)]


def baseball():
    S = ballpark((101, 122), 15, 27.43, 4.0, 2.74, False, [(0, 3.2, 0), (1.0, 3.4, .5), (15, 13, 0), (16.5, 15.5, .62), (36, 27, 0)], 3.2, ("330", "375", "400", "375", "330"))
    rb = ribbon()
    full, where, spin = S["height"], S["dist"], S["along"]

    def height(x, z):                                 # one deck in centre field, so the board and the sky show
        return np.where((np.abs(np.arctan2(x, np.maximum(z, 1e-3))) < .44) & (where(x, z) > 14.2), 0, full(x, z)).astype(F)
    S["height"] = height
    S["bands"].append((35.6, 999, 0, 99, lambda a, v: np.full(a.shape + (3,), .015, F)))
    S["bands"].append((14.4, 16.9, 11.8, 15.6, lambda a, v: np.where((np.abs(v - .55) < .3)[:, None], rb(a / 1.9, np.clip((v - .25) / .6, 0, 1)), .02)))
    S.update(focus=60, lens=.0006, under=((8, 15),), doors=((25, 28),), cam=(-7.5, 10.5, -21.0), aim=(1.0, 3.2, 40.0), fov=.80, far=420, clear=70, haze=800, air=(.08, .10, .15), ambient=.24,
             sky=evening((.05, .065, .12), (.006, .009, .020)), light=.85, fade=62, near=1.05, row=.86, seat=.56, section=11,
             pool=lambda x, z: 1.3 - .0032 * np.hypot(x, z - 40), lights=[((x, 48, z), .26) for x, z in ((-75, 10), (75, 10), (-90, 95), (90, 95))], lamps=[], glare=.62)
    for x, z in ((-112, 62), (112, 62), (-74, 128), (78, 128), (-34, 150), (118, 30)):
        a, b = tower(x, z, 41, 4, 8, (0, 40), 1.0, 1.9)
        S["prims"] += a; S["lamps"] += b
    S["prims"] += board(17, 142, 13.5, 40, 17, ("ROLL CORN", "BOTTOM 9"))
    S["prims"] += [Rod((s * 101 * .7071, 0, 101 * .7071), (s * 101 * .7071, 14, 101 * .7071), .14, (1.0, .62, .02)) for s in (-1, 1)]
    return S


def softball():
    S = ballpark((61, 67), 8.5, 18.29, 3.4, 2.44, True, [(0, 2.2, 0), (.7, 2.0, .42), (9.5, 7.2, 0), (13, 0, 0)], 2.2, ("200", "210", "220", "210", "200"))
    base_h, base_d = S["height"], S["dist"]

    def height(x, z):                                 # bleachers, and trees behind them
        d = base_d(x, z)
        a = np.arctan2(x, np.maximum(z, 1e-3)) * 60
        tree = 5.6 + sum(k * np.sqrt(np.abs(np.sin(a * f + g))) for k, f, g in ((2.6, .19, 0), (1.9, .43, 1.1), (1.1, 1.13, .4), (.5, 3.1, 2), (.3, 7.7, 0)))
        return np.where((d > 24) & (z > 0), tree, base_h(x, z)).astype(F)
    S["height"] = height
    S["bands"].append((9.4, 999, 0, 40, lambda a, v: np.broadcast_to(V(.010, .014, .012), a.shape + (3,)).astype(F)))
    S.update(focus=17, lens=.0012, cam=(5.4, 3.1, -10.6), aim=(-1.4, 2.35, 20.0), fov=.80, far=260, clear=50, haze=700, air=(.30, .17, .12), ambient=.30,
             sky=evening((.26, .16, .20), (.030, .045, .115), glow=(1.15, .42, .08), stars=False), light=.75, fade=40, near=1.05, row=.8, seat=.55, section=9, flash=.9995,
             pool=lambda x, z: 1.25 - .004 * np.hypot(x, z - 22), lights=[((x, 30, z), .24) for x, z in ((-42, 6), (42, 6), (-50, 60), (50, 60))], lamps=[], glare=.55)
    for x, z in ((-62, 36), (62, 36), (-34, 78), (36, 78)):
        a, b = tower(x, z, 22, 3, 6, (0, 22), .7, 1.25)
        S["prims"] += a; S["lamps"] += b
    S["prims"] += board(-17, 74, 6.5, 19, 7.5, ("ROLL CORN", "2 OUTS"))
    S["prims"] += [Rod((s * 61 * .7071, 0, 61 * .7071), (s * 61 * .7071, 7, 61 * .7071), .09, (1.0, .62, .02)) for s in (-1, 1)]
    S["prims"] += [Ball((1.7, .049, 5.2), .049 * 2, (.80, .95, .08))]
    return S


def track():
    R, half, lane = 36.5, 42.2, 1.22
    dist, along, height = bowl(1e-3, half, R + 9 * lane + 4.5, steps=[(0, 1.1, 0), (.5, 1.2, .46), (17, 10.6, 0), (19, 0, 0)])
    num = [Tex(0, 0, 2, 2, 60, (0, 0, 0)) for _ in range(9)]
    for i, n in enumerate(num):
        n.text(str(i + 1), 1, 1, 1.5, WHITE, flip=True)

    def ground(x, z):
        r = np.hypot(x, np.maximum(np.abs(z) - half, 0)) - R
        k = np.floor(r / lane); part = r / lane - k
        on = (r > -.05) & (r < 9 * lane + .05)
        grit = .5 + .5 * rnd(np.floor(x * 70), np.floor(z * 70)) + .6 * (cloud(x * 1.2, z * .5, 4, 4) - .2)
        c = np.where(on[:, None], np.where((k % 2 == 0)[:, None], V(.020, .020, .023), V(.033, .033, .036)) * grit[:, None], grass(x, z, bands_of(z / 6 + 100)))
        c = np.where((on & (np.minimum(part, 1 - part) * lane < .028))[:, None], .85, c)
        c = np.where((on & (np.abs(z + 30) < .03))[:, None], .85, c)                                         # the line, on the straight
        c = np.where((on & (z > -29.4) & (z < -28.6) & (np.abs(part - .5) < .35) & (x < 0))[:, None], c, c)
        for i, n in enumerate(num):
            m = on & (k == i) & (x < 0) & (np.abs(z + 27.6) < 1.0)
            if m.any():
                a = n.at((part[m] - .5) * -lane * 1.15 + 1, z[m] + 28.6)
                c[m] = np.maximum(c[m], a[:, :1] * V(1, .62, .01) * 1.1)
        edge = (np.abs(r + .12) < .07) | (np.abs(r - 9 * lane - .12) < .07)
        c = np.where(edge[:, None], G * .8, c)
        apron = r > 9 * lane + .2
        c = np.where(apron[:, None], .045, c)
        return c.astype(F), np.where(on, .30, 0).astype(F)
    pr = []
    for row, z in enumerate((-22.5, -13.4, -4.3, 4.9, 14.0)):
        for i in range(9):
            x = -(R + (i + .5) * lane)
            pr += [Box((x - .53, .92, z - .02), (x + .53, 1.0, z + .02), (.95, .95, .92) if i % 2 else (1.0, .62, .01)),
                   Rod((x - .48, 0, z), (x - .48, .95, z), .018, (.12, .12, .13)), Rod((x + .48, 0, z), (x + .48, .95, z), .018, (.12, .12, .13)),
                   Rod((x - .48, .03, z), (x - .48, .03, z - .6), .018, (.12, .12, .13), shadow=False), Rod((x + .48, .03, z), (x + .48, .03, z - .6), .018, (.12, .12, .13), shadow=False)]
    S = dict(dist=dist, along=along, height=height, ground=ground, prims=pr, focus=14, lens=.0014, cam=(-44.6, 1.75, -37.0), aim=(-40.6, 1.9, -8.0), fov=.80, far=330, clear=50, haze=700,
             air=(.20, .13, .16), ambient=.26, sky=evening((.16, .10, .19), (.010, .014, .045), glow=(.95, .32, .10)), light=.72, fade=48, near=1.05, row=.84, seat=.56, section=11,
             rough=.05, pool=lambda x, z: np.ones_like(x) * 1.15, lights=[((x, 38, z), .27) for x, z in ((-66, -40), (-66, 40), (10, 70), (10, -60))], lamps=[], glare=.62,
             bands=[(-.4, .5, 0, 1.2, lambda a, v: np.where((v > .8)[:, None], G * .7, .02).astype(F)),
                   (16.9, 999, 0, 99, lambda a, v: np.full(a.shape + (3,), .015, F))])
    for x, z in ((-70, 26), (-60, 74), (0, 108), (66, 60), (-72, -14)):
        a, b = tower(x, z, 27, 4, 6, (-30, 0), .8, 1.4)
        S["prims"] += a; S["lamps"] += b
    return S


# ---------------------------------------------------------------- football, from two more seats

YD = .9144


def gridiron():
    px = 18
    t = Tex(-26.66, 0, 53.33, 120, px, (0, 0, 0))
    for i in range(24):
        t.rect(-26.66, i * 5, 26.67, i * 5 + 5, (48, 80, 42) if i % 2 else (62, 97, 52))
    for z in (0, 110):
        t.rect(-26.66, z, 26.67, z + 10, BLACK)
    for y in range(10, 111, 5):
        t.rect(-26.66, y - .07, 26.67, y + .07, WHITE)
    for y in range(11, 110):
        for x in (-26, -6.67, 6.0, 25.3):
            t.rect(x, y - .05, x + .67, y + .05, WHITE)
    t.frame(-26.66, 0, 26.67, 120, WHITE, .6)
    for i, n in enumerate((10, 20, 30, 40, 50, 40, 30, 20, 10)):
        for x, turn in ((-17, 90), (17, 270)):
            t.text(" ".join(str(n)), x, 20 + i * 10, 2.4, WHITE, turn=turn, flip=True)
    t.text("ROLL CORN", 0, 5, 6.6, GOLD, turn=0, flip=True); t.text("ROLL CORN", 0, 115, 6.6, GOLD, turn=0, flip=True)
    t.mark(0, 60, 17, turn=90)
    return t


def facade(a, v):
    """The outside of the bowl: dark piers with light behind them, floor by floor."""
    y = v * 99
    pier = np.abs(np.mod(a, 5.5) - 2.75) > 2.05
    storey = np.mod(y, 7.2) / 7.2
    glow = (.18 + .5 * storey) * (y < 36) * ~pier * (storey > .12)
    c = glow[:, None] * V(1, .60, .10) * (.45 + .75 * noise(np.floor(a / 5.5), np.floor(y / 7.2)))[:, None] + .018
    return np.where((y > 38)[:, None], G * .55, c).astype(F)


def bowl_of_football(**kw):
    t = gridiron()
    rb = ribbon()
    dist, along, height = bowl(22, 52, 18, cz=60, steps=[(0, 1.6, 0), (.6, 1.8, .5), (27, 16.6, 0), (28.6, 20.5, .72), (60, 0, 0)])

    def ground(x, z):
        on = t.has(x, z)
        c = np.empty(x.shape + (3,), F); c[:] = (.045, .05, .05)
        c[(np.abs(x) < 29) & (z > -2.5) & (z < 122.5)] = .34
        c[on] = t.at(x[on], z[on]) * (.50 + .62 * cloud(x[on] * .16, z[on] * .16, 1, 3) + .55 * (cloud(x[on] * 9, z[on] * 5, 2, 3) - .4) + .35 * (rnd(np.floor(x[on] * 30), np.floor(z[on] * 14), 3) - .5))[:, None]
        return c, np.zeros_like(x)
    posts = []
    for z, s in ((0, -1), (120, 1)):
        posts += [Rod((0, 0, z + s * 2), (0, 2.6, z + s * 2), .13, (1.0, .62, .02)), Rod((0, 2.6, z + s * 2), (0, 3.33, z), .12, (1.0, .62, .02)),
                  Rod((-3.08, 3.33, z), (3.08, 3.33, z), .1, (1.0, .62, .02)), Rod((-3.08, 3.33, z), (-3.08, 13.3, z), .08, (1.0, .62, .02)), Rod((3.08, 3.33, z), (3.08, 13.3, z), .08, (1.0, .62, .02))]
    S = dict(dist=dist, along=along, height=height, ground=ground, prims=posts, far=460, clear=60, haze=900, air=(.10, .12, .17), ambient=.26,
             sky=evening((.06, .075, .125), (.006, .009, .020)), light=.95, fade=80, under=((15, 27),), doors=((12, 15.4), (42, 45.5)), focus=70, lens=.0005, near=1.12, row=.95, seat=.62, section=11,
             pool=lambda x, z: np.ones_like(x) * 1.15, lights=[((x, 52, z), .26) for x in (-62, 62) for z in (20, 100)], lamps=[], glare=.62,
             bands=[(-.4, .7, 0, 1.75, lambda a, v: np.where((v > .8)[:, None], G * .7, .03).astype(F)),
                    (59.2, 999, 0, 99, facade),
                    (26.6, 28.8, 14.6, 20.6, lambda a, v: np.where((np.abs(v - .6) < .22)[:, None], rb(a / 2.4, np.clip((v - .38) / .44, 0, 1)), .02))])
    S.update(kw)
    return S


def football():
    S = bowl_of_football(cam=(-41, 15.5, 33), aim=(6, 9.5, 66), fov=.80)
    base = S["height"]
    S["height"] = lambda x, z: np.where((x < -34) & (np.abs(z - 34) < 26), 0, base(x, z)).astype(F)
    for x, z in ((66, 12), (66, 50), (66, 88), (40, 132), (-10, 140), (66, 122)):
        a, b = tower(x, z, 52, 3, 7, (0, 60), 1.0, 2.2, foot=40)
        S["prims"] += a; S["lamps"] += b
    return S


def home():
    """The front page: from high behind the near end zone, that end of the bowl open."""
    S = bowl_of_football(cam=(-17, 17.5, -30), aim=(-11, 9.6, 60), fov=.86, focus=75, expose=1.95)
    base = S["height"]
    S["height"] = lambda x, z: np.where(z < -4, 0, base(x, z)).astype(F)
    for x in (-66, 66):
        for z in (6, 44, 82, 122):
            a, b = tower(x, z, 52, 3, 7, (0, 60), 1.0, 2.2, foot=40)
            S["prims"] += a; S["lamps"] += b
    return S


def from_the_air():
    """The whole bowl from above, alone in the dark with the lots and roads round it."""
    S = bowl_of_football(cam=(-150, 118, -96), aim=(14, 0, 74), fov=.80, far=1500, clear=300, haze=2600, expose=1.6, seat=.9, row=1.3, lens=0)
    inner = S["ground"]

    def ground(x, z):
        c, g = inner(x, z)
        d = S["dist"](x, z)
        out = d > 59
        car = (np.mod(z, 14) < 9.5) & (noise(np.floor(x / 2.6), np.floor(z / 4.75)) < .74) & (np.mod(x, 2.6) < 1.8) & (np.mod(z, 4.75) < 4.1)
        lot = (np.mod(x + 500, 170) < 130) & (np.mod(z + 520, 150) < 118) & (d > 74)
        c2 = np.where(car[:, None], V(.10, .10, .115) * (.3 + 1.6 * noise(np.floor(x / 2.6), np.floor(z / 4.75), 2))[:, None], .022)
        c2 = np.where(lot[:, None], c2, V(.010, .015, .010))
        near = np.exp(-(((np.mod(x, 34) - 17) ** 2 + (np.mod(z, 42) - 21) ** 2) / 95))
        c2 = c2 + (near * .11 * lot)[:, None] * V(1, .66, .28)
        ring = (np.abs(d - 68) < 4.2)
        c2 = np.where(ring[:, None], .06 + .5 * ((np.abs(np.mod(S["along"](x, z), 9) - 4.5) < .8) & (np.abs(np.abs(d - 68) - 2) < .5))[:, None] * V(1, .8, .5), c2)
        return np.where(out[:, None], c2, c).astype(F), g
    S["ground"] = ground
    S["pool"] = lambda x, z: np.where(S["dist"](x, z) > 59, .62, 1.25).astype(F)
    S["lights"] = [((x, 90, z), .26) for x in (-62, 62) for z in (20, 100)]
    for x, z in [(s * 72, q) for s in (-1, 1) for q in (0, 40, 80, 120)]:
        a, b = tower(x, z, 52, 3, 8, (0, 60), 1.5, 2.2)
        if x > 0:                                     # the near masts would stand in front of the field
            S["prims"] += a; S["lamps"] += b
    S["glare"] = .7
    for i in range(-8, 14):
        for j in range(-6, 14):
            x, z = i * 34 + 17, j * 42 + 21
            if S["dist"](V(x), V(z))[0] > 80 and np.mod(x + 500, 170) < 130 and np.mod(z + 520, 150) < 118:
                S["lamps"].append(((x, 9, z), .8, 1.6))
    return S


def tunnel():
    """Under the stands, walking out to the field."""
    S = bowl_of_football(cam=(-1.35, 1.7, -14.5), aim=(-.55, 2.15, 0), fov=.80, ambient=.10, focus=30, lens=.0008)
    inner, base = S["ground"], S["height"]
    S["height"] = lambda x, z: np.where(z < -1, 0, base(x, z)).astype(F)
    wall = Tex(-34, 0, 34, 4, 60, (17, 17, 18))
    wall.rect(-34, 2.55, 0, 2.75, GOLD)
    for i, s in enumerate(("ROLL CORN",) * 3):
        wall.text(s, -26.6 + i * 9.6, 1.45, 1.35, GOLD if i % 2 == 0 else WHITE)
    # nearer the mouth, the stadium's light comes in along everything
    day = lambda z: .10 + 1.5 * np.exp((z + 1.5) / 5.2)
    strip = lambda z: .75 * np.exp(-((np.mod(z + 40, 6) - 3) / 1.5) ** 2) + .10

    def face(p, n):
        z = np.clip(p[:, 2], -33.9, -.1)
        side = np.abs(n[:, 0]) > .5
        zz = np.where(n[:, 0] > 0, z, -34 - z)                       # so the letters read the right way on both walls
        c = wall.at(zz, 4 - np.clip(p[:, 1], 0, 4))
        block = (np.mod(p[:, 1], .4) < .018) | (np.mod(p[:, 2] + .4 * (np.floor(p[:, 1] / .4) % 2), .8) < .018)
        c = np.where((block & side)[:, None], c * .55, c)
        c = np.where(side[:, None], c, .02)
        return (c * ((day(z) + strip(z)) * (.55 + .16 * p[:, 1]))[:, None]).astype(F)
    end = -1.2
    S["prims"] = S["prims"][5:] + [
        Box((-3.3, 0, -34), (-3.0, 4, end), (0, 0, 0), glow=1.0, face=face, shadow=False), Box((3.0, 0, -34), (3.3, 4, end), (0, 0, 0), glow=1.0, face=face, shadow=False),
        Box((-3.3, 3.6, -34), (3.3, 9, end), (0, 0, 0), glow=1.0, face=face, shadow=False),
        Box((-40, 0, end - .2), (-3.0, 12, end), (.02, .02, .022), shadow=False), Box((3.0, 0, end - .2), (40, 12, end), (.02, .02, .022), shadow=False)]
    for z in np.arange(-31, -2, 6.0):
        S["prims"].append(Box((-1.4, 3.53, z - .07), (1.4, 3.6, z + .07), (1, .95, .85), glow=2.6, shadow=False))
    for x in (-2.0, 2.0):
        S["prims"].append(Box((x - .02, 0, -34), (x + .02, .012, end), (1, .62, .01), glow=.5, shadow=False))

    def ground(x, z):
        c, g = inner(x, z)
        in_ = z < end
        r = V(.05, .05, .053) * (.8 + .4 * noise(np.floor(x * 30), np.floor(z * 30)))[:, None] * (day(z) * 2.2 + strip(z))[:, None]
        return np.where(in_[:, None], r, c).astype(F), np.where(in_, .85, 0).astype(F)
    S["ground"] = ground; S["rough"] = .03
    S["pool"] = lambda x, z: np.where(z < end, 1.0, 1.35).astype(F)
    S["lights"] = [((x, 52, z), .26) for x in (-62, 62) for z in (20, 100)]
    for x in (-46, -22, 22, 46):
        a, b = tower(x, 150, 46, 3, 7, (0, 60), 1.0, 2.2, foot=30)
        S["prims"] += a; S["lamps"] += b
    S["beams"] = [((0, 7, 3), 3.0, (0, .2, -14), 2.6, .009)]
    S["glare"] = 1.0
    return S


VENUES = {"home": home, "football": football, "mens-basketball": mens_basketball, "womens-basketball": womens_basketball, "wrestling": wrestling,
          "volleyball": volleyball, "baseball": baseball, "softball": softball, "more": track, "odds": from_the_air, "merch": tunnel}


def make(job):
    name, quick, out = job
    S = VENUES[name]()
    W, H = (1000, 500) if quick else (4320, 2160)
    im = render(S, W, H)
    if quick:
        im.save(out / ("venue-%s.png" % name))
        return name
    im.resize((2880, 1440), Image.LANCZOS).save(out / ("venue-%s.webp" % name), quality=80, method=6)
    im.crop((1150, 0, 4030, 2160)).resize((1200, 900), Image.LANCZOS).save(out / ("venue-%s-small.webp" % name), quality=76, method=6)
    return name


if __name__ == "__main__":
    quick = "--quick" in sys.argv
    names = [a for a in sys.argv[1:] if not a.startswith("--")] or list(VENUES)
    out = pathlib.Path(os.environ["OUT"]) if quick else PUBLIC
    with multiprocessing.Pool(min(len(names), 11)) as pool:
        for n in pool.imap_unordered(make, [(n, quick, out) for n in names]):
            print(n, flush=True)
