// Four real buildings the street survey found missing: the open parking ramp on Madison Street, the buff stucco apartment house and the brick
// colonial on the hill of North Dubuque Street, and the windowless wing with the folded roof line on Jefferson Street.
// Everything was measured on street photographs, in feet. There are no names on them, no emblems and no house numbers.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- what they share
  var IRON = M.paint("#141517", { rough: 0.45 }), DARK = M.paint("#15120f", { rough: 0.95 }), GLASS = M.paint("#10161a", { rough: 0.08, grime: 0 });
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function least(a, b, r) { var h = clamp(0.5 + 0.5 * (b - a) / r, 0, 1); return mix(b, a, h) - r * h * (1 - h); }      // the lower of two slopes, the crease between them rounded off over r feet
  // The house itself: at is its front left corner at floor level, w and d its walls. Inside, k.side works on the house and not on the whole lot.
  function house(k, at, w, d, fn) { var a = k.w, b = k.d; k.w = w; k.d = d; k.at({ at: at }, function () { fn(k); }); k.w = a; k.d = b; }
  // Ground that rolls: f(u, o) is its height. us: the grid's lines from left to right, os: from the street back
  function lawn(k, us, os, f, m) { k.loft(os.map(function (o) { return us.map(function (u) { return [u, f(u, o), o]; }); }), m, { closed: false }); }
  // A thin line drawn on a wall from a to b
  function strip(k, a, b, w, m) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2; k.face([a[0] - nx, a[1] - ny, a[2]], [b[0] - nx, b[1] - ny, b[2]], [b[0] + nx, b[1] + ny, b[2]], [a[0] + nx, a[1] + ny, a[2]], m, { cell: 9 }); }
  // An air conditioner sitting in the bottom of a window, u its middle
  function cooler(k, u, y, o, w) { w = w || 0.95; k.group(function () { k.fine(9, function () { k.box(u - w, u + w, y, y + 1.2, o - 0.4, o + 0.8, M.paint("#b9b7ad", { rough: 0.6 })); quad(k, u - w + 0.12, u + w - 0.12, y + 0.13, y + 1.05, o + 0.82, M.metal("#6f7171", { rib: 0.14, across: true, rough: 0.7 })); }); }); }
  function quad(k, u0, u1, y0, y1, o, m, c) { k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m, { cell: c || 60 }); }

  // A moulding of one profile carried along a path, mitred at its corners. P: [u, o] from left to right as you look at the building, prof: [how far out, y] from the wall under it, out and up, back to the wall
  function moulding(k, P, prof, m, c) {
    function n(i) { var a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }
    var at = P.map(function (p, i) { var a = n(Math.max(0, i - 1)), b = n(Math.min(P.length - 2, i)), d = 1 + a[0] * b[0] + a[1] * b[1], x = (a[0] + b[0]) / d, z = (a[1] + b[1]) / d; return function (f) { return [p[0] + x * f[0], f[1], p[1] + z * f[0]]; }; });
    for (var i = 0; i < P.length - 1; i++) for (var j = 0; j < prof.length - 1; j++) k.face(at[i](prof[j]), at[i + 1](prof[j]), at[i + 1](prof[j + 1]), at[i](prof[j + 1]), m, { cell: c || 9 });
  }
  // A black iron railing from a to b ([u, y, o], y the floor under it): square posts with caps, a rail above and below, thin upright bars. It runs from left to right as you look at it
  function railing(k, a, b, h, q) {
    q = q || {}; var m = q.m || IRON, L = Math.hypot(b[0] - a[0], b[2] - a[2]), du = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, n = Math.max(1, Math.round(L / (q.post || 5.2))), nb = Math.round(L / (q.gap || 0.46)), i;
    function P(t, y) { return [mix(a[0], b[0], t), mix(a[1], b[1], t) + y, mix(a[2], b[2], t)]; }
    k.group(function () { k.fine(9.4, function () {
      k.rod(P(0, h), P(1, h), 0.075, m, { n: 4, caps: false }); k.rod(P(0, 0.32), P(1, 0.32), 0.045, m, { n: 3, caps: false });
      for (i = q.from ? 1 : 0; i <= n - (q.to ? 1 : 0); i++) { var c = P(i / n, 0); k.box(c[0] - 0.12, c[0] + 0.12, c[1] - 0.1, c[1] + h + 0.16, c[2] - 0.12, c[2] + 0.12, m, { all: true, skip: "bottom", cell: 9.4 }); }
      for (i = 1; i < nb; i++) { var d = P(i / nb, 0), w = 0.034; k.face([d[0] - du * w, d[1] + 0.32, d[2] - dz * w], [d[0] + du * w, d[1] + 0.32, d[2] + dz * w], [d[0] + du * w, d[1] + h, d[2] + dz * w], [d[0] - du * w, d[1] + h, d[2] - dz * w], m, { cell: 99 }); }
    }); });
  }
  // One spray of leaves at p. n: which way the bush faces there, z: half its size
  function spray(k, p, n, z, m) {
    var a = k.rnd() * 6.283, l = Math.hypot(n[0], n[2]) || 1e-4, e1 = [n[2] / l, 0, -n[0] / l], e2 = [-n[1] * n[0] / l, l, -n[1] * n[2] / l], c = Math.cos(a), d = Math.sin(a), t1 = k.between(-0.45, 0.45), t2 = k.between(-0.3, 0.6), g8 = n[1] > 0.84 ? 0 : Math.round(Math.atan2(n[0], n[2]) / 0.7854) * 0.7854, u8 = n[1] > 0.84 ? 1 : n[1] > 0.36 ? 0.62 : 0.1, h8 = Math.sqrt(1 - u8 * u8), v = [0, 1, 2].map(function (i) { return (e1[i] * c + e2[i] * d + n[i] * t1) * z; }), w = [0, 1, 2].map(function (i) { return (e2[i] * c - e1[i] * d + n[i] * t2) * z; }), N = [Math.sin(g8) * h8, u8, Math.cos(g8) * h8];      // the sprays know only seventeen ways to face, which saves points of light
    var q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (g) { return k.vert([p[0] + v[0] * g[0] + w[0] * g[1], p[1] + v[1] * g[0] + w[1] * g[1], p[2] + v[2] * g[0] + w[2] * g[1]], N, m, [g[0] > 0 ? 1 : 0, g[1] > 0 ? 1 : 0]); }); k.tri(q[0], q[1], q[2]); k.tri(q[0], q[2], q[3]);
  }
  // A clipped shrub: a rounded body, and all over it short leafy sprays, none at the back where nobody looks. r: half sizes across, up, deep; y: its foot; c: its greens, the first for the body
  function shrub(k, u, y, o, r, c, n, q) {
    q = q || {}; var R = 5, S = 10, f = u * 1.7 + o, P = [], i, j, m = c.slice(1).map(function (h) { return M.leaf(h, { sway: 0.04, vary: 0.22 }); });
    function at(v, g, k1) { var h = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v), 2.4))), w = (0.95 + 0.05 * Math.sin(g * 3 + f + v * 4) + 0.035 * Math.sin(g * 5 - f + v * 7)) * k1; return [u + Math.sin(g) * r[0] * h * w, y + r[1] * (0.72 + v * (v > 0 ? w : 1)) / 1.72 * 2, o + Math.cos(g) * r[2] * h * w]; }
    for (i = 0; i <= R; i++) { var L = []; for (j = 0; j < S; j++) L.push(at([-0.72, -0.35, 0.05, 0.5, 0.84, 0.995][i], j / S * 6.283185, 0.96)); P.push(L); }
    k.group(function () { k.fine(5.1, function () { k.loft(P, M.grass(c[0], { leaves: 0 })); }); k.fine(q.fine || 7.3, function () { for (i = 0; i < n; i++) { var v = 1 - (i + 0.5) / n * 1.66, g = i * 2.39996, h = Math.sqrt(1 - v * v); if (Math.cos(g) * h < -0.35 && v < 0.7) continue; spray(k, at(v * 0.98, g, k.between(0.98, 1.045)), [Math.sin(g) * h, v, Math.cos(g) * h], (q.size || 0.6) * k.between(0.8, 1.2), m[Math.floor(k.rnd() * m.length)]); } }); });
  }
  // A border of mixed shrubs along a wall: one lumpy mound with sprays of several greens on it. L: [u, how far before the wall, its height, its half width, which colors]
  function border(k, u0, u1, o0, o1, f, L, C, n) {
    function top(u, o) { var y = 0; L.forEach(function (b) { var d = Math.hypot((u - b[0]) / b[3], (o - b[1]) / (b[3] * 0.85)); y = Math.max(y, b[2] * Math.sqrt(Math.max(0, 1 - d * d * 0.8))); }); return f(u, o) + (y > 0 ? y : -0.3); }
    var us = [], os = [], i, nu = Math.round((u1 - u0) / 0.95), no = 4; for (i = 0; i <= nu; i++) us.push(mix(u0, u1, i / nu)); for (i = 0; i <= no; i++) os.push(mix(o1, o0, i / no)); k.group(function () { k.fine(5.1, function () { lawn(k, us, os, function (u, o) { return top(u, o) - 0.12; }, M.grass("#3a4b24", { leaves: 0 })); }); });
    var m = C.map(function (c) { return c.map(function (h, j) { return M.leaf(h, { kind: j % 2 ? "broad" : "dense", sway: 0.1, vary: 0.35 }); }); }); k.group(function () { k.fine(12.1, function () { L.forEach(function (b) { for (i = 0; i < Math.round(n * b[2] * b[3]); i++) { var a = k.rnd() * 6.283, r = Math.sqrt(k.rnd()) * b[3], u = b[0] + Math.sin(a) * r, o = b[1] + Math.cos(a) * r * 0.85; if (o < o0 + 0.2) o = o0 + 0.2; var N = [(u - b[0]) / b[3] * 0.8, 0.75, (o - b[1]) / b[3] + 0.35], l = Math.hypot(N[0], N[1], N[2]); spray(k, [u, top(u, o) + k.between(-0.3, 0.2), o], [N[0] / l, N[1] / l, N[2] / l], k.between(0.42, 0.85), k.pick(m[b[4]])); } }); }); });
  }
  // Blinds and shades let down behind the glass of windows with no light in them. L: [left edge, width, foot, height, how much of it is covered], o: the wall's face less the depth of the opening, f: the frame
  function shades(k, L, o, f, C) { var m = C.map(function (c) { return M.paint(c, { rough: 0.9, grime: 0.25 }); }); k.group(function () { k.fine(7.9, function () { L.forEach(function (s) { quad(k, s[0] + f, s[0] + s[1] - f, s[2] + s[3] * (1 - s[4]) + 0.05, s[2] + s[3] - f, o - 0.085, m[Math.floor(k.rnd() * m.length)]); }); }); }); }

  // A parked car, nose toward you (toward +o), its nose at [u, o]: 0 a sedan, 1 a small wagon standing higher, 2 a pickup. Made to be looked at over a wall or from above.
  function car(k, u, o, y, turn, c, kind) {
    var q = [{ L: 15.4, W: 5.9, H: 4.75, hood: 3.0, belt: 3.2, tail: 3.45, a: [4.4, 7.0, 10.9, 13.9], r: 4.2 }, { L: 15.0, W: 6.1, H: 5.55, hood: 3.45, belt: 3.6, tail: 3.7, a: [3.9, 6.1, 13.0, 14.6], r: 4.6 }, { L: 18.6, W: 6.5, H: 6.2, hood: 3.9, belt: 4.1, tail: 4.2, a: [5.0, 6.9, 11.6, 12.3], r: 5.0 }][kind || 0];
    var m = M.car(c), a = q.a, h = q.W / 2, g = h - 0.16, r = q.r / 2, H = q.H, TY = M.paint("#121213", { rough: 0.9 });
    k.at({ at: [u, y, o], turn: turn || 0 }, function () {
      k.group(function () {
        k.fine(9.2, function () {
          function side(P, mm) { P.forEach(function (p) { k.face([p[0][2] || h, p[0][1], -p[0][0]], [p[1][2] || h, p[1][1], -p[1][0]], [p[2][2] || h, p[2][1], -p[2][0]], [p[3][2] || h, p[3][1], -p[3][0]], mm); var b = [p[1], p[0], p[3], p[2]]; k.face([-(b[0][2] || h), b[0][1], -b[0][0]], [-(b[1][2] || h), b[1][1], -b[1][0]], [-(b[2][2] || h), b[2][1], -b[2][0]], [-(b[3][2] || h), b[3][1], -b[3][0]], mm); }); }
          side([[[0.25, 1.0], [a[0], 0.8], [a[0], q.hood + 0.1], [0.4, q.hood - 0.6]], [[a[0], 0.8], [a[3], 0.8], [a[3], q.belt + 0.15], [a[0], q.hood + 0.1]], [[a[3], 0.8], [q.L - 0.1, 1.1], [q.L - 0.3, q.tail], [a[3], q.belt + 0.15]]], m);
          side([[[a[0] + 0.5, q.hood + 0.1, g], [a[3] - 0.25, q.belt + 0.15, g], [a[2] - 0.1, H - 0.28, r], [a[1] + 0.15, H - 0.28, r]]], GLASS);
          side([[[mix(a[0], a[3], 0.52) - 0.16, q.belt + 0.1, g + 0.02], [mix(a[0], a[3], 0.52) + 0.16, q.belt + 0.1, g + 0.02], [mix(a[1], a[2], 0.5) + 0.14, H - 0.26, r + 0.02], [mix(a[1], a[2], 0.5) - 0.14, H - 0.26, r + 0.02]], [[a[1] + 0.05, H - 0.3, r + 0.01], [a[2], H - 0.3, r + 0.01], [a[2], H, r - 0.2], [a[1] + 0.05, H, r - 0.2]]], m);
          k.face([-r + 0.2, H, -a[1]], [r - 0.2, H, -a[1]], [r - 0.2, H, -a[2]], [-r + 0.2, H, -a[2]], m); k.face([-g + 0.1, q.hood - 0.6, -0.4], [g - 0.1, q.hood - 0.6, -0.4], [g, q.hood + 0.1, -a[0]], [-g, q.hood + 0.1, -a[0]], m); k.face([-g, q.belt + 0.15, -a[3]], [g, q.belt + 0.15, -a[3]], [g, q.tail, 0.3 - q.L], [-g, q.tail, 0.3 - q.L], m);
          k.face([-g + 0.25, q.hood + 0.1, -a[0]], [g - 0.25, q.hood + 0.1, -a[0]], [r - 0.25, H - 0.06, -a[1]], [-r + 0.25, H - 0.06, -a[1]], GLASS); k.face([g - 0.25, q.belt + 0.15, -a[3]], [-g + 0.25, q.belt + 0.15, -a[3]], [-r + 0.25, H - 0.06, -a[2]], [r - 0.25, H - 0.06, -a[2]], GLASS);
          k.face([-h, 1.0, -0.25], [h, 1.0, -0.25], [g, q.hood - 0.6, -0.4], [-g, q.hood - 0.6, -0.4], m); k.face([h, 1.1, 0.1 - q.L], [-h, 1.1, 0.1 - q.L], [-g, q.tail, 0.3 - q.L], [g, q.tail, 0.3 - q.L], m); quad(k, -1.5, 1.5, 1.2, q.hood - 1.0, -0.2, TY);
          [-1, 1].forEach(function (s) { quad(k, s * 2.35 - 0.5, s * 2.35 + 0.5, q.hood - 1.15, q.hood - 0.75, -0.24, M.paint("#cfd3d4", { rough: 0.15 })); k.face([s * 2.45 + 0.35, q.tail - 0.9, 0.04 - q.L], [s * 2.45 - 0.35, q.tail - 0.9, 0.04 - q.L], [s * 2.45 - 0.35, q.tail - 0.25, 0.16 - q.L], [s * 2.45 + 0.35, q.tail - 0.25, 0.16 - q.L], M.paint("#5e1512", { rough: 0.3 })); [2.9, q.L - 3.0].forEach(function (d) { var x = s * (h + 0.03), e = [[-1.1, 0.35], [-0.6, 0.02], [0.6, 0.02], [1.1, 0.35], [1.1, 1.4], [0.6, 2.1], [-0.6, 2.1], [-1.1, 1.4]].map(function (p) { return [x, p[1], -d + p[0] * -s]; }); k.face(e[0], e[1], e[2], e[3], TY); k.face(e[0], e[3], e[4], e[7], TY); k.face(e[7], e[4], e[5], e[6], TY); }); });
        });
      });
    });
  }

  // ---------- The open ramp on Madison Street, across from the Union: six bands of tan pebbled panels, seven to a band, hung one above the other in front of dark open decks; red brick
  // at the walk, with a glass lobby, one ribbon of windows, the way out at the left end and the way in under a slanted sign. White lamps burn on every deck. It runs back 121 ft at this
  // width; the longer, narrower part behind that is not built. The brown shaft on the roof was measured by its shadow on the overhead picture.
  T.model("imu-ramp", { w: 83, h: 62, d: 121, cell: 7 }, function (k) {
    k.plot = [-24, 107, 0, 40];
    var W = 83, D = 121, B = [8.1, 17.75, 27.5, 37.2, 46.9, 56.65], P = [13.35, 22.95, 32.75, 42.5, 52.2, 61.9], J = [0, 12.35, 23.95, 35.55, 47.15, 58.75, 70.35, 83], F = B.map(function (b) { return b + 2.1; }), COL = [3.8, 29, 55, 81.6], ROW = [-11.5, -43, -76, -108.5];
    var PANEL = M.pave("#cbbaa1", { kind: "asphalt" }), CONC = M.paint("#a79a85", { rough: 0.92, grime: 0.75 }), SLAB = M.paint("#978a76", { rough: 0.95, grime: 0.85 }), BEAM = M.paint("#a4977f", { rough: 0.95, grime: 0.7 }), FLOOR = M.paint("#8d887d", { rough: 0.95, grime: 0.9 }), TOP = M.paint("#b4b3ac", { rough: 0.95, grime: 0.6 }), BRICK = M.brick("#ad6650", { mortar: 0.75, vary: 0.4 }), CAP = M.paint("#cfc7b6", { rough: 0.9, grime: 0.5 }), WHITE = M.paint("#e4e3dc", { rough: 0.5, grime: 0.25 }), SHAFT = M.brick("#6f4a39", { mortar: 0.4, vary: 0.5 }), LAMP = M.light("#fff4e0", 4.2), LENS = M.light("#ffe3b8", 3.2), STRIPE = M.paint("#d9d8d0", { rough: 0.9 }), YEL = M.paint("#c99a24", { rough: 0.6 }), CREAM = M.paint("#c6bca6", { rough: 0.85, grime: 0.5 }), BLIND = M.boards("#d8d5cb", { h: 0.17, wear: 0.1 });
    LAMP.emit = LENS.emit = null;                          // their light is worked out from the lamps below: such small bright faces would only speckle

    // ---- the bands. Between two panels there is an open slot; the edge of the floor closes its lower part
    // one panel, standing in the wall of whatever frame this is called in: its broad face with light of its own, its edges sharing theirs
    function panel(a, z, b, t, c, skip) { quad(k, a, z, b, t, 0, PANEL, c); k.group(function () { k.box(a, z, b, t, -0.62, 0, PANEL, { skip: "front " + (skip || ""), cell: 14 }); }); }
    B.forEach(function (b, n) {
      var t = P[n]; k.fine(6.2, function () { each(7, function (j) { panel(J[j] + (j ? 0.15 : 0), J[j + 1] - (j < 6 ? 0.15 : 0), b, t, 6.2, j ? "" : "left"); }); });
      k.side("left", function (L) { k.fine(6.3, function () { each(n ? 10 : 2, function (j) { j = 9 - j; panel(j * 12.1 + (j ? 0.15 : 0), (j + 1) * 12.1 - (j < 9 ? 0.15 : 0), b, t, j > 5 ? 7 : 13, j === 9 ? "right" : ""); }); }); });
      k.group(function () { k.fine(11, function () {
        k.box(0.7, W - 0.7, b + 0.35, F[n], -1.3, -0.7, SLAB, { skip: "left right bottom", cell: 28 }); if (n) k.box(0.7, 1.3, b + 0.35, F[n], -D + 0.8, -1.3, SLAB, { skip: "right front bottom", cell: 30 });
        each(5, function (j) { k.box(W - 0.62, W, b, t, -(j + 1) * 24.2 + (j < 4 ? 0.12 : 0), -j * 24.2 - (j ? 0.12 : 0.62), PANEL, { all: true, skip: j ? "" : "front", cell: 13 }); });
      }); });
    });

    // ---- the decks: a floor, over it the ribs of the floor above, great beams running back from the street, columns ten feet in
    B.forEach(function (b, n) {
      var c = b + 1.3, f = n ? F[n - 1] : 0.06; k.fine(15, function () { [[-0.7, -58, 16.6], [-58, -D + 0.8, 34]].forEach(function (z) { k.face([1.2, c, z[1]], [W - 0.6, c, z[1]], [W - 0.6, c, z[0]], [1.2, c, z[0]], SLAB, { cell: z[2] }); if (n) k.face([0.6, f, z[0]], [W - 0.6, f, z[0]], [W - 0.6, f, z[1]], [0.6, f, z[1]], FLOOR, { cell: z[2] }); }); });
      k.group(function () {
        // the wide edge beam behind the panels, on three sides, and the great beams
        k.fine(9.4, function () { k.box(0.62, W - 0.62, b + 0.12, c, -3.4, -0.62, BEAM, { all: true, skip: "left right top front", cell: 14 }); if (n) k.box(0.62, 3.2, b + 0.14, c, -D + 0.8, -3.4, BEAM, { skip: "left top front", cell: 30 }); k.box(W - 3.2, W - 0.62, b + 0.14, c, -D + 0.8, -3.4, BEAM, { skip: "right top front", cell: 30 }); });
        COL.forEach(function (u) { k.fine(9.6, function () { k.box(u - 0.85, u + 0.85, b - 0.02, c, -42, -3.4, BEAM, { skip: "top front", cell: 19.5 }); k.box(u - 0.85, u + 0.85, b - 0.02, c, -D + 0.8, -42, BEAM, { skip: "top front", cell: 40 }); }); });
        k.fine(8.8, function () { each(8, function (r) { var o = -7.4 - r * 4.3; [[3.2, 28.15], [29.85, 54.15], [55.85, 79.8]].forEach(function (s) { quad(k, s[0], s[1], b + 0.5, c, o, SLAB, r < 3 ? 13 : 40); if (r < 6) k.face([s[0], b + 0.5, o - 0.55], [s[1], b + 0.5, o - 0.55], [s[1], b + 0.5, o], [s[0], b + 0.5, o], BEAM, { cell: r < 3 ? 13 : 40 }); }); }); });
        // pale conduits, and the lamps in the middle of each bay
        k.fine(8.6, function () { [15.4, 41.4, 67.4].forEach(function (u) { k.box(u - 0.07, u + 0.07, b + 0.38, b + 0.5, -58, -3.4, CAP, { skip: "top front right", cell: 60 }); }); });
        k.fine(8.4, function () { each(n ? 4 : 2, function (r) { (n ? [16.4, 42, 68.4] : [10, 61.5]).forEach(function (u) { var y = b + 0.28, o = ROW[0] + (n ? 2.2 : -4) - r * (n ? 27.2 : 20); if (r < 2) k.box(u - 1.5, u + 1.5, y, y + 0.32, o - 0.45, o + 0.45, WHITE, { skip: "bottom top right" }); k.face([u - 1.4, y, o - 0.38], [u + 1.4, y, o - 0.38], [u + 1.4, y, o + 0.38], [u - 1.4, y, o + 0.38], LAMP); }); }); });
        // columns
        k.fine(9.8, function () { ROW.forEach(function (o, r) { COL.forEach(function (u, i) { if (!n && (r > 1 || i === 1)) return; k.box(u - 0.85, u + 0.85, f, b, o - 1.45, o + 1.45, r ? SLAB : CONC, { skip: "top bottom", cell: 13 }); }); }); });
        // black drains, down behind the last column at either end
        k.fine(8.2, function () { [1.7, 82.0].forEach(function (d) { k.tube([[d, b + 0.2, -4.2], [d, b - 0.7, -6.4], [d, b - 1.5, -8.6], [d, b - 2.4, -9.2], [d, f + 0.1, -9.2]], 0.2, IRON, { n: 4, caps: false }); }); });
        // the sloping floor that leads from one deck to the next
        if (n) k.fine(13, function () { k.extrude([[-44, F[n] - 0.1], [-117, f], [-117, f + 3.4], [-44, F[n] + 3.3]], "u", 14.6, 15.2, CONC, { cell: 26 }); k.extrude([[-44, F[n] - 0.9], [-117, f - 0.7], [-117, f + 0.1], [-44, F[n] - 0.1]], "u", 15.2, 29, FLOOR, { cell: 26, caps: false }); k.extrude([[-44, F[n] - 0.1], [-117, f], [-117, f + 3.4], [-44, F[n] + 3.3]], "u", 29, 29.6, CONC, { cell: 26 }); });
      });
      // each lamp throws most of its light down on the floor and a little of it round about
      if (!n) { [10, 61.5].forEach(function (u) { k.light(u, b - 0.2, -15.5, "#fff2de", 0.42, { r: 1.4, down: true }); k.light(u, b - 1.4, -34, "#fff2de", 0.2, { r: 1.8 }); }); return; }
      [16.4, 42, 68.4].forEach(function (u) { k.light(u, b - 0.2, -9.3, "#fff2de", 0.72, { r: 1.2, down: true }); k.light(u, b - 0.9, -9.3, "#fff2de", 0.13, { r: 1.6 }); }); [29, 55].forEach(function (u) { k.light(u, b - 0.2, -38, "#fff2de", 0.95, { r: 1.6, down: true }); k.light(u, b - 1.2, -46, "#fff2de", 0.28, { r: 2 }); k.light(u, b - 1.0, -88, "#fff2de", 0.62, { r: 1.8 }); });
    });
    // the far end of the decks, and the ground floor behind the brick
    k.fine(14, function () { quad(k, 0.6, W - 0.6, 0, 58, -D + 0.8, CONC, 16); k.face([0, 0.06, -58], [W, 0.06, -58], [W, 0.06, 0], [0, 0.06, 0], M.pave("#7d7a71", { kind: "asphalt" }), { cell: 14 }); });

    // ---- the ground floor. The way out, at the left end: a low brick wall with a floodlight on it, a striped arm, a block of white concrete; past the column the lawn shows
    function low(a, z) { k.box(a, z, 0, 5.2, -2.6, -0.3, BRICK, { skip: "top", cell: 5 }); k.fine(6.6, function () { k.box(Math.max(0, a - 0.15), Math.min(W, z + 0.15), 5.2, 5.5, -2.7, -0.15, CAP, { cell: 9 }); }); }
    low(0, 5.1); low(73.5, 83);
    k.side("left", function (L) { k.wall({ u: [0, L - 24.2], y: [0, 13.35], o: -0.05, m: BRICK, cell: 11 }); k.box(L - 24.2, L - 2.6, 0, 4.5, -0.6, -0.05, CONC, { cell: 9, skip: "left" }); }); k.fine(10.5, function () { k.face([0.62, 0, -24.2], [0.62, 0, -D + 0.8], [0.62, 13.3, -D + 0.8], [0.62, 13.3, -24.2], CONC, { cell: 22 }); });
    k.fine(12.5, function () { k.box(82.3, 83, 0, 5.5, -D, -2.6, BRICK, { all: true, skip: "front bottom", cell: 24 }); });
    k.group(function () { k.fine(8, function () {
      k.rod([4.5, 5.5, -1.0], [4.5, 6.5, -1.0], 0.12, IRON, { n: 4 }); k.at({ at: [4.6, 6.9, -1.0], turn: 18, lean: 28 }, function () { k.box(-0.62, 0.62, -0.42, 0.42, -0.3, 0.35, IRON, { all: true }); });
      k.box(13.9, 15.2, 0.1, 4.1, -2.6, -1.2, M.paint("#56676f", { rough: 0.55 }), { skip: "bottom" }); k.box(13.85, 15.25, 4.1, 4.25, -2.65, -1.15, WHITE); k.box(5.7, 13.9, 3.35, 3.62, -1.95, -1.85, WHITE, { all: true, skip: "left right" }); each(5, function (j) { quad(k, 6.3 + j * 1.6, 7.1 + j * 1.6, 3.36, 3.61, -1.84, M.paint("#8e3226", { rough: 0.6 })); });
      k.extrude([[3.7, 0.06], [8.3, 0.06], [8.3, 1.5], [7.4, 2.5], [4.7, 2.5], [3.7, 1.7]], "o", -7.6, -5.4, WHITE, { caps: "front" });
    }); });
    // the glass lobby: white frames, two pay machines, the lift, a lamp in the ceiling
    k.fine(5.4, function () { k.box(15.3, 27.2, 0, 0.45, -14.4, -0.1, CONC, { skip: "left right bottom", cell: 5 }); quad(k, 15.7, 27.2, 0.45, 8.6, -14.2, CREAM, 6); k.face([27.05, 0.45, -14.2], [27.05, 0.45, -0.9], [27.05, 8.6, -0.9], [27.05, 8.6, -14.2], CREAM, { cell: 7 }); k.face([15.5, 8.5, -14.2], [27.1, 8.5, -14.2], [27.1, 8.5, -0.7], [15.5, 8.5, -0.7], WHITE, { cell: 6 }); });
    k.group(function () { k.fine(5.9, function () {
      function post(a, z, y0, y1) { k.box(a, z, y0 === undefined ? 0.45 : y0, y1 || 8.1, -0.85, -0.5, WHITE, { all: true, skip: "top bottom", cell: 9 }); }
      post(15.4, 15.95); post(18.2, 19.1); post(21.2, 22.1); post(23.3, 23.55); post(26.65, 27); [[15.95, 18.2], [22.1, 26.65]].forEach(function (s) { [3.0, 4.3, 5.6].forEach(function (y) { k.box(s[0], s[1], y - 0.08, y + 0.08, -0.8, -0.55, WHITE, { skip: "left right" }); }); k.box(s[0], s[1], 0.45, 0.75, -0.8, -0.55, WHITE, { skip: "left right" }); }); k.box(15.4, 27, 7.55, 8.12, -0.82, -0.52, WHITE, { skip: "left right" }); k.box(19.1, 21.2, 3.5, 3.66, -0.75, -0.5, WHITE, { skip: "left right" }); k.box(19.1, 21.2, 0.5, 1.2, -0.75, -0.6, WHITE, { skip: "left right" });
      k.at({ at: [15.4, 0, -14.2], turn: -90 }, function () { [0, 4.3, 8.8, 13.0].forEach(function (u) { k.box(u, u + 0.35, 0.45, 8.1, -0.3, 0, WHITE, { all: true, skip: "top bottom", cell: 9 }); }); [0.6, 3.0, 4.3, 5.6, 7.8].forEach(function (y) { k.box(0.3, 13.3, y - 0.1, y + 0.1, -0.25, -0.02, WHITE, { skip: "left right", cell: 9 }); }); });
      [[22.9, "#8f8566"], [25.0, "#8f8566"]].forEach(function (p) { k.box(p[0], p[0] + 1.5, 0.45, 5.2, -7.6, -6.2, M.paint(p[1], { rough: 0.5 }), { skip: "bottom" }); quad(k, p[0] + 0.3, p[0] + 1.2, 3.6, 4.5, -6.18, M.light("#8fc3e8", 1.1)); quad(k, p[0] + 0.35, p[0] + 1.15, 2.2, 3.2, -6.18, IRON); });
      k.box(17.0, 20.6, 0.45, 7.5, -14.2, -14.05, M.metal("#8d9092", { rough: 0.35 })); quad(k, 18.76, 18.84, 0.45, 7.5, -14.0, IRON); k.box(16.6, 17.0, 0.45, 7.9, -14.2, -13.9, IRON); k.box(20.6, 21.0, 0.45, 7.9, -14.2, -13.9, IRON);
      k.face([19.4, 8.42, -8.6], [23.4, 8.42, -8.6], [23.4, 8.42, -5.6], [19.4, 8.42, -5.6], LAMP);
    }); });
    k.light(21.4, 7.4, -7, "#fff0d8", 0.34, { r: 1.2 });
    // brick, with one ribbon of six lights; white blinds are down in five of them
    k.wall({ u: [27, 51.3], y: [0, 8.12], o: -0.45, m: BRICK, cell: 4.6, reveal: WHITE, holes: [{ u: 36.3, y: 3.7, w: 10.1, h: 4.15, deep: 0.4, m: WHITE }] });
    each(3, function (j) { var u = 36.4 + j * 3.33; k.window({ u: u, y: 5.35, w: 3.28, h: 2.45, kind: "fixed", frame: WHITE, fw: 0.13, deep: 0.36, sill: false, blind: 1, lit: [0.12, 0.05, 0.05][j], hue: 0.3 }, -0.45); k.window({ u: u, y: 4.25, w: 3.28, h: 1.08, kind: "fixed", frame: WHITE, fw: 0.13, deep: 0.36, sill: false, blind: j ? 1 : 0, lit: [0.22, 0.05, 0.05][j], hue: 0.3 }, -0.45); k.fine(5.1, function () { quad(k, u + 0.13, u + 3.15, 5.48, 7.67, -0.885, BLIND, 4); if (j) quad(k, u + 0.13, u + 3.15, 4.38, 5.2, -0.885, BLIND, 4); }); });
    k.group(function () { k.fine(7.2, function () { k.box(36.2, 46.5, 3.68, 4.25, -0.8, -0.33, WHITE, { skip: "bottom" }); k.box(28.0, 28.35, 4.6, 5.1, -0.45, -0.3, IRON); k.box(50.95, 51.4, 7.3, 9.7, 0, 1.1, YEL, { skip: "" }); }); });
    // the way in: a cream wall running back at the left, a white pipe rail by the column, a yellow bar at the height a car may be, a wall across at the right with an arrow on it
    k.fine(5.8, function () { k.face([51.3, 0, -0.45], [51.3, 0, -34], [51.3, 8.2, -34], [51.3, 8.2, -0.45], CREAM, { cell: 6 }); quad(k, 68.1, 79.8, 0, 9.3, -11.4, CREAM, 6); k.box(66.4, 68.1, 0, 9.3, -13, -10.2, CONC, { cell: 6 }); k.face([68.1, 0, -34], [68.1, 0, -11.4], [68.1, 9.3, -11.4], [68.1, 9.3, -34], CONC, { cell: 12 }); quad(k, 51.3, 68.1, 0, 9.3, -46, CONC, 9); });
    k.group(function () { k.fine(7.4, function () {
      k.rod([61.4, 7.5, -9.6], [66.2, 7.5, -9.6], 0.25, YEL, { n: 6, caps: true }); [62.2, 65.4].forEach(function (u) { k.rod([u, 7.7, -9.6], [u, 8.8, -9.6], 0.04, IRON, { n: 3 }); }); [2.0, 3.3].forEach(function (y) { k.rod([56.7, y, -4.4], [59.3, y, -4.4], 0.1, WHITE, { n: 5 }); }); [56.7, 58.0, 59.3].forEach(function (u) { k.rod([u, 0, -4.4], [u, 3.3, -4.4], 0.1, WHITE, { n: 5 }); });
      k.box(56.8, 66.0, 3.3, 3.5, -25, -24.9, WHITE, { skip: "left right" }); k.box(56.2, 57.0, 0, 3.8, -26, -24.9, M.paint("#56676f", { rough: 0.55 })); k.extrude([[72.5, 2.55], [74.3, 3.7], [74.3, 3.1], [73.4, 2.55], [74.3, 2.0], [74.3, 1.5]], "o", -11.4, -11.32, WHITE, { caps: "front" });
      k.lathe([[0.62, 0.06], [0.62, 0.2], [0.42, 0.22], [0.1, 2.2], [0.02, 2.2]], 65.6, -9.4, M.paint("#b8451c", { rough: 0.6 }), { n: 8 }); quad(k, 66.9, 67.7, 2.6, 4.2, -10.15, M.paint("#2c6a3c", { rough: 0.5 })); quad(k, 80.0, 81.7, 2.2, 2.75, -0.27, IRON);
    }); });

    // ---- on the lowest band: four lamps in dark hoods, the board that marks the way out, the slanted sign over the way in
    [1.6, 28.6, 53.6, 75.1].forEach(function (u) { k.group(function () { k.fine(7.7, function () { k.extrude([[0, 9.65], [0.8, 9.65], [0.8, 10.1], [0.35, 10.5], [0, 10.5]], "u", u - 0.95, u + 0.95, M.paint("#33291f", { rough: 0.5 })); k.face([u - 0.75, 9.63, 0.12], [u + 0.75, 9.63, 0.12], [u + 0.75, 9.63, 0.68], [u - 0.75, 9.63, 0.68], LENS); }); }); k.light(u, 9.3, 0.55, "#ffdcae", 0.20, { r: 0.5, down: true }); k.halo(u, 9.5, 0.9, 1.5, "#ffdcae", 0.16); });
    k.sign({ u: 7.1, y: 8.75, w: 2.35, h: 3.95, o: 0, thick: 0.3, back: "#17181a", res: 34, power: 0.12, halo: 0, draw: function (c, w, h) {
      c.fillStyle = "#17181a"; c.fillRect(0, 0, w, h); c.fillStyle = "#c99a24"; c.fillRect(w * 0.93, 0, w * 0.07, h); c.fillRect(0, h * 0.95, w, h * 0.05); c.fillStyle = "#e9e6dc"; c.beginPath(); c.arc(w * 0.46, h * 0.36, w * 0.33, 0, 7); c.fill(); c.fillStyle = "#b3261f"; c.beginPath(); c.arc(w * 0.46, h * 0.36, w * 0.30, 0, 7); c.fill(); c.fillStyle = "#e9e6dc"; c.fillRect(w * 0.25, h * 0.33, w * 0.42, h * 0.06); c.font = "700 " + h * 0.17 + "px Roboto, Arial, sans-serif"; c.textAlign = "center"; c.fillText("Exit", w * 0.46, h * 0.83);
    } });
    k.group(function () { k.fine(6.9, function () { k.extrude([[59.6, 9.15], [69.7, 9.15], [69.7, 12.7], [63.6, 12.7], [59.6, 11.7]], "o", 0, 0.32, M.paint("#2c2e31", { rough: 0.5 }), { caps: "front", cell: 8 }); k.box(59.4, 69.9, 8.35, 9.15, 0, 0.36, M.paint("#d8cfb9", { rough: 0.6 }), { cell: 8 }); k.box(58.95, 59.35, 8.35, 11.4, 0, 0.3, M.paint("#cdb98e", { rough: 0.6 })); }); });
    k.sign({ cut: true, u: 59.9, y: 9.3, w: 7.4, h: 2.2, o: 0.33, lift: 0.02, res: 34, color: "#e8e6dd", power: 0.25, halo: 0, draw: function (c, w, h) { c.fillStyle = "#e8e6dd"; c.font = "700 " + h * 0.43 + "px Roboto, Arial, sans-serif"; c.textAlign = "left"; c.fillText("Parking", w * 0.03, h * 0.40); c.fillText("Ramp", w * 0.03, h * 0.82); } });
    k.sign({ cut: true, u: 67.3, y: 9.35, w: 2.2, h: 3.1, o: 0.33, lift: 0.02, res: 34, color: "#58d98a", power: 1.3, halo: 0, draw: function (c, w, h) { c.fillStyle = "#58d98a"; c.fillRect(w * 0.52, h * 0.04, w * 0.2, h * 0.24); c.beginPath(); c.moveTo(w * 0.36, h * 0.25); c.lineTo(w * 0.88, h * 0.25); c.lineTo(w * 0.62, h * 0.44); c.fill(); c.font = "700 " + h * 0.2 + "px Roboto, Arial, sans-serif"; c.textAlign = "center"; c.fillText("OPEN", w * 0.5, h * 0.92); } });
    k.group(function () { k.fine(8.7, function () { k.box(48.3, 48.8, 18.0, 18.35, 0, 0.7, IRON); k.box(48.2, 48.9, 18.35, 18.75, 0.35, 1.3, M.paint("#4a4238", { rough: 0.5 }), { all: true }); }); });

    // ---- the open deck on top: two sloping floors going down, the brown shaft, lamps on tall poles at the two long sides
    var R = F[5], HO = [[15.2, 29], [70.8, 82.4]];
    k.fine(13.5, function () {
      [[0.6, 15.2], [29, 70.8]].forEach(function (s) { k.face([s[0], R, -0.6], [s[1], R, -0.6], [s[1], R, -D + 0.6], [s[0], R, -D + 0.6], TOP, { cell: 14 }); }); HO.forEach(function (s) { k.face([s[0], R, -0.6], [s[1], R, -0.6], [s[1], R, -44], [s[0], R, -44], TOP, { cell: 14 }); k.face([s[0], R, -81], [s[1], R, -81], [s[1], R, -D + 0.6], [s[0], R, -D + 0.6], TOP, { cell: 14 }); quad(k, s[0], s[1], R - 6, R, -81, CONC, 14); });
      k.extrude([[-44, R - 0.9], [-117, F[4] - 0.7], [-117, F[4] + 0.1], [-44, R - 0.1]], "u", 70.8, 82.4, FLOOR, { cell: 20, caps: false }); k.group(function () { k.extrude([[-44, R - 0.1], [-117, F[4]], [-117, F[4] + 3.4], [-44, R + 3.3]], "u", 70.2, 70.8, CONC, { cell: 26 }); HO.forEach(function (s) { k.box(s[0] - 0.6, s[1] + 0.4, R, R + 3.3, -81.6, -81, CONC, { all: true, cell: 16 }); }); });
    });
    k.group(function () { k.fine(16, function () { each(10, function (j) { var u = 0.9 + j * 8.55; k.face([u - 0.17, R + 0.03, -2.2], [u + 0.17, R + 0.03, -2.2], [u + 0.17, R + 0.03, -19], [u - 0.17, R + 0.03, -19], STRIPE); if (j < 8 && j !== 2 && j !== 3) k.face([u - 0.17, R + 0.03, -102], [u + 0.17, R + 0.03, -102], [u + 0.17, R + 0.03, -118.5], [u - 0.17, R + 0.03, -118.5], STRIPE); }); }); });
    var S0 = 46.8, S1 = 56.5, SB = -76.5, SF = -48;
    k.fine(6.4, function () { k.box(S0, S1, R, 86.2, SB, SF, SHAFT, { all: true, skip: "top bottom", cell: 7 }); }); k.fine(7.9, function () { k.box(S0 - 0.15, S1 + 0.15, 86.2, 86.7, SB - 0.15, SF + 0.15, M.paint("#4e463e", { rough: 0.7 }), { all: true, skip: "bottom", cell: 15 }); });
    k.group(function () { k.fine(7.1, function () { k.box(49.2, 52.6, R, R + 7.2, SF, SF + 0.1, M.paint("#5d5f60", { rough: 0.5 })); quad(k, 50.0, 51.8, R + 3.9, R + 6.4, SF + 0.12, M.light("#ffe9c6", 1.2)); k.box(48.7, 53.1, R + 7.5, R + 7.9, SF, SF + 2.2, M.paint("#3f3a35", { rough: 0.6 }), { skip: "" }); k.lathe([[1.0, 86.7], [1.0, 87.6], [0.9, 88.2], [0.1, 88.6]], 51.6, -56, M.metal("#b9bbb8", { rough: 0.5 }), { n: 8 }); k.box(49.4, 53.8, 86.7, 89.0, -73.5, -67.5, M.metal("#a9aba8", { rough: 0.6 }), { all: true, skip: "bottom" }); }); });
    k.light(50.9, R + 7.2, SF + 1.2, "#ffe3bd", 0.24, { r: 0.4, down: true });
    // the same shaft on the decks below, a lit door in it
    each(5, function (n) { var f = F[n], c = B[n + 1] + 1.2; k.fine(7.3, function () { k.box(S0, S1, f, c, SB, SF, CREAM, { skip: "top bottom", cell: 12 }); }); k.group(function () { k.fine(7.1, function () { k.box(49.0, 53.4, f, f + 7.1, SF, SF + 0.08, M.paint("#74573f", { rough: 0.6 })); quad(k, 49.4, 51.0, f + 0.4, f + 6.8, SF + 0.1, M.light("#ffecc9", 1.3)); quad(k, 51.4, 53.0, f + 0.4, f + 6.8, SF + 0.1, M.light("#ffecc9", 1.3)); }); }); });
    [[0.3, -40, 1], [0.3, -82, 1], [82.7, -40, -1], [82.7, -82, -1]].forEach(function (p) {
      k.group(function () { k.fine(9.1, function () { k.rod([p[0], P[5] - 2, p[1]], [p[0], 81.2, p[1]], 0.24, M.paint("#3d3630", { rough: 0.5 }), { n: 5, r2: 0.15, long: 12 }); k.rod([p[0], 81.0, p[1]], [p[0] + p[2] * 2.4, 81.5, p[1]], 0.09, M.paint("#3d3630", { rough: 0.5 }), { n: 4 }); k.box(p[0] + p[2] * 1.9, p[0] + p[2] * 4.2, 81.35, 81.65, p[1] - 0.55, p[1] + 0.55, M.paint("#2f2b28", { rough: 0.5 }), { all: true, skip: "bottom" }); var a = p[0] + p[2] * 2.0, b = p[0] + p[2] * 4.1, l = Math.min(a, b), r = Math.max(a, b); k.face([l, 81.33, p[1] - 0.45], [r, 81.33, p[1] - 0.45], [r, 81.33, p[1] + 0.45], [l, 81.33, p[1] + 0.45], LAMP); }); });
      k.light(p[0] + p[2] * 3, 80.9, p[1], "#fff3df", 1.0, { r: 0.8, down: true }); k.halo(p[0] + p[2] * 3, 81.2, p[1] + 0.4, 3.0, "#fff3df", 0.3);
    });

    // ---- cars, nose to the street: what shows of them over the bands
    var PAINT = ["#8f9396", "#1f2226", "#6e2420", "#d5d4cd", "#2f4157", "#4c5049", "#b7b5ae", "#33291f", "#c9c8c1", "#59606a"], U = [8.6, 16.7, 24.4, 33.6, 42, 50.4, 59.7, 68.3, 76.8];
    [[0, 7, 1, 3], [0, 2, 0, 1], [0, 4, 0, 5], [1, 1, 1, 4], [1, 5, 0, 0], [1, 8, 1, 7], [2, 0, 0, 6], [2, 3, 1, 2], [2, 6, 0, 9], [3, 2, 1, 8], [3, 4, 0, 1], [3, 8, 0, 4], [4, 1, 0, 3], [4, 6, 1, 5]].forEach(function (c) { car(k, U[c[1]] + k.between(-0.4, 0.4), -1.7 - k.rnd() * 0.8, F[c[0]], k.between(-1.5, 1.5), PAINT[c[3]], c[2]); });
    [[0, 0, 6], [1, 1, 1], [2, 1, 3], [3, 0, 2], [4, 1, 9]].forEach(function (c) { car(k, 8.6 + c[1] * 25.6, -117.5, F[c[0]], 180, PAINT[c[2]], c[0] % 2); });
    [[0, 6, 1], [1, 3, 2], [2, 1, 0], [3, 8, 0], [4, 1, 1], [6, 0, 1], [7, 7, 0], [8, 4, 1]].forEach(function (c) { car(k, 5.1 + c[0] * 8.55, -2.6 - k.rnd(), R, k.between(-1.5, 1.5), PAINT[c[1]], c[2]); });
    [[4.6, 3, 1], [38.4, 0, 0], [46.9, 1, 1], [63.9, 5, 0]].forEach(function (c) { car(k, c[0], -118, R, 180, PAINT[c[1]], c[2]); }); car(k, 41.4, -52, R, 0, "#7a2a22", 0);

    // ---- the back
    k.side("back", function (L) { quad(k, 0, L, 0, 8.1, -0.2, BRICK, 20); B.forEach(function (b, n) { k.fine(14.5, function () { k.box(0, L, b, P[n], -0.6, 0, PANEL, { skip: "left right", cell: 22 }); if (n < 5) quad(k, 0, L, P[n], B[n + 1], -0.3, SLAB, 22); }); }); });
  });
  // ---------- The plain buff stucco apartment house on the corner of Brown Street: three floors, a brown roof with bare rafter ends and one long low dormer, on top of a mown bank behind
  // a wall of poured concrete. The box is 57 ft wide and stands in the middle of its 66; o = 0 is its front wall, the bank runs 27 ft down from there to the wall at the walk. The street
  // climbs in life, here it is flat: the bank therefore falls off to both sides, over the lawns next door (from u -31 to u 111).
  T.model("buff-stucco-apartments", { w: 66, h: 58, d: 58, cell: 5 }, function (k) {
    k.plot = [-36, 116, 27, 48];
    var X = 4.5, F = 15, W = 57, D = 38, STUC = M.paint("#c6b68c", { rough: 0.96, grime: 0.55 }), LOW = M.paint("#c0b088", { rough: 0.96, grime: 0.7 }), REV = M.paint("#ad9e78", { rough: 0.95, grime: 0.6 }), FR = M.paint("#e4dfcf", { rough: 0.6, grime: 0.3 }), CRM = M.paint("#d9cda6", { rough: 0.8, grime: 0.4 }), SOF = M.paint("#937c50", { rough: 0.9, grime: 0.4 }), ROOF = M.shingle("#6c5d49", { h: 0.46, vary: 0.42 }), PW = M.paint("#b7ab93", { rough: 0.92, grime: 0.6 }), GR = M.grass("#4b5d2a", { leaves: 0.14 }), DK = M.paint("#3a352e", { rough: 1 });
    // ---- the bank
    function V(u) { return 5.15 * ease(-20.5, -12, u) * (1 - ease(89, 97, u)) + 0.05; }      // how high the ground stands right behind the wall: near the ends of the wall it comes down to the walk
    function H(u, o) { var y = o > 0 ? 5.2 + 9.8 * (1 - Math.pow(clamp(o / 26, 0, 1), 1.12)) : 15 + 7 * ease(0, 38, -o) - 0.02 * o; y = least(least(y, (111 - u) * 0.5, 4), (u + 31) * 0.52, 4); if (o > 8) y = least(y, V(u) + (26.2 - o) * 0.62, 1.2 * clamp((26.2 - o) / 8, 0.05, 1)); return Math.max(0.03, y); }
    lawn(k, [-31, -28, -25, -22, -19.5, -16.5, -13.5, -10, -4, 2, 10, 20, 30, 40, 50, 60, 68, 76, 83, 88.5, 91.5, 94.5, 97.5, 101, 106, 111], [26.6, 23, 18.5, 14, 9.5, 5, 1.4, -0.3], H, GR);
    lawn(k, [-31, -25, -18, -11, -4, 1, X + 0.3], [-0.3, -9, -18, -28, -38.5, -48, -58], H, GR); lawn(k, [X + W - 0.3, 66, 72, 80, 89, 98, 105, 111], [-0.3, -9, -18, -28, -38.5, -48, -58], H, GR);
    lawn(k, [X + 0.3, 18, 32, 48, X + W - 0.3], [-37.8, -48, -58], H, M.pave("#a9a598", { kind: "asphalt" }));      // the parking behind the house
    // ---- the wall at the walk: three lengths, each with one long panel drawn on it, a row of drain holes and what has run out of them
    [[-20, 17.4], [17.6, 56.9], [57.1, 96.5]].forEach(function (s, n) {
      k.fine(6 + n * 0.07, function () { k.box(s[0], s[1], 0, 5.5, 25.95, 27, PW, { all: true, skip: "bottom", cell: 6 }); });
      k.group(function () { k.fine(9, function () { var a = s[0] + 1.3, b = s[1] - 1.1, g = M.paint("#80765f", { rough: 1 }), z = 27.025; strip(k, [a, 1.4, z], [b, 1.4, z], 0.06, g); strip(k, [a, 3.35, z], [b, 3.35, z], 0.06, g); strip(k, [a, 1.4, z], [a, 3.35, z], 0.06, g); strip(k, [b, 1.4, z], [b, 3.35, z], 0.06, g);
        each(5, function (j) { var x = s[0] + 2.6 + j * 8.4, r = 0.13; k.face([x - r, 0.8, z + 0.01], [x, 0.8 - r, z + 0.01], [x + r, 0.8, z + 0.01], [x, 0.8 + r, z + 0.01], DK); strip(k, [x, 0.66, z], [x + 0.06, 0.03, z], 0.15, M.paint("#93886f", { rough: 1 })); if (j < 4) strip(k, [x + 3.2 + k.rnd(), 5.4, z], [x + 3.3 + k.rnd(), k.between(2, 4), z], 0.14, M.paint("#c4baa4", { rough: 1 })); }); }); });
    });

    house(k, [X, F, 0], W, D, function () {
      // three sashes side by side in one opening; a single one. p: how much light is behind each
      function three(u, y, h, p, bl, more) { var o = []; each(3, function (j) { var q = { u: u + j * 3.24, y: y, w: 3.24, h: h, frame: FR, fw: 0.29, deep: 0.6, sill: false, lit: p[j], blind: bl === undefined ? 3 : bl, hue: 0.22 }, a; for (a in more) q[a] = more[a]; o.push(q); }); return o; }
      function one(u, y, w, h, p, bl) { return [{ u: u, y: y, w: w, h: h, frame: FR, fw: 0.27, deep: 0.6, sill: false, lit: p || 0, blind: bl === undefined ? 3 : bl, hue: 0.2 }]; }
      // window shades drawn part of the way, behind the glass of windows with no light in them. [left edge of the window, its width, its bottom, its height, how much of it is covered], o: the wall's face
      var SH = ["#a79b8f", "#9b8f86", "#b3a898", "#8f7f76"].map(function (c) { return M.paint(c, { rough: 0.9, grime: 0.25 }); }); function shades(L, o) { k.group(function () { k.fine(7.9, function () { L.forEach(function (s) { quad(k, s[0] + 0.3, s[0] + s[1] - 0.3, s[2] + s[3] * (1 - s[4]) + 0.05, s[2] + s[3] - 0.28, o - 0.685, SH[Math.floor(k.rnd() * 4)]); }); }); }); }
      function sills(L, o, m) { k.group(function () { k.fine(8.3, function () { L.forEach(function (s) { k.box(s[0] - 0.4, s[1] + 0.35, s[2] - 0.42, s[2], o - 0.3, o + 0.3, m || REV, { skip: "" }); }); }); }); }
      var T1 = 21.6, M1 = 10.25, G1 = 2.45, HT = 5.55, HM = 5.65, HG = 3.55, N0 = [0, 0, 0];
      // ---- the front: two floors above, the lowest one set out a hand's breadth under a sloping ledge
      k.wall({ u: [0, W], y: [7.75, 29.6], m: STUC, reveal: REV, cell: 4.6, windows: three(5.4, T1, HT, [0.62, 0.55, 0.6], 2, { hue: 0.12 }).concat(one(21.85, T1, 3, HT), one(31.2, T1, 3, HT, 0), three(41.25, T1, HT, N0, 0), three(5.4, M1, HM, N0), one(22.35, M1, 3, HM, 0.4), one(31, M1, 3, HM, 0.0), three(41.35, M1, HM, [0.95, 0.9, 0.35], 3, { hue: 0.3 })) });
      k.fine(4.8, function () { k.wall({ u: [-0.3, W + 0.3], y: [-0.08, 7.62], o: 0.3, m: LOW, reveal: REV, holes: [{ u: 26.85, y: -0.08, w: 3, h: 5.93, deep: 2.0, m: M.paint("#8b6c42", { rough: 0.8, grime: 0.5 }) }], windows: three(5.4, G1, HG, N0).concat(one(23.3, G1, 3.1, HG, 0.5), one(30.1, G1, 3.0, HG, 0.5), three(41.2, G1, HG, [0, 0.34, 0], 3, { hue: 0.8 })) }); });
      k.fine(7.3, function () { k.face([-0.3, 7.62, 0.3], [W + 0.3, 7.62, 0.3], [W, 7.95, 0], [0, 7.95, 0], LOW, { cell: 7 }); });
      sills([[5.4, 15.1, T1], [21.85, 24.85, T1], [31.2, 34.2, T1], [41.25, 51, T1], [5.4, 15.1, M1], [22.35, 25.35, M1], [31, 34, M1], [41.35, 51.1, M1]], 0); sills([[5.4, 15.1, G1], [23.3, 26.4, G1], [30.1, 33.1, G1], [41.2, 50.95, G1]], 0.3, LOW);
      shades([[21.85, 3, T1, HT, 0.24], [31.2, 3, T1, HT, 0.5], [41.25, 3.24, T1, HT, 0.95], [44.49, 3.24, T1, HT, 0.95], [47.73, 3.24, T1, HT, 0.3], [5.4, 3.24, M1, HM, 0.5], [8.64, 3.24, M1, HM, 0.5], [11.88, 3.24, M1, HM, 0.38], [31, 3, M1, HM, 0.5]], 0); shades([[5.4, 3.24, G1, HG, 0.5], [8.64, 3.24, G1, HG, 0.5], [11.88, 3.24, G1, HG, 0.5], [41.2, 3.24, G1, HG, 0.5], [47.68, 3.24, G1, HG, 0.5]], 0.3);
      // the white door, deep in its recess, and the one lamp over it
      k.group(function () { k.fine(8.7, function () { quad(k, 26.85, 29.85, -0.1, 5.85, -1.66, FR); k.box(27.1, 29.6, 0, 5.6, -1.66, -1.5, M.paint("#dddbd2", { rough: 0.5, grime: 0.3 }), { skip: "bottom" }); [[27.35, 28.25], [28.45, 29.35]].forEach(function (d) { quad(k, d[0], d[1], 0.7, 2.6, -1.48, M.paint("#cfccc1", { rough: 0.5 })); quad(k, d[0], d[1], 3.0, 5.2, -1.48, M.paint("#cfccc1", { rough: 0.5 })); }); k.box(26.6, 30.1, -0.25, 0.02, -1.6, 1.0, PW, { skip: "bottom" }); }); });
      k.group(function () { k.fine(8.9, function () { k.box(27.55, 28.05, 8.5, 9.5, 0, 0.12, IRON); k.box(27.72, 27.88, 9.1, 9.3, 0.1, 1.1, IRON); k.lathe([[0.62, 8.72], [0.55, 8.95], [0.2, 9.25], [0.05, 9.32]], 27.8, 1.05, IRON, { n: 9 }); }); }); var BULB = M.light("#ffe9c8", 3.6); BULB.emit = null; k.group(function () { k.lathe([[0.02, 7.62], [0.3, 7.72], [0.42, 8.1], [0.36, 8.6], [0.2, 8.8]], 27.8, 1.05, BULB, { n: 9 }); }); k.light(27.8, 8.1, 1.05, "#ffdcae", 0.36, { r: 0.4 }); k.halo(27.8, 8.15, 1.5, 1.9, "#ffdcae", 0.3);
      k.group(function () { k.fine(9.3, function () { k.box(46.0, 46.35, 7.0, 7.3, 0.3, 0.75, FR); }); });

      // ---- the roof: the ridge runs along the street; the eaves reach out 2.8 ft on their rafters, the ends of the ridge as far past the gables
      var E = 2.8, RY = 42.2, EY = 27.95, S = (RY - EY) / (19 + E), th = 0.36, DU = [18.6, 33.8], DZ = -3.6, DS = (RY - 37.35) / 18.2;
      function top(o) { return RY - Math.abs(o + 19) * S; }
      k.fine(8.1, function () {
        function slope(u0, u1, o0, o1) { k.face([u0, top(o0), o0], [u1, top(o0), o0], [u1, top(o1), o1], [u0, top(o1), o1], ROOF, { cell: 8 }); }
        slope(-E, DU[0], E, -19); slope(DU[1], W + E, E, -19); slope(DU[0], DU[1], E, DZ); k.face([W + E, EY, -38 - E], [-E, EY, -38 - E], [-E, RY, -19], [W + E, RY, -19], ROOF, { cell: 14 });
        // the dormer's own roof runs back flat to the ridge
        k.face([DU[0] - 2.2, RY - 18.2 * DS, -0.8], [DU[1] + 2.2, RY - 18.2 * DS, -0.8], [DU[1] + 2.2, RY + 0.03, -19.05], [DU[0] - 2.2, RY + 0.03, -19.05], ROOF, { cell: 8 });
      });
      // under the eaves: tan boards, the pale ends of the rafters, pale boards up the gables with purlins under them
      k.fine(8.6, function () { [[E, 0.02], [-38.02, -38 - E]].forEach(function (z) { k.face([-E, top(z[1]) - th, z[1]], [W + E, top(z[1]) - th, z[1]], [W + E, top(z[0]) - th, z[0]], [-E, top(z[0]) - th, z[0]], SOF, { cell: 9 }); }); [[-E, 0.02], [W - 0.02, W + E]].forEach(function (g) { [[E, -19], [-38 - E, -19]].forEach(function (z, i) { var a = [g[0], top(z[0]) - th, z[0]], b = [g[1], top(z[0]) - th, z[0]], c = [g[1], RY - th, -19], d = [g[0], RY - th, -19]; if (i) k.face(a, b, c, d, SOF, { cell: 9 }); else k.face(b, a, d, c, SOF, { cell: 9 }); }); }); });
      k.group(function () { k.fine(9.1, function () {
        k.box(-E, W + E, EY - th, EY - 0.02, E - 0.03, E + 0.05, CRM, { skip: "back left right", cell: 14 }); for (var i = 0; i < 29; i++) { var c = i * 2.02 - 0.1; k.extrude([[0.05, top(0.05) - th], [0.05, top(0.05) - th - 0.42], [E - 0.35, top(E - 0.35) - th - 0.42], [E - 0.18, top(E - 0.18) - th - 0.2], [E - 0.18, top(E - 0.18) - th]], "u", c - 0.17, c + 0.17, CRM, { cell: 9 }); }
        [-E, W + E].forEach(function (u, g) { var a = g ? u - 0.02 : u - 0.14, b = g ? u + 0.14 : u + 0.02; k.extrude([[E + 0.05, EY - th - 0.36], [E + 0.05, EY + 0.05], [-19, RY + 0.06], [-38 - E - 0.05, EY + 0.05], [-38 - E - 0.05, EY - th - 0.36], [-19, RY - th - 0.36]], "u", a, b, CRM, { cell: 12 }); [-0.9, -9.6, -19, -28.4, -37.1].forEach(function (o) { var y = top(o) - th - 0.05; k.box(g ? W : -E + 0.1, g ? W + E - 0.1 : 0, y - 0.62, y, o - 0.24, o + 0.24, CRM, { all: true, skip: "top" }); }); });
      }); });
      // the dormer: two broad panes, one long low roof on rafters of its own
      var dy = RY - 18.2 * DS; k.fine(5.4, function () { k.at({ at: [0, 0, DZ] }, function () { k.wall({ u: DU, y: [31.2, 38.2], m: STUC, reveal: REV, cell: 5, windows: [[20, 5.6], [27.45, 5.6]].map(function (d) { return { u: d[0], y: 32.75, w: d[1], h: 3.85, kind: "fixed", frame: CRM, fw: 0.26, deep: 0.35, sill: false, lit: 0, blind: 2, hue: 0.2 }; }) }); });
        k.face([DU[1], top(DZ), DZ], [DU[1], RY - 0.4, -19], [DU[1], RY - 0.4, -19], [DU[1], RY - (19 + DZ) * DS - 0.3, DZ], STUC, { cell: 6 }); k.face([DU[0], RY - 0.4, -19], [DU[0], top(DZ), DZ], [DU[0], RY - (19 + DZ) * DS - 0.3, DZ], [DU[0], RY - 0.4, -19], STUC, { cell: 6 }); });
      k.group(function () { k.fine(8.4, function () { var a = DU[0] - 2.2, b = DU[1] + 2.2; k.box(a, b, dy - 0.34, dy - 0.01, -0.84, -0.76, CRM, { skip: "back" }); k.face([a, RY - 0.4, -19], [b, RY - 0.4, -19], [b, dy - 0.34, -0.85], [a, dy - 0.34, -0.85], SOF, { cell: 9 }); [[a - 0.1, a], [b, b + 0.1]].forEach(function (e) { k.extrude([[-0.75, dy - 0.45], [-0.75, dy + 0.04], [-19, RY + 0.08], [-19, RY - 0.4]], "u", e[0], e[1], CRM, { cell: 9 }); }); each(9, function (i) { var c = mix(a + 0.6, b - 0.6, i / 8); k.box(c - 0.15, c + 0.15, dy - 0.72, dy - 0.3, DZ, -1.0, CRM, { cell: 9 }); }); k.box(19.4, 33.1, 32.3, 32.72, DZ - 0.1, DZ + 0.22, CRM, { skip: "back" }); }); });
      k.fine(7.7, function () { k.box(44.9, 48.6, 34.5, 41.2, -30.2, -26.6, M.brick("#96604c", { mortar: 0.6, vary: 0.4 }), { all: true, skip: "top bottom", cell: 6 }); k.box(44.75, 48.75, 41.2, 41.5, -30.35, -26.45, PW, { all: true, skip: "bottom" }); quad(k, 45.6, 47.9, 41.4, 41.52, -27.4, DARK); k.rod([18.5, 39, -23], [18.5, 41.9, -23], 0.17, FR, { n: 6 }); k.rod([28.7, 35, -30], [28.7, 37.4, -30], 0.17, FR, { n: 6 }); });

      // ---- the two gables. P(a, w) says where a window stands that begins a feet behind the front corner
      function gable(L, P, up, low, attic, G, a, z) {      // G(u): the ground at the wall; a, z: between them stand the lowest windows
        k.wall({ u: [0, L], y: [7.75, 28.6], m: STUC, reveal: REV, cell: 5.2, windows: up }); k.fine(5.6, function () { k.wall({ u: [a, z], y: [2.2, 7.62], o: 0.3, m: LOW, reveal: REV, windows: low }); function piece(p, q, y) { k.face([p, Math.min(y, G(p)) - 0.05, 0.3], [q, Math.min(y, G(q)) - 0.05, 0.3], [q, y, 0.3], [p, y, 0.3], LOW); } piece(a, z, 2.2); [[-0.3, a], [z, L + 0.3]].forEach(function (e) { var n = Math.max(1, Math.round((e[1] - e[0]) / 7)); each(n, function (i) { piece(mix(e[0], e[1], i / n), mix(e[0], e[1], (i + 1) / n), 7.62); }); }); }); k.face([-0.3, 7.62, 0.3], [L + 0.3, 7.62, 0.3], [L, 7.95, 0], [0, 7.95, 0], LOW, { cell: 9 });
        var e = top(0) - th, c = top(-14.5) - th; k.wall({ u: [14.5, 23.5], y: [28.6, 37], m: STUC, reveal: REV, cell: 5.2, windows: attic.map(function (d) { return { u: d[0], y: 32.1, w: d[1], h: 3.9, frame: FR, fw: 0.24, deep: 0.35, sill: false, lit: d[2], blind: 3, hue: 0.2 }; }) });
        k.face([0, 28.6, 0], [14.5, 28.6, 0], [14.5, c, 0], [0, e, 0], STUC); k.face([23.5, 28.6, 0], [L, 28.6, 0], [L, e, 0], [23.5, c, 0], STUC); quad(k, 14.5, 23.5, 37, c, 0, STUC, 5); k.face([14.5, c, 0], [23.5, c, 0], [19, RY - th, 0], [19, RY - th, 0], STUC);
        sills(attic.map(function (d) { return [d[0], d[0] + d[1], 32.1]; }), 0); k.group(function () { k.fine(8.8, function () { [P(12.1, 1.8), P(24.6, 1.8)].forEach(function (u) { quad(k, u, u + 1.8, 33.4, 34.35, 0.03, FR); quad(k, u + 0.15, u + 1.65, 33.52, 34.23, 0.05, M.metal("#6a6250", { rib: 0.16, across: true, rough: 0.8 })); }); }); });
      }
      k.side("right", function (L) {
        gable(L, function (a) { return a; }, three(3.1, T1, HT, N0).concat(three(19.2, T1, HT, [0, 0, 0.5], 0), one(33.3, T1, 2.4, HT), three(2.8, M1, HM, [0.55, 0.5, 0]), three(19.0, M1, HM, N0)), three(2.4, G1, HG, [0, 0.4, 0.4]), [[15.1, 2.4, 0.6], [20.3, 2.4, 0]], function (u) { return H(X + W + 0.3, -u) - F; }, 2, 12.6);
        sills([[3.1, 12.8, T1], [19.2, 28.9, T1], [33.3, 35.7, T1], [2.8, 12.5, M1], [19, 28.7, M1], [32.7, 35.1, M1]], 0); sills([[2.4, 12.1, G1]], 0.3, LOW); [[3.1 + 4.86, T1], [19.2 + 4.86, T1], [19 + 4.86, M1]].forEach(function (c) { cooler(k, c[0], c[1], 0, 1.1); }); cooler(k, 3.9, G1, 0.3, 1.1);
        shades([[3.1, 3.24, T1, HT, 0.5], [9.58, 3.24, T1, HT, 0.7], [19.2, 3.24, T1, HT, 0.12], [9.28, 3.24, M1, HM, 0.5], [19, 3.24, M1, HM, 0.52], [22.24, 3.24, M1, HM, 0.52], [25.48, 3.24, M1, HM, 0.52]], 0); shades([[2.4, 3.24, G1, HG, 0.5]], 0.3);
        k.group(function () { k.fine(9.2, function () { k.box(32.8, 35.0, M1, M1 + HM - 0.1, 0, 0.1, M.paint("#6d4a3f", { rough: 0.8, grime: 0.5 })); k.box(15.6, 17.5, 6.2, 9.3, 0.02, 0.85, M.paint("#8d9596", { rough: 0.5 }), { skip: "back" }); k.box(15.95, 16.2, 1.2, 6.2, 0.35, 0.6, M.paint("#8d9596", { rough: 0.5 }), { skip: "top bottom" }); k.tube([[17.5, 8.6, 0.06], [22, 7.95, 0.06], [27, 8.3, 0.06], [29.9, 9.5, 0.06]], 0.035, IRON, { n: 3, caps: false }); quad(k, 27, 28.5, 5.7, 6.2, 0.33, DK); k.box(29.7, 30.2, 9.4, 9.9, 0, 0.5, FR); }); });
      });
      k.side("left", function (L) {
        function P(a, w) { return L - a - w; }
        gable(L, P, three(P(3.1, 9.72), T1, HT, N0).concat(one(P(19.4, 3), T1, 3, HT, 0.45), one(P(32, 3), T1, 3, HT), three(P(2.8, 9.72), M1, HM, [0, 0, 0.5]), one(P(19.4, 3), M1, 3, HM, 0, 2), one(P(32, 3), M1, 3, HM)), three(P(2.4, 9.72), G1, HG, N0).concat(one(P(19.4, 3), 3.0, 3, 3, 0)), [[P(15.1, 2.4), 2.4, 0], [P(20.3, 2.4), 2.4, 0]], function (u) { return H(X - 0.3, u - L) - F; }, P(23, 0), P(2, 0));
        sills([[P(3.1, 9.72), P(3.1, 0), T1], [P(19.4, 3), P(19.4, 0), T1], [P(32, 3), P(32, 0), T1], [P(2.8, 9.72), P(2.8, 0), M1], [P(19.4, 3), P(19.4, 0), M1], [P(32, 3), P(32, 0), M1]], 0); sills([[P(2.4, 9.72), P(2.4, 0), G1], [P(19.4, 3), P(19.4, 0), 3.0]], 0.3, LOW);
        shades([[P(3.1, 3.24), 3.24, T1, HT, 0.5], [P(6.34, 3.24), 3.24, T1, HT, 0.5], [P(9.58, 3.24), 3.24, T1, HT, 0.8], [P(32, 3), 3, T1, HT, 0.4], [P(2.8, 3.24), 3.24, M1, HM, 0.45], [P(32, 3), 3, M1, HM, 0.55]], 0); shades([[P(2.4, 3.24), 3.24, G1, HG, 0.5], [P(8.88, 3.24), 3.24, G1, HG, 0.5]], 0.3);
        k.group(function () { k.fine(9.2, function () { k.box(0.02, L - 0.02, 28.3, 28.52, 0, 0.12, REV, { cell: 14 }); k.box(0.02, L - 0.02, 18.55, 18.77, 0, 0.12, REV, { cell: 14 }); }); }); cooler(k, P(19.4, 3) + 1.5, T1, 0, 1.05);
      });
      k.side("back", function (L) { k.wall({ u: [0, L], y: [4, 29.5], m: STUC, reveal: REV, cell: 10, windows: one(6, T1, 3, HT).concat(one(16, T1, 3, HT, 0.6), one(38, T1, 3, HT), one(48, T1, 3, HT), one(10, M1, 3, HM), one(44, M1, 3, HM, 0.5)), holes: [{ u: 27, y: 7, w: 3.2, h: 7, deep: 0.4, m: FR }] }); quad(k, 27, 30.2, 7, 14, -0.38, M.paint("#cfccc1", { rough: 0.5 }), 9); });
    });
  });
  // ---------- The stately red-brick colonial on the other side of Brown Street: a middle block of five bays under a brown roof, its middle bay a little forward under a white gable, two lower wings
  // with railings on their flat roofs, a terrace on a brick wall, a long concrete stair, and on the side of Brown Street two white porches over the garage doors.
  // It is placed 10 ft back, as surveyed: the foot of its stair (o = 10) is then at the walk, its front wall stands at o = -17. In life there are 37 ft between them, and the terrace is two feet higher.
  T.model("brick-colonial", { w: 80, h: 48, d: 62, cell: 5 }, function (k) {
    k.plot = [-26, 106, 10, 30];
    var F = 12.6, Z = -17, TD = 8.7, BR = M.brick("#8a5842", { mortar: 0.42, vary: 0.26 }), WH = M.paint("#e4e1d6", { rough: 0.6, grime: 0.35 }), WD = M.paint("#d8d5c9", { rough: 0.7, grime: 0.45 }), ST = M.paint("#cbbd9b", { rough: 0.9, grime: 0.45 }), CON = M.paint("#bab2a0", { rough: 0.92, grime: 0.55 }), STEP = M.paint("#c0b6a2", { rough: 0.92, grime: 0.45 }), ROOF = M.shingle("#6d655a", { h: 0.46, vary: 0.4 }), FLAT = M.paint("#3c3b3a", { rough: 0.95 }), GR = M.grass("#4c5e2b", { leaves: 0.12 }), JOINT = M.paint("#54362a", { rough: 1 }), PAVE = M.paint("#b0a690", { rough: 0.95, grime: 0.7 }), FLOOR = M.paint("#b6ad9b", { rough: 0.93, grime: 0.55 }), SEAM = M.paint("#7d7462", { rough: 1 });
    // ---- the lot: 9 ft up to the terrace's foot, falling to the walk, to the drives on Brown Street and to the yard next door
    var DR = 2.9;
    function H(u, o) { var y = o > Z + TD ? 9 * (1 - Math.pow(clamp((o - Z - TD) / 18.1, 0, 1), 1.12)) : 9 + 0.012 * (Z + TD - o); y = least(y, u > -9 ? 2.6 + (u + 9) * 0.74 : 2.6 * (u + 22) / 13, 1.6); y = least(y, (102 - u) * 0.47, 3); return Math.max(0.03, y); }
    lawn(k, [-22, -18.5, -15, -11.5, -9, -6.5, -4, -1.5, 1.5, 5.5, 11, 17, 23, 29, 34.4, 37.4, 42.4, 47.2, 53, 59, 65, 70, 75, 80, 84, 88, 92, 95.5, 99, 102], [9.9, 8.4, 6, 3, 0, -3, -5.8, Z + TD], H, GR);
    lawn(k, [-22, -18.5, -15, -11.5, -9, -6.5, -4, -1.5, 1.5, 7, 13.4], [Z + TD, -12, -15.5, Z - 1.4], H, GR); lawn(k, [66.8, 73, 79.7], [Z + TD, -13, Z - 1.4], H, GR); lawn(k, [79.7, 84, 88, 92, 95.5, 99, 102], [Z + TD, -13, Z - 1.4, -30, -45, -62], H, GR); lawn(k, [27, 45, 62, 79.7], [Z - 31, -54, -62], H, GR);
    lawn(k, [-22, -16, -10.5, -7.5, 1.7], [Z - 1.2, -30, -45, -62], function (u) { return u > -7.5 ? DR : u < -21.9 ? 0.04 : DR * Math.pow((u + 22) / 14.5, 1.1); }, PAVE); quad(k, 1.6, 28, DR, 9.2, -61.9, CON, 14); k.group(function () { k.fine(9.9, function () { [-28, -37.5, -47, -56.5].forEach(function (o) { [[-22, 0.06, -16, 1.12], [-16, 1.12, -10.5, 2.27], [-10.5, 2.27, -7.5, 2.92], [-7.5, 2.92, 0, 2.92]].forEach(function (q) { k.face([q[0], q[1] + 0.02, o + 0.05], [q[2], q[3] + 0.02, o + 0.05], [q[2], q[3] + 0.02, o - 0.05], [q[0], q[1] + 0.02, o - 0.05], SEAM); }); }); k.face([-10.56, 2.29, Z - 1.4], [-10.44, 2.29, Z - 1.4], [-10.44, 2.29, -62], [-10.56, 2.29, -62], SEAM); }); });
    k.fine(8.2, function () { k.extrude([[-12.5, 0], [0, 0], [0, 9.1], [-2.5, 7.9], [-9, 3.2], [-12.5, 2.2]], "o", Z - 1.9, Z - 1.1, CON, { cell: 8 }); });

    // ---- the stair: nineteen steps, broad at the terrace, drawn in to a narrow flight below
    var N = 19, R1 = F / N, TR = (10 - Z - TD) / (N - 1);
    function LE(o) { return mix(34.4, 37.0, clamp((o + 3.9) / 3.5, 0, 1)); } function RI(o) { return mix(47.2, 42.9, clamp((o + 3.9) / 3.5, 0, 1)); } function up(o) { return clamp((10 - o) / TR + 0.6, 0, N) * R1; }
    k.group(function () { each(N, function (i) { k.fine(5.0 + (i % 2) * 0.12, function () {
      var o = 10 - i * TR, b = o - TR, y = i * R1, t = y + R1, a0 = LE(o), a1 = RI(o), b0 = LE(b), b1 = RI(b), c = 5; k.face([a0, y - 0.1, o], [a1, y - 0.1, o], [a1, t, o], [a0, t, o], STEP, { cell: c }); if (i === N - 1) return; k.face([a0, t, o], [a1, t, o], [b1, t, b], [b0, t, b], STEP, { cell: c });
      k.face([b0, t - 2.6, b], [a0, t - 2.6, o], [a0, t, o], [b0, t, b], CON, { cell: c }); k.face([a1, t - 2.6, o], [b1, t - 2.6, b], [b1, t, b], [a1, t, o], CON, { cell: c }); }); }); });
    var PL = [[34.8, F, Z + TD - 0.3], [34.8, up(-3.9), -3.9], [37.45, up(-0.5), -0.5], [37.45, up(9.35), 9.35]], PR = [[46.8, F, Z + TD - 0.3], [46.8, up(-3.9), -3.9], [42.45, up(-0.5), -0.5], [42.45, up(9.35), 9.35]];
    each(3, function (i) { railing(k, PL[i], PL[i + 1], 3.1, { post: 5, from: i > 0 }); railing(k, PR[i + 1], PR[i], 3.1, { post: 5, to: i > 0 }); });
    k.group(function () { k.fine(9.6, function () { k.tube([[37.7, 3.55, 8.9], [37.72, 3.2, 10.0], [37.72, 2.5, 10.35], [37.7, 1.9, 9.9], [37.6, 1.95, 9.4]], 0.06, IRON, { n: 4 }); k.tube([[42.2, up(-0.5) + 2.5, -0.5], [42.2, up(8.9) + 2.5, 8.9], [42.2, 2.7, 10.2], [42.2, 2.0, 10.25], [42.3, 1.95, 9.4]], 0.05, IRON, { n: 4 }); }); });

    house(k, [0, F, Z], 80, 32.5, function () {
      var A = 12.5, B = 67.6, C = 40.2, C0 = 32.0, C1 = 48.5, WF = -1.3, WT = 22.6;
      // ---- the terrace: a concrete floor on a brick wall
      k.face([13.1, 0, TD], [67.1, 0, TD], [67.1, 0, 0], [13.1, 0, 0], FLOOR, { cell: 6 }); k.group(function () { k.fine(9.9, function () { each(10, function (i) { var u = 18 + i * 4.9; k.face([u - 0.03, 0.02, TD], [u + 0.03, 0.02, TD], [u + 0.03, 0.02, 0], [u - 0.03, 0.02, 0], SEAM); }); }); }); k.fine(5.2, function () { [[13.1, 34.4], [47.2, 67.1]].forEach(function (s, i) { k.box(s[0] - (i ? 0 : 0.3), s[1] + (i ? 0.3 : 0), -1.35, 0, TD - 0.4, TD + 0.3, CON, { skip: "top" + (i ? " left" : " right") }); quad(k, s[0], s[1], -5, -1.35, TD, BR, 5); }); k.face([12.8, -1.35, WF], [12.8, -1.35, TD + 0.3], [12.8, 0, TD + 0.3], [12.8, 0, WF], CON); k.face([13.1, -5, WF], [13.1, -5, TD], [13.1, -1.35, TD], [13.1, -1.35, WF], BR); k.face([67.4, -1.35, TD + 0.3], [67.4, -1.35, WF], [67.4, 0, WF], [67.4, 0, TD + 0.3], CON); k.face([67.1, -5, TD], [67.1, -5, WF], [67.1, -1.35, WF], [67.1, -1.35, TD], BR); });
      railing(k, [13.4, 0, 0.2], [13.4, 0, TD - 0.3], 3.6, { to: true }); railing(k, [13.4, 0, TD - 0.3], [34.8, 0, TD - 0.3], 3.6, { to: true }); railing(k, [46.8, 0, TD - 0.3], [66.8, 0, TD - 0.3], 3.6, { from: true }); railing(k, [66.8, 0, TD - 0.3], [66.8, 0, 0.2], 3.6, { from: true });

      // ---- the front. The windows of the left half have small panes, those of the right half one pane to a sash and white shades; lit: a few rooms
      function W4(u, y, h, l, bl, right, hue) { return { u: u, y: y, w: 4.0, h: h, cols: right ? 1 : 3, rows: right ? 1 : 2, frame: WH, fw: 0.44, deep: 0.36, sill: false, lit: l, blind: bl, hue: hue === undefined ? 0.2 : hue }; }
      var U = [17.95, 24.7, 51.65, 58.4], LO = 1.7, UP = 14.05, HL = 7.3, HU = 5.95;
      k.fine(8.15, function () {
        k.wall({ u: [A, C0], y: [0, 22], m: BR, reveal: WH, cell: 4.7, windows: [W4(U[0], LO, HL, 0.62, 3), W4(U[1], LO, HL, 0.55, 3), W4(U[0], UP, HU, 0, 0), W4(U[1], UP, HU, 0, 0)] });
        k.wall({ u: [C1, B], y: [0, 22], m: BR, reveal: WH, cell: 4.7, windows: [W4(U[2], LO, HL, 0, 0, 1), W4(U[3], LO, HL, 0, 0, 1), W4(U[2], UP, HU, 0.5, 3, 1, 0.12), W4(U[3], UP, HU, 0, 0, 1)] });
      });
      shades(k, [[U[2], 4, LO, HL, 0.5], [U[3], 4, LO, HL, 0.5], [U[3], 4, UP, HU, 1], [U[0], 4, UP, HU, 0.34]], -0.36, 0.44, ["#bfc4bd"]);
      function lintel(a, b, y, h, o, key) { k.extrude([[a + 0.36, y], [b - 0.36, y], [b, y + h], [a, y + h]], "o", o, o + 0.11, ST, { caps: "front", cell: 9 }); k.extrude([[key - 0.26, y], [key + 0.26, y], [key + 0.36, y + h + 0.3], [key - 0.36, y + h + 0.3]], "o", o, o + 0.2, ST, { caps: "front", cell: 9 }); }
      k.group(function () { k.fine(8.4, function () { U.forEach(function (u) { [[LO, HL], [UP, HU]].forEach(function (v) { lintel(u - 0.4, u + 4.4, v[0] + v[1] + 0.05, 1.05, 0, u + 2); k.box(u - 0.12, u + 4.12, v[0] - 0.34, v[0], -0.1, 0.14, M.paint("#7a4232", { rough: 0.95, grime: 0.6 })); }); }); }); });
      // brickwork at the corners: every fifth course set back
      k.group(function () { k.fine(9.8, function () { [[A + 0.05, A + 1.95, 0.012], [B - 1.95, B - 0.05, 0.012], [C0 + 0.05, C0 + 1.7, 0.512], [C1 - 1.7, C1 - 0.05, 0.512]].forEach(function (s) { for (var y = 1.1; y < 21.6; y += 1.13) quad(k, s[0], s[1], y, y + 0.12, s[2], JOINT); }); }); });

      // ---- the middle bay: the door between its side lights, the triple window over it, the half round one in the gable
      var fo = 0.5, ax = 29.1, sl = 0.747, DG = [37.85, 43.0];
      k.fine(7.75, function () {
        var tri = [[36.3, 2.05, 2], [38.75, 3.2, 3], [42.35, 2.05, 2]].map(function (t, i) { return { u: t[0], y: 14.6, w: t[1], h: 5.95, cols: t[2], rows: i === 1 ? 2 : 4, kind: i === 1 ? "sash" : "fixed", frame: WH, fw: 0.36, deep: 0.36, sill: false, lit: [0.34, 0.4, 0.34][i], blind: i === 1 ? 0 : 0, hue: 0.12 }; });
        k.wall({ u: [C0, C1], y: [0, 22.6], o: fo, m: BR, reveal: WH, cell: 4.7, windows: tri, holes: [{ u: DG[0], y: 0.3, w: DG[1] - DG[0], h: 8.65, deep: 0.7, m: WH }] });
        k.face([C0, 0, 0], [C0, 0, fo], [C0, 22.6, fo], [C0, 22.6, 0], BR); k.face([C1, 0, fo], [C1, 0, 0], [C1, 22.6, 0], [C1, 22.6, fo], BR);
        k.at({ at: [0, 0, fo] }, function () {
          k.wall({ u: [37.4, 43], y: [22.6, 26.95], m: BR, windows: [{ u: C - 2.25, y: 24.6, w: 4.5, h: 2.25, arch: true, kind: "fixed", frame: WH, fw: 0.36, deep: 0.3, sill: false, lit: 0, blind: 0 }] });
          function rake(u) { return ax - Math.abs(u - C) * sl; } k.face([C0, 22.6, 0], [37.4, 22.6, 0], [37.4, rake(37.4), 0], [C0, rake(C0), 0], BR); k.face([43, 22.6, 0], [C1, 22.6, 0], [C1, rake(C1), 0], [43, rake(43), 0], BR); k.face([37.4, 26.95, 0], [43, 26.95, 0], [C, ax, 0], [C, ax, 0], BR);
        });
      });
      k.group(function () { k.fine(8.7, function () {
        [[38.3, 38.8], [41.9, 42.4]].forEach(function (s) { k.box(s[0], s[1], 14.6, 20.55, fo - 0.3, fo + 0.03, WH); }); lintel(35.85, 44.85, 20.55, 1.1, fo, C + 0.15); k.box(36.0, 44.7, 14.25, 14.6, fo - 0.1, fo + 0.16, WH);
        // the doorway: a near black door, a strip of glass on each side, three small panes over them
        var z = fo - 0.68; quad(k, DG[0], DG[1], 0.3, 8.95, z, WH); k.box(38.92, 41.93, 0.3, 7.7, z, z + 0.12, M.paint("#33363d", { rough: 0.3, grime: 0.2 }), { skip: "bottom" }); [[39.2, 40.25], [40.6, 41.65]].forEach(function (d) { [[0.9, 2.6], [3.2, 5.0], [5.5, 7.2]].forEach(function (e) { quad(k, d[0], d[1], e[0], e[1], z + 0.13, M.paint("#17191d", { rough: 0.3 })); quad(k, d[0] + 0.12, d[1] - 0.12, e[0] + 0.14, e[1] - 0.14, z + 0.145, M.paint("#3a3e46", { rough: 0.28 })); }); }); k.ball([41.6, 3.4, z + 0.24], 0.1, M.bronze("#c0a060", { rough: 0.3 }), { n: 5 });
        k.box(37.7, 43.15, 0, 0.32, z, fo + 0.7, CON, { skip: "bottom" });
      }); });
      [[37.98, 0.85], [42.05, 0.85]].forEach(function (q) { k.window({ u: q[0], y: 0.9, w: q[1], h: 6.8, kind: "fixed", rows: 3, frame: WH, fw: 0.1, deep: 0, sill: false, lit: 0.5, blind: 2, hue: 0.12 }, fo - 0.54); }); [[37.98, 0.85], [38.95, 2.95], [42.05, 0.85]].forEach(function (q) { k.window({ u: q[0], y: 7.95, w: q[1], h: 0.85, kind: "fixed", frame: WH, fw: 0.1, deep: 0, sill: false, lit: 0.5, blind: 0, hue: 0.12 }, fo - 0.54); });
      // the hood on two round columns: an entablature and a flat arch over it, hollowed out
      k.fine(6.2, function () {
        k.box(36.05, 44.55, 9.0, 10.75, fo, fo + 1.55, WH, { all: true, skip: "back", cell: 6 }); [[9.0, 0.10, 0.28], [10.0, 0.08, 0.16]].forEach(function (b) { k.box(36.05 - b[1], 44.55 + b[1], b[0], b[0] + b[2], fo, fo + 1.55 + b[1], WH, { skip: "back", cell: 8 }); });
        moulding(k, [[36.05, fo], [36.05, fo + 1.55], [44.55, fo + 1.55], [44.55, fo]], [[0, 10.65], [0.18, 10.75], [0.25, 10.95], [0.62, 11.05], [0.66, 11.4], [0, 11.45]], WH, 7);
        var Q = [], I = [], n = 10; each(n + 1, function (i) { var t = i / n * 2 - 1, y = 11.38 + 2.4 * (1 - t * t * (1 - 0.12 * (1 - t * t))); Q.push([C + 0.1 + t * 4.92, y]); I.push([C + 0.1 + t * 4.02, 11.45 + 1.62 * (1 - t * t)]); });
        for (var i = 0; i < n; i++) { var f1 = fo + 2.2, f2 = fo + 1.45; k.face([Q[i][0], Q[i][1], f1], [Q[i + 1][0], Q[i + 1][1], f1], [Q[i + 1][0], Q[i + 1][1], fo], [Q[i][0], Q[i][1], fo], WD, { cell: 7 }); k.face([I[i][0], I[i][1], f1], [I[i + 1][0], I[i + 1][1], f1], [Q[i + 1][0], Q[i + 1][1], f1], [Q[i][0], Q[i][1], f1], WH, { cell: 7 }); k.face([I[i][0], I[i][1], f2], [I[i + 1][0], I[i + 1][1], f2], [I[i + 1][0], I[i + 1][1], f1], [I[i][0], I[i][1], f1], WD, { cell: 7 }); k.face([I[i][0], 11.4, f2], [I[i + 1][0], 11.4, f2], [I[i + 1][0], I[i + 1][1], f2], [I[i][0], I[i][1], f2], WH, { cell: 7 }); }
      });
      k.group(function () { k.fine(7.4, function () { [36.65, 43.95].forEach(function (u) { k.lathe([[0.72, 0], [0.72, 0.22], [0.64, 0.4], [0.56, 0.5], [0.54, 3], [0.47, 8.3], [0.52, 8.36], [0.52, 8.5], [0.66, 8.72]], u, fo + 0.95, WH, { n: 10 }); k.box(u - 0.7, u + 0.7, 8.72, 9.0, fo + 0.25, fo + 1.65, WH, { skip: "back top" }); k.box(u - 0.45, u + 0.45, 0, 9.0, fo, fo + 0.18, WH, { skip: "top bottom", cell: 8 }); }); }); });
      // two black lanterns
      [34.7, 46.0].forEach(function (u) { k.group(function () { k.fine(9.9, function () { k.box(u - 0.12, u + 0.12, 7.2, 7.8, fo, fo + 0.1, IRON); k.box(u - 0.05, u + 0.05, 7.85, 7.95, fo, fo + 0.5, IRON); k.lathe([[0.02, 8.15], [0.24, 7.85], [0.22, 7.8]], u, fo + 0.5, IRON, { n: 6 }); k.box(u - 0.14, u + 0.14, 7.08, 7.14, fo + 0.36, fo + 0.64, IRON, { all: true }); }); }); var L = M.light("#ffd9a0", 3.4); L.emit = null; k.group(function () { k.lathe([[0.12, 7.14], [0.2, 7.8]], u, fo + 0.5, L, { n: 6, caps: false }); }); k.light(u, 7.5, fo + 0.5, "#ffcf94", 0.3, { r: 0.3 }); k.halo(u, 7.5, fo + 0.8, 1.3, "#ffcf94", 0.24); });

      // ---- the main eave: a white board, a deep soffit, the gutter; then the roof, its ridge 35 ft over the terrace
      var EO = 1.5, EY = 24.2, RO = -16.25, RY = 35.5, S = (RY - EY) / (EO - RO), BE = -34.0; function roof(o) { return EY + S * (o > RO ? EO - o : o - BE); }
      [[11.5, C0], [C1, 68.6]].forEach(function (s, i) { k.fine(6.4, function () { k.box(Math.max(s[0], A), Math.min(s[1], B), 21.95, 23.55, 0, 0.14, WH, { skip: "back", cell: 6 }); k.extrude([[0.1, 23.5], [0.35, 23.5], [0.5, 23.62], [1.2, 23.62], [1.32, 23.45], [EO, 23.55], [EO, EY], [0, EY + 0.8]], "u", s[0], s[1], WH, { cell: 7, open: [6, 7] }); }); });
      var D1 = [23.2, 57.2]; k.fine(6.0, function () {
        k.face([11.45, EY, EO + 0.06], [68.65, EY, EO + 0.06], [68.65, RY, RO], [11.45, RY, RO], ROOF, { cell: 6 }); k.face([68.65, EY, BE], [11.45, EY, BE], [11.45, RY, RO], [68.65, RY, RO], ROOF, { cell: 9 }); k.box(11.45, 68.65, 23.5, EY - 0.02, BE, BE + 0.1, WD, { all: true, cell: 14 }); k.face([11.5, 23.6, BE], [68.6, 23.6, BE], [68.6, 23.6, -32.5], [11.5, 23.6, -32.5], WD, { cell: 14 });
      });
      // the ends of the roof: brick, a chimney standing in it, a small window on each side of that, and a white cornice with blocks climbing the slope
      [0, 1].forEach(function (e) { var L = 32.5, u = e ? B : A; k.at({ at: e ? [B, 0, 0] : [A, 0, -L], turn: e ? 90 : -90 }, function () {
        function x(o) { return e ? -o : L + o; } function y(q) { return roof(e ? -q : q - L); }
        k.fine(5.3, function () { var a = x(-0), b = x(-L), w = [Math.min(x(-14), x(-19.4)), Math.max(x(-14), x(-19.4))], P = [x(-8.4) - (e ? 0 : 2.6), x(-22.4) - (e ? 0 : 2.6)].sort(function (p, q) { return p - q; });
          k.wall({ u: [P[0], P[1] + 2.6], y: [22.0, 26.6], m: BR, reveal: WH, cell: 4.7, windows: P.map(function (p) { return { u: p, y: 23.2, w: 2.6, h: 2.9, cols: 2, rows: 1, frame: WH, fw: 0.26, deep: 0.3, sill: false, lit: 0, blind: 3 }; }) });
          k.face([0, 22, 0], [P[0], 22, 0], [P[0], y(P[0]) - 0.2, 0], [0, y(0) - 0.2, 0], BR); k.face([P[1] + 2.6, 22, 0], [L, 22, 0], [L, y(L) - 0.2, 0], [P[1] + 2.6, y(P[1] + 2.6) - 0.2, 0], BR); var m = x(RO); k.face([P[0], 26.6, 0], [P[1] + 2.6, 26.6, 0], [P[1] + 2.6, y(P[1] + 2.6) - 0.2, 0], [P[0], y(P[0]) - 0.2, 0], BR); k.face([P[0], y(P[0]) - 0.2, 0], [P[1] + 2.6, y(P[1] + 2.6) - 0.2, 0], [m, RY - 0.2, 0], [m, RY - 0.2, 0], BR);
          k.box(w[0], w[1], 22, 38.7, -2.4, 0.5, BR, { all: true, skip: "bottom", cell: 5.3 }); k.box(w[0] - 0.18, w[1] + 0.18, 38.7, 39.5, -2.58, 0.68, BR, { all: true, cell: 6 }); k.box(w[0] - 0.3, w[1] + 0.3, 39.5, 39.7, -2.7, 0.8, ST, { all: true, skip: "bottom", cell: 6 }); var Q = []; each(9, function (i) { var t = i / 8 * 3.14159; Q.push([(w[0] + w[1]) / 2 + Math.cos(t) * 2.3, 39.7 + Math.sin(t) * 1.05]); }); k.extrude(Q, "o", -2.0, 0.15, ST, { cell: 6 }); });
        k.group(function () { k.fine(8.9, function () { var m = x(RO), g = [[x(EO), EY], [m, RY], [x(BE), EY]]; if (!e) g.reverse(); [[g[0], g[1]], [g[1], g[2]]].forEach(function (r, i) { var a = r[0], b = r[1]; k.face([a[0], a[1] - 0.95, 1.05], [b[0], b[1] - 0.95, 1.05], [b[0], b[1] + 0.02, 1.05], [a[0], a[1] + 0.02, 1.05], WH, { cell: 9 }); k.face([a[0], a[1] - 0.95, 0], [b[0], b[1] - 0.95, 0], [b[0], b[1] - 0.95, 1.05], [a[0], a[1] - 0.95, 1.05], WD, { cell: 9 }); k.face([a[0], a[1] - 1.95, 0.08], [b[0], b[1] - 1.95, 0.08], [b[0], b[1] - 0.95, 0.08], [a[0], a[1] - 0.95, 0.08], WH, { cell: 9 }); each(8, function (j) { var t = (j + 0.6) / 8.3, c = mix(a[0], b[0], t), h = mix(a[1], b[1], t) - 0.95; if (h > 22.9 && !(c > x(-19.4) - 0.4 && c < x(-14) + 0.4) && !(c > x(-14) - 0.4 && c < x(-19.4) + 0.4)) k.box(c - 0.24, c + 0.24, h - 0.62, h + 0.1, 0.08, 0.9, WH, { skip: "top", cell: 9 }); }); }); }); });
      }); });

      // ---- the white gable of the middle bay, its cornice returning at both feet
      var GF = 2.0, GU = [30.75, 49.65], GY = 24.15, GP = 31.25;
      k.fine(5.8, function () { k.face([GU[0], GY, 1.0], [GU[0], GY, GF], [C, GP, GF], [C, GP, 1.5 - (GP - EY) / S], ROOF, { cell: 6 }); k.face([GU[1], GY, GF], [GU[1], GY, 1.0], [C, GP, 1.5 - (GP - EY) / S], [C, GP, GF], ROOF, { cell: 6 }); });
      k.fine(7.1, function () { [[GU[0], C], [C, GU[1]]].forEach(function (s, i) {
        var ya = i ? GP : GY, yb = i ? GY : GP, a = s[0], b = s[1]; k.face([a, ya - 0.42, GF + 0.02], [b, yb - 0.42, GF + 0.02], [b, yb + 0.04, GF + 0.02], [a, ya + 0.04, GF + 0.02], WD); k.face([a, ya - 0.95, GF - 0.18], [b, yb - 0.95, GF - 0.18], [b, yb - 0.42, GF - 0.18], [a, ya - 0.42, GF - 0.18], WH); k.face([a, ya - 0.42, GF - 0.18], [b, yb - 0.42, GF - 0.18], [b, yb - 0.42, GF + 0.02], [a, ya - 0.42, GF + 0.02], WD); k.face([a, ya - 0.95, fo], [b, yb - 0.95, fo], [b, yb - 0.95, GF - 0.18], [a, ya - 0.95, GF - 0.18], WD);
        k.face([a + (i ? 0 : 1.2), ya - 2.15 + (i ? 0 : 1.2 * sl), fo + 0.1], [b - (i ? 1.2 : 0), yb - 2.15 + (i ? 1.2 * sl : 0), fo + 0.1], [b - (i ? 1.2 : 0), yb - 0.95 + (i ? 1.2 * sl : 0), fo + 0.1], [a + (i ? 0 : 1.2), ya - 0.95 + (i ? 0 : 1.2 * sl), fo + 0.1], WH); }); });
      k.group(function () { k.fine(9.0, function () { [-4, -3, -2, -1, 0, 1, 2, 3, 4].forEach(function (j) { var c = C + j * 1.88, y = GP - 0.95 - Math.abs(j) * 1.88 * sl; if (!j) y -= 0.1; k.box(c - 0.27, c + 0.27, y - 0.62, y + 0.2, fo + 0.1, GF - 0.32, WH, { skip: "top", cell: 9 }); }); }); });
      k.fine(6.8, function () { [[GU[0], 35.15], [45.25, GU[1]]].forEach(function (s, i) { k.extrude([[fo, 23.2], [fo + 0.3, 23.25], [fo + 0.42, 23.45], [GF - 0.2, 23.55], [GF - 0.12, 23.75], [GF + 0.02, 23.8], [GF + 0.02, 24.2], [fo, 24.75]], "u", s[0], s[1], WH, { cell: 7 }); k.box(i ? 46.7 : C0 - 0.06, i ? C1 + 0.06 : 33.85, 22.4, 23.3, fo - 0.4, fo + 0.16, WH, { cell: 7 }); }); });

      // ---- two white dormers with gables of their own
      D1.forEach(function (c, n) { var f = -2.1, y0 = 26.2, ye = 31.75, yp = 34.75, w = 2.8, v = 3.8, ro = -1.35; function back(y) { return EO - (y - EY) / S; }
        k.fine(5.1 + n * 0.1, function () {
          k.wall({ u: [c - w, c + w], y: [y0, ye], o: f, m: WH, cell: 5, windows: [{ u: c - 1.4, y: 26.65, w: 2.8, h: 4.35, frame: WH, fw: 0.18, deep: 0.3, sill: false, lit: 0, blind: 3 }] }); [[c - w, 1], [c + w, 0]].forEach(function (s) { var a = [s[0], y0 + 0.1, f], b = [s[0], ye, f], d = [s[0], ye, back(ye)], B2 = M.boards("#dedbd0", { h: 0.42, wear: 0.3 }); if (s[1]) k.face(d, a, b, b, B2); else k.face(a, d, b, b, B2); });
          k.face([c - w, ye, f], [c + w, ye, f], [c, yp - 0.55, f], [c, yp - 0.55, f], WH); k.face([c - v, ye, back(ye)], [c - v, ye, ro], [c, yp, ro], [c, yp, back(yp)], ROOF, { cell: 6 }); k.face([c + v, ye, ro], [c + v, ye, back(ye)], [c, yp, back(yp)], [c, yp, ro], ROOF, { cell: 6 });
        });
        k.group(function () { k.fine(8.2, function () {
          [-1, 1].forEach(function (g) { var a = c + g * v, lo = [a, ye], hi = [c, yp], P = g < 0 ? [lo, hi] : [hi, lo]; k.face([P[0][0], P[0][1] - 0.62, ro], [P[1][0], P[1][1] - 0.62, ro], [P[1][0], P[1][1] + 0.05, ro], [P[0][0], P[0][1] + 0.05, ro], WH); k.face([P[0][0], P[0][1] - 0.62, f], [P[1][0], P[1][1] - 0.62, f], [P[1][0], P[1][1] - 0.62, ro], [P[0][0], P[0][1] - 0.62, ro], WD);
            k.box(g < 0 ? c - v : c + 1.75, g < 0 ? c - 1.75 : c + v, ye - 0.62, ye - 0.02, f, ro, WH, { all: true, skip: "back" }); k.box(g < 0 ? c - 2.72 : c + 1.75, g < 0 ? c - 1.75 : c + 2.72, y0 + 0.4, ye - 0.62, f, f + 0.2, WH, { cell: 9 });
            var s = g < 0 ? c - v : c + v; if (g < 0) k.face([s, ye - 0.62, back(ye) + 1], [s, ye - 0.62, ro], [s, ye + 0.03, ro], [s, ye + 0.03, back(ye)], WH); else k.face([s, ye - 0.62, ro], [s, ye - 0.62, back(ye) + 1], [s, ye + 0.03, back(ye)], [s, ye + 0.03, ro], WH); });
          k.box(c - 2.8, c + 2.8, y0 - 0.12, y0 + 0.42, f, f + 0.24, WH);
        }); });
      });

      // ---- the two wings: a broad triple window on each floor, a white cornice, a black railing round the flat roof
      function triple(u, y, h, l, right, bl, hue) { return [[0.3, 2.35, 2], [3.2, 3.6, 4], [7.25, 2.35, 2]].map(function (t, i) { return { u: u + t[0], y: y, w: t[1], h: h, cols: right ? 1 : t[2], rows: right ? 1 : 2, frame: WH, fw: 0.36, deep: 0.36, sill: false, lit: l[i], blind: bl, hue: hue === undefined ? 0.2 : hue }; }); }
      function casing(u, y, h, o) { [[0, 0.32], [2.62, 3.23], [6.77, 7.28], [9.57, 9.9]].forEach(function (c) { k.box(u + c[0], u + c[1], y - 0.02, y + h + 0.02, o - 0.3, o + 0.05, WH, { cell: 9 }); }); k.box(u - 0.1, u + 10, y - 0.42, y, o - 0.1, o + 0.16, WH, { cell: 9 }); }
      var WU = [1.65, 68.45], LW = 1.85, HW1 = 7.05, UW = 14.05, HW2 = 5.9;
      k.fine(7.95, function () {
        k.wall({ u: [0, A], y: [-5.2, 20.05], o: WF, m: BR, reveal: WH, cell: 4.7, windows: triple(WU[0], LW, HW1, [0, 0, 0], 0, 3).concat(triple(WU[0], UW, HW2, [0.42, 0.5, 0.42], 0, 2, 0.12)) });
        k.wall({ u: [B, 80], y: [-5.2, 20.05], o: WF, m: BR, reveal: WH, cell: 4.7, windows: triple(WU[1], LW, HW1, [0.55, 0.6, 0], 1, 3, 0.3).concat(triple(WU[1], UW, HW2, [0, 0, 0], 1, 3)) });
        [[A, 1], [B, 0]].forEach(function (c) { var a = [c[0], -5.2, WF], b = [c[0], -5.2, 0], d = [c[0], 22, 0], e = [c[0], 22, WF]; if (c[1]) k.face(a, b, d, e, BR); else k.face(b, a, e, d, BR); });
      });
      k.group(function () { k.fine(8.3, function () { WU.forEach(function (u) { casing(u, LW, HW1, WF); casing(u, UW, HW2, WF); }); }); });
      shades(k, [[WU[0] + 0.3, 2.35, LW, HW1, 0.92], [WU[0] + 3.2, 3.6, LW, HW1, 0.92], [WU[0] + 7.25, 2.35, LW, HW1, 0.92], [WU[1] + 7.25, 2.35, LW, HW1, 0.5], [WU[1] + 0.3, 2.35, UW, HW2, 0.5], [WU[1] + 3.2, 3.6, UW, HW2, 0.5], [WU[1] + 7.25, 2.35, UW, HW2, 0.5]], WF - 0.36, 0.36, ["#bfc4bd"]);
      var WB = -30.3, CR = [[0.1, 20.0], [0.12, 21.2], [0.35, 21.25], [0.5, 21.45], [1.35, 21.55], [1.5, 21.35], [1.75, 21.5], [1.8, 22.5], [0, 22.7]];
      k.fine(6.1, function () {
        k.group(function () { moulding(k, [[0, WB], [0, WF], [A, WF]], CR, WH, 11); moulding(k, [[B, WF], [80, WF], [80, WB]], CR, WH, 11); });
        [[-1.75, A], [B, 81.75]].forEach(function (s) { k.face([s[0], 22.52, WF + 1.75], [s[1], 22.52, WF + 1.75], [s[1], 22.52, WB], [s[0], 22.52, WB], FLAT, { cell: 7 }); });
      });
      railing(k, [0.5, 22.5, WB + 0.4], [0.5, 22.5, WF - 0.4], 3.5, { to: true }); railing(k, [0.5, 22.5, WF - 0.4], [A - 0.3, 22.5, WF - 0.4], 3.5); railing(k, [B + 0.3, 22.5, WF - 0.4], [79.5, 22.5, WF - 0.4], 3.5); railing(k, [79.5, 22.5, WF - 0.4], [79.5, 22.5, WB + 0.4], 3.5, { from: true }); railing(k, [79.5, 22.5, WB + 0.4], [B + 0.3, 22.5, WB + 0.4], 3.5, { from: true }); railing(k, [A - 0.3, 22.5, WB + 0.4], [0.5, 22.5, WB + 0.4], 3.5, { to: true });
      // white pipes from the gutters down the corners of the middle block
      k.group(function () { k.fine(8.8, function () { [[A - 0.05, -1], [B + 0.05, 1]].forEach(function (d) { var u = d[0] + d[1] * 0.35; k.tube([[u, 23.4, 1.1], [u, 22.7, 0.9], [u, 20.6, WF + 0.5], [u, 19.8, WF + 0.24]], 0.15, WH, { n: 4, caps: false }); k.box(u - 0.15, u + 0.15, -4.2, 19.9, WF, WF + 0.3, WH, { skip: "top bottom back" }); }); }); });

      // ---- the side on Brown Street: garage doors at the level of the drive, two white porches over them
      var GL = DR - F, DW = 6.6;
      house(k, [0, 0, WF], A, WF - WB, function () { k.side("left", function (L) {
        function two(u, w, y, h, q) { return [0, 1].map(function (i) { var o = { u: u + i * (w / 2 + 0.15), y: y, w: w / 2 - 0.15, h: h, frame: WH, fw: 0.3, deep: 0.36, sill: false, lit: 0, blind: 3, hue: 0.2 }; for (var a in q) o[a] = q[a]; return o; }); }
        var w = two(1.7, 7.3, 14.1, 5.8, {}).concat(two(10.7, 7.0, 11.35, 8.4, { kind: "fixed", cols: 3, rows: 5, blind: 0, lit: 0.4, hue: 0.1 }), two(19.9, 7.1, 11.35, 8.4, { kind: "fixed", cols: 3, rows: 5, blind: 0 }), two(2.5, 6.9, 2.2, 6.7, {}), two(12.2, 6.4, 2.2, 6.8, { lit: 0.55, blind: 3, hue: 0.3 }));
        k.fine(7.85, function () { k.wall({ u: [0, L], y: [GL, 20.05], m: BR, reveal: WH, cell: 4.7, windows: w, holes: [{ u: 4.1, y: GL, w: 11, h: 7.6, deep: 0.5, m: WH }, { u: 17.4, y: GL, w: 11, h: 7.6, deep: 0.5, m: WH }, { u: 20.7, y: 0, w: 6.2, h: 9.0, deep: 0.36, m: WH }] }); });
        shades(k, [[1.7, 3.5, 14.1, 5.8, 0.5], [5.35, 3.5, 14.1, 5.8, 0.5], [2.5, 3.3, 2.2, 6.7, 0.5], [6.1, 3.3, 2.2, 6.7, 0.5]], -0.36, 0.3, ["#bfc4bd"]);
        k.group(function () { k.fine(8.5, function () {
          [[1.4, 9.3, 14.1, 5.8], [2.2, 9.7, 2.2, 6.7]].forEach(function (c) { k.box(c[0], c[1], c[2] - 0.35, c[2], -0.1, 0.14, WH); k.box((c[0] + c[1]) / 2 - 0.2, (c[0] + c[1]) / 2 + 0.2, c[2], c[2] + c[3], -0.3, 0.04, WH); }); [[14.2, 11.35, 8.4], [23.45, 11.35, 8.4], [15.4, 2.2, 6.8]].forEach(function (c) { k.box(c[0] - 0.22, c[0] + 0.22, c[1], c[1] + c[2], -0.3, 0.04, WH); });
          // the lower porch's door: small panes over a white panel, a strip of light over it, a side light
          quad(k, 20.7, 26.9, 0, 9, -0.34, WH); [[21.1, 1.9], [23.5, 3.0]].forEach(function (d, i) { quad(k, d[0], d[0] + d[1], 0.4, 7.5, -0.3, M.paint("#cfccc1", { rough: 0.5 })); });
          // the garage doors: four rows of panels, a row of small panes at the top
          [4.1, 17.4].forEach(function (u) { quad(k, u, u + 11, GL, GL + 7.6, -0.46, WH, 7); each(3, function (i) { quad(k, u, u + 11, GL + 1.85 * (i + 1) - 0.04, GL + 1.85 * (i + 1) + 0.04, -0.45, M.paint("#a9a698", { rough: 0.9 })); }); each(8, function (i) { var x = u + 0.55 + i * 1.18 + (i > 3 ? 0.6 : 0); quad(k, x, x + 0.95, GL + 6.0, GL + 6.75, -0.44, GLASS); }); });
        }); });
        k.window({ u: 23.75, y: 2.6, w: 2.5, h: 4.6, kind: "fixed", cols: 3, rows: 3, frame: WH, fw: 0.12, deep: 0, sill: false, lit: 0.5, blind: 0, hue: 0.12 }, -0.16); k.window({ u: 21.35, y: 2.6, w: 1.4, h: 4.6, kind: "fixed", cols: 1, rows: 3, frame: WH, fw: 0.12, deep: 0, sill: false, lit: 0.5, blind: 2, hue: 0.12 }, -0.16); k.window({ u: 21.1, y: 7.85, w: 5.4, h: 0.85, kind: "fixed", cols: 4, frame: WH, fw: 0.1, deep: 0, sill: false, lit: 0.45, blind: 0, hue: 0.12 }, -0.16);
        // a lamp by that door, and one under the porch between the garage doors
        [[19.6, 6.6, 0.12], [16.2, GL + 7.9, 0.11]].forEach(function (q) { k.group(function () { k.fine(9.9, function () { k.box(q[0] - 0.12, q[0] + 0.12, q[1] - 0.3, q[1] + 0.5, 0, 0.12, IRON); k.lathe([[0.02, q[1] + 0.62], [0.24, q[1] + 0.35], [0.2, q[1] + 0.3]], q[0], 0.36, IRON, { n: 6 }); }); }); var L2 = M.light("#ffd9a0", 3); L2.emit = null; k.group(function () { k.lathe([[0.1, q[1] - 0.2], [0.18, q[1] + 0.3]], q[0], 0.36, L2, { n: 6, caps: false }); }); k.light(q[0], q[1], 0.36, "#ffcf94", q[2], { r: 0.3 }); k.halo(q[0], q[1], 0.6, 1.1, "#ffcf94", 0.2); });
      }); });
      k.fine(5.3, function () {
        [[0, 1.05], [11.3, 0.9]].forEach(function (d, i) { var a = -30.1, b = -0.6; k.face([-DW, d[0], b], [0, d[0], b], [0, d[0], a], [-DW, d[0], a], M.boards("#8f897c", { h: 0.46, wear: 0.5 }), { cell: 6 }); k.face([-DW, d[0] - d[1], a], [0, d[0] - d[1], a], [0, d[0] - d[1], b], [-DW, d[0] - d[1], b], WD, { cell: 6 }); moulding(k, [[0, a], [-DW, a], [-DW, b], [0, b]], [[0, d[0] - d[1]], [0.1, d[0] - d[1]], [0.1, d[0] - 0.22], [0.2, d[0] - 0.2], [0.2, d[0] + 0.02], [0, d[0] + 0.02]], WH, 6); });
        [-1.15, -14.5, -29.5].forEach(function (o) { [[GL, -1.05], [0, 10.4]].forEach(function (y) { k.box(-DW + 0.1, -DW + 0.95, y[0], y[1], o - 0.43, o + 0.43, WH, { all: true, skip: "top bottom", cell: 5.3 }); k.box(-DW, -DW + 1.05, y[1] - 0.45, y[1], o - 0.53, o + 0.53, WH, { all: true, skip: "top", cell: 7 }); k.box(-DW, -DW + 1.05, y[0], y[0] + 0.4, o - 0.53, o + 0.53, WH, { all: true, skip: "bottom", cell: 7 }); }); });
      });
      [0, 11.3].forEach(function (y) { railing(k, [-DW + 0.5, y, -29.0], [-DW + 0.5, y, -15.0], 3.3, { post: 20 }); railing(k, [-DW + 0.5, y, -14.0], [-DW + 0.5, y, -1.7], 3.3, { post: 20 }); railing(k, [-DW + 1.0, y, -1.1], [-0.05, y, -1.1], 3.3, { post: 20 }); railing(k, [-0.05, y, -29.7], [-DW + 1.0, y, -29.7], 3.3, { post: 20 }); });
      // a third garage, brick with a flat roof, behind the porches
      k.fine(6.6, function () { k.face([1.6, GL, -42.6], [1.6, GL, WB], [1.6, 0.4, WB], [1.6, 0.4, -42.6], BR); k.face([1.2, 0.4, WB], [27, 0.4, WB], [27, 0.4, -43], [1.2, 0.4, -43], FLAT); k.face([1.2, -0.2, -43], [1.2, -0.2, WB], [1.2, 0.42, WB], [1.2, 0.42, -43], WD); k.face([27, GL, -42.6], [1.6, GL, -42.6], [1.6, 0.4, -42.6], [27, 0.4, -42.6], BR, { cell: 12 }); k.face([1.55, GL, -41.4], [1.55, GL, -31.4], [1.55, GL + 7.6, -31.4], [1.55, GL + 7.6, -41.4], WH); each(8, function (i) { var z = -40.9 + i * 1.15 + (i > 3 ? 0.5 : 0); k.face([1.5, GL + 6, z], [1.5, GL + 6, z + 0.92], [1.5, GL + 6.75, z + 0.92], [1.5, GL + 6.75, z], GLASS); }); });

      // ---- the other side, facing the blue house, and the back
      house(k, [B, 0, WF], 80 - B, WF - WB, function () { k.side("right", function (L) {
        function pair(u, y, h, l, b) { return [0, 1].map(function (i) { return { u: u + i * 3.25, y: y, w: 3.1, h: h, frame: WH, fw: 0.3, deep: 0.36, sill: false, lit: l, blind: b, hue: 0.25 }; }); }
        k.fine(8.05, function () { k.wall({ u: [0, L], y: [-5.2, 20.05], m: BR, reveal: WH, cell: 4.7, windows: pair(4.6, 2.2, 6.6, 0, 3).concat(pair(19.2, 2.2, 6.6, 0.5, 3), pair(4.6, 14.05, 5.9, 0, 0), pair(19.2, 14.05, 5.9, 0, 3)) }); });
        shades(k, [[4.6, 3.1, 2.2, 6.6, 0.5], [7.85, 3.1, 2.2, 6.6, 0.5], [19.2, 3.1, 14.05, 5.9, 0.4], [22.45, 3.1, 14.05, 5.9, 0.6]], -0.36, 0.3, ["#bfc4bd"]); k.group(function () { k.fine(8.5, function () { [4.6, 19.2].forEach(function (u) { [[2.2, 6.6], [14.05, 5.9]].forEach(function (v) { k.box(u - 0.2, u + 6.55, v[0] - 0.35, v[0], -0.1, 0.14, WH); k.box(u + 3.0, u + 3.35, v[0], v[0] + v[1], -0.3, 0.04, WH); }); }); }); });
        each(13, function (i) { k.box(1.2 + i * 2.2, 1.6 + i * 2.2, 21.05, 21.5, 0.12, 1.2, WH, { skip: "top", cell: 12 }); });
      }); });
      k.fine(9, function () {
        [[A, 0.0], [80, B]].forEach(function (s) { k.face([s[0], -9.7, WB], [s[1], -9.7, WB], [s[1], 22.5, WB], [s[0], 22.5, WB], BR, { cell: 16 }); }); k.at({ at: [80, 0, -32.5], turn: 180 }, function () { k.wall({ u: [80 - B, 80 - A], y: [-9.7, 23.6], m: BR, reveal: WH, cell: 14, windows: k.rows(2, [20, 26], [2.5, 14], 3, 5.6, { frame: WH, fw: 0.3, sill: false, lit: 0, blind: 3 }).concat(k.rows(2, [57, 63], [2.5, 14], 3, 5.6, { frame: WH, fw: 0.3, sill: false, lit: 0.4, blind: 2 })) }); });
        k.face([28.4, -9.7, -43], [28.4, -9.7, -32.5], [28.4, 22, -32.5], [28.4, 22, -43], BR, { cell: 14 }); k.face([50.4, -9.7, -32.5], [50.4, -9.7, -43], [50.4, 22, -43], [50.4, 22, -32.5], BR, { cell: 14 }); k.face([50.4, -9.7, -43], [28.4, -9.7, -43], [28.4, 22, -43], [50.4, 22, -43], BR, { cell: 14 }); k.face([50.4, 22, -43], [28.4, 22, -43], [39.4, 30.4, -43], [39.4, 30.4, -43], BR, { cell: 14 });
        k.face([27.2, 21.6, -44], [27.2, 21.6, -30], [39.4, 30.9, -24], [39.4, 30.9, -44], ROOF, { cell: 9 }); k.face([51.6, 21.6, -30], [51.6, 21.6, -44], [39.4, 30.9, -44], [39.4, 30.9, -24], ROOF, { cell: 9 });
      });
    });

    // ---- what grows: two great clipped bushes before the terrace, a mixed border along its wall, an iron fence and white boards toward the yard next door
    var YEW = ["#3b4c25", "#475a2b", "#3f5226", "#526731"]; shrub(k, 11.4, 6.6, -3.9, [5.4, 4.3, 4.4], YEW, 420, { size: 0.62 }); shrub(k, 29.8, 6.8, -4.3, [4.4, 3.8, 3.9], YEW, 320, { size: 0.58 });
    var MIX = [["#4d6130", "#5f7438"], ["#7d8a3c", "#929a4a"], ["#5a3339", "#4a3a30"], ["#3f5529", "#4c6432"]];
    border(k, 47.6, 67.4, Z + TD + 0.1, -5.0, H, [[49.2, -7.1, 2.6, 1.7, 0], [51.6, -6.6, 2.0, 1.5, 3], [53.6, -7.2, 3.0, 1.6, 1], [55.9, -6.5, 1.9, 1.6, 0], [58.2, -7.1, 2.7, 1.7, 3], [60.2, -6.5, 2.2, 1.4, 2], [62.2, -7.0, 2.8, 1.7, 1], [64.4, -6.6, 2.1, 1.5, 0], [66.3, -7.2, 2.5, 1.3, 3]], MIX, 11);
    border(k, 17.4, 25.4, Z + TD + 0.1, -5.6, H, [[18.8, -7.3, 1.9, 1.5, 3], [21.2, -7.0, 1.4, 1.5, 1], [23.8, -7.3, 2.1, 1.6, 0]], MIX, 9); border(k, 68.6, 80, Z - 1.2, Z + 2.4, H, [[70.2, -16.9, 1.9, 1.6, 0], [72.7, -16.6, 1.5, 1.6, 1], [75.2, -17.0, 2.2, 1.7, 3], [78, -16.7, 1.7, 1.6, 0]], MIX, 9);
    var fy = F - 3.4; railing(k, [67.6, fy - 0.2, Z + 3], [79.6, fy - 0.6, Z + 3], 3.4, { post: 4 });
    k.group(function () { k.fine(9.2, function () { var y0 = function (u) { return H(u, Z - 3.2); }, PK = M.paint("#d9d7cd", { rough: 0.75, grime: 0.6 }); each(33, function (i) { var u = 80.6 + i * 0.62, y = y0(u); k.face([u, y - 0.1, Z - 3], [u + 0.44, y - 0.1, Z - 3], [u + 0.44, y + 3.5, Z - 3], [u, y + 3.5, Z - 3], PK, { cell: 12 }); k.face([u, y + 3.5, Z - 3], [u + 0.44, y + 3.5, Z - 3], [u + 0.22, y + 3.75, Z - 3], [u + 0.22, y + 3.75, Z - 3], PK, { cell: 12 }); }); each(4, function (i) { var a = 80.4 + i * 5.1, b = a + 5.1; [0.8, 2.7].forEach(function (h) { k.face([b, y0(b) + h, Z - 3.06], [a, y0(a) + h, Z - 3.06], [a, y0(a) + h + 0.3, Z - 3.06], [b, y0(b) + h + 0.3, Z - 3.06], PK, { cell: 12 }); }); }); }); });
  });

  // ---------- THE PRESCHOOL WING beside the limestone church on Jefferson Street: a windowless box of tan concrete, cast in lifts of four feet against ribbed forms, its top edge folded like a sheet of paper, high at the left, down to a rain spout two thirds along and up again at the right. Behind it the long flat hall with a taller box on its roof; at the left the hall hangs over the way in. A plain dark cross, a red blade of our own and a plain board: no name of the church or the school
  T.model("preschool-wing", { w: 38, h: 36, d: 125, cell: 6 }, function (k) {
    k.plot = [-20, 46, 10, 26];
    var S = 4.093, J0 = 2.16, BK = -125, MO = -16.2, ML = -12.8, MR = 40.6, TOP = 31, SF = 12.14, EO = -25;
    var EDGE = [[0, 31], [1.3, 30.85], [24.4, 22.72], [26.3, 22.72], [36.7, 26.9], [38, 26.9]];
    var TAN = ["#b9ac93", "#b1a48b", "#beb299", "#b5a98f", "#aca087"].map(function (c) { return M.boards(c, { h: 0.235, up: true, wear: 0.4 }); }), SEAM = M.paint("#5d5342", { rough: 1 }), CAP = M.paint("#a9b0a8", { rough: 0.5, grime: 0.3 }), ROOF = M.paint("#bdbbb3", { rough: 0.9, grime: 0.6 }), WET = M.paint("#625f56", { rough: 0.95, grime: 1 }), BRZ = M.paint("#2b2622", { rough: 0.5 }), SMOOTH = M.paint("#aba18c", { rough: 0.92, grime: 0.6 }), WAY = M.paint("#aaa598", { rough: 0.95, grime: 0.5 });
    // Four lengths of concrete as they came out of the forms, painted once and used all over the building: upright ribs three inches apart, their edges broken in places, a dark seam along the foot
    var TW = 7.285, LIFTS = [["#bab09a", 0.12, 3], ["#bbb19b", 0.5, 9], ["#bab09a", 0.05, 17], ["#bcb29c", 0.85, 29]].map(function (q) {
      var c0 = q[0]; k.sign({ plane: function () { return [0, 0, 0]; }, u: 0, y: 0, w: 8.225, h: S, res: 26, color: c0, back: c0, power: 0, halo: 0, draw: function (c, w, h) {
        var r = T.random(q[2]), i, n = 35, d = w / n, x, y, g; c.fillStyle = c0; c.fillRect(0, 0, w, h); for (i = 0; i < 10; i++) { c.fillStyle = i % 2 ? "rgba(222,212,190,.09)" : "rgba(92,84,68,.055)"; c.fillRect((2 + Math.floor(r() * (n - 7))) * d, 0, d * (2 + Math.floor(r() * 5)), h); }
        for (i = 0; i <= n; i++) { x = i * d; c.fillStyle = "rgba(62,55,43," + (0.20 + 0.17 * r()) + ")"; c.fillRect(x - d * 0.15, 0, d * 0.30, h); c.fillStyle = "rgba(236,228,208," + (0.07 + 0.10 * r()) + ")"; c.fillRect(x + d * 0.18, 0, d * 0.24, h); }
        for (i = 0; i < 330 * q[1] + 10; i++) { x = w * (0.5 + (r() - 0.5) * 0.98); y = h * r(); if (q[1] > 0.3 && Math.pow((x / w - 0.5) * 1.9, 2) + Math.pow((y / h - 0.5) * 1.8, 2) > 0.7 + 0.5 * r()) continue; c.fillStyle = r() < 0.66 ? "rgba(198,188,166,.40)" : "rgba(104,95,78,.20)"; c.beginPath(); c.ellipse(x, y, d * (0.16 + 0.34 * r()), d * (0.14 + 0.34 * r()), r() * 3, 0, 6.283); c.fill(); }
        for (i = 0; i < 16; i++) { x = r() * w; y = h * (0.2 + 0.7 * r()); g = c.createLinearGradient(0, 0, 0, y); g.addColorStop(0, "rgba(72,66,54," + (0.06 + 0.15 * r()) + ")"); g.addColorStop(1, "rgba(72,66,54,0)"); c.fillStyle = g; c.fillRect(x, 0, d * (0.4 + 1.4 * r()), y); }
        c.fillStyle = "rgba(56,49,37,.72)"; c.fillRect(0, h - 1.5, w, 1.5); c.fillStyle = "rgba(232,224,204,.22)"; c.fillRect(0, h - 3, w, 1.5);
      } });
      var J = T.sheet.jobs, z = J[J.length - 1].r, W = T.sheet.w, H = T.sheet.h; return { m: { id: 10, c: [1, 1, 1], a: 0, b: 0, d: 0, e: 0, alb: T.hex(c0), emit: null }, at: function (a, b) { return [(z.x + z.w * (2 + 31 * a) / 35) / W, (z.y + z.h - 0.6 - (z.h - 1.2) * b) / H]; } };      // two ribs at each end are never shown: from far off the picture beside it on the sheet would bleed in
    });
    // A wall as it was cast, lift upon lift. top: its upper edge from left to right
    function pour(u0, u1, y0, top, o, c) {
      function at(u) { for (var i = 1; i < top.length; i++) if (u <= top[i][0] + 1e-6) return mix(top[i - 1][1], top[i][1], clamp((u - top[i - 1][0]) / Math.max(1e-6, top[i][0] - top[i - 1][0]), 0, 1)); return top[top.length - 1][1]; }
      var last = -1, hi = Math.max.apply(null, top.map(function (t) { return t[1]; })); for (var n = -1; J0 + n * S < hi; n++) {
        var g = J0 + n * S, a = Math.max(y0, g), b = g + S; if (b <= y0 + 0.01) continue; var from = u0 - k.between(0.5, 7.5), cut = [u0, u1], x; for (x = from + TW; x < u1; x += TW) cut.push(x);
        top.forEach(function (t, i) { if (t[0] > u0 && t[0] < u1) cut.push(t[0]); if (i) [a, b].forEach(function (y) { var p = top[i - 1], e; if ((p[1] - y) * (t[1] - y) < 0) { e = mix(p[0], t[0], (y - p[1]) / (t[1] - p[1])); if (e > u0 && e < u1) cut.push(e); } }); });
        cut.sort(function (x, y) { return x - y; }); var tile = -1, m = null, flip = false; for (var i = 1; i < cut.length; i++) { var l = cut[i - 1], r = cut[i]; if (r - l < 0.02) continue; var q = Math.floor(((l + r) / 2 - from) / TW); if (q !== tile) { tile = q; var j; do j = Math.floor(k.rnd() * 4); while (j === last); last = j; m = LIFTS[j]; flip = k.rnd() < 0.5; }
          var tl = Math.min(b, at(l + 1e-4)), tr = Math.min(b, at(r - 1e-4)); if (tl <= a + 0.02 && tr <= a + 0.02) continue; tl = Math.max(a, tl); tr = Math.max(a, tr); var cc = typeof c === "function" ? c((l + r) / 2) : c > 10 ? 6 : 4.1; k.fine(cc, function () { k.face([l, a, o], [r, a, o], [r, tr, o], [l, tl, o], m.m, { cell: cc, uv: [[l, a], [r, a], [r, tr], [l, tl]].map(function (p) { var e = clamp((p[0] - from) / TW - q, 0, 1); return m.at(flip ? 1 - e : e, clamp((p[1] - g) / S, 0, 1)); }) }); }); }
      }
    }
    function flat(y) { return [[-200, y], [200, y]]; }
    // Metal over the top of a wall. P: its line from left to right, [u, y, o]; in: how deep
    function coping(P, f, d) { k.fine(7.1, function () { for (var i = 1; i < P.length; i++) { var a = P[i - 1], b = P[i]; k.face([a[0], a[1] - 0.42, f], [b[0], b[1] - 0.42, f], [b[0], b[1] + 0.06, f], [a[0], a[1] + 0.06, f], CAP, { cell: 9 }); k.face([a[0], a[1] + 0.06, f], [b[0], b[1] + 0.06, f], [b[0], b[1] + 0.06, f - d], [a[0], a[1] + 0.06, f - d], CAP, { cell: 9 }); k.face([b[0], b[1] - 0.4, f - d], [a[0], a[1] - 0.4, f - d], [a[0], a[1] + 0.06, f - d], [b[0], b[1] + 0.06, f - d], CAP, { cell: 14 }); } }); }

    // ---- the folded front, its two short sides and its roof: two slopes down to one gutter
    pour(0, 38, 0, EDGE, 0, function (u) { return u < 8.4 ? 1.35 : 4; }); k.at({ at: [0, 0, MO], turn: -90 }, function () { pour(0, -MO, 0, flat(TOP), 0, 6); coping([[0, TOP], [-MO + 0.1, TOP]], 0.1, 1.2); }); k.at({ at: [38, 0, 0], turn: 90 }, function () { pour(0, -MO, 0, flat(26.9), 0, 7); coping([[-0.1, 26.9], [-MO, 26.9]], 0.1, 1.2); });
    coping([[-0.1, 31], [1.3, 30.85], [24.4, 22.72]], 0.1, 0.9); coping([[26.3, 22.72], [36.7, 26.9], [38.1, 26.9]], 0.1, 0.9);
    k.fine(6.3, function () { [[1, 30.55, 24.4, 22.3], [24.4, 22.3, 26.3, 22.3], [26.3, 22.3, 37, 26.5]].forEach(function (r) { k.face([r[0], r[1], -0.7], [r[2], r[3], -0.7], [r[2], r[3], MO], [r[0], r[1], MO], ROOF, { cell: 6.3 }); }); });
    // the spout: a trough of concrete black with rain
    k.group(function () { k.fine(8.9, function () { k.box(24.43, 26.32, 21.2, 21.62, 0, 1.55, WET, { cell: 9 }); k.box(24.43, 24.86, 21.62, 22.95, -0.6, 1.6, WET, { cell: 9 }); k.box(25.88, 26.32, 21.62, 22.95, -0.6, 1.6, WET, { cell: 9 }); quad(k, 24.86, 25.88, 21.62, 22.7, 0.02, DARK); }); });

    // ---- the hall behind, one lift higher than the low side of the fold, and the taller box on its roof
    pour(ML, 0, SF, flat(TOP), MO, 6); pour(0, 38, 20.4, flat(TOP), MO, 8); pour(38, MR, 0, flat(TOP), MO, 8); coping([[ML - 0.1, TOP], [24.5, TOP]], MO + 0.1, 1.1);
    k.at({ at: [ML, 0, -53], turn: -90 }, function () { pour(0, 28, 0, flat(TOP), 0, 9); pour(28, 53 + MO, SF, flat(TOP), 0, 9); coping([[0, TOP], [53 + MO + 0.1, TOP]], 0.1, 1.1); });
    k.fine(8.1, function () { k.face([ML, TOP - 0.5, MO], [MR, TOP - 0.5, MO], [MR, TOP - 0.5, -53], [ML, TOP - 0.5, -53], ROOF, { cell: 11 }); k.face([-1.6, TOP - 0.5, -53], [MR, TOP - 0.5, -53], [MR, TOP - 0.5, -82], [-1.6, TOP - 0.5, -82], ROOF, { cell: 14 }); k.face([-25.6, TOP - 0.5, -82], [MR, TOP - 0.5, -82], [MR, TOP - 0.5, BK], [-25.6, TOP - 0.5, BK], ROOF, { cell: 14 }); });
    pour(24.56, MR, TOP - 0.6, flat(35.6), MO + 0.02, 8); coping([[24.46, 35.6], [MR + 0.1, 35.6]], MO + 0.12, 1.0); k.at({ at: [24.56, 0, -27.8], turn: -90 }, function () { pour(0, 11.6, TOP - 0.6, flat(35.6), 0, 8); coping([[0, 35.6], [11.7, 35.6]], 0.1, 1.0); }); k.at({ at: [MR, 0, MO], turn: 90 }, function () { pour(0, 11.6, TOP, flat(35.6), 0.02, 9); coping([[-0.1, 35.6], [11.6, 35.6]], 0.12, 1.0); }); k.at({ at: [MR, 0, -27.8], turn: 180 }, function () { pour(0, MR - 24.56, TOP - 0.6, flat(35.6), 0, 12); coping([[0, 35.6], [MR - 24.56, 35.6]], 0.1, 1.0); });
    k.fine(8.6, function () { k.face([25.3, 34.2, MO - 0.8], [MR - 0.8, 34.2, MO - 0.8], [MR - 0.8, 34.2, -27.2], [25.3, 34.2, -27.2], DARK, { cell: 14 }); });
    // on the roof: air handlers in the taller box and at the back, pipes
    k.group(function () { k.fine(9.7, function () { var GAL = M.paint("#9da09c", { rough: 0.55, grime: 0.5 }); k.box(27, 32, 34.2, 36.4, -25.6, -18.6, GAL, { all: true, skip: "bottom" }); k.box(34, 38.4, 34.2, 36.0, -26, -19.2, GAL, { all: true, skip: "bottom" }); k.box(-7, 7, TOP - 0.5, TOP + 4.4, -114, -101, GAL, { all: true, skip: "bottom", cell: 14 }); quad(k, -6, 6, TOP + 0.4, TOP + 3.6, -100.95, M.metal("#6b6e6c", { rib: 0.4, across: true, rough: 0.7 }), 14); k.box(-3.5, 3, TOP - 0.5, TOP + 1.8, -101, -88, GAL, { all: true, skip: "bottom", cell: 14 }); [[6, -30, 1.4], [13, -42, 1.1], [17.5, -26, 0.9], [29, -48, 1.5], [10, -66, 1.2], [22, -74, 1.0]].forEach(function (v) { k.rod([v[0], TOP - 0.5, v[1]], [v[0], TOP + v[2], v[1]], 0.22, M.paint("#cfcdc4", { rough: 0.6 }), { n: 6, caps: true }); }); }); });

    // ---- the way in, dark under the hanging hall: a glass door in bronze, one small lamp
    k.fine(2.61, function () {
      k.face([-19, 0, EO], [0, 0, EO], [0, SF, EO], [-19, SF, EO], SMOOTH, { cell: 2.2 }); k.face([0, 0, EO], [0, 0, MO], [0, SF, MO], [0, SF, EO], SMOOTH, { cell: 3 }); k.face([ML, SF, EO], [0, SF, EO], [0, SF, MO], [ML, SF, MO], SMOOTH, { cell: 3 }); k.face([-19, SF, EO], [ML, SF, EO], [ML, SF, -53], [-19, SF, -53], WET, { cell: 12 }); k.face([-19, SF - 0.5, EO + 0.1], [ML, SF - 0.5, EO + 0.1], [ML, SF + 0.05, EO + 0.1], [-19, SF + 0.05, EO + 0.1], CAP, { cell: 12 });
    });
    k.group(function () { k.fine(9.4, function () { [6.25, 10.35].forEach(function (y) { quad(k, -19, 0, y - 0.03, y + 0.03, EO + 0.012, SEAM, 30); }); k.box(-9.6, -1.6, 0, 8.4, EO, EO + 0.05, BRZ, { skip: "bottom" }); }); });
    [[-9.3, 2.0, 0.45], [-7.1, 2.55, 0.45], [-4.4, 2.55, 0.45]].forEach(function (d) { k.window({ u: d[0], y: 0.25, w: d[1], h: 6.85, kind: "fixed", frame: BRZ, fw: 0.2, deep: 0, sill: false, lit: d[2], blind: 0, hue: 0.16 }, EO + 0.2); }); k.window({ u: -9.3, y: 7.3, w: 7.45, h: 0.95, kind: "fixed", cols: 3, frame: BRZ, fw: 0.14, deep: 0, sill: false, lit: 0.45, blind: 0, hue: 0.16 }, EO + 0.2);
    k.group(function () { k.fine(10.3, function () { [-4.75, -4.05].forEach(function (u) { k.rod([u, 2.6, EO + 0.42], [u, 4.6, EO + 0.42], 0.045, M.bronze("#8d7a55", { rough: 0.3 }), { n: 4 }); }); k.box(-13.5, -13.1, 8.1, 8.8, EO, EO + 0.4, IRON); }); }); var GLOW = M.light("#ffdca6", 3); GLOW.emit = null; k.group(function () { k.ball([-13.3, 8.42, EO + 0.62], 0.24, GLOW, { n: 7 }); }); k.light(-13.3, 8.42, EO + 0.62, "#ffcf94", 0.10, { r: 0.24 }); k.halo(-13.3, 8.42, EO + 0.7, 1.4, "#ffcf94", 0.2); k.light(-5.2, 11.5, -20.6, "#ffd8a2", 0.13, { r: 0.3, down: true }); k.group(function () { k.fine(10.9, function () { k.lathe([[0.42, SF], [0.42, SF - 0.16], [0.3, SF - 0.2]], -5.2, -20.6, IRON, { n: 8 }); }); });

    // ---- the side along the drive and the back: the same concrete, narrow slots of windows far down the drive
    k.at({ at: [MR, 0, MO], turn: 90 }, function () { var L = -BK + MO; pour(0, L, 0, flat(TOP), 0, 12); coping([[11.5, TOP], [L, TOP]], 0.1, 1.1); [[34, 5.2], [39.5, 5.2], [45, 5.2], [34, 18.4], [39.5, 18.4], [45, 18.4], [68, 18.4], [73.5, 18.4], [79, 18.4]].forEach(function (w, i) { k.group(function () { k.fine(9.6, function () { k.box(w[0] - 0.18, w[0] + 1.88, w[1] - 0.18, w[1] + 6.18, 0, 0.09, BRZ, { skip: "bottom" }); }); }); k.window({ u: w[0], y: w[1], w: 1.7, h: 6, kind: "fixed", rows: 2, frame: BRZ, fw: 0.12, deep: 0, sill: false, lit: i === 4 ? 0.4 : 0, blind: i % 3 === 1 ? 0 : 3, hue: 0.2 }, 0.14); }); k.group(function () { k.fine(9.6, function () { k.box(66, 69.6, 0, 7.4, 0, 0.12, BRZ, { skip: "bottom" }); quad(k, 66.3, 69.3, 0.1, 7.1, 0.14, M.paint("#5b4c3a", { rough: 0.6 })); }); }); });
    k.at({ at: [MR, 0, BK], turn: 180 }, function () { pour(0, MR + 25.6, 0, flat(TOP), 0, 16); [[8, 5], [16, 5], [40, 18], [48, 18]].forEach(function (w) { k.window({ u: w[0], y: w[1], w: 4, h: 4.4, kind: "fixed", cols: 2, frame: BRZ, fw: 0.16, deep: 0, sill: false, lit: 0, blind: 3 }, 0.05); }); });
    k.fine(11.5, function () { k.face([-1.6, 0, -82], [-1.6, 0, -53], [-1.6, TOP, -53], [-1.6, TOP, -82], TAN[1], { cell: 16 }); k.face([-1.6, 0, -53], [ML, 0, -53], [ML, TOP, -53], [-1.6, TOP, -53], TAN[1], { cell: 16 });  k.face([-25.6, 0, BK], [-25.6, 0, -82], [-25.6, TOP, -82], [-25.6, TOP, BK], TAN[1], { cell: 16 }); });

    pour(-25.6, -1.6, 0, flat(TOP), -82, 14);
    // ---- what sixty years of rain have done to the front: worn patches where the ribs are gone, drips under every edge, two black runs under the spout
    k.sign({ cut: true, u: 0, y: 0, w: 38, h: 31, o: 0, lift: 0.028, res: 9, cell: 6, color: "#6a604f", draw: function (c, w, h) {
      var r = T.random(41), s = w / 38, i; function X(u) { return u * s; } function Y(y) { return h - y * s; } c.beginPath(); c.moveTo(0, h); EDGE.forEach(function (e) { c.lineTo(X(e[0]), Y(e[1] - 0.4)); }); c.lineTo(w, h); c.closePath(); c.clip();
      function drip(u, y, l, b, a, col) { var g = c.createLinearGradient(0, Y(y), 0, Y(y - l)); g.addColorStop(0, "rgba(" + col + "," + a + ")"); g.addColorStop(0.35, "rgba(" + col + "," + a * 0.7 + ")"); g.addColorStop(1, "rgba(" + col + ",0)"); c.fillStyle = g; c.fillRect(X(u), Y(y), X(b), X(l)); }
      function edge(u) { for (var q = 1; q < EDGE.length; q++) if (u <= EDGE[q][0]) return mix(EDGE[q - 1][1], EDGE[q][1], (u - EDGE[q - 1][0]) / (EDGE[q][0] - EDGE[q - 1][0])); return 26.9; }
      for (i = 0; i < 130; i++) { var u = r() * 38; drip(u, edge(u) - 0.35, 1.2 + 6.5 * r() * r(), 0.10 + 0.34 * r(), 0.10 + 0.26 * r(), "58,52,42"); } for (i = 0; i < 90; i++) { var n = Math.floor(r() * 7), y1 = J0 + n * S; drip(r() * 38, y1, 0.8 + 2.6 * r(), 0.08 + 0.3 * r(), 0.05 + 0.15 * r(), "70,62,48"); }
      for (i = 0; i < 26; i++) drip(11.8 + 12 * r(), 14.8, 1.4 + 4.6 * r(), 0.1 + 0.3 * r(), 0.12 + 0.2 * r(), "62,70,60");
      [[24.15, 0.75, 21.4, 0.62], [24.3, 0.32, 21.4, 0.5], [24.0, 1.1, 21.2, 0.3], [26.0, 0.62, 15.5, 0.6], [26.1, 0.3, 11, 0.5], [25.9, 1.0, 18, 0.24], [25, 0.9, 19, 0.16]].forEach(function (d) { drip(d[0], 21.4, d[2], d[1], d[3], "34,33,29"); });
      var g = c.createLinearGradient(0, Y(2.6), 0, h); g.addColorStop(0, "rgba(56,54,38,0)"); g.addColorStop(1, "rgba(56,54,38,.42)"); c.fillStyle = g; c.fillRect(0, Y(2.6), w, X(2.6));
    } });

    // ---- a plain cross of dark steel, a red blade beside it, a plain board
    k.group(function () { k.fine(9.2, function () { k.extrude([[6.35, 11.25], [6.75, 11.62], [6.75, 22.52], [6.35, 22.1]], "o", 0.42, 0.86, BRZ, { cell: 12 }); k.extrude([[3.56, 18.86], [9.2, 18.86], [9.56, 19.28], [4.0, 19.28]], "o", 0.5, 0.96, BRZ, { cell: 12 }); [[6.55, 13], [6.55, 21.4]].forEach(function (p) { k.box(p[0] - 0.12, p[0] + 0.12, p[1], p[1] + 0.24, 0, 0.44, BRZ); }); }); k.fine(8.3, function () {
      function bend(L) { var P = [], i, j; for (i = 0; i < L.length - 1; i++) for (j = 0; j < 4; j++) { var t = j / 4, p = [L[Math.max(0, i - 1)], L[i], L[i + 1], L[Math.min(L.length - 1, i + 2)]]; P.push([0, 1].map(function (d) { return 0.5 * (2 * p[1][d] + (p[2][d] - p[0][d]) * t + (2 * p[0][d] - 5 * p[1][d] + 4 * p[2][d] - p[3][d]) * t * t + (3 * p[1][d] - p[0][d] - 3 * p[2][d] + p[3][d]) * t * t * t); })); } P.push(L[L.length - 1]); return P; }
      var A = bend([[5.95, 22.3], [5.45, 20.6], [4.2, 18.9], [3.05, 17.2], [2.6, 15.4], [3.05, 13.8], [4.6, 12.6], [6.1, 11.6]]), B = bend([[6.1, 11.6], [5.75, 13.2], [5.05, 14.7], [4.75, 16.2], [5.3, 17.8], [5.95, 19.6], [5.95, 22.3]]); k.extrude(A.concat(B.slice(1, -1)), "o", 0.24, 0.4, M.paint("#9a5656", { rough: 0.65, grime: 0.35 }), { cell: 12 }); }); });
    k.sign({ u: 11.74, y: 14.78, w: 12, h: 3.59, o: 0.02, thick: 0.12, res: 24, back: "#cfd6da", color: "#3a4046", power: 0, draw: function (c, w, h, F) { var i; c.fillStyle = "#cdd5da"; c.fillRect(0, 0, w, h); var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#7f9fce"); g.addColorStop(1, "#5583bb"); c.fillStyle = g; c.fillRect(h * 0.08, h * 0.07, h * 0.86, h * 0.86); c.strokeStyle = "#3e5f92"; c.lineWidth = h * 0.02; c.strokeRect(h * 0.08, h * 0.07, h * 0.86, h * 0.86); c.beginPath(); for (i = 0; i < 10; i++) { var a = i * 0.62832 - 1.5708, R = h * (i % 2 ? 0.135 : 0.32); c.lineTo(h * 0.51 + Math.cos(a) * R, h * 0.51 + Math.sin(a) * R); } c.closePath(); c.fillStyle = "#d8cc4a"; c.fill(); c.strokeStyle = "#4a4632"; c.stroke(); c.fillStyle = "#383d42"; c.textAlign = "left"; c.font = "500 " + h * 0.32 + "px " + F.plain; c.fillText("Learning Center", h * 1.1, h * 0.33, w - h * 1.25); c.fillText("and Preschool", h * 1.1, h * 0.70, w - h * 1.25); c.textAlign = "center"; } });

    // ---- the lawn, the walk to the door, a long clipped yew hedge and a clump of tall grass at its end
    var GR = M.grass("#4c5e2b", { leaves: 0.12 }), YEW = ["#3a4b22", "#45582a", "#3d5024", "#4d612d"]; k.fine(7.7, function () { k.face([-13.4, 0.16, 10], [46.5, 0.16, 10], [46.5, 0.16, 0], [-13.4, 0.16, 0], GR, { cell: 7 }); k.face([-13.4, 0.16, 0], [0, 0.16, 0], [0, 0.16, MO], [-13.4, 0.16, MO], GR, { cell: 7 }); k.face([38, 0.16, 0], [43, 0.16, 0], [43, 0.16, -60], [38, 0.16, -60], GR, { cell: 12 }); k.face([-19, 0.18, 10], [-13.4, 0.18, 10], [-13.4, 0.18, EO], [-19, 0.18, EO], WAY, { cell: 6 }); k.face([-13.4, 0.18, MO], [0, 0.18, MO], [0, 0.18, EO], [-13.4, 0.18, EO], WAY, { cell: 5 }); });
    k.group(function () { k.fine(9.9, function () { each(8, function (i) { var o = 7.5 - i * 4.4; k.face([-19, 0.2, o + 0.04], [-13.4, 0.2, o + 0.04], [-13.4, 0.2, o - 0.04], [-19, 0.2, o - 0.04], SEAM); }); }); });
    (function () { var u0 = -12.9, u1 = 37.6, n = 17, rows = [], i, PR = [[3.0, 0], [2.75, 2.6], [3.0, 4.4], [3.6, 4.85], [6.2, 4.85], [6.85, 4.35], [7.05, 2.4], [6.8, 0]], m = YEW.slice(1).map(function (h) { return M.leaf(h, { sway: 0.03, vary: 0.22 }); }); function wob(u, y) { return 0.10 * Math.sin(u * 0.9 + y) + 0.08 * Math.sin(u * 2.3 + y * 2); }
      for (i = 0; i <= n; i++) { var u = mix(u0, u1, i / n), e = i === 0 || i === n ? 0.82 : 1; rows.push(PR.map(function (p) { return [u, p[1] * (p[1] > 4 ? 0.985 + 0.02 * Math.sin(u * 0.7) : 1) * (e < 1 ? 0.95 : 1), 5 + (p[0] - 5) * e + wob(u, p[1])]; })); }
      k.group(function () { k.fine(5.3, function () { k.loft(rows, M.grass(YEW[0], { leaves: 0 }), { closed: true, caps: true }); }); k.fine(8.4, function () { for (i = 0; i < 1150; i++) { var q = k.rnd(), u = mix(u0, u1, (i + k.rnd()) / 1150), y, o, N; if (q < 0.55) { y = k.between(0.35, 4.5); o = 7.05 + wob(u, y); N = [0, 0.1, 1]; } else if (q < 0.95) { y = 4.86; o = k.between(3.2, 6.7); N = [0, 1, 0.1]; } else { y = k.between(0.4, 4.6); o = k.between(3.4, 6.6); var L = k.rnd() < 0.5; u = L ? u0 : u1; N = [L ? -1 : 1, 0.1, 0]; } spray(k, [u, y, o], N, k.between(0.26, 0.46), k.pick(m)); } }); }); })();
    (function () { var C = ["#8d9857", "#9ba364", "#7c8a4c", "#a79f68"].map(function (c) { return M.paint(c, { rough: 0.85 }); }); k.group(function () { k.fine(9.1, function () { each(330, function (i) { var a = i * 2.39996 + k.rnd(), t = Math.sqrt((i + 0.5) / 330), u = 41.6 + Math.sin(a) * t * 1.2, o = 5.4 + Math.cos(a) * t * 1.2, l = k.between(3.6, 5.6) * (1 - 0.22 * t), du = Math.sin(a), dz = Math.cos(a), out2 = (0.6 + 2.6 * t) * k.between(0.7, 1.3), w = 0.036, m = C[i % 4], x = [u, 0.1, o], b = [u + du * out2 * 0.45, l * 0.72, o + dz * out2 * 0.45], c = [u + du * out2, l * (0.86 - 0.42 * t), o + dz * out2], px = dz * w + 0.02, pz = -du * w; k.face([x[0] - px, x[1], x[2] - pz], [x[0] + px, x[1], x[2] + pz], [b[0] + px, b[1], b[2] + pz], [b[0] - px, b[1], b[2] - pz], m, { cell: 30 }); k.face([b[0] - px, b[1], b[2] - pz], [b[0] + px, b[1], b[2] + pz], [c[0], c[1], c[2]], [c[0], c[1], c[2]], m, { cell: 30 }); }); }); }); shrub(k, 45, 0, 4.6, [1.5, 1.2, 1.4], ["#3d4f25", "#6f7f3a", "#7f8c45", "#5a6a33"], 40, { size: 0.5 }); shrub(k, 40.2, 0, 1.6, [1.3, 1.5, 1.1], ["#3d4f25", "#5d6d35", "#6d7a40", "#4c5b2c"], 34, { size: 0.5 }); })();
  });
})();
