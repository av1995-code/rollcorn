// College Street between Linn and Gilbert: the Masonic Temple of 1914 on its terrace, the long brick row of apartments with the gables, the
// Carnegie Apartments with the crepe cafe under blue awnings, and the low brick office of round arches on the corner of Linn.
//
// All four are measured from street-level photographs. The cameras were worked out from the pictures (window corners, bay lines, known
// widths), and the heights and places below were then read off in feet, most of them good to a quarter of a foot.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  // Every part of a building goes in one group, so that all of it samples the light on the same grid
  function model(name, size, fn) { T.model(name, size, function (k) { var more; k.group(function () { more = fn(k); }); if (more) more(); }); }
  // Pieces that stand out from a wall, or lie back from it, get light points of their own. n: 1, 2, 3 .. for each layer
  var GRID = 2.6; function apart(k, n, fn) { k.fine(GRID + n * 0.01 * GRID / 2.6, fn); }      // GRID: the light's own mesh, wider on the big buildings

  // ---------- shapes
  // A moulding that follows a line of walls and turns its corners neatly. path: [[u, o], ...] from left to right as seen from outside; prof: [[how far out, y], ...] from the bottom up
  function mould(k, path, prof, m, q) {
    q = q || {}; var n = path.length, N = [], i, j, A = []; for (i = 0; i < n - 1; i++) { var du = path[i + 1][0] - path[i][0], dz = path[i + 1][1] - path[i][1], l = Math.hypot(du, dz); N.push([-dz / l, du / l]); }
    for (i = 0; i < n; i++) { var a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], d = 1 + a[0] * b[0] + a[1] * b[1]; A.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d]); }
    function at(i, j) { return [path[i][0] + A[i][0] * prof[j][0], prof[j][1], path[i][1] + A[i][1] * prof[j][0]]; }
    for (j = 0; j < prof.length - 1; j++) apart(k, (q.layer || 5) + j % 6, function () { for (i = 0; i < n - 1; i++) k.face(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), m, q); });
    if (q.ends !== false) [0, n - 1].forEach(function (e) { for (j = 0; j < prof.length - 1; j++) { var r = [path[e][0], prof[j][1], path[e][1]], s = [path[e][0], prof[j + 1][1], path[e][1]]; if (e) k.face(at(e, j), r, s, at(e, j + 1), m, q); else k.face(r, at(e, j), at(e, j + 1), s, m, q); } });
  }
  function pipe(k, u, o, y0, y1, r, m) { k.group(function () { k.rod([u, y0, o], [u, y1, o], r, m, { n: 6, long: 9 }); for (var y = y0 + 3; y < y1; y += 9) k.box(u - r - 0.10, u + r + 0.10, y, y + 0.14, o - r - 0.05, o + r + 0.03, m); }); }
  // A flat face on a wall that looks out, from u0, y0 to u1, y1. turn: the bricks stand on end in it, counted from its lower left corner
  function flat(k, u0, u1, y0, y1, o, m, q) { q = q || {}; k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m, q.turn ? { uv: [[0, u0], [0, u1], [y1 - y0, u1], [y1 - y0, u0]], cell: q.cell } : q); }
  // The face of an arch between two curves, a inside and b outside, both from left to right. Its bricks point to the middle; t: the depth of the ring
  function ring(k, a, b, o, m, t) { var s = 0, n = a.length - 1, i; for (i = 0; i < n; i++) { var d = (Math.hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]) + Math.hypot(b[i + 1][0] - b[i][0], b[i + 1][1] - b[i][1])) / 2; k.face([a[i][0], a[i][1], o], [a[i + 1][0], a[i + 1][1], o], [b[i + 1][0], b[i + 1][1], o], [b[i][0], b[i][1], o], m, { uv: [[0, s], [0, s + d], [t, s + d], [t, s]] }); s += d; } }
  // The underside of an arch, from o0 at the back to o1 at the front
  function soffit(k, a, o0, o1, m) { var s = 0, i; for (i = 0; i < a.length - 1; i++) { var A = a[i], B = a[i + 1], d = Math.hypot(B[0] - A[0], B[1] - A[1]), w = o1 - o0; k.face([A[0], A[1], o0], [B[0], B[1], o0], [B[0], B[1], o1], [A[0], A[1], o1], m, { uv: [[0, s], [0, s + d], [w, s + d], [w, s]] }); s += d; } }
  // The two upright sides of an opening
  function jambs(k, u0, u1, y0, y1, o0, o1, m) { k.face([u0, y0, o1], [u0, y0, o0], [u0, y1, o0], [u0, y1, o1], m); k.face([u1, y0, o0], [u1, y0, o1], [u1, y1, o1], [u1, y1, o0], m); }
  // Glass with a room behind it, as the kit's own windows have. w, h: the size of the whole window in feet; kind: 0 bare, 1 blinds, 2 curtains, 3 a shade; level: how bright the room is, 0 to 2; hue: 0 amber to 0.7 pale
  function glass(w, h, seed, kind, level, hue) { return { id: 6, raw: [w / 64, h / 64, hue || 0], a: seed & 255, b: kind || 0, d: Math.max(0, Math.min(255, Math.round((level || 0) * 85))), e: 0, alb: [0.02, 0.02, 0.02], emit: level > 0 ? [1, 0.62, 0.32].map(function (v) { return v * level * 0.34; }) : null }; }
  // One sheet of that glass over a rectangle and, if a is given, up to an arch
  function pane(k, u0, u1, y0, y1, o, m, a, base) {
    var bu = base ? base[0] : u0, by = base ? base[1] : y0; function uv(p) { return [p[0] - bu, p[1] - by]; } function f(p) { k.face([p[0][0], p[0][1], o], [p[1][0], p[1][1], o], [p[2][0], p[2][1], o], [p[3][0], p[3][1], o], m, { uv: p.map(uv), cell: 50 }); }
    f([[u0, y0], [u1, y0], [u1, y1], [u0, y1]]); if (a) for (var i = 0; i < a.length - 1; i++) f([[a[i][0], y1], [a[i + 1][0], y1], a[i + 1], a[i]]);
  }
  // A piece of flat wall with its light worked out closely, for the pool round a wall lamp: laid outside the group. P: rows of corners from the bottom up, each
  // from left to right. Every corner has a light point of its own; neighbors are put on four different grids so that they do not share. uv: where it lies on its bricks
  function mesh(k, P, o, m, uv) {
    var v = [], w = P[0].length, i, j; P.forEach(function (R, j) { R.forEach(function (p, i) { k.fine(2.4 + (i % 2) * 0.01 + (j % 2) * 0.02, function () { v.push(k.vert([p[0], p[1], o], [0, 0, 1], m, uv ? uv(i, j) : p)); }); }); });
    for (j = 0; j < P.length - 1; j++) for (i = 0; i < w - 1; i++) { var q = j * w + i; k.tri(v[q], v[q + 1], v[q + w + 1]); k.tri(v[q], v[q + w + 1], v[q + w]); }
  }
  function patch(k, u0, u1, y0, y1, o, m, c) { var a = Math.max(1, Math.round((u1 - u0) / c)), b = Math.max(1, Math.round((y1 - y0) / c)), P = []; each(b + 1, function (j) { P.push([]); each(a + 1, function (i) { P[j].push([mix(u0, u1, i / a), mix(y0, y1, j / b)]); }); }); mesh(k, P, o, m); }
  // A light that is seen but gives none of its own: tiny bright faces make specks in the traced light, so a k.light does the work instead
  function glow(c, power) { var m = M.light(c, power); m.emit = null; return m; }

  // ---------- plants
  // A clump of tall grass: bent blades from one foot, some with pale seed heads standing over them
  function tuft(k, u, o, h, r, n, q) {
    q = q || {}; var y = q.y || 0, ms = q.m, hd = q.head, N = [0, 0.42, 0.907]; each(n, function (i) {
      var a = k.rnd() * 6.2832, s = Math.sin(a), c = Math.cos(a), seedy = hd && i % (q.every || 4) === 0, l = h * (seedy ? k.between(0.92, 1.12) : k.between(0.45, 0.80)), f = r * k.between(0.15, 1) * (seedy ? 0.55 : 1), w = k.between(0.022, 0.044), b0 = r * 0.22 * k.rnd(), m = ms[Math.floor(k.rnd() * ms.length)], x0 = u + s * b0, z0 = o + c * b0 * 0.8;
      var p = [[x0 - w, y, z0], [x0 + w, y, z0], [x0 + s * f * 0.40 + w, y + l * 0.62, z0 + c * f * 0.40], [x0 + s * f * 0.40 - w, y + l * 0.62, z0 + c * f * 0.40], [x0 + s * f, y + l * (seedy ? 1 : 0.94), z0 + c * f]], v = p.map(function (e) { return k.vert(e, N, m, [0, 0]); }); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); k.tri(v[3], v[2], v[4]);
      if (seedy) { var A = p[2], t = p[4], g = 0.10, e = [mix(A[0] - w, t[0], 0.45), mix(A[1], t[1], 0.45), mix(A[2], t[2], 0.45)], w2 = [[e[0], e[1], e[2]], [mix(e[0], t[0], 0.45) + g, mix(e[1], t[1], 0.45), mix(e[2], t[2], 0.45)], [t[0], t[1] + 0.12, t[2]], [mix(e[0], t[0], 0.45) - g, mix(e[1], t[1], 0.45), mix(e[2], t[2], 0.45)]].map(function (b) { return k.vert(b, N, hd, [0, 0]); }); k.tri(w2[0], w2[1], w2[2]); k.tri(w2[0], w2[2], w2[3]); }
    });
  }
  // A bed of grass seen from the side, painted once on a clear sheet: many fine blades that lean every way, the darkest at the back, a few with seed heads. More than one, one behind
  // the other with some real blades in front, looks as deep as it should. dark, mid, pale: [r, g, b]
  function sward(k, u0, u1, y, h, o, seed, n, dark, mid, pale, heads) {
    k.sign({ cut: true, u: u0, y: y, w: u1 - u0, h: h, o: o, lift: 0, res: 20, cell: 6, color: "#5f6a34", draw: function (c, w, H) {
      var R = T.random(seed), i, f = H / h; c.lineCap = "round"; for (i = 0; i < n; i++) {
        var t = i / n, x = R() * w, l = H * (0.42 + 0.34 * R()) * (0.75 + 0.35 * Math.sin(x / f * 1.3 + seed) * Math.sin(x / f * 0.53 + 2)), b = (R() - 0.5) * l * 0.9, C = t < 0.35 ? dark : R() < 0.3 ? pale : mid, g = 0.75 + 0.45 * R(); c.strokeStyle = "rgb(" + C.map(function (v) { return Math.min(255, Math.round(v * g)); }).join() + ")"; c.lineWidth = Math.max(1, f * (0.05 + 0.05 * R())); c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + b * 0.15, H - l * 0.8, x + b, H - l * (0.86 + 0.14 * R())); c.stroke();
      }
      for (i = 0; i < heads; i++) { x = R() * w; l = H * (0.78 + 0.2 * R()); b = (R() - 0.5) * l * 0.3; c.strokeStyle = "#a08a58"; c.lineWidth = Math.max(0.8, f * 0.035); c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x, H - l * 0.6, x + b, H - l); c.stroke(); c.strokeStyle = "#c4a873"; c.lineWidth = f * 0.11; c.beginPath(); c.moveTo(x + b * 0.72, H - l * 0.82); c.lineTo(x + b, H - l); c.stroke(); }
    } });
  }
  var LEAF = {}; function leafs(cols, kind) { var id = cols.join() + kind; if (!LEAF[id]) LEAF[id] = cols.map(function (c) { return M.leaf(c, { kind: kind || "dense", sway: 0.12, vary: 0.5 }); }); return LEAF[id]; }
  // A low shrub with a dark heart, so that nobody sees through it
  function shrub(k, u, o, r, h, q) { q = q || {}; var y = q.y || 0; k.fine(9, function () { k.ball([u, y + h * 0.42, o], [r * 0.60, h * 0.40, r * 0.60], M.paint(q.core || "#34421f", { rough: 1 }), { n: 6 }); }); k.leaves({ at: [u, y + h * 0.5, o], r: [r, h * 0.54, r], n: q.n || Math.round(26 * r * h) + 8, size: q.size || 0.34, m: leafs(q.cols || ["#4d5f2c", "#5f7034", "#3c4c24"], q.kind), shell: 0.78, share: Math.max(r, h) * 0.7, keep: function (p) { return p[1] > y + 0.05; } }); }

  // ---------- The corner of Linn and College: an office one story high, seven half-round arches of long orange brick, 20 feet apart
  model("security-abstract", { w: 147, h: 15.3, d: 47 }, function (k) {
    k.plot = [-24, 171, 0, 60];
    var C = "#c18a63", B = M.brick(C, { h: 0.222, long: 5, mortar: 0.22, vary: 0.40 }), S = M.brick("#bc835d", { h: 0.222, long: 3, stack: true, mortar: 0.22, vary: 0.36 }), RI = M.brick("#ba7f5a", { h: 0.222, long: 3, stack: true, mortar: 0.22, vary: 0.38 }), IN = M.paint("#b58a69", { rough: 0.95, grime: 0.7 }), RL = M.brick("#efc39c", { h: 0.222, long: 3, stack: true, mortar: 0.22, vary: 0.3 }), IL = M.paint("#ecc4a0", { rough: 0.95, grime: 0.6 }), LINE = M.paint("#6b4833", { rough: 1 }), FM = M.paint("#3a3935", { rough: 0.5, grime: 0.25 }), EDGE = M.metal("#33312d", { rough: 0.5 }), DARK = M.paint("#14120f", { rough: 1 }), BZ = M.bronze("#6d5638", { rough: 0.5, patina: 0.12 });
    var SP = 3.95, R1 = 6.62, R2 = 6.30, R3 = 6.0, RO = 7.94, SILL = 2.28, B0 = 1.95, S0 = 13.54, TOP = 14.86, NN = 20, CROWN = SP + RO + 0.02;
    function half(c, r, n) { return k.bow(c - r, c + r, SP, r, n || NN); }

    // One wall of arches. cs: where their middles are; kinds: "window", "entry" or "door" for each; lights: how bright the room behind each one is
    function arcade(L, cs, kinds, lights, fine) {
      var i, from = 0, open = [];
      // what lies between the arches: brick, then three rows of bricks on end, mitred into the feet of the arches
      function pier(a, b, la, lb) {      // la, lb: is there an arch on that side
        flat(k, a, b, 0, B0, 0, B); flat(k, a, b, B0, SP - 1.32, 0, S, { turn: true }); var h = 1.32, y = SP - h, p = SP - B0, x0 = la ? a + h : a, x1 = lb ? b - h : b;
        k.face([a, y, 0], [b, y, 0], [x1, SP, 0], [x0, SP, 0], S, { uv: [[p - h, a], [p - h, b], [p, x1], [p, x0]] });
        if (la) k.face([a, y, 0], [a + h, SP, 0], [a, SP, 0], [a, SP, 0], RI, { uv: [[0, y], [h, SP], [0, SP], [0, SP]] }); if (lb) k.face([b, y, 0], [b, SP, 0], [b - h, SP, 0], [b - h, SP, 0], RI, { uv: [[0, y], [0, SP], [h, SP], [h, SP]] });
      }
      for (i = 0; i <= cs.length; i++) { var to = i < cs.length ? cs[i] - R1 : L; pier(from, to, i > 0, i < cs.length); if (!fine || cs[i] - 10 !== fine) flat(k, i ? cs[i - 1] + RO : 0, i < cs.length ? cs[i] - RO : L, SP, CROWN, 0, B, { cell: 3.2 }); from = i < cs.length ? cs[i] + R1 : L; }
      cs.forEach(function (c) { var b = half(c, RO); for (var j = 0; j < NN; j++) if (!fine || (j < NN / 2 ? c - 10 : c + 10) !== fine) k.face([b[j][0], b[j][1], 0], [b[j + 1][0], b[j + 1][1], 0], [b[j + 1][0], CROWN, 0], [b[j][0], CROWN, 0], B, { cell: 9 }); });
      (fine ? [[0, fine - 10], [fine + 10, L]] : [[0, L]]).forEach(function (q) { flat(k, q[0], q[1], CROWN, S0, 0, B, { cell: 4 }); }); flat(k, 0, L, S0, TOP, 0.03, S, { turn: true, cell: 4 }); apart(k, 7, function () { flat(k, 0, L, S0 - 0.05, S0 + 0.02, 0.045, LINE, { cell: 8 }); flat(k, 0, L, S0 + 0.63, S0 + 0.68, 0.045, LINE, { cell: 8 }); });
      cs.forEach(function (c, i) {
        var kd = kinds[i], a1 = half(c, R1), a2 = half(c, R2), a3 = half(c, R3), y0 = kd === "entry" ? 0 : SILL;
        var a0 = half(c, RO), HF = NN / 2; if (fine && c + 10 === fine) ring(k, a1.slice(0, HF + 1), a0.slice(0, HF + 1), 0, RI, 1.32); else if (fine && c - 10 === fine) ring(k, a1.slice(HF), a0.slice(HF), 0, RI, 1.32); else ring(k, a1, a0, 0, RI, 1.32);
        apart(k, 1, function () { soffit(k, a1, -0.34, 0, RL); jambs(k, c - R1, c + R1, 0, SP, -0.34, 0, RL); });
        apart(k, 2, function () { ring(k, a2, a1, -0.34, RI, 0.33); flat(k, c - R1, c - R2, y0 && B0 - 0.05, SP, -0.34, RI); flat(k, c + R2, c + R1, y0 && B0 - 0.05, SP, -0.34, RI); });
        apart(k, 3, function () { soffit(k, a2, -0.68, -0.34, IL); jambs(k, c - R2, c + R2, y0, SP, -0.68, -0.34, IL); });
        apart(k, 4, function () { ring(k, a3, a2, -0.68, IN, 0.3); flat(k, c - R2, c - R3, y0, SP, -0.68, IN); flat(k, c + R3, c + R2, y0, SP, -0.68, IN); });
        if (kd === "entry") entry(c, lights[i]); else window2(c, kd === "door", lights[i], i);
      });
    }
    function window2(c, door, lit, i) {
      var r = R3 - (door ? 0.2 : 0.42), a3 = half(c, R3), a4 = half(c, r), Z = -0.76, G = -0.98, g = glass(12, SP + R3 - SILL, 40 + i * 31, lit ? [0, 1, 0, 1][i % 4] : 0, lit, 0.62), md = door ? 1.62 : 2.0, mw = door ? 0.17 : 0.33;
      // the wall under the glass, and the sill of bricks on edge
      apart(k, 5, function () { (door ? [[c - R1, c - md - mw], [c + md + mw, c + R1]] : [[c - R1, c + R1]]).forEach(function (s) { flat(k, s[0], s[1], 0, B0, -0.34, B); }); });
      apart(k, 6, function () { (door ? [[c - R2 - 0.05, c - md - mw], [c + md + mw, c + R2 + 0.05]] : [[c - R2 - 0.05, c + R2 + 0.05]]).forEach(function (s) { flat(k, s[0], s[1], B0 - 0.02, SILL - 0.08, -0.10, RI, { turn: true }); k.face([s[0], SILL - 0.08, -0.10], [s[1], SILL - 0.08, -0.10], [s[1], SILL + 0.02, -0.8], [s[0], SILL + 0.02, -0.8], RI, { uv: [[0, s[0]], [0, s[1]], [0.66, s[1]], [0.66, s[0]]] }); k.face([s[0], B0 - 0.02, -0.34], [s[1], B0 - 0.02, -0.34], [s[1], B0 - 0.02, -0.10], [s[0], B0 - 0.02, -0.10], DARK); k.face([s[0], B0 - 0.02, -0.34], [s[0], B0 - 0.02, -0.10], [s[0], SILL - 0.08, -0.10], [s[0], SILL, -0.34], RI); }); });
      // dark bronze frames: a deep outer one, two uprights, a rail low down
      apart(k, 21, function () {
        ring(k, a4, a3, Z, FM, 0.4); flat(k, c - R3, c - r, SILL, SP, Z, FM); flat(k, c + r, c + R3, SILL, SP, Z, FM); if (!door) flat(k, c - r, c + r, SILL, SILL + 0.30, Z, FM); else { flat(k, c - r, c - md, SILL, SILL + 0.30, Z, FM); flat(k, c + md, c + r, SILL, SILL + 0.30, Z, FM); }
        var top = SP + Math.sqrt(r * r - md * md) - 0.02; [-1, 1].forEach(function (s) { k.box(c + s * md - mw, c + s * md + mw, door ? 0 : SILL + 0.3, top, G, Z + 0.05, FM, { skip: "top bottom" }); });
      });
      apart(k, 22, function () {
        soffit(k, a4, G, Z, FM); jambs(k, c - r, c + r, SILL, SP, G, Z, FM); var e = r, y = door ? SP - 0.12 : SP + 0.26, h = door ? 0.09 : 0.26; [[c - e, c - md - mw], [c - md + mw, c + md - mw], [c + md + mw, c + e]].forEach(function (s, j) { if (door && j === 1) return; k.box(s[0], s[1], y - h, y + h, G, Z - 0.03, FM, { skip: "left right" }); });
        if (!door) [[c - e, c - md - mw], [c - md + mw, c + md - mw], [c + md + mw, c + e]].forEach(function (s) { var t = 0.11, Y0 = SILL + 0.3, Y1 = y - h; flat(k, s[0], s[0] + t, Y0, Y1, G + 0.07, FM); flat(k, s[1] - t, s[1], Y0, Y1, G + 0.07, FM); flat(k, s[0] + t, s[1] - t, Y0, Y0 + t, G + 0.07, FM); flat(k, s[0] + t, s[1] - t, Y1 - t, Y1, G + 0.07, FM); });
      });
      if (door) {      // the plain bronze door up the middle, and a light over it
        pane(k, c - r, c - md, SILL, SP, G, g, half(c, r).filter(function (p) { return p[0] <= c - md + 0.3; }), [c - 6, SILL]); pane(k, c + md, c + r, SILL, SP, G, g, half(c, r).filter(function (p) { return p[0] >= c + md - 0.3; }), [c - 6, SILL]); pane(k, c - md, c + md, 6.9, SP + 5.0, G, g, k.bow(c - md, c + md, SP + 5.0, SP + r - (SP + 5.0), 6), [c - 6, SILL]);
        apart(k, 23, function () { k.box(c - md, c + md, 6.62, 6.92, G, Z + 0.03, FM, { skip: "left right" }); flat(k, c - md + 0.12, c + md - 0.12, 0.12, 6.62, Z - 0.04, M.paint("#625e55", { rough: 0.5, grime: 0.5, metal: 0.25 })); k.box(c - md, c + md, 0, 0.12, G, Z + 0.35, M.paint("#8d8a80")); });
        k.fine(4, function () { each(22, function (j) { var g2 = j / 22 * 6.2832, r0 = 0.34 + 0.1 * (j % 2), r1 = 0.86 + 0.16 * Math.sin(j * 1.9); k.rod([c - 0.1 + Math.sin(g2) * r0, 3.85 + Math.cos(g2) * r0, Z - 0.03], [c - 0.1 + Math.sin(g2) * r1, 3.85 + Math.cos(g2) * r1, Z - 0.03], 0.028, M.paint("#8a8578", { rough: 0.4, metal: 0.3 }), { n: 3, r2: 0.012 }); }); }); k.rod([c + 1.18, 3.0, Z + 0.10], [c + 1.18, 4.0, Z + 0.10], 0.04, BZ, { n: 5 });
      } else pane(k, c - r, c + r, SILL, SP, G, g, a4);
    }
    // The way in: a deep brick porch behind the middle arch, bronze doors with a sun on them
    function entry(c, lit) {
      var D = -5, a3 = half(c, R3), F = 0.2, H = 7.25, dl = c - 3.03, dr = c + 3.03; k.box(c - R1, c + R1, 0, F, D, 0.02, M.pave("#a29a8a", { kind: "slab", size: 3 }), { skip: "bottom left right" });
      apart(k, 8, function () { soffit(k, a3, D, -0.68, M.paint("#8a6a52", { rough: 0.95, grime: 0.6 })); jambs(k, c - R3, c + R3, F, SP, D, -0.68, B); });
      apart(k, 9, function () { ring(k, half(c, R3 - 0.3), a3, D, FM, 0.3); [[c - R3, 0.36], [dl - 0.32, 0.32], [dr, 0.32], [c + R3 - 0.36, 0.36]].forEach(function (q) { k.box(q[0], q[0] + q[1], F, H + 0.2, D, D + 0.16, FM, { skip: "bottom" }); }); k.box(c - R3 + 0.3, c + R3 - 0.3, H, H + 0.42, D, D + 0.19, FM, { skip: "left right" }); [[c - R3 + 0.36, dl - 0.32], [dr + 0.32, c + R3 - 0.36]].forEach(function (s) { flat(k, s[0], s[1], F, F + 0.55, D + 0.10, B); k.box(s[0], s[1], F + 0.55, F + 0.85, D, D + 0.14, FM, { skip: "left right" }); k.box(s[0], s[1], 3.55, 3.95, D, D + 0.12, FM, { skip: "left right" }); }); });
      var g = glass(12, 10, 77, 0, lit, 0.6); pane(k, c - R3 + 0.2, c + R3 - 0.2, F + 0.6, SP, D + 0.03, g); pane(k, c - R3, c + R3, SP, SP + 0.01, D + 0.03, g, a3, [c - R3, F + 0.6]);
      // the doors: one picture over both, with the rays of the sun and the ring round them
      k.sign({ u: dl, y: F, w: 6.06, h: H - F, o: D + 0.10, thick: 0.02, color: "#6d5a3e", back: "#6d5a3e", res: 26, draw: function (c2, w, h) {
        var g2 = c2.createLinearGradient(0, 0, 0, h), x = w / 2, y = h * 0.565, i, R = w * 0.485; g2.addColorStop(0, "#5a4a33"); g2.addColorStop(0.55, "#75613f"); g2.addColorStop(1, "#66543a"); c2.fillStyle = g2; c2.fillRect(0, 0, w, h);
        for (i = 0; i < 90; i++) { c2.fillStyle = i % 2 ? "rgba(40,30,18,0.10)" : "rgba(190,160,110,0.07)"; c2.fillRect((i * 37.7) % w, (i * 53.3) % h, w * 0.07, h * 0.02); }
        c2.lineWidth = Math.max(1, w * 0.012); c2.strokeStyle = "rgba(38,28,16,0.75)"; c2.beginPath(); c2.arc(x, y, R, 0, 6.2832); c2.stroke(); c2.strokeStyle = "rgba(196,164,110,0.45)"; c2.beginPath(); c2.arc(x, y + w * 0.008, R * 0.985, 0, 6.2832); c2.stroke();
        for (i = 0; i < 72; i++) { var a = i / 72 * 6.2832, r0 = w * 0.15, r1 = w * (i % 2 ? 0.225 : 0.25); c2.strokeStyle = i % 2 ? "rgba(214,184,128,0.75)" : "rgba(40,28,16,0.8)"; c2.lineWidth = Math.max(1, w * 0.007); c2.beginPath(); c2.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c2.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c2.stroke(); }
        c2.fillStyle = "#1c150c"; c2.fillRect(x - w * 0.006, 0, w * 0.012, h); c2.fillStyle = "rgba(20,14,8,0.6)"; c2.fillRect(0, 0, w, h * 0.012); } });
      apart(k, 24, function () { [-1, 1].forEach(function (s) { var p = []; each(9, function (j) { var a = (j / 8) * Math.PI; p.push([c + s * (0.13 + Math.sin(a) * 0.70), F + (H - F) * 0.435 + Math.cos(a) * 0.70, D + 0.34]); }); k.tube(p, 0.085, M.bronze("#a5895a", { rough: 0.32 }), { n: 6 }); [p[0], p[8]].forEach(function (e) { k.rod(e, [e[0], e[1], D + 0.10], 0.06, BZ, { n: 5 }); }); }); });
      k.sign({ cut: true, text: "122", u: c - 0.75, y: H + 0.5, w: 1.5, h: 0.55, o: D + 0.06, color: "#b9a67c", font: "serif", weight: 400, res: 30 });
      k.light(c, 8.6, D + 2.4, "#ffc98a", 0.22, { down: true, r: 0.3 });
      // beside it: a tall tube of a lamp, a slot for papers, two hose couplings, an outlet
      var u = c + 10.42; k.fine(5, function () { k.lathe([[0.23, 8.70], [0.23, 10.24]], u, 0.38, glow("#ffe2b4", 1.5), { n: 10 }); }); apart(k, 25, function () { k.lathe([[0, 8.58], [0.25, 8.58], [0.25, 8.72]], u, 0.38, EDGE, { n: 10 }); k.lathe([[0.25, 10.22], [0.25, 10.34], [0, 10.36]], u, 0.38, EDGE, { n: 10 }); k.box(u - 0.10, u + 0.10, 8.75, 10.2, 0, 0.18, EDGE); });
      k.light(u, 9.47, 0.42, "#ffdca6", 0.085, { r: 0.35 }); k.halo(u, 9.47, 0.7, 1.4, "#ffdca6", 0.13);
      apart(k, 26, function () { k.box(c + 8.86, c + 10.83, 4.32, 4.80, 0, 0.07, M.bronze("#3a3631", { rough: 0.5 })); k.box(c + 9.02, c + 10.67, 4.50, 4.60, 0.07, 0.09, DARK, { skip: "left right" }); k.box(c + 8.48, c + 9.74, 2.46, 3.28, 0, 0.09, M.bronze("#4a4238", { rough: 0.45 })); [8.82, 9.40].forEach(function (x) { k.rod([c + x, 2.86, 0.09], [c + x, 2.86, 0.30], 0.17, M.bronze("#b9b2a2", { rough: 0.28 }), { n: 9, r2: 0.14, caps: true }); }); k.box(c + 6.80, c + 7.28, 2.72, 3.02, 0, 0.05, M.metal("#9a988f", { rough: 0.4 })); });
    }

    // Linn Street, then the end on College Street, the side on the alley, and the back
    arcade(147, [0, 1, 2, 3, 4, 5, 6].map(function (i) { return 13.5 + 20 * i; }), ["window", "window", "window", "entry", "window", "window", "window"], [0.03, 0.09, 0.03, 0.12, 0.13, 0.03, 0.06], 83.5);
    k.side("right", function (L) {
      arcade(L, [23], ["door"], [0.05]); apart(k, 27, function () { [11.2, 34.9].forEach(function (u) { k.box(u - 0.42, u + 0.42, 11.55, 12.37, 0, 0.05, M.metal("#a5a39b", { rough: 0.35 })); k.box(u - 0.27, u + 0.27, 11.70, 12.22, 0.05, 0.07, DARK); }); k.box(35.75, 36.15, 1.05, 1.75, 0, 0.10, M.metal("#8d8b84", { rough: 0.5 })); });
      k.box(21.0, 25.4, 0, 0.09, 0.02, 3.6, M.pave("#b0a898", { kind: "slab", size: 4 }), { skip: "bottom" }); bed(26.9, 47, 0, 3.4, 9); bed(0, 14.2, 0, 3.4, 5); var dk = [58, 70, 30], md = [104, 122, 50], pl = [168, 166, 92]; sward(k, 30.6, 47, 0.1, 3.9, 1.0, 5, 420, dk, md, pl, 26); sward(k, 30.9, 47.3, 0.05, 3.2, 2.1, 9, 380, dk, md, pl, 14); sward(k, 1, 14.4, 0.1, 3.2, 1.0, 13, 320, dk, md, pl, 10); sward(k, 0.6, 14.0, 0.05, 2.6, 2.1, 17, 280, dk, md, pl, 5);
      each(9, function (i) { tuft(k, 31.8 + i * 1.8 + k.between(-0.3, 0.3), 2.4 + (i % 2) * 0.5, k.between(2.5, 3.3), 2.0, 26, { m: GR, head: HD, every: 13 }); }); each(6, function (i) { tuft(k, 13.4 - i * 2.1, 2.5 + (i % 2) * 0.4, k.between(2.0, 2.6), 1.8, 22, { m: GR, head: HD, every: 22 }); });
      shrub(k, 2.4, 2.0, 1.1, 1.3);
    });
    k.side("left", function (L) {
      var a = 0.4, b = 5.2, h = 8.2; flat(k, 0, a, 0, h, 0, B); flat(k, b, L, 0, B0, 0, B, { cell: 4 }); flat(k, b, L, B0, SP, 0, S, { turn: true, cell: 4 }); flat(k, b, L, SP, h, 0, B, { cell: 4 }); flat(k, 0, L, h, S0, 0, B, { cell: 4 }); flat(k, 0, L, S0, TOP, 0.03, S, { turn: true, cell: 4 }); apart(k, 7, function () { flat(k, 0, L, S0 - 0.05, S0 + 0.02, 0.045, LINE, { cell: 8 }); });
      apart(k, 8, function () { jambs(k, a, b, 0, h, -1.3, 0, B); k.face([a, h, -1.3], [b, h, -1.3], [b, h, 0], [a, h, 0], DARK); }); apart(k, 9, function () { flat(k, a, b, 0, h, -1.3, M.paint("#35332f", { rough: 0.6, grime: 0.6 })); k.box(a + 0.9, a + 1.0, 0, 7.2, -1.3, -1.2, DARK); k.box(a, b, 7.2, 7.36, -1.3, -1.18, DARK, { skip: "left right" }); k.box(b - 0.5, b - 0.42, 2.9, 3.9, -1.3, -1.12, M.bronze("#9a948a", { rough: 0.35 })); });
      k.box(L - 22.4, L - 21.6, 11.5, 12.3, 0, 0.05, M.metal("#7d7b74", { rough: 0.4 })); k.box(L - 22.25, L - 21.75, 11.65, 12.15, 0.05, 0.07, DARK); k.box(8.2, 9.4, 3.6, 5.6, 0, 0.55, M.metal("#8a8982", { rough: 0.5 })); k.rod([8.8, 5.6, 0.2], [8.8, 14.4, 0.2], 0.07, M.metal("#8a8982"), { n: 5, long: 6 });
    });
    k.side("back", function (L) { k.wall({ u: [0, L], y: [0, TOP], m: M.brick(C, { h: 0.222, long: 5, mortar: 0.16, vary: 0.4 }), cell: 9, windows: k.rows(4, [30, 118], [5.4], 4, 3.4, { lit: 0, frame: FM, blind: 1, kind: "fixed", cols: 2 }) }); });
    // The joints that let the long wall move, halfway between the arches
    apart(k, 28, function () { [23.5, 43.5, 63.5, 83.5, 103.5, 123.5].forEach(function (u) { flat(k, u - 0.02, u + 0.02, 0.3, S0 - 0.05, 0.02, LINE, { cell: 8 }); }); });

    // the roof: a dark metal edge all the way round, gravel, and what stands on it well back from the street
    mould(k, [[147, -47], [0, -47], [0, 0], [147, 0], [147, -47]].slice(1), [[0.02, TOP - 0.02], [0.27, TOP - 0.02], [0.30, TOP + 0.36], [0.22, TOP + 0.44], [-0.55, TOP + 0.44], [-0.55, TOP + 0.24]], EDGE, { ends: false, cell: 6 });
    k.face([0.4, TOP + 0.26, -0.4], [146.6, TOP + 0.26, -0.4], [146.6, TOP + 0.26, -46.6], [0.4, TOP + 0.26, -46.6], M.grass("#837d72"), { cell: 7 }); k.box(0, 147, TOP - 0.02, TOP + 0.44, -47.3, -46.7, EDGE, { all: true, cell: 8 });
    [[31, -25, 1.0], [74, -30, 1.15], [112, -24, 0.95]].forEach(function (q) { k.vent(q[0], q[1], TOP + 0.5, q[2]); }); k.box(50, 53, TOP + 0.2, TOP + 1.5, -31, -28, M.metal("#8a8780", { rough: 0.6 })); [[20, -17], [44, -20], [92, -18], [127, -27]].forEach(function (p) { k.rod([p[0], TOP + 0.2, p[1]], [p[0], TOP + 1.9, p[1]], 0.16, M.metal("#6f6d68"), { n: 6, caps: true }); });

    // the bed along the wall: bark, small shrubs, and clumps of dry grass between the arches
    var BARK, GR, HD; function bed(u0, u1, o0, o1) { BARK = BARK || M.grass("#4b382a"); GR = GR || ["#6f8238", "#8a9446", "#a39a56", "#5f7031"].map(function (c) { return M.cloth(c, { through: 0.4 }); }); HD = HD || M.cloth("#b89c6a", { through: 0.5 }); k.face([u0, 0.07, o1], [u1, 0.07, o1], [u1, 0.34, o0 + 0.02], [u0, 0.34, o0 + 0.02], BARK, { cell: 4 }); }
    bed(0.6, 66.4, 0, 3.9); bed(80.8, 147, 0, 3.9); var DRY = ["#b39a63", "#c9b27c", "#8f8a4a", "#a08a52"].map(function (c) { return M.cloth(c, { through: 0.4 }); });
    [[5.7, 4.0, 0], [23.2, 4.3, 0], [44, 2.9, 0], [102.5, 3.2, 1], [104.2, 2.6, 0], [123.7, 3.6, 0], [141.8, 3.9, 0]].forEach(function (g) { tuft(k, g[0], 1.7, g[1], g[1] * 0.46, 78, { y: 0.15, m: g[2] ? GR : DRY, head: HD, every: 9 }); });
    [[12, 1.1], [16.4, 0.9], [31, 1.2], [35.6, 0.9], [38.4, 1.0], [51, 1.1], [57, 1.0], [88.1, 1.9], [91.5, 1.7], [95.6, 1.6], [99.7, 1.5], [107.7, 2.0], [115, 1.7], [119.3, 1.7], [127.1, 1.9], [130.8, 1.4], [135.8, 1.4]].forEach(function (s) { shrub(k, s[0], 2.0, s[1] * 0.72, s[1], { y: 0.12, size: 0.36, n: Math.round(27 * s[1] * s[1]) + 16, cols: ["#5a6f30", "#73863a", "#465a28", "#8a8f45"] }); });
    // the wall beside the lamp, lit closely enough for a round pool
    return function () {
      var L0 = 83.5, HF = NN / 2; patch(k, L0 - 10 + RO, L0 + 10 - RO, SP, S0, 0, B, 0.8);
      [[L0 - 10, HF], [L0 + 10, 0]].forEach(function (q) {
        var a = half(q[0], RO).slice(q[1], q[1] + HF + 1), b = half(q[0], R1).slice(q[1], q[1] + HF + 1), P = [], d = 0.22 * Math.round(Math.PI * 7.28 / NN / 0.22 * 4) / 4; each(9, function (j) { P.push(a.map(function (p) { return [p[0], mix(p[1], S0, Math.pow(j / 8, 1.35))]; })); }); mesh(k, P, 0, B);
        mesh(k, [b, b.map(function (p, i) { return [mix(p[0], a[i][0], 0.5), mix(p[1], a[i][1], 0.5)]; }), a], 0, RI, function (i, j) { return [j * 0.66, i * d]; });
      });
    };
  });

  // ---------- The Carnegie Apartments: three stories of dark mixed brick on a pale block ground floor, the crepe cafe under cobalt awnings
  // A folding cafe chair and table of rust-red slats
  function folding(k, u, o, turn, m) { k.at({ at: [u, 0, o], turn: turn }, function () { k.group(function () {
    [-0.62, 0.62].forEach(function (x) { k.rod([x, 0.02, 0.62], [x, 2.62, -0.72], 0.034, m, { n: 4 }); k.rod([x * 0.9, 0.02, -0.62], [x * 0.9, 1.5, 0.52], 0.034, m, { n: 4 }); }); each(4, function (i) { k.box(-0.62, 0.62, 1.44, 1.50, -0.52 + i * 0.27, -0.33 + i * 0.27, m, { all: true }); }); [1.98, 2.36].forEach(function (y) { var z = 0.62 - (y - 0.02) / 2.6 * 1.34; k.box(-0.64, 0.64, y, y + 0.24, z - 0.03, z + 0.03, m, { all: true }); }); k.rod([-0.6, 0.55, 0.36], [0.6, 0.55, 0.36], 0.026, m, { n: 3 }); }); }); }
  function bistro(k, u, o, m) { k.group(function () { k.lathe([[0, 2.32], [1.0, 2.32], [1.02, 2.36], [1.0, 2.40], [0, 2.40]], u, o, m, { n: 14 }); [-1, 1].forEach(function (a) { [-0.5, 0.5].forEach(function (z) { k.rod([u + a * 0.66, 0.02, o + z], [u - a * 0.55, 2.32, o + z * 0.8], 0.034, m, { n: 4 }); }); k.rod([u + a * 0.66, 0.05, o - 0.5], [u + a * 0.66, 0.05, o + 0.5], 0.03, m, { n: 3 }); }); }); }

  model("carnegie-apartments", { w: 59, h: 35.4, d: 60 }, function (k) {
    k.plot = [-20, 79, 0, 60];
    var BR = M.brick("#74513f", { h: 0.2335, long: 3, mortar: 0.8, vary: 0.66 }), BL = M.brick("#c9c3b5", { h: 0.86, long: 4, mortar: 0.5, vary: 0.16 }), CAP = M.stone("#a9a599", { h: 2, long: 2.6, relief: 0.10 }), ST = M.paint("#cfcabd", { rough: 0.9, grime: 0.25 }), CR = M.paint("#d3ccb9", { rough: 0.8, grime: 0.3 }), SOF = M.paint("#b7ae98", { rough: 0.9, grime: 0.4 }), GUT = M.paint("#8d8a7c", { rough: 0.5, metal: 0.3 }), BLK = M.paint("#1b1c1f", { rough: 0.45, grime: 0.15 }), BLUE = M.paint("#1450b4", { rough: 0.5, grime: 0.12 }), WF = M.paint("#26272a", { rough: 0.45 }), RUST = M.paint("#9b5c50", { rough: 0.6 }), DRK = M.paint("#121110", { rough: 1 });
    var W = 59, F1 = 49.3, B = -3, S2 = 54, D = -60, DS = -26, C0 = 10.27, C1 = 10.97, T0 = 30.7, YS = [13.1, 23.59], WH = 4.87, i;
    var LIT = [[0.05, 0.42, 0.07, 0.05, 0.26], [0.06, 0.05, 0.36, 0.09, 0.05]], HUE = [0.1, 0.55, 0.3, 0.2, 0.75];
    // windows of one floor and one wall: sash windows with a pale sill and a long pale lintel
    function sash(u, w, y, lit, hue, o) { k.window({ u: u, y: y, w: w, h: WH, kind: "sash", lit: lit, hue: hue, blind: [3, 1, 3, 2][Math.floor(k.rnd() * 4)], frame: WF, fw: 0.2, sill: false, deep: 0.24 }, o); apart(k, 8, function () { k.box(u - 0.08, u + w + 0.16, y - 0.38, y - 0.02, o - 0.1, o + 0.13, ST); }); apart(k, 9, function () { k.box(u - 0.57, u + w + 0.62, y + WH - 0.02, y + WH + 0.61, o - 0.1, o + 0.05, ST); }); }
    // a stretch of the upper wall; bays: [from, to] of the shallow recesses; ws: [u, width, column] of the windows
    function upper(L0, L, bays, ws, side) {
      function part(a, b, o) { var w = ws.filter(function (q) { return q[0] > a && q[0] < b; }), h = []; w.forEach(function (q) { YS.forEach(function (y) { h.push({ u: q[0], y: y, w: q[1], h: WH, deep: 0.34 }); }); }); k.wall({ u: [a, b], y: [C1, T0], o: o, m: BR, holes: h }); w.forEach(function (q) { YS.forEach(function (y, f) { sash(q[0], q[1], y, side ? [0.05, 0.3, 0.06][(q[2] + f) % 3] : LIT[f][q[2]], HUE[(q[2] + f * 2) % 5], o); }); }); }
      var at = L0; bays.forEach(function (b) { part(at, b[0], 0); apart(k, 2, function () { part(b[0], b[1], -0.33); }); apart(k, 3, function () { jambs(k, b[0], b[1], C1, T0, -0.33, 0, BR); k.face([b[0], T0 - 0.02, -0.33], [b[1], T0 - 0.02, -0.33], [b[1], T0 - 0.02, 0], [b[0], T0 - 0.02, 0], CR); }); at = b[1]; }); part(at, L, 0);
    }
    // ---- the street front. The right-hand bay stands three feet back
    upper(0, F1, [[2.62, 8.78], [21.51, 27.76], [40.48, 46.66]], [[4.05, 3.15, 0], [14.0, 2.48, 1], [23.12, 3.15, 2], [32.96, 2.48, 3], [42.07, 3.15, 4]]);
    k.wall({ u: [0, F1], y: [0, C0], m: BL, holes: [{ u: 9.46, y: 0.3, w: 11.57, h: 9.95, deep: 0.4 }, { u: 28.43, y: 0.45, w: 11.43, h: 9.8, deep: 0.4 }] });
    k.face([F1, 0, 0], [F1, 0, B], [F1, C0, B], [F1, C0, 0], BL); k.face([F1, C1, 0], [F1, C1, B], [F1, T0, B], [F1, T0, 0], BR); k.wall({ u: [F1, W], y: [0, C0], o: B, m: BL }); k.wall({ u: [F1, W], y: [C1, T0], o: B, m: BR });
    // ---- the side toward the old library, the back, and the side on the brick walk
    k.side("right", function () {
      upper(3, 26, [[11.4, 23.7]], [[18.2, 3.15, 1]], true); k.wall({ u: [3, 26], y: [0, C0], m: BL, holes: [{ u: 18.6, y: 0.2, w: 3.1, h: 7.3, deep: 0.4 }] }); k.wall({ u: [26, 60], y: [0, T0], o: S2 - W, m: BR, cell: 4.5, windows: [[32, 0], [41, 1], [50, 2]].reduce(function (a, q) { YS.forEach(function (y, f) { a.push({ u: q[0], y: y, w: 3.15, h: WH, kind: "sash", lit: (q[1] + f) % 3 === 1 ? 0.3 : 0.05, frame: WF, sill: false, deep: 0.24 }); }); return a; }, []) });
      apart(k, 11, function () { k.box(18.6, 21.7, 0.2, 7.5, -0.4, -0.2, M.paint("#4b4a4c", { rough: 0.6, grime: 0.4 })); k.box(18.75, 18.85, 3.0, 3.9, -0.2, -0.05, M.bronze("#a9a59a", { rough: 0.35 })); });
      var G = M.cloth("#4c7c6b", { through: 0.35 }); k.face([18.0, 8.2, 3.4], [22.4, 8.2, 3.4], [22.4, 10.1, 0.02], [18.0, 10.1, 0.02], G); k.face([22.4, 8.15, 3.37], [18.0, 8.15, 3.37], [18.0, 10.05, 0.02], [22.4, 10.05, 0.02], G); [18.05, 22.35].forEach(function (u) { k.rod([u, 8.2, 3.36], [u, 8.2, 0.05], 0.035, BLK, { n: 4 }); }); k.rod([18.0, 8.17, 3.4], [22.4, 8.17, 3.4], 0.04, BLK, { n: 4 });
      k.sign({ u: 5.25, y: 12.2, w: 4.5, h: 3.8, o: 0.02, thick: 0.10, back: "#d8602f", res: 30, draw: function (c, w, h, F) { c.fillStyle = "#e9a15c"; c.fillRect(0, 0, w, h); c.fillStyle = "#c9502c"; c.fillRect(w * 0.03, h * 0.035, w * 0.94, h * 0.93); c.fillStyle = "#ece9e2"; c.fillRect(w * 0.06, h * 0.60, w * 0.88, h * 0.28); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#f3efe6"; c.font = "700 " + h * 0.22 + "px " + F.serif; c.fillText("CARNEGIE", w / 2, h * 0.20, w * 0.84); c.fillStyle = "#17130f"; c.beginPath(); c.ellipse(w / 2, h * 0.455, w * 0.40, h * 0.105, 0, 0, 6.2832); c.fill(); c.fillStyle = "#f3efe6"; c.font = "700 " + h * 0.115 + "px " + F.serif; c.fillText("APARTMENTS", w / 2, h * 0.46, w * 0.66); c.fillStyle = "rgba(60,64,96,0.75)"; [0.67, 0.74, 0.81].forEach(function (y, i) { for (var x = 0.12; x < 0.86; x += 0.075) c.fillRect(w * x, h * y - h * 0.016, w * (0.045 + 0.02 * ((i * 7 + x * 40) % 2)), h * 0.034); }); } });
      k.sign({ u: 3.9, y: 8.2, w: 1.1, h: 1.55, o: 0, thick: 0.05, back: "#dfe3d2", res: 26, draw: function (c, w, h) { c.fillStyle = "#e6e8dc"; c.fillRect(0, 0, w, h); c.fillStyle = "#3b4550"; for (var i = 0; i < 6; i++) c.fillRect(w * 0.2, h * (0.22 + i * 0.1), w * 0.6 * (0.6 + 0.4 * ((i * 5) % 3) / 2), h * 0.04); c.fillStyle = "#9cb36a"; c.fillRect(0, h * 0.86, w, h * 0.14); } });
      k.box(14.1, 15.0, 11.4, 12.0, 0, 0.6, BLK); k.light(14.55, 11.4, 0.7, "#ffd9a2", 0.12, { down: true });
    });
    k.side("left", function (L) { k.wall({ u: [0, L], y: [0, C0], m: BL, cell: 6 }); k.wall({ u: [0, L], y: [C1, T0], m: BR, cell: 6, windows: [[14, 0], [31, 1], [47, 2]].reduce(function (a, q) { YS.forEach(function (y, f) { a.push({ u: q[0], y: y, w: 3.15, h: WH, kind: "sash", lit: (q[1] + f) % 3 ? 0.05 : 0.3, frame: WF, sill: false, deep: 0.24 }); }); return a; }, []) }); });
    k.side("back", function (L) { k.wall({ u: [W - S2, L], y: [0, T0], m: BR, cell: 9, windows: k.rows(4, [12, 52], YS, 3, WH, { lit: 0.05, blind: 1, frame: WF }) }); });
    // ---- the cap of the ground floor, the pale board under the eave, the deep eave and its gutter, all the way round
    var P = [[0, D], [0, 0], [F1, 0], [F1, B], [W, B], [W, DS], [S2, DS], [S2, D]];
    mould(k, P.slice(0, 7), [[0, C0], [0.27, C0], [0.27, C1 - 0.12], [0.18, C1], [0, C1 + 0.03]], CAP, { ends: false, cell: 4 }); mould(k, P, [[0, T0], [0.10, T0], [0.10, 31.62]], CR, { ends: false, cell: 5 }); apart(k, 14, function () { mould(k, P, [[0.10, 31.58], [0.5, 31.72], [1.62, 32.06]], SOF, { ends: false, cell: 5 }); }); mould(k, P, [[1.62, 32.06], [1.70, 32.10], [1.92, 32.42], [1.94, 32.72], [1.80, 32.74]], GUT, { ends: false, cell: 6 });
    // ---- a very low hipped roof, seen only from above
    var RF = M.shingle("#6f685f", { h: 0.42, vary: 0.3 }); k.fine(8, function () { k.hip({ u: [0, F1], o: [D, 0], y: 32.70, rise: 2.3, over: 1.8, inset: 25, m: RF, top: RF }); k.hip({ u: [26, W], o: [DS, B], y: 32.68, rise: 1.22, over: 1.8, m: RF }); k.hip({ u: [0, S2], o: [D, -22], y: 32.64, rise: 1.91, over: 1.8, m: RF }); });
    var TIN = M.metal("#9a9a96", { rough: 0.4 }); k.rod([45.6, 32.6, -9], [45.6, 36.6, -9], 0.26, TIN, { n: 8 }); k.lathe([[0.26, 36.4], [0.48, 36.5], [0.48, 36.95], [0.2, 37.2], [0, 37.2]], 45.6, -9, TIN, { n: 8 }); k.vent(24, -30, 34.7, 0.8); [[14, -16], [31, -40]].forEach(function (q) { k.rod([q[0], 33.4, q[1]], [q[0], 35.6, q[1]], 0.17, TIN, { n: 6, caps: true }); });

    // ---- the rust-red pipes: out of the gutter, down the brick, and out over the cap
    [[50.62, 0], [57.2, 1]].forEach(function (q) {
      var u = q[0], o = B + 0.24, lo = q[1] ? M.paint("#dfdfda", { rough: 0.5 }) : M.paint("#aaa599", { rough: 0.6 }); k.group(function () { apart(k, 15, function () {
        k.tube([[u, 32.2, B + 1.6], [u, 31.7, B + 1.3], [u, 31.1, o + 0.05], [u, 30.4, o]], 0.17, SOF, { n: 6 }); k.rod([u, 30.6, o], [u, 11.4, o], 0.17, RUST, { n: 6, long: 6 }); [27.6, 21, 14.6].forEach(function (y) { k.box(u - 0.27, u + 0.27, y, y + 0.14, B, o + 0.19, RUST); });
        k.tube([[u, 11.5, o], [u, 11.15, o + 0.05], [u, 10.8, o + 0.30], [u, 10.1, o + 0.28], [u + (q[1] ? 0.12 : 0), 8.0, o]], 0.17, lo, { n: 6 }); k.rod([u + (q[1] ? 0.12 : 0), 8.0, o], [u + (q[1] ? 0.12 : 0), 0.3, o], 0.17, lo, { n: 6, long: 6 }); if (q[1]) { k.box(u - 0.14, u + 0.38, 7.55, 7.95, B, o + 0.20, DRK); k.box(u - 0.14, u + 0.38, 5.2, 5.3, B, o + 0.20, lo); }
      }); }); });

    // ---- the cafe. Two fronts of black wood in cobalt frames
    function raised(a, b, y0, y1, z) { var f = 0.33, t = 0.10; apart(k, 16, function () { k.box(a, a + f, y0, y1, z, z + t, BLUE); k.box(b - f, b, y0, y1, z, z + t, BLUE); k.box(a + f, b - f, y0, y0 + f, z, z + t, BLUE, { skip: "left right" }); k.box(a + f, b - f, y1 - f, y1, z, z + t, BLUE, { skip: "left right" }); }); }
    function post(a, b, y0, y1, z) { apart(k, 17, function () { k.box(a, b, y0, y1, -0.4, z, BLUE); }); }
    function rail(a, b, y) { apart(k, 18, function () { k.box(a, b, y, y + 0.36, -0.2, 0.18, BLUE); }); }
    var TOP = 10.24, g = -0.14;
    k.shop({ u: [9.9, 20.6], y: [2.6, TOP], o: 0.02, frame: BLK, fw: 0.12, parts: ["glass 1"], bulk: 0, scene: "cafe", level: 0.52, deep: 26 }); k.shop({ u: [29.0, 32.2], y: [2.75, TOP], o: 0.02, frame: BLK, fw: 0.12, parts: ["glass 1"], bulk: 0, scene: "cafe", level: 0.78, deep: 26 }); k.shop({ u: [35.9, 39.3], y: [2.75, TOP], o: 0.02, frame: BLK, fw: 0.12, parts: ["glass 1"], bulk: 0, scene: "cafe", level: 0.78, deep: 26 });
    k.shop({ u: [32.9, 35.4], y: [0.5, 8.6], o: -0.05, frame: BLK, fw: 0.14, parts: ["glass 1"], bulk: 0.5, scene: "cafe", level: 0.78, deep: 26 });
    apart(k, 19, function () {      // the black parts between and under the glass
      k.box(9.92, 20.55, 0.3, 2.52, -0.4, 0, BLK); [[9.92, 10.4], [13.12, 13.76], [16.84, 17.58], [20.27, 20.55]].forEach(function (q) { k.box(q[0], q[1], 2.4, TOP, -0.3, 0.05, BLK); }); [13.44, 17.21].forEach(function (u) { k.box(u - 0.24, u + 0.24, 0, 2.5, -0.1, 0.10, BLK); });
      [[29.0, 32.2], [35.9, 39.3]].forEach(function (q) { k.box(q[0], q[1], 0.45, 2.66, -0.4, 0, BLK); }); [[29.04, 29.27], [31.95, 32.75], [35.42, 36.42], [38.94, 39.3]].forEach(function (q) { k.box(q[0], q[1], 0.45, TOP, -0.3, 0.05, BLK); }); k.box(32.75, 35.42, 7.5, TOP, -0.3, 0.02, BLK); k.box(32.75, 35.42, 0.3, 0.5, -0.4, 0.2, M.paint("#6b6a66"));
    });
    [[9.46, 9.92], [20.55, 21.03]].forEach(function (q) { post(q[0], q[1], 0.55, TOP, 0.11); }); [[28.43, 29.04], [39.28, 39.86]].forEach(function (q) { post(q[0], q[1], 0.75, TOP, 0.11); });
    [[9.92, 13.2], [13.66, 16.98], [17.46, 20.55]].forEach(function (q) { rail(q[0], q[1], 2.44); }); rail(29.04, 32.2, 2.60); rail(35.95, 39.28, 2.60); raised(10.45, 12.81, 0.62, 2.16, 0); raised(13.92, 16.57, 0.62, 2.16, 0); raised(17.75, 20.01, 0.64, 2.16, 0); raised(29.62, 31.72, 0.8, 2.3, 0); raised(36.6, 38.72, 0.8, 2.3, 0);
    k.rod([35.52, 3.5, 0.22], [35.52, 4.45, 0.22], 0.05, M.bronze("#c9c6bc", { rough: 0.3 }), { n: 5 });
    // what stands and hangs behind the glass: menus, a red sign that says open, a big plant, cups on the sill
    function sheet(u, y, w, h, c, seed) { k.sign({ u: u, y: y, w: w, h: h, o: -0.085, thick: 0.01, back: c, res: 22, draw: function (x, W2, H2) { var R = T.random(seed); x.fillStyle = c; x.fillRect(0, 0, W2, H2); x.fillStyle = "rgba(40,44,52,0.6)"; for (var i = 0; i < 9; i++) x.fillRect(W2 * 0.12, H2 * (0.12 + i * 0.085), W2 * (0.35 + 0.4 * R()), H2 * 0.035); } }); }
    sheet(36.72, 4.25, 0.95, 1.45, "#cfdcdc", 3); sheet(37.82, 4.72, 0.78, 1.0, "#d8dfda", 5); sheet(37.84, 3.42, 0.86, 1.2, "#c8a888", 8); sheet(31.0, 4.3, 0.85, 1.35, "#c9dbe2", 12);
    k.sign({ cut: true, text: "OPEN", u: 36.80, y: 5.92, w: 1.9, h: 0.70, o: -0.12, color: "#ff3b28", font: "plain", weight: 700, power: 5, res: 30, halo: 0 }); k.halo(37.7, 6.28, 0.3, 1.1, "#ff3a26", 0.30);
    [[10.9, 0.75], [15.0, 0.6], [19.4, 0.8]].forEach(function (q) { k.leaves({ at: [q[0], 3.25, -0.62], r: [q[1], 0.75, 0.3], n: 22, size: 0.26, m: leafs(["#46603a", "#5d7743"], "broad"), shell: 0.3 }); }); k.leaves({ at: [30.2, 4.3, -0.65], r: [0.8, 1.7, 0.3], n: 44, size: 0.3, m: leafs(["#5b6b3c", "#7a7f4a"], "broad"), shell: 0.3 });

    // ---- the awnings: three sheets of cobalt cloth to each, side by side on one bar
    var CL = M.cloth("#1557cf", { through: 0.55 }), BAR = M.paint("#123f92", { rough: 0.4 }); function awning(sheets, y0, a, b) {
      var out = 2.9, y1 = 10.18, n = 1; sheets.forEach(function (q) { apart(k, 20 + n++, function () { k.face([q[2], y0, out], [q[3], y0, out], [q[1], y1, 0.12], [q[0], y1, 0.12], CL); k.face([q[3], y0 - 0.05, out - 0.03], [q[2], y0 - 0.05, out - 0.03], [q[0], y1 - 0.05, 0.12], [q[1], y1 - 0.05, 0.12], CL); }); });
      apart(k, 24, function () { k.rod([a, y0 - 0.06, out + 0.02], [b, y0 - 0.06, out + 0.02], 0.085, BAR, { n: 6, long: 5 }); [a, b].forEach(function (u) { k.ball([u, y0 - 0.06, out + 0.02], 0.17, BAR, { n: 6 }); }); k.box(sheets[0][0] - 0.05, sheets[2][1] + 0.05, y1 - 0.02, y1 + 0.10, 0, 0.24, BAR); sheets.concat([[sheets[2][1], 0, sheets[2][3]]]).forEach(function (q) { var u = (q[0] + q[2]) / 2; k.rod([u, 7.75, 0.12], [u, y0 - 0.05, out], 0.04, BAR, { n: 4 }); k.rod([u, 7.7, 0.12], [u, y1, 0.12], 0.035, BAR, { n: 4 }); }); });
    }
    awning([[9.25, 13.18, 9.17, 13.28], [13.44, 16.89, 13.52, 17.05], [17.16, 21.05, 17.32, 21.35]], 8.22, 8.95, 21.75); awning([[28.37, 32.17, 28.21, 32.28], [32.45, 35.96, 32.52, 36.02], [36.2, 39.97, 36.3, 40.32]], 8.24, 27.9, 40.75);
    // the lamps over them, two dark lamps for the wall, eyes, vents, meters
    [[15.37, 0], [34.28, 1]].forEach(function (q) { var u = q[0]; k.box(u - 0.29, u + 0.29, C1 + 0.02, 11.52, 0, 0.42, ST); k.lathe([[0.10, 10.97], [0.24, 10.74]], u, 0.52, ST, { n: 8 }); k.light(u, 10.70, 1.5, "#ffd49a", 0.05, { down: true, r: 0.4 }); k.halo(u, 10.75, 0.7, 0.55, "#ffd9a0", 0.16); });
    [[5.94, 6.66], [43.21, 44.09]].forEach(function (q) { k.box(q[0], q[1], 11.52, 11.95, 0, 0.38, BLK); }); k.light(43.7, 11.3, 1.6, "#ffcf92", 0.028, { down: true, r: 0.4 }); var GR = M.paint("#a9a9a1", { rough: 0.6, grime: 0.5 }); [[41.15, 41.79, 21.39, 22.73], [41.93, 42.52, 11.04, 12.17]].forEach(function (q) { var o = q[2] > 20 ? -0.33 : -0.33, m = (q[2] + q[3]) / 2; k.box(q[0], q[1], q[2], m - 0.04, o, o + 0.32, GR); k.box(q[0], q[1], m + 0.04, q[3], o, o + 0.32, GR); [q[2] + 0.12, m + 0.14].forEach(function (y) { k.box(q[0] + 0.1, q[1] - 0.1, y, y + 0.30, o + 0.32, o + 0.33, M.metal("#4b4b48", { rib: 0.1, across: true }), { skip: "left right top bottom" }); }); });
    [[21.9, 19.0], [22.6, 29.6]].forEach(function (q) { k.box(q[0], q[0] + 0.42, q[1], q[1] + 0.34, -0.33, 0.22, ST); }); [5.02, 4.17].forEach(function (y) { k.box(40.2, 40.82, y, y + 0.70, 0, 0.26, GR); k.box(40.32, 40.70, y + 0.28, y + 0.58, 0.26, 0.28, DRK, { skip: "left right top bottom" }); }); k.rod([40.57, 2.8, 0], [40.57, 2.8, 0.14], 0.26, M.metal("#6a6a67", { rough: 0.4 }), { n: 10, caps: true }); k.box(24.1, 25.2, 11.9, 12.4, -0.33, -0.27, ST); k.box(54.95, 55.95, 12.0, 12.45, B, B + 0.05, ST); k.box(58.2, 58.8, 4.1, 4.5, B, B + 0.22, BLK);

    // ---- its name: a black board between the fronts, and a round one that hangs out over the sidewalk
    k.sign({ u: 22.44, y: 5.2, w: 4.33, h: 3.35, o: 0.02, thick: 0.10, back: "#17181a", res: 30, draw: function (c, w, h, F) { c.fillStyle = "#17181a"; c.fillRect(0, 0, w, h); c.strokeStyle = "#a88f57"; c.lineWidth = Math.max(1, w * 0.012); c.strokeRect(w * 0.05, h * 0.065, w * 0.90, h * 0.87); c.fillStyle = "#e0d3ae"; c.textAlign = "center"; c.textBaseline = "middle"; [["Cr\u00eapes", 0.27, 0.25], ["De Luxe", 0.53, 0.23], ["Caf\u00e9", 0.77, 0.22]].forEach(function (t) { c.font = "italic 600 " + h * t[2] + "px " + F.serif; c.fillText(t[0], w / 2, h * t[1], w * 0.8); }); } });
    var RU = 44.35, RY = 10.02, RO = 1.52, circle = []; each(20, function (i) { var a = i / 20 * 6.2832; circle.push([RO + Math.cos(a) * 1.05, RY + Math.sin(a) * 1.05]); }); k.extrude(circle, "u", RU - 0.09, RU + 0.09, M.paint("#1c1b1a", { rough: 0.5 })); k.box(RU - 0.22, RU + 0.22, 9.72, 10.36, 0, 0.12, BLK); k.rod([RU, 10.04, 0.1], [RU, 10.04, 0.55], 0.06, BLK, { n: 5 });
    [-1, 1].forEach(function (sd) { k.sign({ cut: true, u: 0, y: 0, w: 1.9, h: 1.9, res: 30, color: "#d8c79c", plane: function (a, b) { return [RU + sd * 0.11, RY - 0.95 + b, RO + (sd < 0 ? a - 0.95 : 0.95 - a)]; }, draw: function (c, w, h, F) { c.strokeStyle = "#a88f57"; c.lineWidth = Math.max(1, w * 0.03); c.beginPath(); c.arc(w / 2, h / 2, w * 0.45, 0, 6.2832); c.stroke(); c.fillStyle = "#e0d3ae"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "italic 600 " + h * 0.2 + "px " + F.serif; c.fillText("Cr\u00eapes", w / 2, h * 0.32, w * 0.7); c.fillText("De Luxe", w / 2, h * 0.52, w * 0.74); c.fillText("Caf\u00e9", w / 2, h * 0.71, w * 0.6); } }); });

    // ---- the tiled step at the door, and the rust-red tables
    var SB = M.paint("#1d4590", { rough: 0.6, grime: 0.6 }); k.box(31.3, 38.7, 0, 0.5, 0.1, 6.6, SB, { skip: "bottom back top" }); k.sign({ u: 0, y: 0, w: 7.4, h: 6.5, res: 13, thick: 0, back: "#8a8f8a", color: "#8a8f8a", plane: function (a, b) { return [31.3 + a, 0.505, 6.6 - b]; }, draw: function (c, w, h) { var R = T.random(77), nx = 20, ny = 12, i, j; for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var g2 = 0.8 + 0.25 * R(); c.fillStyle = "rgb(" + ((i + j) % 2 ? [38, 62, 118] : i % 4 === 1 ? [212, 190, 128] : [206, 202, 186]).map(function (v) { return Math.round(v * g2); }).join() + ")"; c.fillRect(i * w / nx, j * h / ny, w / nx + 1, h / ny + 1); } c.strokeStyle = "rgba(30,32,40,0.35)"; c.lineWidth = 1; for (i = 0; i <= nx; i++) { c.beginPath(); c.moveTo(i * w / nx, 0); c.lineTo(i * w / nx, h); c.stroke(); } } });
    var RD = M.paint("#a2503f", { rough: 0.55, grime: 0.2 }); bistro(k, 25.6, 5.3, RD); folding(k, 23.4, 4.9, 78, RD); folding(k, 27.7, 4.9, -84, RD); bistro(k, 45.9, 1.7, RD); folding(k, 43.7, 1.6, 82, RD); folding(k, 48.0, 1.7, -80, RD);
  });

  // ---------- more helpers
  // A plain frame round an opening, with bars at us and ys (each a place, or [place, width])
  function frame(k, u0, u1, y0, y1, o, m, q) {
    q = q || {}; var f = q.fw || 0.2, b = (q.bw || 0.12) / 2, z = q.z || 0.1, d = q.d || 0.14; k.group(function () { apart(k, q.layer || 21, function () {
      k.box(u0, u0 + f, y0, y1, o - d, o + z, m, { skip: "left bottom top back" }); k.box(u1 - f, u1, y0, y1, o - d, o + z, m, { skip: "right bottom top back" }); if (!q.open) k.box(u0 + f, u1 - f, y0, y0 + f, o - d, o + z, m, { skip: "left right bottom back" }); k.box(u0 + f, u1 - f, y1 - f, y1, o - d, o + z, m, { skip: "left right top back" });
      (q.us || []).forEach(function (u) { var c = b, a = y0 + f, e = y1 - f; if (u.length) { c = u[1] / 2; if (u.length > 2) { a = u[2]; e = u[3]; } u = u[0]; } k.box(u - c, u + c, a, e, o - d, o + z - 0.02, m, { skip: "top bottom back" }); }); (q.ys || []).forEach(function (y) { var c = b; if (y.length) { c = y[1] / 2; y = y[0]; } k.box(u0 + f, u1 - f, y - c, y + c, o - d, o + z - 0.04, m, { skip: "left right back" }); });
    }); });
  }
  // Shrubs that nobody clips: a dark heart, and sprays of leaves lying every way on it. [u, o, how wide, how high, leaves, heart]
  function shrubs(k, list, y, q) {
    q = q || {}; list.forEach(function (s, i) {
      var u = s[0], o = s[1], R = s[2], h = s[3], c = M.grass(s[5]), rows = [], j, l, w = T.random(70 + i), g0 = w() * 6; k.leaves({ at: [u, y, o], r: 1, n: 1, share: 4, keep: function () {
        for (j = 0; j < 3; j++) { rows.push([]); for (l = 0; l <= 7; l++) { var g = g0 + l / 7 * 6.2832, e = (j === 0 ? 0.88 : j === 1 ? 0.80 : 0.34) * (q.core || 1), d = [Math.sin(g), Math.cos(g)], f = Math.abs(d[0]) > Math.abs(d[1]) ? [d[0] > 0 ? 1 : -1, 0, 0] : [0, 0, d[1] > 0 ? 1 : -1]; rows[j].push(k.vert([u + d[0] * R * e, y + [-0.1, 0.50, 0.84][j] * h, o + d[1] * R * e], j < 2 ? f : [0, 1, 0], c, [l, j])); } }
        var top = k.vert([u, y + h * 0.90, o], [0, 1, 0], c, [3, 3]); for (l = 0; l < 7; l++) { for (j = 0; j < 2; j++) { k.tri(rows[j][l], rows[j][l + 1], rows[j + 1][l + 1]); k.tri(rows[j][l], rows[j + 1][l + 1], rows[j + 1][l]); } k.tri(rows[2][l], rows[2][l + 1], top); } return false; } });
      k.leaves({ at: [u, y + h * 0.34, o], r: [R * 0.92, h * 0.66, R * 0.92], n: Math.round((q.n || 15) * R * R + 14), size: 0.30 * R + 0.10, m: leafs(s[4], s[6] || "dense"), shell: 0.92, share: 4, keep: function (p) { return p[1] > y - 0.1; } });
    });
  }

  // ---------- The Masonic Temple: brick, with four Ionic columns of limestone, on a terrace behind a wall of split blocks
  model("masonic-temple", { w: 73, h: 46, d: 102 }, function (k) {
    k.plot = [-14, 86, 0, 44]; GRID = 4.2; k.fine(4.2, function () {
    var A = 8.2, B = 67.6, C = 37.9, F = -24, D = -102, G = 3.45, WT = 8.67, TOP = 43.45, ROOF = 41.3, X = 14.8, i;
    var BR = M.brick("#a7846b", { h: 0.2333, long: 3, mortar: 0.66, vary: 0.42 }), BL = M.brick("#c2a287", { h: 0.2333, long: 3, mortar: 0.66, vary: 0.42 }), BS = M.brick("#a7846b", { h: 0.2333, long: 3, stack: true, mortar: 0.6, vary: 0.42 }), BT = M.brick("#9c7864", { h: 0.2185, long: 3.1, mortar: 0.62, vary: 0.42 });
    var LS = M.paint("#cfc4ad", { rough: 0.9, grime: 0.42 }), LC = M.paint("#d3c8b1", { rough: 0.88, grime: 0.22 }), LB = M.stone("#cbc0a9", { h: 1.24, long: 3, relief: 0.05 }), LD = M.paint("#b3a893", { rough: 0.95, grime: 0.85 }), CO = M.paint("#a3a49f", { rough: 0.95, grime: 0.5 }), CP = M.pave("#aeaaa0", { kind: "slab", size: 5 }), BLK = M.paint("#1c1c1d", { rough: 0.5 }), BRZ = M.paint("#4a4138", { rough: 0.42, metal: 0.45, grime: 0.3 }), SASH = M.paint("#2e2a28", { rough: 0.6, grime: 0.2 });
    var SB = M.stone("#b9ab93", { h: 0.655, long: 2.3, relief: 0.13 }), SC = M.stone("#a99c86", { h: 0.6, long: 2.9, relief: 0.1 }), LUN = 7.28, PEB = M.grass("#7a705f"), i;
    function sash(u, y, w, h, lit, q) { var r = { u: u, y: y, w: w, h: h, kind: "sash", lit: lit, frame: SASH, fw: 0.2, sill: false, deep: 0.5, reveal: BL }; for (var x in q || {}) r[x] = q[x]; return r; }
    function tile(u0, u1, y0, y1, o, m) { apart(k, 8, function () { k.box(u0, u1, y0, y1, o - 0.3, o, m, { skip: "back" }); }); }

    // ---- the plain brick parts on either side: an arched window low, a square one over it, a small one in the banded attic
    [[A, C - X, C - 22.36, 0], [C + X, B, C + 22.36, 1]].forEach(function (s) {
      var a = s[0], b = s[1], c = s[2], r = s[3];
      k.wall({ u: [a, b], y: [G - 0.4, WT], o: F, m: BR, holes: [{ u: c - 2.15, y: 4.0, w: 4.3, h: 3.16, deep: 0.5, m: BL }] }); k.wall({ u: [a, b], y: [WT, TOP], o: F, m: BR, windows: [{ u: c - 2.24, y: 10.45, w: 4.48, h: 8.09, kind: "fixed", lit: 0.03, blind: 0, frame: SASH, fw: 0.24, sill: false, deep: 0.62, reveal: BL }, sash(c - 2.15, 24.0, 4.3, 5.6, r ? 0.05 : 0.02), sash(c - 2.05, 34.6, 4.1, 3.95, 0.02)] });
      frame(k, c - 2.0, c + 2.0, 10.7, 18.3, F - 0.52, SASH, { fw: 0.10, us: [[c, 0.10, 13.9, 17.1]], ys: [[17.15, 0.24], [13.78, 0.26]] });
      // the brick frame of the arched window, set out a little, and its patterned head with a stone lozenge
      var z = F + 0.17; apart(k, 11, function () { [[c - 2.87, c - 2.24], [c + 2.24, c + 2.87]].forEach(function (q) { k.box(q[0], q[1], 10.45, 19.4, F - 0.1, z, BR, { skip: "back bottom top" }); }); });
      var P = [], Q = [], n = 18; for (i = 0; i <= n; i++) { var g = Math.PI - i / n * Math.PI; P.push([c + 2.2 * Math.cos(g), 19.4 + 2.2 * Math.sin(g)]); Q.push([c + 2.87 * Math.cos(g), 19.4 + 2.87 * Math.sin(g)]); }
      apart(k, 12, function () { ring(k, P, Q, z, BS, 0.67); soffit(k, Q.slice().reverse(), F, z, BR); }); apart(k, 13, function () { for (i = 0; i < n; i++) { var p = P[i], q = P[i + 1], sg = i < n / 2 ? 1 : -1; k.face([p[0], 19.4, F + 0.05], [q[0], 19.4, F + 0.05], [q[0], q[1], F + 0.05], [p[0], p[1], F + 0.05], BR, { uv: [[p[0], 19.4], [q[0], 19.4], q, p].map(function (e) { var x = (e[0] - c) * sg, y = e[1] - 19.4; return [(x + y) * 0.7071, (y - x) * 0.7071]; }) }); } flat(k, c - 2.24, c + 2.24, 18.54, 19.4, F + 0.07, BS, { turn: true }); });
      apart(k, 14, function () { k.face([c, 20.05, F + 0.10], [c + 0.44, 20.6, F + 0.10], [c, 21.15, F + 0.10], [c - 0.44, 20.6, F + 0.10], LC); }); [c - 2.87, c + 2.21].forEach(function (u) { tile(u, u + 0.66, 18.30, 18.95, F + 0.24, LC); }); tile(c - 2.92, c + 2.92, 9.94, 10.45, F + 0.32, LS);
      // stone corners at the square windows
      tile(c - 2.85, c + 2.85, 23.48, 24.0, F + 0.18, LS); [[28.95, 29.85], [38.2, 38.85], [34.0, 34.6]].forEach(function (y, j) { [c - (j ? 2.65 : 2.75), c + (j ? 2.05 : 2.15)].forEach(function (u) { tile(u, u + 0.6, y[0], y[1], F + 0.16, LC); }); }); apart(k, 15, function () { flat(k, c - 2.05, c + 2.05, 34.02, 34.6, F + 0.10, BS, { turn: true }); });
      // the banded attic: five fields of brick that stand out a little, with dark joints between them
      [[34.26, 35.84], [35.98, 36.94], [37.08, 38.22], [38.36, 39.32], [39.46, 40.12]].forEach(function (y, j) { var m = j > 3 ? BS : BR; (j < 3 ? [[a, c - 2.66], [c + 2.66, b]] : [[a, b]]).forEach(function (q) { var l = q[0] === A ? A - 0.12 : q[0], e = q[1] === B ? B + 0.12 : q[1]; apart(k, 16 + j % 2, function () { k.box(l, e, y[0], y[1], F - 0.05, F + 0.13, m, { skip: "back left right" }); }); }); });
      // cellar: a stone lintel, a dark opening
      tile(c - 2.8, c + 2.8, 7.16, WT - 0.8, F + 0.10, LS); k.face([c - 2.2, 3.9, F - 0.45], [c + 2.2, 3.9, F - 0.45], [c + 2.2, 7.2, F - 0.45], [c - 2.2, 7.2, F - 0.45], M.paint(r ? "#23302a" : "#161514", { rough: 0.7, grime: 0.3 })); mould(k, r ? [[b, F - 1.5], [b, F]].reverse().concat([]) && [[a + 0.6, F], [b, F], [b, F - 6]] : [[a, F - 1.5], [a, F], [b - 0.6, F]], [[0, 7.85], [0.20, 7.85], [0.24, 7.93], [0.24, 8.5], [0.06, WT]], LS, { ends: false, cell: 5, layer: 2 });
    });
    k.group(function () { var DU = M.metal("#7e7e7c", { rough: 0.45 }); [[14.45, 5.75, 0.62], [16.4, 5.75, 0.92]].forEach(function (q) { [[1, 0.10], [0.72, 0.24], [0.44, 0.34], [0.2, 0.42]].forEach(function (s) { k.rod([q[0], q[1], F - 0.45], [q[0], q[1], F - 0.2 + s[1]], q[2] * s[0], DU, { n: 12, caps: true }); }); }); });       // two round vents fill the left one
    tile(A - 0.14, A + 2.22, WT, 10.74, F + 0.15, LS); k.face([A - 0.14, WT, F - 1.5], [A - 0.14, WT, F + 0.15], [A - 0.14, 10.74, F + 0.15], [A - 0.14, 10.74, F - 1.5], LS); apart(k, 3, function () { k.box(A + 0.45, A + 1.95, 8.95, 10.45, F + 0.15, F + 0.19, M.paint("#b5ab97", { rough: 0.95, grime: 0.6 }), { skip: "back" }); });      // the cornerstone

    // ---- the middle: brick behind the columns, stone round every opening
    k.wall({ u: [C - X, C + X], y: [WT, 28.6], o: F, m: BR, holes: [{ u: C - 2.82, y: 8.62, w: 5.64, h: 9.83, deep: 0.9, m: LS }, { u: C - 2.8, y: 23.92, w: 5.6, h: 4.1, deep: 0.5, m: LS }], windows: [-9.45, 9.45].reduce(function (a, u) { a.push({ u: C + u - 2.07, y: 10.49, w: 4.15, h: 8.05, kind: "fixed", lit: 0.03, frame: SASH, fw: 0.24, sill: false, deep: 0.62, reveal: LS }); a.push(sash(C + u - 2.08, 23.92, 4.16, 4.1, u > 0 ? 0.04 : 0.02, { reveal: LS })); return a; }, []) });
    k.wall({ u: [C - X, C + X], y: [G - 0.4, WT], o: F + 0.04, m: LB, windows: [{ u: C - 11.8, y: 3.7, w: 2.85, h: 3.45, kind: "fixed", lit: 0, frame: SASH, sill: false, deep: 0.4, reveal: LS }, { u: C + 8.95, y: 3.7, w: 2.85, h: 3.45, kind: "fixed", lit: 0, frame: SASH, sill: false, deep: 0.4, reveal: LS }] }); mould(k, [[C - X, F], [C + X, F]], [[0.04, 7.85], [0.24, 7.88], [0.24, 8.5], [0.06, WT]], LS, { ends: false, cell: 5, layer: 2 });
    [-1, 1].forEach(function (s) {
      var c = C + s * 9.45, z = F + 0.15, a = c - 2.92, b = c + 2.92, w = 2.075, P = [], n = 16; for (i = 0; i <= n; i++) { var g = Math.PI - i / n * Math.PI; P.push([c + 2.92 * Math.cos(g), 19.27 + 2.92 * Math.sin(g)]); }
      apart(k, 9, function () { flat(k, a, c - w, 9.84, 18.54, z, LS); flat(k, c + w, b, 9.84, 18.54, z, LS); flat(k, c - w, c + w, 9.84, 10.49, z, LS); flat(k, a, b, 18.54, 19.27, z, LS); k.fine(LUN, function () { for (i = 0; i < n; i++) k.face([P[i][0], 19.27, z], [P[i + 1][0], 19.27, z], [P[i + 1][0], P[i + 1][1], z], [P[i][0], P[i][1], z], LS); }); soffit(k, P.slice().reverse(), F, z, LS); k.face([a, 9.84, F], [a, 9.84, z], [a, 19.27, z], [a, 19.27, F], LS); k.face([b, 9.84, z], [b, 9.84, F], [b, 19.27, F], [b, 19.27, z], LS); });
      tile(a - 0.05, b + 0.05, 9.72, 10.05, z + 0.16, LS); frame(k, c - 1.84, c + 1.84, 10.72, 18.3, F - 0.52, SASH, { fw: 0.10, us: [[c, 0.10, 13.9, 17.1]], ys: [[17.15, 0.24], [13.78, 0.26]] });
      // the round head is carved: a medallion on a scrolled shield, acanthus leaves curling away on both sides, under a sunk arch
      k.fine(LUN, function () { k.sign({ cut: true, u: c - 2.2, y: 19.42, w: 4.4, h: 2.3, o: z + 0.02, lift: 0, res: 34, cell: 9, color: "#a99f8a", draw: function (x, W, H) {
        var f = W / 4.4, R = T.random(s > 0 ? 9 : 5), i, d, st = []; x.lineCap = "round"; for (d = -1; d < 2; d += 2) for (i = 0; i < 26; i++) { var g = 0.10 + 1.25 * R(), q = 0.78 + 0.98 * Math.pow(R(), 0.8), px = Math.cos(g) * q, py = Math.sin(g) * q; if (Math.hypot(px, py) > 1.78 || px < 0.62) continue; st.push([W / 2 + d * px * f, H * 0.93 - py * f, d * (0.4 + R() * 1.3), f * (0.17 + 0.13 * R())]); }
        [["rgba(66,58,46,0.60)", 0.035], ["rgba(246,238,218,0.62)", -0.030]].forEach(function (t) { x.strokeStyle = x.fillStyle = t[0]; x.save(); x.translate(t[1] * f, t[1] * f); x.lineWidth = f * 0.05; x.beginPath(); x.arc(W / 2, H * 0.97, f * 1.98, Math.PI * 1.04, Math.PI * 1.96); x.stroke();
          st.forEach(function (l) { x.save(); x.translate(l[0], l[1]); x.rotate(l[2]); x.beginPath(); x.moveTo(0, l[3]); x.quadraticCurveTo(l[3] * 0.62, 0, 0, -l[3]); x.quadraticCurveTo(-l[3] * 0.62, 0, 0, l[3]); x.globalAlpha = 0.55; x.fill(); x.globalAlpha = 1; x.restore(); });
          x.lineWidth = f * 0.075; x.beginPath(); x.arc(W / 2, H * 0.60, f * 0.37, 0, 6.2832); x.stroke(); x.beginPath(); x.moveTo(W / 2 - f * 0.56, H * 0.36); x.quadraticCurveTo(W / 2 - f * 0.36, H * 0.60, W / 2 - f * 0.58, H * 0.84); x.quadraticCurveTo(W / 2, H * 0.98, W / 2 + f * 0.58, H * 0.84); x.quadraticCurveTo(W / 2 + f * 0.36, H * 0.60, W / 2 + f * 0.56, H * 0.36); x.quadraticCurveTo(W / 2, H * 0.20, W / 2 - f * 0.56, H * 0.36); x.stroke(); x.restore(); }); } }); });
      apart(k, 9, function () { flat(k, c - 2.86, c - 2.08, 23.24, 28.6, F + 0.12, LS); flat(k, c + 2.08, c + 2.86, 23.24, 28.6, F + 0.12, LS); flat(k, c - 2.08, c + 2.08, 23.24, 23.92, F + 0.12, LS); flat(k, c - 2.08, c + 2.08, 28.02, 28.6, F + 0.12, LS); k.face([c - 2.86, 23.24, F], [c - 2.86, 23.24, F + 0.12], [c - 2.86, 28.6, F + 0.12], [c - 2.86, 28.6, F], LS); k.face([c - 2.86, 23.24, F], [c + 2.86, 23.24, F], [c + 2.86, 23.24, F + 0.12], [c - 2.86, 23.24, F + 0.12], LS); });
    });
    apart(k, 9, function () { flat(k, C - 3.5, C - 2.8, 23.3, 28.6, F + 0.12, LS); flat(k, C + 2.8, C + 3.5, 23.3, 28.6, F + 0.12, LS); flat(k, C - 2.8, C + 2.8, 23.3, 23.92, F + 0.12, LS); flat(k, C - 2.8, C + 2.8, 28.02, 28.6, F + 0.12, LS); }); [[-2.8, -0.5], [0.5, 2.8]].forEach(function (q, j) { k.window(sash(C + q[0], 23.92, 2.3, 4.1, j ? 0.02 : 0.05, { deep: 0.45 }), F); }); k.box(C - 0.5, C + 0.5, 23.92, 28.02, F - 0.5, F - 0.25, SASH, { skip: "back" });

    // ---- the doorway: stone, a small pediment, the name; bronze doors under a bronze shelf, dark hall behind
    var z0 = F + 0.22; apart(k, 10, function () {
      flat(k, C - 3.93, C - 2.82, 8.62, 18.45, z0, LC); flat(k, C + 2.82, C + 3.93, 8.62, 18.45, z0, LC); flat(k, C - 3.93, C + 3.93, 18.45, 20.42, z0, LC); jambs(k, C - 2.82, C + 2.82, 8.62, 18.45, F, z0, LS); k.face([C - 3.93, 8.62, F], [C - 3.93, 8.62, z0], [C - 3.93, 20.42, z0], [C - 3.93, 20.42, F], LS); k.face([C + 3.93, 8.62, z0], [C + 3.93, 8.62, F], [C + 3.93, 20.42, F], [C + 3.93, 20.42, z0], LS); soffit(k, [[C + 2.82, 18.45], [C - 2.82, 18.45]], F, z0, LS); });
    mould(k, [[C - 3.93, F], [C - 3.93, z0], [C + 3.93, z0], [C + 3.93, F]], [[0, 20.36], [0.10, 20.42], [0.10, 20.62], [0.30, 20.74], [0.30, 20.98], [0.02, 21.02]], LC, { ends: false, layer: 6 }); k.extrude([[C - 4.2, 21.0], [C + 4.2, 21.0], [C, 22.72]], "o", F, z0 + 0.10, LS, { caps: "front", open: [0] }); apart(k, 4, function () { [-1, 1].forEach(function (s) { k.extrude([[C + s * 4.25, 20.98], [C + s * 4.25, 21.22], [C, 22.98], [C, 22.70]], "o", F, z0 + 0.24, LC, { caps: "front" }); }); });
    apart(k, 10, function () { k.sign({ cut: true, u: C - 3.3, y: 18.9, w: 6.6, h: 1.05, o: z0 + 0.012, lift: 0, cell: 9, color: "#8b806b", res: 30, draw: function (x, W, H, FF) { x.font = "600 " + H * 0.62 + "px " + FF.serif; x.textAlign = "center"; x.textBaseline = "middle"; [["rgba(250,242,222,0.7)", 0.02], ["#8d826c", 0]].forEach(function (t) { x.fillStyle = t[0]; var L = "MASONIC TEMPLE".split(""), n = 0, w = L.map(function (ch) { var e = ch === " " ? H * 0.52 : x.measureText(ch).width; n += e; return e; }), g = (W * 0.96 - n) / 13, at = W * 0.02; L.forEach(function (ch, i) { x.fillText(ch, at + w[i] / 2 + t[1] * W / 6.6, H * 0.52 + t[1] * W / 6.6); at += w[i] + g; }); }); } }); });
    k.group(function () { apart(k, 7, function () { k.box(C - 3.25, C + 3.25, 16.5, 16.78, F - 0.3, F + 1.15, BRZ, { skip: "back" }); k.box(C - 3.05, C + 3.05, 16.08, 16.5, F - 0.3, F + 0.85, BRZ, { skip: "back top" }); k.box(C - 2.82, C - 2.36, 8.62, 16.1, F - 0.6, F + 0.30, BRZ, { skip: "back bottom top" }); k.box(C + 2.36, C + 2.82, 8.62, 16.1, F - 0.6, F + 0.30, BRZ, { skip: "back bottom top" }); k.box(C - 2.36, C + 2.36, 15.55, 16.1, F - 0.6, F + 0.05, BRZ, { skip: "back top left right" }); }); });
    frame(k, C - 2.82, C + 2.82, 16.78, 18.45, F - 0.55, BRZ, { fw: 0.24, layer: 6 }); pane(k, C - 2.6, C + 2.6, 16.9, 18.3, F - 0.6, glass(5.2, 9.4, 21, 0, 0.13, 0.35), null, [C - 2.6, 8.9]); pane(k, C - 2.4, C + 2.4, 8.7, 15.6, F - 0.62, glass(5.2, 9.4, 21, 0, 0.13, 0.35), null, [C - 2.6, 8.9]);
    [[-2.34, -0.03], [0.03, 2.34]].forEach(function (q, j) { frame(k, C + q[0], C + q[1], 8.66, 15.52, F - 0.55, BRZ, { fw: 0.25, z: 0.14, ys: [[9.0, 0.36], [12.35, 0.09]], layer: 6 }); k.box(C + (j ? 0.10 : -0.20), C + (j ? 0.20 : -0.10), 11.75, 12.75, F - 0.42, F - 0.26, M.bronze("#c0b48e", { rough: 0.3 })); });
    k.box(C - 4.3, C + 4.3, 8.0, 8.62, F - 0.7, F + 1.47, LS, { skip: "back bottom" });

    // ---- the four columns
    [-13.85, -5.03, 5.03, 13.85].forEach(function (d) {
      var u = C + d, o = F + 0.95, big = Math.abs(d) > 9; apart(k, 1, function () { k.box(u - 1.43, u + 1.43, 8.62, 9.12, o - 1.43, o + 1.43, LS, { skip: "bottom back" }); });
      if (big) { apart(k, 2, function () { k.box(u - 1.97, u + 1.97, 7.86, 9.11, F, F + 2.72, LS, { skip: "bottom back" }); k.box(u - 1.67, u + 1.67, G - 0.4, 7.86, F, F + 2.46, LB, { skip: "bottom back top" }); }); }
      k.fine(4, function () { k.lathe([[1.42, 9.12], [1.47, 9.27], [1.36, 9.46], [1.21, 9.55], [1.33, 9.70], [1.29, 9.86], [1.19, 9.94]], u, o, LC, { n: 13, from: -118, to: 118 }); }); k.fine(6, function () { k.lathe([[1.19, 9.94], [1.225, 14.6], [1.17, 19.6], [1.06, 24.0], [0.93, 27.0]], u, o, LC, { n: 13, from: -118, to: 118 }); }); apart(k, 3, function () { k.lathe([[0.93, 27.0], [1.0, 27.08], [0.94, 27.18], [1.0, 27.4], [1.2, 27.7]], u, o, LC, { n: 13, from: -118, to: 118 }); });
      apart(k, 4, function () { [-1, 1].forEach(function (s) { k.rod([u + s * 1.16, 27.80, o - 0.9], [u + s * 1.16, 27.80, o + 1.03], 0.48, LC, { n: 12, caps: true }); k.sign({ cut: true, u: u + s * 1.16 - 0.46, y: 27.34, w: 0.92, h: 0.92, o: o + 1.035, lift: 0, res: 30, color: "#8d826d", draw: function (x, w, h) { x.strokeStyle = "rgba(84,75,60,0.85)"; x.lineWidth = w * 0.075; x.beginPath(); for (var t = 0; t <= 46; t++) { var g = -Math.PI / 2 - s * t / 46 * Math.PI * 4.4, r = w * 0.43 * Math.pow(0.968, t); if (t) x.lineTo(w / 2 + Math.cos(g) * r, h / 2 + Math.sin(g) * r); else x.moveTo(w / 2 + Math.cos(g) * r, h / 2 + Math.sin(g) * r); } x.stroke(); x.fillStyle = "rgba(84,75,60,0.8)"; x.beginPath(); x.arc(w / 2, h / 2, w * 0.07, 0, 6.2832); x.fill(); } }); }); k.box(u - 1.16, u + 1.16, 27.84, 28.24, o - 0.9, o + 0.98, LC, { skip: "back left right" }); });
      apart(k, 5, function () { k.box(u - 1.52, u + 1.52, 28.24, 28.5, o - 1.0, o + 1.22, LC, { skip: "back" }); });
    });

    // ---- what they carry: two steps of stone, a plain frieze, a row of small teeth, a deep cornice
    var E = F + 1.95, EP = [[C - 14.9, F], [C - 14.9, E], [C + 14.9, E], [C + 14.9, F]]; k.face([C - 14.9, 28.5, F], [C + 14.9, 28.5, F], [C + 14.9, 28.5, E], [C - 14.9, 28.5, E], LS); mould(k, EP, [[0, 28.5], [0, 28.96], [0.05, 28.98], [0.05, 29.44], [0.17, 29.52], [0.17, 29.64], [0.02, 29.66], [0.02, 31.08], [0.22, 31.26], [0.28, 31.28], [0.28, 31.72], [1.12, 31.76], [1.12, 32.34], [1.28, 32.44], [1.42, 32.92], [1.42, 33.08]], LS, { ends: false, cell: 5 }); mould(k, EP, [[1.42, 33.08], [-0.9, 33.5]], LD, { ends: false, cell: 5, layer: 3 });
    [[C - 15.17, E + 0.29, 30.34, 0], [0, C - 15.19, 1.9, 1]].forEach(function (q) { k.sign({ cut: true, u: q[0], y: 31.30, w: q[2], h: 0.40, o: q[1], lift: 0, res: 26, color: "#8d826d", plane: q[3] ? function (a, b) { return [C - 15.19, 31.30 + b, F + 0.2 + a]; } : undefined, draw: function (x, w, h) { x.fillStyle = "rgba(52,46,38,0.88)"; var p = w / q[2] * 0.334, n = Math.round(w / p), j; for (j = 0; j < n; j++) x.fillRect((j + 0.12) * w / n, 0, w / n * 0.40, h * 0.9); } }); });

    // ---- the attic over it: stripes of brick and stone, three windows, a second cornice, a brick parapet one step higher than the sides
    var Z = F + 0.95; k.wall({ u: [C - X, C + X], y: [33.3, 39.35], o: Z, m: LS, windows: [sash(C - 11.78, 34.1, 4.66, 3.95, 0.02, { reveal: LS }), sash(C + 7.12, 34.1, 4.66, 3.95, 0.05, { reveal: LS }), sash(C - 2.75, 34.1, 5.5, 3.95, 0.02, { reveal: LS })] });
    apart(k, 9, function () { [[-X, -12.66], [-6.88, -3.43], [3.43, 6.88], [12.66, X]].forEach(function (q) { [[34.05, 34.74], [35.24, 35.83], [36.32, 36.98], [37.52, 38.05]].forEach(function (y) { flat(k, C + q[0], C + q[1], y[0], y[1], Z + 0.025, BR); }); }); });
    [[-1, C - X], [1, C + X]].forEach(function (s) { var f = s[0] < 0 ? function (y0, y1, m) { k.face([s[1], y0, F], [s[1], y0, Z], [s[1], y1, Z], [s[1], y1, F], m); } : function (y0, y1, m) { k.face([s[1], y0, Z], [s[1], y0, F], [s[1], y1, F], [s[1], y1, Z], m); }; f(33.3, 39.35, LS); f(40.3, 43.6, BR); }); k.wall({ u: [C - X, C + X], y: [40.2, 43.0], o: Z, m: BR }); flat(k, C - X, C + X, 43.0, 43.52, Z, BS, { turn: true });
    mould(k, [[C - X, F], [C - X, Z], [C + X, Z], [C + X, F]], [[0, 39.27], [0.12, 39.35], [0.16, 39.60], [0.46, 39.77], [0.50, 40.07], [0.50, 40.19], [0, 40.41]], LS, { ends: false, cell: 5, layer: 2 });
    k.fine(6, function () {
      k.box(C - X - 0.12, C + X + 0.12, 43.52, 43.98, F - 0.35, Z + 0.14, LC); [[A - 0.12, C - X - 0.12], [C + X + 0.12, B + 0.12]].forEach(function (q) { k.box(q[0], q[1], TOP - 0.38, TOP, F - 1.05, F + 0.14, LC); flat(k, q[0] + 0.12, q[1] - 0.12, 42.62, 43.2, F + 0.02, BS, { turn: true }); });
      // ---- flat roof, the insides of the parapets, their stone caps
      var RF = M.grass("#8d8a83"); k.face([A + 0.9, ROOF, F - 1], [B, ROOF, F - 1], [B, ROOF, D + 1], [A + 0.9, ROOF, D + 1], RF); k.face([B, ROOF, -50], [72.1, ROOF, -50], [72.1, ROOF, D + 1], [B, ROOF, D + 1], RF); k.face([72.1, ROOF, D + 1], [A + 1, ROOF, D + 1], [A + 1, TOP - 0.3, D + 1], [72.1, TOP - 0.3, D + 1].slice(), BR); k.face([A + 1, ROOF, D + 1], [72.1, ROOF, D + 1], [72.1, TOP - 0.3, D + 1], [A + 1, TOP - 0.3, D + 1], BR);
      k.face([72.1, ROOF, D + 1], [72.1, ROOF, -50], [72.1, TOP - 0.3, -50], [72.1, TOP - 0.3, D + 1], BR); k.face([B - 0.9, ROOF, -50], [B - 0.9, ROOF, F - 1], [B - 0.9, TOP - 0.3, F - 1], [B - 0.9, TOP - 0.3, -50], BR); k.face([A + 0.9, ROOF, F - 1], [A + 0.9, ROOF, D + 1], [A + 0.9, TOP - 0.3, D + 1], [A + 0.9, TOP - 0.3, F - 1], BR); k.face([B, ROOF, F - 1], [A + 0.9, ROOF, F - 1], [A + 0.9, 43.2, F - 1], [B, 43.2, F - 1], BR);
      [[A - 0.12, A + 1, D - 0.12, F - 1], [A, 73.12, D - 0.12, D + 1.05], [72, 73.12, D, -49], [B - 1, B + 0.12, -50, F - 1], [B, 73.12, -50.05, -48.88]].forEach(function (q) { k.box(q[0], q[1], TOP - 0.34, TOP + 0.02, q[2], q[3], LC); });
    });
    // what stands on the roof
    k.chimney(9.6, -68, ROOF, 47.4, { w: 3.4, m: BR }); k.box(41, 46.4, ROOF, 46.2, -38, -33, M.metal("#a4a49f", { rough: 0.5, rib: 0.5 })); k.vent(24, -46, ROOF, 1.5); k.vent(52, -58, ROOF, 1.8); k.box(26, 34, ROOF, 44.8, -76, -68, M.metal("#8c8c88", { rough: 0.5, rib: 0.6 })); [[18, -40], [31, -58], [58, -80]].forEach(function (q) { k.rod([q[0], ROOF, q[1]], [q[0], ROOF + 1.7, q[1]], 0.2, M.metal("#8f8f8a"), { n: 6, caps: true }); });

    // ---- the plain tower on the left, of a smaller brick, and the low entry beside it
    var TF = -25.5, TB = -34, TT = 45.7; k.wall({ u: [0, A], y: [0, TT], o: TF, m: BT, cell: 4 }); k.fine(5, function () { k.box(-0.1, A + 0.1, TT, TT + 0.32, TB - 0.1, TF + 0.1, M.metal("#8b8b88", { rough: 0.5 })); k.face([A, 40, TF], [A, 40, TB], [A, TT, TB], [A, TT, TF], BT); k.face([A, 0, TB], [0, 0, TB], [0, TT, TB], [A, TT, TB], BT); });
    var LO = -6.0, LF = -25.55, LH = 12.3; k.wall({ u: [LO, 0], y: [0, LH], o: LF, m: BT, holes: [{ u: -4.4, y: 0.1, w: 3.6, h: 7.2, deep: 0.55, m: LS }] }); k.fine(5, function () { k.box(LO - 0.1, 0, LH, LH + 0.34, -37, LF + 0.12, LC); });
    apart(k, 9, function () { k.box(-5.2, -4.4, 0.05, 8.5, LF - 0.1, LF + 0.10, LS, { skip: "back bottom" }); k.box(-0.8, -0.05, 0.05, 8.5, LF - 0.1, LF + 0.10, LS, { skip: "back bottom" }); k.box(-4.4, -0.8, 7.3, 8.5, LF - 0.1, LF + 0.10, LS, { skip: "back left right" }); }); k.door({ u: -4.4, y: 0.1, w: 3.6, h: 7.2, o: LF - 0.4, m: M.paint("#34302d", { rough: 0.45, metal: 0.3 }), frame: M.paint("#2a2725", { rough: 0.45 }), panes: 1, lit: 0.07 });
    k.sign({ u: -5.25, y: 8.72, w: 4.7, h: 2.5, o: LF + 0.10, thick: 0.34, back: "#dfe3e4", res: 28, draw: function (c, w, h, FF) { c.fillStyle = "#e6e8e6"; c.fillRect(0, 0, w, h); c.strokeStyle = "#7d93b8"; c.lineWidth = Math.max(1, h * 0.02); c.strokeRect(w * 0.03, h * 0.05, w * 0.94, h * 0.90); c.fillStyle = "#27477f"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 " + h * 0.34 + "px " + FF.serif; c.fillText("MASONIC", w / 2, h * 0.31, w * 0.86); c.fillText("BUILDING", w / 2, h * 0.70, w * 0.86); } });
    k.sign({ u: 0.95, y: 6.8, w: 2.45, h: 3.9, o: TF + 0.02, thick: 0.08, back: "#e4e5e1", res: 26, draw: function (c, w, h) { c.fillStyle = "#e9e9e4"; c.fillRect(0, 0, w, h); var R = T.random(12); c.fillStyle = "#3c4148"; for (var y = 0.10; y < 0.92; y += 0.058) { var l = 0.36 + 0.5 * R(); c.fillRect(w * (0.5 - l / 2), h * y, w * l, h * (y < 0.2 ? 0.034 : 0.022)); } c.strokeStyle = "#9aa0a6"; c.lineWidth = 1; c.strokeRect(w * 0.03, h * 0.02, w * 0.94, h * 0.96); } });
    // the big white lozenge of four plain panels
    k.group(function () { apart(k, 13, function () { var c = [4.35, 31.0], r = 3.45, wh = M.paint("#d6d9da", { rough: 0.45, grime: 0.22 }); k.extrude([[c[0], c[1] - r], [c[0] + r, c[1]], [c[0], c[1] + r], [c[0] - r, c[1]]], "o", TF + 0.12, TF + 0.62, M.paint("#a98f74", { rough: 0.7 }), { caps: false }); [[0, 1, 0], [1, 0, 1], [0, -1, 2], [-1, 0, 3]].forEach(function (q) { var x = c[0] + q[0] * r / 2, y = c[1] + q[1] * r / 2, s = r / 2 - 0.07; k.face([x, y - s, TF + 0.6], [x + s, y, TF + 0.6], [x, y + s, TF + 0.6], [x - s, y, TF + 0.6], q[2] % 2 ? wh : M.paint("#cfd4d8", { rough: 0.45, grime: 0.3 })); }); k.face([c[0], c[1] - r, TF + 0.57], [c[0] + r, c[1], TF + 0.57], [c[0], c[1] + r, TF + 0.57], [c[0] - r, c[1], TF + 0.57], M.paint("#4b4d50")); }); }); k.box(4.2, 4.5, 28, 34, TF, TF + 0.13, BLK);

    // ---- the long plain wall on the drive, with its small windows and the fire escape
    k.side("left", function (L) {
      var a = 66, wn = [], o = -A, at = function (u, y, w, h, l) { wn.push({ u: u, y: y, w: w, h: h, kind: "sash", lit: l || 0.02, blind: 1, frame: SASH, sill: false, deep: 0.3, reveal: BL }); };
      [[46.2, 0], [39.8, 1], [33.5, 2]].forEach(function (q) { at(q[0], 34.7, 2.65, 3.9, 0.02); at(q[0], 25.6, 2.65, 3.9, q[1] === 1 ? 0.12 : 0.02); at(q[0], 13.2, 2.65, 5.0, 0.02); }); at(63.5, 34.7, 2.6, 3.9); at(15.2, 33.4, 3.3, 5.4); at(15.2, 23.8, 3.3, 5.6); at(24, 13.2, 2.65, 5.0); at(8, 13.2, 2.65, 5.0);
      k.wall({ u: [0, L + TB], y: [0, TOP], o: o, m: BR, cell: 7, windows: wn }); k.wall({ u: [L + TF, L + F], y: [0, TOP], o: o, m: BR }); k.wall({ u: [L + TB, L + TF], y: [0, TT], m: BT, cell: 5 }); k.wall({ u: [L - 37, L + LF], y: [0, LH], o: -LO, m: BT, cell: 5 });
      [[34.26, 35.84], [35.98, 36.94], [37.08, 38.22], [38.36, 39.32], [39.46, 40.12]].forEach(function (y, j) { apart(k, 16 + j % 2, function () { k.box(L + TF, L + F + 0.13, y[0], y[1], o - 0.05, o + 0.12, j > 3 ? BS : BR, { skip: "back left right" }); }); });
      var DK = M.paint("#33251f", { rough: 1 }); k.fine(9, function () { [34.2, 35.9, 37.0, 38.3, 39.4].forEach(function (y) { [[0, 15.1], [18.6, 33.4], [36.3, 39.7], [42.6, 46.1], [48.95, 63.4], [66.2, 68]].forEach(function (q) { if (y > 34.5 && y < 38.6 || q[1] - q[0] > 0) k.face([q[0], y - 0.05, o + 0.02], [q[1], y - 0.05, o + 0.02], [q[1], y + 0.05, o + 0.02], [q[0], y + 0.05, o + 0.02], DK); }); }); });
      apart(k, 8, function () { wn.forEach(function (w) { if (w.y < 20) return; [[-0.55, -0.55], [w.w, -0.55], [-0.55, w.h - 0.1], [w.w, w.h - 0.1]].forEach(function (c) { flat(k, w.u + c[0], w.u + c[0] + 0.55, w.y + c[1], w.y + c[1] + 0.62, o + 0.035, LC); }); }); k.box(55.4, 56.5, 40.0, 41.0, o, o + 0.05, LC, { skip: "back" }); k.box(55.7, 56.2, 40.25, 40.75, o + 0.05, o + 0.06, BLK, { skip: "back" }); });
      k.group(function () { k.box(13.6, 20.2, 33.2, 33.3, o, o + 3, BLK); k.rail({ from: [13.6, o + 3], to: [20.2, o + 3], y: 33.3, h: 3.2, m: BLK, gap: 0.8 }); k.rail({ from: [13.6, o], to: [13.6, o + 3], y: 33.3, h: 3.2, m: BLK, gap: 1 }); k.rail({ from: [20.2, o], to: [20.2, o + 3], y: 33.3, h: 3.2, m: BLK, gap: 1 }); [14, 19.8].forEach(function (u) { k.rod([u, 33.2, o + 2.8], [u, 30.2, o], 0.07, BLK, { n: 4 }); }); [18.9, 20.0].forEach(function (u) { k.rod([u, 33.2, o + 0.6], [u, 14, o + 0.6], 0.05, BLK, { n: 4 }); }); for (var y = 14.6; y < 33; y += 1.25) k.rod([18.9, y, o + 0.6], [20.0, y, o + 0.6], 0.035, BLK, { n: 3 }); });
    });
    // ---- the side toward the church, the part of the house that is set back there, and the back
    k.side("right", function (L) { var o = B - 73; k.wall({ u: [24, 49], y: [0, TOP], o: o, m: BR, cell: 7, windows: [sash(29, 25.6, 3, 4, 0.02, { sill: LS }), sash(40, 25.6, 3, 4, 0.05, { sill: LS }), sash(29, 12, 3, 5, 0.02, { sill: LS }), sash(40, 12, 3, 5, 0.02, { sill: LS })] }); k.wall({ u: [49, L], y: [0, TOP], m: BR, cell: 8, windows: [sash(58, 25.6, 3, 4, 0.02, { sill: LS }), sash(74, 25.6, 3, 4, 0.02, { sill: LS }), sash(90, 25.6, 3, 4, 0.05, { sill: LS })] }); });
    k.wall({ u: [B, 73], y: [0, TOP], o: -49, m: BR, cell: 5, windows: [sash(68.4, 25.6, 2.8, 4, 0.02, { sill: LS }), sash(68.4, 12, 2.8, 5, 0.02, { sill: LS })] });
    k.side("back", function (L) { k.wall({ u: [0, L - A], y: [0, TOP], m: BR, cell: 9, windows: k.rows(4, [10, 57], [13, 25.6], 3, 4.6, { lit: 0.03, blind: 1, frame: SASH }) }); });

    // ---- the terrace: a wall of split blocks round two beds, stairs of concrete in two flights
    var arc = function (cx, cz, r, a0, a1, n) { var p = [], j; for (j = 0; j <= n; j++) { var g = mix(a0, a1, j / n) * Math.PI / 180; p.push([cx + r * Math.sin(g), cz + r * Math.cos(g)]); } return p; };
    var PL = [[10.9, F]].concat(arc(12.5, -1.9, 1.6, -90, 0, 4), [[27.5, -0.3]], arc(27.5, -5.3, 5.0, 12, 72, 5), [[32.85, -4.6]]), PR = [[42.95, -4.6]].concat(arc(48.3, -5.3, 5.0, -72, -12, 5)).concat([[48.3, -0.3], [71.3, -0.3]], arc(71.3, -1.9, 1.6, 15, 90, 4), [[72.9, F]]);
    [PL, PR].forEach(function (p) { mould(k, p, [[0, 0], [-0.22, 3.28]], SB, { ends: false, cell: 5, layer: 1 }); mould(k, p, [[-0.24, 3.28], [-0.06, 3.28], [-0.06, 3.62], [-0.98, 3.62], [-0.98, 3.3]], SC, { ends: false, cell: 6, layer: 2 }); });
    k.fine(6, function () { [PL, PR].forEach(function (p, j) { var q = p.slice(1, -1).map(function (e) { return [e[0], Math.min(e[1] - 0.4, -1.0)]; }); q = j ? [[43.2, -5.0]].concat(q, [[72.3, F]], [[43.6, F]]) : [[11.5, F]].concat(q, [[32.6, -5.0], [32.2, F]]); k.extrude(q, "y", G - 0.4, G, PEB, { caps: "front", open: q.map(function (e, i) { return i; }) }); }); });
    k.fine(4, function () { k.face([LO, 0.05, LF], [10.9, 0.05, LF], [10.9, 0.05, 0], [LO, 0.05, 0], CP); });
    // lower flight and its sloping cheeks
    var LA = 3.66, f1 = -2.2, t1 = 1.04, U0 = C - 4.4, U1 = C + 4.4; for (i = 0; i < 7; i++) apart(k, 30 + i % 3, function () { k.box(U0, U1, i * LA / 7, (i + 1) * LA / 7, f1 - i * t1 - (i === 6 ? 0.1 : t1 + 0.1), f1 - i * t1, CO, { skip: "back bottom left right" }); });
    [[U0 - 0.72, U0], [U1, U1 + 0.72]].forEach(function (q) { k.extrude([[f1 + 0.55, 0], [f1 + 0.55, 0.95], [f1 - 6 * t1 + 0.2, LA + 0.42], [f1 - 6 * t1 - 1.0, LA + 0.42], [f1 - 6 * t1 - 1.0, 0]], "u", q[0], q[1], CO); });
    // landing, upper flight, the two stone piers with their lamps
    var f2 = -14.2, L0 = f1 - 6 * t1; k.fine(3, function () { k.face([U0 - 0.6, LA, L0], [U1 + 0.6, LA, L0], [C + 6.3, LA, f2 - 1], [C - 6.3, LA, f2 - 1], CO); [-1, 1].forEach(function (s) { var a = [C + s * 5.12, L0 - 1.0], b = [C + s * 6.32, f2]; k.face(s < 0 ? [b[0], LA - 0.5, b[1]] : [a[0], LA - 0.5, a[1]], s < 0 ? [a[0], LA - 0.5, a[1]] : [b[0], LA - 0.5, b[1]], s < 0 ? [a[0], LA, a[1]] : [b[0], LA, b[1]], s < 0 ? [b[0], LA, b[1]] : [a[0], LA, a[1]], CO); }); });
    for (i = 0; i < 9; i++) apart(k, 30 + i % 3, function () { var w = i === 0 ? 6.25 : i === 1 ? 5.3 : 4.45, y0 = LA + i * 4.96 / 9, y1 = LA + (i + 1) * 4.96 / 9; k.box(C - w, C + w, y0, y1, f2 - (i + 1) * t1 - 0.1, f2 - i * t1, i > 6 ? LS : CO, { skip: "back bottom" + (i > 1 ? " left right" : "") }); });
    [-1, 1].forEach(function (s) {
      var u = C + s * 5.3; apart(k, 24, function () { k.box(u - 0.85, u + 0.85, G - 0.3, 8.36, F + 0.1, f2 - 0.42, LB, { skip: "back bottom top" }); k.box(u - 0.95, u + 0.95, 8.36, WT, F + 0.1, f2 - 0.32, LS, { skip: "back" }); });
      if (s < 0) k.sign({ u: u - 0.62, y: 7.0, w: 1.24, h: 1.05, o: f2 - 0.42, thick: 0.06, back: "#1b1a1b", res: 30, draw: function (c, w, h, FF) { c.fillStyle = "#1d1b1c"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8a7a63"; c.lineWidth = 1; c.strokeRect(w * 0.05, h * 0.06, w * 0.9, h * 0.88); c.fillStyle = "#cdbfa2"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 " + h * 0.36 + "px " + FF.serif; c.fillText("312", w / 2, h * 0.34); c.font = "500 " + h * 0.2 + "px " + FF.serif; c.fillText("E. COLLEGE", w / 2, h * 0.72, w * 0.82); } });
      var o = -15.7; k.group(function () { k.lathe([[0.62, WT], [0.60, 8.85], [0.36, 8.98], [0.24, 9.25], [0.20, 9.5], [0.16, 11.9], [0.24, 12.0], [0.24, 12.12], [0.15, 12.2], [0.15, 12.5], [0.32, 12.72], [0.30, 12.85]], u, o, BLK, { n: 8 }); });
      // handrails of black pipe
      k.group(function () { var x = C + s * 4.76, y = LA + 0.42; k.tube([[x, y, L0 - 0.7], [x, y + 3.0, L0 - 0.7], [x, 0.95 + 2.9, f1 + 0.3], [x, 0.95, f1 + 0.3]], 0.075, BLK, { n: 5 }); k.rod([x, y + 1.6, L0 - 0.7], [x, 2.45, f1 + 0.3], 0.05, BLK, { n: 4 }); k.ball([x, y + 3.05, L0 - 0.7], 0.14, BLK, { n: 6 }); x = C + s * 4.28; k.tube([[x, 8.6, F + 2.2], [x, 11.4, F + 2.2], [x, 7.6, f2 - 0.9], [x, 5.0, f2 - 0.9]], 0.06, BLK, { n: 5 }); });
    });

    // ---- planting: dark spreading evergreens along the blocks, rounded ones on the right, small things among the pebbles
    var DKG = ["#3d5232", "#4a613a", "#34462b"], LTG = ["#5f743a", "#73863f", "#4e6230"], MIX = ["#82895a", "#96906a", "#6b7440"], SED = ["#8f7f62", "#a3906c", "#77704a"], K1 = "#2b3722", K2 = "#363f22", K3 = "#4a4830";
    shrubs(k, [[14.6, -4.4, 2.0, 2.4, DKG, K1], [18.6, -3.4, 2.1, 2.5, DKG, K1], [22.4, -3.3, 2.0, 2.3, DKG, K1], [26.6, -4.6, 2.3, 2.7, DKG, K1], [17.6, -20.9, 1.4, 2.0, LTG, K2], [21.8, -20.6, 1.9, 2.6, DKG, K1], [26.6, -20.0, 1.5, 2.2, LTG, K2], [24.6, -14.2, 1.3, 1.2, MIX, K2], [16.6, -10.4, 1.4, 1.2, MIX, K2], [20.8, -8.8, 1.4, 1.3, LTG, K2],
      [47.6, -6.4, 1.8, 2.4, LTG, K2], [51.4, -3.5, 1.9, 2.3, DKG, K1], [55.6, -3.3, 1.9, 2.3, DKG, K1], [49.0, -20.2, 1.5, 2.0, LTG, K2], [52.8, -20.6, 1.7, 2.1, LTG, K2], [64.0, -20.6, 1.8, 2.2, LTG, K2], [50.0, -13.6, 1.8, 1.9, SED, K3], [53.6, -10.0, 1.8, 1.9, SED, K3], [57.8, -9.4, 1.7, 1.8, MIX, K2], [61.8, -7.2, 1.9, 1.9, SED, K3], [66.2, -6.4, 1.8, 1.9, MIX, K2], [63.0, -13.4, 1.9, 2.0, SED, K3], [67.8, -12.6, 1.8, 2.0, SED, K3], [70.4, -4.0, 1.7, 2.2, DKG, K1], [70.0, -19.4, 1.7, 2.3, LTG, K2]], G - 0.1);
    k.group(function () { var g1 = [M.leaf("#8b9150", { kind: "small" }), M.leaf("#a39c62", { kind: "small" })]; [[13.6, -8.6], [24.2, -8.0], [59.6, -3.0], [62.6, -3.3], [65.8, -2.9]].forEach(function (q) { tuft(k, q[0], q[1], 1.7, 1.2, 12, { y: G - 0.05, m: g1 }); }); });
    // the two old shade trees that stand on the terrace: the game plants its own trees where these are called for
    k.spot("tree", 12.9, -16.4, { y: G, kind: "maple", h: 34 }); k.spot("tree", 59.1, -16.8, { y: G, kind: "maple", h: 35 }); var FL = leafs(["#7d6338", "#8d6d3c", "#6d5230", "#87522c"], "broad"); k.leaves({ at: [0, 0, 0], r: 1, n: 1, share: 7, keep: function () { var R = T.random(77), i, j; [[13.8, 31.4, 26], [44.4, 70.6, 38]].forEach(function (b) { for (i = 0; i < b[2]; i++) { var u = mix(b[0], b[1], R()), o = mix(-2.6, -21.8, R()), l = 1.6 + 1.7 * Math.pow(R(), 1.6), g = R() * 6.28, m = FL[Math.floor(R() * 4)], v = []; if (Math.abs(u - C) < 8.6 && o > -10) continue; for (j = 0; j < 4; j++) { var a = g + j * 1.5708, p = [u + Math.sin(a) * l, 0, Math.min(F * -0.055, Math.max(F + 0.3, o + Math.cos(a) * l))]; p[2] = Math.min(-1.3, p[2]); p[1] = G + 0.02 + 0.004 * i; v.push(k.vert(p, [0, 1, 0], m, [j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0])); } k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); } }); return false; } });
    }); GRID = 2.6;
    // the lit globes, laid last so that they share nothing
    return function () { var C = 37.9; [-1, 1].forEach(function (s) { var u = C + s * 5.3; k.ball([u, 13.4, -15.7], 0.60, glow("#ffedd0", 1.7), { n: 12 }); k.light(u, 13.4, -15.7, "#ffdcae", 0.24, { r: 0.6 }); k.halo(u, 13.4, -15.0, 1.7, "#ffe2b8", 0.26); }); };
  });

  // ---------- The long row of apartments, from Gilbert Street to the walk beside the Carnegie: shops behind seven low arches, three floors over them, four gables
  // A picture that is painted once and laid down many times. q: as for k.sign, clear where nothing is painted. Gives back a function: four corners, and which part of its width is wanted
  function stamp(k, q) {
    var was = k.face, m, e; q.cut = true; k.face = function (a, b, c, d, mm, o) { m = mm; e = o.uv; }; k.sign(q); k.face = was;
    return function (a, b, c, d, s, t) { if (s === undefined) { s = 0; t = 1; } function h(i, j, f) { return [mix(e[i][0], e[j][0], f), mix(e[i][1], e[j][1], f)]; } k.face(a, b, c, d, m, { uv: [h(0, 1, s), h(0, 1, t), h(3, 2, t), h(3, 2, s)], blend: true, cell: 12 }); };
  }
  // Lets a picture be painted in feet, from its lower left corner up
  function feet(w, fn) { return function (c, W, H) { var f = W / w; c.save(); c.translate(0, H); c.scale(f, -f); c.lineCap = "butt"; fn(c, H / f); c.restore(); }; }
  function shape(c, P, col) { c.beginPath(); P.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); if (col) { c.fillStyle = col; c.fill(); } }
  function stroke(c, P, col, w) { c.beginPath(); P.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }

  model("east-college-apartments", { w: 179, h: 64.2, d: 61.5 }, function (k) { k.at({ scale: [1, 1.0095, 1] }, function () { collegeRow(k); }); });      // measured a little low, over the middle of a sidewalk that rises; this brings the tips of the gables to 64 ft
  function collegeRow(k) {
    k.plot = [-14, 193, 0, 46]; GRID = 5; k.fine(5, function () {
    var W = 179, D = 61.5, MID = -30.75, GC = [17.55, 64.4, 114.5, 161.4], DECK = 4.55, BASE = 3.95, SP = 12.82, RI = 1.26, BAND = 15.79, EAVE = 47.25, TIP = 63.5, SL = 0.835, RO = 18.05, YR = TIP - SL * RO, FL = [21.0, 31.33, 41.66], WW = 3.97, WH = 3.88, SW = -9.9, CEIL = 14.75, i;
    var BR = M.brick("#c5988b", { h: 0.3333, long: 9, mortar: 0.67, vary: 0.14 }), BD = M.brick("#a0776c", { h: 0.3333, long: 9, mortar: 0.60, vary: 0.12 }), BI = M.brick("#8c6d65", { h: 0.3333, long: 9, mortar: 0.47, vary: 0.11 }), BV = M.paint("#c79c8a", { rough: 0.95, grime: 0.4 });
    var ST = M.paint("#c5c2b4", { rough: 0.9, grime: 0.42 }), CR = M.paint("#d8d6c4", { rough: 0.92, grime: 0.18 }), CS = M.paint("#cfc6a6", { rough: 0.95 }), BK = M.boards("#c4c1b5", { h: 0.607, wear: 0.30 }), CO = M.paint("#b9b5a8", { rough: 0.95, grime: 0.5 }), CX = M.paint("#a29d8f", { rough: 0.96, grime: 0.95 });
    var FR = M.paint("#36454f", { rough: 0.5 }), DO = M.paint("#4d6c8a", { rough: 0.48, grime: 0.15 }), RL = M.paint("#9db6cb", { rough: 0.5 }), TR = M.paint("#b7b3a6", { rough: 0.65 }), TS = M.paint("#a9a497", { rough: 0.8 }), RF = M.shingle("#7b736a", { h: 0.46, vary: 0.5 }), DS = M.paint("#b0887c", { rough: 0.94 }), PO = M.paint("#8c9dab", { rough: 0.6 }), BB = M.paint("#a99b7d", { rough: 0.95, grime: 0.2 });
    var stone = "#c6c4b6";

    // ----- the pictures
    // the stone about a window: a low arch of four pieces with a block over it, an ear at each upper corner, a sill with two feet
    var trim = [0, 1, 2].map(function (n) {
      return stamp(k, { u: 0, y: 0, w: 4.80, h: 6.00, res: 28, color: stone, draw: feet(4.8, function (c) {
        c.translate(0.415, 0.90); var R = T.random(5 + n), a = k.bow(0, WW, 4.05, 0.50, 14), g; function s(d) { var v = Math.round((R() - 0.5) * 16 + (d || 0)); return "rgb(" + [198 + v, 196 + v, 183 + v].join() + ")"; }
        [[-0.34, 0.01], [WW - 0.01, WW + 0.34]].forEach(function (e, i) { c.fillStyle = "rgba(96,54,46,0.30)"; c.fillRect(e[0], 0, 0.33, 3.9); c.fillStyle = "rgba(48,26,22,0.85)"; c.fillRect(i ? e[1] - 0.05 : e[0], -0.1, 0.05, 4.1); });
        c.fillStyle = "#3b352f"; c.fillRect(-0.02, WH - 0.02, WW + 0.04, 0.21); c.fillStyle = "rgba(30,20,17,0.75)"; c.fillRect(0, -0.50, WW, 0.11);
        shape(c, a.concat([[WW, 4.05], [0, 4.05]]), s(4)); [[1.985, 4.06, 1.985, 4.56], [1.985, 4.06, 0.86, 4.42], [1.985, 4.06, 3.11, 4.42]].forEach(function (l) { stroke(c, [[l[0], l[1]], [l[2], l[3]]], "rgba(60,54,46,0.9)", 0.045); }); stroke(c, a, "rgba(60,50,42,0.55)", 0.04);
        [0, 1].forEach(function (i) { var x = i ? WW : -0.34; shape(c, [[x, 3.80], [x + 0.34, 3.80], [x + 0.34, i ? 4.24 : 4.36], [x + 0.17, 4.46], [x, i ? 4.36 : 4.24]], s()); shape(c, [[x, -0.46], [x + 0.34, -0.46], [x + 0.34, 0.02], [x, 0.02]], s(-6)); });
        shape(c, [[1.72, 4.56], [2.25, 4.56], [2.27, 5.05], [1.70, 5.05]], s(6)); shape(c, [[0, -0.40], [WW, -0.40], [WW, 0.0], [0, 0.0]], s(-2)); c.fillStyle = "rgba(255,252,240,0.35)"; c.fillRect(-0.34, -0.06, WW + 0.68, 0.07);
        for (g = 0; g < 7; g++) { c.fillStyle = "rgba(70,66,56," + (0.04 + 0.08 * R()) + ")"; c.fillRect(R() * 3.7, -0.40, 0.05 + 0.18 * R(), 0.38 * (0.4 + 0.6 * R())); }
      }) });
    });
    // a window's own frame, one half sliding behind the other, and what hangs behind the glass. 0: nothing (a lamp is on inside); then blinds and shades, let down in different ways
    var sash = [0, 1, 2, 3, 4, 5].map(function (n) {
      return stamp(k, { u: 0, y: 0, w: WW, h: WH, res: 28, color: "#a9a79c", draw: feet(WW, function (c) {
        function film(x0, x1, y0, y1, rgb, a, slats) { c.fillStyle = "rgba(" + rgb + "," + a + ")"; c.fillRect(x0, y0, x1 - x0, y1 - y0); if (slats) for (var y = y0 + 0.08; y < y1; y += 0.16) { c.fillStyle = "rgba(74,84,94,0.20)"; c.fillRect(x0, y, x1 - x0, 0.05); } }
        var L = [0.16, 1.88], Q = [2.08, 3.82], a = 0.16, b = 3.70, pale = "184,197,208", dim = "104,113,122";
        if (n === 1) { film(L[0], L[1], a, b, pale, 0.88, 1); film(Q[0], Q[1], a, b, dim, 0.72, 1); }
        if (n === 2) { film(L[0], L[1], a, b, "196,205,211", 0.90); film(Q[0], Q[1], a, b, "150,160,168", 0.82); }
        if (n === 3) { film(L[0], L[1], 1.25, b, pale, 0.84, 1); film(L[0], L[1], a, 1.25, "92,104,116", 0.55); film(Q[0], Q[1], 0.9, b, dim, 0.66, 1); film(Q[0], Q[1], a, 0.9, "58,66,74", 0.6); }
        if (n === 4) { film(L[0], L[1], a, b, "118,134,150", 0.55); film(L[0], 0.75, a, b, "176,170,160", 0.6); film(Q[0], Q[1], a, b, "74,82,90", 0.6); film(3.2, Q[1], a, b, "140,134,126", 0.45); }
        if (n === 5) { film(L[0], L[1], a, b, dim, 0.70, 1); film(Q[0], Q[1], a, b, "84,93,102", 0.70, 1); }
        c.fillStyle = "rgba(20,22,24,0.55)"; c.fillRect(0.14, 3.58, 1.76, 0.13); c.fillRect(2.06, 3.52, 1.78, 0.19); c.fillRect(2.06, 0.14, 0.07, 3.5); c.fillRect(3.74, 0.14, 0.08, 3.5);
        c.fillStyle = "rgba(196,202,204,0.55)"; c.fillRect(0.16, 1.90, 1.72, 0.045); c.fillStyle = "rgba(140,148,152,0.42)"; c.fillRect(2.08, 1.90, 1.74, 0.04);
        c.fillStyle = "#c3c0b3"; c.fillRect(0, 0, 0.16, WH); c.fillRect(WW - 0.15, 0, 0.15, WH); c.fillRect(0, WH - 0.16, WW, 0.16); c.fillRect(0, 0, WW, 0.17); c.fillStyle = "#cdcabd"; c.fillRect(1.87, 0.1, 0.20, WH - 0.2); c.fillRect(0.12, 0.1, 0.07, WH - 0.2);
      }) });
    });
    // railings of thin bars under a row of rings; the narrow one for the balconies has a heap of rings in each upper corner
    function rings(c, w, y0, y1, gap, d, blue) {
      var x, n = Math.round(w / gap), m = Math.round(w / d), j; c.strokeStyle = blue[1]; c.lineWidth = 0.062; for (j = 0; j <= n; j++) { x = Math.min(w - 0.04, Math.max(0.04, j * w / n)); c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }
      c.lineWidth = 0.055; for (j = 0; j < m; j++) { c.beginPath(); c.arc((j + 0.5) * w / m, y1 + 0.04 + d / 2, d / 2 - 0.03, 0, 6.3); c.stroke(); } c.fillStyle = blue[0]; c.fillRect(0, y0 - 0.05, w, 0.11); c.fillRect(0, y1 - 0.03, w, 0.09); c.fillRect(0, y1 + d, w, 0.12);
    }
    var BLUE = ["#aac1d4", "#9ab2c6"], bars = stamp(k, { u: 0, y: 0, w: 6.46, h: 4.15, res: 28, color: BLUE[0], draw: feet(6.46, function (c) { rings(c, 6.46, 0.16, 2.92, 0.307, 0.43, BLUE); [[0.21, 3.71], [0.64, 3.71], [0.21, 4.00], [6.25, 3.71], [5.82, 3.71], [6.25, 4.00]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 0.17, 0, 6.3); c.stroke(); }); }) }), rail = stamp(k, { u: 0, y: 0, w: 10, h: 3.35, res: 24, color: BLUE[0], draw: feet(10, function (c) { rings(c, 10, 0.30, 2.80, 0.5, 0.43, BLUE); }) }), heap = stamp(k, { u: 0, y: 0, w: 1.4, h: 0.85, res: 26, color: BLUE[0], draw: feet(1.4, function (c) { c.strokeStyle = BLUE[1]; c.lineWidth = 0.055; [[0.23, 0.22], [0.66, 0.22], [1.09, 0.22], [0.23, 0.60], [0.62, 0.52]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 0.19, 0, 6.3); c.stroke(); }); }) });
    // over a balcony: the dark edge of its arch, the ears, and the block at the top
    var hood = stamp(k, { u: 0, y: 0, w: 7.4, h: 2.3, res: 26, color: stone, draw: feet(7.4, function (c) { var a = k.bow(0.47, 6.93, 0.25, 1.1, 18), b = k.bow(0.40, 7.0, 0.25, 1.22, 18); shape(c, a.concat(b.slice().reverse()), "rgba(58,32,27,0.85)"); [0.06, 6.90].forEach(function (x, i) { shape(c, [[x, 0.02], [x + 0.44, 0.02], [x + 0.44, i ? 1.0 : 1.16], [x + 0.22, 1.22], [x, i ? 1.16 : 1.0]], "#c4c2b4"); }); shape(c, [[3.42, 1.28], [3.98, 1.28], [4.06, 2.22], [3.34, 2.22]], "#cbc9bb"); stroke(c, [[3.42, 1.28], [3.98, 1.28]], "rgba(60,50,42,0.6)", 0.05); }) });
    // the screens of the porches, with a chair, a small table or a plant just to be made out behind them
    var screen = [0, 1].map(function (n) { return stamp(k, { u: 0, y: 0, w: 6.46, h: 8.4, res: 16, color: "#3a332e", draw: feet(6.46, function (c) {
      c.fillStyle = "rgba(58,51,46,0.70)"; c.fillRect(0, 0, 6.46, 8.4); c.fillStyle = "rgba(96,86,76,0.35)"; c.fillRect(n ? 3.4 : 0.3, 0, 2.7, 6.9); c.fillStyle = "rgba(24,21,19,0.75)"; var B = n ? [[0.6, 0, 0.12, 1.5], [2.1, 0, 0.12, 1.5], [0.6, 1.4, 1.62, 0.16], [0.55, 1.5, 0.14, 1.7], [0.6, 2.2, 0.9, 0.9], [4.2, 0, 0.9, 0.8]] : [[4.1, 0, 0.12, 1.5], [5.5, 0, 0.12, 1.5], [4.1, 1.4, 1.52, 0.16], [5.5, 1.5, 0.14, 1.7], [4.7, 2.2, 0.85, 0.9], [0.9, 0, 0.1, 1.9], [0.4, 1.9, 1.3, 0.12]]; B.forEach(function (r) { c.fillRect(r[0], r[1], r[2], r[3]); });
      if (n) { c.beginPath(); for (var i = 0; i < 9; i++) { var g = 0.3 + i * 0.3; c.moveTo(4.65, 0.8); c.lineTo(4.65 + Math.cos(g) * 1.1, 0.9 + Math.sin(g) * 1.5); } c.strokeStyle = "rgba(24,26,18,0.7)"; c.lineWidth = 0.12; c.stroke(); }
    }) }); });
    // the round louver in the gable, and the small one at its peak
    var round = stamp(k, { u: 0, y: 0, w: 3.5, h: 3.5, res: 28, color: stone, draw: feet(3.5, function (c) {
      c.translate(1.75, 1.75); [0, 1, 2, 3].forEach(function (i) { c.save(); c.rotate(i * Math.PI / 2); shape(c, [[-0.21, 1.30], [0.21, 1.30], [0.25, 1.72], [-0.25, 1.72]], "#cfcdc0"); c.restore(); }); c.beginPath(); c.arc(0, 0, 1.42, 0, 6.3); c.fillStyle = "#cbc9bc"; c.fill(); c.beginPath(); c.arc(0, 0, 1.16, 0, 6.3); c.fillStyle = "#b9b8ac"; c.fill(); c.save(); c.clip(); for (var y = -1.1; y < 1.15; y += 0.19) { c.fillStyle = "rgba(76,76,70,0.75)"; c.fillRect(-1.2, y, 2.4, 0.05); c.fillStyle = "rgba(226,224,212,0.65)"; c.fillRect(-1.2, y + 0.06, 2.4, 0.05); } c.restore(); c.beginPath(); c.arc(0, 0, 1.17, 0, 6.3); c.strokeStyle = "rgba(70,66,58,0.6)"; c.lineWidth = 0.05; c.stroke(); c.beginPath(); c.arc(0, 0, 1.43, 0, 6.3); c.stroke();
    }) }), peak = stamp(k, { u: 0, y: 0, w: 2.6, h: 1.7, res: 26, color: stone, draw: feet(2.6, function (c) { var a = k.bow(0.1, 2.5, 0.3, 1.2, 12); shape(c, a.concat([[2.5, 0.1], [0.1, 0.1]]), "#c9c7ba"); for (var y = 0.32; y < 1.3; y += 0.19) { c.save(); shape(c, a.concat([[2.5, 0.1], [0.1, 0.1]])); c.clip(); c.fillStyle = "rgba(70,70,64,0.8)"; c.fillRect(0.28, y, 2.04, 0.06); c.restore(); } }) });

    // ----- pieces
    function wide(g, fn) { var was = GRID; GRID = g; k.fine(g, fn); GRID = was; }
    function reveals(u0, u1, y0, y1, d, a) { k.fine(10, function () { jambs(k, u0, u1, y0, y1, -d, 0, BV); if (a) soffit(k, a, -d, 0, BV); else k.face([u0, y1, -d], [u1, y1, -d], [u1, y1, 0], [u0, y1, 0], BV); }); }
    // One window of the upper floors. a: which pane picture; lv: how brightly the room behind it is lit
    function win(u, y, a, lv, kind, hue) {
      var g = glass(WW, WH, Math.floor(k.rnd() * 256), kind || 0, lv || 0, hue || 0.2), x = u - 0.415, z = y - 0.90; k.fine(8, function () { k.face([u, y, -0.36], [u + WW, y, -0.36], [u + WW, y + WH, -0.36], [u, y + WH, -0.36], g, { uv: [[0, 0], [WW, 0], [WW, WH], [0, WH]], cell: 50 }); sash[a]([u, y, -0.31], [u + WW, y, -0.31], [u + WW, y + WH, -0.31], [u, y + WH, -0.31]); });
      trim[Math.floor(k.rnd() * 3)]([x, z, 0.05], [x + 4.8, z, 0.05], [x + 4.8, z + 6, 0.05], [x, z + 6, 0.05]); reveals(u, u + WW, y, y + WH, 0.37); k.fine(12, function () { k.face([u - 0.33, y, 0.10], [u + WW + 0.33, y, 0.10], [u + WW + 0.33, y, -0.36], [u - 0.33, y, -0.36], ST); });
    }
    function hole(u, y) { return { u: u, y: y, w: WW, h: WH, deep: 0 }; }
    // The quoins at a corner: eleven blocks one over the other
    function quoins(u0, u1) { each(11, function (j) { var y = 18.94 + j * 2.653; flat(k, u0, u1, y, y + 1.27, 0.06, ST); }); }
    // What the masons put into a gable: two dark bands, the dark arch between two pointed stones, its keystone, and a louver
    function gable(c, louver) {
      var A = k.bow(c - 9.6, c + 9.6, 49.1, 4.0, 14), B = k.bow(c - 11.06, c + 11.06, 50.4, 5.1, 14), e = { cell: 9 };
      k.face([c - 17.19, EAVE, 0], [c + 17.19, EAVE, 0], [c, 61.6, 0], [c, 61.6, 0], BR, { cell: 6 }); [-1, 1].forEach(function (s) {
        flat(k, c + s * 12.09 - 1.04, c + s * 12.09 + 1.04, 18.15, 47.62, 0.03, BD, e); function p(x, y) { return [c + s * x, y, 0.06]; } function f(a, b, d, g) { if (s > 0) k.face(a, b, d, g, ST); else k.face(b, a, g, d, ST); }
        f(p(11.1, 47.6), p(13.15, 47.6), p(13.15, 50.4), p(11.06, 50.4)); f(p(9.6, 49.0), p(11.1, 47.6), p(11.06, 50.4), p(9.6, 49.0));
      });
      ring(k, A, B, 0.04, BD, 2.2); k.face([c - 0.8, 52.9, 0.06], [c + 0.8, 52.9, 0.06], [c + 1.15, 55.8, 0.06], [c - 1.15, 55.8, 0.06], ST);
      if (louver) round([c - 1.75, 48.15, 0.05], [c + 1.75, 48.15, 0.05], [c + 1.75, 51.65, 0.05], [c - 1.75, 51.65, 0.05]); peak([c - 1.3, 57.3, 0.05], [c + 1.3, 57.3, 0.05], [c + 1.3, 59.0, 0.05], [c - 1.3, 59.0, 0.05]);
    }
    // The boards along the two slopes of a gable, and the boxed feet they stand on
    function rakes(c) {
      [-1, 1].forEach(function (s) {
        function P(x, d, o) { return [c + s * x, TIP - SL * x - d, o]; } function F(a, b, d, e, m) { if (s > 0) k.face(a, b, d, e, m, { cell: 8 }); else k.face(b, a, e, d, m, { cell: 8 }); }
        apart(k, 3, function () { F(P(0, 1.45, 1), P(15.5, 1.45, 1), P(15.5, 0, 1), P(0, 0, 1), TR); F([c + s * 15.5, EAVE, 1], [c + s * 17.9, EAVE, 1], P(RO, 0, 1), P(15.5, 0, 1), TR); F([c + s * 15.5, EAVE, 0], [c + s * 17.9, EAVE, 0], [c + s * 17.9, EAVE, 1], [c + s * 15.5, EAVE, 1], TS); if (s > 0) k.face([c + 15.5, EAVE, 0], [c + 15.5, EAVE, 1], [c + 15.5, 49.2, 1], [c + 15.5, 49.2, 0], TS); else k.face([c - 15.5, EAVE, 1], [c - 15.5, EAVE, 0], [c - 15.5, 49.2, 0], [c - 15.5, 49.2, 1], TS); });
        apart(k, 4, function () { F(P(0, 2.0, 0.88), P(15.5, 2.0, 0.88), P(15.5, 1.45, 0.88), P(0, 1.45, 0.88), TR); F(P(0, 2.0, 0), P(15.5, 2.0, 0), P(15.5, 2.0, 0.88), P(0, 2.0, 0.88), TS); });
      });
    }
    function pictures(list, cols) { cols.forEach(function (u, c) { [0, 1, 2].forEach(function (f) { var q = list[f].charAt(c), lamp = "abcdefgh".indexOf(q); if (lamp < 0) win(u, FL[f], +q); else { var L = [[0.62, 1, 0.12], [0.40, 2, 0.05], [0.55, 0, 0.30], [0.22, 1, 0.55], [0.48, 3, 0.10], [0.16, 2, 0.20], [0.70, 2, 0.42], [0.30, 0, 0.66]][lamp]; win(u, FL[f], 0, L[0], L[1], L[2]); } }); }); }

    // ----- the front over the arches
    var QU = [[0, 34.65], [46.85, 81.35], [97.2, 131.7], [143.9, 179]], FW = [7.84, 23.36, 38.92, 54.49, 70.18, 82.90, 91.63, 104.55, 120.28, 135.91, 151.57, 167.27], BY = [[18.15, 25.5, 26.6], [28.12, 36.0, 37.1], [38.55, 45.2, 46.05]], H = [];
    FW.forEach(function (u) { FL.forEach(function (y) { H.push(hole(u, y)); }); }); GC.forEach(function (c) { BY.forEach(function (b) { H.push({ u: c - 3.23, y: b[0], w: 6.46, h: b[2] - b[0], arch: b[2] - b[1], deep: 0 }); }); });
    k.wall({ u: [0, W], y: [BAND, EAVE], m: BR, cell: 9, holes: H });
    pictures(["2b15132a5h13", "13f25a313d25", "31c53e1251g3"], FW);
    GC.forEach(function (c, g) {
      gable(c, true); wide(9, function () { rakes(c); }); quoins(QU[g][0], QU[g][0] + 2.06); quoins(QU[g][1] - 2.06, QU[g][1]);
      BY.forEach(function (b, f) {
        var a = k.bow(c - 3.23, c + 3.23, b[1], b[2] - b[1], 10); reveals(c - 3.23, c + 3.23, b[0], b[1], 0.46, a); k.fine(8, function () { var hh = b[2] - b[0], lv = [0.05, 0.10, 0.04, 0.30, 0.06, 0.03, 0.08, 0.05, 0.22, 0.04, 0.12, 0.06][g * 3 + f]; k.face([c - 3.23, b[0], -0.52], [c + 3.23, b[0], -0.52], [c + 3.23, b[2], -0.52], [c - 3.23, b[2], -0.52], glass(6.46, hh, g * 31 + f * 7, 0, lv, 0.25), { uv: [[0, 0], [6.46, 0], [6.46, hh], [0, hh]], cell: 50 }); screen[(g + f) % 2]([c - 3.23, b[0], -0.46], [c + 3.23, b[0], -0.46], [c + 3.23, b[2], -0.46], [c - 3.23, b[2], -0.46]); k.box(c - 0.13, c + 0.13, b[0], b[2] - 0.05, -0.45, -0.30, PO, { skip: "top bottom" }); k.box(c - 3.23, c + 3.23, b[1] - 0.08, b[1] + 0.08, -0.45, -0.33, PO, { skip: "left right" }); });
        k.fine(8, function () { bars([c - 3.23, b[0], -0.05], [c + 3.23, b[0], -0.05], [c + 3.23, b[0] + 4.15, -0.05], [c - 3.23, b[0] + 4.15, -0.05]); var t = (b[2] - b[1]) / 1.1; hood([c - 3.7, b[1] - 0.25 * t, 0.05], [c + 3.7, b[1] - 0.25 * t, 0.05], [c + 3.7, b[1] + 2.05 * t, 0.05], [c - 3.7, b[1] + 2.05 * t, 0.05]); if (f) k.box(c - 3.3, c + 3.3, b[0] - 0.36, b[0], -0.72, 0.12, CR); });
      });
      [-1, 1].forEach(function (s) { k.box(c + s * 12.1 - 0.52, c + s * 12.1 + 0.52, 28.3, 29.5, 0, 0.72, M.paint("#8f8e87", { rough: 0.6 })); });
    });
    [[86.9, 27.8], [94.9, 27.8], [86.9, 38.2], [94.9, 38.2], [48.9, 37.6], [79.3, 48.0], [99.7, 38.4], [148.0, 49.0], [111.0, 38.4], [68.6, 48.4]].forEach(function (v) { k.box(v[0] - 0.33, v[0] + 0.33, v[1] - 0.13, v[1] + 0.13, 0, 0.18, M.paint("#4c332b", { rough: 0.8 }), { skip: "left bottom" }); });

    // ----- the two ends: the gable of the roof that runs along the street behind the four others
    var EW = [-24.75, -17.4, -5.55, 5.55, 17.4, 24.75].map(function (x) { return -MID + x - WW / 2; }), END = [["2b1351", "15312a", "531f13"], ["152312", "3a1523", "21f351"]];
    ["left", "right"].forEach(function (side, n) {
      k.side(side, function (L) {
        var h = []; EW.forEach(function (u) { FL.forEach(function (y) { h.push(hole(u, y)); }); }); k.wall({ u: [0, L], y: [BAND, EAVE], m: BR, cell: 9, holes: h }); pictures(END[n], EW); gable(-MID, false); wide(9, function () { rakes(-MID); }); quoins(0, 1.72); quoins(L - 1.72, L);
      });
    });
    k.fine(14, function () { k.side("back", function (L) { k.wall({ u: [0, L], y: [0, EAVE], m: BR, cell: 12 }); FL.forEach(function (y, f) { [12, 34, 56, 78, 100, 122, 144, 162].forEach(function (u, j) { k.face([u, y, 0.03], [u + WW, y, 0.03], [u + WW, y + WH, 0.03], [u, y + WH, 0.03], glass(WW, WH, j * 9 + f, 1, (j + f) % 5 ? 0 : 0.2, 0.2), { cell: 50 }); sash[1 + (j + f) % 5]([u, y, 0.07], [u + WW, y, 0.07], [u + WW, y + WH, 0.07], [u, y + WH, 0.07]); }); }); }); });

    // ----- eaves and roofs
    var EV = [[0, EAVE], [1.02, EAVE], [1.02, 48.02], [1.16, 48.02], [1.52, 48.14], [1.52, 48.5], [0.6, 48.5]], ES = EV.map(function (p) { return [p[0] ? p[0] - 0.62 : 0, p[1]]; });
    wide(9, function () { var q = { cell: 9 }; [0, 1, 2].forEach(function (g) { mould(k, [[GC[g] + 15.5, 0], [GC[g + 1] - 15.5, 0]], EV, TR, q); }); [[[0, MID + 15.5], [0, 1.0]], [[0, -D], [0, MID - 15.5]], [[W, 1.0], [W, MID + 15.5]], [[W, MID - 15.5], [W, -D]]].forEach(function (p) { mould(k, p, ES, TR, q); }); });
    k.fine(12, function () {
      var q = { cell: 12 }, vo = MID + RO, bo = MID - RO; GC.forEach(function (c, g) {
        k.face([c - RO, YR, vo], [c - RO, YR, 1], [c, TIP, 1], [c, TIP, MID], RF, q); k.face([c + RO, YR, 1], [c + RO, YR, vo], [c, TIP, MID], [c, TIP, 1], RF, q);
        var l = g ? c - RO : -1, r = g < 3 ? GC[g + 1] - RO : W + 1; if (!g) k.face([-1, YR, vo], [c - RO, YR, vo], [c, TIP, MID], [-1, TIP, MID], RF, q); k.face([c + RO, YR, vo], [r, YR, vo], [g < 3 ? GC[g + 1] : r, TIP, MID], [c, TIP, MID], RF, q);
        if (g < 3) k.face([c + RO, YR, 1.1], [r, YR, 1.1], [r, YR + 0.5, vo], [c + RO, YR + 0.5, vo], RF, q);
      });
      k.face([W + 1, YR, bo], [-1, YR, bo], [-1, TIP, MID], [W + 1, TIP, MID], RF, q); k.face([-0.4, YR, bo], [W + 0.4, YR, bo], [W + 0.4, YR, -D], [-0.4, YR, -D], RF, q);
    });
    k.box(79.9, 81.4, YR, YR + 0.62, -1.4, 0.4, M.paint("#7d8f8a", { rough: 0.6 })); [[40.5, -7.4], [88.2, -8.2], [137.4, -6.6]].forEach(function (v) { k.rod([v[0], YR, v[1]], [v[0], YR + 1.5, v[1]], 0.16, M.paint("#5d5a55"), { n: 6 }); });
    [30, 52, 75, 101, 128, 150].forEach(function (u) { k.box(u - 0.5, u + 0.5, TIP - 3.9, TIP - 3.2, MID + 3.2, MID + 4.3, M.paint("#5c5751", { rough: 0.8 })); });

    // ----- the band of stone between the arches and the floors over them, on three sides
    wide(9, function () { mould(k, [[0, -D], [0, 0], [W, 0], [W, -D]], [[0.10, 16.55], [0.12, 17.08], [0.20, 17.13], [0.21, 17.55], [0.33, 17.60], [0.35, 18.10], [0, 18.17]], ST, { cell: 9 }); });
    // the water from the roofs: down beside the quoins, along the band, down the piers, and pale pipes in front of the blocks
    [[34.95, 29.9], [46.6, 51.65], [81.65, 76.6], [96.75, 102.75], [131.95, 126.6], [143.6, 149.2]].forEach(function (p) {
      k.fine(12, function () { k.rod([p[0], 18.4, 0.24], [p[0], 47.3, 0.24], 0.17, DS, { n: 6, long: 16 }); k.box(p[0] - 0.2, p[0] + 0.2, 17.9, 18.5, 0.1, 0.62, DS); k.box(Math.min(p[0], p[1]) - 0.15, Math.max(p[0], p[1]) + 0.15, 17.74, 18.0, 0.4, 0.80, M.paint("#8b897c", { rough: 0.7 })); k.rod([p[1], 4.0, 0.22], [p[1], 17.8, 0.22], 0.17, DS, { n: 6, long: 14 }); [4.3, 11].forEach(function (y) { k.box(p[1] - 0.24, p[1] + 0.24, y, y + 0.14, 0, 0.42, DS, { skip: "bottom" }); }); k.rod([p[1], 0.1, 0.22], [p[1], 4.0, 0.22], 0.17, M.paint("#cfcabc", { rough: 0.7, grime: 0.4 }), { n: 6 }); });
    });
    k.fine(12, function () { k.rod([-0.22, 18.3, -1.0], [-0.22, 47.3, -1.0], 0.17, DS, { n: 6, long: 16 }); k.box(-0.66, -0.05, 17.7, 18.5, -1.25, -0.75, DS); k.rod([-0.2, 0.1, -1.0], [-0.2, 17.6, -1.0], 0.17, DS, { n: 6, long: 14 }); });
    // ----- the seven arches on College Street and the three on Gilbert, the deck behind them, the shops at the back of it
    var ARCH = [[6.5, 28.6], [30.7, 51.2], [53.25, 75.35], [77.4, 101.4], [103.45, 125.55], [127.6, 148.3], [150.35, 172.45]], GA = [[1.25, 17.7], [19.8, 41.7], [43.8, 60.25]], WL = 7.0, WE = [54.7, 74.2];
    function arches(list, L) {
      var at = 0; list.concat([[L, L]]).forEach(function (a) {
        flat(k, at, a[0], BASE, 16.56, 0.02, BD, { cell: 7 }); at = a[1]; if (a[0] === a[1]) return; var b = k.bow(a[0], a[1], SP, RI, 14), j;
        var v = b.map(function (p) { return [k.vert([p[0], p[1], 0], [0, 0, 1], CR, p), k.vert([p[0], BAND, 0], [0, 0, 1], CR, [p[0], BAND])]; }); for (j = 0; j < 14; j++) { k.tri(v[j][0], v[j + 1][0], v[j + 1][1]); k.tri(v[j][0], v[j + 1][1], v[j][1]); } soffit(k, b, -1.0, 0, CS); jambs(k, a[0], a[1], BASE, SP, -1.6, 0.02, BD);
      });
    }
    function edge(u0, u1, o) {      // its two ends take their light from in front: beside them there is only the side of a step
      k.box(u0, u1, 4.22, DECK, o - 0.6, o + 0.12, CO, { skip: "left right bottom", cell: 11 }); [[u0, -1], [u1, 1]].forEach(function (e) { var v = [[3.84, o - 0.6], [3.84, o + 0.12], [DECK, o + 0.12], [DECK, o - 0.6]].map(function (p) { return k.vert([e[0], p[0], p[1]], [0.05 * e[1], 0.45, 0.89], CX, [p[1], p[0]]); }); if (e[1] > 0) { k.tri(v[1], v[0], v[3]); k.tri(v[1], v[3], v[2]); } else { k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); } }); flat(k, u0, u1, 3.84, 4.22, o + 0.05, CX, { cell: 11 }); }
    function floor(u0, u1, o0, o1) { k.face([u0, DECK, o1], [u1, DECK, o1], [u1, DECK, o0], [u0, DECK, o0], CO, { cell: 5 }); }
    // A railing of thin bars and rings from a to b, [u, o] each; ya, yb: the floor under its two ends. more: 1 a heap of rings where it starts, 2 where it ends, 3 at both
    function fence(a, b, ya, yb, more) {
      var l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 10 - 1e-6)); if (yb === undefined) yb = ya; function P(v, up) { return [mix(a[0], b[0], v), mix(ya, yb, v) + up, mix(a[1], b[1], v)]; }
      k.fine(9, function () { each(n, function (j) { rail(P(j / n, 0), P((j + 1) / n, 0), P((j + 1) / n, 3.35), P(j / n, 3.35), 0, l / n / 10); }); each(n + 1, function (j) { k.rod(P(j / n, 0), P(j / n, 3.3), 0.065, RL, { n: 4 }); }); k.rod(P(0, 3.3), P(1, 3.3), 0.06, RL, { n: 4, long: 12 }); var h = 1.4 / l; if (more & 1) heap(P(0, 3.32), P(h, 3.32), P(h, 4.17), P(0, 4.17)); if (more & 2) heap(P(1, 3.32), P(1 - h, 3.32), P(1 - h, 4.17), P(1, 4.17)); });
    }
    // A handrail over the steps at u: one pipe bent into a long loop, on two posts. From [o, y] at the top to [o, y] at the bottom, the height of the hand
    function loop(u, a, b, ya, yb) {
      var l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [d[1] * 0.38, -d[0] * 0.38]; function q(p, x, t) { return [u, p[1] + d[1] * x + n[1] * t, p[0] + d[0] * x + n[0] * t]; }
      k.fine(9, function () { k.tube([q(a, -0.24, 0.5), q(a, 0, 0), q(b, 0, 0), q(b, 0.24, 0.5), q(b, 0, 1), q(a, 0, 1), q(a, -0.24, 0.5)], 0.07, RL, { n: 4 }); [[a, 0.25, ya], [b, -0.5, yb]].forEach(function (e) { var p = q(e[0], e[1], 1); k.rod([u, e[2], p[2]], p, 0.06, RL, { n: 4 }); }); });
    }
    // rain and dirt have run down the risers: dark under the lip of each step, pale where it has worn off
    var stain = stamp(k, { u: 0, y: 0, w: 10, h: 0.6, res: 24, color: "#6d675c", draw: feet(10, function (c) {
      var R = T.random(12), i, x, w; for (i = 0; i < 60; i++) { x = R() * 10; w = 0.5 + 1.5 * R(); var g = c.createRadialGradient(x, 0, 0, x, 0, w), h = R() < 0.62 ? "44,41,36" : "205,200,186", a = 0.05 + 0.11 * R(); g.addColorStop(0, "rgba(" + h + "," + a + ")"); g.addColorStop(1, "rgba(" + h + ",0)"); c.fillStyle = g; c.fillRect(x - w, 0, 2 * w, 0.6); }
      for (i = 0; i < 95; i++) { x = R() * 9.9; w = 0.03 + 0.09 * R(); c.fillStyle = "rgba(40,37,32," + (0.06 + 0.17 * R()) + ")"; h = 0.08 + 0.42 * R() * R(); c.fillRect(x, 0.56 - h, w, h); c.fillRect(x + w * 0.25, 0.56 - h * 1.25, w * 0.5, h * 1.25); } c.fillStyle = "rgba(40,36,31,0.42)"; c.fillRect(0, 0.53, 10, 0.07);
    }) });
    function dirt(u0, u1, y, o) { var n = Math.max(1, Math.round((u1 - u0) / 10)), d = (u1 - u0) / n; each(n, function (i) { var a = u0 + i * d, f = Math.min(1, d / 10), g = k.rnd() * (1 - f), m = k.rnd() < 0.5; stain([a, y - 0.6, o], [a + d, y - 0.6, o], [a + d, y, o], [a, y, o], m ? g : g + f, m ? g + f : g); }); }
    // Seven steps straight up from the walk
    function flight(u0, u1, rails) {
      var o = function (s) { return 0.38 + (6 - s) * 0.98; }; each(6, function (i) { var s = i + 1, y = s * 0.65, z = o(s), b = s < 6 ? o(s + 1) : -0.6; k.face([u0, y - 0.65, z], [u1, y - 0.65, z], [u1, y - 0.10, z], [u0, y - 0.10, z], CX, { cell: 6 }); dirt(u0, u1, y - 0.08, z + 0.02); k.box(u0, u1, y - 0.10, y, b - 0.1, z + 0.05, CO, { skip: "left right bottom", cell: 6 }); k.face([u0, 0, b], [u0, 0, z], [u0, y, z], [u0, y, b], CX); k.face([u1, 0, z], [u1, 0, b], [u1, y, b], [u1, y, z], CX); });
      k.face([u0, 3.9, -0.55], [u1, 3.9, -0.55], [u1, DECK, -0.55], [u0, DECK, -0.55], CX, { cell: 6 }); dirt(u0, u1, DECK - 0.06, -0.53); k.face([u0, DECK, -0.55], [u1, DECK, -0.55], [u1, DECK, -1.0], [u0, DECK, -1.0], CO, { cell: 6 }); rails.forEach(function (u) { loop(u, [-1.0, DECK + 2.9], [4.75, DECK + 2.9 - 5.75 * 0.663], DECK, 1.3); });
    }
    // Stairs that rise to the left and to the right from a landing sunk behind the front. l, a, b, r: where the left flight reaches the deck, the two ends of the landing, where the right flight reaches it
    function well(l, a, b, r, y1, n, m) {
      var B = -6, h = (DECK - y1) / m, tl = (a - l) / (m - 1), tr = (r - b) / (m - 1), e = { cell: 6 }; each(n, function (j) { var z = 0.35 + (n - 1 - j), y = y1 * (j + 1) / n, w = y1 * j / n, bk = j === n - 1 ? B : z - 1.1; k.face([a - 0.3, w, z], [b + 0.3, w, z], [b + 0.3, y, z], [a - 0.3, y, z], CX, e); dirt(a - 0.3, b + 0.3, y - 0.02, z + 0.02); k.face([a - 0.3, y, z], [b + 0.3, y, z], [b + 0.3, y, bk], [a - 0.3, y, bk], CO, e); k.face([a - 0.3, 0, 0], [a - 0.3, 0, z], [a - 0.3, y, z], [a - 0.3, y, 0], CX); k.face([b + 0.3, 0, z], [b + 0.3, 0, 0], [b + 0.3, y, 0], [b + 0.3, y, z], CX); });
      each(m, function (j) { var ya = y1 + j * h, yb = ya + h, x = a - j * tl, z = b + j * tr; k.face([x, ya, 0], [x, ya, B], [x, yb, B], [x, yb, 0], CX); k.face([z, ya, B], [z, ya, 0], [z, yb, 0], [z, yb, B], CX); if (j < m - 1) { k.face([x - tl, yb, 0], [x, yb, 0], [x, yb, B], [x - tl, yb, B], CO); k.face([z, yb, 0], [z + tr, yb, 0], [z + tr, yb, B], [z, yb, B], CO); } });
      k.face([l, 0, 0.08], [a, 0, 0.08], [a, y1, 0.08], [l, BASE, 0.08], BK); k.face([b, 0, 0.08], [r, 0, 0.08], [r, BASE, 0.08], [b, y1, 0.08], BK);
      [[l, DECK, a, y1], [b, y1, r, DECK]].forEach(function (s, i) { var c = i ? [0.42, 0] : [0, 0.42]; k.face([s[0], s[1] - 0.5 + (i ? 0.3 : 0), 0.13], [s[2], s[3] - 0.5 + (i ? 0 : 0.3), 0.13], [s[2], s[3] + c[1], 0.13], [s[0], s[1] + c[0], 0.13], CX); k.face([s[0], s[1] + c[0], 0.13], [s[2], s[3] + c[1], 0.13], [s[2], s[3] + c[1], -0.4], [s[0], s[1] + c[0], -0.4], CO); });
      flat(k, l, r, 0, 3.86, B + 0.05, BK, { cell: 7 }); edge(l, r, B); fence([l, B + 0.12], [r, B + 0.12], DECK); fence([l, -0.12], [a, -0.12], DECK, y1 + 0.1); fence([b, -0.12], [r, -0.12], y1 + 0.1, DECK);
      [a + 0.25, b - 0.25].forEach(function (u) { loop(u, [-0.1, y1 + 2.95], [n - 0.35, y1 + 2.95 - (n - 0.25) * 0.8], y1, y1 / n); });
      [[a + 0.6, l + 0.9, -1], [b - 0.6, r - 0.9, 1]].forEach(function (e) { var z = B + 0.32, p = y1 + 2.5, q = DECK + 2.6; k.fine(9, function () { k.tube([[e[0] - e[2] * 0.95, p, z], [e[0], p, z], [e[1], q, z], [e[1] + e[2] * 1.4, q, z]], 0.075, PO, { n: 4 }); k.rod([e[0], y1, z], [e[0], p, z], 0.065, PO, { n: 4 }); k.rod([e[1] + e[2] * 0.5, DECK, z], [e[1] + e[2] * 0.5, q, z], 0.065, PO, { n: 4 }); }); });
    }
    // The wall of the shops, from A to B at depth o. parts: ["w", from, to, what is seen in it, how bright] a window, ["n", from, to, from, to] a porch with a door at its back
    function shops(A, B, o, parts, seed) {
      var at = A, holes = [], runs = [], R = T.random(seed), top = 13.1; function slate(u0, u1, y0, y1, z, us, ys) { frame(k, u0, u1, y0, y1, z, FR, { fw: 0.17, bw: 0.16, z: 0.06, d: 0.1, layer: 6, us: us, ys: ys }); }
      function band(u0, u1, z) { flat(k, u0, u1, top, CEIL, z + 0.06, BB, { cell: 9 }); k.face([u0, top, z], [u1, top, z], [u1, top, z + 0.06], [u0, top, z + 0.06], BB, { cell: 20 }); }
      parts.concat([["n", B, B]]).forEach(function (p) { if (p[0] === "w") holes.push({ u: p[1], y: 6.55, w: p[2] - p[1], h: 5.85, deep: 0.28 }); else { runs.push([at, p[1], holes]); holes = []; at = p[2]; } });
      runs.forEach(function (r) { if (r[1] - r[0] < 0.05) return; k.wall({ u: [r[0], r[1]], y: [DECK, top], o: o, m: BI, reveal: BI, holes: r[2], cell: 6 }); band(r[0], r[1], o); });
      parts.forEach(function (p) {
        var a = p[1], b = p[2], c = (a + b) / 2; if (p[0] === "w") {
          if (p[3] === "room") k.shop({ u: [a, b], y: [6.55, 12.4], o: o - 0.16, frame: FR, fw: 0.1, parts: ["glass 1"], bulk: 0, scene: p[5] || "lobby", level: p[4], deep: 18 });
          else { var g = glass(b - a, 5.85, Math.floor(R() * 256), p[3] === "slats" ? 2 : p[3] === "bare" ? 0 : 1, p[4], 0.35); k.face([a, 6.55, o - 0.26], [b, 6.55, o - 0.26], [b, 12.4, o - 0.26], [a, 12.4, o - 0.26], g, { uv: [[0, 0], [b - a, 0], [b - a, 5.85], [0, 5.85]], cell: 50 }); if (!p[4]) blind[p[3] === "slats" ? 1 : 0]([a, 6.55, o - 0.22], [b, 6.55, o - 0.22], [b, 12.4, o - 0.22], [a, 12.4, o - 0.22]); }
          slate(a, b, 6.55, 12.4, o - 0.12, [c], [9.05, 11.35]); k.box(a - 0.15, b + 0.15, 6.17, 6.55, o - 0.1, o + 0.13, ST, { skip: "bottom" });
        } else if (p[0] === "n") {
          var z = o - 2.6, d0 = p[3], d1 = p[4]; jambs(k, a, b, DECK, top, z, o, BI); jambs(k, a, b, top, CEIL, z, o, BB); k.wall({ u: [a, b], y: [DECK, top], o: z, m: BI, holes: [{ u: d0, y: DECK, w: d1 - d0, h: 7.7, deep: 0.2 }], cell: 6 }); band(a, b, z); floor(a, b, z - 0.2, o);
          k.face([d0, DECK, z - 0.18], [d1, DECK, z - 0.18], [d1, DECK + 7.7, z - 0.18], [d0, DECK + 7.7, z - 0.18], glass(d1 - d0, 7.7, Math.floor(R() * 256), 0, p[5], 0.4), { uv: [[0, 0], [d1 - d0, 0], [d1 - d0, 7.7], [0, 7.7]], cell: 50 }); slate(d0, d1, DECK, DECK + 7.7, z - 0.1, [], [DECK + 6.4, [DECK + 0.45, 0.9], [DECK + 3.0, 0.3]]); k.rod([d1 - 0.42, DECK + 2.6, z + 0.12], [d1 - 0.42, DECK + 4.0, z + 0.12], 0.05, M.bronze("#a9a496", { rough: 0.35 }), { n: 4 });
        }
      });
    }
    // blinds let down behind a shop window, by day a pale sheet of slats: flat ones, and upright ones with gaps between them
    var blind = [0, 1].map(function (n) { return stamp(k, { u: 0, y: 0, w: 4.8, h: 5.85, res: 22, color: "#a4abb0", draw: feet(4.8, function (c, h) { var R = T.random(40 + n), v; if (n) for (v = 0.1; v < 4.7; v += 0.33) { c.fillStyle = "rgba(188,196,204," + (0.35 + 0.55 * R()) + ")"; c.fillRect(v, 0.1, 0.25, h - 0.2); } else { c.fillStyle = "rgba(180,187,190,0.86)"; c.fillRect(0, 0, 4.8, h); for (v = 0.1; v < h; v += 0.17) { c.fillStyle = "rgba(92,100,106,0.22)"; c.fillRect(0, v, 4.8, 0.05); } } }) }); });

    arches(ARCH, W); k.fine(4, function () {
      // the deck and its ceiling, and the shops
      floor(0.1, 9.7, 1 - D, -6); floor(9.7, 175.5, SW - 0.1, -6); floor(0.1, WL, -6, 0); floor(28.1, WE[0], -6, 0); floor(WE[1], 78.9, -6, 0); floor(78.9, 98.5, -6, -0.9); floor(98.5, 104.6, -6, 0); floor(104.6, 124.2, -6, -0.9); floor(124.2, 129, -6, 0); floor(129, 147.4, -6, -0.9); floor(147.4, 151.5, -6, 0); floor(151.5, 172.3, -6, -0.9); floor(172.3, 175.5, -6, 0);
      k.face([0.5, CEIL, 1 - D], [9.7, CEIL, 1 - D], [9.7, CEIL, -1], [0.5, CEIL, -1], M.paint("#bdb6a2", { rough: 0.95 }), { cell: 6 }); k.face([9.7, CEIL, SW - 2.8], [175.5, CEIL, SW - 2.8], [175.5, CEIL, -1], [9.7, CEIL, -1], M.paint("#bdb6a2", { rough: 0.95 }), { cell: 7 });
      shops(9.7, 84.5, SW, [["w", 15.8, 20.6, "slats", 0], ["w", 23.3, 28.1, "blind", 0.12], ["w", 31.1, 35.7, "blind", 0], ["n", 37.75, 44.0, 39.5, 42.2, 0.10], ["w", 46.1, 51.1, "bare", 0.20], ["w", 54.2, 58.95, "blind", 0], ["n", 61.1, 67.5, 61.6, 64.5, 0.14], ["w", 69.6, 74.3, "slats", 0], ["w", 77.9, 82.85, "blind", 0.20]], 3);
      shops(93.75, 175.5, SW, [["w", 95.7, 100.6, "blind", 0], ["w", 104.3, 108.9, "blind", 0], ["n", 111.3, 117.6, 111.6, 114.1, 0.10], ["w", 119.6, 124.6, "blind", 0], ["w", 127.8, 132.8, "slats", 0], ["n", 134.9, 141.2, 136.9, 139.8, 0.16], ["w", 143.7, 148.5, "blind", 0.10], ["w", 151.45, 156.5, "blind", 0], ["w", 158.7, 163.7, "blind", 0.12], ["w", 166.6, 171.4, "blind", 0]], 8);
      k.face([175.5, DECK, SW], [175.5, DECK, -1.6], [175.5, CEIL, -1.6], [175.5, CEIL, SW], BI); flat(k, 0.3, 9.7, DECK, CEIL, 1.1 - D, BI);
      // the way in to the apartments: a wall of blue frames, solid below and glass above
      k.face([84.5, DECK, SW - 0.22], [93.75, DECK, SW - 0.22], [93.75, 14.25, SW - 0.22], [84.5, 14.25, SW - 0.22], glass(9.25, 9.7, 77, 0, 0.42, 0.34), { uv: [[0, 0], [9.25, 0], [9.25, 9.7], [0, 9.7]], cell: 50 }); frame(k, 84.5, 93.75, DECK, 14.25, SW - 0.02, DO, { fw: 0.2, bw: 0.3, z: 0.08, layer: 7, us: [87.28, 90.08], ys: [[11.85, 0.22], [12.95, 0.22]] });
      [[84.7, 87.13], [87.43, 89.93], [90.23, 93.55]].forEach(function (p, i) { k.box(p[0], p[1], DECK + 0.1, 8.25, SW - 0.2, SW + (i === 1 ? 0.03 : -0.03), DO, { skip: "left right bottom" }); }); frame(k, 87.43, 89.93, DECK + 0.1, 11.74, SW, DO, { fw: 0.34, z: 0.06, layer: 8 }); k.box(87.62, 87.82, 7.6, 8.7, SW, SW + 0.28, M.bronze("#c9c6bc", { rough: 0.3 })); flat(k, 84.5, 93.75, 14.25, CEIL, SW, BB);
    });
    // ----- in front: the base of long pale blocks, two stairs sunk into it and four that come straight down
    [[0, WL], [28.1, WE[0]], [WE[1], 78.9], [98.5, 104.6], [124.2, 129], [147.4, 151.5], [172.3, W]].forEach(function (b) { flat(k, b[0], b[1], 0, BASE, 0.08, BK, { cell: 7 }); });
    [[6.5, WL], [28.1, 28.6], [30.7, 51.2], [53.25, WE[0]], [WE[1], 75.35], [77.4, 78.9], [98.5, 101.4], [103.45, 104.6], [124.2, 125.55], [127.6, 129], [147.4, 148.3], [150.35, 151.5]].forEach(function (b) { edge(b[0], b[1], 0); });
    well(WL, 12.5, 22.9, 28.1, 1.65, 3, 5); well(WE[0], 59.1, 70.1, WE[1], 1.15, 2, 5);
    flight(78.9, 98.5, [79.4, 84.2, 93.5, 98.1]); flight(104.6, 124.2, [104.9, 111.2, 117.7, 123.9]); flight(129, 147.4, [129.3, 134.9, 141.2, 147.1]); flight(151.5, 172.3, [151.8, 157.6, 164.9, 172.0]);
    fence([163.3, -3.2], [172.3, -3.2], DECK, DECK, 3); k.fine(9, function () { k.rod([162.7, 7.2, -3.05], [172.6, 6.42, -3.05], 0.07, PO, { n: 4 }); });      // where the ramp comes up from the brick walk
    fence([30.8, -0.25], [51.1, -0.25], DECK, DECK, 3); [[53.35, 54.65, 1], [74.25, 75.25, 2], [77.5, 78.85, 1], [98.55, 101.3, 2], [103.55, 104.55, 1], [124.25, 125.45, 2], [127.7, 128.95, 1], [147.45, 148.2, 0], [150.45, 151.45, 1]].forEach(function (f) { fence([f[0], -0.25], [f[1], -0.25], DECK, DECK, f[2]); });
    k.side("left", function (L) {
      arches(GA, L); flat(k, 0, L, 0, BASE, 0.08, BK, { cell: 7 }); GA.forEach(function (a) { edge(a[0], a[1], 0); fence([a[0] + 0.1, -0.25], [a[1] - 0.1, -0.25], DECK, DECK, 3); });
      k.fine(4, function () { shops(1.1, L + SW, -9.7, [["w", 1.9, 7.2, "blind", 0], ["w", 9.9, 15.2, "slats", 0], ["w", 21.2, 26.0, "blind", 0.14], ["n", 28.0, 32.6, 28.4, 31.4, 0.10], ["w", 35.7, 40.6, "bare", 0.16]], 21); });
      k.box(L - 10.2, L - 9.5, 14.9, 15.7, 0, 0.25, M.paint("#b03527", { rough: 0.5 }));
    });
    k.side("right", function (L) { flat(k, 0, L, BASE, 16.56, 0.02, BD, { cell: 9 }); flat(k, 0, L, 0, BASE, 0.08, BK, { cell: 9 }); });
    // small lamps let into the ceiling of the arcade
    var LENS = glow("#ffe3bb", 2.6); [[4.9, -14, 0.09], [4.9, -28, 0.07], [4.9, -44, 0.07], [5.2, -5, 0.10], [14.6, -5.4, 0.10], [23.5, -5.4, 0.10], [36, -5.4, 0.09], [46.2, -5.4, 0.09], [59, -5.4, 0.10], [69.6, -5.4, 0.10], [82.2, -5.4, 0.11], [89.2, -5.4, 0.16], [96.4, -5.4, 0.11], [109, -5.4, 0.10], [120, -5.4, 0.09], [133, -5.4, 0.10], [143.4, -5.4, 0.10], [156, -5.4, 0.09], [167.2, -5.4, 0.09]].forEach(function (p) {
      k.face([p[0] - 0.27, CEIL - 0.04, p[1] - 0.27], [p[0] + 0.27, CEIL - 0.04, p[1] - 0.27], [p[0] + 0.27, CEIL - 0.04, p[1] + 0.27], [p[0] - 0.27, CEIL - 0.04, p[1] + 0.27], LENS); k.light(p[0], CEIL - 0.4, p[1], "#ffe2c0", p[2] * 0.85, { down: true, r: 0.3 });
    });
    // ----- boards. The numbers of the doors are only hinted at
    function marks(c, w, h, R, y, n, a, col) { c.fillStyle = col; for (var i = 0, x = w * a; i < n && x < w * (1 - a); i++) { var l = w * (0.02 + 0.05 * R()); c.fillRect(x, h * y, l, h * 0.07); x += l + w * 0.018; } }
    k.sign({ u: 83.04, y: 14.05, w: 12.22, h: 1.62, o: 0.01, thick: 0.08, back: "#4a6480", res: 30, draw: function (c, w, h, F) { c.fillStyle = "#4a6480"; c.fillRect(0, 0, w, h); c.fillStyle = "#e9ebe4"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "500 " + h * 0.46 + "px " + F.plain; c.fillText("East College Street", w / 2, h * 0.36, w * 0.7); var R = T.random(9), x = w * 0.03; c.globalAlpha = 0.85; while (x < w * 0.95) { for (var i = 0; i < 3; i++) { c.fillRect(x, h * 0.72 + (i % 2) * h * 0.02, w * 0.009, h * (0.10 + 0.05 * R())); x += w * 0.0125; } x += w * 0.013; } } });
    function board(u, y, w, h, back, col, text, rows, seed, o) { k.sign({ u: u, y: y, w: w, h: h, o: o === undefined ? SW + 0.07 : o, thick: 0.08, back: back, res: 24, draw: function (c, W2, H2, F) { var R = T.random(seed); c.fillStyle = back; c.fillRect(0, 0, W2, H2); c.fillStyle = col; c.textAlign = "center"; c.textBaseline = "middle"; if (text) { c.font = "600 " + H2 * 0.34 + "px " + F.plain; c.fillText(text, W2 / 2, H2 * (rows ? 0.36 : 0.52), W2 * 0.86); } for (var i = 0; i < rows; i++) marks(c, W2, H2, R, (text ? 0.64 : 0.24) + i * 0.17, 14, 0.12, col); } }); }
    board(31.1, 13.05, 4.1, 1.62, "#5d9fb3", "#1b2a33", "JEWELRY", 1, 4); board(46.8, 13.0, 4.0, 1.72, "#dfddd2", "#3a3f45", "PRINTING", 2, 5); board(70.6, 13.42, 3.4, 1.25, "#dcd9cc", "#4b5058", null, 4, 6); board(104.3, 13.4, 2.7, 1.25, "#dcd9cc", "#51504c", null, 3, 7); board(120.1, 13.35, 4.2, 1.25, "#d9d5c6", "#4b4640", null, 3, 8); board(128.1, 13.55, 3.1, 1.0, "#cfcabb", "#8b8678", null, 1, 9); board(143.8, 13.5, 4.0, 1.0, "#e0ddd2", "#2f343a", "BARBER SHOP", 0, 10);
    board(0.55, 7.9, 3.3, 0.72, "#dcdcc0", "#5a5c50", null, 1, 40, 0.0); [[35.4, 1.15, 0.8], [43.6, 0.95, 0.75], [46.6, 0.85, 0.7]].forEach(function (b, i) { board(b[0], DECK + 1.9, b[1], b[2], "#e4e3dc", "#50555c", null, 4, 20 + i, -0.2); }); board(85.35, 8.7, 1.2, 1.1, "#e6e5de", "#45604a", null, 4, 31, SW - 0.1); board(91.3, 8.7, 1.3, 0.75, "#e6e5de", "#40464d", null, 2, 32, SW - 0.1);
    // ----- what grows in the brown mulch at the foot of the blocks
    var MU = M.grass("#5a4636"), G1 = ["#7d8a4a", "#93984f", "#66743a"], G2 = ["#8f9350", "#a39a55", "#748040"], HT = "#58663a"; function bed(k, u0, u1, out, list) { var n = Math.ceil((u1 - u0) / 4 - 1e-6), v = [], i; for (i = 0; i <= n; i++) [out, 0.08].forEach(function (o) { v.push(k.vert([mix(u0, u1, i / n), 0.05, o], [0, 1, 0], MU)); }); for (i = 0; i < n; i++) { k.tri(v[2 * i], v[2 * i + 2], v[2 * i + 3]); k.tri(v[2 * i], v[2 * i + 3], v[2 * i + 1]); } shrubs(k, list, 0.04, { n: 26, core: 0.60 }); }
    bed(k, 0.6, 9.2, 2.4, [[4.7, 1.3, 1.05, 2.5, G1, HT, "small"], [2.3, 1.2, 0.55, 0.9, G2, HT, "broad"]]); bed(k, 29.0, 34.6, 2.2, [[31.0, 1.2, 1.0, 1.7, G1, HT, "small"], [33.2, 1.2, 0.6, 0.9, G2, HT, "broad"]]); bed(k, 39.4, 45.4, 2.1, [[42.0, 1.1, 1.0, 1.35, G1, HT, "broad"], [43.9, 1.1, 0.65, 1.0, G2, HT, "broad"]]); bed(k, 50.0, 53.4, 1.9, [[51.6, 1.0, 0.7, 1.0, G2, HT, "broad"]]); bed(k, 74.4, 78.4, 2.0, []);
    k.side("left", function (L) { [L - 14, L - 27, L - 47].forEach(function (u, i) { bed(k, u - 2.2, u + 2.2, 2.2, [[u + (i - 1) * 0.6, 1.2, 0.8, 1.2 + 0.2 * i, i % 2 ? G2 : G1, HT, i % 2 ? "broad" : "small"]]); }); });
    }); GRID = 2.6;
  }
})();
