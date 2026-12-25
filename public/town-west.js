// The west side of the river: the arena under its cage of brown pipes, the old brick field house, the veterans' hospital on its
// hill, the water tower, and the halls and clinics between them. Sizes and colors are taken from photographs and from maps.
// There is no lettering on any of them, and no university marks.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- what the whole west side shares
  var IRON = M.paint("#141517", { rough: 0.45 }), STEEL = M.metal("#a9adb0", { rough: 0.4 }), SHADOW = M.paint("#0e0c0b", { rough: 0.9 }), WHITE = M.paint("#e6e3da", { rough: 0.55 }), GRILLE = M.paint("#2a2b2d", { rough: 0.7 }), LAMP = M.light("#ffdca6", 5), SOIL = M.paint("#3a2c20", { rough: 1, grime: 0.8 }), GREEN = M.grass("#33421f");
  var LEAF = [M.leaf("#5b7037"), M.leaf("#6b8143"), M.leaf("#4a5e2e")], DARKLEAF = [M.leaf("#42562f"), M.leaf("#50653a"), M.leaf("#354826")], RUSTLEAF = [M.leaf("#6a3a22"), M.leaf("#80502a"), M.leaf("#4f2f1e")], PLUM = [M.leaf("#4a2530"), M.leaf("#5c2f35"), M.leaf("#3a1f28")], REED = [M.paint("#97805a", { rough: 0.9 }), M.paint("#b39c70", { rough: 0.9 }), M.paint("#6f6d40", { rough: 0.9 })];
  function quad(k, u0, u1, y0, y1, o, m) { k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m, { cell: 90 }); }
  function flat(k, u0, u1, o0, o1, y, m, cell) { k.face([u0, y, o1], [u1, y, o1], [u1, y, o0], [u0, y, o0], m, { cell: cell || 9 }); }
  function each(a, b, n, fn) { for (var i = 0; i < n; i++) fn(a + (b - a) * (n > 1 ? i / (n - 1) : 0.5), i); }

  // A line of corners on the ground, [u, o, radius], with its corners rounded off. step: degrees to a piece
  function round(pts, step) {
    var out = [];
    pts.forEach(function (p, i) {
      var a = pts[i - 1], b = pts[i + 1], r = p[2]; if (!a || !b || !r) { out.push([p[0], p[1]]); return; }
      var x1 = a[0] - p[0], y1 = a[1] - p[1], x2 = b[0] - p[0], y2 = b[1] - p[1], l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2); x1 /= l1; y1 /= l1; x2 /= l2; y2 /= l2;
      var h = Math.acos(k01(x1 * x2 + y1 * y2)) / 2, t = r / Math.tan(h), bx = x1 + x2, by = y1 + y2, bl = Math.hypot(bx, by), cx = p[0] + bx / bl * r / Math.sin(h), cy = p[1] + by / bl * r / Math.sin(h);
      var a0 = Math.atan2(p[1] + y1 * t - cy, p[0] + x1 * t - cx), a1 = Math.atan2(p[1] + y2 * t - cy, p[0] + x2 * t - cx), d = a1 - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      var n = Math.max(1, Math.ceil(Math.abs(d) * 57.2958 / (step || 22) - 1e-6)); for (var j = 0; j <= n; j++) out.push([cx + r * Math.cos(a0 + d * j / n), cy + r * Math.sin(a0 + d * j / n)]);
    });
    return out;
    function k01(x) { return Math.max(-0.9999, Math.min(0.9999, x)); }
  }
  // A moulding, a low wall or a whole skirt carried along a line on the ground, smooth where the line bends gently. The outside is on
  // the line's left. prof: [[out, y], ...] from the bottom up. q: cell (a number, or one for each piece), closed, soft (round the profile as well)
  function skirt(k, pts, prof, m, q) {
    q = q || {}; var n = pts.length, sd = [], i, j, at = 0; function un(x, y) { var l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
    for (i = 0; i < n - 1; i++) { var e = un(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); sd.push([-e[1], e[0]]); }
    var mit = pts.map(function (p, i) { var c = i ? sd[i - 1] : q.closed ? sd[n - 2] : sd[0], d = i < n - 1 ? sd[i] : q.closed ? sd[0] : sd[n - 2], dt = c[0] * d[0] + c[1] * d[1], s = 1 + dt; return { x: (c[0] + d[0]) / s, y: (c[1] + d[1]) / s, soft: dt > 0.77 ? un(c[0] + d[0], c[1] + d[1]) : null }; });
    var pn = []; for (j = 0; j < prof.length - 1; j++) pn.push(un(prof[j + 1][1] - prof[j][1], prof[j][0] - prof[j + 1][0]));
    function nrm(j, end) { if (!q.soft) return pn[j]; var a = pn[end ? j : j - 1] || pn[j], b = pn[end ? j + 1 : j] || pn[j]; return un(a[0] + b[0], a[1] + b[1]); }
    for (i = 0; i < n - 1; i++) {
      var A = pts[i], B = pts[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), c = q.cell === undefined ? 14 : typeof q.cell === "number" ? q.cell : q.cell[i], cut = Math.max(1, Math.ceil(L / c - 1e-6)), up = 0;
      for (j = 0; j < prof.length - 1; j++) {
        var P = prof[j], R = prof[j + 1], n0 = nrm(j, 0), n1 = nrm(j, 1), was = null, hi = up + Math.hypot(R[0] - P[0], R[1] - P[1]);
        for (var s = 0; s <= cut; s++) {
          var t = s / cut, x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t, mx = mit[i].x + (mit[i + 1].x - mit[i].x) * t, my = mit[i].y + (mit[i + 1].y - mit[i].y) * t, w = s === 0 && mit[i].soft ? mit[i].soft : s === cut && mit[i + 1].soft ? mit[i + 1].soft : sd[i];
          var a = k.vert([x + mx * P[0], P[1], y + my * P[0]], [w[0] * n0[0], n0[1], w[1] * n0[0]], m, [at + L * t, P[1] === R[1] ? up : P[1]]), b = k.vert([x + mx * R[0], R[1], y + my * R[0]], [w[0] * n1[0], n1[1], w[1] * n1[0]], m, [at + L * t, P[1] === R[1] ? hi : R[1]]);
          if (was) { k.tri(was[0], a, b); k.tri(was[0], b, was[1]); } was = [a, b];
        }
        up = hi;
      }
      at += L;
    }
  }
  // A level floor or roof of any outline, [u, o]
  function deck(k, pts, y, m) { k.extrude(pts, "y", y - 0.1, y, m, { open: true, caps: "front" }); }

  // ---------- green things
  // A bush: a dark heart, and sprigs all over it that are lighter toward the top
  function shrub(k, u, y, o, r, h, n, m) {
    var R = k.rnd, c = Math.round((n || 14 + r * 11.5) * 1.75), i; m = m === LEAF ? LAURELS : m === DARKLEAF ? YEWS : m === RUSTLEAF ? RUSTS.slice(2) : m === PLUM ? PLUMS.slice(1) : m || YEWS;
    sparse(k, Math.max(3, r * 2), function () {
      k.ball([u, y + h * 0.36, o], [r * 0.66, h * 0.40, r * 0.66], HEART, { n: 6 });
      for (i = 0; i < c; i++) {
        var a = i * 2.399 + R(), v = -0.8 + 1.8 * Math.pow((i + R()) / c, 0.9), s = Math.sqrt(Math.max(0.12, 1 - v * v)), d = [Math.sin(a) * s, v, Math.cos(a) * s], f = 0.66 + 0.30 * R(), dark = (0.75 - v) * 0.36 + 0.46 * R();
        sprig(k, [u + d[0] * r * f, y + h * (0.45 + 0.46 * d[1] * f), o + d[2] * r * f], k.unit([d[0] + (R() - 0.5) * 1.1, d[1] * 0.6 + 0.45 + (R() - 0.5) * 0.9, d[2] + (R() - 0.5) * 1.1]), leaning(k, d[0], d[2]), (0.36 + 0.14 * r) * (0.7 + 0.6 * R()), 0.56, m[Math.max(0, Math.min(m.length - 1, Math.floor(dark * m.length)))]);
      }
    });
  }
  function leafy(k) {
    if (k.leafy) return k.leafy; var R = k.rnd; k.rnd = T.random(4711); k.leafy = tile(k, 7, 3.5, 34, "#1b2412", function (c, w, h, r) {
      var i, x, y, l, g, b; c.fillStyle = "#141b0d"; c.fillRect(0, 0, w, h); for (i = 0; i < 2300; i++) { x = r() * w; y = r() * h; l = 2.2 + 4.4 * r(); g = r() * 3.1416; b = i / 2300; b = b * (0.55 + 0.45 * r()); c.fillStyle = "rgb(" + Math.round(24 + 66 * b) + "," + Math.round(33 + 76 * b) + "," + Math.round(16 + 30 * b) + ")"; c.beginPath(); c.ellipse(x, y, l, l * 0.52, g, 0, 6.2832); c.fill(); }
    }); k.rnd = R; return k.leafy;
  }
  function hedge(k, u0, u1, y, o, h, d, m, turned) {
    var n = Math.max(1, Math.round((u1 - u0) / 7.5)), i, t = leafy(k), a = u0 + 0.3, b = u1 - 0.3, H = y + h * 0.9, f = o + d / 2 - 0.25, e = o - d / 2 + 0.25; k.group(function () {
      for (i = 0; i < n; i++) { var p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n, uv = i % 2 ? [1, 0, 3, 2].map(function (j) { return t.uv[j]; }) : t.uv; k.face([p, y, f], [q, y, f], [q, H, f - 0.2], [p, H, f - 0.2], t.m, { uv: uv, cell: 9 }); k.face([p, H, f - 0.2], [q, H, f - 0.2], [q, H, e], [p, H, e], t.m, { uv: uv, cell: 9 }); }
      k.face([a, y, e], [a, y, f], [a, H, f - 0.2], [a, H, e], t.m, { uv: t.uv, cell: 9 }); k.face([b, y, f], [b, y, e], [b, H, e], [b, H, f - 0.2], t.m, { uv: t.uv, cell: 9 });
    }); for (i = 0; i < n; i++) k.leaves({ at: [u0 + (u1 - u0) * (i + 0.5) / n, y + h * 0.52, o], r: [(u1 - u0) / n * 0.62, h * 0.54, d * 0.56], n: turned ? 38 : 24, size: 0.78, m: m || LEAF, shell: 1, share: 6, keep: turned ? undefined : function (p) { return p[1] > y + 0.2 && p[2] > o - d * 0.35; } }); }
  // A clump of tall grass gone to straw
  function tuft(k, u, y, o, h, m) { m = m || REED; k.group(function () { for (var i = 0; i < 11; i++) { var g = i * 2.4 + k.rnd(), s = h * (0.24 + 0.42 * k.rnd()), x = Math.cos(g), z = Math.sin(g), t = h * (0.75 + 0.35 * k.rnd()), c = m[i % m.length], n = [x * 0.5, 0.6, z * 0.5]; k.tri(k.vert([u - z * 0.17, y, o + x * 0.17], n, c), k.vert([u + z * 0.17, y, o - x * 0.17], n, c), k.vert([u + x * s, y + t, o + z * s], n, c)); } }); }
  // A clump of feather grass: a fan of green blades, and taller stalks with fuzzy straw-colored plumes at their ends
  var STRAW = ["#8f7a52", "#a08a5f", "#7d6a47", "#6c5a3c"].map(function (c) { return M.paint(c, { rough: 1 }); }), BLADE = ["#5a6a34", "#6b7840", "#4b592f", "#7a7044"].map(function (c) { return M.paint(c, { rough: 0.95 }); });
  function plume(k, u, y, o, h) {
    k.group(function () {
      for (var i = 0; i < 48; i++) {
        var g = i * 2.399 + 0.6 * k.rnd(), tall = i % 5 > 1, r0 = h * 0.09 * k.rnd(), out = r0 + h * (tall ? 0.03 + 0.17 * k.rnd() : 0.16 + 0.24 * k.rnd()), t = h * (tall ? 0.76 + 0.26 * k.rnd() : 0.40 + 0.22 * k.rnd()), x = Math.cos(g), z = Math.sin(g), w = tall ? 0.022 : 0.06, n = leaning(k, x, z), a = [u + x * r0, y, o + z * r0], b = [u + x * out, y + t, o + z * out], c = tall ? BLADE[3] : BLADE[i % 4];
        k.tri(k.vert([a[0] - z * w - 0.02, a[1], a[2] + x * w], n, c), k.vert([a[0] + z * w + 0.02, a[1], a[2] - x * w], n, c), k.vert(b, n, c));
        if (tall) { var p = STRAW[(i >> 1) % 4], q = 0.70 + 0.05 * k.rnd(), m = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q], e = [(m[0] * 0.55 + b[0] * 0.45), (m[1] * 0.55 + b[1] * 0.45), (m[2] * 0.55 + b[2] * 0.45)], f = h * (0.011 + 0.005 * k.rnd()), v0 = k.vert(m, n, p), v2 = k.vert([b[0] + x * 0.05, b[1] + 0.12, b[2] + z * 0.05], n, p); k.tri(v0, k.vert([e[0] + f, e[1], e[2] + 0.3 * f], n, p), v2); k.tri(v0, v2, k.vert([e[0] - f, e[1], e[2] - 0.3 * f], n, p)); }
      }
    });
  }
  // A small tree in a bed: one stem, a round head
  var BARK = M.boards("#5a4a3a", { up: true, wear: 0.9 });
  function small(k, u, y, o, h, r, m, n) {
    var R = k.rnd, N = Math.round(9 + r), B = [], tot = 0; m = m === LEAF ? GREENS : m === RUSTLEAF ? RUSTS : m === PLUM ? PLUMS : m; n = n || 130;
    function at(b, t) { return [0, 1, 2].map(function (j) { return (1 - t) * (1 - t) * b.a[j] + 2 * t * (1 - t) * b.c[j] + t * t * b.e[j]; }); }
    function sliver(p, q, w) { var x = q[0] - p[0], z = q[1] - p[1], l = Math.hypot(x, z) || 1, a = -z / l * w, c = x / l * w, N3 = [0.1, 0.24, 0.96]; k.tri(k.vert([p[0] - a, p[1] - c, p[2]], N3, TWIG), k.vert([p[0] + a, p[1] + c, p[2]], N3, TWIG), k.vert(q, N3, TWIG)); }
    k.group(function () {
      k.tube([[u, y - 0.2, o], [u + 0.1, y + h * 0.4, o], [u - 0.12, y + h * 0.94, o + 0.1]], function (t) { return (0.08 + h * 0.008) * (1 - 0.82 * t); }, BARK, { n: 5, caps: false });
      for (var i = 0; i < N; i++) {
        var f = i / (N - 1), g = i * 2.399 + 0.7 * R(), a = y + h * (0.30 + 0.46 * f), q = r * (0.78 + 0.9 * f - 1.35 * f * f) * (0.82 + 0.36 * R()), up = q * (0.45 + 1.1 * f) * (0.8 + 0.4 * R()), x = Math.sin(g), z = Math.cos(g), b = { a: [u, a, o], c: [u + x * q * 0.55, a + up * 0.3, o + z * q * 0.55], e: [u + x * q, Math.min(y + h * 0.97, a + up), o + z * q], l: q + up * 0.5 }, v = at(b, 0.5);
        sliver(b.a, v, 0.075); sliver(v, b.e, 0.045); B.push(b);
      }
      B.push({ a: [u, y + h * 0.62, o], c: [u - 0.05, y + h * 0.8, o], e: [u - 0.12, y + h, o + 0.1], l: h * 0.26 });
    });
    B.forEach(function (b) { tot += b.l; }); var L0 = (0.50 + 0.04 * r) * Math.sqrt(Math.max(1, 170 / n)), mid = y + h * 0.5;
    sparse(k, Math.max(3.4, r * 0.85), function () { B.forEach(function (b) {
      for (var c = Math.round(n * 2.05 * b.l / tot), i = 0; i < c; i++) {
        var p = at(b, 0.24 + 0.80 * Math.pow(R(), 0.72)), w = (0.10 * r + 0.22) * (0.4 + 0.9 * R()), g = R() * 6.2832, v = R() * 2 - 1, s = Math.sqrt(1 - v * v); p = [p[0] + s * Math.sin(g) * w, p[1] + v * w * 0.8, p[2] + s * Math.cos(g) * w];
        var out = k.unit([p[0] - u, (p[1] - mid) * 0.7 + 0.3, p[2] - o]), deep = Math.hypot(p[0] - u, p[2] - o) / (r * 0.9), dark = R() * 0.8 + Math.max(0, 0.75 - deep) * 0.6;
        sprig(k, p, k.unit([out[0] * 0.5 + (R() - 0.5) * 1.8, 0.1 + (R() - 0.5) * 1.5, out[2] * 0.5 + (R() - 0.5) * 1.8]), facing(k, out), L0 * (0.7 + 0.6 * R()), 0.56, m[Math.min(m.length - 1, Math.floor(dark * m.length * 0.86))]);
      }
    }); });
  }
  // light to dark: what is outermost has the most of the sky, and turns first
  function tones(l) { return l.map(function (c) { return M.leaf(c, { kind: "broad", sway: 0.45, vary: 0.5 }); }); }
  var GREENS = tones(["#8d8a45", "#75803f", "#5c6e36", "#46572c", "#333f22"]), RUSTS = tones(["#b0652f", "#a04e2a", "#863b25", "#672d20", "#48221a"]), PLUMS = tones(["#6d3a42", "#582d37", "#45232c", "#331a21"]), LAURELS = tones(["#5f6d37", "#4f5e2f", "#414e28", "#323d1f"]), YEWS = tones(["#4c5b36", "#3e4b2b", "#323d24", "#26301b"]), HEART = M.paint("#222b17", { rough: 1 }), TWIG = M.paint("#40352b", { rough: 1 });
  // Whatever fn makes takes its light from few places, ft feet apart: a leaf that is never kept is the way in
  function sparse(k, ft, fn) { k.leaves({ at: [0, 0, 0], r: 1, n: 1, share: ft, m: LEAF, keep: function () { fn(); return false; } }); }
  // A few leaves on the end of a twig: one slice of the kit's picture of a spray, with its point at the middle of the spray. d: the way it grows; n: the way it
  // faces. L long, fat: half its width for a foot of length. facing: along the main direction of v, a little off, so that many share their light; leaning: up and toward the road,
  // because what faces straight up mirrors the pale sky when it is seen from low down
  var SLICES = [0.3, 1.35, 2.4, 3.45, 4.5, 5.55].map(function (a) { var c = Math.sin(a), s = Math.cos(a); return [[0.5, 0.5], [0.5 + c * 0.47 - s * 0.24, 0.5 + s * 0.47 + c * 0.24], [0.5 + c * 0.47 + s * 0.24, 0.5 + s * 0.47 - c * 0.24]]; });
  function facing(k, v) { var a = v.map(Math.abs), i = a[1] >= a[0] && a[1] >= a[2] ? 1 : a[0] > a[2] ? 0 : 2; return k.unit(v.map(function (x, h) { return h === i ? (x < 0 ? -1 : 1) : x * 0.24; })); }
  function leaning(k, x, z) { return k.unit([x * 0.24, 0.72, 0.72 + z * 0.12]); }
  function sprig(k, p, d, n, L, fat, m) {
    var R = k.rnd, q = SLICES[Math.floor(R() * 6)], e = [R() - 0.5, R() - 0.5, R() - 0.5], s = k.unit([d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]), w = L * fat, x = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L];
    k.tri(k.vert(p, n, m, q[0]), k.vert([x[0] + s[0] * w, x[1] + s[1] * w, x[2] + s[2] * w], n, m, q[1]), k.vert([x[0] - s[0] * w, x[1] - s[1] * w, x[2] - s[2] * w], n, m, q[2]));
  }

  // A young spruce: boughs in tiers round a dim core, each a drooping blade with a ragged edge
  var FIR = ["#3a4c31", "#30402a", "#475b3b"].map(function (c) { return M.paint(c, { rough: 1 }); }), FIRDIM = M.paint("#182013", { rough: 1 }), FIRIN = M.paint("#2a3823", { rough: 1 });
  function spruce(k, u, y, o, h, r) {
    k.group(function () {
      k.lathe([[0.22, y - 0.1], [0.2, y + h * 0.1]], u, o, BARK, { n: 5 }); k.lathe([[r * 0.34, y + h * 0.05], [r * 0.6, y + h * 0.12], [r * 0.34, y + h * 0.5], [0.05, y + h * 0.95]], u, o, FIRDIM, { n: 7 });
      var n = Math.max(9, Math.round(h * 1.25)), i, j; for (i = 0; i < n; i++) {
        var f = i / (n - 1), R = r * (0.05 + 0.95 * Math.pow(1 - f, 0.88)), c = Math.round(5 + 7 * (1 - f)), Y = y + h * (0.10 + 0.86 * f); for (j = 0; j < c; j++) {
          var g = (j + 0.8 * k.rnd()) / c * 6.2832 + i * 0.75, l = R * (0.78 + 0.36 * k.rnd()), x = Math.sin(g), z = Math.cos(g), dy = (k.rnd() - 0.5) * h * 0.03, dip = l * (0.2 + 0.18 * k.rnd()), w = 0.12 + l * 0.105, m = FIR[Math.floor(k.rnd() * 3)], N = [x * 0.55, 0.62, z * 0.55 + 0.15];
          var V = function (t, v, d, c) { return k.vert([u + x * l * t + z * v, Y + dy + l * 0.12 * (1 - t) - dip * t * t + (d || 0), o + z * l * t - x * v], N, c || m); }; k.tri(k.vert([u + x * l * 0.06, Y + dy, o + z * l * 0.06], N, FIRIN), V(0.5, w, 0, FIRIN), V(0.5, -w, 0, FIRIN)); k.tri(V(0.5, -w), V(0.5, w), V(1, 0));
          [-1, 1].forEach(function (e) { [0.34, 0.58].forEach(function (t) { var q = w * (0.9 + 0.8 * k.rnd()); k.tri(V(t - 0.08, e * w * 0.5), V(t + 0.12, e * w * 0.5), V(t + 0.22, e * (w * 0.6 + q), -0.13 * l * k.rnd())); }); });
        }
      }
    });
  }

  // ---------- street furniture
  // A square dark pole with a flat square head. y: the ground it stands on
  function pole(k, u, o, y, h, power, m) { m = m || IRON; k.group(function () { k.box(u - 0.2, u + 0.2, y, y + h, o - 0.2, o + 0.2, m, { all: true, cell: 9 }); k.box(u - 0.75, u + 0.75, y + h, y + h + 0.45, o - 0.75, o + 1.15, m, { all: true }); k.face([u - 0.6, y + h - 0.02, o - 0.5], [u + 0.6, y + h - 0.02, o - 0.5], [u + 0.6, y + h - 0.02, o + 1.0], [u - 0.6, y + h - 0.02, o + 1.0], LAMP); }); k.light(u, y + h - 0.4, o + 0.5, "#ffeacb", power === undefined ? 1.5 : power, { down: true, r: 0.5 }); k.halo(u, y + h - 0.2, o + 0.4, 1.9, "#fff0d8", 0.2); }
  // A steel handrail down a flight of steps: pts are its top points, a post under each
  function grab(k, pts, h, m, mid) { k.fine(60, function () { k.group(function () { k.tube(pts.map(function (p) { return [p[0], p[1] + h, p[2]]; }), 0.075, m || STEEL, { n: 4 }); if (mid) k.tube(pts.map(function (p) { return [p[0], p[1] + h * 0.5, p[2]]; }), 0.05, m || STEEL, { n: 3 }); pts.forEach(function (p) { k.rod([p[0], p[1] - 0.1, p[2]], [p[0], p[1] + h, p[2]], 0.065, m || STEEL, { n: 3 }); }); }); }); }
  // A plain steel fence with flat pickets. a, b: [u, o]
  function fence(k, a, b, y, h, m, gap, y2) { var x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z), n = Math.max(1, Math.round(l / (gap || 0.55))), i, up = (y2 === undefined ? y : y2) - y, big = Math.max(1, Math.round(6 / (gap || 0.55))); k.fine(60, function () { k.group(function () { k.at({ at: [a[0], y, a[1]], turn: -Math.atan2(z, x) * 180 / Math.PI }, function () { [[h - 0.16, h], [0.3, 0.42]].forEach(function (e) { k.extrude([[0, e[0]], [l, e[0] + up], [l, e[1] + up], [0, e[1]]], "o", -0.07, 0.07, m || IRON, { cell: 40 }); }); for (i = 0; i <= n; i++) { var c = l * i / n, v = up * i / n, p = i % big === 0 || i === n ? 0.09 : 0.035; quad(k, c - p, c + p, (p > 0.05 ? 0 : 0.4) + v, h - 0.1 + v, 0, m || IRON); } }); }); }); }

  // Pairs of glass doors in one wide opening, with a lit room behind them; the frames are flat, which is all that can be told from across the road.
  // {u: [from, to], y, h, n: how many pairs, o, frame, bar, scene, level, deep, side: glass beside or between that does not open}
  function doors(k, q) {
    var u0 = q.u[0], u1 = q.u[1], y = q.y, h = q.h, o = q.o || 0, n = q.n || 1, w = (u1 - u0) / n, f = q.frame || IRON, i, j; k.shop({ u: [u0, u1], y: [y, y + h], o: o - 0.1, frame: f, fw: 0.12, bulk: 0, parts: ["glass 1"], scene: q.scene || "lobby", level: q.level === undefined ? 1 : q.level, deep: q.deep || 30 });
    k.group(function () { for (i = 0; i <= n; i++) { var c = u0 + w * i; k.box(Math.max(u0, c - 0.17), Math.min(u1, c + 0.17), y, y + h, o - 0.15, o + 0.08, f, { skip: "top bottom", cell: 14 }); } for (i = 0; i < n; i++) { var a = u0 + w * i + 0.17, b = a + w - 0.34, m = (a + b) / 2; quad(k, a, b, y + h - 0.42, y + h, o + 0.01, f); quad(k, a, b, y, y + 0.55, o + 0.01, f); [[a, a + 0.3], [m - 0.34, m - 0.03], [m + 0.03, m + 0.34], [b - 0.3, b]].forEach(function (e) { quad(k, e[0], e[1], y + 0.55, y + h - 0.42, o + 0.01, f); }); quad(k, a + 0.3, m - 0.34, y + 3.2, y + 3.34, o + 0.05, q.bar || STEEL); quad(k, m + 0.34, b - 0.3, y + 3.2, y + 3.34, o + 0.05, q.bar || STEEL); } });
  }


  // ---------- windows
  // Who is in, and by what light. kind "home": bedrooms and flats; "work": offices, clinics, wards, under cooler light
  function rooms(k, list, on, kind) {
    list.forEach(function (q) {
      if (q.lit !== undefined) return; var a = k.rnd() / (on === undefined ? 0.6 : on), b = k.rnd(), c = k.rnd(); q.life = "";
      if (a > 1) { q.lit = 0; if (kind !== "work" && kind !== "guest" && b < 0.05) q.life = "string"; if (q.blind === undefined) q.blind = c < 0.5 ? 1 : c < 0.7 ? 3 : 0; return; }
      if (kind === "work") { q.lit = 0.55 + 0.75 * b; q.hue = c < 0.55 ? 0.74 + 0.16 * b : 0.35 + 0.3 * b; if (q.blind === undefined) q.blind = a < 0.4 ? 0 : a < 0.75 ? 1 : 3; return; }
      if (a < 0.24) { q.lit = 1.0 + 0.55 * b; q.hue = 0.48 + 0.23 * c; q.blind = 0; q.life = c < 0.45 ? "prints" : c < 0.72 ? "bunk" : "sill"; }
      else if (a < 0.42) { q.lit = 0.42 + 0.35 * b; q.hue = 0.05 + 0.25 * c; q.blind = c < 0.4 ? 3 : 0; q.life = c < 0.4 ? "" : c < 0.72 ? "desk" : "prints"; }
      else if (a < 0.58) { q.lit = 0.65 + 0.5 * b; q.hue = 0.25 + 0.4 * c; q.blind = 1; }
      else if (a < 0.70) { q.lit = 0.6 + 0.5 * b; q.hue = 0.2 + 0.4 * c; q.blind = 2; }
      else if (a < 0.84) { q.lit = 0.9 + 0.5 * b; q.hue = 0.4 + 0.3 * c; q.blind = 3; q.life = c < 0.4 ? "sill" : ""; }
      else if (a < 0.93) { q.lit = 0.38 + 0.25 * b; q.hue = 0.8; q.blind = c < 0.35 ? 3 : 0; }
      else { q.lit = 0.34 + 0.2 * b; q.hue = 0.1; q.blind = 0; q.life = "string"; }
      if (kind === "guest" && q.life !== "sill") { q.life = ""; if (!q.blind) q.blind = c < 0.5 ? 1 : 3; }
    });
    return list;
  }
  var BULB = M.light("#ffbf66", 6), BULB2 = [M.light("#ff5a3a", 5), M.light("#ffc24a", 6), M.light("#4fd07a", 4), M.light("#4a8cff", 5)], SCREEN = M.light("#8fb0e8", 0.8), PRINTS = ["#7a2f24", "#2c4a5c", "#c08a34", "#3d5a3a", "#8c8574", "#5a3558", "#b0603a", "#30343c"].map(function (c) { return M.light(c, 0.62); });
  // An undivided face is lit evenly, from its middle: on a big wall near a lamp that shows as blocks of light with hard edges. Inside this, faces
  // of at least a foot are lit at their corners, so that the light runs on from one to the next. g: how big an undivided piece may be; when(a, c): only these
  function even(k, g, fn, when) {
    var F = k.face; function len(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); } function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    k.face = function (a, b, c, d, m, o) {
      if (o && (o.uv || o.blend || o.noLight) || len(a, c) < 1 || when && !when(a, c)) return F(a, b, c, d, m, o);
      var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(n[0], n[1], n[2]), i, j, v = []; if (l < 1e-6) return F(a, b, c, d, m, o); n = [n[0] / l, n[1] / l, n[2] / l];
      var na = Math.max(1, Math.ceil(Math.max(len(a, b), len(d, c)) / g - 1e-6)), nb = Math.max(1, Math.ceil(Math.max(len(a, d), len(b, c)) / g - 1e-6)); for (j = 0; j <= nb; j++) for (i = 0; i <= na; i++) v.push(k.vert(mix(mix(a, b, i / na), mix(d, c, i / na), j / nb), n, m));
      for (j = 0; j < nb; j++) for (i = 0; i < na; i++) { var q = j * (na + 1) + i; k.tri(v[q], v[q + 1], v[q + na + 2]); k.tri(v[q], v[q + na + 2], v[q + na + 1]); }
    };
    fn(); k.face = F;
  }
  // A lawn or a grass slope, corners as for a face. Seen from low down grass shows its blades and not the sky, so its normals lean toward the road
  function sward(k, a, b, c, d, m, g, lean) {
    var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(n[0], n[1], n[2]), v = [], i, j; n = [n[0] / l, n[1] / l, n[2] / l + (lean || 0.55)]; l = Math.hypot(n[0], n[1], n[2]); n = [n[0] / l, n[1] / l, n[2] / l];
    var na = Math.max(1, Math.round(Math.hypot(x[0], x[1], x[2]) / g)), nb = Math.max(1, Math.round(Math.hypot(y[0], y[1], y[2]) / g));
    for (j = 0; j <= nb; j++) for (i = 0; i <= na; i++) { var s = i / na, t = j / nb; v.push(k.vert([0, 1, 2].map(function (e) { return (a[e] * (1 - s) + b[e] * s) * (1 - t) + (d[e] * (1 - s) + c[e] * s) * t; }), n, m)); }
    for (j = 0; j < nb; j++) for (i = 0; i < na; i++) { var q = j * (na + 1) + i; k.tri(v[q], v[q + 1], v[q + na + 2]); k.tri(v[q], v[q + na + 2], v[q + na + 1]); }
  }
  // A wall full of windows seen from across a road: the panes are real ones, set back in the wall, and the frames in front of them are flat.
  // Each window may have: across and up, the places of its bars from 0 to 1; sill, what its sill is made of; ac: true, or a part of its width; life, what stands against the light
  function wall(k, q, on, kind) {
    rooms(k, q.windows, on, kind); var g = k.group, o = q.o || 0; k.group = function () {}; if (q.even) even(k, q.cell || 14, function () { k.wall(q); }, function (a, c) { return Math.abs(a[2] - o) < 1e-4 && Math.abs(c[2] - o) < 1e-4 && (q.even === true || q.even(a, c)); }); else k.wall(q); k.group = g;
    k.group(function () { q.windows.forEach(function (e) { frame(k, e, o); }); });
  }
  function frame(k, e, o) {
    var f = e.fw || 0.2, d = e.deep === undefined ? 0.45 : e.deep, z = o - d + 0.10, m = e.frame || WHITE, r = e.y + e.h, a = e.u, b = e.u + e.w, w = e.w - f * 2, h = e.h - f * 2, bar = e.bar || f * 0.7, i, n, x, v;
    quad(k, a, a + f, e.y, r, z, m); quad(k, b - f, b, e.y, r, z, m); quad(k, a + f, b - f, e.y, e.y + f, z, m); quad(k, a + f, b - f, r - f, r, z, m);
    (e.across || []).forEach(function (t) { quad(k, a + f, b - f, e.y + e.h * t - bar / 2, e.y + e.h * t + bar / 2, z - 0.02, m); }); (e.up || []).forEach(function (t) { quad(k, a + e.w * t - bar / 2, a + e.w * t + bar / 2, e.y + f, r - f, z - 0.02, m); });
    if (e.sill) { k.face([a - 0.25, e.y - 0.4, o + 0.22], [b + 0.25, e.y - 0.4, o + 0.22], [b + 0.25, e.y, o + 0.22], [a - 0.25, e.y, o + 0.22], e.sill, { cell: 30 }); k.face([a - 0.25, e.y, o + 0.22], [b + 0.25, e.y, o + 0.22], [b + 0.05, e.y + 0.04, o - d + 0.1], [a - 0.05, e.y + 0.04, o - d + 0.1], e.sill, { cell: 30 }); }
    if (e.ac) { n = Math.min(2.3, e.w * 0.62); x = a + e.w * (typeof e.ac === "number" ? e.ac : 0.5); v = e.y + (e.acy || 0.1); k.box(x - n / 2, x + n / 2, v, v + 1.4, z, o + 0.55, WHITE, {}); quad(k, x - n / 2 + 0.15, x + n / 2 - 0.15, v + 0.2, v + 1.2, o + 0.57, GRILLE); }
    if (!e.life) return; z -= 0.03; a += f; v = e.y + f;
    if (e.life === "string") { n = Math.max(5, Math.round(w / 0.5)); x = k.rnd() < 0.25; for (i = 0; i < n; i++) { var t = (i + 0.5) / n, c = a + w * t, y = v + h - 0.25 - 0.42 * Math.abs(Math.sin(t * 6.2832)); quad(k, c - 0.08, c + 0.08, y - 0.08, y + 0.08, z, x ? BULB2[i % 4] : BULB); } }
    else if (e.life === "prints") { n = w > 3.6 ? 3 : 2; for (i = 0; i < n; i++) { x = a + w * (0.06 + (i + 0.35 * k.rnd()) * 0.9 / n); y = v + h * (0.55 + 0.12 * k.rnd()); quad(k, x, x + 0.55 + 0.45 * k.rnd(), y, y + 0.9 + 0.5 * k.rnd(), z, PRINTS[Math.floor(k.rnd() * 8)]); } }
    else if (e.life === "bunk") { y = v + h * (0.38 + 0.1 * k.rnd()); quad(k, a, a + w * 0.8, y, y + 0.16, z, SHADOW); quad(k, a, a + w * 0.78, y + 0.16, y + 0.5, z - 0.01, PRINTS[Math.floor(k.rnd() * 8)]); }
    else if (e.life === "desk") { x = a + w * (0.2 + 0.4 * k.rnd()); quad(k, x, x + 0.95, v + 0.25, v + 0.85, z, SCREEN); quad(k, x + 1.15, x + 1.45, v + 0.8, v + 1.05, z, LAMP); }
    else if (e.life === "sill") for (i = 0; i < 3; i++) { x = a + w * (0.08 + 0.3 * i + 0.1 * k.rnd()); quad(k, x, x + 0.25 + 0.3 * k.rnd(), v, v + 0.3 + 0.7 * k.rnd(), z + i * 0.004, i === 1 ? SHADOW : PRINTS[Math.floor(k.rnd() * 8)]); }
  }
  // An arched window in a square hole of a wall, the corners of the hole filled back in flush. rise: height of the arch
  function arched(k, q, o, m) {
    var d = q.deep === undefined ? 0.5 : q.deep, n = q.n || 8, sp = q.y + q.h - q.rise, a = k.bow(q.u, q.u + q.w, sp, q.rise, n), f = q.fw || 0.26, b = k.bow(q.u + f, q.u + q.w - f, sp, q.rise - f, n), z = o - d + 0.11, fr = q.frame || WHITE, i, top = q.y + q.h, g = k.group;
    k.group = function () {}; k.window({ u: q.u, y: q.y, w: q.w, h: q.h, deep: d, kind: "fixed", sill: false, lit: q.lit, hue: q.hue, blind: q.blind }, o); k.group = g;
    function fan(c, i0, i1) { var h = k.vert([c, top, o], [0, 0, 1], m), was; for (i = i0; i <= i1; i++) { var v = k.vert([a[i][0], a[i][1], o], [0, 0, 1], m); if (i > i0) k.tri(h, was, v); was = v; } }
    fan(q.u, 0, n / 2); fan(q.u + q.w, n / 2, n);
    k.group(function () {
      for (i = 0; i < n; i++) { k.face([b[i][0], b[i][1], z], [b[i + 1][0], b[i + 1][1], z], [a[i + 1][0], a[i + 1][1], z], [a[i][0], a[i][1], z], fr); k.face([a[i][0], a[i][1], o - d], [a[i + 1][0], a[i + 1][1], o - d], [a[i + 1][0], a[i + 1][1], o], [a[i][0], a[i][1], o], m); }
      quad(k, q.u, q.u + f, q.y, sp, z, fr); quad(k, q.u + q.w - f, q.u + q.w, q.y, sp, z, fr); quad(k, q.u + f, q.u + q.w - f, q.y, q.y + f, z, fr); (q.across || []).forEach(function (t) { quad(k, q.u + f, q.u + q.w - f, q.y + q.h * t - f / 2, q.y + q.h * t + f / 2, z - 0.02, fr); }); (q.up || []).forEach(function (t) { quad(k, q.u + q.w * t - f / 2, q.u + q.w * t + f / 2, q.y + f, q.y + q.h - f * 0.5 - (Math.abs(t - 0.5) * q.rise), z - 0.02, fr); });
      if (q.sill) k.box(q.u - 0.25, q.u + q.w + 0.25, q.y - 0.45, q.y, o - d, o + 0.24, q.sill);
    });
  }
  // A surface painted once and laid over many faces. draw(c, w, h, r) paints it; power: how brightly it shines
  // Seen from far off, a painted tile shows its smaller sizes, and those mix in whatever lies next to it on the sheet: a pale dash wherever two tiles meet. So each gets a
  // margin a dozen dots wide, with its ground color in it, or (wrap) with its own picture carried on. draw(c, w, h, r, seen): seen is the part [x0, y0, x1, y1] that shows
  function padded(k, w, h, res, q, draw, wrap) {
    var F = k.face, got, seed = Math.floor(k.rnd() * 1e6), p = Math.min(res, Math.max(9, Math.min(36, 110 / h)), Math.sqrt(150000 / (w * h))), mx = 12 / (w * p + 24), my = 12 / (h * p + 24), o = { u: 0, y: 0, w: w / (1 - 2 * mx), h: h / (1 - 2 * my), res: res, halo: 0 }, n = wrap ? 1 : 0, e; for (e in q) o[e] = q[e];
    o.draw = function (c, W, H) { var x = Math.round(W * mx), y = Math.round(H * my), a = W - 2 * x, b = H - 2 * y, i, j; if (q.back) { c.fillStyle = q.back; c.fillRect(0, 0, W, H); } for (i = -n; i <= n; i++) for (j = -n; j <= n; j++) { var X = x + i * a, Y = y + j * b; c.save(); c.translate(X, Y); c.beginPath(); c.rect(0, 0, a, b); c.clip(); draw(c, a, b, T.random(seed), [Math.max(0, -X), Math.max(0, -Y), Math.min(a, W - X), Math.min(b, H - Y)]); c.restore(); } };
    k.face = function (a, b, c, d, m, o) { got = { m: m, uv: o.uv }; }; k.sign(o); k.face = F;
    var a = got.uv, W = Math.round(Math.abs(a[1][0] - a[0][0]) * T.sheet.w), H = Math.round(Math.abs(a[3][1] - a[0][1]) * T.sheet.h), ex = Math.round(W * mx) / W, ey = Math.round(H * my) / H;
    got.uv = [[0, 0], [1, 0], [1, 1], [0, 1]].map(function (t) { var x = ex + (1 - 2 * ex) * t[0], y = ey + (1 - 2 * ey) * t[1]; return [a[0][0] + (a[1][0] - a[0][0]) * x, a[0][1] + (a[3][1] - a[0][1]) * y]; }); return got;
  }
  function tile(k, w, h, res, back, draw, power, wrap) { return padded(k, w, h, res, { thick: 0, back: back, color: back, power: power || 0 }, draw, wrap); }
  // Poured concrete: four slabs, each its own shade, saw cuts between them, tire marks, water stains, a crack or two
  function poured(k, S, tone) {
    var R = k.rnd, one = slab4(k, S, tone, false), r = T.random(Math.round(S * 977)); k.rnd = r; one.more = [one, slab4(k, S, tone, false), slab4(k, S, tone, true)]; k.rnd = R; return one;
  }
  function slab4(k, S, tone, crack) {
    return tile(k, S * 2, S * 2, 11, tone || "#a09b90", function (c, w, h, r) {
      var i, j, x, y, q, f = w / (S * 2), g, H = w / 2; c.fillStyle = tone || "#a09b90"; c.fillRect(0, 0, w, h);
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) { q = r() - 0.5; c.fillStyle = q > 0 ? "rgba(255,250,238," + 0.22 * q + ")" : "rgba(46,40,32," + -0.26 * q + ")"; c.fillRect(i * H, j * H, H, H); }
      for (i = 0; i < 16; i++) { x = r() * w; y = r() * h; q = (1 + 3.4 * r()) * f; g = c.createRadialGradient(x, y, 0, x, y, q); var a = 0.03 + 0.07 * r(), t = r() < 0.6 ? "52,45,36" : "240,234,220"; g.addColorStop(0, "rgba(" + t + "," + a + ")"); g.addColorStop(1, "rgba(" + t + ",0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      for (i = 0; i < 300; i++) { c.fillStyle = r() < 0.6 ? "rgba(44,38,30," + 0.13 * r() + ")" : "rgba(250,246,234," + 0.12 * r() + ")"; c.fillRect(r() * w, r() * h, 1 + 1.4 * r(), 1 + r()); }
      for (i = 0; i < h; i += 2) { c.fillStyle = "rgba(50,43,34," + 0.05 * r() + ")"; c.fillRect(0, i, w, 1); }
      if (crack) { c.strokeStyle = "rgba(40,34,28,0.42)"; c.lineWidth = 0.9; x = w * (0.15 + 0.2 * r()); y = 0; c.beginPath(); c.moveTo(x, y); while (y < H) { x += (r() - 0.45) * 1.6 * f; y += (0.5 + 1.1 * r()) * f; c.lineTo(x, Math.min(y, H)); } c.stroke(); }
      [0, 1].forEach(function (d) { [0, H, w].forEach(function (v) { var a = Math.max(1.2, 0.13 * f), b = Math.max(0.55, 0.045 * f); c.fillStyle = "rgba(38,33,27,0.20)"; if (d) c.fillRect(0, v - a, w, a * 2); else c.fillRect(v - a, 0, a * 2, h); c.fillStyle = "rgba(28,24,20,0.60)"; if (d) c.fillRect(0, v - b, w, b * 2); else c.fillRect(v - b, 0, b * 2, h); }); });
    });
  }
  // Lay it: squares of about S feet, each turned or not, their light shared at the corners so that no seams show
  function pour(k, t, S, u0, u1, o0, o1, y) {
    var a = Math.max(1, Math.round((u1 - u0) / S)), b = Math.max(1, Math.round((o1 - o0) / S)), i, j, n = [0, 1, 0], all = t.more || [t]; for (i = 0; i < a; i++) for (j = 0; j < b; j++) {
      var zz = k.rnd() * 4, z = Math.floor(zz), dc = (zz - z) * 7, t = all[dc > 6 ? all.length - 1 : dc > 3 ? all.length >> 1 : 0], x0 = u0 + (u1 - u0) * i / a, x1 = u0 + (u1 - u0) * (i + 1) / a, z0 = o0 + (o1 - o0) * j / b, z1 = o0 + (o1 - o0) * (j + 1) / b, v = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(function (p, e) { return k.vert([p[0], y, p[1]], n, t.m, t.uv[z < 2 ? (e + z * 2) % 4 : [1, 0, 3, 2][(e + (z - 2) * 2) % 4]]); }); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]);
    }
  }
  // Shredded bark: a dark bed of chips lying every way. Laid over a slope, its corners [u, y, o] given as for a face
  function bark(k, tone) { tone = tone || "#4a3524"; return tile(k, 6, 6, 42, tone, function (c, w, h, r) { c.fillStyle = tone; c.fillRect(0, 0, w, h); for (var i = 0; i < 1500; i++) { var x = r() * w, y = r() * h, l = 2 + 7 * r(), g = r() * 6.28, b = r(); c.strokeStyle = b < 0.45 ? "rgba(20,12,7," + (0.3 + 0.4 * r()) + ")" : b < 0.8 ? "rgba(122,86,56," + (0.25 + 0.4 * r()) + ")" : "rgba(168,132,92," + (0.2 + 0.4 * r()) + ")"; c.lineWidth = 0.8 + 1.6 * r(); [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]].forEach(function (d) { c.beginPath(); c.moveTo(x + d[0], y + d[1]); c.lineTo(x + d[0] + Math.cos(g) * l, y + d[1] + Math.sin(g) * l); c.stroke(); }); } }); }
  function strew(k, t, S, a, b, c, d) { function mix(p, q, f) { return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]; } var L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), H = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), nu = Math.max(1, Math.round(L / S)), nv = Math.max(1, Math.round(H / S)), i, j, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(function (v) { return v / l; }); for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) { var z = Math.floor(k.rnd() * 4), v = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(function (q, e) { return k.vert(mix(mix(a, b, q[0] / nu), mix(d, c, q[0] / nu), q[1] / nv), n, t.m, t.uv[(e + z) % 4]); }); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); } }
  // One sheet of glass, w by h feet, with a room behind it: lit 0 is dark, hue 0 warm to 1 cool, blind 0 none, 1 down, 2 curtain, 3 half
  function pane(w, h, lit, hue, blind, seed) { return { id: 6, raw: [w / 64, h / 64, hue], a: seed & 255, b: blind, d: Math.max(0, Math.min(255, Math.round(lit * 85))), e: 0, alb: [0.02, 0.02, 0.02], emit: lit > 0 ? (hue < 0.72 ? [1, 0.62, 0.32] : [0.8, 0.9, 1]).map(function (v) { return v * lit * 0.34; }) : null }; }
  // A wall of big panes in thin bars. us, ys: where the bars run; q: { nu, ny: panes to a room, on: how many rooms are lit, m, bar: half as wide as a bar, out }
  function curtain(k, us, ys, o, q) {
    var i, j, a, b, c, d, nu = q.nu || 1, ny = q.ny || 1, w = q.bar || 0.13, last = 0, at = 0; for (j = 0; j < ys.length - 1; j += ny) for (i = 0; i < us.length - 1; i += nu) {
      a = us[i]; b = us[Math.min(us.length - 1, i + nu)]; c = ys[j]; d = ys[Math.min(ys.length - 1, j + ny)]; var r = k.rnd(), e = k.rnd(), on = q.pick ? q.pick.indexOf(at) >= 0 : r < (q.on === undefined ? 0.3 : q.on) * (last ? 1.7 : 0.8); last = on; at++;
      k.face([a, c, o], [b, c, o], [b, d, o], [a, d, o], pane(b - a, d - c, on ? (0.35 + 0.75 * e) * (q.level || 1) : 0, q.warm ? 0.25 + 0.35 * e : 0.4 + 0.5 * k.rnd(), on ? (e < 0.4 ? 0 : e < 0.7 ? 3 : 1) : 0, Math.floor(k.rnd() * 256)), { uv: [[0, 0], [b - a, 0], [b - a, d - c], [0, d - c]], cell: 60 });
    }
    k.fine(60, function () { k.group(function () { a = us[0]; b = us[us.length - 1]; c = ys[0]; d = ys[ys.length - 1]; us.forEach(function (u) { k.box(u - w, u + w, c, d, o, o + (q.out || 0.28), q.m || SHADOW, { skip: "top bottom" }); }); ys.forEach(function (y) { quad(k, a, b, y - w, y + w, o + (q.out || 0.28) + 0.02, q.m || SHADOW); }); }); });
  }
  // Rain streaks, patches and mended cracks, painted thinly over a wall. draw(c, w, h, r) paints them; r: a random number maker
  function stains(k, u0, u1, y0, y1, o, draw) { var seed = Math.floor(k.rnd() * 1e6); k.sign({ cut: true, u: u0, y: y0, w: u1 - u0, h: y1 - y0, o: o, lift: 0.05, res: 9, cell: 16, color: "#5a4436", draw: function (c, w, h) { draw(c, w, h, T.random(seed)); } }); }
  // The dark runs that rain leaves under every ledge and coping. n: how many
  function streaks(n, dark) { return function (c, w, h, r) { for (var i = 0; i < n; i++) { var x = r() * w, l = h * (0.15 + 0.75 * r() * r()), s = w * (0.004 + 0.016 * r()), g = c.createLinearGradient(0, 0, 0, l), a = (dark || 0.32) * (0.4 + 0.6 * r()); g.addColorStop(0, "rgba(28,20,16," + a + ")"); g.addColorStop(1, "rgba(28,20,16,0)"); c.fillStyle = g; c.fillRect(x, 0, s, l); } }; }
  // A tall road lamp: a round steel pole with one long flat head reaching over the road
  function mast(k, u, o, h, power, reach) { var m = M.metal("#7e8480", { rough: 0.5 }), r = reach || 5; k.group(function () { k.rod([u, 0, o], [u, h, o], 0.36, m, { n: 6, r2: 0.2 }); k.lathe([[0.6, 0], [0.6, 0.5], [0.3, 0.7]], u, o, m, { n: 6 }); k.box(u - 0.09, u + 0.09, h - 0.35, h - 0.15, o, o + r, m, { all: true }); k.box(u - 0.55, u + 0.55, h - 0.4, h - 0.02, o + r - 0.6, o + r + 1.9, m, { all: true }); k.face([u - 0.42, h - 0.42, o + r - 0.4], [u + 0.42, h - 0.42, o + r - 0.4], [u + 0.42, h - 0.42, o + r + 1.7], [u - 0.42, h - 0.42, o + r + 1.7], M.light("#fff2d8", 6)); }); k.light(u, h - 0.8, o + r + 0.7, "#ffeccc", power === undefined ? 3 : power, { down: true, r: 0.6 }); k.halo(u, h - 0.5, o + r + 0.7, 2.6, "#fff2dc", 0.2); }
  // Bicycles, and hoops to lock them to
  function bike(k, u, o, turn, m) {
    k.at({ at: [u, 0, o], turn: turn }, function () {
      [-1.72, 1.72].forEach(function (c) { var a = [], b = [], i; for (i = 0; i <= 10; i++) { var g = i / 10 * 6.2832; a.push(k.vert([c + Math.cos(g) * 0.92, 1.12 + Math.sin(g) * 0.92, 0], [0, 0, 1], SHADOW)); b.push(k.vert([c + Math.cos(g) * 1.12, 1.12 + Math.sin(g) * 1.12, 0], [0, 0, 1], SHADOW)); } for (i = 0; i < 10; i++) { k.tri(a[i], b[i], b[i + 1]); k.tri(a[i], b[i + 1], a[i + 1]); } });
      function bar(a, b, r, q) { var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), p = -y / l * r, s = x / l * r; k.face([a[0] - p, a[1] - s, 0.03], [b[0] - p, b[1] - s, 0.03], [b[0] + p, b[1] + s, 0.03], [a[0] + p, a[1] + s, 0.03], q || m); }
      bar([-1.72, 1.12], [-0.15, 1.0], 0.05); bar([-0.15, 1.0], [1.05, 2.45], 0.06); bar([-0.62, 2.5], [1.08, 2.6], 0.06); bar([-0.15, 1.0], [-0.7, 2.95], 0.055); bar([-1.72, 1.12], [-0.55, 2.4], 0.045); bar([1.72, 1.12], [1.0, 3.05], 0.055); bar([-1.05, 3.0], [-0.4, 3.0], 0.09, SHADOW); k.box(0.86, 1.06, 3.02, 3.14, -0.8, 0.8, SHADOW, { skip: "left right" });
    });
  }
  var PAINTS = ["#5d1f1c", "#1f3a52", "#23262a", "#8f8d86", "#2f4a34", "#7a5a22"].map(function (c) { return M.paint(c, { rough: 0.35 }); });
  function rack(k, u, o, n, full, turn) { k.group(function () { for (var i = 0; i < n; i++) { var c = u + i * 2.6; k.tube([[c, 0, o - 1.1], [c, 2.6, o - 1.0], [c, 3.0, o - 0.5], [c, 3.0, o + 0.3], [c, 2.6, o + 0.8], [c, 0, o + 0.9]], 0.07, IRON, { n: 3, caps: false }); if (k.rnd() < (full === undefined ? 0.6 : full)) bike(k, c + 0.4, o - 0.1, (turn === undefined ? 82 : turn) + k.between(-6, 6), k.pick(PAINTS)); } }); }
  // A flag hanging in a light wind from the top of a pole at (u, y). cloth(i, j): the stuff of each piece, i of 5 away from the pole, j up from the foot; it may say how many rows it has
  function flag(k, u, y, o, w, h, cloth) { var n = cloth.rows || 3; function at(s, t) { return [u + s * w * 0.86 - 0.12 * w * s * (1 - t), y - h + t * h - s * w * 0.2 - 0.3 * Math.sin(s * 8), o + 0.09 * w * Math.sin(s * 9 + t * 1.4) * Math.min(1, s * 3)]; } k.group(function () { for (var i = 0; i < 6; i++) for (var j = 0; j < n; j++) { var m = cloth(i, j), v = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(function (q) { return k.vert(at(q[0] / 6, q[1] / n), [-0.24 * Math.cos(q[0] / 6 * 9), 0.1, 0.96], m, [q[0], q[1]]); }); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); } }); }
  var FLAGS = ["#97282f", "#cfc9bc", "#28345c"].map(function (c) { return M.cloth(c); });
  function STARS(i, j) { return i < 3 && j > 5 ? FLAGS[2] : FLAGS[j % 2]; } STARS.rows = 13;
  // A round trash can with a domed lid
  function bin(k, u, o, y, m) { y = y || 0; m = m || M.paint("#4a4644", { rough: 0.7 }); k.group(function () { k.lathe([[0.95, y], [1.15, y + 2.7], [1.22, y + 2.7], [1.22, y + 3.0], [1.05, y + 3.6], [0.5, y + 4.0], [0, y + 4.05]], u, o, m, { n: 9 }); quad(k, u - 0.55, u + 0.55, y + 3.05, y + 3.5, o + 1.13, SHADOW); }); }

  // ---------- the ground as it lies, taken off a picture from the air: u along the road, o out from it
  // Smooth runs joined at their ends, to one outline
  function loop(runs, n) { var out = []; runs.forEach(function (r) { var c = r.length > 2 ? k3(r, n || 3) : r; c.forEach(function (p, i) { var q = out[out.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.4) out.push(p); }); }); var a = out[0], b = out[out.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.4) out.pop(); return out; }
  function k3(p, n) { var o = [], i, j; for (i = 0; i < p.length - 1; i++) { var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (j = 0; j < n; j++) { var t = j / n, u = t * t, v = u * t; o.push([0, 1].map(function (h) { return 0.5 * (2 * b[h] + (c[h] - a[h]) * t + (2 * a[h] - 5 * b[h] + 4 * c[h] - d[h]) * u + (3 * b[h] - a[h] - 3 * c[h] + d[h]) * v); })); } } o.push(p[p.length - 1]); return o; }
  function within(pts, u, o) { var c = false, i, j; for (i = 0, j = pts.length - 1; i < pts.length; j = i++) { var a = pts[i], b = pts[j]; if ((a[1] > o) !== (b[1] > o) && u < (b[0] - a[0]) * (o - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function edgeway(pts, u, o) { var m = 1e9, i, j; for (i = 0, j = pts.length - 1; i < pts.length; j = i++) { var a = pts[j], b = pts[i], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * x + (o - a[1]) * y) / (x * x + y * y || 1))); m = Math.min(m, Math.hypot(u - a[0] - x * t, o - a[1] - y * t)); } return m; }
  // Any outline laid on one square grid, S feet to a square, so that pieces side by side share their light. y: a height, or how high it is at (u, o).
  // m: what it is made of, or a painted tile (see tile), one to a square. hide(u, o): true where something else covers it
  // ny: a height to take the shading from, if it is to look rounder than it lies. Slivers along the outline, and ground that falls away from the road and can be seen exactly
  // edge-on, flash up in a pixel now and then if their color runs from corner to corner: such pieces have one color and one light each, and keep still
  function thin(a, b, c) { var x = Math.hypot(b[0] - a[0], b[2] - a[2]), y = Math.hypot(c[0] - b[0], c[2] - b[2]), z = Math.hypot(a[0] - c[0], a[2] - c[2]); return Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / Math.max(x, y, z, 1e-6); }
  function falls(a, b, c) { var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], i; if (Math.abs(n[1]) < 1e-6) return false; for (i = -2; i < 8; i++) if ((-n[0] * Math.sin(i / 6) + n[2] * Math.cos(i / 6)) / n[1] < -0.006) return true; return false; }
  function ground(k, pts, y, mm, S, hide, ny) {
    var P = pts.map(function (p) { return [p[0], -p[1]]; }), n = P.length, i, j, a = 0, slope = typeof y === "function", f = slope ? level : function () { return y; }, T3 = [], L, g = 0, lean = typeof mm === "function" ? 0.55 : 0.24, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (i = 0; i < n; i++) { var q = P[(i + 1) % n]; a += P[i][0] * q[1] - q[0] * P[i][1]; x0 = Math.min(x0, P[i][0]); x1 = Math.max(x1, P[i][0]); y0 = Math.min(y0, P[i][1]); y1 = Math.max(y1, P[i][1]); } if (a < 0) P.reverse(); L = P.slice();
    // On the lines of the grid the height runs straight from corner to corner, but for the outline itself: so a cut square meets its whole neighbor without a gap
    function level(u, o) { var a = u / S, b = -o / S, i = Math.round(a), j = Math.round(b), p = Math.abs(a - i) < 1e-6, q = Math.abs(b - j) < 1e-6; if (p === q || edgeway(pts, u, o) < 0.01) return y(u, o); if (p) { j = Math.floor(b); b -= j; return y(u, -j * S) * (1 - b) + y(u, -(j + 1) * S) * b; } i = Math.floor(a); a -= i; return y(i * S, o) * (1 - a) + y((i + 1) * S, o) * a; }
    function turn(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    while (L.length > 3 && g++ < 3000) {                       // cut the outline into triangles, always at the shortest cut
      var best = -1, bl = 1e18; for (i = 0; i < L.length; i++) { var p = L[(i + L.length - 1) % L.length], b = L[i], c = L[(i + 1) % L.length]; if (turn(p, b, c) <= 1e-6) continue; var d = (c[0] - p[0]) * (c[0] - p[0]) + (c[1] - p[1]) * (c[1] - p[1]); if (d >= bl) continue; var ok = true; for (j = 0; j < L.length; j++) { var v = L[j]; if (v === p || v === b || v === c) continue; if (turn(p, b, v) > -1e-6 && turn(b, c, v) > -1e-6 && turn(c, p, v) > -1e-6) { ok = false; break; } } if (ok) { best = i; bl = d; } }
      if (best < 0) best = 0; T3.push([L[(best + L.length - 1) % L.length], L[best], L[(best + 1) % L.length]]); L.splice(best, 1);
    }
    T3.push(L);
    function cut(poly, w, at, up) { var out = [], i; for (i = 0; i < poly.length; i++) { var a = poly[i], b = poly[(i + 1) % poly.length], da = up ? at - a[w] : a[w] - at, db = up ? at - b[w] : b[w] - at; if (da >= 0) out.push(a); if (da > 0 && db < 0 || da < 0 && db > 0) { var t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; }
    function box(p, cx, cy) { return cut(cut(cut(cut(p, 0, cx, 0), 0, cx + S, 1), 1, cy, 0), 1, cy + S, 1); }
    function thick(a, b, c) { return turn(a, b, c) / Math.sqrt(Math.max((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]), (c[0] - b[0]) * (c[0] - b[0]) + (c[1] - b[1]) * (c[1] - b[1]), (a[0] - c[0]) * (a[0] - c[0]) + (a[1] - c[1]) * (a[1] - c[1]), 1e-9)); }
    // Which corners make its triangles: a fan from the best corner, or, where no corner sees all the others, one ear after the other
    function split(p) {
      var n = p.length, best = -1, got = null, a, i; for (a = 0; a < n; a++) { var low = 1e9, l = []; for (i = 1; i < n - 1; i++) { var b = (a + i) % n, c = (b + 1) % n, t = thick(p[a], p[b], p[c]); if (t < -1e-6) { low = -1; break; } low = Math.min(low, t); l.push([a, b, c]); } if (low > best) { best = low; got = l; } } if (got) return got;
      var L = p.map(function (e, i) { return i; }), out = []; while (L.length > 3) { var top = 1e-6, at = -1, m = L.length; for (i = 0; i < m; i++) { var A = L[(i + m - 1) % m], B = L[i], C = L[(i + 1) % m], h = thick(p[A], p[B], p[C]); if (h <= top) continue; if (L.some(function (e) { return e !== A && e !== B && e !== C && turn(p[A], p[B], p[e]) > -1e-6 && turn(p[B], p[C], p[e]) > -1e-6 && turn(p[C], p[A], p[e]) > -1e-6; })) continue; top = h; at = i; } if (at < 0) return null; m = L.length; out.push([L[(at + m - 1) % m], L[at], L[(at + 1) % m]]); L.splice(at, 1); }
      out.push(L); return out;
    }
    function area(p) { var a = 0, i; for (i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
    function whole(X, Y) {                                      // null if it does not come out right: then the outline's own triangles do
      var p = box(P, X, Y).filter(function (e, i, l) { var q = l[(i + 1) % l.length]; return Math.abs(e[0] - q[0]) + Math.abs(e[1] - q[1]) > 1e-7; }); if (p.length < 3) return []; var a = area(p), t = split(p), s = 0; if (!t) return null; t.forEach(function (e) { s += Math.abs(turn(p[e[0]], p[e[1]], p[e[2]])) / 2; }); return Math.abs(s - a) > 0.002 * a + 1e-4 ? null : [p];
    }
    // One color and one light for a whole triangle, lit as the ground round it is. Light is shared square by square: take the smallest square that holds all three corners
    function still(A, B, C, m, n, U) {
      for (var g = 2.5, w; g < 90; g *= 1.2) { if (Math.floor((A[0] + 0.01371) / g) !== Math.floor((B[0] + 0.01371) / g) || Math.floor((A[0] + 0.01371) / g) !== Math.floor((C[0] + 0.01371) / g) || Math.floor((A[2] + 0.00731) / g) !== Math.floor((B[2] + 0.00731) / g) || Math.floor((A[2] + 0.00731) / g) !== Math.floor((C[2] + 0.00731) / g)) continue; w = [0.5, 1.2].filter(function (d) { var y = Math.floor((A[1] + 0.02113) / d); return y === Math.floor((B[1] + 0.02113) / d) && y === Math.floor((C[1] + 0.02113) / d); })[0]; if (!w) break;
        var draw = function () { k.fine(w < 1 ? g / 1.25 * 2.6 : g / 3 * 2.6, function () { k.tri(k.vert(A, n, m, U[0]), k.vert(B, n, m, U[1]), k.vert(C, n, m, U[2])); }); }; if (w < 1) draw(); else k.group(draw); return; }
      k.face(A, B, C, C, m, { cell: 1e4, uv: [U[0], U[1], U[2], U[2]] });
    }
    for (var ci = Math.floor(x0 / S); ci * S < x1; ci++) for (var cj = Math.floor(y0 / S); cj * S < y1; cj++) {
      var X = ci * S, Y = cj * S, sq = [[X, Y], [X + S, Y], [X + S, Y + S], [X, Y + S]], hid = 0; if (hide) { sq.concat([[X + S / 2, Y + S / 2]]).forEach(function (p) { if (hide(p[0], -p[1])) hid++; }); if (hid === 5) continue; }
      var edge = false; for (i = 0; i < n && !edge; i++) { var A = P[i], B = P[(i + 1) % n]; if (Math.max(A[0], B[0]) < X || Math.min(A[0], B[0]) > X + S || Math.max(A[1], B[1]) < Y || Math.min(A[1], B[1]) > Y + S) continue; var s0 = 0, s1 = 1, dx = B[0] - A[0], dy = B[1] - A[1]; [[-dx, A[0] - X], [dx, X + S - A[0]], [-dy, A[1] - Y], [dy, Y + S - A[1]]].forEach(function (e) { if (Math.abs(e[0]) < 1e-9) { if (e[1] < 0) s1 = -1; } else { var r = e[1] / e[0]; if (e[0] < 0) s0 = Math.max(s0, r); else s1 = Math.min(s1, r); } }); if (s0 < s1) edge = true; }
      var dc = T.random((ci * 7919 + cj * 104729) | 0), z = Math.floor(dc() * 4), tone = typeof mm === "function", m = tone ? 0 : mm.length ? mm[Math.floor(dc() * mm.length)] : mm, got = edge ? whole(X, Y) || T3.map(function (t) { return box(t, X, Y); }) : within(pts, X + S / 2, -Y - S / 2) ? [sq] : [];
      got.forEach(function (p) {
        if (p.length < 3) return; var ar = 0, i; for (i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; ar += p[i][0] * q[1] - q[0] * p[i][1]; } if (ar < 0.02) return;
        if (m.film) {                                         // laid thin over what is there already, one picture to several squares
          var G = m.film, W = G.uv, c = p.map(function (e) { return [e[0], f(e[0], -e[1]), -e[1]]; }), w = p.map(function (e) { var s = (((ci % m.span) + m.span) % m.span + (e[0] - X) / S) / m.span, r = (((cj % m.span) + m.span) % m.span + (e[1] - Y) / S) / m.span; return [0, 1].map(function (h) { return W[0][h] + (W[1][h] - W[0][h]) * s + (W[3][h] - W[0][h]) * r; }); });
          if (p === sq) k.face(c[0], c[1], c[2], c[3], G.m, { uv: w, blend: true, cell: 1e4 }); else (split(p) || []).forEach(function (e) { if (thin(c[e[0]], c[e[1]], c[e[2]]) > 0.2) k.face(c[e[0]], c[e[1]], c[e[2]], c[e[2]], G.m, { uv: [w[e[0]], w[e[1]], w[e[2]], w[e[2]]], blend: true, cell: 1e4 }); }); return;
        }
        var N = ny || y, at = p.map(function (e) { return [e[0], f(e[0], -e[1]), -e[1]]; }), uv = p.map(function (e) { if (!(m && m.uv)) return [e[0], -e[1]]; var U = m.uv, s = (e[0] - X) / S, r = (e[1] - Y) / S, a = U[z], b = U[(z + 1) % 4], d = U[(z + 3) % 4]; return [a[0] + (b[0] - a[0]) * s + (d[0] - a[0]) * r, a[1] + (b[1] - a[1]) * s + (d[1] - a[1]) * r]; }), v = [];
        function lay(u, o) { var n = slope ? [N(u - 1, o) - N(u + 1, o), 2, N(u, o - 1) - N(u, o + 1) + 2 * lean] : [0, 1, lean], l = Math.hypot(n[0], n[1], n[2]); return [n[0] / l, n[1] / l, n[2] / l]; }
        function V(i) { if (v[i] !== undefined) return v[i]; var u = p[i][0], o = -p[i][1]; return (v[i] = k.vert(at[i], lay(u, o), tone ? mm(u, o) : m.uv ? m.m : m, uv[i])); }
        (split(p) || p.slice(2).map(function (e, i) { return [0, i + 1, i + 2]; })).forEach(function (e) {
          var A = at[e[0]], B = at[e[1]], C = at[e[2]], t = thin(A, B, C), u = (A[0] + B[0] + C[0]) / 3, o = (A[2] + B[2] + C[2]) / 3; if (t < 0.015) return;
          if (t > 0.8 && !(slope && falls(A, B, C))) k.tri(V(e[0]), V(e[1]), V(e[2])); else still(A, B, C, tone ? mm(u, o) : m.uv ? m.m : m, lay(u, o), [uv[e[0]], uv[e[1]], uv[e[2]]]);
        });
      });
    }
  }
  // Grass that is greener here and drier there, the color running on from corner to corner. seed: another lawn, other patches
  function turf(seed, dry) {
    var G = ["#3f542a", "#465c2d", "#4c6330", "#526633", "#596a36", "#636c3b", "#6c6f41"].map(function (c) { return M.grass(c); }); function h(i, j) { return T.random((i * 73856093 ^ j * 19349663 ^ seed * 83492791) | 0)(); }
    function soft(x, y) { var i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; }
    return function (u, o) { var v = 0.62 * soft(u / 31, o / 31) + 0.38 * soft(u / 13 + 50, o / 13) + (dry || 0); return G[Math.max(0, Math.min(6, Math.floor((v - 0.2) / 0.6 * 7)))]; };
  }
  // Rolling ground as it lies once it is laid out in squares of S feet, so that lawns, walks and what stands on them agree about where the ground is
  function laid(f, S) { return function (u, o) { var i = Math.floor(u / S), j = Math.floor(-o / S), s = u / S - i, r = -o / S - j, a = f(i * S, -j * S), b = f((i + 1) * S, -j * S), c = f((i + 1) * S, -(j + 1) * S), d = f(i * S, -(j + 1) * S); return s >= r ? a + (b - a) * s + (c - b) * r : a + (c - d) * s + (d - a) * r; }; }
  // A lawn: a hand's breadth over the pavement round it, shaded as if it swelled a little toward its middle
  function lawn(k, pts, m, S, y, swell, base) { y = y === undefined ? 0.24 : y; var h = swell === undefined ? 0.7 : swell, B = base || function () { return 0; }; ground(k, pts, function (u, o) { return B(u, o) + y; }, m, S || 13, null, function (u, o) { var d = Math.min(1, (within(pts, u, o) ? edgeway(pts, u, o) : 0) / 16); return B(u, o) + y + h * d * (2 - d); }); k.group(function () { var i, a = 0, n = pts.length, P = pts; for (i = 0; i < n; i++) a += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1]; if (a > 0) P = pts.slice().reverse();
    // the rim slopes a little, so that snow lies on it as well
    function out(i) { var p = P[(i + n - 1) % n], q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [P[i][0] - (q[1] - p[1]) / l * y * 1.5, P[i][1] + (q[0] - p[0]) / l * y * 1.5]; }
    for (i = 0; i < n; i++) { var j = (i + 1) % n, p = P[i], q = P[j]; if (q[0] - p[0] < 0.2) continue; var f = out(i), g = out(j); k.face([f[0], B(f[0], f[1]), f[1]], [g[0], B(g[0], g[1]), g[1]], [q[0], B(q[0], q[1]) + y, q[1]], [p[0], B(p[0], p[1]) + y, p[1]], SOD, { cell: 60 }); } }); }
  var SOD = M.paint("#39402a", { rough: 1 });
  // What keeps mown grass from looking like felt: tufts, thin spots and clover, a stray leaf here and there. One picture, two squares of S feet across, that joins up with itself
  function mottled(k, S) {
    return k.mott || (k.mott = { span: 2, film: decal(k, S * 2, S * 2, 9, function (c, w, h, r, z) {
      var f = w / (S * 2), A = S * S / 169, i, G = ["150,92,40", "120,66,34", "176,122,52", "98,58,30"];
      function spot(x, y, q, col, a, hard) { for (var i = -1; i < 2; i++) for (var j = -1; j < 2; j++) { var X = x + i * w, Y = y + j * h; if (X + q < z[0] || X - q > z[2] || Y + q < z[1] || Y - q > z[3]) continue; if (hard) { c.fillStyle = "rgba(" + col + "," + a + ")"; c.beginPath(); c.ellipse(X, Y, q, q * 0.6, x, 0, 6.2832); c.fill(); continue; } var g = c.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, "rgba(" + col + "," + a + ")"); g.addColorStop(1, "rgba(" + col + ",0)"); c.fillStyle = g; c.fillRect(X - q, Y - q, q * 2, q * 2); } }
      for (i = 0; i < 26 * A; i++) spot(r() * w, r() * h, (2 + 3 * r()) * f, r() < 0.6 ? "24,34,12" : "150,140,84", 0.10 + 0.10 * r());
      for (i = 0; i < 1500 * A; i++) spot(r() * w, r() * h, (0.22 + 0.75 * r() * r()) * f, r() < 0.72 ? "16,24,8" : "158,156,92", 0.14 + 0.26 * r());
      for (i = 0; i < 46 * A; i++) spot(r() * w, r() * h, (0.10 + 0.07 * r()) * f, G[Math.floor(r() * 4)], 0.75, true);
    }, true) });
  }
  // A tub of red cannas as the plaza has them in fall: broad blades up tall stems, a few with a slim spike of flowers left, small stuff hanging over the rim
  var BLADES = ["#4a5729", "#3d4a23", "#323e1e", "#402f22", "#381f22", "#5a5a2c"].map(function (c) { return M.paint(c, { rough: 0.9 }); }), CANNA = ["#a3221f", "#8a151b", "#6c0f16"].map(function (c) { return M.leaf(c, { kind: "broad" }); }), TRAIL = ["#8c9378", "#5d6b42", "#6f7a55", "#454f31"].map(function (c) { return M.leaf(c, { kind: "broad" }); }), TUB = M.paint("#2a2926", { rough: 0.6 }), EARTH = M.paint("#241a13", { rough: 1 });
  function cannas(k, u, y, o, red) {
    var R = k.rnd, i, j; k.lathe([[1.5, y], [2.05, y + 2.5], [2.2, y + 2.55], [2.2, y + 2.9], [1.95, y + 2.9], [1.95, y + 2.7], [0, y + 2.75]], u, o, TUB, { n: 12 });
    sparse(k, 3, function () {
      for (i = 0; i < 11; i++) {
        var g = i * 2.4 + R(), q = i < 3 ? 0.45 : 1.25, a = [u + Math.sin(g) * q, y + 2.7, o + Math.cos(g) * q], H = (i < 3 ? 4.4 : 3.5) * (0.82 + 0.3 * R()), lx = Math.sin(g) * q * 0.45, lz = Math.cos(g) * q * 0.45, m = BLADES[Math.floor(R() * 6)], S3 = [0.05, 0.2, 0.97];
        k.tri(k.vert([a[0] - 0.07, a[1], a[2]], S3, m), k.vert([a[0] + 0.07, a[1], a[2]], S3, m), k.vert([a[0] + lx, a[1] + H, a[2] + lz], S3, m));
        for (j = 0; j < 6; j++) {
          var t = 0.10 + 0.145 * j + 0.05 * R(), c = [a[0] + lx * t, a[1] + H * t, a[2] + lz * t], b = g + j * 2.5 + 0.8 * R(), L = (1.95 - 0.13 * j) * (0.8 + 0.35 * R()), w = L * (0.17 + 0.05 * R()), dx = Math.sin(b), dz = Math.cos(b), up = 0.85 + 0.25 * j * R(), e = Math.hypot(1, up), v = L * 0.5 / e, tip = [c[0] + dx * L * 0.86, c[1] + L * (0.24 + 0.09 * j), c[2] + dz * L * 0.86], M1 = [c[0] + dx * v, c[1] + up * v, c[2] + dz * v], n = leaning(k, dx, dz), mm = BLADES[Math.floor(R() * 6)], A = k.vert(c, n, mm), P = k.vert([M1[0] - dz * w, M1[1], M1[2] + dx * w], n, mm), Q = k.vert([M1[0] + dz * w, M1[1], M1[2] - dx * w], n, mm); k.tri(A, P, Q); k.tri(P, k.vert(tip, n, mm), Q);
        }
        if (i < (red ? 6 : 1)) for (j = 0; j < 7; j++) { var h = R() * 0.9, z = R() * 6.2832, D = [Math.sin(z), 0.5 + R(), Math.cos(z)]; sprig(k, [a[0] + lx, a[1] + H * 0.97 + h, a[2] + lz], k.unit(D), leaning(k, D[0], D[2]), 0.36 - 0.14 * h, 0.5, CANNA[Math.floor(R() * 3)]); }
      }
      for (i = 0; i < 64; i++) { var s = R() * 6.2832, r1 = 1.5 + 0.8 * R(), d = [Math.sin(s), -0.5 + 0.9 * R(), Math.cos(s)]; sprig(k, [u + d[0] * r1, y + 2.75 + 0.25 * R(), o + d[2] * r1], k.unit(d), leaning(k, d[0], d[2]), 0.5 + 0.3 * R(), 0.5, TRAIL[Math.floor(R() * 4)]); }
    });
  }
  // River pebbles as they fill a bed at the foot of a wall, one tile to a square of S feet
  function pebbles(k, S) { return tile(k, S, S, 15, "#4a4a48", function (c, w, h, r) { var f = w / S, i, G = ["#6d6c68", "#8b8983", "#57575a", "#a19c91", "#74695c", "#494a4d"]; c.fillStyle = "#26262a"; c.fillRect(0, 0, w, h); for (i = 0; i < 2100; i++) { var l = (0.13 + 0.15 * r()) * f; c.fillStyle = G[Math.floor(r() * 6)]; c.beginPath(); c.ellipse(r() * w, r() * h, l, l * (0.6 + 0.3 * r()), r() * 3.14, 0, 6.2832); c.fill(); } }); }
  // What a young tree has let fall, lying thickest at its foot, w feet across. H(u, o): how high the ground is there
  function fallen(k, u, o, w, H) {
    var t = k.litter || (k.litter = decal(k, 14, 14, 13, function (c, W, Q, r) { var f = W / 14, i, G = ["#a5642a", "#b98232", "#7d4424", "#94512a", "#c2963c", "#5f3a22"]; for (i = 0; i < 330; i++) { var g = r() * 6.2832, d = Math.pow(r(), 0.72) * 6.6 * f, l = (0.10 + 0.08 * r()) * f; c.fillStyle = G[Math.floor(r() * 6)]; c.beginPath(); c.ellipse(W / 2 + Math.cos(g) * d, Q / 2 + Math.sin(g) * d, l, l * 0.6, r() * 3.14, 0, 6.2832); c.fill(); } })), z = Math.floor(k.rnd() * 4), U = [0, 1, 2, 3].map(function (i) { return t.uv[(i + z) % 4]; }), n = 3, i, j;
    function at(i, j) { var x = u + (i / n - 0.5) * w, y = o + (0.5 - j / n) * w; return [x, H(x, y) + 0.09, y]; } function uv(i, j) { var s = i / n, r = j / n; return [0, 1].map(function (h) { return (U[0][h] * (1 - s) + U[1][h] * s) * (1 - r) + (U[3][h] * (1 - s) + U[2][h] * s) * r; }); }
    k.group(function () { for (i = 0; i < n; i++) for (j = 0; j < n; j++) k.face(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), t.m, { uv: [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)], blend: true, cell: 30 }); });
  }

  // ---------- a parked car as it looks from across a road: one smooth skin, dark glass, four wheels, its lamps. It lies along u with its nose to the right
  var PAINT = ["#8d9194", "#202327", "#cfcfca", "#43484e", "#5e1b1b", "#1c2f4b", "#b4b6b4", "#101215", "#6b6f70", "#2f4a5e", "#7d1f20", "#d6d4cb"].map(function (c) { return M.car(c); }), TIRE = M.paint("#0b0b0c", { rough: 0.8 }), HUBCAP = M.metal("#8b8f92", { rough: 0.35 }), REDLENS = M.paint("#7a1410", { rough: 0.2 }), LENS = M.paint("#c9ccca", { rough: 0.15 }), PLATE = M.paint("#b8bcc0", { rough: 0.5 }), CARGLASS = { id: 6, raw: [0.05, 0.05, 0.4], a: 0, b: 0, d: 0, e: 0, alb: [0.02, 0.02, 0.02], emit: null };
  // station: [along, half width, sill, shoulder, middle]; cab: [foot of the windshield, its top, the roof's back end, the foot of the back glass], each [along, height, half width]
  var AUTOS = {
    sedan: { s: [[7.9, 2.1, 1.1, 1.75, 1.9], [7.45, 2.72, 0.75, 2.15, 2.4], [5.9, 2.98, 0.7, 2.6, 2.85], [2.9, 3.03, 0.7, 2.95, 3.2], [-3.4, 3.03, 0.7, 3.1, 3.3], [-5.5, 2.98, 0.7, 3.15, 3.4], [-7.3, 2.8, 0.85, 3.05, 3.25], [-7.9, 2.45, 1.25, 2.5, 2.6]], c: [[3.1, 3.15, 2.5], [0.8, 4.66, 2.0], [-2.7, 4.66, 2.0], [-5.3, 3.36, 2.42]], w: [4.75, -4.45], b: -0.9 },
    suv: { s: [[7.7, 2.3, 1.3, 2.3, 2.45], [7.3, 2.9, 0.9, 2.95, 3.15], [5.8, 3.08, 0.85, 3.3, 3.55], [3.3, 3.1, 0.85, 3.5, 3.75], [-3.4, 3.1, 0.85, 3.6, 3.75], [-6.9, 3.05, 0.9, 3.6, 3.7], [-7.6, 2.8, 1.2, 3.2, 3.2]], c: [[3.4, 3.65, 2.66], [1.5, 5.55, 2.2], [-6.3, 5.6, 2.2], [-7.35, 3.6, 2.62]], w: [4.75, -4.7], b: -1.0, b2: -4.2 },
    pickup: { s: [[9.4, 2.5, 1.6, 2.9, 3.0], [9.0, 3.1, 1.1, 3.4, 3.6], [7.4, 3.25, 1.05, 3.75, 4.0], [4.4, 3.28, 1.05, 3.95, 4.15], [-3.4, 3.28, 1.05, 4.0, 4.05], [-8.8, 3.25, 1.05, 4.0, 4.0], [-9.4, 3.1, 1.5, 3.6, 3.6]], c: [[4.5, 4.05, 2.8], [2.7, 6.05, 2.3], [-2.4, 6.05, 2.3], [-2.9, 4.05, 2.8]], w: [6.0, -5.7], b: 0.1, bed: [-3.2, -9.0] },
    hatch: { s: [[7.0, 2.1, 1.1, 1.9, 2.05], [6.55, 2.7, 0.8, 2.35, 2.6], [5.0, 2.9, 0.75, 2.8, 3.05], [2.9, 2.93, 0.75, 3.05, 3.3], [-3.0, 2.93, 0.75, 3.25, 3.4], [-6.3, 2.8, 0.8, 3.3, 3.4], [-7.0, 2.5, 1.2, 2.7, 2.7]], c: [[3.2, 3.2, 2.45], [1.0, 4.9, 2.0], [-4.4, 4.9, 1.95], [-6.4, 3.3, 2.35]], w: [4.3, -4.2], b: -0.8 }
  };
  function auto(k, u, o, turn, kind, m) {
    var A = AUTOS[kind]; k.fine(60, function () { k.group(function () { k.at({ at: [u, 0, o], turn: turn }, function () {
      var lo = A.s, c = A.c, n = lo.length, e = lo[n - 1], h = lo[0]; k.loft(lo.map(function (s) { var w = s[1], y = s[3]; return [[s[0], s[2], -w * 0.94], [s[0], (s[2] + y) * 0.52, -w], [s[0], y - 0.28, -w * 0.985], [s[0], y, -w * 0.88], [s[0], s[4], 0], [s[0], y, w * 0.88], [s[0], y - 0.28, w * 0.985], [s[0], (s[2] + y) * 0.52, w], [s[0], s[2], w * 0.94]]; }), m, { closed: false, flip: true });
      k.face([e[0], e[2], -e[1] * 0.94], [e[0], e[2], e[1] * 0.94], [e[0], e[3], e[1] * 0.88], [e[0], e[3], -e[1] * 0.88], m); k.face([h[0], h[2], h[1] * 0.94], [h[0], h[2], -h[1] * 0.94], [h[0], h[3], -h[1] * 0.88], [h[0], h[3], h[1] * 0.88], M.paint("#17181a", { rough: 0.5 }));
      function P(i, s, dy, dw) { return [c[i][0], c[i][1] + (dy || 0), s * (c[i][2] + (dw || 0))]; } k.face(P(0, 1), P(0, -1), P(1, -1), P(1, 1), CARGLASS); k.face(P(3, -1), P(3, 1), P(2, 1), P(2, -1), CARGLASS);
      [1, -1].forEach(function (s) {
        function F(a, b, c, d, m) { if (s > 0) k.face(a, b, c, d, m); else k.face(b, a, d, c, m); } F(P(3, s), P(0, s), P(1, s), P(2, s), CARGLASS); var t = 0.03; F(P(2, s, -0.2, t), P(1, s, -0.2, t), P(1, s, 0.02, t), P(2, s, 0.02, t), m);
        [[3, 2, 0.75], [0, 1, 0.24]].forEach(function (q, j) { var a = P(q[0], s, 0, t), b = P(q[1], s, 0, t), w = j ? -q[2] : q[2]; if (j) F([a[0] + w, a[1], a[2]], a, b, [b[0] + w, b[1], b[2]], m); else F(a, [a[0] + w, a[1], a[2]], [b[0] + w * 0.7, b[1], b[2]], b, m); });
        [A.b, A.b2].forEach(function (x) { if (x !== undefined) F([x - 0.17, c[0][1], s * (c[0][2] + t)], [x + 0.17, c[0][1], s * (c[0][2] + t)], [x + 0.17, c[1][1], s * (c[1][2] + t)], [x - 0.17, c[1][1], s * (c[1][2] + t)], m); });
        k.face(s > 0 ? P(1, 1, 0) : [c[1][0], c[1][1] + 0.13, 0], s > 0 ? [c[1][0], c[1][1] + 0.13, 0] : P(1, -1, 0), s > 0 ? [c[2][0], c[2][1] + 0.13, 0] : P(2, -1, 0), s > 0 ? P(2, 1, 0) : [c[2][0], c[2][1] + 0.13, 0], m);
        A.w.forEach(function (x) { [[1.36, 0.02, SHADOW, 8], [1.12, 0.05, TIRE, 8], [0.66, 0.08, HUBCAP, 6]].forEach(function (q) { var z = s * (lo[2][1] + q[1]), v = [], i; for (i = 0; i < q[3]; i++) { var g = (i + 0.5) / q[3] * 6.2832; v.push(k.vert([x + Math.cos(g) * q[0], 1.12 + Math.sin(g) * q[0] * (q[0] > 1.3 ? 1.02 : 1), z], [0, 0, s], q[2])); } for (i = 1; i < q[3] - 1; i++) if (s > 0) k.tri(v[0], v[i], v[i + 1]); else k.tri(v[0], v[i + 1], v[i]); }); });
        var y = e[3]; k.face([e[0] - 0.02, y - 0.75, s > 0 ? 1.35 : -e[1] * 0.92], [e[0] - 0.02, y - 0.75, s > 0 ? e[1] * 0.92 : -1.35], [e[0] - 0.02, y - 0.12, s > 0 ? e[1] * 0.88 : -1.35], [e[0] - 0.02, y - 0.12, s > 0 ? 1.35 : -e[1] * 0.88], REDLENS); y = lo[1][3]; F([lo[1][0] + 0.02, y - 0.62, s * (lo[1][1] + 0.02)], [h[0] + 0.05, y - 0.62, s * h[1] * 0.97], [h[0] + 0.02, y - 0.2, s * h[1] * 0.93], [lo[1][0], y - 0.12, s * (lo[1][1] + 0.01)], LENS);
      });
      k.face([e[0] - 0.03, e[2] + 0.25, -0.5], [e[0] - 0.03, e[2] + 0.25, 0.5], [e[0] - 0.03, e[2] + 0.75, 0.5], [e[0] - 0.03, e[2] + 0.75, -0.5], PLATE); if (A.bed) flat(k, A.bed[1], A.bed[0], -2.7, 2.7, 4.07, SHADOW, 40);
    }); }); });
  }
  // A lamp for parking lots: a round steel pole on a concrete foot, one or two flat heads on curved arms. turn: which way the first head looks
  function lotlamp(k, u, o, h, heads, turn, power, y) {
    var m = M.metal("#6f7370", { rough: 0.5 }), r = 4.2; y = y || 0; k.at({ at: [u, y, o], turn: turn || 0 }, function () {
      k.group(function () { k.lathe([[1.0, 0], [1.0, 2.3], [0.85, 2.45], [0, 2.45]], 0, 0, M.paint("#a7a298", { rough: 0.9, grime: 0.6 }), { n: 8 }); k.rod([0, 2.4, 0], [0, h, 0], 0.34, m, { n: 6, r2: 0.2 }); for (var i = 0; i < heads; i++) { var s = i ? -1 : 1; k.tube([[0, h - 1.6, 0], [0, h - 0.4, s * 1.5], [0, h, s * r]], 0.12, m, { n: 4, caps: false }); k.box(-0.62, 0.62, h - 0.16, h + 0.2, s > 0 ? r - 0.5 : -r - 2, s > 0 ? r + 2 : -r + 0.5, m, { all: true }); k.face([-0.5, h - 0.18, s > 0 ? r - 0.3 : -r - 1.8], [0.5, h - 0.18, s > 0 ? r - 0.3 : -r - 1.8], [0.5, h - 0.18, s > 0 ? r + 1.8 : -r + 0.3], [-0.5, h - 0.18, s > 0 ? r + 1.8 : -r + 0.3], M.light("#fff0d2", 7)); } });
      for (var i = 0; i < heads; i++) { k.light(0, h - 0.7, (i ? -1 : 1) * (r + 0.7), "#ffe9c6", power === undefined ? 5 : power, { down: true, r: 0.6 }); k.halo(0, h - 0.35, (i ? -1 : 1) * (r + 0.7), 2.7, "#fff0d6", 0.22); }
    });
  }
  // A thin film painted once and laid in many places: tire marks, oil, tar. draw(c, w, h, r) paints it. Lay it with film(k, t, corners)
  function decal(k, w, h, res, draw, wrap) { return padded(k, w, h, res, { cut: true, color: "#3a342c" }, draw, wrap); }
  function film(k, t, a, b, c, d, cell) { k.face(a, b, c, d, t.m, { uv: t.uv, blend: true, cell: cell || 30 }); }
  // Slabs of poured concrete as big as the squares of the ground they lie on, n of them, each with its own stains; one in three has cracked and been sealed with tar
  // q: { crack: false: none has cracked, joints: 2: each is scored across into two by two }
  function slabs(k, S, tone, n, res, q) {
    var out = [], i, q0 = q || {}; function one(j) { return tile(k, S, S, res || 9, tone, function (c, w, h, r) {
      var i, x, y, q, g, f = w / S, t; c.fillStyle = tone; c.fillRect(0, 0, w, h); q = r() - 0.5; c.fillStyle = q > 0 ? "rgba(255,250,238," + 0.20 * q + ")" : "rgba(46,40,32," + -0.24 * q + ")"; c.fillRect(0, 0, w, h);
      for (i = 0; i < 9; i++) { x = r() * w; y = r() * h; q = (1.2 + 4 * r()) * f; t = r() < 0.6 ? "52,45,36" : "240,234,220"; var a = 0.03 + 0.08 * r(); g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, "rgba(" + t + "," + a + ")"); g.addColorStop(1, "rgba(" + t + ",0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      for (i = 0; i < 240; i++) { c.fillStyle = r() < 0.6 ? "rgba(44,38,30," + 0.14 * r() + ")" : "rgba(250,246,234," + 0.12 * r() + ")"; c.fillRect(r() * w, r() * h, 1 + 1.4 * r(), 1 + r()); }
      if (q0.joints) { [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (e) { var v = r() - 0.5; c.fillStyle = v > 0 ? "rgba(255,250,238," + 0.13 * v + ")" : "rgba(46,40,32," + -0.16 * v + ")"; c.fillRect(e[0] * w / 2, e[1] * h / 2, w / 2, h / 2); }); c.fillStyle = "rgba(34,29,24,0.34)"; c.fillRect(w / 2 - 0.05 * f, 0, Math.max(1, 0.1 * f), h); c.fillRect(0, h / 2 - 0.05 * f, w, Math.max(1, 0.1 * f)); }
      if (q0.crack !== false && j % 3 === 1) { x = w * (0.2 + 0.6 * r()); y = 0; c.strokeStyle = "rgba(30,26,22,0.62)"; c.lineWidth = Math.max(1, 0.12 * f); c.beginPath(); c.moveTo(x, y); while (y < h) { x += (r() - 0.48) * 1.5 * f; y += (0.6 + 1.2 * r()) * f; c.lineTo(x, y); } c.stroke(); }
      [[0, 0], [0, 1], [1, 0], [1, 1]].forEach(function (e) { var a = 0.16 * f, b = Math.max(0.5, 0.05 * f); c.fillStyle = "rgba(38,33,27,0.13)"; if (e[0]) c.fillRect(0, e[1] ? h - a : 0, w, a); else c.fillRect(e[1] ? w - a : 0, 0, a, h); c.fillStyle = "rgba(28,24,20,0.42)"; if (e[0]) c.fillRect(0, e[1] ? h - b : 0, w, b); else c.fillRect(e[1] ? w - b : 0, 0, b, h); });
    }); }
    for (i = 0; i < n; i++) out.push(one(i)); return out;
  }
  // A pitched roof like the kit's k.gable, which turns its faces inside out when the ridge runs toward the road: they look into the attic, and no light falls on them
  function pitched(k, q) {
    var u0 = q.u[0], u1 = q.u[1], a = q.o[0], b = q.o[1], y = q.y, r = q.rise, v = q.over, th = q.thick, m = q.m, tr = q.trim, O = q.ridge === "o", span = O ? u1 - u0 : b - a, run = O ? b - a : u1 - u0, es = v / span, et = v / run, dy = r * es * 2;
    function at(s, t, z) { return O ? [u0 + (u1 - u0) * s, z, a + (b - a) * t] : [u0 + (u1 - u0) * t, z, b + (a - b) * s]; } function up(p) { return [p[0], p[1] + th, p[2]]; }
    [[-es, 1], [1 + es, 0]].forEach(function (e) {
      var A = at(e[0], -et, y - dy), B = at(e[0], 1 + et, y - dy), C = at(0.5, 1 + et, y + r), E = at(0.5, -et, y + r), i; if (!e[1]) { i = A; A = B; B = i; i = C; C = E; E = i; }
      k.face(up(A), up(B), up(C), up(E), m, { cell: q.cell || 9 }); k.face(B, A, E, C, tr, { cell: 14 }); k.face(A, B, up(B), up(A), tr, { cell: 14 });
      k.face(B, C, up(C), up(B), tr, { cell: 14 }); k.face(E, A, up(A), up(E), tr, { cell: 14 });
    });
    // the cap along the ridge
    if (q.cap) [-1, 1].forEach(function (e) { var w = 0.85 / span, l = y + r - r * w * 2 + th + 0.06, h = y + r + th + 0.17, A = at(0.5 + e * w, -et, l), B = at(0.5 + e * w, 1 + et, l), C = at(0.5, 1 + et, h), E = at(0.5, -et, h); if (e < 0) k.face(A, B, C, E, q.cap, { cell: 40 }); else k.face(B, A, E, C, q.cap, { cell: 40 }); });
    if (q.gable) { var P = at(0, 1, y), Q = at(1, 1, y), R = at(0.5, 1, y + r); k.face(P, Q, R, R, q.gable, { cell: q.gcell || 4 }); P = at(1, 0, y); Q = at(0, 0, y); R = at(0.5, 0, y + r); k.face(P, Q, R, R, q.gable, { cell: q.gcell || 4 }); }
  }
  // ====================================================================================================================
  // The arena, 1983: a roof 423 feet long over a bowl dug into the ground, so that little more than a dark strip of glass and some
  // curved walls of glass block show, and over the roof the frame that holds it up, a cage of rusted steel pipe 24 feet deep.
  // Measured from the air: the level pipes run at 45 degrees to the long sides, about 30 feet apart, and the slanting ones stand
  // square to the sides, four to a foot. The front is the long side on the drive; the doors are in the corner cut off at its left.
  // The roof with its rounded edge and the cage over it, in feet from the roof's own corner. E, Z: where that corner lies. west: seen from Hawkins Drive, from the
  // left and behind, so that other faces of the pipes are left out. Returns what the walls need
  function arenaTop(k, E, Z, west) {
    var F = 4.75, R = 22.6, PIPE = M.paint("#5b4036", { rough: 0.62, grime: 0.6 }), HUB = M.paint("#241b18", { rough: 0.6, grime: 0.4 }), FOOT = M.paint("#b5482a", { rough: 0.7, grime: 0.6 }), BAND = M.paint("#85696a", { rough: 0.42, grime: 0.35, metal: 0.25 }), ROOF = M.paint("#cfccc3", { rough: 0.9, grime: 0.55 }), DARK = M.paint("#1d1b1e", { rough: 0.5, grime: 0.2 }), TAN = M.stone("#a3957f", { h: 2.6, long: 3, relief: 0.08 }), PALE = M.paint("#cfc3b0", { rough: 0.85, grime: 0.75 }), BRICK = M.pave("#8d7768", { kind: "brick" }), STEP = M.stone("#b8a68b", { h: 3, long: 3, relief: 0.1 }), LIME = M.pave("#c2b69f", { size: 5 }), LAWN = M.grass("#4c5a2a", { leaves: 0.12 }), BROWN = M.paint("#3f2f27", { rough: 0.55 }), LOUVER = M.metal("#7c5340", { rib: 0.75, across: true, rough: 0.6 }), rnd = k.rnd;
    function P(u, p, r) { return r === undefined ? [E + u, Z - p] : [E + u, Z - p, r]; }      // from the roof's own front left corner: u along the drive, p back from it
    function X(u, y, p) { return [E + u, y, Z - p]; }
    function inset(t) { var c = 85.5, s = 0.41421 * t; return [[t, 298.5 - s], [t, c + s], [c + s, t], [337.5 - s, t], [423 - t, c + s], [423 - t, 298.5 - s], [337.5 - s, 384 - t], [c + s, 384 - t], [t, 298.5 - s]].map(function (q) { return P(q[0], q[1]); }); }

    // ---- the roof and its rounded steel edge
    var y = R, lip = 0.15;
    k.fine(60, function () { k.face(X(0, y, 85.5), X(85.5, y, 0), X(337.5, y, 0), X(423, y, 85.5), ROOF); k.face(X(0, y, 298.5), X(0, y, 85.5), X(423, y, 85.5), X(423, y, 298.5), ROOF); k.face(X(85.5, y, 384), X(0, y, 298.5), X(423, y, 298.5), X(337.5, y, 384), ROOF); });
    var edge = [[-1.8, 17.72], [-0.45, 18.05], [0, 18.95], [-0.28, 19.8], [-1.7, 22.1], [-2.1, 22.72], [-4.2, R + 0.02]];
    k.group(function () { skirt(k, inset(0), edge, BAND, { closed: true, soft: true, cell: [36, 21, 30, 61, 220, 130, 260, 130] }); });
    k.group(function () { skirt(k, inset(0), [[-5.4, 17.70], [-1.75, 17.70]], M.paint("#2c2524", { rough: 0.8 }), { closed: true, cell: [40, 20, 20, 60, 220, 220, 260, 220] }); });
    // the joints between its panels, and the red line along the top
    k.fine(120, function () { k.group(function () { var c = inset(0), i, j, s; for (i = west ? 5 : 0; i < (west ? 8 : 5); i++) { var a = c[i], b = c[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 21.3), eu = (b[0] - a[0]) / L, eo = (b[1] - a[1]) / L; for (s = i === 0 && !west ? 3 : 0; s <= (i === 4 ? 2 : n); s++) { var x = Math.min(L - 0.3, Math.max(0.3, L * s / n)); for (j = 0; j < 5; j++) { var A = edge[j], B = edge[j + 1], q = function (t, e) { return [a[0] + eu * t - eo * (e[0] + 0.03), e[1] + (j > 3 ? 0.03 : j < 1 ? -0.03 : 0), a[1] + eo * t + eu * (e[0] + 0.03)]; }; k.face(q(x - 0.11, A), q(x + 0.11, A), q(x + 0.11, B), q(x - 0.11, B), HUB, { cell: 90 }); } } } }); });

    // ---- the cage. a and b count half squares, 21 feet: feet stand at the even ones, joints hang between
    var AU = 21.15, BP = 21.333, TOP = 45.9, SO = R + 0.5;
    function near(a, b) { return Math.min(a + b, 20 - a + b, a + 18 - b, 38 - a - b); }
    function joint(a, b) { return (a + b) % 2 === 1 && a > 0 && a < 20 && b > 0 && b < 18 && near(a, b) >= 5; }
    function J(a, b) { return X(a * AU, TOP, b * BP); }
    // One slanting pipe from f up to g, four-sided and smooth. d: which way it leans, [u, back]. half: only the two sides that can be seen from the street. Its upper side is taken to face a little more upward than it does, so that all of them can share their light
    function strut(f, g, r, d, m, half) {
      var L = Math.hypot(g[0] - f[0], g[1] - f[1], g[2] - f[2]), h = (g[1] - f[1]) / L, v = Math.hypot(g[0] - f[0], g[2] - f[2]) / L, du = d[0], dz = -d[1], N = [[-dz, 0, du], [-du * h, v, -dz * h], [dz, 0, -du], [du * h, -v, dz * h]], S = [[-dz, 0, du], [-du * 0.68, 0.73, -dz * 0.68], [dz, 0, -du], [du * 0.68, -0.73, dz * 0.68]], row = [f, g].map(function (p, e) { return N.map(function (n, i) { return k.vert([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], S[i], m, [i * r * 1.5, e * L]); }); });
      for (var i = 0; i < 4; i++) { if (west ? half && 0.85 * N[i][0] - 0.1 * N[i][1] + 0.5 * N[i][2] > 0.32 && 0.99 * N[i][0] - 0.1 * N[i][1] - 0.12 * N[i][2] > 0.32 : half && (du > 0 ? i === 1 || i === 2 : du < 0 ? i === 0 || i === 3 : dz < 0 ? i > 1 : i < 2)) continue; var j = (i + 1) % 4; k.tri(row[0][i], row[0][j], row[1][j]); k.tri(row[0][i], row[1][j], row[1][i]); }
    }
    k.fine(120, function () { k.group(function () {
      var a, b, c, lo, hi, feet = [];
      for (c = 5; c <= 33; c += 2) { lo = null; for (a = 1; a < 20; a++) if (joint(a, c - a)) { if (!lo) lo = [a, c - a]; hi = [a, c - a]; } if (lo) k.rod(J(lo[0], lo[1]), J(hi[0], hi[1]), 0.86, PIPE, { n: 4 }); }
      for (c = -13; c <= 15; c += 2) { lo = null; for (a = 1; a < 20; a++) if (joint(a, a - c)) { if (!lo) lo = [a, a - c]; hi = [a, a - c]; } if (lo) k.rod(J(lo[0], lo[1]), J(hi[0], hi[1]), 0.86, PIPE, { n: 4 }); }
      k.rod(J(4, 1), J(16, 1), 0.8, PIPE, { n: 6 }); k.rod(J(4, 17), J(16, 17), 0.86, PIPE, { n: 4 }); k.rod(J(1, 4), J(1, 14), 0.86, PIPE, { n: 4 }); k.rod(J(19, 4), J(19, 14), 0.86, PIPE, { n: 4 });
      for (b = 1; b < (west ? 18 : 11); b++) for (a = 1; a < (west ? 11 : 20); a++) if (joint(a, b)) { var q = J(a, b); k.box(q[0] - 1, q[0] + 1, TOP - 1.2, TOP + 1.05, q[2] - 1, q[2] + 1, HUB, { all: west ? a < 5 : b < 5, skip: (west ? a : b) < 5 ? "" : "bottom" }); if ((west ? a : b) < 4) k.box(q[0] - 1.5, q[0] + 1.5, TOP + 0.62, TOP + 0.9, q[2] - 1.5, q[2] + 1.5, HUB, { all: true }); }
      for (b = 0; b <= 18; b += 2) for (a = 0; a <= 20; a += 2) {
        if (near(a, b) < 4) continue; var side = a === 0 || a === 20, end = b === 0 || b === 18, rim = side || end, fu = a === 0 ? 3.4 : a === 20 ? 419.6 : a * AU, fp = b === 0 ? 3.4 : b === 18 ? 380.6 : b * BP; if (near(a, b) === 4 && !rim) { fu += a < 10 ? 2.6 : -2.6; fp += b < 9 ? 2.6 : -2.6; }
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          if (!joint(a + d[0], b + d[1]) || rim && !(d[0] ? side : end)) return; var off = rim ? 0 : 2.1, t = J(a + d[0], b + d[1]), f = X(fu + d[0] * off, SO + 0.3, fp + d[1] * off), g = [t[0] - d[0] * 0.5, TOP - 0.5, t[2] + d[1] * 0.5], s = 1.9 / Math.hypot(g[0] - f[0], g[1] - f[1], g[2] - f[2]);
          strut(f, g, 0.84, d, PIPE, west || b > 9); if (west ? a < 5 || end && a < 11 : b < 5 || side && b < 10) feet.push([f, [f[0] + (g[0] - f[0]) * s, f[1] + (g[1] - f[1]) * s, f[2] + (g[2] - f[2]) * s], d]);
        }); if ((west ? a >= 5 && a < 15 : b >= 5 && b < 14) && !rim) feet.push([X(fu, R, fp)]);
      }
      feet.forEach(function (e) { if (e[1]) strut([e[0][0], R, e[0][2]], e[1], 1.2, e[2], FOOT); else k.box(e[0][0] - 2.3, e[0][0] + 2.3, R, SO + 0.5, e[0][2] - 2.3, e[0][2] + 2.3, FOOT, { skip: "bottom" }); });
    }); });

    k.fine(120, function () { k.group(function () { var m = M.paint("#a5a29b", { rough: 0.95, grime: 0.8 }), i, p, c; for (i = 0; i < 8; i++) { p = 27 + i * 47; c = Math.max(0, 85.5 - p, p - 298.5) + 4.5; flat(k, E + c, E + 423 - c, Z - p - 0.28, Z - p + 0.28, R + 0.035, m, 400); } }); });
    // ---- on the roof: eight brown louvered boxes, the white tents over the middle, a few vents
    [[140, 157, 44, 76], [267, 283, 44, 76], [43, 75, 140, 156], [43, 75, 223, 239], [345, 379, 142, 160], [345, 379, 226, 244], [140, 157, 308, 340], [266, 283, 308, 340]].forEach(function (q, i) {
      var a = E + q[0], b = E + q[1], c = Z - q[3], d = Z - q[2], h = R + 9.5, m = (a + b) / 2, z = (c + d) / 2, far = !west && i > 5; k.fine(70, function () { k.group(function () {
        k.box(a - 1.2, b + 1.2, R, R + 0.8, c - 1.2, d + 1.2, WHITE, {}); k.box(a, b, R + 0.8, h, c, d, LOUVER, { skip: "top", all: true }); if (far) { flat(k, a, b, c, d, h, ROOF, 40); return; }
        k.hip({ u: [a - 0.4, b + 0.4], o: [c - 0.4, d + 0.4], y: h, rise: 1.7, inset: 3.2, m: BROWN, top: ROOF }); k.box(m - (b - a) * 0.2, m + (b - a) * 0.2, h + 1.6, h + 4.3, z - (d - c) * 0.2, z + (d - c) * 0.2, LOUVER, { all: true });
      }); });
    });
    k.fine(70, function () { [[190, 164], [231, 164], [190, 196], [231, 196]].forEach(function (c) { var rows = [[17.5, 0], [16, 1.6], [9, 4.2], [3.6, 8.6], [0.7, 15.5]].map(function (e, i) { var o = []; for (var j = 0; j < 8; j++) { var g = j / 8 * 6.2832, sq = i < 2 ? 1 / Math.max(Math.abs(Math.cos(g)), Math.abs(Math.sin(g))) : 1 + 0.16 * (1 / Math.max(Math.abs(Math.cos(g)), Math.abs(Math.sin(g))) - 1); o.push(X(c[0] + Math.sin(g) * e[0] * sq, R + e[1], c[1] - Math.cos(g) * e[0] * sq)); } return o; }); k.loft(rows, M.cloth("#e6e2d2", { through: 0.5 }), {}); k.lathe([[0.8, R + 15.4], [0.5, R + 16.2], [0, R + 17]], E + c[0], Z - c[1], WHITE, { n: 6 }); }); });
    k.group(function () { [[58, 38], [112, 20], [232, 26], [318, 16], [206, 98], [26, 118]].forEach(function (c, i) { k.lathe([[0.7, R], [0.7, R + 1.5], [1.2, R + 1.6], [1.0, R + 2.2], [0, R + 2.4]], E + c[0], Z - c[1], i % 2 ? WHITE : GRILLE, { n: 7 }); }); });
    return { P: P, X: X, inset: inset, DARK: DARK, TAN: TAN, PALE: PALE, BRICK: BRICK, STEP: STEP, LIME: LIME, LAWN: LAWN, BROWN: BROWN, ROOF: ROOF, F: F, R: R };
  }
  // The arena's walls of glass block, lit from the floor inside so that they glow white at the foot and green above. pts: the outline, from its left end to its right, [u, o, how round the corner is]
  function blockwork(cols, seed, dusk) {
    return function (c, w, h) {
      var r = T.random(seed), i, j, bw = w / cols, bh = h / 11, g = c.createLinearGradient(0, h, 0, 0); (dusk ? [[0, "#c9b489"], [0.05, "#aba17d"], [0.13, "#878a6c"], [0.45, "#8d9476"], [0.8, "#969c7c"], [1, "#7d846a"]] : [[0, "#fffdf2"], [0.06, "#f7f7e8"], [0.17, "#cfd6bf"], [0.38, "#a0ac91"], [0.7, "#7f8d76"], [1, "#6c7a66"]]).forEach(function (s) { g.addColorStop(s[0], s[1]); }); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (i = 0; i < cols; i++) for (j = 0; j < 11; j++) { var a = r(); if (a < 0.34) c.fillStyle = "rgba(34,44,32," + (0.06 + 0.42 * a) + ")"; else if (a > 0.82) c.fillStyle = "rgba(246,250,232," + (0.06 + 0.7 * (a - 0.82)) + ")"; else continue; c.fillRect(i * bw, j * bh, bw, bh); }
      c.fillStyle = "rgba(44,56,42,0.5)"; for (i = 0; i < cols; i++) c.fillRect(i * bw, 0, 2.2, h); for (j = 0; j < 11; j++) c.fillRect(0, j * bh, w, 2.2); c.fillStyle = "rgba(222,224,204,0.7)"; for (i = 0; i < cols; i++) c.fillRect(i * bw + 0.7, 0, 0.9, h); for (j = 0; j < 11; j++) c.fillRect(0, j * bh + 0.7, w, 0.9);
    };
  }
  function blockPavilion(k, W, pts, q) {
    q = q || {}; var BASE = q.base || W.F + 2.5, BTOP = q.top || BASE + 7.34, FAS = BTOP + 1.4, line = round(pts, 18), i, j; k.group(function () { skirt(k, line, [[0.35, q.low || 0], [0.35, q.foot || W.F + 0.06]], W.TAN, { cell: 40 }); skirt(k, line, [[0.35, q.foot || W.F + 0.06], [0.35, BASE - 0.1], [0, BASE]], W.TAN, { cell: 16 }); skirt(k, line, [[0.2, BTOP], [0.2, FAS], [-0.8, FAS]], W.DARK, { cell: 20 }); deck(k, line, FAS - 0.12, W.ROOF); });
    if (q.plain) { k.group(function () { skirt(k, line, [[0, BASE], [0, BTOP]], M.light("#98a58c", 0.32), { cell: 40 }); }); return; }
    k.group(function () { for (i = 0; i < line.length - 1; i++) {                // each piece of wall, in lengths that hold whole blocks
      var a = line[i], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 14 - 1e-6)); for (j = 0; j < n; j++) (function (s0, s1) {
        var w = (s1 - s0) * L, cols = Math.max(1, Math.round(w / 0.667)); k.sign({ u: 0, y: 0, w: w, h: BTOP - BASE, res: q.res || 15, halo: 0, power: q.power || 0.72, color: "#d2d9c4", back: "#94a088", cell: 9, draw: blockwork(cols, Math.floor(k.rnd() * 1e6), q.dusk), plane: function (x, v) { var t = s0 + x / L; return [a[0] + (b[0] - a[0]) * t, BASE + v, a[1] + (b[1] - a[1]) * t]; } });
      })(j / n, (j + 1) / n);
    } });
  }
  T.model("carver-arena", { w: 492, h: 48, d: 424, cell: 9 }, function (k) {
    var E = 48, Z = -40, W = arenaTop(k, E, Z, false), P = W.P, X = W.X, inset = W.inset, DARK = W.DARK, TAN = W.TAN, PALE = W.PALE, BRICK = W.BRICK, STEP = W.STEP, LIME = W.LIME, LAWN = W.LAWN, BROWN = W.BROWN, ROOF = W.ROOF, F = W.F, R = W.R, rnd = k.rnd; k.plot = [0, 492, 0, 40];

    // ---- the walls under the edge: a strip of clear glass all round at the top, and dark glass, panels or glass block below it
    var W0 = F + 10.1, W1 = 17.72;
    function strip(L, lit, u0) { k.face([u0 || 0, W0, 0], [L, W0, 0], [L, W1, 0], [u0 || 0, W1, 0], M.glaze("#171618", { bay: 7, floor: W1 - W0, lit: lit }), { uv: [[0, 0], [L - (u0 || 0), 0], [L - (u0 || 0), W1 - W0], [0, W1 - W0]], cell: 14 }); k.box(u0 || 0, L, W0 - 0.5, W0 + 0.12, -0.05, 0.16, DARK, { skip: "left right", cell: 20 }); if (lit > 0.2) quad(k, (u0 || 0) + 0.4, L - 0.4, W0 + 1.3, W0 + 1.52, 0.02, M.light("#e0a050", 0.26)); }
    var w5 = inset(5);
    function along(i, fn) { var a = w5[i], b = w5[i + 1]; k.at({ at: [a[0], 0, a[1]], turn: [-90, -45, 0, 45, 90][i] }, function () { fn(Math.hypot(b[0] - a[0], b[1] - a[1])); }); }
    along(0, function (L) { strip(L, 0.2); k.face([0, 0, 0], [L, 0, 0], [L, F + 2.4, 0], [0, F + 2.4, 0], TAN, { cell: 24 }); k.face([0, F + 2.4, 0], [L, F + 2.4, 0], [L, W0 - 0.4, 0], [0, W0 - 0.4, 0], M.glaze("#1b191a", { bay: 5.3, floor: 8, lit: 0.1 }), { uv: [[0, 0], [L, 0], [L, 7.3], [0, 7.3]], cell: 24 }); });
    along(3, function (L) { strip(L, 0.12); k.face([0, 0, 0], [L, 0, 0], [L, W0 - 0.4, 0], [0, W0 - 0.4, 0], DARK, { cell: 40 }); });
    along(4, function (L) { strip(L, 0.1); k.face([0, 0, 0], [L, 0, 0], [L, W0 - 0.4, 0], [0, W0 - 0.4, 0], TAN, { cell: 60 }); });

    // ---- the doors: seven pairs, a black band over them in two rows of panels, then the strip of glass
    along(1, function (L) {
      strip(L, 0.75); var a = 19.5, b = 68.5, i, u; k.box(0, L, 0, F, -1, 0, TAN, { skip: "left right bottom", cell: 20 });
      doors(k, { u: [a, b], y: F + 0.12, h: 7.38, n: 7, o: 0.02, frame: DARK, level: 1.15, deep: 40 });
      k.group(function () {
        k.box(a - 0.2, b + 0.2, F, F + 0.14, -0.3, 1.5, PALE, { cell: 14 });
        for (i = 0; i < 7; i++) { u = a + 7 * i; k.box(u + 0.04, u + 6.96, F + 7.5, F + 8.62, 0, 0.1, DARK, { skip: "left right" }); k.box(u + 0.04, u + 6.96, F + 8.7, W0 - 0.48, 0, 0.2, DARK, { skip: "left right" }); k.face([u + 3.1, 17.66, 1.9], [u + 3.9, 17.66, 1.9], [u + 3.9, 17.66, 2.7], [u + 3.1, 17.66, 2.7], M.light("#fff0d2", 4)); }
        quad(k, a - 0.1, b + 0.1, F + 7.4, W0, -0.02, SHADOW);
        k.box(a - 9, a, F, W0 - 0.4, -0.3, 0.12, DARK, { skip: "left", cell: 9 }); k.box(b + 6.2, L, F, W0 - 0.4, -0.3, 0.12, DARK, { skip: "left right", cell: 9 }); k.box(b, b + 6.2, F, F + 1.6, -0.3, 0.12, TAN, { skip: "left right" });
      });
      k.window({ u: b, y: F + 1.6, w: 6.2, h: W0 - F - 2, kind: "fixed", lit: 0.55, hue: 0.5, blind: 0, frame: DARK, sill: false, deep: 0.2 }, 0);
      [a + 6, a + 18, a + 31, a + 43].forEach(function (u) { k.light(u, 17, 2.4, "#ffe2b4", 0.62, { down: true, r: 0.4 }); });
      k.group(function () { [a - 3.4, b + 9.4].forEach(function (u) { k.box(u - 1.15, u + 1.15, F, F + 3.1, 1.6, 3.9, PALE, { all: true }); k.box(u - 1.3, u + 1.3, F + 3.1, F + 3.7, 1.45, 4.05, PALE, { all: true }); quad(k, u - 0.6, u + 0.6, F + 2.2, F + 2.9, 3.93, SHADOW); }); });
    });

    // ---- the long side: dark doors and panes with thin bright bars, behind the terrace
    along(2, function (L) {
      strip(L, 0.5); k.box(0, L, 0, F, -1, 0.35, TAN, { skip: "left right bottom", cell: 20 }); var x0 = P(127, 0)[0] - w5[2][0], x1 = P(296, 0)[0] - w5[2][0], m = (x0 + x1) / 2, i, u;
      [[x0, m], [m, x1]].forEach(function (q) { k.shop({ u: q, y: [F, W0 - 0.35], o: 0, frame: DARK, fw: 0.16, bulk: 0.3, bulkM: DARK, parts: ["glass 1"], scene: "lobby", level: 0.6, deep: 34 }); });
      k.group(function () { for (u = x0 + 5.3, i = 0; u < x1 - 1; u += 5.28, i++) { quad(k, u - 0.07, u + 0.07, F, W0 - 0.4, 0.05, i % 3 === 0 ? DARK : STEEL); if (i > 7 && i < 24) { quad(k, u + 2.5, u + 2.62, F, F + 7.3, 0.04, STEEL); quad(k, u + 0.4, u + 2.2, F + 3.2, F + 3.32, 0.05, STEEL); quad(k, u + 2.9, u + 4.8, F + 3.2, F + 3.32, 0.05, STEEL); } } quad(k, x0, x1, F + 7.3, F + 7.5, 0.045, DARK); });
      [x0 + 60, x0 + 85, x0 + 110].forEach(function (u) { k.light(u, 16.6, 3, "#ffe6c0", 0.4, { down: true, r: 0.4 }); });
    });

    // ---- the pavilions of glass block, lit from the floor inside so that they glow white at the foot and green above
    var BASE = F + 2.5, BTOP = BASE + 7.34, FAS = BTOP + 1.4;
    function pavilion(pts, q) { blockPavilion(k, W, pts, q); }
    pavilion([P(5, 146, 0), P(-11, 146, 7), P(-11, 114, 5), P(-21, 114, 6), P(-21, 75, 10), P(17, 75, 0)], { low: F - 0.6 });
    pavilion([P(64.4, 28.2, 0), P(54.1, 17.9, 7), P(81.6, -9.5, 14), P(127, -9.5, 7), P(127, 5, 0)], { foot: F + 0.8, low: F - 0.4 });
    pavilion([P(296, 5, 0), P(296, -9.5, 7), P(341.4, -9.5, 14), P(366.4, 15.5, 7), P(356.1, 25.8, 0)], { foot: F + 0.6, low: F - 0.4 });
    pavilion([P(409, 72, 0), P(441, 72, 10), P(441, 116, 7), P(418, 116, 0)], { plain: true });
    [[-24, 100], [-24, 84], [-6, 71]].forEach(function (c) { k.light(E + c[0], BASE + 1.2, Z - c[1], "#e2f0da", 0.26, { r: 1.5 }); });
    [[60, 6], [72, -6], [90, -13], [106, -13], [120, -13], [306, -13], [326, -13]].forEach(function (c) { k.light(E + c[0], BASE + 1.2, Z - c[1], "#e2f0da", 0.26, { r: 1.5 }); });

    // ---- the ground. Brick paving at the level of the road, a raised plaza before the doors, and stairs of tan stone up to it
    var G = 0.05, S0 = 8; flat(k, 0, 492, Z - S0, 0, G, BRICK, 19);
    flat(k, E - 28, E + 72, Z - 92, Z - S0, F, BRICK, 9);
    k.group(function () { var i, m = M.paint("#5d5046", { rough: 0.95 }), n = M.paint("#a79b8b", { rough: 0.95, grime: 0.6 }); for (i = 0; i < 24; i++) { var u = 10 + i * 20.5; flat(k, u - 0.1, u + 0.1, i < 6 ? Z + 16 : Z + 21, -0.4, G + 0.03, m, 90); } flat(k, 0, 492, -21.2, -20.4, G + 0.035, n, 40); flat(k, 0, 492, -0.8, -0.05, G + 0.035, n, 40); for (i = 0; i < 5; i++) flat(k, E - 28 + i * 22, E - 27.8 + i * 22, Z - 76, Z - S0 - 0.3, F + 0.03, m, 90); [Z - 30, Z - 52].forEach(function (o) { flat(k, E - 28, E + 60, o - 0.35, o + 0.35, F + 0.035, n, 40); }); });
    // ---- the stairs
    function flight(u0, u1) { for (var i = 0; i < 9; i++) { var top = F - F * i / 9, o1 = Z - S0 + 1.15 * (i + 1) + (i > 5 ? 4.6 : 0); k.box(E + u0, E + u1, top - F / 9 - 0.02, top, Z - S0 - 0.1, o1, STEP, { cell: 22, skip: "bottom" }); } }
    function rails(us) { us.forEach(function (u) { var y = F, o = Z - S0; grab(k, [[E + u, y, o - 0.6], [E + u, y - F * 6 / 9, o + 7.1], [E + u, y - F * 6 / 9, o + 11.3], [E + u, 0, o + 15.8]], 2.9, STEEL); }); }
    k.fine(22, function () { k.group(function () { flight(-28, 14); flight(26, 37); flight(48, 58); }); }); rails([-27.2, -17, -6.6, 3.8, 13.4, 26.6, 36.4, 48.6, 57.4]);
    // ---- round concrete beds between the stairs, stepping down, each with a small tree that has gone from cream to rose
    [[20, 0.5], [42.5, 0.5]].forEach(function (c, i) {
      var u = E + c[0], o = Z - c[1]; k.group(function () { k.lathe([[7.6, 0], [7.6, 2.5], [6.9, 2.5]], u, o + 1.5, PALE, { n: 12, from: -110, to: 110 }); k.lathe([[7, 0], [7, F + 0.95], [6.2, F + 0.95]], u, o - 8.6, PALE, { n: 14 }); k.lathe([[6.95, 2.2], [0, 2.32]], u, o + 1.5, SOIL, { n: 9 }); k.lathe([[6.3, F + 0.68], [0, F + 0.8]], u, o - 8.6, SOIL, { n: 10 }); });
      small(k, u, F + 0.7, o - 8.6, 11, 4.3, [M.leaf("#cfc09c"), M.leaf("#bf9f8a"), M.leaf("#6a7440")], 210); for (var j = 0; j < 4; j++) { var g = -1.3 + j * 0.87; shrub(k, u + Math.sin(g) * 4.9, 2.2, o + 1.5 + Math.cos(g) * 4.6, 2.1, 1.7, 24, i ? DARKLEAF : LEAF); } for (j = 0; j < 3; j++) shrub(k, u - 3.4 + j * 3.4, F + 0.6, o - 5.2, 2.0, 1.7, 22, DARKLEAF);
    });
    // black tubs of purple petunias
    [[-15, 21], [3, 19], [24, 24], [39, 20]].forEach(function (c) { var u = E + c[0], o = Z - c[1]; k.group(function () { k.lathe([[2.1, F], [2.65, F + 2.35], [2.65, F + 2.75]], u, o, IRON, { n: 10 }); }); k.leaves({ at: [u, F + 3.1, o], r: [2.9, 0.95, 2.9], n: 42, size: 0.6, m: [M.leaf("#7a2f78", { kind: "small" }), M.leaf("#94408c", { kind: "small" }), M.leaf("#3f5226", { kind: "small" }), M.leaf("#6a2467", { kind: "small" })], shell: 0.5, share: 2 }); });

    // ---- the garden in front of the second pavilion, held up by a pale wall with a rounded end
    function garden(line, back, low, high) {
      var pts = round(line, 24); k.group(function () { skirt(k, pts, [[0, 0], [0, low + 0.45], [-0.9, low + 0.45], [-0.9, low]], PALE, { cell: 14 }); }); var i, a, b, m = M.grass("#3a3f22", { leaves: 0.25 });
      k.fine(12, function () { for (i = 0; i < pts.length - 1; i++) { a = pts[i]; b = pts[i + 1]; k.face([a[0], low + 0.05, a[1]], [b[0], low + 0.05, b[1]], [b[0], high, Math.min(b[1], back)], [a[0], high, Math.min(a[1], back)], m); } });
    }
    garden([P(58.4, 10), P(58.4, -21, 8), P(150, -21), P(150, 5)], Z + 9.4, 2.7, F + 0.7);
    garden([P(258, 5), P(258, -21, 6), P(372, -21, 10), P(372, 40)], Z + 9.4, 2.4, F + 0.5);
    function bed(u, p) { var t = (-9.5 - p) / 11; return 2.8 + (1 - Math.max(0, Math.min(1, t))) * (F + 0.7 - 2.8); }      // how high the earth is there
    [[64, -13, 1.9, 0], [72, -13.5, 2.1, 3], [80, -17.5, 1.4, 1], [101, -18, 1.4, 0], [112, -12.8, 2.3, 3], [122, -15, 2.2, 0], [131, -15, 2.4, 1], [139, -11, 2.8, 1], [145, -5, 2.5, 0], [265, -13, 2.6, 1], [277, -11, 2.8, 0], [288, -15, 2.4, 3], [304, -15, 2.2, 1], [320, -16, 2.0, 0], [337, -16, 2.4, 2], [354, -11, 2.8, 1]].forEach(function (c) { var y = bed(c[0], c[1]) - 0.2; shrub(k, E + c[0], y, Z - c[1], c[2] * 1.15, c[2] * 1.45, 0, [LEAF, DARKLEAF, RUSTLEAF, PLUM][c[3]]); });
    [[76, -18.6, 2.6], [86, -13.6, 2.8], [97, -14, 3], [106, -16.6, 2.8], [122, -18.4, 2.6], [139, -18, 3], [268, -18.4, 2.8], [283, -18, 3], [301, -13.5, 3], [321, -13.5, 3.2], [333, -18.4, 2.8], [344, -18, 3]].forEach(function (c) { tuft(k, E + c[0], bed(c[0], c[1]) - 0.1, Z - c[1], c[2]); });
    k.group(function () { [[84, -17.2, 0.9], [87.5, -18.4, 0.7], [99, -17.4, 1.0], [103, -19, 0.6], [115, -18.8, 0.8], [70, -18.8, 0.8]].forEach(function (c) { k.ball([E + c[0], bed(c[0], c[1]) + 0.2, Z - c[1]], [c[2] * 1.3, c[2] * 0.7, c[2]], M.stone("#b9b0a0", { h: 4, relief: 0.7 }), { n: 6 }); }); });
    k.at({ at: [0, F + 0.15, 0] }, function () { k.bench(E + 93, Z + 11.6, 0, { w: 6, wood: "#1c1b1a" }); k.group(function () { [87.8, 98.2].forEach(function (u) { k.lathe([[0.75, 0], [1.05, 1.9], [0.85, 1.9]], E + u, Z + 12.2, STEEL, { n: 9 }); }); }); [87.8, 98.2].forEach(function (u) { shrub(k, E + u, 1.7, Z + 12.2, 0.95, 1.5, 24, LEAF); }); });
    [[67, -18.6], [93, -19.4], [119, -19.4], [142, -18.6], [283, -19.4], [326, -19.4]].forEach(function (c) { var u = E + c[0], o = Z - c[1], y = bed(c[0], c[1]); k.group(function () { k.box(u - 0.22, u + 0.22, y - 0.2, y + 2.4, o - 0.22, o + 0.22, IRON, { all: true }); k.box(u - 0.23, u + 0.23, y + 1.9, y + 2.2, o - 0.23, o + 0.23, M.light("#f2f6ff", 3), { skip: "top bottom", all: true }); }); k.light(u, y + 2, o + 0.5, "#eef4ff", 0.3); });

    // ---- the terrace: pale stone, five feet up, with steps at its left end and a bright steel rail along the top
    k.fine(11, function () { k.box(E + 172.5, E + 254.5, 0, F, Z - 5, Z + 19, PALE, { skip: "top bottom" }); flat(k, E + 172.5, E + 254.5, Z - 5, Z + 18, F, LIME, 11); k.box(E + 172.5, E + 254.5, F, F + 0.7, Z + 18, Z + 19.1, PALE, { all: true, skip: "bottom" }); for (var i = 0; i < 9; i++) k.box(E + 157.5 + 1.667 * i, E + 172.6, F * i / 9, F * (i + 1) / 9, Z - 5, Z + 18.6 - 0.004 * i, STEP, {}); });
    [-3.5, 6.5, 17.6].forEach(function (o) { grab(k, [[E + 156, 0, Z + o], [E + 157.6, 0, Z + o], [E + 172.6, F, Z + o], [E + 174.4, F, Z + o]], 2.9, STEEL); });
    fence(k, [E + 174.5, Z + 18.5], [E + 254.3, Z + 18.5], F + 0.5, 2.9, STEEL, 0.9); fence(k, [E + 254.2, Z + 18.5], [E + 254.2, Z - 4], F, 3.3, STEEL, 0.9);

    // ---- two long planting beds by the walk, square brown lamps, and the lawn that climbs at the left with a path across it
    [[172, 248], [292, 354]].forEach(function (b) { k.group(function () { k.box(E + b[0], E + b[1], 0, 0.55, -11, -3.4, PALE, { all: true, cell: 26 }); flat(k, E + b[0] + 0.5, E + b[1] - 0.5, -10.5, -3.9, 0.58, SOIL, 20); }); hedge(k, E + b[0] + 1.5, E + b[1] - 1.5, 0.5, -7.2, 2.3, 4.2, DARKLEAF); });
    k.fine(10, function () {
      var a = E - 48, b = E - 28.6; k.face([a, 0.1, Z + 20], [b, 0.1, Z + 20], [b, F, Z - 24], [a, 0.1, Z - 24], LAWN); k.face([a, 0.1, Z - 24], [b, F, Z - 24], [b, F, Z - 160], [a, 0.1, Z - 160], LAWN, { cell: 20 }); k.box(E - 28.9, E - 27.9, 0, F + 0.35, Z - 70, Z - 7, PALE, { skip: "bottom" });
      k.extrude([[Z - 7, 0], [Z + 9, 0], [Z + 9, 0.7], [Z - 7, F + 0.35]], "u", E - 28.9, E - 27.9, PALE, {}); flat(k, E - 28, E - 21, Z - 160, Z - 92, F, BRICK, 14);
    });
    k.group(function () {                                    // the path lies on the bank, whose height is known at every spot
      function h(u, o) { return 0.1 + (F - 0.1) * Math.max(0, Math.min(1, (u - E + 48) / 19.4)) * Math.max(0, Math.min(1, (Z + 20 - o) / 44)) + 0.16; }
      var c = k.curve([[E - 41, Z + 20], [E - 43, Z + 6], [E - 41, Z - 10], [E - 36, Z - 26], [E - 28.8, Z - 40]], 3), i; for (i = 0; i < c.length - 1; i++) { var p = c[i], q = c[i + 1], w = 2.3; k.face([p[0] - w, h(p[0] - w, p[1] - 0.8), p[1] - 0.8], [p[0] + w, h(p[0] + w, p[1] + 0.8), p[1] + 0.8], [q[0] + w, h(q[0] + w, q[1] + 0.8), q[1] + 0.8], [q[0] - w, h(q[0] - w, q[1] - 0.8), q[1] - 0.8], LIME); }
    });
    pole(k, E - 16, Z - 34, F, 14, 1.5, BROWN); pole(k, E + 30, Z - 27, F, 14, 1.3, BROWN); pole(k, E + 66, -7, 0, 14, 1.4, BROWN); pole(k, E + 156, -9, 0, 14, 1.4, BROWN); pole(k, E + 268, -7, 0, 14, 1.4, BROWN); pole(k, E + 372, -9, 0, 14, 1.2, BROWN);

    // the lamps of the road and the lots across it, on everything that faces them
    [[60, 14, 120, 5], [250, 14, 125, 5], [430, 14, 120, 4]].forEach(function (p) { k.light(p[0], p[1], p[2], "#ffe6c8", p[3], { r: 3 }); });
    [[36, 18, 0, F], [60, 26, 60, F], [42, 32, -20, F], [88, 12, 10, F]].forEach(function (p) { k.spot("person", p[0], Z - p[1], { y: p[3], turn: p[2] }); }); [[120, -14, 80], [212, -16, -90], [328, -5, 90], [334, -5, 80]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2] }); });
  });
  // ====================================================================================================================
  // The same arena as it is seen from Hawkins Drive, across the lot and over the wrestling hall: its left end with two long walls of glass block, a round
  // pavilion of white glass between them and dark doors behind it. It stands on ground that has climbed four and a half feet from the road.
  T.model("arena-west", { w: 492, h: 48, d: 424, cell: 12 }, function (k) {
    var E = 48, Z = -40, W = arenaTop(k, E, Z, true), P = W.P, X = W.X, F = W.F, DARK = W.DARK, TAN = W.TAN, GR = F - 0.35, W0 = F + 10.1, W1 = 17.72, w5 = W.inset(5), i; k.plot = false;
    function along(i, fn) { var a = w5[i], b = w5[i + 1]; k.at({ at: [a[0], 0, a[1]], turn: [-90, -45, 0, 45, 90, 135, 180, -135][i] }, function () { fn(Math.hypot(b[0] - a[0], b[1] - a[1])); }); }
    function strip(L, lit) { k.face([0, W0, 0], [L, W0, 0], [L, W1, 0], [0, W1, 0], M.glaze("#171618", { bay: 7, floor: W1 - W0, lit: lit }), { uv: [[0, 0], [L, 0], [L, W1 - W0], [0, W1 - W0]], cell: 20 }); k.box(0, L, W0 - 0.5, W0 + 0.12, -0.05, 0.16, DARK, { skip: "left right", cell: 24 }); }
    function panes(a, b, y0, y1, lit, bay) { k.face([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], M.glaze("#1b191a", { bay: bay || 5.3, floor: y1 - y0, lit: lit }), { uv: [[0, 0], [b - a, 0], [b - a, y1 - y0], [0, y1 - y0]], cell: 24 }); }
    // ---- the left end: between the two glowing walls a stretch of dark glass with doors, one lobby lit behind it
    along(0, function (L) {
      strip(L, 0.3); k.face([0, 0, 0], [L, 0, 0], [L, F, 0], [0, F, 0], TAN, { cell: 40 }); panes(0, 60, F, W0 - 0.4, 0.1); panes(148, L, F, W0 - 0.4, 0.1);
      [[60, 90, 0.9], [90, 121, 0.25], [121, 148, 0.7]].forEach(function (q) { k.shop({ u: [q[0], q[1]], y: [F, W0 - 0.35], o: 0, frame: DARK, fw: 0.2, bulk: 0.3, bulkM: DARK, parts: ["glass 1"], scene: "lobby", level: q[2], deep: 26 }); });
      k.group(function () { for (var u = 60, n = 0; u < 148; u += 4.4, n++) { quad(k, u - 0.1, u + 0.1, F, W0 - 0.4, 0.06, DARK); } quad(k, 60, 148, F + 7.3, F + 7.62, 0.055, DARK); });
      [68, 82, 128, 140].forEach(function (u) { k.light(u, 16.4, 3, "#ffe4be", 0.4, { down: true, r: 0.4 }); }); [[66, 7, 160], [69, 8.4, 200], [74, 16, 170], [92, 10, 95], [104, 14, 180], [107, 13, 185], [118, 22, 175], [130, 7, 20], [133, 9, 200], [142, 18, 185]].forEach(function (s) { k.spot("person", s[0], s[1], { turn: s[2], y: F - 0.35 }); });
    });
    along(7, function (L) { strip(L, 0.35); k.face([0, 0, 0], [L, 0, 0], [L, F + 2.4, 0], [0, F + 2.4, 0], TAN, { cell: 40 }); panes(0, L, F + 2.4, W0 - 0.4, 0.22, 6.2); });
    along(6, function (L) { strip(L, 0.2); k.face([0, 0, 0], [L, 0, 0], [L, F + 2.4, 0], [0, F + 2.4, 0], TAN, { cell: 60 }); panes(0, L, F + 2.4, W0 - 0.4, 0.12, 6.2); });
    along(1, function (L) { strip(L, 0.6); k.face([0, 0, 0], [L, 0, 0], [L, F, 0], [0, F, 0], TAN, { cell: 40 }); k.shop({ u: [19, 69], y: [F, W0 - 0.35], o: 0, frame: DARK, fw: 0.2, bulk: 0.2, bulkM: DARK, parts: ["glass 7"], scene: "lobby", level: 1.1, deep: 30 }); k.box(0, 19, F, W0 - 0.4, -0.3, 0.05, DARK, { cell: 20 }); k.box(69, L, F, W0 - 0.4, -0.3, 0.05, DARK, { cell: 20 }); });
    k.fine(80, function () { along(2, function (L) { k.face([0, 0, 0], [L, 0, 0], [L, W1, 0], [0, W1, 0], DARK); }); });
    // ---- the two walls of glass block
    blockPavilion(k, W, [P(5, 312, 0), P(-22, 312, 13), P(-22, 273, 6), P(-11, 267.5, 4), P(-11, 238.5, 5), P(5, 238.5, 0)], { base: F + 0.5, top: F + 9.2, foot: F + 0.1, low: F - 1.6, res: 12, power: 0.64, dusk: true });
    blockPavilion(k, W, [P(5, 146, 0), P(-11, 146, 7), P(-11, 114, 5), P(-21, 114, 6), P(-21, 75, 10), P(17, 75, 0)], { base: F + 0.5, top: F + 9.2, foot: F + 0.1, low: F - 1.6, res: 12, power: 0.64, dusk: true });
    [[-25, 300], [-25, 282], [-14, 254], [-14, 130], [-25, 100], [-25, 84]].forEach(function (c) { k.light(E + c[0], F + 2, Z - c[1], "#e2f0da", 0.22, { r: 1.5 }); });
    // ---- the round pavilion: tall panes of white glass between thin black bars, brighter toward the top, under a black band
    (function () {
      var c = P(-19.4, 190.6), u = c[0], o = c[1], n = 26, r = 12.3, BLK = M.paint("#111417", { rough: 0.38 }); k.lathe([[13, F - 1.8], [13, F + 0.7], [12.4, F + 0.7]], u, o, M.paint("#a19d92", { rough: 0.9, grime: 0.4 }), { n: n }); k.lathe([[13.3, F + 10], [13.3, F + 12], [12.9, F + 12.1], [0, F + 12.4]], u, o, BLK, { n: n }); k.lathe([[12.2, F + 10], [13.3, F + 10]], u, o, BLK, { n: n });
      k.group(function () { for (i = 0; i < n; i++) { var a = i / n * 6.2832, b = (i + 1) / n * 6.2832, v = 0.36 + 0.2 * k.rnd(), p = [u + Math.sin(a) * r, o + Math.cos(a) * r], q = [u + Math.sin(b) * r, o + Math.cos(b) * r]; [[0.7, 3.6, 0.62], [3.6, 7, 0.86], [7, 10, 1.1]].forEach(function (z) { k.face([p[0], F + z[0], p[1]], [q[0], F + z[0], q[1]], [q[0], F + z[1], q[1]], [p[0], F + z[1], p[1]], M.light(i % 5 === 2 ? "#c9d2c2" : "#d6dfd6", v * z[2])); }); k.at({ at: [u, 0, o], turn: i * 360 / n }, function () { k.box(-0.13, 0.13, F + 0.7, F + 10, 12.2, 12.6, BLK, { skip: "top bottom", cell: 40 }); }); } });
      k.halo(u - 10, F + 6, o + 6, 13, "#dfeae4", 0.07); [[-14, 4], [-10, 11], [-14, -6]].forEach(function (d) { k.light(u + d[0], F + 3, o + d[1], "#e6eee4", 0.3, { r: 2 }); });
    })();
    // the lamps of the lots, on what faces them
    [[-60, 36, 60, 4], [-90, 36, -90, 5], [-90, 36, -240, 5], [-60, 36, -380, 4]].forEach(function (p) { k.light(E + p[0], p[1], Z + 40 + p[2], "#ffe6c8", p[3], { r: 3 }); });
  });
  // ====================================================================================================================
  // The field house, 1927: a brick gymnasium as long as a city block and got up as a castle. The middle of the front stands forward
  // in three pavilions of deep stepped buttresses, each with three humped stone porches at its foot; plain wings stand back at the ends.
  T.model("field-house", { w: 464, h: 79, d: 233, cell: 13 }, function (k) {
    var A = -30, B = -55, C = -233, BR = M.brick("#8d5540", { h: 0.27, mortar: 0.46, vary: 0.9 }), BR2 = M.brick("#6e4031", { mortar: 0.46, vary: 0.7, h: 0.26 }), BR3 = M.brick("#a06a50", { mortar: 0.6, vary: 0.6, h: 0.26 }), BUFF = M.brick("#a5805c", { mortar: 0.6, vary: 0.6, h: 0.18, long: 2 }), ST = M.stone("#bbb09c", { h: 2.4, long: 2, relief: 0.14 }), SM = M.paint("#b9ae99", { rough: 0.85, grime: 0.7 }), WORN = M.paint("#817667", { rough: 0.95, grime: 0.9 }), SILL = M.paint("#b7a88b", { rough: 0.85, grime: 0.5 }), GG = M.paint("#6f746c", { rough: 0.55 }), COPE = M.paint("#d9d7cf", { rough: 0.5, grime: 0.4 }), DOOR = M.paint("#554b43", { rough: 0.5, grime: 0.4 }), GLIM = M.light("#ffd6a0", 0.7), ROOF = M.paint("#4a4846", { rough: 0.95, grime: 0.7 }), CONC = M.pave("#9a9285", { size: 10 }), MULCH = M.paint("#33241b", { rough: 1, grime: 0.9 }), BLACKSTEEL = M.paint("#1f2226", { rough: 0.5 });
    k.plot = [0, 464, 0, 40];
    function on() { return k.rnd() < 0.42; }

    // ---- a stepped buttress against the wall at o, with its worn stone shoulders and a little gabled stone at the top
    function buttress(u, o, y0) {
      k.group(function () {
        k.box(u - 3.2, u + 3.2, y0, 36.6, o, o + 1.9, BR, { skip: "top bottom" }); k.box(u - 2.45, u + 2.45, y0, 36.6, o + 1.9, o + 4.6, BR, { skip: "top bottom" }); k.box(u - 2.8, u + 2.8, 37, 56.2, o, o + 1.2, BR, { skip: "top bottom" }); k.box(u - 2.1, u + 2.1, 37, 55.4, o + 1.2, o + 3.1, BR, { skip: "top bottom" }); k.box(u - 1.75, u + 1.75, 55.6, 65, o - 1, o + 2, BR, { skip: "bottom top", all: true });
        [[4.85, 3.05, 36.2, 2.7, 3.45], [3.35, 1.95, 54.9, 2.3, 3.0]].forEach(function (c) { var y = c[2]; k.extrude([[o + c[0], y], [o + c[0], y + 0.55], [o + c[1], y + 1.9], [o, y + 1.9], [o, y]], "u", u - c[3], u + c[3], SM, { open: [3], cell: 30 }); k.extrude([[o + 2.15, y - 0.02], [o + 2.15, y + 0.5], [o + 1.1, y + 1.5], [o, y + 1.5], [o, y - 0.02]], "u", u - c[4], u + c[4], WORN, { open: [3], cell: 30 }); });
        k.box(u - 1.95, u + 1.95, 65, 66.1, o - 1.2, o + 2.25, SM, { all: true, skip: "top bottom" }); k.extrude([[u - 2.1, 66.1], [u + 2.1, 66.1], [u + 2.1, 66.5], [u, 68.3], [u - 2.1, 66.5]], "o", o - 1.2, o + 2.35, WORN, { capm: SM, open: [0] }); k.extrude([[u - 0.95, 65.5], [u + 0.95, 65.5], [u + 0.95, 66.4], [u, 67.3], [u - 0.95, 66.4]], "o", o + 2.3, o + 2.42, WORN, { caps: "front" }); k.box(u - 0.45, u + 0.45, 60.4, 61.8, o + 2, o + 2.4, BR2, {});
      });
    }
    // a carved stone shield
    function shield(u, y, o, w, h) { var a = [], b = [], i; for (i = 0; i < 12; i++) { var g = i / 12 * 6.2832, r = i % 3 === 0 ? 1.0 : 0.94; a.push([u + Math.sin(g) * w / 2 * r, y + Math.cos(g) * h / 2 * r]); } for (i = 0; i < 8; i++) { g = i / 8 * 6.2832 + 0.39; b.push([u + Math.sin(g) * w * 0.3, y + 0.1 + Math.cos(g) * h * 0.32]); } k.extrude(a, "o", o, o + 0.38, WORN, { caps: "front", capm: SILL, cell: 30 }); k.extrude(b, "o", o + 0.38, o + 0.56, WORN, { caps: "front", capm: SM, cell: 30 }); }
    function drop(u, y, o, w, h) { k.extrude([[u - w / 2, y + h], [u - w / 2, y + h * 0.4], [u, y], [u + w / 2, y + h * 0.4], [u + w / 2, y + h]], "o", o, o + 0.3, SM, { caps: "front", cell: 30 }); }
    // a ring of brick on edge round an arch, flat on the wall
    function ring(u0, u1, y, rise, thick, o, m, n) { n = n || 10; var a = k.bow(u0, u1, y, rise, n), b = k.bow(u0 - thick, u1 + thick, y, rise + thick, n), j; for (j = 0; j < n; j++) k.face([a[j][0], a[j][1], o], [a[j + 1][0], a[j + 1][1], o], [b[j + 1][0], b[j + 1][1], o], [b[j][0], b[j][1], o], m, { cell: 30 }); }

    // One bay between two buttresses: a wide window, a panel of patterned brick, an arched window, two tall ones over it, a shield
    function tall(u, y, more) { var q = { u: u - 1.75, y: y, w: 3.5, h: 7.6, fw: 0.22, across: [0.2, 0.4], frame: GG, sill: SILL, deep: 0.55 }; for (var i in more) q[i] = more[i]; return q; }
    function windows(b, pair) { var o = [{ u: b - 3.25, y: 12.9, w: 6.5, h: 6.9, fw: 0.24, up: [0.33, 0.67], across: [0.36], frame: GG, deep: 0.6 }]; (pair ? [b - 2.6, b + 2.6] : [b]).forEach(function (c) { var ac = pair && k.rnd() < 0.8; o.push(tall(c, 37.4, pair ? { ac: ac, acy: 4.6 } : {}), tall(c, 48.8, pair ? { ac: !ac, acy: 4.6 } : {})); }); return o; }
    function trim(b, o) {
      arched(k, { u: b - 3.7, y: 24.6, w: 7.4, h: 7.9, rise: 3.7, deep: 0.7, fw: 0.24, up: [0.5], across: [0.3, 0.54], sill: SILL, frame: GG, lit: on() ? 0.8 : 0, blind: 0, hue: 0.4 }, o, BR);
      k.group(function () { quad(k, b - 3.7, b + 3.7, 19.9, 24.2, o + 0.05, BUFF); drop(b, 21, o + 0.05, 1.7, 2.3); ring(b - 3.7, b + 3.7, 28.8, 3.7, 0.75, o + 0.06, BR2); k.box(b - 0.45, b + 0.45, 32.9, 34.3, o, o + 0.34, WORN, {}); k.box(b - 4.4, b + 4.4, 35.9, 36.6, o, o + 0.5, WORN, { cell: 30 }); shield(b, 60.6, o, 3.3, 4.5);
        k.box(b - 3.1, b + 3.1, 62.6, 63.9, o - 1, o + 0.03, BR, { all: true, skip: "bottom top", cell: 30 }); k.box(b - 3.4, b + 3.4, 63.9, 64.3, o - 1.2, o + 0.25, SM, { all: true, cell: 30 }); [b - 3.6, b + 3.6].forEach(function (c) { k.box(c - 0.55, c + 0.55, 62.6, 63.5, o - 1, o + 0.3, SM, { all: true }); }); k.box(b - 4.8, b + 4.8, 62.45, 62.8, o - 1.1, o + 0.2, SM, { all: true, cell: 30 }); });
    }
    // stone porches: piers with sloping shoulders, and a humped roof over every opening. at: their middles, half: half an opening, run out to z
    function porches(at, half, h, o, z, ends) {
      var i, e = [ends[0]]; at.forEach(function (b) { e.push(b - half, b + half); }); e.push(ends[1]);
      for (i = 0; i < e.length; i += 2) { var a = e[i], c = e[i + 1]; k.box(a, c, 0, 10, o, o + z, ST, { skip: "top bottom", cell: 6 }); k.box(a - 0.02, c + 0.02, 0, 2.2, o, o + z + 0.4, ST, { skip: "bottom" }); k.extrude([[o + z + 0.35, 9.7], [o + z + 0.35, 10.2], [o + z - 1.3, 11.4], [o, 11.4], [o, 9.7]], "u", a - 0.15, c + 0.15, WORN, { open: [3], cell: 12 }); }
      at.forEach(function (b) { var r = k.bow(b - half - 1.1, b + half + 1.1, 9.8, 2.9, 8), pts = [[b - half - 0.02, h], [b + half + 0.02, h]].concat(r.slice().reverse()), j; k.extrude(pts, "o", o, o + z + 0.12, ST, { caps: "front", open: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], cell: 9 }); for (j = 0; j < 8; j++) k.face([r[j][0], r[j][1], o + z + 0.3], [r[j + 1][0], r[j + 1][1], o + z + 0.3], [r[j + 1][0], r[j + 1][1], o], [r[j][0], r[j][1], o], WORN, { cell: 12 }); for (j = 0; j < 8; j++) k.face([r[j][0], r[j][1] - 0.45, o + z + 0.3], [r[j + 1][0], r[j + 1][1] - 0.45, o + z + 0.3], [r[j + 1][0], r[j + 1][1], o + z + 0.3], [r[j][0], r[j][1], o + z + 0.3], WORN, { cell: 12 }); });
    }
    function steeldoors(b, o, half, h) { k.group(function () { quad(k, b - half, b + half, 0, h, o + 0.3, DOOR); [b - half + 0.1, b, b + half - 0.12].forEach(function (x) { quad(k, x - 0.05, x + 0.05, 0, h, o + 0.32, SHADOW); }); quad(k, b - half, b + half, 7.0, 7.12, o + 0.32, SHADOW); [-2.9, -0.9, 0.9, 2.9].forEach(function (x, i) { quad(k, b + x - 0.32, b + x + 0.32, 4.4, 6.0, o + 0.33, i % 2 ? GLIM : SHADOW); }); [-0.5, 0.5].forEach(function (x) { quad(k, b + x - 0.12, b + x + 0.12, 3, 4, o + 0.34, STEEL); }); }); k.light(b, h - 0.5, o + 4.2, "#ffd6a0", 0.2, { down: true, r: 0.5 }); k.group(function () { k.face([b - 0.4, h - 0.03, o + 3.2], [b + 0.4, h - 0.03, o + 3.2], [b + 0.4, h - 0.03, o + 4], [b - 0.4, h - 0.03, o + 4], M.light("#ffe0b0", 3)); }); }

    // ---- the three pavilions
    [130.5, 231.5, 332.5].forEach(function (c, i) {
      var bays = [c - 12.6, c, c + 12.6], w = []; bays.forEach(function (b) { w = w.concat(windows(b)); }); wall(k, { u: [c - 21.5, c + 21.5], y: [9, 62.6], o: A, m: BR, windows: w, holes: bays.map(function (b) { return { u: b - 3.7, y: 24.6, w: 7.4, h: 7.9, deep: 0.7 }; }) }, 0.42, "work");
      bays.forEach(function (b) { trim(b, A); }); [c - 18.9, c - 6.3, c + 6.3, c + 18.9].forEach(function (u) { buttress(u, A, 11); }); porches(bays, 4, 8.1, A, 6.6, [c - 21.9, c + 21.9]); bays.forEach(function (b) { steeldoors(b, A, 4, 8.1); });
      k.group(function () { [c - 6.3, c + 6.3].forEach(function (u) { bin(k, u, A + 8.6); }); if (!i) bin(k, c - 19.4, A + 8.6); });
    });

    // ---- the runs of wall between them, six windows across
    [152, 253].forEach(function (u0, r) {
      var w = [], x = []; each(u0 + 6, u0 + 52, 6, function (u) { w.push(tall(u, 25, { h: 6.3, w: 3.4, sill: null }), tall(u, 37.4), tall(u, 48.8)); x.push(u); }); wall(k, { u: [u0, u0 + 58], y: [0, 61.4], o: A, m: BR, windows: w }, 0.4, "work");
      k.group(function () {
        k.box(u0, u0 + 58, 61.4, 61.9, A - 1, A + 0.25, SM, { all: true, cell: 30 }); k.box(u0, u0 + 58, 35.9, 36.6, A, A + 0.45, WORN, { cell: 30 }); k.box(u0, u0 + 58, 0, 9, A, A + 0.14, M.paint("#4d4b4a", { rough: 0.8, grime: 0.5 }), { skip: "bottom", cell: 12 });
        for (var i = 0; i < 7; i++) { var u = u0 + 1.4 + i * 9.2; k.box(u - 0.5, u + 0.5, 36.6, 58.6, A, A + 0.4, BR, { cell: 30 }); if (i && i < 6) { drop(u, 33.8, A, 1.3, 2.1); quad(k, u - 0.3, u + 0.3, 59.9, 61.3, A + 0.06, COPE); k.box(u - 0.3, u + 0.3, 59, 59.8, A, A + 0.35, BR2, {}); quad(k, u - 0.2, u + 0.2, 13, 15.8, A + 0.03, SHADOW); } }
        k.rod([u0 + 57, 0.2, A + 0.5], [u0 + 57, 35.8, A + 0.5], 0.22, M.metal("#6a5148", { rough: 0.6 }), { n: 5 });
      });
      stains(k, u0, u0 + 58, 9, 61.4, A, streaks(26, 0.28)); hedge(k, u0 + 6, u0 + 42, 0, A + 3.2, 3.4, 3.8);
    });

    // ---- the end of the first pavilion, turned toward the left: one bay with glass doors under a humped stone arch
    k.at({ at: [109, 0, B], turn: -90 }, function () {
      var b = 12.4; wall(k, { u: [0, 25], y: [9, 62.6], o: 0, m: BR, windows: windows(b, true), holes: [{ u: b - 3.7, y: 24.6, w: 7.4, h: 7.9, deep: 0.7 }] }, 0.55, "work"); trim(b, 0); buttress(3.2, 0, 11); buttress(21.6, 0, 11); porches([b], 4.5, 8.5, 0, 4.9, [0.2, 24.8]); doors(k, { u: [b - 4.5, b + 4.5], y: 0, h: 8.5, n: 1, o: 0.35, frame: BLACKSTEEL, level: 1.3 });
      k.group(function () { k.box(b - 0.5, b + 0.5, 34.4, 35, 0, 1.3, IRON, { all: true }); k.box(b - 0.4, b + 0.4, 34.1, 34.42, 0.5, 1.25, LAMP, { all: true }); }); k.light(b, 33.8, 2.6, "#ffdca8", 0.2, { down: true, r: 0.5 }); k.halo(b, 34.2, 1.4, 2.0, "#ffdca8", 0.2); k.light(b, 7.6, 3.4, "#ffe0b4", 0.4, { down: true, r: 0.4 });
    });
    k.at({ at: [355, 0, A], turn: 90 }, function () { k.face([0, 0, 0], [25, 0, 0], [25, 62.6, 0], [0, 62.6, 0], BR); });

    // ---- the wings: slits near the top, and tall gridded windows under great rings of brick filled in at the head
    function wing(u0, u1, near) {
      var w = [], n = 6, x = []; each(u0 + 9.5, u1 - 10, n, function (u) { x.push(u); w.push({ u: u - 0.8, y: 49.5, w: 1.6, h: 6.2, fw: 0.2, across: [0.35], frame: WHITE, deep: 0.5, blind: 0, lit: k.rnd() < 0.3 ? 0.7 : 0 }); w.push({ u: u - 4, y: 9, w: 8, h: 13.2, fw: 0.2, bar: 0.13, across: near ? [0.14, 0.28, 0.42, 0.56, 0.7, 0.84] : [0.33, 0.67], up: near ? [0.25, 0.5, 0.75] : [0.5], frame: BLACKSTEEL, deep: 0.8, blind: 0, lit: near && k.rnd() < 0.7 ? 0.75 : 0.25, hue: 0.45 }); });
      wall(k, { u: [u0, u1], y: [0, 62], o: B, m: BR, windows: w, cell: near ? 12 : 22 }, 0.5, "work");
      k.group(function () { k.box(u0 - 0.2, u1, 62, 62.45, B - 1.1, B + 0.22, COPE, { all: true, cell: 30 }); k.box(u0, u1, 33.6, 34.3, B, B + 0.4, WORN, { cell: 30 }); x.forEach(function (u, i) { ring(u - 3.75, u + 3.75, 22.2, 3.75, 0.26, B + 0.05, SHADOW, 8); ring(u - 4, u + 4, 22.2, 4, 0.68, B + 0.14, BR3, 8); ring(u - 4.74, u + 4.74, 22.2, 4.74, 0.7, B + 0.1, BR3, 8); k.box(u - 4.4, u + 4.4, 8.5, 9, B, B + 0.35, SM, {}); if (near) { k.box(u - 0.5, u + 0.5, 59.4, 60.6, B, B + 0.5, BR2, {}); k.box(u - 0.3, u + 0.3, 58.4, 59.4, B, B + 0.35, BR2, {}); if (i % 2) quad(k, u + 7.4, u + 9.4, 60.2, 62, B + 0.03, BR3); } }); if (near) { k.extrude([[56 - 1.7, 36.2], [56 - 1.7, 34.8], [56 - 0.7, 31.6], [56 + 0.7, 31.6], [56 + 1.7, 34.8], [56 + 1.7, 36.2]], "o", B, B + 1.5, SM, { caps: "front" }); k.rod([56, 0.3, B + 0.5], [56, 31.8, B + 0.5], 0.28, M.metal("#6b5a50", { rough: 0.6 }), { n: 5 }); } });
    }
    wing(0, 109, true); wing(355, 464, false);
    stains(k, 0, 109, 1, 62, B, function (c, w, h, r) {      // patches of new brick, rain, and cracks mended in white
      var i, x, y; for (i = 0; i < 7; i++) { c.fillStyle = "rgba(196,120,92," + (0.18 + 0.2 * r()) + ")"; x = r() * w; y = r() < 0.6 ? r() * h * 0.12 : r() * h * 0.4; c.fillRect(x, y, w * (0.02 + 0.05 * r()), h * (0.03 + 0.10 * r())); } streaks(34, 0.4)(c, w, h, r); c.strokeStyle = "rgba(214,196,176,0.5)"; c.lineWidth = 1.1;
      for (i = 0; i < 3; i++) { x = w * (0.18 + 0.3 * i + 0.1 * r()); y = h * (0.02 + 0.2 * r()); c.beginPath(); c.moveTo(x, y); for (var j = 0; j < 9; j++) { if (j % 2) x += (r() - 0.35) * 14; else y += 7 + 6 * r(); c.lineTo(x, y); } c.stroke(); }
    });
    k.at({ at: [0, 0, C], turn: -90 }, function () {       // the left side of the wing, seen from down the street
      var w = [], L = B - C, x = []; each(12, L - 12, 9, function (u, i) { x.push(u); w.push({ u: u - 3.2, y: 9, w: 6.4, h: 13.2, fw: 0.2, across: [0.25, 0.5, 0.75], up: [0.5], frame: BLACKSTEEL, deep: 0.7, blind: 0, lit: k.rnd() < 0.4 ? 0.6 : 0, hue: 0.45 }); [-2.6, 2.6].forEach(function (d) { w.push({ u: u + d - 0.8, y: 49.5, w: 1.6, h: 6, fw: 0.2, frame: WHITE, deep: 0.4, blind: 0, lit: k.rnd() < 0.2 ? 0.6 : 0 }); }); });
      wall(k, { u: [0, L], y: [0, 62], o: 0, m: BR, windows: w, cell: 26 }, 0.4, "work"); k.group(function () { k.box(0, L + 0.2, 62, 62.45, -1.1, 0.22, COPE, { all: true, cell: 40 }); k.box(0, L, 33.6, 34.3, 0, 0.4, WORN, { cell: 40 }); x.forEach(function (u) { ring(u - 3, u + 3, 22.2, 3, 0.24, 0.05, SHADOW, 6); ring(u - 3.2, u + 3.2, 22.2, 3.2, 1.0, 0.12, BR3, 6); }); }); stains(k, 0, L, 9, 62, 0, streaks(40, 0.36));
    });

    // ---- the roofs, and the high wall of the gymnasium behind, its ten arches bricked up long ago
    k.fine(22, function () {
      flat(k, 0.9, 157, C, B - 1, 60.6, ROOF, 40); flat(k, 309, 463, C, B - 1, 60.6, ROOF, 60); flat(k, 109, 355, B, A - 1, 60.4, ROOF, 24); k.face([0, 60.6, B - 1], [464, 60.6, B - 1], [464, 62, B - 1], [0, 62, B - 1], BR, { cell: 60 });
      k.face([157, 60, B], [309, 60, B], [309, 76, B], [157, 76, B], BR, { cell: 13 }); k.face([157, 60, C], [157, 60, B], [157, 76, B], [157, 76, C], M.metal("#5b5a57", { rib: 1.6, rough: 0.7 }), { cell: 30 }); k.face([309, 60, B], [309, 60, C], [309, 76, C], [309, 76, B], BR, { cell: 80 }); k.face([157, 76, B], [309, 76, B], [309, 78.5, C], [157, 78.5, C], ROOF, { cell: 40 });
      k.group(function () { k.box(156.8, 309.2, 76, 76.45, B - 1.2, B + 0.25, COPE, { all: true }); k.box(208, 258, 76.45, 77.4, B - 1.2, B + 0.2, BR, { all: true, skip: "bottom" }); k.box(207.8, 258.2, 77.4, 77.8, B - 1.3, B + 0.28, COPE, { all: true }); k.box(155.6, 158.6, 75.2, 78.6, B - 1.6, B + 1.2, SM, { all: true }); each(166, 300, 10, function (u) { ring(u - 4.2, u + 4.2, 67.2, 4.2, 0.75, B + 0.06, BR2, 8); }); each(-80, C + 14, 6, function (o) { k.box(156.2, 157, 60, 76.4, o - 1.3, o + 1.3, BR, { all: true, skip: "bottom right" }); }); });
    });
    stains(k, 157, 309, 60, 76, B, streaks(40, 0.34));
    k.group(function () { [[121, -44, 7, 3], [146, -46, 5, 3.4], [186, -43, 8, 3], [226, -45, 5, 3.6], [286, -44, 7, 3], [330, -45, 6, 3.4]].forEach(function (q) { k.box(q[0] - q[2] / 2, q[0] + q[2] / 2, 60.4, 60.4 + q[3], q[1] - 2, q[1] + 2, WHITE, { all: true }); }); [[24, -84], [92, -110], [60, -170]].forEach(function (q) { k.lathe([[1.2, 60.6], [1.2, 63.4], [2, 63.6], [1.6, 65], [0, 65.4]], q[0], q[1], STEEL, { n: 8 }); }); k.vent(40, -120, 60.6, 1.6); });

    // ---- the court in front: concrete, a bed of bark along the left wing, bicycles, lamps, parked cars
    pour(k, poured(k, 7, "#8d8679"), 14, 0, 464, B, 0, 0.05);
    k.group(function () {
      k.box(4, 101, 0, 1.25, -40.2, -39.3, M.stone("#b09c7e", { h: 0.6, long: 2, relief: 0.4 }), { all: true, cell: 30 }); k.box(4, 4.9, 0, 1.25, B, -40, M.stone("#b09c7e", { h: 0.6, long: 2, relief: 0.4 }), { cell: 30 }); k.face([4.9, 1.0, -40.2], [100, 1.0, -40.2], [100, 1.7, B], [4.9, 1.7, B], MULCH, { cell: 16 }); k.face([100, 0.06, -40.2], [104, 0.06, -46], [104, 0.06, B], [100, 1.7, B], MULCH);
      k.box(196, 268, 0, 0.5, -13.6, -4.4, M.paint("#a39c8e", { rough: 0.9 }), { all: true, cell: 30 }); flat(k, 196.6, 267.4, -13, -5, 0.53, MULCH, 18);
      flat(k, 104, 356, -1.5, -0.7, 0.42, M.paint("#b48f35", { rough: 0.8, grime: 0.8 }), 60); k.box(104, 356, 0, 0.42, -1.6, -0.68, M.paint("#b48f35", { rough: 0.8, grime: 0.8 }), { cell: 60, skip: "top bottom", all: true });
      for (var i = 0; i < 9; i++) flat(k, 12 + i * 9.5, 12.35 + i * 9.5, -30, -13, 0.09, M.paint("#b9b7b0", { rough: 0.8, grime: 0.9 }), 40);
    });
    [[12, 2], [21, 1.6], [33, 2.2], [44, 1.7], [58, 1.9], [69, 2.2], [80, 1.7], [92, 2]].forEach(function (c, i) { shrub(k, c[0], 1.2, -43.5 - (i % 3) * 2.6, c[1], c[1] * 1.5, 0, i % 3 === 1 ? RUSTLEAF : LEAF); });
    [[201, -9, 1.5], [207, -7, 1.3], [214, -10, 1.8], [222, -7.5, 1.3], [231, -9.6, 1.9], [240, -7, 1.4], [248, -10, 1.7], [256, -7.6, 1.4], [263, -9.4, 1.6]].forEach(function (c, i) { if (i % 3 === 2) tuft(k, c[0], 0.5, c[1], 3); shrub(k, c[0] + 2, 0.4, c[1], c[2], c[2] * 1.3, 0, [LEAF, PLUM, DARKLEAF][i % 3]); });
    rack(k, 160, -17, 6, 0.7); rack(k, 276, -17, 6, 0.5);
    k.group(function () { [16, 35, 54, 73].forEach(function (u) { k.rod([u, 0, -33], [u, 7, -33], 0.07, STEEL, { n: 4 }); k.box(u - 0.5, u + 0.5, 5.4, 7, -32.95, -32.85, M.paint("#24599b", { rough: 0.5 }), { all: true }); }); });
    mast(k, 110, -5, 27, 2.6, 4); mast(k, 243, -8.6, 27, 2.4, 4); mast(k, 376, -5, 27, 2.4, 4);
    [[60, 13, 118, 5], [180, 13, 122, 5.5], [300, 13, 122, 5], [420, 13, 118, 3.6]].forEach(function (p) { k.light(p[0], p[1], p[2], "#ffe6c8", p[3], { r: 3 }); });
    [[17, -21.5, 180], [45.6, -21.5, 0], [64.6, -21.5, 180]].forEach(function (c) { k.spot("car", c[0], c[1], { turn: c[2] }); });
    [[118, -19, 40], [140, -14, 120], [144, -14.6, -60], [232, -20, 180], [168, -13, 200], [318, -17, 90]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2] }); });
  });
  // ====================================================================================================================
  // The veterans' hospital, 1952, on its hill above the highway: a blank brick tower with one column of windows and a crown of
  // antennas, long wings with a small window over a small window up each end, and a low brick front with a stepped parapet.
  T.model("va-hospital", { w: 468, h: 177, d: 268, cell: 26 }, function (k) {
    var G = 6.5, F = -108, TW = -188, RC = -214, WG = -162, BK = -268, BR = M.brick("#8b5642", { mortar: 0.24, vary: 0.35 }), BRS = M.brick("#7c4c3b", { mortar: 0.22, vary: 0.35 }), CAP = M.paint("#8d8274", { rough: 0.7, grime: 0.4 }), BRONZE = M.paint("#1d1b1a", { rough: 0.5 }), PALE = M.paint("#c4bda9", { rough: 0.7, grime: 0.3 }), SHADE = M.paint("#8f8b7c", { rough: 0.95 }), SHADE2 = M.paint("#a39e8c", { rough: 0.95 }), ROOF = M.paint("#5a5754", { rough: 0.95, grime: 0.6 }), CONC = M.pave("#8f8c84", { size: 14 }), GREY = M.metal("#8b9294", { rough: 0.5 }), COOL = M.metal("#6f7a7a", { rough: 0.6, rib: 0.8, across: true }), RAMP = M.paint("#8a8883", { rough: 0.95, grime: 0.8 }), PIPE = M.metal("#a4abaa", { rough: 0.35 }), WOOD = M.boards("#6b4a34", { wear: 0.6 });
    k.plot = [0, 468, 0, 32];
    function row(i) { return G + 30.8 + 11 * i; }
    // a strip of n panes under one long pale sill; every pane has its own shade
    function strip(u, i, n, more) { var q = { u: u, y: row(i), w: n * 4.6, h: 4.4, deep: 0.5, fw: 0.34, bar: 0.85, frame: BRONZE, sill: PALE, up: [] }; for (var j = 1; j < n; j++) q.up.push(j / n); for (j in more) q[j] = more[j]; return q; }
    function one(u, y) { return { u: u, y: y, w: 3.8, h: 4.4, deep: 0.5, fw: 0.34, frame: BRONZE, sill: PALE }; }
    function shades(w, o) { w.forEach(function (e) { if (e.lit) return; var n = (e.up || []).length + 1, p = e.w / n; for (var j = 0; j < n; j++) { var t = k.rnd(), d = t < 0.55 ? 1 : t < 0.75 ? 0.55 : 0; if (d) quad(k, e.u + p * j + 0.42, e.u + p * (j + 1) - 0.42, e.y + 0.34 + (e.h - 0.68) * (1 - d), e.y + e.h - 0.34, o - 0.46, k.rnd() < 0.5 ? SHADE : SHADE2); } }); }
    function low(a) { return a[1] < G + 31; }
    function brick(u0, u1, y0, y1, o, w, on, m) { wall(k, { u: [u0, u1], y: [y0, y1], o: o, m: m || BR, windows: w, even: low }, on === undefined ? 0.34 : on, "work"); k.group(function () { shades(w, o); }); }
    function cap(u0, u1, y, o0, o1) { k.group(function () { k.box(u0 - 0.2, u1 + 0.2, y, y + 0.5, o1 - 1.3, o1 + 0.22, CAP, { all: true, cell: 60, skip: "bottom" }); }); }
    function eight(fn, a) { for (var i = a === undefined ? 0 : a; i < 8; i++) fn(i); }

    // ---- the tower
    var w = [], i; for (i = 0; i < 10; i++) w.push(strip(227.1, i, 3, { sill: null, fw: 0.2 })); [[211, 145], [207.4, 129.5], [219, 120.5]].forEach(function (q) { w.push({ u: q[0], y: G + q[1] - 1, w: 2.3, h: 3, deep: 0.3, fw: 0.15, frame: BRONZE, lit: 0, blind: 0 }); });
    brick(206, 262, G, G + 155, TW, w, 0.6);
    k.group(function () { for (i = 0; i < 10; i++) { var y = row(i); quad(k, 226.5, 241.5, y - 0.6, y, TW + 0.07, PALE); quad(k, 226.5, 241.5, y + 4.4, y + 5, TW + 0.07, PALE); quad(k, 226.5, 227.1, y, y + 4.4, TW + 0.07, PALE); quad(k, 240.9, 241.5, y, y + 4.4, TW + 0.07, PALE); } });
    k.face([206, G, BK], [206, G, TW], [206, G + 155, TW], [206, G + 155, BK], BR); k.face([262, G, TW], [262, G, BK], [262, G + 155, BK], [262, G + 155, TW], BR, { cell: 50 }); flat(k, 206, 262, BK, TW - 1, G + 153.6, ROOF, 60); cap(206, 262, G + 155, BK, TW); k.box(205.8, 207, G + 155, G + 155.5, BK, TW, CAP, { all: true, cell: 60 });

    // ---- the crown: a railing, white antenna panels bunched at the corners, flues and whips; a caged ladder on the left
    k.fine(60, function () { k.group(function () {
      var T0 = G + 155.5, r = k.rnd; [[206.3, 261.7]].forEach(function (e) { [1.6, 3.4].forEach(function (y) { k.rod([e[0], T0 + y, TW - 0.4], [e[1], T0 + y, TW - 0.4], 0.09, GREY, { n: 3 }); k.rod([206.3, T0 + y, TW - 0.4], [206.3, T0 + y, TW - 54], 0.09, GREY, { n: 3 }); }); }); each(206.3, 261.7, 15, function (u) { k.rod([u, T0, TW - 0.4], [u, T0 + 3.4, TW - 0.4], 0.08, GREY, { n: 3 }); }); each(TW - 6, TW - 54, 8, function (o) { k.rod([206.3, T0, o], [206.3, T0 + 3.4, o], 0.08, GREY, { n: 3 }); });
      [[205.2, -1.2, 6.5, -4.5], [206.8, 0.7, 7.2, -1.5], [208.9, 0.7, 5.6, 1], [215.6, 0.5, 6.2, 1.6], [252.9, 0.5, 5.4, 1.2], [257.4, 0.7, 7.6, 1.8], [259.9, 0.7, 6, 0.4], [262.7, -0.8, 7, -2.5], [205.2, -9, 6.6, -3], [205.2, -20, 6.2, -1]].forEach(function (q) { k.rod([q[0], T0 + q[3] - 0.8, TW + q[1]], [q[0], T0 + q[3] + q[2] + 1, TW + q[1]], 0.13, GREY, { n: 4 }); k.box(q[0] - 0.55, q[0] + 0.55, T0 + q[3], T0 + q[3] + q[2], TW + q[1] + 0.15, TW + q[1] + 0.6, WHITE, { all: true }); });
      [[212.5, 1.35, 10.5, "#6b6f70"], [210, 0.75, 6.4, "#4f5354"]].forEach(function (q) { k.lathe([[q[1], T0 - 2], [q[1], T0 + q[2]], [q[1] * 1.25, T0 + q[2] + 0.2], [q[1] * 1.25, T0 + q[2] + 1], [0, T0 + q[2] + 1.2]], q[0], TW - 7, M.metal(q[3], { rough: 0.5 }), { n: 9 }); });
      k.lathe([[1.3, T0 + 1], [1.3, T0 + 3.4], [0.8, T0 + 4], [0, T0 + 4.1]], 250.5, TW - 4, WHITE, { n: 8 }); [[222, 5], [225, 7], [240, 12], [243.5, 14.5], [232, 6]].forEach(function (q) { k.rod([q[0], T0, TW - 3], [q[0], T0 + q[1], TW - 3], 0.08, GREY, { n: 3, r2: 0.03 }); });
      [208.6, 210.2].forEach(function (o) { k.rod([205.3, G + 108, TW + 196 - o], [205.3, T0 + 4, TW + 196 - o], 0.08, GREY, { n: 3 }); }); each(G + 112, T0 + 3, 11, function (y) { var p = [], j; for (j = 0; j <= 6; j++) { var g = j / 6 * Math.PI; p.push([205.5 - 2.1 * Math.sin(g), y, TW - 13.4 + 1.4 * Math.cos(g)]); } k.tube(p, 0.06, GREY, { n: 3, caps: false }); }); each(G + 112, T0 + 3, 1, function () { [-1.9, -1.4].forEach(function (x) { k.rod([205.4 + x, G + 112, TW - 13.4 - (x < -1.6 ? 0 : 0.9)], [205.4 + x, T0 + 3, TW - 13.4 - (x < -1.6 ? 0 : 0.9)], 0.05, GREY, { n: 3 }); }); });
    }); });

    // ---- the walls that step back on both sides of it, eight rows of strips; a small window beside the wing
    [0, 1].forEach(function (r) { w = []; function at(a, len) { return r ? 262 + a : 206 - a - len; } eight(function (i) { [0.6, 22.2, 43.8].forEach(function (a) { w.push(strip(at(a, 18.4), i, 4)); }); w.push(one(at(65.2, 3.8), row(i))); }); var a = r ? 262 : 137, b = r ? 331 : 206; brick(a, b, G, G + 119, RC, w); flat(k, a, b, BK, RC - 1, G + 117.6, ROOF, 60); cap(a, b, G + 119, BK, RC); });

    // ---- the wings that come forward again: one small window over another up the blank end, strips along the side
    [0, 1].forEach(function (r) {
      var a = r ? 331 : 93, b = a + 44, L = WG - RC, H = G + 124; w = []; eight(function (i) { w.push(one(a + 20.1, row(i))); }, -1); w.push({ u: a + 20.1, y: G + 9, w: 3.8, h: 4.4, deep: 0.5, fw: 0.34, frame: BRONZE, sill: PALE }); brick(a, b, G, H, WG, w, 0.3);
      function side() { var w = []; eight(function (i) { w.push(one(3.4, row(i)), strip(10.6, i, 4), strip(32, i, 4)); }, -1); brick(0, L, G, H, 0, w, 0.36); }
      k.at({ at: [a, 0, RC], turn: -90 }, side); if (!r) k.at({ at: [b, 0, WG], turn: 90 }, function () { k.face([0, G, 0], [L, G, 0], [L, H, 0], [0, H, 0], BR); k.group(function () { eight(function (i) { quad(k, 1.6, 20, row(i), row(i) + 4.4, 0.04, BRONZE); quad(k, 23, 41.4, row(i), row(i) + 4.4, 0.04, BRONZE); quad(k, 44.8, 48.6, row(i), row(i) + 4.4, 0.04, BRONZE); }, -1); }); });
      k.face([a, G + 118, BK], [a, G + 118, RC], [a, H, RC], [a, H, BK], BR, { cell: 60 }); if (r) k.face([b, G, WG], [b, G, BK], [b, H, BK], [b, H, WG], BR, { cell: 60 }); flat(k, a, b, BK, WG - 1, H - 1.4, ROOF, 60); cap(a, b, H, BK, WG); k.box(a - 0.2, a + 1, H, H + 0.5, BK, WG, CAP, { all: true, cell: 60 });
    });

    // ---- the outer ends, set back and a little lower, with one strip of blue-grey glass from top to bottom
    [0, 1].forEach(function (r) {
      w = []; function at(x, len) { return r ? 375 + x : 93 - x - len; } eight(function (i) { w.push(strip(at(6, 13.8), i, 3), strip(at(24, 18.4), i, 4), strip(at(60, 18.4), i, 4)); }, -1); var a = r ? 375 : 0, b = a + 93; wall(k, { u: [a, b], y: [G, G + 119], o: RC, m: BR, windows: w, even: low, holes: [{ u: at(45, 9), y: G + 3, w: 9, h: 114, deep: 0.4 }] }, 0.3, "work"); k.group(function () { shades(w, RC); });
      k.face([at(45, 9), G + 3, RC - 0.3], [at(45, 9) + 9, G + 3, RC - 0.3], [at(45, 9) + 9, G + 117, RC - 0.3], [at(45, 9), G + 117, RC - 0.3], M.glaze("#4a5a66", { bay: 4.5, floor: 11.4, lit: 0.24 }), { uv: [[0, 0], [9, 0], [9, 114], [0, 114]], cell: 60 });
      flat(k, a, b, BK, RC - 1, G + 117.6, ROOF, 60); cap(a, b, G + 119, BK, RC);
    });
    k.at({ at: [0, 0, BK], turn: -90 }, function () { var w = []; eight(function (i) { w.push(strip(6, i, 3), one(25, row(i)), strip(34, i, 3)); }, -1); brick(0, 54, G, G + 119, 0, w, 0.3); k.box(-0.2, 54, G + 119, G + 119.5, -1, 0.22, CAP, { all: true, cell: 60 }); });

    // ---- on the roofs: a brown penthouse with fat silver pipes, two long cooling boxes, white and grey boxes
    k.fine(60, function () { k.group(function () {
      var R = G + 117.6; k.box(188, 206, R, R + 11, BK, RC - 16, BRS, { all: true, skip: "bottom right" }); k.box(262, 281, R, R + 11, BK, RC - 14, BRS, { all: true, skip: "bottom left" }); k.box(187.8, 206, R + 11, R + 11.5, BK, RC - 15.8, CAP, { all: true }); k.box(262, 281.3, R + 11, R + 11.5, BK, RC - 13.8, CAP, { all: true });
      [0, 1, 2].forEach(function (j) { var o = RC - 17 - j * 4; k.tube([[264, R + 13.4 + j * 0.5, o], [280, R + 13.6 + j * 0.5, o], [286 + j, R + 13 + j * 0.5, o], [288.5 + j, R + 9, o], [288.8 + j, R, o]], 0.95, PIPE, { n: 6, caps: false }); }); [[264, 277], [276, 288]].forEach(function (e) { each(e[0], e[1], 3, function (u) { k.rod([u, R + 11, RC - 14.4], [u, R + 16, RC - 14.4], 0.14, GREY, { n: 3 }); }); }); k.rod([264, R + 16, RC - 14.4], [288, R + 16, RC - 14.4], 0.14, GREY, { n: 3 }); k.rod([264, R + 14.2, RC - 14.4], [288, R + 14.2, RC - 14.4], 0.1, GREY, { n: 3 });
      [296, 316].forEach(function (u) { k.box(u - 8.6, u + 8.6, R + 2.2, R + 8.4, RC - 17, RC - 8, COOL, { all: true }); [-5.4, 0, 5.4].forEach(function (x) { k.lathe([[2.2, R + 8.4], [2.2, R + 9.5], [1.7, R + 9.6], [0, R + 9.2]], u + x, RC - 12, GREY, { n: 9 }); }); each(u - 8, u + 8, 4, function (x) { k.rod([x, R, RC - 8.2], [x, R + 2.3, RC - 8.2], 0.16, GREY, { n: 4 }); }); }); k.rod([284, R + 3.6, RC - 3], [330, R + 3.6, RC - 3], 0.08, GREY, { n: 3 }); k.rod([284, R + 2, RC - 3], [330, R + 2, RC - 3], 0.07, GREY, { n: 3 }); each(284, 330, 9, function (u) { k.rod([u, R + 0.5, RC - 3], [u, R + 3.6, RC - 3], 0.07, GREY, { n: 3 }); });
      k.box(340, 366, G + 122.6, G + 131, WG - 26, WG - 12, M.metal("#b9bcb8", { rough: 0.6, rib: 1.6 }), { all: true }); k.box(337, 341, G + 122.6, G + 127, WG - 22, WG - 14, WHITE, { all: true }); k.box(322, 328, R, R + 5.4, RC - 9, RC - 3, WHITE, { all: true });
      [[28, RC - 22, 9, 5], [66, RC - 30, 12, 4.4], [404, RC - 24, 10, 5], [440, RC - 32, 12, 4]].forEach(function (q) { k.box(q[0] - q[2] / 2, q[0] + q[2] / 2, R, R + q[3], q[1] - 4, q[1] + 4, GREY, { all: true }); }); [[112, WG - 24], [122, WG - 40]].forEach(function (q) { k.lathe([[1.6, G + 122.6], [1.6, G + 126], [2.4, G + 126.3], [2, G + 127.6], [0, G + 128]], q[0], q[1], GREY, { n: 8 }); });
    }); });

    // ---- the low front: nine bays under a parapet that climbs in steps to a piece no wider than one of them
    k.fine(9, function () {
      var S = [[179, 195, 16], [195, 211, 18], [211, 227, 20], [227, 243, 22.4], [243, 259, 20], [259, 277, 18], [277, 323, 16]], Y = G + 10.6;
      S.forEach(function (q, i) { k.box(q[0], q[1], Y, G + q[2], F - 1.4, F, BR, { all: true, skip: (i ? "left " : "") + (i < 6 ? "right" : "") }); k.box(q[0] - 0.15, q[1] + 0.15, G + q[2], G + q[2] + 0.45, F - 1.6, F + 0.2, CAP, { all: true, cell: 30 }); if (i && q[2] > S[i - 1][2]) k.face([q[0], G + S[i - 1][2], F - 1.4], [q[0], G + S[i - 1][2], F], [q[0], G + q[2], F], [q[0], G + q[2], F - 1.4], BR); if (i < 6 && q[2] > S[i + 1][2]) k.face([q[1], G + S[i + 1][2], F], [q[1], G + S[i + 1][2], F - 1.4], [q[1], G + q[2], F - 1.4], [q[1], G + q[2], F], BR); });
      for (var i = 0; i <= 9; i++) { var c = 180.4 + i * 15.9; k.box(c - 1.4, c + 1.4, G, Y, F - 2.8, F, BR, { all: true, skip: "top bottom" }); }
      k.box(211, 259, G, G + 3.1, F - 1.6, F - 0.5, BR, { skip: "bottom" }); k.box(210.8, 259.2, G + 3.1, G + 3.4, F - 1.7, F - 0.3, CAP, { cell: 30 });
      flat(k, 179, 323, F - 12, F, G + 0.12, M.pave("#8b8274", { size: 4 }), 9); k.face([179, Y - 0.02, F - 12], [323, Y - 0.02, F - 12], [323, Y - 0.02, F], [179, Y - 0.02, F], M.paint("#8d8477", { rough: 0.9 }));
      k.face([211, G + 3.4, F - 1.2], [259, G + 3.4, F - 1.2], [259, Y, F - 1.2], [211, Y, F - 1.2], M.glaze("#2b2f31", { bay: 5.333, floor: 9.4, lit: 0.85 }), { uv: [[0, 1.8], [48, 1.8], [48, 9], [0, 9]] }); k.group(function () { each(211, 259, 10, function (u) { quad(k, u - 0.14, u + 0.14, G + 3.4, Y, F - 1.1, BRONZE); }); }); k.shop({ u: [182, 210], y: [G + 0.12, Y], o: F - 11, frame: BRONZE, fw: 0.2, bulk: 1.2, bulkM: BR, parts: ["glass 5", "glass 5", "door 3.4", "door 3.4", "glass 6"], scene: "lobby", level: 0.85, deep: 7.4 }); k.shop({ u: [259.5, 321], y: [G + 0.12, Y], o: F - 11, frame: BRONZE, fw: 0.2, bulk: 1.2, bulkM: BR, parts: ["glass 6", "door 3.4", "door 3.4", "glass 6", "glass 6", "panel 3", "glass 6", "glass 6"], scene: "lobby", level: 0.85, deep: 7.4 });
      k.face([179, G, F - 40], [179, G, F - 2.8], [179, G + 16, F - 2.8], [179, G + 16, F - 40], BR); flat(k, 179, 323, F - 40, F - 1.4, G + 13.6, ROOF, 40); k.box(182, 298, G, G + 18, TW, F - 18, BR, { all: true, skip: "bottom back top", cell: 40 }); flat(k, 182.8, 297.2, TW, F - 18.8, G + 17.4, ROOF, 40); k.face([182.8, G + 17.4, F - 18.8], [297.2, G + 17.4, F - 18.8], [297.2, G + 18, F - 18.8], [182.8, G + 18, F - 18.8], BRS, { cell: 60 }); k.group(function () { k.box(181.8, 298.2, G + 18, G + 18.4, F - 19, F - 17.8, CAP, { all: true, cell: 60 }); [[200, F - 34, 7, 3.4], [262, F - 40, 9, 4], [282, F - 30, 5, 3]].forEach(function (q) { k.box(q[0] - q[2] / 2, q[0] + q[2] / 2, G + 17.4, G + 17.4 + q[3], q[1] - 2.5, q[1] + 2.5, GREY, { all: true }); }); });
      [188.3, 204.2, 267.8, 283.7, 299.6, 315.5].forEach(function (c, i) { k.group(function () { k.face([c - 1, Y - 0.04, F - 7], [c + 1, Y - 0.04, F - 7], [c + 1, Y - 0.04, F - 5], [c - 1, Y - 0.04, F - 5], M.light("#fff0d6", 5)); }); k.light(c, Y - 0.6, F - 5.5, "#ffe8c8", 0.62, { down: true, r: 0.6 }); });
    });

    // ---- the hill: lawn, the lot along its top, an island of river stones with the flagpoles
    k.fine(12, function () {
      sward(k, [0, 0.06, 0], [468, 0.06, 0], [468, 5.9, -36], [0, 5.9, -36], GREEN, 22); sward(k, [0, 5.9, -36], [468, 5.9, -36], [468, G, -46], [0, G, -46], GREEN, 24); k.face([0, 0, -46], [0, 0.06, 0], [0, 5.9, -36], [0, G, -46], GREEN, { cell: 30 }); k.face([0, 0, BK], [0, 0, -46], [0, G, -46], [0, G, BK], RAMP, { cell: 60 });
      flat(k, 0, 468, F, -46, G, M.pave("#55534f", { kind: "asphalt" }), 21); flat(k, 0, 468, BK, F, G, GREEN, 40); pour(k, poured(k, 6, "#87837a"), 12, 160, 345, F - 3, F + 9, G + 0.42);
      k.group(function () { k.box(160, 345, G, G + 0.42, F + 8.6, F + 9.1, M.paint("#a8873a", { rough: 0.85, grime: 0.8 }), { skip: "bottom", cell: 40 }); k.box(0, 468, G, G + 0.4, -46.5, -45.9, RAMP, { all: true, skip: "bottom", cell: 60 }); for (var i = 0; i < 21; i++) if (i !== 10 && i !== 11) flat(k, 14 + i * 18.6, 14.35 + i * 18.6, -64, -47, G + 0.03, M.paint("#aaa79f", { rough: 0.9, grime: 0.9 }), 40); });
      k.extrude([[182, -92], [196, -94.6], [214, -93], [220, -88], [212, -83.4], [194, -82.4], [183, -86]], "y", G, G + 0.5, RAMP, { cell: 14, capm: M.pave("#a39b8c", { kind: "gravel" }) });
      k.fine(14, function () { var ST = M.pave("#736c5d", { kind: "gravel" }); k.face([262, 5.1, -30], [316, 5.1, -30], [326, 6.02, -36], [250, 6.02, -36], ST); k.face([250, 6.02, -36], [326, 6.02, -36], [334, G + 0.12, -45.9], [246, G + 0.12, -45.9], ST); });
      [[266, -36, 1.6], [279, -40, 2], [300, -34.6, 1.4], [312, -41, 1.8], [321, -38, 1.2]].forEach(function (q) { k.group(function () { k.ball([q[0], 6.2, q[1]], [q[2] * 1.2, q[2] * 0.7, q[2]], M.stone("#8a8172", { h: 6, long: 2, relief: 0.6 }), { n: 7 }); }); }); [[272, -37.4], [294, -41.6], [306, -37]].forEach(function (q) { tuft(k, q[0], 6.2, q[1], 3); });
    });
    k.group(function () {
      k.lathe([[0.42, G + 0.4], [0.3, G + 30], [0.16, G + 58], [0.34, G + 58.1], [0.3, G + 58.7], [0, G + 58.8]], 206, -88, WHITE, { n: 7 }); k.lathe([[0.26, G + 0.4], [0.12, G + 34], [0.24, G + 34.1], [0, G + 34.5]], 196, -88, WHITE, { n: 6 });
    });
    flag(k, 206.3, G + 57, -88, 15, 9.6, STARS); flag(k, 206.3, G + 45.6, -88, 9, 6, function () { return M.cloth("#17181a"); }); flag(k, 196.2, G + 33.4, -88, 8, 5, function (i, j) { return j === 1 && i > 1 && i < 4 ? M.cloth("#cfc8ba") : M.cloth("#982824"); });

    // ---- benches, a caged tree or two behind the parapet, lamps, shrubs, parked cars
    [[216.5, 0], [226, 0], [240, 0], [250, 0], [272, 0], [290, 0]].forEach(function (q) { k.at({ at: [q[0], G + 0.42, F + 2.4] }, function () { k.group(function () { k.box(-3, 3, 1.45, 1.66, -0.1, 1.44, WOOD, { all: true, skip: "back" }); [2.1, 2.7].forEach(function (y) { k.box(-3, 3, y, y + 0.42, -0.4, -0.28, WOOD, { all: true, skip: "back bottom" }); }); [-2.6, 2.6].forEach(function (x) { k.box(x - 0.08, x + 0.08, 0, 3.1, -0.45, -0.3, IRON, { all: true }); k.box(x - 0.08, x + 0.08, 0, 1.5, 1.2, 1.35, IRON, { all: true }); }); }); }); });
    bin(k, 233.3, F + 2.2, G + 0.42); bin(k, 208.8, F + 2.2, G + 0.42); small(k, 166, G, F - 34, 24, 9, LEAF, 120); small(k, 187, G + 10, F - 26, 15, 7, LEAF, 110); small(k, 306, G + 10, F - 24, 15, 8, LEAF, 100); small(k, 319, G + 8, F - 30, 16, 7, LEAF, 110); small(k, 288, 4.9, -30, 21, 5.5, LEAF, 150);
    [[142, 2.6], [104, 2.4], [112, 3], [122, 2.4], [84, 2.6], [56, 2.8], [30, 2.6], [356, 2.6]].forEach(function (q) { shrub(k, q[0], G, (q[0] < 93 ? RC : q[0] < 140 || q[0] > 331 ? WG : -168) + 4, q[1], q[1] * 1.7, 0, DARKLEAF); });
    [[60, -68], [140, -68], [232, -80], [330, -72], [410, -68]].forEach(function (q) { pole(k, q[0], q[1], G, 22, 3.2); });
    [[112, WG + 17], [356, WG + 17], [30, RC + 22], [436, RC + 22]].forEach(function (q) { pole(k, q[0], q[1], G, 17, 2.4); });
    [[23, 180], [41.6, 0], [60, 180], [78.8, 180], [97.5, 0], [116, 180], [134.7, 180], [153.4, 0], [264.5, 180], [320.8, 0], [339, 180], [358, 180]].forEach(function (q) { k.spot("car", q[0], -55.5, { turn: q[1], y: G }); }); k.spot("car", 252, F + 14, { turn: 90, y: G }); k.spot("car", 150, F + 13, { turn: 90, y: G });
    [[222, F + 7, 30, G + 0.42], [262, F + 6, -40, G + 0.42], [264.5, F + 6.6, 150, G + 0.42], [192, F - 4, 180, G + 0.12], [276, F - 5, 0, G + 0.12], [244, -74, 200, G]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], y: p[3] }); });

    [[60, 30, -10, 6], [170, 34, 0, 7], [300, 34, 0, 7], [420, 30, -10, 5]].forEach(function (p) { k.light(p[0], p[1], p[2], "#ffe6c8", p[3], { r: 4 }); });
  });
  // ====================================================================================================================
  // The new campus water tower, in service since March 2026: a plain white steel cylinder as tall as a building of thirteen floors, six
  // flat ribs up its sides, and a broad plain ring carried out round its top on wedge-shaped brackets. It is not lit at night.
  T.model("campus-water-tower", { w: 104, h: 140, d: 104, cell: 13 }, function (k) {
    var U = 52, O = -52, R = 30, WH = M.paint("#e2e2dd", { rough: 0.4, grime: 0.26 }), W2 = M.paint("#d5d6d1", { rough: 0.45, grime: 0.34 }), SEAM = M.paint("#c9cac5", { rough: 0.6 }), DARK = M.paint("#5c6163", { rough: 0.8 }), CONC = M.paint("#8f8b82", { rough: 0.92, grime: 0.55 }), POST = M.metal("#8d9291", { rough: 0.5 });
    k.plot = [-10, 114, 0, 24];
    function ring(r0, y0, r1, y1, m, n, c) { k.lathe([[r0, y0], [r1, y1]], U, O, m, { n: n || 48 }); }

    // ---- the tank: courses of plate with a weld between them
    k.lathe([[33.6, 0], [33.6, 1.0], [33, 1.3], [R, 1.3]], U, O, CONC, { n: 36 }); ring(R + 0.9, 1.3, R + 0.9, 1.55, W2, 48); k.lathe([[R + 0.9, 1.55], [R, 1.55]], U, O, W2, { n: 48 }); ring(R, 1.5, R, 119, WH, 48); k.fine(60, function () { k.group(function () { for (var i = 1; i < 12; i++) ring(R + 0.025, 1.4 + 9.8 * i, R + 0.025, 1.6 + 9.8 * i, SEAM, 48); }); });

    // ---- the ring that stands out round the top, the low dome inside it, and the dark gap beneath
    ring(38, 118.8, 38, 137.6, WH, 60); k.lathe([[38, 137.6], [37.8, 138], [37.2, 138], [37.1, 131]], U, O, WH, { n: 60 }); k.lathe([[36.6, 119.0], [38.02, 118.8]], U, O, W2, { n: 60 }); k.lathe([[38.05, 118.8], [38.05, 119.3]], U, O, W2, { n: 60 }); k.lathe([[38.05, 137.1], [38.05, 137.6]], U, O, W2, { n: 60 });
    k.lathe([[R, 119.2], [36.7, 119.2]].reverse(), U, O, DARK, { n: 36 }); ring(R + 0.04, 116.6, R + 0.04, 119.2, DARK, 48); k.lathe([[R + 7.1, 131.2], [R, 131.6], [24, 134.2], [14, 136], [5, 136.7], [0, 136.8]], U, O, W2, { n: 30 });
    k.group(function () { k.lathe([[0.8, 136.6], [0.8, 138.6], [1.3, 138.8], [1, 139.6], [0, 139.8]], U, O, WH, { n: 8 }); k.fine(60, function () { for (var i = 0; i < 6; i++) { var g = (-14 + 60 * i + 30) * Math.PI / 180, z = Math.cos(g); if (z < -0.6) continue; [-1, 1].forEach(function (e) { var a = g - e * 0.36, b = g + e * 0.12, c = g + e * 0.36; k.rod([U + Math.sin(a) * 30.3, 109, O + Math.cos(a) * 30.3], [U + Math.sin(b) * 37, 119, O + Math.cos(b) * 37], 0.16, W2, { n: 3 }); k.rod([U + Math.sin(c) * 30.3, 109, O + Math.cos(c) * 30.3], [U + Math.sin(c) * 37, 119, O + Math.cos(c) * 37], 0.2, W2, { n: 3 }); }); } }); });

    // ---- six flat ribs joined to the tank, each spreading into a wedge that carries the ring
    for (var i = 0; i < 6; i++) k.at({ at: [U, 0, O], turn: -14 + 60 * i }, function () {
      k.box(-2, 2, 1.4, 106, R - 0.8, R + 1.55, WH, { skip: "bottom top", cell: 11 }); k.group(function () { quad(k, -0.05, 0.05, 1.5, 106, R + 1.57, SEAM); k.box(-2.5, 2.5, 1.4, 2.1, R - 0.6, R + 2.3, W2, {}); });
      var y0 = 105.6, y1 = 118.9, a = [[-2, y0, R + 1.55], [2, y0, R + 1.55], [4.3, y1, R + 7.7], [-4.3, y1, R + 7.7]]; k.face(a[0], a[1], a[2], a[3], WH); k.face([-2, y0, R - 0.8], a[0], a[3], [-4.3, y1, R - 0.4], WH); k.face(a[1], [2, y0, R - 0.8], [4.3, y1, R - 0.4], a[2], WH);
      if (i) return; [[14, 1], [34, -1], [54, 1], [74, -1], [94, 1]].forEach(function (q) { [-1, 1].forEach(function (e) { k.group(function () { k.extrude([[R + 1.55, q[0]], [R + 1.55, q[0] + 1.5], [R + 2.7, q[0] + 1.5]], "u", e * 1.6 - 0.1, e * 1.6 + 0.1, W2, {}); }); }); });
    });
    [60, -60].forEach(function (g) { k.at({ at: [U, 0, O], turn: -14 + g }, function () { k.group(function () { [14, 34, 54, 74, 94].forEach(function (y) { [-1, 1].forEach(function (e) { k.extrude([[R + 1.55, y], [R + 1.55, y + 1.5], [R + 2.7, y + 1.5]], "u", e * 1.6 - 0.1, e * 1.6 + 0.1, W2, {}); }); }); }); }); });

    // ---- a white pipe beside the front rib, ending just off the ground in a fatter elbow; a steel door and a round hatch
    k.at({ at: [U, 0, O], turn: -14 }, function () {
      k.group(function () { k.rod([3.4, 4.4, R + 1.1], [3.4, 119, R + 1.1], 0.5, WH, { n: 8, long: 14 }); k.tube([[3.4, 6.2, R + 1.1], [3.4, 4, R + 1.1], [3.4, 2.8, R + 1.5], [3.4, 2.3, R + 2.6], [3.4, 2.2, R + 3.4]], 0.78, WH, { n: 8 }); each(10, 112, 10, function (y) { k.box(2, 4.1, y, y + 0.3, R - 0.2, R + 1.8, W2, { all: true }); }); });
    });
    k.at({ at: [U, 0, O], turn: -40 }, function () { k.group(function () { k.box(-2, 2, 1.3, 9, R - 0.6, R + 0.35, W2, {}); quad(k, -1.6, 1.6, 1.6, 8.6, R + 0.38, M.paint("#b8bbb8", { rough: 0.5, grime: 0.5 })); quad(k, 1.1, 1.35, 4.4, 5, R + 0.42, IRON); k.box(-2.4, 2.4, 0, 1.3, R, R + 4.6, CONC, {}); k.box(-2.4, 2.4, 0, 0.7, R + 4.6, R + 5.8, CONC, {}); k.box(-0.5, 0.5, 9.8, 10.3, R, R + 0.8, IRON, { all: true }); }); });
    k.at({ at: [U, 0, O], turn: 22 }, function () { k.group(function () { k.extrude(k.bow(-1.5, 1.5, 4, 1.5, 8).concat(k.bow(-1.5, 1.5, 4, -1.5, 8).reverse().slice(1, -1)), "o", R - 0.3, R + 0.5, W2, { caps: "front" }); }); });

    // ---- the yard: gravel, pipe posts, a chain-link fence with a gate, two lot lamps outside it
    flat(k, 0, 104, -104, -3, 0.06, M.pave("#8b8577", { kind: "gravel" }), 15); flat(k, 0, 104, -3, 0, 0.05, GREEN, 26); pour(k, poured(k, 5.5, "#87837a"), 11, 40, 62, -21, -3, 0.1);
    k.group(function () { [[38.6, -17], [38.6, -9], [63.6, -17], [63.6, -9], [30, -18], [72, -19]].forEach(function (q) { k.lathe([[0.32, 0], [0.32, 3.9], [0.2, 4.1], [0, 4.15]], q[0], q[1], IRON, { n: 7 }); }); k.box(76, 82, 0, 4.6, -16, -12.6, M.paint("#4c5b49", { rough: 0.6, grime: 0.4 }), { all: true }); k.box(75.4, 82.6, 0, 0.4, -16.6, -12, CONC, { all: true }); k.lathe([[2, 0], [2, 0.6], [0, 0.62]], 24, -12, CONC, { n: 10 }); });
    function link(a, b) { var x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); k.at({ at: [a[0], 0, a[1]], turn: -Math.atan2(z, x) * 57.2958 }, function () { k.sign({ cut: true, u: 0, y: 0.2, w: l, h: 5.8, o: 0, lift: 0, res: 9, halo: 0, cell: 26, color: "#8a8f8e", draw: function (c, w, h) { c.fillStyle = "rgba(140,146,145,0.20)"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(176,182,181,0.42)"; c.lineWidth = 0.8; for (var i = -h; i < w; i += 5) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); } } }); k.fine(60, function () { k.group(function () { k.rod([0, 6, 0], [l, 6, 0], 0.07, POST, { n: 3 }); each(0, l, Math.max(2, Math.round(l / 9.5) + 1), function (u) { k.rod([u, 0, 0], [u, 6.15, 0], 0.1, POST, { n: 4 }); }); }); }); }); }
    link([1, -3.2], [40, -3.2]); link([62, -3.2], [103, -3.2]); link([1, -103], [1, -3.2]); link([40, -3.2], [47, -8.4]); link([62, -3.2], [55.4, -8.6]);
    mast(k, 14, -1.4, 28, 2, 5); mast(k, 92, -1.4, 28, 2, 5);
    [[8, -14, 1.6], [96, -11, 1.9], [90, -8, 1.4], [15, -9, 1.3]].forEach(function (q) { tuft(k, q[0], 0, q[1], q[2] * 1.7); });
    k.light(-50, 70, 80, "#e9e8ea", 3, { r: 6 }); k.light(130, 40, 90, "#ffe4c4", 1.4, { r: 6 });
  });
  // ====================================================================================================================
  // The wrestling hall beside the arena, 2024: a thin black roof floating on slender posts over a long glass lobby, with a fluted box
  // at each end that glows like a paper lantern, a black practice hall behind, and a small round glass pavilion out in front.
  // The wrestling center itself, in its own frame: lobby glass in front, a box of fluted glass at each end, the black practice hall behind
  function wrestlingHall(k) {
    var E = 40, FR = -52, PO = -54.5, GL = -64.5, IN = -81.8, BX = -82.1, BK = -137.1, HB = -217, TOP = 18.5, UN = 16.8, i;
    var BLK = M.paint("#111417", { rough: 0.38 }), EDGE = M.paint("#141416", { rough: 0.9 }), SOF = M.metal("#352c28", { rough: 0.25 }), RIB = M.paint("#121316", { rough: 0.9 }), RIB2 = M.paint("#25262b", { rough: 0.8 }), RIB3 = M.paint("#191a1e", { rough: 0.85 }), STONES = M.pave("#4d4f50", { kind: "gravel" }), LIME = M.stone("#b9a57f", { h: 2.2, long: 5, relief: 0.6 }), STEELW = M.metal("#17191c", { rough: 0.45 }), MEMB = M.paint("#a9a8a2", { rough: 0.95, grime: 0.4 }), POL = M.paint("#7d786c", { rough: 0.25 }), STRIPE = M.paint("#8d8e92", { rough: 0.7 }), SPOT = M.light("#ffe9b8", 6), JUN = [M.leaf("#4c6640", { kind: "needle" }), M.leaf("#5a744a", { kind: "needle" }), M.leaf("#3e5534", { kind: "needle" })], CAN = [M.leaf("#5d7038", { kind: "broad" }), M.leaf("#6a4038", { kind: "broad" }), M.leaf("#758a45", { kind: "broad" })], RED = [M.leaf("#c22834"), M.leaf("#d9484a")];
    // ---- the roof: a black edge, a dark soffit that catches warm light, white on top
    k.box(E, E + 170, UN + 0.35, TOP, BK, FR, EDGE, { all: true, skip: "top bottom", cell: 15 }); k.box(E + 0.25, E + 169.75, UN, UN + 0.35, BK + 0.25, FR - 0.25, BLK, { all: true, skip: "top bottom", cell: 30 });
    k.face([E, TOP, FR], [E + 170, TOP, FR], [E + 170, TOP, BK], [E, TOP, BK], EDGE, { cell: 60 }); k.face([E + 1, TOP + 0.05, FR - 1], [E + 169, TOP + 0.05, FR - 1], [E + 169, TOP + 0.05, BK + 1], [E + 1, TOP + 0.05, BK + 1], MEMB, { cell: 40 });
    k.face([E, UN, GL - 0.2], [E + 170, UN, GL - 0.2], [E + 170, UN, FR], [E, UN, FR], SOF, { cell: 7 }); k.face([E, UN, BK], [E + 15, UN, BK], [E + 15, UN, GL - 0.2], [E, UN, GL - 0.2], SOF, { cell: 9 }); k.face([E + 155, UN, BK], [E + 170, UN, BK], [E + 170, UN, GL - 0.2], [E + 155, UN, GL - 0.2], SOF, { cell: 9 });
    k.fine(60, function () { k.group(function () {
      for (var i = 0; i <= 22; i++) { var u = E + 2.5 + i * 7.5; k.face([u - 0.04, UN - 0.02, GL], [u + 0.04, UN - 0.02, GL], [u + 0.04, UN - 0.02, FR], [u - 0.04, UN - 0.02, FR], SHADOW); if (i % 2) k.face([u - 0.24, UN - 0.03, -59.4], [u + 0.24, UN - 0.03, -59.4], [u + 0.24, UN - 0.03, -58.9], [u - 0.24, UN - 0.03, -58.9], M.light("#fff0d8", 7)); } k.face([E, UN - 0.02, -59.6], [E + 170, UN - 0.02, -59.6], [E + 170, UN - 0.02, -59.52], [E, UN - 0.02, -59.52], SHADOW);
      [E + 7, E + 163].forEach(function (u) { [-70, -78].forEach(function (o) { k.face([u - 0.24, UN - 0.03, o], [u + 0.24, UN - 0.03, o], [u + 0.24, UN - 0.03, o + 0.5], [u - 0.24, UN - 0.03, o + 0.5], M.light("#fff0d8", 7)); }); });
      k.box(E + 60, E + 78, TOP, TOP + 3, -112, -100, STEELW, { all: true }); k.box(E + 100, E + 106, TOP, TOP + 2.4, -118, -110, STEELW, { all: true });
    }); });

    // ---- round black posts, fifteen feet apart in front, three down each end
    k.fine(18, function () { k.group(function () { for (var i = 0; i < 12; i++) k.rod([E + 2.5 + 15 * i, 0, PO], [E + 2.5 + 15 * i, UN, PO], 0.34, BLK, { n: 8, long: 9 }); [E + 2.5, E + 167.5].forEach(function (u) { [PO - 10, PO - 20].forEach(function (o) { k.rod([u, 0, o], [u, UN, o], 0.34, BLK, { n: 8, long: 9 }); }); }); }); });

    // ---- the lobby, a real room: pale floor, a dark steel wall with lit cases and gold panels in it, lamps in the ceiling
    var A = E + 15, Z = E + 155, C = E + 85;
    k.face([A, 0.1, GL], [Z, 0.1, GL], [Z, 0.1, IN], [A, 0.1, IN], POL, { cell: 8 }); k.face([A, 0.1, IN], [Z, 0.1, IN], [Z, UN, IN], [A, UN, IN], STEELW, { cell: 9 }); k.face([A, 15.9, IN], [Z, 15.9, IN], [Z, 15.9, GL - 0.3], [A, 15.9, GL - 0.3], M.paint("#131315", { rough: 0.7 }), { cell: 14 });
    k.fine(60, function () { k.group(function () {
      each(A + 5, Z - 5, 14, function (u) { quad(k, u - 0.05, u + 0.05, 0.1, 15.9, IN + 0.04, SHADOW); });
      function person(c, x, y, h, a) { var g = c.createLinearGradient(x - h * 0.4, 0, x + h * 0.4, 0); g.addColorStop(0, "#120d08"); g.addColorStop(0.6, "#2a1d10"); g.addColorStop(1, a ? "#6b4a1c" : "#4a3314"); c.fillStyle = g; c.beginPath(); c.ellipse(x, y - h * 0.80, h * 0.115, h * 0.155, 0, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(x - h * 0.07, y - h * 0.74); c.lineTo(x - h * 0.08, y - h * 0.60); c.quadraticCurveTo(x - h * 0.34, y - h * 0.55, x - h * 0.37, y - h * 0.30); c.lineTo(x - h * 0.36, y); c.lineTo(x + h * 0.36, y); c.lineTo(x + h * 0.37, y - h * 0.30); c.quadraticCurveTo(x + h * 0.34, y - h * 0.55, x + h * 0.08, y - h * 0.60); c.lineTo(x + h * 0.07, y - h * 0.74); c.fill(); }
      function lampwall(c, w, h, r, a, b) { var g = c.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.4, w * 0.8); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      var gold = [1, 0].map(function (up) { return tile(k, 3.2, 4.6, 20, "#c9992f", function (c, w, h, r) { lampwall(c, w, h, r, "#f3cd6c", "#a86f18"); c.fillStyle = "#1c150d"; c.strokeStyle = "#1c150d"; person(c, w * (up ? 0.52 : 0.42), h, h * 0.78, up); c.fillStyle = "rgba(20,13,6,0.55)"; c.fillRect(0, h * 0.80, w, h * 0.2); c.fillStyle = "rgba(255,226,150,0.75)"; c.fillRect(w * 0.12, h * 0.85, w * 0.6, 3); c.fillRect(w * 0.12, h * 0.91, w * 0.36, 2); c.fillStyle = "rgba(255,240,200,0.5)"; c.fillRect(w * 0.1, h * 0.06, w * 0.5, 2); c.fillRect(w * 0.1, h * 0.10, w * 0.3, 2); }, 0.9); }), slim = tile(k, 1.3, 6.6, 14, "#a8761f", function (c, w, h, r) { lampwall(c, w, h, r, "#dca648", "#7c4c12"); for (var i = 0; i < 9; i++) { c.fillStyle = "rgba(30,20,10," + (0.25 + 0.3 * r()) + ")"; c.fillRect(w * 0.2, h * (0.08 + i * 0.1), w * (0.3 + 0.35 * r()), h * 0.022); } }, 0.9);
      var show = [0, 1].map(function (n) { return tile(k, 12, 5.8, 17, "#8f8b92", function (c, w, h, r) { var g = c.createLinearGradient(0, 0, 0, h), i, j; g.addColorStop(0, "#f2eff2"); g.addColorStop(0.5, "#c9c4cb"); g.addColorStop(1, "#8f8a93"); c.fillStyle = g; c.fillRect(0, 0, w, h); var R = n ? 3 : 4, N = n ? 9 : 13, p = w / N, q = h / R, col = ["#2b2623", "#3d3027", "#54483a", "#1f2226", "#6b5a3c", "#8a6b2c", "#6d2f28", "#43474c"];
        for (j = 0; j < R; j++) { c.fillStyle = "rgba(40,36,40,0.55)"; c.fillRect(0, (j + 1) * q - 2.5, w, 2.5); for (i = 0; i < N; i++) { var x = i * p + p * 0.14, z = r(), y = (j + 1) * q - 3; if (z < 0.14) continue; c.fillStyle = col[Math.floor(r() * 8)]; if (z < 0.62) { var a = p * (0.5 + 0.24 * r()), b = q * (0.5 + 0.28 * r()); c.fillRect(x, y - b, a, b); c.fillStyle = "rgba(214,190,160,0.75)"; c.fillRect(x + a * 0.38, y - b * 0.78, a * 0.24, b * 0.24); c.fillStyle = "rgba(120,130,150,0.55)"; c.fillRect(x + a * 0.22, y - b * 0.5, a * 0.56, b * 0.4); } else { c.fillStyle = z < 0.86 ? "#8a6420" : "#5c5a5e"; c.fillRect(x + p * 0.16, y - q * 0.10, p * 0.34, q * 0.10); c.fillRect(x + p * 0.29, y - q * 0.4, p * 0.08, q * 0.3); c.beginPath(); c.ellipse(x + p * 0.33, y - q * 0.5, p * 0.17, q * 0.15, 0, 0, 6.3); c.fill(); } } } for (i = 0; i <= 4; i++) { c.fillStyle = "rgba(24,24,28,0.75)"; c.fillRect(i * w / 4 - 1, 0, 2, h); } }, 0.62); });
      function panel(u, w, y, h, t) { k.box(u - w / 2 - 0.15, u + w / 2 + 0.15, y - 0.15, y + h + 0.15, IN, IN + 0.4, BLK, { skip: "bottom" }); k.face([u - w / 2, y, IN + 0.43], [u + w / 2, y, IN + 0.43], [u + w / 2, y + h, IN + 0.43], [u - w / 2, y + h, IN + 0.43], t.m, { uv: t.uv, cell: 60 }); }
      [-1, 1].forEach(function (e, i) { panel(C + e * 14, 3.2, 1.9, 4.6, gold[i]); panel(C + e * 40, 3.2, 1.9, 4.6, gold[1 - i]); panel(C + e * 27, 12, 1.4, 5.8, show[0]); panel(C + e * 53, 9, 1.4, 5.8, show[1]); panel(C + e * 62.6, 1.3, 1, 6.6, slim); panel(C + e * 65.6, 1.3, 1, 6.6, slim); });
      quad(k, C - 6, C + 6, 0.1, 13.4, IN + 0.3, M.light("#c9ccd2", 0.55)); quad(k, C - 6, C + 6, 8.2, 8.5, IN + 0.34, BLK); [-6, -2, 2, 6].forEach(function (x) { quad(k, C + x - 0.12, C + x + 0.12, 0.1, 13.4, IN + 0.35, BLK); });
      [-46, -20, 20, 46].forEach(function (x) { k.box(C + x - 5, C + x + 5, 0.1, 2.6, -71.5, -70, BLK, { all: true }); k.box(C + x - 4.7, C + x + 4.7, 2.6, 4.2, -71.4, -70.1, M.light("#cfc0a0", 0.16), { all: true }); });
      for (i = 0; i < 9; i++) [-68, -76].forEach(function (o) { var u = A + 8 + i * 15.5; k.face([u - 0.22, 15.86, o], [u + 0.22, 15.86, o], [u + 0.22, 15.86, o + 0.45], [u - 0.22, 15.86, o + 0.45], M.light("#fff2dc", 7)); });
    }); });
    [A + 16, A + 43, C, Z - 43, Z - 16].forEach(function (u) { k.light(u, 12, -72, "#ffe2b8", 0.6, { down: true, r: 1.2 }); });

    // ---- glass in thin black bars, five feet to a pane; double doors in the middle
    k.fine(60, function () { k.group(function () {
      for (var i = 0; i <= 28; i++) { var u = A + i * 5; if (Math.abs(u - C) > 2) k.box(u - 0.11, u + 0.11, 0, UN, GL - 0.45, GL + 0.05, BLK, { skip: "top bottom" }); } [[0, 0.45], [8.15, 8.5], [15.8, 16.1]].forEach(function (y) { quad(k, A, C - 5, y[0], y[1], GL + 0.08, BLK); quad(k, C + 5, Z, y[0], y[1], GL + 0.08, BLK); }); quad(k, C - 5, C + 5, 8.15, 8.6, GL + 0.08, BLK); quad(k, C - 5, C + 5, 15.8, 16.1, GL + 0.08, BLK);
      k.box(C - 3.8, C + 3.8, 8.2, 8.8, GL, GL + 3, BLK, { all: true }); [-3.6, -0.12, 0.12, 3.4].forEach(function (x, j) { quad(k, C + x, C + x + 0.24 * (j === 1 || j === 2 ? 0.9 : 1), 0, 8.2, GL + 0.12, BLK); }); quad(k, C - 5, C + 5, 0, 0.6, GL + 0.1, BLK); [-0.5, 0.5].forEach(function (x) { k.box(C + x - 0.05, C + x + 0.05, 2.8, 4.6, GL + 0.15, GL + 0.35, STEEL, {}); });
    }); });
    [0, 1].forEach(function (r) { k.at({ at: r ? [Z, 0, GL] : [A, 0, BX], turn: r ? 90 : -90 }, function () { k.fine(60, function () { k.group(function () { each(0, 17.6, 5, function (u) { k.box(u - 0.11, u + 0.11, 0, UN, -0.4, 0.05, BLK, { skip: "top bottom" }); }); [[0, 0.45], [8.15, 8.5], [15.8, 16.1]].forEach(function (y) { quad(k, 0, 17.6, y[0], y[1], 0.08, BLK); }); var d = r ? 13.4 : 0.3; quad(k, d, d + 3.9, 0.1, 8.2, 0.1, BLK); quad(k, d + 0.5, d + 3.4, 1, 7.6, 0.13, SHADOW); }); }); sheen(0, 17.6); }); });
    function sheen(u0, u1) { k.sign({ cut: true, u: u0, y: 0.4, w: u1 - u0, h: 16.2, o: 0, lift: 0.02, res: 6, halo: 0, cell: 30, color: "#7c8896", draw: function (c, w, h) { var r = T.random(7), g = c.createLinearGradient(0, 0, 0, h), i; g.addColorStop(0, "rgba(120,132,150,0.10)"); g.addColorStop(0.45, "rgba(160,170,188,0.24)"); g.addColorStop(0.62, "rgba(70,76,84,0.20)"); g.addColorStop(1, "rgba(60,62,66,0.10)"); c.fillStyle = g; c.fillRect(0, 0, w, h); for (i = 0; i < w / 14; i++) { c.fillStyle = "rgba(190,200,214," + (0.03 + 0.05 * r()) + ")"; c.fillRect(r() * w, 0, 3 + 22 * r(), h); } } }); }
    k.at({ at: [0, 0, GL] }, function () { sheen(A, Z); });

    // ---- the fluted boxes: upright ribbed sheets in thin pale frames, two tiers, lit from within
    function lantern(n) { return function (c, w, h) { var r = T.random(31 + n), i, j, t, p = w / n, P = [[[0, 118], [0.08, 132], [0.28, 160], [0.5, 171], [0.72, 150], [0.9, 134], [1, 128]], [[0, 124], [0.1, 114], [0.35, 105], [0.6, 99], [0.85, 97], [1, 103]]]; for (j = 0; j < 2; j++) for (i = 0; i < n; i++) { t = 0.95 + 0.09 * r() + (j ? 0 : 0.10 * Math.pow(Math.sin(i * 0.63 + n), 2) - 0.05); var y0 = j * h / 2, g = c.createLinearGradient(0, y0, 0, y0 + h / 2); P[j].forEach(function (e) { var v = e[1] * t, q = Math.max(0, (e[1] - 100) / 70); g.addColorStop(e[0], "rgb(" + Math.round(v) + "," + Math.round(v * 1.004) + "," + Math.round(v * (0.965 - 0.055 * q)) + ")"); }); c.fillStyle = g; c.fillRect(i * p, y0, p + 1, h / 2 + 1); }
      for (i = 0; i < w; i += 3) { c.fillStyle = "rgba(20,26,28,0.13)"; c.fillRect(i, 0, 1, h); } for (i = 0; i <= n; i++) { c.fillStyle = "rgba(216,218,206,0.42)"; c.fillRect(Math.min(w - 1, i * p - 1), 0, 1, h); c.fillStyle = "rgba(30,34,34,0.40)"; c.fillRect(Math.min(w - 1, i * p), 0, 1.2, h); } [0, h / 2 - 1, h - 2].forEach(function (y) { c.fillStyle = "rgba(216,218,206,0.45)"; c.fillRect(0, y, w, 1.4); c.fillStyle = "rgba(30,34,34,0.36)"; c.fillRect(0, y + 1.4, w, 1); }); }; }
    function face(w, n) { k.sign({ u: 0, y: 1.4, w: w, h: 13.2, o: 0, thick: 0, res: 11, halo: 0, cell: 9, color: "#a8ada0", power: 0.5, draw: lantern(n) }); }
    [0, 1].forEach(function (r) {
      var a = r ? Z : E + 1.4, b = a + 13.6; k.at({ at: [a, 0, BX] }, function () { face(13.6, 5); }); k.at({ at: r ? [b, 0, BX] : [a, 0, BK], turn: r ? 90 : -90 }, function () { face(55, 22); });
      k.group(function () { k.box(a + 0.5, b - 0.5, 0, 1.4, BK, BX - 0.5, BLK, { all: true, skip: "top bottom" }); flat(k, a, b, BK, BX, 14.6, STRIPE, 30); k.box(a + (r ? 0 : 3), b - (r ? 3 : 0), 14.6, UN, BK, BX - 2.4, BLK, { all: true, skip: "top bottom" }); var x = r ? b - 2.9 : a + 2.9; k.box(x - 0.1, x + 0.1, UN - 0.5, UN - 0.3, BK + 4, BX - 5, M.light("#ffe2ae", 2.2), { all: true, cell: 60 }); });
      for (var x0 = a, n = 0; x0 < b - 0.1; x0 += 3.4, n++) { k.face([x0 + 3.4, 0, BK - 0.05], [x0, 0, BK - 0.05], [x0, 14.7, BK - 0.05], [x0 + 3.4, 14.7, BK - 0.05], n % 2 ? RIB3 : RIB, { cell: 40 }); if (n) k.group(function () { k.box(x0 - 0.1, x0 + 0.1, 0.2, 14.7, BK - 0.15, BK - 0.05, RIB2, { all: true, skip: "front top bottom", cell: 60 }); }); }
      k.light(r ? b + 9 : a - 9, 7, BK + 27, "#dfe6da", 0.55, { r: 3 });
    });

    // ---- the black practice hall behind, a thin pale strip up its side every fifteen feet
    [[A, 1], [Z, -1]].forEach(function (e) { for (var o = BK, j = 0; o > HB + 0.01; o -= 3, j++) { var x = e[0], a = o, b = Math.max(HB, o - 3), m = [RIB, RIB3, RIB2, RIB, RIB3, RIB, RIB2][(j * 5 + (j >> 2)) % 7]; if (e[1] > 0) k.face([x, 0, b], [x, 0, a], [x, 15, a], [x, 15, b], m, { cell: 40 }); else k.face([x, 0, a], [x, 0, b], [x, 15, b], [x, 15, a], m, { cell: 40 }); } });
    for (i = 0; A + i * 3 < Z - 0.01; i++) { var x0 = A + i * 3, x1 = Math.min(Z, x0 + 3); k.face([x1, 0, HB], [x0, 0, HB], [x0, 15, HB], [x1, 15, HB], [RIB, RIB3, RIB, RIB2, RIB, RIB3, RIB2][(i * 5 + (i >> 2)) % 7], { cell: 40 }); }
    k.group(function () { for (var x = A + 3; x < Z - 1; x += 3) k.box(x - 0.10, x + 0.10, 0.2, 15, HB - 0.10, HB, RIB2, { all: true, skip: "front top bottom", cell: 60 }); for (x = A + 9; x < Z - 1; x += 15) k.box(x - 0.36, x + 0.36, 0.8, 14.4, HB - 0.14, HB, STRIPE, { all: true, skip: "front", cell: 60 }); }); k.face([A, 15, BK], [Z, 15, BK], [Z, 15, HB], [A, 15, HB], MEMB, { cell: 60 }); k.group(function () { k.box(A - 0.2, Z + 0.2, 14.9, 15.5, HB - 0.2, BK, BLK, { all: true, skip: "top", cell: 60 }); for (var o = BK - 3, j = 0; o > HB; o -= 3, j++) { k.box(A - 0.10, A, 0.2, 15, o - 0.10, o + 0.10, RIB2, { all: true, skip: "right top bottom", cell: 60 }); k.box(Z, Z + 0.10, 0.2, 15, o - 0.10, o + 0.10, RIB2, { all: true, skip: "left top bottom", cell: 60 }); } for (o = BK - 9; o > HB; o -= 15) { k.box(A - 0.14, A, 0.8, 14.4, o - 0.36, o + 0.36, STRIPE, { all: true, skip: "right", cell: 60 }); k.box(Z, Z + 0.14, 0.8, 14.4, o - 0.36, o + 0.36, STRIPE, { all: true, skip: "left", cell: 60 }); } });

    for (i = 1; i < 12; i += 2) { var u = E + 2.5 + 15 * i; flat(k, u - 5.6, u + 5.6, PO - 1.9, PO + 1.9, 0.12, STONES, 12); [-3.6, -1.6, 1.8, 3.8].forEach(function (x) { k.leaves({ at: [u + x, 0.75, PO + 0.2], r: [1.35, 0.75, 1.2], n: 14, size: 0.85, m: JUN, shell: 0.5, share: 3 }); }); }
    [E + 2.5, E + 167.5].forEach(function (u) { flat(k, u - 1.8, u + 1.8, PO - 24, PO + 2, 0.12, STONES, 14); });
    [E + 25, E + 55, C, E + 115, E + 145].forEach(function (u) { k.light(u, UN - 0.6, -59.2, "#ffe4c0", 0.55, { down: true, r: 0.5 }); }); k.light(E + 7, UN - 0.6, -72, "#ffe4c0", 0.5, { down: true, r: 0.5 }); k.light(E + 163, UN - 0.6, -72, "#ffe4c0", 0.5, { down: true, r: 0.5 });
  }
  // The place as it lies between the lot, the road and the drive, with the building set in it at a slant. u: 385 feet less than on the plan, o: 0 is the curb.
  // From the hall's glass front the ground climbs four and a half feet to the walls of the arena.
  T.model("wrestling-center", { w: 402, h: 24, d: 352, cell: 13 }, function (k) {
    var S = 13, i; k.plot = false; function A(l) { return l.map(function (p) { return [p[0] - 385, p[1] - 15]; }); } function X(p) { return [p[0] - 385, p[1] - 15]; }
    function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
    function R0(u, o) { u += 385; o += 15; return 4.4 * smooth((-o - 112) / 168) * smooth(((491.5 - u) * 0.837 - (o + 106.6) * 0.548 - 9) / 46) * smooth((u - 406 - (o + 129) * 0.258) / 24); }
    var R = laid(R0, S), STONES = pebbles(k, S), SLABS = M.stone("#b9a57f", { h: 2.2, long: 5, relief: 0.6 }), BLK = M.paint("#111417", { rough: 0.38 }), TURF = turf(3), CAN = [M.leaf("#5d7038", { kind: "broad" }), M.leaf("#6a2f30", { kind: "broad" }), M.leaf("#7d3a34", { kind: "broad" })], RED = [M.leaf("#c22834"), M.leaf("#d9484a")], ROCK = M.stone("#a39a88", { h: 5, relief: 0.8 }), KERB = M.paint("#a7a297", { rough: 0.9, grime: 0.6 });
    k.fine(9, function () { k.at({ at: [178.4, 0, -326.4], turn: -123.2 }, function () { wrestlingHall(k); }); });

    // ---- pale pavement, lawns between the paths. A ring of walk runs right round the building
    var ALL = A(loop([[[415, 15], [408.5, 8], [405, 0]], [[405, 0], [404, -30], [405, -52]], [[405, -52], [411, -58], [416.5, -66]], [[416.5, -66], [413, -98], [408, -129], [396, -188], [383, -245], [372, -288], [358, -336]], [[358, -336], [746, -336]], [[746, -336], [757, -277], [760, -210], [763, -163], [768, -119], [778, -70], [786, -33]], [[786, -33], [787, -8], [781, 8], [768, 15]]], 3));
    var LAWNS = [
      [[[396.1, -244.8], [402, -250.5], [412.8, -250.7]], [[412.8, -250.7], [446.7, -230.6]], [[446.7, -230.6], [447.6, -221], [452, -214.2], [459, -210.9]], [[459, -210.9], [471.7, -212.7], [479.4, -206.1]], [[479.4, -206.1], [470.6, -185.6], [466.7, -162.8], [467, -149]], [[467, -149], [418.4, -145.7]], [[418.4, -145.7], [408.8, -181], [401.8, -217.4], [396.1, -244.8]]],
      [[[426.5, -260.9], [425.6, -265], [429.6, -267.4]], [[429.6, -267.4], [467.9, -287.6], [474, -288.4]], [[474, -288.4], [503.1, -282.7], [511, -276]], [[511, -276], [519, -268], [531.4, -263.3]], [[531.4, -263.3], [533.6, -255.5]], [[533.6, -255.5], [518.1, -247.9], [501.6, -234], [487, -218.7]], [[487, -218.7], [476.7, -225.2]], [[476.7, -225.2], [474.6, -232.6], [468, -239.4], [458.8, -241.6]], [[458.8, -241.6], [450.8, -241.4], [426.5, -260.9]]],
      [[[403.6, -295.6], [405, -285], [409.8, -281.8], [416.7, -277.5]], [[416.7, -277.5], [443.1, -293.5]], [[443.1, -293.5], [420, -290.7], [403.6, -295.6]]],
      [[[545, -264.1], [560.6, -279]], [[560.6, -279], [576.1, -280.5], [596.6, -275.7], [606, -265.6]], [[606, -265.6], [604, -262.3]], [[604, -262.3], [581.2, -266.2], [562, -263.6], [546.5, -258.5]]],
      [[[420.2, -131.6], [470, -134.5]], [[470, -134.5], [473.6, -115], [481.6, -95.8], [489.8, -80]], [[489.8, -80], [449.2, -23.3]], [[449.2, -23.3], [438, -37.6], [428.6, -61], [423.2, -96.6], [420.2, -131.6]]],
      [[[463.1, -10.4], [497.1, -69.2]], [[497.1, -69.2], [507.4, -55], [521.2, -43], [550.3, -21.2], [579.4, 0.6]], [[579.4, 0.6], [569.9, 4], [542, 6.6], [514.9, 7.4], [483.7, 2.4], [470.8, -3.7], [463.1, -10.4]]],
      [[[508.9, -81.4], [514, -85.9]], [[514, -85.9], [560, -56.4]], [[560, -56.4], [550.8, -34.7]], [[550.8, -34.7], [532.2, -49.5], [513.1, -69.5], [508.9, -81.4]]],
      [[[558.1, -30], [570.5, -47.1]], [[570.5, -47.1], [574.5, -42], [583.6, -34.6], [607.6, -25.4], [641.9, -24]], [[641.9, -24], [659.4, -30.4], [673, -62], [685.3, -93.1], [709.5, -123], [733.1, -139.4]], [[733.1, -139.4], [724.8, -155.2], [713, -174], [699, -190]], [[699, -190], [663.5, -193.4]], [[663.5, -193.4], [683.7, -222.3]], [[683.7, -222.3], [711.2, -201.2], [734, -174.6], [748.6, -144.9], [756.8, -110.4], [751.1, -73.6], [733.4, -40.5], [705.1, -14.5], [674.7, -2.4], [638.4, 1.1], [603.6, -6.6], [575, -19.2], [558.1, -30]]],
      [[[668.6, -247.7], [684, -270.5], [692.7, -272.3]], [[692.7, -272.3], [705.4, -255.4], [728, -231], [747, -205.9], [750.7, -180.4]], [[750.7, -180.4], [743.9, -180.7]], [[743.9, -180.7], [732, -198], [717.4, -214.1], [691.5, -234.4], [668.6, -247.7]]],
      [[[714.2, 3.7], [734.7, -14.2], [754.9, -40.1], [766.8, -63.1]], [[766.8, -63.1], [775.1, -47.3], [774.2, -30.9], [762.6, -10.8], [745.3, 0.7], [727.8, 4.2], [714.2, 3.7]]],
      [[[631.9, -221.3], [644.7, -241.9]], [[644.7, -241.9], [670.4, -229.6]], [[670.4, -229.6], [656.4, -208.6]], [[656.4, -208.6], [631.9, -221.3]]]
    ].map(function (r) { return A(loop(r, 3)); });
    var HOUSE = A([[518, -90], [585, -242], [649, -196], [708, -147], [636, -36], [576, -74], [566, -63]]);
    ground(k, ALL, R, slabs(k, S, "#62605a", 4, 12, { crack: false, joints: 2 }), S, function (u, o) { return within(HOUSE, u, o) || LAWNS.some(function (l) { return within(l, u, o) && edgeway(l, u, o) > 1.5; }); });
    LAWNS.forEach(function (l, i) { lawn(k, l, TURF, S, 0.18, i === 7 ? 1.3 : 0.6, R); ground(k, l, function (u, o) { return R(u, o) + 0.2; }, mottled(k, S), S); });
    var TOP = laid(function (u, o) { var h = R(u, o), i; for (i = 0; i < LAWNS.length; i++) if (within(LAWNS[i], u, o)) return h + 0.18; return h; }, S);
    k.group(function () { for (i = 0; i < ALL.length; i++) { var a = ALL[i], b = ALL[(i + 1) % ALL.length]; if (a[1] < -322 && b[1] < -322 || a[0] > 372 && b[0] > 372 && a[1] < -20) continue; k.face([a[0], -0.42, a[1]], [a[0], 0.02, a[1]], [b[0], 0.02, b[1]], [b[0], -0.42, b[1]], KERB, { cell: 30 }); } });

    // ---- gravel at the foot of the walls, with boulders, low junipers and shrubs, and curved seats of long pale stones in the grass
    ground(k, A([[513.6, -85.6], [517.9, -91.8], [563.9, -61.7], [559.8, -55.4]]), 0.34, STONES, S); ground(k, A([[574, -71.6], [570.5, -47.1], [583, -35], [607.6, -24.6], [641.9, -23.2], [636.6, -30.8]]), 0.36, STONES, S); ground(k, A([[641.9, -23.2], [660.4, -29.6], [674, -62], [686.3, -92.3], [710.2, -122], [734.2, -139], [725.8, -156], [713.6, -175], [699, -191], [656, -194], [649.7, -191.1], [714.1, -149.1], [636.6, -30.8]]), 0.36, STONES, S);
    function seat(l) { var c = A(loop([l], 4)); k.fine(9, function () { skirt(k, c, [[1.1, 0.1], [1.1, 1.75], [-1.0, 1.75]], SLABS, { cell: 7 }); var a = c[0], b = c[c.length - 1]; k.box(a[0] - 0.1, a[0] + 0.7, 0.1, 1.74, a[1] - 1, a[1] + 1.1, SLABS, { all: true, skip: "bottom" }); k.box(b[0] - 0.7, b[0] + 0.1, 0.1, 1.74, b[1] - 1, b[1] + 1.1, SLABS, { all: true, skip: "bottom" }); }); }
    seat([[583.6, -31], [593.6, -25.2], [609, -21.4]]); seat([[647.2, -15.4], [659.2, -15.6]]); seat([[667, -16.2], [681, -18.6], [693.9, -23.4]]); seat([[707.9, -33.9], [717, -42], [724.6, -52]]); seat([[738.9, -80], [742.4, -92], [743, -100.1], [742.2, -110], [739.8, -119.1]].reverse());
    [[521, -86.4, 2.3], [531, -80, 1.5], [548, -69, 2.5], [557, -62.6, 1.6]].forEach(function (c, i) { var p = X(c); k.at({ at: [p[0], 0.3, p[1]], turn: -33 + i * 9 }, function () { k.box(-c[2], c[2], 0, 0.95, -0.9, 0.9, SLABS, { all: true, skip: "bottom" }); }); });
    [[525, -83.2, 1.2], [528, -81.8, 1.0], [536.5, -75.8, 1.9], [541, -73.4, 1.1], [544.4, -71, 1.2], [552.4, -65.8, 1.7], [560.4, -60, 1.3]].forEach(function (c, i) { var p = X(c); shrub(k, p[0], 0.3, p[1], c[2], c[2] * 1.35, 0, i % 3 === 1 ? LEAF : DARKLEAF); });
    [[580, -52, 2], [586, -44, 1.6], [596, -46, 2.2], [604, -38, 1.8], [612, -36, 2.1], [622, -33, 1.7], [630, -29.6, 2], [650, -36, 2.2], [660, -54, 1.8], [668, -68, 2.4], [676, -84, 2], [692, -106, 2.3], [707, -128, 2.2], [719, -140, 2]].forEach(function (c, i) { var p = X(c); shrub(k, p[0], 0.3, p[1], c[2], c[2] * 1.25, 0, [DARKLEAF, LEAF, RUSTLEAF, DARKLEAF, PLUM][i % 5]); });
    [[590, -51, 4.2], [600, -43.5, 4.6], [609, -31, 3.8], [617, -38.6, 4.4], [645, -27.6, 4], [654, -46, 4.4], [664, -61, 4], [679, -76, 4.4], [698, -119, 4.2]].forEach(function (c) { var p = X(c); plume(k, p[0], 0.3, p[1], c[2]); });
    k.group(function () { [[584, -40, 1.6], [606, -28.5, 1.3], [627, -26.6, 1.7], [643, -33, 1.4], [657.5, -45, 1.8], [672, -78, 1.5], [688, -99, 1.9], [702, -130, 1.5], [722, -148, 1.8]].forEach(function (c) { var p = X(c); k.ball([p[0], 0.5, p[1]], [c[2] * 1.3, c[2] * 0.75, c[2]], ROCK, { n: 7 }); }); });

    // ---- beds before the lobby: long blocks of stone, feather grass, tubs of cannas, young trees
    [[[481.6, -154.7], [482.1, -168.2], [494.2, -160.5], [488.5, -146.4]], [[484.2, -185], [490.8, -196.7], [502.8, -193], [493.5, -177.6]], [[499.7, -209.3], [506.3, -220.9], [520.2, -219.2], [511.7, -205.5]], [[523.6, -232.4], [536.6, -241.1], [546.6, -239.2], [536.5, -226.3]]].forEach(function (b, j) {
      ground(k, A(b), function (u, o) { return R(u, o) + 0.16; }, STONES, S); var c = [0, 1].map(function (h) { return (b[0][h] + b[1][h] + b[2][h] + b[3][h]) / 4; }), p = X(c), h = R(p[0], p[1]); k.at({ at: [p[0] - 4, h + 0.1, p[1] + 1], turn: 57 }, function () { k.box(-6, 6, 0, 1.8, -1.0, 1.0, SLABS, { all: true, skip: "bottom" }); });
      [[2, 2], [4.6, -1.5], [1, -4], [5.4, 3]].forEach(function (q, i) { plume(k, p[0] + q[0], h + 0.1, p[1] + q[1], 4.2 + (i % 3) * 0.6); }); small(k, p[0] + 1, h + 0.1, p[1] - 6, 15 + j, 3.6, j % 2 ? RUSTLEAF : LEAF, 170);
    });
    [[443.3, -19.4, 1], [457.2, -6.1, 1], [577.5, 3.6, 0], [708, 3.1, 0], [765.1, -67, 0], [748.1, -176.3, 1], [500, -176, 1], [512, -196, 1]].forEach(function (c) { var p = X(c); cannas(k, p[0], R(p[0], p[1]), p[1], c[2]); });

    // ---- the round place in the lawn, and the bronze figure on its rock
    (function () { var c = X([462, -226.7]), BZ = M.bronze("#2e261f", { rough: 0.6, patina: 0.15 }), DRK = M.stone("#6d665a", { h: 6, relief: 0.8 }); k.at({ at: [c[0], R(c[0], c[1]), c[1]], turn: -38 }, function () { k.group(function () {
      k.ball([0, 0.35, 0], [4.4, 1.15, 3.1], DRK, { n: 9 }); k.ball([1.9, 0.9, -0.5], [2.2, 1.5, 1.9], DRK, { n: 7 }); k.at({ at: [0, 1.35, 0], scale: 1.42 }, function () {
        function ring(u, y, o, a, b, n) { var l = []; for (var i = 0; i < n; i++) { var g = -i / n * 6.2832; l.push([u + Math.cos(g) * a, y, o + Math.sin(g) * b]); } return l; }
        [[-0.42, -0.62, 0], [0.42, 0.95, 0.55]].forEach(function (q) { k.loft([ring(q[1], 0.05 + q[2], 0.18, 0.27, 0.34, 7), ring(q[1] * 0.98, 0.5 + q[2], 0.05, 0.24, 0.26, 7), ring((q[0] + q[1]) / 2 + (q[2] ? 0.12 : -0.05), 1.55 + q[2] * 0.75, q[2] ? 0.3 : 0.06, 0.30, 0.33, 7), ring(q[0] * 0.9, 2.75, 0.02, 0.40, 0.42, 7)], BZ, { caps: true }); k.box(q[1] - 0.24, q[1] + 0.24, -0.12 + q[2], 0.16 + q[2], -0.2, 0.75, BZ, { all: true }); });
        k.loft([ring(0, 2.15, 0, 0.88, 0.56, 9), ring(0, 2.9, 0, 0.80, 0.52, 9), ring(0, 3.6, 0.03, 0.78, 0.52, 9), ring(0, 4.35, 0.06, 0.96, 0.58, 9), ring(0, 4.8, 0.02, 0.90, 0.46, 9), ring(0, 5.0, 0.02, 0.40, 0.30, 9), ring(0, 5.22, 0.05, 0.25, 0.26, 9)], BZ, { caps: true }); k.ball([0, 5.62, 0.12], [0.36, 0.48, 0.42], BZ, { n: 8 });
        k.tube([[-0.88, 4.62, 0], [-1.12, 3.75, 0.22], [-0.72, 3.5, 0.74], [0.28, 3.72, 0.82]], 0.235, BZ, { n: 6 }); k.tube([[0.88, 4.62, 0], [1.10, 3.72, 0.35], [0.62, 4.1, 0.82], [0.18, 5.05, 0.62]], 0.225, BZ, { n: 6 });
      }); }); }); })();

    // ---- young trees on the lawns, square black lamp posts along the paths, people on their way
    [[421, -222, 15, 3.8, 0], [437, -178, 17, 4.4, 1], [452, -262, 16, 4, 0], [488, -262, 15, 3.8, 1], [441, -104, 17, 4.4, 1], [458, -58, 15, 3.8, 0], [716, -236, 16, 4, 1], [736, -196, 15, 3.6, 0], [581, -272, 14, 3.4, 1], [568, -48, 15, 3.4, 1], [636, -20, 13, 3.0, 0]].forEach(function (c) { var p = X(c); small(k, p[0], R(p[0], p[1]) + 0.3, p[1], c[2], c[3], c[4] ? RUSTLEAF : LEAF, p[1] > -130 ? 270 : 190); fallen(k, p[0] + 0.8, p[1] + 0.6, c[4] ? 16 : 12, TOP); });
    [[472, -210], [462, -141], [481, -252], [540, -254], [612, -268], [414, -262], [413, -140], [500, -74], [553, -27], [604, -2], [676, 4], [741, -29], [762, -106], [741, -190], [690, -240], [462, -14], [418, -18]].forEach(function (c, i) { var p = X(c), h = R(p[0], p[1]); pole(k, p[0], p[1], h, 19, 4.2, BLK); k.halo(p[0], h + 18.7, p[1] + 0.5, 3.0, "#fff2dc", 0.26); });
    [[430, -280], [452, -276], [600, -262], [620, -264], [524, -268], [545, -270]].forEach(function (c) { var p = X(c); k.light(p[0], 9, p[1], "#e2f0da", 0.5, { r: 4 }); });
    [[539, -84, 9, 0.9], [548, -52, 9, 0.8]].forEach(function (c) { var p = X(c); k.light(p[0], c[2], p[1], "#dfe6da", c[3], { r: 4 }); });
    [[446, -8, 150], [449, -6.4, 160], [474, -44, 230], [477, -41.8, 225], [492, -62, 60], [463, -186, 170], [494, -230, 120], [497, -232, 130], [540, -252, 190], [565, -27, 80], [612, 3, 90], [616, 3.6, 95], [705, -8, 60], [759, -84, 170], [422, -120, 185], [425, -122, 180], [505, -128, 60], [508, -125, -110], [436, 11, 20], [430, 12, -10], [434, -262, 205], [437, -260.4, 200], [446, -268, 215], [418, -150, 172], [420.6, -148.6, 176], [472, -146, 160], [474.6, -147, 165], [505, -262, 210], [541, -268, 200], [544, -266.6, 190], [452, -300, 190], [470, -298, 185], [486, -302, 175], [404, -272, 150], [407, -270, 145], [690, 6, 80], [650, 5.6, 95], [653, 6.6, 95]].forEach(function (q) { var p = X(q); k.spot("person", p[0], p[1], { turn: q[2], y: R(p[0], p[1]) }); });
  });
  // ====================================================================================================================
  // The dental building, 1973: raw board-marked concrete, a long wall with one wide band of dark glass, and a row of blunt square towers
  // with slanted tops down its left side, like a small fortress. A thin roof on concrete posts runs out over the walk to its door.
  T.model("dental-building", { w: 204, h: 56, d: 250, cell: 10 }, function (k) {
    var F = -58, A = 42, H = 36, R = 32, CO = M.paint("#a19a8d", { rough: 0.96, grime: 0.55 }), CD = M.paint("#8f887b", { rough: 0.96, grime: 0.75 }), BAR = M.paint("#17191a", { rough: 0.5 }), WH = M.paint("#b7b4aa", { rough: 0.95, grime: 0.5 }), RIB = M.metal("#a4a9a6", { rib: 1.1, rough: 0.5 }), UNDER = M.paint("#4b4a47", { rough: 0.8 }), CONC = M.paint("#a09b90", { rough: 0.92, grime: 0.5 }), WALK = M.paint("#a8a297", { rough: 0.92, grime: 0.5 }), MULCH = M.paint("#32271f", { rough: 1, grime: 0.9 }), SEAT = M.boards("#5f4634", { wear: 0.5 }), RED = M.paint("#6b2a24", { rough: 0.9 }), GREYM = M.metal("#5d6264", { rib: 1.4, rough: 0.6 }), BLUE = M.paint("#2a5fa3", { rough: 0.5 });
    k.plot = [0, 204, 0, 40];

    // The marks the boards left in the concrete: fine upright streaks, a joint every eight or nine feet, tie holes, and rain under every edge
    function boardmarks(u0, u1, y0, y1, o, step) {
      stains(k, u0, u1, y0, y1, o, function (c, w, h, r) {
        var i, x, y, f = h / (y1 - y0), g; for (x = 0; x < w; x += 2 + 2.5 * r()) { c.fillStyle = r() < 0.5 ? "rgba(52,44,36," + (0.03 + 0.11 * r()) + ")" : "rgba(226,216,198," + (0.02 + 0.08 * r()) + ")"; y = r() * h * 0.7; c.fillRect(x, r() < 0.5 ? 0 : y, 1.5 + 1.5 * r(), h); }
        for (y = h - step * f; y > 4; y -= step * f) { c.fillStyle = "rgba(38,32,27,0.42)"; c.fillRect(0, y, w, 1.6); c.fillStyle = "rgba(230,222,206,0.13)"; c.fillRect(0, y + 1.6, w, 1.2); for (x = 5 * f; x < w; x += 9 * f) { c.fillStyle = "rgba(34,28,24,0.4)"; c.fillRect(x, y + 2.1 * f, 2, 2); } }
        for (i = 0; i < w / 13; i++) { x = r() * w; y = h * (0.10 + 0.6 * r() * r()); g = c.createLinearGradient(0, 0, 0, y); var a = 0.10 + 0.24 * r(); g.addColorStop(0, "rgba(44,36,29," + a + ")"); g.addColorStop(1, "rgba(44,36,29,0)"); c.fillStyle = g; c.fillRect(x, 0, 2 + 11 * r(), y); }
        g = c.createLinearGradient(0, 0, 0, h * 0.07); g.addColorStop(0, "rgba(40,33,27,0.34)"); g.addColorStop(1, "rgba(40,33,27,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h * 0.07); g = c.createLinearGradient(0, h, 0, h * 0.94); g.addColorStop(0, "rgba(40,36,28,0.3)"); g.addColorStop(1, "rgba(40,36,28,0)"); c.fillStyle = g; c.fillRect(0, h * 0.94, w, h * 0.06);
      });
    }
    function lined(a, b, n) { var o = []; for (var i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; }

    // ---- the front: a slab of concrete with a corner pier, the band of glass over a blank base, and forty-five feet of nothing at all
    even(k, 9, function () { k.wall({ u: [A, A + 122], y: [0, H], o: F, m: CO, holes: [{ u: A + 5, y: 0, w: 5, h: 10, deep: 1.8 }, { u: A + 5, y: 10, w: 72, h: 17.2, deep: 1.2 }], cell: 9 }); }, function (a, c) { return a[2] === F && c[2] === F; });
    boardmarks(A, A + 5, 0, H, F, 8.7); boardmarks(A + 5, A + 77, 27.2, H, F, 4.4); boardmarks(A + 10, A + 77, 0, 10, F, 8.7); boardmarks(A + 77, A + 122, 0, H, F, 8.7);
    var us = [A + 5, A + 10]; for (var i = 1; i <= 7; i++) us.push(A + 10 + i * 9.571); curtain(k, us, [10, 14.3, 18.6, 22.9, 27.2], F - 1.1, { nu: 1, ny: 2, pick: [2, 5, 12, 13], level: 0.62, m: BAR });
    k.face([A + 122, 0, F], [A + 122, 0, F - 5], [A + 122, H, F - 5], [A + 122, H, F], CO); k.box(A, A + 122, H - 0.05, H, F - 1.8, F, CO, { all: true }); k.face([A + 122, R - 0.2, F - 1.8], [A, R - 0.2, F - 1.8], [A, H, F - 1.8], [A + 122, H, F - 1.8], CD); k.face([A, 0, F - 1.8], [A, 0, F], [A, H, F], [A, H, F - 1.8], CO, { cell: 9 }); k.group(function () { k.box(A - 0.06, A + 122.06, H, H + 0.16, F - 1.86, F + 0.06, M.metal("#6c6a64", { rough: 0.6 }), { all: true, cell: 40 }); });
    // the right end, all glass, set back
    curtain(k, lined(A + 122, A + 148, 4), lined(0.4, 32.6, 5), F - 5, { nu: 2, ny: 2, on: 0.34, m: BAR }); k.box(A + 122, A + 148.4, 32.6, 34, F - 9, F - 4.7, BAR, { all: true, skip: "left" }); k.face([A + 148, 0, F - 5], [A + 148, 0, -250], [A + 148, R, -250], [A + 148, R, F - 5], CD, { cell: 40 });

    // ---- under the corner: a recess with a dark ceiling, and the doors
    k.face([A, 12.6, F - 27], [A + 10, 12.6, F - 27], [A + 10, 12.6, F - 1.8], [A, 12.6, F - 1.8], CD); flat(k, A, A + 10, F - 27, F, 0.12, WALK, 8);
    k.at({ at: [A + 10, 0, F - 27], turn: -90 }, function () { doors(k, { u: [6, 18], y: 0.1, h: 9.4, n: 2, frame: BAR, level: 1.0, deep: 7.4 }); k.box(0, 6, 0, 12.6, -0.4, 0, CD, {}); k.box(18, 25.2, 0, 12.6, -0.4, 0, CD, {}); quad(k, 6, 18, 9.5, 12.6, 0.02, BAR); });
    k.group(function () { [-66, -77].forEach(function (o) { k.face([A + 4, 12.56, o], [A + 6, 12.56, o], [A + 6, 12.56, o + 1], [A + 4, 12.56, o + 1], M.light("#f2f4f2", 4)); }); }); [-66, -77].forEach(function (o) { k.light(A + 5, 12, o + 0.5, "#eef0ec", 0.6, { down: true, r: 0.7 }); });

    // ---- the left side: glass, a tower, two bays of glass with a pier between them, a tower
    function left(o0, o1, fn) { k.at({ at: [A, 0, o1], turn: -90 }, function () { fn(o0 - o1); }); }
    left(F - 1.8, F - 27, function (L) { curtain(k, lined(0, L, 3), [12.6, 17.4, 22.3, 27.2, R], -0.2, { ny: 2, on: 0.25, m: BAR }); k.box(0, L, R, R + 0.7, -1, 0.1, BAR, {}); });
    left(F - 54, F - 108, function (L) { curtain(k, lined(0.5, 25, 2), lined(4, R - 0.6, 6), -0.3, { ny: 2, on: 0.3, m: BAR }); curtain(k, lined(29, L - 0.5, 2), lined(4, R - 0.6, 6), -0.3, { ny: 2, on: 0.3, m: BAR }); k.box(25, 29, 0, R + 0.6, -1, 1.2, CO, { skip: "bottom" }); k.box(0, L, 0, 4, -1, 0.4, CO, { skip: "bottom" }); k.box(0, L, R - 0.6, R + 0.6, -1, 0.3, CO, {}); });
    [F - 27, F - 108].forEach(function (z) {
      k.extrude([[A - 19, 0], [A + 8, 0], [A + 8, 44.6], [A - 11.5, 44.6], [A - 19, 37]], "o", z - 27, z, CO, { open: [0] }); boardmarks(A - 19, A + 8, 0, 37, z, 8.7);
      k.at({ at: [A - 19, 0, z - 27], turn: -90 }, function () { boardmarks(0, 27, 0, 37, 0, 8.7); }); k.group(function () { k.box(A - 11.6, A + 8.1, 44.6, 44.8, z - 27.1, z + 0.1, M.metal("#6c6a64", { rough: 0.6 }), { all: true, cell: 40 }); });
      // the slope is wet and black with rain
      k.face([A - 19, 37.03, z + 0.03], [A - 19, 37.03, z - 27], [A - 11.5, 44.63, z - 27], [A - 11.5, 44.63, z + 0.03], M.paint("#968f82", { rough: 0.95, grime: 1 }));
    });
    k.extrude([[A - 15, 10.4], [A - 15, 11.2], [A - 4, 16.4], [A, 16.4], [A, 10.4]], "o", F - 146, F - 135.2, CD, {}); k.box(A - 3, A, 0, R, F - 149, F - 135, SHADOW, { skip: "bottom" });

    // ---- a flat-topped tower with its corners cut, a caged ladder on it, and the glass link going off to the left
    k.extrude([[A + 6, F - 176], [A + 6, F - 149], [A - 23, F - 149], [A - 28, F - 154], [A - 28, F - 171], [A - 23, F - 176]], "y", 0, 43, CO, { caps: "front", capm: WH }); boardmarks(A - 23, A, 0, 43, F - 149, 8.7); k.at({ at: [A - 28, 0, F - 171], turn: -90 }, function () { boardmarks(0, 17, 0, 43, 0, 8.7); });
    k.fine(60, function () { k.group(function () { [0, 1.5].forEach(function (x) { k.rod([A - 20 + x, 30, F - 148.4], [A - 20 + x, 47, F - 148.4], 0.09, STEEL, { n: 3 }); }); each(33, 47, 6, function (y) { var p = []; for (var j = 0; j <= 6; j++) { var g = j / 6 * Math.PI; p.push([A - 19.2 + 1.5 * Math.cos(g), y, F - 148.4 + 2.2 * Math.sin(g)]); } k.tube(p, 0.07, STEEL, { n: 3, caps: false }); }); each(31, 46, 13, function (y) { k.rod([A - 20, y, F - 148.4], [A - 18.5, y, F - 148.4], 0.06, STEEL, { n: 3 }); }); [-20.6, -19.2, -17.8].forEach(function (x, i) { k.rod([A + x, 33, F - 148.4 + (i === 1 ? 2.2 : 0.8)], [A + x, 47, F - 148.4 + (i === 1 ? 2.2 : 0.8)], 0.06, STEEL, { n: 3 }); }); k.rod([A - 6, 43, F - 160], [A - 6, 56, F - 160], 0.1, STEEL, { n: 3, r2: 0.03 }); }); });
    k.at({ at: [0, 0, F - 155] }, function () { curtain(k, lined(0, A - 28, 2), lined(1, 27, 6), 0, { ny: 3, on: 0.9, warm: true, m: BAR }); k.box(0, A - 28, 27, 28.4, -14, 0.5, BAR, { all: true, skip: "right" }); k.box(0, A - 28, 0, 1, -1, 0.2, CO, { skip: "bottom" }); }); k.face([0, 0, F - 169], [0, 0, F - 155], [0, 27, F - 155], [0, 27, F - 169], M.glaze("#3a3a28", { bay: 7, floor: 13, lit: 0.8 }), { uv: [[0, 0], [14, 0], [14, 27], [0, 27]] }); k.light(8, 8, F - 146, "#ffe0a8", 0.7, { r: 2 });

    // ---- roofs: white, a skylight ridge, a dark metal penthouse, a tall white stack
    k.fine(40, function () {
      flat(k, A, A + 148, -250, F - 1.8, R, WH, 40); k.box(A + 40, A + 128, R, R + 10, -236, -150, GREYM, { all: true, skip: "bottom" }); k.extrude([[F - 44, R], [F - 38, R + 3.6], [F - 32, R]], "u", A + 14, A + 24, M.metal("#8fa0a2", { rough: 0.25 }), {}); k.group(function () { k.lathe([[1.7, R], [1.7, R + 20], [2, R + 20.2], [2, R + 21.4], [1.5, R + 21.6]], A + 134, -140, WHITE, { n: 10 }); [[A + 90, -100, 7, 4], [A + 112, -112, 9, 5], [A + 60, -120, 6, 3.4]].forEach(function (q) { k.box(q[0] - q[2] / 2, q[0] + q[2] / 2, R, R + q[3], q[1] - 3, q[1] + 3, GREYM, { all: true }); }); k.tube([[A + 104, R + 2.4, -112], [A + 122, R + 2.4, -112], [A + 126, R + 2.4, -118]], 1.1, STEEL, { n: 7 }); });
    });

    // ---- the thin roof over the walk: ribbed silver above, dark below, on square concrete posts with fat square feet and low seat walls between them
    k.fine(12, function () {
      var u0 = 23.5, u1 = 38.5, z0 = F - 10, z1 = -3; var rt = tile(k, 15, 8, 13, "#a3a8a5", function (c, w, h, r) { for (var j = 0; j < 6; j++) { var y = j * h / 6, g = c.createLinearGradient(0, y, 0, y + h / 6); g.addColorStop(0, "#c3c8c5"); g.addColorStop(0.5, "#a7aca9"); g.addColorStop(0.62, "#6f7472"); g.addColorStop(0.9, "#8b908d"); g.addColorStop(1, "#c3c8c5"); c.fillStyle = g; c.fillRect(0, y, w, h / 6 + 1); } for (j = 0; j < 30; j++) { c.fillStyle = "rgba(60,56,48," + 0.10 * r() + ")"; c.fillRect(r() * w, 0, 2 + 12 * r(), h); } }), RN = 6; for (var e = 0; e < RN; e++) k.face([u0, 13.96, z1 + (z0 - z1) * e / RN], [u1, 13.96, z1 + (z0 - z1) * e / RN], [u1, 13.96, z1 + (z0 - z1) * (e + 1) / RN], [u0, 13.96, z1 + (z0 - z1) * (e + 1) / RN], rt.m, { uv: rt.uv, cell: 20 }); k.face([u0, 13.2, z0], [u1, 13.2, z0], [u1, 13.2, z1], [u0, 13.2, z1], UNDER, { cell: 9 }); k.group(function () { k.box(u0, u1, 13.2, 13.95, z0, z1, STEELD(), { all: true, skip: "top bottom", cell: 16 }); [26, 36].forEach(function (u) { k.box(u - 0.4, u + 0.4, 12.2, 13.2, z0, z1 - 0.4, UNDER, { cell: 16, skip: "top" }); }); each(z0 + 4, z1 - 4, 9, function (o) { k.box(u0 + 0.4, u1 - 0.4, 12.7, 13.2, o - 0.25, o + 0.25, UNDER, { all: true, skip: "top", cell: 30 }); }); });
      [-5.6, -22.4, -39.2, -56].forEach(function (o, i) { [26, 36].forEach(function (u) { k.box(u - 0.7, u + 0.7, 2.6, 12.2, o - 0.7, o + 0.7, CO, { all: true, skip: "top bottom", cell: 6 }); k.box(u - 1.35, u + 1.35, 0, 2.6, o - 1.35, o + 1.35, CO, { all: true, skip: "bottom" }); if (i && u < 30 || i === 2) { k.box(u - 0.55, u + 0.55, 0.05, 1.7, o + 1.35, o + 15.4, CO, { all: true, skip: "bottom", cell: 8 }); k.box(u - 0.8, u + 0.8, 1.7, 1.95, o + 1.35, o + 15.4, SEAT, { all: true, cell: 12 }); } }); });
      k.group(function () { each(z0 + 8, z1 - 5, 6, function (o) { k.at({ at: [u0 - 0.3, 12.9, o], turn: -90, lean: 28 }, function () { k.box(-0.55, 0.55, -0.4, 0.4, -0.3, 0.3, STEEL, { all: true }); }); }); [-14, -31, -48].forEach(function (o) { k.face([29.4, 13.15, o - 2], [32.6, 13.15, o - 2], [32.6, 13.15, o - 1], [29.4, 13.15, o - 1], M.light("#eef4f6", 5)); }); }); [-14, -31, -48].forEach(function (o) { k.light(31, 12.4, o - 1.5, "#e9f1f4", 1.0, { down: true, r: 0.9 }); });
    });
    function STEELD() { return M.metal("#5c6061", { rough: 0.5 }); }

    // ---- the ground, rebuilt in 2026: lawn and benches before the glass, bark along the blank wall, a walk, parked cars, a concrete drive
    var PC = poured(k, 13, "#827d73"), PW = poured(k, 5, "#8f8a80"); pour(k, PC, 26, 0, 204, -26, 0, 0.05); flat(k, 0, 204, -250, -26, 0.03, GREEN, 30); pour(k, PW, 8, 23, 39, F - 60, 0, 0.09); pour(k, PC, 22, 39, 105, -48, -26, 0.06); pour(k, PW, 10, 108, 204, -42, -31, 0.1); pour(k, PC, 26, 105, 204, -31, -26, 0.05); k.face([0, 0.1, -176], [23, 0.1, -140], [23, 0.1, -152], [10, 0.1, -210], WALK); flat(k, 0, 23, -196, -176, 0.1, WALK, 20);
    k.extrude(k.bow(46, 104, -45.4, 14.6, 10), "y", 0, 0.42, CONC, { capm: GREEN, cell: 14 }); k.extrude([[112, F + 0.2], [198, F + 0.2]].concat(k.bow(112, 198, -44, 1.2, 6).reverse()), "y", 0, 0.3, CONC, { capm: MULCH, cell: 14 });
    [[58, -39, 15, 2.6], [74, -35, 17, 3], [92, -40, 14, 2.6]].forEach(function (q, i) { small(k, q[0], 0.4, q[1], q[2], q[3], i === 1 ? RUSTLEAF : LEAF, 130); k.lathe([[1.7, 0.5], [0, 0.62]], q[0], q[1], MULCH, { n: 9 }); }); [[66, -38], [68.6, -39.6], [64, -41], [84, -37], [86.6, -38.8]].forEach(function (q) { plume(k, q[0], 0.4, q[1], 4); });
    [[56, -53, 1.5], [64, -54, 1.7], [72, -53.4, 1.4], [81, -54, 1.7], [90, -53.6, 1.5], [99, -54, 1.8], [106, -53, 1.4], [30, -118, 2], [36, -132, 1.8], [33, -146, 2.2], [12, -168, 2], [17, -150, 1.7]].forEach(function (q) { shrub(k, q[0], 0, q[1], q[2], q[2] * 1.5, 0, LEAF); }); [[60, 6], [77, 6], [94, 6]].forEach(function (q) { k.box(q[0] - q[1], q[0] + q[1], 0.2, 1.7, -51.4, -49.6, CO, { all: true, skip: "bottom" }); });
    [[64, -27.6], [88, -27.6]].forEach(function (q) { k.group(function () { [-2, 0, 2].forEach(function (x) { k.box(q[0] + x - 0.9, q[0] + x + 0.9, 1.4, 1.55, q[1] - 0.9, q[1] + 0.7, IRON, { all: true }); k.at({ at: [q[0] + x, 1.6, q[1] - 0.9], lean: -12 }, function () { k.box(-0.9, 0.9, 0, 1.5, -0.08, 0.06, IRON, { all: true }); }); }); k.box(q[0] - 3, q[0] + 3, 1.1, 1.3, q[1] - 0.2, q[1], IRON, { all: true }); [-2.4, 2.4].forEach(function (x) { k.box(q[0] + x - 0.1, q[0] + x + 0.1, 0, 1.2, q[1] - 0.8, q[1] + 0.6, IRON, { all: true }); }); }); });
    k.group(function () { k.fine(60, function () { for (var i = 0; i <= 10; i++) flat(k, 109 + i * 9.2, 109.3 + i * 9.2, -30, -13, 0.09, i < 3 ? BLUE : M.paint("#b5b3ac", { rough: 0.9, grime: 0.9 }), 40); flat(k, 40, 106, -13.2, -12.7, 0.09, M.paint("#b5b3ac", { rough: 0.9, grime: 0.9 }), 80); for (i = 0; i < 7; i++) k.face([110 + i * 1.1, 0.1, -29], [110.35 + i * 1.1, 0.1, -29], [111.35 + i * 1.1, 0.1, -27.4], [111 + i * 1.1, 0.1, -27.4], BLUE); }); [[127, -36], [172, -36]].forEach(function (q) { flat(k, q[0] - 3, q[0] + 3, -33.6, -31.2, 0.13, RED, 30); }); [113.6, 122.8, 132, 141.2].forEach(function (u) { k.rod([u, 0, -32], [u, 7, -32], 0.07, STEELD(), { n: 4 }); k.box(u - 0.5, u + 0.5, 5.4, 7, -31.94, -31.86, BLUE, { all: true }); }); });
    [[70, -10.5], [138, -40], [196, -10.5]].forEach(function (q) { k.lathe([[1.1, 0], [1.1, 2.4], [0.9, 2.5], [0, 2.5]], q[0], q[1], CO, { n: 9 }); k.at({ at: [q[0], 2.4, q[1]] }, function () { pole(k, 0, 0, 0, 22, 2.6, M.paint("#2b2d2e", { rough: 0.6 })); }); }); pole(k, 14, -122, 0, 13, 1.5, M.paint("#7d776b", { rough: 0.9 })); bin(k, 40.6, -30, 0.1, IRON);
    [[122.8, 0], [141.4, 0], [150.6, 0], [159.8, 180], [178.2, 0], [187.4, 0]].forEach(function (q) { k.spot("car", q[0], -21.5, { turn: q[1] }); });
    [[31, -20, 180], [33.6, -21, 170], [47, -66, 90], [116, -37, 80], [30, -50, 10], [64, -25.6, 0]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], y: 0.1 }); });
    [[-20, 40, 40, 3.4], [110, 40, 50, 3.4], [220, 40, 40, 2.4]].forEach(function (p) { k.light(p[0], p[1], p[2], "#e8e6ea", p[3], { r: 4 }); });
  });
  // ====================================================================================================================
  // Westlawn, about 1920: a long old dormitory of dark speckled brick, seen where it bends. Two walls come forward like open arms, every
  // window is framed in pale stone, and in the inside corner stands a little carved stone porch, as on a castle.
  T.model("westlawn", { w: 142, h: 47, d: 104, cell: 11 }, function (k) {
    var G = 2.4, D = -62, C = 66, B = 6.5, LL = 60, RL = 72, FL = [[6.8, 5.4], [17.2, 4.3], [27.3, 4.3]], S33 = 0.5446, C33 = 0.8387;
    var BR = M.brick("#713f36", { h: 0.27, mortar: 0.46, vary: 0.72 }), BO = M.brick("#8d4a33", { h: 0.27, mortar: 0.42, vary: 0.45 }), ST = M.stone("#b4ad9d", { h: 1.7, long: 2.4, relief: 0.10 }), SP = M.paint("#b6af9f", { rough: 0.9, grime: 0.55 }), SW = M.stone("#beb39d", { h: 1.35, long: 2.2, relief: 0.08 }), DARK = M.paint("#26221f", { rough: 0.5 }), DOOR = M.metal("#2b2220", { rough: 0.45 }), MEMB = M.paint("#4a4845", { rough: 0.95, grime: 0.5 }), MULCH = M.paint("#33251c", { rough: 1, grime: 0.9 }), CAP = M.stone("#b9b1a0", { h: 1.2, long: 3, relief: 0.08 }), WB = M.brick("#7b4a35", { h: 0.27, mortar: 0.44, vary: 0.7 }), CON = M.paint("#97928a", { rough: 0.92, grime: 0.5 }), PINK = [M.leaf("#a4557c", { kind: "small" }), M.leaf("#c07a9a", { kind: "small" }), M.leaf("#5b7037", { kind: "small" })];
    k.plot = [0, 142, 0, 40];
    function left(fn) { k.at({ at: [C - B - LL * C33, G, D + LL * S33], turn: 33 }, fn); }
    function right(fn) { k.at({ at: [C + B, G, D], turn: -33 }, fn); }

    // A row of windows in one surround of stone, its edges toothed into the brick. Gives the windows, for the wall to be cut
    function bank(list, x, y, h, n, w, q) {
      q = q || {}; var fr = 0.5, mu = 0.5, W = n * w + (n - 1) * mu + fr * 2, i; for (i = 0; i < n; i++) { var e = { u: x + fr + i * (w + mu), y: y, w: w, h: h, fw: 0.17, bar: 0.07, deep: 0.5, frame: k.rnd() < 0.62 ? WHITE : DARK, across: [0.27, 0.5, 0.73], up: [0.5] }; if (q.ac && q.ac[0] === i) { e.ac = q.ac[2] || 0.5; e.acy = q.ac[1]; } if (q.vent === i) e.vent = true; list.push(e); }
      k.group(function () {
        quad(k, x, x + W, y + h, y + h + fr, 0.09, SP); k.box(x - 0.1, x + W + 0.1, y - 0.42, y, 0, 0.24, SP, { cell: 30 }); for (i = 0; i <= n; i++) { var a = i ? x + fr + i * w + (i - 1) * mu : x; quad(k, a, a + (i && i < n ? mu : fr), y, y + h, 0.09, SP); }
        for (i = 0; i * 1.35 < h + 0.3; i++) { var b = y + i * 1.35 + 0.12, t = Math.min(y + h + fr, b + 0.68); if (t - b < 0.3) break; quad(k, x - 0.36, x, b, t, 0.08, SP); quad(k, x + W, x + W + 0.36, b, t, 0.08, SP); }
        list.slice(-n).forEach(function (e) { if (!e.vent) return; quad(k, e.u, e.u + e.w, e.y + e.h * 0.46, e.y + e.h, -0.32, WHITE); for (i = 0; i < 4; i++) quad(k, e.u + 0.3, e.u + e.w - 0.3, e.y + e.h * 0.58 + i * 0.36, e.y + e.h * 0.58 + i * 0.36 + 0.2, -0.29, GRILLE); });
      });
    }
    // the stone lines that run right through, and the coping
    function lines(L, skip) { k.group(function () { [[4, 4.65, 0.28], [13.4, 13.95, 0.2], [32.9, 33.5, 0.26]].forEach(function (y) { (skip || [[0, L]]).forEach(function (r) { k.box(r[0], r[1], y[0], y[1], 0, y[2], SP, { skip: "left right", cell: 16 }); }); }); k.box(0, L, 36.6, 37.05, -1.15, 0.3, SP, { all: true, cell: 16 }); quad(k, 0, L, 34, 36.6, -1.1, BR); }); }

    // A three-sided bay of stone through all three floors, panels of brick between them
    function bay(x0, x1) {
      var out = 3.8, sl = 3, a = Math.atan2(out, sl) * 57.2958, len = Math.hypot(out, sl), W = x1 - x0 - sl * 2;
      function side(L, n, w) {
        var win = [], tot = n * w + (n - 1) * 0.5, x = (L - tot) / 2; FL.forEach(function (f, j) { for (var i = 0; i < n; i++) win.push({ u: x + i * (w + 0.5), y: f[0], w: w, h: f[1], fw: 0.17, bar: 0.07, deep: 0.5, frame: k.rnd() < 0.5 ? WHITE : DARK, across: [0.27, 0.5, 0.73], up: [0.5], ac: n > 1 && (j === 0 && i === 0 || j === 2 && i === 1) ? 0.5 : undefined }); });
        wall(k, { u: [0, L], y: [0, 36.6], o: 0, m: ST, cell: 11, windows: win }, 0.42, "work");
        k.group(function () { [[0, 4], [4.7, 6.1], [14.2, 16.6], [22.1, 26.7], [32.2, 32.9], [33.5, 36.5]].forEach(function (y) { quad(k, 0.62, L - 0.62, y[0], y[1], 0.05, BR); }); FL.forEach(function (f) { k.box(0, L, f[0] - 0.42, f[0], 0, 0.2, SP, { skip: "left right", cell: 20 }); }); [[4, 4.65, 0.24], [13.4, 13.95, 0.18], [32.9, 33.5, 0.24]].forEach(function (y) { k.box(0, L, y[0], y[1], 0, y[2], SP, { skip: "left right", cell: 16 }); }); });
      }
      k.at({ at: [x0, 0, 0], turn: -a }, function () { side(len, 1, 1.95); }); k.at({ at: [x0 + sl, 0, out] }, function () { side(W, 2, 2.7); }); k.at({ at: [x1 - sl, 0, out], turn: a }, function () { side(len, 1, 1.95); });
      k.extrude([[x1 + 0.3, -0.2], [x0 - 0.3, -0.2], [x0 - 0.3, 0], [x0 + sl - 0.2, out + 0.3], [x1 - sl + 0.2, out + 0.3], [x1 + 0.3, 0]], "y", 36.6, 37.05, SP, { cell: 14 });
    }

    // ---- the left arm. A single window by the door, a pair, the bay, then pairs and a row of four
    left(function () {
      var win = [], i; FL.forEach(function (f, j) { bank(win, 55, f[0], f[1], 1, 2.6, { ac: [0, j === 1 ? 2.6 : 0.1] }); bank(win, 46, f[0], f[1], 2, 2.25, j ? { vent: 1 } : { ac: [1, 0.1, 0.55] }); bank(win, 22, f[0], f[1], 2, 2.25, j === 2 ? { ac: [0, 0.1] } : {}); if (!j) bank(win, 8, 7.8, 4.2, 4, 1.9); else { bank(win, 13, f[0], f[1], 2, 2.25); bank(win, 4, f[0], f[1], 2, 2.25, { ac: [0, f[1] - 1.7] }); } });
      wall(k, { u: [0, 31], y: [0, 36.6], o: 0, m: BR, even: true, windows: win.filter(function (e) { return e.u < 31; }) }, 0.3, "work"); wall(k, { u: [44, LL], y: [0, 36.6], o: 0, m: BR, even: true, windows: win.filter(function (e) { return e.u > 44; }) }, 0.42, "work"); lines(LL, [[0, 31], [44, LL]]); bay(31, 44);
      // cellar windows just above the hedge, the grey cooling box by the porch
      k.group(function () { [10, 25, 48].forEach(function (x) { quad(k, x - 0.3, x + 3.9, 2.0, 3.9, 0.06, SP); quad(k, x, x + 1.65, 2.3, 3.6, 0.1, x === 25 ? M.light("#cfe0ea", 0.7) : SHADOW); quad(k, x + 1.95, x + 3.6, 2.3, 3.6, 0.1, SHADOW); }); k.box(54.2, 57, 0.2, 2.9, 0.8, 1.9, M.paint("#9b9d98", { rough: 0.6 }), { all: true }); k.lathe([[0, 0], [1.02, 0]], 0, 0, GRILLE, { n: 4 }); k.box(54.5, 56.7, 0.5, 2.6, 1.88, 1.94, GRILLE, {}); });
      flat(k, 0, 57, 0, 9, 0.04, MULCH, 16); hedge(k, 1, 25, 0, 6.6, 3.3, 3.2, DARKLEAF, true); hedge(k, 25, 48, 0, 6.7, 3.4, 3.2, DARKLEAF, true); shrub(k, 52, 0, 4.4, 1.5, 2.2, 0, LEAF);
      stains(k, 0, 31, 4.7, 36.6, 0.0, streaks(26, 0.30)); stains(k, 44, LL, 14, 36.6, 0.0, streaks(16, 0.30));
    });
    // ---- the right arm. A pair, a row of four small ones, three pairs, the bay
    right(function () {
      var win = []; FL.forEach(function (f, j) { bank(win, 2, f[0], f[1], 2, 2.25); bank(win, 11.8, j ? f[0] + 0.7 : 8, j ? 3.4 : 4.2, 4, 1.9); bank(win, 26, f[0], f[1], 2, 2.25, j === 1 ? { ac: [1, 0.1] } : {}); bank(win, 37, f[0], f[1], 2, 2.25, j ? { ac: [0, j === 1 ? 2.6 : 0.1] } : {}); bank(win, 48, f[0], f[1], 2, 2.25, j === 2 ? { vent: 0 } : j ? {} : { ac: [1, 0.1] }); });
      wall(k, { u: [0, 59], y: [0, 36.6], o: 0, m: BR, even: true, windows: win }, 0.32, "work"); quad(k, 71, RL, 0, 36.6, 0, BR); lines(RL, [[0, 59], [71, RL]]); bay(59, 71);
      k.group(function () { [16, 30, 41].forEach(function (x) { quad(k, x - 0.3, x + 3.9, 2.0, 3.9, 0.06, SP); quad(k, x, x + 1.65, 2.3, 3.6, 0.1, SHADOW); quad(k, x + 1.95, x + 3.6, 2.3, 3.6, 0.1, x === 16 ? M.light("#ffdca8", 0.6) : SHADOW); }); });
      flat(k, 3, RL, 0, 9.2, 0.04, MULCH, 16); hedge(k, 17, 44, 0, 6.8, 3.2, 3.2, DARKLEAF, true); hedge(k, 44, 71, 0, 7.6, 3.3, 3.2, DARKLEAF, true); shrub(k, 14, 0, 6.6, 1.9, 3.6, 0, LEAF); k.leaves({ at: [12.6, 1.0, 8.2], r: [1.7, 0.9, 1.1], n: 34, size: 0.5, m: PINK, shell: 0.5, share: 3 }); k.leaves({ at: [15.6, 0.9, 8.6], r: [1.1, 0.8, 0.9], n: 20, size: 0.46, m: PINK, shell: 0.5, share: 3 });
      // a low board on two posts: white slats beside a black panel, blank
      k.group(function () { [6.2, 11.3].forEach(function (x) { k.box(x - 0.14, x + 0.14, 0, 3.1, 7.4, 7.68, M.boards("#5d5146", { up: true, wear: 0.8 }), { all: true }); }); for (var i = 0; i < 5; i++) k.box(6.3, 8.7, 1.35 + i * 0.32, 1.6 + i * 0.32, 7.5, 7.62, WHITE, { all: true }); k.box(8.7, 11.2, 1.2, 3.0, 7.5, 7.62, IRON, { all: true }); });
      stains(k, 0, 59, 4.7, 36.6, 0.0, streaks(40, 0.30));
    });

    // ---- the corner itself: strips of stone, a tall window on the stair, a low gable between two stone piers with a ball on top
    k.at({ at: [C - B, G, D] }, function () {
      var W = B * 2, win = []; [[3.75, 22.9, 5.9], [3.75, 29.4, 2.5]].forEach(function (y) { [0, 1].forEach(function (i) { win.push({ u: y[0] + i * 3, y: y[1], w: 2.5, h: y[2], fw: 0.17, bar: 0.07, deep: 0.6, frame: y[2] > 4 ? DARK : WHITE, across: y[2] > 4 ? [0.33, 0.66] : [0.5], up: [0.5], lit: 0.85 + 0.15 * i, hue: 0.42, blind: 0 }); }); }); [0, 1].forEach(function (i) { win.push({ u: 3.75 + i * 3, y: 15.6, w: 2.5, h: 4.4, fw: 0.17, bar: 0.07, deep: 0.5, frame: WHITE, across: [0.33, 0.66], up: [0.5], lit: i ? 0 : 0.6, hue: 0.8, blind: 1 }); });
      wall(k, { u: [0, W], y: [0, 33], o: 0, m: BR, even: true, cell: 7, windows: win }, 0.5, "work");
      k.group(function () {
        [[22.4, 32.4], [15.1, 20.5]].forEach(function (y) { quad(k, 3.2, 3.75, y[0], y[1], 0.09, SP); quad(k, 6.25, 6.75, y[0], y[1], 0.09, SP); quad(k, 9.25, 9.8, y[0], y[1], 0.09, SP); quad(k, 3.75, 9.25, y[1] - 0.5, y[1], 0.095, SP); k.box(3.1, 9.9, y[0] - 0.1, y[0] + 0.45, 0, 0.24, SP, {}); for (var t = y[0] + 0.7; t < y[1] - 0.6; t += 1.35) { quad(k, 2.86, 3.2, t, t + 0.68, 0.08, SP); quad(k, 9.8, 10.14, t, t + 0.68, 0.08, SP); } }); quad(k, 3.75, 9.25, 28.8, 29.4, 0.09, SP);
        [0, W].forEach(function (x, i) { quad(k, i ? x - 0.62 : 0, i ? x : 0.62, 0, 32.4, 0.12, SP); for (var y = 14.4; y < 32; y += 1.7) quad(k, i ? x - 1.0 : 0.62, i ? x - 0.62 : 1.0, y, y + 0.85, 0.11, SP); }); k.box(-0.2, W + 0.2, 32.4, 33.4, 0, 0.34, SP, { cell: 12 });
        [0, W - 2].forEach(function (x) { k.box(x, x + 2, 33.4, 38.1, -1.5, 0.42, ST, { all: true, skip: "bottom" }); k.box(x - 0.14, x + 2.14, 35.2, 35.6, -1.6, 0.56, SP, { all: true }); k.box(x + 0.2, x + 1.8, 38.1, 38.7, -1.3, 0.26, SP, { all: true }); k.extrude([[x + 0.3, 38.7], [x + 1.7, 38.7], [x + 1, 39.6]], "o", -1.1, 0.1, SP, {}); });
      });
      k.extrude([[2, 33.4], [W - 2, 33.4], [W - 2, 37.4], [W / 2, 39.3], [2, 37.4]], "o", -1.2, 0.02, BO, { cell: 6 }); k.face([W / 2 - 0.95, 36, 0.06], [W / 2, 35.05, 0.06], [W / 2 + 0.95, 36, 0.06], [W / 2, 36.95, 0.06], SP); k.group(function () { [[2, 37.4, W / 2, 39.3], [W / 2, 39.3, W - 2, 37.4]].forEach(function (e) { k.extrude([[e[0], e[1] - 0.12], [e[2], e[3] - 0.12], [e[2], e[3] + 0.42], [e[0], e[1] + 0.42]], "o", -1.35, 0.3, SP, {}); }); k.box(W / 2 - 0.75, W / 2 + 0.75, 38.7, 40.9, -1.2, 0.36, SP, { all: true }); k.box(W / 2 - 0.55, W / 2 + 0.55, 40.9, 41.2, -1, 0.1, SP, { all: true }); }); k.ball([W / 2, 41.9, -0.45], 0.78, SP, { n: 9 });
    });

    // ---- the porch: a three-sided box of smooth stone, pilasters, a square moulding over a flat pointed arch, a carved crest above
    k.fine(5, function () { k.at({ at: [C, G, D] }, function () {
      var P = [[-6.6, 0], [-6.2, 1.3], [-4.05, 5], [-1.95, 5], [1.95, 5], [4.05, 5], [6.2, 1.3], [6.6, 0]], full = [[0.42, 0], [0.42, 2.1], [0.16, 2.5], [0, 2.6], [0, 11.5], [0.22, 11.7], [0.26, 11.95], [0.62, 12.3], [0.62, 12.62], [0.12, 12.8], [0.12, 13.75], [0.3, 13.8], [0.3, 14.1], [-0.8, 14.1]]; skirt(k, P.slice(0, 4), full, SW, { cell: 5 }); skirt(k, P.slice(4), full, SW, { cell: 5 }); skirt(k, P.slice(3, 5), [[0, 8.6]].concat(full.slice(4)), SW, { cell: 5 }); deck(k, [[6.4, 0], [-6.4, 0], [-6, 1.3], [-4, 4.4], [4, 4.4], [6, 1.3]], 13.6, MEMB);
      k.group(function () { [-1, 1].forEach(function (e) { var a = e * 3.25; k.box(a - 0.72, a + 0.72, 0, 2.9, 5, 5.62, SP, { cell: 5 }); k.box(a - 0.62, a + 0.62, 2.9, 3.2, 5, 5.5, SP, { cell: 5 }); k.box(a - 0.5, a + 0.5, 3.2, 10.9, 5, 5.3, SW, { cell: 5 }); quad(k, a - 0.28, a + 0.28, 3.7, 10.3, 5.32, SP); k.box(a - 0.62, a + 0.62, 10.9, 11.5, 5, 5.5, SP, { cell: 5 }); k.box(e * 2.12 - 0.17, e * 2.12 + 0.17, 0, 8.95, 5, 5.24, SP, { cell: 5 }); }); k.box(-2.29, 2.29, 8.6, 8.95, 5, 5.3, SP, { cell: 5 }); [-5.35, 5.35].forEach(function (x, i) { k.at({ at: [x, 6.2, 2.85], turn: x < 0 ? -60 : 60 }, function () { k.box(-0.42, 0.42, -0.3, 0.3, 0, 0.1, SHADOW, {}); }); });
        // the way in
        k.face([-1.95, 0, 5], [-1.95, 0, 4], [-1.95, 8.6, 4], [-1.95, 8.6, 5], SW); k.face([1.95, 0, 4], [1.95, 0, 5], [1.95, 8.6, 5], [1.95, 8.6, 4], SW); quad(k, -1.95, 1.95, 7.1, 8.6, 4.72, SW); });
      k.sign({ u: -1.95, y: 6.95, w: 3.9, h: 1.65, o: 4.6, thick: 0.16, res: 40, halo: 0, back: "#b6af9f", color: "#8a8272", cell: 4, draw: function (c, w, h) { c.fillStyle = "#b9b1a0"; c.fillRect(0, 0, w, h); function arch(o, col, l) { c.strokeStyle = col; c.lineWidth = l; c.beginPath(); c.moveTo(w * 0.04 + o, h * 1.05); c.quadraticCurveTo(w * 0.05 + o, h * 0.62 + o, w * 0.18, h * 0.52 + o); c.lineTo(w * 0.5, h * 0.26 + o); c.lineTo(w * 0.82, h * 0.52 + o); c.quadraticCurveTo(w * 0.95 - o, h * 0.62 + o, w * 0.96 - o, h * 1.05); } arch(0, "rgba(60,52,42,.75)", 5); c.stroke(); arch(4, "rgba(240,232,214,.7)", 3); c.stroke(); arch(7, "#231d19", 1); c.fillStyle = "#2a2220"; c.fill(); [0.1, 0.9].forEach(function (x) { c.strokeStyle = "rgba(70,60,48,.6)"; c.lineWidth = 2; c.beginPath(); c.arc(w * x, h * 0.26, h * 0.13, 0, 6.3); c.stroke(); }); } });
      k.box(-1.95, 1.95, 0, 7.4, 3.9, 4.05, DOOR, { cell: 4 }); k.group(function () { [-1.72, 1.6].forEach(function (x) { quad(k, x, x + 0.12, 0.1, 7.1, 4.08, SHADOW); }); [1.0, 2.85, 4.7].forEach(function (y) { quad(k, -0.95, 0.95, y - 0.1, y + 1.5, 4.08, IRON); quad(k, -0.85, 0.85, y, y + 1.4, 4.11, M.light("#a07a4c", 0.30)); }); quad(k, -0.4, 0.15, 3.3, 3.95, 4.13, M.light("#d8d4ca", 0.35)); k.box(1.25, 1.36, 2.7, 3.9, 4.1, 4.32, STEEL, {}); k.box(-1.9, 1.9, 0, 0.2, 4, 5.9, CON, { skip: "bottom" });
        k.box(-0.3, 0.3, 9.4, 10.6, 5, 5.55, IRON, {}); quad(k, -0.2, 0.2, 9.5, 10.2, 5.57, LAMP); quad(k, 1.35, 1.75, 9.4, 9.8, 5.1, M.light("#d8281e", 0.8)); });
      // the crest: a carved shield, scrolls, and an open ring of stone on top
      k.sign({ cut: true, u: -3, y: 12.75, w: 6, h: 1.35, o: 5.14, lift: 0.04, res: 40, halo: 0, cell: 4, color: "#6a6150", draw: function (c, w, h) { function lines(o, col, l) { c.strokeStyle = col; c.lineWidth = l; c.beginPath(); c.moveTo(w * 0.42 + o, h * 0.05 + o); c.lineTo(w * 0.42 + o, h * 0.6 + o); c.quadraticCurveTo(w * 0.43 + o, h * 0.9 + o, w * 0.5 + o, h * 0.98 + o); c.quadraticCurveTo(w * 0.57 + o, h * 0.9 + o, w * 0.58 + o, h * 0.6 + o); c.lineTo(w * 0.58 + o, h * 0.05 + o); c.stroke(); [-1, 1].forEach(function (e) { c.beginPath(); for (var i = 0; i <= 30; i++) { var t = i / 30, a = t * 9, r = h * 0.30 * (1 - t * 0.8), x = w * (0.5 + e * 0.17) + e * r * Math.cos(a) + o, y = h * 0.6 + r * Math.sin(a) + o; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); c.beginPath(); c.moveTo(w * (0.5 + e * 0.23) + o, h * 0.62 + o); c.quadraticCurveTo(w * (0.5 + e * 0.32) + o, h * 1.05 + o, w * (0.5 + e * 0.46) + o, h * 0.86 + o); c.stroke(); }); [0.3, 0.52].forEach(function (y) { c.beginPath(); c.moveTo(w * 0.45 + o, h * y + o); c.lineTo(w * 0.55 + o, h * y + o); c.stroke(); }); } lines(1.6, "rgba(46,38,28,.75)", 3.4); lines(-1, "rgba(244,236,218,.8)", 2.2); } });
      k.group(function () { var i, r = [], a = [], b = []; for (i = 0; i <= 14; i++) { var g = i / 14 * 6.2832; r.push([0.72 * Math.cos(g), 15.75 + 0.72 * Math.sin(g), 4.75]); } k.tube(r, 0.21, SP, { n: 5, caps: false }); [-1, 1].forEach(function (e) { k.tube(k.curve([[e * 2.9, 14.25, 4.75], [e * 2.2, 14.3, 4.75], [e * 1.5, 14.6, 4.75], [e * 1.05, 15.1, 4.75], [e * 1.35, 15.5, 4.75], [e * 1.6, 15.15, 4.75]], 3), function (t) { return 0.24 - 0.08 * t; }, SP, { n: 5 }); }); k.box(-1.1, 1.1, 14.1, 15.05, 4.45, 5.05, SP, { all: true, skip: "bottom" }); k.box(-0.24, 0.24, 16.5, 17.2, 4.55, 4.95, SP, { all: true }); k.ball([0, 17.35, 4.75], 0.26, SP, { n: 6 }); });
    }); });
    k.light(C, G + 9.4, D + 9.2, "#ffcb94", 0.26, { r: 0.7 }); k.halo(C, G + 9.8, D + 5.7, 1.5, "#ffdca4", 0.28);

    // ---- what stands behind: the stair tower, the roof, the far walls, both cut ends
    k.fine(30, function () { k.group(function () {
      k.box(C - 20, C - 8, G + 33, G + 43.4, D - 25, D - 12, BR, { all: true, skip: "bottom" }); k.box(C - 20.3, C - 7.7, G + 43.4, G + 44, D - 25.3, D - 11.7, SP, { all: true }); quad(k, C - 15.6, C - 12.4, G + 38, G + 42, D - 11.95, SHADOW);
      var L = C - B - LL * C33, R = C + B + RL * C33, lo = D + LL * S33, ro = D + RL * S33; deck(k, [[L, lo - 1], [L, -80], [C, -104], [R, -78], [R, ro - 1], [C + B, D - 1], [C - B, D - 1]], G + 34.1, MEMB);
      k.face([C, 0, -104], [L, 0, -80], [L, G + 37, -80], [C, G + 37, -104], BR); k.face([R, 0, -78], [C, 0, -104], [C, G + 37, -104], [R, G + 37, -78], BR); k.face([R, 0, ro], [R, 0, -78], [R, G + 37, -78], [R, G + 37, ro], BR); [[C - 30, -76], [C + 34, -74]].forEach(function (q) { k.box(q[0] - 2.5, q[0] + 2.5, G + 34, G + 38.4, q[1] - 2, q[1] + 2, M.metal("#7f8481", { rough: 0.6 }), { all: true }); });
    }); });
    k.at({ at: [C - B - LL * C33, G, -80], turn: -90 }, function () { var L = 80 + D + LL * S33, win = []; FL.forEach(function (f) { bank(win, 7, f[0], f[1], 2, 2.25); bank(win, 24, f[0], f[1], 2, 2.25); bank(win, 38, f[0], f[1], 1, 2.6); }); wall(k, { u: [0, L], y: [-G, 36.6], o: 0, m: BR, even: true, cell: 16, windows: win }, 0.3, "work"); lines(L); });

    // ---- the lawn, held up by a curved brick wall with a pale stone cap, which turns in to the steps on either side
    var E = 4.7, PA = round([[0.7, -9], [0.7, -1.5, 4], [C - E, -1.5, 9.5], [C - E, -12.2]], 15), PB = round([[C + E, -12.2], [C + E, -1.5, 9.5], [141.3, -1.5, 4], [141.3, -9]], 15); [PA, PB].forEach(function (p) { skirt(k, p, [[0, -0.2], [0, 2.95]], WB, { cell: 14 }); k.group(function () { skirt(k, p, [[0.14, 2.95], [0.14, 3.3], [-1.24, 3.3], [-1.24, 2.95]], CAP, { cell: 14 }); skirt(k, p, [[-1.1, 3], [-1.1, G - 0.3]], WB, { cell: 40 }); }); });
    function inner(p, e) { return p.map(function (q, i) { var a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [q[0] + z / l * e, q[1] - x / l * e]; }); }
    k.fine(14, function () { deck(k, inner(PA, 1).reverse().concat([[1.7, -104], [C - 4, -104], [C - 4, -12.4]]), G, GREEN); deck(k, inner(PB, 1).reverse().concat([[C + 4, -12.2], [C + 4, -104], [140.3, -104]]), G, GREEN); }); flat(k, 0, 142, -1.6, 0, 0.03, GREEN, 30);
    var PW = poured(k, 4, "#8d887e"); pour(k, PW, 8, C - 9.6, C + 9.6, -8, 0, 0.04); k.steps({ u: [C - E + 0.05, C + E - 0.05], y: G, out: 4.8, o: -12.4, n: 4, m: CON }); pour(k, PW, 8, C - 4, C + 4, D + 12, -12.3, G + 0.04); pour(k, PW, 8, C - 10.5, C + 10.5, D + 4, D + 12, G + 0.05); [C - E + 0.5, C + E - 0.5].forEach(function (u) { grab(k, [[u, 0.1, -6.6], [u, G, -12.2], [u, G, -14.4]], 3, STEEL, true); });

    // ---- a black bin, benches, two lamp posts on the lawn, a yellow hydrant
    k.group(function () { k.box(C - 6.9, C - 5.4, G, G + 3.7, D + 6.2, D + 7.7, IRON, { all: true }); quad(k, C - 6.7, C - 5.6, G + 2.8, G + 3.4, D + 7.73, SHADOW); }); k.at({ at: [0, G, 0] }, function () { k.bench(C - 9, D + 13.5, 60, { wood: "#1d1e20" }); k.bench(C + 9.4, D + 14, -60, { wood: "#1d1e20" }); });
    pole(k, C - 21, -20, G, 13, 1.7); pole(k, C + 25, -18, G, 13, 1.7); k.group(function () { k.lathe([[0.42, G], [0.42, G + 0.2], [0.3, G + 0.3], [0.3, G + 1.6], [0.4, G + 1.65], [0.36, G + 1.95], [0.12, G + 2.2], [0, G + 2.25]], C + 15, -5.4, M.paint("#c9a21f", { rough: 0.5 }), { n: 8 }); k.rod([C + 14.5, G + 1.2, -5.4], [C + 15.5, G + 1.2, -5.4], 0.15, M.paint("#c9a21f", { rough: 0.5 }), { n: 5 }); });
    [[C - 1.6, -30, 175], [C + 1.2, -31, 185], [C + 7.2, D + 13.6, -80], [C - 2, -3, 20]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], y: p[1] < -12 ? G : 0 }); });
    [[-10, 36, 40, 3.0], [70, 44, 50, 3.2], [150, 36, 44, 2.6]].forEach(function (p) { k.light(p[0], p[1], p[2], "#efe6dc", p[3], { r: 4 }); });
  });
  // ====================================================================================================================
  // The guest house with seven gables, 1985: a row of sharp brick gables like little houses joined together, orange-tan brick with pale
  // stone stripes and white-edged roofs. The fifth stands forward on two brick piers, over an open porch, with a half-round window above it.
  // The guest house itself, in its own frame: six gables, the wing with the porch under it, and what grows at the foot of its walls
  function gabledHall(k) {
    var G = 1.8, BK = -113, EV = 20, LK = -74, WF = -50, U0 = 110, U1 = 139, C = 124.5;
    var BR = M.brick("#b6936a", { h: 0.27, long: 3, mortar: 0.45, vary: 0.40 }), B2 = M.brick("#aa845c", { h: 0.27, long: 3, mortar: 0.45, vary: 0.8 }), LI = M.stone("#b5a994", { h: 1, long: 3.4, relief: 0.08 }), LP = M.paint("#b5a994", { rough: 0.92, grime: 0.55 }), BZ = M.paint("#2a1e1b", { rough: 0.5 }), SH = M.shingle("#7c6356", { h: 0.55, vary: 0.45 }), CAP = M.shingle("#4a3a33", { h: 0.8, vary: 0.4 }), EDGE = M.paint("#dedbd2", { rough: 0.6, grime: 0.35 }), DRY = M.stone("#8f866f", { h: 0.42, long: 4.2, relief: 0.95 }), DCAP = M.stone("#a9a08a", { h: 1.6, long: 1.6, relief: 0.35 }), BARKM = M.paint("#33251c", { rough: 1, grime: 0.9 }), CURB = M.paint("#a39e92", { rough: 0.9, grime: 0.5 }), YEL = M.paint("#c29a32", { rough: 0.8, grime: 0.7 }), BLU = M.paint("#2f63a8", { rough: 0.75, grime: 0.6 }), DARKC = M.paint("#3b3530", { rough: 0.9 }), LIME = [M.leaf("#7b8634"), M.leaf("#8d933e"), M.leaf("#5f6b2c")];
    function win(x, y, w, h, q) { var e = { u: x - w / 2, y: y, w: w, h: h, fw: 0.2, bar: 0.11, deep: 0.34, frame: BZ, across: w > 4 ? [0.52] : [], up: [] }, i; for (i in q) e[i] = q[i]; if (e.blind === undefined) e.blind = [1, 3, 3, 1, 2, 0][Math.floor(k.rnd() * 6)]; return e; }
    // the white edge of a roof has a strip of stone inside it, a stone triangle at the peak and a block at each foot
    function dress(u0, u1, y, rise, o) {
      var c = (u0 + u1) / 2, h = (u1 - u0) / 2, s = rise / h, z = o + 0.06, t = 1.35, v = 0.78, f = o + v + 0.02; k.group(function () {
        k.face([u0 - v, y - v * s - 0.36, f], [c, y + rise - 0.36, f], [c, y + rise + 0.46, f], [u0 - v, y - v * s + 0.46, f], EDGE, { cell: 24 }); k.face([c, y + rise - 0.36, f], [u1 + v, y - v * s - 0.36, f], [u1 + v, y - v * s + 0.46, f], [c, y + rise + 0.46, f], EDGE, { cell: 24 });
        k.face([u0, y - 0.2, z], [u0 + t * 0.9, y - 0.2, z], [c, y + rise - t * 1.25, z], [c, y + rise, z], LP, { cell: 24 }); k.face([u1 - t * 0.9, y - 0.2, z], [u1, y - 0.2, z], [c, y + rise, z], [c, y + rise - t * 1.25, z], LP, { cell: 24 });
        k.face([c - 2.9, y + rise - 2.9 * s, z + 0.02], [c + 2.9, y + rise - 2.9 * s, z + 0.02], [c, y + rise, z + 0.02], [c, y + rise, z + 0.02], LP); quad(k, u0, u0 + 1.7, y - 1.3, y + 0.5, z + 0.02, LP); quad(k, u1 - 1.7, u1, y - 1.3, y + 0.5, z + 0.02, LP);
      });
    }
    function pipe(u, o, y0, y1) { k.group(function () { k.box(u - 0.2, u + 0.2, y0, y1, o, o + 0.36, BZ, { cell: 30, skip: "top bottom" }); k.box(u - 0.42, u + 0.42, y1, y1 + 0.9, o, o + 0.6, BZ, {}); }); }

    // ---- five plain gables. hang: the upper floor stands a foot over the lower one
    [[8, 38, -70, 0, -165], [38, 70, -67.4, 0, -150], [70, 99, -72.4, 1, -140], [139, 165, -72.6, 1, -141], [165, 191, -75.4, 0, -158]].forEach(function (g, n) {
      var u0 = g[0], u1 = g[1], o = g[2], c = (u0 + u1) / 2, f = (u1 - u0) / 32, up = [], low = [], rise = (u1 - u0) / 2 * 0.94; [[-11.1, 3], [-6.9, 3], [0, 4.7], [6.9, 3], [11.1, 3]].forEach(function (e) { up.push(win(c + e[0] * f, G + 14.6, e[1], 4)); low.push(win(c + e[0] * f, G + 3.8, e[1], 3.75)); });
      if (g[3]) { wall(k, { u: [u0, u1], y: [G + 8.1, G + EV], o: o, m: BR, windows: up }, 0.42, "guest"); wall(k, { u: [u0, u1], y: [0, G + 8.1], o: o - 1.1, m: BR, windows: low }, 0.34, "guest"); k.group(function () { k.face([u0, G + 8.1, o - 1.1], [u1, G + 8.1, o - 1.1], [u1, G + 8.1, o], [u0, G + 8.1, o], DARKC); quad(k, u0, u1, G + 8.1, G + 8.36, o + 0.05, EDGE); }); }
      else wall(k, { u: [u0, u1], y: [0, G + EV], o: o, m: BR, windows: up.concat(low) }, 0.38, "guest");
      k.group(function () {
        k.box(u0, u1, G + 13.9, G + 14.58, o, o + 0.1, LI, { cell: 16 }); if (!g[3]) k.box(u0, u1, G + 7.62, G + 8.42, o, o + 0.1, LI, { cell: 16 }); low.forEach(function (e) { k.box(e.u - 0.15, e.u + e.w + 0.15, G + 3.25, G + 3.8, o - g[3] * 1.1, o - g[3] * 1.1 + 0.16, LP, { cell: 40 }); });
        var y = G + EV + rise * 0.42; k.box(c - 1.75, c + 1.75, y - 0.15, y + 3.15, o, o + 0.08, BZ, { cell: 40 }); quad(k, c - 1.6, c + 1.6, y, y + 3, o + 0.1, SHADOW); for (var i = 0; i < 7; i++) k.face([c - 1.6, y + 0.08 + i * 0.43, o + 0.22], [c + 1.6, y + 0.08 + i * 0.43, o + 0.22], [c + 1.6, y + 0.34 + i * 0.43, o + 0.11], [c - 1.6, y + 0.34 + i * 0.43, o + 0.11], M.paint("#4a3c36", { rough: 0.6 }));
      });
      pitched(k, { u: [u0, u1], o: [g[4], o], y: G + EV, rise: rise, over: 0.75, thick: 0.42, m: SH, cell: 14, cap: CAP, trim: EDGE, gable: BR, gcell: 9, ridge: "o" }); dress(u0, u1, G + EV, rise, o);
      stains(k, u0, u1, G + 8.5, G + EV - 0.2, o, streaks(9, 0.20));
    });
    [[37.6, -70], [70.4, -72.4], [98.8, LK], [165.3, -75.4]].forEach(function (p) { pipe(p[0], p[1], G, G + 18.4); });

    // where one gable stands a few feet before its neighbor its side shows. [along, back, front, which way it looks]
    [[38, -70, -67.4, -1], [70, -73.5, -67.4, 1], [99, LK, -72.4, 1], [139, LK, -72.6, -1], [165, -75.4, -72.6, 1]].forEach(function (r) {
      function side(o0, o1, y0, y1, u, m, cell) { if (r[3] < 0) k.face([u, y0, o0], [u, y0, o1], [u, y1, o1], [u, y1, o0], m, { cell: cell }); else k.face([u, y0, o1], [u, y0, o0], [u, y1, o0], [u, y1, o1], m, { cell: cell }); }
      side(r[1], r[2], 0, G + EV + 0.4, r[0], BR, 9); k.group(function () { side(r[1], r[2] + 0.1, G + 13.9, G + 14.58, r[0] + r[3] * 0.1, LI, 16); side(r[1], r[2] + 0.1, G + 7.62, G + 8.42, r[0] + r[3] * 0.1, LI, 16); });
    });

    // ---- what stands on the roofs: a metal vent box by the tall ridge, a low brick chimney, white vent pipes
    k.group(function () {
      [[17, -104, 28.4], [14.4, -139, 26], [80, -96, 29.3], [173, -98, 27.4]].forEach(function (p) { k.rod([p[0], G + p[2], p[1]], [p[0], G + p[2] + 2, p[1]], 0.17, WHITE, { n: 6 }); });
      k.box(111, 115, G + 32.5, G + 39.2, -106, -102, STEEL, { cell: 30, skip: "bottom" }); k.box(110.6, 115.4, G + 39.2, G + 39.9, -106.4, -101.6, STEEL, { cell: 30 }); [36.6, 37.4, 38.2].forEach(function (y) { quad(k, 111.4, 114.6, G + y, G + y + 0.4, -101.97, SHADOW); k.face([110.97, G + y, -105.6], [110.97, G + y, -102.4], [110.97, G + y + 0.4, -102.4], [110.97, G + y + 0.4, -105.6], SHADOW); });
      k.box(94.6, 100, G + 18, G + 30.4, -134.4, -130.4, BR, { cell: 30, skip: "bottom" }); k.box(94.3, 100.3, G + 30.4, G + 30.95, -134.7, -130.1, LP, { cell: 30 });
    });

    // ---- the link, and the tall gable behind it; the same wall runs on under the wing and holds the doors
    var DW = 7.6; wall(k, { u: [99, 139], y: [0, G + 20.5], o: LK, m: B2, holes: [{ u: C - DW / 2, y: G, w: DW, h: 7.9, deep: 0.7 }], windows: [win(104.6, G + 14.6, 2.7, 4, { lit: 0.9, hue: 0.3, blind: 1 }), win(104.6, G + 3.8, 2.7, 3.75, { lit: 0, blind: 3 }), win(133.4, G + 3.8, 2.4, 3.75, { lit: 0.8, hue: 0.4, blind: 0 })] }, 0.4);
    k.group(function () { k.box(99, 110, G + 13.9, G + 14.58, LK, LK + 0.1, LI, { cell: 16 }); k.box(99, 110, G + 7.62, G + 8.42, LK, LK + 0.1, LI, { cell: 16 }); [104.6, 133.4].forEach(function (u) { k.box(u - 1.5, u + 1.5, G + 3.25, G + 3.8, LK, LK + 0.16, LP, {}); }); });
    pitched(k, { u: [99, 139], o: [-172, LK], y: G + 20.5, rise: 20.6, over: 0.75, thick: 0.42, m: SH, cell: 14, cap: CAP, trim: EDGE, gable: B2, gcell: 9, ridge: "o" }); dress(99, 139, G + 20.5, 20.6, LK);

    // ---- the porch under the wing: open on three sides, two corner piers in front, lamps in its ceiling, black glass doors in the back wall
    k.fine(6, function () {
      [[U0, U0 + 3], [U1 - 3, U1]].forEach(function (p) { k.box(p[0], p[1], 0, G + 8.7, WF - 1.6, WF, B2, { all: true, skip: "top bottom", cell: 6 }); }); k.face([U0, G + 8.7, LK], [U1, G + 8.7, LK], [U1, G + 8.7, WF], [U0, G + 8.7, WF], M.paint("#8d8578", { rough: 0.9 }), { cell: 6 });
      doors(k, { u: [C - DW / 2, C + DW / 2], y: G + 0.05, h: 7.7, n: 2, o: LK - 0.5, frame: M.paint("#0f1011", { rough: 0.4 }), scene: "lobby", level: 1.5, deep: 7.4 });
      k.group(function () { [[-6.8, -56], [6.8, -56], [0, -62], [-6.8, -68], [6.8, -68]].forEach(function (p) { k.face([C + p[0] - 0.55, G + 8.66, p[1] - 0.55], [C + p[0] + 0.55, G + 8.66, p[1] - 0.55], [C + p[0] + 0.55, G + 8.66, p[1] + 0.55], [C + p[0] - 0.55, G + 8.66, p[1] + 0.55], M.light("#fff0d4", 5)); }); });
    });
    [[-6.8, -58], [6.8, -58], [0, -67]].forEach(function (p) { k.light(C + p[0], G + 8.1, p[1], "#ffe0b4", 0.62, { down: true, r: 0.8 }); }); k.halo(C, G + 6, -60, 7, "#ffdca8", 0.10); k.at({ at: [0, G, 0] }, function () { k.bench(C - 8.6, LK + 1.6, 0, { wood: "#191a1c", w: 5.4 }); k.bench(C + 8.2, LK + 1.6, 0, { wood: "#191a1c", w: 5.4 }); });

    // ---- the wing's front: two windows and two narrow ones, a stone bar, a half-round window under an arch of brick
    var up = [win(C - 2.75, G + 15.2, 4.1, 3.9, { lit: 1.0, hue: 0.42, blind: 3, across: [0.5] }), win(C + 2.75, G + 15.2, 4.1, 3.9, { lit: 0.85, hue: 0.42, blind: 1, across: [0.5] }), win(C - 8.6, G + 15.2, 2.4, 3.9, { lit: 0, blind: 1 }), win(C + 8.6, G + 15.2, 2.4, 3.9, { lit: 0, blind: 3 })], Y1 = G + 20, Y2 = G + 25.4, HW = 14.5, SL = 15 / 14.5;
    wall(k, { u: [U0, U1], y: [G + 8.7, Y1], o: WF, m: B2, cell: 9, windows: up }, 0.4); k.wall({ u: [C - 5.6, C + 5.6], y: [Y1, Y2], o: WF, m: B2, holes: [{ u: C - 4.7, y: Y1, w: 9.4, h: 4.7, deep: 0.5 }] }); arched(k, { u: C - 4.7, y: Y1, w: 9.4, h: 4.7, rise: 4.68, deep: 0.5, fw: 0.2, lit: 0.8, hue: 0.42, blind: 1, frame: BZ, up: [0.5], n: 14 }, WF, B2);
    var w2 = HW - (Y2 - G - 21.5) / SL; k.extrude([[U0, Y1], [C - 5.6, Y1], [C - 5.6, Y2], [C - w2, Y2], [U0, G + 21.5]], "o", WF - 0.8, WF, B2, { caps: "front", open: true, cell: 9 }); k.extrude([[C + 5.6, Y1], [U1, Y1], [U1, G + 21.5], [C + w2, Y2], [C + 5.6, Y2]], "o", WF - 0.8, WF, B2, { caps: "front", open: true, cell: 9 }); k.extrude([[C - w2, Y2], [C + w2, Y2], [C, G + 36.5]], "o", WF - 0.8, WF, B2, { caps: "front", open: true, cell: 9 });
    k.group(function () {
      var a = k.bow(C - 5.6, C + 5.6, Y1, 5.6, 16), b = k.bow(C - 4.7, C + 4.7, Y1, 4.7, 16), m = M.brick("#8d5a42", { h: 0.7, long: 2, mortar: 0.6, vary: 0.8 }); for (var i = 0; i < 16; i++) k.face([b[i][0], b[i][1], WF + 0.08], [b[i + 1][0], b[i + 1][1], WF + 0.08], [a[i + 1][0], a[i + 1][1], WF + 0.08], [a[i][0], a[i][1], WF + 0.08], m, { uv: [[i * 0.95, 0], [i * 0.95 + 0.95, 0], [i * 0.95 + 0.95, 0.9], [i * 0.95, 0.9]] });
      k.box(C - 5.7, C + 5.7, Y1 - 0.75, Y1 - 0.02, WF, WF + 0.18, LI, { cell: 14 }); k.box(U0, U1, G + 14.5, G + 15.18, WF, WF + 0.1, LI, { cell: 14 }); k.box(U0, U1, G + 8.7, G + 9.4, WF, WF + 0.12, LI, { cell: 9 });
    });
    pitched(k, { u: [U0, U1], o: [-96, WF], y: G + 21.5, rise: 15, over: 0.8, thick: 0.42, m: SH, cell: 14, cap: CAP, trim: EDGE, ridge: "o" }); dress(U0, U1, G + 21.5, 15, WF); stains(k, U0, U1, G + 9.5, G + 21, WF, streaks(10, 0.22));
    // its left side: two windows close together, a stone band under them, gutter and rain pipe
    k.at({ at: [U0, 0, WF], turn: -90 }, function () {
      var L = LK - WF; wall(k, { u: [L, 0], y: [G + 8.7, G + 21.5], o: 0, m: B2, cell: 9, windows: [win(-13.4, G + 15.2, 3, 3.9, { lit: 0.9, hue: 0.25, blind: 3 }), win(-9.6, G + 15.2, 3, 3.9, { lit: 0.8, hue: 0.25, blind: 1 })] }); k.group(function () { k.box(L, 0, G + 14.5, G + 15.18, 0, 0.1, LI, { cell: 14 }); quad(k, L, 0, G + 8.7, G + 8.95, 0.05, EDGE); k.box(L, 0.4, G + 20.7, G + 21.15, 0.4, 0.95, BZ, { cell: 14 }); k.box(-0.9, -0.5, G, G + 20.7, 0.02, 0.4, BZ, { skip: "top bottom", cell: 20 }); });
    });
    k.face([U1, G + 8.7, WF], [U1, G + 8.7, LK], [U1, G + 21.5, LK], [U1, G + 21.5, WF], B2);

    // ---- the main roof across the back, the left end, a brick chimney with two caps, a silver flue
    pitched(k, { u: [22, 180], o: [-128, -92], y: G + EV, rise: 12.8, over: 0.6, thick: 0.4, m: SH, cell: 14, cap: CAP, trim: BZ, ridge: "u" });
    k.at({ at: [8, 0, -70], turn: -90 }, function () { var L = -95, w = [], ON = { 1: [0.34, 0.8, 0], 5: [0.62, 0.34, 3], 8: [0.42, 0.22, 1], 11: [0.5, 0.42, 3], 15: [0.8, 0.3, 1], 20: [0.3, 0.85, 0] }; [-91, -86.8, -75, -63.4, -59.3, -47.6, -35, -23.5, -19.4, -8, -3.9].forEach(function (x, i) { var e = i === 2 || i === 5 || i === 6 ? 4.7 : 3; [0, 1].forEach(function (f) { var q = ON[i + f * 11] || [0, 0, [1, 3, 0, 3, 1, 0, 2][(i * 3 + f * 2) % 7]]; w.push(win(x, G + (f ? 3.8 : 14.6), e, f ? 3.75 : 4, { lit: q[0], hue: q[1], blind: q[2], life: "" })); }); }); wall(k, { u: [L, 0], y: [0, G + EV], o: 0, m: BR, windows: w }, 0.3, "guest"); k.group(function () { k.box(L, 0, G + 13.9, G + 14.58, 0, 0.1, LI, { cell: 16 }); k.box(L, 0, G + 7.62, G + 8.42, 0, 0.1, LI, { cell: 16 }); k.box(L, 0.4, G + EV - 0.75, G + EV - 0.3, 0.3, 0.8, BZ, { cell: 20 }); }); [-54, -13.6].forEach(function (x) { pipe(x, 0, G, G + EV - 0.8); }); stains(k, L, 0, G + 8.5, G + EV - 0.2, 0, streaks(14, 0.2)); });
    k.fine(40, function () { [[38, 8, -165], [70, 38, -150], [99, 70, -140], [139, 99, -172], [165, 139, -141], [191, 165, -158]].forEach(function (g) { k.face([g[0], 0, g[2]], [g[1], 0, g[2]], [g[1], G + EV, g[2]], [g[0], G + EV, g[2]], BR); }); k.face([191, 0, -75.4], [191, 0, -158], [191, G + EV, -158], [191, G + EV, -75.4], BR); });
    k.chimney(98, -132, G + 30, G + 38.4, { w: 3.4, m: BR }); k.group(function () { [-0.8, 0.8].forEach(function (x) { k.box(98 + x - 0.5, 98 + x + 0.5, G + 38.6, G + 39.7, -92.5, -91.5, LP, { all: true }); }); k.lathe([[0.8, G + 30], [0.8, G + 37.6], [1.25, G + 37.7], [1.25, G + 38.7], [0, G + 39]], 107, -122, STEEL, { n: 8 }); [[56, -88], [61, -90], [152, -90]].forEach(function (p) { k.rod([p[0], G + 28, p[1]], [p[0], G + 35.2, p[1]], 0.2, EDGE, { n: 5 }); }); });

    var PW = poured(k, 5, "#8b7a68"); pour(k, PW, 9, 119, 131, -50, -44, G + 0.05); pour(k, PW, 9, 109.4, 139.6, -74, -50, G + 0.05);
    // ---- planting: bark at the foot of the walls, purple and yellow-green bushes, junipers, tall tan grasses at the walk and by the street
    k.fine(18, function () { [[8, 38, -70], [38, 70, -67.4], [70, 99, -72.4], [99, 109, -74], [140, 165, -72.6], [165, 191, -75.4]].forEach(function (g) { flat(k, g[0], g[1], g[2] - 1, g[2] + 6.4, G + 0.05, BARKM, 18); }); flat(k, 110, 118.4, -48.6, -43.4, G + 0.06, BARKM, 14); flat(k, 131.6, 141, -48.6, -43.4, G + 0.06, BARKM, 14); });
    [[11, -66.6, 1.9, 2.4, LEAF], [17.5, -66.4, 1.9, 3.4, PLUM], [22.4, -66.2, 1.8, 3.0, PLUM], [27.6, -66.4, 2, 2.4, LIME], [33, -66, 2, 3.2, PLUM], [41, -63.6, 1.9, 2.2, LEAF], [45.6, -63.2, 2, 2, LIME], [50.4, -63.6, 1.9, 3, PLUM], [56, -63.8, 1.9, 3.2, PLUM], [61, -63.4, 2.1, 2.1, LEAF], [66.4, -63.6, 1.8, 2.4, LIME], [73, -68.6, 1.7, 2, LEAF], [78, -68.8, 1.7, 2.1, LEAF], [84, -68.4, 1.9, 1.8, LIME], [90, -68.8, 1.8, 2.2, LEAF], [95.4, -69, 1.8, 2.4, PLUM], [102, -70.6, 1.8, 2, LEAF], [144, -68.8, 1.7, 2, LEAF], [151, -69, 1.8, 1.9, LIME], [158, -68.6, 1.8, 2.2, LEAF], [169, -71.4, 1.9, 2.5, PLUM], [176, -71.6, 1.9, 2, LEAF], [183, -71.4, 2, 2.4, LIME], [188.6, -71.8, 1.9, 2.6, LEAF]].forEach(function (b) { shrub(k, b[0], G, b[1], b[2], b[3], 0, b[4]); });
    [[111.4, -46.2], [113.8, -45.6], [116.2, -46.4], [133.4, -46], [136, -46.4], [138.8, -45.8]].forEach(function (b, i) { shrub(k, b[0], G, b[1], 1.6, 1.7, 0, i % 2 ? LIME : LEAF); }); [[116.6, -47.9], [118, -46.6], [132.4, -47.7], [133.6, -46.9]].forEach(function (p, i) { plume(k, p[0], G, p[1], i < 4 ? 4.8 : 5.3); });

    [[121.4, -56, 150], [127.6, -46, 170], [128.8, -46.6, 185]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], y: G }); });
  }
  // The guest house on its own ground: it stands at a slant behind a lawn, which a dry-laid wall of long tan stones holds up along the road; before it a small
  // court with cars, and at the right a strip of tall grass. u: 55 feet less than on the plan, o: 0 is the curb
  T.model("gabled-house", { w: 246, h: 44, d: 238, cell: 12 }, function (k) {
    var S = 12, C0 = 1.3, i; k.plot = false; function A(l) { return l.map(function (p) { return [p[0] - 55, p[1] - 15]; }); } function X(p) { return [p[0] - 55, p[1] - 15]; }
    var DRY = M.stone("#b3a88b", { h: 0.42, long: 4.2, relief: 0.95 }), DCAP = M.stone("#cdc4ae", { h: 1.6, long: 1.6, relief: 0.35 }), BARKM = M.paint("#33251c", { rough: 1, grime: 0.9 }), KERB = M.paint("#a7a297", { rough: 0.9, grime: 0.6 }), TURF = turf(8, 0.04), YEL = M.paint("#a98a3a", { rough: 0.8, grime: 0.7 }), EDGE = M.paint("#cfccc2", { rough: 0.6, grime: 0.4 }), LIME = [M.leaf("#7b8634"), M.leaf("#8d933e"), M.leaf("#5f6b2c")];
    k.at({ at: [187.3 - 55, 0, 7 - 15], turn: 58, scale: 0.85 }, function () { gabledHall(k); });

    // ---- the lie of the land: up a foot behind the wall, level with the house, down to the lot at the right and to the walk at the left
    var WALL = A(loop([[[137, 9.3], [160, 7.4], [196, 5.4], [238, 6.7], [272, 8]], [[272, 8], [282, 5.6], [289.4, -0.6], [293.6, -9.6], [295.6, -23], [296.6, -40]]], 4)), LINE = A([[56, 8.6], [100, 8.8]]).concat(WALL);
    function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
    function off(u, o) { var m = 1e9, i; for (i = 1; i < LINE.length; i++) { var a = LINE[i - 1], b = LINE[i], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * x + (o - a[1]) * y) / (x * x + y * y))); m = Math.min(m, Math.hypot(u - a[0] - x * t, o - a[1] - y * t)); } return m; }
    function wallTop(u, o) { return 2.05 * smooth((u - 78) / 8) * (1 - 0.62 * smooth((-o - 12) / 40)); }
    function H(u, o) { var d = off(u, o), t = wallTop(u, o), w = smooth((u - 55) / 40), b = 1.53 * smooth((u + 4) / 34) * smooth((o + 226) / 36), r = smooth((u - 196) / 30) * smooth((-o - 30) / 40); b = b * (1 - 0.8 * r); return Math.max(0.08, b + ((t > 0.1 ? t - 0.28 : 0.1) - b) * Math.exp(-d / 6) + 0.85 * w * d / 9 * Math.exp(1 - d / 9) * Math.max(0, Math.min(1, (36 - d) / 12)) * (1 - r)); }
    var COURT = A([[174, -66], [171, -54.7], [172, -40], [177, -30], [184, -20], [190.7, -12.8], [225.3, -17.1], [251, -20.6], [265.5, -43.4], [248.2, -114.8], [260.9, -116.7], [271, -152.3], [221, -156], [212, -138], [204, -118], [211, -108], [198, -88], [186, -82]]), STRIP = A([[248.2, -114.8], [265.5, -43.4], [276.2, -47.1], [260.9, -116.7]]), ISLE = A(loop([[[194, -88], [186.4, -80], [181.6, -66.9], [186.3, -56], [193, -52.4], [197, -58], [197.7, -66], [196, -78], [194, -88]]], 2));
    function court(u, o) { return C0 - 1.6 * smooth((-o - 100) / 40) * smooth((u - 158) / 26); }
    var GRASS = A([[56, 8.6], [100, 8.8]]).concat(WALL).concat(A([[299, -46], [276.2, -47.1], [265.5, -43.4], [251, -20.6], [225.3, -17.1], [190.7, -12.8], [184, -20], [177, -30], [172, -40], [171, -54.7], [174, -66], [150, -40], [118, -100], [208, -166], [221, -156], [271, -152.3], [265, -158], [252, -195], [246, -211], [56, -211]]));
    ground(k, GRASS, H, TURF, S); ground(k, GRASS, function (u, o) { return H(u, o) + 0.03; }, mottled(k, S), S); ground(k, COURT, court, slabs(k, S, "#625f58", 4), S, function (u, o) { return within(ISLE, u, o) && edgeway(ISLE, u, o) > 1; }); lawn(k, ISLE, TURF, S, C0 + 0.35, 0.5);
    ground(k, STRIP, function (u, o) { return Math.max(0.1, court(u, o) + 0.12 - 1.0 * smooth((edgeway(STRIP, u, o) > 0 ? (u - (193 + (o + 58) * 0.243)) / 11 : 0))); }, BARKM, S);
    ground(k, A([[56, 15], [56, 8.6], [100, 8.8]]).concat(A([[137, 9.3], [160, 7.4], [196, 5.4], [238, 6.7], [272, 8], [282, 5.6], [289.4, -0.6], [293.6, -9.6], [295.6, -23], [296.6, -40], [299, -46], [297.9, -38.8], [297, -22.4], [294.5, -6.8], [288.3, 2.1], [284, 15]])), 0.02, slabs(k, S / 2, "#615d56", 3, 12), S);
    // ---- the wall, its flat caps, and a strip of bark behind it with clumps of tall grass
    k.group(function () { for (i = 1; i < WALL.length; i++) { var a = WALL[i - 1], b = WALL[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 13 - 1e-6)), j; for (j = 0; j < n; j++) { var p = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n], q = [a[0] + (b[0] - a[0]) * (j + 1) / n, a[1] + (b[1] - a[1]) * (j + 1) / n], tp = Math.max(0.3, wallTop(p[0], p[1])), tq = Math.max(0.3, wallTop(q[0], q[1])), L = Math.hypot(q[0] - p[0], q[1] - p[1]), x = -(q[1] - p[1]) / L, z = (q[0] - p[0]) / L; function V(e, y, s) { return [e[0] + x * s, y, e[1] + z * s]; } k.face(V(p, 0, 0), V(q, 0, 0), V(q, tq - 0.3, 0), V(p, tp - 0.3, 0), DRY, { cell: 7 }); k.face(V(p, tp - 0.3, 0.2), V(q, tq - 0.3, 0.2), V(q, tq, 0.2), V(p, tp, 0.2), DCAP, { cell: 13 }); k.face(V(p, tp, 0.2), V(q, tq, 0.2), V(q, tq, -1.5), V(p, tp, -1.5), DCAP, { cell: 13 }); k.face(V(q, tq - 0.6, -1.5), V(p, tp - 0.6, -1.5), V(p, tp, -1.5), V(q, tq, -1.5), DCAP, { cell: 13 }); } } });
    (function () { var a = WALL.slice(1, -2), b = a.map(function (p, i) { var q = a[Math.min(a.length - 1, i + 1)], r = a[Math.max(0, i - 1)], L = Math.hypot(q[0] - r[0], q[1] - r[1]); return [p[0] + (q[1] - r[1]) / L * 5, p[1] - (q[0] - r[0]) / L * 5]; }); ground(k, a.concat(b.slice().reverse()), function (u, o) { return H(u, o) + 0.07; }, BARKM, S); })();
    [[139, 5.4], [143, 4.8], [147, 5], [158, 3.8], [162, 3.4], [166.5, 3.2], [183, 2], [187, 2.2], [206, 1.8], [210.4, 1.6], [214.6, 2], [231, 2.4], [235.6, 3], [252, 3.6], [256, 3.6], [260.4, 4.2], [274, 3.6], [280, 1.4]].forEach(function (p) { var q = X(p); plume(k, q[0], H(q[0], q[1]) - 0.05, q[1], 4.7 + k.rnd() * 1.0); });
    // ---- the strip between court and lot: tall grass in two rows, slim dark posts among it
    for (i = 0; i < 9; i++) { var t = (i + 0.7) / 9.4, c = X([248.2 + (265.5 - 248.2) * t + 3.6 + (i % 2) * 4.6, -114.8 + 71.4 * t - 0.6]); plume(k, c[0], 0.9, c[1], 4.6 + k.rnd() * 0.9); if (i % 2) k.rod([c[0] - 1.8, 0.4, c[1] + 3], [c[0] - 1.8, 4.6, c[1] + 3], 0.2, SHADOW, { n: 5 }); }
    function kerb(l, y0, y1, m, closed) { var q = A(l); k.group(function () { skirt(k, q, [[0.5, y0], [0.5, y1], [0, y1]], m, { closed: closed, cell: 24 }); }); }
    kerb([[251, -20.6], [225.3, -17.1], [190.7, -12.8], [184, -20], [177, -30], [172, -40], [171, -54.7], [174, -66]].reverse(), C0 - 0.1, C0 + 0.62, KERB); kerb([[265.5, -43.4], [248.2, -114.8]], C0 - 0.2, C0 + 0.45, KERB); (function () { var P = ISLE.slice(), a = 0, i; for (i = 0; i < P.length; i++) { var q = P[(i + 1) % P.length]; a += P[i][0] * q[1] - q[0] * P[i][1]; } if (a > 0) P.reverse(); k.group(function () { skirt(k, P.concat([P[0]]), [[0.5, C0 - 0.1], [0.5, C0 + 0.42], [0, C0 + 0.42]], YEL, { closed: true, cell: 24 }); }); })();
    k.group(function () { for (i = 0; i < 7; i++) { var a = X([190.4 + i * 9.6, -13.6 - i * 1.2]); k.at({ at: [a[0], C0 + 0.05, a[1] - 9.4], turn: -83 }, function () { flat(k, -9, 9, -0.17, 0.17, 0, YEL, 60); }); } for (i = 0; i < 6; i++) { var b = X([195.4 + i * 9.6, -9.8 - i * 1.2]), y = H(b[0], b[1]); k.box(b[0] - 0.14, b[0] + 0.14, y - 0.1, y + 1.7, b[1] - 0.1, b[1] + 0.1, M.boards("#6b5d4c", { up: true, wear: 0.9 }), { all: true }); k.box(b[0] - 0.72, b[0] + 0.72, y + 1.3, y + 3.1, b[1] - 0.05, b[1] + 0.12, EDGE, { all: true }); } });

    // ---- the wooden post with two flat heads, the dark slab by the drive with golden shrubs at its foot, young trees
    (function () { var p = X([203, -6.4]), y = H(p[0], p[1]); k.group(function () { k.rod([p[0], y - 0.2, p[1]], [p[0], y + 24, p[1]], 0.4, M.boards("#7b6a55", { up: true, wear: 0.9 }), { n: 7, r2: 0.28 }); [-1, 1].forEach(function (e) { k.box(p[0] + e * 1.5 - 1.1, p[0] + e * 1.5 + 1.1, y + 23.3, y + 23.8, p[1] - 0.8, p[1] + 0.8, IRON, { all: true }); k.face([p[0] + e * 1.6 - 0.8, y + 23.28, p[1] - 0.5], [p[0] + e * 1.6 + 0.8, y + 23.28, p[1] - 0.5], [p[0] + e * 1.6 + 0.8, y + 23.28, p[1] + 0.7], [p[0] + e * 1.6 - 0.8, y + 23.28, p[1] + 0.7], M.light("#eaf2fa", 6)); }); }); [-1, 1].forEach(function (e) { k.light(p[0] + e * 1.6, y + 22.8, p[1], "#e6eef8", 2.2, { down: true, r: 0.6 }); }); k.halo(p[0], y + 23.4, p[1] + 0.8, 2.4, "#eef4fc", 0.2); })();
    (function () { var p = X([253, -8]), y = H(p[0], p[1]); k.at({ at: [p[0], y - 0.1, p[1]], turn: 38 }, function () { k.group(function () { k.box(-1.5, 1.5, 0, 1.6, -0.6, 0.6, M.paint("#8d8a84", { rough: 0.7 }), { all: true }); k.box(-1.7, 1.7, 1.6, 8.3, -0.5, 0.5, M.paint("#2c2724", { rough: 0.45 }), { all: true }); }); [[-2.4, 1.2], [2.6, 1], [0.2, 2.2], [-3.4, -0.8], [3.7, -0.7]].forEach(function (c) { shrub(k, c[0], 0, c[1], 1.4, 1.2, 0, LIME); }); }); })();
    [[232, -9, 13, 3.6, PLUM], [262, -16, 14, 4, PLUM]].forEach(function (c) { var p = X(c), y = H(p[0], p[1]); small(k, p[0], y, p[1], c[2], c[3], c[4], 270); k.group(function () { k.lathe([[0.28, y], [0.28, y + 3.6]], p[0], p[1], WHITE, { n: 6 }); }); });
    [[221, -89, 0], [189, -70, 1]].forEach(function (c) { var p = X(c); if (c[2]) small(k, p[0], C0 + 0.5, p[1], 17, 5.2, LEAF, 260); else pole(k, p[0], p[1], C0, 13, 1.1, IRON); });
    // cars nose to the lawn, two more by the grass; people at the door; the light of the road's own lamps
    [[195.2, -23.6], [204.8, -24.8], [224, -27.2], [233.6, -28.4], [243.2, -29.6]].forEach(function (c, i) { var p = X(c); k.spot("car", p[0], p[1], { turn: i % 3 === 1 ? 97 : -83, y: C0, kind: ["sedan", "suv", "sedan", "suv", "sedan"][i] }); }); [[243.7, -96], [249.6, -66]].forEach(function (c) { var p = X(c); k.spot("car", p[0], p[1], { turn: 17, y: C0 }); });
    [[214, -58, 200], [216, -57, 190], [148, 12, 90], [262, 12, -90]].forEach(function (c) { var p = X(c); k.spot("person", p[0], p[1], { turn: c[2], y: c[1] > 0 ? 0 : C0 }); });
    [[30, 32, 46, 3], [130, 34, 52, 3.4], [226, 32, 46, 3]].forEach(function (p) { k.light(p[0], p[1], p[2], "#f2e6d8", p[3], { r: 4 }); });
  });
  // ====================================================================================================================
  // The lot in front of the arena: pale concrete, four rows of cars, a strip of bark with lamps and young trees down the middle, and at
  // the road an island planted with small blue spruces. u: 100 feet less than on the plan, o: 0 is the curb.
  T.model("arena-lot", { w: 330, h: 36, d: 612, cell: 15 }, function (k) {
    var S = 15, G = -0.32, i; k.plot = false; function A(l) { return l.map(function (p) { return [p[0] - 100, p[1] - 15]; }); } function X(p) { return [p[0] - 100, p[1] - 15]; }
    var KERB = M.paint("#a7a297", { rough: 0.9, grime: 0.6 }), CHIPS = M.paint("#3a2c21", { rough: 1, grime: 0.9 }), LINE = M.paint("#b9b7ae", { rough: 0.8, grime: 0.5 }), TURF = turf(5), BLUE = ["#5d7478", "#6f878a", "#4c6165"].map(function (c) { return M.paint(c, { rough: 1 }); }), GOLD = [M.leaf("#958c32"), M.leaf("#a6983e"), M.leaf("#7a762d")], WHITES = [M.leaf("#bdbcae", { kind: "small" }), M.leaf("#a9ad9c", { kind: "small" }), M.leaf("#7d8a62", { kind: "small" })];
    var PAVE = A([[284, 15], [288.3, 2.1], [294.5, -6.8], [297, -22.4], [297.9, -38.8], [299, -46], [276, -47], [261, -117], [271, -152], [265, -158], [252, -195], [228, -263], [195, -360], [150, -480], [112, -595], [266, -595], [308, -485], [292, -480], [353, -316], [361, -290], [366, -287], [372, -288], [383, -245], [396, -188], [408, -129], [413, -98], [416.5, -66], [411, -58], [405, -52], [404, -30], [405, 0], [408.5, 8], [415, 15]]);
    var ISLE = A(loop([[[319.2, -8.9], [321, -19], [326.4, -26.2], [338, -31], [351.1, -32.2], [362, -31.6], [369.5, -29.3], [375, -24.5], [376, -18.3], [376, -8], [373.2, 0.1], [367, 7.4], [358.7, 11.9], [349, 13.6], [340.3, 13.1], [331, 10.6], [325.4, 5], [320.6, -1.8], [319.2, -8.9]]], 2));
    var MID = A([[188, -595], [200, -595], [299.2, -288.1], [322.1, -215.9], [338.1, -152], [344.2, -100.7], [348.2, -78], [367.9, -67.6], [370.9, -59.3], [340.3, -55.1], [321.5, -55.2], [318.1, -64.7], [334, -75], [334.4, -113.2], [331.4, -125.5], [310.2, -211.7], [287.3, -283.8]]);
    ground(k, PAVE, G, slabs(k, S, "#605d56", 6), S, function (u, o) { return within(ISLE, u, o) && edgeway(ISLE, u, o) > 1; });
    function kerb(l, y, m) { k.group(function () { var i, a = 0, n = l.length, P = l; for (i = 0; i < n; i++) a += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1]; if (a > 0) P = l.slice().reverse(); P = P.concat([P[0]]); skirt(k, P, [[0.55, G], [0.5, y], [0, y]], m || KERB, { closed: true, cell: 26 }); }); }
    kerb(MID, 0.12); ground(k, MID, 0.16, CHIPS, S); kerb(ISLE, 0.12); lawn(k, ISLE, TURF, S, 0.14, 0.9); ground(k, ISLE, 0.16, mottled(k, S), S);

    // ---- the lines between the places, and the cars
    // a painted line is a film three feet wide with the paint down its middle: from far off it fades, where a strip of its own would break up into dashes
    var MARK = decal(k, 17, 3, 11, function (c, w, h, r) { var f = h / 3, i, y = h / 2; c.fillStyle = "rgba(192,190,180,0.78)"; c.fillRect(0, y - 0.18 * f, w, 0.36 * f); c.globalCompositeOperation = "destination-out"; for (i = 0; i < 90; i++) { c.fillStyle = "rgba(0,0,0," + 0.7 * r() + ")"; c.fillRect(r() * w, y - 0.2 * f + r() * 0.34 * f, (0.05 + 0.5 * r() * r()) * f, (0.03 + 0.08 * r()) * f); } c.globalCompositeOperation = "source-over"; });
    function row(a, b, turn, long, gap) { var L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / gap + 1e-6), i, p = X(a), x = (b[0] - a[0]) / L, z = (b[1] - a[1]) / L; k.group(function () { for (i = 0; i <= n; i++) k.at({ at: [p[0] + x * gap * i, G, p[1] + z * gap * i], turn: turn }, function () { film(k, MARK, [-long / 2, 0.045, 1.5], [long / 2, 0.045, 1.5], [long / 2, 0.045, -1.5], [-long / 2, 0.045, -1.5], 60); }); }); }
    row([340, -52], [282, -286], 17, 17, 9.1); row([370, -62], [304, -292], 17, 17, 9.1); row([402, -52], [351, -292], 12.5, 17, 9.1); row([269, -160], [231, -268], 19.5, 17, 9.1);
    // what the cars leave behind: dark bands where the wheels run, drips where the engines stand, black tar in the cracks, a mended square
    (function () {
      function blot(c, x, y, q, a, t) { var g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, "rgba(" + t + "," + a + ")"); g.addColorStop(0.6, "rgba(" + t + "," + a * 0.55 + ")"); g.addColorStop(1, "rgba(" + t + ",0)"); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
      function crack(c, x, y, gx, gy, n, r, w) { c.strokeStyle = "rgba(18,16,14,0.72)"; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); for (var i = 0; i < n; i++) { x += gx + (r() - 0.5) * 7; y += gy + (r() - 0.5) * 7; c.lineTo(x, y); } c.stroke(); }
      var LANE = decal(k, 24, 72, 6, function (c, w, h, r) { var i, f = w / 24, x; [4.2, 9.4, 14.8, 19.8].forEach(function (u) { for (i = 0; i < 9; i++) { x = (u + (r() - 0.5) * 2.6) * f; var q = (0.5 + 0.7 * r()) * f, g = c.createLinearGradient(x - q, 0, x + q, 0); g.addColorStop(0, "rgba(34,29,24,0)"); g.addColorStop(0.5, "rgba(34,29,24," + (0.03 + 0.05 * r()) + ")"); g.addColorStop(1, "rgba(34,29,24,0)"); c.fillStyle = g; c.fillRect(x - q, 0, q * 2, h); } }); for (i = 0; i < 26; i++) blot(c, w * (0.5 + (r() - 0.5) * 0.9), h * r(), (0.4 + 1.8 * r()) * f, 0.10 + 0.22 * r(), "26,22,19");
        c.fillStyle = "rgba(52,47,41,0.34)"; c.fillRect(w * 0.12, h * 0.28, w * 0.36, h * 0.11); c.fillStyle = "rgba(216,206,188,0.16)"; c.fillRect(w * 0.55, h * 0.62, w * 0.32, h * 0.15); crack(c, w * 0.1, h * 0.1, 7, 2, 18, r, 1.6); crack(c, w * 0.62, 0, -0.6, 9, 40, r, 1.8); crack(c, w * 0.95, h * 0.55, -7.5, 1, 18, r, 1.5); crack(c, w * 0.2, h * 0.5, 0.8, 9, 26, r, 1.2); });
      var STALL = decal(k, 18, 27.3, 6, function (c, w, h, r) { var i, j, f = w / 18; for (j = 0; j < 3; j++) { var y = (j + 0.5) * h / 3; for (i = 0; i < 7; i++) blot(c, w * (0.72 + 0.14 * (r() - 0.5)), y + (r() - 0.5) * 2.4 * f, (0.35 + 1.1 * r()) * f, 0.16 + 0.30 * r(), "20,17,15"); blot(c, w * (0.3 + 0.2 * r()), y, 2.6 * f, 0.10 + 0.08 * r(), "30,26,22"); } });
      function lay(t, p, turn, w, h, y) { var q = X(p); k.at({ at: [q[0], G, q[1]], turn: turn }, function () { film(k, t, [-w / 2, y, h / 2], [w / 2, y, h / 2], [w / 2, y, -h / 2], [-w / 2, y, -h / 2], 24); }); }
      [[297, -92, 17], [276, -161, 197], [254, -230, 17], [379, -92, 14], [361, -161, 194], [341, -230, 14], [318, -299, 197], [293, -367, 17]].forEach(function (q) { lay(LANE, q, q[2], 24, 72, 0.03); }); [[391, -23, 183, 24], [308.4, -24, 8, 19], [345, -45, 96, 20]].forEach(function (q) { lay(LANE, q, q[2], q[3], 70, 0.03); });
      [[334, -64], [326, -91], [318, -118], [310, -145], [302, -172], [294, -199]].forEach(function (q, i) { lay(STALL, q, i % 2 ? 197 : 17, 18, 27.3, 0.035); }); [[364, -74], [356, -101], [348, -128], [340, -155], [332, -182], [324, -209]].forEach(function (q, i) { lay(STALL, q, i % 2 ? 197 : 17, 18, 27.3, 0.035); }); [[399, -66], [393.5, -93], [387.5, -120], [381.5, -147], [375.5, -174], [369.5, -201]].forEach(function (q, i) { lay(STALL, q, i % 2 ? 192.5 : 12.5, 18, 27.3, 0.035); });
    })();
    var KINDS = ["sedan", "suv", "suv", "pickup", "hatch", "sedan", "suv"];
    function cars(l, turn) { l.forEach(function (p) { if (p[1] > -104) return; var q = X(p); k.at({ at: [0, G, 0] }, function () { auto(k, q[0] + k.between(-0.7, 0.7), q[1] + k.between(-0.3, 0.3), turn + k.between(-1.6, 1.6) + (k.rnd() < 0.3 ? 180 : 0), k.pick(KINDS), k.pick(PAINT)); }); }); }
    cars([[304.8, -200.4], [305.8, -190.1], [307.4, -181.2], [311.1, -156.4], [314.5, -139.1], [319, -121.2], [321.1, -112.4]], 17); cars([[307.6, -287], [310.6, -278.2], [313.5, -269.4], [325.7, -235.9], [327.7, -227.1], [334.9, -202.5], [338.6, -184.3], [340.6, -175.3], [349, -132.3]], 197);
    cars([[350.6, -290.2], [356.4, -277.6], [358.2, -268.8], [362.3, -259.9], [365.4, -244.6], [370.1, -227.6], [373.1, -218.8], [374.8, -209.9], [377.4, -201], [382.5, -185.1], [386, -167.6], [387.8, -158.7], [390.6, -143.3], [394.2, -125.6]], 12.5); cars([[234.7, -263.5], [238.1, -254.4], [252.4, -212.6], [257.1, -195.5], [262.5, -177.9], [265.2, -169]], 19.5);
    for (i = 0; i < 26; i++) { var f = i / 25, y = -304 - 280 * f; [[283 - 95 * f, 17], [296 - 95 * f, 197], [341 - 104 * f + (f > 0.64 ? 20 : 0), 200]].forEach(function (r, j) { if (k.rnd() < 0.40 - 0.18 * f) cars([[r[0] + (j ? 6 : -14), y]], r[1]); }); }

    // ---- the island: a white hem of flowers, blue spruces, golden shrubs, plumes of grass
    (function () { var c = X([348, -9.5]), B = A(loop([[[326, -9], [331, -20], [345, -25.4], [360, -24.6], [369, -16], [367, -4], [356, 5.4], [342, 6.6], [331, 1], [326, -9]]], 2)); ground(k, B, function (u, o) { return 0.55 + 1.5 * Math.min(1, edgeway(B, u, o) / 9); }, CHIPS, S);
      B.forEach(function (p, i) { if (p[1] < -26 && i % 2) return; k.leaves({ at: [p[0], 0.95, p[1]], r: [2.3, 0.34, 1.5], n: 34, size: 0.23, m: i % 5 === 2 ? [M.leaf("#8f9a55", { kind: "small" })] : WHITES, shell: 0.7, share: 4 }); });
      [[334, -12, 5.6, 2.6], [341, -17, 7.4, 3.1], [349, -11, 5.2, 2.9], [357, -16, 8.2, 3.3], [363, -8, 5, 2.6], [346, -2, 4, 2.4]].forEach(function (q) { var p = X(q); spruce(k, p[0], 1.6, p[1], q[2], q[3], BLUE); });
      [[330, -6, 2, 2], [338, -5, 2.4, 2.3], [345, -19, 2.4, 2.8], [353, -4, 2.5, 2.2], [359, -1, 2.2, 1.9], [365, -14, 2.2, 2.4]].forEach(function (q, i) { var p = X(q); shrub(k, p[0], 1.1, p[1], q[2], q[3], 0, i % 3 === 2 ? PLUM : GOLD); });
      [[329, -14, 5], [333, -19, 5.4], [337, -22, 5], [352, -22, 5.2], [331, -10, 4.6]].forEach(function (q) { var p = X(q); plume(k, p[0], 1.1, p[1], q[2]); }); })();

    // ---- lamps down the middle strip and along the walk, young trees between them
    [[333.6, -140, 2, 107], [312, -222, 2, 107], [283, -315, 2, 108], [249, -420, 2, 108], [214, -528, 2, 108]].forEach(function (q, i) { var p = X(q); lotlamp(k, p[0], p[1], 33, 2, q[3], i < 2 ? 6 : 5, 0.1); }); [[301, -51, 1, 95], [398, -176, 1, 285], [361, -318, 1, 285], [262, -146, 1, 110], [380, -38, 1, 330]].forEach(function (q) { var p = X(q); lotlamp(k, p[0], p[1], 31, 1, q[3], 5.5, G); });
    [[325, -190, 17, 4.6, 0], [340, -112, 16, 4.4, 1], [299, -266, 18, 4.8, 0], [270, -360, 18, 5, 1], [232, -472, 18, 5, 0]].forEach(function (q) { var p = X(q); small(k, p[0], 0.1, p[1], q[2], q[3], q[4] ? RUSTLEAF : LEAF, q[1] > -200 ? 260 : 150); });
    [[322, -61], [329, -59.6], [357, -63], [364, -62]].forEach(function (q, i) { var p = X(q); if (i % 2) shrub(k, p[0], 0.1, p[1], 1.8, 1.9, 0, GOLD); else plume(k, p[0], 0.1, p[1], 4.4); });
    [[322, -142, 200], [324, -143.6, 190], [361, -150, 95], [363, -152, 100], [374, -186, 92], [330, -48, 120], [398, -110, 95], [312, -100, 160], [292, -120, 75], [386, -90, 60], [343.4, -113, 100], [341.6, -121, 80], [343, -127, 120], [390, -128, 100], [391.4, -126, 110], [303, -26, 175], [306, -24.6, 180], [384, -14, 200], [386.4, -13, 190]].forEach(function (q) { var p = X(q); k.spot("person", p[0], p[1], { turn: q[2], y: G }); });
  });
  // ====================================================================================================================
  // The brick walk along the arena's west side, between its wall and the lot: two lawns with old shrubs and a round bed, tubs, lamps.
  // Drawn from the picture taken from the air. u: 255 feet less than on the plan, o: 285 feet more.
  T.model("arena-walk", { w: 130, h: 30, d: 400, cell: 20 }, function (k) {
    var S = 20, G = -0.3, i; k.plot = false; function A(l) { return l.map(function (p) { return [p[0] - 255, p[1] + 285]; }); } function X(p) { return [p[0] - 255, p[1] + 285]; }
    var KERB = M.paint("#8f8a80", { rough: 0.9, grime: 0.6 }), TURF = turf(12), CHIPS = M.paint("#33271e", { rough: 1, grime: 0.9 }), CREAM = [M.leaf("#8f9a78", { kind: "small" }), M.leaf("#a4a98c", { kind: "small" }), M.leaf("#6f7c55", { kind: "dense" })], TUB = M.paint("#2a2926", { rough: 0.6 }), BLK = M.paint("#1b1c1e", { rough: 0.5 });
    ground(k, A([[353, -316], [361, -290], [366, -287], [390, -295], [400, -302], [412, -322], [357, -413], [366, -500], [379, -664], [379, -684], [262, -684], [246, -650], [255, -604], [263, -603], [308, -485], [292, -480]]), G, M.pave("#7f675a", { kind: "brick" }), S);
    var BEDS = [[[300, -656.7], [311.7, -660], [318, -645], [343, -623], [338, -573], [294, -576.7], [296, -600], [300, -650]], [[293.3, -565], [336.7, -560], [336.7, -550], [328, -538], [305, -522.7], [298, -528], [291.7, -548]], [[345, -482], [353, -483], [351, -412], [373, -374], [362, -360], [352, -362], [340, -390], [330, -420], [327, -445], [333, -465]]].map(A);
    BEDS.forEach(function (l, j) { var a = 0, n = l.length, P = l; for (i = 0; i < n; i++) a += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1]; if (a > 0) P = l.slice().reverse(); P = P.concat([P[0]]); k.group(function () { skirt(k, P, [[1.3, G], [1.25, G + 0.5], [0, G + 0.5]], KERB, { closed: true, cell: 40 }); }); lawn(k, l, TURF, S, G + 0.44, 0.9); ground(k, l, G + 0.47, mottled(k, S), S); });
    (function () { var c = X([262, -621]), l = [], n = 12; for (i = 0; i < n; i++) l.push([c[0] + 11 * Math.sin(i / n * 6.2832), c[1] - 11 * Math.cos(i / n * 6.2832)]); ground(k, l, G + 0.5, CHIPS, S); [[-4, 3, 4, 6], [4, -2, 4.4, 7], [-2, -6, 3.6, 5.4], [5, 6, 3.2, 4.6]].forEach(function (q) { shrub(k, c[0] + q[0], 0, c[1] + q[1], q[2], q[3], 46, CREAM); }); })();
    // the shrubs, higher than a man, and two small trees against the wall
    [[309, -651, 6, 10], [315, -640, 7, 11], [308, -636, 5, 8], [301, -597, 5.4, 8.6], [309, -592, 6, 9.4], [303, -585, 5, 7.6], [332, -556, 4.4, 7], [343, -470, 4, 5], [341, -405, 4.4, 5.6], [352, -379, 4, 5]].forEach(function (q, i) { var p = X(q); shrub(k, p[0], 0.2, p[1], q[2], q[3], 74, i > 6 ? null : CREAM); });
    [[336, -607, 20, 6, 0], [331, -585, 17, 5, 1], [312, -546, 18, 5.4, 1], [338, -452, 18, 5, 0], [344, -424, 16, 4.6, 1]].forEach(function (q) { var p = X(q); small(k, p[0], 0.2, p[1], q[2], q[3], q[4] ? RUSTLEAF : LEAF, 170); });
    [[275, -597], [285, -589], [262, -602]].forEach(function (q) { var p = X(q); k.lathe([[2, G], [2.6, 2.4], [2.7, 2.9], [2.3, 2.9]], p[0], p[1], TUB, { n: 9 }); k.leaves({ at: [p[0], 5, p[1]], r: [2.9, 2.6, 2.9], n: 50, size: 1, m: LEAF, shell: 0.4, share: 3.4 }); });
    [[289, -631], [288, -529], [301, -470], [322, -398], [357, -331], [282, -668]].forEach(function (q) { var p = X(q); pole(k, p[0], p[1], G, 19, 3.6, BLK); k.halo(p[0], G + 18.7, p[1] + 0.5, 3.0, "#fff2dc", 0.24); });
    [[371, -300, 160], [374, -301.6, 165], [352, -346, 200], [338, -371, 185], [341, -372, 190], [320, -430, 175], [313, -497, 195], [316, -498, 190], [287, -560, 180]].forEach(function (q) { var p = X(q); k.spot("person", p[0], p[1], { turn: q[2], y: G }); });
  });
  // ====================================================================================================================
  // The far end of the lot and the ground round it. Behind the last lamps the rows bend left and run out in a tip beside the practice hall; grass and
  // fallen leaves lie under the trees on both sides and climb to the road behind. Loose ground is not drawn that far behind the camera, so it is built here.
  // Outlines from the town map. u: 130 feet more than on the plan, o: 225 feet more.
  T.model("arena-lot-end", { w: 570, h: 36, d: 775, cell: 40 }, function (k) {
    var S = 15, G = -0.32, i, j; k.plot = false; function A(l) { return l.map(function (p) { return [p[0] + 130, p[1] + 225]; }); } function X(p) { return [p[0] + 130, p[1] + 225]; }
    function rise(u, o) { var t = Math.max(0, -535 - o) / 240; return 0.02 + 6.7 * t * (0.35 + 0.65 * Math.min(1, t * 2)); }
    ground(k, A([[-130, -400], [66, -400], [66, -209], [247, -209], [228, -263], [195, -360], [150, -480], [112, -595], [108, -611], [80, -664], [42, -716], [50, -727], [38, -737], [73, -806], [139, -796], [187, -732], [263, -603], [255, -604], [246, -650], [262, -684], [379, -684], [377, -640], [440, -640], [440, -1000], [-130, -1000]]), rise, turf(21, 0.16), 40);
    ground(k, A([[112, -595], [108, -611], [80, -664], [42, -716], [50, -727], [38, -737], [73, -806], [139, -796], [187, -732], [263, -603], [266, -595]]), G, slabs(k, S, "#605d56", 3), S);
    ground(k, A([[188, -595], [171, -633], [106, -737], [88, -772], [95, -770], [117, -736], [183, -632], [200, -595]]), 0.1, M.paint("#3a2c21", { rough: 1, grime: 0.9 }), S);
    // curbs wherever the grass stands higher than the pavement
    (function () { var KERB = M.paint("#8f8b81", { rough: 0.9, grime: 0.7 }), l = A([[252, -195], [228, -263], [195, -360], [150, -480], [112, -595], [108, -611], [80, -664], [42, -716], [50, -727], [38, -737], [73, -806], [139, -796], [187, -732], [263, -603], [255, -604], [246, -650], [262, -684], [379, -684], [377, -640]]); for (i = 1; i < l.length; i++) { var p = l[i - 1], q = l[i]; k.face([p[0], G - 0.1, p[1]], [q[0], G - 0.1, q[1]], [q[0], rise(q[0], q[1]) + 0.03, q[1]], [p[0], rise(p[0], p[1]) + 0.03, p[1]], KERB, { cell: 60 }); } })();
    [[173, -634, 2, 115], [112, -736, 2, 122]].forEach(function (q) { var p = X(q); lotlamp(k, p[0], p[1], 33, 2, q[3], 5, 0.1); });
    [[193, -596, 17, 4.8, 1], [146, -683, 16, 4.6, 0]].forEach(function (q) { var p = X(q); small(k, p[0], 0.1, p[1], q[2], q[3], q[4] ? RUSTLEAF : LEAF, 120); });
    // a few cars still stand this far out: a row against either side of the strip, one along each edge. t: how far along the bend, s: feet to the right of the strip
    var KINDS = ["sedan", "suv", "hatch", "pickup", "suv"]; [-57, -17, 17, 47].forEach(function (s, r) { for (i = 0; i < 13; i++) { var t = (i + 0.5) / 13; if (k.rnd() > 0.24 - 0.12 * t) { k.rnd(); continue; } var p = X([177 - 66 * t + 0.851 * s, -631 - 107 * t - 0.525 * s]); k.at({ at: [0, G, 0] }, function () { auto(k, p[0], p[1], 31.7 + (k.rnd() < 0.3 ? 180 : 0), k.pick(KINDS), k.pick(PAINT)); }); } });
  });
  // ====================================================================================================================
  // The practice hall that stands off the arena's far corner and closes the end of the lot. Only its outline is known, from the map and from the air: a plain
  // box with a white roof. It is built as the plainest neighbor of the arena, to be seen small, between trees.
  T.model("arena-practice-hall", { w: 134, h: 34, d: 108, cell: 14 }, function (k) {
    var BAND = M.paint("#6f5d57", { rough: 0.6, grime: 0.4 }), TAN = M.stone("#a3957f", { h: 2.6, long: 4, relief: 0.08 }), DARK = M.paint("#1d1b1e", { rough: 0.5, grime: 0.2 }), ROOF = M.paint("#cfccc3", { rough: 0.9, grime: 0.55 }), i; k.plot = false; k.lit = 0.35;
    k.box(0, 134, 0, 4, -108, 0, TAN, { all: true, skip: "top bottom", cell: 16 }); k.box(0, 134, 24, 33, -108, 0, BAND, { all: true, skip: "top bottom", cell: 16 }); k.box(-0.8, 134.8, 33, 34, -108.8, 0.8, DARK, { all: true, skip: "bottom", cell: 40 }); flat(k, 0, 134, -108, 0, 34.02, ROOF, 60);
    [[0, 0, 134, 0.3], [90, 134, 108, 0.22], [-90, 0, 108, 0.1]].forEach(function (s) { k.at({ at: s[0] === 90 ? [134, 0, 0] : s[0] === -90 ? [0, 0, -108] : [0, 0, 0], turn: s[0] }, function () { var L = s[2]; k.face([0, 4, 0], [L, 4, 0], [L, 24, 0], [0, 24, 0], M.glaze("#1b191a", { bay: 6.7, floor: 10, lit: s[3] }), { uv: [[0, 0], [L, 0], [L, 20], [0, 20]], cell: 16 }); k.group(function () { for (var u = 0; u <= L + 0.1; u += L / Math.round(L / 13.4)) k.box(u - 0.35, u + 0.35, 4, 24, -0.1, 0.5, DARK, { skip: "top bottom", cell: 30 }); quad(k, 0, L, 13.6, 14.6, 0.3, DARK); }); }); });
    [[34, 40], [100, 40]].forEach(function (c) { k.light(c[0], 30, c[1], "#ffe6c8", 4, { r: 3 }); });
  });
  // ====================================================================================================================
  // The bus stop at the commuter lot, 2011: a small glass waiting room under a huge flat dark roof. At night it is a golden box at the edge
  // of the parking lot, with can lamps under the roof and a timber bench outside.
  T.model("campus-bus-stop", { w: 74, h: 30, d: 60, cell: 4 }, function (k) {
    var C = 38, A = C - 12, B = C + 12, F = -8.6, K = -23.6, R0 = C - 20, R1 = C + 20, RF = -1, RB = -31, CE = 12.45, LOT = 2.6;
    var STL = M.paint("#211c1d", { rough: 0.45, grime: 0.25 }), STL2 = M.paint("#2c2627", { rough: 0.42, grime: 0.25 }), ALU = M.metal("#c3c7ca", { rough: 0.35 }), CON = M.paint("#9d9281", { rough: 0.92, grime: 0.5 }), DECK = M.metal("#8f867a", { rib: 0.75, rough: 0.6, across: true }), ROOF = M.paint("#a79b86", { rough: 0.95, grime: 0.5 }), CMU = M.brick("#8d7857", { h: 0.66, long: 2, stack: false, mortar: 0.3, vary: 0.3 }), CEIL = M.paint("#e2d6b4", { rough: 0.9, grime: 0.1 }), TIM = M.boards("#85725a", { h: 0.9, wear: 0.9 }), BLK = M.brick("#7d6b5c", { h: 0.62, long: 2, mortar: 0.1, vary: 0.5 }), CREAM = M.paint("#cfc7ae", { rough: 0.5, grime: 0.3 }), ASPH = M.pave("#3d3c3b", { kind: "asphalt" }), CHIP = bark(k, "#5a4531"), CANL = M.light("#ffe9bf", 7);
    k.plot = [-2, 76, 0, 28];

    // ---- the roof: a flat black band with thin upright joints, a deep steel beam under it with square blocks at the corners and the thirds
    k.box(R0, R1, CE + 0.35, 14, RB, RF, STL, { all: true, skip: "top bottom", cell: 7 }); k.face([R0, 14, RF], [R1, 14, RF], [R1, 14, RB], [R0, 14, RB], ROOF, { cell: 14 }); k.group(function () { each(R0 + 5, R1 - 5, 7, function (u) { quad(k, u - 0.03, u + 0.03, CE + 0.35, 14, RF + 0.02, SHADOW); }); k.at({ at: [R0, 0, RB], turn: -90 }, function () { each(5, 25, 5, function (u) { quad(k, u - 0.03, u + 0.03, CE + 0.35, 14, 0.02, SHADOW); }); }); });
    k.face([R0 + 0.3, CE, RB + 0.3], [R1 - 0.3, CE, RB + 0.3], [R1 - 0.3, CE, RF - 0.3], [R0 + 0.3, CE, RF - 0.3], DECK, { cell: 4 });
    k.fine(6, function () {
      k.box(R0 + 0.45, R1 - 0.45, 11.3, CE + 0.35, RF - 0.95, RF - 0.45, STL2, { all: true, cell: 6 }); k.box(R0 + 0.45, R1 - 0.45, 11.3, CE + 0.35, RB + 0.45, RB + 0.95, STL2, { all: true, cell: 12 }); k.box(R0 + 0.45, R0 + 0.95, 11.3, CE + 0.35, RB + 0.95, RF - 0.95, STL2, { all: true, cell: 6 }); k.box(R1 - 0.95, R1 - 0.45, 11.3, CE + 0.35, RB + 0.95, RF - 0.95, STL2, { all: true, cell: 8 });
      [A + 0.4, C, B - 0.4].forEach(function (u) { k.box(u - 0.25, u + 0.25, 11.45, CE, RB + 0.95, RF - 0.95, STL2, { all: true, skip: "top front", cell: 7 }); }); [F - 0.3, K + 0.3].forEach(function (o) { k.box(R0 + 0.95, R1 - 0.95, 11.5, CE, o - 0.25, o + 0.25, STL2, { all: true, skip: "top left right", cell: 7 }); });
      k.group(function () { [R0 + 0.9, A + 0.4, C, B - 0.4, R1 - 0.9].forEach(function (u) { k.box(u - 0.42, u + 0.42, 11.2, CE + 0.35, RF - 0.5, RF - 0.1, STL2, { all: true }); }); [RF - 0.9, F - 0.3, K + 0.3, RB + 0.9].forEach(function (o) { k.box(R0 + 0.1, R0 + 0.5, 11.2, CE + 0.35, o - 0.42, o + 0.42, STL2, { all: true }); }); });
    });
    // can lamps: short black cylinders hanging from the ribbed ceiling
    var cans = [[R0 + 3.4, -5], [R0 + 9.6, -5], [R0 + 15.6, -5], [R1 - 15.6, -5], [R1 - 9.6, -5], [R1 - 3.4, -5], [R0 + 3.6, -13], [R0 + 3.6, -19.6], [R0 + 3.6, -27], [R1 - 3.6, -13], [R1 - 3.6, -19.6]]; k.group(function () { cans.forEach(function (p) { k.lathe([[0.32, 11.45], [0.34, 12.45]], p[0], p[1], IRON, { n: 8 }); k.lathe([[0, 11.5], [0.27, 11.5]], p[0], p[1], CANL, { n: 8 }); k.face([p[0] - 0.26, 11.47, p[1] - 0.26], [p[0] + 0.26, 11.47, p[1] - 0.26], [p[0] + 0.26, 11.47, p[1] + 0.26], [p[0] - 0.26, 11.47, p[1] + 0.26], CANL); }); });
    cans.forEach(function (p, i) { if (i < 9) k.light(p[0], 11, p[1], "#ffdc9c", 0.34, { down: true, r: 0.35 }); k.halo(p[0], 11.4, p[1] + 0.1, 0.8, "#ffe6b4", 0.22); });

    // ---- the room: pale floor, a bright warm ceiling, a free-standing wall of tan blocks with a wide black-framed hole in it, a slatted bench
    k.face([A, 0.15, F], [B, 0.15, F], [B, 0.15, K], [A, 0.15, K], CON, { cell: 3 }); k.face([A, 11.05, K], [B, 11.05, K], [B, 11.05, F], [A, 11.05, F], CEIL, { cell: 2.6 });
    k.fine(3, function () { k.wall({ u: [C - 6.4, C + 6.4], y: [0.15, 8.5], o: -18.4, m: CMU, holes: [{ u: C - 2.7, y: 2.9, w: 5.4, h: 3.7, deep: 0.6, m: STL }] }); k.box(C - 6.4, C + 6.4, 8.45, 8.5, -19, -18.4, CMU, { all: true, skip: "front bottom" }); k.face([C - 6.4, 0.15, -19], [C - 6.4, 0.15, -18.4], [C - 6.4, 8.5, -18.4], [C - 6.4, 8.5, -19], CMU); }); k.group(function () { [[-2.7, 2.7, 2.9, 3.1], [-2.7, 2.7, 6.4, 6.6], [-2.7, -2.5, 3.1, 6.4], [2.5, 2.7, 3.1, 6.4]].forEach(function (r) { quad(k, C + r[0], C + r[1], r[2], r[3], -18.36, STL); }); });
    k.bench(C - 0.6, -16.6, 0, { wood: "#8a6a42", w: 7.6 }); k.group(function () { k.box(A + 1.4, A + 3, 0.15, 3.2, -20.6, -19.2, IRON, { all: true }); quad(k, C + 3.5, C + 5.4, 4.2, 6.6, -18.34, M.paint("#d8d3c4", { rough: 0.7 })); quad(k, C + 3.7, C + 5.2, 4.4, 6.4, -18.32, M.paint("#8fa3a8", { rough: 0.7 })); [[-8, -12.4], [-3, -12.4], [3, -12.4], [8, -12.4], [-8, -20.6], [0, -20.6], [8, -20.6]].forEach(function (p) { k.face([C + p[0] - 0.5, 11.02, p[1] - 0.5], [C + p[0] + 0.5, 11.02, p[1] - 0.5], [C + p[0] + 0.5, 11.02, p[1] + 0.5], [C + p[0] - 0.5, 11.02, p[1] + 0.5], M.light("#fff0c0", 5)); }); });
    [[-7.4, -14], [0, -13], [7.4, -14], [0, -21.4]].forEach(function (p) { k.light(C + p[0], 9.2, p[1], "#ffd487", 0.5, { r: 0.8 }); }); k.halo(C, 7, F - 5, 11, "#ffd878", 0.10);

    // ---- posts and glass. gl: clear below, blue-green above the bar; y0: where the glass begins
    function post(u, o, w, y0) { k.box(u - w / 2, u + w / 2, y0 || 0, 11.5, o - 0.45, o + 0.45, STL, { all: true, skip: "top bottom", cell: 5 }); }
    post(A + 0.45, F, 0.9); post(C, F, 0.85); post(B - 0.45, F, 0.9); post(A + 0.45, K, 0.9); post(B - 0.45, K, 0.9); post(C, K, 0.7);
    function glass(u0, u1, y0, seed) { k.sign({ cut: true, u: u0, y: y0, w: u1 - u0, h: 11.1 - y0, o: 0, lift: 0.0, res: 9, halo: 0, cell: 30, color: "#41626a", draw: function (c, w, h) {
      var r = T.random(seed), f = h / (11.1 - y0), b = (11.1 - 7.75) * f, g = c.createLinearGradient(0, 0, 0, b), i; g.addColorStop(0, "rgba(40,98,112,0.44)"); g.addColorStop(1, "rgba(32,84,106,0.58)"); c.fillStyle = g; c.fillRect(0, 0, w, b); g = c.createLinearGradient(0, b, 0, h); g.addColorStop(0, "rgba(96,110,122,0.16)"); g.addColorStop(0.5, "rgba(46,54,58,0.16)"); g.addColorStop(1, "rgba(30,34,34,0.22)"); c.fillStyle = g; c.fillRect(0, b, w, h - b);
      for (i = 0; i < w / 26; i++) { c.fillStyle = "rgba(196,210,216," + (0.03 + 0.05 * r()) + ")"; c.beginPath(); var x = r() * w, s = 6 + 26 * r(); c.moveTo(x, 0); c.lineTo(x + s, 0); c.lineTo(x + s - 30, h); c.lineTo(x - 30, h); c.fill(); } } }); }
    function bars(us, y0, y1) { k.group(function () { us.forEach(function (u) { k.box(u - 0.09, u + 0.09, y0, 11.1, -0.16, 0.16, STL, { all: true, skip: "top bottom", cell: 30 }); }); [y0, 7.75, 11.02].concat(y1 || []).forEach(function (y) { k.box(us[0], us[us.length - 1], y - 0.09, y + 0.09, -0.18, 0.18, STL, { all: true, skip: "left right", cell: 30 }); }); }); }
    k.at({ at: [0, 0, F] }, function () {
      [[A + 0.9, C - 0.42, 1], [C + 0.42, B - 0.9, -1]].forEach(function (g, i) {
        var d0 = i ? g[1] - 3 : g[0], d1 = d0 + 3, a = i ? g[0] : d1, b = i ? d0 : g[1], n = i ? a + 1.5 : b - 1.5; k.box(a, b, 0, 1.3, -0.4, 0.35, CON, { all: true, skip: "bottom", cell: 3 }); glass(a, b, 1.3, 11 + i); k.at({ at: [0, 0, 0] }, function () { glass(d0, d1, 7.75 - 7.6, 21 + i); }); bars([a, n, b], 1.4); bars([d0, d1], 7.75);
        // a door in a bright aluminum frame, a bar across it at the waist
        k.group(function () { quad(k, d0 + 0.06, d0 + 0.5, 0.1, 7.6, 0.2, ALU); quad(k, d1 - 0.5, d1 - 0.06, 0.1, 7.6, 0.2, ALU); [[0.1, 0.95], [2.75, 3.2], [7.1, 7.6]].forEach(function (y) { quad(k, d0 + 0.5, d1 - 0.5, y[0], y[1], 0.2, ALU); }); var h = i ? d0 + 0.62 : d1 - 0.62; k.box(h - 0.06, h + 0.06, 2.6, 4.3, 0.25, 0.5, STEEL, { all: true }); });
      });
      k.group(function () { quad(k, C - 0.36, C + 0.36, 4.7, 5.9, 0.49, M.paint("#dedbd0", { rough: 0.7 })); quad(k, C + 0.7, C + 1.35, 4.4, 5.3, 0.24, M.paint("#dedbd0", { rough: 0.7 })); });
    });
    // the left side: four bays on a base that climbs in three steps toward the back, as the ground does
    [[A, -90, 1], [B, 90, 0]].forEach(function (s) { k.at({ at: s[2] ? [s[0], 0, K] : [s[0], 0, F], turn: s[1] }, function () { var L = 15, Y = s[2] ? [3.1, 2.3, 1.5, 1.3] : [1.3, 1.5, 2.3, 3.1]; [0.6, 4.2, 7.6, 11, 14.4].forEach(function (u, i, a) { if (i > 3) return; k.box(i ? u : 0, i === 3 ? L : a[i + 1], 0, Y[i], -0.4, 0.3, CON, { skip: "bottom", all: true, cell: 4 }); glass(u, a[i + 1], Y[i], 31 + i); bars([u, a[i + 1]], Y[i] + 0.1); }); }); });
    k.at({ at: [0, 0, K] }, function () { k.box(A, B, 0, 3.1, -0.4, 0.2, CON, { all: true, cell: 9 }); glass(A + 0.9, B - 0.9, 3.1, 41); bars([A + 0.9, A + 6, C - 0.3, C + 6, B - 0.9], 3.2); });

    // ---- outside: a timber on two black legs, a screen of amber dots, a black box for papers, a round lamp foot
    k.box(A + 5.4, A + 13.6, 1.35, 1.8, F + 0.95, F + 2.35, TIM, { all: true, cell: 2.5 }); k.group(function () { [A + 6.9, A + 12.2].forEach(function (u) { k.box(u - 0.3, u + 0.3, 0, 1.35, F + 1.05, F + 2.2, STL, { all: true }); }); k.box(A + 1.4, A + 5.6, 10.35, 11.25, -5.9, -5.2, IRON, { all: true }); [A + 2, A + 5].forEach(function (u) { k.rod([u, 11.2, -5.5], [u, 12.4, -5.5], 0.05, IRON, { n: 3 }); }); });
    k.sign({ u: A + 1.6, y: 10.45, w: 3.8, h: 0.7, o: -5.2, thick: 0.04, res: 34, halo: 0.1, back: "#0b0907", color: "#ff9d1e", power: 2.2, draw: function (c, w, h) { var r = T.random(5), x, y, l, p = 3; c.fillStyle = "#0b0907"; c.fillRect(0, 0, w, h); for (l = 0; l < 2; l++) for (x = 4; x < w - 5; x += p) { var gap = Math.floor(x / 15) % 6 === 4 + l || x > w * (l ? 0.8 : 0.93); for (y = 0; y < 3; y++) if (!gap && Math.floor(x / 3) % 5 !== 4 && r() < 0.72) { c.fillStyle = "#ffae35"; c.fillRect(x, 3 + l * h * 0.46 + y * p, 2, 2); } } } });
    k.group(function () { k.box(A - 5.6, A - 3.9, 0.1, 3, F + 0.6, F + 2, IRON, { all: true }); quad(k, A - 5.3, A - 4.2, 1.9, 2.7, F + 2.03, M.paint("#b7a878", { rough: 0.5 })); k.box(R1 + 2.2, R1 + 5.8, 0.5, 4.8, -20.2, -17.8, CREAM, { all: true, cell: 6 }); quad(k, R1 + 3.95, R1 + 4.02, 0.6, 4.7, -17.78, SHADOW); k.box(R1 + 2.4, R1 + 5.6, 0, 0.5, -20, -18, STL, { all: true }); k.rod([R1 + 9, 0, -16], [R1 + 9, 6.6, -16], 0.08, STEEL, { n: 4 }); k.box(R1 + 8.5, R1 + 9.5, 5.2, 6.8, -15.94, -15.86, M.paint("#2a5fa3", { rough: 0.5 }), { all: true }); });
    k.lathe([[1.35, 0], [1.35, 3], [1.2, 3.15], [0, 3.15]], 11, -11, CON, { n: 14 }); k.group(function () { k.rod([11, 3, -11], [11, 25, -11], 0.36, M.paint("#3f3831", { rough: 0.75 }), { n: 7, r2: 0.24 }); k.tube(k.curve([[11, 24.8, -11], [11, 26.6, -10.6], [11, 27.3, -8.6], [11, 27.3, -5.4]], 4), 0.17, M.paint("#3f3831", { rough: 0.75 }), { n: 5 }); k.box(10.4, 11.6, 27, 27.5, -5.8, -3.2, M.paint("#3f3831", { rough: 0.75 }), { all: true }); k.face([10.55, 26.98, -5.5], [11.45, 26.98, -5.5], [11.45, 26.98, -3.5], [10.55, 26.98, -3.5], M.light("#f2f6ff", 8)); }); k.light(11, 26.6, -4.4, "#e4ecfa", 2.0, { down: true, r: 0.6 }); k.halo(11, 26.9, -4.2, 3.4, "#eef3ff", 0.26);

    // ---- the ground: a concrete walk, wood chips and tan grass at the left, steps with black rails up to the lot, a low wall of brown blocks at the right
    var PC = poured(k, 5, "#7e776a"); pour(k, PC, 10, 0, 74, -7.8, 0, 0.05); pour(k, PC, 10, R0 - 0.5, A - 0.2, -23, -7.8, 0.06); pour(k, PC, 10, B + 0.2, 74, -21.4, -7.8, 0.05); k.group(function () { [[62, 70], [2.5, 8.5]].forEach(function (u) { flat(k, u[0], u[1], -2.4, -0.1, 0.09, M.paint("#6b2a26", { rough: 0.9, grime: 0.6 })); }); });
    k.fine(8, function () { k.extrude([[-7.8, 0], [-7.8, 0.3], [-22, 1.5], [-33, LOT + 0.25], [-33, 0]], "u", R0 - 0.75, R0 - 0.3, CON, {}); strew(k, CHIP, 5, [0, 0.06, -7.8], [R0 - 0.5, 0.06, -7.8], [R0 - 0.5, 1.2, -22], [0, 1.6, -24]); k.face([0, 1.6, -24], [R0 - 0.5, 1.2, -22], [R0 - 0.5, LOT, -33], [0, LOT, -33], GREEN); k.box(B + 1.6, 74, 0, LOT + 0.2, -22.4, -21.4, BLK, { skip: "right bottom", cell: 7 }); flat(k, B + 1.6, 74, -22.4, -21.2, LOT + 0.35, M.paint("#8f7f6e", { rough: 0.9, grime: 0.6 })); quad(k, B + 1.6, 74, LOT + 0.1, LOT + 0.35, -21.2, M.paint("#8f7f6e", { rough: 0.9, grime: 0.6 })); flat(k, B + 1.6, 74, -33, -22.4, LOT + 0.1, GREEN, 14); flat(k, A, B + 1.6, -33, K - 0.4, LOT, GREEN, 14); });
    k.steps({ u: [R0 + 0.4, A - 0.8], y: LOT, o: -27.6, out: 4.6, n: 5, m: CON }); pour(k, PC, 8, R0 - 0.4, A, -33, -27.6, LOT + 0.02); k.face([R0 + 0.4, 0, -27.8], [R0 + 0.4, 0, -23], [R0 + 0.4, LOT, -27.6], [R0 + 0.4, LOT, -27.8], CON); [R0 + 0.8, A - 1.2].forEach(function (u) { grab(k, [[u, 0.1, -22], [u, 0.1, -23], [u, LOT, -27.6], [u, LOT, -30]], 3, IRON, true); });
    k.fine(14, function () { flat(k, 0, 74, -60, -33.4, LOT - 0.1, ASPH, 10); k.box(0, 74, LOT - 0.3, LOT + 0.35, -33.5, -33, CON, { skip: "left right bottom" }); }); k.group(function () { for (var i = 0; i < 8; i++) flat(k, 3 + i * 9.4, 3.35 + i * 9.4, -53, -35, LOT - 0.05, M.paint("#b9b6ad", { rough: 0.9, grime: 0.8 }), 40); });
    [[3.6, -12.4], [6.2, -14.4], [8.4, -16.6], [3, -17.2], [6, -19.6], [10, -20], [13.6, -17.8], [13, -21.4]].forEach(function (p, i) { plume(k, p[0], (-7.8 - p[1]) * 0.08, p[1], 3.9 + (i % 3) * 0.6); }); shrub(k, 71, LOT, -25, 2.4, 3.6, 0, LEAF); shrub(k, 66.6, LOT, -25.8, 1.8, 2.4, 0, LIMEY()); small(k, 66.4, LOT, -30, 23, 6, LEAF, 340);
    function LIMEY() { return [M.leaf("#8b9a3c"), M.leaf("#6d7c33")]; }
    [[A + 9.4, F + 1.7, 0, "sit"], [A - 1.4, -5.4, 20], [C + 9, -4.6, -30], [C + 5, -15.6, 200]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], y: 0.1, pose: p[3] }); }); [[7.6, 180], [26.4, 0], [35.8, 180], [54.6, 0], [64, 180]].forEach(function (c) { k.spot("car", c[0], -44, { turn: c[1], y: LOT - 0.1 }); });
    [[8, 34, 44, 1.2], [70, 34, 44, 1.2]].forEach(function (p) { k.light(p[0], p[1], p[2], "#dfe3ee", p[3], { r: 4 }); });
  });
  // ====================================================================================================================
  // Parklawn, 1955: a plain, honest apartment dorm. A long orange-red box with a thick tan cornice, two pale strips of stone over its two
  // doors, white windows with an air conditioner hanging out of nearly every one.
  T.model("parklawn", { w: 205, h: 46, d: 78, cell: 11 }, function (k) {
    var G = 3, F = -27, X0 = 4, X1 = 201, D1 = 77.5, D2 = 127.5, FL = [9.8, 18.7, 27.6];
    var BR = M.brick("#a8633d", { h: 0.26, mortar: 0.42, vary: 0.42 }), ST = M.stone("#cbbfa6", { h: 2.9, long: 2, relief: 0.05 }), SP = M.paint("#cbbfa6", { rough: 0.9, grime: 0.5 }), SP2 = M.paint("#bdb198", { rough: 0.9, grime: 0.6 }), TAN = M.paint("#97897a", { rough: 0.9, grime: 0.6 }), DOOR = M.paint("#6f7578", { rough: 0.5, grime: 0.4 }), ACW = M.paint("#d6d4cc", { rough: 0.6, grime: 0.6 }), VENT = M.paint("#a3a5a2", { rough: 0.7, grime: 0.6 }), MEMB = M.paint("#8f8c84", { rough: 0.95, grime: 0.5 }), CON = M.paint("#a19c92", { rough: 0.92, grime: 0.5 }), MULCH = M.paint("#33251c", { rough: 1, grime: 0.9 }), GG = M.paint("#76867a", { rough: 0.55, grime: 0.4 }), LILY = ["#3f5423", "#50682c", "#647a36"].map(function (c) { return M.paint(c, { rough: 0.85 }); }), LIME = [M.leaf("#8b9a3c"), M.leaf("#a0a848"), M.leaf("#6d7c33")];
    k.plot = [0, 205, 0, 40];
    // An air conditioner, sticking out over the sill: a white box, dark slots in its face
    function ac(x, y) { k.box(x - 1.05, x + 1.05, y, y + 1.4, F - 0.2, F + 1.15, ACW, { cell: 30 }); quad(k, x - 0.92, x + 0.35, y + 0.14, y + 1.26, F + 1.17, GRILLE); for (var i = 0; i < 4; i++) quad(k, x - 0.92, x + 0.35, y + 0.28 + i * 0.27, y + 0.38 + i * 0.27, F + 1.185, ACW); }
    var rust = [];
    function wide(list, c, y, h, side, w) { w = w || 8.5; list.push({ u: c - w / 2, y: G + y, w: w, h: h, fw: 0.24, bar: 0.2, deep: 0.4, frame: WHITE, across: [0.5], up: [1 / 3, 2 / 3] }); k.group(function () { k.box(c - w / 2 - 0.3, c + w / 2 + 0.3, G + y - 0.42, G + y, F, F + 0.26, SP, { cell: 30 }); if (side) ac(c + side * (w / 3 + 0.1), G + y + 0.28); if (h > 3.5) { k.box(c - 0.55, c + 0.55, G + y - 1.45, G + y - 0.62, F, F + 0.16, VENT, { cell: 40 }); quad(k, c - 0.16, c + 0.16, G + y - 1.2, G + y - 0.88, F + 0.18, SHADOW); } }); if (h > 3.5) rust.push([c, G + y - 1.45]); }
    function slim(list, c, y, h, a) { list.push({ u: c - 1.45, y: G + y, w: 2.9, h: h, fw: 0.22, bar: 0.16, deep: 0.4, frame: WHITE, across: [0.5], up: [] }); k.group(function () { k.box(c - 1.75, c + 1.75, G + y - 0.42, G + y, F, F + 0.26, SP, { cell: 30 }); if (a) ac(c, G + y + 0.26); }); }
    function two(list, c, y, w, h, lit) { list.push({ u: c - w / 2, y: G + y, w: w, h: h, fw: 0.22, bar: 0.2, deep: 0.35, frame: WHITE, across: [0.5], up: [0.5], lit: lit || 0, hue: 0.75, blind: lit ? 1 : 3 }); k.group(function () { k.box(c - w / 2 - 0.3, c + w / 2 + 0.3, G + y - 0.38, G + y, F, F + 0.24, SP, { cell: 30 }); }); }
    function dark(list, c, y, w, h) { list.push({ u: c - w / 2, y: G + y, w: w, h: h, fw: 0.16, bar: 0.14, deep: 0.35, frame: STEEL, across: [], up: [1 / 3, 2 / 3], lit: 0, blind: 0 }); k.group(function () { k.box(c - w / 2 - 0.2, c + w / 2 + 0.2, G + y - 0.4, G + y, F, F + 0.22, SP, { cell: 30 }); }); }

    // ---- the brick: five columns, four, and five, three floors alike, and a lowest level half in the slope
    var A = [], B = [], C = [], i; FL.forEach(function (y, n) {
      [[11, 0], [25, 1], [41, 1], [53.4, 0], [66.4, 1]].forEach(function (c, j) { if (c[1]) wide(A, c[0], y, 4.2, (j + n) % 4 === 3 ? 0 : (j + n) % 2 ? -1 : 1); else slim(A, c[0], y - 0.1, 4, (j + n) % 3); });
      wide(B, 88.6, y, 4.2, n === 1 ? 1 : -1); slim(B, 98.7, y - 0.1, 4, n !== 2); slim(B, 107.6, y - 0.1, 4, n !== 1); wide(B, 116.6, y, 4.2, 1);
      [[138.6, 1], [151.6, 0], [164, 1], [180, 1], [194, 0]].forEach(function (c, j) { if (c[1]) wide(C, c[0], y, 4.2, j === 0 ? -1 : (j + n) % 2 ? 1 : -1); else slim(C, c[0], y - 0.1, 4, (j + n) % 2); });
    });
    wide(A, 67.4, 2.6, 3.4, 0, 6.2); two(B, 88.4, 2, 5.7, 3.8, 0.7); two(B, 100.3, 3.1, 5, 2.5); two(B, 107.6, 3.1, 4.6, 2.5, 0.55); two(B, 116.8, 2, 4.8, 3.7); dark(C, 137.4, 3.4, 6.6, 2.4); slim(C, 151.6, 2.8, 3.2, 0); wide(C, 164, 2.4, 3.4, -1, 7.4); dark(C, 180, 3, 6.4, 3);
    [A, B, C].forEach(function (list, n) { rooms(k, list, [0.42, 0.44, 0.42][n]); list.forEach(function (e) { if (e.lit || e.y < G + 5) return; e.lit = 0.07 + 0.05 * k.rnd(); e.hue = 0.6; e.blind = k.rnd() < 0.55 ? 2 : k.rnd() < 0.6 ? 3 : 1; }); });
    wall(k, { u: [X0, 74.9], y: [0, G + 35.4], o: F, m: BR, even: true, windows: A }); wall(k, { u: [80.1, 124.9], y: [0, G + 35.4], o: F, m: BR, even: true, windows: B }); wall(k, { u: [130.1, X1], y: [0, G + 35.4], o: F, m: BR, even: true, windows: C });
    // rust under the little vents, rain from the sills and the cornice
    [[X0, 74.9], [80.1, 124.9], [130.1, X1]].forEach(function (p) { stains(k, p[0], p[1], G, G + 35.3, F, function (c, w, h, r) { streaks(26, 0.28)(c, w, h, r); var f = w / (p[1] - p[0]); rust.forEach(function (e) { if (e[0] < p[0] || e[0] > p[1]) return; var x = (e[0] - p[0]) * f, y = h - (e[1] - G) * f; for (var i = 0; i < 4; i++) { var l = (1.2 + 3.4 * r()) * f, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, "rgba(74,34,16," + (0.25 + 0.3 * r()) + ")"); g.addColorStop(1, "rgba(74,34,16,0)"); c.fillStyle = g; c.fillRect(x + (r() - 0.5) * 0.9 * f, y, (0.08 + 0.2 * r()) * f, l); } }); }); });

    // ---- two strips of pale stone from the doors to the cornice: a sash on every landing, lit all night, blank raised panels between
    [[D1, -1], [D2, 1]].forEach(function (d) {
      var u = d[0], w = []; FL.forEach(function (y) { w.push({ u: u - 1.25, y: G + y + 0.2, w: 2.5, h: 3.7, fw: 0.18, bar: 0.14, deep: 0.5, frame: WHITE, across: [0.5], up: [], lit: 1.15, hue: 0.78, blind: 0 }); }); wall(k, { u: [u - 2.6, u + 2.6], y: [0, G + 35.4], o: F + 0.14, m: ST, cell: 6, even: true, holes: [{ u: u - 1.75, y: G, w: 3.5, h: 7.1, deep: 0.55 }], windows: w });
      k.group(function () {
        FL.forEach(function (y, i) { k.box(u - 1.5, u + 1.5, G + y - 0.18, G + y + 0.2, F + 0.14, F + 0.36, SP2, { cell: 30 }); k.box(u - 1.2, u + 1.2, G + y + 4.6, G + (i < 2 ? y + 8.2 : y + 7.2), F + 0.14, F + 0.24, SP2, { cell: 30 }); }); [-1, 1].forEach(function (e) { quad(k, u + e * 2.45 - 0.16, u + e * 2.45 + 0.16, G + 9, G + 35.4, F + 0.2, SP2); });
        [-1, 1].forEach(function (e) { k.box(u + e * 2.35 - 0.6, u + e * 2.35 + 0.6, G, G + 8.2, F + 0.14, F + 0.42, SP, { cell: 9 }); }); k.box(u - 2.95, u + 2.95, G + 7.1, G + 8.2, F + 0.14, F + 0.44, SP, { cell: 9 }); k.box(u - 3.2, u + 3.2, G + 8.2, G + 8.6, F, F + 0.8, SP2, { cell: 9 });
        quad(k, u - 1.75, u + 1.75, G, G + 7.1, F - 0.38, DOOR); [-1.75, 1.6].forEach(function (x) { quad(k, u + x, u + x + 0.15, G, G + 7.1, F - 0.34, SP2); }); quad(k, u - 1.75, u + 1.75, G + 6.95, G + 7.1, F - 0.34, SP2); quad(k, u + 0.55, u + 0.85, G + 3.8, G + 6.2, F - 0.33, M.light("#dfe9ee", 0.9)); k.box(u + 1.1, u + 1.3, G + 3, G + 3.5, F - 0.36, F - 0.2, STEEL, {}); quad(k, u - 0.55, u + 0.1, G + 4.1, G + 4.9, F - 0.33, WHITE);
        var x = u + d[1] * 3.5; k.box(x - 0.5, x + 0.5, G + 6.1, G + 7.3, F, F + 0.62, IRON, { all: true }); quad(k, x - 0.38, x + 0.38, G + 6.2, G + 7.0, F + 0.64, LAMP);
      });
      k.light(u + d[1] * 3.3, G + 6.2, F + 4.4, "#ffd8a0", 0.13, { r: 1.2 }); k.halo(u + d[1] * 3.5, G + 6.6, F + 0.9, 1.6, "#ffe0ac", 0.3); k.light(u, G + 8, F + 7, "#ffe2b8", 0.28, { down: true, r: 1 });
    });
    // what hangs on the wall between the doors: six vents, a meter, a red hood, a bell, a louver
    k.group(function () { for (i = 0; i < 6; i++) { k.box(92.1 + i * 0.86, 92.65 + i * 0.86, G + 2.9, G + 3.4, F, F + 0.3, WHITE, { cell: 40 }); quad(k, 92.22 + i * 0.86, 92.52 + i * 0.86, G + 3.0, G + 3.25, F + 0.32, SHADOW); } k.box(111.6, 112.5, G + 3.3, G + 4.8, F, F + 0.4, VENT, { cell: 40 }); k.rod([112, G + 0.2, F + 0.12], [112, G + 3.3, F + 0.12], 0.07, VENT, { n: 3 }); k.box(110, 111, G + 6.3, G + 7.3, F, F + 0.5, M.paint("#7a3a2e", { rough: 0.8 }), { cell: 40 }); k.box(113.4, 113.8, G + 6.8, G + 7.3, F, F + 0.25, M.paint("#b0261e", { rough: 0.5 }), { cell: 40 }); quad(k, 121.6, 122.9, G + 5.8, G + 7.6, F + 0.05, WHITE); for (i = 0; i < 4; i++) quad(k, 121.75, 122.75, G + 6 + i * 0.38, G + 6.2 + i * 0.38, F + 0.08, GRILLE); k.box(133.4, 134.5, G + 0.7, G + 2.3, F, F + 0.4, VENT, { cell: 40 }); });

    // ---- the cornice round three sides, thick and tan, a dark line on top; the roof; the ends
    var P = [[X0, -77], [X0, F], [X1, F], [X1, -77]], q = { cell: 15 }; k.group(function () { skirt(k, P, [[0, G + 35], [0.32, G + 35.3], [0.32, G + 36], [0.85, G + 36.7], [0.85, G + 37.3], [1.25, G + 37.7], [1.25, G + 38.2]], TAN, q); skirt(k, P, [[1.36, G + 38.2], [1.36, G + 38.55], [-2.4, G + 38.6]], IRON, q); }); deck(k, [[X0, F], [X1, F], [X1, -77], [X0, -77]], G + 38.5, MEMB);
    k.at({ at: [X0, 0, F], turn: -90 }, function () { wall(k, { u: [-50, 0], y: [0, G + 35.4], o: 0, m: BR, cell: 12, windows: FL.map(function (y, n) { return { u: -20.4, y: G + y - 0.1, w: 2.9, h: 4, fw: 0.22, bar: 0.16, deep: 0.4, frame: WHITE, sill: SP, across: [0.5], up: [], lit: [0.9, 0.08, 0.7][n], hue: [0.4, 0.6, 0.78][n], blind: [1, 2, 0][n] }; }) }); stains(k, -50, 0, G, G + 35.3, 0, streaks(26, 0.32)); k.group(function () { k.box(-26.2, -25.6, G - 2, G + 35, 0, 0.45, TAN, { cell: 30 }); }); });
    k.fine(40, function () { k.face([X1, 0, F], [X1, 0, -77], [X1, G + 35.4, -77], [X1, G + 35.4, F], BR); k.face([X1, 0, -77], [X0, 0, -77], [X0, G + 38, -77], [X1, G + 38, -77], BR); k.group(function () { [[50, 6, 3.4], [104, 9, 4.6], [150, 5, 3]].forEach(function (b) { k.box(b[0], b[0] + b[1], G + 38.5, G + 38.5 + b[2], -58, -52, VENT, { all: true }); }); }); });

    // ---- a grass slope; to each door a flight of concrete steps between low curbs that flare at the walk, black rails on both sides
    var S = 2.9, Z1 = -8.4, Z2 = -14; function slope(a, b) { var n = [0, 0.95, 0.3], c = Math.max(1, Math.round((b - a) / 13)); for (var i = 0; i < c; i++) { var x0 = a + (b - a) * i / c, x1 = a + (b - a) * (i + 1) / c; k.face([x0, 0.04, 0], [x1, 0.04, 0], [x1, 2.1, Z1], [x0, 2.1, Z1], GREEN, { cell: 12 }); k.face([x0, 2.1, Z1], [x1, 2.1, Z1], [x1, G, Z2 - 3], [x0, G, Z2 - 3], GREEN, { cell: 12 }); k.face([x0, G, Z2 - 3], [x1, G, Z2 - 3], [x1, G, F], [x0, G, F], GREEN, { cell: 14 }); } }
    slope(X0, D1 - S); slope(D1 + S, D2 - S); slope(D2 + S, X1);
    // the lawn falls to the ground at both ends
    k.fine(14, function () { [[0, X0], [205, X1]].forEach(function (e) { [[0.03, 0, 0.04], [Z1, Z1, 2.1], [Z2 - 3, Z2 - 3, G], [F, F, G], [-52, -52, G], [-78, -78, G]].forEach(function (p, i, l) { if (!i) return; var q = l[i - 1], A = [e[0], 0.02, p[1]], B = [e[0], 0.02, q[1]], C = [e[1], q[2], q[1]], D = [e[1], p[2], p[1]]; if (e[0]) k.face(B, A, D, C, GREEN); else k.face(A, B, C, D, GREEN); }); }); });
    var PW = poured(k, 5, "#8f8a80"); [D1, D2].forEach(function (u) {
      k.steps({ u: [u - S + 0.5, u + S - 0.5], y: G, o: Z1 + 0.2, out: 6, n: 5, m: CON }); pour(k, PW, 8, u - S - 0.6, u + S + 0.6, -2.4, 0, 0.06); pour(k, PW, 8, u - S + 0.5, u + S - 0.5, F, Z1 + 0.2, G + 0.03);
      [-1, 1].forEach(function (e) { var x = u + e * (S - 0.25); k.fine(8, function () { k.extrude([[-1.2, 0], [-1.2, 0.7], [Z1, G + 0.55], [F + 0.6, G + 0.4], [F + 0.6, G - 0.4], [Z1, 1.6]], "u", x - 0.28, x + 0.28, CON, {}); k.extrude([[x - 0.28, -1.2], [x + 0.28, -1.2], [x + 0.28 + e * 2.6, 0], [x - 0.28 + e * 2.6, 0]], "y", 0, 0.62, CON, {}); }); k.fine(60, function () { k.group(function () { var a = [x - e * 0.5, 0.1, -1.6], b = [x - e * 0.5, G, Z1], c = [x - e * 0.5, G, Z1 - 5]; [3, 0.6].forEach(function (h) { k.tube([a, b, c].map(function (p) { return [p[0], p[1] + h, p[2]]; }), 0.07, IRON, { n: 4 }); }); for (var i = 0; i <= 22; i++) { var t = i / 22, z = -1.6 + (Z1 - 5 + 1.6) * t, y = z > Z1 ? 0.1 + (G - 0.1) * (z + 1.6) / (Z1 + 1.6) : G; k.box(a[0] - 0.035, a[0] + 0.035, y + (i % 11 ? 0.6 : -0.1), y + 3, z - 0.035, z + 0.035, IRON, { all: true, skip: "top bottom" }); } }); }); });
    });

    // ---- a bank of daylilies round a grey-green cabinet, two clipped yews at the right door, a great round one at the left, yellow-green shrubs
    k.fine(14, function () { flat(k, 81, D2 - S, F, F + 4.4, G + 0.05, MULCH, 16); flat(k, D2 + S, 172, F, F + 5, G + 0.05, MULCH, 16); flat(k, 40, D1 - S, F, F + 5.4, G + 0.05, MULCH, 16); }); k.face([93, 0.7, -2.6], [112, 0.7, -2.6], [110, 2.16, Z1], [95, 2.16, Z1], MULCH); k.face([95, 2.16, Z1], [110, 2.16, Z1], [109, G + 0.05, -17], [96, G + 0.05, -17], MULCH);
    function lie(o) { return o > Z1 ? 0.04 + 2.06 * (o / Z1) : 2.1 + 0.9 * Math.min(1, (o - Z1) / (Z2 - 3 - Z1)); }
    function lilies(u, o, h) { k.group(function () { for (var j = 0; j < 17; j++) { var g = j * 2.399 + k.rnd(), x = Math.cos(g), z = Math.sin(g), s = h * (0.35 + 0.4 * k.rnd()), t = h * (0.62 + 0.3 * k.rnd()), w = 0.055 + 0.03 * k.rnd(), c = LILY[(j + (k.rnd() * 2 | 0)) % 3], n = [x * 0.35, 0.8, z * 0.35 + 0.2], y = lie(o) - 0.1, b = [u + x * s * 0.62, y + t, o + z * s * 0.62], e = [u + x * s * 1.25, y + t * (0.55 + 0.25 * k.rnd()), o + z * s * 1.25]; var p0 = k.vert([u - z * w + x * 0.1, y, o + x * w + z * 0.1], n, c), p1 = k.vert([u + z * w + x * 0.1, y, o - x * w + z * 0.1], n, c), p2 = k.vert([b[0] + z * w, b[1], b[2] - x * w], n, c), p3 = k.vert([b[0] - z * w, b[1], b[2] + x * w], n, c); k.tri(p0, p1, p2); k.tri(p0, p2, p3); k.tri(p3, p2, k.vert(e, [x * 0.6, 0.5, z * 0.6 + 0.2], c)); } }); }
    k.group(function () { for (var q = 0; q < 5; q++) k.ball([97 + q * 2.8, lie(-8.4) + 0.1, -9 - (q % 2) * 1.4], [2.9, 0.95, 4.6], M.paint("#3d5120", { rough: 1, grime: 0.6 }), { n: 8 }); });
    for (i = 0; i < 62; i++) { var r = Math.sqrt((i + 0.5) / 62), g = i * 2.399, u = 102.6 + 9.2 * r * Math.cos(g), o = -9.4 + 6.7 * r * Math.sin(g); if (o < -13 && Math.abs(u - 104) < 3.6) continue; lilies(u, o, 1.9 + 0.7 * k.rnd()); }
    k.group(function () { k.box(100.9, 107.1, G - 0.4, G + 4, -16.8, -13.8, GG, { all: true, cell: 6 }); quad(k, 103.96, 104.02, G, G + 3.9, -13.78, SHADOW); quad(k, 104.3, 104.5, G + 1.8, G + 2.6, -13.76, SHADOW); quad(k, 102.2, 103.1, G + 3.1, G + 3.7, -13.77, WHITE); });
    function yew(u, o, r, h) { k.group(function () { k.ball([u, G + h * 0.5, o], [r * 0.84, h * 0.45, r * 0.84], M.paint("#1b2513", { rough: 1 }), { n: 8 }); }); k.leaves({ at: [u, G + h * 0.5, o], r: [r, h * 0.53, r], n: Math.round(r * h * 5), size: 0.85, m: DARKLEAF, shell: 1, share: 5, keep: function (p) { return p[1] > G + 0.2; } }); }
    yew(147.4, F + 3.6, 2.7, 6.2); yew(152.3, F + 3.6, 2.7, 6); yew(53.6, F + 5.4, 5.6, 7);
    [[66, 1.7, LIME], [70.4, 1.5, LEAF], [83, 1.7, LIME], [86.4, 1.8, LEAF], [90, 1.6, LIME], [94, 1.5, LEAF], [113, 1.6, LEAF], [116.4, 1.7, LIME], [120, 1.6, LEAF], [122.8, 1.4, LIME], [134.4, 1.6, LEAF], [138, 1.7, LIME], [141.8, 1.6, LIME], [157.6, 1.7, LEAF], [162, 1.6, LIME], [168, 1.6, LEAF]].forEach(function (b) { shrub(k, b[0], G, F + 2.8, b[1], b[1] * 1.15, 0, b[2]); }); [D1, D2].forEach(function (u) { [-1, 1].forEach(function (e) { for (var j = 0; j < 4; j++) tuft(k, u + e * (S + 1), G - 0.1, -11.5 - j * 2.9, 1.7, LILY); }); });

    k.at({ at: [0, G + 0.04, 0] }, function () { pour(k, PW, 8, 57, 72.4, -23.4, -17.4, 0.0); rack(k, 58.6, -20.6, 5, 0.75); });
    // ---- a pale lamp post with a flat square head, one more by the left door, people on the way home
    pole(k, 143, -5, 1.2, 14, 1.9, M.paint("#8b877d", { rough: 0.8 })); pole(k, 62, -5, 1.2, 14, 1.9, M.paint("#8b877d", { rough: 0.8 }));
    [[D2 + 0.6, -14, 170], [D2 - 0.8, -20, 185], [D1 + 0.4, -2, 20], [D1 - 0.6, -17, 0]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], y: p[1] < Z1 ? G : 0 }); });
    [[10, 36, 44, 2.8], [102, 44, 52, 3.0], [196, 36, 44, 2.6]].forEach(function (p) { k.light(p[0], p[1], p[2], "#efe6da", p[3], { r: 4 }); });
  });
  // ====================================================================================================================
  // Student apartments on the far west side, 2014. In front, on the street, a long low hall under a dark sweeping roof: a wing of orange
  // panels, a free-standing orange pier with two slatted canopies, and a curved wall of dark brick with ten tall windows. Behind it one of the
  // five apartment rows, three floors of gray siding with orange and cream bays. No lettering.
  T.model("aspire", { w: 262, h: 40, d: 194, cell: 9 }, function (k) {
    var OR = M.paint("#b26a2c", { rough: 0.55, grime: 0.4 }), JT = M.paint("#b3a390", { rough: 0.6 }), JD = M.paint("#7d4a20", { rough: 0.7 }), BAND = M.paint("#3b3331", { rough: 0.42, grime: 0.3 }), SOF = M.paint("#2b2726", { rough: 0.8 }), EDGE = M.paint("#1f1e20", { rough: 0.5 }), CRM = M.paint("#d2c9b6", { rough: 0.6, grime: 0.35 }), DIM = M.paint("#8e8676", { rough: 0.8 }), BRK = M.brick("#6d4842", { h: 0.27, long: 3, mortar: 0.22, vary: 0.55 }), CON = M.paint("#958f84", { rough: 0.92, grime: 0.55 }), RIB = M.metal("#6a625c", { rib: 1.5, rough: 0.5 }), BROWN = M.paint("#4a3d33", { rough: 0.6 });
    k.plot = [0, 262, 0, 40];

    // ---- the outline of the hall, from the back of its left end round the front to the back of its right end; the brick part bends away in ten pieces
    var L = 6.5, P = [70.5, -21.8], path = [[4, -75], [4, -22], [57.6, -22], [70.5, -21.8]], parts = []; for (var i = 0; i < 12; i++) { var t = i < 10 ? 1.5 + 4.2 * i : [57, 80][i - 10], l = i < 10 ? L : 6, g = t * Math.PI / 180; parts.push([P[0], P[1], t, l]); P = [P[0] + l * Math.cos(g), P[1] - l * Math.sin(g)]; path.push(P); } path.push([P[0], -75]); var RE = P[0];

    // the wing of orange panels, thin silver joints, five narrow windows and a white door at its far end
    function slot(u, w, y, h, q) { var e = { u: u, y: y, w: w, h: h, fw: 0.2, bar: 0.16, deep: 0.4, frame: WHITE, across: [], up: [], blind: 0 }, a; for (a in q) e[a] = q[a]; return e; }
    k.fine(6, function () {
      wall(k, { u: [4, 57.6], y: [0, 10], o: -22, m: OR, cell: 6, windows: [slot(7.2, 3.4, 0.3, 7.6, { lit: 0.9, hue: 0.5 }), slot(17.6, 1.5, 2.3, 5.3, { lit: 1, hue: 0.45 }), slot(24.8, 1.5, 2.3, 5.3, { lit: 0.95, hue: 0.45, blind: 1 }), slot(32, 1.5, 2.3, 5.3, { lit: 0.05, hue: 0.6 }), slot(39.2, 1.5, 2.3, 5.3, { lit: 1.1, hue: 0.5 }), slot(46.4, 1.5, 2.3, 5.3, { lit: 1.05, hue: 0.4 })] });
      k.at({ at: [4, 0, -22], turn: -90 }, function () { wall(k, { u: [-53, 0], y: [0, 10], o: 0, m: OR, cell: 9, windows: [slot(-44, 1.5, 2.3, 5.3, { lit: 0.9, hue: 0.4, blind: 1 }), slot(-31, 1.5, 2.3, 5.3, { lit: 0.05, hue: 0.4 }), slot(-18, 1.5, 2.3, 5.3, { lit: 1, hue: 0.5 })] }); joints(-53, 0, 4.05, 0.03); }); joints(4, 57.6, 3.6, -21.97);
    });
    function joints(a, b, step, o) { k.group(function () { var n = Math.round((b - a) / step), j; for (j = 1; j < n; j++) { var u = a + (b - a) * j / n; quad(k, u - (j % 2 ? 0.03 : 0.045), u + (j % 2 ? 0.03 : 0.045), 0.4, 10, o, j % 2 ? JD : JT); } [2.05, 7.85].forEach(function (y) { quad(k, a, b, y - 0.045, y + 0.045, o + 0.01, JT); }); quad(k, a, b, 0, 0.42, o + 0.02, CON); }); }

    // the curved wall: windows wide, narrow, narrow, wide ... from the floor to eight feet, a white bar a quarter of the way up
    parts.forEach(function (p, i) {
      k.at({ at: [p[0], 0, p[1]], turn: p[2] }, function () {
        var wide = i < 10 && i % 3 === 0, w = wide ? 4.1 : 1.8, c = p[3] / 2 + (wide || i > 9 ? 0 : i % 3 === 1 ? 0.75 : -0.75), on = i !== 4 && i !== 7; k.fine(5, function () { wall(k, { u: [0, p[3]], y: [0, 10.4], o: 0, m: BRK, cell: 5, windows: [slot(c - w / 2, w, 0.9, 7.4, { across: [0.25], fw: 0.23, bar: 0.2, deep: 0.5, lit: on ? 0.95 + 0.5 * k.rnd() : 0.06, hue: 0.36 + 0.25 * k.rnd(), blind: i === 2 || i === 8 ? 3 : 0, life: i === 3 || i === 9 ? "sill" : "" })] }); });
        k.group(function () { k.box(c - w / 2 - 0.2, c + w / 2 + 0.2, 0.55, 0.9, 0, 0.14, CON, { cell: 40 }); [0, p[3] / 2].forEach(function (u) { quad(k, u - 0.04, u + 0.04, 10.45, 12.85, 0.09, JT); }); });
      });
    });

    // the dark band, the soffit and the thick dark edge of the roof sweep along the whole front; the ribbed roof falls away behind them
    k.fine(7, function () { skirt(k, path, [[0.06, 10], [0.06, 12.9]], BAND, { cell: 7 }); skirt(k, path, [[0.06, 12.9], [2.75, 13.5]], SOF, { cell: 9 }); skirt(k, path, [[2.75, 13.5], [2.82, 14.85], [2.3, 15]], EDGE, { cell: 14 }); });
    k.group(function () { for (var j = 0; j < 12; j++) quad(k, 8.4 + j * 4.47 - 0.04, 8.4 + j * 4.47 + 0.04, 10.05, 12.85, -21.9, JT); quad(k, 4, 57.6, 10, 10.12, -21.88, JT); k.at({ at: [4, 0, -22], turn: -90 }, function () { for (j = 0; j < 11; j++) quad(k, -4 - j * 4.6 - 0.04, -4 - j * 4.6 + 0.04, 10.05, 12.85, 0.1, JT); }); });
    var rim = [], q; for (i = 1; i < path.length - 1; i++) { var A = path[i - 1], B = path[i], C = path[i + 1], n1 = nor(A, B), n2 = nor(B, C), s = 1 + n1[0] * n2[0] + n1[1] * n2[1]; rim.push([B[0] + 2.4 * (n1[0] + n2[0]) / s, B[1] + 2.4 * (n1[1] + n2[1]) / s]); } function nor(a, b) { var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [-y / l, x / l]; }
    for (i = 0; i < rim.length - 1; i++) { var u0 = rim[i][0], u1 = Math.max(u0 + 0.01, rim[i + 1][0]), c = Math.max(1, Math.round((u1 - u0) / 14)); for (q = 0; q < c; q++) { var a0 = u0 + (u1 - u0) * q / c, a1 = u0 + (u1 - u0) * (q + 1) / c, z0 = rim[i][1] + (rim[i + 1][1] - rim[i][1]) * q / c, z1 = rim[i][1] + (rim[i + 1][1] - rim[i][1]) * (q + 1) / c; k.face([a0, 14.98, z0], [a1, 14.98, z1], [a1, 14.3, -77.4], [a0, 14.3, -77.4], RIB, { cell: 16 }); } }
    k.fine(30, function () { k.face([RE, 0, -75], [4, 0, -75], [4, 12.9, -75], [RE, 12.9, -75], BRK); k.face([RE, 0, path[path.length - 2][1]], [RE, 0, -75], [RE, 10.4, -75], [RE, 10.4, path[path.length - 2][1]], BRK); }); k.group(function () { [[36, -52], [40, -55], [88, -58]].forEach(function (v) { k.box(v[0] - 0.8, v[0] + 0.8, 13, 15.8, v[1] - 0.8, v[1] + 0.8, STEEL, { all: true }); }); });

    // ---- the orange pier at the edge of the walk, a second orange frame round the doors, a beam between them that one can look through under
    function panel(a, b, y0, y1, o0, o1, opt) { opt = opt || {}; k.box(a, b, y0, y1, o0, o1, OR, { all: true, skip: opt.skip || "bottom", cell: 5 }); }
    k.fine(5, function () { panel(52, 57.6, 0, 19.6, -6, -2.2); panel(57.6, 70.5, 9.7, 16.4, -22, -18.6, { skip: "top back" }); panel(57.6, 62.4, 0, 9.7, -22, -18.6, { skip: "top bottom back" }); panel(52.4, 54, 12.6, 16.4, -18.6, -6, { skip: "top front back" }); panel(52.4, 54, 0, 12.6, -18.6, -14.4, { skip: "top bottom back" }); panel(52.4, 57.6, 0, 16.4, -22, -18.6, { skip: "top bottom back" }); });
    k.group(function () {
      k.box(51.85, 57.75, 19.6, 19.85, -6.15, -2.05, EDGE, { all: true }); [[52, 57.6, 1.9], [52, 57.6, 12.2], [52, 57.6, 18.4]].forEach(function (j) { quad(k, j[0], j[1], j[2] - 0.045, j[2] + 0.045, -2.17, JT); }); quad(k, 53.5, 53.6, 0, 19.6, -2.16, JT); [52.05, 57.5].forEach(function (u) { quad(k, u, u + 0.09, 0, 19.6, -2.165, JT); });
      k.at({ at: [52, 0, -6], turn: -90 }, function () { [1.9, 12.2, 18.4].forEach(function (y) { quad(k, 0, 3.8, y - 0.045, y + 0.045, 0.03, JT); }); quad(k, 1.9, 1.98, 0, 19.6, 0.035, JT); }); k.at({ at: [52.4, 0, -18.6], turn: -90 }, function () { [2, 7.4].forEach(function (y) { quad(k, 0, 4.2, y - 0.045, y + 0.045, 0.03, JT); }); [4.2, 8.4].forEach(function (u) { quad(k, u - 0.04, u + 0.04, 12.6, 16.4, 0.03, JT); }); });
      quad(k, 57.6, 70.5, 14.2, 14.28, -18.57, JT); [62.4, 66.4].forEach(function (u) { quad(k, u - 0.04, u + 0.04, 9.7, 16.4, -18.565, JT); }); quad(k, 57.6, 62.4, 1.9, 1.98, -18.57, JT);
    });
    // the doors: black frames in a dark wall
    quad(k, 62.4, 63, 0, 9.7, -21.4, IRON); quad(k, 70, 70.5, 0, 9.7, -21.4, IRON); quad(k, 63, 70, 8.8, 9.7, -21.4, IRON); doors(k, { u: [63, 70], y: 0.05, h: 8.75, n: 1, o: -21.3, frame: IRON, scene: "lobby", level: 1.5, deep: 7.4 });
    // two canopies of pale slats: closed over the walk at the left, open to the sky at the right
    function canopy(u0, um, u1, o0, o1, y, h, ribs, slats) {
      k.fine(4, function () { k.box(u0, u1, y, y + h, o1 - 0.35, o1, CRM, { all: true, cell: 4 }); k.box(u0, u0 + 0.35, y, y + h, o0, o1 - 0.35, CRM, { all: true, skip: "front back", cell: 5 }); k.box(u1 - 0.35, u1, y, y + h, o0, o1 - 0.35, CRM, { all: true, skip: "front back", cell: 5 }); k.box(um - 0.2, um + 0.2, y, y + h, o0, o1 - 0.35, CRM, { all: true, skip: "front back", cell: 5 }); k.face([u0 + 0.35, y + h - 0.35, o0], [um, y + h - 0.35, o0], [um, y + h - 0.35, o1 - 0.35], [u0 + 0.35, y + h - 0.35, o1 - 0.35], DIM, { cell: 4 }); });
      k.face([u0, y + h + 0.02, o1], [um + 0.2, y + h + 0.02, o1], [um + 0.2, y + h + 0.02, o0], [u0, y + h + 0.02, o0], EDGE, { cell: 9 });
      k.group(function () { k.box(u0 - 0.06, u1 + 0.06, y + h, y + h + 0.2, o1 - 0.4, o1 + 0.06, EDGE, { all: true }); k.box(u0 - 0.06, u0 + 0.3, y + h, y + h + 0.2, o0, o1 - 0.4, EDGE, { all: true }); k.box(u1 - 0.3, u1 + 0.06, y + h, y + h + 0.2, o0, o1 - 0.4, EDGE, { all: true }); for (var j = 1; j <= ribs; j++) { var u = u0 + (um - u0) * j / (ribs + 1); k.box(u - 0.16, u + 0.16, y + 0.1, y + h - 0.35, o0, o1 - 0.35, CRM, { all: true, skip: "front back top" }); } k.box(u0 + 0.35, um, y + 0.12, y + h - 0.35, (o0 + o1) / 2 - 0.16, (o0 + o1) / 2 + 0.16, CRM, { all: true, skip: "left right top" }); for (j = 1; j <= slats; j++) { var o = o0 + (o1 - o0) * j / (slats + 1); k.box(um + 0.2, u1 - 0.35, y + 0.08, y + h - 0.1, o - 0.17, o + 0.17, CRM, { all: true, skip: "left right" }); } });
    }
    canopy(47.4, 60.8, 70.9, -18.6, -0.9, 16.42, 1.3, 5, 4); canopy(57.9, 62.2, 70.7, -18.6, -8.4, 11.7, 1.2, 2, 3);
    k.group(function () { [[49.6, -5], [49.6, -13], [55, -9.4], [58.6, -5], [58.6, -13]].forEach(function (p) { k.face([p[0] - 0.3, 17.3, p[1] - 0.3], [p[0] + 0.3, 17.3, p[1] - 0.3], [p[0] + 0.3, 17.3, p[1] + 0.3], [p[0] - 0.3, 17.3, p[1] + 0.3], M.light("#ffe6bf", 6)); }); [[60, -11.6], [60, -15.6]].forEach(function (p) { k.face([p[0] - 0.25, 12.5, p[1] - 0.25], [p[0] + 0.25, 12.5, p[1] - 0.25], [p[0] + 0.25, 12.5, p[1] + 0.25], [p[0] - 0.25, 12.5, p[1] + 0.25], M.light("#ffe6bf", 6)); }); });
    [[50, 15.2, -7, 0.55], [56, 12, -11.5, 0.5], [60, 10.8, -14, 0.4], [66.6, 8.8, -16.4, 0.5]].forEach(function (p) { k.light(p[0], p[1], p[2], "#ffd9a2", p[3], { r: 0.8 }); }); k.halo(59, 13, -8, 9, "#ffd8a0", 0.09); k.light(66.5, 5, -14, "#ffdcae", 0.45, { r: 1.6 }); [[86, 9, -17], [106, 9, -21], [122, 9, -31]].forEach(function (p) { k.light(p[0], p[1], p[2], "#ffdcae", 0.30, { r: 2.4 }); });

    // ---- the forecourt: concrete, a low seat at the pier's foot, a curved seat wall, a trash can, a paper box, a bus-stop pole with blank boards
    var PC = poured(k, 5, "#8b8477"); pour(k, PC, 10, 47, 140, -22, 0, 0.05); pour(k, PC, 10, 100, 140, -62, -22, 0.05);
    k.fine(4, function () { k.box(55.6, 60.4, 0, 2.05, -7.4, -1.7, CON, { all: true, skip: "bottom" }); k.box(55.45, 60.55, 2.05, 2.3, -7.55, -1.55, M.paint("#a9a397", { rough: 0.9, grime: 0.4 }), { all: true }); k.box(54.2, 55.7, 0, 1.6, -14.4, -6, CON, { all: true, skip: "bottom" }); var w0 = [[73.4, -9.2], [77, -7.7], [81.4, -7.1], [86, -7.5]], w1 = [[86, -9.3], [81.4, -8.9], [77.4, -9.5], [74.4, -10.8]]; k.extrude(w0.concat(w1), "y", 0, 1.8, CON, {}); k.extrude(w0.map(function (p) { return [p[0], p[1] + 0.14]; }).concat(w1.map(function (p) { return [p[0], p[1] - 0.14]; })), "y", 1.8, 2.05, M.paint("#a9a397", { rough: 0.9, grime: 0.4 }), {}); });
    k.group(function () { k.lathe([[0.98, 0.05], [0.98, 0.25], [0.92, 0.3], [0.92, 3.0], [1.02, 3.05], [1.02, 3.3], [0.72, 3.34], [0.7, 3.0], [0, 2.9]], 88, -8.2, M.metal("#6f7072", { rib: 0.24, rough: 0.5 }), { n: 14 }); }); k.group(function () { k.box(50.2, 51.7, 0.4, 3.5, -2.6, -1.2, IRON, { all: true }); quad(k, 50.4, 51.5, 2.1, 3.2, -1.18, M.paint("#b9b09a", { rough: 0.5 })); k.box(50.3, 51.6, 0, 0.4, -2.4, -1.4, SHADOW, {}); k.rod([48.9, 0, -1.2], [48.9, 9, -1.2], 0.09, STEEL, { n: 5 }); [[5.9, 7.7], [4.4, 5.7]].forEach(function (y) { k.box(48.35, 49.45, y[0], y[1], -1.14, -1.06, WHITE, { all: true }); }); k.lathe([[0.42, 0.05], [0.42, 0.3], [0.3, 0.35], [0.3, 1.7], [0.4, 1.75], [0.36, 2.0], [0.14, 2.35], [0, 2.4]], 22, -3.4, M.paint("#8f1f22", { rough: 0.5 }), { n: 9 }); k.rod([21.5, 1.35, -3.4], [22.5, 1.35, -3.4], 0.17, M.paint("#8f1f22", { rough: 0.5 }), { n: 6, caps: true }); });

    // ---- green: a lawn and a spruce before the orange wing, a bed of bark with two more, tufts of grass along the foot of the curved wall
    flat(k, 0, 47, -22, 0, 0.04, GREEN, 12); flat(k, 0, 4, -194, -22, 0.03, GREEN, 30); spruce(k, 34, 0, -9.6, 15.5, 4.7); var BK = bark(k, "#4e3a28"); strew(k, BK, 6, [94, 0.35, -2.4], [133, 0.35, -2.4], [121, 0.5, -16.6], [103, 0.5, -14.6]); k.fine(20, function () { skirt(k, [[94, -2.4], [133, -2.4], [121, -16.6], [103, -14.6], [94, -2.4]].reverse(), [[0.45, 0.04], [0.45, 0.42], [0, 0.42]], CON, { closed: true, cell: 20 }); }); spruce(k, 104.6, 0.4, -8.8, 13, 4.0); spruce(k, 119, 0.4, -9.4, 14.6, 4.3); [[111.6, -5.4, 1.5], [112, -12.6, 1.4], [125.6, -5.4, 1.5], [98.4, -4.8, 1.2]].forEach(function (b, i) { if (i % 2) shrub(k, b[0], 0.4, b[1], b[2], b[2] * 1.1, 0, LEAF); else plume(k, b[0], 0.4, b[1], 3.4); });
    parts.forEach(function (p, i) { if (i < 2) return; k.at({ at: [p[0], 0, p[1]], turn: p[2] }, function () { flat(k, 0, p[3], 0, 2.2, 0.12, SOIL, 12); [0.7, 5.6].forEach(function (u) { tuft(k, u, 0.1, 1.1, 1.9 + 0.7 * k.rnd(), i % 2 ? BLADE : undefined); }); }); });
    pole(k, 42.6, -5.6, 0, 14.4, 1.5, BROWN); pole(k, 97, -4.6, 0.4, 14.4, 1.5, BROWN);

    // ---- behind: the lawn, pale curving walks that meet in a circle, the parking lot before the apartments
    var F = -128, B = -191, X0 = 88, X1 = 258; k.fine(14, function () { flat(k, 140, 262, -70, 0, 0.03, GREEN, 17); flat(k, 4, 140, -194, -75, 0.03, GREEN, 40); flat(k, 140, 262, F, -112, 0.03, GREEN, 16); flat(k, 140, 262, -112, -70, 0.02, M.pave("#3c3b3a", { kind: "asphalt" }), 15); k.box(140, 262, 0, 0.5, -70.5, -70, CON, { all: true, skip: "bottom left right" }); k.box(140, 262, 0, 0.5, -112.5, -112, CON, { all: true, skip: "bottom left right" }); }); k.group(function () { for (var j = 0; j < 13; j++) { quad2(145 + j * 9, -111.6, -94.5); if (j < 12) quad2(149 + j * 9, -87.5, -71); } function quad2(u, a, b) { flat(k, u, u + 0.34, a, b, 0.05, M.paint("#b7b3a8", { rough: 0.9, grime: 0.8 }), 60); } });
    function path2(pts, w) { skirt(k, k.curve(pts.map(function (p) { return [p[0], 0, p[1]]; }), 5).map(function (p) { return [p[0], p[2]]; }), [[w / 2, 0.1], [-w / 2, 0.1]], M.paint("#8d8679", { rough: 0.92, grime: 0.6 }), { cell: 12 }); } path2([[150, 0], [158, -16], [172, -30], [186, -36]], 6); path2([[186, -36], [206, -40], [228, -52], [240, -70]], 6); path2([[262, -20], [232, -22], [206, -28], [186, -36]], 5.4); k.extrude(k.bow ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(function (a) { var g = a / 14 * 6.2832; return [186 + 8.6 * Math.cos(g), -36 + 8.6 * Math.sin(g)]; }) : [], "y", 0, 0.14, M.paint("#8d8679", { rough: 0.92, grime: 0.6 }), { open: true, caps: "front" });
    k.at({ at: [0, 0.1, 0] }, function () { k.bench(181, -42.6, 24, { w: 5.6 }); k.bench(192.4, -41.6, -30, { w: 5.6 }); }); [[163, -8, 17, 4], [205, -14, 19, 4.6], [236, -40, 16, 3.8], [216, -58, 18, 4.4]].forEach(function (t, i) { small(k, t[0], 0, t[1], t[2], t[3], i === 1 ? RUSTLEAF : LEAF, 300); k.group(function () { k.rod([t[0] - 1.6, 0, t[1]], [t[0] - 1.6, 5, t[1]], 0.07, BARK, { n: 4 }); }); }); pole(k, 170, -40, 0, 14.4, 1.6, BROWN); pole(k, 226, -36, 0, 14.4, 1.6, BROWN); pole(k, 200, -91, 0, 20, 2.6, BROWN); pole(k, 150, -91, 0, 20, 2.2, BROWN);

    // ---- the apartments: gray walls, orange bays with one triple window to a floor, a wide cream bay with two double ones, dark caps over the bays
    var TP = M.boards("#807c70", { h: 0.42, wear: 0.12 }), TE = M.boards("#a19a8a", { h: 0.42, wear: 0.12 }), OS = M.boards("#b36a30", { h: 0.42, wear: 0.12 }), CS = M.boards("#cbbd95", { h: 0.42, wear: 0.12 }), BASE = M.brick("#5e3f39", { h: 0.33, long: 3, mortar: 0.25, vary: 0.4 }), SH = M.shingle("#635b55", { h: 0.6, vary: 0.4 }), FY = [4.2, 13.6, 23];
    function sash(c, w, y) { return { u: c - w / 2, y: y, w: w, h: 5, fw: 0.36, bar: 0.24, deep: 0.16, frame: WHITE, across: [0.5], up: w > 7 ? [1 / 3, 2 / 3] : w > 4 ? [0.5] : [] }; }
    var at = X0; [["T", 10, [[5, 2.8]]], ["O", 13, [[6.5, 8]]], ["T", 19, [[5.2, 2.8], [13.8, 2.8]]], ["O", 13, [[6.5, 8]]], ["T", 10, [[5, 2.8]]], ["C", 26, [[7.4, 5.6], [18.6, 5.6]]], ["T", 10, [[5, 2.8]]], ["O", 13, [[6.5, 8]]], ["T", 19, [[5.2, 2.8], [13.8, 2.8]]], ["O", 13, [[6.5, 8]]], ["T", 24, [[5, 2.8], [15.4, 8]]]].forEach(function (e, n) {
      var a = at, b = at + e[1], bay = e[0] !== "T", o = F + (bay ? 3 : 0), m = e[0] === "O" ? OS : e[0] === "C" ? CS : TP, top = bay ? 33 : 30, w = []; at = b; FY.forEach(function (y) { e[2].forEach(function (c) { w.push(sash(a + c[0], c[1], y)); }); });
      wall(k, { u: [a, b], y: [3.7, top], o: o, m: m, cell: 15, windows: w }, 0.44); k.box(a, b, 0, 3.7, F - 1, o + 0.12, BASE, { cell: 15 });
      if (bay) { k.fine(16, function () { k.face([a, 3.7, F - 12], [a, 3.7, o], [a, 33, o], [a, 33, F - 12], m); k.face([b, 3.7, o], [b, 3.7, F - 12], [b, 33, F - 12], [b, 33, o], m); k.box(a - 1.5, b + 1.5, 33, 34, F - 13, o + 1.7, EDGE, { all: true, cell: 16 }); }); k.group(function () { k.box(a - 0.62, a - 0.22, 0.4, 29.6, F, F + 0.36, EDGE, { cell: 40 }); }); }
    });
    k.fine(22, function () { k.gable({ u: [X0, X1], o: [B, F], y: 30, rise: 8, over: 1.8, thick: 0.62, m: SH, trim: EDGE, ridge: "u" }); });
    // the left end: a plain gable wall, its back half set in, one column of small windows, a white door at the foot
    k.at({ at: [X0, 0, F], turn: -90 }, function () {
      var H = 31.5; wall(k, { u: [-H, 0], y: [3.7, 30], o: 0, m: TE, cell: 14, windows: [sash(-27, 2.6, 13.8), sash(-27, 2.6, 23.2)] }, 0.8); k.face([-H, 30, 0], [0, 30, 0], [-H, 38, 0], [-H, 38, 0], TE, { cell: 16 }); k.box(-H, 0, 0, 3.7, -1, 0.12, BASE, { cell: 14 }); k.face([-63, 0, -4.5], [-H, 0, -4.5], [-H, 30, -4.5], [-63, 30, -4.5], TE, { cell: 16 }); k.face([-63, 30, -4.5], [-H, 30, -4.5], [-H, 38, -4.5], [-H, 38, -4.5], TE, { cell: 16 }); k.group(function () { quad(k, -30.4, -26.6, 0, 7.4, 0.15, WHITE); quad(k, -30, -27, 0.1, 7, 0.17, M.paint("#cfccc2", { rough: 0.5 })); k.box(-26, -25.4, 6.6, 7.4, 0.1, 0.6, IRON, { all: true }); quad(k, -25.9, -25.5, 6.65, 7.1, 0.62, LAMP); quad(k, -0.4, 0, 3.7, 30, 0.03, WHITE); }); k.light(-25.6, 6.4, 3, "#ffdcae", 0.4, { r: 0.6 }); k.halo(-25.7, 6.9, 0.8, 1.4, "#ffe2b6", 0.24);
    });
    k.fine(40, function () { k.face([X1, 0, F], [X1, 0, B], [X1, 30, B], [X1, 30, F], TE); k.face([X1, 30, F], [X1, 30, B], [X1, 38, (F + B) / 2], [X1, 38, (F + B) / 2], TE); k.face([X1, 0, B], [X0, 0, B], [X0, 30, B], [X1, 30, B], TP); });
    k.group(function () { for (var j = 0; j < 14; j++) { var u = X0 + 9 + j * 11.6 + 3 * k.rnd(), o = F - 24 - 5 * k.rnd(); k.rod([u, 34, o], [u, 38.6 + k.rnd(), o], 0.16, WHITE, { n: 4, caps: false }); } for (j = 0; j < 11; j++) { u = X0 + 6 + j * 15.4; k.box(u, u + 2.5, 0.2, 2.9, F + 4.2, F + 6.6, M.paint("#33353a", { rough: 0.7 }), { all: true }); quad(k, u + 0.2, u + 2.3, 0.5, 2.6, F + 6.62, GRILLE); } }); flat(k, X0, X1, F, F + 7.6, 0.08, M.paint("#8b8271", { rough: 1, grime: 0.8 }), 18); for (i = 0; i < 12; i++) shrub(k, X0 + 11.6 + i * 14.4, 0, F + 5.6, 1.6 + 0.5 * k.rnd(), 2.1, 0, i % 4 === 2 ? RUSTLEAF : LEAF);

    [[66.6, -12, 180, "talk"], [68.2, -9.6, 40, "talk"], [79, -5, 90, "walk"], [57.6, -0.6, 0], [160, -14, 200, "walk"], [186, -34, 90]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], y: 0.1, pose: p[3] }); }); [[149.5, -104, 0], [158.5, -104, 180], [176.5, -104, 0], [203.5, -104, 0], [221.5, -104, 180], [239.5, -104, 0], [153.5, -79, 180], [180.5, -79, 0], [189.5, -79, 180], [234.5, -79, 0]].forEach(function (c) { k.spot("car", c[0], c[1], { turn: c[2] }); });
    [[30, 36, 44, 2.6], [120, 40, 48, 2.6], [225, 40, 10, 2.4], [96, 58, -62, 3.4], [150, 58, -58, 4.6], [212, 58, -58, 4.6], [262, 54, -62, 2.6]].forEach(function (p) { k.light(p[0], p[1], p[2], "#f4e6d2", p[3], { r: 4 }); });
  });
})();
