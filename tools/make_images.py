#!/usr/bin/env python3
"""Draw the Roll Corn logo, and every picture of it the site uses.

ROLL and CORN are both four letters. Stacked, they make two rows of kernels, so the name is shaped into an
ear of corn: it narrows to the tip, leans forward, and sits in one sweep of husk. The icon is the same ear
with plain kernels. Everything here is worked out from the few numbers in Ear() and the letters in LETTERS.

Writes pages/logo.svg (the drawings in every page), pages/logo-merch.svg (the ones only the merch page needs),
and in public/: the SVGs, the browser and phone icons, and the link preview.
Needs Pillow:  python3 tools/make_images.py
"""
import math
import pathlib

from PIL import Image, ImageChops, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC, PAGES = ROOT / "public", ROOT / "pages"
GOLD, BLACK, WHITE = "#FFCD00", "#000000", "#FFFFFF"


# ---------- shapes ----------

def rounded(points, steps=6):
    """A polygon with its corners rounded. Each point is (x, y, radius)."""
    out = []
    for i, (x, y, r) in enumerate(points):
        a, c = points[i - 1], points[(i + 1) % len(points)]
        la, lc = math.dist(a[:2], (x, y)), math.dist(c[:2], (x, y))
        r = min(r, la / 2, lc / 2)
        p = (x + (a[0] - x) * r / la, y + (a[1] - y) * r / la)
        q = (x + (c[0] - x) * r / lc, y + (c[1] - y) * r / lc)
        k = .5523                                            # this much of the way to the corner makes a round arc
        for j in range(steps + 1):
            t = j / steps
            u = 1 - t
            out.append(tuple(u**3 * p[z] + 3 * u * u * t * (p[z] + ((x, y)[z] - p[z]) * k)
                             + 3 * u * t * t * (q[z] + ((x, y)[z] - q[z]) * k) + t**3 * q[z] for z in (0, 1)))
    return out


