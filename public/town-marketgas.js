// The rest of Market Street, measured from street photographs of the summer of 2026 and set down at its true widths: the gas station on the corner of
// Dubuque with its store and the canopy over its pumps, the half-timbered building beside the old stone house, and the low apartment block with the
// round awning. Each front runs from u = 0 to u = w and o = 0 is the building line; the canopy is built straight and turned where it is set out.
// The store's name is in plain lettering of ours; what stands on the pumps are plain words, and no house carries a number.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }

  // ---------- shared parts
  // Pieces that stand out from a wall get light points of their own: a point shared with the wall behind would lie inside the piece, in the dark. n: 1, 2, 3 .. for each layer
  function apart(k, n, fn) { k.fine(2.6 + n * 0.01, fn); }
  // One small painted sheet for a model, cut up and laid down many times. draw(c, FACE) paints it, w by h pixels; the function it gives back lays the piece
  // [x, y, w, h] on four corners. o: { power, cut: true if it is see-through, c: about what color it is }
  function sheet(k, w, h, draw) {
    var S = T.sheet, kinds = {}, r; k.sign({ cut: true, u: 0, y: 0, w: w, h: h, res: 1, plane: function () { return [0, 0, 0]; }, color: "#888888", draw: function (c, a, b, FACE) { draw(c, FACE); } }); r = S.jobs[S.jobs.length - 1].r;
    return function (a, b, c, d, p, o) {
      o = o || {}; var key = [o.power || 0, o.cut ? 1 : 0, o.c || ""].join(), m = kinds[key], al, z = o.inset === undefined ? 0.4 : o.inset, x0 = (r.x + p[0] + z) / S.w, x1 = (r.x + p[0] + p[2] - z) / S.w, y0 = (r.y + p[1] + z) / S.h, y1 = (r.y + p[1] + p[3] - z) / S.h;
      if (!m) { al = T.hex(o.c || "#8a7a66"); m = kinds[key] = { id: o.cut ? 11 : 10, c: [1, 1, 1], a: 0, b: 0, d: 0, e: o.power || 0, alb: al, emit: o.power ? al.map(function (v) { return v * o.power; }) : null, thin: !!o.cut }; }
      k.face(a, b, c, d, m, { uv: [[x0, y1], [x1, y1], [x1, y0], [x0, y0]], blend: !!o.cut, cell: 50 });
    };
  }
  function flat(put, u0, u1, y0, y1, o, p, q) { put([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], p, q); }
  // Ground that rises and falls: us and os are the lines of its grid, f(u, o) how high it lies
  function land(k, us, os, f, m, cell) { for (var i = 0; i < us.length - 1; i++) for (var j = 0; j < os.length - 1; j++) { var a = us[i], b = us[i + 1], c = os[j], d = os[j + 1]; k.face([a, f(a, d), d], [b, f(b, d), d], [b, f(b, c), c], [a, f(a, c), c], m, { cell: cell || 6 }); } }
  // A plant of broad leaves that arch out of one spot, each leaf two flat pieces: hostas along a wall
  function hosta(k, u, y, o, r, m, seed) {
    var q = T.random(seed || 3), n = Math.round(11 + r * 5); k.group(function () { each(n, function (i) {
      var g = i / n * 6.2832 + q() * 0.7, ring = i % 3 ? 1 : 0.62, l = r * ring * (0.82 + 0.36 * q()), up = (ring < 1 ? 0.75 : 0.5) + 0.2 * q(), c = Math.cos(g), s = Math.sin(g), w = 0.17 * r + 0.12, a = [u + c * l * 0.55, y + l * up, o + s * l * 0.55], b = [u + c * l, y + l * up * (0.42 + 0.25 * q()), o + s * l], e = m[Math.floor(q() * m.length)], px = -s * w, pz = c * w;
      k.face([u - px * 0.3, y + 0.05, o - pz * 0.3], [u + px * 0.3, y + 0.05, o + pz * 0.3], [a[0] + px, a[1], a[2] + pz], [a[0] - px, a[1], a[2] - pz], e); k.face([a[0] - px, a[1], a[2] - pz], [a[0] + px, a[1], a[2] + pz], [b[0] + px * 0.2, b[1], b[2] + pz * 0.2], [b[0] - px * 0.2, b[1], b[2] - pz * 0.2], e);
    }); });
  }
  // A weathered flat roof as a high kick sees it: lapped sheets, blotches where water stood and dried, patches. ink: [seam, blotch, patch], colors as "r,g,b,a"
  function roofing(k, u0, u1, o0, o1, y, q) {
    var w = u1 - u0, d = o1 - o0, I = q.ink; k.face([u0, y, o1], [u1, y, o1], [u1, y, o0], [u0, y, o0], q.m, { cell: q.cell || 7 });
    k.sign({ cut: true, u: 0, y: 0, w: w, h: d, res: q.res || 4, cell: q.cell || 9, color: "#000000", plane: function (a, b) { return [u0 + a, y + 0.02, o1 - d + b]; }, draw: function (c, W, H) {
      var s = W / w, r = T.random(q.seed || 5), i, v; function blot(x, z, f, ink) { var e = ink.split(","), g; each(7, function (n) { var a = n ? r() * 6.283 : 0, t = n ? f * (0.35 + 0.55 * r()) : 0, h = f * (n ? 0.35 + 0.5 * r() : 0.8), X = x + Math.cos(a) * t * 1.5, Y = z + Math.sin(a) * t * 0.7; g = c.createRadialGradient(X, Y, 0, X, Y, h); g.addColorStop(0, "rgba(" + e[0] + "," + e[1] + "," + e[2] + "," + e[3] * 0.5 + ")"); g.addColorStop(0.6, "rgba(" + e[0] + "," + e[1] + "," + e[2] + "," + e[3] * 0.32 + ")"); g.addColorStop(1, "rgba(" + e[0] + "," + e[1] + "," + e[2] + ",0)"); c.fillStyle = g; c.fillRect(X - h, Y - h, 2 * h, 2 * h); }); }
      for (i = 0; i < (q.pools || 9); i++) blot(r() * W, r() * H, (1.6 + 3.4 * r()) * s, I[1]); c.fillStyle = "rgba(" + I[0] + ")"; for (i = 1; i < d / (q.lap || 6); i++) { v = i * (q.lap || 6) * s; c.fillRect(0, v, W, 1); }
      for (i = 0; i < (q.patches === undefined ? 3 : q.patches); i++) { c.fillStyle = "rgba(" + I[2] + ")"; c.fillRect(r() * (W - 4 * s), r() * (H - 3 * s), (1 + 3 * r()) * s, (0.8 + 1.2 * r()) * s); } if (q.more) q.more(c, s, W, H, blot);
    } });
  }
  // What hangs behind an unlit pane, painted once for a model: gray fly net, closed blinds, a curtain. The function lays [kind, share of the height it covers]
  var HANG = { net: [0, 0, 24, 24], slats: [28, 0, 40, 96], cloth: [72, 0, 48, 24] };
  function hangings(k) { return sheet(k, 124, 98, function (c) {
    var x, y, g; c.fillStyle = "rgba(20,24,28,.46)"; c.fillRect(0, 0, 24, 24); c.fillStyle = "rgba(150,160,166,.10)"; for (x = 0; x < 24; x += 2) c.fillRect(x, 0, 1, 24);
    for (y = 0; y < 96; y += 4) { g = 118 + 9 * Math.sin(y * 0.31) + 5 * Math.sin(y * 1.7); c.fillStyle = "rgb(" + [g, g + 5, g + 6].map(Math.round) + ")"; c.fillRect(28, y, 40, 3); c.fillStyle = "rgb(" + [g + 16, g + 21, g + 22].map(Math.round) + ")"; c.fillRect(28, y, 40, 1); c.fillStyle = "rgb(52,57,60)"; c.fillRect(28, y + 3, 40, 1); } c.fillStyle = "rgba(214,218,216,.55)"; c.fillRect(35, 0, 1, 96); c.fillRect(60, 0, 1, 96);
    for (x = 0; x < 48; x++) { g = 96 + 26 * Math.sin(x * 0.62) + 10 * Math.sin(x * 1.37 + 1); c.fillStyle = "rgb(" + [g + 8, g + 3, g - 8].map(Math.round) + ")"; c.fillRect(72 + x, 0, 1, 24); }
  }); }
  // A pipe through a roof: a plain one, or a wider one under a cone against the rain
  function stack(k, u, o, y0, h, r, m, cap) { k.fine(4.2, function () { k.group(function () { if (!cap) return k.rod([u, y0, o], [u, y0 + h, o], r, m, { n: 5 }); k.rod([u, y0, o], [u, y0 + h, o], r, m, { n: 6, caps: false }); k.lathe([[r * 1.9, y0 + h - 0.02], [r * 1.9, y0 + h + 0.12], [0.02, y0 + h + 0.42]], u, o, m, { n: 6 }); }); }); }
  // Lettering that fills a box exactly, drawn in one of the kit's faces. letters(k, { t, u: [from, to], y: [from, to], o, color, power, font, weight, res })
  function ink(t, color, q) { return function (c, w, h, F) { c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = (q.weight || 700) + " 100px " + (F[q.font] || F.plain); var m = c.measureText(t), l = m.actualBoundingBoxLeft || 0, r = m.actualBoundingBoxRight || m.width, a = m.actualBoundingBoxAscent || 72, d = m.actualBoundingBoxDescent || 0; c.save(); c.translate(1, 1); c.scale((w - 2) / Math.max(1, l + r), (h - 2) / Math.max(1, a + d)); c.fillStyle = color; c.fillText(t, l, a); c.restore(); }; }
  function letters(k, q) { k.sign({ cut: true, u: q.u[0], y: q.y[0], w: q.u[1] - q.u[0], h: q.y[1] - q.y[0], o: q.o || 0, res: q.res || 30, color: q.color, power: q.power || 0, halo: 0, draw: ink(q.t, q.color, q) }); }

  // ---------- 411 E Market: a low block of flats of the seventies, three floors with the lowest half sunk. Posts and a band with flat arches stand in one
  // plane; between them the walls lie back a foot and a half, cream boards with sliding windows or brown brick by turns, and in the middle a strip of
  // black brick with the door, six steps up under a black barrel awning
  T.model("round-awning-apartments", { w: 75, h: 26, d: 43, cell: 3 }, function (k) {
    k.plot = [-24, 99, -44, 60];      // the floodlights on the left side light the drive
    var W = 75, D = 43, G = 1.6, SP = 22.05 + G, RI = 0.55, YT = 23.4 + G, YB = YT + 0.53, YG = YB + 0.5, i;
    var side = M.boards("#c6cabc", { h: 1.0, up: true, wear: 0.14 }), trim = M.paint("#c9cdc1", { rough: 0.6, grime: 0.34 }), dim = M.paint("#8d8a78", { rough: 0.8, grime: 0.4 }), line = M.paint("#6f7268", { rough: 0.9 }), gut = M.metal("#8f9494", { rough: 0.5 });
    var black = M.brick("#40464f", { h: 0.24, mortar: 0.85, vary: 0.3 }), brown = M.brick("#7d6352", { h: 0.24, mortar: 0.5, vary: 0.15 }), conc = M.paint("#7d7a72", { rough: 0.95, grime: 0.6 }), alu = M.paint("#c3c7c2", { rough: 0.42, grime: 0.2 }), iron = M.paint("#141516", { rough: 0.45 });
    var hang = hangings(k);
    // A sliding window in its thin trim. cut: where the leaves part, as shares of the width; the outer leaves carry a gray net against flies
    function slider(u, y, w, h, o, cut, q) {
      k.window({ u: u, y: y, w: w, h: h, kind: "fixed", lit: q.lit || 0, hue: q.hue === undefined ? 0.4 : q.hue, blind: q.blind || 0, frame: alu, fw: 0.2, sill: false, deep: 0.10 }, o); (q.hang || []).forEach(function (g) { flat(hang, u + w * g[1] + 0.1, u + w * g[2] - 0.1, y + h * g[3], y + h - 0.1, o - 0.185 + 0.01 * (g[1] > 0), HANG[g[0]], { c: g[0] === "slats" ? "#767b7d" : "#645f55" }); });
      k.group(function () { cut.forEach(function (c) { k.box(u + w * c - 0.12, u + w * c + 0.12, y + 0.2, y + h - 0.2, o - 0.2, o + 0.05, alu, { skip: "top bottom" }); }); var t = 0.13, z = o + 0.07; k.box(u - t, u + w + t, y + h, y + h + t, o, z, dim); k.box(u - t, u + w + t, y - t, y, o, z, dim); k.box(u - t, u, y, y + h, o, z, dim, { skip: "top bottom" }); k.box(u + w, u + w + t, y, y + h, o, z, dim, { skip: "top bottom" }); });
      flat(hang, u + 0.2, u + w * cut[0] - 0.12, y + 0.2, y + h - 0.2, o - 0.12, HANG.net, { cut: true, c: "#23282c" }); if (cut[1]) flat(hang, u + w * cut[1] + 0.12, u + w - 0.2, y + 0.2, y + h - 0.2, o - 0.12, HANG.net, { cut: true, c: "#23282c" });
    }
    var FL = [0.58 + G, 8.98 + G, 18.0 + G], HW = 4.02, L1 = 20.6 + G, L2 = 10.38 + G;
    // One whole side: posts [[from, to], ..] and between them the bays [{ m, foot, w: [window from, to, cuts], q: one entry for each floor }]. r: how far the bays lie back
    function facade(posts, bays, r, low, far) {
      bays.forEach(function (b, n) {
        var u0 = posts[n][1], u1 = posts[n + 1][0], NA = far ? 4 : 8, A = k.bow(u0, u1, SP, RI * Math.min(1.25, (u1 - u0) / 9.6), NA), holes = [], j; if (b.w) FL.forEach(function (y) { holes.push({ u: b.w[0], y: y, w: b.w[1] - b.w[0], h: HW, deep: 0.1 }); }); if (b.holes) holes = holes.concat(b.holes);
        k.wall({ u: [u0, u1], y: [b.foot === undefined ? low : b.foot, SP + 0.86], o: -r, m: b.m, holes: holes, cell: far || 3 }); if (b.band) apart(k, 3, function () { k.box(u0, u1, low, b.foot + 0.02, -r, -r + 0.06, b.band, { skip: "left right bottom", cell: 6 }); });
        k.face([u0, low, 0], [u0, low, -r], [u0, SP, -r], [u0, SP, 0], trim, { cell: 5 }); k.face([u1, low, -r], [u1, low, 0], [u1, SP, 0], [u1, SP, -r], trim, { cell: 5 });
        apart(k, 1, function () { k.group(function () { for (j = 0; j < NA; j++) { var a = A[j], c = A[j + 1]; k.face([a[0], a[1], 0], [c[0], c[1], 0], [c[0], YT, 0], [a[0], YT, 0], side, { cell: 9 }); k.face([a[0], a[1], -r], [c[0], c[1], -r], [c[0], c[1], 0], [a[0], a[1], 0], trim, { cell: 9 }); } }); });
        if (b.w) { FL.forEach(function (y, f) { slider(b.w[0], y, b.w[1] - b.w[0], HW, -r, b.w[2], b.q[f]); }); if (!far) k.group(function () { [L1, L2].forEach(function (y) { k.box(u0, b.w[0] - 0.13, y, y + 0.05, -r, -r + 0.035, dim, { skip: "left right" }); k.box(b.w[1] + 0.13, u1, y, y + 0.05, -r, -r + 0.035, dim, { skip: "left right" }); }); }); }
      });
      posts.forEach(function (p) { var c = (p[0] + p[1]) / 2, g = 0.045; apart(k, 1, function () { k.face([p[0], SP, 0], [p[1], SP, 0], [p[1], YT, 0], [p[0], YT, 0], side, { cell: 9 }); });
        apart(k, 2, function () { k.face([p[0], low, 0], [p[1], low, 0], [p[1], SP, 0], [p[0], SP, 0], trim, { cell: 5 }); }); if (!far) apart(k, 7, function () { k.box(c - 0.03, p[1] - 0.09, low, SP, 0, g, trim, { skip: "top bottom", cell: 7 }); });
        if (!far) k.group(function () { k.box(p[0], p[1], low - 0.3, low + 0.42, -0.02, 0.05, conc, { skip: "bottom" }); [L1, L2].forEach(function (y) { k.box(p[0] - 0.02, p[1] + 0.02, y, y + 0.07, 0, 0.05, trim); k.box(p[0] - 0.02, p[1] + 0.02, y - 0.05, y, 0, 0.02, line, { skip: "top bottom left right" }); }); }); });
    }
    // The board and the gutter that run round the roof; a dark line under each
    function eaves(L, a, b, g) {
      apart(k, 4, function () { k.box(-a, L + b, YT + 0.05, YB, 0, 0.12, trim, { skip: "top", cell: g || 6 }); k.box(-a, L + b, YT, YT + 0.05, 0, 0.05, line, { skip: "top", cell: 15 }); });
      apart(k, 5, function () { k.extrude([[0.12, YB], [0.38, YB], [0.42, YB + 0.18], [0.54, YB + 0.40], [0.54, YG], [0.44, YG], [0.02, YG - 0.02]], "u", -a * 4.5, L + b * 4.5, gut, { open: [5], cell: g || 7 }); });
    }
    var two = [0.5], three = [0.23, 0.765], S = [];
    var FP = [[0, 1.35], [10.8, 11.6], [21.15, 21.95], [31.8, 32.65], [42.35, 43.2], [53.05, 53.85], [63.4, 64.2], [73.65, 75]], ft = G + 0.53;
    var on = { a: { lit: 0.62, hue: 0.30, blind: 1 }, b: { lit: 0.46, hue: 0.44, blind: 3 }, tv: { lit: 0.34, hue: 0.82, blind: 1 }, low: { lit: 0.30, hue: 0.36, blind: 3 }, o0: { hang: [["slats", 0, 1, 0]] }, o1: {}, o2: { hang: [["cloth", 0, 0.34, 0], ["cloth", 0.72, 1, 0]] }, o3: { hang: [["slats", 0, 1, 0.42]] }, o4: { hang: [["slats", 0.24, 0.76, 0]] } };
    facade(FP, [
      { m: side, foot: ft, band: black, w: [3.05, 7.85, two], q: [on.o1, on.b, on.o3] }, { m: brown }, { m: side, foot: ft, band: black, w: [22.83, 30.76, three], q: [on.o2, on.o1, on.tv] },
      { m: black, holes: [{ u: 34.25, y: G + 1.3, w: 6.5, h: 7.5, deep: 0.5, m: black }] },
      { m: side, foot: ft, band: black, w: [44.24, 52.17, three], q: [on.low, on.o4, on.o1] }, { m: brown }, { m: side, foot: ft, band: black, w: [67.15, 71.95, two], q: [on.o0, on.a, on.o1] }], 1.5, G - 0.25);
    eaves(W, 0.1, 0.1);
    // the wall beside the drive: brick, one cream bay with a window on each floor, brick; it stands on a gray footing
    k.side("left", function (L) {
      facade([[0, 1.35], [14.4, 15.2], [27.8, 28.6], [41.65, 43]], [{ m: brown, foot: 1.0 }, { m: side, foot: G + 0.36, w: [19.1, 23.9, two], q: [on.o0, on.o1, on.o2] }, { m: brown, foot: 1.0 }], 0.35, 1.0); eaves(L, 0.1, 0);
      apart(k, 6, function () { k.box(15.2, 27.8, 1.0, G + 0.38, -0.35, -0.28, brown, { skip: "left right bottom", cell: 6 }); k.box(0, L, 0, 1.0, -0.5, 0.03, conc, { skip: "bottom", cell: 5 }); });
      // rainwater pipes the color of the brick, with a bend at the head and a foot that kicks out
      var rust = M.paint("#5c3c33", { rough: 0.55 }); [13.9, 29.1].forEach(function (u, n) { var d = n ? 1 : -1; k.group(function () { k.box(u - 0.2, u + 0.2, 1.3, SP - 1.1, -0.35, -0.02, rust, { skip: "top", cell: 9 }); var a = [u, SP - 1.1], b = [u + d * 0.1, YB + 0.05]; k.face([a[0] - 0.2, a[1], -0.02], [a[0] + 0.2, a[1], -0.02], [b[0] + 0.2, b[1], 0.4], [b[0] - 0.2, b[1], 0.4], rust); [-0.2, 0.2].forEach(function (e) { var q = [[a[0] + e, a[1], -0.35], [a[0] + e, a[1], -0.02], [b[0] + e, b[1], 0.4], [b[0] + e, b[1], 0.08]]; if (e > 0) q.reverse(); k.face(q[0], q[1], q[2], q[3], rust); }); k.face([u - 0.2, 0.9, 0.75], [u + 0.2, 0.9, 0.75], [u + 0.2, 1.3, -0.02], [u - 0.2, 1.3, -0.02], rust); [6, 12, 18].forEach(function (y) { k.box(u - 0.27, u + 0.27, y, y + 0.13, -0.35, 0.0, rust); }); }); });
      // two floodlights over the parking places, the white boxes of the alarm and the meters
      [[12.4, -1], [30.7, 1]].forEach(function (p) { var u = p[0], y = 21.1 + G; k.group(function () { k.box(u - 0.14, u + 0.14, y - 0.1, y + 0.5, -0.35, -0.1, iron); k.at({ at: [u, y, 0.15], lean: 34 }, function () { k.box(-0.52, 0.52, -0.16, 0.2, -0.3, 0.5, iron, { all: true }); k.face([-0.44, -0.17, -0.2], [0.44, -0.17, -0.2], [0.44, -0.17, 0.42], [-0.44, -0.17, 0.42], M.light("#ffe9c8", 2.4)); }); }); k.light(u, y - 1.0, 3.6, "#ffe2b8", 0.62, { down: true, r: 0.7 }); k.halo(u, y - 0.25, 0.6, 1.5, "#ffe6c0", 0.16); });
      k.group(function () { k.box(3.4, 3.8, 20.6 + G, 21.6 + G, -0.35, 0.0, M.paint("#d8d8d2", { rough: 0.5 })); k.box(3.52, 3.68, 21.0 + G, 21.16 + G, 0, 0.04, iron); k.box(36.2, 37.1, 5.4, 7.6, -0.35, 0.05, M.paint("#cfd0ca", { rough: 0.5 })); k.box(36.4, 36.9, 5.0, 5.4, -0.35, -0.1, alu); k.rod([36.65, 1.0, -0.22], [36.65, 5.0, -0.22], 0.07, alu, { n: 5 }); });
    });
    // small hoods where the kitchens blow out, painted like the brick, and the agent's strip of a sign
    var hood = M.paint("#84715f", { rough: 0.7 }); k.sign({ u: 14.58, y: 7.55 + G, w: 3.2, h: 0.62, o: -1.45, text: "APARTMENTS", color: "#2f3a24", back: "#c3bd6e", font: "plain", weight: 700, space: 0.04, res: 30 });
    k.group(function () { [[14.4, 6.5], [16.9, 6.6], [14.4, 15.6], [16.9, 15.7], [57.2, 15.7], [59.7, 15.6], [57.2, 6.6]].forEach(function (p, n) { var w = n % 2 ? 1.12 : 0.66, h = 0.36, z = -1.5; k.extrude([[z, p[1]], [z + 0.34, p[1] - 0.02], [z + 0.34, p[1] + 0.1], [z, p[1] + h]], "u", p[0], p[0] + w, hood, {}); }); });
    k.side("right", function () { facade([[0, 1.35], [14.4, 15.2], [27.8, 28.6], [41.65, 43]], [{ m: brown }, { m: side, w: [19.1, 23.9, two], q: [on.o0, on.o2, on.o0] }, { m: brown }], 0.35, 0, 9); eaves(D, 0, 0.1, 15); });
    k.side("back", function () { k.wall({ u: [0, W], y: [0, YT], m: brown, cell: 12, windows: k.rows(6, [8, 67], [FL[1], FL[2]], 4.6, 3.8, { kind: "case", frame: alu, sill: false, lit: 0 }) }); eaves(W, 0.1, 0.1, 15); });

    // ---- the door: a leaf with two narrow lights and two panels, a light beside it on each hand, everything painted black
    var door = M.paint("#1d2224", { rough: 0.5, grime: 0.25 }), Y = G + 1.3, z = -2.0;
    k.group(function () { k.fine(2.71, function () {
      k.box(34.25, 40.75, Y + 6.95, Y + 7.5, z - 0.1, z + 0.16, door, { skip: "left right top" }); [[34.25, 34.42], [35.42, 35.68], [39.32, 39.58], [40.58, 40.75]].forEach(function (p) { k.box(p[0], p[1], Y, Y + 6.95, z - 0.1, z + 0.16, door, { skip: "top bottom" }); });
      // [from, to, light from, to]: two side pieces and the leaf; each is a board with holes for its lights
      k.wall({ u: [34.42, 35.42], y: [Y, Y + 6.95], o: z, m: door, holes: [{ u: 34.67, y: Y + 3.55, w: 0.6, h: 2.95, deep: 0.07 }] }); k.wall({ u: [39.58, 40.58], y: [Y, Y + 6.95], o: z, m: door, holes: [{ u: 39.75, y: Y + 3.55, w: 0.6, h: 2.95, deep: 0.07 }] }); k.wall({ u: [35.68, 39.32], y: [Y, Y + 6.95], o: z + 0.03, m: door, holes: [{ u: 36.52, y: Y + 3.55, w: 0.66, h: 3.05, deep: 0.08, arch: 0.18 }, { u: 37.8, y: Y + 3.55, w: 0.66, h: 3.05, deep: 0.08, arch: 0.18 }] });
      [[36.3, 37.3], [37.66, 38.66], [34.6, 35.24], [39.76, 40.4]].forEach(function (p) { k.box(p[0], p[1], Y + 0.75, Y + 3.0, z, z + 0.075, door, { skip: "bottom" }); });
    }); k.ball([36.0, Y + 3.0, z + 0.22], 0.13, M.bronze("#b9a676", { rough: 0.25 }), { n: 6 }); k.box(35.9, 36.1, Y + 3.45, Y + 3.7, z, z + 0.1, M.bronze("#b9a676", { rough: 0.25 })); [[34.42, 35.42], [35.68, 39.32], [39.58, 40.58]].forEach(function (p) { k.box(p[0], p[1], Y, Y + 0.13, z, z + 0.14, M.metal("#a7aaa6", { rough: 0.35 })); }); });
    [[34.67, 35.27], [36.52, 37.18], [37.8, 38.46], [39.75, 40.35]].forEach(function (p) { k.window({ u: p[0] - 0.1, y: Y + 3.45, w: p[1] - p[0] + 0.2, h: 3.25, kind: "fixed", lit: 0.95, hue: 0.33, blind: 0, frame: door, fw: 0.02, sill: false, deep: 0.02 }, z - 0.06); });
    // a square lamp on the brick at each side of it
    [33.5, 41.5].forEach(function (u) { k.group(function () { k.box(u - 0.2, u + 0.2, 7.9, 8.45, -1.5, -1.36, iron); k.box(u - 0.15, u + 0.15, 7.96, 8.38, -1.36, -1.18, M.light("#ffdcae", 1.7)); }); k.light(u, 8.1, -0.8, "#ffd29a", 0.11, { r: 0.3 }); k.halo(u, 8.15, -1.0, 0.9, "#ffd9a8", 0.15); });
    // ---- landing, two steps, a pad, four more steps. The treads are pale with wear, the risers dark
    var tread = M.paint("#a2977f", { rough: 0.95, grime: 0.55 }), rise = M.paint("#5e5747", { rough: 0.95, grime: 0.8 }), P = G + 0.1, a = 33.05, b = 41.95, st = [[Y, -1.7, 4.2], [(Y + P) / 2, 4.2, 5.3], [P, 5.3, 11.5], [P * 0.75, 11.5, 12.6], [P * 0.5, 12.6, 13.7], [P * 0.25, 13.7, 14.8]];
    st.forEach(function (s, n) { var lo = n < 5 ? st[n + 1][0] : 0, e = n === 5 ? 0.25 : 0; k.fine(2.9 + 0.01 * (n % 2), function () { k.box(a - e, b + e, s[0] - 0.02, s[0], s[1], s[2] + 0.05, tread, { skip: "bottom", cell: 4 }); }); k.fine(3.1, function () { k.box(a - e, b + e, lo, s[0] - 0.02, s[1], s[2], rise, { skip: "top bottom left right", cell: 4 }); k.face([a - e, 0, s[1]], [a - e, 0, s[2]], [a - e, s[0] - 0.02, s[2]], [a - e, s[0] - 0.02, s[1]], rise, { cell: 6 }); k.face([b + e, 0, s[2]], [b + e, 0, s[1]], [b + e, s[0] - 0.02, s[1]], [b + e, s[0] - 0.02, s[2]], rise, { cell: 6 }); }); });
    k.group(function () { k.box(35.5, 39.5, Y, Y + 0.05, -1.5, 0.7, M.paint("#23231f", { rough: 1 }), { skip: "bottom" }); });
    // the rails: bars between two rods, down with the steps, the last end curled
    [a + 0.12, b - 0.12].forEach(function (u) {
      var pts = [[-1.45, Y], [4.0, Y], [5.55, P], [11.3, P], [14.5, P * 0.25]], h = 2.5; function at(o) { for (var j = 0; j < 4; j++) if (o <= pts[j + 1][0] || j === 3) return mix(pts[j][1], pts[j + 1][1], (o - pts[j][0]) / (pts[j + 1][0] - pts[j][0])); }
      k.group(function () { for (i = 0; i < 4; i++) { [h, 0.35].forEach(function (y) { var p = pts[i], q = pts[i + 1], t = y > 1 ? 0.06 : 0.04; k.rod([u, p[1] + y, p[0]], [u, q[1] + y, q[0]], t, iron, { n: 4, long: 7 }); }); } for (var o = -1.1; o < 14.4; o += 0.44) k.box(u - 0.028, u + 0.028, at(o) + 0.35, at(o) + h, o - 0.028, o + 0.028, iron, { skip: "top bottom right" }); [4.0, 5.55, 11.3, 14.5].forEach(function (o) { k.box(u - 0.07, u + 0.07, at(o), at(o) + h + 0.06, o - 0.07, o + 0.07, iron, { skip: "bottom", all: true }); });
        k.tube([[u, at(14.5) + h, 14.5], [u, at(14.5) + h - 0.2, 14.86], [u, at(14.5) + h - 0.55, 14.95], [u, at(14.5) + h - 0.66, 14.74], [u, at(14.5) + h - 0.5, 14.62]], 0.055, iron, { n: 4 }); });
    });
    // ---- the awning: black cloth over five hoops, a little slack between them, closed in front, a skirt at the sides, two posts
    var cloth = M.cloth("#15171a", { through: 0.05 }), u0 = 32.8, u1 = 42.2, ay = G + 9.2, ar = 2.0, o0 = -1.5, o1 = 9.6, sk = 0.55, B = k.bow(u0, u1, ay, ar, 12), cc = [(u0 + u1) / 2, 0], RR = (4.7 * 4.7 + ar * ar) / (2 * ar); cc[1] = ay + ar - RR;
    function on2(j, o, s) { var p = B[j], l = Math.hypot(p[0] - cc[0], p[1] - cc[1]); return [p[0] - (p[0] - cc[0]) / l * s, p[1] - (p[1] - cc[1]) / l * s, o]; }
    each(4, function (n) { var z0 = mix(o0, o1, n / 4), z1 = mix(o0, o1, (n + 1) / 4), zm = (z0 + z1) / 2; each(12, function (j) { [[z0, zm, 0, 0.07], [zm, z1, 0.07, 0]].forEach(function (s) { k.face(on2(j, s[1], s[3]), on2(j + 1, s[1], s[3]), on2(j + 1, s[0], s[2]), on2(j, s[0], s[2]), cloth, { cell: 5 }); }); }); });
    each(6, function (j) { k.face(on2(j * 2 + 2, o1 - 0.05, 0.12), on2(j * 2, o1 - 0.05, 0.12), on2(j * 2, o0, 0.12), on2(j * 2 + 2, o0, 0.12), cloth, { cell: 6 }); });
    apart(k, 8, function () { each(12, function (j) { k.face([B[j][0], ay - sk, o1], [B[j + 1][0], ay - sk, o1], [B[j + 1][0], B[j + 1][1], o1], [B[j][0], B[j][1], o1], cloth); }); k.face([u1, ay - sk, o1 - 0.05], [u0, ay - sk, o1 - 0.05], [u0, ay + 0.6, o1 - 0.05], [u1, ay + 0.6, o1 - 0.05], cloth); k.face([u0, ay - sk, o0], [u0, ay - sk, o1], [u0, ay, o1], [u0, ay, o0], cloth, { cell: 4 }); k.face([u1, ay - sk, o1], [u1, ay - sk, o0], [u1, ay, o0], [u1, ay, o1], cloth, { cell: 4 }); });
    k.group(function () { var seam = M.paint("#2b2e31", { rough: 0.5 }); [0, 1, 2, 3, 4].forEach(function (n) { var z = mix(o0 + 0.05, o1 - 0.02, n / 4); k.tube(B.map(function (p, j) { return on2(j, z, -0.012); }), n === 4 ? 0.05 : 0.028, seam, { n: 3, caps: false }); }); k.rod([u0, ay - sk, o1], [u1, ay - sk, o1], 0.035, seam, { n: 3 }); k.rod([u0, ay - sk, o0], [u0, ay - sk, o1], 0.03, seam, { n: 3 });
      [2.2, 5.9].forEach(function (z) { k.rod([u0, ay - 0.15, z], [u1, ay - 0.15, z], 0.05, iron, { n: 4 }); }); [[u0 + 0.12], [u1 - 0.12]].forEach(function (p) { k.box(p[0] - 0.11, p[0] + 0.11, P, ay, 9.3, 9.52, iron, { all: true, skip: "top bottom" }); k.box(p[0] - 0.24, p[0] + 0.24, P, P + 0.06, 9.17, 9.65, iron, { all: true, skip: "bottom" }); }); });

    // ---- the ground: a bed of red bark at the wall, then the lawn that falls to the walk. It thins out at the drive on the left
    function rate(u) { return Math.min(1, Math.max(0, u / 1.9)) * Math.min(1, Math.max(0.15, (W - u) / 1.6)); } function up(u, o) { var t = Math.min(1, Math.max(0, (o - 2.4) / 11.2)); return (G * (1 - t * t * (3 - 2 * t) * 0.55 - 0.45 * t) + 0.02) * rate(u); }
    var bark = M.grass("#543629", {}), turf = M.grass("#444f29", { leaves: 0.09 }), U1 = [0, 0.9, 1.9, 9.5, 17, 25, a], U2 = [b, 49, 57, 65, 73.4, 75]; [U1, U2].forEach(function (U) { land(k, U, [-1.5, 0.3, 2.6], up, bark, 5); land(k, U, [2.6, 5, 7.6, 10.4, 13.6], up, turf, 8); });
    [[a, -1, 3.1], [b, 1, 2.2]].forEach(function (p) { var z = [2.4, 5.2, 8, 10.6], q = [1, 0.86, 0.6, 0.18]; each(3, function (n) { var x0 = p[0] + p[1] * p[2] * q[n], x1 = p[0] + p[1] * p[2] * q[n + 1], f = [[p[0], z[n]], [x0, z[n]], [x1, z[n + 1]], [p[0], z[n + 1]]].map(function (e) { return [e[0], up(e[0], e[1]) + 0.05, e[1]]; }); if (p[1] > 0) k.face(f[3], f[2], f[1], f[0], bark, { cell: 6 }); else k.face(f[2], f[3], f[0], f[1], bark, { cell: 6 }); }); });
    var hue = [M.paint("#66753c", { rough: 0.6 }), M.paint("#788347", { rough: 0.6 }), M.paint("#4c5f31", { rough: 0.6 }), M.paint("#8c8c4e", { rough: 0.6 })];
    [[2.7, 0.9, 0.9], [4.2, 1.3, 1.1], [5.9, 1.1, 1.15], [7.4, 1.4, 1.0], [9.0, 1.0, 0.9], [23.6, 0.8, 0.7], [27.9, 1.2, 0.8], [30.3, 0.9, 0.9], [46.2, 0.9, 1.25], [48.0, 1.3, 1.35], [49.9, 1.0, 1.3], [51.7, 1.3, 1.2], [55.5, 1.2, 0.8], [60.8, 1.2, 0.9], [66.4, 1.0, 1.0], [69.0, 1.3, 1.1], [71.6, 1.0, 1.0]].forEach(function (p, n) { hosta(k, p[0], up(p[0], p[1]) - 0.02, p[1], p[2], hue, 5 + n * 7); });
    // ---- the roof: one white sheet, dirty where water stood, a row of pipes on both sides of the hall and a hatch
    roofing(k, -0.05, W + 0.05, -D - 0.05, 0.05, YG - 0.01, { m: M.paint("#c4c4bd", { rough: 0.9, grime: 0.42 }), seed: 9, lap: 6.2, pools: 12, res: 3.6, cell: 9, ink: ["70,70,66,.26", "92,86,72,.24", "226,226,220,.30"], more: function (c, s, W2, H2, blot) { [[51.7, 8], [59.5, 9.4]].forEach(function (p) { blot(p[0] * s, p[1] * s, 2.4 * s, "110,66,44,.34"); }); } });
    var tin = M.metal("#74777a", { rough: 0.5 }), dark = M.paint("#2c2d2e", { rough: 0.7 }), y = YG; [[19.4, 16.8, 1.3, 1], [24.5, 16.8, 1.0, 0], [29.6, 17, 1.6, 1], [31.4, 20, 2.0, 1], [34.6, 20.2, 1.2, 0], [45.2, 17, 1.4, 1], [47.1, 17.4, 0.9, 0], [50.7, 16.8, 1.5, 1], [54.9, 17, 1.1, 0], [20.4, 23, 1.0, 0], [23.1, 23, 1.6, 1], [28.6, 23, 1.2, 0], [36, 24.6, 0.8, 0], [45, 23, 1.7, 1], [48, 23, 1.0, 0], [54.9, 23, 1.3, 1]].forEach(function (p) { stack(k, p[0], -p[1], y, p[2], p[3] ? 0.24 : 0.13, p[3] ? tin : dark, p[3]); });
    k.group(function () { k.box(37.4, 40.2, y, y + 1.1, -21.8, -18.9, tin, { all: true, skip: "bottom" }); k.box(37.3, 40.3, y + 1.1, y + 1.22, -21.9, -18.8, M.metal("#9a9d9e", { rough: 0.5 }), { all: true }); });
    k.face([0.5, 0, -7], [W - 0.5, 0, -7], [W - 0.5, YT, -7], [0.5, YT, -7], M.paint("#0a0a0b"), { cell: 60 });
  });

  // ---------- the canopy over the pumps on the corner of Dubuque: a flat white deck in a pale band, black above and below, on two square black posts that
  // stand on its long middle line; a pump by each post. The long way runs along u; set it out with the end u = 45 at the walk of Market
  // One pump: black foot, gray cheeks, a dark face to each lane with its screen, two hoses, a red strip on top
  function pump(k, u, o, face, plate) {
    var black = M.paint("#17191b", { rough: 0.42 }), cheek = M.paint("#c6cace", { rough: 0.4, grime: 0.3 }), red = M.paint("#a5352f", { rough: 0.42, grime: 0.2 }), hose = M.paint("#0d0e0f", { rough: 0.6 }), grip = M.paint("#1d1f22", { rough: 0.5 });
    k.at({ at: [u, 0.42, o] }, function () {
      k.group(function () {
        k.box(-1.86, 1.86, 0, 1.85, -1.0, 1.0, black, { all: true, skip: "top bottom" }); k.box(-1.98, -1.62, 1.85, 6.7, -1.12, 1.12, cheek, { all: true }); k.box(1.62, 1.98, 1.85, 6.7, -1.12, 1.12, cheek, { all: true }); k.box(-1.62, 1.62, 1.85, 2.0, -1.02, 1.02, black, { all: true, skip: "left right" });
        k.box(-2.02, 2.02, 6.7, 7.22, -1.18, 1.18, red, { all: true }); k.box(-1.9, 1.9, 7.22, 7.3, -1.06, 1.06, black, { all: true, skip: "bottom" });
      });
      [0, 180].forEach(function (t) { k.at({ turn: t }, function () {
        k.fine(2.65, function () { face([-1.62, 2.0, 1.02], [1.62, 2.0, 1.02], [1.62, 6.7, 1.02], [-1.62, 6.7, 1.02], [0, 0, 97, 141], { c: "#2f3236" }); face([-1.05, 5.62, 1.03], [1.05, 5.62, 1.03], [1.05, 6.42, 1.03], [-1.05, 6.42, 1.03], [100, 0, 60, 24], { c: "#7f9cad", power: 0.9 }); });
        k.group(function () { [-1, 1].forEach(function (s) {
          k.box(s * 1.32 - 0.17, s * 1.32 + 0.17, 3.5, 4.55, 1.02, 1.3, black); k.box(s * 1.32 - 0.07, s * 1.32 + 0.07, 3.75, 4.75, 1.3, 1.52, grip); k.box(s * 1.32 - 0.05, s * 1.32 + 0.05, 4.6, 4.75, 1.3, 1.75, grip);
          var h = [[s * 1.32, 3.78, 1.45], [s * 1.46, 2.6, 1.62], [s * 1.66, 1.55, 1.6], [s * 1.86, 1.9, 1.5], [s * 1.9, 3.6, 1.38], [s * 1.8, 5.6, 1.28], [s * 1.62, 6.72, 1.12]]; k.tube(k.curve ? h : h, 0.055, hose, { n: 4 });
        }); });
      }); });
      if (plate) k.at({ turn: plate }, function () { k.sign({ u: -0.3, y: 3.35, w: 0.6, h: 1.4, o: 2.0, back: "#a02c28", color: "#f2ece4", res: 40, lines: [{ t: "NO", s: 0.34 }, { t: "SMOKING", s: 0.13 }], font: "plain" }); });
    });
  }
  T.model("caseys-canopy", { w: 45, h: 17.6, d: 22, cell: 3.4 }, function (k) {
    var W = 45, D = 22, Y = 14, YD = 14.3, i; k.plot = [-20, 65, -46, 26];
    var pale = M.paint("#cbcac3", { rough: 0.5, grime: 0.34 }), black = M.paint("#1d2023", { rough: 0.4, grime: 0.2 }), deck = M.metal("#cbccc7", { rib: 1.33, rough: 0.55 }), post = M.paint("#141618", { rough: 0.42, grime: 0.25 }), seam = M.paint("#8f8d85", { rough: 0.8 });
    // the band on all four sides: thin black foot, pale panels with fine seams, a black cap that stands out a hand's breadth
    [[0, 0, 0, W], [W, 0, 90, D], [W, -D, 180, W], [0, -D, -90, D]].forEach(function (s, n) { var L = s[3]; k.at({ at: [s[0], 0, s[1]], turn: s[2] }, function () {
      apart(k, 1, function () { k.box(0, L, Y, Y + 0.27, -0.3, 0.02, black, { all: true, skip: "left right top" }); }); apart(k, 2, function () { k.face([0, Y + 0.27, 0], [L, Y + 0.27, 0], [L, 17.08, 0], [0, 17.08, 0], pale); });
      apart(k, 3, function () { k.box(-0.24, L + 0.24, 17.06, 17.56, -0.5, 0.24, black, { all: true, cell: 6 }); }); k.group(function () { for (i = 1; i < Math.round(L / 7.5); i++) { var u = L * i / Math.round(L / 7.5); k.box(u - 0.015, u + 0.015, Y + 0.3, 17.06, 0, 0.012, seam, { skip: "top bottom left right" }); } });
    }); });
    // the ceiling: ribbed deck in two halves with the dark beam between them, eight flat lamps let into it
    apart(k, 4, function () { [[-0.28, -D / 2 + 0.12], [-D / 2 - 0.12, -D + 0.28]].forEach(function (z) { k.face([0.28, YD, z[1]], [W - 0.28, YD, z[1]], [W - 0.28, YD, z[0]], [0.28, YD, z[0]], deck, { cell: 2.8 }); }); }); apart(k, 5, function () { k.box(0.28, W - 0.28, YD - 0.1, YD + 0.02, -D / 2 - 0.12, -D / 2 + 0.12, M.paint("#2c2b29", { rough: 0.7 }), { all: true, skip: "top left right", cell: 6 }); });
    var white = M.paint("#d9dbd8", { rough: 0.4 }), glow = M.light("#f3f7ff", 5.5); glow.emit = null;
    [5.6, 16.9, 28.1, 39.4].forEach(function (u) { [-5.4, -16.6].forEach(function (o) { k.group(function () { k.box(u - 0.92, u + 0.92, YD - 0.09, YD, o - 0.92, o + 0.92, white, { all: true, skip: "top" }); k.face([u - 0.72, YD - 0.1, o - 0.72], [u + 0.72, YD - 0.1, o - 0.72], [u + 0.72, YD - 0.1, o + 0.72], [u - 0.72, YD - 0.1, o + 0.72], glow); }); k.light(u, YD - 0.35, o, "#f1f5ff", 0.5, { down: true, r: 0.7 }); k.light(u, YD - 2.4, o, "#f1f5ff", 0.04, { r: 0.6 }); k.halo(u, YD - 0.3, o, 2.2, "#eef3ff", 0.15); }); });
    // the posts with a plate at the head
    [11.3, 33.7].forEach(function (u) { k.box(u - 0.41, u + 0.41, 0.3, YD - 0.12, -D / 2 - 0.41, -D / 2 + 0.41, post, { all: true, skip: "top bottom", cell: 3 }); k.group(function () { k.box(u - 0.9, u + 0.9, YD - 0.24, YD - 0.1, -D / 2 - 0.62, -D / 2 + 0.62, post, { all: true }); k.box(u - 0.62, u + 0.62, 0.42, 0.6, -D / 2 - 0.62, -D / 2 + 0.62, post, { all: true, skip: "bottom" }); }); });
    // the roof: white sheets, the lines of the purlins and of the two beams, a gutter along each long side
    var top = 17.2, line = M.paint("#6d6e6a", { rough: 0.8 }); roofing(k, 0.26, W - 0.26, -D + 0.26, -0.26, top, { m: M.paint("#d2d2cc", { rough: 0.7, grime: 0.4 }), seed: 21, lap: 40, pools: 7, patches: 0, res: 4, cell: 8, ink: ["90,90,86,.2", "120,112,96,.22", "226,226,220,.3"] });
    k.group(function () { [-1.7, -7.8, -14.2, -20.3].forEach(function (o) { k.box(0.3, W - 0.3, top, top + 0.09, o - 0.09, o + 0.09, line, { all: true, skip: "bottom left right" }); }); [9.7, 35.3].forEach(function (u) { k.box(u - 0.16, u + 0.16, top, top + 0.1, -D + 0.3, -0.3, line, { all: true, skip: "bottom" }); }); });
    // two low islands, on each a post, a pump at its outer side, bins, short pipes against bumpers
    var face = sheet(k, 162, 144, function (c, FACE) {
      function r(f, x, y, w, h) { c.fillStyle = f; c.fillRect(x, y, w, h); } function t(q, f, x, y, z) { c.fillStyle = f; c.font = "700 " + z + "px " + FACE.plain; c.fillText(q, x, y); } c.textAlign = "center"; c.textBaseline = "middle"; var i;
      r("#34373a", 0, 0, 97, 141); r("#282a2d", 2, 2, 93, 137); r("#141517", 13, 4, 71, 33); r("#3d4144", 6, 40, 85, 25); r("#8d978a", 9, 42, 52, 9); r("#8d978a", 9, 54, 52, 9); t("24.10", "#1b2019", 45, 47, 8); t("7.553", "#1b2019", 45, 59, 8); r("#a9adae", 65, 45, 20, 1.5); r("#a9adae", 65, 48, 14, 1.5); r("#a9adae", 65, 57, 20, 1.5);
      ["3.19", "3.39", "3.89"].forEach(function (q, n) { r("#0d0e0f", 7 + n * 29, 68, 25, 10); t(q, "#d8a24a", 19.5 + n * 29, 73.5, 8); r(["#a89a58", "#a3a7a7", "#a3a7a7"][n], 9 + n * 29, 81, 21, 9); t(["87", "89", "91"][n], "#26282a", 19.5 + n * 29, 86, 7); });
      r("#1b1d1f", 8, 95, 21, 24); r("#5d6265", 11, 101, 15, 2); r("#3f8f5a", 11, 97, 3, 2); r("#8b9093", 34, 95, 26, 24); for (i = 0; i < 12; i++) r("#33363a", 36.5 + i % 3 * 7.6, 97 + Math.floor(i / 3) * 5.6, 5.6, 3.9); r("#1b1d1f", 66, 95, 22, 12); r("#6b7073", 69, 100, 16, 2);
      r("#b9bcba", 8, 124, 81, 12); r("#8c3a33", 11, 126, 8, 8); for (i = 0; i < 4; i++) r("#6a6d6e", 23, 126 + i * 2.3, 40 + i * 13 % 21, 1);
      var g = c.createLinearGradient(0, 0, 0, 23); g.addColorStop(0, "#2f5d80"); g.addColorStop(1, "#7fa6bd"); r("#0b1117", 100, 0, 60, 24); r(g, 102, 2, 56, 20); t("WELCOME", "#e6eff4", 130, 12.5, 8);
    });
    var curb = M.paint("#8b8880", { rough: 0.95, grime: 0.7 }), edge = M.paint("#3b3a37", { rough: 0.8, grime: 0.5 }), bin = M.paint("#1b1d1f", { rough: 0.5 }), rust = M.paint("#6e362c", { rough: 0.6, grime: 0.4 });
    [[1, 0.2, 16.2, 6.7, [1.9, 14.6]], [-1, 28.8, 44.8, 38.3, [30.4]]].forEach(function (s, n) {
      var a = s[1], b = s[2], z = -D / 2, r = 1.9, P = []; each(13, function (j) { var g = -Math.PI / 2 + Math.PI * j / 12; P.push([b - r + Math.cos(g) * r, z + Math.sin(g) * r]); }); each(13, function (j) { var g = Math.PI / 2 + Math.PI * j / 12; P.push([a + r + Math.cos(g) * r, z + Math.sin(g) * r]); }); P.reverse();
      k.group(function () { k.extrude(P, "y", 0, 0.42, edge, { capm: curb }); }); pump(k, s[3], z, face, n ? 90 : -90);
      s[4].forEach(function (u, j) { var o = z + (j ? 0.1 : n ? 0.2 : -0.9); k.group(function () { k.box(u - 0.82, u + 0.82, 0.42, 3.1, o - 0.82, o + 0.82, bin, { all: true, skip: "bottom" }); k.box(u - 0.88, u + 0.88, 3.1, 3.5, o - 0.88, o + 0.88, M.paint("#26292c", { rough: 0.4 }), { all: true }); k.box(u - 0.5, u + 0.5, 3.16, 3.4, o + 0.88, o + 0.9, M.paint("#050505"), { skip: "left right top bottom" }); }); });
      k.group(function () { [n ? 35.4 : 9.6].forEach(function (u) { [-1.2, 1.2].forEach(function (d) { k.rod([u, 0.42, z + d], [u, 3.4, z + d], 0.2, rust, { n: 7 }); }); }); });
    });
    // the concrete under it, with the stains cars leave
    apart(k, 8, function () { k.box(-3, 45.4, -0.2, 0.047, -26, 4, M.paint("#867f73", { rough: 0.95, grime: 0.62 }), { all: true, skip: "bottom", cell: 4.2 }); });      // lower than 0.05, where the light of the ground is traced
    k.sign({ cut: true, u: 0, y: 0, w: 48.4, h: 30, res: 5, cell: 9, color: "#000000", plane: function (a, b) { return [-3 + a, 0.06, -26 + b]; }, draw: function (c, w, h) { var q = T.random(31), s = w / 48.4; each(34, function (n) { var x = (5 + 39 * q()) * s, lane = q() > 0.5, z = (lane ? 6 + 5 * q() : 19 + 5.5 * q()) * s, r = (0.3 + 1.2 * q() * q()) * s * 1.3, g = c.createRadialGradient(x, z, 0, x, z, r); g.addColorStop(0, "rgba(30,27,24," + (0.24 + 0.3 * q()) + ")"); g.addColorStop(1, "rgba(30,27,24,0)"); c.fillStyle = g; c.fillRect(x - r, z - r, 2 * r, 2 * r); }); c.fillStyle = "rgba(40,36,31,.55)"; for (var x = 11.4; x < 48; x += 11.4) c.fillRect(x * s, 0, 1, h); for (x = 10; x < 30; x += 10) c.fillRect(0, x * s, w, 1); c.strokeStyle = "rgba(34,31,28,.5)"; c.lineWidth = 1; [[[0, 8], [9, 9.5], [15, 7.6], [27, 9.2], [48, 6.8]], [[19, 30], [21, 24], [18.6, 17]]].forEach(function (p) { c.beginPath(); p.forEach(function (e, i) { c[i ? "lineTo" : "moveTo"](e[0] * s, e[1] * s); }); c.stroke(); }); } });
    each(5, k.rnd); k.spot("car", 8.5, -17.6, { turn: 90, kind: "sedan" }); k.spot("person", 37.4, -8.2, { turn: 180, pose: "stand" });
  });

  // ---------- the store of that station, an L: its wide part lies at the back with the doors to Dubuque on the left, the narrow part comes forward along
  // the right side. In the corner between them two cars park. Toward Market it is blind: a low box of brick, a longer one, two dumpsters before them
  // A steel dumpster: higher behind than in front, two black lids, sleeves for the fork, ribs, casters
  function dumpster(k, u, o, turn, w, c, ribs) {
    var m = M.paint(c, { rough: 0.55, grime: 0.8 }), lid = M.paint("#141517", { rough: 0.6, grime: 0.5 }), n = Math.round(w / 0.62), i; k.at({ at: [u, 0, o], turn: turn }, function () {
      k.group(function () {
        k.extrude([[-1.7, 0.34], [1.33, 0.34], [1.7, 3.5], [-1.7, 5.0]], "u", -w / 2, w / 2, m, { cell: 4, open: [2] });
        [-1, 1].forEach(function (s) { var a = s < 0 ? -w / 2 - 0.06 : 0.03, b = s < 0 ? -0.03 : w / 2 + 0.06; k.extrude([[-1.78, 5.0], [1.86, 3.44], [1.9, 3.54], [-1.78, 5.12]], "u", a, b, lid, { open: [3] }); for (i = 1; i < 4; i++) { var x = mix(a, b, i / 4); k.extrude([[-1.7, 5.08], [1.8, 3.58], [1.8, 3.64], [-1.7, 5.15]], "u", x - 0.05, x + 0.05, lid, { open: [0, 3], caps: false }); } k.box(s * (w / 2 + 0.16) - 0.16, s * (w / 2 + 0.16) + 0.16, 2.1, 2.65, -1.2, 1.2, m, { all: true }); });
        if (ribs) for (i = 1; i < n; i++) { var x = -w / 2 + w * i / n; k.face([x - 0.07, 0.62, 1.44], [x + 0.07, 0.62, 1.44], [x + 0.07, 3.34, 1.75], [x - 0.07, 3.34, 1.75], m); k.face([x - 0.07, 0.62, 1.36], [x - 0.07, 0.62, 1.44], [x - 0.07, 3.34, 1.75], [x - 0.07, 3.34, 1.67], m); k.face([x + 0.07, 0.62, 1.44], [x + 0.07, 0.62, 1.36], [x + 0.07, 3.34, 1.67], [x + 0.07, 3.34, 1.75], m); }
        [-1, 1].forEach(function (s) { [-1.2, 1.0].forEach(function (z) { k.box(s * (w / 2 - 0.4) - 0.1, s * (w / 2 - 0.4) + 0.1, 0, 0.36, z - 0.2, z + 0.2, lid, { all: true, skip: "bottom top" }); }); });
      });
    });
  }
  T.model("caseys-store", { w: 37, h: 15, d: 86, cell: 3.3 }, function (k) {
    var G = 0.4, R = 13.6, i; k.plot = [-24, 44, -88, 36];
    var brick = M.brick("#7b5b47", { mortar: 0.5, vary: 0.2 }), upright = M.brick("#84634e", { mortar: 0.5, vary: 0.22, stack: true }), band = M.paint("#b2b0a6", { rough: 0.72, grime: 0.32 }), trim = M.paint("#4d4a46", { rough: 0.5, grime: 0.3 }), cap = M.paint("#474440", { rough: 0.45, grime: 0.35 }), pale = M.paint("#8f8e88", { rough: 0.6, grime: 0.4 }), tar = M.paint("#3a3d42", { rough: 0.95, grime: 0.6 }), ceil = M.paint("#8e8b81", { rough: 0.8, grime: 0.3 });
    var brown = M.paint("#2e2624", { rough: 0.42, grime: 0.22 }), stone = M.paint("#96928a", { rough: 0.9, grime: 0.5 }), conc = M.paint("#66635c", { rough: 0.95, grime: 0.6 }), dark = M.paint("#191a1c", { rough: 0.5 }), seam = M.paint("#8a887f", { rough: 0.9 }), yellow = M.paint("#a08236", { rough: 0.85, grime: 0.8 }), panel = M.paint("#a9a69b", { rough: 0.8, grime: 0.35 });
    // One run of the band round the roof: dark foot, pale board, dark coping, light on top. a and b: what its ends are, 1 an outer corner, -1 an inner one, 0 plain. q: { thin, y: where the board starts, cell, seams }
    function run(at, turn, L, a, b, q) {
      q = q || {}; k.at({ at: at, turn: turn }, function () {
        var g = q.cell || 5, t = q.thin ? 14.32 : 13.95, e = q.thin ? 0.12 : 0.36, y = q.y || 9.86;
        apart(k, 1, function () { k.face([0, y, 0], [L, y, 0], [L, t + 0.03, 0], [0, t + 0.03, 0], band, { cell: g }); }); if (!q.y) apart(k, 2, function () { k.box(-0.06 * a, L + 0.06 * b, 9.4, 9.88, -0.4, 0.06, trim, { skip: "left right", cell: g }); });
        apart(k, 3, function () { k.extrude([[0, t], [e * 0.85, t + 0.04], [e, t + 0.14], [e, 14.6], [e * 0.8, 14.7]], "u", -e * a, L + e * b, cap, { open: [4], caps: false, cell: g }); });
        k.face([-e * a * 0.8, 14.7, e * 0.8], [L + e * b * 0.8, 14.7, e * 0.8], [L - b, 14.7, -1], [a, 14.7, -1], pale, { cell: g }); k.face([L - b, R, -1], [a, R, -1], [a, 14.7, -1], [L - b, 14.7, -1], tar, { cell: g });
        k.group(function () { (q.seams || []).forEach(function (u) { k.box(u - 0.014, u + 0.014, y + 0.02, t, 0, 0.012, seam, { skip: "left right top bottom" }); }); });
      });
    }
    function under(u0, u1, o0, o1, y, cell) { k.face([u0, y, o0], [u1, y, o0], [u1, y, o1], [u0, y, o1], ceil, { cell: cell || 4 }); }
    // A wall of brick with the bricks of one course set upright near its top, two plain courses over it and a thin dark cap
    function bricks(at, turn, L, H, g, a, b) { k.at({ at: at, turn: turn }, function () { var t = H - 1.1; k.face([0, 0, 0], [L, 0, 0], [L, t, 0], [0, t, 0], brick, { cell: g }); k.face([0, t, 0], [L, t, 0], [L, t + 0.667, 0], [0, t + 0.667, 0], upright, { cell: g, uv: [[0, 0], [0, L], [0.667, L], [0.667, 0]] }); k.face([0, t + 0.667, 0], [L, t + 0.667, 0], [L, H, 0], [0, H, 0], brick, { cell: g }); apart(k, 6, function () { k.box(-0.1 * a, L + 0.1 * b, H - 0.03, H + 0.13, -0.6, 0.1, cap, { all: true, skip: "bottom", cell: g }); }); }); }

    // what stands in the windows: prices, offers, the sign for the marked place
    var art = sheet(k, 250, 214, function (c, FACE) {
      [[0, 0.10], [98, 0.07]].forEach(function (g) { var w = c.createLinearGradient(g[0], 150, g[0] + 60, 212); w.addColorStop(0, "rgba(150,166,184," + g[1] + ")"); w.addColorStop(0.45, "rgba(120,136,156," + g[1] * 0.45 + ")"); w.addColorStop(0.5, "rgba(150,166,184," + g[1] * 0.95 + ")"); w.addColorStop(1, "rgba(96,110,130," + g[1] * 0.4 + ")"); c.fillStyle = w; c.fillRect(g[0], 150, 96, 62); });
      function r(f, x, y, w, h) { c.fillStyle = f; c.fillRect(x, y, w, h); } function t(q, f, x, y, z, al) { c.fillStyle = f; c.textAlign = al || "center"; c.font = "700 " + z + "px " + FACE.plain; c.fillText(q, x, y); } c.textBaseline = "middle"; var q = T.random(12), i, j;
      r("#c9cac6", 0, 0, 96, 84); for (j = 0; j < 4; j++) for (i = 0; i < 4; i++) { r(["#35655e", "#7f8386", "#a33c38", "#a33c38", "#9d4a35", "#3f6276", "#b9bab4", "#b9bab4", "#39536f", "#2c2e33", "#55707e", "#96463c", "#b2b3ad", "#8b8d8c", "#8a4038", "#a4a59f"][j * 4 + i], 2 + i * 24, 2 + j * 20.5, 21, 7); t((2 + Math.floor(q() * 9)) + "." + (10 + Math.floor(q() * 90)), "#23262a", 12.5 + i * 24, 15 + j * 20.5, 9); }
      r("#1d1a19", 100, 0, 52, 120); t("50\u00a2", "#c9c3b8", 126, 24, 21); t("WINGS", "#a59d8f", 126, 42, 9); r("#6b6257", 108, 50, 36, 1); for (i = 0; i < 9; i++) { c.fillStyle = ["#8a5a2c", "#a06d36", "#6f4320"][i % 3]; c.beginPath(); c.ellipse(112 + q() * 28, 82 + q() * 26, 7 + 3 * q(), 4 + 2 * q(), q() * 3, 0, 7); c.fill(); }
      r("#1b1b1d", 156, 0, 40, 74); t("89\u00a2", "#cfcac0", 176, 20, 17); for (i = 0; i < 4; i++) r("#8d8a83", 164 + i, 36 + i * 8, 24 - 2 * i, 3);
      r("#c8d2da", 200, 0, 34, 48); r("#1f5590", 201, 1, 32, 46); c.strokeStyle = "#dfe7ee"; c.lineWidth = 3; c.beginPath(); c.arc(215, 30, 9, 0.2, 4.2); c.stroke(); c.beginPath(); c.moveTo(214, 13); c.lineTo(215, 26); c.lineTo(224, 26); c.lineTo(228, 37); c.stroke(); c.fillStyle = "#dfe7ee"; c.beginPath(); c.arc(214, 8, 3, 0, 7); c.fill();
      r("#c8d2da", 200, 52, 34, 13); r("#1f5590", 201, 53, 32, 11); t("VAN ONLY", "#dfe7ee", 217, 59, 6); r("#c8d2da", 200, 68, 34, 13); r("#1f5590", 201, 69, 32, 11); t("$100 FINE", "#dfe7ee", 217, 75, 6);
      r("#c6c7c2", 156, 80, 40, 58); t("CUSTOMER", "#7a2f2b", 176, 90, 6.4); t("PARKING", "#26282b", 176, 100, 7); t("ONLY", "#26282b", 176, 110, 8); for (i = 0; i < 3; i++) r("#6d7072", 162 + i * 2, 119 + i * 5, 28 - i * 4, 1.6);
    });

    // The frames of a glass wall: uprights at us, a bar below and above, and in each field a pane that catches a little of the sky
    function frames(us, y0, y1) { k.group(function () { k.box(us[0], us[us.length - 1], y1 - 0.16, y1, -0.14, 0.1, brown, { all: true, skip: "left right top" }); k.box(us[0], us[us.length - 1], y0, y0 + 0.14, -0.14, 0.1, brown, { all: true, skip: "left right bottom" }); us.forEach(function (u) { k.box(u - 0.08, u + 0.08, y0, y1, -0.16, 0.12, brown, { all: true, skip: "top bottom" }); }); }); each(us.length - 1, function (n) { flat(art, us[n] + 0.06, us[n + 1] - 0.06, y0 + 0.1, y1 - 0.12, -0.02, [n % 2 ? 98 : 0, 150, 96, 62], { cut: true, c: "#2a3036" }); }); }
    // A leaf of the doors: rails and stiles, a bar to push; n: 0 opens at its right edge
    function leaf(u, w, n) { k.group(function () { k.box(u, u + 0.32, 0, 7.4, -0.12, 0.07, brown, { all: true }); k.box(u + w - 0.32, u + w, 0, 7.4, -0.12, 0.07, brown, { all: true }); k.box(u + 0.32, u + w - 0.32, 7.05, 7.4, -0.12, 0.07, brown, { all: true, skip: "left right" }); k.box(u + 0.32, u + w - 0.32, 0, 0.85, -0.12, 0.07, brown, { all: true, skip: "left right bottom" }); k.box(u, u + w, 7.4, 7.6, -0.14, 0.1, brown, { all: true, skip: "left right" }); var x = n ? u + 0.42 : u + w - 0.42; k.rod([x, 2.9, 0.22], [x, 4.4, 0.22], 0.05, M.bronze("#b4b3ae", { rough: 0.3 }), { n: 5 }); }); }
    // The room behind it, real in depth: floor, ceiling with its tubes, five shelves across, cold cases along the back, the counter with its lit boards
    function shop() {
      var floor = M.paint("#8a867b", { rough: 0.3, grime: 0.35 }), top = M.paint("#a9a79e", { rough: 0.9, grime: 0.15 }), wall = M.paint("#8f887a", { rough: 0.85, grime: 0.2 }), tube = M.light("#f6f4ea", 3.2), red = M.paint("#6f2b2c", { rough: 0.7 }), grey = M.paint("#5d5f60", { rough: 0.5 }), i; tube.emit = null;
      k.fine(5.4, function () {
        k.face([4.4, 0.02, -28], [27, 0.02, -28], [27, 0.02, -80.3], [4.4, 0.02, -80.3], floor); k.face([18, 0.02, -11.3], [30, 0.02, -11.3], [30, 0.02, -28], [18, 0.02, -28], floor); k.face([4.4, 9.38, -80.3], [27, 9.38, -80.3], [27, 9.38, -28], [4.4, 9.38, -28], top); k.face([18, 9.38, -28], [30, 9.38, -28], [30, 9.38, -11.3], [18, 9.38, -11.3], top);
        k.face([4.5, 0, -80.2], [27, 0, -80.2], [27, 9.4, -80.2], [4.5, 9.4, -80.2], wall); k.face([30, 0, -11.3], [18, 0, -11.3], [18, 9.4, -11.3], [30, 9.4, -11.3], wall); k.face([30, 0, -28], [30, 0, -11.3], [30, 9.4, -11.3], [30, 9.4, -28], wall); k.face([27, 0, -80.3], [27, 0, -28], [27, 9.4, -28], [27, 9.4, -80.3], wall); k.face([30, 0, -28.1], [27, 0, -28.1], [27, 9.4, -28.1], [30, 9.4, -28.1], wall);
      });
      // [u, o]: tubes under the ceiling, every second row turned
      [[9.5, -33], [9.5, -42], [9.5, -51], [9.5, -60], [9.5, -69], [9.5, -77], [16.5, -33], [16.5, -42], [16.5, -51], [16.5, -60], [16.5, -69], [16.5, -77], [23, -37.5], [23, -46.5], [23, -55.5], [23, -64.5], [23, -73.5], [22, -24], [22, -16], [27, -20]].forEach(function (p) { k.face([p[0] - 0.4, 9.35, p[1] - 2.0], [p[0] + 0.4, 9.35, p[1] - 2.0], [p[0] + 0.4, 9.35, p[1] + 2.0], [p[0] - 0.4, 9.35, p[1] + 2.0], tube); });
      [[11, -35], [11, -48], [11, -61], [11, -74], [20.5, -35], [20.5, -48], [20.5, -61], [20.5, -74], [22, -23], [24, -15.5]].forEach(function (p) { k.light(p[0], 8.7, p[1], "#fff1dd", 0.34, { r: 0.9 }); });
      // shelves: [middle, along o]; goods on both sides and at the end
      [-33.6, -40.6, -47.6, -61.4, -68.4, -75.2].forEach(function (o, n) { k.group(function () { k.box(8.6, 21, 4.62, 4.72, o - 1.3, o + 1.3, grey, { all: true }); for (i = 0; i < 3; i++) { var a = 8.6 + i * 4.13, p = [(i + n) % 2 * 82, 150, 80, 92]; flat(goods, a, a + 4.13, 0.05, 4.62, o + 1.25, p, { c: "#5a4f45" }); goods([a + 4.13, 0.05, o - 1.25], [a, 0.05, o - 1.25], [a, 4.62, o - 1.25], [a + 4.13, 4.62, o - 1.25], p, { c: "#5a4f45" }); } goods([8.6, 0.05, o - 1.25], [8.6, 0.05, o + 1.25], [8.6, 4.62, o + 1.25], [8.6, 4.62, o - 1.25], [n % 2 * 82, 150, 52, 92], { c: "#5a4f45" }); }); });
      each(5, function (n) { var a = 5.4 + n * 4.2, p = [n % 2 * 82, 150, 80, 92]; flat(goods, a, a + 4.2, 0.1, 4.3, -79.0, p, { c: "#5a4f45" }); flat(goods, a, a + 4.2, 4.4, 6.9, -79.5, [n % 2 * 82, 150, 80, 55], { c: "#5a4f45" }); }); k.box(5.2, 26.6, 4.3, 4.42, -80.2, -78.95, grey, { skip: "left bottom" }); k.box(5.2, 26.6, 6.9, 8.3, -80.2, -79.3, red, { skip: "left", cell: 6 });
      // cold cases: sixteen doors, light inside, a dark red board over them
      each(16, function (n) { var a = -78.2 + n * 2.9; goods([26.6, 0.35, a], [26.6, 0.35, a + 2.9], [26.6, 7.1, a + 2.9], [26.6, 7.1, a], [n % 3 * 60, 0, 58, 148], { c: "#7d8488", power: 0.42 }); }); k.box(26.5, 27, 0, 0.36, -78.2, -31.8, grey, { skip: "right front bottom" }); k.box(26.3, 27, 7.1, 8.5, -78.4, -31.6, red, { all: true, skip: "right", cell: 6 });
      // the counter, boards of light over it, the oven's steel behind
      k.box(21.4, 23.6, 0, 3.3, -26.6, -14, M.paint("#4a3527", { rough: 0.5 }), { all: true, skip: "bottom", cell: 4 }); k.box(21.2, 23.8, 3.3, 3.44, -26.8, -13.8, M.paint("#8d8a82", { rough: 0.3 }), { all: true, cell: 4 }); k.group(function () { k.box(28.6, 30, 0, 5.4, -24.5, -14.5, M.metal("#8d9294", { rough: 0.35 }), { all: true, skip: "bottom right" }); [[-25.6, 0], [-22.4, 1], [-19.2, 0], [-16, 1]].forEach(function (p) { goods([29.6, 6.2, p[0]], [29.6, 6.2, p[0] + 3.0], [29.6, 8.1, p[0] + 3.0], [29.6, 8.1, p[0]], [182, p[1] * 42, 62, 40], { c: "#8a6a4a", power: 0.75 }); }); [[-25, 1.0], [-20.6, 0.8], [-16.4, 1.1]].forEach(function (p) { k.box(21.7, 22.9, 3.44, 3.44 + p[1], p[0] - 0.6, p[0] + 0.6, M.paint("#26282a", { rough: 0.4 }), { all: true, skip: "bottom" }); }); });
    }
    // goods for the shelves and the cases, painted small and dull: packets in groups, bottles in rows
    var goods = sheet(k, 246, 244, function (c, FACE) {
      var q = T.random(77), i, j, x, y, w; function r(f, a, b, d, e) { c.fillStyle = f; c.fillRect(a, b, d, e); } function dull(l) { var h = q(), s = 0.30 + 0.62 * q(), v = (l || 0.5) * (0.5 + 0.75 * q()), z = [[1, 0.34, 0.24], [0.98, 0.72, 0.26], [0.34, 0.62, 0.36], [0.28, 0.46, 0.80], [0.96, 0.92, 0.84], [0.62, 0.42, 0.28]][Math.floor(h * 6)]; return "rgb(" + z.map(function (e) { return Math.round(255 * v * (1 - s + s * e)); }).join() + ")"; }
      for (i = 0; i < 3; i++) { x = i * 60; r("#0c0e10", x, 0, 58, 148); var g = c.createLinearGradient(0, 6, 0, 142); g.addColorStop(0, "#c9d2d6"); g.addColorStop(0.25, "#8f9aa0"); g.addColorStop(1, "#4d555a"); r(g, x + 4, 5, 50, 138); for (j = 0; j < 6; j++) { y = 8 + j * 22.6; for (w = 0; w < 50; w += 5) { if (w % 10 === 0) var f = dull(0.62), t = dull(0.8); r(f, x + 4.4 + w, y + 6, 4.2, 15); r(t, x + 5.6 + w, y + 2.5, 1.8, 4); r("rgba(230,232,228,.35)", x + 4.8 + w, y + 10, 3.4, 5); } r("#2a2e31", x + 4, y + 21, 50, 1.6); } r("#15181a", x + 27.5, 0, 0.1, 1); r("#a7adb0", x + 51, 52, 2, 34); }
      for (i = 0; i < 2; i++) { x = i * 82; r("#191715", x, 150, 80, 92); for (j = 0; j < 5; j++) { y = 152 + j * 18; for (w = 0; w < 78;) { var n = 2 + Math.floor(q() * 4), pw = 3 + Math.floor(q() * 5), ph = 8 + Math.floor(q() * 6), co = dull(0.55), lb = dull(0.8); while (n-- && w + pw < 80) { r(co, x + w, y + 15 - ph, pw - 0.6, ph); r(lb, x + w + 0.5, y + 15 - ph * 0.72, pw - 1.6, ph * 0.3); w += pw; } w += q() < 0.25 ? 2 : 0; } r("#6f6d67", x, y + 15, 80, 1.4); r("#a9a79e", x, y + 16.3, 80, 1); } }
      for (i = 0; i < 2; i++) { r("#17120f", 182, i * 42, 62, 40); r(i ? "#4c211e" : "#33271d", 183, i * 42 + 1, 60, 38); var gx = 186 + i * 34, gg = c.createLinearGradient(gx, i * 42 + 5, gx + 22, i * 42 + 34); gg.addColorStop(0, "#a8773c"); gg.addColorStop(0.5, "#7d3b22"); gg.addColorStop(1, "#c79a58"); r(gg, gx, i * 42 + 5, 22, 29); for (j = 0; j < 6; j++) r(j ? "#a59c8c" : "#d6cdb9", 212 - i * 25, i * 42 + 6 + j * 5, 12 + q() * 12, j ? 1.3 : 2.4); }
    });

    k.at({ at: [0, G, 0] }, function () {
      shop();
      // ---- the band, the ceilings under it, the roof behind it
      run([0, 0, -86], -90, 63.4, 1, 1, { seams: [7.6, 15.6, 23.6, 55.4, 59.9] }); run([0, 0, -22.6], 0, 14, 1, -1, { seams: [6.9] }); run([14, 0, -22.6], -90, 22.6, -1, 1, { seams: [7.4, 15.0] }); run([14, 0, 0], 0, 4.9, 1, 1, { seams: [1.35] }); run([18.9, 0, 0], 90, 0.9, 1, -1);
      run([18.9, 0, -0.9], 0, 18, -1, 1, { thin: 1, y: 9.2, seams: [6.2, 12.4] }); run([36.9, 0, -0.9], 90, 85.1, 1, 1, { thin: 1, y: 5.9, cell: 12, seams: [8, 16, 24, 32, 40] }); run([36.9, 0, -86], 180, 36.9, 1, 1, { cell: 14 });
      under(0, 4.7, -86, -22.6, 9.4); under(4.7, 18.2, -28, -22.6, 9.4); under(14, 18.9, -22.6, 0, 9.4); under(4.7, 36.9, -86, -80.3, 9.4, 14);
      roofing(k, 0.9, 36.1, -85.2, -23.4, R, { m: tar, seed: 14, lap: 6.4, pools: 11, res: 2.6, cell: 9, ink: ["128,132,138,.30", "136,136,134,.20", "20,20,22,.4"] }); roofing(k, 14.9, 36.1, -23.4, -1.7, R + 0.01, { m: M.paint("#4a4b4c", { rough: 0.95, grime: 0.65 }), seed: 15, lap: 5.4, pools: 7, res: 4, cell: 8, ink: ["110,112,114,.20", "130,126,116,.18", "20,20,22,.4"] });
      // ---- the glass wall to Dubuque: three windows over a foot of brick, a brown pier, the doors between two side lights, and the same again
      k.at({ at: [4.5, 0, -80.4], turn: -90 }, function () {
        frames([0.7, 6.6, 12.7, 18.5], 2.2, 9.4); frames([34.1, 39.9, 46.0, 51.9], 2.2, 9.4); frames([20.3, 22.9, 26.3, 29.7, 32.3], 0, 9.4); [22.9, 26.3].forEach(function (u, n) { leaf(u + 0.08, 3.24, n); });
        k.group(function () { k.box(0, 0.7, 0, 9.4, -0.1, 0.24, brown); k.box(51.9, 52.6, 0, 9.4, -0.7, 0.24, brown); k.box(18.5, 20.3, 0, 9.4, -0.1, 0.12, brown); k.box(32.3, 34.1, 0, 9.4, -0.1, 0.12, brown); k.box(20.45, 22.8, 2.3, 2.5, -0.1, 0.08, brown); k.box(29.8, 32.15, 2.3, 2.5, -0.1, 0.08, brown); });
        [[0, 18.5], [34.1, 53.0]].forEach(function (s) { apart(k, 4, function () { k.box(s[0], s[1], 0, 2.02, -0.1, 0.36, brick, { cell: 4 }); }); apart(k, 5, function () { k.box(s[0] - 0.05, s[1] + 0.05, 2.02, 2.24, -0.1, 0.48, stone, { cell: 4 }); }); });
        flat(art, 47.8, 51.5, 3.15, 6.45, 0.0, [0, 0, 96, 84], { c: "#9d9890", power: 0.12 }); flat(art, 23.4, 25.9, 1.05, 6.3, 0.09, [100, 0, 52, 120], { c: "#2b2623", power: 0.1 });
      });
      // ---- the wall across the corner, looking to Market, and the long wall of the narrow part: windows, a blank board, a short pier, a nook, the corner
      k.at({ at: [0, 0, -27.8] }, function () { frames([6.4, 9.1], 2.2, 9.4); frames([10.1, 14, 18], 2.2, 9.4); k.box(4.5, 6.4, 0, 9.4, -0.7, 0.24, brown); k.box(9.1, 10.1, 0, 9.4, -0.2, 0.12, brown); }); apart(k, 4, function () { k.box(4.2, 18, 0, 2.02, -27.9, -27.44, brick, { cell: 4 }); }); apart(k, 5, function () { k.box(4.1, 18, 2.02, 2.24, -27.9, -27.32, stone, { cell: 4 }); });
      flat(art, 6.65, 8.95, 3.2, 7.4, -27.82, [156, 0, 40, 74], { c: "#26262a", power: 0.12 });
      k.at({ at: [18, 0, -27.8], turn: -90 }, function () {
        frames([0, 4.15, 8.3, 12.45, 16.6], 2.2, 9.4); apart(k, 4, function () { k.box(0, 16.6, 0, 2.02, -0.1, 0.36, brick, { skip: "left", cell: 4 }); }); apart(k, 5, function () { k.box(0, 16.65, 2.02, 2.24, -0.1, 0.48, stone, { skip: "left", cell: 4 }); });
        k.box(16.6, 16.95, 0, 9.4, -0.1, 0.12, brown); k.wall({ u: [16.95, 23.2], y: [0, 4.9], o: 0.2, m: brick, cell: 4 }); k.box(16.95, 23.2, 4.9, 5.05, 0, 0.3, stone, { skip: "left right" }); k.box(16.95, 23.2, 5.05, 9.4, -0.1, 0.06, panel, { skip: "top bottom", cell: 4 }); k.box(20.05, 20.08, 5.05, 9.4, 0.06, 0.072, seam, { skip: "top bottom left right" });
        k.box(23.2, 25.0, 0, 7.6, -2.6, 1.0, brick, { all: true, skip: "bottom", cell: 4 }); k.group(function () { k.box(23.1, 25.1, 7.6, 7.78, -2.6, 1.1, stone, { all: true }); }); k.box(27.3, 27.8, 0, 9.4, -2.6, 0.2, brick, { cell: 4 });
        k.face([25.0, 0, -2.5], [27.3, 0, -2.5], [27.3, 9.4, -2.5], [25.0, 9.4, -2.5], brick, { cell: 4 }); k.box(25.12, 27.2, 0, 6.9, -2.5, -2.4, M.paint("#33302e", { rough: 0.6, grime: 0.4 }), { skip: "bottom" }); k.box(23.0, 25.05, 7.7, 9.4, -2.5, -2.4, brick, { skip: "left right" });
      });
      // round lamps under the ceiling, one row on each side
      var shade = M.paint("#d8d6cd", { rough: 0.4 }), glow = M.light("#fff0da", 3.4); glow.emit = null;
      [[2.2, -25.4], [2.2, -31.4], [2.2, -37.4], [2.2, -43.5], [2.2, -49.8], [2.2, -55.9], [2.2, -62], [2.2, -68.1], [2.2, -74.2], [2.2, -80.3], [16, -19.3], [16, -13.6], [16, -7.8], [16, -3.0]].forEach(function (p) { k.group(function () { k.lathe([[0.62, 9.4], [0.62, 9.33]], p[0], p[1], shade, { n: 8 }); k.lathe([[0.56, 9.33], [0.3, 9.22], [0.01, 9.2]].reverse(), p[0], p[1], glow, { n: 8 }); }); k.light(p[0], 9.05, p[1], "#ffe8cc", 0.15, { down: true, r: 0.45 }); k.halo(p[0], 9.15, p[1], 0.95, "#ffeed8", 0.10); });
      // ---- the red board with the name, in plain letters of ours
      k.at({ at: [0, 0, -86], turn: -90 }, function () {
        apart(k, 7, function () { k.box(31.7, 47.7, 10.35, 13.5, 0, 0.26, M.paint("#a2373d", { rough: 0.45, grime: 0.22 }), { cell: 4 }); }); [[0.30, "#5e1f22", 0], [0.42, "#f1f3f4", 1.25]].forEach(function (z, n) { letters(k, { t: "Casey's", u: [35.75 + n * -0.06, 43.55 - n * 0.06], y: [10.78 - (1 - n) * 0.07, 13.1 - (1 - n) * 0.07], o: z[0] - 0.05, color: z[1], power: z[2], weight: 800, res: 22 }); }); k.halo(39.7, 12, 1.2, 4.2, "#ffe9e4", 0.05);
      });
      // ---- on the roof: white hoods and pipes over the kitchen, one big round fan
      var white = M.paint("#b8bab8", { rough: 0.5, grime: 0.35 }), zinc = M.metal("#8d9193", { rough: 0.45 });
      k.group(function () { k.box(28.5, 31.1, R, R + 1.1, -8.6, -6.0, zinc, { all: true, skip: "bottom" }); }); k.fine(4.4, function () { k.lathe([[1.0, R + 1.1], [1.0, R + 1.7], [1.55, R + 1.8], [1.62, R + 2.5], [1.1, R + 3.2], [0.3, R + 3.45], [0.02, R + 3.45]], 29.8, -7.3, white, { n: 12 }); });
      [[28.2, -21.6, 1.3, 1.3], [22.3, -8.2, 1.1, 1.2], [29.9, -14.6, 0.85, 1.0], [22.9, -17.5, 0.8, 2.2], [22.8, -13.5, 0.8, 1.8]].forEach(function (p) { k.group(function () { k.box(p[0] - p[2] * 0.7, p[0] + p[2] * 0.7, R, R + 0.8, p[1] - p[2] * 0.7, p[1] + p[2] * 0.7, zinc, { all: true, skip: "bottom" }); k.lathe([[p[2] * 0.62, R + 0.8], [p[2] * 0.62, R + 0.8 + p[3] * 0.4], [p[2], R + 0.8 + p[3] * 0.5], [p[2] * 0.8, R + 0.8 + p[3]], [0.02, R + 0.9 + p[3]]], p[0], p[1], white, { n: 9 }); }); });
      [[26, -15.5, 1.7], [22.9, -3.8, 1.2], [28.5, -28.4, 1.4], [30.6, -31.4, 1.9], [12.4, -60, 1.1], [24.5, -71, 1.5]].forEach(function (p, n) { stack(k, p[0], p[1], R, p[2], 0.24, white, n % 2); });
      // the plain walls: back and right side
      k.at({ at: [36.8, 0, -80.4], turn: 180 }, function () { k.wall({ u: [0, 32.3], y: [0, 9.4], o: 0, m: brick, cell: 12, holes: [{ u: 7, y: 0, w: 3.4, h: 7, deep: 0.3, m: M.paint("#5d5a55", { rough: 0.6 }) }] }); }); k.at({ at: [36.8, 0, -0.9], turn: 90 }, function () { k.wall({ u: [0, 79.5], y: [0, 5.95], o: 0, m: brick, cell: 12 }); });
    });

    // ---- the blind end toward Market, from the ground up
    bricks([17, 0, 4.5], 0, 7, 10.0, 4, 1, -1); bricks([17, 0, -0.4], -90, 4.9, 10.0, 4, 0, 1); bricks([24, 0, 20], 0, 12.5, 10.4, 4.2, 1, 1); bricks([24, 0, -0.9], -90, 20.9, 10.4, 4.2, -1, 1); bricks([36.5, 0, 20], 90, 20.9, 10.4, 12, 1, -1);
    k.face([17.4, 9.96, 4.1], [24.2, 9.96, 4.1], [24.2, 9.96, -0.95], [17.4, 9.96, -0.95], tar, { cell: 5 }); roofing(k, 24.4, 36.1, -0.95, 19.6, 10.36, { m: tar, seed: 18, lap: 5.6, pools: 5, patches: 1, res: 4, cell: 8, ink: ["104,108,114,.2", "120,120,118,.16", "18,18,20,.35"] });
    k.group(function () { k.box(26.3, 28.9, 10.36, 11.0, 6.6, 9.2, zinc2(), { all: true, skip: "bottom" }); }); function zinc2() { return M.paint("#9fa19f", { rough: 0.55, grime: 0.4 }); }
    k.group(function () { k.rod([24.1, 0, 20.09], [24.1, 10.3, 20.09], 0.07, M.paint("#a7a7a0", { rough: 0.5 }), { n: 5, caps: false }); k.box(23.85, 24.35, 4.0, 4.6, 20.0, 20.2, M.paint("#8e9090", { rough: 0.5 })); }); flat(art, 27.6, 28.95, 4.1, 6.05, 20.03, [156, 80, 40, 58], { c: "#b5b5af" });
    k.at({ at: [17, 0, 0], turn: -90 }, function () { k.group(function () { k.box(2.4, 3.3, 7.3, 7.9, 0, 0.32, dark); k.box(2.5, 3.2, 7.22, 7.3, 0.04, 0.5, dark, { all: true }); }); });
    dumpster(k, 17.9, 7.4, 0, 3.7, "#23272a", 1); dumpster(k, 21.9, 7.3, 0, 3.8, "#232f44", 0);

    // ---- the raised walk along the glass and round the corner, its curb painted yellow and worn; the sign of the marked place; a black post
    apart(k, 9, function () { k.box(-1.2, 4.6, -0.1, G, -86, -21.8, conc, { all: true, skip: "bottom left", cell: 4 }); k.box(4.6, 18.1, -0.1, G, -28, -21.8, conc, { skip: "left right bottom", cell: 4 }); });
    apart(k, 10, function () { k.box(-1.62, -1.16, -0.1, G + 0.02, -86, -21.4, yellow, { all: true, skip: "bottom right", cell: 6 }); k.box(-1.6, 18, -0.1, G + 0.02, -21.84, -21.4, yellow, { all: true, skip: "bottom left", cell: 6 }); k.box(3.55, 4.15, G, G + 0.02, -46.2, -27.4, yellow, { all: true, skip: "bottom", cell: 6 }); k.box(-1.1, 1.4, G, G + 0.03, -36, -33, M.paint("#b08c33", { rough: 0.85, grime: 0.6 }), { all: true, skip: "bottom" }); });
    k.sign({ cut: true, u: 0, y: 0, w: 19.4, h: 64.4, res: 4, cell: 9, color: "#000000", plane: function (a, b) { return [-1.2 + a, G + 0.012, -86 + b]; }, draw: function (c, w, h) { var s = w / 19.4, q = T.random(41), n; c.fillStyle = "rgba(30,28,26,.5)"; for (n = 1; n < 11; n++) c.fillRect(0, n * 6 * s, 5.8 * s, 1); c.fillRect(5.8 * s, 0, 1, 58 * s); [9.6, 14].forEach(function (x) { c.fillRect(x * s, 58 * s, 1, 6.4 * s); }); each(26, function () { var x = q() * 5.4 * s, z = q() * h, r = (0.3 + q()) * s, g = c.createRadialGradient(x, z, 0, x, z, r); g.addColorStop(0, "rgba(26,24,22,.28)"); g.addColorStop(1, "rgba(26,24,22,0)"); c.fillStyle = g; c.fillRect(x - r, z - r, 2 * r, 2 * r); }); } });
    k.group(function () { k.rod([3.7, G, -46.3], [3.7, 6.75, -46.3], 0.07, M.paint("#6f7274", { rough: 0.5 }), { n: 5 }); k.lathe([[0.28, G], [0.28, 3.1], [0.2, 3.25], [0.01, 3.3]], 13.7, -20.4, dark, { n: 8 }); });
    k.at({ at: [3.6, 0, -46.3], turn: -90 }, function () { flat(art, -0.6, 0.6, 5.0, 6.7, 0.02, [200, 0, 34, 48], { c: "#2a5a8c" }); flat(art, -0.6, 0.6, 4.45, 4.93, 0.02, [200, 52, 34, 13], { c: "#2a5a8c" }); flat(art, -0.6, 0.6, 3.92, 4.4, 0.02, [200, 68, 34, 13], { c: "#2a5a8c" }); });
    k.spot("car", 10.4, -10.4, { turn: 180, kind: "sedan" }); k.spot("car", 3.2, -10.8, { turn: 180, kind: "suv" }); k.spot("person", 1.4, -57, { y: G, turn: 100, pose: "walk" });
  });


  // ---------- the half-timbered building beside the old stone house: two floors under a low gable that faces the street, striated dark red brick on a pale
  // footing, above it cream panels between red-brown timbers. The two ends of its front, its right side and its roof are measured; the middle of the front
  // stands behind a huge old tree in every picture, so the door and its landing are ours
  T.model("timbered-house", { w: 33, h: 28, d: 73, cell: 3 }, function (k) {
    k.plot = [-16, 49, -40, 44];
    var W = 33, H = W / 2, P = 2.4, BK = 12.17, PA = 13.13, SM = 15.16, WS = 15.77, WT = 19.76, TB = 21.11, SO = 20.72, GR = 0.4167, RU = SO + H * GR, TH = 0.46, D1 = 20.46, D2 = 35, SB = 2.2, DB = 72.4, GY = 6.81, GT = 10.96, OV = 0.7, i;
    var brick = M.brick("#5d3e36", { h: 0.2222, long: 8, mortar: 0.5, vary: 0.3 }), course = M.brick("#4c302a", { h: 0.2222, long: 2, mortar: 0.3, vary: 0.3 }), panel = M.paint("#cbc7bc", { rough: 0.92, grime: 0.42 }), wood = M.paint("#67493e", { rough: 0.78, grime: 0.34 }), white = M.paint("#d4d8d4", { rough: 0.45, grime: 0.2 });
    var conc = M.paint("#90918b", { rough: 0.95, grime: 0.62 }), pale = M.paint("#bab8ad", { rough: 0.9, grime: 0.45 }), sage = M.paint("#a3aca3", { rough: 0.6, grime: 0.3 }), soffit = M.paint("#969a95", { rough: 0.8, grime: 0.3 }), roof = M.shingle("#737274", { h: 0.42, vary: 0.42 }), iron = M.paint("#141516", { rough: 0.45 }), hang = hangings(k);
    function low(u) { return SO - 0.87 + GR * Math.min(u, W - u); }
    // A pair of white casements, each leaf two panes wide. hg: what hangs behind it, [kind, from, to, how far up it is drawn], in shares of the opening
    function pair(a, y, w, h, z, q) {
      k.window({ u: a, y: y, w: w, h: h, kind: "case", cols: 4, rows: q.rows || 4, lit: q.lit || 0, hue: q.hue === undefined ? 0.35 : q.hue, blind: q.blind || 0, frame: white, fw: 0.2, sill: false, deep: 0.16 }, z);
      (q.hang || []).forEach(function (g) { flat(hang, a + w * g[1] + 0.1, a + w * g[2] - 0.1, y + h * g[3] + 0.05, y + h - 0.1, z - 0.245, HANG[g[0]], { c: g[0] === "slats" ? "#767b7d" : "#645f55" }); });
    }
    function hole(a, y, w, h) { return { u: a, y: y, w: w, h: h, deep: 0.16, m: white }; }
    // A wall cut where posts or frames stand: every piece is lit by itself, and the joints stay out of sight
    function bays(at, y0, y1, o, m, cell, holes) { at.slice(1).forEach(function (b, n) { var a = at[n]; k.wall({ u: [a, b], y: [y0, y1], o: o, m: m, cell: Math.max(1, Math.min(cell, (b - a) / 1.98)), holes: holes.filter(function (q) { return q.u > a - 0.02 && q.u + q.w < b + 0.02; }) }); }); }
    function strut(p, z) { k.extrude(p, "o", 0, z, wood, { caps: "front", cell: 4 }); }
    var Q = { slats: { hang: [["slats", 0, 1, 0]] }, half: { hang: [["slats", 0, 1, 0.45]] }, cloth: { hang: [["cloth", 0, 0.3, 0], ["cloth", 0.7, 1, 0]] }, bare: {}, warm: { lit: 0.6, hue: 0.32, blind: 2 }, hall: { lit: 0.5, hue: 0.24, blind: 0 }, desk: { lit: 0.42, hue: 0.46, blind: 1 }, tv: { lit: 0.36, hue: 0.83, blind: 2 }, tall: { rows: 6, hang: [["cloth", 0, 0.32, 0], ["cloth", 0.68, 1, 0]] } };

    // ---- the front: a pair of casements near each corner, below and above, one more over the door
    var GW = [[2.8, 3.43, Q.half], [W - 6.23, 3.43, Q.desk]], UW = [[3.1, 3.32, Q.warm], [14.85, 3.3, Q.hall], [W - 6.42, 3.32, Q.slats]], DR = [14.6, 3.8];
    bays([0, 2.4, 6.7, 13.4, 19.6, 22.6, W - 6.7, W - 2.4, W], P, BK, 0, brick, 1.9, GW.map(function (g) { return hole(g[0], GY, g[1], GT - GY); }).concat([{ u: DR[0], y: P, w: DR[1], h: 7.5, deep: 0.55, m: wood }]));
    bays([0, 2.8, 6.72, 10.6, 14.5, 18.5, 22.4, W - 6.72, W - 2.8, W], PA - 0.1, WT + 0.1, 0, panel, 2.3, UW.map(function (g) { return hole(g[0], WS, g[1], WT - WS); }));
    k.face([0, WT + 0.1, 0], [H, WT + 0.1, 0], [H, RU, 0], [0, SO, 0], panel); k.face([H, WT + 0.1, 0], [W, WT + 0.1, 0], [W, SO, 0], [H, RU, 0], panel);
    GW.forEach(function (g) { pair(g[0], GY, g[1], GT - GY, 0, g[2]); apart(k, 5, function () { k.box(g[0] - 0.06, g[0] + g[1] + 0.06, GY - 0.24, GY, 0, 0.07, course, { skip: "bottom" }); }); }); UW.forEach(function (g) { pair(g[0], WS, g[1], WT - WS, 0, g[2]); });
    var PO = [[-0.12, 0.6], [2.45, 3.1], [6.42, 7.05], [10.3, 10.95], [14.2, 14.85]];
    apart(k, 1, function () { PO.forEach(function (p, n) { [p, [W - p[1], W - p[0]]].forEach(function (b, m) { k.box(b[0], b[1], PA, WT, 0, 0.12, wood, { skip: "top bottom", cell: 3.4 }); if (n > 1) strut([[b[0], TB], [b[1], TB], [b[1], low(b[1])], [b[0], low(b[0])]], 0.12); }); }); [[3.1, 6.42], [14.85, 18.15], [W - 6.42, W - 3.1]].forEach(function (b) { k.box(b[0], b[1], SM, WS, 0, 0.12, wood, { skip: "left right" }); });
      [0, 1].forEach(function (r) { strut([[0.6, 13.72], [2.45, 15.2], [2.45, 16.44], [0.6, 14.96]].map(function (p) { return r ? [W - p[0], p[1]] : p; }), 0.115); }); });
    apart(k, 2, function () { k.box(-0.14, W + 0.14, BK + 0.05, PA, 0, 0.15, wood); k.box(-0.02, W + 0.02, BK - 0.03, BK + 0.05, 0, 0.05, M.paint("#1c1210", { rough: 0.9 }), { skip: "top bottom", cell: 12 }); strut([[-0.12, WT], [W + 0.12, WT], [W + 0.12, SO - 0.05], [W - 0.94, TB], [0.94, TB], [-0.12, SO - 0.05]], 0.14); });
    apart(k, 3, function () { strut([[-0.12, SO - 0.92], [H, RU - 0.87], [H, RU], [-0.12, SO - 0.05]], 0.165); strut([[W + 0.12, SO - 0.92], [H, RU - 0.87], [H, RU], [W + 0.12, SO - 0.05]], 0.165); });

    // ---- the two sides. d runs back from the corner at the street; after twenty feet the wall steps back under the same eave
    function flank(s, up, dn) {
      function r(a, b) { return s > 0 ? [a, b] : [-b, -a]; } function box(a, b, y0, y1, z0, z1, m, o) { var e = r(a, b); k.box(e[0], e[1], y0, y1, z0, z1, m, o); } function lean(p, z0, z1) { k.extrude(p.map(function (q) { return [s * q[0], q[1]]; }), "o", z0, z1, wood, { caps: "front", cell: 4 }); }
      function put(a, w) { return s > 0 ? a : -a - w; } var A = 12.04, B = 12.23, C = 23.8, E = 24.43;
      function cuts(l) { l = l.map(function (d) { return s * d; }); return s > 0 ? l : l.reverse(); }
      bays(cuts([0, 5.8, 11.7, 15.8, D1]), P, BK, 0, brick, 2, [hole(put(A, 3.4), GY, 3.4, GT - GY)]); bays(cuts([0, 4, 8, 11.9, 16.1, D1]), PA - 0.1, SO, 0, panel, 2.3, [hole(put(B, 3.63), WS, 3.63, WT - WS)]);
      bays(cuts([D1, 23.4, 27.6, D2]), P, BK, -SB, brick, 3, [hole(put(C, 3.4), 5.17, 3.4, GT - 5.17)]); bays(cuts([D1, 24.1, 28.3, D2]), PA - 0.1, SO, -SB, panel, 2.6, [hole(put(E, 3.63), WS, 3.63, WT - WS)]);
      pair(put(A, 3.4), GY, 3.4, GT - GY, 0, dn[0]); pair(put(B, 3.63), WS, 3.63, WT - WS, 0, up[0]); pair(put(C, 3.4), 5.17, 3.4, GT - 5.17, -SB, dn[1]); pair(put(E, 3.63), WS, 3.63, WT - WS, -SB, up[1]);
      apart(k, 5, function () { box(A - 0.06, A + 3.46, GY - 0.24, GY, 0, 0.07, course, { skip: "bottom" }); box(C - 0.06, C + 3.46, 4.93, 5.17, -SB, -SB + 0.07, course, { skip: "bottom" }); });
      apart(k, 1, function () {
        [[0, 0.6], [3.69, 4.34], [7.7, 8.37], [11.6, 12.23], [15.86, 16.4], [19.8, D1]].forEach(function (p) { box(p[0], p[1], PA, WT, 0, 0.12, wood, { skip: "top bottom", cell: 3.4 }); }); box(B, 15.86, SM, WS, 0, 0.12, wood, { skip: "left right" });
        lean([[0.6, 13.13], [0.74, 13.13], [3.69, 19.6], [3.69, WT], [2.96, WT], [0.6, 14.72]], 0, 0.115); lean([[16.4, WT], [17.04, WT], [19.8, 15.07], [19.8, 13.13], [16.4, 19.6]], 0, 0.115);
        [[C, E], [28.06, 28.46], [34.6, D2]].forEach(function (p) { box(p[0], p[1], PA, WT, -SB, -SB + 0.12, wood, { skip: "top bottom", cell: 4 }); }); box(E, 28.06, SM, WS, -SB, -SB + 0.12, wood, { skip: "left right" }); lean([[28.46, WT], [29.6, WT], [34.6, 14.7], [34.6, 13.13], [33.9, 13.13], [28.46, 18.9]], -SB, -SB + 0.115);
      });
      apart(k, 2, function () { box(0, D1, BK + 0.05, PA, 0, 0.15, wood); box(0, D1, WT, SO, 0, 0.14, wood, { skip: "top" }); box(D1, D2, BK + 0.05, PA, -SB, -SB + 0.15, wood, { cell: 4 }); box(D1, D2, WT, SO, -SB, -SB + 0.14, wood, { skip: "top", cell: 4 }); box(0, D1, BK - 0.03, BK + 0.05, 0, 0.05, M.paint("#1c1210", { rough: 0.9 }), { skip: "top bottom left right", cell: 12 }); });
      // the footing with its sloped ledge
      function foot(a, b, z) { box(a, b, 0, P - 0.12, z, z + 0.35, conc, { skip: "top bottom", cell: 4 }); var e = r(a, b); k.fine(4.1, function () { k.extrude([[z, P - 0.12], [z + 0.35, P - 0.12], [z + 0.35, P - 0.05], [z, P + 0.07]], "u", e[0], e[1], pale, { open: [0, 3], caps: false }); }); } foot(-0.35, D1, 0); foot(D1, D2, -SB);
    }
    k.at({ at: [0, 0, 0], turn: -90 }, function () { flank(-1, [Q.tv, Q.cloth], [Q.slats, Q.tall]);
      // the pipe and the box of the current, a gray meter under it
      k.group(function () { var g = M.paint("#8d9291", { rough: 0.5 }); k.rod([-7.2, 7.0, 0.1], [-7.2, 12.1, 0.1], 0.07, g, { n: 5 }); k.box(-7.75, -6.65, 5.1, 7.0, 0, 0.42, g); k.rod([-7.2, 5.85, 0.4], [-7.2, 5.85, 0.62], 0.32, M.paint("#a9b0ae", { rough: 0.3 }), { n: 9, caps: true }); k.rod([-7.2, 0, 0.42], [-7.2, 5.1, 0.42], 0.06, g, { n: 5 }); }); });
    k.at({ at: [W, 0, 0], turn: 90 }, function () { flank(1, [Q.slats, Q.bare], [Q.cloth, Q.tall]); k.group(function () { k.box(3.7, 4.3, 3.2, 3.8, 0, 0.14, iron); k.box(3.0, 3.3, 11.4, 11.7, 0, 0.08, white); });
      // the gray board fence that closes the gap behind the step in the wall
      k.box(21.6, 21.75, 0, 6.1, -SB, 0.3, M.boards("#5d5146", { h: 0.46, up: true, wear: 0.5 }), { all: true, skip: "bottom" }); });
    // where the wall steps back, the end of the high part and the high gable behind: closed walls, nobody sees them from the street
    [[W, W - SB], [SB, 0]].forEach(function (p) { k.face([p[0], 0, -D1], [p[1], 0, -D1], [p[1], BK, -D1], [p[0], BK, -D1], brick, { cell: 6 }); k.face([p[0], BK, -D1], [p[1], BK, -D1], [p[1], SO, -D1], [p[0], SO, -D1], panel, { cell: 6 }); });
    k.face([W - SB, 0, -D2], [SB, 0, -D2], [SB, BK, -D2], [W - SB, BK, -D2], brick, { cell: 9 }); k.face([W - SB, BK, -D2], [SB, BK, -D2], [SB, SO + SB * GR, -D2], [W - SB, SO + SB * GR, -D2], panel, { cell: 6 }); k.face([W - SB, SO + SB * GR, -D2], [SB, SO + SB * GR, -D2], [H, RU, -D2], [H, RU, -D2], panel, { cell: 6 }); k.box(SB, W - SB, BK, BK + 0.9, -D2 - 0.12, -D2, wood, { all: true, skip: "front", cell: 9 }); k.box(SB, W - SB, SO, SO + 0.9, -D2 - 0.12, -D2, wood, { all: true, skip: "front", cell: 9 });

    // ---- the footing in front, black at the ground where it goes down
    k.box(-0.35, W + 0.35, 0, P - 0.12, 0, 0.35, conc, { skip: "top bottom", cell: 3 }); k.fine(4.1, function () { k.extrude([[0, P - 0.12], [0.35, P - 0.12], [0.35, P - 0.05], [0, P + 0.07]], "u", -0.35, W + 0.35, pale, { open: [0, 3], caps: false }); });

    var dirt = sheet(k, 200, 26, function (c) { var r = T.random(8), i, x, h, g; g = c.createLinearGradient(0, 0, 0, 26); g.addColorStop(0, "rgba(30,31,26,.10)"); g.addColorStop(0.3, "rgba(30,31,26,0)"); g.addColorStop(0.62, "rgba(34,34,26,.16)"); g.addColorStop(1, "rgba(28,28,20,.62)"); c.fillStyle = g; c.fillRect(0, 0, 200, 26); for (i = 0; i < 70; i++) { x = r() * 200; h = 5 + r() * r() * 21; g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(26,27,24," + (0.12 + 0.3 * r()) + ")"); g.addColorStop(1, "rgba(26,27,24,0)"); c.fillStyle = g; c.fillRect(x, 0, 0.8 + r() * 3.4, h); } });
    [[-0.35, 3.9, 0, 26], [19.6, W + 0.35, 90, 80]].forEach(function (p) { flat(dirt, p[0], p[1], 0, P - 0.12, 0.365, [p[2], 0, p[3], 26], { cut: true, c: "#55564f" }); }); [[-1, 0], [1, W]].forEach(function (p) { k.at({ at: [p[1], 0, 0], turn: 90 * p[0] }, function () { [[0, D1, 0, 0.365], [D1, D2, 60, -SB + 0.365]].forEach(function (d) { flat(dirt, p[0] > 0 ? d[0] : -d[1], p[0] > 0 ? d[1] : -d[0], 0, P - 0.12, d[3], [d[2], 0, 130, 26], { cut: true, c: "#55564f" }); }); }); });

    // ---- the roof: gray shingles, a low pitch, gutters down both sides that hang well out over the step in the wall
    var E0 = -0.55, YE = SO + E0 * GR, BE = -(D2 + 2.1);
    [[[E0, YE + TH, BE], [E0, YE + TH, OV], [H, RU + TH, OV], [H, RU + TH, BE]], [[W - E0, YE + TH, OV], [W - E0, YE + TH, BE], [H, RU + TH, BE], [H, RU + TH, OV]]].forEach(function (f) { k.face(f[0], f[1], f[2], f[3], roof, { cell: 4.4 }); });
    k.fine(3.4, function () { k.extrude([[E0, YE], [H, RU], [W - E0, YE], [W - E0, YE + TH - 0.01], [H, RU + TH - 0.01], [E0, YE + TH - 0.01]], "o", OV - 0.1, OV, sage, { open: [3, 4], caps: "front" }); k.box(H - 0.32, H + 0.32, RU + TH - 0.14, RU + TH + 0.03, BE, OV + 0.02, M.shingle("#68676a", { h: 0.9, vary: 0.3 }), { skip: "bottom", all: true, cell: 7 }); });
    k.face([0, SO, 0], [H, RU, 0], [H, RU, OV], [0, SO, OV], soffit); k.face([H, RU, 0], [W, SO, 0], [W, SO, OV], [H, RU, OV], soffit);
    [[E0, 0, 0, D1], [E0, SB, D1, -BE], [W, W - E0, 0, D1], [W - SB, W - E0, D1, -BE]].forEach(function (p) { k.face([p[0], SO - 0.02, -p[3]], [p[1], SO - 0.02, -p[3]], [p[1], SO - 0.02, -p[2]], [p[0], SO - 0.02, -p[2]], soffit, { cell: 4 }); });
    k.fine(4.6, function () { [[-0.98, E0, 0.03], [W - E0, W + 0.98, -0.03]].forEach(function (p) { k.box(p[0], p[1], SO - 0.16, SO + 0.26, BE, OV - 0.08, sage, { all: true }); k.box(p[0] + 0.06, p[1] - 0.06, SO + 0.255, SO + 0.265, BE + 0.1, OV - 0.2, M.paint("#23262a", { rough: 0.8 }), { skip: "left right front bottom", cell: 12 }); }); });
    k.group(function () { [[W + 0.76, W - SB + 0.22, W - SB + 0.12], [-0.76, SB - 0.22, SB - 0.12]].forEach(function (p) { k.rod([p[0], SO - 0.15, BE + 0.2], [p[1], SO - 0.55, -D2 + 0.4], 0.13, white, { n: 5 }); k.rod([p[2], SO - 0.5, -D2 + 0.3], [p[2], 0.4, -D2 + 0.3], 0.13, white, { n: 5, long: 9 }); }); });
    // four low vents beside the ridge, a white pipe near the front, two thin ones on the far slope
    var tin = M.metal("#75787b", { rough: 0.5 }), hood = M.paint("#4a4c4e", { rough: 0.6 }); function top(u) { return SO + TH + GR * Math.min(u, W - u); }
    k.fine(4.2, function () { [[13.9, 8.4], [13.9, 12.6], [18.9, 8.4], [18.9, 12.6]].forEach(function (p) { var y = top(p[0]) - 0.3; k.group(function () { k.box(p[0] - 0.62, p[0] + 0.62, y, y + 0.78, -p[1] - 0.62, -p[1] + 0.62, hood, { all: true, skip: "bottom" }); }); }); });
    stack(k, 13.3, -0.9, top(13.3) - 0.05, 1.15, 0.17, white, 0); stack(k, 20.1, -20.9, top(20.1) - 0.05, 1.3, 0.13, tin, 0); stack(k, 29.4, -19, top(29.4) - 0.05, 1.3, 0.13, tin, 0); stack(k, 11.2, -26, top(11.2) - 0.05, 1.2, 0.13, tin, 0);

    // ---- the low wing behind it
    var LO = 9.4, LR = LO + (H - SB) * GR, le = SB - 0.85, LY = LO - 0.85 * GR;
    k.at({ at: [SB, 0, 0], turn: -90 }, function () { k.wall({ u: [-DB, -D2], y: [0, LO + 0.1], m: brick, cell: 5, windows: [{ u: -48, y: 4.4, w: 3.4, h: 4.1, kind: "case", cols: 4, rows: 4, lit: 0, frame: white, sill: false, deep: 0.16 }, { u: -62, y: 4.4, w: 3.4, h: 4.1, kind: "case", cols: 4, rows: 4, lit: 0, frame: white, sill: false, deep: 0.16 }] }); [-48, -62].forEach(function (u) { flat(hang, u + 0.1, u + 3.3, 4.5, 8.4, -0.245, HANG.slats, { c: "#767b7d" }); }); k.door({ u: -55, y: 0.5, w: 3, h: 6.9, m: M.paint("#7a4636", { rough: 0.6 }), frame: white }); k.box(-55.6, -51.4, 0, 0.5, 0, 2.6, conc, { skip: "bottom" }); });
    k.at({ at: [W - SB, 0, 0], turn: 90 }, function () { k.wall({ u: [D2, DB], y: [0, LO + 0.1], m: brick, cell: 7, windows: [{ u: 35.4, y: 5.1, w: 2.6, h: 3.4, kind: "case", cols: 4, rows: 3, lit: 0, frame: white, sill: false, deep: 0.16 }, { u: 55, y: 4.4, w: 3.4, h: 4.1, kind: "case", cols: 4, rows: 4, lit: 0, frame: white, sill: false, deep: 0.16 }] }); });
    k.at({ at: [W, 0, -DB], turn: 180 }, function () { k.wall({ u: [SB, W - SB], y: [0, LO], m: brick, cell: 9, windows: [[7, 0], [22.6, 0]].map(function (p) { return { u: p[0], y: 4.4, w: 3.4, h: 4.1, kind: "case", cols: 4, rows: 4, lit: 0, frame: white, sill: false, deep: 0.16 }; }) }); k.face([SB, LO, 0], [W - SB, LO, 0], [H, LR, 0], [H, LR, 0], panel, { cell: 6 }); });
    k.face([le, LY + TH, -DB - 0.6], [le, LY + TH, -D2 + 0.1], [H, LR + TH, -D2 + 0.1], [H, LR + TH, -DB - 0.6], roof, { cell: 6 }); k.face([W - le, LY + TH, -D2 + 0.1], [W - le, LY + TH, -DB - 0.6], [H, LR + TH, -DB - 0.6], [H, LR + TH, -D2 + 0.1], roof, { cell: 6 });
    k.fine(6.2, function () { [[le - 0.42, le], [W - le, W - le + 0.42]].forEach(function (p) { k.box(p[0], p[1], LY + 0.02, LY + 0.42, -DB - 0.55, -D2 - 0.1, sage, { all: true }); }); k.box(H - 0.3, H + 0.3, LR + TH - 0.14, LR + TH + 0.03, -DB - 0.6, -D2, M.shingle("#68676a", { h: 0.9, vary: 0.3 }), { skip: "bottom", cell: 9 }); k.extrude([[le, LY], [H, LR], [W - le, LY], [W - le, LY + TH - 0.01], [H, LR + TH - 0.01], [le, LY + TH - 0.01]], "o", -DB - 0.6, -DB - 0.5, sage, { open: [3, 4] }); });
    [[24.5, 70], [27.2, 69.2], [21, 47]].forEach(function (p) { stack(k, p[0], -p[1], LR + TH - GR * Math.abs(p[0] - H) - 0.05, 1.1, 0.13, tin, 0); });
    // ---- the door, a landing before it, five steps along the wall up to it from the left
    var leaf = M.paint("#56302a", { rough: 0.5, grime: 0.24 }); k.group(function () { k.box(14.6, 14.98, P, P + 7.1, -0.55, -0.24, white, { skip: "top bottom" }); k.box(18.02, 18.4, P, P + 7.1, -0.55, -0.24, white, { skip: "top bottom" }); k.box(14.98, 18.02, P + 6.8, P + 7.1, -0.55, -0.24, white, { skip: "left right top" }); k.box(14.98, 18.02, P, P + 0.12, -0.55, -0.2, M.metal("#a7aaa6", { rough: 0.35 }), { skip: "left right bottom" }); });
    k.wall({ u: [14.98, 18.02], y: [P + 0.12, P + 6.8], o: -0.44, m: leaf, holes: [{ u: 15.5, y: P + 3.55, w: 2.0, h: 2.75, deep: 0.05 }] }); k.window({ u: 15.5, y: P + 3.55, w: 2.0, h: 2.75, kind: "fixed", cols: 3, rows: 3, lit: 0.55, hue: 0.3, blind: 3, frame: leaf, fw: 0.05, sill: false, deep: 0.02 }, -0.45);
    k.group(function () { [[15.45, 16.35], [16.65, 17.55]].forEach(function (p) { k.box(p[0], p[1], P + 0.8, P + 3.1, -0.44, -0.38, leaf, { skip: "bottom" }); }); k.ball([17.72, P + 3.3, -0.3], 0.12, M.bronze("#b9a676", { rough: 0.25 }), { n: 6 }); k.box(17.62, 17.82, P + 3.7, P + 3.92, -0.44, -0.34, M.bronze("#b9a676", { rough: 0.25 })); }); k.box(DR[0], DR[0] + DR[1], P + 7.1, P + 7.5, -0.55, -0.3, white, { skip: "left right top" });
    var tread = M.paint("#7c7c71", { rough: 0.95, grime: 0.55 }), rise = M.paint("#43463e", { rough: 0.9, grime: 0.5 }), wd = 4.95, LX = 8.01, RX = 19.5, z0 = 0.35;
    each(5, function (n) { var a = 3.93 + 1.02 * n, b = n < 4 ? a + 1.02 : RX, y = 0.48 * (n + 1), t = 0.09; k.fine(2.9 + 0.01 * (n % 2), function () { k.box(a - 0.06, b, y - t, y, z0, wd + 0.05, tread, { skip: "bottom right", cell: n < 4 ? 4 : 2.6 }); }); k.fine(3.1, function () { k.box(a, b, n < 4 ? 0 : 0, y - t, z0, wd, n < 4 ? rise : conc, { skip: n < 4 ? "top bottom right" : "top bottom", cell: 4 }); }); });
    k.box(15.1, 17.9, P, P + 0.05, 0.5, 2.6, M.paint("#23231f", { rough: 1 }), { skip: "bottom" }); k.box(0.7, 3.8, 0, 0.05, z0, 2.2, M.paint("#151614", { rough: 1 }), { skip: "bottom" });
    k.group(function () { var z = 0.3; k.tube([[3.1, 2.55, z], [3.8, 2.6, z], [6.9, 4.36, z], [8.3, 5.15, z], [9.0, 5.2, z]], 0.075, iron, { n: 5 }); [[3.5, 2.55], [6.2, 3.92], [8.6, 5.15]].forEach(function (p) { k.rod([p[0], p[1] - 0.05, z], [p[0], p[1] - 0.12, 0], 0.04, iron, { n: 4 }); }); k.box(5.92, 6.36, 3.96, 4.4, 0, 0.16, white); k.box(13.35, 14.1, 6.1, 7.0, 0, 0.3, iron); });
    flat(dirt, LX + 0.02, RX, 0, P - 0.1, wd + 0.012, [20, 0, 96, 26], { cut: true, c: "#55564f" });
    k.rail({ from: [4.0, wd - 0.1], to: [LX, wd - 0.1], y: 0.48, y2: P, h: 2.9, gap: 0.42, m: iron }); k.rail({ from: [LX, wd - 0.1], to: [RX - 0.1, wd - 0.1], y: P, h: 2.9, gap: 0.42, m: iron }); k.rail({ from: [RX - 0.1, wd - 0.1], to: [RX - 0.1, 0.45], y: P, h: 2.9, gap: 0.42, m: iron });
    // ---- the well along the right half, dark, with a pale curb, steps that go down in it, a rail, and at the corner a gate with a brace across
    var we = 5.3, wx = 32.9; k.fine(3.3, function () { [["#8b887d", 20.2, 21.2], ["#696760", 21.2, 22.2], ["#474640", 22.2, 23.2], ["#2a2a26", 23.2, 24.2], ["#0d0d0c", 24.2, wx]].forEach(function (p) { k.face([p[1], 0.03, we], [p[2], 0.03, we], [p[2], 0.03, z0], [p[1], 0.03, z0], M.paint(p[0], { rough: 1, grime: 0.2 }), { cell: 6 }); }); k.box(RX + 0.1, W + 0.3, 0, 0.36, we, we + 0.5, pale, { all: true, skip: "bottom", cell: 4 }); k.box(25.7, 26.25, 0, 0.34, z0, we, pale, { skip: "bottom" }); });
    k.rail({ from: [RX - 0.1, we + 0.25], to: [wx, we + 0.25], y: 0.36, h: 2.75, gap: 0.42, m: iron });
    k.group(function () { var y = 0.16, h = 2.95; k.box(wx - 0.09, wx + 0.09, 0, h + 0.1, 0.36, 0.54, iron, { all: true, skip: "bottom" }); [y, h - 0.1].forEach(function (v) { k.box(wx - 0.05, wx + 0.05, v, v + 0.1, 0.54, we + 0.2, iron, { all: true, skip: "back" }); }); for (i = 0.86; i < we; i += 0.32) k.box(wx - 0.025, wx + 0.025, y, h, i - 0.025, i + 0.025, iron, { all: true, skip: "top bottom" }); k.rod([wx + 0.05, y + 0.1, 0.6], [wx + 0.05, h - 0.1, we + 0.1], 0.06, iron, { n: 4 }); k.box(wx - 0.06, wx + 0.12, 1.6, 1.76, 0.5, 0.95, iron, { all: true }); });

    // ---- the signs that show the way to the parking places, plain words
    var art = sheet(k, 168, 62, function (c, F) {
      function word(t, x, y, w, h, color, wt) { c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = (wt || 700) + " 60px " + F.plain; var m = c.measureText(t), a = m.actualBoundingBoxAscent || 43, l = m.actualBoundingBoxRight || m.width; c.save(); c.translate(x, y); c.scale(w / l, h / a); c.fillStyle = color; c.fillText(t, 0, a); c.restore(); }
      function board(x, w, h, col) { c.fillStyle = "#8d8b82"; c.fillRect(x, 0, w, h); c.fillStyle = col; c.fillRect(x + 1, 1, w - 2, h - 2); }
      board(0, 66, 50, "#d3cfc2"); word("PARKING", 18, 7, 43, 9, "#2a2a2c"); word("BEHIND", 18, 20, 38, 9, "#2a2a2c"); word("BUILDING", 18, 33, 45, 9, "#2a2a2c"); c.fillStyle = "#2a2a2c"; c.fillRect(8, 14, 3, 28); c.beginPath(); c.moveTo(9.5, 6); c.lineTo(4.5, 17); c.lineTo(14.5, 17); c.fill();
      board(70, 54, 40, "#dcdad2"); word("PARKING", 73, 4, 48, 12, "#6d2a2c"); word("IN", 84, 19, 8, 7, "#7b7f83"); word("REAR", 74, 29, 26, 7, "#7b7f83"); c.fillStyle = "#4c4f52"; c.fillRect(105, 31, 14, 3); c.fillRect(116, 24, 3, 10); c.beginPath(); c.moveTo(117.5, 18); c.lineTo(113, 25); c.lineTo(122, 25); c.fill();
      board(128, 33, 50, "#dddcd6"); word("NO", 137, 4, 15, 8, "#2b2b2d"); word("SMOKING", 132, 15, 25, 4, "#2b2b2d"); c.strokeStyle = "#9b2f2c"; c.lineWidth = 1.6; c.beginPath(); c.arc(144.5, 28, 6, 0, 6.3); c.moveTo(140.3, 23.8); c.lineTo(148.7, 32.2); c.stroke(); word("ON PREMISES", 132, 40, 25, 4, "#2b2b2d");
    });
    apart(k, 6, function () { flat(art, 0.25, 2.24, 9.2, 10.69, 0.05, [0, 0, 66, 50], { c: "#bdb9ac" }); flat(art, 30.8, 32.42, 6.4, 7.6, 0.05, [70, 0, 54, 40], { c: "#c4c2ba" }); }); k.at({ at: [W, 0, 0], turn: 90 }, function () { flat(art, 0.4, 1.4, 7.45, 8.95, 0.05, [128, 0, 33, 50], { c: "#c4c2ba" }); });
    k.group(function () { k.box(31.0, 31.35, 11.35, 11.75, 0, 0.09, white); k.box(30.95, 31.35, 11.75, 12.05, 0, 0.12, iron); k.rod([30.9, 3.75, 0], [30.9, 3.75, 0.22], 0.13, white, { n: 6, caps: true }); });

    // ---- lamps: a flood under the beam at the left corner, twin ones on the timbers, a lantern at the door
    k.group(function () { k.box(1.78, 2.82, 11.0, 11.44, 0, 0.42, iron); k.face([1.86, 10.99, 0.06], [2.74, 10.99, 0.06], [2.74, 10.99, 0.38], [1.86, 10.99, 0.38], dumb("#ffe9cc", 1.6)); }); k.light(2.5, 10.7, 1.9, "#ffe4bd", 0.3, { down: true, r: 0.5 }); k.halo(2.3, 10.95, 0.5, 1.0, "#ffe8c8", 0.14);
    function dumb(c, p) { var m = M.light(c, p); m.emit = null; return m; }     // shines, but the light on the wall comes from k.light
    function twin(u, y, z, on) { k.group(function () { k.box(u - 0.2, u + 0.2, y - 0.2, y + 0.2, z, z + 0.12, white); [-1, 1].forEach(function (d) { k.rod([u + d * 0.12, y, z + 0.1], [u + d * 0.34, y - 0.06, z + 0.3], 0.07, white, { n: 5 }); k.rod([u + d * 0.3, y - 0.02, z + 0.26], [u + d * 0.62, y - 0.24, z + 0.62], 0.11, white, { n: 8, r2: 0.2 }); k.rod([u + d * 0.619, y - 0.239, z + 0.619], [u + d * 0.63, y - 0.247, z + 0.632], 0.185, dumb("#fff0d8", on ? 2.0 : 0.3), { n: 8, caps: true }); }); }); if (on) { k.light(u, y - 1.0, z + 2.1, "#ffe9c9", on, { down: true, r: 0.5 }); k.halo(u, y - 0.2, z + 0.7, 1.1, "#ffedd2", 0.14); } }
    twin(30.2, 13.95, 0.13, 0.34); k.at({ at: [W, 0, 0], turn: 90 }, function () { twin(3.9, 12.65, 0.16, 0.42); }); k.at({ at: [0, 0, 0], turn: -90 }, function () { twin(-3.9, 12.65, 0.16, 0.42); });
    k.group(function () { k.box(19.0, 19.3, 7.6, 8.0, 0, 0.1, iron); k.rod([19.15, 8.0, 0.1], [19.15, 8.1, 0.4], 0.04, iron, { n: 4 }); k.lathe([[0.02, 8.12], [0.24, 7.92], [0.24, 7.88]], 19.15, 0.42, iron, { n: 6 }); k.lathe([[0.12, 7.3], [0.2, 7.88]], 19.15, 0.42, dumb("#ffd9a2", 1.5), { n: 6 }); k.lathe([[0.05, 7.22], [0.14, 7.3]], 19.15, 0.42, iron, { n: 6 }); }); k.light(19.15, 7.55, 1.2, "#ffd09a", 0.17, { r: 0.4 }); k.halo(19.15, 7.62, 0.6, 1.0, "#ffd9a8", 0.16);
  });

})();
