// What stands on the banks of the Iowa River and faces the water: the river front of the student union with its hotel wing and its lawn
// steps, the hall above the east bank, the long footbridge to the concert hall, the water plant with its white tank, and the brick
// laboratory in the white water at the dam. Plans are taken from map outlines and from above, heights and windows from street-level
// photographs. There is no lettering on any of them, and no university marks.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of, PI = Math.PI, WATER = -9;

  // ---------- small parts they share
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix2(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; }
  function far(a, b) { var x = b[0] - a[0], y = b[1] - a[1]; return Math.sqrt(x * x + y * y); }
  // Pieces that stand out a little from a wall get light points of their own: a point shared with the wall behind would lie inside the piece, in the dark. n: 1, 2, 3 .. for each layer
  var LAYER = 2.6; function apart(k, n, fn) { k.fine(LAYER + n * 0.01, fn); }          // each model sets LAYER to suit its size
  // Work on the wall that runs from A to B, each [u, o], A being its left end as you stand outside before it: 0 is at A. fn gets its length
  function wallAt(k, A, B, fn) { var du = B[0] - A[0], dz = B[1] - A[1]; k.at({ at: [A[0], 0, A[1]], turn: Math.atan2(-dz, du) * 180 / PI }, function () { fn(far(A, B)); }); }
  // Plain walls along a line of corners
  function walls(k, line, y0, y1, m, q) { q = q || {}; each(line.length - 1, function (i) { wallAt(k, line[i], line[i + 1], function (L) { k.wall({ u: [0, L], y: [y0, y1], m: m, cell: q.cell }); }); }); }
  // Four corners that show their face toward out, whichever way round they are given
  function quad(k, a, b, c, d, m, out, q) {
    var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    if (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) < 1e-6) { y = [c[0] - b[0], c[1] - b[1], c[2] - b[2]]; n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; }
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) k.face(b, a, d, c, m, q); else k.face(a, b, c, d, m, q);
  }
  var UP = [0, 1, 0], FLAT = { cell: 99 };
  // A line of points on the ground shifted sideways by g: + is to the left as you walk along it from the first point to the last (seen from above, o toward you)
  function shifted(pts, g) {
    return pts.map(function (p, i) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.sqrt(x * x + z * z) || 1; return [p[0] + z / l * g, p[1] - x / l * g]; });
  }
  // The skin of a flat roof with a low edge round it, over a closed outline [[u, o], ...] that runs from left to right along its front
  // Uneven ground, softly rounded: g[i][j] are points, i from left to right, j from the back to the front. pick(i, j): the material of a piece, or null for none
  function sheet(k, g, pick) {
    var n = g.length, m = g[0].length, i, j, N = [], seen = [], ix = []; function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    for (i = 0; i < n; i++) { N.push([]); for (j = 0; j < m; j++) { var a = sub(g[Math.min(n - 1, i + 1)][j], g[Math.max(0, i - 1)][j]), b = sub(g[i][Math.min(m - 1, j + 1)], g[i][Math.max(0, j - 1)]), c = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]], l = Math.hypot(c[0], c[1], c[2]) || 1; if (c[1] < 0) l = -l; N[i].push([c[0] / l, c[1] / l, c[2] / l]); } }
    function v(i, j, M0) { var s = seen.indexOf(M0); if (s < 0) { seen.push(M0); ix.push({}); s = seen.length - 1; } var h = i * 100 + j; if (ix[s][h] === undefined) ix[s][h] = k.vert(g[i][j], N[i][j], M0, [g[i][j][0], g[i][j][2]]); return ix[s][h]; }
    for (i = 0; i < n - 1; i++) for (j = 0; j < m - 1; j++) { var M1 = pick(i, j); if (!M1) continue; var A = v(i, j + 1, M1), B = v(i + 1, j + 1, M1), C = v(i + 1, j, M1), D = v(i, j, M1); k.tri(A, B, C); k.tri(A, C, D); }
  }
  function flatRoof(k, line, y, m, edge, q) {
    q = q || {}; var lip = q.lip === undefined ? 0.9 : q.lip; k.extrude(line, "y", y - lip - 0.02, y - lip, m, { caps: "front", open: line.map(function (p, i) { return i; }), cell: q.cell || 12 });
    if (edge) each(q.edges || line.length, function (i) { wallAt(k, line[i], line[(i + 1) % line.length], function (L) { k.box(-0.1, L + 0.1, y, y + (q.h || 0.35), -(q.w || 0.95), 0.14, edge, { all: true, skip: "bottom left right", cell: 44 }); k.face([L, y - lip, -0.9], [0, y - lip, -0.9], [0, y, -0.9], [L, y, -0.9], q.inner || edge, { cell: 44 }); }); });
  }

  // A belt of wild brush, one long uneven mound under leaves, with sprays standing up along its top. {u: [from, to], o(u), h(u): how high it may grow, d(u): how deep it is, n: leaves for each foot of length, y(u): the ground}
  var GREEN = ["#414d28", "#34411e", "#4b542a", "#2c381b"], TURN = ["#6e6a30", "#5f5f2c", "#7a6430"], RUST = ["#6a3d23", "#5c3320"];
  function thicket(k, q) {
    var a = k.between(0, 6), b = k.between(0, 6), c = k.between(0, 6), L = q.u[1] - q.u[0], n = Math.max(3, Math.round(L / 3.6)), PR = [[-0.5, -0.02], [-0.47, 0.55], [-0.26, 0.92], [0.04, 1.0], [0.31, 0.85], [0.49, 0.48], [0.55, -0.02]], g = [], heart = [M.grass("#262f17", { leaves: 0 }), M.grass("#2d3719", { leaves: 0 })];
    function mats(cs, kind) { return cs.map(function (x) { return M.leaf(x, { kind: kind, sway: 0.35, vary: 0.7 }); }); } var ms = [mats(GREEN, "dense").concat(mats(GREEN.slice(0, 2), "small")), mats(GREEN.slice(1), "small").concat(mats(GREEN.slice(0, 1), "dense")), mats(TURN, "dense"), mats(RUST, "dense")];
    function H(u) { var e = Math.min(u - q.u[0], q.u[1] - u); return q.h(u) * (0.70 + 0.15 * Math.sin(u * 0.17 + a) + 0.13 * Math.sin(u * 0.41 + b) + 0.07 * Math.sin(u * 1.1 + c)) * clamp(0.35 + e / 6, 0.35, 1); }
    function D(u) { return q.d(u) * (0.86 + 0.14 * Math.sin(u * 0.33 + c) + 0.08 * Math.sin(u * 0.8 + a)); }
    function spot(u, t) { var i = Math.min(5, Math.floor(t)), f = t - i, x = mix(PR[i][0], PR[i + 1][0], f), y = mix(PR[i][1], PR[i + 1][1], f), w = 1 + 0.10 * Math.sin(u * 0.9 + t * 2.1 + b) + 0.07 * Math.sin(u * 2.1 - t * 1.7); return [u, (q.y ? q.y(u) : 0) + H(u) * y * (y > 0.3 ? w : 1), q.o(u) + D(u) * x * w]; }
    function normal(u, t) { var A = spot(Math.min(q.u[1], u + 0.8), t), B = spot(Math.max(q.u[0], u - 0.8), t), C = spot(u, Math.min(6, t + 0.35)), E = spot(u, Math.max(0, t - 0.35)), x = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], z = [C[0] - E[0], C[1] - E[1], C[2] - E[2]], v = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    k.group(function () { k.fine(6, function () {
      var i, j, u, C = [], tint = function (u, v) { var w = 0.5 + 0.5 * Math.sin(u * 0.23 + c * 2) * Math.sin(u * 0.09 + a); return w > 0.9 && v < 0.6 ? ms[3] : w < 0.17 && v < 0.7 ? ms[2] : ms[v < 0.55 ? 0 : 1]; };
      // inside a dark heart, over it a skin of leaves
      var nh = Math.max(3, Math.round(n / 2)); for (i = 0; i <= nh; i++) { u = q.u[0] + 0.6 + (L - 1.2) * i / nh; C.push([0, 1.5, 3, 4.3, 6].map(function (t) { var P = spot(u, t); return [u, P[1] * 0.86, q.o(u) + (P[2] - q.o(u)) * 0.82]; })); } sheet(k, C, function (i, j) { return heart[(i * 5 + j * 3) % 7 < 4 ? 0 : 1]; });
      for (i = 0; i <= n; i++) { g.push([]); for (j = 0; j <= 6; j++) { u = q.u[0] + L * i / n; var N0 = normal(u, j), P0 = spot(u + (i && i < n ? k.between(-0.8, 0.8) : 0), j), e = j && j < 6 ? k.between(-0.7, 0.9) : 0; g[i].push([[P0[0] + N0[0] * e, P0[1] + N0[1] * e, P0[2] + N0[2] * e], N0]); } }
      for (i = 0; i < n; i++) for (j = 0; j < 6; j++) { var set = tint(q.u[0] + L * (i + 0.5) / n, k.rnd()), m = set[Math.floor(k.rnd() * set.length)], f = k.rnd() < 0.5, h2 = k.rnd() < 0.5, cx = k.between(0.44, 0.56), cy = k.between(0.44, 0.56), ix = [g[i][j + 1], g[i + 1][j + 1], g[i + 1][j], g[i][j]].map(function (V, z) { var x = z === 1 || z === 2 ? 1 : 0, y = z > 1 ? 1 : 0; if (f) x = 1 - x; if (h2) y = 1 - y; return k.vert(V[0], V[1], m, [cx + (x - 0.5) * 0.58, cy + (y - 0.5) * 0.58]); });          // the middle of the leaf picture, where it is closed
         k.tri(ix[0], ix[1], ix[2]); k.tri(ix[0], ix[2], ix[3]); }
      // clumps of every size stand out of it; each has its own green, a few have turned
      each(Math.round(L * (q.n || 0.42)), function (e) {
        var f = (e * 0.618034 + k.rnd() * 0.15) % 1, u = q.u[0] + 1 + (L - 2) * f, up = e % 3 === 2, t = up ? k.between(1.9, 3.3) : k.between(2.4, 5.2), P = spot(u, t), N = normal(u, t), h = H(u), R = clamp(h * k.between(0.11, 0.24), 0.9, 3.4), y0 = (q.y ? q.y(u) : 0) + 0.3, m = tint(u, k.rnd());
        k.leaves({ at: [P[0] + N[0] * R * 0.15, Math.max(y0 + R * 0.5, P[1] + N[1] * R * 0.15 + (up ? R * 0.5 : 0)), P[2] + N[2] * R * 0.15], r: up ? [R * 0.6, R * 1.15, R * 0.6] : [R * 1.25, R * 0.85, R], n: Math.round(4 + R * 2.2), size: clamp(R * 0.40, 0.6, 1.05), m: m, shell: 0.9, share: 11, keep: function (p) { return p[1] > y0; } });
      });
    }); });
  }

  // ---------- the student union from the river: hotel wing, terrace, lawn steps, and the old hall at the left
  // y = 0 is the river walk; the upper walk lies at 7, the terrace at 15.2. Everything is where the survey and two photographs from the footbridge put it.
  var UW = 7.05, LT = 6.7, UT = 15.2;                                                            // the upper walk, the top of the lawn before it, the terrace
  var ARC = [97, 108];                                                                            // the lawn steps curve round this spot
  function ring(r, deg) { var a = deg * PI / 180; return [ARC[0] + r * Math.sin(a), ARC[1] - r * Math.cos(a)]; }
  // The terrace wall's outer face from left to right (the opening before the stair is between the two lists), and the outer edge of the walk before it
  var WALL_L = [[-39.7, -41.3], [-30.7, -29.8], [-17.9, -22.1], [-5.1, -20.1], [7.7, -21.3], [20.6, -26], [38.5, -33.1], [56.5, -40.6], [77, -44.2], [97.5, -45.7], [100.4, -45.6]], WALL_G = [[100.4, -45.6], [111.4, -45.4]], WALL_H = [[124.8, -43.6], [138.4, -40.2]];
  var WALL_R = [[138.4, -40.2], [141, -39.5], [159, -31.8], [174.4, -22.1], [187.2, -10.6], [200, 1], [212.9, 11.7], [225.7, 18.4], [241.1, 21.5], [259, 19.7], [277, 14.3], [297.5, 4.8], [318, -4.2]];
  function wallTop(u) { return u < 205 ? UT + 0.7 : mix(UT + 0.7, 9.6, clamp((u - 205) / 110, 0, 1)); }

  function unionGround(k) {
    var grass = M.grass("#4d5a2c", { leaves: 0.12 }), pale = M.pave("#c6b7a3", { kind: "slab", size: 5 }), tan = M.pave("#bfad99", { kind: "slab", size: 9 }), speck = M.pave("#b5aa9b", { kind: "slab", size: 6 }), stone = M.stone("#8a7e6b", { h: 0.75, long: 2.6, relief: 0.3 }), cap = M.stone("#c4bba9", { h: 2, long: 3, relief: 0.08 }), lip = M.paint("#cfc8ba", { rough: 0.9, grime: 0.4 });
    var i, st = [], G = { cell: 15 };
    function fl(a, b, c, d, y, m, q) { quad(k, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], m, UP, q || G); }

    // The river walk along the foot of the lawn, and the paved half circle behind it: tan in the middle, a pale speckled band round it
    each(23, function (j) { var a = -26 + j * 14.5, b = a + 14.5; fl([a, 72.5], [b, 72.5], [b, 60], [a, 60], 0.12, pale); });
    k.face([-26, -0.8, 72.5], [307.5, -0.8, 72.5], [307.5, 0.12, 72.5], [-26, 0.12, 72.5], lip, { cell: 16 });
    for (i = -54; i < 54; i += 6) {
      var a0 = ring(82, i), a1 = ring(82, i + 6), r0 = Math.max(70, 48 / Math.cos(i * PI / 180)), r1 = Math.max(70, 48 / Math.cos((i + 6) * PI / 180)), b0 = ring(r0, i), b1 = ring(r1, i + 6);
      fl(b0, b1, a1, a0, 0.12, speck); if (b0[1] < 59.9 || b1[1] < 59.9) fl([b0[0], 60], [b1[0], 60], b1, b0, 0.12, tan);
    }

    // The lawn between the river walk and the upper walk. Each station runs from a point at the foot (T) to one at the edge of the walk (E); s: how far each of the three stone steps stands out there
    function add(T0, E, s) { st.push({ t: T0, e: E, s: s || [0, 0, 0] }); }
    add([-14.5, 60], [-52, -27]); add([-4, 60], [-41, -16]); add([6, 60], [-28, -8.5]); add([15, 60], [-14, -5]); add([23, 60], [2, -4]); add([28.5, 59], [20, -9]);
    [-52, -47, -44, -40, -36, -33, -31, -28, -24.4, -18, -11, -4, 3, 10, 17, 24, 31, 39.5, 43, 45.8, 48.6, 51.4, 53.5].forEach(function (a) {
      var E = a < -24 ? (a < -40 ? mix2([24, -10.6], [41.5, -17.5], (a + 52) / 12) : mix2([41.5, -17.5], [46, -8], (a + 40) / 16)) : a <= 39.5 ? ring(mix(126.5, 123.2, clamp((a - 10) / 29, 0, 1)), a) : mix2([175.5, 13.2], [183, 5.5], (a - 39.5) / 14);
      add(ring(82, a), E, [a > -45 && a < 51.5 ? 1 : 0, a > -31.5 && a < 48.7 ? 1 : 0, a > -24.5 && a < 46 ? 1 : 0]);
    });
    add([170, 60], [190, 11.5]); add([181, 60], [200, 21.5]); add([195, 60], [212, 27.5]); add([210, 60], [225.7, 31.7]); add([226, 60], [240, 33.5]); add([243, 60], [255, 32.5]); add([261, 60], [270, 28.5]); add([279, 60], [285, 23]); add([294, 60], [300, 16]); add([309, 60], [318, 8]); add([330, 62], [345, 6]);
    var f1 = 0.335, f2 = 0.665, end = st.length - 1;
    function at(s, f) { return mix2(s.t, s.e, f); }
    function low(s, f) { return s.t[0] > 320 ? -0.4 : LT * f * (0.86 + 0.14 * f); }
    each(end, function (j) {
      var A = st[j], B = st[j + 1], F = [0, f1, f2, 1], lift = [0.12, 0, 0, 0];
      function p(s, f, up) { var q = at(s, f); return [q[0], low(s, f) + (up || 0), q[1]]; }
      each(3, function (n) {
        var fa = F[n], fb = F[n + 1], ha = A.s[n] * 1.42, hb = B.s[n] * 1.42, both = A.s[n] && B.s[n], ta = ha ? 1.7 / far(A.t, A.e) : 0, tb = hb ? 1.7 / far(B.t, B.e) : 0, ya = low(A, fa) + lift[n], yb = low(B, fa) + lift[n];
        // where a stone step runs: its face, its flat top, and the grass that starts level with it and has nearly caught up with the slope at the next one
        if (both) {
          var a0 = at(A, fa), b0 = at(B, fa), a1 = at(A, fa + ta), b1 = at(B, fa + tb), ka = low(A, fa) - 0.02 + ha, kb = low(B, fa) - 0.02 + hb;
          k.face([a0[0], ya - 0.3, a0[1]], [b0[0], yb - 0.3, b0[1]], [b0[0], kb, b0[1]], [a0[0], ka, a0[1]], stone, { cell: 10 });
          quad(k, [a0[0], ka, a0[1]], [b0[0], kb, b0[1]], [b1[0], kb, b1[1]], [a1[0], ka, a1[1]], cap, UP, { cell: 10 });
          var na = at(A, fb), nb = at(B, fb); quad(k, [a1[0], ka, a1[1]], [b1[0], kb, b1[1]], [nb[0], low(B, fb), nb[1]], [na[0], low(A, fb), na[1]], grass, UP, { cell: 14 });
          if (!st[j + 2] || !st[j + 2].s[n]) side(B, 1); if (!j || !st[j - 1].s[n]) side(A, -1);
        } else quad(k, p(A, fa), p(B, fa), p(B, fb), p(A, fb), grass, UP, { cell: 16 });
        // the end of a step, turned back into the slope
        function side(s, w) { var q0 = at(s, fa), q1 = at(s, fa + 6.5 / far(s.t, s.e)), y0 = low(s, fa), y1 = low(s, fa + 6.5 / far(s.t, s.e)), dx = q1[0] - q0[0], dz = q1[1] - q0[1]; var out = [-dz * w, 0.001, dx * w], q2 = at(s, fa + ta), qb = at(s, fb), yh = low(s, fa) + 1.4, yb2 = low(s, fb); quad(k, [q0[0], y0 - 0.2, q0[1]], [q1[0], y1 - 0.2, q1[1]], [q1[0], mix(yh, yb2, 0.42), q1[1]], [q0[0], yh, q0[1]], stone, out, FLAT); quad(k, [q1[0], y1 - 0.1, q1[1]], [qb[0], yb2 - 0.05, qb[1]], [qb[0], yb2, qb[1]], [q1[0], mix(yh, yb2, 0.42), q1[1]], grass, out, FLAT); }
      });
      // the raised edge of the walk
      k.face([A.e[0], low(A, 1) - 0.4, A.e[1]], [B.e[0], low(B, 1) - 0.4, B.e[1]], [B.e[0], j === end - 1 ? -0.2 : UW, B.e[1]], [A.e[0], UW, A.e[1]], lip, { cell: 14 });
    });
    // small stone blocks let into each step, to climb by: one row at the left, one at the right
    [[82, 0], [96.8, f1], [111.4, f2]].forEach(function (r, n) { [-14, 26].forEach(function (a) { var c = ring(r[0], a), y = LT * r[1] * (0.86 + 0.14 * r[1]); k.at({ at: [c[0], y, c[1]], turn: -a }, function () { k.box(-3.6, 3.6, -0.1, 0.74, -0.2, 1.3, cap); }); }); });

    // the stone seat wall with square ends at the river walk
    var rock = M.stone("#a0968a", { h: 0.62, long: 1.7, relief: 0.6 }); k.box(92.6, 111, -1, 3.05, 72.9, 75, rock, { all: true, skip: "bottom left right", cell: 7 }); [90, 110.6].forEach(function (u) { k.box(u, u + 3, -1, 4.2, 72.4, 75.4, rock, { all: true, skip: "bottom", cell: 7 }); });

    // The path from the footbridge up to the terrace's left end, and the grass that falls away beside it
    var P = [[[-14.5, 60], [-26, 60]], [[-24, 38.2], [-34.5, 37]], [[-33.4, 16.4], [-43.6, 14]], [[-42.8, -5.4], [-52.6, -9]], [[-52, -27], [-61.6, -31]], [[-58, -40.5], [-68, -40.5]]], PY = [0.12, 1.5, 3.5, 5.4, 7.05, 8.0];
    each(P.length - 1, function (j) {
      quad(k, [P[j][0][0], PY[j], P[j][0][1]], [P[j][1][0], PY[j], P[j][1][1]], [P[j + 1][1][0], PY[j + 1], P[j + 1][1][1]], [P[j + 1][0][0], PY[j + 1], P[j + 1][0][1]], pale, UP, G);
      var a = P[j][1], b = P[j + 1][1]; quad(k, [a[0], PY[j] - 0.05, a[1]], [a[0] - 4 - PY[j] * 2.2, -0.5, a[1] + 2], [b[0] - 4 - PY[j + 1] * 2.2, -0.5, b[1] + 2], [b[0], PY[j + 1] - 0.05, b[1]], grass, UP, { cell: 12 });
    });

    // The upper walk: from the edge of the lawn to the foot of the wall
    var W = [[[-52, -27], [-41, -42]], [[-41, -16], [-34, -33]], [[-28, -8.5], [-24, -25]], [[-14, -5], [-11, -20.5]], [[2, -4], [2, -20.3]], [[20, -9], [20.6, -25.6]], [[41.5, -17.5], [40, -33.4]], [[46, -8], [48, -36.6]], [[66, -14.6], [66.5, -42]], [[82, -17.8], [82, -44.2]], [[97, -18.5], [97.5, -45.3]], [[112, -17.5], [112, -45]], [[127, -14.6], [126, -43]], [[142, -9.8], [141, -39]], [[160, 0.6], [159, -31.4]], [[175.5, 13.2], [172, -23.2]], [[183, 5.5], [181, -15.8]], [[190, 11.5], [187.2, -10.2]], [[200, 21.5], [197, -1.2]], [[212, 27.5], [207, 7.4]], [[225.7, 31.7], [221, 16.4]], [[240, 33.5], [238, 21.4]], [[255, 32.5], [254, 20.7]], [[270, 28.5], [269, 17]], [[285, 23], [284, 11.4]], [[300, 16], [298, 4.9]], [[318, 8], [318, -3.8]]];
    each(W.length - 1, function (j) { var a = W[j], b = W[j + 1]; fl(a[0], b[0], b[1], a[1], UW, pale, { cell: 14 }); });
  }

  // Brick, a pale coping and a white rail on it. pts: its outer face from left to right; y0, top(u): foot and top of the brick
  function terraceWall(k, pts, y0, top, m, cap, white, q) {          // m: brick
    q = q || {}; var back = shifted(pts, 1.3), over = shifted(pts, -0.14), under = shifted(pts, 1.44);
    each(pts.length - 1, function (i) {
      var a = pts[i], b = pts[i + 1], ya = top(a[0]), yb = top(b[0]), L = far(a, b), c = back[i], d = back[i + 1], nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      k.face([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], yb - 0.7, b[1]], [a[0], ya - 0.7, a[1]], m, { cell: 12 });
      apart(k, 5, function () {
        k.face([over[i][0], ya - 0.7, over[i][1]], [over[i + 1][0], yb - 0.7, over[i + 1][1]], [over[i + 1][0], yb, over[i + 1][1]], [over[i][0], ya, over[i][1]], cap, { cell: 18 });
        quad(k, [over[i][0], ya, over[i][1]], [over[i + 1][0], yb, over[i + 1][1]], [under[i + 1][0], yb, under[i + 1][1]], [under[i][0], ya, under[i][1]], cap, UP, { cell: 18 });
      });
      k.face([d[0], yb - 1.2, d[1]], [c[0], ya - 1.2, c[1]], [c[0], ya, c[1]], [d[0], yb, d[1]], m, { cell: 14 });
      if (white) {          // two flat bars and a row of thin upright ones; posts are set apart. Seen from across the river it is a white band one can see through
        var n = Math.max(1, Math.round(L / 1.25)), h = q.rail || 2.85, p0 = mix2(a, c, 0.45), p1 = mix2(b, d, 0.45);
        k.group(function () {
          [[0.18, 0.42], [h - 0.34, h]].forEach(function (z) {
            k.face([p0[0], ya + z[0], p0[1]], [p1[0], yb + z[0], p1[1]], [p1[0], yb + z[1], p1[1]], [p0[0], ya + z[1], p0[1]], white, { cell: 12 });
            quad(k, [p0[0], ya + z[1], p0[1]], [p1[0], yb + z[1], p1[1]], [p1[0] - nx * 0.28, yb + z[1], p1[1] - nz * 0.28], [p0[0] - nx * 0.28, ya + z[1], p0[1] - nz * 0.28], white, UP, { cell: 12 });
          });
          each(n, function (j) { var s = (j + 0.5) / n, e = 0.15 / L, u0 = mix2(p0, p1, s - e), u1 = mix2(p0, p1, s + e), y = mix(ya, yb, s); k.face([u0[0], y + 0.4, u0[1]], [u1[0], y + 0.4, u1[1]], [u1[0], y + h - 0.3, u1[1]], [u0[0], y + h - 0.3, u0[1]], white, FLAT); });
          k.box(p0[0] - 0.22, p0[0] + 0.22, ya, ya + h + 0.12, p0[1] - 0.22, p0[1] + 0.22, white, { skip: "bottom" });
        });
      }
    });
  }
  // Where the terrace wall stands at u, and which way it runs there
  function wallSpot(u) { var L = u < 111.4 ? WALL_L.concat([WALL_G[1]]) : WALL_H.concat(WALL_R), i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; var a = L[i], b = L[i + 1], t = (u - a[0]) / (b[0] - a[0]); return { o: mix(a[1], b[1], t), turn: Math.atan2(a[1] - b[1], b[0] - a[0]) * 180 / PI }; }

  function unionTerrace(k, brick) {
    var cap = M.stone("#d0c8b8", { h: 2, long: 4, relief: 0.06 }), pier = M.stone("#c4bbaa", { h: 1.9, long: 2, relief: 0.1 }), white = M.paint("#e7e5dc", { rough: 0.6, grime: 0.25 }), pave = M.pave("#c3b29d", { kind: "slab", size: 4 }), i;
    var foot = UW - 0.25, lvl = function () { return UT + 0.7; };
    terraceWall(k, WALL_L, foot, lvl, brick, cap, white); terraceWall(k, WALL_R, foot, wallTop, brick, cap, white); [WALL_G, WALL_H].forEach(function (w) { terraceWall(k, w, foot, function () { return UT + 3.55; }, brick, cap); });
    // the terrace's left end, back to the old hall
    terraceWall(k, [[-61.5, -92], [-50.5, -66], [-39.7, -41.3]], foot, lvl, brick, cap, white);
    // tall piers and short ones by turns; the two beside the stair rise as high as the rail
    function post(u, w, top, out, m, n) { var s = wallSpot(u); apart(k, n, function () { k.at({ at: [u, 0, s.o], turn: s.turn }, function () { k.box(-w / 2, w / 2, foot, top, -0.5, out, m, { cell: 9 }); }); }); }
    [-17, 2, 21, 39.8, 58.8, 78, 158.5, 174.4, 188.5].forEach(function (u) { post(u, 1.6, UT + 0.62, 0.34, pier, 8); }); [99.7, 139.1].forEach(function (u) { post(u, 1.75, UT + 3.7, 0.42, pier, 8); });
    [-7.5, 11.5, 30.4, 49.3, 68.7, 87.4, 149.9, 166.4, 181.4].forEach(function (u) { post(u, 1.05, 13.1, 0.5, cap, 11); });
    // long low planters of pale stone before the tall piers, to sit on, and dark iron tables between them
    var bench = M.stone("#b9b1a2", { h: 2.6, long: 5, relief: 0.06 }), iron = M.paint("#26282a", { rough: 0.5, metal: 0.4 }), soil = M.paint("#2a231b", { rough: 1 });
    [39.8, 58.8, 78, 158.5, 174.4, 188.5].forEach(function (u, n) {
      var s = wallSpot(u), L = n === 5 ? 15.6 : 13.6, y = UW + 2.5, green = M.leaf(n % 2 ? "#56663f" : "#66724b", { kind: "small", sway: 0.25, vary: 0.7 });
      k.at({ at: [u - (u < 100 ? 0.8 : 2.2), 0, s.o], turn: s.turn }, function () { k.box(-L / 2, L / 2, foot, y, 4.4, 9.8, bench, { cell: 12 }); k.face([-L / 2 + 1, y + 0.02, 8.8], [L / 2 - 1, y + 0.02, 8.8], [L / 2 - 1, y + 0.02, 5.4], [-L / 2 + 1, y + 0.02, 5.4], soil, FLAT); each(n > 2 ? 3 : 2, function (j) { k.leaves({ at: [(j - (n > 2 ? 1 : 0.5)) * 3.9 + k.between(-0.4, 0.4), y + 0.5, 7.1], r: [2, 0.75 + 0.35 * k.rnd(), 1.6], n: 13, size: 1.4, m: green, keep: function (p) { return p[1] > y - 0.2; } }); }); });
    });
    k.at({ at: [143.5, 0, -30.4], turn: -14 }, function () { k.box(-2.6, 2.6, foot, UW + 2.3, -1.2, 1.2, bench, { cell: 9, all: true, skip: "bottom" }); });
    [[49.6, -26.4], [91.5, -35], [150.6, -24], [182, -5.4]].forEach(function (p, n) { k.at({ at: [p[0], UW, p[1]], turn: 20 + n * 31 }, function () { k.box(-1.6, 1.6, 2.35, 2.5, -1.6, 1.6, iron, { all: true, cell: 9 }); k.rod([0, 0, 0], [0, 2.4, 0], 0.16, iron, { n: 4 }); each(4, function (j) { k.at({ turn: j * 90 }, function () { k.box(-1.5, 1.5, 1.4, 1.52, 2, 2.9, iron, { all: true, cell: 9 }); k.rod([0, 0.2, 0.1], [0, 1.4, 2.4], 0.09, iron, { n: 3 }); }); }); }); });

    // The double stair before the opening: a brick wall with a pale sloping top, high in the middle, stone posts at its ends, a flight up from either side behind it
    var A = [101.1, -36.1], B = [134.7, -34.7], step = M.stone("#b9b0a0", { h: 2, long: 4, relief: 0.05 });
    wallAt(k, A, B, function (L) {
      var a = 10.6, b = 24.2, hi = 16.55, lo = 12.35, y0 = foot, t = 1.15, top = [[0, lo], [a, hi], [b, hi], [L, lo]];
      [[0, 0], [1, 1], [2, 2]].forEach(function (e) { var p = top[e[0]], q = top[e[0] + 1]; k.face([p[0], y0, 0], [q[0], y0, 0], [q[0], q[1] - 0.55, 0], [p[0], p[1] - 0.55, 0], brick, { cell: 6 }); k.face([q[0], y0, -t], [p[0], y0, -t], [p[0], p[1] - 0.55, -t], [q[0], q[1] - 0.55, -t], brick, { cell: 9 });
        apart(k, 7, function () { k.face([p[0], p[1] - 0.55, 0.16], [q[0], q[1] - 0.55, 0.16], [q[0], q[1], 0.16], [p[0], p[1], 0.16], cap, { cell: 9 }); quad(k, [p[0], p[1], 0.16], [q[0], q[1], 0.16], [q[0], q[1], -t - 0.16], [p[0], p[1], -t - 0.16], cap, UP, { cell: 9 }); }); });
      apart(k, 9, function () { [-0.9, L - 0.9].forEach(function (u) { k.box(u, u + 1.8, y0, lo + 0.4, -t - 0.3, 0.42, pier, { all: true, cell: 9 }); }); });
      var n = 13, r = (UT - UW) / n, g = 0.86;
      k.group(function () { each(n, function (i) { var y = UW + r * i, ul = a - g * (n - i), ur = b + g * (n - i); k.face([ul, y, -7.8], [ul, y, -t], [ul, y + r, -t], [ul, y + r, -7.8], step, FLAT); k.face([ul, y + r, -t], [ul + g, y + r, -t], [ul + g, y + r, -7.8], [ul, y + r, -7.8], step, FLAT); k.face([ur, y, -t], [ur, y, -7.8], [ur, y + r, -7.8], [ur, y + r, -t], step, FLAT); k.face([ur - g, y + r, -t], [ur, y + r, -t], [ur, y + r, -7.8], [ur - g, y + r, -7.8], step, FLAT); }); });
      k.face([a, UT, -t], [b, UT, -t], [b, UT, -13], [a, UT, -13], pave, { cell: 7 });
      // stone beside the opening
      apart(k, 12, function () { k.box(a - 2.6, a + 0.2, UT - 1, UT + 3.7, -13.4, -8.2, pier, { all: true, skip: "bottom", cell: 9 }); k.box(b - 0.2, b + 2.6, UT - 1, UT + 3.7, -13.4, -8.4, pier, { all: true, skip: "bottom", cell: 9 }); });
    });

    // the floor of the terrace, from the wall back to the houses
    var F = [[-39.7, -41.3, -50.5, -66], [-30.7, -29.8, -46.6, -68], [-17.9, -22.1, -17, -68], [-5.1, -20.1, -5, -68], [7.7, -21.3, 5.1, -68], [20.6, -26, 20, -76], [38.5, -33.1, 46.6, -88], [50, -37.9, 54.6, -66], [56.5, -40.6, 60, -66], [77, -44.2, 78.8, -70], [97.5, -45.7, 97.5, -70], [111, -45.4, 111, -70], [125, -43.5, 125, -70], [141, -39.5, 141, -70], [159, -31.8, 159, -70], [174.4, -22.1, 174.4, -70], [187.2, -10.6, 194, -66], [200, 1, 204.2, -37], [207, 7.2, 211, -33], [214, 12.4, 215.5, -23], [226, 18.4, 226, 0]];
    each(F.length - 1, function (i) { var a = F[i], b = F[i + 1]; quad(k, [a[0], UT, a[1]], [b[0], UT, b[1]], [b[2], UT, b[3]], [a[2], UT, a[3]], pave, UP, { cell: 8 }); });
  }
  // A room's window in the hotel wing: a flat pale stone frame, two sashes, often a white blind in the upper one. Gives back what k.wall needs; the stone frame is set on by stoneFrames
  function room(k, c, y, w, h, row, q) {
    q = q || {}; var r = k.rnd(), on = q.lit === undefined ? k.rnd() < 0.24 : q.lit, up = row > 0; return { u: c - w / 2 + 0.72, y: y - h / 2 + 0.72, w: w - 1.44, h: h - 1.44, kind: "fixed", bars: up && r < 0.5 ? 1 : 2, shade: !on && k.rnd() < (up ? 0.72 : 0.25), frame: q.frame, fw: 0.16, sill: false, deep: 0.42, blind: on ? r < 0.5 ? 3 : 2 : r < 0.4 ? 2 : 0, lit: on ? 0.75 + 0.45 * k.rnd() : 0, hue: k.rnd() < 0.8 ? 0.35 + 0.3 * k.rnd() : 0.8 };
  }
  var BLIND = M.cloth("#c3c0b6");
  function stoneFrames(k, list, m, t) {
    t = t || 0.72; apart(k, 6, function () { k.group(function () { list.forEach(function (q) { var a = q.u - t, b = q.u + q.w + t, c = q.y - t, d = q.y + q.h + t, o = 0.12;
      k.face([a, c, o], [b, c, o], [b, q.y, o], [a, q.y, o], m, FLAT); k.face([a, q.y + q.h, o], [b, q.y + q.h, o], [b, d, o], [a, d, o], m, FLAT); k.face([a, q.y, o], [q.u, q.y, o], [q.u, q.y + q.h, o], [a, q.y + q.h, o], m, FLAT); k.face([b - t, q.y, o], [b, q.y, o], [b, q.y + q.h, o], [b - t, q.y + q.h, o], m, FLAT);
      k.face([a, d, 0], [a, c, 0], [a, c, o], [a, d, o], m, FLAT); k.face([a, d, o], [b, d, o], [b, d, 0], [a, d, 0], m, FLAT);
      if (q.shade) { var z1 = -q.deep + 0.02, d1 = 0.46 + 0.2 * ((q.u * 7.3 + q.y * 3.1) % 1); k.face([q.u + 0.15, q.y + q.h * (1 - d1), z1], [q.u + q.w - 0.15, q.y + q.h * (1 - d1), z1], [q.u + q.w - 0.15, q.y + q.h - 0.1, z1], [q.u + 0.15, q.y + q.h - 0.1, z1], BLIND, FLAT); }
      if (q.bars) { var z = -q.deep + 0.1, e = q.u + q.w / 2, v = q.y + q.h / 2; k.face([q.u, v - 0.1, z], [q.u + q.w, v - 0.1, z], [q.u + q.w, v + 0.1, z], [q.u, v + 0.1, z], q.frame, FLAT); if (q.bars > 1) k.face([e - 0.06, q.y, z - 0.03], [e + 0.06, q.y, z - 0.03], [e + 0.06, q.y + q.h, z - 0.03], [e - 0.06, q.y + q.h, z - 0.03], q.frame, FLAT); }
    }); }); });
  }

  function unionHotel(k, brick) {
    var frame = M.stone("#c9bfae", { h: 3, long: 3, relief: 0.04 }), sash = M.paint("#c8c4ba", { rough: 0.6, grime: 0.2 }), cope = M.paint("#4d4440", { rough: 0.7, grime: 0.3 }), canopy = M.paint("#dcd8cd", { rough: 0.7, grime: 0.3 }), pier = M.stone("#cfc7b8", { h: 2.4, long: 2, relief: 0.05 }), roofM = M.paint("#85868a", { rough: 0.95, grime: 0.5 }), dark = M.paint("#54555b", { rough: 0.95, grime: 0.5 }), alu = M.paint("#8f9394", { rough: 0.45, grime: 0.15 }), white = M.paint("#e9e8e2", { rough: 0.5, grime: 0.15 });
    var S = [78.8, -65.4], H2 = [193.6, -63.9], H3 = [228.8, -80.5], H4 = [236, -69.5], H5 = [283, -93], K1 = [250, -165], K2 = [213, -147], K3 = [206.9, -129.5], K4 = [184.6, -118.9], K5 = [107.4, -120.5], K6 = [105.4, -134], K7 = [79.7, -124];
    var RO = 64.4, C = 27, ROWS = [36.3, 46.8, 57.2], SL = 26.6, SH = 28.2, i;
    function face(A, B, y0, y1, wins, cell) { wallAt(k, A, B, function (L) { k.wall({ u: [0, L], y: [y0, y1], m: brick, windows: wins, cell: cell || 10 }); stoneFrames(k, wins, frame); }); }
    function grid(cs, rows, w, h) { var o = []; rows.forEach(function (r) { cs.forEach(function (c) { o.push(room(k, c, ROWS[r], w, h, r, { frame: sash })); }); }); return o; }

    // the long face, and the wing that turns away at its right
    face(S, H2, SL, RO, grid([8.7, 21.6, 34.45, 47.4, 60.2, 73, 85.9, 98.7, 111.7], [0, 1, 2], 5.9, 6.35));
    face(H2, H3, SL, RO, grid([9.9, 22.2, 34.1], [0, 1, 2], 5.4, 6.35));
    var ret = grid([6.3], [1, 2], 4.8, 6.35); ret.push({ u: 4.1, y: 29.7, w: 4.6, h: 9.3, kind: "fixed", cols: 2, rows: 3, frame: alu, sill: false, deep: 0.4, lit: 0.5, blind: 0, hue: 0.8 }); face(H3, H4, SL, RO, ret);
    var end = grid([26.3], [0, 1, 2], 6.2, 6.35); [9, 43.6].forEach(function (c) { ROWS.forEach(function (y, r) { var a = room(k, c - 2.3, y, 5.7, 6.35, r, { frame: sash }), b = room(k, c + 2.3, y, 5.7, 6.35, r, { frame: sash, lit: a.lit > 0 }); b.lit = a.lit; b.hue = a.hue; end.push(a, b); }); });
    face(H4, H5, SL, RO, end); face(H5, K1, UT - 4, RO, grid([12, 28, 44, 60], [0, 1, 2], 5.7, 6.35), 8); walls(k, [K1, K2, K3, K4, K5, K6], UT, RO, brick, { cell: 30 });
    // the lower piece at its left end, one floor less
    var A = [55.9, -63.7], A0 = [46.9, -82.6], Sb = [79.7, -94.9], Db = [74.1, -115.5], AR = 54;
    face(A, S, UT, AR, [room(k, 19.1, ROWS[0], 5.6, 6.35, 0, { frame: sash }), room(k, 19.1, ROWS[1], 5.6, 6.35, 1, { frame: sash }), room(k, 6.4, ROWS[0], 5.6, 6.35, 0, { frame: sash }), room(k, 6.4, ROWS[1], 5.6, 6.35, 1, { frame: sash })]);
    face(A0, A, UT, AR, grid([10.5], [0, 1], 5.6, 6.35)); walls(k, [Db, A0], 30, AR, brick, { cell: 12 });
    walls(k, [Sb, S], AR - 1, RO, brick, { cell: 8 }); walls(k, [K7, Sb], AR - 1, RO, brick, { cell: 12 });
    flatRoof(k, [A, S, Sb, Db, A0], AR, roofM, cope, { w: 0.9 });

    // The ground floor: dark glass behind square stone piers, two pairs of white doors, one thin flat canopy along the top
    wallAt(k, S, H2, function (L) {
      var inn = -3.1; k.shop({ u: [0, L], y: [UT, SL], o: inn, frame: alu, fw: 0.18, parts: ["glass " + L], bulk: 0.45, over: 2.3, scene: "lobby", level: 1.05, deep: 44 });
      k.group(function () { for (var x = 4.3; x < L - 1; x += 4.27) k.face([x - 0.09, UT + 0.4, inn + 0.12], [x + 0.09, UT + 0.4, inn + 0.12], [x + 0.09, SL, inn + 0.12], [x - 0.09, SL, inn + 0.12], alu, FLAT); });
      k.face([0, UT, inn], [0, UT, 0], [0, SL, 0], [0, SL, inn], brick, { cell: 8 }); k.face([L, UT, 0], [L, UT, inn], [L, SL, inn], [L, SL, 0], brick, { cell: 8 });
      apart(k, 13, function () { [2.3, 15.1, 28, 40.9, 53.9, 67.4, 80.6, 93.3, 104.9, 114.2].forEach(function (s) { k.box(s - 1, s + 1, UT, SL, -1.9, 0.08, pier, { all: true, skip: "top bottom", cell: 7 }); }); });
      apart(k, 14, function () { k.box(-0.6, L + 1, SL, SH, inn, 2.1, canopy, { cell: 9 }); });
      k.group(function () { [[71.9, 78.8], [84.7, 91.1]].forEach(function (d) { var o0 = inn - 0.05, o1 = inn + 0.32, m = (d[0] + d[1]) / 2, y1 = 24.6; [[d[0], d[0] + 0.45], [d[1] - 0.45, d[1]], [m - 0.42, m + 0.42]].forEach(function (p) { k.box(p[0], p[1], UT, y1, o0, o1, white, FLAT); }); [[UT, UT + 0.8], [UT + 7.3, UT + 7.75], [y1 - 0.5, y1]].forEach(function (p) { k.box(d[0], d[1], p[0], p[1], o0, o1 - 0.04, white, FLAT); }); }); });
      // round ceiling lamps under the canopy throw a little light on the terrace floor
      each(9, function (j) { k.light(8.7 + j * 12.85, SL - 0.5, 0.9, "#ffd9a6", 0.55, { down: 0.8, r: 0.3 }); });
    });

    // the main roof, and the two stair towers that stand back on it
    flatRoof(k, [S, H2, H3, H4, H5, K1, K2, K3, K4, K5, K7, Sb], RO, roofM, cope, { w: 1, inner: brick, edges: 6 });
    var L1 = [79.5, -104.6], L2 = [105, -105.1], L3 = [105.4, -133.6], L4 = [97, -156], L5 = [71.3, -140.7], L6 = [79.3, -123.8], TL = 78.9, R0 = [207.7, -129.8], R1 = [222.4, -97.7], R2 = [241.6, -107.5], R3 = [227.7, -137.5], TR = 79.6;
    wallAt(k, L1, L2, function (L) {          // a strip of four small windows in one frame under its top
      var ws = []; each(4, function (j) { ws.push({ u: 7.6 + j * 2.42, y: 72.7, w: 1.95, h: 3.3, kind: "fixed", frame: sash, fw: 0.12, sill: false, deep: 0.35, lit: 0, blind: 0 }); }); k.wall({ u: [0, L], y: [RO - 1, TL], m: brick, windows: ws, cell: 7 });
      apart(k, 6, function () { [[6.9, 17.4, 72, 72.7], [6.9, 17.4, 76, 76.6], [6.9, 7.6, 72.7, 76], [16.81, 17.4, 72.7, 76], [9.55, 10.02, 72.7, 76], [11.97, 12.44, 72.7, 76], [14.39, 14.86, 72.7, 76]].forEach(function (r) { k.face([r[0], r[2], 0.1], [r[1], r[2], 0.1], [r[1], r[3], 0.1], [r[0], r[3], 0.1], frame, FLAT); }); });
    });
    walls(k, [L2, L3, L4, L5, L6, L1], RO - 12, TL, brick, { cell: 9 }); flatRoof(k, [L1, L2, L3, L4, L5, L6], TL, dark, cope, { w: 0.9 });
    walls(k, [R0, R1, R2, R3, R0], RO - 1, TR, brick, { cell: 9 }); flatRoof(k, [R0, R1, R2, R3], TR, dark, cope, { w: 0.9 });
    // what stands on the roof
    var gray = M.metal("#a3a7a8", { rough: 0.6 }); k.group(function () { k.box(226, 241, RO - 1, 69.6, -96.5, -88.5, gray, { all: true, skip: "bottom", cell: 9 }); [[128, -96], [150, -84], [171, -102], [262, -118], [246, -132]].forEach(function (p, j) { k.box(p[0] - 1.6, p[0] + 1.6, RO - 1, RO + 1.4 + j % 2, p[1] - 1.4, p[1] + 1.4, gray, { all: true, skip: "bottom", cell: 9 }); }); [[96, -84], [139, -106], [183, -80], [206, -88]].forEach(function (p) { k.lathe([[0.4, RO - 1], [0.4, RO + 1.6], [0.7, RO + 1.7], [0.7, RO + 2.2], [0.1, RO + 2.4]], p[0], p[1], gray, { n: 7 }); }); });

    // The one-story piece that pushes forward at the right: brick under a flat pale canopy, a low brick edge with a thin pale top on it
    var B1 = [204.2, -36.6], B2 = [209.2, -37.6], B3 = [243, -54.2], B4 = [236, -69.4];
    wallAt(k, H2, B1, function (L) { k.wall({ u: [0, L], y: [UT, 26], m: brick, cell: 6 }); k.group(function () { k.box(22.7, 29, UT, UT + 8, -0.2, 0.18, white, FLAT); k.box(25.75, 25.95, UT + 0.2, UT + 7.5, 0.1, 0.22, alu, FLAT); }); k.light(25.8, 24.6, 1.3, "#ffd9a6", 0.8, { down: 0.8, r: 0.3 }); });
    walls(k, [B1, B2, B3], UT, 26, brick, { cell: 6 }); walls(k, [B3, B4], UT - 4, 26, brick, { cell: 9 });
    var pv = [H2, B1, B2, B3, B4], out = [[192.4, -63], [202.8, -34.7], [209.8, -35.6], [245.4, -53.2], [237, -70.5]]; k.extrude(out.concat([[230, -78]]), "y", 25.9, 27.3, canopy, { cell: 9 }); walls(k, pv, 27.3, 29.3, brick, { cell: 10 }); flatRoof(k, pv.concat([[228.8, -80.5]]), 29.3, dark, canopy, { w: 0.7, h: 0.22, edges: 4, lip: 0.6 });
    // and the newer wing before that, of the same kind, its left side to the terrace with a row of round shrubs at its foot
    var N1 = [209.2, -37.6], N2 = [226.3, -0.2], N3 = [235.5, -0.3], N4 = [248.4, -5.6], N5 = [228.5, -47.2], NT = 26.6;
    wallAt(k, N1, N2, function (L) { var ws = []; [6.5, 14.5, 22.5, 30.5].forEach(function (c, j) { ws.push({ u: c - 2.1, y: UT + 2.6, w: 4.2, h: 5.4, kind: "fixed", cols: 2, frame: alu, sill: false, deep: 0.42, lit: j === 1 || j === 2 ? 1 : 0, blind: 0, hue: 0.4 }); }); k.wall({ u: [0, L], y: [UT, NT], m: brick, windows: ws, cell: 6 }); stoneFrames(k, ws, frame, 0.5); var g = M.leaf("#3f5230", { kind: "dense", sway: 0.2, vary: 0.5 }); each(8, function (j) { k.leaves({ at: [3 + j * 4.7, UT + 1.1, 2.3], r: [1.7, 1.3, 1.4], n: 12, size: 1.4, m: g, keep: function (p) { return p[1] > UT - 0.1; } }); }); });
    walls(k, [N2, N3, N4], UT - 3, NT, brick, { cell: 6 }); walls(k, [N4, N5], UT - 5, NT, brick, { cell: 9 }); flatRoof(k, [N1, N2, N3, N4, N5], NT + 1.1, roofM, null); k.extrude([[208.2, -38.6], [225.4, 1.1], [235.8, 1], [249.8, -4.8], [229.6, -47.6]], "y", NT, NT + 1.12, canopy, { caps: false, cell: 9 }); k.extrude([[208.2, -38.6], [225.4, 1.1], [235.8, 1], [249.8, -4.8], [229.6, -47.6]], "y", NT + 1.1, NT + 1.12, canopy, { caps: "front", open: [0, 1, 2, 3, 4], cell: 9 });
    // the glass entry under its own thin roof at the far end of the wing
    wallAt(k, H4, H5, function (L) { k.wall({ u: [0, 37.4], y: [UT - 4.4, SL], m: brick, cell: 7 }); k.shop({ u: [37.4, L], y: [UT - 4.4, 22.6], o: -0.2, frame: alu, parts: ["glass 5", "door 6", "glass 4"], bulk: 0.4, scene: "lobby", level: 1.15, deep: 20 }); k.box(37.4, L, 22.6, SL, -0.4, 0, brick, { skip: "bottom top", cell: 7 }); apart(k, 15, function () { k.box(35, L + 5, 24.4, 25.1, -4, 5, canopy, { all: true, cell: 9 }); }); });
  }
  // A line of corners moved out by g (toward whoever stands before it as it runs from left to right), its angles kept sharp
  function outward(line, g) {
    var n = line.length, N = [], i, o = []; for (i = 0; i < n - 1; i++) { var L = far(line[i], line[i + 1]); N.push([-(line[i + 1][1] - line[i][1]) / L, (line[i + 1][0] - line[i][0]) / L]); }
    for (i = 0; i < n; i++) { var a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], d = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); o.push([line[i][0] + (a[0] + b[0]) / d * g, line[i][1] + (a[1] + b[1]) / d * g]); } return o;
  }
  // A band of stone along a line of walls: prof is [[how far out, y], ...] from the bottom up
  function band(k, line, prof, m, n) {
    var R = prof.map(function (p) { return outward(line, p[0]); });
    each(prof.length - 1, function (j) { apart(k, (n || 5) + j, function () { each(line.length - 1, function (i) { k.face([R[j][i][0], prof[j][1], R[j][i][1]], [R[j][i + 1][0], prof[j][1], R[j][i + 1][1]], [R[j + 1][i + 1][0], prof[j + 1][1], R[j + 1][i + 1][1]], [R[j + 1][i][0], prof[j + 1][1], R[j + 1][i][1]], m, { cell: 9 }); }); }); });
  }

  function unionHall(k, brick) {
    var lime = M.stone("#cbc1af", { h: 1.8, long: 2.2, relief: 0.08 }), white = M.paint("#e6e3d9", { rough: 0.55, grime: 0.2 }), dark = M.paint("#4d4e55", { rough: 0.95, grime: 0.5 }), copper = M.metal("#7f9a86", { rib: 1.6, rough: 0.72 }), iron = M.paint("#2f3336", { rough: 0.5 }), gutter = M.paint("#c9c8bd", { rough: 0.6, grime: 0.4 });
    var A = [-46.8, -66.5], B = [1.4, -66.5], C = [46.6, -86.6], D = [-61.1, -110.5], top = 31.5, i;
    function arches(list, lit) { return list.map(function (s, j) { return { u: s - 2.4, y: UT + 1.1, w: 4.8, h: 10.7, arch: true, kind: "fixed", frame: white, fw: 0.42, sill: false, deep: 0.5, blind: 0, lit: lit * (j % 3 === 1 ? 1 : 0.8), hue: 0.42 }; }); }
    function wall(P, Q, list, lit, panels) { wallAt(k, P, Q, function (L) { k.wall({ u: [0, L], y: [UT - 3, 29.4], m: brick, windows: arches(list, lit), cell: 12 }); k.group(function () { list.forEach(function (c) { var z = -0.32, y = UT + 1.1; [[c - 0.13, c + 0.13, y, y + 9.8], [c - 2.3, c + 2.3, y + 2.6, y + 2.82], [c - 2.3, c + 2.3, y + 5.4, y + 5.62], [c - 2.3, c + 2.3, y + 8.2, y + 8.42]].forEach(function (r) { k.face([r[0], r[2], z], [r[1], r[2], z], [r[1], r[3], z], [r[0], r[3], z], white, FLAT); }); }); }); apart(k, 7, function () { panels.forEach(function (p) { k.box(p[0], p[1], UT, 29.3, -0.1, 0.32, lime, { skip: "bottom top", cell: 7 }); }); }); }); }
    // the low ring: round-arched windows in white frames between pale stone, a stone cornice, a flat roof
    wall(A, B, [11.1, 18.9, 27.3, 35.6, 43.8], 0.95, [[0, 5.8]]); wall(B, C, [13.3, 20.5, 27.7], 0.95, [[0.4, 7.6]]); wall(D, A, [10, 21, 32], 0.4, [[39.8, 46]]);
    band(k, [D, A, B, C], [[0.02, 29.2], [0.42, 29.2], [0.42, 30.3], [1.15, 30.7], [1.15, 31.5], [-1, 31.5]], lime, 5);
    k.extrude([A, B, C, [76, -117], [79, -135], [30, -213], [-103, -199], [-74.9, -139.2], D], "y", top - 0.6, top - 0.5, dark, { caps: "front", open: [0, 1, 2, 3, 4, 5, 6, 7, 8] });

    // the hall's own roof stands back on it: a brick wall, a wide gutter, low copper with standing seams, a half-round end
    var E = [[-70, -168], [-47, -120], [-31, -88], [-2, -88], [37, -105], [54, -127], [10, -208]], EY = 38.9, P = [7, -116], R = [-28, -190], PY = 50.1, S = [];
    walls(k, outward(E, -1.3), top - 0.6, EY, brick, { cell: 8 }); band(k, E, [[-1.4, EY - 0.5], [0.3, EY - 0.5], [0.3, EY + 0.05], [-0.5, EY + 0.05]], gutter, 9);
    function slope(a, b, c, d) { var L = far(a, b), x = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; function uv(p) { var u = (p[0] - a[0]) * x[0] + (p[2] - a[1]) * x[1], v = Math.abs((p[0] - a[0]) * x[1] - (p[2] - a[1]) * x[0]); return [u, v * 1.04]; } var q = [[a[0], EY, a[1]], [b[0], EY, b[1]], [c[0], PY, c[1]], [d[0], PY, d[1]]]; k.face(q[0], q[1], q[2], q[3], copper, { uv: q.map(uv), cell: 11 }); }
    slope(E[0], E[1], mix2(R, P, 0.45), R); slope(E[1], E[2], P, mix2(R, P, 0.45)); slope(E[2], E[3], P, P); slope(E[3], E[4], P, P); slope(E[4], E[5], P, P); slope(E[5], E[6], [-22, -208 + 2], P);
    wallAt(k, E[0], E[1], function (L) { k.box(-0.6, L + 0.6, EY - 1, EY + 2.6, -0.9, 0.3, brick, { all: true, skip: "bottom", cell: 12 }); }); wallAt(k, E[1], E[2], function (L) { k.box(-0.6, L + 0.4, EY - 1, EY + 2.6, -0.9, 0.3, brick, { all: true, skip: "bottom", cell: 12 }); });
    k.group(function () { k.tube([[P[0], PY + 0.1, P[1]], [R[0], PY + 0.1, R[1]]], 0.32, copper, { n: 5 }); [E[1], E[2], E[3], E[4], E[5]].forEach(function (e) { k.tube([[e[0], EY + 0.1, e[1]], [P[0], PY + 0.1, P[1]]], 0.2, copper, { n: 4 }); }); });

    // Behind it the tall main block: pale corner pier and band, a tall dark window between, a brick gable with a round stone in it, a high copper roof
    k.at({ at: [-107.1, 0, -197.6], turn: 25.37 }, function () {
      var ws = [[2.6, 9.6], [9.9, 16.8], [17.1, 23], [23.3, 29.5], [29.8, 36.6], [36.9, 45]].map(function (r, j) { return { u: r[0], y: 35.6, w: r[1] - r[0], h: 19, kind: "fixed", cols: 1, rows: 3, frame: iron, fw: 0.36, sill: false, deep: 0.8, blind: 0, lit: j === 1 || j === 2 ? 0.55 : j === 4 ? 0.35 : 0, hue: 0.45 }; });
      k.wall({ u: [0, 131], y: [4, 54.6], m: brick, windows: ws, cell: 18 }); apart(k, 7, function () { k.box(-0.2, 2.3, 12, 54.6, -0.2, 0.5, lime, { skip: "bottom top", cell: 9 }); k.box(-0.3, 131, 54.6, 59.6, -0.2, 0.55, lime, { cell: 14 }); }); k.box(0, 131, 59.6, 65.2, -0.2, 0, brick, { cell: 14 });
      k.extrude([[34.5, 24], [109.5, 24], [109.5, 40.5], [72, 62.6], [34.5, 40.5]], "o", 0.6, 2.2, brick, { caps: "front", open: [0] }); [[34, 40.6, 72, 63.1], [72, 63.1, 110, 40.6]].forEach(function (r) { var a = [r[0], r[1]], b = [r[2], r[3]]; k.face([a[0], a[1] - 0.6, 2.35], [b[0], b[1] - 0.6, 2.35], [b[0], b[1], 2.35], [a[0], a[1], 2.35], lime, { cell: 12 }); k.face([a[0], a[1], 2.35], [b[0], b[1], 2.35], [b[0], b[1], 0.5], [a[0], a[1], 0.5], lime, { cell: 12 }); });
      k.at({ at: [72, 57.4, 2.2], lean: 90 }, function () { k.lathe([[2, 0], [2, 0.25], [1.5, 0.3], [0.02, 0.36]], 0, 0, lime, { n: 14 }); });
      k.fine(24, function () { k.hip({ u: [0, 131], o: [-60, 0], y: 65.2, rise: 12, over: 1.6, m: copper, trim: gutter }); });
    });
    wallAt(k, [-132.2, -252.6], [-107.1, -197.6], function (L) { var w = []; [36, 48].forEach(function (y) { each(4, function (j) { w.push({ u: 6 + j * 13.4, y: y, w: 5, h: 8, kind: "fixed", cols: 2, rows: 2, frame: white, sill: false, blind: 1, lit: j === 2 && y < 40 ? 0.8 : 0 }); }); }); k.wall({ u: [0, L], y: [4, 65.2], m: brick, windows: w, cell: 18 }); });

    // the glass entry at the hall's left side, a thin pale roof on it
    var G0 = [-89.9, -131.6], G1 = [-76.3, -104], G2 = [-61.1, -110.5];
    [[G0, G1], [G1, G2]].forEach(function (g) { wallAt(k, g[0], g[1], function (L) { k.box(0, L, UT - 6, UT - 1, -0.4, 0, lime, { cell: 9 }); k.shop({ u: [0, L], y: [UT - 1, 28.8], frame: iron, parts: ["glass " + L], bulk: 0.3, scene: "lobby", level: 0.95, deep: 24, bars: 4.4 }); }); });
    k.extrude([[-92, -132.5], [-77, -101.6], [-60, -109], [-73, -141]], "y", 28.8, 30.6, gutter, { cell: 9 });
    // the mass of the building behind the hotel wing, seen only from high up
    k.extrude([[8, -206], [54, -128], [79.7, -135], [105.4, -134], [107.4, -120.5], [184.6, -118.9], [206.9, -129.5], [213, -147], [250, -165], [216, -239], [170, -250]], "y", 30, 47, brick, { capm: M.paint("#8b8c90", { rough: 0.95, grime: 0.5 }), cell: 40 });
  }

  // Right of the terrace the wall sinks with a ramp behind it; a second wall holds the ground above, and past its end the grass falls away
  function unionRamp(k, brick) {
    var cap = M.stone("#d0c8b8", { h: 2, long: 4, relief: 0.06 }), white = M.paint("#e7e5dc", { rough: 0.6, grime: 0.25 }), pave = M.pave("#c3b29d", { kind: "slab", size: 4 }), tar = M.pave("#55555a", { kind: "asphalt" }), grass = M.grass("#4d5a2c", { leaves: 0.12 }), i;
    var IN = [[207, -3], [214, 4.6], [225, 10.2], [240, 13.4], [257, 11.6], [275, 6], [295.5, -3.6], [314, -12]], y = 14.7;
    function rampY(u) { return u < 207 ? UT : wallTop(u) - 0.7; }
    terraceWall(k, IN, 8.6, function () { return y + 0.6; }, brick, cap, white, { rail: 2.5 });
    var O = [[212.9, 11.7], [218, 14.4], [225.7, 18.4], [241.1, 21.5], [259, 19.7], [277, 14.3], [297.5, 4.8], [318, -4.2]];
    each(7, function (j) { var a = O[j], b = O[j + 1], c = IN[j + 1], d = IN[j]; quad(k, [a[0], rampY(a[0]), a[1]], [b[0], rampY(b[0]), b[1]], [c[0], rampY(b[0]), c[1]], [d[0], rampY(a[0]), d[1]], pave, UP, { cell: 9 }); });
    // the yard behind it, before the wing's end
    var Y = [[[226, 9.5], [229, -2]], [[240, 12.6], [240, -2.5]], [[257, 10.8], [249, -6]], [[275, 5.2], [246, -22]], [[295.5, -4.4], [262, -82]], [[314, -12.8], [283, -93]]], YY = [UT - 0.6, 14, 12.2, 11, 10.2, 9.4];
    each(5, function (j) { var a = Y[j], b = Y[j + 1]; quad(k, [a[0][0], YY[j], a[0][1]], [b[0][0], YY[j + 1], b[0][1]], [b[1][0], YY[j + 1], b[1][1]], [a[1][0], YY[j], a[1][1]], tar, UP, { cell: 10 }); });
    var X = [[318, 8, UW, 345, 6], [318, -4.2, 9, 346, -10], [314, -13, 9.4, 346, -30], [300, -52, 9.4, 336, -66], [283, -93, 9.4, 322, -104], [250, -165, 9, 286, -180]];
    each(5, function (j) { var a = X[j], b = X[j + 1]; quad(k, [a[0], a[2] - 0.02, a[1]], [a[3], -0.4, a[4]], [b[3], -0.4, b[4]], [b[0], b[2] - 0.02, b[1]], grass, UP, { cell: 13 }); });
    quad(k, [314, 9.38, -13], [300, 9.38, -52], [283, 9.38, -93], [283.1, 9.38, -92.9], tar, UP, { cell: 12 });
  }

  T.model("union-river", { w: 283, h: 79.6, d: 255, cell: 6 }, function (k) {
    k.plot = [0, 0, 900, 900]; k.lit = 0.2; LAYER = 6.4; var brick = M.brick("#77453a", { h: 0.222, long: 3, mortar: 0.3, vary: 0.45 });
    k.group(function () { unionGround(k); unionTerrace(k, brick); unionRamp(k, brick); unionHotel(k, brick); unionHall(k, brick); });
  });

  // A thin film painted over a wall: stains, streaks, patches. draw(c, X, Y, s, r): X and Y turn feet into the drawing's own measure, s is one foot, r gives numbers by chance
  function film(k, u0, u1, y0, y1, o, res, draw, q) {
    q = q || {}; k.sign({ cut: true, u: u0, y: y0, w: u1 - u0, h: y1 - y0, o: o, lift: 0.04, res: res, plane: q.plane, cell: q.cell || 12, color: q.color || "#6a5a4c", power: 0, halo: 0, draw: function (c, w, h) { var s = w / (u1 - u0); draw(c, function (u) { return (u - u0) * s; }, function (y) { return h - (y - y0) * s; }, s, T.random(q.seed || 7)); } });
  }
  function dab(c, x, y, a, b, rgb, al) { c.save(); c.translate(x, y); c.scale(a, b); var g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, "rgba(" + rgb + "," + al + ")"); g.addColorStop(0.55, "rgba(" + rgb + "," + al * 0.55 + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
  function streak(c, x, y0, y1, w, rgb, al) { var g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, "rgba(" + rgb + "," + al + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = g; c.fillRect(x - w / 2, y0, w, y1 - y0); }

  // Small panes: flat bars laid on a window. n: [across, up]; z: where the glass lies
  function panes(k, q, n, m, z) { var i, f = 0.07; for (i = 1; i < n[0]; i++) { var u = q.u + q.w * i / n[0]; k.face([u - f, q.y, z], [u + f, q.y, z], [u + f, q.y + q.h, z], [u - f, q.y + q.h, z], m, FLAT); } for (i = 1; i < n[1]; i++) { var y = q.y + q.h * i / n[1]; k.face([q.u, y - f, z + 0.02], [q.u + q.w, y - f, z + 0.02], [q.u + q.w, y + f, z + 0.02], [q.u, y + f, z + 0.02], m, FLAT); } }
  // The two upper corners of a square opening filled in, so that it ends in an arch
  function roundTop(k, q, rise, m, o) { var top = q.y + q.h, a = k.bow(q.u, q.u + q.w, top - rise, rise, 6), i; for (i = 0; i < 6; i++) k.face([a[i][0], a[i][1], o], [a[i + 1][0], a[i + 1][1], o], [a[i + 1][0], top + 0.01, o], [a[i][0], top + 0.01, o], m, FLAT); }

  var HY = {};

  // ---------- the hydraulics laboratory from the river: red brick on a stained concrete wall that stands in the water below the dam
  // y = 0 is the lower river, the brick begins at 30. Measured through a camera fitted to one photograph from the far bank: every window is where it is there.
  T.model("hydraulics-river", { w: 182, h: 100, d: 39, cell: 6 }, function (k) {
    k.plot = [0, 0, 900, 900]; k.lit = 0; LAYER = 6.4;
    var B = 30, F = 6.7, brick = M.brick("#7c4a3d", { h: 0.223, long: 3, mortar: 0.42, vary: 0.8 }), weave = M.brick("#74443a", { h: 0.45, long: 1, stack: true, mortar: 0.75, vary: 0.9 }), slot = M.paint("#2b1d19", { rough: 1 }), pale = M.stone("#cbc1ae", { h: 2, long: 3, relief: 0.06 }), panel = M.stone("#a9aaa3", { h: 0.62, long: 1.05, relief: 0.6 }), steel = M.paint("#737b7e", { rough: 0.5 }), roofM = M.paint("#33343b", { rough: 0.95, grime: 0.5 }), conc = M.stone("#8f867b", { h: 8.6, long: 300, relief: 0.02 }), conc2 = M.paint("#a1988b", { rough: 1, grime: 0.6 }), ledge = M.paint("#a79e90", { rough: 0.95, grime: 0.5 });
    var S = 0.189, WG = -0.1, TW = WG + F;                                                       // the wall leans back by S; where its face is level with the foot of the brick

    // One opening from floor to floor: a dark steel window below, a pale panel, a window above, and so on. parts: [[bottom, top, "w" or "p", lit], ...] above the brick's foot
    function column(u, w, parts, o, deep, n) {
      parts.forEach(function (p) { var y = B + p[0], h = p[1] - p[0], z = o - deep; if (p[2] === "p") { k.face([u, y, z + 0.16], [u + w, y, z + 0.16], [u + w, y + h, z + 0.16], [u, y + h, z + 0.16], panel, { cell: 20 }); k.box(u, u + w, y + h, y + h + 0.38, z, z + 0.42, pale, { skip: "left right", cell: 20 }); return; } var q = { u: u, y: y, w: w, h: h, kind: "fixed", frame: steel, fw: 0.13, sill: false, deep: deep - 0.12, blind: p[4] || 0, lit: p[3] || 0, hue: 0.4 }; k.window(q, o); panes(k, q, n || [2, Math.round(h / 1.55)], steel, z + 0.1); });
    }
    function hole(u, w, a, b, deep, m) { if (m === slot) k.face([u, B + a, 0.02 - deep], [u + w, B + a, 0.02 - deep], [u + w, B + b, 0.02 - deep], [u, B + b, 0.02 - deep], slot, FLAT); return { u: u, y: B + a, w: w, h: b - a, deep: deep, m: m }; }

    // A wing: s is measured from its outer end. at: that end, dir: 1 when it runs to the right from there, L: its length, lit: which windows burn
    function wing(at, dir, L, lit) {
      function U(s, w) { return dir > 0 ? at + s : at - s - w; }
      function span(a, b) { return dir > 0 ? [at + a, at + b] : [at - b, at - a]; }
      var ends = [[0, 12.5, 5, 4.4], [45.5, L, 50.1, 49.55]], mid = span(12.5, 45.5), R = -0.4;
      ends.forEach(function (e, n) {
        var a = { u: U(e[2], 3.15), y: B + 26.15, w: 3.15, h: 6.25, kind: "fixed", frame: steel, fw: 0.13, sill: false, deep: 0.9, blind: 0, lit: lit === n + 7 ? 1 : 0, hue: 0.4 };
        k.wall({ u: span(e[0], e[1]), y: [B + 2.6, B + 38.35], m: brick, windows: [a], holes: [hole(U(e[3], 1.15), 1.15, 2.7, 22.8, 0.9, slot), hole(U(e[3] + 2.3, 1.1), 1.1, 2.7, 22.8, 0.9, slot)], cell: 14 }); roundTop(k, a, 1.57, brick, 0.01); panes(k, a, [2, 4], steel, -0.78); k.box(a.u - 0.35, a.u + a.w + 0.1, B + 25.75, B + 26.15, -0.2, 0.22, pale, FLAT);
        film(k, a.u - 1.4, a.u + 3.5, B + 24.8, B + 37.6, 0.012, 13, function (c, X, Y, s) {          // the brick scroll over it
          function line(p, w, col) { c.strokeStyle = col; c.lineWidth = w * s; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); p.forEach(function (q, i) { c[i ? "lineTo" : "moveTo"](X(a.u + q[0]), Y(B + q[1])); }); c.stroke(); }
          [[0.14, 0.12, "rgba(196,140,118,.55)"], [0, 0, "rgba(38,20,16,.86)"]].forEach(function (g) { function sh(p) { return p.map(function (q) { return [q[0] + g[0], q[1] + g[1]]; }); } line(sh([[-0.95, 25.1], [-0.95, 33.4], [-0.75, 34.2], [-0.2, 34.65], [0.35, 34.6]]), 0.24, g[2]); line(sh([[0.75, 37.2], [1.35, 36.5], [2.05, 35.3], [2.45, 34.5]]), 0.42, g[2]); line(sh([[2.45, 34.6], [3.1, 33.4]]), 0.3, g[2]); line(sh([[1.75, 34.2], [2.4, 34.7], [3.1, 34.3]]), 0.3, g[2]); line(sh([[2.3, 34.3], [1.9, 33]]), 0.26, g[2]); });
        });
        var c = span(e[0], e[1]); k.box(c[0] - 0.15, c[1] + 0.15, B + 38.2, B + 38.75, -1.2, 0.25, pale, { all: true, cell: 26 });
      });
      var tall = [], arcs = []; each(6, function (i) { var u = U(13.6 + 5.53 * i, 3.1); tall.push(hole(u, 3.1, 2.7, 22.6, 1.35, brick)); arcs.push({ u: u + 0.05 * dir, y: B + 26.15, w: 3.1, h: 6.2, kind: "fixed", frame: steel, fw: 0.13, sill: false, deep: 0.9, blind: 0, lit: lit === i + 20 ? 1 : 0, hue: 0.4 }); });
      k.wall({ u: mid, y: [B + 2.6, B + 37.9], o: R, m: brick, holes: tall, windows: arcs, cell: 16 }); arcs.forEach(function (a) { roundTop(k, a, 1.55, brick, R + 0.01); panes(k, a, [2, 4], steel, R - 0.78); });
      tall.forEach(function (h, i) { column(h.u, h.w, [[2.7, 11.6, "w", i === lit ? 0.9 : 0], [11.6, 14.5, "p"], [14.9, 22.6, "w", i === lit || i === lit + 1 ? 0.9 : 0]], R, 1.3); });
      [mid[0], mid[1]].forEach(function (u, i) { k.face([u, B + 2.6, i ? 0 : R], [u, B + 2.6, i ? R : 0], [u, B + 38, i ? R : 0], [u, B + 38, i ? 0 : R], brick, { cell: 40 }); });
      k.box(mid[0] + 0.3, mid[1] - 0.3, B + 25.65, B + 26.15, R - 0.1, R + 0.3, pale, { skip: "left right", cell: 20 }); k.box(mid[0], mid[1], B + 37.65, B + 38.2, -1.2, 0.1, pale, { skip: "left right back", cell: 26 });
      apart(k, 9, function () { k.box(mid[0], mid[1], B + 37.2, B + 37.66, R, -0.05, brick, { skip: "left right top", cell: 26 }); k.group(function () { each(17, function (i) { var u = mid[0] + 0.55 + i * 1.95; k.box(u, u + 0.95, B + 36.6, B + 37.2, R, -0.07, brick, { skip: "top", cell: 40 }); }); }); });
      // foot: a band of pale stone on a low plinth
      var a = span(0, L); k.box(a[0], a[1], B, B + 2.15, -0.3, 0.12, brick, { skip: "bottom left right", cell: 20 }); k.box(a[0], a[1], B + 2.1, B + 2.62, -1.2, 0.28, pale, { skip: "left right", cell: 26 });
      k.face([a[0] + 1.3, B + 37, -1.3], [a[1] - 1.3, B + 37, -1.3], [a[1] - 1.3, B + 37, dir > 0 ? -36 : -31], [a[0] + 1.3, B + 37, dir > 0 ? -36 : -31], roofM, { cell: 20 }); k.face([a[1], B + 36.9, -1.1], [a[0], B + 36.9, -1.1], [a[0], B + 38.3, -1.1], [a[1], B + 38.3, -1.1], brick, { cell: 40 });
    }
    wing(0, 1, 61.8, 3); wing(163, -1, 58.5, 1);
    // the wings' outer ends: a low gable, four round-headed windows on one sill, four tall ones below
    function end(D) {
      var arcs = [], tall = []; each(4, function (i) { arcs.push({ u: 5.9 + i * 5.1, y: B + 26.1, w: 2.9, h: 6.1, kind: "fixed", frame: steel, fw: 0.13, sill: false, deep: 0.8, blind: 0, lit: i === 2 && D > 33 ? 0.9 : 0, hue: 0.4 }); tall.push({ u: 5.9 + i * 5.1, y: B + 3, w: 2.9, h: 19.4, kind: "fixed", frame: steel, fw: 0.13, sill: false, deep: 0.8, blind: 0, lit: 0 }); });
      k.wall({ u: [0, D], y: [B, B + 37.9], m: brick, windows: arcs.concat(tall), cell: 18 }); arcs.forEach(function (a) { roundTop(k, a, 1.45, brick, 0.01); panes(k, a, [2, 4], steel, -0.68); }); tall.forEach(function (a) { panes(k, a, [2, 11], steel, -0.68); k.box(a.u, a.u + a.w, B + 11.6, B + 14.7, -0.75, -0.5, panel, { skip: "left right", cell: 20 }); }); k.box(5.4, 25, B + 25.7, B + 26.1, -0.1, 0.3, pale, { skip: "left right", cell: 20 });
      k.extrude([[0, B + 37.9], [D, B + 37.9], [D, B + 38.3], [D / 2, B + 40.1], [0, B + 38.3]], "o", -1, 0, brick, { caps: true, open: [0, 1, 4], cell: 20 }); [[0, 38.3, D / 2, 40.1], [D / 2, 40.1, D, 38.3]].forEach(function (g) { k.face([g[0], B + g[1], 0.2], [g[2], B + g[3], 0.2], [g[2], B + g[3] + 0.5, 0.2], [g[0], B + g[1] + 0.5, 0.2], pale, { cell: 26 }); k.face([g[0], B + g[1] + 0.5, 0.2], [g[2], B + g[3] + 0.5, 0.2], [g[2], B + g[3] + 0.5, -1.1], [g[0], B + g[1] + 0.5, -1.1], pale, { cell: 26 }); });
    }
    k.at({ at: [0, 0, -36.5], turn: -90 }, function () { end(36.5); }); k.at({ at: [163, 0, 0], turn: 90 }, function () { end(31.5); });
    walls(k, [[163, -31.5], [104.5, -31.5]], B, B + 38.4, brick, { cell: 40 }); walls(k, [[61.8, -36.5], [0, -36.5]], B, B + 38.4, brick, { cell: 40 });

    // The tower. face(L, all): one side of it, all: with every floor, else only the two that show above the wings
    function tower(L, all) {
      var c = L / 2, lo = all ? B + 2.6 : B + 36.5, one = all ? [[2.8, 11.7, 0], [14.9, 22.3, 0], [25.5, 33, 0], [38.3, 44.3, 0], [47.6, 53.6, 0.75]] : [[38.3, 44.3, 0], [47.6, 53.6, 0.75]], R = -0.9;
      [[0, c - 9.9, c - 17.3, 2], [c + 9.9, L, c + 14.25, 3]].forEach(function (e, n) {
        var ws = one.map(function (r, i) { return { u: e[2], y: B + r[0], w: 3, h: r[1] - r[0], kind: "fixed", frame: steel, fw: 0.13, sill: false, deep: 0.95, blind: 0, lit: all && i === e[3] ? 0.95 : 0, hue: 0.45, rise: r[2] }; });
        k.wall({ u: [e[0], e[1]], y: [lo, B + 58.7], m: brick, windows: ws, cell: 16 }); ws.forEach(function (q, i) { panes(k, q, [2, Math.round(q.h / 1.5)], steel, -0.83); if (q.rise) roundTop(k, q, q.rise, brick, 0.01); if (!all || i) k.box(q.u - 0.3, q.u + q.w + 0.3, q.y - 0.4, q.y, -0.3, 0.24, pale, { cell: 30 }); });
        if (all) k.arch(e[2], e[2] + 3, B + 52.85, 0.75, 0.42, 0, 0.16, brick); k.face([e[2] + 1.42, B + 54.7, 0.03], [e[2] + 1.58, B + 54.7, 0.03], [e[2] + 1.58, B + 58.7, 0.03], [e[2] + 1.42, B + 58.7, 0.03], slot, FLAT);
        k.box(e[0] - (n ? 0 : 0.2), e[1] + (n ? 0.2 : 0), B + 58.7, B + 59.25, -1.2, 0.25, pale, { all: true, cell: 30 });
      });
      var cols = [[c - 8.85, 3], [c - 2.4, 5], [c + 6.2, 2.85]], hs = []; cols.forEach(function (q) { if (all) hs.push(hole(q[0], q[1], 2.7, 33, 1.2, brick)); hs.push(hole(q[0], q[1], 38.1, 53.4, 1.2, brick)); });
      k.wall({ u: [c - 9.9, c + 9.9], y: [lo, B + 54], o: R, m: brick, holes: hs, cell: 18 }); k.face([c - 9.9, B + 54, R], [c + 9.9, B + 54, R], [c + 9.9, B + 59.7, R], [c - 9.9, B + 59.7, R], weave, { cell: 26 });
      if (all) cols.forEach(function (q) { each(5, function (i) { k.box(q[0], q[0] + q[1], B + 33.6 + i * 0.92, B + 34.05 + i * 0.92, R, R + 0.22, brick, { skip: "left right", cell: 40 }); }); });
      cols.forEach(function (q, i) {
        var wide = i === 1 ? 3 : 2, up = [[38.1, 44.2, "w", all && i === 1 ? 0.9 : 0], [44.2, 46.9, "p"], [47.3, 53.4, "w", 0]]; if (all) column(q[0], q[1], [[2.7, 11.6, "w", 0], [11.6, 14.4, "p"], [14.8, 22.3, "w", i === 0 ? 0.9 : 0], [22.3, 25, "p"], [25.4, 33, "w", i ? 0.95 : 0]], R, 1.15, i === 1 ? [4, 6] : null); column(q[0], q[1], up, R, 1.15, i === 1 ? [4, 4] : null); roundTop(k, { u: q[0], y: B + 47.3, w: q[1], h: 6.1 }, wide === 3 ? 1.1 : 0.7, brick, R + 0.01);
      });
      // slim brick ribs between the columns, in pairs, that run up past the coping
      [[-9.9, -9.2, 59.9], [-5.2, -4.2, 61.1], [-3.45, -2.5, 61.1], [3.3, 4.3, 61.1], [5.05, 6.05, 61.1], [9.2, 9.9, 59.9]].forEach(function (r) { k.box(c + r[0], c + r[1], lo, B + r[2], R, 0.3, brick, { skip: "bottom top", cell: 34 }); k.box(c + r[0] - 0.08, c + r[1] + 0.08, B + r[2], B + r[2] + 0.35, R - 0.3, 0.4, pale, { all: true, skip: "bottom", cell: 40 }); });
      k.box(c - 9.9, c + 9.9, B + 59.7, B + 60.05, -1.6, R + 0.2, pale, { cell: 40 });
      k.box(c - 14.9, c + 14.9, B + 58, B + 61, -2.9, -1.9, brick, { all: true, skip: "bottom", cell: 30 }); k.box(c - 15.05, c + 15.05, B + 61, B + 61.45, -3.05, -1.75, pale, { all: true, cell: 40 });
      if (all) { k.box(0, L, B, B + 2.15, -0.3, 0.14, brick, { skip: "bottom left right", cell: 20 }); k.box(-0.2, L + 0.2, B + 2.1, B + 2.62, -1.2, 0.28, pale, { skip: "left right", cell: 26 }); }
    }
    var TL = 61.8, TR = 104.5, TB = F - 45.5;
    k.at({ at: [TL, 0, F] }, function () { tower(TR - TL, true); }); k.at({ at: [TL, 0, TB], turn: -90 }, function () { tower(45.5); }); k.at({ at: [TR, 0, F], turn: 90 }, function () { tower(45.5); }); walls(k, [[TR, TB], [TL, TB]], B, B + 59.2, brick, { cell: 40 });
    [[TL, -90, 0], [TR, 90, 1]].forEach(function (e) { k.at(e[2] ? { at: [e[0], 0, F], turn: 90 } : { at: [e[0], 0, 0], turn: -90 }, function () { k.wall({ u: [0, F], y: [B, B + 38.8], m: brick, holes: [2.8, 14.9, 25.5].map(function (y) { return hole(e[2] ? 3.6 : F - 5.6, 1.9, y, y + 7.4, 0.7, slot); }), cell: 20 }); }); });
    k.face([TL + 1.3, B + 58, F - 1.3], [TR - 1.3, B + 58, F - 1.3], [TR - 1.3, B + 58, TB + 1], [TL + 1.3, B + 58, TB + 1], roofM, { cell: 8 });
    // its crown: brick piers and dark louvers by turns under stepped copings
    var CU = [69.6, 98.2], CO = [-30.2, -0.1], louv = M.metal("#40474a", { rib: 0.62, across: true, rough: 0.7 });
    function crown(L) { var t = 4.6, p = [[0, 4.1, 69.45], [L / 2 - 5.4, L / 2 + 5.4, 69.6], [L - 4.1, L, 69.8]]; k.face([0, B + 58, -0.5], [L, B + 58, -0.5], [L, B + 68.6, -0.5], [0, B + 68.6, -0.5], louv, { cell: 30 }); k.box(4, L - 4, B + 68.5, B + 68.95, -1.3, -0.3, pale, { cell: 40 }); p.forEach(function (r) { k.box(r[0], r[1], B + 58, B + r[2] - 0.35, -0.5, 0, brick, { skip: "bottom top", cell: 26 }); k.box(r[0] - 0.12, r[1] + 0.12, B + r[2] - 0.38, B + r[2] + 0.05, -1.3, 0.16, pale, { all: true, cell: 40 }); }); k.box(L / 2 - 0.12, L / 2 + 0.12, B + 61.6, B + 69.2, 0, 0.16, pale, { skip: "bottom top", cell: 40 }); }
    k.at({ at: [CU[0], 0, CO[1]] }, function () { crown(28.6); }); k.at({ at: [CU[0], 0, CO[0]], turn: -90 }, function () { crown(30.1); }); k.at({ at: [CU[1], 0, CO[1]], turn: 90 }, function () { crown(30.1); }); k.at({ at: [CU[1], 0, CO[0]], turn: 180 }, function () { crown(28.6); });
    k.face([CU[0] + 1.4, B + 68.4, CO[1] - 1.4], [CU[1] - 1.4, B + 68.4, CO[1] - 1.4], [CU[1] - 1.4, B + 68.4, CO[0] + 1.4], [CU[0] + 1.4, B + 68.4, CO[0] + 1.4], roofM, { cell: 26 }); k.rod([93.4, B + 68, -3.4], [93.4, B + 76, -3.4], 0.09, steel, { n: 4 }); k.rod([95.6, B + 68, -5], [95.6, B + 73.4, -5], 0.07, steel, { n: 4 });
    HY.link(k, { B: B, brick: brick, pale: pale, steel: steel, roof: roofM, ledge: ledge, conc: conc, conc2: conc2, slot: slot });
    HY.river(k, { B: B, F: F, S: S, WG: WG, TW: TW, ledge: ledge, conc: conc, conc2: conc2, slot: slot, steel: steel });
  });

  // The one-story link at its right: a big arched window between two low piers, on a wall of its own
  HY.link = function (k, q) {
    var B = q.B, w = { u: 170, y: B + 3.4, w: 8, h: 7.1, kind: "fixed", frame: q.steel, fw: 0.2, sill: false, deep: 0.8, blind: 0, lit: 0.8, hue: 0.42 }, i;
    k.at({ at: [0, 0, -12] }, function () {
      k.wall({ u: [166.8, 181.7], y: [B + 2, B + 16.3], o: -0.8, m: q.brick, windows: [w], cell: 12 }); roundTop(k, w, 1.7, q.brick, -0.78); panes(k, w, [4, 5], q.steel, -1.48); k.arch(170, 178, B + 8.8, 1.7, 0.9, -0.8, -0.62, q.brick); k.box(169.5, 178.2, B + 2.5, B + 3.4, -0.9, -0.3, q.pale, FLAT);
      k.box(166.6, 181.9, B + 16.2, B + 16.75, -2, -0.6, q.pale, { all: true, cell: 30 }); [[165.2, 169.5], [178.2, 182]].forEach(function (r) { k.box(r[0], r[1], B + 2, B + 14.4, -0.8, 0, q.brick, { skip: "bottom", cell: 14 }); k.box(r[0] - 0.12, r[1] + (r[1] < 181 ? 0.12 : 0), B + 14.35, B + 14.85, -1.2, 0.16, q.pale, { all: true, cell: 30 }); });
      k.box(165.2, 182, B, B + 1.55, -0.8, 0.12, q.brick, { skip: "bottom", cell: 20 }); k.box(165.1, 182, B + 1.5, B + 2, -1.4, 0.26, q.pale, { cell: 26 });
      walls(k, [[182, 0], [182, -22], [165.2, -22], [165.2, 0]], B, B + 14.4, q.brick, { cell: 20 }); walls(k, [[181.7, -0.8], [181.7, -21.6], [166.8, -21.6], [166.8, -0.8]], B + 14.4, B + 16.3, q.brick, { cell: 30 }); k.face([166.8, B + 15.6, -0.8], [181.7, B + 15.6, -0.8], [181.7, B + 15.6, -21.6], [166.8, B + 15.6, -21.6], q.roof, { cell: 20 });
      // the narrow way in between it and the wing, under a carved lintel
      k.face([163, B, -5], [165.2, B, -5], [165.2, B + 14, -5], [163, B + 14, -5], q.slot, FLAT); k.box(163, 165.2, B + 11.6, B + 14, -1.6, -0.3, q.pale, FLAT); k.face([163, B, 0], [165.2, B, 0], [165.2, B, -5], [163, B, -5], q.conc2, FLAT);
      // concrete below: a ledge, a pale panel, a dark slot with a pipe in it, the old dam wall
      k.box(163, 182, B - 0.9, B, -0.5, 0.35, q.ledge, { skip: "left", cell: 26 }); k.box(163, 182, B - 1.9, B - 0.9, -0.5, 0.18, q.ledge, { skip: "left top", cell: 26 }); k.face([163, B - 9, 0], [182, B - 9, 0], [182, B - 1.9, 0], [163, B - 1.9, 0], q.conc, { cell: 12 }); k.box(172.1, 178.1, B - 8.6, B - 2.8, 0, 0.12, q.conc2, FLAT); k.box(178.3, 182, B - 8.4, B - 2, 0, 0.5, q.conc, { cell: 20 }); k.box(163.4, 171.6, B - 8.4, B - 2, 0, 0.5, q.conc, { cell: 20 });
      k.box(163, 182, B - 10.4, B - 9, -1.8, -1.6, q.slot, { cell: 30 }); k.face([163, B - 10.4, -0.1], [182, B - 10.4, -0.1], [182, B - 10.4, -1.8], [163, B - 10.4, -1.8], q.conc2, { cell: 30 }); k.face([163, 0, 0.9], [182, 0, 0.9], [182, B - 10.4, 0], [163, B - 10.4, 0], q.conc, { cell: 12 }); [11.6, 12.5].forEach(function (y) { k.rod([163, B - y, 0.45], [182, B - y, 0.45], 0.2, q.steel, { n: 5 }); });
      k.face([182, 0, 0.9], [182, 0, -30], [182, B, -30], [182, B, 0], q.conc, { cell: 16 });
      film(k, 163, 182, 2, B - 10.6, 0.5, 8, function (c, X, Y, s, r) { for (var i = 0; i < 9; i++) dab(c, X(163 + 19 * r()), Y(3 + 14 * r()), s * (2 + 5 * r()), s * (0.5 + 1.2 * r()), r() < 0.5 ? "60,50,40" : "150,112,72", 0.18 + 0.2 * r()); [8, 13.6, 17].forEach(function (y) { c.fillStyle = "rgba(48,40,34,.4)"; c.fillRect(0, Y(y), s * 19, Math.max(1, s * 0.14)); }); for (i = 0; i < 20; i++) streak(c, X(163 + 19 * r()), Y(19), Y(19 - 3 - 9 * r()), s * (0.3 + 0.8 * r()), "50,42,34", 0.12 + 0.16 * r()); }, { seed: 41, plane: function (u, y) { return [u, y, 0.94 - y * 0.0459]; } });
    });
  };

  // The wall in the river: it leans out toward its foot, stained, with a ledge on top, blocked openings and six dark slots; broken stone lies before it
  HY.river = function (k, q) {
    var B = q.B, S = q.S, F = q.F, white = M.paint("#d6d6cf", { rough: 0.7, grime: 0.3 }), tin = M.metal("#a7b0b5", { rib: 0.42, across: true, rough: 0.6 }), rust = M.paint("#5a3524", { rough: 0.9 }), i;
    function at(base, y) { return base - S * y; }
    function con(u0, u1, a, b, base, m, c, o2) { var d = o2 || 0; k.face([u0, B + a, at(base, a) + d], [u1, B + a, at(base, a) + d], [u1, B + b, at(base, b) + d], [u0, B + b, at(base, b) + d], m || q.conc, { cell: c || 15 }); }
    // left wing, with the yard's wall that runs on at its left: six dark slots under the ledge
    var sl = [[12.8, 16.3], [18.5, 21.8], [24, 27.2], [29.7, 32.9], [35.1, 38.3], [40.7, 44]], from = -30; sl.concat([[61.8, 61.8]]).forEach(function (r) { con(from, r[0], -6.4, -1.8, q.WG); from = r[1]; }); con(-30, 61.8, -30, -6.4, q.WG);
    sl.forEach(function (r) { var a = at(q.WG, -6.4) + 0.01, b = at(q.WG, -1.8) + 0.01, z = -2.6, u = r[0] - 0.02, v = r[1] + 0.02, y = B - 6.42, t = B - 1.78; k.face([u, y, z], [v, y, z], [v, t, z], [u, t, z], q.slot, FLAT); k.face([u, y, a], [u, y, z], [u, t, z], [u, t, b], q.conc, FLAT); k.face([v, y, z], [v, y, a], [v, t, b], [v, t, z], q.conc, FLAT); k.face([u, y, a], [v, y, a], [v, y, z], [u, y, z], q.conc2, FLAT); });
    // the tower's part with its two sides, the right wing's part, that spreads at its free end
    con(61.8, 104.5, -30, -1.8, q.TW); k.face([104.5, B - 30, at(q.TW, -30)], [104.5, B - 30, at(q.WG, -30)], [104.5, B - 1.8, at(q.WG, -1.8)], [104.5, B - 1.8, at(q.TW, -1.8)], q.conc, { cell: 12 }); k.face([61.8, B - 30, at(q.WG, -30)], [61.8, B - 30, at(q.TW, -30)], [61.8, B - 1.8, at(q.TW, -1.8)], [61.8, B - 1.8, at(q.WG, -1.8)], q.conc, { cell: 12 });
    k.face([104.5, 0, at(q.WG, -30)], [167.7, 0, at(q.WG, -30)], [163.5, B - 1.8, at(q.WG, -1.8)], [104.5, B - 1.8, at(q.WG, -1.8)], q.conc, { cell: 14 }); k.face([167.7, 0, at(q.WG, -30)], [167.7, 0, -14], [163.5, B - 1.8, -14], [163.5, B - 1.8, at(q.WG, -1.8)], q.conc, { cell: 12 }); k.face([163.62, B - 1.85, 0.4], [163.62, B - 1.85, -14], [163.62, B, -14], [163.62, B, 0.4], q.ledge, { cell: 20 }); k.face([163, B, 0.4], [163.62, B, 0.4], [163.62, B, -14], [163, B, -14], q.ledge, FLAT);
    // the ledge
    [[-30, 61.8, 0], [104.5, 163.35, 0], [61.8, 104.5, F]].forEach(function (r) { k.box(r[0] - (r[2] ? 0.2 : 0), r[1] + (r[2] || r[1] > 160 ? 0.27 : 0), B - 0.95, B, r[2] - (r[2] ? F : 0.5), r[2] + 0.4, q.ledge, { cell: 24 }); k.box(r[0], r[1], B - 1.85, B - 0.95, r[2] - (r[2] ? F : 0.5), r[2] + 0.24, q.ledge, { cell: 24, skip: "top" }); });
    // twelve blocked openings, a white edge at either side of each
    [[4.1, 0], [15.7, 0], [26.2, 0], [36.9, 0], [48.6, 0], [64.9, 1], [75.1, 1], [85.6, 1], [95.7, 1], [107.8, 0], [118.1, 0], [128.4, 0]].forEach(function (r) { var b = r[1] ? q.TW : q.WG; apart(k, 8, function () { con(r[0], r[0] + 4.9, -14, -10, b, tin, 40, 0.09); }); apart(k, 10, function () { con(r[0] - 0.1, r[0] + 0.34, -14.1, -9.9, b, white, 40, 0.16); con(r[0] + 4.56, r[0] + 5, -14.1, -9.9, b, white, 40, 0.16); }); });
    // the newer footing under a long crack
    function footing(pts, base) { apart(k, 12, function () { each(pts.length - 1, function (i) { var a = pts[i], b = pts[i + 1], d = 0.75; k.face([a[0], 0, at(base, -30) + d], [b[0], 0, at(base, -30) + d], [b[0], B + b[1], at(base, b[1]) + d], [a[0], B + a[1], at(base, a[1]) + d], q.conc2, { cell: 14 }); quad(k, [a[0], B + a[1], at(base, a[1]) + d], [b[0], B + b[1], at(base, b[1]) + d], [b[0], B + b[1], at(base, b[1])], [a[0], B + a[1], at(base, a[1])], q.conc2, UP, { cell: 14 }); }); }); }
    footing([[104.5, -20.8], [120.4, -20.7], [131.3, -21.9], [137, -21.2], [149.4, -23.2], [158.6, -24.9], [167.2, -25.4]], q.WG); footing([[61.8, -20.8], [70, -20.9], [84, -21.2], [94, -21.6], [104.6, -22.2]], q.TW);
    k.rod([137, B - 27, 6.4], [136.8, B - 16, 5], 0.32, rust, { n: 6 }); k.rod([61.4, B - 0.5, 0.6], [61.2, B - 20, 4], 0.22, rust, { n: 5 });

    // what sixty years of water have done to it
    function stains(u0, u1, base, seed, more) {
      film(k, u0, u1, -22, -1.9, 0, 9, function (c, X, Y, s, r) {
        var i, u, W = u1 - u0; c.fillStyle = "rgba(92,78,62,.16)"; c.fillRect(0, 0, W * s, 21 * s); for (i = 0; i < W * 0.55; i++) dab(c, X(u0 + W * r()), Y(-3 - 18 * r()), s * (2 + 6 * r()), s * (1.5 + 4 * r()), r() < 0.66 ? "58,48,39" : "178,168,150", 0.16 + 0.2 * r());
        for (i = 0; i < W * 1.7; i++) { u = u0 + W * r(); var a = r() < 0.7 ? -1.9 : -2 - 12 * r(); streak(c, X(u), Y(a), Y(a - 3 - 15 * r() * r()), s * (0.2 + 1.4 * r() * r()), r() < 0.8 ? "46,38,31" : "200,192,176", 0.14 + 0.26 * r()); }
        [[-8.6, "206,200,186", 0.34], [-17.2, "206,200,186", 0.38], [-7.1, "52,44,36", 0.2], [-20.2, "52,44,36", 0.3]].forEach(function (l) { for (u = u0; u < u1; u += 1.6 + 3 * r()) if (r() < 0.8) dab(c, X(u), Y(l[0] + 0.25 * r()), s * (1.6 + 3.4 * r()), s * (0.16 + 0.16 * r()), l[1], l[2] * (0.4 + 0.7 * r())); });
        if (more) more(c, X, Y, s, r);
      }, { seed: seed, cell: 26, plane: function (u, y) { return [u, B + y, at(base, y) + 0.05]; } });
    }
    function lime(list) { return function (c, X, Y, s, r) { list.forEach(function (p) { each(4, function () { streak(c, X(p[0] + p[2] * r()), Y(p[1]), Y(p[1] - 1.5 - 4.5 * r()), s * (0.14 + 0.4 * r()), "222,217,204", 0.45 + 0.35 * r()); }); }); }; }
    stains(-30, 61.8, q.WG, 11, function (c, X, Y, s, r) { [[44.2, -14.2, 3.4, 4], [40, -7.6, 3.2, 1.2], [9.6, -9, 1.6, 6]].forEach(function (p) { each(3, function (j) { dab(c, X(p[0] + p[2] * (0.3 + 0.2 * j)), Y(p[1] - p[3] * 0.1 * j), s * p[2] * (0.75 - 0.12 * j), s * p[3] * (0.7 - 0.1 * j), "190,178,158", 0.34); }); }); dab(c, X(56), Y(-9), s * 4, s * 9, "46,40,34", 0.3); dab(c, X(60.6), Y(-8), s * 1.6, s * 10, "30,25,22", 0.62); });
    stains(61.8, 104.5, q.TW, 12, lime([[80, -10, 2.4], [86.4, -14.1, 3.6], [92, -8.8, 1.6], [96, -14.1, 2.2], [101.8, -8, 2.2], [88, -8.8, 3]]));
    stains(104.5, 165, q.WG, 13, function (c, X, Y, s, r) { each(5, function (j) { streak(c, X(129.6 + (j - 2) * 0.55), Y(-2.2 - 0.5 * Math.abs(j - 2)), Y(-10.5 + Math.abs(j - 2)), s * 0.9, "156,102,48", 0.42); }); lime([[107, -14, 5], [118, -14, 5], [128, -14, 5]])(c, X, Y, s, r); [132.9, 134.8].forEach(function (u) { streak(c, X(u), Y(-1.9), Y(-19), s * 0.42, "48,41,34", 0.55); }); [[116, 0.3], [147, 0.24], [156, 0.3], [140, 0.2]].forEach(function (d) { dab(c, X(d[0]), Y(-9), s * 5, s * 9, "50,43,36", d[1]); }); });

    // the yard at its left stands on the same wall: gray cabinets behind a fence
    var deck = M.paint("#9b958a", { rough: 1, grime: 0.6 }), gray = M.metal("#969a97", { rough: 0.6 }), wire = M.paint("#7c8081", { rough: 0.5 }); k.face([-30, B - 0.05, 0.3], [0, B - 0.05, 0.3], [0, B - 0.05, -36], [-30, B - 0.05, -36], deck, { cell: 20 });
    [[-27, 5, 7.4, -9], [-20.5, 4, 6.4, -8], [-14.5, 6, 7.8, -10], [-6.6, 4.4, 6.6, -8.5], [-24, 6, 6.8, -20], [-14, 5, 7.6, -22], [-6, 4, 7, -20]].forEach(function (c) { k.box(c[0], c[0] + c[1], B, B + c[2], c[3] - 4, c[3], gray, { all: true, skip: "bottom", cell: 20 }); });
    k.group(function () { each(6, function (i) { k.rod([-30 + i * 6, B, 0.05], [-30 + i * 6, B + 4, 0.05], 0.07, wire, { n: 4 }); }); [0.4, 2.2, 4].forEach(function (y) { k.rod([-30, B + y, 0.05], [0, B + y, 0.05], 0.05, wire, { n: 4, long: 30 }); k.rod([-30, B + y, 0.05], [-30, B + y, -36], 0.05, wire, { n: 4, long: 36 }); }); });

    // the shore: weeds at the foot of the wall on the left, then broken pale stone down to the water
    var U = [-30, -16, -2, 11, 24, 37, 50, 61, 70, 82, 94, 105, 118, 132, 146, 158, 170, 184], rows = [0, 0.22, 0.48, 0.74, 1], g = [], stone = M.paint("#a0978a", { rough: 1, grime: 0.9 }), weeds = M.grass("#5d5f38", { leaves: 0 }), wood = M.grass("#3d3d23", { leaves: 0.05 });
    function top(u) { return u < 50 ? 8.8 : u < 80 ? mix(8.8, 5.4, (u - 50) / 30) : mix(5.4, 3.6, clamp((u - 80) / 80, 0, 1)); }          // how high the stones lie against the wall
    U.forEach(function (u) { var t = clamp((u - 55) / 60, 0, 1), foot = u > 61.8 && u < 104.6 ? at(q.TW, -26) : u > 164 ? -11 : at(q.WG, -24), y0 = top(u), end = u < 0 ? 27 : mix(28, 20, t); g.push(rows.map(function (r, j) { var n = j && j < 4 ? k.between(-0.45, 0.45) : 0; return [u, mix(y0, t < 0.5 ? -4.4 : -4.2, r < 0.3 ? r * 1.25 : 0.12 + r * 0.88) + n, mix(foot, end, r) + (j && j < 4 ? k.between(-0.8, 0.8) : 0)]; })); });
    sheet(k, g, function (i, j) { return j === 0 && U[i] < 55 ? weeds : stone; });
    // left of the yard the hill comes down to the water, all trees and brush
    function hill(u, o) { var a = [[-98, -5], [-84, 9], [-66, 21], [-48, 27], [-30, 29.6]], i = 0; while (i < 3 && u > a[i + 1][0]) i++; var h = mix(a[i][1], a[i + 1][1], clamp((u - a[i][0]) / (a[i + 1][0] - a[i][0]), 0, 1)), t = clamp((o + 3) / 30, 0, 1); return mix(h, -4.6, Math.pow(t, 0.72)); }
    var hu = [-98, -84, -66, -48, -30.02], ho = [-42, -22, -3, 3, 11, 19, 27.5]; sheet(k, hu.map(function (u, i) { return ho.map(function (o, j) { return [u, hill(u, o) + (i && i < 4 && j < 6 ? k.between(-0.6, 0.6) : 0), o]; }); }), function (i, j) { return j < 4 ? wood : stone; });
    thicket(k, { u: [-91, -31.5], o: function () { return 10; }, h: function (u) { return 11 + 2.5 * Math.sin(u * 0.19); }, d: function () { return 12; }, y: function (u) { return hill(u, 10) - 0.8; }, n: 0.4 }); thicket(k, { u: [-86, -31.5], o: function () { return -4; }, h: function (u) { return 13 + 3 * Math.sin(u * 0.16 + 1); }, d: function () { return 14; }, y: function (u) { return hill(u, -4) - 0.8; }, n: 0.3 });
    farTree(k, { u: -43, o: 0, y: 19, h: 36, w: 29, low: 0.1, leaf: ["#5a6430", "#4a552b", "#66692f", "#3d4826"], n: 11, full: 54, foot: 1 }); farTree(k, { u: -66, o: -8, y: 18, h: 47, w: 35, low: 0.14, leaf: ["#6b6a2f", "#55582c", "#79682c", "#454a28"], n: 12, full: 56 }); farTree(k, { u: -50, o: -30, y: 26, h: 44, w: 34, low: 0.16, leaf: ["#7a622c", "#5e5429", "#69662f", "#4a4827"], n: 9, full: 50 });
    var rock = [M.paint("#bdb3a1", { rough: 1, grime: 0.5 }), M.paint("#a3998a", { rough: 1, grime: 0.6 }), M.paint("#8c8375", { rough: 1, grime: 0.6 })]; k.group(function () { each(84, function (i) {          // slabs of broken stone, tilted this way and that
      var u = k.between(-28, 172), t = clamp((u - 55) / 60, 0, 1), f = k.between(0.16, 0.74), r = i % 9 ? k.between(0.35, 0.8) : k.between(0.9, 1.35), foot = u > 61.8 && u < 104.6 ? at(q.TW, -26) : u > 164 ? -11 : at(q.WG, -24), e = r * k.between(0.45, 0.8), n = [k.between(0.7, 1.2), k.between(0.8, 1.3), k.between(0.7, 1.2), k.between(0.8, 1.3), k.between(0.7, 1.1)];
      k.at({ at: [u, mix(top(u), -4.3, 0.12 + f * 0.88) - 0.1, mix(foot, mix(28, 20, t), f)], turn: k.between(0, 180), roll: k.between(-14, 14), lean: k.between(4, 26) }, function () { k.extrude(n.map(function (g, j) { var a = j * 2 * PI / 5; return [Math.cos(a) * r * g * 1.35, Math.sin(a) * r * g]; }), "y", -0.2, e, rock[i % 3], { caps: "front", cell: 9 }); });
    }); });
    var dry = M.leaf("#6d6a3c", { kind: "needle", sway: 0.5, vary: 0.8 }), leafy = M.leaf("#4a5a2e", { kind: "broad", sway: 0.4, vary: 0.7 }); [[-20, 9], [-8, 10], [6, 8], [18, 9], [30, 10], [41, 9], [52, 7]].forEach(function (w, i) { k.leaves({ at: [w[0], 9.3, at(q.WG, -21) + 1.6], r: [w[1] * 0.66, 1.5, 1.7], n: 40, size: 1.25, m: i === 3 ? leafy : dry, keep: function (p) { return p[1] > 7.6; } }); }); k.leaves({ at: [30.5, 11.8, at(q.WG, -19) + 1.4], r: [3, 3, 1.7], n: 44, size: 1.35, m: leafy, keep: function (p) { return p[1] > 8; } });
  };

  // ---------- the water works: a round white tank, and beside it the long gray treatment plant with its small vents high up; the old brick plant behind
  // Seen over a belt of brush at the water. The tank stands at y = 0, the plant three feet higher. The front line is the plant's nearest corner, 48 feet from the water
  T.model("water-works", { w: 241, h: 60, d: 200, cell: 6 }, function (k) {
    k.plot = [0, 0, 900, 900]; k.lit = 0; LAYER = 5; var i;
    var skin = M.paint("#dad9d0", { rough: 0.6, grime: 0.3 }), knuckle = M.paint("#dedcd3", { rough: 0.6, grime: 0.35 }), rim = M.paint("#c8c7be", { rough: 0.7, grime: 0.4 }), steel = M.paint("#a5a9a8", { rough: 0.5 }), gray = M.paint("#747d86", { rough: 0.85, grime: 0.5 }), gray2 = M.paint("#6b7278", { rough: 0.7, grime: 0.3 }), dark = M.paint("#1e2123", { rough: 0.9 }), edge = M.paint("#d8d6cc", { rough: 0.7, grime: 0.4 }), roofW = M.paint("#c9c8c2", { rough: 0.95, grime: 0.6 }), white = M.paint("#e4e3dc", { rough: 0.6, grime: 0.3 }), grass = M.grass("#4a572d", { leaves: 0.08 }), gravel = M.pave("#9c968a", { kind: "gravel" }), brick = M.brick("#74483a", { h: 0.222, long: 3, mortar: 0.35, vary: 0.6 }), tan = M.brick("#9b8170", { h: 0.222, long: 3, mortar: 0.35, vary: 0.4 });
    var C = [37, -60], R = 35.7, G = 3, P0 = [102.6, -7.5], P1 = [235.1, -0.2], P2 = [240.8, -125.4], P3 = [110.3, -132.2];

    // the ground: level round the tank, a grass bank up to the plant
    var us = [-8, 0, 20, 40, 60, 74, 88, 99, 118, 150, 190, 238, 249], os = [-178, -150, -120, -90, -60, -30, -6, 3, 9]; sheet(k, us.map(function (u) { return os.map(function (o) { var y = G * clamp((u - 78) / 18, 0, 1); if (u < 0 || u > 241) y = -0.4; if (o > 0) y = o > 5 ? -0.4 : y * 0.7; return [u, y + 0.05, o]; }); }), function (i, j) { return us[i] >= 60 && us[i] < 99 && j > 1 && j < 7 ? gravel : grass; });

    // the tank: steel plates in rings, a round shoulder, a very flat cone with a small vent; ladder and hatch are on the far side
    k.lathe([[R, 0], [R, 30.9]], C[0], C[1], skin, { n: 40 }); k.lathe([[R, 30.9], [R - 0.35, 32.1], [R - 1.25, 33.0], [R - 2.6, 33.5], [R - 9, 34.1], [2.2, 34.8]], C[0], C[1], knuckle, { n: 40 }); k.lathe([[1.4, 34.7], [1.4, 35.7], [0.05, 36.1]], C[0], C[1], rim, { n: 12 }); k.lathe([[R + 1.1, 0], [R + 1.1, 0.7], [R, 0.75]], C[0], C[1], rim, { n: 40 });
    k.at({ at: [C[0], 0, C[1]], turn: 140 }, function () { [-0.9, 0.8].forEach(function (u) { k.box(u, u + 0.1, 1.5, 37.6, R + 0.6, R + 0.7, steel, { all: true, cell: 60 }); }); each(12, function (j) { k.face([-0.85, 2 + j * 2.8, R + 0.65], [0.85, 2 + j * 2.8, R + 0.65], [0.85, 2.14 + j * 2.8, R + 0.65], [-0.85, 2.14 + j * 2.8, R + 0.65], steel, FLAT); }); k.box(-2, 2, 34.4, 35.6, R - 8, R - 4, white, { all: true, skip: "bottom", cell: 20 }); [[-6, -6, R - 9, R - 0.8], [6, 6, R - 9, R - 0.8]].forEach(function (r) { k.box(r[0] - 0.06, r[0] + 0.06, 37.2, 37.35, r[2], r[3], steel, { all: true, cell: 40 }); k.box(r[0] - 0.06, r[0] + 0.06, 35.8, 35.9, r[2], r[3], steel, { all: true, cell: 40 }); [r[2], r[3]].forEach(function (o) { k.box(r[0] - 0.08, r[0] + 0.08, 33.8, 37.35, o - 0.08, o + 0.08, steel, { all: true, skip: "bottom", cell: 40 }); }); }); });
    k.at({ at: [C[0], 0, C[1]], turn: 40 }, function () { k.box(-1.5, 1.5, 0, 4.2, R + 1.4, R + 7, rim, { all: true, skip: "bottom", cell: 20 }); });
    film(k, -R, R, 0.5, 31.2, 0, 7, function (c, X, Y, s, r) {          // rain and dust on the side that faces the river
      var i, u; for (i = 0; i < 46; i++) { u = -R + 2 * R * r(); streak(c, X(u), Y(31.2), Y(31 - 5 - 24 * r() * r()), s * (0.3 + 1.3 * r()), r() < 0.6 ? "120,116,104" : "150,132,104", 0.05 + 0.12 * r()); } for (i = 0; i < 24; i++) dab(c, X(-R + 2 * R * r()), Y(1 + 5 * r()), s * (3 + 5 * r()), s * (1.5 + 2.5 * r()), "104,108,84", 0.14 + 0.14 * r()); [7.8, 15.6, 23.4].forEach(function (y) { c.fillStyle = "rgba(110,108,98,.22)"; c.fillRect(0, Y(y), 2 * R * s, Math.max(1, s * 0.12)); });
    }, { seed: 5, cell: 10, color: "#b9b6aa", plane: function (u, y) { return [C[0] + u, y, C[1] + R]; } });
    k.lathe([[0.78, 0], [0.78, 59]], 22.4, -107, M.paint("#4c4a47", { rough: 0.7 }), { n: 8 });          // the exhaust stack of the pump engine

    // the treatment plant. To the river three bays of four vents each: a hood above, a gray blade across, dark below
    function wallOf(A, B, f) { wallAt(k, A, B, function (L) { f(L); k.box(-0.15, L + 0.15, G + 18.85, G + 19.7, -1, 0.22, edge, { cell: 30 }); k.box(0, L, G + 18.5, G + 18.85, -0.1, 0.06, gray2, { skip: "left right bottom top", cell: 40 }); k.box(0, L, G - 0.6, G + 1.4, -0.1, 0.1, gray2, { skip: "left right bottom", cell: 30 }); }); }
    function vents(list) { return list.map(function (u) { return { u: u - 2.45, y: G + 10.9, w: 4.9, h: 4, deep: 1.1, m: gray2 }; }); }
    function blades(list) { k.group(function () { list.forEach(function (u) { var a = u - 2.45, b = u + 2.45, y = G + 10.9; k.face([a, y, -1.05], [b, y, -1.05], [b, y + 4, -1.05], [a, y + 4, -1.05], dark, FLAT); k.face([a, y + 1.25, 0.4], [b, y + 1.25, 0.4], [b, y + 3.15, -0.1], [a, y + 3.15, -0.1], M.paint("#8b9299", { rough: 0.7 }), FLAT); k.box(a - 0.15, b + 0.15, y + 3.95, y + 4.2, 0, 0.55, gray2, { all: true, cell: 40 }); k.box(a - 0.15, b + 0.15, y - 0.25, y, 0, 0.2, edge, FLAT); }); }); }
    var bay = []; each(3, function (b) { each(4, function (j) { bay.push(10 + b * 44.2 + j * 8.9); }); });
    wallOf(P0, P1, function (L) { k.wall({ u: [0, L], y: [G, G + 18.85], m: gray, holes: vents(bay), cell: 16 }); blades(bay); apart(k, 9, function () { [44.3, 88.5].forEach(function (u) { k.box(u - 0.14, u + 0.14, G, G + 18.5, 0, 0.05, gray2, FLAT); }); [1.2, 131].forEach(function (u) { k.box(u, u + 0.4, G + 0.5, G + 18.8, 0, 0.42, gray2, { skip: "top bottom", cell: 30 }); }); each(15, function (j) { var u = 8.8 * (j + 0.5); k.box(u - 0.05, u + 0.05, G, G + 18.5, 0, 0.03, gray2, FLAT); }); });
      film(k, 0, L, G + 0.4, G + 18.4, 0, 5, function (c, X, Y, s, r) { var i; for (i = 0; i < 60; i++) streak(c, X(L * r()), Y(G + 18.4), Y(G + 18 - 3 - 14 * r() * r()), s * (0.4 + 1.6 * r()), r() < 0.7 ? "52,56,60" : "176,178,172", 0.06 + 0.12 * r()); bay.forEach(function (u) { streak(c, X(u - 2), Y(G + 10.7), Y(G + 2 + 5 * r()), s * 0.8, "48,50,50", 0.3); streak(c, X(u + 1.9), Y(G + 10.7), Y(G + 3 + 5 * r()), s * 0.6, "48,50,50", 0.26); }); for (i = 0; i < 26; i++) dab(c, X(L * r()), Y(G + 1 + 3 * r()), s * (4 + 6 * r()), s * (1 + 2.4 * r()), "70,78,56", 0.2); bay.forEach(function (u) { c.clearRect(X(u - 2.6), Y(G + 15.2), s * 5.2, s * 4.6); }); }, { seed: 8, cell: 24, color: "#565b5e" });
    });
    var sideL = [38, 56, 92, 110]; wallOf(P3, P0, function (L) { k.wall({ u: [0, L], y: [0, G + 18.85], m: gray, holes: vents(sideL), cell: 18 }); blades(sideL); k.group(function () { k.box(74, 77.6, G, G + 7.4, 0, 0.12, M.paint("#565d61", { rough: 0.6 }), FLAT); k.box(73.7, 77.9, G + 7.4, G + 7.7, 0, 0.3, edge, FLAT); k.box(75.4, 76.2, G + 9.4, G + 9.9, 0, 0.6, dark, FLAT); }); k.light(75.8, G + 9.2, 0.9, "#ffd9a0", 0.7, { down: 0.9, r: 0.2 }); });
    wallOf(P1, P2, function (L) { k.wall({ u: [0, L], y: [0, G + 18.85], m: gray, holes: vents([30, 60, 90]), cell: 24 }); blades([30, 60, 90]); }); walls(k, [P2, P3], 0, G + 19.3, gray, { cell: 40 });
    k.at({ at: [P0[0], G + 18.9, P0[1]], turn: -3.15 }, function () {
      k.face([1.2, 0, -1.2], [131.5, 0, -1.2], [131.5, 0, -124], [1.2, 0, -124], roofW, { cell: 24 });
      film(k, 1.4, 131.3, 1.4, 123.8, 0, 3, function (c, X, Y, s, r) { var i, j; c.fillStyle = "rgba(120,120,112,.30)"; for (i = 0; i < 20; i++) { c.fillRect(0, Y(4 + i * 6.4), 130 * s, 1); if (r() < 0.8) dab(c, X(130 * r()), Y(4 + i * 6.4), s * (2 + 5 * r()), s * 0.9, "96,98,84", 0.26); } c.fillStyle = "rgba(120,120,112,.16)"; for (j = 0; j < 14; j++) c.fillRect(X(5 + j * 9.4), 0, 1, 130 * s); for (i = 0; i < 34; i++) dab(c, X(130 * r()), Y(1.4 + 122 * r()), s * (5 + 12 * r()), s * (3 + 7 * r()), "110,108,96", 0.10); }, { seed: 12, cell: 24, color: "#a9a89f", plane: function (u, y) { return [u, 0.03, -y]; } });
      k.box(-14.6, 0, -21.9, -1.8, -117, -95.6, gray, { all: true, skip: "bottom right", cell: 24 }); k.box(-14.9, 0, -1.8, -1.3, -117.3, -95.3, edge, { all: true, skip: "bottom right", cell: 40 });          // the low annex at its left rear corner
    });

    // the old brick plant behind it: a low block with a brown gravel roof, then the high ones under dark roofs, with their many small vents
    var tar = M.paint("#33353c", { rough: 0.95, grime: 0.5 }), peb = M.pave("#7d6d62", { kind: "gravel" }), fr = M.paint("#aba899", { rough: 0.6 });
    function brickBox(line, y, n, roof, rows) { each(line.length, function (i) { var A = line[i], B = line[(i + 1) % line.length]; if (!rows[i]) return walls(k, [A, B], 0, y, brick, { cell: 24 }); wallAt(k, A, B, function (L) { var w = []; each(rows[i][0], function (j) { rows[i][1].forEach(function (v, r) { w.push({ u: L * (j + 0.5) / rows[i][0] - 3, y: v[0], w: 6, h: v[1], kind: "fixed", cols: 3, rows: 2, frame: fr, sill: false, deep: 0.5, blind: 0, lit: r && j === rows[i][2] ? 0.8 : 0, hue: 0.5 }); }); }); k.wall({ u: [0, L], y: [0, y], m: brick, windows: w, cell: 24 }); }); }); k.extrude(line, "y", y - 0.7, y - 0.6, roof, { caps: "front", open: [0, 1, 2, 3], cell: 34 }); each(4, function (i) { wallAt(k, line[i], line[(i + 1) % 4], function (L) { k.box(-0.1, L + 0.1, y, y + 0.35, -0.8, 0.12, edge, { all: true, skip: "bottom", cell: 44 }); }); }); }
    brickBox([[52.9, -153.5], [103.4, -151.4], [107, -226], [56.3, -228.5]], 19.5, 4, peb, [[5, [[8, 6]], -1]]);
    brickBox([[104.6, -151.1], [171.3, -147.6], [174.8, -222.6], [108.1, -226.1]], 31, 4, tar, [[6, [[6, 8], [18.5, 6.4]], 1]]);
    brickBox([[171.5, -147.6], [241, -144.2], [241, -219.2], [175, -222.4]], 31, 4, tar, [[6, [[6, 8], [18.5, 6.4]], -1]]);
    k.group(function () { each(16, function (i) { var u = 112 + (i * 0.618034 % 1) * 56, o = -157 - (i * 0.381966 * 1.7 % 1) * 60; k.box(u, u + 1, 30.4, 32.2, o - 1, o, edge, { all: true, skip: "bottom back", cell: 30 }); }); k.box(196, 214, 30.4, 33.4, -166, -162, edge, { all: true, skip: "bottom", cell: 30 }); k.box(214, 222, 30.4, 35, -206, -190, steel, { all: true, skip: "bottom", cell: 30 }); k.box(60, 86, 18.9, 20.3, -203, -201.4, edge, { all: true, skip: "bottom", cell: 30 }); k.box(66, 67.6, 18.9, 20.3, -201, -166, edge, { all: true, skip: "bottom", cell: 30 }); });
    k.at({ at: [P0[0], G, P0[1]], turn: -3.15 }, function () { k.box(56, 62, 8, 16, -139.5, -124.6, edge, { all: true, skip: "front back", cell: 24 }); });

    // the yard between: a white gas tank on its cradles, gray cabinets, a trailer behind the round tank
    k.at({ at: [86, G - 1.4, -56], turn: 90 }, function () { k.at({ at: [0, 3.4, 0], roll: 90 }, function () { k.lathe([[0.05, -7], [1.2, -6.8], [1.9, -6.1], [2.1, -5.2], [2.1, 5.2], [1.9, 6.1], [1.2, 6.8], [0.05, 7]], 0, 0, white, { n: 12 }); }); [-3.6, 3.6].forEach(function (u) { k.box(u - 0.3, u + 0.3, -0.4, 1.8, -1.6, 1.6, rim, { all: true, cell: 20 }); }); });
    [[80, -88, 5, 3, 6.5], [87, -90, 4, 3, 5.4], [93.5, -96, 3.4, 3, 6]].forEach(function (q) { k.box(q[0], q[0] + q[2], 0.5, G + q[4] - 1, q[1] - q[3], q[1], gray2, { all: true, skip: "bottom", cell: 20 }); }); k.box(1.5, 14.3, 0, 14, -131, -97, white, { all: true, skip: "bottom", cell: 24 }); k.box(1, 14.8, 14, 14.5, -131.5, -96.5, edge, { all: true, cell: 40 }); k.box(41, 74, 0, 13, -111, -107.4, steel, { all: true, skip: "bottom", cell: 24 }); [[43, 8], [54, 10], [66, 8]].forEach(function (q) { k.box(q[0], q[0] + 8, 0, q[1], -126, -116, gray2, { all: true, skip: "bottom", cell: 24 }); });
    k.light(84, 13, -80, "#ffe0b0", 0.9, { down: 0.8, r: 0.3 }); k.rod([84, 0, -81.5], [84, 13.6, -81.5], 0.2, dark, { n: 5 }); k.box(83.6, 84.4, 13.4, 13.8, -81.8, -79.4, dark, { all: true, cell: 20 });

    // the brick hut of the water intake at the bank
    k.at({ at: [30.5, 0, 24], turn: 0 }, function () { k.box(-6.5, 6.5, -0.6, 11.2, -8, 8, tan, { all: true, skip: "bottom top", cell: 12 }); k.box(-7, 7, 11.2, 12, -8.5, 8.5, M.paint("#4a4a4a", { rough: 0.9 }), { all: true, cell: 20 }); k.box(-1.6, 1.6, 0, 7, 8, 8.12, M.paint("#6b7074", { rough: 0.6 }), FLAT); });

    // the brush at the water, nine feet high on the whole, open at the hut
    function low(u) { return u < 20 ? 13 : u < 74 ? 13.5 : u < 100 ? 11 : u < 190 ? 11 : 14; }
    thicket(k, { u: [-6, 22], o: function (u) { return 13 + 3 * Math.sin(u * 0.13); }, h: low, d: function () { return 17; } }); thicket(k, { u: [39, 243], o: function (u) { return 14 + 4 * Math.sin(u * 0.052) + 1.6 * Math.sin(u * 0.17); }, h: low, d: function (u) { return u < 90 ? 18 : 15; } }); thicket(k, { u: [44, 92], o: function (u) { return 25 + 1.6 * Math.sin(u * 0.2); }, h: function () { return 7; }, d: function () { return 8; } }); thicket(k, { u: [120, 236], o: function (u) { return 25 + 1.8 * Math.sin(u * 0.13); }, h: function (u) { return 6.4 + 1.6 * Math.sin(u * 0.09); }, d: function () { return 9; } });
  });

  // A tree that is seen from across the river: a trunk, some branches, and loose boughs of leaves that run into each other. {u, o, y, h: height, w: width of the crown, low: where the crown begins (a share of h), leaf: four colors, light ones first, n: boughs, full: leaves on each, hang: 1 for boughs that hang like curtains, foot: 1 if it is as wide below as in the middle, flat: how deep it is}
  function farTree(k, q) {
    var y0 = q.y || 0, h = q.h, R = q.w / 2, lo = q.low || 0.3, cy = y0 + h * (lo + (1 - lo) * 0.5), ry = h * (1 - lo) * 0.5, bark = M.paint("#40362c", { rough: 1, grime: 0.4 }), ms = q.leaf.map(function (c) { return M.leaf(c, { kind: "dense", sway: 0.5, vary: 0.45 }); }), n = q.n || 11, lean = k.between(-0.04, 0.04) * h;
    k.group(function () { k.fine(9, function () {
      k.tube([[q.u, y0 - 0.5, q.o], [q.u + lean * 0.4, y0 + h * 0.2, q.o], [q.u + lean, y0 + h * 0.66, q.o]], function (t) { return (h * 0.013 + 0.1) * (1.2 - 0.9 * t); }, bark, { n: 5, caps: false });
      each(n, function (i) {
        var a = i * 2.39996 + k.rnd() * 0.7, f = (i + 0.5) / n, yy = 0.92 - 1.76 * f, d = Math.sqrt(Math.max(0.04, 1 - yy * yy * (yy < 0 && q.foot ? 0.35 : 1))) * k.between(0.42, 0.70), r = R * k.between(0.40, 0.56), c = [q.u + lean + Math.sin(a) * R * d, cy + yy * ry * 0.76, q.o + Math.cos(a) * R * d * (q.flat || 0.9)];
        if (i % 2 && f > 0.15) k.rod([q.u + lean * 0.6, y0 + h * mix(0.5, lo * 0.8, f), q.o], c, h * 0.006 + 0.06, bark, { n: 3, r2: 0.06, caps: false });
var R3 = q.hang ? [r * 0.88, r * 1.25, r * 0.84] : [r * 1.12, r * 0.86, r * 1.05], full = q.full || 46, up = function (p) { return p[1] > y0 + 1.2; };
        k.leaves({ at: c, r: R3.map(function (x) { return x * 0.72; }), n: Math.round(full * 0.30), size: clamp(r * 0.27, 0.9, 1.7), m: [ms[3], ms[(i + 1) % 4]], shell: 0, share: 11, keep: up });          // big dull sprays deep inside, many small ones outside
        k.leaves({ at: c, r: R3.map(function (x) { return x * 1.06; }), n: full, size: clamp(r * (q.size || 0.135), 0.6, 1.0), m: [ms[i % 4], ms[(i * 3 + 1) % 4], ms[f < 0.45 ? 0 : 3]], shell: 0.7, share: 11, keep: up });
      });
    }); });
  }

  // ---------- North Hall above the east bank: a plain brick school of 1925. Its river end stands turned behind the parking lot: a high bar at the left, one step, then a blank wing
  // y = 0 is the lot. Everything on the river end is measured through a camera fitted to one photograph from the river walk (October); the plan is the map's, the roofs are from the picture from above.
  T.model("north-hall", { w: 217, h: 78, d: 195, cell: 6 }, function (k) {
    k.plot = [0, 0, 900, 900]; k.lit = 0; LAYER = 6.4;
    var TOP = 74.3, STEP = 55.7, WING = 46, S1 = 37.4, S2 = 49.2, S3 = 98.6, D1 = 129.7, D2 = 191.3;
    var low = M.brick("#6e4838", { h: 0.222, long: 3, mortar: 0.14, vary: 0.26 }), up = M.brick("#6f503d", { h: 0.222, long: 3, mortar: 0.14, vary: 0.26 }), cap = M.paint("#2a2725", { rough: 0.7, grime: 0.3 }), pale = M.paint("#a7ae99", { rough: 0.6, grime: 0.25 }), sill = M.paint("#b7b4a6", { rough: 0.85, grime: 0.45 }), line = M.paint("#4c2f27", { rough: 0.9 }), white = M.paint("#c6c5bf", { rough: 0.95, grime: 0.6 }), tar = M.paint("#46474b", { rough: 0.95, grime: 0.5 }), conc = M.paint("#7b776c", { rough: 0.95, grime: 0.8 }), door = M.paint("#23271f", { rough: 0.5 }), pipe = M.paint("#6b4636", { rough: 0.7, grime: 0.4 }), gray = M.paint("#8d9294", { rough: 0.6 });
    function win(u, y, w, h, n, r, lit, hue, blind) { return { u: u, y: y, w: w, h: h, kind: "fixed", cols: n, rows: r, frame: pale, fw: 0.3, sill: sill, deep: 0.45, lit: lit || 0, hue: hue === undefined ? 0.4 : hue, blind: blind || 0 }; }
    function clear(c, X, Y, s, list) { list.forEach(function (q) { c.clearRect(X(q.u - 0.25), Y(q.y + q.h + 0.25), s * (q.w + 0.5), s * (q.h + 0.95)); }); }
    function aged(L, y0, y1, list, seed, res) { film(k, 0.1, L - 0.1, y0, y1, 0, res, function (c, X, Y, s, r) {
      var i, y, u; for (y = y0; y < y1; y += 1.55 + 1.3 * r()) { c.fillStyle = r() < 0.6 ? "rgba(48,26,20," + (0.05 + 0.09 * r()) + ")" : "rgba(176,128,104," + (0.03 + 0.05 * r()) + ")"; c.fillRect(X(L * 0.25 * r()), Y(y), s * L * (0.4 + 0.6 * r()), s * (0.22 + 0.4 * r())); }          // courses that weathered differently
      for (i = 0; i < L * 0.5; i++) streak(c, X(L * r()), Y(y1), Y(y1 - 2 - 12 * r() * r()), s * (0.4 + 1.6 * r()), "34,22,19", 0.07 + 0.13 * r()); for (i = 0; i < 16; i++) dab(c, X(L * r()), Y(mix(y0, y1, r())), s * (5 + 9 * r()), s * (2 + 4 * r()), r() < 0.5 ? "52,30,24" : "168,126,104", 0.10); for (i = 0; i < L * 0.2; i++) dab(c, X(L * r()), Y(y0 + 2.5 * r()), s * (3 + 5 * r()), s * (1 + 1.8 * r()), "40,34,28", 0.22);
      list.forEach(function (q) { [0.1, 0.9].forEach(function (f) { u = q.u + q.w * f; streak(c, X(u), Y(q.y - 0.5), Y(q.y - 2.5 - 4 * r()), s * 0.5, "36,24,20", 0.26); }); }); clear(c, X, Y, s, list);
    }, { seed: seed, cell: 16, color: "#4a302a" }); }

    // the ground: level at the lot, and the wooded foot of the bluff climbing beside the long north side
    k.at({ at: [134.8, 0, 0], turn: 32.7 }, function () {
      var ss = [-78, -60, -44, -30, -14, 0.5], ds = [205, 192, 160, 130, 112, 96, 82, 68], soil = M.grass("#38371f", { leaves: 0.06 }), lawn = M.grass("#4d5429", { leaves: 0.14 });
      function rise(x, d) { var t = clamp((d - 68) / 64, 0, 1), a = [[-78, 0], [-60, 0.24], [-44, 0.52], [-30, 0.84], [-14, 1], [9, 1]], q = 0; while (q < 4 && x > a[q + 1][0]) q++; return t * t * (3 - 2 * t) * 30 * mix(a[q][1], a[q + 1][1], clamp((x - a[q][0]) / (a[q + 1][0] - a[q][0]), 0, 1)); }
      sheet(k, ss.map(function (x, i) { return ds.map(function (d) { return [x, rise(x, d) - (i && d < 200 && d > 68 ? 0 : 0.6) + (i && d > 70 ? k.between(-0.7, 0.7) : 0), -d]; }); }), function (i, j) { return i >= 3 && j < 3 ? null : j > 5 ? lawn : soil; });
      // the slope is overgrown: brush in two belts under the trees
      thicket(k, { u: [-73, -3], o: function (u) { return -86 - (u + 38) * (u + 38) * 0.004; }, h: function () { return 8; }, d: function () { return 17; }, y: function (u) { return rise(u, 82) - 0.5; }, n: 0.34 });
      thicket(k, { u: [-68, -4], o: function (u) { return -107 - (u + 36) * (u + 36) * 0.004; }, h: function () { return 11; }, d: function () { return 22; }, y: function (u) { return rise(u, 104) - 0.5; }, n: 0.3 });
      k.extrude([[-2, 0], [-2, 12], [6, 17], [40, 16], [70, 15], [99, 14], [99, 0]], "y", 0, 0.12, lawn, { caps: "front", open: [6], cell: 12 });

      // ---- the river end
      var W = [win(26.6, 41.5, 6.8, 7.4, 2, 2, 0.75, 0.35), win(26.7, 28.6, 6.6, 7.1, 2, 2), win(26.4, 18.6, 6.4, 7.0, 2, 2, 0.6, 0.35), win(39.3, 34.0, 2.7, 6.8, 1, 2), win(39.2, 22.5, 2.7, 6.0, 1, 2), win(3.6, 6.8, 3.2, 4.3, 1, 2), win(10.2, 6.8, 3.2, 4.3, 1, 2), win(16.8, 6.8, 3.2, 4.3, 1, 2), win(44.2, 6.8, 3.2, 4.3, 1, 2, 0, 0.4)],
        V = [53.2, 59.8, 68.8, 75.4, 84.4, 91.0].map(function (u, i) { return win(u, 6.8, 3.4, 4.3, 1, 2, i === 2 ? 0.7 : 0, 0.6, i % 3 === 1 ? 2 : 0); }), G = [[53.4, 9.4], [69, 9.4], [84.6, 9.4]].map(function (g) { return win(g[0], 0.15, g[1], 2.25, 3, 1); }), H = [win(12.1, 59.5, 3.0, 8.3, 1, 2), win(19.3, 59.3, 3.0, 8.4, 1, 2), win(27, 56.6, 6.2, 8.9, 2, 2)]; W.push(win(11.4, 0.6, 5.8, 2.6, 2, 1));
      k.wall({ u: [0, S2], y: [-1, STEP], m: low, windows: W, holes: [{ u: 25.9, y: 5.4, w: 5.6, h: 6.9, m: low, deep: 1.6 }], cell: 13 }); k.wall({ u: [S2, S3], y: [-1, WING], m: low, windows: V.concat(G), cell: 14 }); k.wall({ u: [0, S1], y: [STEP, TOP], m: up, windows: H, cell: 13 });
      apart(k, 1, function () { k.box(0, S1, STEP - 0.12, STEP + 0.2, 0, 0.09, line, { skip: "left right", cell: 20 }); k.box(-0.14, S1 + 0.1, TOP - 0.7, TOP, -0.6, 0.16, cap, { skip: "bottom", cell: 20 }); k.box(S1, S2 + 0.14, STEP - 0.65, STEP, -0.6, 0.16, cap, { skip: "bottom left", cell: 20 }); k.box(S2, S3 + 0.14, WING - 0.65, WING, -0.6, 0.16, cap, { skip: "bottom left", cell: 20 }); });
      aged(S2, 0, STEP - 0.7, W.concat([{ u: 25.7, y: 5.4, w: 6, h: 7 }]), 21, 4); k.at({ at: [S2, 0, 0] }, function () { aged(S3 - S2, 0, WING - 0.7, V.concat(G).map(function (q) { return { u: q.u - S2, y: q.y, w: q.w, h: q.h }; }), 22, 4); }); k.at({ at: [0, 0, 0] }, function () { aged(S1, STEP + 0.3, TOP - 0.8, H, 23, 4); });
      // the way in: a concrete landing with a rail, double doors in the shade of the wall; beside it a board fence round the bins
      k.group(function () {
        k.face([25.9, 5.4, -1.5], [31.5, 5.4, -1.5], [31.5, 12.3, -1.5], [25.9, 12.3, -1.5], door, FLAT); [26.5, 29].forEach(function (u) { k.face([u, 8.6, -1.45], [u + 1.9, 8.6, -1.45], [u + 1.9, 11.6, -1.45], [u, 11.6, -1.45], M.glaze("#39424a", { bay: 3, floor: 4, lit: 0 }), FLAT); }); k.box(28.6, 28.8, 5.4, 12.3, -1.5, -1.38, cap, FLAT);
        k.box(24.2, 34, 0, 5.4, 0, 8.8, conc, { cell: 14, skip: "bottom" }); each(8, function (i) { k.box(34 + i * 1.05, 34 + (i + 1) * 1.05, 0, 5.4 - (i + 1) * 0.6, 3.2, 8.4, conc, { cell: 30, skip: "bottom left" }); });
        [[24.3, 8.6, 33.9, 8.6], [24.3, 0.2, 24.3, 8.6]].forEach(function (r) { [6.8, 8.3].forEach(function (y) { k.rod([r[0], y, r[1]], [r[2], y, r[3]], 0.07, cap, { n: 4 }); }); }); [24.3, 27.5, 30.7, 33.9].forEach(function (u) { k.rod([u, 5.4, 8.6], [u, 8.35, 8.6], 0.07, cap, { n: 4 }); }); k.rod([34, 8.3, 8.4], [42, 3.4, 8.4], 0.07, cap, { n: 4 }); k.rod([42, 0.2, 8.4], [42, 3.4, 8.4], 0.07, cap, { n: 4 });
        var fence = M.boards("#6b6459", { up: true, h: 0.5, wear: 0.8 }); k.box(15.6, 23.2, 0, 4.9, 9.4, 9.7, fence, { all: true, skip: "bottom", cell: 14 }); k.box(15.6, 15.9, 0, 4.9, 1, 9.4, fence, { all: true, skip: "bottom", cell: 14 }); k.box(22.9, 23.2, 0, 4.9, 1, 9.4, fence, { all: true, skip: "bottom", cell: 14 }); [15.6, 19.4, 23.2].forEach(function (u) { k.box(u - 0.25, u + 0.25, 0, 5.4, 9.3, 9.9, gray, { all: true, skip: "bottom", cell: 30 }); });
        k.box(28.3, 29.1, 13.1, 13.6, 0, 1.0, cap, { cell: 30 });
      });
      k.light(28.7, 13.0, 1.7, "#ffd49a", 0.26, { down: 0.8, r: 0.25 });

      // ---- the long north side: ten windows on every floor, the lower ones only as far as the lot reaches
      wallAt(k, [0, -D1], [0, 0], function (L) {
        var cs = [7.3, 21.6, 36.8, 53.8, 69.6, 82.8, 96.2, 109.6, 120.6], ys = [6.4, 18.6, 29.8, 42.0, 58.6], N = []; cs.forEach(function (c, i) { ys.forEach(function (y, r) { if (r === 0 && c > 60 || r === 1 && c > 84) return; var z = (i * 7 + r * 11) % 17; N.push(win(L - c - 3.5, y, 7, r ? 7.4 : 5.0, 2, 2, z === 3 ? 0.8 : z === 9 ? 0.45 : 0, z === 3 ? 0.3 : 0.55, z % 5 === 1 ? 2 : 0)); }); });
        k.wall({ u: [0, L], y: [-1, STEP], m: low, windows: N.filter(function (q) { return q.y < STEP; }), cell: 15 }); k.wall({ u: [0, L], y: [STEP, TOP], m: up, windows: N.filter(function (q) { return q.y > STEP; }), cell: 15 });
        apart(k, 2, function () { k.box(0, L, STEP - 0.12, STEP + 0.2, 0, 0.09, line, { skip: "left right", cell: 24 }); k.box(0, L + 0.14, TOP - 0.7, TOP, -0.6, 0.16, cap, { skip: "bottom", cell: 24 }); [14.5, 44.6, 62.6, 104].forEach(function (d) { k.box(L - d - 0.2, L - d + 0.2, 0, TOP - 1.2, 0, 0.38, pipe, { skip: "bottom", cell: 30 }); k.box(L - d - 0.5, L - d + 0.5, TOP - 2, TOP - 0.8, 0, 0.7, pipe, { skip: "bottom", cell: 30 }); }); });
        aged(L, 0, TOP - 0.8, N, 24, 3);
      });

      // ---- the part on the hill behind: its west end over the trees, the small wing to the north, plain walls round the back
      wallAt(k, [-35.7, -D1], [0, -D1], function (L) { var N = []; [6.5, 19.5].forEach(function (c, i) { [42, 58.6].forEach(function (y, r) { N.push(win(c - 3, y, 6, 7.4, 2, 2, i === 1 && r === 0 ? 0.7 : 0, 0.4)); }); }); k.wall({ u: [0, L], y: [8, TOP], m: low, windows: N, cell: 18 }); k.box(-0.14, L, TOP - 0.7, TOP, -0.6, 0.16, cap, { skip: "bottom", cell: 24 }); });
      wallAt(k, [-35.7, -153.4], [-35.7, -D1], function (L) { k.wall({ u: [0, L], y: [8, TOP], m: low, windows: [win(8, 42, 6, 7.4, 2, 2), win(8, 58.6, 6, 7.4, 2, 2)], cell: 18 }); k.box(0, L + 0.14, TOP - 0.7, TOP, -0.6, 0.16, cap, { skip: "bottom", cell: 24 }); });
      walls(k, [[-35.7, -D2], [-35.7, -168], [-51.4, -168], [-51.4, -153.4], [-35.7, -153.4]], 8, TOP - 2, low, { cell: 24 });
      walls(k, [[S3, 0], [S3, -D1 + 0.4]], -1, WING, low, { cell: 20 }); walls(k, [[S3, -D1 + 0.4], [62.7, -D1 + 0.4]], 0, WING, low, { cell: 24 }); walls(k, [[S1, 0], [S1, -D1]], STEP - 1.4, TOP, up, { cell: 24 }); walls(k, [[S2, 0], [S2, -D1]], WING - 1.4, STEP, low, { cell: 24 }); walls(k, [[S1, -D1], [62.7, -D1], [62.7, -D2]], WING - 1.4, TOP, low, { cell: 24 });
      wallAt(k, [62.7, -D2], [-35.7, -D2], function (L) { var N = []; each(6, function (i) { [42, 58.6].forEach(function (y) { N.push(win(6 + i * 15.6, y, 6, 7.4, 2, 2, i === 4 && y > 50 ? 0.6 : 0, 0.5)); }); }); k.wall({ u: [0, L], y: [20, TOP], m: low, windows: N, cell: 24 }); });
      // ---- roofs: white skins behind low edges, the wing's dark; a raised part, vents, the gray edge of a light well
      function deck(a, b, c, d, y, m) { k.face([a, y, -c], [b, y, -c], [b, y, -d], [a, y, -d], m, { cell: 26 }); }
      deck(0.7, S1 - 0.7, 0.7, D1, TOP - 1.3, white); deck(-35, 62, D1, D2 - 0.7, TOP - 1.3, white); deck(-50.8, -35, 154, 167.4, TOP - 3, white); deck(S1, S2 - 0.7, 0.7, D1, STEP - 1.3, white); deck(S2, S3 - 0.7, 0.7, D1 - 0.4, WING - 1.3, tar);
      k.group(function () {
        [[0, S1, TOP], [S1, S2, STEP], [S2, S3, WING]].forEach(function (r, i) { k.box(r[0], r[1], r[2] - 1.3, r[2] + 0.02, -0.9, -0.6, i === 2 ? cap : white, { all: true, skip: "bottom front", cell: 30 }); }); k.box(S1 - 0.8, S1, TOP - 1.3, TOP, -D1, -0.6, white, { all: true, skip: "bottom right", cell: 30 }); k.box(0, 0.7, TOP - 1.3, TOP + 0.02, -D1, -0.6, white, { all: true, skip: "bottom left", cell: 30 }); k.box(S2 - 0.8, S2, STEP - 1.3, STEP, -D1, -0.6, white, { all: true, skip: "bottom right", cell: 30 }); k.box(S3 - 0.8, S3, WING - 1.3, WING + 0.02, -D1, -0.6, cap, { all: true, skip: "bottom right", cell: 30 });
        k.box(12, 36.4, TOP - 1.3, TOP + 3.3, -141, -91, white, { all: true, skip: "bottom", cell: 24 }); k.box(-10.5, 27, TOP - 1.3, TOP + 0.6, -169.5, -154.5, M.paint("#7e959c", { rough: 0.5 }), { all: true, skip: "bottom", cell: 30 }); k.box(-6, 27.2, TOP - 1.2, TOP + 1.1, -166, -159, white, { all: true, skip: "bottom", cell: 30 });
        [[-31, -160], [-27, -166], [-20, -163], [6, -30], [9, -62], [30, -22], [60, -44], [78, -92], [90, -30], [66, -110]].forEach(function (v, i) { var y = v[0] > S2 && v[1] > -D1 ? WING - 1.3 : TOP - 1.3; k.box(v[0], v[0] + 1.3, y, y + 1.9, v[1] - 1.3, v[1], i % 2 ? gray : tar, { all: true, skip: "bottom", cell: 30 }); });
      });

      // ---- trees: a feathery olive one at the left corner, three gold ones that hang along the wall, others on the slope
      farTree(k, { u: 4.2, o: 13.7, h: 41, w: 41, low: 0.08, leaf: ["#6a6c40", "#595c34", "#747242", "#4c502c"], n: 16, full: 54, foot: 1 });
      farTree(k, { u: 36, o: 11, h: 32, w: 19, low: 0.10, leaf: ["#8f6e2a", "#73602a", "#7e702f", "#5c5226"], n: 10, full: 44, hang: 1, foot: 1, flat: 0.7 }); farTree(k, { u: 57, o: 11, h: 33, w: 24, low: 0.12, leaf: ["#95702b", "#79642a", "#847230", "#5e5428"], n: 11, full: 46, hang: 1, foot: 1, flat: 0.6 }); farTree(k, { u: 83, o: 11, h: 44, w: 29, low: 0.16, leaf: ["#8c6a2c", "#73592a", "#7b5a28", "#574c26"], n: 13, full: 48, hang: 1, foot: 1, flat: 0.55 });
      farTree(k, { u: -30, o: -83, y: 1, h: 36, w: 29, low: 0.15, leaf: ["#66692f", "#50592b", "#5a622e", "#424c28"], n: 8, full: 34 }); farTree(k, { u: -56, o: -121, y: 7, h: 47, w: 37, low: 0.2, leaf: ["#7d5a28", "#5c4826", "#8a6a2e", "#54482a"], n: 9, full: 36 }); farTree(k, { u: -17, o: -121, y: 24, h: 34, w: 26, low: 0.18, leaf: ["#66602e", "#4e4c2a", "#77632a", "#444428"], n: 7, full: 32 });
    });
  });

  // ---------- the footbridge at the auditorium, 2017: a thin dark arch of rusted steel under a pale deck that swells into a round balcony over each pier
  // A smooth line of heights through [[o, y], ...], o falling away from you. Gives the height at any o
  function track(t) {
    return function (o) {
      var i = 0; while (i < t.length - 2 && o < t[i + 1][0]) i++; var a = t[i], b = t[i + 1], p = t[i - 1] || a, n = t[i + 2] || b, h = b[0] - a[0], q = clamp((o - a[0]) / h, 0, 1), q2 = q * q, q3 = q2 * q;
      return (2 * q3 - 3 * q2 + 1) * a[1] + (q3 - 2 * q2 + q) * h * (b[1] - p[1]) / (b[0] - p[0]) + (3 * q2 - 2 * q3) * b[1] + (q3 - q2) * h * (n[1] - a[1]) / (n[0] - a[0]);
    };
  }
  // Like the Union's footbridge it runs straight away from you: o = 0 is the near bank, the water lies at -9 between -20 and -230, and the far bank climbs to 5 at -300. The real one is 376 ft long in spans of 110, 158 and 108;
  // here the spans are shortened to four fifths, everything else has its true size. Outline from the picture from above, girder, piers and lamps from a photograph taken at dusk from the river.
  T.model("hancher-footbridge", { w: 26, h: 32, d: 300, cell: 6 }, function (k) {
    k.plot = [-16, 42, -16, 32]; LAYER = 5;
    var C = 13, H0 = 7.25, P = [-88, -214], GL = C - 4.6, A0 = -22, A1 = -256;
    var steel = M.paint("#45312a", { rough: 0.82, grime: 0.75 }), ledge = M.paint("#5a4136", { rough: 0.85, grime: 0.8 }), slab = M.paint("#beb6a9", { rough: 0.95, grime: 0.55 }), rim = M.paint("#c9c3b6", { rough: 0.95, grime: 0.55 }), conc = M.paint("#a29d90", { rough: 0.95, grime: 0.85 }), wet = M.paint("#55534a", { rough: 0.5, grime: 1 }), rail = M.paint("#b5b9b7", { rough: 0.42, grime: 0.25 }), wire = M.paint("#9da2a1", { rough: 0.4, grime: 0.2 }), joint = M.paint("#6a665d", { rough: 1 }), pole = M.paint("#4b4f4d", { rough: 0.5, grime: 0.3 });
    var deck = track([[0, 0.10], [-1.5, 0.30], [-14, 0.36], [-21, 0.68], [-42, 2.35], [-88, 5.0], [-150, 7.1], [-206, 7.55], [-256, 6.65], [-285, 5.6], [-301, 5.06]]), shore = track([[-227, -12], [-231, -9.6], [-236, -6.6], [-242, -4.2], [-251, -2.0], [-260.5, 0.5], [-271.5, 0.75], [-278, 2.0], [-289, 4.0], [-300, 5.0]]);
    function half(o) { var g = H0; P.forEach(function (p) { var t = (o - p) / 19; if (Math.abs(t) < 1) g += 5.75 * Math.pow(1 - t * t, 1.7); }); if (o > -13) g += 5.75 * Math.pow((o + 13) / 13, 2.3); return g; }
    function web(o) { if (o > P[0]) return 2.4 + 2.25 * Math.pow(1 - clamp((o - P[0]) / (A0 - P[0]), 0, 1), 1.8); if (o < P[1]) return 2.4 + 2.25 * Math.pow(1 - clamp((o - P[1]) / (A1 - P[1]), 0, 1), 1.8); var t = (o - (P[0] + P[1]) / 2) / ((P[0] - P[1]) / 2); return 3.1 + 1.55 * t * t; }
    function under(o) { return deck(o) - 0.75 - web(o); }
    function line(a, b, n) { var r = [], i; for (i = 0; i <= n; i++) r.push(mix(a, b, i / n)); return r; }
    function pairs(os, fn) { each(os.length - 1, function (i) { fn(os[i], os[i + 1], i); }); }
    var L = [-1, 0, 0], round = [19, 15.5, 12, 8, 4, 0, -4, -8, -12, -15.5, -19], os = line(-13, P[0] + 19, 10).slice(0, -1).concat(round.map(function (d) { return P[0] + d; }), line(P[0] - 19, P[1] + 19, 14).slice(1, -1), round.map(function (d) { return P[1] + d; }), line(P[1] - 19, A1, 4).slice(1));

    // ---- the deck, its edges, and the joints in it
    pairs([0, -1.2, -3, -5.2, -7.8, -10.4].concat(os), function (a, b) { quad(k, [C - half(a), deck(a), a], [C + half(a), deck(a), a], [C + half(b), deck(b), b], [C - half(b), deck(b), b], slab, UP, { cell: 6.2 }); });
    apart(k, 1, function () { [-1, 1].forEach(function (s) { pairs(os.filter(function (o) { return o < -19.5; }), function (a, b) { quad(k, [C + s * half(a), deck(a) - 0.75, a], [C + s * half(b), deck(b) - 0.75, b], [C + s * half(b), deck(b), b], [C + s * half(a), deck(a), a], rim, [s, 0, 0], { cell: 9 }); }); }); });
    k.group(function () {
      function seam(o, w, m) { var y = deck(o) + 0.02, g = half(o) - 0.02; k.face([C - g, y, o + w / 2], [C + g, y, o + w / 2], [C + g, y, o - w / 2], [C - g, y, o - w / 2], m, FLAT); }
      each(29, function (i) { var o = -4.5 - i * 8.8; if (o > A1) seam(o, 0.07, joint); }); [A0 + 0.4, A1].forEach(function (o) { seam(o, 0.42, M.metal("#54534f", { rough: 0.6 })); });
    });

    // ---- the girder: a web set back under the edge, deepest over the piers, its lower flange a thin lit ledge
    var gs = os.filter(function (o) { return o <= A0 && o >= A1; }); if (gs[0] !== A0) gs.unshift(A0);
    k.group(function () { k.fine(9, function () {
      pairs(gs, function (a, b) {
        quad(k, [GL, under(a), a], [GL, under(b), b], [GL, deck(b) - 0.75, b], [GL, deck(a) - 0.75, a], steel, L, { cell: 9 }); quad(k, [GL - 0.62, under(a), a], [GL - 0.62, under(b), b], [GL, under(b), b], [GL, under(a), a], ledge, UP, FLAT); quad(k, [GL - 0.62, under(a) - 0.14, a], [GL - 0.62, under(b) - 0.14, b], [GL - 0.62, under(b), b], [GL - 0.62, under(a), a], ledge, L, FLAT);
        quad(k, [C + 4.6, under(a) - 0.14, a], [C + 4.6, under(b) - 0.14, b], [C + 4.6, deck(b) - 0.75, b], [C + 4.6, deck(a) - 0.75, a], steel, [1, 0, 0], FLAT); quad(k, [GL - 0.6, under(a) - 0.14, a], [C + 4.6, under(a) - 0.14, a], [C + 4.6, under(b) - 0.14, b], [GL - 0.6, under(b) - 0.14, b], steel, [0, -1, 0], FLAT);
      });
      // brackets carry the edge: close together under the balconies, far apart between them; stiffeners on the web below
      function bracket(o, deep) { var y = deck(o) - 0.75, e = C - half(o) + 0.22, f = Math.min(deep, web(o) - 0.3); k.face([GL, y - f, o], [GL, y, o], [e, y, o], [e, y - 0.34, o], steel, FLAT); quad(k, [GL, y - f, o - 0.16], [GL, y - f, o + 0.16], [e, y - 0.34, o + 0.16], [e, y - 0.34, o - 0.16], ledge, [-0.4, 1, 0], FLAT); }
      P.forEach(function (p) { each(13, function (i) { bracket(p + (i - 6) * 2.75, 2.5); }); each(3, function (i) { k.box(GL - 0.5, GL, under(p), deck(p) - 0.75, p + (i - 1) * 1.1 - 0.05, p + (i - 1) * 1.1 + 0.05, steel, { cell: 99, skip: "right top bottom" }); }); });
      gs.forEach(function (o) { if (P.some(function (p) { return Math.abs(p - o) < 18.5; }) || o === A0 || o === A1) return; bracket(o, 1.5); k.box(GL - 0.36, GL, under(o), deck(o) - 0.75, o - 0.05, o + 0.05, steel, { cell: 99, skip: "right top bottom" }); });
    }); });

    // ---- the railing: slim posts, a pale flat top rail, seven steel cables
    var posts = line(-13.5, P[0] + 19, 7).slice(0, -1).concat([19, 14, 9.4, 4.8, 0, -4.8, -9.4, -14, -19].map(function (d) { return P[0] + d; }), line(P[0] - 19, P[1] + 19, 11).slice(1, -1), [19, 14, 9.4, 4.8, 0, -4.8, -9.4, -14, -19].map(function (d) { return P[1] + d; }), line(P[1] - 19, -260.4, 4).slice(1));
    [-1, 1].forEach(function (s) {
      function at(o) { return C + s * (half(o) - 0.34); }
      function span(a, b) {          // a, b: [u, y, o] at the foot
        var w = 0.13; quad(k, [a[0] - w, a[1] + 3.62, a[2]], [a[0] + w, a[1] + 3.62, a[2]], [b[0] + w, b[1] + 3.62, b[2]], [b[0] - w, b[1] + 3.62, b[2]], rail, UP, FLAT); [-1, 1].forEach(function (z) { quad(k, [a[0] + z * w, a[1] + 3.48, a[2]], [b[0] + z * w, b[1] + 3.48, b[2]], [b[0] + z * w, b[1] + 3.62, b[2]], [a[0] + z * w, a[1] + 3.62, a[2]], rail, [z, 0, 0.01], FLAT); });
        each(7, function (j) { var y = 0.42 + j * 0.44, t = 0.02; quad(k, [a[0], a[1] + y - t, a[2]], [b[0], b[1] + y - t, b[2]], [b[0], b[1] + y + t, b[2]], [a[0], a[1] + y + t, a[2]], wire, [-1, 0, 0.01], FLAT); });
      }
      function post(u, y, o, w) { var h = w / 2; k.face([u - h, y, o - h * 1.6], [u - h, y, o + h * 1.6], [u - h, y + 3.5, o + h * 1.6], [u - h, y + 3.5, o - h * 1.6], rail, FLAT); k.face([u - h, y, o + h * 1.6], [u + h, y, o + h * 1.6], [u + h, y + 3.5, o + h * 1.6], [u - h, y + 3.5, o + h * 1.6], rail, FLAT); }
      k.group(function () {
        pairs(posts, function (a, b) { span([at(a), deck(a), a], [at(b), deck(b), b]); }); posts.forEach(function (o, i) { post(at(o), deck(o), o, i && i < posts.length - 1 ? 0.13 : 0.24); });
        // at the near end it turns along the river wall, at the far end along the path that comes up
        var n0 = [[C + s * 7.0, 0.62, -19.7], [C + s * 10.6, 0.62, -19.7], [C + s * 14.4, 0.62, -19.7]], f0 = [[at(-260.4), deck(-260.4), -260.4], [C + s * 11.5, deck(-261) - 0.55, -261.2], [C + s * 17.5, deck(-261) - 1.35, -261.2]];
        [n0, f0].forEach(function (q, z) { pairs(q, span); q.forEach(function (v, i) { if (i || !z) post(v[0], v[1], v[2], i === 2 ? 0.24 : 0.13); }); });
      });
      k.box(C + s * 10.95 - 3.55, C + s * 10.95 + 3.55, 0.05, 0.62, -20.55, -19.05, conc, { all: true, skip: "bottom", cell: 7 });
    });

    // ---- two single piers, round-ended, a little wider at the foot, poured in three lifts
    function ringAt(p, y, top) { var a = mix(5.6, 6.5, clamp((top - y) / 16, 0, 1.4)), r = 3.45, l = [], i; for (i = 0; i <= 6; i++) { var g = i / 6 * PI; l.push([C - (a - r) - Math.sin(g) * r, y, p - Math.cos(g) * r]); } for (i = 0; i <= 6; i++) { var h = i / 6 * PI; l.push([C + (a - r) + Math.sin(h) * r, y, p + Math.cos(h) * r]); } return l; }
    function grown(l, p, g) { return l.map(function (v) { var x = v[0] - C, z = v[2] - p, d = Math.hypot(x, z); return [v[0] + x / d * g, v[1], v[2] + z / d * g]; }); }
    P.forEach(function (p, n) {
      var top = under(p) - 0.55, y1 = -7.4; k.fine(4.4, function () { k.loft([ringAt(p, y1, top), ringAt(p, mix(y1, top, 0.36), top), ringAt(p, mix(y1, top, 0.7), top), ringAt(p, top - 0.25, top), grown(ringAt(p, top, top), p, -0.2)], conc, { closed: true }); });
      k.loft([ringAt(p, -12, top), ringAt(p, -8.5, top), ringAt(p, y1, top)], wet, { closed: true }); apart(k, 3, function () { [0.36, 0.7].forEach(function (f) { var y = mix(y1, top, f); k.loft([grown(ringAt(p, y - 0.04, top), p, 0.02), grown(ringAt(p, y + 0.04, top), p, 0.02)], joint, { closed: true }); }); });
      k.extrude(ringAt(p, top, top).map(function (v) { return [v[0], v[2]]; }), "y", top - 0.02, top, conc, { caps: "front", open: ringAt(p, top, top).map(function (v, i) { return i; }) });
      k.group(function () { [GL, C + 4.6].forEach(function (u) { k.box(u - 0.55, u + 0.55, top, top + 0.42, p - 0.55, p + 0.55, M.paint("#23201e", { rough: 0.7 }), { all: true, skip: "bottom top", cell: 99 }); }); });
    });

    // ---- where it rests on the banks
    k.box(3.4, 22.6, -12, under(A0) - 0.45, -23.8, -20.35, conc, { all: true, skip: "bottom", cell: 7 }); k.box(5.7, 20.3, under(A0) - 0.45, deck(-21) - 0.76, -21.3, -20.35, conc, { all: true, skip: "bottom top", cell: 7 });
    k.box(3.4, 22.6, -5, under(A1) - 0.45, -258.4, -254.4, conc, { all: true, skip: "bottom", cell: 7 }); k.box(5.4, 20.6, under(A1) - 0.45, deck(-257) - 0.76, -258.4, -256.6, conc, { all: true, skip: "bottom top", cell: 7 });

    // ---- the far landing: the walk goes on over a low bank of earth, and the river path climbs up to it from both sides
    (function () {
      var rough = M.grass("#575133", { leaves: 0.02 }), mown = M.grass("#575c33", { leaves: 0.05 }), path = M.paint("#98958a", { rough: 0.95, grime: 0.7 }), us = [-54, -46, -38, -30, -22, -14, -7, -1, 5.6], zs = [-301, -293, -285, -278.5, -274, -270.3, -261.7, -257.8, -253.5, -249, -244.5];
      function ramp(u, o) { var t = clamp((u + 50) / 55.75, 0, 1), e = t < 0.12 ? t * t / 0.24 : t - 0.06; e = clamp(e / 0.94, 0, 1); return mix(0.70, deck(o), e); }
      function hill(u, o) { var d = o < -270.3 ? -270.3 - o : o > -261.7 ? o + 261.7 : 0, a = ramp(u, clamp(o, -270.3, -261.7)) - 0.16 - d * 0.56, b = o < -256 ? deck(o) - 0.16 - Math.max(0, C - H0 - 0.8 - u) * 0.56 : -99; return Math.max(a, b, shore(o) - 1.8); }
      [1, -1].forEach(function (s) {
        function X(u) { return s > 0 ? u : 2 * C - u; } var g = us.map(function (u) { return zs.map(function (o) { return [X(u), hill(u, o), o]; }); }); if (s < 0) g.reverse();
        sheet(k, g, function (i, j) { var c = [g[i][j], g[i + 1][j], g[i][j + 1], g[i + 1][j + 1]]; return c.every(function (v) { return v[1] <= shore(v[2]) - 1.5; }) ? null : j < 5 ? mown : rough; });
        apart(k, 4, function () { pairs(us, function (a, b) { quad(k, [X(a), ramp(a, -261.8), -261.8], [X(b), ramp(b, -261.8), -261.8], [X(b), ramp(b, -270.2), -270.2], [X(a), ramp(a, -270.2), -270.2], path, UP, { cell: 9 }); }); });
      });
      apart(k, 5, function () { pairs([A1, -262, -270, -278, -286, -294, -301], function (a, b) { quad(k, [C - H0, deck(a), a], [C + H0, deck(a), a], [C + H0, deck(b), b], [C - H0, deck(b), b], slab, UP, { cell: 8 }); }); });
      thicket(k, { u: [-47, 1.5], o: function (u) { return -251.5 + Math.sin(u * 0.12) * 1.2; }, h: function (u) { return 5.6 + 1.6 * Math.sin(u * 0.2); }, d: function () { return 8; }, y: function () { return -2.7; }, n: 0.3 }); thicket(k, { u: [24.5, 70], o: function (u) { return -251.5 + Math.sin(u * 0.15) * 1.2; }, h: function (u) { return 6 + 1.6 * Math.sin(u * 0.17); }, d: function () { return 8; }, y: function () { return -2.7; }, n: 0.3 });
      farTree(k, { u: -15, o: -287, y: 3, h: 39, w: 33, low: 0.2, leaf: ["#66692f", "#55602c", "#7a6a2c", "#454d28"], n: 11, full: 66 }); farTree(k, { u: 43, o: -289, y: 3.4, h: 45, w: 37, low: 0.2, leaf: ["#7d5a28", "#66502a", "#8a6a2e", "#54482a"], n: 12, full: 70 });
    })();

    // ---- three tall slim lamps: before the first balcony, in the middle on the other side, after the second balcony
    [[-61, -1], [-151, 1], [-233, -1]].forEach(function (q) {
      var o = q[0], s = q[1], u = C + s * (half(o) - 0.55), y = deck(o), h = 24, x = u - s * 2.3;
      k.group(function () {
        k.box(u - 0.5, u + 0.5, y, y + 0.12, o - 0.5, o + 0.5, pole, { all: true, skip: "bottom", cell: 99 }); k.lathe([[0.30, y + 0.1], [0.27, y + 2.2], [0.25, y + 2.3], [0.15, y + h]], u, o, pole, { n: 8 }); k.rod([u, y + h - 0.35, o], [x, y + h - 0.05, o], 0.085, pole, { n: 5 });
        k.box(Math.min(x, x + s * 1.1) - 0.35, Math.max(x, x + s * 1.1), y + h - 0.12, y + h + 0.13, o - 0.45, o + 0.45, pole, { all: true, cell: 99 }); k.box(x - 0.28, x + 0.62, y + h - 0.17, y + h - 0.12, o - 0.36, o + 0.36, M.light("#f6f2e6", 6), { all: true, skip: "top", cell: 99 });
      });
      k.light(x, y + h - 0.5, o, "#f6efdd", 3.2, { down: true, r: 0.5 }); k.halo(x, y + h - 0.3, o, 2.8, "#f7f1e2", 0.26);
    });
    k.spot("person", 10.2, -52, { y: deck(-52), turn: 6, pose: "walk" }); k.spot("person", 15.4, -92, { y: deck(-92), turn: 70, pose: "stand" }); k.spot("person", 11.6, -170, { y: deck(-170), turn: 184, pose: "walk" });
  });
})();
