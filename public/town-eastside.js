// Four houses on East Washington Street, past downtown on the way to Governor Street, that the street survey found missing: the two-part apartment
// house at Dodge Street, the brown brick colonial beside Kappa, the charcoal Queen Anne on the Governor corner and the blind end of the apartment
// block beside Pi Beta Phi. Measured on street photographs, window by window, in feet. Private homes: no numbers, no names on them.
// Each brings its own yard: o = 0 is the back edge of the walk, and the house stands as far behind it as it does in life.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- parts they share
  // A lamp's glass, a curtain with a lit room behind it: it shines when you look at it, and casts no light of its own
  function glow(c, p) { var m = M.light(c, p); m.emit = null; return m; }
  var IRON = M.paint("#141517", { rough: 0.45 }), PIPE = M.metal("#7e8183", { rough: 0.6 });
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  // The house itself: at is its front left corner at the foot of the wall, w and d its walls. Inside, k.side works on the house and not on the whole yard
  function house(k, at, w, d, fn) { var a = k.w, b = k.d; k.w = w; k.d = d; k.at({ at: at }, function () { fn(k); }); k.w = a; k.d = b; }
  function quad(k, u0, u1, y0, y1, o, m, c) { k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m, { cell: c || 60 }); }
  function flat(k, u0, u1, y, o0, o1, m, c) { k.face([u0, y, o1], [u1, y, o1], [u1, y, o0], [u0, y, o0], m, { cell: c || 5 }); }                  // seen from above
  function under(k, u0, u1, y, o0, o1, m, c) { k.face([u0, y, o0], [u1, y, o0], [u1, y, o1], [u0, y, o1], m, { cell: c || 6 }); }                 // seen from below
  // Ground that rolls: f(u, o) is its height. us: the grid's lines from left to right, os: from the street back
  function lawn(k, us, os, f, m) { k.loft(os.map(function (o) { return us.map(function (u) { return [u, f(u, o), o]; }); }), m, { closed: false }); }
  // Bricks standing on end: the brick pattern turned a quarter round
  function soldier(k, u0, u1, y, h, o, m) { k.face([u0, y, o], [u1, y, o], [u1, y + h, o], [u0, y + h, o], m, { uv: [[0, u0], [0, u1], [h, u1], [h, u0]], cell: 30 }); }
  // A moulding of one profile carried along a path, mitred at its corners. P: [u, o] from left to right as you look at the building, prof: [how far out, y] from the wall under it, out and up, back to the wall
  function moulding(k, P, prof, m, c) {
    function n(i) { var a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }
    var at = P.map(function (p, i) { var a = n(Math.max(0, i - 1)), b = n(Math.min(P.length - 2, i)), d = 1 + a[0] * b[0] + a[1] * b[1], x = (a[0] + b[0]) / d, z = (a[1] + b[1]) / d; return function (f) { return [p[0] + x * f[0], f[1], p[1] + z * f[0]]; }; });
    for (var i = 0; i < P.length - 1; i++) for (var j = 0; j < prof.length - 1; j++) k.face(at[i](prof[j]), at[i + 1](prof[j]), at[i + 1](prof[j + 1]), at[i](prof[j + 1]), m, { cell: c || 9 });
  }
  // A board fascia with a metal gutter on it, along the eaves; y: the underside of the eaves, h: up to the gutter's rim
  function gutter(k, P, y, h, fm, gm, c) { moulding(k, P, [[0, y], [0, y + h - 0.42]], fm, c); moulding(k, P, [[0, y + h - 0.42], [0.10, y + h - 0.44], [0.30, y + h - 0.40], [0.40, y + h - 0.16], [0.42, y + h], [0.34, y + h], [0.30, y + h - 0.1], [0, y + h - 0.1]], gm, c); }
  // A downspout: out of the gutter, back to the wall in a bend, down, and a kick at the foot. u: where; o: the wall; out: how far out the gutter hangs
  function spout(k, u, o, out, top, y0, m, w) { w = w || 0.15; k.group(function () { k.fine(9.3, function () { k.tube([[u, top, o + out], [u, top - 0.45, o + out], [u, top - 1.35, o + 0.3], [u, top - 1.9, o + 0.24], [u, mix(top, y0, 0.5), o + 0.24], [u, y0 + 0.7, o + 0.24], [u, y0 + 0.25, o + 0.8]], w, m, { n: 4 }); [0.25, 0.62].forEach(function (t) { var y = mix(top - 1.9, y0 + 0.7, t); k.box(u - w - 0.06, u + w + 0.06, y, y + 0.12, o, o + 0.24 + w, m); }); }); }); }
  // An air conditioner in the lower sash of a window, with the white boards that fill the gap beside it. u, w: the window's opening, y: its foot, o: the wall
  function cooler(k, u, w, y, o, h, m) {
    var c = u + w / 2, a = Math.min(0.92, w / 2 - 0.3); h = h || 1.25; k.group(function () { k.fine(9, function () { k.box(u + 0.2, u + w - 0.2, y, y + h + 0.12, o - 0.5, o - 0.1, M.paint("#dedbd0", { rough: 0.6 })); k.box(c - a, c + a, y, y + h, o - 0.3, o + 0.85, m || M.paint("#cfccc0", { rough: 0.55, grime: 0.5 })); quad(k, c - a + 0.12, c + a - 0.12, y + 0.14, y + h - 0.16, o + 0.87, M.metal("#8b8c89", { rib: 0.13, across: true, rough: 0.7 })); }); });
  }
  // A shade or a curtain let down behind a window with no light in it: covers it from the top down to the share f. o: the wall's face less the depth of the opening
  function shade(k, q, o, f, c, y0) { k.fine(7.9, function () { quad(k, q.u + 0.2, q.u + q.w - 0.2, y0 === undefined ? q.y + q.h * (1 - f) + 0.02 : y0, q.y + q.h - 0.2, o - 0.088, M.paint(c, { rough: 0.95, grime: 0.2 })); }); }
  // Curtains drawn to the sides of a window, in folds. s: the sash {u, y, w, h}, o: the glass's own plane less a hair, a, b: how wide the left and the right one hang, c: two colors, p: how brightly the room shines through them (0: no light behind)
  function drape(k, s, o, a, b, c, p) {
    var A = p ? glow(c[0], p) : M.paint(c[0], { rough: 0.95, grime: 0.2 }), B = p ? glow(c[1], p * 0.72) : M.paint(c[1], { rough: 0.95, grime: 0.3 });
    k.group(function () { k.fine(7.9, function () { [[s.u + 0.17, a], [s.u + s.w - 0.17 - b, b]].forEach(function (d) { if (d[1] < 0.05) return; var n = Math.max(2, Math.round(d[1] / 0.2)); each(n, function (i) { quad(k, d[0] + d[1] * i / n, d[0] + d[1] * (i + 1) / n, s.y + 0.1, s.y + s.h - 0.17, o, i % 2 ? B : A); }); }); }); });
  }
  // A row of sash windows in one wide wooden frame, with one room behind them. q: {u, y, w, h, n, post: width of the posts between, case: width of the frame, bars: upright bars in each upper sash, lit, blind, hue, m, deep}.
  // It gives back the hole for the wall, and where the sashes are
  function bank(k, q, o) {
    var n = q.n || 3, p = q.post === undefined ? 0.78 : q.post, c = q.case === undefined ? 0.32 : q.case, s = (q.w - 2 * c - (n - 1) * p) / n, d = q.deep || 0.32, m = q.m, f = 0.17, y0 = q.y + 0.24, y1 = q.y + q.h - c, out = [];
    k.window({ u: q.u + c, y: y0, w: q.w - 2 * c, h: y1 - y0, deep: d, frame: q.sash || m, fw: f, sill: false, lit: q.lit, blind: q.blind, hue: q.hue === undefined ? 0.2 : q.hue }, o);
    k.group(function () {
      k.fine(6.3, function () { k.box(q.u, q.u + c, q.y, q.y + q.h, o - d + 0.12, o + 0.05, m, { skip: "bottom top" }); k.box(q.u + q.w - c, q.u + q.w, q.y, q.y + q.h, o - d + 0.12, o + 0.05, m, { skip: "bottom top" }); k.box(q.u + c, q.u + q.w - c, y1, y1 + c, o - d + 0.12, o + 0.05, m, { skip: "left right top" }); k.box(q.u - 0.1, q.u + q.w + 0.1, q.y, y0, o - d - 0.1, o + 0.16, m, { skip: "bottom" }); });
      each(n, function (i) {
        var a = q.u + c + i * (s + p); out.push({ u: a, y: y0, w: s, h: y1 - y0 }); if (i) { k.fine(6.6, function () { k.box(a - p - f, a + f, y0 + f, y1 - f, o - d - 0.1, o - d + 0.12, m, { skip: "bottom top" }); }); k.fine(6.3, function () { k.box(a - p, a, y0, y1, o - d + 0.12, o, m, { skip: "bottom top" }); }); }
        if (q.bars) k.fine(8.3, function () { for (var j = 1; j <= q.bars; j++) { var x = mix(a + f, a + s - f, j / (q.bars + 1)); quad(k, x - 0.035, x + 0.035, mix(y0, y1, 0.5) + 0.1, y1 - f, o - d, m); } });
      });
    });
    return { hole: { u: q.u, y: q.y, w: q.w, h: q.h, deep: 0.12 }, sashes: out };
  }
  // Flat boards round a window or a door. q: its opening {u, y, w, h}, c: how wide the boards are, o: the wall's face; q.door: no board at the foot
  function casing(k, q, c, o, m, p) {
    p = p || 0.09; k.group(function () { k.fine(6.1, function () { k.box(q.u - c, q.u, q.y, q.y + q.h, o, o + p, m, { skip: "bottom top" }); k.box(q.u + q.w, q.u + q.w + c, q.y, q.y + q.h, o, o + p, m, { skip: "bottom top" }); k.box(q.u - c - 0.05, q.u + q.w + c + 0.05, q.y + q.h, q.y + q.h + c, o, o + p + 0.03, m); if (!q.door) k.box(q.u - c - 0.08, q.u + q.w + c + 0.08, q.y - 0.16, q.y, o, o + 0.2, m); }); });
  }
  // A row of upright boards between two heights, one every step feet: the railing of a balcony, seen from the front (and from the sides). bw: a board's width
  function slats(k, u0, u1, y0, y1, o, m, step, bw) { var n = Math.round((u1 - u0) / step); k.group(function () { k.fine(6.4, function () { each(n, function (i) { var u = u0 + (i + 0.5) * (u1 - u0) / n; k.box(u - bw / 2, u + bw / 2, y0, y1, o - 0.1, o, m, { skip: "top bottom" }); }); }); }); }
  // The shadow lines of lap siding, drawn as thin strips so that they stay even from far away. W: the windows they stop at
  function laps(k, u0, u1, y0, y1, o, step, m, W) { k.group(function () { k.fine(21, function () { for (var y = y0 + step; y < y1 - 0.1; y += step) { var a = u0; (W || []).concat([{ u: u1, w: 0, y: -99, h: 999 }]).forEach(function (q) { if (y < q.y - 0.02 || y > q.y + q.h) return; if (q.u - a > 0.1) quad(k, a, q.u, y - 0.055, y, o, m, 28); a = q.u + q.w; }); } }); }); }
  // Rough blocks of limestone in a row at the edge of a raised lawn. u0..u1 along the front at o, h: their height, f: the ground's height they stand on
  function edging(k, u0, u1, o, deep, h, m, f) { var u = u0; k.fine(4.2, function () { while (u < u1 - 0.4) { var w = Math.min(k.between(1.7, 3.1), u1 - u), y = f ? f(u) : 0, j = k.between(-0.07, 0.07), t = k.between(-0.06, 0.06); if (u1 - u - w < 1) w = u1 - u; k.box(u + 0.03, u + w - 0.03, y, y + h + t, o - deep + j, o + j, m); u += w; } }); }

  // One spray of leaves at p. n: which way the bush faces there, z: half its size. Sprays know only seventeen ways to face, which saves points of light
  function spray(k, p, n, z, m) {
    var a = k.rnd() * 6.283, l = Math.hypot(n[0], n[2]) || 1e-4, e1 = [n[2] / l, 0, -n[0] / l], e2 = [-n[1] * n[0] / l, l, -n[1] * n[2] / l], c = Math.cos(a), d = Math.sin(a), t1 = k.between(-0.45, 0.45), t2 = k.between(-0.3, 0.6), g8 = n[1] > 0.84 ? 0 : Math.round(Math.atan2(n[0], n[2]) / 0.7854) * 0.7854, u8 = n[1] > 0.84 ? 1 : n[1] > 0.36 ? 0.62 : 0.1, h8 = Math.sqrt(1 - u8 * u8), v = [0, 1, 2].map(function (i) { return (e1[i] * c + e2[i] * d + n[i] * t1) * z; }), w = [0, 1, 2].map(function (i) { return (e2[i] * c - e1[i] * d + n[i] * t2) * z; }), N = [Math.sin(g8) * h8, u8, Math.cos(g8) * h8];
    var q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (g) { return k.vert([p[0] + v[0] * g[0] + w[0] * g[1], p[1] + v[1] * g[0] + w[1] * g[1], p[2] + v[2] * g[0] + w[2] * g[1]], N, m, [g[0] > 0 ? 1 : 0, g[1] > 0 ? 1 : 0]); }); k.tri(q[0], q[1], q[2]); k.tri(q[0], q[2], q[3]);
  }
  // A clipped shrub: a dark rounded body, and all over it short sprays, none at the back where nobody looks. r: half sizes across, up, deep; y: its foot; c: its greens, the first for the body; q.pow: 2 is an egg, more is boxier
  function shrub(k, u, y, o, r, c, n, q) {
    q = q || {}; var R = 5, S = 12, f = u * 1.7 + o, P = [], i, j, m = c.slice(1).map(function (h) { return M.leaf(h, { sway: 0.04, vary: 0.3, kind: q.kind }); }), pw = q.pow || 2.6;
    function at(v, g, k1) { var h = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), pw)), 1 / pw), sn = Math.sin(g), cs = Math.cos(g), e = 1 / Math.pow(Math.pow(Math.abs(sn), pw) + Math.pow(Math.abs(cs), pw), 1 / pw), w = (0.95 + 0.045 * Math.sin(g * 3 + f + v * 4) + 0.035 * Math.sin(g * 5 - f + v * 7)) * k1; return [u + sn * e * r[0] * h * w, y + r[1] * (0.72 + v * (v > 0 ? w : 1)) / 1.72 * 2, o + cs * e * r[2] * h * w]; }
    for (i = 0; i <= R; i++) { var L = []; for (j = 0; j < S; j++) L.push(at([-0.72, -0.35, 0.05, 0.5, 0.84, 0.995][i], j / S * 6.283185, 0.95)); P.push(L); }
    k.group(function () { k.fine(5.1, function () { k.loft(P, M.grass(c[0], { leaves: 0 })); }); k.fine(q.fine || 7.3, function () { for (i = 0; i < n; i++) { var v = 1 - (i + 0.5) / n * 1.66, g = i * 2.39996, h = Math.sqrt(1 - v * v); if (Math.cos(g) * h < -0.35 && v < 0.7) continue; var P0 = at(v * 0.98, g, k.between(0.97, 1.05)); if (P0[1] < (q.low === undefined ? 0.45 : q.low)) continue; spray(k, P0, [Math.sin(g) * h, v, Math.cos(g) * h], (q.size || 0.6) * k.between(0.8, 1.2), m[Math.floor(k.rnd() * m.length)]); } }); });
  }
  // Joints across a concrete walk that runs from the street back: at every place in os a thin dark line
  function joints(k, u0, u1, os, f, m) { k.group(function () { k.fine(11, function () { os.forEach(function (o) { k.face([u0, f(o) + 0.03, o + 0.04], [u1, f(o) + 0.03, o + 0.04], [u1, f(o) + 0.03, o - 0.04], [u0, f(o) + 0.03, o - 0.04], m, { cell: 9 }); }); }); }); }

  // ---------- The brown brick colonial beside Kappa, of the 1920s. A low hipped roof with eaves three feet deep; the middle of the front steps out six feet and carries the same roof
  // with it, and before it stands a white vestibule with an elliptical arch. Dark tapestry brick with a band of standing bricks between the floors; four upright panes over one below.
  T.model("portico-colonial", { w: 49, h: 31, d: 63, cell: 4.6 }, function (k) {
    k.plot = [-10, 59, 0, 24];
    var G = 1.0, W = 42.8, D = 27, C = 21.8, B0 = 13.7, B1 = 29.9, BO = 6, SO = 19.42, EY = 20.3, S = 0.548, F = 2.05;      // the lawn; walls; the middle of the front; the bay and how far it steps out; soffit, gutter's rim, slope of the roof; the floor
    var BR = M.brick("#775746", { mortar: 0.36, vary: 0.8 }), BS = M.brick("#6c4d3e", { mortar: 0.32, vary: 0.8 }), SILL = M.brick("#6a483a", { h: 0.62, long: 0.222, mortar: 0.3 }), WH = M.paint("#e8e6dd", { rough: 0.5, grime: 0.22 }), WD = M.paint("#d5d3ca", { rough: 0.55, grime: 0.35 }), SOF = M.paint("#d8d1bb", { rough: 0.75, grime: 0.35 }), GUT = M.paint("#d3d5cf", { rough: 0.4, grime: 0.3 }), RF = M.shingle("#7f6e62", { h: 0.45, vary: 0.5 }), SP = M.paint("#5c332d", { rough: 0.55, grime: 0.4 }), CON = M.paint("#aba18c", { rough: 0.95, grime: 0.6 }), WALK = M.paint("#b9ae99", { rough: 0.95, grime: 0.45 }), RED = M.brick("#7a392b", { mortar: 0.3, vary: 0.5 }), SEAM = M.paint("#5a5346", { rough: 1 }), DARK = M.paint("#14110f", { rough: 0.9 }), CURT = "#d9d8cd", LACE = ["#f0d3a0", "#e6bf86"], LINEN = ["#c9c6ba", "#a9a79c"];
    function g(u, o) { return 0.04 + (G - 0.04) * ease(-0.3, -17, o) * ease(0, 2.6, u) * ease(49, 46.4, u); }

    k.group(function () {
      // ---- the yard: a level lawn with a straight walk up the middle
      var os = [0, -5, -10, -15, -19.4, -26, -32, -43, -55, -63], GR = M.grass("#55662f", { leaves: 0.1 });
      lawn(k, [0, 1.3, 2.7, 8, 14, 18.6, 22.9], os.slice(0, 5), g, GR); lawn(k, [26.9, 31.5, 37, 42, 46.3, 47.7, 49], os.slice(0, 5), g, GR); lawn(k, [0, 1.3, 2.7, 3.2], os.slice(4), g, GR); lawn(k, [45.8, 46.3, 47.7, 49], os.slice(4), g, GR); lawn(k, [3.2, 10, 16.9], os.slice(4, 7), g, GR); lawn(k, [16.9, 24.9, 33], [-19.4, -26], g, GR); lawn(k, [33, 39, 45.8], os.slice(4, 7), g, GR); lawn(k, [3.2, 14, 24, 35, 45.8], [-59, -63], g, GR);
      k.fine(4.1, function () { var w = [0, -5, -10, -15, -19.8]; lawn(k, [22.9, 24.9, 26.9], w, function (u, o) { return g(24, o) + 0.035; }, WALK); }); joints(k, 22.9, 26.9, [-4.1, -8.2, -12.3, -16.4], function (o) { return g(24, o) + 0.02; }, SEAM);
      // bare earth under the yews and along the walls
      k.fine(5.7, function () { var MU = M.paint("#3a2d20", { rough: 1, grime: 0.6 }); flat(k, 3.0, 17.4, G + 0.05, -32, -23.2, MU); flat(k, 32.6, 40.4, G + 0.05, -32, -24.2, MU); });

      house(k, [3.1, G, -32], W, D, function () {
        var UL = { u: 5.1, y: 14.6, w: 4.0, h: 4.78 }, UR = { u: 34.5, y: 14.6, w: 4.0, h: 4.78 }, one = { frame: WH, fw: 0.24, deep: 0.34, sill: SILL }, L1, L2, L3;
        function win(q, m) { var o = {}, a; for (a in one) o[a] = one[a]; for (a in q) o[a] = q[a]; for (a in m) o[a] = m[a]; return o; }
        // ---- the front: two walls and the bay between them
        L1 = bank(k, { u: 2.15, y: 4.2, w: 9.7, h: 5.55, bars: 3, m: WH, lit: 0.85, blind: 0, hue: 0.62 }, 0); L2 = bank(k, { u: 31.95, y: 4.2, w: 9.7, h: 5.55, bars: 3, m: WH, lit: 0, blind: 2 }, 0);
        k.wall({ u: [0, B0], y: [0, SO], m: BR, windows: [win(UL, { lit: 0, blind: 3 })], holes: [L1.hole] }); k.wall({ u: [B1, W], y: [0, SO], m: BR, windows: [win(UR, { lit: 0.42, blind: 1, hue: 0.78 })], holes: [L2.hole] });
        shade(k, UL, -0.34, 0.5, "#c9ccbf"); L1.sashes.forEach(function (s, i) { drape(k, s, -0.415, [0.95, 0.42, 0.42][i], [0.42, 0.42, 0.95][i], LACE, 0.32); }); L2.sashes.forEach(function (s, i) { drape(k, s, -0.415, [1.1, 0.5, 0.45][i], [0.45, 0.5, 1.1][i], LINEN, 0); });
        var MID = bank(k, { u: 18.6, y: 14.6, w: 6.3, h: 4.78, n: 2, post: 0.66, case: 0.3, m: WH, lit: 0.3, blind: 1, hue: 0.5 }, BO);
        k.wall({ u: [B0, B1], y: [0, SO], o: BO, m: BR, holes: [MID.hole] });
        k.face([B0, 0, 0], [B0, 0, BO], [B0, SO, BO], [B0, SO, 0], BR); k.face([B1, 0, BO], [B1, 0, 0], [B1, SO, 0], [B1, SO, BO], BR);
        // ---- standing bricks: a band between the floors, and one over each window below
        function belt(u0, u1, o) { k.fine(6.7, function () { soldier(k, u0, u1, 12.15, 0.72, o + 0.02, BS); k.box(u0, u1, 12.87, 13.09, o, o + 0.07, BS, { skip: "left right" }); k.box(u0, u1, 11.93, 12.15, o, o + 0.07, BS, { skip: "left right" }); }); }
        belt(0, B0, 0); belt(B1, W, 0); belt(B0, B1, BO); k.fine(6.8, function () { soldier(k, 1.7, 12.3, 9.76, 0.72, 0.02, BS); soldier(k, 31.5, 42.1, 9.76, 0.72, 0.02, BS); k.box(18.2, 25.3, 14.1, 14.6, BO - 0.1, BO + 0.2, SILL); });
        k.fine(6.9, function () { [[0, B0, 0], [B0, B1, BO], [B1, W, 0]].forEach(function (b) { k.box(b[0], b[1], 0, 0.75, b[2], b[2] + 0.12, CON, { skip: "bottom left right" }); }); });

        // ---- the left side, which the street looks at: a triple window, the side door, a kitchen window, two bedrooms with coolers in their windows
        k.side("left", function (L) {
          var t = bank(k, { u: 16.5, y: 4.3, w: 9.8, h: 5.4, bars: 3, m: WH, lit: 0.8, blind: 0, hue: 0.62 }, 0), a = win({ u: 4.5, y: 14.45, w: 3.05, h: 4.93 }, { lit: 0, blind: 0 }), b = win({ u: 19.3, y: 14.45, w: 3.05, h: 4.93 }, { lit: 0.5, blind: 1, hue: 0.12 }), c = win({ u: 3.7, y: 4.0, w: 2.9, h: 5.1 }, { lit: 0, blind: 1 });
          k.wall({ u: [0, L], y: [0, SO], m: BR, windows: [a, b, c], holes: [t.hole, { u: 12.0, y: 0.1, w: 3.2, h: 6.85, deep: 0.35, m: WH }] }); shade(k, a, -0.34, 0.45, "#a8aa9d"); shade(k, c, -0.34, 0.42, CURT); t.sashes.forEach(function (s, i) { drape(k, s, -0.415, [0.95, 0.42, 0.42][i], [0.42, 0.42, 0.95][i], LACE, 0.32); });
          cooler(k, a.u, a.w, a.y + 0.24, 0); cooler(k, b.u, b.w, b.y + 0.24, 0);
          k.fine(6.7, function () { soldier(k, 0, L, 12.15, 0.72, 0.02, BS); k.box(0, L, 12.87, 13.09, 0, 0.07, BS, { skip: "left right" }); k.box(0, L, 11.93, 12.15, 0, 0.07, BS, { skip: "left right" }); soldier(k, 16.1, 26.7, 9.71, 0.72, 0.02, BS); soldier(k, 11.7, 15.5, 6.96, 0.72, 0.02, BS); soldier(k, 3.4, 6.9, 9.12, 0.72, 0.02, BS); });
          // the side door: a storm door of two panes in a wide white frame, a step, a lamp over it
          k.fine(6.2, function () { k.box(12.0, 12.38, 0.1, 6.95, -0.35, 0.05, WH); k.box(14.82, 15.2, 0.1, 6.95, -0.35, 0.05, WH); k.box(12.38, 14.82, 6.55, 6.95, -0.35, 0.05, WH); k.box(12.38, 14.82, 0.1, 6.55, -0.4, -0.18, WH); k.box(11.7, 15.5, 0, 0.42, 0, 2.6, CON); k.box(L - 27, L - 15.3, 0, 0.75, 0, 0.12, CON, { skip: "bottom left right" }); k.box(L - 11.6, L, 0, 0.75, 0, 0.12, CON, { skip: "bottom left right" }); });
          k.fine(7.7, function () { quad(k, 12.75, 14.45, 1.75, 3.75, -0.165, M.paint("#1c2324", { rough: 0.1 })); quad(k, 12.75, 14.45, 3.95, 6.1, -0.165, M.paint("#1c2324", { rough: 0.1 })); k.ball([12.62, 3.3, -0.12], 0.09, M.bronze("#a8a49a", { rough: 0.3 }), { n: 6 }); k.box(13.9, 14.3, 7.95, 8.25, 0, 0.35, WD); });
        });
        // ---- the right side and the back
        k.side("right", function (L) { var a = win({ u: 5, y: 14.45, w: 3.05, h: 4.93 }, { lit: 0, blind: 1 }), b = win({ u: 19, y: 14.45, w: 3.05, h: 4.93 }, { lit: 0, blind: 3 }), t = bank(k, { u: 3.2, y: 4.3, w: 6.6, h: 5.4, n: 2, bars: 3, m: WH, lit: 0, blind: 2 }, 0); k.wall({ u: [0, L], y: [0, SO], m: BR, windows: [a, b, win({ u: 18.6, y: 4.6, w: 2.9, h: 4.6 }, { lit: 0, blind: 1 })], holes: [t.hole] }); soldier(k, 0, L, 12.15, 0.72, 0.02, BS); });
        k.side("back", function (w) { k.wall({ u: [0, w], y: [0, SO], m: BR, windows: [win({ u: 6, y: 14.45, w: 3, h: 4.9 }, { lit: 0, blind: 1 }), win({ u: 33, y: 14.45, w: 3, h: 4.9 }, { lit: 0, blind: 1 }), win({ u: 8, y: 4.6, w: 3, h: 4.6 }, { lit: 0, blind: 1 })] }); });

        // ---- the roof. e: the line of the eaves; the bay's own hip runs back into the main slope
        var E = 3.0, a = -E, b = W + E, f = E, bk = -D - E, R0 = 12.4, R1 = 31.7, Ro = (f + bk) / 2, RY = EY - 0.06 + S * (f - Ro), a2 = B0 - E, b2 = B1 + E, f2 = BO + E, hw = (b2 - a2) / 2, Ay = EY - 0.06 + S * hw, Ey = EY - 0.06;
        k.fine(5.3, function () {
          k.face([a, Ey, f], [a2, Ey, f], [C, Ay, f - hw], [R0, RY, Ro], RF); k.face([R0, RY, Ro], [C, Ay, f - hw], [C, RY, Ro], [C, RY, Ro], RF); k.face([b2, Ey, f], [b, Ey, f], [R1, RY, Ro], [C, Ay, f - hw], RF); k.face([C, Ay, f - hw], [R1, RY, Ro], [C, RY, Ro], [C, RY, Ro], RF);
          k.face([a2, Ey, f], [a2, Ey, f2], [C, Ay, f2 - hw], [C, Ay, f - hw], RF); k.face([a2, Ey, f2], [b2, Ey, f2], [C, Ay, f2 - hw], [C, Ay, f2 - hw], RF); k.face([b2, Ey, f2], [b2, Ey, f], [C, Ay, f - hw], [C, Ay, f2 - hw], RF);
          k.face([a, Ey, bk], [a, Ey, f], [R0, RY, Ro], [R0, RY, Ro], RF); k.face([b, Ey, f], [b, Ey, bk], [R1, RY, Ro], [R1, RY, Ro], RF); k.face([b, Ey, bk], [a, Ey, bk], [R0, RY, Ro], [R1, RY, Ro], RF);
        });
        // caps along the ridge and the hips, a dark line of metal down the two valleys
        var CAP = M.shingle("#6f5b50", { h: 0.42, vary: 0.4 }); k.fine(9.1, function () { [[[R0, RY, Ro], [R1, RY, Ro]], [[a, Ey, f], [R0, RY, Ro]], [[b, Ey, f], [R1, RY, Ro]], [[a, Ey, bk], [R0, RY, Ro]], [[a2, Ey, f2], [C, Ay, f2 - hw]], [[b2, Ey, f2], [C, Ay, f2 - hw]], [[C, Ay, f2 - hw], [C, Ay, f - hw]]].forEach(function (e) { k.rod([e[0][0], e[0][1] + 0.02, e[0][2]], [e[1][0], e[1][1] + 0.02, e[1][2]], 0.13, CAP, { n: 4, long: 9 }); }); [[a2, f], [b2, f]].forEach(function (v) { k.rod([v[0], Ey + 0.02, v[1]], [C, Ay + 0.02, f - hw], 0.07, M.paint("#4d4038", { rough: 0.8 }), { n: 3, long: 9 }); }); });
        // the eaves from below, and the gutter all round
        k.fine(5.9, function () { under(k, a, 0, SO, bk, f, SOF); under(k, W, b, SO, bk, f, SOF); under(k, 0, a2, SO, 0, f, SOF); under(k, b2, W, SO, 0, f, SOF); under(k, a2, B0, SO, 0, f2, SOF); under(k, B1, b2, SO, 0, f2, SOF); under(k, B0, B1, SO, BO, f2, SOF); under(k, 0, W, SO, bk, -D, SOF); });
        k.fine(6.1, function () { gutter(k, [[a + 0.4, bk], [a + 0.4, f - 0.4], [a2 + 0.4, f - 0.4], [a2 + 0.4, f2 - 0.4], [b2 - 0.4, f2 - 0.4], [b2 - 0.4, f - 0.4], [b - 0.4, f - 0.4], [b - 0.4, bk]], SO, EY - SO, WD, GUT, 8); });
        spout(k, 1.15, 0, 2.5, SO + 0.3, 0, SP, 0.17); spout(k, W - 1.1, 0, 2.5, SO + 0.3, 0, SP, 0.17);

        // ---- the chimney on the left slope, and a vent pipe
        k.fine(4.4, function () { var CB = M.brick("#6a4a3e", { mortar: 0.3, vary: 0.6 }); k.box(12.8, 15.1, 24.2, 31.1, -8.7, -5.7, CB, { all: true, skip: "bottom" }); k.box(12.68, 15.22, 31.1, 31.45, -8.82, -5.58, CB, { all: true }); k.box(12.8, 15.1, 31.45, 31.62, -8.7, -5.7, CON, { all: true }); });
        k.fine(8.7, function () { k.box(13.4, 14.5, 31.62, 32.15, -7.9, -6.5, M.paint("#8d5a45", { rough: 0.9 }), { all: true }); k.box(12.7, 15.2, 25.0, 25.35, -6.0, -5.6, PIPE); k.rod([19.4, 23.4, -2.2], [19.4, 25.3, -2.2], 0.16, M.paint("#1b1a19", { rough: 0.8 }), { n: 6, caps: true }); });

        // ---- the white vestibule: two square posts before two half posts, an elliptical arch, a deep cornice and a paneled board above it
        var P0 = C - 4.62, P1 = C + 4.62, FO = BO + 3.4, AW = 2.98, SP0 = 9.45, AR = 1.55, TP = 11.25, i, n = 16, A = [];
        for (i = 0; i <= n; i++) { var t = Math.PI * (1 - i / n); A.push([C + AW * Math.cos(t), SP0 + AR * Math.sin(t)]); }
        k.fine(3.1, function () {
          [[P0, C - AW], [C + AW, P1]].forEach(function (p) { quad(k, p[0], p[1], F, SP0, FO, WH, 3.1); quad(k, p[0], p[1], SP0, TP, FO, WH, 3.1); });
          each(n, function (i) { var a = A[i], b = A[i + 1]; k.face([a[0], a[1], FO], [b[0], b[1], FO], [b[0], TP, FO], [a[0], TP, FO], WH, { cell: 9 }); k.face([a[0], a[1], FO - 1.35], [b[0], b[1], FO - 1.35], [b[0], b[1], FO], [a[0], a[1], FO], WD, { cell: 9 }); });
          k.face([C - AW, F, FO], [C - AW, F, FO - 1.35], [C - AW, SP0, FO - 1.35], [C - AW, SP0, FO], WD); k.face([C + AW, F, FO - 1.35], [C + AW, F, FO], [C + AW, SP0, FO], [C + AW, SP0, FO - 1.35], WD);
          k.face([P0, F, FO - 1.35], [P0, F, FO], [P0, SP0, FO], [P0, SP0, FO - 1.35], WH); k.face([P1, F, FO], [P1, F, FO - 1.35], [P1, SP0, FO - 1.35], [P1, SP0, FO], WH);
          k.box(P0, C - AW, F, SP0, BO, BO + 0.72, WH); k.box(C + AW, P1, F, SP0, BO, BO + 0.72, WH);
          k.box(P0, P0 + 1.3, SP0, TP, BO, FO - 0.01, WH, { skip: "front top" }); k.box(P1 - 1.3, P1, SP0, TP, BO, FO - 0.01, WH, { skip: "front top" });
          under(k, P0 + 1.3, P1 - 1.3, TP - 0.05, BO, FO - 1.35, WH); k.face([C + AW, SP0, FO - 1.36], [C - AW, SP0, FO - 1.36], [C - AW, TP, FO - 1.36], [C + AW, TP, FO - 1.36], WD);
        });
        k.fine(7.1, function () {
          // caps and feet of the posts, a sunk panel on each, and a band round the arch
          [[P0, C - AW], [C + AW, P1]].forEach(function (p) { [[BO, BO + 0.72], [FO - 1.35, FO]].forEach(function (z) { k.box(p[0] - 0.13, p[1] + 0.13, SP0 - 0.34, SP0 - 0.02, z[0], z[1] + 0.13, WH, { all: true }); k.box(p[0] - 0.08, p[1] + 0.08, SP0 - 0.62, SP0 - 0.52, z[0], z[1] + 0.08, WH); k.box(p[0] - 0.16, p[1] + 0.16, F, F + 0.22, z[0], z[1] + 0.16, WH); k.box(p[0] - 0.09, p[1] + 0.09, F + 0.22, F + 0.42, z[0], z[1] + 0.09, WH); }); var a = p[0] + 0.32, b = p[1] - 0.32; [a, b].forEach(function (x) { k.box(x - 0.04, x + 0.04, F + 0.75, SP0 - 0.9, FO, FO + 0.05, WH); }); k.box(a, b, F + 0.7, F + 0.78, FO, FO + 0.05, WH); k.box(a, b, SP0 - 0.94, SP0 - 0.86, FO, FO + 0.05, WH); });
          each(n, function (i) { var a = A[i], b = A[i + 1]; function out(p, d) { var x = (p[0] - C) / AW, y = (p[1] - SP0) / AR; return [p[0] + x * d, p[1] + y * d]; } var c = out(a, 0.3), d = out(b, 0.3); k.face([a[0], a[1], FO + 0.07], [b[0], b[1], FO + 0.07], [d[0], d[1], FO + 0.07], [c[0], c[1], FO + 0.07], WH, { cell: 9 }); k.face([c[0], c[1], FO + 0.07], [d[0], d[1], FO + 0.07], [d[0], d[1], FO], [c[0], c[1], FO], WH, { cell: 9 }); });
        });
        var PP = [[P0, BO], [P0, FO], [P1, FO], [P1, BO]];
        k.fine(6.5, function () { moulding(k, PP, [[0, TP - 0.02], [0.10, TP + 0.02], [0.14, TP + 0.2], [0.42, TP + 0.34], [0.50, TP + 0.40], [0.50, TP + 0.54], [0, TP + 0.6]], WH); moulding(k, PP, [[-0.06, TP + 0.58], [-0.06, 13.12]], WH); moulding(k, PP, [[-0.06, 13.1], [0.16, 13.2], [0.20, 13.38], [-0.3, 13.42]], WH); flat(k, P0 + 0.25, P1 - 0.25, 13.36, BO, FO - 0.25, M.paint("#99968c", { rough: 0.9, grime: 0.6 })); });
        k.fine(7.2, function () { var a = P0 + 0.55, b = P1 - 0.55; k.box(a, b, 12.18, 12.24, FO - 0.06, FO - 0.02, WD); k.box(a, b, 12.82, 12.88, FO - 0.06, FO - 0.02, WD); [a, P0 + 2.1, P1 - 2.1, b].forEach(function (x) { k.box(x - 0.03, x + 0.03, 12.18, 12.88, FO - 0.06, FO - 0.02, WD); }); });
        // ---- the door behind it, between two strips of glass, under a fan of small panes
        var DO = BO + 0.06; k.fine(3.3, function () { quad(k, P0 + 1.3, P1 - 1.3, F, TP, DO, WH, 3.3); }); k.fine(7.3, function () {
          [[C - 1.62, C - 1.34], [C + 1.34, C + 1.62], [C - 2.75, C - 2.5], [C + 2.5, C + 2.75]].forEach(function (x) { k.box(x[0], x[1], F, 8.95, DO, DO + 0.16, WH); }); k.box(C - 2.8, C + 2.8, 8.92, 9.42, DO, DO + 0.24, WH); k.box(C - 1.34, C + 1.34, F + 0.06, 8.92, DO, DO + 0.10, WD);
          [-1, 1].forEach(function (s) { k.box(C + s * 2.06 - 0.4, C + s * 2.06 + 0.4, F + 0.3, F + 1.75, DO, DO + 0.05, WD); });
          k.box(C - 1.0, C + 1.0, F + 0.4, F + 1.7, DO + 0.10, DO + 0.14, WH); k.box(C - 1.02, C + 1.02, 5.76, 5.92, DO + 0.1, DO + 0.15, WH); k.ball([C + 1.13, 5.2, DO + 0.2], 0.1, M.bronze("#8f8a80", { rough: 0.3 }), { n: 6 });
        });
        var HALL = k.window; k.group(function () { k.fine(8.1, function () {
          HALL({ u: C - 1.0, y: 4.05, w: 2.0, h: 4.5, kind: "fixed", frame: WH, fw: 0.05, sill: false, deep: 0, lit: 0.55, blind: 0, hue: 0.18 }, DO + 0.22); [-1, 1].forEach(function (s) { HALL({ u: C + s * 2.06 - 0.34, y: 4.05, w: 0.68, h: 4.6, kind: "fixed", frame: WH, fw: 0.05, sill: false, deep: 0, lit: 0.5, blind: 2, hue: 0.18 }, DO + 0.15); });
        }); });
        k.fine(7.9, function () { var n = 10, G2 = M.paint("#23292a", { rough: 0.15 }), a = 2.42, b = 1.2, y = 9.5; each(n, function (i) { var p = Math.PI * (1 - i / n), q = Math.PI * (1 - (i + 1) / n); k.face([C, y, DO + 0.04], [C, y, DO + 0.04], [C + a * Math.cos(q), y + b * Math.sin(q), DO + 0.04], [C + a * Math.cos(p), y + b * Math.sin(p), DO + 0.04], G2, { cell: 9 }); }); [0.17, 0.34, 0.5, 0.66, 0.83].forEach(function (t) { var g = Math.PI * t; k.rod([C + 0.5 * Math.cos(g), y + 0.25 * Math.sin(g), DO + 0.07], [C + a * Math.cos(g), y + b * Math.sin(g), DO + 0.07], 0.035, WH, { n: 3 }); }); each(8, function (i) { var p = Math.PI * i / 8, q = Math.PI * (i + 1) / 8; k.rod([C + a * Math.cos(p), y + b * Math.sin(p), DO + 0.07], [C + a * Math.cos(q), y + b * Math.sin(q), DO + 0.07], 0.06, WH, { n: 4 }); k.rod([C + 0.55 * Math.cos(p), y + 0.28 * Math.sin(p), DO + 0.07], [C + 0.55 * Math.cos(q), y + 0.28 * Math.sin(q), DO + 0.07], 0.035, WH, { n: 3 }); }); });
        // ---- the brick landing, two wider steps of concrete, the letter box on the right hand post
        k.fine(4.3, function () { k.box(C - 4.85, C + 4.85, 1.38, F, BO, FO + 0.55, RED, { skip: "bottom top" }); flat(k, C - 4.85, C + 4.85, F, BO, FO + 0.55, M.paint("#8a5442", { rough: 0.9, grime: 0.6 })); k.box(C - 5.4, C + 5.4, 0.7, 1.38, BO, FO + 1.65, CON); k.box(C - 5.4, C + 5.4, 0, 0.7, BO, FO + 2.8, CON); });
        k.fine(8.9, function () { k.box(C + AW + 0.02, C + AW + 0.42, 5.7, 6.75, FO - 0.02, FO + 0.32, IRON); });

        // ---- the yews: one long clipped mound on the left, a round one on the right
        var YEW = ["#263218", "#35471f", "#425729", "#2f3f1d", "#5a6d33"]; shrub(k, 7.4, -0.2, 6.6, [6.9, 3.3, 4.7], YEW, 760, { size: 0.5, pow: 2.5, kind: "small" }); shrub(k, 0.4, -0.2, 6.2, [3.5, 2.8, 4.0], YEW, 330, { size: 0.48, pow: 2.4, kind: "small" }); shrub(k, 13.2, -0.1, 8.8, [2.6, 2.5, 2.9], YEW, 190, { size: 0.45, pow: 2.3, kind: "small" }); shrub(k, 33.2, 0, 6.2, [4.9, 3.05, 3.9], YEW, 520, { size: 0.5, pow: 2.6, kind: "small" });
      });
    });
    // ---- a lamp under the ceiling of the vestibule
    var hu = 3.1 + C, hy = G + 10.55, ho = -32 + BO + 1.55; k.fine(9.5, function () { k.lathe([[0.02, hy], [0.26, hy + 0.08], [0.32, hy + 0.3], [0.2, hy + 0.5]], hu, ho, glow("#ffd9a6", 1.5), { n: 8 }); k.lathe([[0.36, hy + 0.48], [0.36, hy + 0.62], [0, hy + 0.62]], hu, ho, IRON, { n: 8 }); }); k.light(hu, hy + 0.1, ho, "#ffcf96", 0.085, { r: 0.3, down: true }); k.halo(hu, hy + 0.1, ho + 0.3, 1.2, "#ffcf96", 0.09);
  });

  // ---------- The two-part apartment house near Dodge Street: an older house wrapped in taupe siding, its patio behind a gray board fence, and joined to it by a dark stair hall a block of the 1970s
  // in dark brick, half a story sunk in the ground, with a balcony along the whole width of each floor. Both wear the same steep band of gray-brown shingles in place of a roof.
  T.model("two-part-apartments", { w: 68, h: 27.2, d: 70, cell: 4.8 }, function (k) {
    k.plot = [-10, 78, 0, 24];
    var LO = -24.8, BO = -31.6, DO = -23.6, FO = -17.75, G0 = 0.8, D1 = 6.6, D2 = 16.2, R1 = 10.3, R2 = 19.8, F1 = 4.1;      // front of the old house, wall of the block, edge of its balconies, the fence; ground at the block, the two balconies, the tops of their rails; the old house's floor
    var SID = M.boards("#7f756b", { h: 0.62, wear: 0.3 }), BR = M.brick("#5b483f", { mortar: 0.3, vary: 0.6 }), MAN = M.shingle("#857d74", { h: 0.5, vary: 0.4 }), WH = M.paint("#e1e1da", { rough: 0.5, grime: 0.25 }), DOORW = M.paint("#d8dad4", { rough: 0.45, grime: 0.2 }), EDGE = M.boards("#bbb09d", { h: 1.3, wear: 0.4 }), DECK = M.boards("#8d8171", { h: 0.46, wear: 0.8 }), RAIL = M.paint("#7c5140", { rough: 0.85, grime: 0.6 }), CAPR = M.paint("#9a7258", { rough: 0.85, grime: 0.5 }), POST = M.paint("#ab957b", { rough: 0.85, grime: 0.7 }), STR = M.boards("#69473a", { h: 0.5, wear: 0.6 }), SOF = M.paint("#51443a", { rough: 0.85, grime: 0.4 }), JO = M.paint("#6e6152", { rough: 0.9, grime: 0.7 }), FEN = M.paint("#93a09b", { rough: 0.6, grime: 0.55 }), FENP = M.paint("#463b32", { rough: 0.85, grime: 0.5 }), TIM = M.boards("#4a4037", { h: 0.52, wear: 0.8 }), CON = M.paint("#aaa08d", { rough: 0.95, grime: 0.6 }), BLK = M.stone("#96938a", { h: 0.67, long: 1.33, relief: 0.12 }), LIME = M.stone("#a09e90", { h: 3, long: 5, relief: 0.5 }), SOIL = M.paint("#3f362c", { rough: 1, grime: 0.7 }), HS = M.shingle("#4b3f37", { h: 0.42, vary: 0.35 }), FLAT = M.paint("#4a4b50", { rough: 0.95, grime: 0.6 }), PALE = M.paint("#958f86", { rough: 0.95, grime: 0.6 }), SEAM = M.paint("#575144", { rough: 1 }), GL = M.paint("#1b2123", { rough: 0.12 });
    function left(u, o) { return 0.04 + (mix(0.96, 1.42, clamp(-o / 16, 0, 1)) - 0.04) * ease(0, 2.6, u); }
    function right(u, o) { return 0.04 + (G0 - 0.04) * ease(-0.4, -13, o) * ease(68, 65.6, u); }

    k.group(function () {
      // ---- the ground: a raised lawn behind limestone blocks on the left, a flat one on the right, two concrete walks
      var GR = M.grass("#4e602d", { leaves: 0.08 }), GR2 = M.grass("#4b5c2c", { leaves: 0.09 });
      lawn(k, [0, 1.2, 2.6, 6.5, 10.5], [-0.9, -5, -10, -17.9], left, GR); lawn(k, [14.4, 18.5, 23, 27.2], [-0.9, -5, -10, -17.9], left, GR); lawn(k, [0, 0.45], [-17.9, -26, -40, -55, -70], function (u, o) { return left(u, -16); }, GR);
      lawn(k, [31.5, 38, 45, 52, 59, 65, 68], [0, -4.5, -9, -13, -19, -24.5], right, GR2); lawn(k, [26.4, 40, 54, 68], [-60.4, -65, -70], function () { return G0; }, GR2); k.fine(5.6, function () { flat(k, 26, 68, G0 - 0.02, -31.6, -22.6, SOIL, 5.6); });
      function wl(o) { return right(40, o) + 0.03; }
      k.fine(4.1, function () { lawn(k, [27.5, 31.5], [0, -4.6, -9.2, -14.6], function (u, o) { return wl(o); }, CON); flat(k, 27.3, 35.2, G0 + 0.05, -15.6, -13.8, CON); });
      joints(k, 27.5, 31.5, [-3.9, -7.8, -11.7], function (o) { return wl(o) - 0.01; }, SEAM);
      edging(k, 2.5, 10.4, -0.05, 0.95, 1.0, LIME); edging(k, 14.5, 27.3, -0.05, 0.95, 1.0, LIME);
      k.at({ at: [27.35, 0, -13.6], turn: 90 }, function () { edging(k, 0, 12.6, 0, 0.7, 0.62, LIME, function (u) { return wl(u - 13.6); }); });
      // two steps up from the sidewalk, the walk to the patio, two more into it
      k.fine(4.3, function () { k.box(10.6, 14.4, 0, 0.5, -1.4, -0.12, CON); k.box(10.6, 14.4, 0, 1.0, -2.9, -1.4, CON, { skip: "back" }); lawn(k, [10.5, 14.4], [-2.9, -8, -15.4], function (u, o) { return left(12, o) + 0.05; }, CON); k.box(10.7, 14.7, 1, 1.95, -16.6, -15.4, CON); k.box(10.7, 14.7, 1, 2.5, FO, -16.6, CON); }); joints(k, 10.5, 14.4, [-6.2, -10.2], function (o) { return left(12, o) + 0.03; }, SEAM);

      // ---- the patio: a wall of old timbers, a concrete floor, the board fence on it
      k.fine(4.4, function () { k.box(0.7, 10.7, 0.9, 2.5, FO - 0.6, FO, TIM); k.box(14.7, 27.4, 0.9, 2.5, FO - 0.6, FO, TIM); k.box(26.9, 27.4, 0.6, 2.5, LO, FO - 0.6, TIM); k.box(0.7, 1.2, 0.6, 2.5, LO, FO - 0.6, TIM); flat(k, 0.7, 27.4, 2.52, LO, FO, CON, 4.4); });
      function fence(a, b) { var n = Math.round((b - a) / 2.5), w = (b - a) / n; k.fine(4.6, function () { each(n, function (i) { k.box(a + i * w + 0.03, a + (i + 1) * w - 0.03, 2.72, 6.0, -0.08, 0, FEN, { all: true }); }); k.box(a, b, 2.7, 6.0, -0.14, -0.1, FENP); }); k.fine(6.2, function () { k.box(a, b, 5.98, 6.16, -0.2, 0.1, FENP, { all: true }); k.box(a, b, 2.5, 2.72, -0.16, 0.1, M.paint("#b59c7b", { rough: 0.85, grime: 0.6 })); }); }
      k.at({ at: [0, 0, FO - 0.12] }, function () { fence(0.8, 10.7); fence(14.8, 27.3); k.group(function () { k.fine(6.2, function () { [0.8, 4.8, 10.7, 14.8, 18.8, 24.0, 27.3].forEach(function (u) { k.box(u - 0.15, u + 0.15, 2.5, u === 10.7 || u === 14.8 ? 6.9 : 6.5, -0.26, 0.16, FENP, { all: true }); }); }); }); });
      k.at({ at: [27.3, 0, FO - 0.2], turn: 90 }, function () { k.fine(4.6, function () { k.box(0, 6.8, 2.62, 6.2, -0.1, 0, FEN, { all: true }); }); }); k.at({ at: [0.8, 0, LO], turn: -90 }, function () { k.fine(4.6, function () { k.box(0, 6.8, 2.62, 6.2, -0.1, 0, FEN, { all: true }); }); });

      // ---- the old house
      house(k, [0.3, 0, LO], 25.9, 44, function (kk) {
        var U1 = { u: 1.75, y: 15.2, w: 3.3, h: 5.05 }, U2 = { u: 17.75, y: 15.2, w: 3.3, h: 5.05 }, L1 = { u: 1.85, y: 5.95, w: 3.1, h: 4.6 }, L2 = { u: 17.85, y: 5.95, w: 3.1, h: 4.6 }, DR = { u: 11.4, y: F1, w: 3.0, h: 6.62, door: true };
        function win(q, m) { var o = { frame: WH, fw: 0.17, deep: 0.16, sill: false }, a; for (a in q) o[a] = q[a]; for (a in m) o[a] = m[a]; return o; }
        k.wall({ u: [0, 25.9], y: [2.4, 23], m: SID, windows: [win(U1, { lit: 0, blind: 1 }), win(U2, { lit: 0.75, blind: 3, hue: 0.45 }), win(L1, { lit: 0.6, blind: 1, hue: 0.8 }), win(L2, { lit: 0, blind: 0 })], holes: [{ u: DR.u, y: DR.y, w: DR.w, h: DR.h, deep: 0.3, m: WH }] });
        [U1, U2, L1, L2].forEach(function (q) { casing(k, q, 0.56, 0, WH); }); casing(k, DR, 0.42, 0, WH); shade(k, U1, -0.16, 0.5, "#bfc0b6"); shade(k, L2, -0.16, 0.46, "#b9b8ad");
        // the door: a white storm door, most of it glass; a stoop of three steps
        k.fine(6.7, function () { k.box(DR.u, DR.u + DR.w, F1, F1 + 0.7, -0.3, -0.12, DOORW); k.box(DR.u, DR.u + 0.32, F1 + 0.7, F1 + 6.62, -0.3, -0.12, DOORW); k.box(DR.u + DR.w - 0.32, DR.u + DR.w, F1 + 0.7, F1 + 6.62, -0.3, -0.12, DOORW); k.box(DR.u + 0.32, DR.u + DR.w - 0.32, F1 + 6.2, F1 + 6.62, -0.3, -0.12, DOORW); k.box(DR.u + 0.32, DR.u + DR.w - 0.32, F1 + 3.0, F1 + 3.2, -0.3, -0.14, DOORW); k.box(DR.u + 0.1, DR.u + 0.2, F1 + 3.2, F1 + 3.7, -0.12, 0.0, IRON); });
        k.fine(8.2, function () { k.window({ u: DR.u + 0.3, y: F1 + 0.7, w: DR.w - 0.6, h: 5.5, kind: "fixed", frame: WH, fw: 0.04, sill: false, deep: 0.16, lit: 0.42, blind: 0, hue: 0.4 }, 0); });
        k.fine(4.9, function () { k.box(10.6, 15.2, 2.5, F1 - 0.05, 0, 3.0, CON); k.box(10.6, 15.2, 2.5, 3.5, 3.0, 4.0, CON); k.box(10.6, 15.2, 2.5, 3.0, 4.0, 5.0, CON); });
        // the little gabled hood over it, on two curved brackets
        k.at({ at: [12.85, 0, 0] }, function () {
          k.fine(5.2, function () { k.face([-3.75, 11.85, 3.95], [0, 14.55, 3.95], [0, 14.55, 0], [-3.75, 11.85, 0], HS); k.face([0, 14.55, 3.95], [3.75, 11.85, 3.95], [3.75, 11.85, 0], [0, 14.55, 0], HS); k.face([-3.1, 12.0, 3.6], [3.1, 12.0, 3.6], [0, 14.2, 3.6], [0, 14.2, 3.6], SID); under(k, -3.5, 3.5, 11.95, 0, 3.7, SOF); });
          k.group(function () { k.fine(6.8, function () {
            [-1, 1].forEach(function (s) { var a = [s * 3.75, 11.62, 3.9], b = [0, 14.32, 3.9], c = [0, 14.58, 3.9], d = [s * 3.75, 11.88, 3.9]; if (s < 0) k.face(a, b, c, d, WH); else k.face(b, a, d, c, WH); k.box(s * 3.68 - 0.08, s * 3.68 + 0.08, 11.6, 11.86, 0, 3.9, WH); });
            k.box(-3.3, 3.3, 11.72, 12.02, 3.35, 3.62, TIM); [-3.0, 3.0].forEach(function (u) { k.box(u - 0.16, u + 0.16, 8.3, 11.7, 0, 0.3, TIM); k.box(u - 0.16, u + 0.16, 11.42, 11.72, 0.3, 3.35, TIM); k.tube([[u, 8.5, 0.3], [u, 9.6, 0.85], [u, 10.7, 1.8], [u, 11.45, 3.1]], 0.15, TIM, { n: 4 }); });
          }); });
        });
        k.fine(7.7, function () { k.box(21.95, 24.85, 9.45, 10.85, -0.2, 0.14, M.paint("#8f8f88", { rough: 0.6, grime: 0.6 })); quad(k, 22.1, 24.7, 9.58, 10.72, 0.16, M.metal("#6d6e6b", { rib: 0.16, across: true, rough: 0.7 })); k.box(15.75, 16.0, 9.2, 9.75, 0, 0.32, IRON); });
        // the side toward Dodge Street: a block foundation, siding, windows in the same white boards, the meters
        k.side("left", function (L) {
          var W = [{ u: 4.5, y: 15.2, w: 3.0, h: 4.85 }, { u: 18.6, y: 15.2, w: 3.0, h: 4.85 }, { u: 35.6, y: 15.2, w: 3.1, h: 5.05 }, { u: 10.4, y: 5.95, w: 2.6, h: 3.6 }, { u: 26.6, y: 5.95, w: 3.0, h: 4.6 }, { u: 36.4, y: 5.95, w: 3.1, h: 4.6 }], S = [[0, 1, 0], [0.55, 1, 0.3], [0, 3, 0], [0, 1, 0], [0.8, 1, 0.5], [0, 3, 0]];
          k.wall({ u: [0, L], y: [3.6, 23], m: SID, windows: W.map(function (q, i) { return win(q, { lit: S[i][0], blind: S[i][1], hue: S[i][2] }); }) }); W.forEach(function (q, i) { casing(k, q, 0.45, 0, WH); if (!S[i][0]) shade(k, q, -0.16, [0.4, 0, 0.62, 0.5, 0, 0.35][i], ["#a9aba1", "", "#c4c3b6", "#a9aba1", "", "#bdbcb0"][i]); });
          k.fine(5.4, function () { k.box(0, L, 0, 3.6, -0.3, -0.06, BLK, { skip: "bottom" }); }); k.fine(6.9, function () { k.box(0, L, 3.5, 3.72, -0.1, 0.06, WH); [[14.2, 1.5], [31.4, 1.5]].forEach(function (q) { k.box(q[0], q[0] + 2.7, q[1], q[1] + 1.5, -0.2, 0.0, WH); quad(k, q[0] + 0.2, q[0] + 2.5, q[1] + 0.18, q[1] + 1.32, 0.01, GL); }); });
          k.fine(7.5, function () { k.box(16.0, 16.9, 5.6, 7.3, 0, 0.35, M.paint("#8b8e90", { rough: 0.5, grime: 0.4 })); k.lathe([[0.36, 0], [0.36, 0.25]], 16.45, 0.4, M.paint("#9aa0a2", { rough: 0.3 }), { n: 8 }); k.rod([16.45, 7.3, 0.18], [16.45, 22.9, 0.18], 0.07, PIPE, { n: 5, long: 8 }); }); spout(k, L - 0.7, 0, 0.7, 22.9, 1.6, WH, 0.13);
        });
        // the side in the stair hall, and the back
        k.side("right", function (L) { var q = { u: 3.2, y: 7.4, w: 2.7, h: 3.7 }; k.wall({ u: [0, L], y: [0.8, 23], m: SID, windows: [win(q, { lit: 0.35, blind: 1, hue: 0.3 })] }); casing(k, q, 0.4, 0, WH); });
        k.side("back", function (w) { k.wall({ u: [0, w], y: [0.8, 23], m: SID, windows: [win({ u: 4, y: 15.2, w: 3, h: 4.8 }, { lit: 0, blind: 1 }), win({ u: 18, y: 15.2, w: 3, h: 4.8 }, { lit: 0.4, blind: 1 }), win({ u: 5, y: 6, w: 3, h: 4.5 }, { lit: 0, blind: 1 })] }); });
      });

      // ---- the block: brick, two white doors and two sliding windows on each floor, two windows half a story down
      house(k, [33, 0, BO], 34.4, 28.8, function () {
        var AL = M.paint("#c9ccc8", { rough: 0.45, grime: 0.3 }), W = [], H = [], lit = [[0, 1, 0], [0.9, 1, 0.35], [0.7, 1, 0.8], [0, 1, 0]], sl = { kind: "case", frame: AL, fw: 0.16, deep: 0.22, sill: false }, i, j;
        function sw(q, l) { var o = {}, a; for (a in sl) o[a] = sl[a]; for (a in q) o[a] = q[a]; o.lit = l[0]; o.blind = l[1]; o.hue = l[2]; return o; }
        var D = [[11.35, 3.2], [20.75, 3.2]], X = [[3.6, 5.8], [25.8, 5.8]]; [D1, D2].forEach(function (f, r) { X.forEach(function (x, c) { W.push(sw({ u: x[0], y: f + 2.5, w: x[1], h: 4.85 }, lit[(1 - r) * 2 + c])); }); D.forEach(function (d) { H.push({ u: d[0], y: f + 0.05, w: d[1], h: 7.1, deep: 0.3, m: AL }); }); });
        W.push(sw({ u: 4.6, y: 1.6, w: 5.0, h: 3.0 }, [0, 1, 0]), sw({ u: 25.6, y: 1.6, w: 4.7, h: 3.0 }, [0.4, 1, 0.5]));
        k.wall({ u: [0, 34.4], y: [0.4, 24], m: BR, windows: W, holes: H }); [W[0], W[3]].forEach(function (q, n) { shade(k, q, -0.22, n ? 0.6 : 1, n ? "#aeb0a8" : "#b8b9af"); });
        H.forEach(function (d, n) { k.fine(6.6, function () { k.box(d.u, d.u + 0.17, d.y, d.y + d.h, -0.3, 0.05, AL); k.box(d.u + d.w - 0.17, d.u + d.w, d.y, d.y + d.h, -0.3, 0.05, AL); k.box(d.u + 0.17, d.u + d.w - 0.17, d.y + d.h - 0.2, d.y + d.h, -0.3, 0.05, AL); quad(k, d.u + 0.17, d.u + d.w - 0.17, d.y, d.y + d.h - 0.2, -0.16, DOORW); }); k.fine(8.6, function () { var c = d.u + (n % 2 ? 0.42 : d.w - 0.42); k.ball([c, d.y + 3.1, -0.06], 0.1, M.bronze("#a89a78", { rough: 0.35 }), { n: 6 }); k.box(c - 0.08, c + 0.08, d.y + 3.55, d.y + 3.72, -0.16, -0.08, M.bronze("#a89a78", { rough: 0.35 })); }); });
        k.side("left", function (L) { k.wall({ u: [0, L], y: [0.4, 24], m: BR }); }); k.side("right", function (L) { k.wall({ u: [0, L], y: [0.4, 24], m: BR, windows: [sw({ u: 5, y: D2 + 2.5, w: 4, h: 4.2 }, [0, 1, 0]), sw({ u: 5, y: D1 + 2.5, w: 4, h: 4.2 }, [0.6, 1, 0.3]), sw({ u: 18, y: D2 + 2.5, w: 4, h: 4.2 }, [0, 1, 0]), sw({ u: 18, y: D1 + 2.5, w: 4, h: 4.2 }, [0, 1, 0])] }); }); k.side("back", function (w) { k.wall({ u: [0, w], y: [0.4, 24], m: BR, windows: [sw({ u: 5, y: D2 + 2.5, w: 5, h: 4.2 }, [0, 1, 0]), sw({ u: 24, y: D2 + 2.5, w: 5, h: 4.2 }, [0, 1, 0])] }); });
      });

      // ---- the balconies: floors on joists, pale weathered edge boards, railings of upright boards, thin posts
      k.fine(5.1, function () {
        k.box(33.7, 68, D1 - 1.0, D1, BO, DO, EDGE, { skip: "top" }); flat(k, 26.2, 68, D1, -47, DO, DECK, 5.1); k.box(26.3, 33.7, D1 - 1.0, D1, -47, DO, EDGE, { skip: "top" }); k.box(26.3, 68, D2 - 1.2, D2, BO, DO, EDGE, { skip: "top bottom" }); flat(k, 26.3, 68, D2, BO, DO, DECK, 5.1);
        under(k, 26.3, 68, D2 - 1.2, BO, DO, SOF, 5.1);
      });
      k.group(function () { k.fine(7.2, function () { each(17, function (i) { var u = 34.6 + i * 2.05; k.box(u - 0.07, u + 0.07, D2 - 1.35, D2 - 1.2, BO, DO - 0.15, JO, { skip: "top" }); }); }); });
      slats(k, 33.8, 67.95, D1 + 0.16, R1 - 0.1, DO - 0.06, RAIL, 0.6, 0.29); slats(k, 26.5, 67.95, D2 + 0.16, R2 - 0.1, DO - 0.06, RAIL, 0.6, 0.29);
      k.at({ at: [67.95, 0, DO], turn: 90 }, function () { slats(k, 0.2, 7.9, D1 + 0.16, R1 - 0.1, 0, RAIL, 0.6, 0.29); slats(k, 0.2, 7.9, D2 + 0.16, R2 - 0.1, 0, RAIL, 0.6, 0.29); });
      k.fine(6.5, function () { [[33.7, R1], [26.4, R2]].forEach(function (r) { k.box(r[0], 68, r[1] - 0.12, r[1], DO - 0.4, DO + 0.06, CAPR, { all: true }); k.box(67.6, 68.02, r[1] - 0.12, r[1], BO, DO - 0.4, CAPR, { all: true }); k.box(r[0], 68, r[1] - 0.62, r[1] - 0.36, DO - 0.28, DO - 0.16, RAIL, { skip: "top" }); }); });
      k.fine(4.7, function () { [36.5, 50.6, 64.8].forEach(function (u) { k.box(u - 0.17, u + 0.17, G0, R2 - 0.05, DO + 0.0, DO + 0.34, POST, { all: true }); }); }); k.fine(6.3, function () { [43.6, 58.2].forEach(function (u) { k.box(u - 0.15, u + 0.15, D2 - 1.1, R2 - 0.05, DO + 0.0, DO + 0.28, POST, { all: true }); }); });

      // ---- the stair up to the first balcony, and in the dark behind it the flight to the second
      var n = 9, run = 1.06, rise = (D1 - G0) / n, i; k.fine(5.0, function () { for (i = 1; i < n; i++) k.box(29.6, 33.4, D1 - i * rise - 0.14, D1 - i * rise, DO + (i - 1) * run, DO + i * run + 0.08, STR); });
      k.group(function () {
        [29.5, 33.5].forEach(function (u) {
          var e = DO + (n - 1) * run, y0 = G0 + 0.15, a = [DO - 0.1, D1 + 0.05], b = [e + 0.7, y0 + 0.25]; k.fine(5.3, function () { k.extrude([[a[0], a[1]], [a[0], a[1] - 1.1], [b[0], G0], [b[0] + 0.3, y0 + 0.25]], "u", u - 0.09, u + 0.09, STR); });
          k.fine(6.0, function () { k.rod([u, R1 - 0.1, DO], [u, y0 + 3.75, e + 0.35], 0.16, CAPR, { n: 4, long: 3.5 }); k.rod([u, D1 + 1.9, DO], [u, y0 + 1.95, e + 0.35], 0.1, RAIL, { n: 4, long: 3.5 }); k.box(u - 0.17, u + 0.17, G0, y0 + 3.9, e + 0.2, e + 0.54, STR, { all: true }); k.box(u - 0.17, u + 0.17, D1 - 0.9, R1, DO - 0.1, DO + 0.24, STR, { all: true }); });
          k.fine(6.4, function () { each(14, function (j) { var t = (j + 0.5) / 14, o = mix(DO + 0.2, e + 0.2, t), y = mix(D1 + 0.3, y0 + 0.5, t); k.box(u - 0.05, u + 0.05, y, y + 3.1, o - 0.15, o + 0.15, RAIL, { skip: "top bottom", all: true }); }); });
        });
        k.fine(5.2, function () { quad(k, 26.2, 33, G0, 24, -47, M.paint("#3c352f", { rough: 0.9 }), 5.2); each(13, function (j) { var y = D1 + (j + 1) * (D2 - D1) / 14, o = -46 + j * 1.02; k.box(26.4, 29.6, y - 0.13, y, o, o + 1.05, STR); }); });
      });

      // ---- the two bands of shingles, their eaves from below, the flat roofs
      k.fine(4.9, function () {
        moulding(k, [[0, -68.8], [0, LO + 1.1], [27.2, LO + 1.1], [27.2, -68.8]], [[0, 22.9], [-1.5, 27.0], [-1.85, 27.0], [-1.95, 26.4]], MAN, 4.9); moulding(k, [[28.1, -61.2], [28.1, DO + 0.1], [68, DO + 0.1], [68, -61.2]], [[0, 24.0], [-1.0, 25.95], [-1.35, 25.95], [-1.45, 25.5]], MAN, 4.9);
      });
      k.fine(5.5, function () { under(k, 0, 27.2, 22.9, LO, LO + 1.1, SOF); under(k, 0, 0.3, 22.9, -68.8, LO, SOF); under(k, 26.2, 27.2, 22.9, -68.8, LO, SOF); under(k, 28.1, 68, 24.0, BO, DO + 0.1, SOF); under(k, 28.1, 33, 24, -61.2, BO, SOF); under(k, 67.4, 68, 24, -61.2, BO, SOF); });
      k.fine(6.0, function () { flat(k, 1.8, 25.4, 26.5, -46.6, LO - 0.8, FLAT, 6); flat(k, 1.8, 25.4, 25.6, -67, -46.6, PALE, 6); quad(k, 1.8, 25.4, 25.6, 26.5, -46.6, PALE, 9); flat(k, 29.4, 66.6, 25.6, -60, DO - 1.3, FLAT, 6); flat(k, 26.2, 28.1, 22.8, -60, BO, PALE, 9); });
      k.fine(8.4, function () { k.vent(40, -47, 25.6, 0.9); k.box(47.5, 49.3, 25.6, 27.0, -37.6, -36.2, M.paint("#5d5f60", { rough: 0.7 })); k.rod([51.6, 25.6, -37.4], [51.6, 26.9, -37.4], 0.28, M.paint("#c9c9c2", { rough: 0.5 }), { n: 7, caps: true }); k.rod([9, 26.5, -36], [9, 27.6, -36], 0.17, M.paint("#24211f", { rough: 0.8 }), { n: 6, caps: true }); k.rod([19.5, 25.6, -57], [19.5, 26.9, -57], 0.2, PIPE, { n: 6, caps: true }); });

      // ---- a loose shrub before the balconies, and young growth by the stair
      var SH = ["#26321a", "#4c6127", "#5d7431", "#42561f", "#738a3c"]; shrub(k, 44.6, 0.4, -20.6, [5.6, 2.7, 2.6], SH, 420, { size: 0.5, pow: 2, kind: "dense", low: 0.9 }); shrub(k, 37.6, 0.4, -20.2, [1.7, 1.5, 1.6], SH, 80, { size: 0.42, pow: 2, kind: "dense", low: 0.9 });
    });
    // ---- the lamps on the balcony ceilings: one lit on each floor. One small one in the stair hall
    function drum(u, y, o, on) { var m = on ? glow("#ffe0b4", 2.2) : M.paint("#c9c8be", { rough: 0.4 }); k.fine(9.5, function () { k.lathe([[0.01, y - 0.42], [0.36, y - 0.4], [0.42, y - 0.12]], u, o, m, { n: 9 }); k.lathe([[0.46, y - 0.12], [0.46, y]], u, o, WH, { n: 9 }); }); if (on) { k.light(u, y - 0.5, o, "#ffd3a0", 0.11, { r: 0.35 }); k.halo(u, y - 0.4, o + 0.4, 1.3, "#ffd3a0", 0.12); } }
    drum(42.0, 24.0, -26.6, true); drum(55.3, 24.0, -26.6, false); drum(42.0, D2 - 1.35, -27, false); drum(55.3, D2 - 1.35, -27, true); drum(30.2, D2 - 1.35, -30.5, true);
  });

  // ---------- The apartment block beside Pi Beta Phi: a long box of the 1960s with its blind narrow end to the street, high on a grass bank. Two floors of red-brown brick, the lower one half
  // in the ground, on a concrete base that comes out of the slope toward the drive; the top floor in cream siding under a low hipped roof. Doors and big windows are on the long sides.
  T.model("washington-walkup", { w: 37, h: 35.6, d: 86, cell: 4.6 }, function (k) {
    k.plot = [-10, 47, 0, 24];
    var W = 33.7, D = 55.7, Z = -26.6, X = 1.65, FT = 8.2, B0 = 21.2, B1 = 22.25, EV = 31.0, GUT = 31.8;      // its walls and where they stand; tops of the base, of the brick, of the band under the siding, of the walls; the gutter's rim
    var BR = M.brick("#7a4d46", { mortar: 0.26, vary: 0.42 }), SID = M.paint("#cac5b6", { rough: 0.62, grime: 0.4 }), LAP = M.paint("#79766c", { rough: 0.9 }), SB = M.boards("#cfcabb", { h: 0.38, wear: 0.12 }), TRIM = M.paint("#d5d1c2", { rough: 0.6, grime: 0.3 }), CON = M.paint("#a79c88", { rough: 0.95, grime: 0.75 }), CONL = M.paint("#b9ab97", { rough: 0.95, grime: 0.5 }), EAV = M.paint("#5b4a42", { rough: 0.55, grime: 0.4 }), SOF = M.paint("#6a584d", { rough: 0.8, grime: 0.35 }), RF = M.shingle("#80756b", { h: 0.45, vary: 0.45 }), SP = M.paint("#c4c7c4", { rough: 0.45, grime: 0.4 }), FR = M.paint("#c8c9c1", { rough: 0.45, grime: 0.3 }), BZ = M.paint("#3a3330", { rough: 0.4, grime: 0.3 }), SILL = M.paint("#b7b0a0", { rough: 0.9, grime: 0.6 }), DR = M.paint("#aeb0a4", { rough: 0.55, grime: 0.4 }), TIM = M.boards("#6a5f54", { h: 0.5, wear: 0.7 }), BLACK = M.paint("#1c1b1b", { rough: 0.7 }), GR = M.grass("#54642e", { leaves: 0.07 });
    // the ground: how high it lies along the front wall, and how the bank climbs to it from the walk
    function foot(u) { return u < 15.3 ? mix(7.5, 6.4, clamp((u - 1.6) / 13.7, 0, 1)) : u < 29.3 ? mix(6.4, 5.4, (u - 15.3) / 14) : mix(5.4, 3.9, clamp((u - 29.3) / 6, 0, 1)); }
    function g(u, o) { var t = clamp(-o / 25, 0, 1); return 0.04 + foot(u) * (0.42 * t + 0.58 * ease(0.02, 0.9, t)) * ease(0, 1.6, u) * ease(37, 33.4, u); }
    function side(u, o) { return 0.04 + mix(7.5, 7.0, clamp((-26 - o) / 60, 0, 1)) * ease(0, 1.6, u); }

    k.group(function () {
      var os = [0, -3.5, -7.5, -12, -17, -22, Z];
      lawn(k, [0, 0.8, 1.6, 6, 11, 16, 21, 26, 30, 33.4, 35.2, 37], os, g, GR); lawn(k, [0, 0.8, 1.65], [Z, -38, -52, -68, -86], side, GR); lawn(k, [1.65, 12, 24, 35.35], [Z - D, -86], function () { return 6.2; }, GR);

      house(k, [X, 0, Z], W, D, function () {
        function win(q, m) { var o = { kind: "case", frame: BZ, fw: 0.13, deep: 0.26, sill: false }, a; for (a in q) o[a] = q[a]; for (a in m) o[a] = m[a]; return o; }
        function sills(L) { k.fine(6.6, function () { L.forEach(function (q) { k.box(q.u - 0.22, q.u + q.w + 0.22, q.y - 0.3, q.y, -0.2, 0.16, SILL); }); }); }
        // the top floor wears its siding in panels: a strip up each side of every window, a smooth board under the eaves, a wide one along the foot
        function top(L, w0, c0, c1) { var V = [0, L]; w0.forEach(function (q) { V.push(q.u - 0.02, q.u + q.w + 0.02); }); k.group(function () { k.fine(6.4, function () { V.forEach(function (u, j) { if (j < 2) k.box(j ? L - c1 : 0, j ? L : c0, B1, EV, 0, 0.1, TRIM, { skip: "bottom top" }); else k.box(u - 0.07, u + 0.07, B1, EV - 0.8, 0, 0.05, TRIM, { skip: "bottom top" }); }); }); k.fine(5.7, function () { k.box(0, L, EV - 0.85, EV, 0, 0.07, TRIM, { skip: "left right top" }); k.box(-0.18, L + 0.18, B0, B1, -0.2, 0.2, TRIM); }); }); }

        // ---- the end toward the street: no door, two small windows, the gas meter and its pipes
        var E1 = { u: 12.9, y: 27.4, w: 2.2, h: 2.75 }, E2 = { u: 19.1, y: 27.4, w: 2.2, h: 2.75 };
        k.wall({ u: [0, W], y: [FT, B0], m: BR }); k.wall({ u: [0, W], y: [B1, EV], m: SID, windows: [win(E1, { lit: 0, blind: 0 }), win(E2, { lit: 0, blind: 1 })] }); top(W, [E1, E2], 0.75, 0.75); laps(k, 0.75, W - 0.75, B1, EV - 0.85, 0.012, 0.38, LAP, [E1, E2]); shade(k, E1, -0.26, 0.42, "#a5a69c");
        k.fine(4.4, function () { quad(k, 0, W, 2.4, FT, 0.1, CON, 4.4); k.face([0, FT, 0.1], [W, FT, 0.1], [W, FT, -0.1], [0, FT, -0.1], CON, { cell: 8 }); });
        k.fine(7.2, function () { k.box(17.4, 18.4, 15.9, 16.9, 0, 0.16, FR); quad(k, 17.5, 18.3, 16.0, 16.8, 0.18, M.metal("#8d8f8b", { rib: 0.16, across: true, rough: 0.7 })); });
        k.group(function () { k.fine(7.4, function () {
          var P = M.paint("#8f9494", { rough: 0.45, grime: 0.4 }); k.box(4.95, 5.85, 8.9, 10.3, 0.25, 0.95, P); k.lathe([[0.02, 0], [0.3, 0.04], [0.34, 0.16]], 5.4, 0.62, P, { n: 8, from: 0, to: 6.283 }); k.box(5.1, 5.7, 10.3, 10.6, 0.35, 0.85, P);
          k.tube([[2.1, 6.9, 0.45], [2.1, 11.1, 0.45], [4.5, 11.1, 0.45], [4.9, 10.5, 0.5]], 0.055, P, { n: 5 }); k.tube([[5.9, 10.5, 0.5], [6.2, 11.1, 0.45], [8.3, 11.1, 0.45], [8.3, 11.1, 0]], 0.055, P, { n: 5 }); k.ball([1.55, 9.7, 0.3], 0.3, FR, { n: 7 }); k.rod([1.55, 9.7, 0.3], [2.1, 9.6, 0.42], 0.09, FR, { n: 5 });
          k.rod([13.6, 6.3, 1.0], [13.6, 7.75, 1.0], 0.13, FR, { n: 7, caps: true });
        }); });
        // downspouts at both corners, each ending in a black hose on the grass
        [[0.42, 7.55], [W - 0.42, 4.6]].forEach(function (q) { var u = q[0], y = q[1]; k.group(function () { k.fine(8.7, function () { k.tube([[u, GUT - 0.3, 1.5], [u, GUT - 0.9, 1.35], [u, EV - 1.0, 0.3], [u, B1 + 0.3, 0.3]], 0.14, TRIM, { n: 4 }); k.tube([[u, B1 + 0.3, 0.3], [u, B0 + 0.1, 0.42], [u, B0 - 0.5, 0.27], [u, y + 0.5, 0.27], [u, y + 0.15, 0.9]], 0.17, SP, { n: 4 }); k.box(u - 0.24, u + 0.24, 25.5, 25.63, 0, 0.44, TRIM); k.box(u - 0.26, u + 0.26, 14.5, 14.65, 0, 0.44, SP); }); }); });
        k.fine(8.9, function () { k.tube([[0.5, 7.65, 0.8], [1.2, 7.55, 1.8], [2.6, 7.3, 2.3], [4.0, 7.05, 2.1]], 0.2, BLACK, { n: 6 }); });

        // ---- the long side toward Pi Beta Phi. s: feet back from the street end
        function row(L, f) { return f.map(function (q) { return { u: L - q[0] - q[1], y: q[2], w: q[1], h: q[3] }; }); }
        k.side("left", function (L) {
          var T3 = row(L, [[5.5, 5.0, 26.4, 4.05], [18.7, 3.2, 27.4, 3.05], [41.4, 3.0, 27.4, 3.05]]), T2 = row(L, [[5.8, 5.1, 17.3, 3.75], [18.9, 3.2, 18.3, 2.75], [41.4, 3.0, 18.3, 2.75]]), T1 = row(L, [[5.8, 5.1, 9.4, 3.8], [18.9, 3.2, 9.8, 2.9], [46.5, 3.0, 9.8, 2.9]]), A = [[0.85, 1, 0.42], [0, 1, 0], [0.55, 3, 0.5]], B = [[0, 1, 0], [0.6, 1, 0.35], [0, 2, 0]], C = [[0.5, 1, 0.82], [0, 1, 0], [0, 1, 0]];
          function put(S, F) { return S.map(function (q, i) { return win(q, { lit: F[i][0], blind: F[i][1], hue: F[i][2] }); }); }
          k.wall({ u: [0, L], y: [6.4, B0], m: BR, windows: put(T2, B).concat(put(T1, C)), holes: [{ u: L - 34.3, y: 8.5, w: 3.6, h: 7.3, deep: 0.32, m: FR }] }); k.wall({ u: [0, L], y: [B1, EV], m: SID, windows: put(T3, A) }); sills(T2.concat(T1)); top(L, T3, 0.7, 1.25); laps(k, 0.7, L - 1.25, B1, EV - 0.85, 0.012, 0.38, LAP, [T3[2], T3[1], T3[0]]);
          [[T3[1], 0.5, "#b5b4a6"], [T2[0], 0.34, "#aaaca2"], [T2[2], 0.6, "#a8a698"], [T1[1], 0.5, "#a9aa9f"], [T1[2], 1, "#8f9188"]].forEach(function (q) { shade(k, q[0], -0.26, q[1], q[2]); });
          // the back door with its small pane, a lamp beside it
          var d = L - 34.3; k.fine(6.8, function () { k.box(d, d + 0.3, 8.5, 15.8, -0.32, 0.06, FR); k.box(d + 3.3, d + 3.6, 8.5, 15.8, -0.32, 0.06, FR); k.box(d + 0.3, d + 3.3, 15.4, 15.8, -0.32, 0.06, FR); quad(k, d + 0.3, d + 3.3, 8.5, 15.4, -0.18, DR); k.box(d - 0.2, d + 3.8, 8.1, 8.5, -0.3, 1.2, CON); quad(k, d + 2.0, d + 2.9, 13.1, 14.7, -0.16, M.paint("#20282a", { rough: 0.12 })); });
          // a cable hanging along the foot of the siding, as cables do, a dryer's hood, a pipe
          k.group(function () { k.fine(9.0, function () { var P = [], i; for (i = 0; i <= 9; i++) P.push([mix(2, L - 3.2, i / 9), B1 + 0.05 + (i % 3 === 1 ? 0.0 : 0.16) + 0.12 * Math.sin(i * 2.1), 0.26]); P.push([L - 2.1, B1 + 1.2, 0.2], [L - 0.3, B1 + 1.5, 0.2]); k.tube(P, 0.045, BLACK, { n: 3 }); k.tube([[L - 39.4, 15.3, 0], [L - 39.4, 15.3, 0.45], [L - 38.9, 15.25, 0.8], [L - 38.5, 14.8, 0.85]], 0.17, SP, { n: 6 }); k.box(L - 27.6, L - 26.9, 13.0, 13.6, 0, 0.3, SP); }); });
        });
        // ---- the long side on the drive: a pale painted base, sliding doors to a raised walk
        k.side("right", function (L) {
          var F = function (q) { return { u: q[0], y: q[2], w: q[1], h: q[3] }; }, T3 = [[4.2, 5.2, 26.4, 4.05], [18.9, 3.2, 27.4, 3.05], [33.5, 5.2, 26.4, 4.05], [48.6, 3, 27.4, 3.05]].map(F), T2 = [[4.2, 5.2, 17.3, 3.75], [18.9, 3.2, 18.3, 2.75], [33.5, 5.2, 17.3, 3.75], [48.6, 3, 18.3, 2.75]].map(F), T1 = [[4.4, 5.1, 9.4, 3.7], [47.4, 3.6, 9.2, 3.4]].map(F);
          k.wall({ u: [0, L], y: [2.4, B0], m: BR, windows: T2.map(function (q, i) { return win(q, { lit: [0.7, 0, 0, 0.4][i], blind: 1, hue: 0.4 }); }).concat(T1.map(function (q, i) { return win(q, { lit: i ? 0 : 0.6, blind: 2, hue: 0.5 }); })), holes: [{ u: 14.8, y: 5.0, w: 6.6, h: 6.5, deep: 0.3, m: FR }, { u: 27.1, y: 5.0, w: 3.6, h: 6.9, deep: 0.3, m: FR }, { u: 34.6, y: 5.0, w: 6.2, h: 6.5, deep: 0.3, m: FR }] }); k.wall({ u: [0, L], y: [B1, EV], m: SB, windows: T3.map(function (q, i) { return win(q, { lit: [0, 0.6, 0.8, 0][i], blind: [1, 1, 3, 1][i], hue: 0.4 }); }) }); sills(T2.concat(T1)); top(L, T3, 1.25, 0.7);
          k.fine(8.0, function () { k.window({ u: 14.8, y: 5.0, w: 6.6, h: 6.5, kind: "case", frame: FR, fw: 0.2, sill: false, deep: 0.3, lit: 0, blind: 2 }, 0); k.window({ u: 34.6, y: 5.0, w: 6.2, h: 6.5, kind: "case", frame: FR, fw: 0.2, sill: false, deep: 0.3, lit: 0.6, blind: 2, hue: 0.4 }, 0); }); k.fine(6.8, function () { quad(k, 27.1, 30.7, 5.0, 11.9, -0.16, DR); k.box(31.8, 34.0, 11.4, 12.6, 0, 0.5, FR); });
          k.fine(4.4, function () { quad(k, 0, 14.8, 4.7, 8.5, 0.08, CONL, 4.4); quad(k, 21.4, 25.2, 4.7, 8.0, 0.08, CONL); k.box(-0.2, L, 0.02, 4.75, 0, 1.55, CON, { skip: "bottom" }); });
        });
        k.side("back", function (w) { var a = [{ u: 5, y: 27.4, w: 3.2, h: 3.05 }, { u: 24, y: 27.4, w: 3.2, h: 3.05 }], b = [{ u: 5, y: 18.3, w: 3.2, h: 2.75 }, { u: 24, y: 18.3, w: 3.2, h: 2.75 }]; k.wall({ u: [0, w], y: [5.8, B0], m: BR, windows: b.map(function (q) { return win(q, { lit: 0, blind: 1 }); }) }); k.wall({ u: [0, w], y: [B1, EV], m: SB, windows: a.map(function (q, i) { return win(q, { lit: i ? 0.5 : 0, blind: 1 }); }) }); top(w, a, 0.7, 0.7); });

        // ---- the roof: a low hip, brown gutters round it
        var e = 1.4, a = -e, b = W + e, f = e, bk = -D - e, C = W / 2, RY = 35.5, r0 = f - 15.2, r1 = bk + 14.6, y = GUT - 0.05;
        k.fine(5.4, function () { k.face([a, y, f], [b, y, f], [C, RY, r0], [C, RY, r0], RF); k.face([a, y, bk], [a, y, f], [C, RY, r0], [C, RY, r1], RF); k.face([b, y, f], [b, y, bk], [C, RY, r1], [C, RY, r0], RF); k.face([b, y, bk], [a, y, bk], [C, RY, r1], [C, RY, r1], RF); });
        var CAP = M.shingle("#6e645b", { h: 0.42, vary: 0.4 }); k.fine(9.1, function () { [[[C, RY, r0], [C, RY, r1]], [[a, y, f], [C, RY, r0]], [[b, y, f], [C, RY, r0]], [[a, y, bk], [C, RY, r1]], [[b, y, bk], [C, RY, r1]]].forEach(function (q) { k.rod([q[0][0], q[0][1] + 0.02, q[0][2]], [q[1][0], q[1][1] + 0.02, q[1][2]], 0.13, CAP, { n: 4, long: 9 }); }); });
        k.fine(5.9, function () { under(k, a, 0, EV, bk, f, SOF); under(k, W, b, EV, bk, f, SOF); under(k, 0, W, EV, 0, f, SOF); under(k, 0, W, EV, bk, -D, SOF); }); k.fine(6.2, function () { gutter(k, [[a + 0.42, bk], [a + 0.42, f - 0.42], [b - 0.42, f - 0.42], [b - 0.42, bk]], EV, GUT - EV, EAV, EAV, 8); });
        function on(u, o) { return y + (RY - y) * Math.min((u - a) / (C - a), (b - u) / (b - C), (f - o) / 15.2); }
        k.group(function () { k.fine(8.4, function () { [[7.6, -9.5], [9.2, -21], [14.0, -33], [13.4, -5.2], [24.5, -29]].forEach(function (q) { var h = on(q[0], q[1]); k.box(q[0] - 0.55, q[0] + 0.55, h - 0.3, h + 0.62, q[1] - 0.55, q[1] + 0.55, M.paint("#6d6a66", { rough: 0.6 }), { all: true }); }); [[18.6, -8.2, 2.3], [5.2, -27, 1.4], [21, -40, 1.5]].forEach(function (q) { var h = on(q[0], q[1]); k.rod([q[0], h - 0.2, q[1]], [q[0], h + q[2], q[1]], 0.14, M.paint("#2a2826", { rough: 0.8 }), { n: 6, caps: true }); }); }); });
      });
      // ---- old timbers holding the bank where it meets the drive
      k.fine(4.8, function () { k.box(33.4, 36.95, 0.05, 4.75, Z + 4.4, Z + 4.85, TIM, { all: true }); k.box(36.5, 36.95, 0.05, 4.75, Z - 0.2, Z + 4.4, TIM, { all: true }); flat(k, 33.4, 36.5, 4.3, Z, Z + 4.4, CON); });
    });
    // ---- the lamp by the side door
    var lu = X - 0.35, lo = Z - 35.0; k.fine(9.6, function () { k.lathe([[0.02, 15.1], [0.24, 15.15], [0.28, 15.6], [0.2, 15.9]], lu, lo, glow("#ffe2b8", 2.4), { n: 8 }); k.box(X - 0.3, X, 15.85, 16.05, lo - 0.25, lo + 0.25, BLACK, { all: true }); }); k.light(lu - 0.1, 15.3, lo, "#ffd7a2", 0.12, { r: 0.3 }); k.halo(lu - 0.3, 15.4, lo, 1.2, "#ffd7a2", 0.14);
  });
})();
