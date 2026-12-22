"""Draws the night stadium behind the front page (public/stadium.jpg and stadium-small.jpg). Needs numpy and Pillow.

An invented bowl, not a picture of a real one: every seat, yard line and lamp is worked out here, so there is no
photographer to credit and no mark on it but this site's own name. Run it only when the picture should change:
python3 tools/make_stadium.py
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PUBLIC = pathlib.Path(__file__).resolve().parent.parent / "public"
FONT = next(f for f in ("/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf", "/System/Library/Fonts/Supplemental/Impact.ttf")
            if pathlib.Path(f).exists())
PX = 16                                   # texture pixels to a yard
GOLD = (255, 205, 0)


def field_texture():
    """120 by 53 1/3 yards, end zone to end zone, x running the length."""
    w, h = 120 * PX, int(53.33 * PX)
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for i in range(24):
        d.rectangle([i * 5 * PX, 0, (i + 1) * 5 * PX, h], fill=(37, 78, 40) if i % 2 else (48, 94, 48))
    for x0 in (0, 110):
        d.rectangle([x0 * PX, 0, (x0 + 10) * PX, h], fill=(12, 12, 13))
    for y in range(10, 111, 5):
        d.rectangle([y * PX - 2, 0, y * PX + 2, h], fill=(238, 240, 236))
    for y in range(10, 111):
        for v in (1, 20, 32.3, 51.3):
            d.rectangle([y * PX - 1, v * PX, y * PX + 1, (v + .9) * PX], fill=(225, 228, 222))
    d.rectangle([0, 0, w - 1, h - 1], outline=(240, 242, 238), width=12)
    num = ImageFont.truetype(FONT, 5 * PX)
    for i, n in enumerate((10, 20, 30, 40, 50, 40, 30, 20, 10)):
        for v, turn in ((9, 90), (44.3, 270)):
            t = Image.new("L", (8 * PX, 6 * PX))
            ImageDraw.Draw(t).text((4 * PX, 3 * PX), " ".join(str(n)), fill=235, font=num, anchor="mm")
            t = t.rotate(0 if turn == 270 else 180, expand=True)
            im.paste((240, 242, 238), (int((20 + i * 10) * PX - t.width / 2), int(v * PX - t.height / 2)), t)
    name = ImageFont.truetype(FONT, int(10.2 * PX))
    for x0, turn in ((5, 270), (115, 90)):
        t = Image.new("L", (46 * PX, 9 * PX))
        ImageDraw.Draw(t).text((23 * PX, 5.1 * PX), "ROLL  CORN", fill=255, font=name, anchor="mm")
        t = t.rotate(turn, expand=True)
        im.paste(GOLD, (int(x0 * PX - t.width / 2), int(h / 2 - t.height / 2)), t)
    return np.asarray(im, np.float32) / 255


def noise(a, b, k=0):
    v = np.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453
    return (v - np.floor(v)).astype(np.float32)


def render(W, H, cam=(-17.0, 17.5, -30.0), aim=(-11.0, 6.2, 60.0), fov=.92):
    cam, aim = np.array(cam, np.float32), np.array(aim, np.float32)
    f = aim - cam; f /= np.linalg.norm(f)
    r = np.cross([0, 1, 0], f); r /= np.linalg.norm(r)
    u = np.cross(f, r)
    sx, sy = np.meshgrid((np.arange(W) + .5) / W * 2 - 1, 1 - (np.arange(H) + .5) / H * 2)
    sx, sy = (sx * fov).astype(np.float32), (sy * fov * H / W).astype(np.float32)
    dx, dy, dz = (f[i] + sx * r[i] + sy * u[i] for i in range(3))
    n = np.sqrt(dx * dx + dy * dy + dz * dz); dx /= n; dy /= n; dz /= n

    # the bowl: height by how far outside a rounded rectangle a point is; two decks with a fascia between them
    hx, hz, rad = 22.0, 52.0, 18.0
    def out(x, z):
        qx, qz = np.abs(x) - hx, np.abs(z - 60) - hz
        return np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - rad
    def high(d):
        low = 1.6 + d * .5
        return np.where(d < 0, 0, np.where(d < 27, low, np.where(d < 28, 20.5, np.minimum(20.5 + (d - 28) * .72, 44)))).astype(np.float32)

    t = np.full((H, W), 4.0, np.float32); hit = np.zeros((H, W), bool); last = t.copy()
    for _ in range(230):
        x, y, z = cam[0] + dx * t, cam[1] + dy * t, cam[2] + dz * t
        d = out(x, z)
        gap = y - np.where((z < -4) & (d > 0), 0, high(d))     # the near end is open: that is where the camera is
        now = gap <= 0
        hit |= now
        last = np.where(hit, last, t)
        t = np.where(hit, t, t + np.clip(gap * .45, .12, 5))
        if (hit | (t > 420)).all():
            break
    lo, hi = last, t.copy()
    for _ in range(9):
        m = (lo + hi) / 2
        x, y, z = cam[0] + dx * m, cam[1] + dy * m, cam[2] + dz * m
        d = out(x, z)
        inside = y - np.where((z < -4) & (d > 0), 0, high(d)) <= 0
        hi = np.where(inside, m, hi); lo = np.where(inside, lo, m)
    t = hi; x, y, z = cam[0] + dx * t, cam[1] + dy * t, cam[2] + dz * t
    d = out(x, z); hit &= t < 400

    # the sky: the last blue of the evening, low
    up = np.clip(dy * 2.6, 0, 1)[..., None]
    img = (1 - up) * np.array([.075, .095, .15], np.float32) + up * np.array([.008, .011, .022], np.float32)

    tex = field_texture()
    shade = np.clip(1.08 - .5 * np.maximum(sy / fov * -1.6 - .3, 0), .5, 1.1)[..., None]
    ground = hit & (d < 0)
    on = ground & (np.abs(x) < 26.66) & (z > 0) & (z < 120)
    g = np.zeros_like(img)
    g[...] = (.045, .05, .05)
    g[ground & (np.abs(x) < 29) & (z > -2.5) & (z < 122.5)] = (.36, .37, .37)
    g[on] = tex[np.clip(((x[on] + 26.66) * PX).astype(int), 0, tex.shape[0] - 1), np.clip((z[on] * PX).astype(int), 0, tex.shape[1] - 1)] ** 1.7
    g *= (.92 + .16 * noise(np.floor(x * 5), np.floor(z * 5)))[..., None]
    pool = 1.25 - .0065 * np.abs(z - 52) - .006 * np.abs(x)
    img = np.where(ground[..., None], g * pool[..., None] * .95, img)

    # the stands: a person to a seat, sections in black and in gold
    side = np.abs(x) - hx > np.abs(z - 60) - hz
    along = np.where(side, z, x + 400)
    corner = (np.abs(x) > hx) & (np.abs(z - 60) > hz)
    ang = np.arctan2(np.abs(z - 60) - hz, np.abs(x) - hx)
    along = np.where(corner, 900 + ang * 40, along)
    sec = np.floor(along / 11.0); part = along / 11.0 - sec
    row, seat = np.floor(d / .95), np.floor(along / .62)
    a, b, c = noise(row, seat), noise(row, seat, 3), noise(row, seat, 7)
    gold = sec % 2 == 0
    fan = np.where(gold[..., None], np.array([1.0, .69, .02]) * (.30 + .75 * a[..., None]), np.array([.055, .055, .062]) * (.4 + 1.5 * a[..., None]))
    fan = np.where((b < .045)[..., None], np.array([.75, .75, .72]) * (.4 + .5 * a[..., None]), fan)
    # each is a head over a pair of shoulders, so a near seat is a person and a far one a speck
    fr, fs = d / .95 - row, along / .62 - seat
    head = np.clip((.27 - np.hypot(fs - .5 - (a - .5) * .25, (fr - .66) * 1.1)) * 9, 0, 1)
    body = np.clip((.47 - np.abs(fs - .5)) * 9, 0, 1) * np.clip((.52 - fr) * 9, 0, 1)
    skin = np.array([.46, .31, .23]) * (.35 + .8 * c[..., None])
    cap = np.where((noise(row, seat, 11) < .55)[..., None], fan * 1.1, skin)
    fan = cap * head[..., None] + fan * (body * (1 - head))[..., None] * .8 + .012
    fan = np.where((part < .06)[..., None], .05, fan)
    fan = np.where((c > .9984)[..., None], 5.0, fan)                                                           # camera flashes
    fall = np.clip(1.12 - d / 80, .3, 1) * np.clip(1.2 - np.abs(z - 60) / 210, .4, 1)
    seen = fan * fall[..., None] * 1.25
    fascia = (d >= 26.2) & (d < 28.1)
    seen = np.where(fascia[..., None], np.where((np.abs(y - 18.8) < .55)[..., None], np.array([1.5, 1.02, .02]), np.array([.02, .02, .022])), seen)
    seen = np.where(((d >= 0) & (y < 2.1))[..., None], np.array([.035, .035, .038]), seen)                      # the wall round the field
    img = np.where((hit & (d >= 0))[..., None], seen, img)

    air = np.clip((t - 60) / 480, 0, .26)[..., None]
    img = np.where(hit[..., None], img * (1 - air) + air * np.array([.17, .20, .27]), img)

    # the lights, on masts behind the top row
    lamps = np.zeros((H, W, 3), np.float32)
    for lx in (-64, 66):
        for lz in (6, 44, 82, 122):
            for i in range(7):
                for j in range(3):
                    p = np.array([lx, 53 + j * 2.3, lz + (i - 3) * 2.3], np.float32) - cam
                    zc = p @ f
                    if zc < 5:
                        continue
                    qx, qy = (p @ r / zc / fov + 1) / 2 * W, (1 - (p @ u / zc) / (fov * H / W)) / 2 * H
                    s = max(1.0, W / fov / zc * .33)
                    x0, x1, y0, y1 = int(qx - s), int(qx + s + 1), int(qy - s), int(qy + s + 1)
                    if x1 > 0 and x0 < W and y1 > 0 and y0 < H:
                        lamps[max(y0, 0):max(y1, 0), max(x0, 0):max(x1, 0)] = (5.5, 5.6, 5.9)
    def blur(a, s):                       # a wide blur, done small
        k = max(1, int(s / 3)); g = np.exp(-.5 * (np.arange(-12, 13) / (s / k)) ** 2); g = (g / g.sum()).astype(np.float32)
        def one(ch):
            q = np.asarray(Image.fromarray(ch).resize((max(1, W // k), max(1, H // k)), Image.BOX))
            for _ in range(2):
                q = np.stack([np.convolve(np.pad(row, 12), g, "valid") for row in q]).T
            return np.asarray(Image.fromarray(q.astype(np.float32)).resize((W, H), Image.BICUBIC))
        return np.stack([one(np.ascontiguousarray(a[..., i], np.float32)) for i in range(3)], -1)
    img = img + lamps + blur(lamps, W * .002) * .6 + blur(lamps, W * .012) * .45 + blur(lamps, W * .06) * 1.5
    img += blur(np.clip(img - .75, 0, 3), W * .006) * .22

    img = 1 - np.exp(-img * shade * 1.45)
    img = np.clip(img, 0, 1) ** (1 / 1.75)
    img = np.clip((img - .055) * 1.12, 0, 1)
    rng = np.random.default_rng(3)
    img += rng.normal(0, .012, (H, W, 1))
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))


if __name__ == "__main__":
    quick = "--quick" in sys.argv
    big = render(1400, 700) if quick else render(4000, 2000)
    big.resize((1000, 500) if quick else (2000, 1000), Image.LANCZOS).save(PUBLIC / "stadium.jpg", quality=80, optimize=True, progressive=True)
    if not quick:
        big.crop((900, 0, 2900, 2000)).resize((900, 900), Image.LANCZOS).save(PUBLIC / "stadium-small.jpg", quality=76, optimize=True, progressive=True)