def dense(points, step=5):
    """The same outline with points along its straight sides too, so the sides can bend."""
    out = []
    for a, b in zip(points, points[1:] + points[:1]):
        n = max(1, int(math.dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    return out


# The letters, each in a square of 100. The first outline is the letter; a second is the hole in it.
S = 34      # the width of a stem
LETTERS = {
    "O": [[(0, 0, 40), (100, 0, 40), (100, 100, 40), (0, 100, 40)],
          [(S + 1, 27, 14), (99 - S, 27, 14), (99 - S, 73, 14), (S + 1, 73, 14)]],
    "L": [[(0, 0, 4), (S, 0, 4), (S, 71, 3), (100, 71, 4), (100, 100, 4), (0, 100, 4)]],
    "C": [[(0, 0, 40), (100, 0, 40), (100, 38, 4), (100 - S, 38, 4), (99 - S, 27, 10), (S + 1, 27, 14), (S + 1, 73, 14),
           (99 - S, 73, 10), (100 - S, 62, 4), (100, 62, 4), (100, 100, 40), (0, 100, 40)]],
    "R": [[(0, 0, 4), (100, 0, 36), (100, 60, 24), (82, 62, 2), (102, 100, 4), (64, 100, 4), (47, 66, 2), (S, 66, 2), (S, 100, 4), (0, 100, 4)],
          [(S, 25, 3), (68, 25, 11), (68, 43, 11), (S, 43, 3)]],
    "N": [[(0, 0, 4), (S, 0, 4), (66, 52, 2), (66, 0, 4), (100, 0, 4), (100, 100, 4), (67, 100, 4), (34, 48, 2), (34, 100, 4), (0, 100, 4)]],
}
KERNEL = [[(0, 0, 24), (100, 0, 24), (100, 100, 24), (0, 100, 24)]]


class Ear:
    """The ear lies along x from 0 (the butt) to `length`; `height` is half its thickness at the fattest place."""

    def __init__(self, length, height, columns, butt, tip, gap, turn, peak=.36, lean=.32):
        self.length, self.height, self.columns, self.butt, self.tip = length, height, columns, butt, tip
        self.gap, self.turn, self.peak, self.lean = gap, math.radians(turn), peak, lean

    def half(self, x):
        t = x / self.length
        if t < self.peak:
            return self.height * (1 - (1 - self.butt) * ((self.peak - t) / self.peak) ** 2)
        return self.height * (1 - (1 - self.tip) * ((t - self.peak) / (1 - self.peak)) ** 2.1)

    def put(self, x, y):
        """A place on the ear -> the finished drawing: leaned forward, then turned up."""
        x -= self.lean * y
        c, s = math.cos(self.turn), math.sin(self.turn)
        return x * c - y * s, x * s + y * c

    def cell(self, shape, row, col):
        """A letter or a kernel, bent to fill its place on the ear."""
        d = self.gap / 2
        x0, x1 = self.columns[row][col] * self.length + d, self.columns[row][col + 1] * self.length - d

        def bend(p):
            x = x0 + (x1 - x0) * p[0] / 100
            h = self.half(x)
            top, bottom = (-h, -d) if row == 0 else (d, h)
            return self.put(x, top + (bottom - top) * p[1] / 100)
        return [[bend(p) for p in dense(rounded(outline))] for outline in shape]

    def nose(self, length):
        """The last two kernels, closing to a point."""
        x0, h, d, out = self.length + self.gap / 2, self.half(self.length) * .99, self.gap / 2, []
        for side in (-1, 1):
            edge = [(x0 + length * i / 24, h * (1 - (i / 24) ** 1.9)) for i in range(25)]
            edge = [p for p in edge if p[1] > d + .5]
            out.append([[self.put(x, side * y) for x, y in edge + [(edge[-1][0], d), (x0, d)]]])
        return out

    def husk(self, start, upper, lower, off, thick, flick):
        """One leaf in one line: in from the lower tip, round the butt, out to the upper tip."""
        n, line = 70, []
        for i in range(-n, n + 1):
            side, end, t = (1, lower, -i / n) if i < 0 else (-1, upper, i / n)
            x, px = start + (end - start) * t * t, self.peak * self.length
            y = ((self.height + off) * (1 - ((px - x) / (px - start)) ** 3.1) ** .5 if x < px else self.half(x) + off)
            line.append(self.put(x, side * (y + flick * t ** 5)) + (t,))
        outer = []
        for i, (x, y, t) in enumerate(line):
            a, b = line[max(0, i - 1)], line[min(2 * n, i + 1)]
            nx, ny = b[1] - a[1], a[0] - b[0]
            k = thick * (1 - t ** 1.7) / math.hypot(nx, ny)
            outer.append((x + nx * k, y + ny * k))
        return [[[p[:2] for p in line] + outer[::-1]]]


# ---------- the drawings: each is (kernels or letters, husk), as lists of shapes ----------

def logo():
    ear = Ear(400, 78, ((0, .27, .53, .77, 1), (0, .255, .515, .775, 1)), butt=.80, tip=.56, gap=6, turn=-10)
    name = [ear.cell(LETTERS[ch], row, col) for row, word in enumerate(("ROLL", "CORN")) for col, ch in enumerate(word)]
    return name + ear.nose(50), ear.husk(-40, 285, 215, 8, 17, 15)


def icon(thick=22):
    ear = Ear(250, 84, ((0, .36, .7, 1),) * 2, butt=.84, tip=.62, gap=9, turn=-42)
    return ([ear.cell(KERNEL, row, col) for row in (0, 1) for col in range(3)] + ear.nose(54),
            ear.husk(-46, 200, 150, 11, thick, 12))


def one_line(lean=.2):
    """The name on one line: the same letters, straight."""
    width, x, out = {"L": 88, "O": 104, "C": 102, "R": 104, "N": 104}, 0, []
    for ch in "ROLL CORN":
        if ch == " ":
            x += 40
            continue
        out.append([[(x + p[0] * width[ch] / 100 - lean * (p[1] - 100), p[1]) for p in rounded(o)] for o in LETTERS[ch]])
        x += width[ch] + 9
    return out, []


def frame(drawing, pad=2, square=False):
    """The box around a drawing: x, y, width, height."""
    pts = [p for part in drawing for shape in part for outline in shape for p in outline]
    x0, x1 = min(p[0] for p in pts) - pad, max(p[0] for p in pts) + pad
    y0, y1 = min(p[1] for p in pts) - pad, max(p[1] for p in pts) + pad
    if square:
        side, cx, cy = max(x1 - x0, y1 - y0), (x0 + x1) / 2, (y0 + y1) / 2
        x0, x1, y0, y1 = cx - side / 2, cx + side / 2, cy - side / 2, cy + side / 2
    return x0, y0, x1 - x0, y1 - y0


# ---------- as SVG ----------

def thinned(points, slack=.12):
    """The outline without the points it can lose and stay within `slack` of where it was."""
    if len(points) < 3:
        return points
    (x0, y0), (x1, y1) = points[0], points[-1]
    length = math.dist(points[0], points[-1])

    def off(p):
        return abs((x1 - x0) * (p[1] - y0) - (y1 - y0) * (p[0] - x0)) / length if length > 1e-6 else math.dist(p, points[0])
    far = max(range(1, len(points) - 1), key=lambda i: off(points[i]))
    if off(points[far]) <= slack:
        return [points[0], points[-1]]
    return thinned(points[:far + 1], slack)[:-1] + thinned(points[far:], slack)


def path(shapes):
    def n(v):
        return ("%.1f" % v).replace(".0", "").replace("-0", "0" if abs(v) < .05 else "-0")
    return "".join("M" + "L".join(n(x) + " " + n(y) for x, y in thinned(outline)) + "Z" for shape in shapes for outline in shape)


def box(f):
    return "%.0f %.0f %.0f %.0f" % (math.floor(f[0]), math.floor(f[1]), math.ceil(f[2]) + 1, math.ceil(f[3]) + 1)


def symbol(name, drawing):
    """Letters take the fill of the page around them, and the husk its text color."""
    husk = '<path d="%s" fill="currentColor"/>' % path(drawing[1]) if drawing[1] else ""
    return '    <symbol id="%s" viewBox="%s"><path fill-rule="evenodd" d="%s"/>%s</symbol>\n' % (
        name, box(frame(drawing)), path(drawing[0]), husk)


def patch_symbol():
    """The icon with a black edge all round, so it holds on any color."""
    kernels, husk = icon()
    d = path(kernels) + path(husk)
    return ('    <symbol id="patch" viewBox="%s"><path d="%s" stroke="#000" stroke-width="%d" stroke-linejoin="round"/>'
            '<path d="%s" fill="%s"/><path d="%s" fill="#FFF"/></symbol>\n'
            % (box(frame((kernels, husk), pad=EDGE / 2 + 2, square=True)), d, EDGE, path(kernels), GOLD, path(husk)))


def picture(drawing, colour, husk, square=False, pad=2, ground=""):
    f = frame(drawing, pad=pad, square=square)
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="%.0f" height="%.0f" viewBox="%s">%s<path fill-rule="evenodd" fill="%s" d="%s"/>%s</svg>\n'
            % (f[2], f[3], box(f), ground % f if ground else "", colour, path(drawing[0]),
               '<path fill="%s" d="%s"/>' % (husk, path(drawing[1])) if drawing[1] else ""))


# ---------- as PNG ----------

EDGE = 30


def draw(size, drawing, colour, husk, f=None, edge=0):
    """The drawing on a clear ground, drawn large and shrunk. size: (width, height); f: the box to show."""
    f = f or frame(drawing)
    big = max(1, round(1600 / max(size)))
    w, h = size[0] * big, size[1] * big
    k = min(w / f[2], h / f[3])
    ox, oy = (w - f[2] * k) / 2 - f[0] * k, (h - f[3] * k) / 2 - f[1] * k
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    def at(outline):
        return [(x * k + ox, y * k + oy) for x, y in outline]
    if edge:
        d, r = ImageDraw.Draw(img), edge * k / 2
        for part in drawing:
            for shape in part:
                pts = at(shape[0])
                d.polygon(pts, fill=BLACK)
                d.line(pts + pts[:1], fill=BLACK, width=round(r * 2))
                for x, y in pts:
                    d.ellipse([x - r, y - r, x + r, y + r], fill=BLACK)
    for part, c in zip(drawing, (colour, husk)):
        mask = Image.new("L", (w, h), 0)
        md = ImageDraw.Draw(mask)
        for shape in part:
            for i, outline in enumerate(shape):
                md.polygon(at(outline), fill=0 if i else 255)
        img.paste(Image.new("RGBA", (w, h), c), (0, 0), ImageChops.lighter(mask, Image.new("L", (w, h), 0)))
    return img.resize(size, Image.LANCZOS)


def on(ground, size, part, share):
    """A drawing in the middle of a plain ground, filling `share` of it."""
    canvas = Image.new("RGBA", size, ground)
    w, h = round(size[0] * share), round(size[1] * share)
    canvas.alpha_composite(draw((w, h), *part), ((size[0] - w) // 2, (size[1] - h) // 2))
    return canvas.convert("RGB")


def main():
    (PAGES / "logo.svg").write_text(symbol("logo", logo()), encoding="utf-8")
    (PAGES / "logo-merch.svg").write_text(symbol("logo-line", one_line()) + patch_symbol(), encoding="utf-8")

    (PUBLIC / "logo.svg").write_text(picture(logo(), GOLD, WHITE, pad=30, ground='<rect x="%.0f" y="%.0f" width="%.0f" height="%.0f" fill="#000"/>'), encoding="utf-8")
    (PUBLIC / "logo-line.svg").write_text(picture(one_line(), BLACK, BLACK), encoding="utf-8")
    # the browser tab: a heavier husk, which is all but lost at 16 pixels otherwise
    (PUBLIC / "favicon.svg").write_text(picture(icon(32), GOLD, WHITE, square=True, pad=26, ground='<rect x="%.0f" y="%.0f" width="%.0f" height="%.0f" rx="70" fill="#000"/>'), encoding="utf-8")

    small, plain = (icon(32), GOLD, WHITE), (icon(), BLACK, BLACK)
    on(BLACK, (64, 64), small, .86).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])    # for browsers that do not take the SVG one
    on(GOLD, (180, 180), plain, .74).save(PUBLIC / "apple-touch-icon.png")
    # home-screen icons named in site.webmanifest: the ear sits inside the middle circle a phone may crop to
    on(GOLD, (192, 192), plain, .62).save(PUBLIC / "icon-192.png")
    on(GOLD, (512, 512), plain, .62).save(PUBLIC / "icon-512.png")
    patch = icon()
    draw((512, 512), patch, GOLD, WHITE, f=frame(patch, pad=EDGE / 2 + 2, square=True), edge=EDGE).save(PUBLIC / "mark-512.png")      # the game's jackpot
    on(BLACK, (1200, 630), (logo(), GOLD, WHITE), .78).save(PUBLIC / "share.png")        # link previews
    print("wrote the logo to", PAGES, "and", PUBLIC)


if __name__ == "__main__":
    main()
