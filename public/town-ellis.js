// Six houses that were missing from the measured streets: Pi Kappa Phi, Tau Kappa Epsilon and Acacia on Ellis Avenue, Delta Tau Delta at the
// turning circle behind them, the orange-brick apartments beside Alpha Phi's lot, and the low concrete building at the foot of the bluff.
// Everything is measured on street-level photographs that were laid flat, foot by foot. Greek letters are plain strokes of ours; no crests.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- small parts they share
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function line(a, b, n) { var o = [], i; for (i = 0; i <= n; i++) o.push(mix(a, b, i / n)); return o; }
  // Every part of a building goes in one group, so that all of it samples the light on the same grid. Pieces that stand out from a wall get light points of their own (apart, with n: 1, 2, 3 ..
  // for each layer): a point shared with the wall behind would lie inside the piece, in the dark. What a model gives back is built outside the group: small bright things.
  function model(name, size, fn) { T.model(name, size, function (k) { var more; k.group(function () { more = fn(k); }); if (more) more(); }); }
  function apart(k, n, fn) { k.fine(2.6 + n * 0.01, fn); }
  // Work on a wall that faces left and stands at u, as if it were a front: 0 is its back corner. east: one that faces right, where 0 is the front corner. north: one that faces the back
  function west(k, u, back, front, fn) { k.at({ at: [u, 0, back], turn: -90 }, function () { fn(front - back); }); }
  function east(k, u, back, front, fn) { k.at({ at: [u, 0, front], turn: 90 }, function () { fn(front - back); }); }
  function north(k, o, u0, u1, fn) { k.at({ at: [u1, 0, o], turn: 180 }, function () { fn(u1 - u0); }); }
  // A wall like k.wall, but all of its pieces share their corners, so that the light runs on smoothly from one to the next: for walls with a lamp on them
  function skin(k, w) {
    var o = w.o || 0, g = w.cell || 3, hs = (w.holes || []).concat((w.windows || []).map(function (q) { return { u: q.u, y: q.y, w: q.w, h: q.h, arch: q.arch, deep: q.deep === undefined ? 0.45 : q.deep, m: q.reveal }; })), V = {};
    function cuts(a, b, l) { var L = l.filter(function (v) { return v > a + 1e-4 && v < b - 1e-4; }).concat([a, b]).sort(function (x, y) { return x - y; }), out = [L[0]], i; for (i = 1; i < L.length; i++) { var d = L[i] - L[i - 1]; if (d < 1e-4) continue; for (var n = Math.ceil(d / g - 1e-6), j = 1; j <= n; j++) out.push(L[i - 1] + d * j / n); } return out; }
    var U = cuts(w.u[0], w.u[1], [].concat.apply([], hs.map(function (q) { return [q.u, q.u + q.w]; }))), Y = cuts(w.y[0], w.y[1], (w.cuts || []).concat.apply(w.cuts || [], hs.map(function (q) { return [q.y, q.y + q.h]; }))), i, j;
    function at(i, j) { var c = i * 1000 + j; if (V[c] === undefined) V[c] = k.vert([U[i], Y[j], o], [0, 0, 1], w.m); return V[c]; }
    for (j = 0; j < Y.length - 1; j++) for (i = 0; i < U.length - 1; i++) { var u = (U[i] + U[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (hs.some(function (q) { return u > q.u && u < q.u + q.w && y > q.y && y < q.y + q.h; })) continue; k.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1)); k.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
    hs.forEach(function (q) {
      var rise = q.arch === true ? q.w / 2 : q.arch || 0, a = q.u, c = q.u + q.w, y0 = q.y, y1 = q.y + q.h, sp = y1 - rise, dp = q.deep === undefined ? 0.5 : q.deep, b = o - dp, m = q.m || w.reveal || w.m, C = { cell: 12 };
      if (dp) { k.face([a, y0, o], [a, y0, b], [a, sp, b], [a, sp, o], m, C); k.face([c, y0, b], [c, y0, o], [c, sp, o], [c, sp, b], m, C); k.face([a, y0, o], [c, y0, o], [c, y0, b], [a, y0, b], m, C); if (!rise) k.face([a, y1, b], [c, y1, b], [c, y1, o], [a, y1, o], m, C); }
      if (rise) { var A = k.bow(a, c, sp, rise, 8); for (var j = 0; j < 8; j++) { var P = A[j], Q = A[j + 1]; k.face([P[0], P[1], o], [Q[0], Q[1], o], [Q[0], y1, o], [P[0], y1, o], w.m, C); if (dp) k.face([P[0], P[1], b], [Q[0], Q[1], b], [Q[0], Q[1], o], [P[0], P[1], o], m, C); } }
    });
    (w.windows || []).forEach(function (q) { k.window(q, o); });
  }
  // A moulding that follows a line of walls and turns its corners neatly. path: [[u, o], ...] from left to right as seen from outside; prof: [[how far out, y], ...] from the bottom up; m: one material, or one for each face
  function mould(k, path, prof, m, q) {
    q = q || {}; var n = path.length, N = [], i, j, A = [], C = { cell: q.cell || 7 }; for (i = 0; i < n - 1; i++) { var du = path[i + 1][0] - path[i][0], dz = path[i + 1][1] - path[i][1], l = Math.hypot(du, dz); N.push([-dz / l, du / l]); }
    for (i = 0; i < n; i++) { var a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], d = 1 + a[0] * b[0] + a[1] * b[1]; A.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d]); }
    function at(i, j) { return [path[i][0] + A[i][0] * prof[j][0], prof[j][1], path[i][1] + A[i][1] * prof[j][0]]; }
    for (j = 0; j < prof.length - 1; j++) apart(k, (q.layer || 5) + j % 6, function () { for (i = 0; i < n - 1; i++) k.face(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), m[j] || m, C); });
    if (q.ends !== false) [0, n - 1].forEach(function (e) { for (j = 0; j < prof.length - 1; j++) { var r = [path[e][0], prof[j][1], path[e][1]], s = [path[e][0], prof[j + 1][1], path[e][1]], mm = m[j] || m; if (e) k.face(at(e, j), r, s, at(e, j + 1), mm, C); else k.face(r, at(e, j), at(e, j + 1), s, mm, C); } });
  }
  function pipe(k, pts, r, m, n) { k.tube(pts, r, m, { n: n || 5, caps: false }); }
  // A thin film painted over a wall or a roof: soft stains, streaks, patches. draw(c, X, Y, s, r): X and Y turn feet into the drawing's own measure, s is one foot, r gives numbers by chance
  function film(k, u0, u1, y0, y1, o, res, draw, q) {
    q = q || {}; k.sign({ cut: true, u: u0, y: y0, w: u1 - u0, h: y1 - y0, o: o, lift: 0.03, res: res, plane: q.plane, cell: q.cell || 4, color: q.color || "#6a5a4c", power: 0, halo: 0, draw: function (c, w, h) { var s = w / (u1 - u0); draw(c, function (u) { return (u - u0) * s; }, function (y) { return h - (y - y0) * s; }, s, T.random(q.seed || 7)); } });
  }
  function dab(c, x, y, a, b, rgb, al) { c.save(); c.translate(x, y); c.scale(a, b); var g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, "rgba(" + rgb + "," + al + ")"); g.addColorStop(0.55, "rgba(" + rgb + "," + al * 0.55 + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
  // Greek letters as heavy strokes with feet, in units of their own height
  var STROKE = {
    P: { w: 0.96, a: [[[0.02, 0], [0.42, 0], [0.42, 0.09], [0.34, 0.09], [0.34, 0.86], [0.62, 0.86], [0.62, 0.09], [0.54, 0.09], [0.54, 0], [0.94, 0], [0.94, 0.09], [0.84, 0.09], [0.84, 0.91], [0.94, 0.91], [0.94, 1], [0.02, 1], [0.02, 0.91], [0.12, 0.91], [0.12, 0.09], [0.02, 0.09]]] },
    K: { w: 1.0, a: [[[0.02, 0], [0.42, 0], [0.42, 0.09], [0.33, 0.09], [0.33, 0.38], [0.43, 0.50], [0.66, 0.09], [0.58, 0.09], [0.58, 0], [1.0, 0], [1.0, 0.09], [0.92, 0.09], [0.58, 0.63], [0.80, 0.91], [0.94, 0.91], [0.94, 1], [0.54, 1], [0.54, 0.91], [0.62, 0.91], [0.33, 0.56], [0.33, 0.91], [0.42, 0.91], [0.42, 1], [0.02, 1], [0.02, 0.91], [0.11, 0.91], [0.11, 0.09], [0.02, 0.09]]] },
    F: { w: 1.0, a: [[[0.29, 0], [0.71, 0], [0.71, 0.09], [0.61, 0.09], [0.61, 0.91], [0.71, 0.91], [0.71, 1], [0.29, 1], [0.29, 0.91], [0.39, 0.91], [0.39, 0.09], [0.29, 0.09]], ring(-1), ring(1)] },
    T: { w: 0.94, a: [[[0.27, 0], [0.67, 0], [0.67, 0.09], [0.58, 0.09], [0.58, 0.88], [0.76, 0.88], [0.83, 0.70], [0.92, 0.70], [0.91, 1], [0.03, 1], [0.02, 0.70], [0.11, 0.70], [0.18, 0.88], [0.36, 0.88], [0.36, 0.09], [0.27, 0.09]]] },
    E: { w: 0.88, a: [[[0.02, 0], [0.84, 0], [0.86, 0.30], [0.77, 0.30], [0.70, 0.12], [0.33, 0.12], [0.33, 0.45], [0.52, 0.45], [0.55, 0.36], [0.62, 0.36], [0.62, 0.66], [0.55, 0.66], [0.52, 0.57], [0.33, 0.57], [0.33, 0.88], [0.68, 0.88], [0.75, 0.72], [0.83, 0.72], [0.82, 1], [0.02, 1], [0.02, 0.91], [0.11, 0.91], [0.11, 0.09], [0.02, 0.09]]] },
    D: { w: 1.04, a: [[[0, 0], [1.04, 0], [0.60, 1], [0.44, 1], [0.30, 0.68], [0.40, 0.48], [0.47, 0.70], [0.72, 0.13], [0.20, 0.13], [0.30, 0.36], [0.40, 0.48], [0.30, 0.68]]] }
  };
  function ring(s) { var p = [], i, a; for (i = 0; i <= 7; i++) { a = -1.40 + 2.80 * i / 7; p.push([0.5 + s * 0.50 * Math.cos(a), 0.5 + 0.335 * Math.sin(a)]); } for (i = 7; i >= 0; i--) { a = -1.25 + 2.50 * i / 7; p.push([0.5 + s * 0.29 * Math.cos(a), 0.5 + 0.225 * Math.sin(a)]); } return p; }
  function letters(k, word, u, y, h, gap, o, deep, m, q) { q = q || {}; var i, x = 0, W = 0; for (i = 0; i < word.length; i++) W += STROKE[word[i]].w * h * (q.wide || 1) + (i ? gap : 0); x = u - W / 2; for (i = 0; i < word.length; i++) { STROKE[word[i]].a.forEach(function (p) { k.extrude(p.map(function (e) { return [x + e[0] * h * (q.wide || 1), y + e[1] * h]; }), "o", o, o + deep, m, { caps: "front", capm: q.face || m }); }); x += STROKE[word[i]].w * h * (q.wide || 1) + gap; } }
  // Black pipe railing along pts ([u, y, o] on the walk): a top rail, one below it, posts, and a rounded end where it stops
  function handrail(k, pts, h, m, q) {
    q = q || {}; k.group(function () { k.fine(16, function () {
      [h, h * 0.52].forEach(function (z) { for (var i = 0; i < pts.length - 1; i++) k.rod([pts[i][0], pts[i][1] + z, pts[i][2]], [pts[i + 1][0], pts[i + 1][1] + z, pts[i + 1][2]], 0.068, m, { n: 4 }); });
      for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / (q.gap || 5.5))); each(n + (i === pts.length - 2 ? 1 : 0), function (j) { var t = j / n, p = [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; k.rod([p[0], p[1] - 0.05, p[2]], [p[0], p[1] + h, p[2]], 0.072, m, { n: 4 }); }); }
      (q.ends || [0, 1]).forEach(function (e) { var a = e ? pts[pts.length - 1] : pts[0], b = e ? pts[pts.length - 2] : pts[1], L = Math.hypot(a[0] - b[0], a[2] - b[2]), d = [(a[0] - b[0]) / L, (a[2] - b[2]) / L]; k.tube([[0, h], [0.62, h], [0.82, h - 0.16], [0.82, h - 0.52], [0.62, h - 0.68], [0, h - 0.68]].map(function (s) { return [a[0] + d[0] * s[0], a[1] + s[1], a[2] + d[1] * s[0]]; }), 0.064, m, { n: 4, caps: false }); });
    }); });
  }
  // A flag hanging from a short slanted pole: the pole runs from a (on the column) to b (its tip); w along the pole, h down
  function banner(k, a, b, w, h, paint) {
    var white = M.paint("#d9d6cd", { rough: 0.5 }), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = [(a[0] - b[0]) / L, (a[1] - b[1]) / L, (a[2] - b[2]) / L]; k.group(function () { k.rod(a, b, 0.055, white, { n: 5 }); k.ball(b, 0.12, M.bronze("#c9a24a", { rough: 0.3 }), { n: 6 });
      // s: 0 at the tip .. 1 toward the column, along the pole; t: 0 at the pole .. 1 at the bottom
      paint(function (s, t) { var x = 0.15 + s * w, sag = 0.16 * Math.sin(s * 5.2 + t * 2.1) * t; return [b[0] + d[0] * x * (1 - 0.22 * t) + sag, b[1] + d[1] * x * (1 - 0.62 * t) - h * t, b[2] + d[2] * x * (1 - 0.30 * t) + 0.22 * Math.sin(s * 6 + 1) * t]; }); });
  }
  function cloth(k, at, s0, s1, t0, t1, m, n) { k.loft([line(s0, s1, n).map(function (s) { return at(s, t1); }), line(s0, s1, n).map(function (s) { return at(s, (t0 + t1) / 2); }), line(s0, s1, n).map(function (s) { return at(s, t0); })], m, { closed: false }); }
  // A railing with thin square uprights from a to b ([u, o] each), standing on y
  function railing(k, a, b, y, h, m, gap, t) {
    var du = b[0] - a[0], d2 = b[1] - a[1], L = Math.hypot(du, d2), n = Math.max(1, Math.round(L / gap)), i; t = t || 0.08;
    k.fine(14, function () { k.at({ at: [a[0], y, a[1]], turn: Math.atan2(-d2, du) * 57.29578 }, function () { k.box(0, L, h - 0.14, h, -0.10, 0.10, m, { all: true, skip: "left right" }); k.box(0, L, 0.26, 0.38, -0.06, 0.06, m, { all: true, skip: "left right" }); for (i = 0; i < n; i++) { var x = (i + 0.5) * L / n; k.box(x - t, x + t, 0.38, h - 0.14, -t, t, m, { all: true, skip: "top bottom" }); } }); });
  }
  function shutters(k, u, y, w, h, m, o, s) { [u - s - 0.10, u + w + 0.10].forEach(function (a) { k.box(a, a + s, y, y + h, o - 0.02, o + 0.14, m, { skip: "bottom" }); }); }
  // A flight of stairs in dark timber between two landings, seen from its side: treads, a slanted beam on each side and a railing. It runs along u, from (u0, y0) to (u1, y1), between o0 and o1
  function flight(k, u0, y0, u1, y1, o0, o1, m, q) {
    q = q || {}; var n = Math.max(3, Math.round(Math.abs(y1 - y0) / 0.62)), du = (u1 - u0) / n, dy = (y1 - y0) / n;
    k.group(function () { k.fine(12, function () {
      each(n, function (i) { var a = u0 + du * i, y = y0 + dy * (i + (dy > 0 ? 1 : 0)); k.box(a, a + du * 1.1, y - 0.14, y, o0, o1, m, { all: true }); });
      [o0, o1].forEach(function (o, e) { k.extrude([[u0, y0 - 0.55], [u1, y1 - 0.55], [u1, y1 + 0.25], [u0, y0 + 0.25]], "o", o - 0.07, o + 0.07, m); if (e || !q.one) rail(o); });
      function rail(o) { var c = Math.round(Math.abs(u1 - u0) / 0.46), H = 3.0; k.extrude([[u0, y0 + H - 0.3], [u1, y1 + H - 0.3], [u1, y1 + H], [u0, y0 + H]], "o", o - 0.07, o + 0.07, m, { caps: true }); each(c, function (i) { var t = (i + 0.5) / c, u = mix(u0, u1, t), y = mix(y0, y1, t); k.box(u - 0.055, u + 0.055, y + 0.2, y + H - 0.25, o - 0.05, o + 0.05, m, { all: true, skip: "top bottom" }); }); }
    }); });
  }
  function deck(k, u0, u1, y, o0, o1, m, open) {      // a landing with rails; open: the sides without one ("left right front back")
    k.group(function () { k.fine(12, function () { k.box(u0, u1, y - 0.85, y, o0, o1, m, { all: true });
      [["front", [u0, o1], [u1, o1]], ["back", [u0, o0], [u1, o0]], ["left", [u0, o0], [u0, o1]], ["right", [u1, o0], [u1, o1]]].forEach(function (s) { if ((open || "").indexOf(s[0]) >= 0) return; var a = s[1], b = s[2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.46), al = a[0] === b[0]; k.box(a[0] - 0.07, b[0] + 0.07, y + 2.9, y + 3.15, a[1] - 0.07, b[1] + 0.07, m, { all: true }); k.box(a[0] - 0.05, b[0] + 0.05, y + 0.25, y + 0.42, a[1] - 0.05, b[1] + 0.05, m, { all: true }); each(n, function (i) { var t = (i + 0.5) / n, u = al ? a[0] : mix(a[0], b[0], t), o = al ? mix(a[1], b[1], t) : a[1]; k.box(u - 0.055, u + 0.055, y + 0.4, y + 2.95, o - 0.05, o + 0.05, m, { all: true, skip: "top bottom" }); }); }); }); });
  }

  // A small ornamental tree: a few stems out of one foot, each carrying clouds of fine leaves. r: how far it spreads, h: its height, c: leaf colors
  function treelet(k, u, y, o, r, h, c, q) {
    q = q || {}; var i, n = q.stems || 5, ms = c.map(function (x) { return M.leaf(x, { kind: q.kind || "broad", sway: 0.3, vary: 0.45 }); }), bark = M.paint(q.bark || "#3a312a", { rough: 0.9, grime: 0.6 }), f = q.from === undefined ? 0.34 : q.from, a0 = 6 * k.rnd();
    k.group(function () { k.fine(6, function () { for (i = 0; i < n; i++) {
      var a = a0 + i / n * 6.283 + 0.5 * k.rnd(), R = i ? r * k.between(0.45, 0.68) : 0.1 * r, T = h * (i ? k.between(0.60, 0.82) : 0.86), U = u + Math.sin(a) * R, O = o + Math.cos(a) * R, z = r * k.between(0.46, 0.60), v = h * k.between(0.17, 0.23);
      k.tube([[u + Math.sin(a) * 0.12, y, o + Math.cos(a) * 0.12], [u + Math.sin(a) * R * 0.45, y + T * 0.45, o + Math.cos(a) * R * 0.45], [U, y + T, O]], function (t) { return Math.max(0.03, h * 0.0115 * (1 - 0.75 * t)); }, bark, { n: 5, caps: false });
      k.leaves({ at: [U, y + T, O], r: [z, v, z], n: Math.round((q.n || 420) / n), size: q.size || 0.42, m: ms, shell: 0.35 }); k.leaves({ at: [u + Math.sin(a) * R * 1.25, y + T * mix(f, 0.72, 0.62), o + Math.cos(a) * R * 1.25], r: [z * 0.85, v * 0.9, z * 0.85], n: Math.round((q.n || 420) * 0.6 / n), size: q.size || 0.42, m: ms, shell: 0.35 });
    } }); });
  }
  // A painted film on any flat wall or roof with the corners P (lower left, lower right, upper right, upper left, seen from outside). draw also gets its length and height
  function onto(k, P, res, draw, q) {
    q = q || {}; var a = [0, 1, 2].map(function (i) { return P[1][i] - P[0][i]; }), b = [0, 1, 2].map(function (i) { return P[3][i] - P[0][i]; }), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(n[0], n[1], n[2]), L = Math.hypot(a[0], a[1], a[2]), H = Math.hypot(b[0], b[1], b[2]);
    film(k, 0, L, 0, H, 0, res, function (c, X, Y, s, r) { draw(c, X, Y, s, r, L, H); }, { seed: q.seed || 5, cell: q.cell || 7, color: q.color || "#7a6e60", plane: function (x, y) { var s = x / L, t = y / H; return [0, 1, 2].map(function (i) { return mix(mix(P[0][i], P[1][i], s), mix(P[3][i], P[2][i], s), t) + n[i] / l * 0.04; }); } });
  }
  // Weathered concrete: streaks where the boards were, dark runs from the top edge, a damp foot
  function stain(k, P, q) {
    q = q || {}; var z = q.much || 1; onto(k, P, q.res || 9, function (c, X, Y, s, r, L, H) {
      var x = 0, w, i, g, h; while (x < L) { w = 0.22 + 0.7 * r(); c.fillStyle = "rgba(" + (r() < 0.55 ? "46,36,30," : "226,216,200,") + z * (0.02 + 0.11 * r()) + ")"; c.fillRect(X(x), 0, w * s, H * s); x += w; }
      for (i = 0; i < L * 0.8; i++) { h = H * (0.15 + 0.8 * r() * r()); x = L * r(); g = c.createLinearGradient(0, Y(H), 0, Y(H - h)); g.addColorStop(0, "rgba(40,32,28," + z * (0.12 + 0.30 * r()) + ")"); g.addColorStop(1, "rgba(40,32,28,0)"); c.fillStyle = g; c.fillRect(X(x), Y(H), (0.12 + 0.6 * r() * r()) * s, h * s); }
      if (q.foot !== 0) { g = c.createLinearGradient(0, Y(0), 0, Y(q.foot || 1.1)); g.addColorStop(0, "rgba(40,32,26,0.42)"); g.addColorStop(1, "rgba(40,32,26,0)"); c.fillStyle = g; c.fillRect(0, Y(q.foot || 1.1), L * s, (q.foot || 1.1) * s); }
      (q.joints || []).forEach(function (u) { c.fillStyle = "rgba(34,28,24,0.55)"; c.fillRect(X(u), 0, 0.09 * s, H * s); });
    }, q);
  }
  // Ribbed or seamed sheet metal, drawn so that it stays calm from far away. q.gap between ribs, q.a how dark; sheets of q.sheet feet differ a little
  function ribbed(c, L, H, s, r, q) {
    var x, w = q.gap, i, g; for (x = 0; x < L; x += q.sheet || 3) { c.fillStyle = "rgba(" + (r() < 0.5 ? "16,6,8," : "255,214,204,") + 0.09 * r() + ")"; c.fillRect(x * s, 0, (q.sheet || 3) * s, H * s); }
    c.fillStyle = "rgba(" + (q.dark || "26,8,10") + "," + (q.a || 0.42) + ")"; c.beginPath(); for (x = w / 2; x < L; x += w) c.rect(x * s, 0, w * (q.wide || 0.34) * s, H * s); c.fill(); c.fillStyle = "rgba(" + (q.light || "255,206,196") + "," + (q.b || 0.13) + ")"; c.beginPath(); for (x = w / 2; x < L; x += w) c.rect((x - w * 0.26) * s, 0, w * 0.22 * s, H * s); c.fill();
    for (i = 0; i < L * (q.runs === undefined ? 0.4 : q.runs); i++) { x = L * r(); var h = H * (0.15 + 0.7 * r() * r()); g = c.createLinearGradient(0, 0, 0, h * s); g.addColorStop(0, "rgba(20,10,10," + (0.10 + 0.22 * r()) + ")"); g.addColorStop(1, "rgba(20,10,10,0)"); c.fillStyle = g; c.fillRect(x * s, 0, (0.2 + 0.9 * r()) * s, h * s); }
  }
  // Feather reed grass: painted cards, a thick green foot and tan plumes that all lean the same way. A and B: the ends of its foot
  function reeds(k, A, B, h, seed, q) {
    q = q || {}; var L = Math.hypot(B[0] - A[0], B[2] - A[2]), to = q.to === undefined ? 1 : q.to;
    film(k, 0, L, 0, h, 0, q.res || 18, function (c, X, Y, s, r) {
      var i, j, x, d, H, n = Math.round(L * 3.2); c.lineCap = "round";
      ["52,64,28", "78,94,38", "104,116,50", "136,138,72"].forEach(function (g) { c.strokeStyle = "rgb(" + g + ")"; c.lineWidth = 0.07 * s; c.beginPath(); for (i = 0; i < n; i++) { x = 0.3 + (L - 0.6) * r(); d = to * (0.1 + 0.9 * r()) + (r() - 0.5) * 0.9; H = h * (0.40 + 0.28 * r()); c.moveTo(X(x), Y(0)); c.quadraticCurveTo(X(x + d * 0.12), Y(H * 0.72), X(x + d), Y(H)); } c.stroke(); });
      for (j = 0; j < 3; j++) { var P = []; for (i = 0; i < L * 1.5; i++) { x = 0.3 + (L - 1.4) * r(); d = to * (0.6 + 1.0 * r()) + (r() - 0.5) * 0.4; H = h * (0.68 + 0.30 * r()); P.push([x, d, H]); } c.strokeStyle = "rgba(150,132,84,0.8)"; c.lineWidth = 0.04 * s; c.beginPath(); P.forEach(function (p) { c.moveTo(X(p[0]), Y(0.3 * h)); c.quadraticCurveTo(X(p[0] + p[1] * 0.2), Y(p[2] * 0.7), X(p[0] + p[1]), Y(p[2])); }); c.stroke();
        c.strokeStyle = ["rgba(138,112,76,0.75)", "rgba(172,146,102,0.75)", "rgba(200,180,138,0.75)"][j]; [0.10, 0.05].forEach(function (w, e) { c.lineWidth = w * s; c.beginPath(); P.forEach(function (p) { c.moveTo(X(p[0] + p[1] * 0.70), Y(p[2] - 0.85)); c.lineTo(X(p[0] + p[1] * (e ? 1.06 : 0.92)), Y(p[2] - (e ? -0.05 : 0.26))); }); c.stroke(); }); }
    }, { seed: seed, cell: 6, color: "#8a8250", plane: function (x, y) { var t = x / L; return [mix(A[0], B[0], t), mix(A[1], B[1], t) + y, mix(A[2], B[2], t) + (q.tip || 0) * y]; } });
  }

  // ==================== Pi Kappa Phi, Ellis Avenue
  // Broad and symmetrical: red brick between upright strips of pale stone, tall white arched panels round the windows below, dark shutters above, a mansard of worn gray-green shingles with round-headed
  // dormers, and a white pediment on four thin square columns before a wall painted white. Left: the black timber fire stairs that climb to a door in the roof.
  model("pi-kappa-phi", { w: 61, h: 33, d: 32 }, function (k) {
    k.lit = 0;
    var brick = M.brick("#ab6750", { h: 0.225, long: 3, mortar: 0.55, vary: 0.26 }), white = M.paint("#dedbd2", { rough: 0.6, grime: 0.22 }), trim = M.paint("#e4e1d9", { rough: 0.55, grime: 0.16 }), strip = M.stone("#cfcabd", { h: 4.3, long: 9, relief: 0.05 }), wash = M.paint("#d9d6cd", { rough: 0.75, grime: 0.4 }), shake = M.shingle("#a3a493", { h: 0.40, vary: 0.5 }), low = M.shingle("#8d897b", { h: 0.42, vary: 0.25 }),
      edge = M.paint("#3c3d3a", { rough: 0.9 }), green = M.boards("#3f4d49", { h: 0.2, wear: 0.05 }), conc = M.paint("#b3ada0", { rough: 0.95, grime: 0.65 }), black = M.paint("#191a1b", { rough: 0.5 }), timber = M.boards("#2e2925", { h: 0.6, wear: 0.15 }), blue = M.paint("#2c2f78", { rough: 0.4 }), red = M.paint("#8d2a22", { rough: 0.5 }), door = M.paint("#d5d4cf", { rough: 0.45, grime: 0.15 });
    var E = 19.5, C30 = { cell: 30 };       // E: the edge of the roof
    // who is in: [lit, hue, blind] for the windows below and above, left to right
    var LOW = [[0.10, 0.4, 1], [0.62, 0.10, 2], [0.12, 0.3, 1], null, [0.10, 0.2, 1], [0.5, 0.22, 1], [0.07, 0.5, 2]], UP = [[0.08, 0.3, 3], [0.09, 0.2, 1], [0.44, 0.06, 3], null, [0.07, 0.1, 2], [0.09, 0.4, 1], [0.7, 0.3, 1]];
    function up(c, q) { return { u: c - 1.5, y: 13.35, w: 3.0, h: 3.95, cols: 4, rows: 2, fw: 0.24, deep: 0.28, frame: trim, sill: trim, lit: q[0], hue: q[1], blind: q[2] }; }
    // A tall white panel with a round head, set into the wall, with a window of eight panes over eight in it
    function panel(c, q, m) {
      return function () {
        k.wall({ u: [c - 2.1, c + 2.1], y: [0, 9.1], o: -0.30, m: white, cell: 5, reveal: trim, windows: [{ u: c - 1.52, y: 2.75, w: 3.04, h: 4.15, cols: 4, rows: 2, fw: 0.2, deep: 0.22, frame: trim, sill: false, lit: q[0], hue: q[1], blind: q[2] }] });
        apart(k, 1, function () { k.box(c - 1.78, c + 1.78, 2.42, 2.75, -0.32, 0.10, trim, C30); k.box(c - 1.62, c + 1.62, 0.25, 0.42, -0.32, -0.20, trim, C30); k.box(c - 1.62, c + 1.62, 2.02, 2.2, -0.32, -0.20, trim, C30); });
      };
    }
    function hole(c) { return { u: c - 2.05, y: 0, w: 4.1, h: 9.0, arch: true, deep: 0.30, m: trim }; }
    function bay(a, b, c, i, m) { k.wall({ u: [a, b], y: [0, 17.4], o: 0, m: m, cell: 3.4, reveal: trim, holes: [hole(c)], windows: [up(c, UP[i])] }); panel(c, LOW[i], m)(); apart(k, 2, function () { shutters(k, c - 1.5, 13.25, 3.0, 4.1, green, 0, 1.28); }); }

    // ---- the front
    var P = [[0, 1.65], [9.35, 10.95], [50.05, 51.65], [59.35, 61]], c;
    bay(1.65, 9.35, 5.5, 0, brick); bay(10.95, 18.25, 14.6, 1, brick); bay(42.75, 50.05, 46.4, 5, brick); bay(51.65, 59.35, 55.5, 6, brick);
    k.wall({ u: [18.25, 42.75], y: [0, 17.4], o: 0, m: wash, cell: 2.9, reveal: trim, holes: [hole(22.9), hole(38.1), { u: 28.95, y: 0.35, w: 3.1, h: 7.55, deep: 0.55, m: trim }], windows: [up(22.9, UP[2]), up(38.1, UP[4])] });
    [[22.9, 2], [38.1, 4]].forEach(function (b) { panel(b[0], LOW[b[1]])(); apart(k, 2, function () { shutters(k, b[0] - 1.5, 13.25, 3.0, 4.1, green, 0, 1.28); }); });
    apart(k, 3, function () { P.forEach(function (p) { k.box(p[0], p[1], 0, 17.4, -0.4, 0.22, strip); }); [[18.5, 19.55], [41.45, 42.5]].forEach(function (p) { k.box(p[0], p[1], 0, 17.3, -0.2, 0.30, trim, { cell: 5 }); }); });
    // the door under its small hood: a panelled white door, a row of small lights over it
    k.door({ u: 29.1, y: 0.35, w: 2.8, h: 6.85, o: -0.5, m: door, frame: trim, panes: 0, lit: 0 });
    apart(k, 4, function () {
      [28.45, 31.95].forEach(function (u) { k.box(u, u + 0.6, 0.35, 8.05, -0.05, 0.24, trim, C30); }); k.box(28.3, 32.7, 8.05, 8.75, -0.05, 0.34, trim, C30);
      k.extrude([[27.95, 8.75], [33.05, 8.75], [33.05, 8.98], [30.5, 10.45], [27.95, 8.98]], "o", 0, 1.15, trim, { caps: "front" }); [28.35, 32.35].forEach(function (u) { k.extrude([[0, 7.55], [0.2, 7.6], [0.95, 8.75], [0, 8.75]], "u", u, u + 0.3, trim); });
    });
    k.box(29.0, 32.0, 7.22, 7.38, -0.5, -0.3, trim, C30); each(5, function (i) { k.box(29.02 + i * 0.6, 29.05 + i * 0.6 + 0.09, 7.36, 7.86, -0.46, -0.36, trim, C30); }); k.face([29.0, 7.36, -0.47], [32.0, 7.36, -0.47], [32.0, 7.88, -0.47], [29.0, 7.88, -0.47], M.light("#f0c48a", 0.10), { cell: 40 });
    apart(k, 6, function () { k.box(30.85, 31.55, 1.0, 3.3, -0.44, -0.37, door, C30); k.box(29.45, 30.15, 1.0, 3.3, -0.44, -0.37, door, C30); k.box(30.85, 31.55, 3.8, 6.5, -0.44, -0.37, door, C30); k.box(29.45, 30.15, 3.8, 6.5, -0.44, -0.37, door, C30); });
    k.box(31.6, 31.72, 3.1, 4.0, -0.42, -0.24, black, C30);
    // red things of the fire brigade on the brick: a bell above, the hose coupling below
    [[2.5, 10.1, 0.40], [2.35, 1.35, 0.26], [2.95, 1.35, 0.26]].forEach(function (b) { k.at({ at: [b[0], b[1], 0], lean: 90 }, function () { k.lathe([[b[2], 0.02], [b[2], 0.18], [b[2] * 0.5, 0.36], [0.02, 0.38]], 0, 0, red, { n: 8 }); }); });
    // ---- the frieze and the gutter all the way round
    mould(k, [[61, -32], [0, -32], [0, 0], [61, 0], [61, -32]].slice(1), [[0.10, 17.4], [0.10, 18.62], [0.34, 18.72], [0.40, 18.9], [0.86, 19.0], [0.92, 19.46], [0.5, E]], trim, { cell: 6 });
    // ---- the two sides: three bays between strips of stone
    function flank(L, F, left) {
      var S = [[0, 1.6], [10.15, 11.75], [20.25, 21.85], [30.4, 32]], B = [5.9, 16, 26.1], w = [], h = []; function f(x) { return left ? L - x : x; }
      B.forEach(function (b, i) { var c = f(b), mid = i === 1; w.push({ u: c - 1.4, y: 13.35, w: 2.8, h: 3.95, cols: left ? 4 : 1, rows: left ? 2 : 1, fw: 0.24, deep: 0.28, frame: trim, sill: trim, lit: F[i][0], hue: F[i][1], blind: F[i][2] }); if (!mid) h.push(hole(c)); });
      if (left) { w.splice(1, 1); h.push({ u: f(16) - 1.6, y: 10.5, w: 3.2, h: 6.9, deep: 0.4, m: trim }); } h.push({ u: f(16) - 1.6, y: 0.25, w: 3.2, h: 7.1, deep: 0.4, m: trim });
      k.wall({ u: [0, L], y: [0, 17.4], o: 0, m: brick, cell: 3.8, reveal: trim, holes: h, windows: w }); [0, 2].forEach(function (i) { panel(f(B[i]), F[i + 3], brick)(); });
      k.door({ u: f(16) - 1.45, y: 0.25, w: 2.9, h: 6.95, o: -0.36, m: door, frame: trim, panes: 0, lit: 0 }); if (left) k.door({ u: f(16) - 1.45, y: 10.5, w: 2.9, h: 6.75, o: -0.36, m: door, frame: trim, panes: 0, lit: 0 });
      apart(k, 3, function () { S.forEach(function (p) { var a = f(p[0]), b = f(p[1]); k.box(Math.min(a, b), Math.max(a, b), 0, 17.4, -0.3, 0.22, strip, { cell: 5 }); }); shutters(k, f(5.9) - 1.4, 13.25, 2.8, 4.1, green, 0, 1.2); });
    }
    west(k, 0, -32, 0, function (L) { flank(L, [[0.08, 0.3, 1], [0, 0, 0], [0.34, 0.05, 3], [0.09, 0.2, 1], 0, [0.06, 0.5, 2]], true); });
    east(k, 61, -32, 0, function (L) { flank(L, [[0.4, 0.2, 1], [0.05, 0.2, 1], [0.08, 0.2, 2], [0.08, 0.3, 1], 0, [0.06, 0.1, 1]], false); });
    north(k, -32, 0, 61, function (L) { k.wall({ u: [0, L], y: [0, 18.7], o: 0, m: brick, cell: 7, reveal: trim, windows: k.rows(4, [8, 53], [2.6, 13.2], 3, 4.1, { frame: trim, cols: 1, rows: 1, lit: 0.05, sill: false }) }); });
    // ---- the roof: a steep mansard, then a low hipped roof with a dark edge
    k.hip({ u: [-0.35, 61.35], o: [-32.35, 0.35], y: E, rise: 8.7, inset: 2.75, m: shake, top: low });
    k.hip({ u: [2.05, 58.95], o: [-29.95, -2.05], y: 28.32, rise: 4.68, m: low }); mould(k, [[2.2, -29.8], [2.2, -2.2], [58.8, -2.2], [58.8, -29.8]], [[0, 28.0], [0.18, 28.05], [0.18, 28.34]], edge, { cell: 9, ends: false });
    film(k, 0, 61, 0, 8.6, 0, 5, function (c, X, Y, s, r) { var i; for (i = 0; i < 46; i++) dab(c, X(61 * r()), Y(8.6 * r()), (0.7 + 2.6 * r()) * s, (0.25 + 0.7 * r()) * s, i % 3 ? "96,72,48" : "212,206,176", 0.10 + 0.20 * r()); for (i = 0; i < 9; i++) dab(c, X(61 * r()), Y(0.3), (2 + 3 * r()) * s, 0.8 * s, "44,46,38", 0.30); }, { seed: 41, plane: function (u, y) { return [u, E + y, 0.35 - y * 2.75 / 8.7 + 0.06]; } });
    // ---- dormers: a white face with a round-headed window, white cheeks, a thin curved cap
    function dormer(c, q) {
      k.wall({ u: [c - 1.35, c + 1.35], y: [19.45, 24.45], o: 0.12, m: white, cell: 4, reveal: trim, windows: [{ u: c - 0.88, y: 21.0, w: 1.76, h: 3.2, arch: 0.32, cols: 3, rows: 2, fw: 0.13, deep: 0.14, frame: trim, sill: false, lit: q[0], hue: q[1], blind: q[2] }] });
      k.box(c - 1.34, c + 1.34, 19.45, 24.45, -2.4, 0.10, white, { skip: "front bottom top", cell: 5 }); var a = k.bow(c - 1.5, c + 1.5, 24.4, 0.42, 6), i; k.extrude(a.concat([[c + 1.5, 24.18], [c - 1.5, 24.18]]), "o", -2.9, 0.30, trim, { caps: "front", cell: 5 });
      apart(k, 7, function () { for (i = 0; i < 6; i++) k.face([a[i][0], a[i][1] + 0.06, 0.36], [a[i + 1][0], a[i + 1][1] + 0.06, 0.36], [a[i + 1][0], a[i + 1][1] + 0.06, -3], [a[i][0], a[i][1] + 0.06, -3], edge, { cell: 6 }); k.box(c - 1.12, c + 1.12, 20.55, 20.8, 0.1, 0.24, trim, C30); });
    }
    dormer(5.5, [0.09, 0.2, 1]); dormer(14.6, [0.85, 0.15, 0]); dormer(46.4, [0.08, 0.3, 1]); dormer(55.5, [0.07, 0.2, 3]);
    // on the sides: three dormers; the middle one on the left is the door of the fire stairs
    east(k, 61, -32, 0, function () { dormer(5.9, [0.07, 0.2, 1]); dormer(16, [0.3, 0.1, 3]); dormer(26.1, [0.07, 0.2, 1]); });
    west(k, 0, -32, 0, function () { dormer(26.1, [0.08, 0.2, 1]); dormer(5.9, [0.07, 0.2, 1]); k.box(14.1, 17.9, 19.3, 27.0, -3.2, 0.05, white, { cell: 5 }); k.box(13.9, 18.1, 27.0, 27.25, -3.3, 0.35, edge, { cell: 9 }); k.box(14.6, 17.4, 19.3, 26.2, 0.0, 0.10, door, C30); });
    // ---- the portico: floor, four thin square columns, a beam, and the pediment
    var CU = [19.45, 26.82, 34.18, 41.55], F = 5.75, A = 27.35, S = (A - 19.45) / 13.55;     // F: its front; A: its peak; S: how steep
    k.box(18.0, 43.0, 0, 0.35, 0, 6.1, conc, { cell: 3 }); CU.forEach(function (u) { apart(k, 8, function () { k.box(u - 0.43, u + 0.43, 0.35, 16.9, F - 1.0, F - 0.14, trim, { all: true, cell: 4 }); }); k.box(u - 0.52, u + 0.52, 0.35, 0.75, F - 1.09, F - 0.05, trim, { all: true, cell: 6 }); k.box(u - 0.50, u + 0.50, 16.45, 16.62, F - 1.07, F - 0.07, trim, { all: true, cell: 6 }); k.box(u - 0.56, u + 0.56, 16.85, 17.25, F - 1.13, F - 0.01, trim, { all: true, cell: 6 }); });
    k.box(18.9, 42.1, 17.25, 18.6, 0.1, F, trim, { cell: 4, skip: "bottom" }); k.face([18.9, 17.25, 0.1], [42.1, 17.25, 0.1], [42.1, 17.25, F], [18.9, 17.25, F], white, { cell: 3.4 });
    mould(k, [[18.9, 0.6], [18.9, F], [42.1, F], [42.1, 0.6]], [[0, 18.55], [0.18, 18.65], [0.24, 18.85], [0.78, 18.95], [0.84, 19.45], [0, 19.5]], trim, { cell: 6 });
    k.face([18.9, 19.48, F], [42.1, 19.48, F], [30.5, 19.48 + 11.6 * S - 0.35, F], [30.5, 19.48 + 11.6 * S - 0.35, F], white, { cell: 4 });
    [-1, 1].forEach(function (s) {
      function x(d) { return 30.5 + s * d; }
      k.extrude([[x(0), A - 1.32], [x(0), A - 0.30], [x(13.4), A - 0.30 - 13.4 * S], [x(13.4), A - 0.62 - 13.4 * S], [x(12.6), A - 1.32 - 12.6 * S]], "o", F - 0.1, F + 0.86, trim, { cell: 6 }); apart(k, 9, function () { k.extrude([[x(0), A - 1.55], [x(0), A - 1.2], [x(12.2), A - 1.2 - 12.2 * S], [x(12.2), A - 1.55 - 12.2 * S]], "o", F - 0.1, F + 0.34, trim, { cell: 6 }); });
      k.extrude([[x(0), A - 0.32], [x(0), A], [x(13.62), A - 13.62 * S], [x(13.62), A - 0.32 - 13.62 * S]], "o", -3.2, F + 0.98, edge, { caps: "front", cell: 7, open: [] });
      var a = [x(13.62), A + 0.03 - 13.62 * S], b = [x(0), A + 0.03]; if (s < 0) k.face([a[0], a[1], -2.6], [a[0], a[1], F + 0.98], [b[0], b[1], F + 0.98], [b[0], b[1], -2.6], shake, { cell: 3.4 }); else k.face([a[0], a[1], F + 0.98], [a[0], a[1], -2.6], [b[0], b[1], -2.6], [b[0], b[1], F + 0.98], shake, { cell: 3.4 });
    });
    // its small window, round-headed in a square frame
    apart(k, 10, function () { k.box(28.92, 32.08, 20.35, 24.35, F, F + 0.16, trim, C30); k.box(29.12, 31.88, 20.55, 24.2, F + 0.16, F + 0.24, trim, C30); });
    k.at({ at: [0, 0, F + 0.60] }, function () { k.window({ u: 29.52, y: 20.85, w: 1.96, h: 3.15, arch: 0.45, cols: 3, rows: 2, fw: 0.12, deep: 0.02, frame: trim, sill: false, lit: 0.34, hue: 0.08, blind: 0 }, -0.10); });
    // ---- a chimney behind the ridge, vents on the roof, rain pipes
    k.box(11.6, 14.2, 27, 34.3, -26, -23.4, brick, { all: true, skip: "bottom" }); k.box(11.4, 14.4, 33.55, 34.0, -26.2, -23.2, brick, { all: true, cell: 9 });
    [[17, -5.2], [45.8, -5.2]].forEach(function (p) { k.box(p[0] - 0.5, p[0] + 0.5, 29.0, 29.75, p[1] - 0.7, p[1], edge, { cell: 9 }); }); [22, 40.6].forEach(function (u) { k.lathe([[0.36, 32.6], [0.36, 33.25], [0.72, 33.35], [0.6, 33.65], [0.1, 33.8]], u, -16.6, M.metal("#3a3b3c", { rough: 0.6 }), { n: 8 }); });
    pipe(k, [[18.3, 18.9, 0.9], [18.3, 18.4, 0.55], [18.3, 1.0, 0.45], [18.3, 0.35, 0.75], [17.6, 0.15, 2.0]], 0.13, edge); pipe(k, [[42.7, 18.9, 0.9], [42.7, 18.4, 0.55], [42.7, 1.0, 0.45], [42.7, 0.35, 0.8], [43.1, 0.15, 2.2]], 0.13, trim);
    // ---- the walk: down from the door between black rails, and an arm of it to the right corner
    k.face([28.4, 0.37, 6.0], [32.8, 0.37, 6.0], [32.8, 0.37, 5.8], [28.4, 0.37, 5.8], conc); k.face([28.4, 0.08, 17.2], [32.8, 0.08, 17.2], [32.8, 0.36, 6.05], [28.4, 0.36, 6.05], conc, { cell: 3 }); k.face([28.4, 0, 17.2], [28.4, 0.08, 17.2], [28.4, 0.36, 6.05], [28.4, 0, 6.05], conc); k.box(28.4, 32.8, 0, 0.08, 17.2, 24.4, conc, { cell: 3 }); k.box(32.8, 63.6, 0, 0.08, 17.6, 21.6, conc, { cell: 4 });
    handrail(k, [[28.65, 0.36, 5.0], [28.65, 0.34, 7.0], [28.65, 0.08, 17.0]], 2.95, black); handrail(k, [[32.55, 0.36, 5.0], [32.55, 0.34, 7.0], [32.55, 0.08, 17.3]], 2.95, black, { ends: [0] }); handrail(k, [[33.1, 0.08, 17.75], [63.2, 0.08, 17.75]], 2.95, black, { ends: [1] }); handrail(k, [[34.6, 0.08, 21.45], [63.2, 0.08, 21.45]], 2.95, black);
    // ---- the fire stairs: posts, four landings, four flights in two lanes
    var W = -13.9, X = -9.9, R = -4.0, o0 = -19.0, o1 = -15.7, o2 = -15.5, o3 = -12.2;
    k.fine(6, function () { [[W, o0], [W, o3], [X, o0], [X, o3], [R, o0], [R, o3], [-0.75, o0], [-0.75, o3]].forEach(function (p) { k.box(p[0] - 0.3, p[0] + 0.3, 0, p[0] < X + 0.1 ? 18.3 : 22.35, p[1] - 0.3, p[1] + 0.3, timber, { all: true, skip: "bottom" }); }); });
    deck(k, W, X, 6.6, o0, o3, timber, "right"); deck(k, R, -0.4, 10.5, o0, o3, timber, "left right"); deck(k, W, X, 15.2, o0, o3, timber, "right"); deck(k, R, -0.4, 19.2, o0, o3, timber, "left right");
    flight(k, R + 1.4, 0, X, 6.6, o0, o1, timber, { one: true }); flight(k, X, 6.6, R, 10.5, o2, o3, timber); flight(k, R, 10.5, X, 15.2, o0, o1, timber, { one: true }); flight(k, X, 15.2, R, 19.2, o2, o3, timber);
    // four low bushes in front of them, red-brown below and yellow-green on top
    [[-12.2, 1.55], [-8.4, 1.35], [-4.7, 1.4], [-0.9, 1.7]].forEach(function (b) { k.leaves({ at: [b[0], b[1] * 0.75, 2.2], r: [b[1] * 0.9, b[1] * 0.8, b[1] * 0.9], n: 30, size: 0.46, m: M.leaf("#6d4a33", { kind: "small", vary: 0.4 }), shell: 0.7 }); k.leaves({ at: [b[0], b[1] * 1.45, 2.2], r: [b[1], b[1] * 0.75, b[1]], n: 50, size: 0.46, m: M.leaf("#8a8f45", { kind: "small", vary: 0.45 }), shell: 0.8 }); });
    // ---- the letters on the white wall over the door, and two flags on slanted poles
    apart(k, 11, function () { letters(k, "PKF", 30.6, 11.75, 1.95, 0.42, 0.06, 0.16, blue); });
    var gold = M.cloth("#d8b445", { through: 0.35 }), pale = M.cloth("#dcd8cc", { through: 0.35 }), fr = M.cloth("#9b1f2a", { through: 0.3 }), fb = M.cloth("#1f2a52", { through: 0.25 });
    banner(k, [19.1, 15.6, F - 0.3], [15.9, 17.6, F + 2.5], 3.6, 2.7, function (at) { cloth(k, at, 0, 1, 0, 0.34, gold, 7); cloth(k, at, 0, 1, 0.34, 0.68, pale, 7); cloth(k, at, 0, 1, 0.68, 1, gold, 7); });
    banner(k, [26.82, 15.4, F - 0.1], [25.7, 18.0, F + 3.6], 3.8, 2.6, function (at) { each(13, function (i) { cloth(k, at, i < 7 ? 0.42 : 0, 1, i / 13, (i + 1) / 13, i % 2 ? pale : fr, i < 7 ? 3 : 5); }); cloth(k, at, 0, 0.42, 0, 7 / 13, fb, 4); });
    // ---- night: one warm lamp high over the door
    return function () {
      k.lathe([[0.22, 0], [0.26, 0.3], [0.05, 0.42]].map(function (p) { return [p[0], p[1] + 10.95]; }), 30.5, 0.42, black, { n: 8 }); k.ball([30.5, 10.92, 0.42], 0.16, M.light("#ffd9a0", 5), { n: 6 });
      k.light(30.5, 10.9, 2.2, "#ffc88a", 0.30, { down: true, r: 0.3 }); k.light(30.5, 11.6, 3.4, "#ffc88a", 0.10, { r: 0.5 }); k.halo(30.5, 10.95, 0.9, 1.0, "#ffcf96", 0.22);
    };
  });

  // A square wooden column: a plain shaft, a thin ring under the head and a flat cushion on top
  function post(k, u, o, y0, y1, s, m) { var a = s / 2; apart(k, 8, function () { k.box(u - a, u + a, y0, y1 - 0.3, o - a, o + a, m, { all: true, cell: 4.4, skip: "top bottom" }); }); k.box(u - a - 0.07, u + a + 0.07, y1 - 1.02, y1 - 0.86, o - a - 0.07, o + a + 0.07, m, { all: true, cell: 6 }); k.box(u - a - 0.14, u + a + 0.14, y1 - 0.42, y1, o - a - 0.14, o + a + 0.14, m, { all: true, cell: 6 }); }
  function tint(c, f) { var n = parseInt(c.slice(1), 16), o = "#", i; for (i = 16; i >= 0; i -= 8) o += ("0" + clamp(Math.round((n >> i & 255) * f), 0, 255).toString(16)).slice(-2); return o; }
  // A shrub: an uneven heap with sprays of leaves standing out of it on every side one can see, each spray cut from a single triangle. r, d: half its width and depth, h: height; c: its color;
  // q: {kind, n: sprays, size, peak: 0 round .. 1 drawn to a top, up: how steeply the sprays rise, heart: how dark the inside is, wild: how uneven, back: sprays behind too}
  function shrub(k, u, o, y, r, d, h, c, q) {
    q = q || {}; var n = 11, f0 = 6 * k.rnd(), f1 = 6 * k.rnd(), pk = q.peak || 0, W = q.wild === undefined ? 1 : q.wild, rows = [], i, j, ms = [0.80, 0.96, 1.14].map(function (f) { return M.leaf(tint(c, f), { kind: q.kind || "dense", sway: 0.05, vary: 0.25 }); }), R, N = q.n || Math.round(26 * Math.sqrt(r * h)), z = q.size || 0.7, rise = q.up === undefined ? 0.8 : q.up;
    R = function (a, t) { var p = (0.80 + 0.5 * Math.min(t, 0.4)) * mix(Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6))), Math.pow(1 - t, 0.8), pk); return p * (1 + W * (0.12 * Math.sin(a * 2 + f0 + t * 6) + 0.08 * Math.sin(a * 5 - t * 11 + f1))); };
    k.group(function () { k.fine(9, function () {
      [0, 0.22, 0.45, 0.66, 0.84, 0.95, 1].forEach(function (t) { var w = []; for (j = 0; j < n; j++) { var a = j / n * 6.283185, e = Math.max(R(a, t) * 0.88, 0.02); w.push([u + Math.sin(a) * e * r, y + (h - 0.3) * t, o + Math.cos(a) * e * d]); } rows.push(w); }); k.loft(rows, M.grass(tint(c, q.heart || 0.62)));
      for (i = 0; i < N; i++) {
        var t = Math.pow((i + 0.5) / N, 0.88) * 0.99, a = i * 2.39996 + 0.5 * k.rnd(); if (!q.back && Math.cos(a) < -0.5) continue; var e = R(a, t) * 0.92, sn = Math.sin(a), cs = Math.cos(a), P = [u + sn * e * r, y + 0.1 + (h - 0.25) * t, o + cs * e * d], s = z * k.between(0.75, 1.35), out = k.between(0.3, 1.0) * (1.1 - rise * 0.5), g = k.between(-0.7, 0.7), up = rise * k.between(0.7, 1.25), nn = [sn, 0.15 + t * 0.8, cs], tw = k.between(0, 6.28);
        var ax = [cs * s, g * s * 0.7, -sn * s], ay = [sn * out * s - g * cs * s, up * s, cs * out * s + g * sn * s], A = [0, 2.0944, 4.18879].map(function (w) { var x = 1.68 * Math.cos(w + tw), v = 1.68 * Math.sin(w + tw); return k.vert([P[0] + ax[0] * x + ay[0] * v, P[1] + ax[1] * x + ay[1] * v, P[2] + ax[2] * x + ay[2] * v], nn, ms[i % 3], [0.5 + 0.84 * Math.cos(w), 0.5 + 0.84 * Math.sin(w)]); }); k.tri(A[0], A[1], A[2]);
      }
    }); });
  }
  // A clump of broad leaves low on the ground, as hostas grow: each leaf rises, arches over and hangs
  function hosta(k, u, y, o, r, m) {
    k.group(function () { k.fine(9, function () { for (var i = 0; i < 17; i++) { var a = i * 2.39996 + 0.5 * k.rnd(), t = 0.25 + 0.75 * (i / 16), c = Math.cos(a), s = Math.sin(a), w = 0.24 * r, h = r * (1.0 - 0.5 * t) * k.between(0.9, 1.1); if (s < -0.75) continue;
      var L = [[0.06, 0.1, 0.12], [0.50 * t, 0.86, 1], [0.88 * t, 0.98, 1], [1.22 * t, 0.62, 0.1]], P = L.map(function (l, j) { var n = j < 2 ? [c * -0.3, 0.9, s * 0.5 + 0.4] : [c * 0.5, 0.75, s * 0.5 + 0.35]; return [-1, 1].map(function (g) { return k.vert([u + c * l[0] * r - s * w * l[2] * g, y + h * l[1], o + s * l[0] * r + c * w * l[2] * g], n, m, [g, j]); }); });
      for (var j = 0; j < 3; j++) { k.tri(P[j][1], P[j][0], P[j + 1][0]); k.tri(P[j][1], P[j + 1][0], P[j + 1][1]); } } }); });
  }

  // ==================== Tau Kappa Epsilon, Ellis Avenue
  // Right: a long house of pale limestone behind six white columns two stories high, black shutters, six small pointed dormers on a gray roof that is cut off flat and white, and pairs of tall stone
  // chimneys on both ends. Left, 19 feet nearer: the flat dormitory wing of tan brick, blank toward the street but for one tall strip of glass, its white roof carried over to the columns as a deep porch.
  model("tke", { w: 102, h: 33, d: 71 }, function (k) {
    k.lit = 0; k.plot = [-20, 122, -18, 64];
    var tan = M.brick("#b59b82", { h: 0.225, long: 4, mortar: 0.8, vary: 0.16 }), lime = M.brick("#c9bfab", { h: 0.62, long: 3, mortar: 1, vary: 0.20 }), white = M.paint("#dfddd6", { rough: 0.6, grime: 0.2 }), panel = M.paint("#d3d2cd", { rough: 0.65, grime: 0.35 }), ceil = M.paint("#cfc9ba", { rough: 0.8, grime: 0.3 }), slate = M.shingle("#a29f94", { h: 0.42, vary: 0.22 }), roof = M.paint("#b9b9b4", { rough: 0.9, grime: 0.6 }),
      black = M.boards("#322f2e", { h: 0.24, wear: 0.05 }), iron = M.paint("#17181a", { rough: 0.5 }), conc = M.paint("#aaa294", { rough: 0.95, grime: 0.75 }), wall = M.stone("#9c8d79", { h: 0.55, long: 2.0, relief: 0.5 }), soil = M.paint("#3a2d22", { rough: 1, grime: 0.5 }), brown = M.paint("#3b2f28", { rough: 0.5 });
    var FL = 3.7, T0 = 23.2, W = 50.9, H0 = 51, H1 = 100.7, OW = -28, OC = -19.6, C30 = { cell: 30 };     // FL: the floor of the porch; T0: the edge of all the flat roofs; W: the right wall of the wing; H0, H1, OW: ends and front of the house; OC: its row of columns
    // ---- the wing: a blank front of tan brick, one strip of glass in a white frame
    k.wall({ u: [0, W], y: [0, 22.1], o: 0, m: tan, cell: 5.2, holes: [{ u: 47.1, y: 9.6, w: 2.35, h: 12.5, deep: 0.35, m: white }] });
    k.box(47.1, 49.45, 9.6, 22.1, -0.6, -0.3, white, { cell: 8 }); [[10.55, 0.05, 0.3, 2], [13.45, 0.08, 0.2, 2], [16.4, 0.06, 0.4, 2]].forEach(function (p) { k.window({ u: 47.45, y: p[0], w: 1.65, h: 2.65, kind: "fixed", fw: 0.08, deep: 0.04, frame: white, sill: false, lit: p[1], hue: p[2], blind: p[3] }, -0.1); });
    // its left side along the drive: five upright white strips, a wide window on each of three floors
    west(k, 0, -71, 0, function (L) {
      var S = [46.7, 36.5, 26.2, 15.7, 5.4], R = [[0.06, 0.3, 1], [0.07, 0.2, 2], [0.62, 0.12, 2], [0.05, 0.4, 0], [0.08, 0.2, 1], [0.05, 0.4, 3], [0.7, 0.3, 1], [0.05, 0.5, 2], [0.06, 0.2, 3], [0.55, 0.8, 0], [0.05, 0.3, 1], [0.08, 0.1, 2], [0.05, 0.5, 1], [0.48, 0.05, 3], [0.06, 0.2, 1]];
      [[0, 6.75, [1.3]], [6.75, 22.1, [9.1, 17.6]]].forEach(function (f, e) { var a0 = e ? 6.75 : 0.45;      // in two halves, so that the lamp under the canopy lights only what is under it
        S.concat([-2.55]).forEach(function (c, i) { k.box(i ? L - S[i - 1] + 2.55 : 0, L - c - 2.55, f[0], f[1], -0.25, 0, tan, { cell: 5.6, skip: "top bottom" }); });
        S.forEach(function (c, i) { var a = L - c - 2.55; if (!e) k.box(a, a + 5.1, 0, 0.45, -0.25, 0, tan, { cell: 6, skip: "left right bottom" }); k.wall({ u: [a, a + 5.1], y: [a0, f[1]], o: -0.25, m: panel, cell: 6, windows: f[2].map(function (y, j) { var r = R[(i * 3 + j + e) % 15]; return { u: a + 0.72, y: y, w: 4.1, h: 2.85, kind: "case", cols: 1, rows: 1, fw: 0.14, deep: 0.16, frame: white, sill: false, lit: r[0], hue: r[1], blind: r[2] }; }) }); });
      });
      // the door of the wing under its flat white canopy
      k.box(L - 20, L - 8.2, 5.7, 6.75, 0, 4.6, white, { cell: 6 }); k.box(L - 12.6, L - 9.0, 0.1, 5.7, -0.02, 0.12, brown, C30); k.box(L - 12.3, L - 10.95, 1.2, 5.3, 0.1, 0.16, M.light("#e8b876", 0.22), C30); k.box(L - 20.4, L - 7.8, 0, 0.14, 0, 5, conc, { cell: 6 });
      k.box(L - 50.6, L - 50.4, 19.4, 19.65, 0, 1.3, iron, C30); [4, 9].forEach(function (x) { k.box(x, x + 0.9, 1.2, 2.1, 0, 0.3, M.metal("#8b8d8c", { rough: 0.6 }), C30); });
    });
    k.fine(5, function () { north(k, -71, 0, 102, function (L) { k.wall({ u: [0, L], y: [0, 22.4], o: 0, m: tan, cell: 9, windows: k.rows(6, [8, 94], [4.5, 13.5], 3.4, 4, { frame: white, lit: 0.05, sill: false }) }); });
    east(k, 102 - 1.3, -71, OW, function (L) { k.wall({ u: [0, L], y: [0, 22.9], o: 0, m: lime, cell: 6, windows: k.rows(4, [5, 37], [6.2, 15.2], 2.9, 4, { frame: white, cols: 2, rows: 2, lit: 0.06, sill: false }) }); }); });
    // the wing's flat roof, white, its edge standing out a foot, with a low dome on it
    function lid(a, b, back, front, skip) { k.box(a, b, T0 - 0.42, T0, back, front, white, { cell: 6, skip: skip || "" }); k.box(a + 0.16, b - 0.16, T0 - 1.0, T0 - 0.42, back, front - 0.16, white, { cell: 6, skip: "top " + (skip || "") }); }
    lid(-1.0, W + 0.2, -71.4, 1.0, "right"); k.face([-0.9, T0 + 0.02, 0.9], [W, T0 + 0.02, 0.9], [W, T0 + 0.02, -71], [-0.9, T0 + 0.02, -71], roof, { cell: 7 });
    k.ball([39.4, T0 + 0.1, -2.2], [1.0, 0.75, 1.0], white, { n: 10 }); [[16, -18], [30, -44]].forEach(function (p) { k.box(p[0] - 1.4, p[0] + 1.4, T0, T0 + 1.5, p[1] - 1.2, p[1] + 1.2, M.metal("#9a9c9c", { rough: 0.6 }), { all: true, cell: 9 }); }); [[8, -30], [40, -30], [22, -60]].forEach(function (p) { k.rod([p[0], T0, p[1]], [p[0], T0 + 1.6, p[1]], 0.16, M.metal("#8d8f8e", { rough: 0.6 }), { n: 6, caps: true }); });

    // ---- the porch between the two: floor, the wing's side wall behind it, columns, beams and the roof
    k.box(49.6, 60.2, FL - 0.5, FL, OW, 0.5, conc, { cell: 4 }); k.box(60.2, 102, FL - 0.4, FL, OW, OC + 1.2, conc, { cell: 4 }); k.face([60.2, 0, 0.5], [60.2, 0, OC], [60.2, FL, OC], [60.2, FL, 0.5], conc);
    east(k, W, OW, 0, function (L) { k.wall({ u: [0, L], y: [FL, 21.9], o: 0, m: tan, cell: 4, holes: [{ u: 9.1, y: FL, w: 3.6, h: 15.9, deep: 0.3, m: white }] }); k.box(9.1, 12.7, FL, 15.4, -0.5, -0.2, white, { cell: 5 }); k.window({ u: 9.25, y: 15.5, w: 3.3, h: 4.0, kind: "case", fw: 0.16, deep: 0.05, frame: white, sill: false, lit: 0.30, hue: 0.12, blind: 2 }, -0.1); k.box(9.1, 12.7, 19.4, 19.6, -0.4, -0.05, white, C30); });
    var CU = [58, 66.6, 75.3, 83.9, 92.5, 101.15]; CU.forEach(function (u) { post(k, u, OC, FL, 20.7, 1.12, white); }); post(k, 51.55, -0.9, FL, 20.7, 1.12, white); post(k, 59.0, -0.9, FL, 20.7, 1.12, white); post(k, 59.0, -10.2, FL, 20.7, 1.12, white);
    k.box(W, 59.6, 20.7, 22.2, -1.45, -0.3, white, { all: true, cell: 5, skip: "top" }); k.box(58.45, 59.6, 20.7, 22.2, OC + 0.6, -1.45, white, { all: true, cell: 5, skip: "top front back" }); k.box(57.4, 101.75, 20.7, 22.2, OC - 0.55, OC + 0.6, white, { all: true, cell: 5, skip: "top" }); k.box(100.6, 101.75, 20.7, 22.2, OW, OC - 0.55, white, { all: true, cell: 5, skip: "top front back" });
    k.face([W, 22.0, OW], [59.4, 22.0, OW], [59.4, 22.0, -0.5], [W, 22.0, -0.5], ceil, { cell: 4 }); k.face([59.4, 22.0, OW], [101.6, 22.0, OW], [101.6, 22.0, OC + 0.3], [59.4, 22.0, OC + 0.3], ceil, { cell: 4 });
    lid(W - 0.6, 60.4, -19.4, 1.0, "left"); lid(60.4, 102, -28.5, OC + 1.45, "left"); k.face([W, T0 + 0.02, 0.9], [60.35, T0 + 0.02, 0.9], [60.35, T0 + 0.02, -28], [W, T0 + 0.02, -28], roof, { cell: 6 }); k.face([60.3, T0 + 0.02, OC + 1.4], [101.95, T0 + 0.02, OC + 1.4], [101.95, T0 + 0.02, -28.6], [60.3, T0 + 0.02, -28.6], roof, { cell: 6 });

    // ---- the stone front of the house: shuttered windows above; below, tall windows in three tiers, the door in the fourth bay from the right end but one
    var B = [53.9, 62.3, 71, 79.7, 88.25, 96.75], up = [], low = [], tall = [], dw = 88.25;
    B.forEach(function (c, i) { var q = [[0.05, 0.3, 1], [0.06, 0.2, 2], [0.55, 0.14, 2], [0.07, 0.4, 1], [0.05, 0.2, 3], [0.42, 0.06, 1]][i]; up.push({ u: c - 1.45, y: 15.2, w: 2.9, h: 4.0, cols: 4, rows: 2, fw: 0.2, deep: 0.3, frame: white, sill: lime, lit: q[0], hue: q[1], blind: q[2] }); });
    [0, 5].forEach(function (i) { low.push({ u: B[i] - 1.45, y: 6.25, w: 2.9, h: 4.05, cols: 4, rows: 2, fw: 0.2, deep: 0.3, frame: white, sill: lime, lit: i ? 0.06 : 0.05, hue: 0.3, blind: 1 }); });
    skin(k, { u: [H0, H1], y: [FL, 22.0], o: OW, m: lime, cell: 3.2, reveal: white, windows: up.concat(low), holes: [{ u: dw - 1.55, y: FL, w: 3.1, h: 6.75, deep: 0.45, m: white }].concat([1, 2, 3].map(function (i) { return { u: B[i] - 1.95, y: 4.05, w: 3.9, h: 6.65, deep: 0.3, m: white }; })) });
    // each tall window: three tiers of panes in one white casing
    [1, 2, 3].forEach(function (i) { var c = B[i], q = [[0.42, 0.10], [0.78, 0.16], [0.78, 0.13]][i - 1]; [[4.35, 1.95, 1], [6.3, 1.8, 1], [8.1, 2.3, 2]].forEach(function (t) { k.window({ u: c - 1.65, y: t[0], w: 3.3, h: t[1], kind: "fixed", cols: 4, rows: t[2] + 1, fw: 0.13, deep: 0.3, frame: white, sill: false, lit: q[0], hue: q[1], blind: 0 }, OW); });
      [[c - 1.95, c - 1.65, 4.05, 10.7], [c + 1.65, c + 1.95, 4.05, 10.7], [c - 1.65, c + 1.65, 10.4, 10.7], [c - 1.65, c + 1.65, 4.05, 4.35]].forEach(function (b) { k.box(b[0], b[1], b[2], b[3], OW - 0.3, OW + 0.12, white, C30); }); });
    apart(k, 2, function () { B.forEach(function (c, i) { shutters(k, c - 1.45, 15.1, 2.9, 4.2, black, OW, 1.42); if (i === 0 || i === 5) shutters(k, c - 1.45, 6.15, 2.9, 4.25, black, OW, 1.42); }); });
    // the door: white, panelled, between flat pilasters under a straight moulded head
    k.door({ u: dw - 1.45, y: FL, w: 2.9, h: 6.65, o: OW - 0.42, m: white, frame: white, panes: 0, lit: 0 });
    apart(k, 4, function () { [[-2.35, -1.6], [1.6, 2.35]].forEach(function (p) { k.box(dw + p[0], dw + p[1], FL, 10.5, OW - 0.1, OW + 0.28, white, { cell: 5 }); }); k.box(dw - 2.4, dw + 2.4, 10.5, 11.1, OW - 0.1, OW + 0.32, white, C30); k.box(dw - 2.6, dw + 2.6, 11.1, 11.35, OW - 0.1, OW + 0.55, white, C30); k.box(dw - 2.8, dw + 2.8, 11.35, 11.7, OW - 0.1, OW + 0.8, white, C30); });
    apart(k, 6, function () { [[-1.1, -0.15], [0.15, 1.1]].forEach(function (x) { [[4.4, 6.6], [7.1, 9.6]].forEach(function (y) { k.box(dw + x[0], dw + x[1], y[0], y[1], OW - 0.4, OW - 0.3, white, C30); }); }); }); k.box(dw - 1.25, dw - 1.13, 6.3, 7.5, OW - 0.36, OW - 0.16, iron, C30);
    // rusty streaks in the stone, thin and in patches, and here and there a course that shows
    film(k, H0, H1, 4, 21, OW, 6, function (c, X, Y, s, r) {
      var i, j; for (i = 0; i < 17; i++) { var u = 51 + 50 * r(), y = 5 + 15 * r(); for (j = 0; j < 6; j++) dab(c, X(u + 3.2 * r()), Y(y + 1.6 * r()), (0.5 + 1.4 * r()) * s, (0.07 + 0.07 * r()) * s, j % 3 ? "158,104,48" : "110,92,72", 0.22 + 0.30 * r()); }
      for (i = 0; i < 46; i++) { c.fillStyle = "rgba(96,84,66," + (0.10 + 0.14 * r()).toFixed(3) + ")"; c.fillRect(X(51 + 48 * r()), Y(4.2 + 0.52 * Math.floor(32 * r())), (1.2 + 3 * r()) * s, Math.max(1, 0.05 * s)); }
    }, { seed: 23 });
    pipe(k, [[100.95, 21.9, OW + 0.5], [100.95, 4.0, OW + 0.5]], 0.14, white); pipe(k, [[101.6, 21.9, OC - 4], [101.6, 21.0, OC - 4], [101.6, 0.3, OC - 4]], 0.12, brown);

    // ---- the roof: gable walls of stone rising a little above gray shingles, cut off flat on top with a white edge
    var Y0 = 22.9, Y1 = 32.75, A = OW + 0.2, C = OW - 11.2, D = -59, E = -71.2;
    k.face([H0 + 0.7, Y0, A], [H1 - 0.7, Y0, A], [H1 - 0.7, Y1, C], [H0 + 0.7, Y1, C], slate, { cell: 4 }); k.face([H1 - 0.7, Y0, E], [H0 + 0.7, Y0, E], [H0 + 0.7, Y1, D], [H1 - 0.7, Y1, D], slate, { cell: 8 }); k.box(H0 + 0.6, H1 - 0.6, Y1 - 0.12, Y1 + 0.22, D - 0.3, C + 0.32, roof, { all: true, cell: 7 }); k.box(H0 + 0.6, H1 - 0.6, Y1 - 0.14, Y1 + 0.24, C + 0.3, C + 0.42, white, { cell: 7 });
    [[H0, H0 + 0.75], [H1 - 0.75, H1]].forEach(function (g) { k.extrude([[E, Y0 - 2], [A + 0.35, Y0 - 2], [A + 0.35, Y0 + 0.6], [C + 0.1, Y1 + 0.85], [D, Y1 + 0.85], [E, Y0 + 0.6]], "u", g[0], g[1], lime, { cell: 6 }); });
    // chimneys in pairs on both ends, a clay pot on the one nearest the wing
    k.fine(5, function () { [[50.3, 52.55], [99.2, 101.45]].forEach(function (g, i) { [[-37.2, -33.6], [-47.6, -44.0]].forEach(function (z, j) { k.box(g[0], g[1], 20, 38.2, z[0], z[1], lime, { all: true, skip: "bottom", cell: 5 }); k.box(g[0] - 0.22, g[1] + 0.22, 37.6, 38.0, z[0] - 0.22, z[1] + 0.22, lime, { all: true, cell: 9 }); k.box(g[0] - 0.1, g[1] + 0.1, 38.0, 38.4, z[0] - 0.1, z[1] + 0.1, conc, { all: true, cell: 9 }); if (!i && !j) k.lathe([[0.55, 38.4], [0.5, 39.2], [0.6, 39.25], [0.6, 39.5], [0.3, 39.52]], (g[0] + g[1]) / 2, (z[0] + z[1]) / 2, M.paint("#b5552f", { rough: 0.85 }), { n: 8 }); }); }); });
    // six pointed dormers of white boards, small and close to the edge
    B.forEach(function (c, i) {
      var o = OW - 1.7, y = 23.0, e = 27.15, p = 29.0, q = [[0.05, 0.3, 0], [0.62, 0.10, 3], [0.05, 0.2, 1], [0.06, 0.2, 1], [0.5, 0.3, 3], [0.05, 0.2, 0]][i]; if (!i) c += 0.6;
      k.extrude([[c - 1.65, y], [c + 1.65, y], [c + 1.65, e], [c, p], [c - 1.65, e]], "o", OW - 8.2, o, white, { caps: "front", cell: 5, open: [0, 2, 3] });
      [[c, p + 0.12, c + 1.9, e - 0.12], [c - 1.9, e - 0.12, c, p + 0.12]].forEach(function (g) { k.face([g[0], g[1], o + 0.22], [g[2], g[3], o + 0.22], [g[2], g[3], OW - 9], [g[0], g[1], OW - 9], slate, { cell: 6 }); }); k.extrude([[c - 1.92, e - 0.32], [c, p - 0.18], [c + 1.92, e - 0.32], [c + 1.92, e - 0.08], [c, p + 0.10], [c - 1.92, e - 0.08]], "o", o - 0.1, o + 0.2, white, { caps: "front", cell: 9 });
      k.at({ at: [0, 0, o] }, function () { k.window({ u: c - 0.92, y: 23.5, w: 1.84, h: 3.25, cols: 4, rows: 2, fw: 0.12, deep: 0.02, frame: white, sill: false, lit: q[0], hue: q[1], blind: q[2] }, 0.14); });
    });
    [60.6, 75.9, 83.7, 91.6].forEach(function (u) { k.box(u - 0.38, u + 0.38, 31.3, 31.85, C - 0.2, C + 1.5, iron, { cell: 9 }); });

    // ---- wide steps that turn the corner, the planter beside them, a low stone wall with hostas along the porch
    each(5, function (i) { var y1 = FL * (5 - i) / 6 + 0.05, x = 59.9 + 1.15 * (i + 1), z = 0.45 + 1.15 * (i + 1); k.box(49.6, x, 0, y1, -10.5, z, conc, { cell: 4, skip: "left bottom" }); });
    k.box(26, 49.6, 0, 3.15, 0, 5.6, tan, { cell: 4 }); k.box(25.8, 49.75, 3.15, 3.4, -0.1, 5.8, conc, { cell: 5 }); k.face([26.4, 3.42, 5.1], [49.2, 3.42, 5.1], [49.2, 3.42, 0], [26.4, 3.42, 0], soil, { cell: 6 });
    var turf = M.grass("#48582b", { leaves: 0.2 }), TB = 1.4; [[66.2, 0.04, 71, TB], [71, TB, 99, TB], [99, TB, 107, 0.04]].forEach(function (g) { k.face([g[0], 0.04, 7], [g[2], 0.04, 7], [g[2], g[3], -10.3], [g[0], g[1], -10.3], turf, { cell: 6 }); }); k.face([102, 0, -10.3], [107, 0.04, -10.3], [107, 0.04, -10.3], [102, TB * 0.62, -10.3], turf);
    k.box(60.2, 102, 0, 2.5, -11.4, -10.3, wall, { all: true, cell: 4 }); k.box(60.1, 102, 2.5, 2.75, -11.55, -10.15, wall, { all: true, cell: 5 }); k.face([60.2, 2.55, -11.3], [102, 2.55, -11.3], [102, 3.3, OC + 1.1], [60.2, 3.3, OC + 1.1], soil, { cell: 5 }); k.box(101.4, 102, 0, 2.5, OC + 1, -11.4, wall, { cell: 6, skip: "left" });
    var ho = M.cloth("#8aa84a", { through: 0.45 }), ho2 = M.cloth("#6d9040", { through: 0.45 }); [[67.6, 1.6], [71.6, 1.4], [75.6, 1.6], [80.4, 1.9], [85.7, 1.7], [90.5, 2.1], [95.0, 1.5], [99.4, 1.6]].forEach(function (h, i) { hosta(k, h[0], 2.85, -13.4 + (i % 2) * 0.6, h[1], i % 3 ? ho : ho2); });
    railing(k, [60.1, -4.0], [60.1, -10.4], FL, 2.9, iron, 0.55, 0.035);
    // dark evergreens before the blank wall, a paler round shrub in the planter
    [[2.6, 4.6, 5.9, 4.4, 13.4, 480], [9.0, 3.6, 5.4, 3.4, 10.2, 300], [14.6, 4.5, 6.0, 4.2, 12.4, 430], [21.8, 4.0, 5.6, 3.6, 9.4, 320]].forEach(function (e, i) { shrub(k, e[0], e[1], 0, e[2], e[3], e[4], i % 2 ? "#43562b" : "#3b4f28", { size: 0.80, n: e[5], peak: 0.25, kind: i % 2 ? "small" : "dense", wild: 1.3 }); });
    shrub(k, 31.4, 2.9, 3.3, 4.6, 2.5, 6.2, "#4a5f2d", { size: 0.66, n: 230, peak: 0.2, kind: "small" }); shrub(k, 42.0, 2.9, 3.3, 7.0, 2.9, 6.9, "#7f9440", { size: 0.62, n: 420, heart: 0.8 }); shrub(k, 64.4, -13.2, 2.6, 3.0, 2.2, 2.5, "#4a5a30", { size: 0.5, n: 130 });
    // a grill and a wooden bench on the porch
    k.box(53.4, 55.6, FL + 1.2, FL + 2.2, -5.4, -4.0, iron, { all: true, cell: 12 }); k.extrude([[-5.4, FL + 2.2], [-4.0, FL + 2.2], [-4.2, FL + 2.75], [-4.7, FL + 2.95], [-5.2, FL + 2.75]], "u", 53.4, 55.6, iron, { cell: 12 }); [[53.5, -5.3], [55.5, -5.3], [53.5, -4.1], [55.5, -4.1]].forEach(function (p) { k.rod([p[0], FL, p[1]], [p[0], FL + 1.2, p[1]], 0.06, iron, { n: 4 }); }); k.box(52.4, 53.4, FL + 1.9, FL + 2.0, -5.3, -4.1, iron, { all: true, cell: 12 }); k.box(55.6, 56.6, FL + 1.9, FL + 2.0, -5.3, -4.1, iron, { all: true, cell: 12 });
    k.bench(80.2, OW + 2.4, 0, { w: 6, wood: "#9a6b42" });
    // ---- night: one brass lantern on a long chain before the door, a small lamp under the canopy at the side
    return function () {
      var g = M.bronze("#8a6a34", { rough: 0.4 }); k.rod([dw, 21.9, OW + 5.2], [dw, 13.9, OW + 5.2], 0.035, iron, { n: 4 }); k.lathe([[0.02, 14.0], [0.30, 13.75], [0.36, 13.62], [0.36, 13.52]], dw, OW + 5.2, g, { n: 6 }); k.lathe([[0.22, 12.55], [0.30, 13.5]], dw, OW + 5.2, M.light("#ffc985", 3.2), { n: 6 }); k.lathe([[0.02, 12.35], [0.26, 12.45], [0.26, 12.56]], dw, OW + 5.2, g, { n: 6 }); k.light(dw, 13.05, OW + 5.2, "#ffc887", 0.46, { r: 0.25 }); k.halo(dw, 13.05, OW + 5.7, 1.3, "#ffcf96", 0.28);
      k.at({ at: [0, 0, 0] }, function () { k.light(-2.6, 5.5, -11.2, "#ffd9a8", 0.16, { down: true, r: 0.2 }); });
    };
  });

  // ==================== Acacia, Ellis Avenue at River Street
  // A colonial house of orange-red brick, turned about 33 degrees on its lawn, so that its white-columned gable end and its long front show at once. Inside, u runs along the long front from the
  // corner column of the gable end, o stands out from that front; the house frame is turned, the ground is not.
  model("acacia", { w: 77, h: 27.6, d: 66 }, function (k) {
    k.lit = 0; k.plot = [-10, 96, -40, 40];
    var brick = M.brick("#b4745c", { h: 0.225, mortar: 0.72, vary: 0.13 }), white = M.paint("#dddbd4", { rough: 0.6, grime: 0.25 }), old = M.paint("#d2cdc0", { rough: 0.75, grime: 0.95 }), stucco = M.paint("#d5d4cf", { rough: 0.85, grime: 0.35 }), ceil = M.paint("#d3ccba", { rough: 0.8, grime: 0.25 }), shingle = M.shingle("#8f887d", { h: 0.44, vary: 0.28 }), edge = M.paint("#4c4742", { rough: 0.8 }), shut = M.boards("#84918c", { h: 0.24, wear: 0.05 }), dark = M.boards("#3d3a37", { h: 0.24, wear: 0.1 }), wood = M.boards("#6d5442", { h: 0.5, wear: 0.5 }), rust = M.boards("#8d5030", { h: 0.5, wear: 0.3 }), conc = M.paint("#b3aca0", { rough: 0.95, grime: 0.7 }), iron = M.paint("#1d1e20", { rough: 0.5 }), sash = M.paint("#e6e4dd", { rough: 0.5, grime: 0.1 }), turf = M.grass("#48582b", { leaves: 0.2 }), C30 = { cell: 30 };
    k.face([-1, 0.02, 0], [92, 0.02, 0], [92, 0.02, -64], [-1, 0.02, -64], turf, { cell: 9 });
    var E = 18.5, P = 27.3, D = -26, S1 = 8.7, S2 = 40, CX = 53.6, HW = 15.5, S3 = 68.2;        // E: the eaves; P: the ridges; D: the back wall; S1: where the brick begins behind the gable porch; S2: where it turns white; CX, HW: middle and half width of the cross gable; S3: its right wall
    k.at({ at: [15.9, 0, -1.4], turn: 33.5 }, function () {
      // a column on a plinth
      function column(u, o, m) { k.box(u - 0.72, u + 0.72, 0.2, 1.15, o - 0.72, o + 0.72, m, { all: true, cell: 9, skip: "bottom" }); post(k, u, o, 1.15, 16.5, 1.16, m); }
      // a pediment that faces out at o: a board over the columns, a level cornice, a smooth white field, two raking cornices, a small opening in the shape of a cross. c: its middle, h: half its width
      function pediment(c, h, o) {
        k.box(c - h + 1.2, c + h - 1.2, 16.5, 17.7, o - 1.05, o - 0.1, white, { all: true, cell: 6 }); k.box(c - h + 0.1, c + h - 0.1, 17.7, 18.12, o - 1.3, o + 0.55, white, { cell: 6 }); k.box(c - h, c + h, 18.12, 18.5, o - 1.3, o + 0.8, white, { cell: 6 });
        k.face([c - h + 0.7, 18.5, o - 0.15], [c + h - 0.7, 18.5, o - 0.15], [c, P - 0.35, o - 0.15], [c, P - 0.35, o - 0.15], stucco, { cell: 5 });
        [-1, 1].forEach(function (s) { var X = function (t, d) { return [c + s * h * t, mix(P, E, t) + d]; }, q = function (d0, d1, a, b, n) { var L = [X(1, d0), X(0, d0), X(0, d1), X(1, d1)]; if (s > 0) L.reverse(); apart(k, n, function () { k.extrude(L, "o", a, b, white, { caps: "front", cell: 6 }); }); }; q(-0.95, -0.35, o - 0.2, o + 0.35, 3); q(-0.42, -0.10, o - 0.2, o + 0.72, 4); });
        apart(k, 7, function () { var y = 22.3; [[0, 0.56], [0, -0.56], [0.42, 0], [-0.42, 0]].forEach(function (d) { k.extrude([[-0.36, -0.1], [-0.1, -0.44], [0.1, -0.44], [0.36, -0.1], [0.36, 0.1], [0.1, 0.44], [-0.1, 0.44], [-0.36, 0.1]].map(function (v) { return [c + 0.8 * (d[0] + v[0]), y + 0.8 * (d[1] + v[1])]; }), "o", o - 0.16, o - 0.06, edge, { caps: "front", cell: 30 }); }); });
      }
      // ---- the ground it stands on: a level walk of concrete along the front, floors of both porches
      k.box(-0.95, S1, 0, 0.3, D - 0.6, 0.9, conc, { cell: 5 }); k.box(1.0, 70, 0, 0.3, 0.9, 6.6, conc, { cell: 5 }); k.box(S1, 70, 0, 0.3, -0.7, 0.9, conc, { cell: 5 }); k.box(38.8, 68.8, 0, 0.3, 6.6, 8.3, conc, { cell: 5 });
      // ---- the long brick front: three windows with gray shutters above, two pairs of glass doors below
      var up = [[13.65, 0.06, 0.3, 1], [23.8, 0.62, 0.13, 2], [34.05, 0.05, 0.2, 0]], low = [[15.65, 0.66, 0.16, 2], [31.8, 0.08, 0.2, 2]];
      skin(k, { u: [S1, S2], y: [0, 16.8], o: 0, m: brick, cell: 4.4, cuts: [1.3, 15.9], reveal: sash, windows: up.map(function (q) { return { u: q[0] - 1.85, y: 12.55, w: 3.7, h: 4.2, cols: 3, rows: 2, fw: 0.36, deep: 0.22, frame: sash, sill: brick, lit: q[1], hue: q[2], blind: q[3] }; }), holes: low.map(function (q) { return { u: q[0] - 2.1, y: 0.42, w: 4.2, h: 6.6, deep: 0.3, m: sash }; }) });
      apart(k, 1, function () { up.forEach(function (q) { shutters(k, q[0] - 1.85, 12.7, 3.7, 3.95, shut, 0, 1.12); }); });
      low.forEach(function (q) { k.window({ u: q[0] - 2.1, y: 1.15, w: 4.2, h: 5.8, kind: "case", cols: 4, rows: 5, fw: 0.3, deep: 0.3, frame: sash, sill: false, lit: q[1], hue: q[2], blind: q[3] }, 0); k.box(q[0] - 2.1, q[0] + 2.1, 0.42, 1.2, -0.42, -0.16, sash, C30); k.box(q[0] - 2.3, q[0] + 2.3, 7.0, 7.32, -0.1, 0.12, shut, C30); k.box(q[0] - 2.1, q[0] + 2.1, 0.3, 0.44, -0.3, 0.03, conc, C30); });
      // frieze, boxed eaves and a gutter all along
      k.box(-0.6, S2 + 0.6, 16.8, 17.7, -0.95, 0.14, white, { cell: 6, all: true, skip: "top" }); k.box(-0.6, S1 + 0.2, 16.5, 16.82, -0.95, 0.12, white, { cell: 6, all: true }); k.box(-1.3, S2, 17.7, 18.1, -0.3, 1.0, white, { cell: 6 }); k.box(-1.3, S2, 18.1, 18.5, -0.3, 1.32, white, { cell: 6 });
      // the pilaster where the porch ends, rain pipes
      k.box(7.55, S1 + 0.05, 0.3, 16.5, -0.6, 0.24, white, { all: true, cell: 5 }); k.box(7.4, S1 + 0.18, 15.9, 16.5, -0.6, 0.38, white, { all: true, cell: 9 }); k.box(7.45, S1 + 0.12, 0.3, 1.2, -0.6, 0.36, white, { all: true, cell: 9 }); pipe(k, [[S2 + 0.1, 18.0, 1.1], [S2 + 0.1, 17.2, 0.35], [S2 + 0.1, 0.4, 0.35]], 0.15, white); pipe(k, [[-0.3, 18.0, D - 0.5], [-0.3, 0.4, D - 0.5]], 0.14, white);

      // ---- the gable end: a porch two stories high with four columns
      [-0.62, -8.9, -17.1, D + 0.62].forEach(function (o, i) { column(0, o, i ? white : old); });
      west(k, -0.58, D - 1.0, 1.0, function (L) { pediment(L / 2, 14.35, 0.0); });
      k.box(-0.6, S1, 16.5, 17.7, D, D + 0.95, white, { all: true, cell: 6, skip: "top" }); k.face([-0.2, 16.9, D + 0.5], [S1, 16.9, D + 0.5], [S1, 16.9, -0.5], [-0.2, 16.9, -0.5], ceil, { cell: 4 }); k.box(7.55, S1, 0.3, 16.5, D - 0.2, D + 0.9, white, { all: true, cell: 6 });
      // the brick wall behind the columns: glass doors below, a white door between two windows on the balcony
      west(k, S1, D, 0, function (L) {
        var m = L / 2, w = [m - 6.8, m + 6.8];
        skin(k, { u: [0, L], y: [0.3, 16.9], o: 0, m: brick, cell: 4, reveal: sash, windows: w.map(function (c, i) { return { u: c - 1.6, y: 12.2, w: 3.2, h: 4.3, cols: 2, rows: 2, fw: 0.3, deep: 0.25, frame: sash, sill: brick, lit: i ? 0.4 : 0.06, hue: 0.1, blind: i ? 3 : 1 }; }), holes: [{ u: m - 1.7, y: 7.9, w: 3.4, h: 8.0, deep: 0.35, m: sash }].concat(w.map(function (c) { return { u: c - 1.95, y: 0.42, w: 3.9, h: 6.5, deep: 0.3, m: sash }; })) });
        apart(k, 1, function () { w.forEach(function (c) { shutters(k, c - 1.6, 12.2, 3.2, 4.3, dark, 0, 1.2); }); });
        k.door({ u: m - 1.35, y: 7.9, w: 2.7, h: 6.8, o: -0.12, m: sash, frame: sash, panes: 0 }); k.box(m - 1.7, m + 1.7, 14.9, 15.9, -0.35, -0.05, sash, C30);
        w.forEach(function (c, i) { k.window({ u: c - 1.95, y: 1.15, w: 3.9, h: 5.75, kind: "case", cols: 4, rows: 5, fw: 0.28, deep: 0.3, frame: sash, sill: false, lit: i ? 0.5 : 0.07, hue: 0.15, blind: 2 }, 0); k.box(c - 1.95, c + 1.95, 0.42, 1.2, -0.42, -0.16, sash, C30); });
        // the wooden balcony, narrow, dark rails, weathered boards
        k.box(3.0, L - 3.0, 7.5, 7.85, 0, 2.9, rust, { all: true, cell: 5 }); k.box(3.0, L - 3.0, 7.05, 7.5, 2.6, 2.85, rust, { all: true, cell: 6 }); railing(k, [3.05, 2.8], [L - 3.05, 2.8], 7.85, 3.3, wood, 0.42, 0.055); railing(k, [L - 3.05, 2.8], [L - 3.05, 0.1], 7.85, 3.3, wood, 0.45, 0.055);
        flight(k, 3.0, 7.85, -8.4, 0.2, 0.2, 2.8, wood, { one: true });
      });

      // ---- the white part of the front, behind a second row of four columns
      var CU = [CX - 13.4, CX - 4.47, CX + 4.47, CX + 13.4], O2 = 7.2;
      skin(k, { u: [S2, S3], y: [0.3, 16.9], o: 0, m: stucco, cell: 3.4, reveal: sash, windows: [[45, 0.42, 0.12, 2], [CX, 0.06, 0.2, 1], [62.2, 0.05, 0.3, 2]].map(function (q) { return { u: q[0] - 1.45, y: 12.5, w: 2.9, h: 4.0, cols: 3, rows: 2, fw: 0.26, deep: 0.3, frame: sash, sill: brick, lit: q[1], hue: q[2], blind: q[3] }; }).concat([{ u: 44.35, y: 4.35, w: 1.35, h: 2.45, cols: 2, rows: 2, fw: 0.14, deep: 0.3, frame: sash, sill: brick, lit: 0.3, hue: 0.2, blind: 3 }, { u: 60.7, y: 2.9, w: 3.0, h: 4.3, cols: 3, rows: 2, fw: 0.26, deep: 0.3, frame: sash, sill: brick, lit: 0.55, hue: 0.14, blind: 2 }]), holes: [{ u: CX - 2.75, y: 0.3, w: 5.5, h: 7.3, deep: 0.5, m: sash }] });
      CU.forEach(function (u) { column(u, O2, white); });
      k.at({ at: [0, 0, O2 + 0.65] }, function () { pediment(CX, HW, 0); }); [[CU[0] - 0.55, CU[0] + 0.4], [CU[3] - 0.4, CU[3] + 0.55]].forEach(function (g) { k.box(g[0], g[1], 16.5, 17.7, 0, O2, white, { all: true, cell: 6, skip: "top" }); });
      k.face([CU[0], 16.9, 0], [CU[3], 16.9, 0], [CU[3], 16.9, O2], [CU[0], 16.9, O2], ceil, { cell: 4 });
      k.box(CX - HW, CX - HW + 1.6, 17.7, 18.5, 0, O2 + 0.7, white, { cell: 6 }); k.box(CX + HW - 1.6, CX + HW, 17.7, 18.5, D, O2 + 0.7, white, { cell: 6 });
      // the white door with glass at its sides, a flat hood on it; the name in tall plain letters
      k.door({ u: CX - 1.5, y: 0.5, w: 3.0, h: 6.7, o: -0.2, m: sash, frame: sash, panes: 0.36, lit: 0.6 }); [[CX - 2.7, CX - 1.95], [CX + 1.95, CX + 2.7]].forEach(function (g) { k.window({ u: g[0], y: 2.2, w: g[1] - g[0], h: 5.0, kind: "fixed", cols: 1, rows: 5, fw: 0.08, deep: 0.3, frame: sash, sill: false, lit: 0.6, hue: 0.15, blind: 0 }, 0); k.box(g[0], g[1], 0.3, 2.2, -0.45, -0.2, sash, C30); }); k.box(CX - 2.75, CX + 2.75, 0.3, 0.52, -0.5, 0.7, conc, C30);
      apart(k, 4, function () { [[-3.45, -2.75], [2.75, 3.45]].forEach(function (g) { k.box(CX + g[0], CX + g[1], 0.3, 7.6, -0.1, 0.26, sash, { cell: 9 }); }); k.box(CX - 3.55, CX + 3.55, 7.6, 8.25, -0.1, 0.34, sash, { cell: 9 }); k.box(CX - 3.8, CX + 3.8, 8.25, 8.55, -0.1, 0.75, sash, { cell: 9 }); });
      k.sign({ cut: true, text: "ACACIA", u: CX - 3.1, y: 10.0, w: 6.2, h: 1.7, o: 0, lift: 0.08, res: 24, font: "Georgia, serif", weight: 600, color: "#2c3338", power: 0 });

      // ---- the wing on the right, lower and set back, its eaves on thin white posts; it is cut short here
      var WO = -7.2, WE = 88.6;
      skin(k, { u: [S3, WE], y: [0, 16.4], o: WO, m: brick, cell: 5, reveal: sash, windows: [[75.2, 0.05, 0.2, 1], [83.2, 0.5, 0.1, 2]].map(function (q) { return { u: q[0] - 1.6, y: 11.9, w: 3.2, h: 4.0, cols: 3, rows: 2, fw: 0.3, deep: 0.22, frame: sash, sill: brick, lit: q[1], hue: q[2], blind: q[3] }; }).concat([{ u: 81.4, y: 1.0, w: 3.6, h: 5.8, kind: "case", cols: 4, rows: 5, fw: 0.28, deep: 0.3, frame: sash, sill: false, lit: 0.07, hue: 0.2, blind: 2 }]) });
      apart(k, 1, function () { [75.2, 83.2].forEach(function (c) { shutters(k, c - 1.6, 11.9, 3.2, 4.0, dark, WO, 1.1); }); });
      [79.4, WE - 0.6].forEach(function (u) { k.box(u - 0.42, u + 0.42, 0.2, 16.4, WO + 2.5, WO + 3.34, white, { all: true, cell: 6 }); }); k.box(S3, WE + 0.2, 16.4, 17.2, WO + 2.4, WO + 3.4, white, { all: true, cell: 6, skip: "top" }); k.box(S3, WE + 0.8, 17.2, 17.7, WO - 0.2, WO + 3.9, white, { cell: 6 }); k.box(S3, WE, 0, 0.25, WO, WO + 4.2, conc, { cell: 6 });
      k.face([S3, 17.7, WO + 3.95], [WE + 0.8, 17.7, WO + 3.95], [WE + 0.8, 21.4, WO - 5.0], [S3, 21.4, WO - 5.0], shingle, { cell: 5 }); k.face([WE + 0.8, 17.7, WO - 14], [S3, 17.7, WO - 14], [S3, 21.4, WO - 5.0], [WE + 0.8, 21.4, WO - 5.0], shingle, { cell: 8 });
      east(k, WE, WO - 13, WO, function (L) { k.wall({ u: [0, L], y: [0, 17.6], o: 0, m: brick, cell: 6, windows: k.rows(2, [1.5, L - 1.5], [4.2, 11.9], 3.0, 4.0, { frame: sash, cols: 3, rows: 2, fw: 0.28, deep: 0.22, sill: brick, lit: 0.06 }) }); k.face([-3.4, 17.2, 0.1], [L + 0.8, 17.2, 0.1], [5.0, 21.3, 0.1], [5.0, 21.3, 0.1], white, { cell: 6 }); });

      // ---- the roofs: gray shingles with a dark edge, a small three-cornered vent, two skylights
      var F0 = 1.42, F1 = D - 1.42, G0 = -1.35, OE = O2 + 1.5;
      k.face([G0, E, F0], [CX, E, F0], [CX, P, D / 2], [G0, P, D / 2], shingle, { cell: 5 }); k.face([CX, E, F1], [G0, E, F1], [G0, P, D / 2], [CX, P, D / 2], shingle, { cell: 9 });
      k.face([CX - HW - 0.1, E, F1], [CX - HW - 0.1, E, OE], [CX, P + 0.02, OE], [CX, P + 0.02, F1], shingle, { cell: 5 }); k.face([CX + HW + 0.1, E, OE], [CX + HW + 0.1, E, F1], [CX, P + 0.02, F1], [CX, P + 0.02, OE], shingle, { cell: 6 });
      [[F0, E, D / 2, P], [D / 2, P, F1, E]].forEach(function (g) { k.face([G0 - 0.02, g[1] - 0.14, g[0]], [G0 - 0.02, g[3] - 0.14, g[2]], [G0 - 0.02, g[3] + 0.04, g[2]], [G0 - 0.02, g[1] + 0.04, g[0]], edge, C30); }); [[CX - HW - 0.1, E, CX, P], [CX, P, CX + HW + 0.1, E]].forEach(function (g) { k.face([g[0], g[1] - 0.14, OE + 0.02], [g[2], g[3] - 0.14, OE + 0.02], [g[2], g[3] + 0.04, OE + 0.02], [g[0], g[1] + 0.04, OE + 0.02], edge, C30); });
      k.box(G0, CX, P - 0.05, P + 0.09, D / 2 - 0.3, D / 2 + 0.3, shingle, { all: true, cell: 9 }); k.box(CX - 0.3, CX + 0.3, P - 0.05, P + 0.1, F1, OE, shingle, { all: true, cell: 9 });
      var ty = 22.3, to = F0 - (ty - E) / (P - E) * (F0 - D / 2); k.face([21.4, ty, to + 0.25], [27.6, ty, to + 0.25], [24.5, ty + 2.15, to + 0.25], [24.5, ty + 2.15, to + 0.25], white, { cell: 9 }); [[21.0, ty - 0.1, 24.5, ty + 2.4], [24.5, ty + 2.4, 28.0, ty - 0.1]].forEach(function (g) { k.face([g[0], g[1], to + 0.7], [g[2], g[3], to + 0.7], [g[2], g[3], to - 4.4], [g[0], g[1], to - 4.4], shingle, { cell: 9 }); k.face([g[0], g[1] - 0.22, to + 0.72], [g[2], g[3] - 0.22, to + 0.72], [g[2], g[3], to + 0.72], [g[0], g[1], to + 0.72], edge, C30); }); k.box(23.7, 25.3, ty + 0.35, ty + 1.05, to + 0.2, to + 0.3, M.boards("#a9a69d", { h: 0.16 }), C30);
      var sl = (P - E) / HW; [[-3.8, -0.4], [-9.6, -6.2]].forEach(function (z) { var a = CX - 9.4, b = CX - 6.9, f = function (u) { return E + (u - CX + HW) * sl; }; k.face([a, f(a) + 0.22, z[0]], [a, f(a) + 0.22, z[1]], [b, f(b) + 0.22, z[1]], [b, f(b) + 0.22, z[0]], M.glaze("#1c262c", { lit: 0 }), C30); k.extrude([[a - 0.2, f(a - 0.2)], [b + 0.2, f(b + 0.2)], [b + 0.2, f(b + 0.2) + 0.2], [a - 0.2, f(a - 0.2) + 0.2]], "o", z[0] - 0.2, z[1] + 0.2, edge, C30); });
      [[30, -16.5], [44, -19]].forEach(function (q) { k.rod([q[0], 24, q[1]], [q[0], 26.8, q[1]], 0.17, M.metal("#8d8f8e", { rough: 0.6 }), { n: 6, caps: true }); });
      // ---- back and right side, plain
      north(k, D, S1, S3, function (L) { k.wall({ u: [0, L], y: [0, E], o: 0, m: brick, cell: 10, windows: k.rows(6, [3, L - 3], [3.4, 12.2], 3.0, 4.2, { frame: sash, lit: 0.05, sill: false }) }); });
      east(k, S3, D, 0, function (L) { k.box(0, L, 0, E, -0.2, 0, stucco, { cell: 8 }); }); k.at({ at: [CX, 0, F1 + 1.2], turn: 180 }, function () { k.face([-HW + 1, E - 0.8, 0], [HW - 1, E - 0.8, 0], [0, P - 0.3, 0], [0, P - 0.3, 0], brick, { cell: 8 }); });
      // ---- on the walk: two barrel grills, a kettle, folding chairs against the wall
      function grill(u, o, r, w) { k.lathe([[0.02, -w / 2], [r, -w / 2 + 0.05], [r, w / 2 - 0.05], [0.02, w / 2]], 0, 0, iron, { n: 8 }); }
      [[4.6, 2.6, 0.62, 2.9], [7.4, 4.6, 0.55, 2.3]].forEach(function (g) { k.at({ at: [g[0], 3.0, g[1]], roll: 90 }, function () { grill(0, 0, g[2], g[3]); }); [-1, 1].forEach(function (a) { [-0.4, 0.4].forEach(function (b) { k.rod([g[0] + a * g[3] * 0.38, 2.7, g[1] + b * 0.6], [g[0] + a * g[3] * 0.42, 0.3, g[1] + b], 0.05, iron, { n: 4 }); }); }); k.box(g[0] - g[3] * 0.45, g[0] + g[3] * 0.45, 2.5, 2.56, g[1] + g[2], g[1] + g[2] + 0.7, iron, { all: true, cell: 20 }); }); k.rod([3.4, 3.5, 2.7], [3.4, 4.7, 2.7], 0.13, iron, { n: 6, caps: true }); k.box(4.2, 5.4, 3.3, 3.42, 3.1, 3.3, M.metal("#a9abab", { rough: 0.4 }), C30); k.lathe([[0.1, 1.6], [0.72, 2.1], [0.8, 2.5], [0.72, 2.9], [0.1, 3.3]], 1.9, -3.4, iron, { n: 8 }); [0, 2.1, 4.2].forEach(function (a) { k.rod([1.9 + 0.5 * Math.cos(a), 1.9, -3.4 + 0.5 * Math.sin(a)], [1.9 + 0.8 * Math.cos(a), 0.3, -3.4 + 0.8 * Math.sin(a)], 0.045, iron, { n: 4 }); });
    });
    // ---- night: the lantern that hangs over the door
    return function () { k.at({ at: [15.9, 0, -1.4], turn: 33.5 }, function () {
      var g = M.bronze("#3a3128", { rough: 0.5 }), u = 53.6, o = 3.6; k.rod([u, 16.9, o], [u, 15.9, o], 0.035, iron, { n: 4 }); k.lathe([[0.03, 16.1], [0.40, 15.75], [0.44, 15.6], [0.40, 15.55]], u, o, g, { n: 6 }); k.lathe([[0.24, 14.5], [0.36, 15.55]], u, o, M.light("#ffcb88", 2.6), { n: 6 }); k.lathe([[0.03, 14.2], [0.28, 14.4], [0.28, 14.52]], u, o, g, { n: 6 }); k.light(u, 15.0, o, "#ffc987", 0.42, { r: 0.3 }); k.halo(u, 15.0, o + 0.5, 1.4, "#ffcf96", 0.25);
    }); };
  });

  // A clipped hedge along a line: a dark body with rounded shoulders and short sprays standing out of its front, its top and its ends
  function hedge(k, u0, u1, o0, o1, h, c, q) {
    q = q || {}; var ms = [0.86, 0.98, 1.10].map(function (f) { return M.leaf(tint(c, f), { kind: "dense", sway: 0.03, vary: 0.2 }); }), L = u1 - u0, D = o1 - o0, F = q.dense || 3.3, z = q.size || 0.42, i, j;
    k.group(function () { k.fine(7, function () {
      k.extrude([[o0 + 0.1, 0], [o1 - 0.26, 0], [o1 - 0.2, h * 0.82], [o1 - 0.5, h - 0.24], [o0 + 0.4, h - 0.24], [o0 + 0.1, h - 0.5]].reverse(), "u", u0 + 0.2, u1 - 0.2, M.grass(tint(c, 0.6)), { cell: 7 });
      for (i = 0, j = Math.round(L * h * F); i < j; i++) spray([mix(u0 + 0.1, u1 - 0.1, (i + k.rnd()) / j), h * ((i * 0.61803) % 1) * 0.97, o1 - 0.16], 0);
      for (i = 0, j = Math.round(L * D * F * 0.8); i < j; i++) spray([mix(u0 + 0.1, u1 - 0.1, (i + k.rnd()) / j), h - 0.16 + 0.05 * Math.sin(i * 0.9), mix(o0 + 0.2, o1 - 0.2, (i * 0.61803) % 1)], 1);
      for (i = 0, j = Math.round(D * h * F); i < j; i++) { spray([u0 + 0.15, h * (i + 0.5) / j, mix(o0 + 0.3, o1 - 0.3, (i * 0.61803) % 1)], 2); spray([u1 - 0.15, h * (i + 0.5) / j, mix(o0 + 0.3, o1 - 0.3, (i * 0.61803) % 1)], 3); }
    }); });
    function spray(P, f) {
      var a = z * k.between(0.8, 1.3), g = k.between(-0.8, 0.8), e = a * k.between(0.55, 1.0), t = a * k.between(0.2, 0.7), tw = k.between(0, 6.28), X, Y, n, sg = f === 2 ? -1 : 1;
      if (f === 0) { X = [a, g * a * 0.7, 0]; Y = [-g * a * 0.7, e, t]; n = [0.2 * g, 0.25 + 0.5 * Math.pow(P[1] / h, 4), 1]; }
      else if (f === 1) { X = [a, 0.1 * a, g * a]; Y = [-g * a, e * 0.55, a * k.between(-0.7, 0.7)]; n = [0.1 * g, 1, 0.3]; }
      else { X = [0, g * a * 0.6, -a * sg]; Y = [t * sg, e, g * a * 0.6]; n = [sg, 0.3, 0.15]; }
      var A = [0, 2.0944, 4.18879].map(function (w) { var x = 1.68 * Math.cos(w + tw), v = 1.68 * Math.sin(w + tw); return k.vert([P[0] + X[0] * x + Y[0] * v, Math.max(0.02, P[1] + X[1] * x + Y[1] * v), P[2] + X[2] * x + Y[2] * v], n, ms[Math.floor(k.rnd() * 3)], [0.5 + 0.84 * Math.cos(w), 0.5 + 0.84 * Math.sin(w)]); }); k.tri(A[0], A[1], A[2]);
    }
  }
  // A very steep hipped roof whose foot kicks out a little over the wall. u, o: the walls under it; y: the eaves; top: the ridge; hip: how far the ends of the ridge lie in from the front and the back
  function steep(k, u, o, y, top, hip, m, q) {
    q = q || {}; var c = (u[0] + u[1]) / 2, out = 0.65, f = q.flare || 2.1, inn = q.inn || 0.75, A = [[u[0] - out, u[1] + out, o[0] - out, o[1] + out, y], [u[0] + inn, u[1] - inn, o[0] + inn, o[1] - inn, y + f]], R = [o[0] + hip, o[1] - hip], C = { cell: q.cell || 5 }, a = A[0], b = A[1];
    k.face([a[0], y, a[3]], [a[1], y, a[3]], [b[1], b[4], b[3]], [b[0], b[4], b[3]], m, C); k.face([a[1], y, a[2]], [a[0], y, a[2]], [b[0], b[4], b[2]], [b[1], b[4], b[2]], m, C); k.face([a[0], y, a[2]], [a[0], y, a[3]], [b[0], b[4], b[3]], [b[0], b[4], b[2]], m, C); k.face([a[1], y, a[3]], [a[1], y, a[2]], [b[1], b[4], b[2]], [b[1], b[4], b[3]], m, C);
    k.face([b[0], b[4], b[3]], [b[1], b[4], b[3]], [c, top, R[1]], [c, top, R[1]], m, C); k.face([b[1], b[4], b[2]], [b[0], b[4], b[2]], [c, top, R[0]], [c, top, R[0]], m, C); k.face([b[0], b[4], b[2]], [b[0], b[4], b[3]], [c, top, R[1]], [c, top, R[0]], m, C); k.face([b[1], b[4], b[3]], [b[1], b[4], b[2]], [c, top, R[0]], [c, top, R[1]], m, C);
  }

  // ==================== Delta Tau Delta, Ridgeland Avenue
  // Like a small French manor: strips of red brick around smooth panels of pale stucco, tall white casements under flat brick arches, and enormously steep roofs of brown shingles: two wings that
  // run front to back, a lower range between them, a small third wing on the right. It stands turned a little toward the circle; that turn is left to whoever sets it down.
  model("delta-tau", { w: 77, h: 50, d: 38 }, function (k) {
    k.lit = 0; k.plot = [-14, 90, 0, 50];
    var brick = M.brick("#9b6552", { h: 0.225, mortar: 0.62, vary: 0.2 }), stucco = M.paint("#cbbfaa", { rough: 0.9, grime: 0.6 }), white = M.paint("#e2e0d8", { rough: 0.55, grime: 0.15 }), shingle = M.shingle("#6e584d", { h: 0.42, vary: 0.26 }), stone = M.paint("#c9bfac", { rough: 0.85, grime: 0.4 }), chim = M.brick("#a0937b", { h: 0.24, mortar: 0.6, vary: 0.35 }), trim = M.paint("#a39a8b", { rough: 0.7, grime: 0.4 }), gutter = M.paint("#2e2a27", { rough: 0.5 }), leafDoor = M.paint("#3d5e49", { rough: 0.45, grime: 0.2 }), board = M.paint("#2c2521", { rough: 0.7 }), iron = M.paint("#17181a", { rough: 0.5 }), conc = M.paint("#8f918b", { rough: 0.95, grime: 0.7 }), C30 = { cell: 30 };
    var E = 19.6, WE = 18.3, Z = -0.14, UB = 12.2, UT = 17.6, LB = 0.75, LT = 7.75, B0 = 9.0, B1 = 9.85;      // E, WE: the eaves of the house and of the small wing; Z: the stucco lies this far behind the brick; then sills and heads of the windows, the brick band between the floors
    // A front of this house. bays: [middle, lit above, hue, blind, lit below, hue, blind, door]; piers: brick strips [from, to]; q: {o, E, ut, noawn}
    function front(k, L, bays, piers, q) {
      q = q || {}; var e = q.E || E, ut = q.ut || UT, W = 3.5, R = 0.62, deep = bays.filter(function (b) { return !b[7] && !b[8]; }), fine = q.fine || {};
      skin(k, { u: L, y: [0, e - 0.1], o: Z, m: stucco, cell: 5, cuts: q.cuts, reveal: white, windows: bays.map(function (b) { return { u: b[0] - W / 2, y: UB, w: W, h: ut - UB, arch: R, kind: "case", cols: 4, rows: 5, fw: 0.27, deep: 0.26, frame: white, sill: false, lit: b[1], hue: b[2], blind: b[3] }; }).concat(bays.filter(function (b) { return b[8]; }).map(function (b) { return { u: b[0] - W / 2, y: LB, w: W, h: LT - LB, arch: R, kind: "case", cols: 4, rows: 6, fw: 0.27, deep: 0.26, frame: white, sill: false, lit: b[4], hue: b[5], blind: b[6] }; })), holes: bays.filter(function (b) { return b[7]; }).map(function (b) { return { u: b[0] - 1.8, y: 0.25, w: 3.6, h: 6.75, deep: 0.5, m: white }; }).concat(deep.map(function (b) { return { u: b[0] - W / 2, y: LB, w: W, h: LT - LB, arch: R, deep: 0.75, m: brick }; })) });
      // the tall windows below sit deep in the wall under a dark board that fills the arch
      deep.forEach(function (b) { k.window({ u: b[0] - W / 2, y: LB, w: W, h: 5.95, kind: "case", cols: 4, rows: 5, fw: 0.27, deep: 0.5, frame: white, sill: false, lit: b[4], hue: b[5], blind: b[6] }, Z); k.extrude([[b[0] - W / 2, LB + 5.95], [b[0] + W / 2, LB + 5.95]].concat(k.bow(b[0] - W / 2, b[0] + W / 2, LT - R, R, 6).reverse()), "o", Z - 0.55, Z - 0.34, board, { caps: "front", cell: 9 }); });
      apart(k, 1, function () {
        piers.forEach(function (p, i) { k.box(p[0], p[1], 0, e - 0.1, Z, 0, brick, { cell: fine[i] || 5, skip: "top bottom" }); });
        // the bands between the floors and under the eaves run from strip to strip; over each window they come down as a flat arch
        for (var i = 0; i < piers.length - 1; i++) { var a = piers[i][1], b = piers[i + 1][0], bay = bays.filter(function (w) { return w[0] > a && w[0] < b; })[0]; k.box(a, b, B0, B1, Z, 0, brick, { cell: 6, skip: "left right" }); if (!bay) k.box(a, b, e - 1.2, e - 0.1, Z, 0, brick, { cell: 6, skip: "left right top" }); else [[ut, e - 0.1, 1], [LT, B0, !bay[7]]].forEach(function (g) { if (g[2]) k.extrude(k.bow(a, b, g[0] - R, R, 6).concat([[b, g[1]], [a, g[1]]]), "o", Z, 0, brick, { caps: "front", cell: 9 }); }); if (bay && bay[7]) k.box(a, b, 7.95, B0, Z, 0, brick, { cell: 6, skip: "left right" }); }
      });
      apart(k, 4, function () { bays.forEach(function (b) { [[ut, Math.min(ut + 1.15, e - 0.45)], [LT, B0 - 0.12]].forEach(function (g) { k.extrude([[b[0] - 0.34, g[0] - 0.12], [b[0] + 0.34, g[0] - 0.12], [b[0] + 0.5, g[1]], [b[0] - 0.5, g[1]]], "o", -0.05, 0.13, stone, { caps: "front", cell: 9 }); }); k.box(b[0] - W / 2 - 0.1, b[0] + W / 2 + 0.1, UB - 0.26, UB, Z, 0.05, stone, C30); }); });
      // a pale moulding and a dark gutter under the shingles
      k.box(L[0] - (q.l || 0), L[1] + (q.r || 0), e - 0.42, e - 0.1, -0.2, 0.26, trim, { cell: 7 }); k.box(L[0] - (q.l || 0), L[1] + (q.r || 0), e - 0.1, e + 0.14, -0.2, 0.64, gutter, { cell: 7 });
    }
    function mirror(L, l) { return l.map(function (p) { return [L - p[1], L - p[0]]; }).reverse(); }
    // ---- the front, left to right as it stands
    front(k, [0, 61.6], [[10.05, 0.06, 0.3, 2, 0.08, 0.2, 1], [23.2, 0.55, 0.12, 2, 0.6, 0.16, 0], [30.75, 0.07, 0.3, 1, 0, 0, 0, true], [38.1, 0.05, 0.2, 0, 0.45, 0.14, 2], [50.7, 0.62, 0.34, 3, 0.07, 0.3, 1]], [[0, 1.65], [7.3, 8.3], [11.8, 12.75], [18.35, 21.45], [24.95, 26.0], [27.8, 29.0], [32.5, 33.4], [35.2, 36.35], [39.85, 42.2], [47.7, 48.95], [52.45, 53.55], [59.2, 61.6]], { l: 0.65, r: 0.65, cuts: [2.6, 5.2], fine: { 5: 2.4, 6: 2.4, 7: 2.4, 8: 2.4 } });
    k.at({ at: [0, 0, -3] }, function () { front(k, [61.6, 77], [[69, 0.05, 0.3, 2, 0.55, 0.1, 2, false, true]], [[61.6, 63.2], [66.2, 67.25], [70.75, 71.6], [74.95, 77]], { E: WE, ut: 16.4, r: 0.65 }); });
    var side = [[0, 1.65], [7.4, 8.45], [11.95, 13.0], [17.0, 20.0], [24.0, 25.05], [28.55, 29.6], [35.35, 37]];
    west(k, 0, -37, 0, function (L) { front(k, [0, L], [[10.2, 0.06, 0.2, 1, 0.05, 0.3, 2], [26.8, 0.5, 0.1, 2, 0.08, 0.2, 1]], mirror(L, side), { l: 0.65, r: 0.65 }); });
    k.fine(5, function () { east(k, 61.6, -37, -23, function (L) { k.box(0, L, 0, E, -0.2, 0, stucco, { cell: 7 }); }); east(k, 77, -23, -3, function (L) { front(k, [0, L], [[10, 0.06, 0.2, 1, 0.4, 0.2, 2, false, true]], [[0, 1.65], [7.2, 8.25], [11.75, 12.8], [18.35, 20]], { E: WE, ut: 16.4, l: 0.65, r: 0.65 }); });
      north(k, -37, 0, 61.6, function (L) { k.wall({ u: [0, L], y: [0, E], o: 0, m: stucco, cell: 9, windows: k.rows(5, [2, L - 2], [2.6, 12.4], 3.3, 5.2, { frame: white, sill: false, lit: 0.05 }) }); }); north(k, -23, 61.6, 77, function (L) { k.wall({ u: [0, L], y: [0, WE], o: 0, m: stucco, cell: 9, windows: k.rows(1, [2, L - 2], [2.6, 12.0], 3.3, 5, { frame: white, sill: false, lit: 0.05 }) }); }); });
    [[20.75, 0], [61.25, 0]].forEach(function (g) { pipe(k, [[g[0], E - 0.1, g[1] + 0.55], [g[0], E - 1.3, g[1] + 0.22], [g[0], 0.3, g[1] + 0.22]], 0.15, gutter); });

    // ---- the door: two green leaves (as in the photograph of 2024; they were red in 2019) under a pale stone lintel, a bell and a small white plate, iron lanterns at its sides
    var D = 30.75; [[D - 1.72, D - 0.02], [D + 0.02, D + 1.72]].forEach(function (g) { k.box(g[0], g[1], 0.3, 6.95, -0.62, -0.42, leafDoor, { cell: 9 }); [[0.9, 3.0], [3.4, 6.4]].forEach(function (y) { k.box(g[0] + 0.28, g[1] - 0.28, y[0], y[1], -0.42, -0.36, leafDoor, C30); }); }); k.box(D - 0.16, D - 0.08, 3.0, 4.3, -0.42, -0.28, M.bronze("#b08d4a", { rough: 0.3 }), C30); k.box(D + 0.08, D + 0.16, 3.0, 4.3, -0.42, -0.28, M.bronze("#b08d4a", { rough: 0.3 }), C30);
    k.box(D - 1.95, D + 1.95, 6.98, 7.95, -0.1, 0.42, stone, { cell: 5 }); k.box(D - 2.05, D + 2.05, 7.82, 8.05, -0.1, 0.56, stone, { cell: 5 }); k.box(D - 2.9, D + 2.9, 0, 0.28, -0.4, 4.6, conc, { cell: 4 }); k.box(28.2, 28.55, 5.0, 5.5, 0, 0.1, iron, C30); k.box(28.1, 28.6, 3.7, 4.35, 0, 0.05, white, C30);

    // ---- the roofs
    steep(k, [0, 20.6], [-37, 0], E, 43.3, 10.2, shingle); steep(k, [41.4, 61.6], [-37, 0], E, 43.5, 9.8, shingle); steep(k, [62.6, 77], [-23, -3], WE, 33.9, 7.8, shingle, { flare: 1.7 });
    var RY = 37.4; k.face([18, E, 0.65], [43.5, E, 0.65], [43.5, E + 2.0, -1.2], [18, E + 2.0, -1.2], shingle, { cell: 5 }); k.face([15, E + 2.0, -1.2], [47, E + 2.0, -1.2], [47, RY, -18.2], [15, RY, -18.2], shingle, { cell: 5 }); k.face([47, E, -37.65], [15, E, -37.65], [15, RY, -18.8], [47, RY, -18.8], shingle, { cell: 9 }); k.box(11.5, 51.5, RY - 0.1, RY + 0.12, -18.8, -18.2, trim, { all: true, cell: 9 });
    k.face([56, E, -3.3], [64, E, -3.3], [69, 29.7, -13], [56, 29.7, -13], shingle, { cell: 5 }); k.face([64, WE, -23.65], [56, WE, -23.65], [56, 29.7, -13], [69, 29.7, -13], shingle, { cell: 9 }); k.box(56, 68.6, 29.6, 29.8, -13.2, -12.8, trim, { all: true, cell: 9 });
    // the valley beside the left wing is lined with pale metal
    var lead = M.metal("#b9b7ae", { rough: 0.55 }), V = [[20.6, E + 0.5, 0.1], [19.8, E + 2.1, -1.2], [13.3, 36.0, -16.4], [12.7, RY, -18.0]]; for (var v = 0; v < 3; v++) { var a = V[v], b = V[v + 1]; k.face([a[0] - 0.12, a[1] + 0.10, a[2] + 0.12], [a[0] + 0.34, a[1] + 0.10, a[2] + 0.12], [b[0] + 0.34, b[1] + 0.10, b[2] + 0.12], [b[0] - 0.12, b[1] + 0.10, b[2] + 0.12], lead, C30); }
    [[25.2, 29.9], [40.1, 30.1]].forEach(function (g) { var o = -1.2 - (g[1] - E - 2) / (RY - E - 2) * 17; k.box(g[0] - 0.4, g[0] + 0.4, g[1] - 0.2, g[1] + 0.7, o - 1.2, o + 0.45, gutter, { cell: 9 }); }); k.box(43.2, 44.4, RY - 0.2, RY + 1.1, -19, -17.6, iron, { all: true, cell: 9 });
    // round-headed white dormers, one over every bay
    function dormer(k, u, y, o, back, r) {
      var w = 1.38, h = 3.55, A = k.bow(u - w, u + w, y + h - 0.42, 0.42, 6), P = [[u - w, y], [u + w, y]].concat(A.slice().reverse()); k.extrude(P, "o", back, o, white, { caps: "front", cell: 6 });
      var O = k.bow(u - w - 0.2, u + w + 0.2, y + h - 0.44, 0.55, 6); for (var i = 0; i < 6; i++) { k.face([O[i][0], O[i][1], o + 0.2], [O[i + 1][0], O[i + 1][1], o + 0.2], [O[i + 1][0], O[i + 1][1], back], [O[i][0], O[i][1], back], shingle, { cell: 9 }); k.face([O[i][0], O[i][1] - 0.14, o + 0.2], [O[i + 1][0], O[i + 1][1] - 0.14, o + 0.2], [O[i + 1][0], O[i + 1][1], o + 0.2], [O[i][0], O[i][1], o + 0.2], gutter, C30); }
      k.window({ u: u - 0.98, y: y + 0.42, w: 1.96, h: h - 0.76, arch: 0.32, kind: "case", cols: 4, rows: 4, fw: 0.10, deep: 0.02, frame: white, sill: false, lit: r[0], hue: r[1], blind: r[2] }, o + 0.13); k.box(u - w - 0.05, u + w + 0.05, y - 0.12, y + 0.08, o - 0.2, o + 0.16, trim, C30);
    }
    [[10.3, 23.2, -0.95, -7, [0.05, 0.3, 1]], [23.2, 23.3, -2.6, -9.5, [0.5, 0.12, 3]], [30.75, 23.3, -2.6, -9.5, [0.05, 0.2, 2]], [38.1, 23.3, -2.6, -9.5, [0.06, 0.2, 1]], [51.2, 23.1, -0.95, -7, [0.05, 0.4, 0]]].forEach(function (d) { dormer(k, d[0], d[1], d[2], d[3], d[4]); }); dormer(k, 69.7, 20.9, -4.1, -9, [0.55, 0.2, 2]);
    east(k, 77, -23, -3, function (L) { dormer(k, 10, 20.9, -1.1, -6, [0.05, 0.2, 1]); }); west(k, 0, -37, 0, function (L) { dormer(k, 10.2, 23.2, -0.95, -7, [0.05, 0.2, 1]); dormer(k, 26.8, 23.2, -0.95, -7, [0.05, 0.2, 0]); });
    // two tall chimneys of pale brick
    [[13.2, 16.5, -23.4, -20.7, 49.0], [44.3, 48.3, -23.0, -20.0, 48.0]].forEach(function (c) { k.box(c[0], c[1], 32, c[4], c[2], c[3], chim, { all: true, skip: "bottom", cell: 6 }); k.box(c[0] - 0.22, c[1] + 0.22, c[4] - 1.1, c[4] - 0.55, c[2] - 0.22, c[3] + 0.22, chim, { all: true, cell: 9 }); k.box(c[0] - 0.1, c[1] + 0.1, c[4], c[4] + 0.25, c[2] - 0.1, c[3] + 0.1, conc, { all: true, cell: 9 }); [0.3, 0.7].forEach(function (t) { k.lathe([[0.45, c[4] + 0.2], [0.42, c[4] + 0.7], [0.3, c[4] + 0.72]], mix(c[0], c[1], t), (c[2] + c[3]) / 2, M.paint("#8f5a44", { rough: 0.85 }), { n: 8 }); }); });

    // ---- creeper on the right half: bare stems fanning up from the ground, the last red leaves about the height of the band
    function creeper(u0, u1, o, seed, roots) { film(k, u0, u1, 0.4, 15.2, o, 15, function (c, X, Y, s, r) {
      c.lineCap = "round"; roots.forEach(function (q) { for (var i = 0; i < 12; i++) { var x = q, y = 0.4, a = 0.3 + 2.55 * (i + r()) / 12, len = 8 + 7 * r(), w = 0.06 + 0.035 * r(), d = 0; while (d < len && y < 14.2) { var nx = x + Math.cos(a) * 0.4, ny = y + Math.sin(a) * 0.4; c.strokeStyle = "rgba(84,70,57," + (0.55 - 0.3 * d / len).toFixed(2) + ")"; c.lineWidth = Math.max(0.5, w * (1 - 0.7 * d / len) * s); c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(nx), Y(ny)); c.stroke(); x = nx; y = ny; d += 0.4; a += (r() - 0.5) * 0.7 + (y > 9.5 ? (a > 1.57 ? 0.2 : -0.2) : 0); if (y > 8 && r() < 0.8) for (var j = 0; j < 7; j++) { var z = (0.05 + 0.08 * r()) * s, g = r(); c.fillStyle = g < 0.5 ? "rgba(136,66,42,0.62)" : g < 0.75 ? "rgba(104,80,46,0.55)" : "rgba(160,92,60,0.6)"; c.beginPath(); c.ellipse(X(x + 1.3 * (r() - 0.5)), Y(y + 0.55 * (r() - 0.6)), z, z * 0.66, r() * 3.1, 0, 6.3); c.fill(); } } } });
    }, { seed: seed }); }
    creeper(41.6, 59.6, 0.02, 5, [44.2, 47.6, 54.4, 58]); creeper(63.2, 67.3, -2.98, 9, [64.6, 66.4]);
    // ---- the walk along the hedge at the edge of the circle
    for (var w = 0; w < 8; w++) k.box(-5 + w * 11 + 0.05, 6 + w * 11 - 0.05, 0, 0.14, 6.4, 10.6, conc, { cell: 9 }); k.box(D - 2.6, D + 2.6, 0, 0.13, 4.6, 6.5, conc, { cell: 9 });
    // ---- the clipped hedge along the foot of the house
    hedge(k, -3.4, 24.4, 2.0, 5.4, 3.7, "#3a4833"); hedge(k, 40.6, 75.4, 2.0, 5.2, 3.6, "#3a4833");
    // ---- night: the two lanterns by the door
    return function () { [27.0, 34.4].forEach(function (u) { k.box(u - 0.2, u + 0.2, 7.2, 7.35, 0, 0.75, iron, { cell: 20 }); k.lathe([[0.04, 7.35], [0.34, 7.0], [0.36, 6.9]], u, 0.55, iron, { n: 6 }); k.lathe([[0.2, 5.95], [0.31, 6.9]], u, 0.55, M.light("#ffc27a", 2.4), { n: 6 }); k.lathe([[0.03, 5.6], [0.22, 5.8], [0.24, 5.96]], u, 0.55, iron, { n: 6 }); k.light(u, 6.45, 0.62, "#ffc27c", 0.30, { r: 0.25 }); k.halo(u, 6.45, 1.0, 1.0, "#ffcb8c", 0.22); }); };
  });

  // ==================== The apartment house right of Alpha Phi's parking lot, East College Street
  // An L of three floors: two of orange brick, the lowest half sunk in the lawn, the third clad in pale lapped siding above a taupe band; sliding windows, brown wooden balconies on slim posts stacked
  // two high, and small gables with round vents set along the edge of a low gray roof. The left wing runs far back beside the drive.
  model("apartments-922", { w: 88, h: 32, d: 132 }, function (k) {
    k.lit = 0; k.plot = [-18, 106, 0, 46];
    var brick = M.brick("#ae745d", { h: 0.225, mortar: 0.55, vary: 0.17 }), sill = M.paint("#7d4b3b", { rough: 0.9, grime: 0.4 }), lap = M.boards("#c3c0ae", { h: 0.82, wear: 0.12 }), thin = M.boards("#c3c0ae", { h: 0.42, wear: 0.1 }), pale = M.paint("#c4c1b0", { rough: 0.7, grime: 0.25 }), taupe = M.paint("#9f9c8b", { rough: 0.75, grime: 0.35 }), shade = M.paint("#7f7c6e", { rough: 0.8, grime: 0.3 }), frame = M.paint("#b5ab9c", { rough: 0.5, grime: 0.15 }), dark = M.paint("#2d2824", { rough: 0.6 }), gutter = M.paint("#55575a", { rough: 0.5, grime: 0.2 }), edge = M.paint("#85838a", { rough: 0.8 }),
      wood = ["#6f6a5e", "#7c766a", "#625d53"].map(function (c) { return M.paint(c, { rough: 0.95, grime: 0.8 }); }), rim = M.paint("#57534a", { rough: 0.95, grime: 0.7 }), roof = M.shingle("#96928c", { h: 0.42, vary: 0.2 }), gray = M.boards("#8b9090", { h: 0.13, up: true, wear: 0.05 }), lid = M.paint("#3a3d3c", { rough: 0.6 }), shell = M.paint("#94999a", { rough: 0.6, grime: 0.4 }), white = M.paint("#d5d6d3", { rough: 0.6, grime: 0.2 }), turf = M.grass("#48582b", { leaves: 0.2 }), C30 = { cell: 30 };
    var S = 14.95, B = 16.05, T = 23.75, SUNK = [0.62, 4.28], MID = [8.8, 4.8], TOP = [18.15, 4.4], G = 24.35, OUT = 1.4;      // S: top of the brick; B: top of the band; T: the soffit; then sill and height of the three rows of windows; G: the edge of the roof

    // One side of the house, L long. cols: [middle, "n" narrow | "w" wide, three times [lit, hue, blind], from the lowest floor up]; stacks: balconies [from, to, six times [lit, hue, blind]: low left, low right, middle left...]
    function side(k, L, cols, stacks, q) {
      q = q || {}; var low = [], up = [], bars = [], fw = q.plain ? 0.3 : 0.24;
      function put(c, w, r, h, s, three) { var top = r === 2, e = { u: c - w / 2, y: h[0], w: w, h: h[1], kind: "fixed", fw: fw, deep: top ? 0.14 : 0.32, frame: frame, sill: false, lit: s[0], hue: s[1], blind: s[2] }; (top ? up : low).push(e); bars.push([e, three, top]); }
      cols.forEach(function (c) { [SUNK, MID, TOP].forEach(function (h, r) { put(c[0], c[1] === "w" ? 7.0 : 3.95, r, h, c[2 + r], c[1] === "w" ? 3 : 0); }); });
      stacks.forEach(function (b) { [-5.25, 5.25].forEach(function (d, i) { var c = (b[0] + b[1]) / 2 + d; put(c, 6.7, 0, [SUNK[0], 4.15], b[2 + i], 3); put(c, 6.1, 1, [6.35, 7.1], b[4 + i], 2); put(c, 6.1, 2, [B, 6.5], b[6 + i], 2); }); });
      skin(k, { u: [0, L], y: [0, S], o: 0, m: brick, cell: q.cell || 5.5, reveal: frame, windows: low }); skin(k, { u: [0, L], y: [B, T], o: 0, m: lap, cell: q.cell || 5.5, reveal: frame, windows: up });
      k.fine(12, function () { bars.forEach(function (b) {
        var e = b[0], z = -e.deep, a = e.y + 0.2, t = e.y + e.h - 0.2; (b[1] === 3 ? [1 / 3, 2 / 3] : b[1] === 2 ? [0.5] : [0.33]).forEach(function (f) { var w = b[1] === 0 ? 0.26 : 0.12; k.box(e.u + e.w * f - w, e.u + e.w * f + w, a, t, z - 0.1, z + 0.07, frame, { skip: "top bottom" }); }); if (q.plain) return;
        if (!b[2]) { k.box(e.u - 0.12, e.u + e.w + 0.12, e.y + e.h, e.y + e.h + 0.12, -0.1, 0.03, dark, C30); k.box(e.u - 0.15, e.u + e.w + 0.15, e.y - 0.3, e.y, -0.3, 0.16, sill, C30); }
        else { [e.u - 0.3, e.u + e.w].forEach(function (x) { k.box(x, x + 0.3, B, T - 0.85, 0, 0.07, pale, { cell: 9, skip: "top bottom" }); }); if (e.y > B + 0.1) { k.box(e.u, e.u + e.w, B, e.y - 0.2, 0, 0.04, thin, C30); k.box(e.u, e.u + e.w, e.y - 0.2, e.y, -0.1, 0.12, frame, C30); } }
      }); });
      if (!q.plain) { [[0, 1.1], [L - 1.1, L]].forEach(function (c) { k.box(c[0], c[1], B, T, 0, 0.1, pale, { cell: 9, skip: "top bottom" }); }); k.box(0, L, T - 0.85, T, 0, 0.12, shade, { cell: 7, skip: "top" }); }
      k.box(0, L, S, B, -0.1, 0.14, taupe, { cell: 6 }); k.box(0, L, S - 0.09, S, 0, 0.2, dark, { cell: 9 });
      var x0 = q.x0 === undefined ? -1.62 : q.x0, x1 = q.x1 === undefined ? L + 1.62 : q.x1; k.box(x0, x1, T - 0.04, T + 0.03, -0.1, 1.4, shade, { cell: 7, skip: "left right front" }); k.box(x0, x1, T - 0.02, T + 0.75, 1.32, 1.62, gutter, { all: true, cell: 7 });
      stacks.forEach(function (b) { balcony(k, b[0], b[1]); });
    }
    // Two balconies, one above the other: upright boards nailed over a rim, a flat rail, three posts
    function balcony(k, u0, u1) {
      var D = 3.4; k.fine(5, function () { [[5.35, 9.9], [14.8, 19.35]].forEach(function (y) {
        k.box(u0 + 0.08, u1 - 0.08, y[0] + 0.12, y[0] + 1.4, 0, D - 0.1, rim, { cell: 5, skip: "top" }); k.face([u0 + 0.08, y[0] + 1.0, D - 0.1], [u1 - 0.08, y[0] + 1.0, D - 0.1], [u1 - 0.08, y[0] + 1.0, 0], [u0 + 0.08, y[0] + 1.0, 0], wood[1], { cell: 5 });
        k.box(u0 - 0.05, u1 + 0.05, y[1] - 0.12, y[1], D - 0.24, D + 0.12, wood[1], { all: true, cell: 5 }); k.box(u0, u1, y[1] - 0.62, y[1] - 0.3, D - 0.16, D - 0.08, rim, { cell: 9, skip: "left right" }); [u0, u1].forEach(function (u, i) { k.box(u - 0.1, u + 0.1, y[1] - 0.12, y[1], 0, D - 0.24, wood[1], { all: true, cell: 9 }); });
        var n = Math.round((u1 - u0) / 0.53), i, w = 0.33; k.group(function () { for (i = 0; i < n; i++) { var u = u0 + (u1 - u0) * (i + 0.19) / n; k.box(u, u + w, y[0] + 0.05 * k.rnd(), y[1] - 0.12, D - 0.1, D, wood[i * 7 % 3], { skip: "top bottom", cell: 9 }); } });
        k.group(function () { for (i = 0; i < 6; i++) { var o = 0.12 + i * 0.55; k.box(u0 - 0.02, u0 + 0.08, y[0], y[1] - 0.12, o, o + w, wood[i % 3], { skip: "top bottom right", cell: 9 }); k.box(u1 - 0.08, u1 + 0.02, y[0], y[1] - 0.12, o, o + w, wood[i % 3], { skip: "top bottom left", cell: 9 }); } });
      }); [u0 + 0.75, (u0 + u1) / 2 + 0.3, u1 - 0.75].forEach(function (u) { [[0, 5.5], [5.5, 15]].forEach(function (y) { k.box(u - 0.2, u + 0.2, y[0], y[1], D - 0.62, D - 0.22, wood[0], { all: true, cell: 5, skip: "top bottom" }); }); }); });
    }
    function ac(k, u, o, h) { k.box(u - 1.22, u + 1.22, 0.3, h - 0.2, o - 1.1, o + 1.1, gray, { all: true, cell: 9, skip: "top bottom" }); k.box(u - 1.3, u + 1.3, h - 0.2, h, o - 1.18, o + 1.18, shell, { all: true, cell: 9, skip: "bottom" }); k.box(u - 1.3, u + 1.3, 0.05, 0.3, o - 1.18, o + 1.18, shell, { all: true, cell: 9, skip: "bottom" }); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) { k.box(u + c[0] * 1.21 - 0.09, u + c[0] * 1.21 + 0.09, 0.3, h - 0.2, o + c[1] * 1.09 - 0.09, o + c[1] * 1.09 + 0.09, shell, { all: true, cell: 9, skip: "top bottom" }); }); k.lathe([[0.98, h - 0.02], [0.98, h + 0.05], [0.02, h + 0.09]], u, o, lid, { n: 12 }); }
    function vent(k, u) { k.box(u - 0.45, u + 0.45, 5.35, 5.6, 0, 0.35, dark, C30); }

    // ---- the street front
    side(k, 88, [[8.4, "n", [0.06, 0.2, 2], [0.10, 0.4, 1], [0.05, 0.3, 0]], [19.2, "w", [0.06, 0.3, 1], [0.62, 0.12, 2], [0.05, 0.5, 0]], [32.7, "n", [0.42, 0.1, 3], [0.06, 0.3, 0], [0.06, 0.2, 1]], [79.5, "n", [0.05, 0.3, 1], [0.05, 0.2, 0], [0.58, 0.3, 2]]],
      [[45.2, 66.4, [0.07, 0.3, 2], [0.06, 0.2, 0], [0.05, 0.3, 0], [0.5, 0.16, 1], [0.66, 0.1, 2], [0.06, 0.3, 1]]]);
    // ---- the long side along the drive: 0 is the back end of what is built here, the front corner is at 132
    west(k, 0, -132, 0, function (L) {
      side(k, L, [[9.1, "n", [0.06, 0.2, 1], [0.45, 0.2, 2], [0.05, 0.3, 1]], [64.1, "n", [0.05, 0.2, 0], [0.06, 0.4, 2], [0.55, 0.12, 2]]],
        [[24, 45.2, [0.05, 0.3, 1], [0.06, 0.2, 2], [0.45, 0.14, 1], [0.05, 0.2, 0], [0.05, 0.3, 1], [0.06, 0.4, 2]], [78.8, 100, [0.5, 0.3, 2], [0.05, 0.2, 1], [0.05, 0.3, 0], [0.06, 0.2, 2], [0.06, 0.1, 1], [0.5, 0.2, 1]]], { x1: L });
      pipe(k, [[59.5, T, 1.2], [59.5, T - 0.9, 0.25], [59.5, 0.4, 0.25]], 0.16, pale); pipe(k, [[125.8, T, 1.2], [125.8, T - 0.9, 0.25], [125.8, B + 0.3, 0.25], [125.5, S - 0.6, 0.3], [125.5, 0.4, 0.25]], 0.15, dark); k.box(117.7, 118.3, 5.3, 6.4, 0, 0.35, dark, C30);
      [[114.6, 2.2], [111.6, 2.2], [73.8, 2.3], [53.4, 2.2], [50.3, 2.2]].forEach(function (a) { ac(k, a[0], a[1], 2.5); }); [110, 73, 55].forEach(function (u) { vent(k, u); });
    });
    k.fine(5, function () {
      east(k, 88, -37, 0, function (L) { side(k, L, [[19, "n", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]]], [], { x0: 0 }); k.box(20.4, 21, 15.2, 15.9, 0.1, 0.5, dark, C30); pipe(k, [[1.0, T, 1.2], [1.0, T - 0.9, 0.25], [1.0, 0.4, 0.25]], 0.17, pale); });
      north(k, -37, 37, 88, function (L) { side(k, L, [[9, "n", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]], [40, "w", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]]], [], { plain: true, cell: 9, x1: L }); });
      east(k, 37, -132, -37, function (L) { side(k, L, [[18, "n", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]], [48, "w", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]], [78, "n", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]]], [], { plain: true, cell: 9, x0: 1.4 }); });
      north(k, -132, 0, 37, function (L) { side(k, L, [[8.4, "n", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]], [28, "n", [0.05, 0.2, 1], [0.05, 0.3, 2], [0.06, 0.4, 1]]], [], { plain: true, cell: 9 }); });
    });

    // ---- the roof: low hips over both arms of the L, all of one height
    var R = 27.65, e = OUT, C8 = { cell: 7.5 }, P = [18.5, R, -18.5], Q = [69.5, R, -18.5], V = [18.5, R, -113.5]; k.face([-e, G, e], [88 + e, G, e], Q, P, roof, C8); k.face([88 + e, G, e], [88 + e, G, -37 - e], Q, Q, roof, C8); k.face([88 + e, G, -37 - e], [37 + e, G, -37 - e], P, Q, roof, C8); k.face([-e, G, -132 - e], [-e, G, e], P, V, roof, C8); k.face([37 + e, G, -37 - e], [37 + e, G, -132 - e], V, P, roof, C8); k.face([37 + e, G, -132 - e], [-e, G, -132 - e], V, V, roof, C8);
    // the gables on its front edge: [middle, slope, top, how far forward, round vent]
    [[8.4, 0.92, 27.7, 0.9, 1], [18.9, 0.65, 28.35, 0.9, 1], [15.7, 0.73, 26.45, 1.25, 0], [22.1, 0.73, 26.5, 1.25, 0], [32.4, 0.89, 27.7, 0.9, 1], [55.8, 0.81, 32.0, 0.9, 1], [49.9, 0.68, 28.25, 1.25, 1], [61.5, 0.68, 28.25, 1.25, 1], [79.5, 0.9, 27.7, 0.9, 1]].forEach(function (g, i) {
      var c = g[0], y = 24.2, t = (g[2] - y) / g[1], f = g[3], z = f - 0.65, b = g[2] < 27 ? -9 : -18.5, sl = Math.sqrt(1 + g[1] * g[1]), a = 0.26 * sl, d = 0.72 * sl;
      k.face([c - t, y, b], [c - t, y, f], [c, g[2], f], [c, g[2], b], roof, { cell: 6 }); k.face([c + t, y, f], [c + t, y, b], [c, g[2], b], [c, g[2], f], roof, { cell: 6 }); k.face([c + t, y, b], [c - t, y, b], [c, g[2], b], [c, g[2], b], roof, { cell: 9 });
      k.fine(4 + i * 0.01, function () {
        k.extrude([[c - t + 0.4, y], [c + t - 0.4, y], [c, g[2] - 0.35]], "o", z - 0.1, z, thin, { caps: "front", cell: 6 });
        [-1, 1].forEach(function (s) { k.extrude([[c + s * t, y], [c, g[2]], [c, g[2] - a], [c + s * (t - a / g[1]), y]], "o", f - 0.3, f + 0.04, edge, { caps: "front", cell: 9 }); k.extrude([[c + s * (t - a / g[1]), y], [c, g[2] - a], [c, g[2] - d], [c + s * (t - d / g[1]), y]], "o", z, f - 0.07, taupe, { caps: "front", cell: 9 }); });
        if (g[4]) { var v = g[2] - 0.75 * sl - 0.72; k.rod([c, v, z - 0.05], [c, v, z + 0.12], 0.56, frame, { n: 14, caps: true }); k.rod([c, v, z], [c, v, z + 0.15], 0.38, shade, { n: 12, caps: true }); [-0.18, 0, 0.18].forEach(function (h) { k.box(c - 0.32, c + 0.32, v + h - 0.03, v + h + 0.03, z + 0.1, z + 0.2, dark, C30); }); }
      });
    });
    [[43.6, -0.4, 0.9, 0.14], [73.2, -4, 1.9, 0.16], [74.6, -4.4, 2.4, 0.3], [27, -26, 1.5, 0.16], [12, -52, 1.6, 0.16], [22, -84, 1.6, 0.16]].forEach(function (v) { k.rod([v[0], G - 0.2, v[1]], [v[0], G + v[2], v[1]], v[3], lid, { n: 7, caps: true }); }); k.rod([74.6, G + 2.4, -4.4], [74.6, G + 2.7, -4.4], 0.5, lid, { n: 8, caps: true });

    // ---- small things on the brick: vents, cable boxes, a pale board and a white one (both left blank), twin floodlights beside the upper balcony
    [37.6, 41.2, 44, 67.7, 69.3, 72.9].forEach(function (u) { vent(k, u); }); k.box(1.6, 4.6, 8.55, 9.05, 0, 0.08, M.paint("#cfc89a", { rough: 0.6 }), C30); k.box(84.9, 86.6, 9.5, 11.0, 0, 0.06, white, C30); k.box(4.6, 5.3, 4.1, 4.7, 0, 0.25, white, C30); k.box(4.9, 5.0, 0.2, 4.1, 0, 0.07, sill, C30); [37.6, 73.4].forEach(function (u) { k.box(u - 0.6, u + 0.6, 15.15, 15.65, 0.14, 0.5, white, C30); }); [39.9, 43.1, 66.9, 70.6].forEach(function (u) { k.box(u - 0.2, u + 0.2, 2.6, 3.3, 0, 0.2, white, C30); });
    [[40.4, 2.6, 2.3], [43.4, 2.6, 2.35], [47.0, 1.45, 2.2], [65.4, 1.45, 2.3], [68.4, 2.6, 2.5], [71.3, 2.6, 2.9]].forEach(function (a) { ac(k, a[0], a[1], a[2]); });
    k.extrude([[-4.4, 0], [-1.8, 0], [-1.8, 2.6], [-2.1, 3.0], [-4.4, 3.0]], "u", -4.1, -0.35, M.paint("#24382d", { rough: 0.5, grime: 0.4 }), { cell: 6 }); k.box(-3.5, -3.15, 2.0, 2.3, -1.82, -1.77, white, C30); k.box(-2.4, -1.9, 1.15, 1.5, -1.82, -1.77, M.paint("#9fae8e", { rough: 0.7 }), C30);      // the green transformer at the corner
    // ---- the lawn at the foot of the wall and what grows on it
    k.face([-6, 0.05, 7.6], [94, 0.05, 7.6], [94, 0.05, 0], [-6, 0.05, 0], turf, { cell: 6 }); k.face([-6, 0.05, 0], [0, 0.05, 0], [0, 0.05, -132], [-6, 0.05, -132], turf, { cell: 7 });
    shrub(k, 55, 5.0, 0, 4.4, 2.0, 2.5, "#66733a", { n: 260, size: 0.42, up: 0.9, wild: 1.5, heart: 0.7 }); shrub(k, 25.4, 4.4, 0, 3.3, 2.4, 4.2, "#55643a", { n: 260, size: 0.46, up: 1.0, wild: 1.5, heart: 0.7 }); shrub(k, 76.2, 1.7, 0, 1.3, 1.1, 1.9, "#3f4f2c", { n: 46, size: 0.45 }); shrub(k, 9.4, 1.5, 0, 1.1, 0.9, 1.1, "#4a5a30", { n: 40, size: 0.4, wild: 1.6 }); shrub(k, 20.6, 1.7, 0, 1.3, 0.8, 0.9, "#5a6a34", { n: 36, size: 0.4, wild: 1.6 });

    return function () {
      [42.6, 69.0].forEach(function (u) { k.box(u - 0.25, u + 0.25, 15.3, 15.6, 0.14, 0.5, lid, { cell: 20 }); [-0.32, 0.32].forEach(function (d) { k.rod([u + d, 15.45, 0.42], [u + d * 1.5, 15.05, 0.95], 0.17, white, { n: 7, r2: 0.25, caps: true }); }); });
      // white lamps on the wall over both balconies, between the doors
      [13.95, 22.7].forEach(function (y, i) { k.box(55.62, 55.98, y + 0.05, y + 0.25, 0, 0.36, lid, { cell: 20 }); k.lathe([[0.06, y - 0.42], [0.21, y - 0.3], [0.22, y + 0.05]], 55.8, 0.3, M.light("#eef2f4", 1.7), { n: 8 }); k.light(55.8, y - 0.2, 0.62, "#e9eef6", i ? 0.17 : 0.14, { r: 0.25 }); k.halo(55.8, y - 0.2, 0.8, 0.9, "#eaf0fb", 0.22); });
    };
  });

  // ==================== The low concrete building at the foot of the bluff, North Riverside Drive
  // 1965, half dug into the slope. From the walk one sees walls of board-marked concrete that step up the bank, beds of tall grass, a sunken court with a planter, and over the glass doors a brown
  // wooden screen with one long opening, hung between two concrete beams. Behind it stand the leaning dark-red metal walls of the main block, with a strip of skylights on its roof. The sign is blank.
  model("advancement-building", { w: 123, h: 26.8, d: 147 }, function (k) {
    k.lit = 0; k.plot = [-28, 140, 0, 46];
    var conc = M.paint("#a79a8a", { rough: 0.95, grime: 0.8 }), pale = M.paint("#aea294", { rough: 0.95, grime: 0.8 }), grit = M.grass("#a08d77"), cap = M.paint("#b2a796", { rough: 0.95, grime: 0.6 }), pav = M.paint("#b1a691", { rough: 0.95, grime: 0.4 }), wood = M.boards("#6b4b40", { h: 0.55, wear: 0.24 }), woodD = M.boards("#4a342c", { h: 0.55, wear: 0.2 }), red = M.paint("#8b4144", { rough: 0.5, metal: 0.12, grime: 0.55 }), redT = M.paint("#5e2d32", { rough: 0.6 }), roof = M.paint("#868992", { rough: 0.6, metal: 0.15, grime: 0.6 }), flat = M.paint("#6f7176", { rough: 0.95, grime: 0.6 }), dark = M.paint("#2b2523", { rough: 0.5 }), white = M.paint("#c9cac5", { rough: 0.55, grime: 0.3 }), soffit = M.paint("#f2e4ca", { rough: 0.85, grime: 0.2 }), steel = M.paint("#8a8d90", { rough: 0.45 }), pebble = M.grass("#5a5a56"), mulch = M.grass("#5a4230"), turf = M.grass("#48582b", { leaves: 0.2 }), wild = M.grass("#4b5230", { leaves: 0.35 }), C30 = { cell: 30 };
    var TOP = 12.9, B0 = 9.75, S = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };      // TOP: the level where the tall walls and the beams end; B0: under the beams

    // A body between two outlines of four corners ([u, o]: front left, front right, back right, back left), one at its foot, one at its top
    function body(A, Z, y0, y1, m, q) {
      q = q || {}; var C = { cell: q.cell || 5 }, s = q.skip || "", a = A.map(function (p, i) { return [p[0], typeof y0 === "number" ? y0 : y0[i], p[1]]; }), z = Z.map(function (p, i) { return [p[0], typeof y1 === "number" ? y1 : y1[i], p[1]]; });
      ["front", "right", "back", "left"].forEach(function (n, i) { if (s.indexOf(n) >= 0) return; var j = (i + 1) % 4; k.face(a[i], a[j], z[j], z[i], m, C); }); if (s.indexOf("top") < 0) k.face(z[0], z[1], z[2], z[3], q.cap || cap, C);
    }
    function ground(us, os, f, m) { k.loft(os.map(function (o) { return us.map(function (u) { var x = typeof u === "function" ? u(o) : u; return [x, f(x, o), o]; }); }), m || turf, { closed: false }); }

    // ---- the court: pale paving, a bed of tall grass behind a low wall, pebbles, benches
    k.face([0, 0.05, 6.9], [42.8, 0.05, 6.9], [42.8, 0.05, -37], [0, 0.05, -37], pav, { cell: 5 }); k.face([0, 0.05, -37], [37.2, 0.05, -37], [37.2, 0.05, -67], [0, 0.05, -67], pav, { cell: 5 });
    film(k, 0, 42.8, 0, 43.9, 0, 6, function (c, X, Y, s, r) {
      var i, j, x, y; c.strokeStyle = "rgba(60,48,38,0.5)"; c.lineWidth = 0.7; c.beginPath(); [6.9, 13.4, 20, 27, 34].forEach(function (v) { c.moveTo(X(0), Y(v)); c.lineTo(X(43), Y(v)); }); [8.2, 16.8, 31, 36.8].forEach(function (u) { c.moveTo(X(u), Y(0)); c.lineTo(X(u + 0.4), Y(44)); }); c.stroke();
      c.strokeStyle = "rgba(58,46,36,0.28)"; [[33, 7, 1, 4], [36.4, 1, -0.4, 5], [12, 3, 2, 3], [6, 14, 1.2, 4]].forEach(function (a) { c.beginPath(); x = a[0]; y = a[1]; c.moveTo(X(x), Y(y)); for (i = 0; i < 5; i++) { x += a[2] * (r() - 0.2); y += a[3] * 0.3 * (0.5 + r()); c.lineTo(X(x), Y(y)); } c.stroke(); });
      for (i = 0; i < 34; i++) dab(c, X(43 * r()), Y(44 * r()), (0.8 + 2.6 * r()) * s, (0.6 + 2.0 * r()) * s, i % 3 ? "88,72,56" : "232,222,200", 0.05 + 0.10 * r()); for (i = 0; i < 90; i++) { c.fillStyle = ["rgba(120,74,34,0.8)", "rgba(150,104,44,0.8)", "rgba(92,58,34,0.8)"][i % 3]; x = 43 * r(); y = 7 + 36 * Math.sqrt(r()); c.fillRect(X(x), Y(y), 1.4, 1); }
    }, { seed: 11, cell: 8, color: "#b1a691", plane: function (x, y) { return [x, 0.075, 6.9 - y]; } });
    body([[11.3, 0], [30.2, 0], [30.0, -1.3], [11.5, -1.3]], [[12.4, 0], [29.5, 0], [29.5, -1.1], [12.4, -1.1]], 0, 2.95, conc, { cell: 4 });
    ground([function (o) { return mix(17.0, 18.4, -o / 23.3); }, function (o) { return mix(20.4, 20.6, -o / 23.3); }, function (o) { return mix(23.8, 22.8, -o / 23.3); }, function (o) { return mix(27.2, 25.0, -o / 23.3); }], [-1.2, -7, -13, -18.5, -23.3], function (u, o) { return 0.1 + 0.5 * S(Math.min(u - 17, 27.4 - u, o + 23.4) / 3); }, mulch);
    k.face([17, 0.09, 6.4], [27.4, 0.09, 6.4], [27.4, 0.09, 0], [17, 0.09, 0], mulch, { cell: 5 }); k.box(21.2, 21.85, 0, 1.55, 2.5, 5.9, cap, { all: true, cell: 5 }); k.box(21.15, 21.9, 1.55, 5.0, 2.4, 6.0, M.paint("#1c1b1f", { rough: 0.35, grime: 0.1 }), { all: true, cell: 5 });      // the slab sign, end-on to the road, left blank but for a thin rule
    k.group(function () { [21.12, 21.93].forEach(function (u, j) { k.box(u - 0.01, u + 0.01, 2.3, 2.36, 2.7, 5.7, M.paint("#a99f8a", { rough: 0.6 }), { all: true, cell: 9 }); }); });
    k.face([34.2, 0.12, -10.9], [41.5, 0.12, -10.9], [40.5, 0.12, -23.3], [31.4, 0.12, -23.3], pebble, { cell: 4 }); film(k, 31.4, 41.5, 0, 12.4, 0, 12, function (c, X, Y, s, r) { c.beginPath(); [[34.2, 0], [41.5, 0], [40.5, 12.4], [31.4, 12.4]].forEach(function (e) { c.lineTo(X(e[0]), Y(e[1])); }); c.closePath(); c.clip(); ["rgba(30,30,32,0.75)", "rgba(196,194,184,0.8)", "rgba(120,120,116,0.8)", "rgba(228,226,216,0.8)"].forEach(function (m, j) { c.fillStyle = m; c.beginPath(); for (var i = 0; i < [240, 170, 200, 90][j]; i++) c.rect(X(31.4 + 10.1 * r()), Y(12.4 * r()), (0.10 + 0.12 * r()) * s, (0.08 + 0.10 * r()) * s); c.fill(); }); }, { seed: 61, cell: 6, color: "#6a6a66", plane: function (x, y) { return [x, 0.15, -10.9 - y]; } }); k.box(35.2, 36.65, 0, 2.7, -26.4, -25.0, cap, { cell: 5 }); k.box(39.0, 40.6, 1.15, 1.55, -21.4, -15.9, cap, { all: true, cell: 5 }); [-20.6, -16.8].forEach(function (o) { k.box(39.3, 40.4, 0, 1.15, o - 0.3, o + 0.3, conc, { all: true, cell: 9, skip: "top bottom" }); }); k.box(39.4, 40.5, 0.1, 1.2, -14.2, -13.2, dark, { all: true, cell: 9 });
    k.group(function () { [[8.4, -30.6, 8], [3.4, -40.8, -6]].forEach(function (t) { k.at({ at: [t[0], 0, t[1]], turn: t[2] }, function () { k.box(-1.8, 1.8, 2.3, 2.5, -1.3, 1.3, cap, { all: true, cell: 5 }); [-2.6, 2.6].forEach(function (o) { k.box(-1.8, 1.8, 1.28, 1.45, o - 0.5, o + 0.5, cap, { all: true, cell: 5 }); }); [-1.1, 1.1].forEach(function (u) { k.rod([u, 0, 0], [u, 2.3, 0], 0.09, steel, { n: 5 }); k.rod([u, 1.2, -2.5], [u, 1.2, 2.5], 0.06, steel, { n: 4 }); }); }); }); });

    // ---- the walls on the right: a long low one along the walk that turns back beside the court, a tall one that holds the lawn before the house
    body([[42.6, 0], [71.5, 0], [71.3, -1.2], [43.8, -1.2]], [[42.6, 0], [70.2, 0], [70.2, -1.1], [43.8, -1.1]], 0, 5.2, grit, { cell: 4, skip: "left" }); body([[42.6, 0], [43.8, -1.1], [41.4, -27], [40.2, -27]], [[42.6, 0], [43.8, -1.1], [41.4, -27], [40.2, -27]], 0, 5.2, grit, { cell: 4, skip: "back" });
    body([[36.7, -27], [66.0, -27], [66.0, -28.4], [36.7, -28.4]], [[36.7, -27], [64.4, -27], [64.4, -28.3], [36.7, -28.3]], 0, TOP, conc, { skip: "back" }); body([[36.7, -28.3], [38.0, -28.3], [38.5, -55.6], [37.2, -55.6]], [[36.7, -28.3], [38.0, -28.3], [38.5, -55.6], [37.2, -55.6]], 0, TOP, conc, { skip: "front back" });
    // ---- the walls on the left: one runs in from the walk, steps climb behind it, two more stand one above the other, and the tallest leans back along the court
    body([[2.4, 6.9], [3.5, 6.7], [1.0, -2.1], [-0.1, -1.8]], [[2.0, 5.5], [3.1, 5.3], [1.0, -2.1], [-0.1, -1.8]], 0, 4.0, grit, { cell: 3.5, skip: "back" }); k.face([1.0, 0, -2.2], [-8.4, 0, -2.2], [-8.4, 4.0, -2.2], [1.0, 4.0, -2.2], conc, { cell: 5 }); k.box(-8.4, 0, 3.7, 4.0, -2.2, -1.2, cap, { cell: 5 });
    for (var i = 0; i < 9; i++) k.box(-8.4, 2.3 - 1.17 * i, 0.45 * i, 0.45 * (i + 1), -8.8, -2.2, pav, { cell: 4, skip: "left bottom" });
    body([[-8.4, -8.7], [7.6, -6.2], [7.4, -7.3], [-8.4, -9.8]], [[-8.4, -8.7], [7.6, -6.2], [7.4, -7.3], [-8.4, -9.8]], 0, 5.6, conc, { cell: 4, skip: "right back" }); body([[7.6, -6.2], [8.9, -11.9], [5.0, -12.6], [6.4, -7.3]], [[7.6, -6.2], [8.7, -11.3], [5.0, -12.0], [6.4, -7.3]], 0, 5.6, conc, { cell: 4, skip: "front left" });
    body([[-11.5, -17], [6, -17], [6, -18.2], [-11.5, -18.2]], [[-10.2, -17], [6, -17], [6, -18.1], [-10.2, -18.1]], 3.6, [10.6, 10.1, 10.1, 10.6], conc, { skip: "right back" });
    body([[6.3, -6.8], [7.7, -7.1], [0.6, -37.6], [-0.8, -37.3]], [[5.8, -8.9], [7.2, -9.2], [0.6, -37.6], [-0.8, -37.3]], 0, TOP, pale, { skip: "back" }); body([[-0.8, -37.3], [0.6, -37.6], [0.2, -67], [-1.0, -67]], [[-0.8, -37.3], [0.6, -37.6], [0.2, -67], [-1.0, -67]], 0, 10.2, conc, { skip: "front back" });
    // ---- the beams on both sides of the screen
    k.box(0.6, 15.6, B0, TOP + 0.1, -38.2, -36.95, conc, { all: true, cell: 4, skip: "right" }); k.box(32.5, 36.8, B0, TOP + 0.1, -38.2, -36.95, conc, { all: true, cell: 4, skip: "left right" });

    // ---- what sixty years of rain have left on the concrete
    stain(k, [[7.7, 0, -7.1], [0.6, 0, -37.6], [0.6, TOP, -37.6], [7.2, TOP, -9.2]].map(function (p) { return p; }), { seed: 3, much: 1.5, res: 10 }); stain(k, [[-0.8, 0, -37.3], [6.3, 0, -6.8], [5.8, TOP, -8.9], [-0.8, TOP, -37.3]], { seed: 13, much: 1.2 });
    stain(k, [[36.7, 0, -27], [66, 0, -27], [64.4, TOP, -27], [36.7, TOP, -27]], { seed: 4 }); stain(k, [[37.2, 0, -55.6], [36.7, 0, -28.3], [36.7, TOP, -28.3], [37.2, TOP, -55.6]], { seed: 6 }); stain(k, [[11.3, 0, 0], [30.2, 0, 0], [29.5, 2.95, 0], [12.4, 2.95, 0]], { seed: 7, much: 0.9, foot: 0.7 });
    stain(k, [[42.6, 0, 0], [71.5, 0, 0], [70.2, 5.2, 0], [42.6, 5.2, 0]], { seed: 8, much: 0.9 }); stain(k, [[40.2, 0, -27], [42.6, 0, 0], [42.6, 5.2, 0], [40.2, 5.2, -27]], { seed: 9, much: 0.8 }); stain(k, [[-8.4, 0, -8.7], [7.6, 0, -6.2], [7.6, 5.6, -6.2], [-8.4, 5.6, -8.7]], { seed: 10, much: 1.6, joints: [9.8] });
    stain(k, [[3.5, 0, 6.7], [1, 0, -2.1], [1, 4, -2.1], [3.1, 4, 5.3]], { seed: 12, much: 1.2 }); stain(k, [[-11.5, 3.6, -17], [6, 3.6, -17], [6, 10.1, -17], [-10.2, 10.6, -17]], { seed: 14, much: 1.7 }); stain(k, [[0.6, B0, -36.95], [15.6, B0, -36.95], [15.6, TOP + 0.1, -36.95], [0.6, TOP + 0.1, -36.95]], { seed: 15, much: 1.1, foot: 0 }); stain(k, [[32.5, B0, -36.95], [36.7, B0, -36.95], [36.7, TOP + 0.1, -36.95], [32.5, TOP + 0.1, -36.95]], { seed: 16, foot: 0 });

    // ---- the ground: on the right a bank of lawn that rises to the house, on the left a bank under tall grass
    function R(u) { return 1 - S((u - 97) / 30); }
    function fall(d) { return 4.6 * S((d + 5) / 13) + 5.0 * S((d - 4) / 46); }
    function front(d) { return mix(4.85, 6.3, clamp(d / 26, 0, 1)); }                                         // behind the long low wall
    function edge(d) { return d < 27 ? front(d) + S((d - 4) / 22) : 7.3 + 2.3 * S((d - 27) / 19); }              // along the line where the upper wall ends
    ground([42.7, 47, 52, 58, 64.5], [-1.0, -6, -12, -19, -27.2], function (u, o) { return front(-o) + (edge(-o) - front(-o)) * S((u - 50) / 14.5); });
    ground([37.8, 44, 51, 58, 64.5], [-28.2, -34, -40, -46, -53.2], function (u, o) { return 9.6 - (9.6 - edge(-o)) * S((u - 50) / 14.5); });
    ground([64.5, 67.5, 70.5, 72.5, 76, 81, 86, 91, 96, 101, 106, 111, 117, 122, 127], [6.9, 5, 2.4, 0.02, -1.0, -6, -12, -19, -27.2, -34, -40, -46, -53.2], function (u, o) { var d = -o, c = fall(d) * (d < 0.5 ? S((u - 70.4) / 5) : 1), w = d < 0.5 ? 0 : edge(d); return mix(Math.min(w, 9.6), c, S((u - 69.5) / 9)) * R(u); });
    ground([102, 107, 111, 117, 122, 127], [-53.2, -64, -76, -88, -100, -112, -122, -132, -141, -149], function (u, o) { return 9.6 * R(u) * (1 - S((-o - 114) / 34)); });
    k.face([42.6, 0.06, 6.9], [73.5, 0.06, 6.9], [73.5, 0.06, 0], [42.6, 0.06, 0], turf, { cell: 6 });
    function W(u) { return S((u + 26) / 18); }
    function tail(o) { return 1 - S((-o - 114) / 34); }
    ground([-26, -22, -18, -14, -11, -8.4], [6.9, 5, 2.5, -0.5, -4, -8.2, -10, -13.5, -16.8, -18.4, -23, -30, -37.5], function (u, o) { var st = o > -2.2 ? 3.8 * S((6.9 - o) / 5.5) : o > -9 ? 4.05 : o > -17 ? 5.3 : 9.4, sm = 3.8 * S((6.9 - o) / 6) + 5.6 * S((-o - 4) / 20); return W(u) * mix(sm, st, S((u + 17) / 6)); }, wild);
    ground([-8.4, -5.5, -2.8, function (o) { return mix(-0.2, 2.6, clamp((o + 1.8) / 8.7, 0, 1)); }], [6.9, 5, 2.5, 0, -2.1], function (u, o) { return 3.8 * S((6.9 - o) / 5.5); }, wild);
    ground([-8.4, -3, 2, 7], [-7.6, -12, -17.1], function () { return 5.3; }, wild); ground([-8.4, -4, function (o) { return mix(0.5, -1.5, (-o - 18) / 19.5); }, function (o) { return mix(4.2, -0.4, (-o - 18) / 19.5); }], [-18, -24, -31, -37.5], function () { return 9.4; }, wild);
    ground([-26, -22, -18, -14, -11, -8.4, -4, 0], [-37.5, -46, -56, -67, -79, -91, -103, -115, -124, -133, -141, -149], function (u, o) { return 9.4 * W(u) * tail(o); }, wild); ground([0, 11, 22, 32.4], [-114.8, -124, -133, -141, -149], function (u, o) { return 9.4 * tail(o); });

    // ---- the brown screen: lapped boards round one long opening
    k.wall({ u: [15.2, 32.9], y: [9.3, 20.2], o: -36.5, m: wood, cell: 4, holes: [{ u: 19.45, y: 13.85, w: 9.35, h: 3.8, deep: 0.9, m: woodD }] }); [[15.2, 19.45], [28.8, 32.9]].forEach(function (a) { k.face([a[1], 13.1, -37.4], [a[0], 13.1, -37.4], [a[0], 20.2, -37.4], [a[1], 20.2, -37.4], wood, { cell: 4 }); }); k.face([15.2, 9.3, -37.4], [15.2, 9.3, -36.5], [15.2, 20.2, -36.5], [15.2, 20.2, -37.4], wood, { cell: 4 }); k.face([32.9, 9.3, -36.5], [32.9, 9.3, -37.4], [32.9, 20.2, -37.4], [32.9, 20.2, -36.5], wood, { cell: 4 }); k.box(15.1, 33.0, 20.2, 20.38, -37.5, -36.4, dark, { all: true, cell: 5 }); k.face([15.2, 9.3, -37.4], [32.9, 9.3, -37.4], [32.9, 9.3, -36.5], [15.2, 9.3, -36.5], woodD, { cell: 5 });
    // ---- behind it a covered balcony that runs out from the house: floor, boarded sides, a pale ceiling
    k.box(19.4, 29.6, 9.3, 10.4, -56, -37.4, woodD, { cell: 5, skip: "front" }); k.face([19.4, 9.29, -56], [29.6, 9.29, -56], [29.6, 9.29, -37.4], [19.4, 9.29, -37.4], soffit, { cell: 4 }); [19.4, 29.4].forEach(function (u) { k.box(u, u + 0.2, 10.4, 13.7, -56, -37.4, wood, { all: true, cell: 5, skip: "bottom" }); });
    k.box(18.9, 30.1, 18.0, 19.9, -56, -37.4, woodD, { cell: 5, skip: "top front" }); k.face([18.9, 17.99, -56], [30.1, 17.99, -56], [30.1, 17.99, -37.4], [18.9, 17.99, -37.4], soffit, { cell: 4 }); k.face([18.9, 19.95, -37.4], [30.1, 19.95, -37.4], [30.1, 19.95, -56], [18.9, 19.95, -56], flat, { cell: 6 });

    // ---- the front of the house behind the balcony: glass doors below, a band of dark glass above
    var pane = { sill: false, frame: dark, kind: "fixed", deep: 0.25, fw: 0.2 };
    function pick(o, q) { var r = {}, n; for (n in o) r[n] = o[n]; for (n in q) r[n] = q[n]; return r; }
    var fr = M.paint("#4a332c", { rough: 0.5 }), wall = M.paint("#cdc0a8", { rough: 0.9, grime: 0.1 }), oak = M.boards("#8a6238", { h: 0.5, up: true, wear: 0.1 }); k.box(17.4, 18.7, 0, 9.3, -56.6, -55.6, wood, { cell: 6 }); k.box(18.7, 37.3, 8.1, 9.3, -56.6, -55.6, woodD, { cell: 6 });
    k.group(function () { [[18.7, 0.28], [21.0, 0.45], [24.45, 0.45], [28.85, 0.5], [33.2, 0.4], [36.95, 0.3]].forEach(function (b) { k.box(b[0], b[0] + b[1], 0.05, 8.1, -56.05, -55.6, fr, { cell: 9 }); }); k.box(18.7, 37.3, 7.85, 8.12, -56.0, -55.58, fr, { cell: 9 }); [[18.9, 21.1], [24.8, 28.9], [29.3, 33.3], [33.5, 37]].forEach(function (b) { k.box(b[0], b[1], 0.05, 0.42, -56.0, -55.62, fr, { cell: 9, skip: "left right" }); }); k.box(21.45, 24.45, 0.08, 0.75, -55.95, -55.72, fr, { all: true, cell: 9 }); k.box(21.45, 24.45, 7.2, 7.85, -55.95, -55.72, fr, { all: true, cell: 9 }); k.box(21.45, 21.75, 0.75, 7.2, -55.95, -55.72, fr, { cell: 9 }); k.box(24.15, 24.45, 0.75, 7.2, -55.95, -55.72, fr, { cell: 9 }); k.box(21.7, 24.2, 3.0, 3.25, -55.92, -55.74, fr, { cell: 9 }); });
    k.rod([21.62, 2.9, -55.45], [21.62, 4.7, -55.45], 0.05, steel, { n: 5 }); k.fine(9, function () {
      k.face([18.7, 0.06, -56.6], [37.3, 0.06, -56.6], [37.3, 0.06, -69], [18.7, 0.06, -69], M.paint("#6a5c4c", { rough: 0.8, grime: 0.4 }), { cell: 4 }); k.face([18.7, 0, -69], [37.3, 0, -69], [37.3, 8.6, -69], [18.7, 8.6, -69], wall, { cell: 4 }); k.face([18.7, 0, -56.6], [18.7, 0, -69], [18.7, 8.6, -69], [18.7, 8.6, -56.6], wall, { cell: 4 }); k.face([37.3, 0, -69], [37.3, 0, -56.6], [37.3, 8.6, -56.6], [37.3, 8.6, -69], wall, { cell: 4 }); k.face([18.7, 8.6, -69], [37.3, 8.6, -69], [37.3, 8.6, -56.6], [18.7, 8.6, -56.6], M.paint("#d8d2c4", { rough: 0.9 }), { cell: 4 }); });
    k.group(function () { k.box(27.2, 34.6, 0.06, 3.5, -65.6, -63.4, oak, { all: true, cell: 9 }); k.box(27.0, 34.8, 3.5, 3.66, -65.8, -63.2, dark, { all: true, cell: 9 }); k.box(19.4, 25.6, 0.06, 7.2, -68.95, -68.8, oak, { cell: 9 }); k.box(21.0, 24.0, 0.06, 6.9, -68.8, -68.7, M.paint("#3a2c24", { rough: 0.6 }), { cell: 9 }); [[28.4, 30.6], [32, 34.2]].forEach(function (b, j) { k.box(b[0], b[1], 4.6, 6.4, -68.95, -68.85, dark, { cell: 9 }); k.face([b[0] + 0.15, 4.75, -68.83], [b[1] - 0.15, 4.75, -68.83], [b[1] - 0.15, 6.25, -68.83], [b[0] + 0.15, 6.25, -68.83], M.paint(["#7a8a80", "#a48a58"][j], { rough: 0.6, grime: 0.9 }), { cell: 9 }); });
      [19.9, 22.6].forEach(function (u) { k.box(u, u + 2.1, 0.7, 1.35, -62.4, -60.2, M.paint("#4a5a62", { rough: 0.9 }), { all: true, cell: 9 }); k.box(u, u + 2.1, 1.35, 2.7, -62.6, -62.1, M.paint("#43525a", { rough: 0.9 }), { all: true, cell: 9 }); }); k.lathe([[0.55, 0.06], [0.7, 1.3]], 35.7, -58.6, dark, { n: 8 }); k.leaves({ at: [35.7, 2.9, -58.6], r: [1.0, 1.7, 1.0], n: 46, size: 0.45, m: [M.leaf("#3c5a2c", { sway: 0 }), M.leaf("#4c6c34", { sway: 0 })] }); });
    film(k, 18.7, 37.3, 0.4, 7.9, -55.86, 7, function (c, X, Y, s, r) { var g = c.createLinearGradient(0, Y(7.9), 0, Y(0.4)); g.addColorStop(0, "rgba(120,134,156,0.20)"); g.addColorStop(0.5, "rgba(120,134,156,0.07)"); g.addColorStop(1, "rgba(120,134,156,0.03)"); c.fillStyle = g; c.fillRect(0, 0, 20 * s, 8 * s); c.fillStyle = "rgba(196,206,222,0.08)"; for (var i = 0; i < 6; i++) { var x = 18.6 * r(), w = 0.4 + 1.2 * r(); c.beginPath(); c.moveTo(x * s, 0); c.lineTo((x + w) * s, 0); c.lineTo((x + w - 1.6) * s, 8 * s); c.lineTo((x - 1.6) * s, 8 * s); c.fill(); } }, { seed: 41, cell: 9 });
    k.wall({ u: [17.4, 33.6], y: [9.3, 21.3], o: -56, m: wood, cell: 4, reveal: dark, windows: [[18.4, 2.7], [21.4, 2.7], [24.4, 2.4], [27.1, 2.3]].map(function (w, j) { return pick(pane, { u: w[0], y: 12.4, w: w[1], h: 5.2, lit: 0.07, hue: 0.3, blind: j % 2 ? 1 : 0 }); }).concat([pick(pane, { u: 30.3, y: 11.6, w: 1.9, h: 5.8, frame: white, lit: 0.08, cols: 1, rows: 2, kind: "sash" })]) });
    k.box(17.2, 33.4, 21.3, 21.85, -56.2, -55.6, dark, { cell: 6 }); west(k, 17.4, -67, -55.7, function (L) { k.wall({ u: [0, L], y: [0, 21.3], o: 0, m: wood, cell: 5, reveal: dark, windows: [pick(pane, { u: 3.4, y: 12.4, w: 4.5, h: 5.2, lit: 0.07, cols: 2 })] }); }); [14.1, 15.8].forEach(function (u) { k.rod([u, 0, -55.3], [u, 9.3, -55.3], 0.12, steel, { n: 6 }); }); k.box(13.4, 17.4, 9.3, 9.9, -60, -54.6, dark, { all: true, cell: 5 });

    // ---- the low wing on the left: concrete below, brown boards and white windows above, a flat roof with its machines in a pit
    k.wall({ u: [0, 17.4], y: [0, 9.9], o: -67, m: conc, cell: 5, windows: [pick(pane, { u: 3.0, y: 0.6, w: 4.2, h: 7.2, lit: 0.08, cols: 2 }), pick(pane, { u: 8.6, y: 0.6, w: 4.2, h: 7.2, lit: 0.08, cols: 2 })] }); k.wall({ u: [0, 17.4], y: [9.9, 21.3], o: -67, m: wood, cell: 5, windows: [[1.4, 1], [6.8, 0], [12.2, 2]].map(function (w) { return pick(pane, { u: w[0], y: 12.6, w: 4.4, h: 4.6, frame: white, lit: 0.07, hue: 0.4, cols: 2, blind: w[1] }); }) });
    west(k, 0, -115, -67, function (L) { k.wall({ u: [0, L], y: [0, 10.6], o: 0, m: conc, cell: 6 }); k.wall({ u: [0, L], y: [10.6, 21.3], o: 0, m: wood, cell: 5, windows: [[3.5, 1, 0.07], [10.5, 0, 0.06], [17.5, 1, 0.08], [24.5, 2, 0.4], [31.5, 1, 0.06], [38.5, 0, 0.07]].map(function (w) { return pick(pane, { u: w[0], y: 12.8, w: 5.0, h: 4.4, frame: white, lit: w[2], hue: 0.35, cols: 2, blind: w[1] }); }) }); });
    north(k, -115, 0, 33.4, function (L) { k.wall({ u: [0, L], y: [0, 21.3], o: 0, m: wood, cell: 8, windows: [pick(pane, { u: 8, y: 12.8, w: 5, h: 4.4, frame: white, lit: 0.06, cols: 2 }), pick(pane, { u: 20, y: 12.8, w: 5, h: 4.4, frame: white, lit: 0.06, cols: 2 })] }); });
    k.box(-0.2, 17.6, 21.3, 21.85, -67.5, -66.8, dark, { cell: 6 }); k.box(-0.2, 0.4, 21.3, 21.85, -115.2, -66.8, dark, { all: true, cell: 6, skip: "bottom" }); k.box(-0.2, 33.2, 21.3, 21.85, -115.2, -114.6, dark, { all: true, cell: 6, skip: "bottom" }); k.face([0, 21.4, -67], [33.6, 21.4, -67], [33.6, 21.4, -115], [0, 21.4, -115], flat, { cell: 8 }); k.face([17.4, 21.4, -56], [33.6, 21.4, -56], [33.6, 21.4, -67], [17.4, 21.4, -67], flat, { cell: 8 });
    k.box(15.4, 31.8, 21.4, 24.0, -111, -97, M.metal("#5c5e63", { rib: 0.4, across: true, rough: 0.7 }), { all: true, cell: 6, skip: "top bottom" }); k.face([15.4, 21.6, -97], [31.8, 21.6, -97], [31.8, 21.6, -111], [15.4, 21.6, -111], dark, { cell: 7 }); [[17, 21.5, -108.6, -105, 23.8], [23.5, 30.8, -101, -98.4, 23.4], [24, 27, -108.4, -104.6, 24.2]].forEach(function (b) { k.box(b[0], b[1], 21.6, b[4], b[2], b[3], white, { all: true, cell: 9, skip: "bottom" }); }); [[10.4, 14.4, -87.4, -84.2], [21.4, 24.8, -91.6, -88.4]].forEach(function (b) { k.box(b[0], b[1], 21.4, 22.5, b[2], b[3], white, { all: true, cell: 9, skip: "bottom" }); });

    // ---- the main block: ribbed dark-red metal walls that lean inward, over a concrete foot; a low roof with a strip of skylights along its ridge
    var a0 = 31.6, a1 = 106.9, f0 = -51.6, b1 = -147, H0 = 9.6, H1 = 26.8, n = 3.0, sl = Math.hypot(H1 - H0, n), ang = -Math.atan2(n, H1 - H0) * 57.29578;
    k.box(37.3, a1, 0, H0, b1, f0, conc, { all: true, cell: 8, skip: "top bottom" }); k.box(a0, 37.3, 0, H0, b1, -69.5, conc, { all: true, cell: 8, skip: "top bottom right" }); k.face([a0, 9.3, -55.7], [37.3, 9.3, -55.7], [37.3, 9.3, f0], [a0, 9.3, f0], soffit, { cell: 5 }); k.face([a0, 9.3, f0], [37.3, 9.3, f0], [37.3, H0, f0], [a0, H0, f0], dark, { cell: 5 }); k.face([a0, 0, -69.5], [a0, 0, -56.6], [a0, H0, -56.6], [a0, H0, -69.5], conc, { cell: 6 });
    k.at({ at: [0, H0, f0], lean: ang }, function () {
      k.wall({ u: [a0 + n, a1 - n], y: [0, sl], o: 0, m: red, cell: 5.5, reveal: redT, windows: [[70.9, 0], [74.9, 1], [78.9, 2], [82.9, 1]].map(function (w) { return pick(pane, { u: w[0], y: 1.0, w: 3.5, h: 6.3, lit: 0.08, hue: 0.4, blind: w[1], deep: 0.4 }); }) });
      k.face([a0, 0, 0], [a0 + n, 0, 0], [a0 + n, sl, 0], [a0 + n, sl, 0], red, { cell: 6 }); k.face([a1 - n, 0, 0], [a1, 0, 0], [a1 - n, sl, 0], [a1 - n, sl, 0], red, { cell: 6 }); k.box(a0 + n - 0.1, a1 - n + 0.1, sl - 0.5, sl + 0.05, 0, 0.12, redT, { cell: 7 });
      [[a0, 70.7, 0, sl, [[a0, 0], [70.7, 0], [70.7, sl - 0.5], [a0 + n, sl - 0.5]]], [70.7, 86.7, 7.5, sl - 0.5], [70.7, 86.7, 0, 0.85], [86.7, a1, 0, sl, [[86.7, 0], [a1, 0], [a1 - n, sl - 0.5], [86.7, sl - 0.5]]]].forEach(function (f, j) { film(k, f[0], f[1], f[2], f[3], 0, 10, function (c, X, Y, s, r) { if (f[4]) { c.beginPath(); f[4].forEach(function (e) { c.lineTo(X(e[0]), Y(e[1])); }); c.closePath(); c.clip(); } ribbed(c, f[1] - f[0], f[3] - f[2], s, r, { gap: 0.5 }); }, { seed: 51 + j, cell: 6, color: "#6a3034" }); });
    }); onto(k, [[a0, H0, b1], [a0, H0, f0], [a0 + n, H1, f0 - n], [a0 + n, H1, b1 + n]], 7, function (c, X, Y, s, r, L, H) { ribbed(c, L, H, s, r, { gap: 0.6 }); }, { seed: 57, cell: 8, color: "#6a3034" });
    k.face([a0, H0, b1], [a0, H0, f0], [a0 + n, H1, f0 - n], [a0 + n, H1, b1 + n], red, { cell: 6 }); k.face([a1, H0, f0], [a1, H0, b1], [a1 - n, H1, b1 + n], [a1 - n, H1, f0 - n], red, { cell: 8 }); k.face([a1, H0, b1], [a0, H0, b1], [a0 + n, H1, b1 + n], [a1 - n, H1, b1 + n], red, { cell: 8 });
    var e0 = a0 + n - 0.25, e1 = a1 - n + 0.25, e2 = f0 - n + 0.3, e3 = b1 + n - 0.3, RG = 28.5, rd = -97; k.face([e0, H1 + 0.25, e2], [e1, H1 + 0.25, e2], [e1, RG, rd], [e0, RG, rd], roof, { cell: 8 }); onto(k, [[e0, H1 + 0.27, e2], [e1, H1 + 0.27, e2], [e1, RG + 0.02, rd], [e0, RG + 0.02, rd]], 6, function (c, X, Y, s, r, L, H) { ribbed(c, L, H, s, r, { gap: 1.55, wide: 0.07, dark: "20,22,28", a: 0.5, light: "240,244,255", b: 0.10, sheet: 1.55, runs: 0.6 }); }, { seed: 58, cell: 8, color: "#7d8088" }); k.face([e1, H1 + 0.25, e3], [e0, H1 + 0.25, e3], [e0, RG, rd], [e1, RG, rd], roof, { cell: 8 }); onto(k, [[e1, H1 + 0.27, e3], [e0, H1 + 0.27, e3], [e0, RG + 0.02, rd], [e1, RG + 0.02, rd]], 5, function (c, X, Y, s, r, L, H) { ribbed(c, L, H, s, r, { gap: 1.55, wide: 0.07, dark: "20,22,28", a: 0.5, light: "240,244,255", b: 0.10, sheet: 1.55, runs: 0.6 }); }, { seed: 59, cell: 9, color: "#7d8088" }); [[e0, e0], [e1, e1]].forEach(function (e, j) { var u = e[0]; if (j) { k.face([u, H1 - 0.2, e2], [u, H1 - 0.2, rd], [u, RG, rd], [u, H1 + 0.25, e2], dark, { cell: 9 }); k.face([u, H1 - 0.2, rd], [u, H1 - 0.2, e3], [u, H1 + 0.25, e3], [u, RG, rd], dark, { cell: 9 }); } else { k.face([u, H1 - 0.2, rd], [u, H1 - 0.2, e2], [u, H1 + 0.25, e2], [u, RG, rd], redT, { cell: 9 }); k.face([u, H1 - 0.2, e3], [u, H1 - 0.2, rd], [u, RG, rd], [u, H1 + 0.25, e3], redT, { cell: 9 }); } }); k.box(e0, e1, H1 - 0.2, H1 + 0.25, e2 - 0.2, e2, dark, { cell: 8 });
    // the skylights: twelve panes in white frames, sloping up toward the back
    var g0 = 43.5, g1 = 98, p0 = [28.4, -88.5], p1 = [30.5, -96.6], gl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), glass = M.paint("#33403f", { rough: 0.12, metal: 0.5, grime: 0.1 });
    k.box(g0 - 0.3, g1 + 0.3, 27.9, 28.45, -99, -88.3, white, { cell: 8, skip: "top" }); k.face([g1 + 0.3, 27.9, -99], [g0 - 0.3, 27.9, -99], [g0 - 0.3, 30.5, -99], [g1 + 0.3, 30.5, -99], flat, { cell: 9 }); k.face([g0 - 0.3, 30.55, -96.5], [g1 + 0.3, 30.55, -96.5], [g1 + 0.3, 30.5, -99], [g0 - 0.3, 30.5, -99], flat, { cell: 9 }); [g0 - 0.3, g1 + 0.3].forEach(function (u, j) { k.extrude([[-88.3, 28.4], [-96.5, 30.52], [-99, 30.5], [-99, 28.4]].slice().reverse(), "u", u - 0.02, u + 0.02, white, { cell: 9 }); });
    k.at({ at: [0, p0[0], p0[1]], lean: -Math.atan2(p0[1] - p1[1], p1[0] - p0[0]) * 57.29578 }, function () { k.face([g0, 0, 0], [g1, 0, 0], [g1, gl, 0], [g0, gl, 0], glass, { cell: 6 }); k.group(function () { each(13, function (j) { var u = mix(g0, g1, j / 12); k.box(u - 0.14, u + 0.14, 0, gl, 0, 0.16, white, { cell: 9 }); }); [0, 0.5, 1].forEach(function (t) { k.box(g0, g1, gl * t - 0.13, gl * t + 0.13, 0, 0.14, white, { cell: 9 }); }); }); });

    // ---- planting: beds of reed grass, the red-leaved tree in the court, a small tree and spreading junipers before the tall wall
    k.fine(8, function () { k.group(function () { var green = M.grass("#5b6236"); k.loft([[0, 0.1], [0.12, 1.2], [0.5, 1.9], [0.88, 1.2], [1, 0.1]].map(function (t) { return [[-5.4, 0], [-9.5, 0.4], [-14, 0], [-18.5, 0.3], [-22.4, 0]].map(function (c) { var e = -(c[0] + 5.4) / 17, a = mix(19.0, 19.4, e), b = mix(25.8, 24.2, e); return [mix(a, b, t[0]), 0.3 + t[1] * (c[0] === -5.4 || c[0] === -22.4 ? 0.3 : 1), c[0]]; }); }), green, { closed: false, flip: true }); }); });
    [[-20.6, 19.4, 24.3], [-17.2, 19.2, 24.8], [-13.8, 19.0, 25.2], [-10.4, 18.8, 25.8], [-7, 18.7, 26.2]].forEach(function (c, j) { reeds(k, [c[1], 0.3, c[0]], [c[2], 0.3, c[0] + (j % 2 ? 0.5 : -0.4)], 5.0, 20 + j, { tip: 0.05 }); }); reeds(k, [18.9, 0.3, -5.5], [26.0, 0.3, -5.3], 3.6, 29, { tip: 0.12 }); reeds(k, [20.6, 0.3, -22.4], [20.0, 0.3, -5.6], 4.6, 27); reeds(k, [23.8, 0.3, -22.2], [24.9, 0.3, -5.8], 4.8, 28);
    k.fine(8, function () { k.group(function () { k.loft([[-1.7, 0.2, 0.1], [-0.9, 0.35, 1.7], [1.4, 1.1, 2.0], [3.8, 1.9, 1.8], [5.6, 2.3, 1.5], [6.4, 2.5, 0.1]].reverse().map(function (c) { return [-14.2, -12.6, -9, -5.4, -1.8, 0].map(function (t, j) { var u = t === 0 ? c[1] - 0.2 : t + 0.2 * c[1]; return [u, 3.8 * S((6.9 - c[0]) / 5.5) * W(u) + (j === 0 ? 0.05 : c[2]), c[0]]; }); }), M.grass("#4c5830"), { closed: false }); }); });
    [[-1.4, -13.5, 0.2], [0.3, -13.4, 0.6], [1.9, -13, 1.2], [3.4, -12.8, 1.7], [4.7, -12.2, 2.1], [6.0, -11.6, 2.4]].forEach(function (c, j) { var g = 3.8 * S((6.9 - c[0]) / 5.5); reeds(k, [c[1], g * W(c[1]), c[0] + 0.3], [c[2], g, c[0] - 0.2], 4.3, 30 + j, { tip: 0.06 }); }); reeds(k, [0.2, 3.8, -1.9], [1.9, 2.6, 5.0], 4.2, 35); reeds(k, [-5.6, 3.8, -1.9], [-5.0, 2.6, 4.8], 4.2, 36);
    treelet(k, 11.2, 0, -45.6, 7.6, 17.6, ["#5a282b", "#703234", "#472126"], { n: 400, stems: 6, from: 0.26, size: 0.8 });
    treelet(k, 48.4, 5.4, -17.6, 6.0, 13.4, ["#747d38", "#84863c", "#5f6c2e"], { n: 420, stems: 6, from: 0.16, size: 0.82 });
    [[46.2, -11.4, 3.0, 1.9], [51.8, -12.6, 3.4, 2.3], [57.4, -13.4, 3.6, 2.5], [62.2, -15.6, 2.8, 2.2], [55, -18.6, 3.2, 3.4], [60.6, -20.6, 3.0, 3.6]].forEach(function (b, j) { shrub(k, b[0], b[1], [5.4, 5.7, 6.2, 6.6, 6.5, 7.2][j], b[2], b[2] * 0.72, b[3], j % 2 ? "#47573a" : "#526340", { kind: "needle", n: 84, size: 0.86, up: 0.35, wild: 1.8 }); });
    [[-4.4, 5.2, -13.0, 2.7, 3.6, 130], [1.6, 5.2, -12.6, 2.4, 3.0, 110], [-6.5, 9.2, -27.5, 4.2, 9.5, 260], [-14.5, 5.6, -21, 3.6, 7.0, 190], [-7.5, 8.3, -83, 4.0, 8.5, 230], [100.5, 7.9, -49.5, 2.6, 3.4, 120], [95.5, 8.9, -50, 2.2, 2.8, 90], [40.6, 9.5, -50, 2.0, 3.0, 90]].forEach(function (b, j) { treelet(k, b[0], b[1], b[2], b[3], b[4], j % 3 ? ["#56632f", "#6d7436", "#47542a"] : ["#7a5a2c", "#5f6a30", "#8a6a30"], { n: b[5], stems: 4, from: 0.1, size: 0.7 }); });
    // the lamp post by the stairs, and the stub of a sign beside it
    k.rod([-7.6, 5.0, -9.6], [-7.6, 16.4, -9.6], 0.2, steel, { n: 7 }); k.rod([-7.6, 16.4, -9.6], [-7.6, 20.2, -9.6], 0.11, steel, { n: 6 }); k.box(-8.2, -7.0, 20.1, 20.45, -10.0, -8.2, dark, { all: true, cell: 9 }); k.rod([0.5, 5.2, -7.6], [0.5, 8.1, -7.6], 0.06, steel, { n: 5 });

    // ---- night: only the doorway glows, from the lobby and two round lamps in the ceiling before it
    return function () {
      k.fine(7, function () { [[22.4, -60], [28, -60], [33.6, -60], [22.4, -65.6], [28, -66.6], [33.6, -66.6]].forEach(function (p, j) { if (j === 3) return; k.face([p[0] - 1, 8.57, p[1] - 0.95], [p[0] + 1, 8.57, p[1] - 0.95], [p[0] + 1, 8.57, p[1] + 0.95], [p[0] - 1, 8.57, p[1] + 0.95], M.light("#ffe9c8", 1.6), { cell: 9 }); }); });
      [[23, -61], [28.5, -61], [34, -61], [28, -66]].forEach(function (p) { k.light(p[0], 8.1, p[1], "#ffdcae", 0.34, { r: 0.8 }); });
      [[22.6, -47], [27.4, -47]].forEach(function (p) { k.rod([p[0], 9.28, p[1]], [p[0], 9.2, p[1]], 0.36, M.light("#ffe6c2", 2.4), { n: 10, caps: true }); k.light(p[0], 8.9, p[1], "#ffdcae", 0.34, { down: true, r: 0.5 }); }); k.halo(27, 4.6, -54.8, 6, "#ffd9a6", 0.10);
    };
  });
})();
