// Four buildings at the north end of Clinton Street, measured from street-level photographs: the old brick house of a campus ministry on its
// lawn, the two big halls that stand behind the closed parking lot across the street, and a brick apartment house on the alley.
// There is no lettering on any of them, and no university marks.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- small parts they share
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  // Every part of a building goes in one group, so that all of it samples the light on the same grid. Pieces that stand out from a wall get light points of their own (apart, with n: 1, 2, 3 .. for
  // each layer): a point shared with the wall behind would lie inside the piece, in the dark. What a model gives back is built outside the group: small bright things.
  function model(name, size, fn) { T.model(name, size, function (k) { var more; k.group(function () { more = fn(k); }); if (more) more(); }); }
  function apart(k, n, fn) { k.fine(2.6 + n * 0.01, fn); }
  // Work on a wall that faces left and stands at u, as if it were a front: 0 is its back corner. east: one that faces right, where 0 is the front corner
  function west(k, u, back, front, fn) { k.at({ at: [u, 0, back], turn: -90 }, function () { fn(front - back); }); }
  function east(k, u, back, front, fn) { k.at({ at: [u, 0, front], turn: 90 }, function () { fn(front - back); }); }
  function north(k, o, u0, u1, fn) { k.at({ at: [u1, 0, o], turn: 180 }, function () { fn(u1 - u0); }); }
  // A moulding that follows a line of walls and turns its corners neatly. path: [[u, o], ...] from left to right as seen from outside; prof: [[how far out, y], ...] from the bottom up; m: one material, or one for each face
  function mould(k, path, prof, m, q) {
    q = q || {}; var n = path.length, N = [], i, j, A = [], C = { cell: q.cell || 7 }; for (i = 0; i < n - 1; i++) { var du = path[i + 1][0] - path[i][0], dz = path[i + 1][1] - path[i][1], l = Math.hypot(du, dz); N.push([-dz / l, du / l]); }
    for (i = 0; i < n; i++) { var a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], d = 1 + a[0] * b[0] + a[1] * b[1]; A.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d]); }
    function at(i, j) { return [path[i][0] + A[i][0] * prof[j][0], prof[j][1], path[i][1] + A[i][1] * prof[j][0]]; }
    for (j = 0; j < prof.length - 1; j++) apart(k, (q.layer || 5) + j % 6, function () { for (i = 0; i < n - 1; i++) k.face(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), m[j] || m, C); });
    if (q.ends !== false) [0, n - 1].forEach(function (e) { for (j = 0; j < prof.length - 1; j++) { var r = [path[e][0], prof[j][1], path[e][1]], s = [path[e][0], prof[j + 1][1], path[e][1]], mm = m[j] || m; if (e) k.face(at(e, j), r, s, at(e, j + 1), mm, C); else k.face(r, at(e, j), at(e, j + 1), s, mm, C); } });
  }
  function pipe(k, pts, r, m) { k.tube(pts, r, m, { n: 5, caps: false }); }
  // A thin film painted over a wall: soft stains, streaks, patches. draw(c, X, Y, s, r): X and Y turn feet on the wall into the drawing's own measure, s is one foot, r gives numbers by chance
  function film(k, u0, u1, y0, y1, o, res, draw, q) {
    q = q || {}; k.sign({ cut: true, u: u0, y: y0, w: u1 - u0, h: y1 - y0, o: o, lift: 0.03, res: res, plane: q.plane, cell: q.cell || 4, color: q.color || "#6a5a4c", power: 0, halo: 0, draw: function (c, w, h) { var s = w / (u1 - u0); draw(c, function (u) { return (u - u0) * s; }, function (y) { return h - (y - y0) * s; }, s, T.random(q.seed || 7)); } });
  }
  function dab(c, x, y, a, b, rgb, al) { c.save(); c.translate(x, y); c.scale(a, b); var g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, "rgba(" + rgb + "," + al + ")"); g.addColorStop(0.55, "rgba(" + rgb + "," + al * 0.55 + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }

  // An evergreen column, as they stand in rows along walls: dense, dark inside, drawn to a point. h: height, r: half its width
  function column(k, u, o, y, h, r, m, n) {
    k.lathe([[r * 0.45, y], [r * 0.72, y + h * 0.2], [r * 0.62, y + h * 0.55], [r * 0.08, y + h * 0.94]], u, o, M.paint("#1c2915", { rough: 1 }), { n: 7 });
    k.leaves({ at: [u, y + h * 0.42, o], r: [r, h * 0.42, r], n: Math.round(n * 0.7), size: r * 0.40, m: m, shell: 0.95, share: r * 1.5 }); k.leaves({ at: [u, y + h * 0.70, o], r: [r * 0.62, h * 0.30, r * 0.62], n: Math.round(n * 0.3), size: r * 0.32, m: m, shell: 0.95, share: r * 1.5 });
  }

  // ==================== the brick house on its lawn
  // Two gables side by side toward Clinton Street, the farther one set back, from the 1860s: white eaves on scroll brackets, tall windows of six panes over six, rusty roofs of ribbed iron, a white rain pipe that
  // runs slantwise across the whole wall, and a television mast behind the chimney. Left is Market Street: the front door in its small white portico, and a porch in the corner between the two halves.
  model("lutheran-house", { w: 62, h: 34, d: 39 }, function (k) {
    k.lit = 0; k.plot = [-24, 86, -16, 64];
    var brick = M.brick("#c98f6b", { h: 0.225, long: 3, mortar: 0.6, vary: 0.2 }), white = M.paint("#ddd8cb", { rough: 0.7, grime: 0.55 }), bright = M.paint("#e6e2d7", { rough: 0.6, grime: 0.3 }), stone = M.paint("#d2ccbd", { rough: 0.85, grime: 0.6 }), rust = M.boards("#8d7a69", { h: 1.7, up: true, wear: 0.42 }), edge = M.paint("#4d4541", { rough: 0.85 }), slate = M.shingle("#77756f", { h: 0.45, vary: 0.4 }),
      clap = M.boards("#dcdad2", { h: 0.4, wear: 0.12 }), dark = M.paint("#17181a", { rough: 0.5 }), conc = M.paint("#a39d8f", { rough: 0.95, grime: 0.8 }), plank = M.boards("#a8a193", { h: 0.5, wear: 0.25 }), shade = M.paint("#2b2826", { rough: 0.9 });
    var E = 20.4, SN = 0.48, SF = 0.53, V = 1.5, FU = 1.9, FW = -14.9, FB = -38.3, C30 = { cell: 30 };      // E: the edge of the roof; SN, SF: how steep the near and the far roof are; V: how far the eaves hang over; FU, FW, FB: left side, front and back of the farther half
    var pane = { frame: bright, kind: "sash", cols: 3, rows: 2, fw: 0.33, deep: 0.30, sill: false };
    // Six panes over six in a white frame, with a flat head and a sill of pale stone
    function sash(u, y, w, h, q) { var o = { u: u, y: y, w: w, h: h }, a; for (a in pane) o[a] = pane[a]; for (a in q) o[a] = q[a]; return o; }
    function dress(list, o) { apart(k, 1, function () { list.forEach(function (w) { k.box(w.u - 0.52, w.u + w.w + 0.52, w.y + w.h, w.y + w.h + 0.56, o - 0.1, o + 0.11, stone, C30); if (w.y > 1.2) k.box(w.u - 0.24, w.u + w.w + 0.24, w.y - 0.40, w.y, o - 0.3, o + 0.20, stone, C30); }); }); }
    function hung(q, list, o) { q.windows = list; q.reveal = white; k.wall(q); dress(list, o || q.o || 0); }
    function peak(a, m, b, S, o, back) { var top = E + (m - a + V) * S - 0.66; k.extrude([[a, E - 0.8], [b, E - 0.8], [b, top - (b - m) * S], [m, top], [a, top - (m - a) * S]], "o", o - 0.3, o, brick, { caps: "front", open: true, cell: 3.2 }); }

    // ---- walls. The gable toward the street: one window over another right of the middle, and the side door
    hung({ u: [9.2, 29.9], y: [0, E - 0.8], o: 0, m: brick, cell: 3.2, holes: [{ u: 26.95, y: 0.7, w: 2.6, h: 6.75, deep: 0.35, m: white }] }, [sash(20.45, 2.95, 3.1, 5.3, { lit: 0.56, hue: 0.12, blind: 1 }), sash(20.45, 12.6, 3.1, 5.2, { lit: 0, blind: 0 })]);
    peak(9.2, 19.55, 29.9, SN, 0);
    // its left side, over the corner porch: two windows, and two to the floor below them
    west(k, 9.2, FW, 0, function (L) { hung({ u: [0, L], y: [0, E], o: 0, m: brick, cell: 3.2 }, [sash(L - 11.3, 0.55, 2.7, 7.95, { rows: 3, blind: 0, meet: 0.42 }), sash(L - 4.85, 0.55, 2.7, 7.95, { rows: 3, blind: 0, meet: 0.42 }), sash(L - 11.05, 12.15, 2.95, 5.2, { blind: 3 }), sash(L - 4.8, 12.15, 2.95, 5.2, { lit: 0.5, hue: 0.2, blind: 3 })]); });
    // the farther half: a blind gable toward the street, and its long side with the front door
    k.wall({ u: [FU, 9.4], y: [0, E - 0.8], o: FW, m: brick, cell: 3.2 }); peak(FU, 15.9, 29.9, SF, FW);
    west(k, FU, FB, FW, function (L) { hung({ u: [0, L], y: [0, E], o: 0, m: brick, cell: 3.4 }, [sash(6.9, 3.2, 2.9, 4.9, { blind: 2 }), sash(12.45, 3.2, 2.9, 4.9, { blind: 3 }), sash(18.5, 12.6, 2.9, 4.8, { blind: 1 }), sash(12.4, 12.6, 2.9, 4.8, { blind: 0 }), sash(6.9, 12.6, 2.9, 4.8, { blind: 3 })]); });
    // the right side and the back
    east(k, 29.9, FB, 0, function (L) { hung({ u: [0, L], y: [0, E], o: 0, m: brick, cell: 5 }, [sash(33.4, 12.6, 3, 5.2, { blind: 1 }), sash(33.4, 3.0, 3, 5.3, { blind: 0 })]); }); north(k, FB, FU, 29.9, function (L) { hung({ u: [0, L], y: [0, E - 0.8], o: 0, m: brick, cell: 6 }, [sash(5, 12.6, 3, 5.2, { blind: 0 }), sash(17, 12.6, 3, 5.2, { blind: 1 }), sash(5, 3.0, 3, 5.3, { blind: 2 }), sash(17, 3.0, 3, 5.3, { blind: 0 })]); peak(0, L / 2, L, SF, 0); });
    // the low wing on the right, under its own roof
    hung({ u: [29.9, 45], y: [0, 13.7], o: -0.02, m: brick, cell: 3.2 }, [sash(35.45, 2.85, 3.1, 5.55, { blind: 1 })]); east(k, 45, -30, 0, function (L) { hung({ u: [0, L], y: [0, 13.7], o: 0, m: brick, cell: 5 }, [sash(23.5, 3.0, 3, 5.2, { blind: 0 })]); }); north(k, -30, 29.9, 45, function (L) { k.wall({ u: [0, L], y: [0, 13.7], o: 0, m: brick, cell: 6 }); });
    k.box(33.2, 37.6, 0, 0.55, 0, 1.3, conc, { cell: 4 }); k.box(33.5, 37.3, 0.55, 0.62, 0.1, 1.05, shade, C30);          // the light well of the cellar under its window

    // ---- the roofs
    var RN = E + 11.85 * SN, RF = E + 15.5 * SF;
    k.fine(4.6, function () {
      k.face([7.7, E, FW], [7.7, E, V + 0.1], [19.55, RN, V + 0.1], [19.55, RN, FW], rust); k.face([31.4, E, V + 0.1], [31.4, E, FW + 1.6], [19.55, RN, FW + 1.6], [19.55, RN, V + 0.1], rust);
      k.face([0.4, E, FB - 1.4], [0.4, E, FW + 1.6], [15.9, RF, FW + 1.6], [15.9, RF, FB - 1.4], rust); k.face([31.4, E, FW + 1.6], [31.4, E, FB - 1.4], [15.9, RF, FB - 1.4], [15.9, RF, FW + 1.6], rust);
      // the wing: up from the street to a ridge along the house, and gently down behind it
      var y0 = 14.2, y1 = 18.35, o1 = -8.4; k.face([29.9, y0, 1.25], [45.95, y0, 1.25], [44.1, y1, o1], [29.9, y1, o1], rust); k.face([45.95, y0, 1.25], [45.95, y0, -31.2], [44.1, y1, o1], [44.1, y1, o1], rust); k.face([45.95, y0, -31.2], [29.9, y0, -31.2], [29.9, y1, o1], [44.1, y1, o1], rust);
      k.face([29.9, 13.58, -31.2], [45.95, 13.58, -31.2], [45.95, 13.58, 1.25], [29.9, 13.58, 1.25], white);
    });
    // Up a gable: the edge of the roof, a moulded white board, the boards under the overhang, and brackets in pairs against the wall. a, m, b: the low ends and the peak; o: the wall; at: where the pairs stand
    function rake(a, m, b, S, o, at, hi) {
      var z = o + 1.6, top = E + (m - a) * S; function y(u) { return top - Math.abs(u - m) * S; }
      [[a, m], [m, b]].forEach(function (g, s) {
        var u0 = g[0], u1 = g[1]; if (hi !== undefined && s) u1 = hi; function strip(d0, d1, o0, o1, mm) { k.face([u0, y(u0) - d0, o0], [u1, y(u1) - d0, o0], [u1, y(u1) - d1, o1], [u0, y(u0) - d1, o1], mm, { cell: 7 }); }
        apart(k, 7, function () { strip(0.11, 0, z + 0.07, z + 0.07, edge); strip(0.13, 0.11, z, z + 0.07, edge); }); apart(k, 8, function () { strip(0.46, 0.13, z - 0.04, z + 0.04, white); strip(0.74, 0.46, z - 0.13, z - 0.02, bright); }); apart(k, 9, function () { strip(0.74, 0.74, o - 0.02, z - 0.13, white); });
      });
      apart(k, 3, function () { at.forEach(function (c) { [-0.55, 0.55].forEach(function (d) { var u = c + d; k.at({ at: [0, 0, o] }, function () { scroll(u, y(u) - 0.66, 1.35, 1.2); }); }); }); });
    }
    // One bracket: a scroll down the wall, an arm along the boards, and a small drop at its end
    function scroll(u, y, h, d) { k.extrude([[-0.04, y - h], [d * 0.15, y - h * 0.97], [d * 0.27, y - h * 0.70], [d * 0.23, y - h * 0.46], [d * 0.40, y - h * 0.26], [d * 0.70, y - h * 0.20], [d * 0.72, y - h * 0.46], [d * 0.84, y - h * 0.54], [d * 0.96, y - h * 0.46], [d, y], [-0.04, y]], "u", u - 0.14, u + 0.14, white, C30); }
    rake(7.7, 19.55, 31.4, SN, 0, [13.35, 16.45, 19.55, 22.65, 25.75]); rake(0.4, 15.9, 31.4, SF, FW, [5.6, 10.8, 15.9], 19.55);
    // The level eaves: a frieze board, the box under the edge and the gutter. They turn the corner, stop a little way along the gable and are boxed in up to its slope
    var frieze = [[0.0, E - 2.42], [0.13, E - 2.42], [0.13, E - 0.85]], box = [[0.0, E - 0.86], [1.12, E - 0.86], [1.16, E - 0.56], [1.42, E - 0.24], [1.5, E - 0.02], [1.38, E]];
    function eaves(U, back, front, turn, S) {
      mould(k, [[U, back], [U, front], [U + 1.7, front]], frieze, white, { layer: 11 }); mould(k, [[U, back], [U, front], [U + turn, front]], box, white, { layer: 13 }); var e = U + turn, y = E + (turn + V) * S - 0.5;
      k.face([U - 1.5, E, front + 1.5], [e, E, front + 1.5], [e, E + 0.1, front], [U - 0.2, E + 0.1, front], bright, C30); k.extrude([[U - 0.6, E], [e, E], [e, y], [U + 0.3, E + 1.8 * S - 0.5]], "o", front, front + 1.36, bright, { caps: "front", cell: 30 });
    }
    eaves(9.2, FW, 0, 2.95, SN); eaves(FU, FB, FW, 2.6, SF); mould(k, [[26.95, 0], [29.9, 0], [29.9, FB]], box, white, { layer: 13 }); mould(k, [[28.2, 0], [29.9, 0], [29.9, FB]], frieze, white, { layer: 11 });
    k.face([26.95, E, 1.5], [31.4, E, 1.5], [30.1, E + 0.1, 0], [26.95, E + 0.1, 0], bright, C30); k.extrude([[26.95, E], [30.5, E], [29.6, E + 1.8 * SN - 0.5], [26.95, E + 4.45 * SN - 0.5]], "o", 0, 1.36, bright, { caps: "front", cell: 30 });
    mould(k, [[29.9, 0], [45, 0], [45, -30], [29.9, -30]], [[0, 12.7], [0.10, 12.7], [0.10, 13.56], [0.72, 13.56], [0.76, 13.8], [0.92, 14.0], [0.95, 14.2], [0.84, 14.21]], white, { layer: 17, ends: false });
    k.face([29.9, 14.2, 1.25], [45.95, 14.2, 1.25], [45.95, 14.0, 0.9], [29.9, 14.0, 0.9], bright, C30);
    apart(k, 3, function () {
      west(k, 9.2, FW, 0, function (L) { [L + 0.4, L - 0.65, L - 4.75, L - 8.65, L - 12.6].forEach(function (c) { scroll(c, E - 0.84, 1.3, 1.08); }); }); west(k, FU, FB, FW, function (L) { [L + 0.4, L - 0.65, L - 5.4, L - 10.4, L - 15.4, L - 20.4].forEach(function (c) { scroll(c, E - 0.84, 1.3, 1.08); }); });
      [9.95, 11.0, 28.1, 29.2].forEach(function (c) { scroll(c, E - 0.84, 1.1, 1.08); }); [31.0, 37.1, 43.2].forEach(function (c) { scroll(c - 0.55, 13.58, 1.05, 0.72); scroll(c + 0.55, 13.58, 1.05, 0.72); });
    });

    // ---- chimneys and the mast
    apart(k, 2, function () {
      function stack(u, o, w, d, y0, y1) { k.box(u - w / 2, u + w / 2, y0, y1, o - d / 2, o + d / 2, brick, { all: true, skip: "bottom top" }); k.box(u - w / 2 - 0.12, u + w / 2 + 0.12, y1, y1 + 0.26, o - d / 2 - 0.12, o + d / 2 + 0.12, conc, { all: true }); k.box(u - w / 2 + 0.35, u + w / 2 - 0.35, y1 + 0.26, y1 + 0.3, o - d / 2 + 0.35, o + d / 2 - 0.35, dark); }
      stack(19.95, -0.95, 2.4, 1.65, 24.4, 30.2); stack(10.8, -33.4, 3.0, 2.0, 24, 30.9); stack(43.0, -5.8, 1.55, 1.55, 15.6, 21.8);
      k.box(18.6, 21.3, RN - 0.55, RN + 0.12, -1.92, 0.02, M.metal("#a5a8a8", { rough: 0.7 }), { all: true });
    });
    k.at({ at: [19.6, RN - 0.4, -6.2] }, function () {
      var iron = M.metal("#5d6165", { rough: 0.55 }), p = [[-0.82, 0.48], [0.82, 0.48], [0, -0.95]], i, j; function P(j, y) { var f = 1 - 0.88 * y / 8.7; return [p[j][0] * f, y, p[j][1] * f]; }
      for (j = 0; j < 3; j++) { k.rod(P(j, 0), P(j, 8.7), 0.05, iron, { n: 3 }); for (i = 0; i < 5; i++) k.rod(P(j, i * 1.7), P((j + 1) % 3, i * 1.7 + 0.85), 0.024, iron, { n: 3 }); }
      k.rod([0, 8.5, 0], [0, 11.2, 0], 0.05, iron, { n: 4 }); k.rod([-2.3, 11.05, -0.5], [2.3, 11.05, 0.5], 0.035, iron, { n: 3 }); k.rod([-1.6, 9.5, 0.5], [1.7, 9.5, -0.5], 0.03, iron, { n: 3 });
      each(8, function (i) { var t = -2.2 + i * 0.62, l = 1.0 - i * 0.06; k.rod([t + l * 0.2, 11.07, t * 0.22 - l], [t - l * 0.2, 11.07, t * 0.22 + l], 0.02, iron, { n: 3 }); }); each(5, function (i) { var t = -1.4 + i * 0.7; k.rod([t, 9.2 - i * 0.03, -t * 0.3 - 0.55], [t, 9.8, -t * 0.3 + 0.55], 0.02, iron, { n: 3 }); });
    });

    // ---- the quarter-round window up in the gable
    apart(k, 2, function () {
      var u = 21.95, y = 20.1, R = 1.6, H = 1.95, n = 7, out = [[u, y]], inn = [[u + 0.24, y + 0.24]], i, a; for (i = 0; i <= n; i++) { a = i / n * 1.5708; out.push([u + R * Math.cos(a), y + H * Math.sin(a)]); inn.push([u + 0.24 + (R - 0.5) * Math.cos(a), y + 0.24 + (H - 0.5) * Math.sin(a)]); }
      k.extrude(out, "o", -0.05, 0.10, bright, { caps: "front", cell: 30 }); k.extrude(inn, "o", 0.09, 0.115, M.paint("#1b2126", { rough: 0.15 }), { caps: "front", cell: 30 }); k.box(u - 0.1, u + R + 0.1, y - 0.24, y, -0.05, 0.2, stone, C30); k.box(u + 0.24, u + R - 0.32, y + 0.85, y + 0.92, 0.1, 0.14, bright, C30);
    });

    // ---- the white pipe: down from the corner of the eaves, then slantwise across both walls to the far end of the wing
    apart(k, 4, function () { pipe(k, [[8.75, E - 0.9, 0.62], [8.75, E - 2.5, 0.50], [9.75, E - 3.3, 0.22], [9.87, 14.35, 0.22], [10.3, 13.65, 0.22], [27.2, 9.86, 0.28], [44.75, 7.45, 0.22]], 0.14, bright); pipe(k, [[45.75, 13.75, 0.85], [45.3, 12.6, 0.4], [44.85, 11.9, 0.2], [44.85, 0.4, 0.2]], 0.14, bright); [13, 19, 32, 39].forEach(function (u) { var y = u < 27.2 ? 13.65 - (u - 10.3) * 0.2243 : 9.86 - (u - 27.2) * 0.1373; k.box(u - 0.06, u + 0.06, y - 0.2, y + 0.2, 0, 0.40, white, C30); }); });

    // ---- the side door: a white storm door, nearly all glass, under a little hipped hood on two posts, with a wooden landing
    k.box(26.95, 27.25, 0.7, 7.45, -0.3, 0.1, white, C30); k.box(29.25, 29.55, 0.7, 7.45, -0.3, 0.1, white, C30); k.box(27.25, 29.25, 7.1, 7.45, -0.3, 0.1, white, C30);
    k.box(27.25, 27.6, 0.7, 7.1, -0.3, -0.05, bright, C30); k.box(28.9, 29.25, 0.7, 7.1, -0.3, -0.05, bright, C30); k.box(27.6, 28.9, 0.7, 2.3, -0.3, -0.05, bright, C30); k.box(27.6, 28.9, 6.65, 7.1, -0.3, -0.05, bright, C30); k.box(27.6, 28.9, 4.3, 4.5, -0.3, -0.05, bright, C30);
    k.window({ u: 27.55, y: 2.25, w: 1.4, h: 4.45, kind: "fixed", frame: bright, fw: 0.05, deep: 0.02, sill: false, blind: 0, lit: 0 }, -0.12); k.ball([29.1, 3.7, 0.02], 0.08, dark, { n: 5 });
    k.box(23.7, 29.8, 0.36, 0.7, 0, 5.4, plank, { cell: 4 }); k.box(23.8, 29.7, 0, 0.36, 0, 5.2, shade, { cell: 8 }); k.box(22.6, 23.7, 0.14, 0.40, 1.3, 4.9, plank, C30);
    [24.45, 29.05].forEach(function (u) { k.box(u - 0.23, u + 0.23, 0.7, 7.7, 4.5, 4.96, bright, { all: true, skip: "top bottom", cell: 4 }); k.box(u - 0.3, u + 0.3, 7.45, 7.7, 4.43, 5.03, white, { all: true, cell: 30 }); });
    mould(k, [[24.3, 0], [24.3, 5.05], [29.25, 5.05], [29.25, 0]], [[-0.4, 7.68], [0, 7.68], [0, 8.08], [0.42, 8.1], [0.47, 8.28], [0.40, 8.3]], white, { layer: 2, ends: false });
    k.face([23.9, 8.3, 0], [23.9, 8.3, 5.45], [26.0, 9.72, 0.5], [26.0, 9.72, 0], slate); k.face([23.9, 8.3, 5.45], [29.65, 8.3, 5.45], [27.7, 9.72, 0.5], [26.0, 9.72, 0.5], slate); k.face([29.65, 8.3, 5.45], [29.65, 8.3, 0], [27.7, 9.72, 0], [27.7, 9.72, 0.5], slate); k.face([26.0, 9.72, 0.5], [27.7, 9.72, 0.5], [27.7, 9.72, 0], [26.0, 9.72, 0], slate);
    k.face([24.0, 7.98, 0], [29.55, 7.98, 0], [29.55, 7.98, 5.2], [24.0, 7.98, 5.2], white, { cell: 4 });
    apart(k, 2, function () { k.box(24.0, 25.2, 4.05, 4.75, 0, 0.36, dark, C30); });

    // ---- the porch in the corner: slim posts in clusters on square feet, rounded brackets, and a row of drops under the gutter
    k.box(3.7, 9.2, 0, 0.45, FW, -0.1, conc, { cell: 4 });
    (function () {
      var u0 = 4.6, o1 = -1.0, y0 = 0.45, y1 = 9.0, py = 2.45; function post(u, o, y) { k.box(u - 0.15, u + 0.15, y, y1, o - 0.15, o + 0.15, bright, { all: true, skip: "bottom top", cell: 5 }); k.box(u - 0.21, u + 0.21, y1 - 1.65, y1 - 1.5, o - 0.21, o + 0.21, white, { all: true, cell: 30 }); }
      function foot(u, o, a, b) { k.box(u - a, u + a, y0, py - 0.15, o - b, o + b, white, { all: true, cell: 30 }); k.box(u - a - 0.08, u + a + 0.08, py - 0.15, py, o - b - 0.08, o + b + 0.08, bright, { all: true, cell: 30 }); k.box(u - a - 0.08, u + a + 0.08, y0, y0 + 0.28, o - b - 0.08, o + b + 0.08, bright, { all: true, cell: 30 }); }
      foot(u0 + 0.3, o1 - 0.3, 0.52, 0.52); post(u0, o1, py); post(u0 + 0.66, o1, py); post(u0, o1 - 0.66, py); foot(u0 + 0.05, FW + 0.62, 0.3, 0.5); post(u0, FW + 0.95, py); post(u0, FW + 0.3, py); foot(8.75, o1, 0.38, 0.3); post(8.95, o1, py); post(8.4, o1, py);
      mould(k, [[4.35, FW], [4.35, -0.72], [9.2, -0.72]], [[-0.5, 9.0], [0, 9.0], [0, 9.8], [0.42, 9.82], [0.46, 10.12], [0.62, 10.2], [0.62, 10.33], [0.5, 10.36]], white, { layer: 2, ends: false });
      apart(k, 1, function () { each(33, function (i) { var o = FW + 0.5 + i * 0.42; k.box(4.28, 4.36, 9.24, 9.78, o - 0.075, o + 0.075, bright, { skip: "right front", cell: 30 }); }); each(11, function (i) { var u = 4.75 + i * 0.42; k.box(u - 0.075, u + 0.075, 9.24, 9.78, -0.74, -0.65, bright, { skip: "right", cell: 30 }); }); });
      // rounded brackets between the posts
      function arm(f, d) { var p = [[0, 0], [0, -1.35], [0.13, -1.38]], i, a; for (i = 0; i <= 4; i++) { a = i / 4 * 1.5708; p.push([0.16 + 0.95 * (1 - Math.cos(a)), -1.26 + 1.12 * Math.sin(a)]); } p.push([1.2, -0.12], [1.22, 0]); f(p.map(function (q) { return [q[0] * d, q[1] + y1 + 0.02]; })); }
      function onU(u, o, d) { arm(function (p) { k.extrude(p.map(function (q) { return [u + q[0], q[1]]; }), "o", o - 0.06, o + 0.06, bright, C30); }, d); } function onO(u, o, d) { arm(function (p) { k.extrude(p.map(function (q) { return [o + q[0], q[1]]; }), "u", u - 0.06, u + 0.06, bright, C30); }, d); }
      onU(u0 + 0.8, o1, 1); onU(8.25, o1, -1); onO(u0, o1 - 0.8, -1); onO(u0, FW + 1.1, 1);
      k.face([3.75, 10.36, FW], [3.75, 10.36, -0.1], [9.2, 11.9, -5.2], [9.2, 11.9, FW], slate); k.face([3.75, 10.36, -0.1], [9.2, 10.36, -0.1], [9.2, 11.9, -5.2], [9.2, 11.9, -5.2], slate); k.face([4.2, 9.2, FW], [9.2, 9.2, FW], [9.2, 9.2, -0.8], [4.2, 9.2, -0.8], white, { cell: 5 });
    })();

    // ---- the front door toward Market Street, in a white portico: square columns with leafed heads, and a deep band with a toothed cornice over them
    k.box(-1.5, FU, 0, 0.42, -22.7, -14.95, conc, { cell: 4 }); k.box(-2.7, -1.5, 0, 0.2, -21.6, -16.0, conc, { cell: 4 });
    west(k, FU, -22.9, -14.7, function () {                // here 0 is at o = -22.9 and u runs toward the street
      function pillar(u, o0, o1) {
        var c = (o0 + o1) / 2, a = 0.44, d = (o1 - o0) / 2; k.box(u - a, u + a, 0.9, 7.95, c - d, c + d, bright, { all: true, skip: "top bottom", cell: 4 }); k.box(u - a - 0.12, u + a + 0.12, 0.42, 0.9, c - d - 0.1, c + d + 0.12, white, { all: true, cell: 30 });
        k.loft([[0, 0], [0.12, 0.5], [0.05, 0.62], [0.24, 1.05], [0.30, 1.1], [0.30, 1.3]].map(function (r) { var x = a + r[0], z = d + r[0], y = 7.9 + r[1]; return [[u - x, y, c + z], [u + x, y, c + z], [u + x, y, c - z], [u - x, y, c - z]]; }), bright);
        if (d > 0.3) each(3, function (i) { var x = -0.3 + i * 0.3; k.box(u + x - 0.09, u + x + 0.09, 8.1, 8.75, c + d + 0.02, c + d + 0.19, white, C30); k.box(u + a + 0.02, u + a + 0.19, 8.1, 8.75, c - x - 0.09, c - x + 0.09, white, C30); });
      }
      pillar(1.4, 2.2, 3.08); pillar(6.8, 2.2, 3.08); pillar(1.4, -0.05, 0.22); pillar(6.8, -0.05, 0.22);
      k.box(0.7, 7.5, 9.2, 11.3, 0, 3.02, white, { cell: 4 }); mould(k, [[0.7, 0], [0.7, 3.02], [7.5, 3.02], [7.5, 0]], [[0, 9.2], [0.06, 9.2], [0.06, 9.75], [0.16, 9.79], [0.16, 9.9], [0.0, 9.94]], bright, { layer: 2, ends: false });
      mould(k, [[0.7, 0], [0.7, 3.02], [7.5, 3.02], [7.5, 0]], [[0, 10.8], [0.14, 10.8], [0.16, 11.16], [0.52, 11.25], [0.56, 11.6], [0.72, 11.72], [0.72, 11.9], [0, 12.1]], bright, { layer: 1, ends: false });
      apart(k, 3, function () { k.box(0.56, 7.64, 10.86, 11.14, 0, 3.28, bright, { cell: 4 }); each(22, function (i) { var u = 0.9 + i * 0.305; k.box(u - 0.055, u + 0.055, 10.86, 11.14, 3.2, 3.30, shade, { skip: "left right top bottom", cell: 30 }); }); each(9, function (i) { var o = 0.4 + i * 0.32; k.box(7.6, 7.66, 10.86, 11.14, o - 0.055, o + 0.055, shade, { skip: "front left top bottom", cell: 30 }); }); }); k.face([1.0, 9.18, 0], [7.2, 9.18, 0], [7.2, 9.18, 2.9], [1.0, 9.18, 2.9], white, { cell: 5 });
      // the door, its two lights and the light over it
      k.box(2.2, 6.1, 0.42, 9.2, 0, 0.10, bright, { cell: 4 }); k.box(2.9, 5.4, 0.5, 7.5, 0.1, 0.22, white, C30); k.window({ u: 2.9, y: 7.85, w: 2.5, h: 1.05, kind: "fixed", frame: bright, fw: 0.14, deep: 0.02, sill: false, lit: 0.3, hue: 0.15, blind: 0 }, 0.30); k.window({ u: 3.15, y: 0.95, w: 2.0, h: 2.8, kind: "fixed", frame: bright, fw: 0.1, deep: 0.02, sill: false, lit: 0.1, hue: 0.15, blind: 0 }, 0.42); k.window({ u: 3.15, y: 3.9, w: 2.0, h: 3.35, kind: "fixed", frame: bright, fw: 0.1, deep: 0.02, sill: false, lit: 0.22, hue: 0.15, blind: 0 }, 0.42);
      k.box(2.15, 2.75, 4.5, 5.25, 0.1, 0.42, dark, C30);
    });

    // ---- the clapboard end: one window, a gray roof
    k.wall({ u: [45, 62], y: [0, 9.1], o: -6.5, m: clap, cell: 3.6, windows: [sash(54.75, 3.3, 2.75, 4.45, { deep: 0.12, blind: 1 })] }); k.box(54.4, 57.85, 7.75, 8.12, -6.6, -6.3, bright, C30); k.box(54.4, 57.85, 3.0, 3.3, -6.6, -6.25, bright, C30); k.box(54.42, 54.75, 3.3, 7.75, -6.6, -6.38, bright, C30); k.box(57.5, 57.83, 3.3, 7.75, -6.6, -6.38, bright, C30); k.box(61.7, 62.1, 0, 9.1, -6.8, -6.4, bright, { cell: 5 });
    east(k, 62, -21.7, -6.5, function (L) { k.wall({ u: [0, L], y: [0, 9.1], o: 0, m: clap, cell: 5, windows: [sash(6, 3.3, 3, 4.45, { deep: 0.12, blind: 0 })] }); }); north(k, -21.7, 45, 62, function (L) { k.wall({ u: [0, L], y: [0, 9.1], o: 0, m: clap, cell: 6 }); });
    mould(k, [[45, -6.5], [62, -6.5], [62, -21.7], [45, -21.7]], [[0, 8.7], [0.08, 8.7], [0.08, 9.15], [0.58, 9.2], [0.64, 9.62], [0.56, 9.65]], bright, { layer: 4, ends: false });
    k.face([45, 9.65, -5.86], [62.62, 9.65, -5.86], [60.0, 12.25, -12.7], [45, 12.25, -12.7], slate); k.face([62.62, 9.65, -5.86], [62.62, 9.65, -22.35], [60.0, 12.25, -12.7], [60.0, 12.25, -12.7], slate); k.face([62.62, 9.65, -22.35], [45, 9.65, -22.35], [45, 12.25, -12.7], [60.0, 12.25, -12.7], slate);

    return function () {
      // ---- what time has done: whitewash flaking off the foot of the wall, stains, a stepped crack, and bare and rusted patches on the roof
      film(k, 9.2, 45, 0, 2.7, 0.0, 14, function (c, X, Y, s, r) {
        var x, y, i, t, a; for (i = 0, y = 0.02; y < 2.6; y += 0.225, i++) for (x = 9.2 - (i % 2) * 0.34; x < 45; x += 0.68) { if (x > 23 && x < 30) continue; a = (x < 23 ? 1.95 - 0.05 * (x - 9.2) : x < 38 ? 0.7 : 1.25) + 0.3 * Math.sin(x * 0.8) + 0.25 * Math.sin(x * 2.1 + 2); t = (a - y) * 1.6; if (r() > t + 0.1) continue; c.fillStyle = "rgba(" + (r() < 0.8 ? "226,219,208," : "204,186,170,") + clamp(0.35 + t * 0.6, 0.15, 0.95) * (0.75 + 0.25 * r()) + ")"; c.fillRect(X(x), Y(y + 0.215), s * 0.67, s * 0.2); }
        for (i = 0; i < 24; i++) dab(c, X(9.2 + 35.8 * r()), Y(0.1 + 0.2 * r()), s * 1.6, s * 0.35, "52,48,34", 0.45);
      }, { color: "#a89c8c", seed: 5 });
      film(k, 9.3, 44.9, 2.5, 20, 0.0, 9, function (c, X, Y, s, r) {
        var i; for (i = 0; i < 30; i++) dab(c, X(9.3 + 35 * r()), Y(2.5 + 17 * r()), s * (1.2 + 3 * r()), s * (0.5 + 1.6 * r()), r() < 0.45 ? "84,44,30" : "238,196,160", 0.07 + 0.10 * r());
        [[14, 19.2, 5, 1.0, 0.34], [25.5, 19.2, 4, 1.1, 0.34], [22, 2.3, 2.2, 0.9, 0.22], [28.6, 13.4, 1.2, 3, 0.16], [37, 12.2, 8, 0.9, 0.28]].forEach(function (b) { dab(c, X(b[0]), Y(b[1]), s * b[2], s * b[3], "40,22,16", b[4]); });
        c.strokeStyle = "rgba(70,40,28,.38)"; c.lineWidth = Math.max(1, s * 0.07); c.beginPath(); c.moveTo(X(29.6), Y(16.9)); [[29.0, 16.9], [29.0, 16.2], [28.3, 16.2], [28.3, 15.3], [27.7, 15.3], [27.7, 14.3], [27.1, 14.3], [27.1, 13.3]].forEach(function (p) { c.lineTo(X(p[0]), Y(p[1])); }); c.stroke();
        [[20.45, 2.5, 3.1, 5.8], [20.45, 12.6, 3.1, 5.2], [35.45, 2.5, 3.1, 5.9], [26.95, 2.5, 2.6, 4.95]].forEach(function (h) { c.clearRect(X(h[0]), Y(h[1] + h[3]), s * h[2], s * h[3]); });
      }, { seed: 12 });
      function worn(u0, u1, A, B, seed, pale) {              // a slope seen flat on: A its lower back corner, B its upper back corner, u along the eaves. pale: how far from its back end it is bare and silvery
        var L = Math.hypot(B[0] - A[0], B[1] - A[1]); film(k, 0, u1 - u0, 0, L, 0, 8, function (c, X, Y, s, r) {
          var i, w = u1 - u0, x, p; for (i = 0; i < 70; i++) { p = r(); x = Math.floor(r() * w / 1.7) * 1.7; c.fillStyle = "rgba(" + (p < 0.22 ? "176,160,148" : p < 0.62 ? "138,66,42" : p < 0.84 ? "62,42,34" : "160,112,88") + "," + (0.10 + 0.24 * r()) + ")"; c.fillRect(X(x), Y(r() * L + 1.6), s * 1.7, s * (0.8 + 4 * r())); }
          for (i = 0; i < 20; i++) dab(c, X(r() * w), Y(r() * L), s * (0.8 + 2 * r()), s * (0.8 + 2 * r()), r() < 0.45 ? "206,192,178" : "92,48,34", 0.26);
          if (pale) { var g = c.createLinearGradient(X(0), 0, X(pale), 0); g.addColorStop(0, "rgba(206,204,200,.92)"); g.addColorStop(0.45, "rgba(190,182,174,.75)"); g.addColorStop(1, "rgba(170,150,136,0)"); c.fillStyle = g; c.fillRect(X(0), 0, s * pale, Y(0)); for (i = 0; i < 16; i++) dab(c, X(r() * pale * 0.9), Y(r() * L), s * (0.4 + r()), s * (0.6 + 1.6 * r()), "132,84,64", 0.30); }
          for (i = 0; i <= w / 1.7; i++) { c.fillStyle = "rgba(222,208,196,.30)"; c.fillRect(X(i * 1.7) - 0.7, 0, 1.2, Y(0)); c.fillStyle = "rgba(40,24,18,.30)"; c.fillRect(X(i * 1.7) + 0.6, 0, 1.2, Y(0)); }
        }, { seed: seed, cell: 5, plane: function (a, b) { var t = b / L; return [mix(A[0], B[0], t) - 0.02, mix(A[1], B[1], t) + 0.03, u0 + a]; } });
      }
      worn(FW, V, [7.7, E], [19.55, RN], 3, 8.5); worn(FB, FW + 1.6, [0.4, E], [15.9, RF], 9);
      film(k, 29.9, 45.6, 0, 10.5, 0, 8, function (c, X, Y, s, r) {
        var i, p; c.beginPath(); c.moveTo(X(29.9), Y(0)); c.lineTo(X(45.6), Y(0)); c.lineTo(X(44.1), Y(10.5)); c.lineTo(X(29.9), Y(10.5)); c.clip(); for (i = 0; i < 40; i++) { p = r(); c.fillStyle = "rgba(" + (p < 0.4 ? "206,186,166" : p < 0.75 ? "138,72,48" : "70,46,36") + "," + (0.12 + 0.24 * r()) + ")"; c.fillRect(X(29.9 + Math.floor(r() * 9.2) * 1.7), Y(r() * 11), s * 1.7, s * (0.8 + 3 * r())); }
        for (i = 0; i < 10; i++) { c.fillStyle = "rgba(232,216,200,.34)"; c.fillRect(X(29.9 + i * 1.7) - 0.7, 0, 1.2, Y(0)); c.fillStyle = "rgba(48,28,20,.42)"; c.fillRect(X(29.9 + i * 1.7) + 0.6, 0, 1.4, Y(0)); }
      }, { seed: 21, cell: 5, plane: function (a, b) { var t = b / 10.5; return [a, mix(14.2, 18.35, t) + 0.04, mix(1.25, -8.4, t) + 0.02]; } });

      // ---- green things at the foot of the walls
      var G = [M.leaf("#4c5f2c"), M.leaf("#5b6c33"), M.leaf("#3f5226")], D = [M.leaf("#26341c"), M.leaf("#2f3e20"), M.leaf("#1f2b18")];
      k.bush(48.6, -3.6, 1.9, { tall: 1.1, n: 110, size: 0.42, m: G }); k.bush(52.4, -3.9, 2.2, { tall: 0.95, n: 130, size: 0.42, m: G }); k.bush(56.9, -4.3, 1.7, { tall: 0.8, n: 90, size: 0.42, m: G }); k.bush(60.8, -5.0, 1.6, { tall: 1.3, n: 80, size: 0.42, m: G });
      [[-26.0, 1.4], [-29.2, 1.6], [-32.6, 1.5], [-36.2, 1.7]].forEach(function (b) { k.bush(0.3, b[0], b[1], { tall: 0.85, n: 95, size: 0.38, m: D }); });
      k.leaves({ at: [33, 0.35, 0.8], r: [3.0, 0.5, 0.6], n: 50, size: 0.22, m: G, shell: 0.4 }); k.leaves({ at: [14, 0.25, 0.5], r: [4.5, 0.35, 0.4], n: 50, size: 0.2, m: G, shell: 0.4 });
      // the lamp in the portico: the only one left on
      k.ball([-0.1, 8.75, -18.8], 0.22, M.light("#ffdba2", 2.4), { n: 8 }); k.light(-0.1, 8.55, -18.8, "#ffd08a", 0.07, { r: 0.3 }); k.halo(-0.3, 8.6, -18.8, 1.6, "#ffcf8c", 0.08);
    };
  });

  // ==================== the hall with the white wedge
  // Five floors from the early 2000s. One tall blade of limestone runs the whole length; before it, toward Clinton Street, stands a lower block in white panels, turned a few degrees, with ribbons of green glass under white
  // sunshades and an upright white fin at every bay. The top of its near corner is an open terrace behind a white frame. Left is Market Street: four floors of glass between the blade and a pier of stone, then a glass corner under a
  // pyramid of glass. It stands far back behind the parking lot; the blade is what fills the whole width, the near corner of the white block is o = 0.
  model("pomerantz-center", { w: 155, h: 74, d: 116 }, function (k) {
    k.lit = 0; k.plot = [-20, 176, -12, 48];
    var white = M.paint("#dcdddf", { rough: 0.55, grime: 0.22 }), pale = M.paint("#e6e7e8", { rough: 0.5, grime: 0.15 }), lime = M.paint("#bdb19e", { rough: 0.92, grime: 0.42 }), lime2 = M.paint("#aea28f", { rough: 0.92, grime: 0.5 }), roof = M.paint("#3b3b40", { rough: 0.95, grime: 0.5 }),
      dark = M.paint("#15211f", { rough: 0.4 }), rail = M.paint("#44756b", { rough: 0.16, grime: 0.1 }), green = M.paint("#57a88c", { rough: 0.2, grime: 0.12 }), glass = M.glaze("#1d302d", { bay: 4.96, floor: 13.93, lit: 0.24 }), glass2 = M.glaze("#223633", { bay: 4.72, floor: 13.93, lit: 0.24 }), floor = M.paint("#a7a39a", { rough: 0.95, grime: 0.5 }), brown = M.paint("#4d3a31", { rough: 0.6, grime: 0.4 });
    var TOP = 73.4, L = 131, D = 31.4, P = 1.1, B = 9.92, F = 13.93, LOW = 56.6, HIGH = 59.8, OPEN = P + 4 * B, G = -0.55, Z = { cell: 22 };      // L, D: length and depth of the white block; P: its corner post; B: one bay; F: floor to floor; LOW, HIGH: the top of the terrace frame and of the rest
    var ROWS = [[42.75, 45.45, 49.9, 51.5], [28.85, 31.75, 35.8, 37.5], [14.9, 17.7, 21.8, 23.45]];      // each ribbon: its sill, the bar across it, the sunshade, its head
    function front(fn) { k.at({ at: [19.6, 0, 0], turn: 8.7 }, fn); }                                     // the white block: 0 is the near corner, L the far one; the blade stands at o = -D
    function end(fn) { front(function () { k.at({ at: [0, 0, -D], turn: -90 }, fn); }); }                  // its left end: 0 at the blade, D at the corner
    // A sunshade: a bar out in front, slats behind it. solid: a plain plate
    function thin(n, fn) { k.fine(6 + n * 0.01, fn); }      // long thin parts: coarse light, one n for each layer
    function shade(a, b, y, solid, la, lb) { la = la || 0; lb = lb || 0; thin(8, function () { k.box(a - 3.7 * la, b + 3.7 * lb, y - 0.27, y + 0.33, 3.45, 3.7, pale, Z); }); if (solid) { k.box(a - 3.4 * la, b + 3.4 * lb, y - 0.06, y + 0.14, 0, 3.4, pale, { cell: 22, skip: "front" }); return; } thin(9, function () { [0.35, 1.12, 1.89, 2.66].forEach(function (o) { k.box(a - o * la, b + o * lb, y - 0.04, y + 0.12, o, o + 0.42, pale, { cell: 66 }); }); }); }      // la, lb: 1 where it turns a corner
    // One ribbon of glass between s and s + n bays: green glass to the bar, clear glass over it, white posts at the bays and dark ones halfway. open: no glass over the bar
    function ribbon(s, n, b, y, q) {
      var e = s + n * b, i, r = q.row * F + 2.4, x0 = (q.x || 0) * b, up = y[1] === null ? y[0] : y[1];
      apart(k, 1, function () { if (y[1] !== null) k.face([s, y[0], G], [e, y[0], G], [e, y[1], G], [s, y[1], G], rail, { cell: 16 }); if (!q.open) k.face([s, up, G], [e, up, G], [e, y[3], G], [s, y[3], G], glass, { cell: 16, uv: [[x0, r + up - y[0] + (y[1] === null ? 2 : 0)], [x0 + e - s, r + up - y[0] + (y[1] === null ? 2 : 0)], [x0 + e - s, r + y[3] - y[0] + (y[1] === null ? 2 : 0)], [x0, r + y[3] - y[0] + (y[1] === null ? 2 : 0)]] }); });
      thin(2, function () { if (y[1] !== null) k.box(s, e, y[1] - 0.12, y[1] + 0.12, G, -0.12, pale, { skip: "left right", cell: 22 }); for (i = 1; i < n; i++) k.box(s + i * b - 0.15, s + i * b + 0.15, y[0], y[3], G, -0.05, pale, { skip: "top bottom", cell: 9 }); if (y[1] !== null) for (i = 0; i < n; i++) k.face([s + (i + 0.5) * b - 0.09, y[0], G + 0.04], [s + (i + 0.5) * b + 0.09, y[0], G + 0.04], [s + (i + 0.5) * b + 0.09, y[1] - 0.1, G + 0.04], [s + (i + 0.5) * b - 0.09, y[1] - 0.1, G + 0.04], dark); });
      thin(3, function () { for (i = q.from || 0; i <= n; i++) k.box(s + i * b - 0.14, s + i * b + 0.14, up, y[2] - 0.1, 0, 3.55, pale, { cell: 9 }); });
    }
    // Thin joints between panels, and what the rain has left under them
    function joints(c, X, Y, s, us, ys, y0, y1, u0, u1, a) { c.fillStyle = "rgba(60,62,66," + a + ")"; us.forEach(function (u) { c.fillRect(X(u) - 0.5, Y(y1), Math.max(1, s * 0.10), (y1 - y0) * s); }); ys.forEach(function (y) { c.fillRect(X(u0), Y(y) - 0.5, (u1 - u0) * s, Math.max(1, s * 0.10)); }); }

    // Green glass: a thin film over a ribbon, a little different from pane to pane, with a blind drawn here and there. y0, y1: bottom and top; w: one pane
    function tint(s, e, y0, y1, w, o, seed) { film(k, s, e, y0, y1, o, 4, function (c, X, Y, sc, r) { for (var u = s; u < e - 0.5; u += w) { var a = r(), h; c.fillStyle = "rgba(74,150,126," + (0.16 + 0.22 * a).toFixed(3) + ")"; c.fillRect(X(u), Y(y1), sc * w, sc * (y1 - y0)); if (r() < 0.42) { h = (y1 - y0) * (0.25 + 0.7 * r()); c.fillStyle = "rgba(196,206,196," + (0.16 + 0.20 * r()).toFixed(3) + ")"; c.fillRect(X(u) + 1, Y(y1), sc * w - 2, sc * h); } } }, { seed: seed, cell: 34, color: "#4a967e" }); }

    // ---- the white block. Toward the street, in two lengths: the lower top over the terrace, and the rest. Two floors are cut away over the way in
    front(function () {
      var H = function (a, b, y0, y1) { return { u: a, y: y0, w: b - a, h: y1 - y0, deep: 0.55 }; }, IN0 = P + 6 * B, IN1 = P + 11 * B, E = P + 13 * B, i;
      k.wall({ u: [0, OPEN], y: [0, LOW], o: 0, m: white, cell: 9, holes: [H(P, OPEN, 42.75, 51.5), H(P, OPEN, 28.85, 37.5), H(P, OPEN, 14.9, 23.45), H(P, OPEN, 3.66, 9.4)] });
      k.wall({ u: [OPEN, L], y: [0, HIGH], o: 0, m: white, cell: 9, holes: [H(OPEN, E, 42.75, 51.5), H(OPEN, E, 28.85, 37.5), H(OPEN, IN0, 14.9, 23.45), H(OPEN, IN0, 3.66, 9.4), H(IN0, IN1, 0, 23.45), H(IN1, E, 14.9, 23.45), H(IN1, E, 3.66, 9.4)] });
      ribbon(P, 4, B, ROWS[0], { row: 3, open: true }); ribbon(OPEN, 9, B, ROWS[0], { row: 3, x: 4 }); ribbon(P, 13, B, ROWS[1], { row: 2 }); ribbon(P, 6, B, ROWS[2], { row: 1 }); ribbon(IN1, 2, B, ROWS[2], { row: 1, x: 11 }); ribbon(P, 6, B, [3.66, null, 7.65, 9.4], { row: 0 }); ribbon(IN1, 2, B, [3.66, null, 7.65, 9.4], { row: 0, x: 11 });
      shade(0, L - 0.2, 49.9, false, 1); shade(0, L - 0.2, 35.8, false, 1); shade(0, IN0, 21.8, true, 1); shade(IN1, L - 0.2, 21.8, true); shade(0, IN0, 7.65, true, 1); shade(IN1, L - 0.2, 7.65, true);
      // the way in: a dark hall two floors high, brown walls, glass doors, lamps in its ceiling
      k.fine(6, function () { k.face([IN0, 0, -13], [IN1, 0, -13], [IN1, 23.45, -13], [IN0, 23.45, -13], brown); k.face([IN0, 0, G], [IN0, 0, -13], [IN0, 23.45, -13], [IN0, 23.45, G], white); k.face([IN1, 0, -13], [IN1, 0, G], [IN1, 23.45, G], [IN1, 23.45, -13], white); k.face([IN0, 23.45, -13], [IN1, 23.45, -13], [IN1, 23.45, G], [IN0, 23.45, G], lime2); k.face([IN0, 0.05, G], [IN1, 0.05, G], [IN1, 0.05, -13], [IN0, 0.05, -13], floor); });
      apart(k, 4, function () { k.face([IN0 + 12, 0.1, -12.8], [IN1 - 6, 0.1, -12.8], [IN1 - 6, 10.4, -12.8], [IN0 + 12, 10.4, -12.8], glass, { cell: 12, uv: [[0, 2.4], [IN1 - IN0 - 18, 2.4], [IN1 - IN0 - 18, 12.7], [0, 12.7]] }); k.box(IN0 + 12, IN1 - 6, 10.4, 11, -12.9, -12.5, pale, Z); for (i = 0; i <= 6; i++) k.box(IN0 + 12 + i * 5.26 - 0.12, IN0 + 12 + i * 5.26 + 0.12, 0, 10.4, -12.8, -12.5, pale, { cell: 12, skip: "top bottom" }); [1.5, 3, 4].forEach(function (n) { k.box(IN0 + n * B - 0.7, IN0 + n * B + 0.7, 0, 23.4, -9.4, -8, lime, { all: true, cell: 9, skip: "top bottom" }); }); });
      // the far end, and the roof with its edge
      k.at({ at: [L, 0, 0], turn: 90 }, function () { k.wall({ u: [0, D], y: [0, HIGH], m: white, cell: 14 }); });
      k.face([OPEN + 1, HIGH - 1.1, -1], [L - 1, HIGH - 1.1, -1], [L - 1, HIGH - 1.1, -D], [OPEN + 1, HIGH - 1.1, -D], roof, { cell: 12 });
      apart(k, 5, function () { k.box(OPEN, L, HIGH - 1.2, HIGH + 0.05, -1.1, 0.06, pale, { all: true, cell: 22, skip: "front bottom" }); k.box(L - 1.1, L, HIGH - 1.2, HIGH + 0.05, -D, -1.1, pale, { cell: 22, skip: "front bottom" }); k.box(OPEN, OPEN + 1.1, HIGH - 1.2, HIGH + 0.05, -D, -1.1, pale, { cell: 22, skip: "front bottom left" }); });
      // ---- the terrace: its floor, white walls between the bays, a white wall behind, and the frame over it, open to the sky
      k.face([0.6, 42.3, -0.6], [OPEN, 42.3, -0.6], [OPEN, 42.3, -D], [0.6, 42.3, -D], floor, { cell: 8 }); k.face([OPEN, 42.3, -D], [OPEN, 42.3, 0], [OPEN, HIGH, 0], [OPEN, HIGH, -D], white, { cell: 7 });
      for (i = 1; i < 4; i++) k.box(P + i * B - 0.35, P + i * B + 0.35, 42.3, LOW, -25.2, -1.2, white, { cell: 8, skip: "front bottom" }); k.box(P + B, OPEN, 42.3, LOW, -25.9, -25.2, white, { cell: 9, skip: "bottom left right" });
      apart(k, 6, function () { k.box(0, OPEN, LOW - 1, LOW + 0.05, -1.3, 0.05, pale, { all: true, skip: "front bottom", cell: 14 }); for (i = 0; i < 4; i++) k.box(P + (i + 0.5) * B - 0.28, P + (i + 0.5) * B + 0.28, 45.5, 51.5, -0.7, -0.15, pale, { all: true, skip: "top bottom" }); });
      // ---- the blade of limestone behind it all
      k.face([-14.6, 0, -D], [0, 0, -D], [0, TOP, -D], [-14.6, TOP, -D], lime, { cell: 8 }); k.face([0, 42, -D], [OPEN, 42, -D], [OPEN, TOP, -D], [0, TOP, -D], lime, { cell: 11 }); k.face([OPEN, HIGH - 1.2, -D], [L, HIGH - 1.2, -D], [L, TOP, -D], [OPEN, TOP, -D], lime, { cell: 11 }); k.face([L, 0, -D], [141.8, 0, -D], [141.8, TOP, -D], [L, TOP, -D], lime, { cell: 11 });
      k.face([-14.6, 0, -D - 3], [-14.6, 0, -D], [-14.6, TOP, -D], [-14.6, TOP, -D - 3], lime, { cell: 12 }); k.face([141.8, 0, -D], [141.8, 0, -D - 3], [141.8, TOP, -D - 3], [141.8, TOP, -D], lime, { cell: 14 }); k.face([-10.8, 0, -D - 3], [-14.6, 0, -D - 3], [-14.6, TOP, -D - 3], [-10.8, TOP, -D - 3], lime, { cell: 14 }); k.face([141.8, 0, -D - 3], [130, 0, -D - 3], [130, TOP, -D - 3], [141.8, TOP, -D - 3], lime, { cell: 14 });
      apart(k, 7, function () { k.box(-14.6, 141.8, TOP, TOP + 0.15, -D - 3.05, -D + 0.05, pale, { all: true, cell: 26, skip: "bottom" }); });
    });
    // the left end of the white block: three bays, the terrace on top
    end(function () {
      var b = (D - P) / 3; k.wall({ u: [0, D], y: [0, LOW], o: 0, m: white, cell: 8, holes: [[42.75, 51.5], [28.85, 37.5], [14.9, 23.45], [3.66, 9.4]].map(function (h) { return { u: 0, y: h[0], w: D - P, h: h[1] - h[0], deep: 0.55 }; }) });
      ribbon(0, 3, b, ROWS[0], { row: 3, open: true, from: 1 }); ribbon(0, 3, b, ROWS[1], { row: 2, x: 21, from: 1 }); ribbon(0, 3, b, ROWS[2], { row: 1, x: 21, from: 1 }); ribbon(0, 3, b, [3.66, null, 7.65, 9.4], { row: 0, x: 21, from: 1 });
      shade(0, D, 49.9, false, 0, 1); shade(0, D, 35.8, false, 0, 1); shade(0, D, 21.8, true, 0, 1); shade(0, D, 7.65, true, 0, 1);
      apart(k, 6, function () { k.box(0, D - 1.3, LOW - 1, LOW + 0.05, -1.3, 0.05, pale, { all: true, skip: "front bottom right", cell: 14 }); each(3, function (i) { k.box((i + 0.5) * b - 0.28, (i + 0.5) * b + 0.28, 45.5, 51.5, -0.7, -0.15, pale, { all: true, skip: "top bottom" }); }); k.box(0, D + 0.3, 3.1, 3.5, -0.1, 0.35, lime, Z); });
    });

    // ---- the tall half behind the blade: its left side, all glass between the blade and the pier
    k.at({ at: [3.4, 0, -79.5], turn: -90 }, function () {
      var W = 47.2, b = W / 5, i;
      [8.3, 22.25, 36.2, 50.15].forEach(function (Y, r) {
        var a = Math.max(0.9, Y - 7.25), t = Y + 6.68, v = 12.75 - (Y - a), x = 47.2 * r + 200; if (r === 3) t = 58.2;
        apart(k, 1, function () { k.face([0, a, -0.5], [W, a, -0.5], [W, Y, -0.5], [0, Y, -0.5], glass2, { cell: 10, uv: [[x, r * F + v], [x + W, r * F + v], [x + W, r * F + 12.75], [x, r * F + 12.75]] }); k.face([0, Y, -0.5], [W, Y, -0.5], [W, t, -0.5], [0, t, -0.5], green, { cell: 8 }); });
        thin(2, function () { [Y - 4.4, Y - 7.25, Y + 1.25].forEach(function (y) { if (y > 1) k.box(0, W, y - 0.11, y + 0.11, -0.5, -0.1, pale, { skip: "left right", cell: 24 }); }); for (i = 0; i < 5; i++) k.face([(i + 0.5) * b - 0.09, Y, -0.46], [(i + 0.5) * b + 0.09, Y, -0.46], [(i + 0.5) * b + 0.09, t, -0.46], [(i + 0.5) * b - 0.09, t, -0.46], dark, Z); });
        shade(0, W, Y, r === 0);
      });
      thin(3, function () { for (i = 0; i <= 5; i++) k.box(i * b - 0.15, i * b + 0.15, 0.9, 58.2, -0.5, 0, pale, { skip: "top bottom", cell: 20 }); });
      k.box(0, W, 0, 0.9, -0.6, 0.6, lime2, { cell: 12 }); k.box(0, W, 58.2, TOP, -0.6, 0.8, white, { cell: 8, skip: "left right" });
    });
    // the pier, the glass corner with its pyramid, and the wall of stone behind that
    k.box(1.4, 12, 0, TOP, -90.5, -79.5, lime, { cell: 13, skip: "bottom", all: true });
    k.at({ at: [2.2, 0, -108.5], turn: -90 }, function () { k.face([0, 0.6, 0], [18, 0.6, 0], [18, 55, 0], [0, 55, 0], glass2, { cell: 10, uv: [[400, 3], [418, 3], [418, 57.4], [400, 57.4]] }); apart(k, 2, function () { [8.3, 15, 22.25, 29, 36.2, 43, 50.15].forEach(function (y) { k.box(-0.2, 18, y - 0.13, y + 0.13, 0, 0.35, pale, { cell: 20 }); }); [0, 6, 12].forEach(function (u) { k.box(u - 0.12, u + 0.12, 0.6, 55, 0, 0.3, pale, { cell: 20, skip: "top bottom" }); }); k.box(-0.4, 18, 55, 56, -0.4, 0.7, pale, Z); k.box(-0.4, 18, 0, 0.7, -0.4, 0.6, lime2, Z); }); });
    k.face([31.8, 0.6, -108.5], [2.2, 0.6, -108.5], [2.2, 55, -108.5], [31.8, 55, -108.5], glass2, { cell: 14, uv: [[440, 3], [470, 3], [470, 57.4], [440, 57.4]] });
    k.face([2.2, 56, -108.5], [2.2, 56, -90.5], [31.8, 63, -79.8], [31.8, 63, -79.8], green, { cell: 9 }); k.face([31.8, 56, -108.5], [2.2, 56, -108.5], [31.8, 63, -79.8], [31.8, 63, -79.8], green, { cell: 9 });
    k.group(function () { k.rod([2.2, 56.1, -108.5], [31.8, 63.1, -79.8], 0.22, pale, { n: 4 }); [0.33, 0.66].forEach(function (t) { k.rod([2.2, 56.1, mix(-108.5, -90.5, t)], [31.8, 63.1, -79.8], 0.09, pale, { n: 3 }); k.rod([mix(2.2, 31.8, t), 56 + 7 * t, mix(-108.5, -79.8, t)], [mix(2.2, 31.8, t), mix(56, 61, t), mix(-90.5, -80, t)], 0.09, pale, { n: 3 }); }); });
    k.at({ at: [32, 0, -114.5], turn: -90 }, function () { k.face([0, 0, 0], [35, 0, 0], [35, TOP, 0], [0, TOP, 0], lime, { cell: 11 }); });
    // the roofs: the high one, and the well at the back
    k.fine(14, function () {
      var Y = TOP - 1; k.face([2.6, Y, -32.4], [143.6, Y, -53.8], [143.6, Y, -79.5], [2.6, Y, -79.5], roof); k.face([32, Y, -79.5], [43, Y, -79.5], [43, Y, -114.5], [32, Y, -114.5], roof); k.face([133, Y, -79.5], [143.6, Y, -79.5], [143.6, Y, -114.5], [133, Y, -114.5], roof); k.face([43, 61.5, -79.5], [133, 61.5, -79.5], [133, 61.5, -114.5], [43, 61.5, -114.5], roof);
      k.at({ at: [133, 0, -114.5], turn: -90 }, function () { k.face([0, 61.5, 0], [35, 61.5, 0], [35, TOP, 0], [0, TOP, 0], lime); });
      // the back and the far side: plain, with ribbons of glass
      k.at({ at: [143.6, 0, -114.5], turn: 180 }, function () { var h = [[8, 104, 14.9, 21.6], [8, 104, 28.85, 35.5], [8, 104, 42.75, 49.5]]; k.wall({ u: [0, 111.6], y: [0, 62.4], m: white, holes: h.map(function (a) { return { u: a[0], y: a[2], w: a[1] - a[0], h: a[3] - a[2], deep: 0.5 }; }) }); h.forEach(function (a, r) { k.face([a[0], a[2], -0.5], [a[1], a[2], -0.5], [a[1], a[3], -0.5], [a[0], a[3], -0.5], glass, { uv: [[0, r * F + 3], [96, r * F + 3], [96, r * F + 9.7], [0, r * F + 9.7]] }); }); k.wall({ u: [0, 10.6], y: [62.4, TOP], m: lime }); k.wall({ u: [100.6, 111.6], y: [62.4, TOP], m: lime }); });
      k.at({ at: [143.6, 0, -53.8], turn: 90 }, function () { k.wall({ u: [0, 60.7], y: [0, TOP], m: lime }); });
    });
    apart(k, 7, function () { k.box(1.8, 3.4, TOP - 1, TOP + 0.12, -79.5, -32.6, pale, { all: true, skip: "bottom", cell: 24 }); k.box(1.3, 12.1, TOP, TOP + 0.12, -90.6, -79.4, pale, { all: true, skip: "bottom", cell: 24 }); k.box(142.8, 143.8, TOP - 1, TOP + 0.12, -114.5, -53.9, pale, { all: true, skip: "bottom", cell: 30 }); });
    k.vent(96, -66, TOP - 1, 1.1); k.vent(58, -62, TOP - 1, 0.8);

    return function () {
      front(function () {
        // what stands on the roof, the small camera under the top edge, the stone wall round the planting
        k.rod([128, TOP, -36], [128, TOP + 3.6, -36], 0.16, dark, { n: 5 }); k.rod([128, TOP + 3.5, -36], [128.5, TOP + 3.9, -36], 0.2, dark, { n: 5 }); k.box(125, 125.9, 55.7, 56.6, 0, 0.7, dark);
        k.box(3, P + 6 * B - 1, 0, 3.9, 6.2, 7.1, lime, { all: true, cell: 9, skip: "bottom" }); k.box(3, P + 6 * B - 1, 0, 2.6, 0.2, 6.2, M.paint("#4a3a2b", { rough: 1 }), { cell: 12, skip: "front bottom left right" });
        var G1 = [M.leaf("#3f5a2a"), M.leaf("#4b6a30"), M.leaf("#354c24")];
        [[6.5, 22, 2.9], [15.5, 26, 3.2], [25, 23, 2.8], [34, 20, 2.6], [43.5, 27, 3.3], [53.5, 23, 2.9]].forEach(function (t, i) { column(k, t[0], 3.4 + (i % 2) * 0.5, 2.4, t[1], t[2], G1, 230); }); [[14, 0.9], [24, 0.9], [35, 1], [45.5, 0.9], [55.5, 1]].forEach(function (t) { k.bush(t[0], 3.6, t[1], { y: 2.6, n: 40, size: 0.4, m: G1 }); });
        // lamps: two small ones on the walls of the terrace, and the ceiling of the way in
        [P + B, P + 2 * B, P + 3 * B].forEach(function (s, i) { [-7.4, -17].forEach(function (o, j) { if (i === 1 && j) return; k.box(s - 0.55, s - 0.35, 47.8, 48.6, o - 0.4, o + 0.4, dark, { all: true }); k.light(s - 1.1, 48.0, o, "#ffdcae", 0.05, { r: 0.3 }); }); });
        [16, 27, 38].forEach(function (s) { k.light(P + 6 * B + s, 22.6, -7, "#ffd9a6", 0.34, { down: true, r: 0.5 }); k.face([P + 6 * B + s - 0.7, 23.38, -7.7], [P + 6 * B + s + 0.7, 23.38, -7.7], [P + 6 * B + s + 0.7, 23.38, -6.3], [P + 6 * B + s - 0.7, 23.38, -6.3], M.light("#ffe2b8", 1.1)); });
        // joints between the panels of the front, and the streaks of the rain
        film(k, 0, L, 0, HIGH, 0, 5, function (c, X, Y, s, r) {
          var us = [], i; for (i = 0; i <= 26; i++) us.push(P + i * B / 2);
          [[51.5, LOW], [37.5, 42.75], [23.45, 28.85], [9.4, 14.9], [0, 3.66]].forEach(function (b) { joints(c, X, Y, s, us, [], b[0], b[1], 0, L, 0.07); }); joints(c, X, Y, s, us, [], LOW, HIGH, 0, L, 0.07); joints(c, X, Y, s, [], [LOW], 0, 0, OPEN, L, 0.26);
          for (i = 0; i < 60; i++) { var u = P + Math.floor(r() * 27) * B / 2, y = [51.5, 42.75, 28.85, 14.9][Math.floor(r() * 4)], h = 1.5 + 3 * r(); var g = c.createLinearGradient(0, Y(y), 0, Y(y - h)); g.addColorStop(0, "rgba(88,86,80,.20)"); g.addColorStop(1, "rgba(88,86,80,0)"); c.fillStyle = g; c.fillRect(X(u) - s * 0.25, Y(y), s * 0.5, s * h); }
          for (i = 0; i < 26; i++) dab(c, X(L * r()), Y(HIGH * r()), s * (3 + 6 * r()), s * (1 + 2 * r()), "96,96,98", 0.10); c.clearRect(X(0), Y(LOW + 3.3), s * OPEN, s * 3.25);
          [[P, P + 13 * B, 42.75, 51.5], [P, P + 13 * B, 28.85, 37.5], [P, P + 6 * B, 14.9, 23.45], [P, P + 6 * B, 3.66, 9.4], [P + 6 * B, P + 11 * B, 0, 23.45], [P + 11 * B, P + 13 * B, 14.9, 23.45], [P + 11 * B, P + 13 * B, 3.66, 9.4]].forEach(function (h) { c.clearRect(X(h[0]), Y(h[3]), s * (h[1] - h[0]), s * (h[3] - h[2])); });
        }, { seed: 5, cell: 15 });
        var E = P + 13 * B, IN0 = P + 6 * B, IN1 = P + 11 * B; tint(OPEN, E, 45.6, 51.5, B / 2, G + 0.02, 21); tint(P, E, 31.9, 37.5, B / 2, G + 0.02, 22); tint(P, IN0, 17.85, 23.45, B / 2, G + 0.02, 23); tint(IN1, E, 17.85, 23.45, B / 2, G + 0.02, 24); tint(P, IN0, 3.66, 9.4, B / 2, G + 0.02, 25); tint(IN1, E, 3.66, 9.4, B / 2, G + 0.02, 26);
        // the blade: courses of stone in three heights
        function courses(u0, u1, y0, y1, o, seed) { film(k, u0, u1, y0, y1, o, 6, function (c, X, Y, s, r) { var us = [], ys = [], u, y; for (u = u0 + 5.2; u < u1; u += 5.2) us.push(u); [73.4, 70.8, 65.7, 60, 57, 51.8, 46, 43, 37.9, 32, 29, 24, 18.1, 15.1, 10, 4.2].forEach(function (y) { if (y > y0 && y < y1) ys.push(y); }); joints(c, X, Y, s, us, [], y0, y1, u0, u1, 0.13); joints(c, X, Y, s, [], ys, y0, y1, u0, u1, 0.30); for (y = 0; y < 60; y++) { var a = Math.floor(r() * (u1 - u0) / 5.2) * 5.2 + u0, b = ys[Math.floor(r() * ys.length)] || y0; c.fillStyle = r() < 0.5 ? "rgba(92,80,64,.045)" : "rgba(226,216,198,.05)"; c.fillRect(X(a), Y(b), s * 5.2, s * 4); } for (y = 0; y < 8; y++) dab(c, X(mix(u0, u1, r())), Y(y1), s * (2 + 5 * r()), s * (1 + 3 * r()), "70,62,52", 0.20); }, { seed: seed, cell: 15 }); }
        courses(-14.6, 0, 0, TOP, -D, 3); courses(0, OPEN, 43, TOP, -D, 4); courses(OPEN, L, HIGH, TOP, -D, 6); courses(L, 141.8, 0, TOP, -D, 8);
      });
      end(function () { var b = (D - P) / 6; tint(0, D - P, 31.9, 37.5, b, G + 0.02, 31); tint(0, D - P, 17.85, 23.45, b, G + 0.02, 32); tint(0, D - P, 3.66, 9.4, b, G + 0.02, 33); film(k, 0, D, 0, LOW, 0, 6, function (c, X, Y, s, r) { var us = [], i, b = (D - P) / 3; for (i = 1; i <= 6; i++) us.push(i * b / 2); [[51.5, LOW], [37.5, 42.75], [23.45, 28.85], [9.4, 14.9], [0, 3.66]].forEach(function (q) { joints(c, X, Y, s, us, [], q[0], q[1], 0, D, 0.07); }); for (i = 0; i < 14; i++) dab(c, X(D * r()), Y(LOW * r()), s * (2 + 4 * r()), s * (1 + 2 * r()), "96,96,98", 0.10); [[42.75, 51.5], [28.85, 37.5], [14.9, 23.45], [3.66, 9.4]].forEach(function (h) { c.clearRect(X(0), Y(h[1]), s * (D - P), s * (h[1] - h[0])); }); }, { seed: 15, cell: 12 }); });
      k.at({ at: [3.4, 0, -79.5], turn: -90 }, function () { [[1, 8.3], [15.1, 22.2], [29, 36.1], [43, 50.1]].forEach(function (y, i) { tint(0, 47.2, y[0], y[1], 4.72, -0.48, 41 + i); }); film(k, 0, 47.2, 58.2, TOP, 0.8, 6, function (c, X, Y, s, r) { joints(c, X, Y, s, [4.7, 9.4, 14.1, 18.8, 23.6, 28.3, 33, 37.8, 42.5], [62, 65.8, 69.6], 58.2, TOP, 0, 47.2, 0.28); for (var i = 0; i < 8; i++) dab(c, X(47 * r()), Y(58 + 15 * r()), s * (3 + 4 * r()), s * (1 + 2 * r()), "96,96,98", 0.10); }, { seed: 17, cell: 12 }); });
    };
  });
  // ==================== the dark hall behind the lot
  // Two long bars with a spine of tan stone between them, from the early 2000s: dark ribbed siding, four ribbons of glass under silver louvers, shades drawn to every height, all of it lifted over an open corner with
  // concrete columns, a black ceiling and a stair hung under it. The short left end is one sheet of glass. The stone stair towers and the pale screen between them stand 33 feet back from the front, higher than the roof.
  model("blank-honors", { w: 156, h: 80, d: 72 }, function (k) {
    k.lit = 0; k.plot = [-18, 172, -10, 42];
    var rib = M.paint("#5b595e", { rough: 0.62, grime: 0.18 }), boards = M.boards("#57555a", { h: 0.775, wear: 0.06 }), trim = M.paint("#2b2c31", { rough: 0.55, grime: 0.2 }), silver = M.paint("#ccd1d3", { rough: 0.42, grime: 0.1 }), conc = M.paint("#a8a298", { rough: 0.93, grime: 0.5 }), conc2 = M.paint("#978f82", { rough: 0.95, grime: 0.6 }), stone = M.paint("#a3917a", { rough: 0.94, grime: 0.42 }), block = M.stone("#a59179", { h: 1.9, long: 1.7, relief: 0.10 }), screen = M.paint("#aeaca6", { rough: 0.8, grime: 0.35 }),
      black = M.paint("#1d1c1c", { rough: 0.9, grime: 0.3 }), roof = M.paint("#504f54", { rough: 0.95, grime: 0.6 }), gravel = M.paint("#76736d", { rough: 0.95, grime: 0.5 }), steel = M.paint("#23272c", { rough: 0.45, grime: 0.15 }), off = M.glaze("#2f3f40", { bay: 10, floor: 12.75, lit: 0 }), on = M.glaze("#2f3f40", { bay: 10, floor: 12.75, lit: 1 }), low = M.glaze("#2f3f40", { bay: 5, floor: 14, lit: 0 });
    var TOP = 78.6, W = 77.4, E = 132.7, S = 20.8, C0 = 24.2, C1 = 27, G = -0.55, D = -33, D2 = -48, D3 = -72, HI = 91.6, Z = { cell: 44 };      // E: right end of the front; S: where the open corner ends; C0, C1: the concrete beam; G: the glass; D, D2, D3: back of the front bar, of the spine and of the back bar; HI: top of the spine
    var A = [1, 11.2, 21, 30.8, 40.6, 50.9], B = [50.9, 60.1, 70.3, 81.3, 91.5], ROWS = [[68.7, 76.6], [56.2, 64.2], [43.7, 51.7], [31.2, 39.2]], PIER = [[30.2, 31.9], [50, 51.6], [70, 71.6], [90, 91.6], [110, 111.6], [130.6, E]];
    function thin(n, fn) { k.fine(6 + n * 0.01, fn); }

    // ---- the front: siding, and four ribbons of glass that run on as a narrow strip to the right
    k.wall({ u: [0.5, E], y: [C1, W], o: 0, m: rib, reveal: trim, cell: 9, holes: [].concat.apply([], ROWS.map(function (r) { return [{ u: 0.95, y: r[0], w: 49.95, h: r[1] - r[0], deep: 0.6 }, { u: 50.9, y: r[1] - 4.3, w: 40.6, h: 4.3, deep: 0.6 }]; })) });
    ROWS.forEach(function (r, n) {
      var y = r[0], t = r[1], f = (3 - n) * 12.75 + 2.3;
      function glass(a, b, y0, i, lit) { k.face([a, y0, G], [b, y0, G], [b, t, G], [a, t, G], lit ? on : off, { cell: 30, uv: [[i * 10 + 0.2, f + y0 - y], [i * 10 + 9.8, f + y0 - y], [i * 10 + 9.8, f + t - y], [i * 10 + 0.2, f + t - y]] }); }
      apart(k, 1, function () { for (var i = 0; i < 5; i++) glass(A[i], A[i + 1], y, i, (n === 1 && (i === 1 || i === 3)) || (n === 2 && i === 2)); for (i = 0; i < 4; i++) glass(B[i], B[i + 1], t - 4.3, i + 5, n === 2 && i === 1); });
      thin(1, function () { for (var i = 1; i < 5; i++) k.box(A[i] - 0.11, A[i] + 0.11, y, t, G, -0.12, trim, { cell: 9, skip: "top bottom" }); for (i = 1; i < 4; i++) k.box(B[i] - 0.1, B[i] + 0.1, t - 4.3, t, G, -0.12, trim, { cell: 9, skip: "top bottom" }); });
      thin(2, function () { k.box(0.95, 50.9, y, y + 0.2, G, 0.05, silver, Z); k.box(0.95, 1.2, y + 0.2, t, G, 0.05, silver, { cell: 9, skip: "top bottom" }); k.box(50.7, 50.95, y, t, G, 0.05, silver, { cell: 9, skip: "top bottom" }); k.box(50.95, 91.5, t - 4.3, t - 4.12, G, 0.05, silver, Z); k.box(91.28, 91.5, t - 4.12, t, G, 0.05, silver, { skip: "top bottom" }); k.box(0.95, 91.5, t - 0.13, t, G, 0.05, silver, Z); });
      // the louvers: four tilted blades across the upper half
      thin(3, function () { [0.75, 1.85, 3.0, 4.15].forEach(function (d) { var v = t - d; k.face([1.2, v - 0.17, 0.36], [91.3, v - 0.17, 0.36], [91.3, v + 0.19, -0.06], [1.2, v + 0.19, -0.06], silver, Z); k.face([1.2, v - 0.23, 0.36], [91.3, v - 0.23, 0.36], [91.3, v - 0.17, 0.36], [1.2, v - 0.17, 0.36], silver, Z); }); });
    });
    thin(4, function () { k.box(0.42, E, C1, C1 + 0.42, -0.1, 0.07, trim, Z); k.box(0.4, 0.95, C1, W, -0.1, 0.07, trim, { cell: 13, skip: "top bottom" }); });

    // ---- the left end: one sheet of glass in large squares, set in dark steel, and the short return behind it
    west(k, 0.5, D, 0, function (L) { k.wall({ u: [0, L], y: [C1, W], o: 0, m: trim, cell: 14, holes: [{ u: 0.7, y: 27.9, w: L - 1.4, h: 48.8, deep: 0.1 }] }); k.window({ u: 0.7, y: 27.9, w: L - 1.4, h: 48.8, kind: "fixed", cols: 7, rows: 12, fw: 0.16, lit: 0, blind: 0, deep: 0.1, sill: false, frame: M.paint("#6b7379", { rough: 0.4 }) }, 0); });
    k.at({ at: [5, 0, D], turn: 180 }, function () { k.wall({ u: [0, 4.5], y: [C1, W], o: 0, m: boards, cell: 14 }); });
    east(k, E, D, 0, function (L) { k.wall({ u: [0, L], y: [C1, W], o: 0, m: boards, cell: 14, holes: ROWS.map(function (r) { return { u: 12, y: r[0] + 1, w: 9, h: 6, deep: 0.5 }; }) }); ROWS.forEach(function (r, n) { k.face([12, r[0] + 1, -0.5], [21, r[0] + 1, -0.5], [21, r[0] + 7, -0.5], [12, r[0] + 7, -0.5], off, { cell: 20, uv: [[90.3, 2.5], [99.6, 2.5], [99.6, 8.5], [90.3, 8.5]] }); }); k.wall({ u: [0, L], y: [0, C1], o: 0, m: conc, cell: 12 }); });

    // ---- the concrete frame and the ground floor
    k.box(0.1, E, C0, C1, -1.7, 0.04, conc, { cell: 10 }); k.box(0.1, 1.8, C0, C1, D, -1.7, conc, { cell: 9, all: true, skip: "front" }); k.box(1.8, S, C0, C1, D, D + 1.5, conc2, { cell: 9, skip: "left right" });
    k.face([1.8, 26.3, D + 1.5], [S, 26.3, D + 1.5], [S, 26.3, -1.7], [1.8, 26.3, -1.7], black, { cell: 7 }); k.face([0.4, 0.06, 0], [S, 0.06, 0], [S, 0.06, D3 + 2], [0.4, 0.06, D3 + 2], conc2, { cell: 8 });
    function post(u, o, r, y) { var c = r * 0.30; k.extrude([[u - r + c, o + r], [u + r - c, o + r], [u + r, o + r - c], [u + r, o - r + c], [u + r - c, o - r], [u - r + c, o - r], [u - r, o - r + c], [u - r, o + r - c]], "y", 0, y, conc, { caps: false, cell: 6 }); }
    post(11.2, -1.0, 0.95, C0); post(5.9, D + 1, 0.95, C0);
    west(k, S, D2, -0.05, function (L) { k.wall({ u: [0, L], y: [0, 26.3], o: 0, m: conc, cell: 6, holes: [{ u: 3, y: 0, w: 3.6, h: 7.6, deep: 0.5, m: steel }] }); k.face([3, 0, -0.45], [6.6, 0, -0.45], [6.6, 7.6, -0.45], [3, 7.6, -0.45], M.paint("#5b6064", { rough: 0.5 })); });
    k.box(S, S + 0.95, 0, C0, -1.4, -0.05, conc, { cell: 8, skip: "left top bottom" }); k.box(S + 0.95, E, 0, 1.6, -1.2, -0.05, conc, { cell: 10, skip: "left right" });
    var PANES = [[21.75, 24.9, 28.75, 30.2], [31.9, 33.25, 37.2, 41.1, 45.1, 49, 50], [51.6, 53, 57, 61, 65, 69, 70], [71.6, 73, 77, 81, 85, 89, 90], [91.6, 93, 97, 101, 105, 109, 110], [111.6, 113, 117, 121, 125, 129, 130.6]];
    PIER.forEach(function (p, n) {
      var P = PANES[n], a = P[0], b = P[P.length - 1];
      k.extrude([[p[0], -0.05 - 0.28], [p[0] + 0.28, -0.05], [p[1] - 0.28, -0.05], [p[1], -0.33], [p[1], -1.4], [p[0], -1.4]], "y", 0, C0, conc, { caps: false, open: [4], cell: 7 });
      apart(k, 1, function () { for (var i = 0; i < P.length - 1; i++) { var x = (n * 7 + i) * 5 + 0.3 + (5 - (P[i + 1] - P[i])) / 2, x1 = x + P[i + 1] - P[i] - 0.6; k.face([P[i], 1.6, -0.85], [P[i + 1], 1.6, -0.85], [P[i + 1], 13.5, -0.85], [P[i], 13.5, -0.85], low, { cell: 24, uv: [[x, 2.35], [x1, 2.35], [x1, 13.8], [x, 13.8]] }); if (n !== 1 || i < 2 || i > 3) k.face([P[i], 14.7, -0.85], [P[i + 1], 14.7, -0.85], [P[i + 1], C0, -0.85], [P[i], C0, -0.85], low, { cell: 24, uv: [[x, 16.4], [x1, 16.4], [x1, 25.8], [x, 25.8]] }); } });
      thin(5, function () { k.box(a, b, 13.5, 14.7, -0.9, -0.5, steel, { cell: 22, skip: "left right" }); k.box(a, b, 14.7, 14.95, -0.9, -0.42, silver, { cell: 22, skip: "left right" }); k.box(a, b, 10.8, 11.0, -0.9, -0.62, steel, { cell: 22, skip: "left right" }); for (var i = 0; i < P.length - 1; i++) k.box(P[i] - (i ? 0.13 : 0), P[i] + (i ? 0.13 : 0.2), 1.6, C0, -0.9, -0.56, steel, { cell: 24, skip: "top bottom" }); });
    });
    k.shop({ u: [37.2, 45.1], y: [14.9, C0], o: -0.7, frame: steel, fw: 0.1, parts: ["glass 3.9", "glass 4"], bulk: 0.01, scene: "cafe", level: 0.42, deep: 26 });
    // under the open corner: the stone pier, a concrete bridge from the column to the wall, the stair over it, and a bench along the wall
    k.box(4.6, 8.6, 0, C0 + 0.2, -46.2, -34.6, block, { cell: 7, all: true, skip: "top bottom" });
    k.box(6.8, S, 12.4, 13.7, D + 0.2, D + 1.8, conc, { cell: 8, all: true, skip: "left right" });
    apart(k, 2, function () { k.extrude([[16.9, 13.7], [17.4, 14.6], [9.2, 21.2], [7.4, 21.2], [7.4, 19.7]], "o", D - 3.4, D + 0.1, steel, { cell: 6 }); k.box(16.6, 17.2, 13.7, 26.3, D - 0.5, D + 0.1, steel, { cell: 8, all: true, skip: "top bottom" }); k.box(9, 17, 19.0, 19.25, D - 0.1, D + 0.12, steel, Z); k.box(19.2, S, 1.45, 1.8, -13, -4, black, { all: true, cell: 9 }); [-11.5, -5.6].forEach(function (o) { k.box(19.7, S, 0, 1.45, o - 0.3, o + 0.3, conc2, { all: true, skip: "top bottom" }); }); });

    // ---- the spine: stone stair towers at its two ends, the screen round the machines between them
    west(k, 5, D2, D, function (L) { k.wall({ u: [0, L], y: [C0, HI], o: 0, m: stone, cell: 9 }); }); k.face([5, 77, D], [31.2, 77, D], [31.2, HI, D], [5, HI, D], stone, { cell: 8 }); east(k, 32, D2, D, function (L) { k.wall({ u: [0, L], y: [77, HI], o: 0, m: stone, cell: 9 }); }); k.face([32, HI - 14.6, D2], [5, HI - 14.6, D2], [5, HI, D2], [32, HI, D2], stone, { cell: 14 });
    k.face([31.2, 77, D], [131, 77, D], [131, HI - 0.4, D], [31.2, HI - 0.4, D], screen, { cell: 9 }); k.face([131, 77, D2], [32, 77, D2], [32, HI - 0.4, D2], [131, HI - 0.4, D2], screen, { cell: 16 }); k.face([32, 80, D], [131, 80, D], [131, 80, D2], [32, 80, D2], black, { cell: 20 });
    k.face([131, 77, D], [E, 77, D], [E, HI, D], [131, HI, D], stone, { cell: 9 }); k.wall({ u: [E, 156], y: [0, HI], o: D + 0.4, m: stone, cell: 9, holes: [{ u: 140, y: 30, w: 3, h: 44, deep: 0.5 }] }); k.face([140, 30, D - 0.1], [143, 30, D - 0.1], [143, 74, D - 0.1], [140, 74, D - 0.1], off, { uv: [[70.3, 3], [73.3, 3], [73.3, 47], [70.3, 47]], cell: 16 }); east(k, 156, D2 - 0.4, D + 0.4, function (L) { k.wall({ u: [0, L], y: [0, HI], o: 0, m: stone, cell: 12 }); }); west(k, 131, D2, D, function (L) { k.wall({ u: [0, L], y: [80, HI], o: 0, m: stone, cell: 12 }); });
    k.face([6, HI - 1, D - 1], [31, HI - 1, D - 1], [31, HI - 1, D2 + 1], [6, HI - 1, D2 + 1], gravel, { cell: 14 }); k.face([132, HI - 1, D - 1], [155, HI - 1, D - 1], [155, HI - 1, D2], [132, HI - 1, D2], gravel, { cell: 14 });
    thin(6, function () { [[4.9, 32.1], [130.9, 156.1]].forEach(function (u) { k.box(u[0], u[1], HI, HI + 0.16, D - 1, D + 0.12, silver, { all: true, cell: 14, skip: "bottom" }); k.box(u[0], u[1], HI, HI + 0.16, D2 - 0.5, D2 + 1, silver, { all: true, cell: 14, skip: "bottom" }); k.box(u[0], u[0] + 1, HI, HI + 0.16, D2 + 1, D - 1, silver, { all: true, cell: 14, skip: "bottom front back" }); k.box(u[1] - 1, u[1], HI, HI + 0.16, D2 + 1, D - 1, silver, { all: true, cell: 14, skip: "bottom front back" }); }); k.box(32.1, 130.9, HI - 0.4, HI - 0.24, D - 0.4, D + 0.08, silver, { all: true, cell: 30, skip: "bottom left right" }); k.box(32.1, 130.9, HI - 0.4, HI - 0.24, D2 - 0.1, D2 + 0.4, silver, { all: true, cell: 30, skip: "bottom left right" }); });

    // ---- the back bar: dark ends, a glass front toward the river, a glass way in under it
    west(k, 1.8, D3, D2, function (L) { k.wall({ u: [0, L], y: [C1, W], o: 0, m: boards, cell: 12, holes: ROWS.map(function (r) { return { u: 2.2, y: r[0] + 0.6, w: 8, h: 7, deep: 0.45 }; }) }); ROWS.forEach(function (r, n) { k.face([2.2, r[0] + 0.6, -0.42], [10.2, r[0] + 0.6, -0.42], [10.2, r[0] + 7.6, -0.42], [2.2, r[0] + 7.6, -0.42], n === 3 ? on : off, { cell: 20, uv: [[120.3, n * 12.75 + 2.5], [129.6, n * 12.75 + 2.5], [129.6, n * 12.75 + 9.5], [120.3, n * 12.75 + 9.5]] }); }); k.box(-0.4, L, C0 + 0.6, C1, -1, 0.3, silver, { cell: 12, skip: "left" }); });
    k.face([1.8, C0 + 0.6, D3], [22, C0 + 0.6, D3], [22, C0 + 0.6, D2], [1.8, C0 + 0.6, D2], black, { cell: 9 }); [[6, D3 + 2.5], [20, D3 + 2.5]].forEach(function (p) { k.box(p[0] - 0.4, p[0] + 0.4, 0, C0 + 0.6, p[1] - 0.4, p[1] + 0.4, steel, { all: true, skip: "top bottom", cell: 9 }); });
    west(k, 22, D3 + 1, D2, function (L) { k.shop({ u: [0, L], y: [0.1, 9.4], o: 0.12, frame: steel, fw: 0.12, parts: ["glass 4", "glass 4", "door 6", "glass 4", "glass 4.6"], bulk: 0.01, scene: "lobby", level: 0.46, deep: 40 }); k.shop({ u: [0, L], y: [9.4, C0 + 0.6], o: 0.12, frame: steel, fw: 0.12, parts: ["glass 4", "glass 4", "glass 6", "glass 4", "glass 4.6"], bulk: 0.01, scene: "lobby", level: 0.28, deep: 40, rungs: 2 }); });
    k.fine(14, function () {
      north(k, D3, 1.8, 143.5, function (L) { k.face([0, C1, 0], [L, C1, 0], [L, W, 0], [0, W, 0], M.glaze("#8b9698", { bay: 9.8, floor: 12.75, lit: 0.2 }), { cell: 16, uv: [[0, 0], [L, 0], [L, 50.4], [0, 50.4]] }); k.box(0, L, C0, C1, -1, 0.3, silver, { cell: 30 }); k.face([0, 0, -1], [L - 20.2, 0, -1], [L - 20.2, C0, -1], [0, C0, -1], low, { cell: 16, uv: [[0, 2.3], [L - 20.2, 2.3], [L - 20.2, 26.2], [0, 26.2]] }); });
      east(k, 143.5, D3, D2, function (L) { k.wall({ u: [0, L], y: [0, W], o: 0, m: boards }); });
      k.face([1, 78.2, -1], [E - 1, 78.2, -1], [E - 1, 78.2, D], [1, 78.2, D], roof); k.face([2.6, 78.2, D2], [142.7, 78.2, D2], [142.7, 78.2, D3 + 1], [2.6, 78.2, D3 + 1], roof);
    });
    // the dark edge of the roofs
    thin(7, function () { var q = { all: true, cell: 22, skip: "bottom" }; k.box(0.22, E + 0.25, W, TOP, -1.1, 0.24, trim, q); k.box(0.22, 1.3, W, TOP, D, -1.1, trim, q); k.box(E - 0.9, E + 0.25, W, TOP, D, -1.1, trim, q); k.box(1.55, 2.7, W, TOP, D3, D2, trim, q); k.box(142.6, 143.75, W, TOP, D3, D2, trim, q); k.box(1.55, 143.75, W, TOP, D3 - 0.25, D3 + 0.9, trim, q); });

    return function () {
      // two thin masts and a stub on the roof
      [[31.6, 110.4], [84.5, 104.8], [93, 95.4]].forEach(function (m) { k.rod([m[0], 80, D - 0.5], [m[0], m[1], D - 0.5], 0.13, trim, { n: 5, r2: 0.07 }); });
      // lamps in the black ceiling
      [[6.5, -9], [15.5, -9], [11, -23]].forEach(function (p) { k.light(p[0], 25.9, p[1], "#ffdfb4", 0.30, { down: true, r: 0.5 }); k.face([p[0] - 0.9, 26.55, p[1] - 0.4], [p[0] + 0.9, 26.55, p[1] - 0.4], [p[0] + 0.9, 26.55, p[1] + 0.4], [p[0] - 0.9, 26.55, p[1] + 0.4], M.light("#ffe8c6", 1.0)); });
      k.light(12, 23.6, -58, "#ffcf98", 0.22, { down: true, r: 0.5 });
      // the shades: how far down (1: to the sill) and of what color, pane by pane as on the photographs; w: the white ends of walls that show behind the glass
      var SH = [[[1, 0], [1, 0], [0.66, 0], [1, 0], [0.82, 0]], [[0.34, 0], [0.22, 0], [0.96, 0], [0, 0], [0.97, 0]], [[0.93, 0], [0.30, 0], [0, 0], [1, 1], [1, 0]], [[0.80, 0], [1, 2], [0.69, 0], [1, 1], [1, 0]]], SB = [[0.5, 1, 0.4, 0.8], [0.9, 0.3, 1, 0.5], [0.6, 0, 1, 0.3], [1, 0.5, 0.7, 0.4]], C = ["216,229,225", "178,184,226", "192,201,224"];
      function draw(P, S1, r0, r1) { return function (c, X, Y, s, r) {
        var h = r1 - r0, i, j; for (i = 0; i < S1.length; i++) { var a = P[i] + 0.1, b = P[i + 1] - 0.1, q = typeof S1[i] === "number" ? [S1[i], 0] : S1[i], d = h * q[0], g; if (q[0]) { g = c.createLinearGradient(0, Y(r1), 0, Y(r1 - d)); g.addColorStop(0, "rgba(" + C[q[1]] + ",.90)"); g.addColorStop(1, "rgba(" + C[q[1]] + ",1)"); c.fillStyle = g; c.fillRect(X(a), Y(r1), s * (b - a), s * d); c.fillStyle = "rgba(60,72,72,.35)"; if (q[0] < 0.99) c.fillRect(X(a), Y(r1 - d) - s * 0.16, s * (b - a), Math.max(1, s * 0.16)); for (j = 1; j < 4; j++) { c.fillStyle = "rgba(70,84,84,.10)"; c.fillRect(X(mix(a, b, j / 4 + 0.03 * r())), Y(r1), Math.max(1, s * 0.12), s * d); } } if (q[0] < 0.9) for (j = 0; j < 4; j++) dab(c, X(mix(a, b, r())), Y(r0 + (h - d) * r()), s * (0.8 + 1.6 * r()), s * (0.5 + 0.7 * r()), "150,170,170", 0.10); }
        [1, 3].forEach(function (n) { if (S1.length === 5) [-0.98, 0.14].forEach(function (e) { c.fillStyle = "rgba(226,238,234,.95)"; c.fillRect(X(P[n] + e), Y(r1), s * 0.84, s * h); }); }); if (S1.length === 5) { c.fillStyle = "rgba(226,238,234,.95)"; c.fillRect(X(P[5] - 1.15), Y(r1), s * 0.85, s * h); }
      }; }
      ROWS.forEach(function (r, n) { film(k, 1, 50.9, r[0] + 0.1, r[1], -0.24, 8, draw(A, SH[n], r[0], r[1]), { seed: 50 + n, cell: 4.4, color: "#b8ccc7" }); film(k, 50.9, 91.5, r[1] - 4.2, r[1], -0.24, 6, draw(B, SB[n], r[1] - 4.3, r[1]), { seed: 60 + n, cell: 5, color: "#b8ccc7" }); });
      // the siding: ribs of nine inches, light above and dark underneath, in lengths of twenty feet; painted, so that they do not shimmer from far away
      [[0.95, 66.4], [66.4, E]].forEach(function (g, n) { film(k, g[0], g[1], C1 + 0.42, W, 0, 5.1613, function (c, X, Y, s, r) {
        var y, u; for (u = g[0]; u < g[1]; u += 20) for (y = C1; y < W; y += 0.775 * 6) { c.fillStyle = r() < 0.5 ? "rgba(255,250,245,.030)" : "rgba(10,10,14,.07)"; c.fillRect(X(u), Y(y + 4.65), s * 20, s * 4.65); }
        for (y = 0; y < 270; y += 4) { c.fillStyle = "rgba(236,232,240,.10)"; c.fillRect(0, y, 400, 1); c.fillStyle = "rgba(14,14,18,.30)"; c.fillRect(0, y + 2, 400, 1); c.fillStyle = "rgba(10,10,14,.62)"; c.fillRect(0, y + 3, 400, 1); } c.fillStyle = "rgba(8,8,12,.35)"; for (u = g[0] + 20; u < g[1]; u += 20) c.fillRect(Math.round(X(u)), 0, 1, 270);
        for (y = 0; y < 14; y++) dab(c, X(mix(g[0], g[1], r())), Y(mix(C1, W, r())), s * (2 + 5 * r()), s * (1 + 3 * r()), "150,146,150", 0.07);
        ROWS.forEach(function (q) { c.clearRect(X(0), Y(q[1]), s * 50.95, s * (q[1] - q[0])); c.clearRect(X(0), Y(q[1]), s * 91.5, s * 4.3); });
      }, { seed: 90 + n, cell: 22, color: "#403e43" }); });
      // the ground floor: shades in the upper panes, tall curtains in some of the lower ones
      film(k, S + 0.95, 130.6, 1.6, C0, -0.66, 6, function (c, X, Y, s, r) { PANES.forEach(function (P, n) { for (var i = 0; i < P.length - 1; i++) { var a = P[i], b = P[i + 1], d = n === 1 && (i === 2 || i === 3) ? 1.5 : (n === 1 && i > 3) || n === 4 ? 9.2 : 5.6 + 0.5 * r(); c.fillStyle = "rgba(200,214,208,.94)"; c.fillRect(X(a), Y(C0), s * (b - a), s * d); { c.fillStyle = "rgba(168,192,186," + (0.70 + 0.14 * r()).toFixed(2) + ")"; c.fillRect(X(a), Y(13.5), s * (b - a), s * 11.9); } } c.clearRect(X(P[P.length - 1]), 0, s * 1.6, s * 24); }); c.clearRect(X(S), Y(14.95), s * 112, s * 1.45); }, { seed: 77, cell: 6, color: "#a9beb6" });
      // the screen on the roof: joints every five feet, one panel paler than the rest
      film(k, 32, 131, 79, HI - 0.4, D, 5, function (c, X, Y, s, r) { for (var u = 32; u < 131; u += 5) { c.fillStyle = r() < 0.5 ? "rgba(214,214,208,.10)" : "rgba(80,80,80,.09)"; c.fillRect(X(u), Y(HI), s * 5, s * 13); c.fillStyle = "rgba(56,56,58,.55)"; c.fillRect(X(u), Y(HI), Math.max(1, s * 0.16), s * 13); } c.fillStyle = "rgba(226,224,214,.30)"; c.fillRect(X(47.2), Y(HI - 1.2), s * 4.7, s * 11); for (u = 0; u < 14; u++) dab(c, X(32 + 99 * r()), Y(79 + 12 * r()), s * (2 + 4 * r()), s * (1 + 2 * r()), "70,68,64", 0.14); }, { seed: 81, cell: 16, color: "#8a8883" });
      // cast concrete: joints and tie holes on the wall of the open corner, joints and stains on the beam
      west(k, S, D2, -0.05, function (L) { film(k, 8, L, 0, 24, 0, 7, function (c, X, Y, s, r) { var i, j; c.fillStyle = "rgba(50,48,44,.55)"; [7.9, 16].forEach(function (y) { c.fillRect(X(0), Y(y), s * L, Math.max(1, s * 0.07)); }); for (i = L - 8; i > 8; i -= 8) c.fillRect(X(i), 0, Math.max(1, s * 0.07), s * 24); for (i = L - 2; i > 8; i -= 4) for (j = 2; j < 24; j += 4) { c.fillStyle = "rgba(34,32,30,.8)"; c.beginPath(); c.arc(X(i), Y(j), Math.max(1, s * 0.12), 0, 7); c.fill(); } for (i = 0; i < 16; i++) dab(c, X(8 + (L - 8) * r()), Y(24 * r()), s * (1 + 3 * r()), s * (2 + 4 * r()), "74,68,60", 0.16); }, { seed: 84, cell: 9, color: "#8f897e" }); });
      film(k, 0.1, E, C0, C1, 0.04, 6, function (c, X, Y, s, r) { var i; c.fillStyle = "rgba(52,48,44,.55)"; [10.2, 12.2, 30.2, 31.9, 50, 51.6, 70, 71.6, 90, 91.6, 110, 111.6].forEach(function (u) { c.fillRect(X(u), 0, Math.max(1, s * 0.08), s * 4); }); for (i = 0; i < 36; i++) dab(c, X(E * r()), Y(C1), s * (0.5 + 1.6 * r()), s * (0.8 + 2 * r()), "66,60,54", 0.15); }, { seed: 86, cell: 14, color: "#8f897e" });
    };
  });

  // ==================== the apartment house on the alley
  // Three floors of dark red brick from the twenties, a hundred feet long, seen end-on from Clinton Street: white windows of six panes over six, in twos and threes, under flat brick arches; a parapet that climbs
  // in steps away from the alley; a white roof. Left is the alley: small windows, brown rain pipes, and a gap in the wall with the iron fire stairs. Right is the courtyard, with two square bays.
  model("burkley-place", { w: 50, h: 34.2, d: 110 }, function (k) {
    k.lit = 0; k.plot = [-22, 66, -122, 24];
    var brick = M.brick("#a27060", { h: 0.225, long: 3, mortar: 0.55, vary: 0.24 }), white = M.paint("#d8d4c8", { rough: 0.75, grime: 0.5 }), bright = M.paint("#e3dfd4", { rough: 0.65, grime: 0.3 }), stone = M.paint("#c6bfae", { rough: 0.9, grime: 0.7 }), cap = M.paint("#51453e", { rough: 0.85, grime: 0.5 }), capTop = M.paint("#8f887e", { rough: 0.9, grime: 0.6 }),
      edge = M.paint("#aeb0ac", { rough: 0.6, grime: 0.4 }), sheet = M.paint("#cfcfc8", { rough: 0.95, grime: 0.5 }), brown = M.paint("#3f2d27", { rough: 0.7 }), steel = M.paint("#9a9c9b", { rough: 0.6, grime: 0.4 }), iron = M.paint("#4a4a4a", { rough: 0.8 }), cream = M.paint("#c9c1ab", { rough: 0.7, grime: 0.5 }), dark = M.paint("#1b1c1e", { rough: 0.5 }), grey = M.paint("#a8a8a2", { rough: 0.7, grime: 0.5 });
    var W = 41.5, B = 50, L = 100.2, EAVE = 31.1, F = 9.53, N0 = 44.4, N1 = 55.4, NU = 4, C30 = { cell: 30 }, STEP = [[0, 3.3, 33.0], [3.3, 9.4, 33.3], [9.4, 25, 33.75], [25, W, 34.15]], ST = 34.15;

    // ---- windows. Each opening is a white box with one, two or three sashes in it. e: { u, y, w, h, arch, n: sashes, at: [[from, wide], ...], q: one set of options for each sash, bars: white glazing bars }
    function sill(e, o) { k.box(e.u - 0.42, e.u + e.w + 0.42, e.y - 0.5, e.y, o - 0.3, o + 0.18, stone, C30); }
    function fill(e, o) {
      var z = o - 0.42, a = e.arch || 0, at = e.at || [[0.12, e.w - 0.24]], h = e.h - a - 0.16; k.face([e.u, e.y, z], [e.u + e.w, e.y, z], [e.u + e.w, e.y + e.h, z], [e.u, e.y + e.h, z], white, C30);
      at.forEach(function (p, i) {
        var q = e.q && e.q[i] || {}, u = e.u + p[0], y = e.y + 0.1, w = p[1], f = 0.15, c = q.cols === undefined ? 3 : q.cols, r = 2, j, g = o - 0.305, m = y + h * 0.5; function bar(x0, x1, y0, y1) { k.face([x0, y0, g], [x1, y0, g], [x1, y1, g], [x0, y1, g], bright, C30); }
        k.window({ u: u, y: y, w: w, h: h, deep: 0.26, fw: f, frame: bright, sill: false, kind: "sash", lit: q.lit || 0, blind: q.blind === undefined ? 0 : q.blind, hue: q.hue === undefined ? 0.2 : q.hue }, o);
        if (c > 1 && e.bars !== false && q.bars !== false) { for (j = 1; j < c; j++) bar(u + f + (w - 2 * f) * j / c - 0.04, u + f + (w - 2 * f) * j / c + 0.04, y + f, y + h - f); if (c > 2) [0.25, 0.75].forEach(function (t) { bar(u + f, u + w - f, y + h * t - 0.04, y + h * t + 0.04); }); }
        if (i) k.box(e.u + at[i - 1][0] + at[i - 1][1], u, e.y, e.y + e.h - a - 0.05, z, o - 0.12, white, { cell: 30, skip: "top bottom" });
      });
    }
    function wall(q, list, o) {
      o = o || 0; q.holes = list.map(function (e) { return { u: e.u, y: e.y, w: e.w, h: e.h, deep: 0.42, m: white }; }).concat(q.holes || []); q.o = o; q.m = brick; k.wall(q);
      list.forEach(function (e) { fill(e, o); var a = e.arch, t = e.y + e.h, c, i; if (a) for (i = 0; i < 4; i++) { c = [a, a * 0.25, 0, a * 0.25, a]; k.face([e.u + e.w * i / 4, t - c[i], o], [e.u + e.w * (i + 1) / 4, t - c[i + 1], o], [e.u + e.w * (i + 1) / 4, t, o], [e.u + e.w * i / 4, t, o], brick, C30); } }); apart(k, 1, function () { list.forEach(function (e) { if (e.sill !== false) sill(e, o); }); });
    }
    var THREE = [[0.41, 2.5], [3.76, 2.0], [6.62, 2.5]], HW = 29.8;                 // the threefold window of the end wall and of the bays; HW: the heads of the top floor there
    function three(u, i, q, bars) { return { u: u, y: HW - 6 - F * i, w: 9.53, h: 6, arch: 0.22, at: THREE, q: q, bars: bars }; }
    function two(u, w, y, h, q, bars) { var s = (w - 0.24 - 0.5) / 2; return { u: u, y: y, w: w, h: h, arch: 0.3, at: [[0.12, s], [0.12 + s + 0.5, s]], q: q, bars: bars }; }
    function one(u, w, y, h, q, arch) { return { u: u, y: y, w: w, h: h, arch: arch === undefined ? 0.16 : arch, q: [q || {}] }; }

    // ---- the end wall toward Clinton Street: on every floor a threefold window on the left, a narrow one in the middle (two at the top) and a single one on the right
    var END = [];
    [[{ blind: 1, bars: false, lit: 0.34, hue: 0.16 }, { blind: 1, bars: false, lit: 0.34, hue: 0.16 }, { blind: 1, bars: false, lit: 0.34, hue: 0.16 }], [{ blind: 0 }, { blind: 0 }, { blind: 0 }], [{ blind: 3 }, { blind: 2 }, { blind: 3 }]].forEach(function (q, i) {
      END.push(three(3.85, i, q)); END.push(one(16.75, 2.15, HW - 4.05 - F * i, 4.05, { cols: 2, blind: i === 1 ? 1 : 0, lit: i === 1 ? 0.36 : 0, hue: 0.3 }, 0.12)); if (!i) END.push(one(21.9, 2.15, HW - 4.05, 4.05, { cols: 2, blind: 3 }, 0.12)); END.push(one(33.0, 3.75, HW - 6 - F * i, 6, i ? { blind: i === 1 ? 0 : 2 } : { blind: 1, bars: false }));
    });
    wall({ u: [0, W], y: [0, EAVE], cell: 3.1 }, END);

    // ---- the alley: its wall in two halves on either side of the gap. s counts feet back from the street end
    var HN = 28.95, NEAR = [], FAR = [], GAP = [];
    function flip(list, end) { return list.map(function (e) { var c = {}, x; for (x in e) c[x] = e[x]; c.u = end - e.u - e.w; if (e.at) c.at = e.at.map(function (p) { return [e.w - p[0] - p[1], p[1]]; }).reverse(); if (e.q) c.q = e.q.slice().reverse(); return c; }); }
    [0, 1, 2].forEach(function (i) {
      var y = HN - 4.8 - F * i;
      NEAR.push(two(18.75, 3.4, y, 4.8, [{ cols: 2, blind: i ? 0 : 3 }, { cols: 2, blind: i ? 0 : 3 }])); NEAR.push(one(28.4, 1.8, HN - 0.35 - 3.95 - F * i, 3.95, { cols: 2, blind: i === 2 ? 3 : 0 }, 0.1)); NEAR.push(two(33.95, 5.15, y, 4.8, i === 1 ? [{ blind: 3, lit: 0.46, hue: 0.12 }, { blind: 3, lit: 0.46, hue: 0.12 }] : [{ blind: i ? 2 : 0 }, { blind: i ? 0 : 0 }], false));
      FAR.push(two(58.7, 5.25, y, 4.8, i ? [{ blind: 0 }, { blind: i === 2 ? 3 : 0 }] : [{ blind: 0, bars: true }, { blind: 2, bars: false }])); FAR.push(two(70.25, 3.45, y, 4.8, i ? [{ cols: 2, blind: 0 }, { cols: 2, blind: 0 }] : [{ cols: 2, blind: 2, lit: 0.36, hue: 0.3, bars: false }, { cols: 2, blind: 2, lit: 0.36, hue: 0.3, bars: false }])); FAR.push(one(79.5, 3.5, y - 0.4, 5.2, { blind: i === 1 ? 1 : 0, bars: i > 0 })); FAR.push(one(91.2, 3.5, y - 0.4, 5.2, { blind: i ? 0 : 1 }));
      GAP.push(one(48.95, 1.4, HN - 5 - F * i, 5, { cols: 1, blind: 0 }, 0.1));
    });
    west(k, 0, -N0, 0, function (l) { wall({ u: [0, l], y: [0, EAVE], cell: 3.3 }, flip(NEAR, N0)); }); west(k, 0, -L, -N1, function (l) { wall({ u: [0, l], y: [0, EAVE], cell: 3.6 }, flip(FAR, L)); });
    west(k, NU, -N1, -N0, function (l) { wall({ u: [0, l], y: [0, EAVE], cell: 2.8, holes: [0, 1, 2].map(function (i) { return { u: N1 - 48.05, y: 20.95 - F * i, w: 2.55, h: 6.95, deep: 0.3, m: white }; }) }, flip(GAP, N1)); });
    k.wall({ u: [0, NU], y: [0, EAVE], o: -N1, m: brick, cell: 3 }); north(k, -N0, 0, NU, function (l) { k.wall({ u: [0, l], y: [0, EAVE], o: 0, m: brick, cell: 3 }); });

    // ---- the courtyard: single windows, two bays with threefold ones, and pairs between them
    function plain(e) { e.arch = 0; return e; }
    function south(u, a, b, list) { east(k, u, -b, -a, function (l) { wall({ u: [0, l], y: [0, ST - 0.28], cell: 6.5 }, list.map(function (e) { e.u -= a; return plain(e); })); }); }
    function floors(fn) { var r = []; [0, 1, 2].forEach(function (i) { r = r.concat(fn(i)); }); return r; }
    k.fine(5.3, function () {                // seen only from behind: coarser light
      south(W, 0, 27.6, floors(function (i) { return [one(8.7, 3.4, HW - 6 - F * i, 6, { blind: i }), one(20.9, 3.4, HW - 6 - F * i, 6, { blind: i === 1 ? 0 : 3 })]; }));
      south(B, 27.6, 42.2, floors(function (i) { return [three(30.2, i, [{ blind: i === 2 ? 1 : 0 }, { blind: 0 }, { blind: i === 2 ? 1 : 0 }])]; }));
      south(W, 42.2, 62.5, floors(function (i) { return [two(44.2, 5.3, HW + 0.15 - 4.6 - F * i, 4.6, [{ blind: i ? 0 : 2 }, { blind: i ? 0 : 2 }]), two(54.0, 5.3, HW + 0.15 - 4.6 - F * i, 4.6, [{ blind: 0 }, { blind: i === 1 ? 3 : 0 }])]; }));
      south(B, 62.5, 75.2, floors(function (i) { return [three(64.1, i, [{ blind: i ? 0 : 1 }, { blind: i ? 0 : 1 }, { blind: i ? 0 : 1 }])]; }));
      south(W, 75.2, L, floors(function (i) { return [one(79.6, 3.4, HW - 6 - F * i, 6, { blind: i }), one(91.0, 3.4, HW - 6 - F * i, 6, { blind: 0 })]; }));
      [[27.6, 42.2], [62.5, 75.2]].forEach(function (b) {
        k.at({ at: [0, 0, -b[0]] }, function () { wall({ u: [W, B], y: [0, ST - 0.28], cell: 6.5 }, floors(function (i) { return [plain(one(44.9, 1.9, HW - 6 - F * i, 6, { cols: 1, blind: i === 1 ? 3 : 0 }))]; })); });
        north(k, -b[1], W, B, function (l) { k.wall({ u: [0, l], y: [0, ST - 0.28], o: 0, m: brick, cell: 6.5 }); });
      });
      // the far end, with its little wing
      north(k, -L, 0, W, function (l) { wall({ u: [0, l], y: [0, ST - 0.28], cell: 8 }, floors(function (i) { return [plain(one(9, 3.4, HW - 6 - F * i, 6, { cols: 1, blind: i }))]; })); });
      west(k, 7, -109.3, -L, function (l) { wall({ u: [0, l], y: [0, 33.2], cell: 8 }, floors(function (i) { return [plain(two(1.6, 5.6, HW - 5.6 - F * i, 5.6, [{ cols: 1, blind: i ? 0 : 3 }, { cols: 1, blind: i ? 0 : 3 }]))]; })); }); north(k, -109.3, 7, 16.5, function (l) { k.wall({ u: [0, l], y: [0, 33.2], o: 0, m: brick, cell: 8 }); }); east(k, 16.5, -109.3, -L, function (l) { k.wall({ u: [0, l], y: [0, 33.2], o: 0, m: brick, cell: 8 }); });
    });

    // ---- the roof: white sheets that fall gently toward the alley, inside a parapet on three sides
    var RS = 31.95, RN = EAVE - 0.02; function ry(u) { return mix(RN, RS, u / W); }
    k.fine(4.8, function () {
      function slab(u0, u1, s0, s1) { k.face([u0, ry(u0), -s0], [u1, ry(u1), -s0], [u1, ry(u1), -s1], [u0, ry(u0), -s1], sheet); }
      slab(0.1, W - 0.9, 1, N0); slab(NU, W - 0.9, N0, N1); slab(0.1, W - 0.9, N1, L - 1); [[27.6, 42.2], [62.5, 75.2]].forEach(function (b) { k.face([W - 0.9, RS, -b[0] - 0.9], [B - 0.9, RS, -b[0] - 0.9], [B - 0.9, RS, -b[1] + 0.9], [W - 0.9, RS, -b[1] + 0.9], sheet); }); k.face([7.9, 31.9, -L], [15.6, 31.9, -L], [15.6, 31.9, -108.4], [7.9, 31.9, -108.4], sheet);
    });
    // the stepped parapet of the end wall: brick outside, white sheet inside, a dark metal cap
    apart(k, 2, function () {
      STEP.forEach(function (p, i) {
        var a = p[0], b = p[1], t = p[2]; k.face([a, EAVE, 0], [b, EAVE, 0], [b, t - 0.28, 0], [a, t - 0.28, 0], brick, { cell: 3.1 }); k.face([b, EAVE - 0.6, -0.95], [a, EAVE - 0.6, -0.95], [a, t - 0.28, -0.95], [b, t - 0.28, -0.95], sheet, { cell: 5 });
        k.box(a - (i ? 0 : 0.12), b + (i === 3 ? 0.12 : 0), t - 0.30, t - 0.03, -1.08, 0.13, cap, { all: true, skip: "top bottom" + (i < 3 ? " right" : ""), cell: 5 }); k.face([a - (i ? 0 : 0.12), t - 0.03, 0.13], [b + (i === 3 ? 0.12 : 0), t - 0.03, 0.13], [b + (i === 3 ? 0.12 : 0), t - 0.03, -1.08], [a - (i ? 0 : 0.12), t - 0.03, -1.08], capTop, { cell: 5 });
      });
      west(k, 0, -0.95, 0, function (l) { k.face([0, EAVE, 0], [l, EAVE, 0], [l, 32.72, 0], [0, 32.72, 0], brick, C30); });
    });
    // the parapets of the courtyard and of the far end. Their outer faces belong to the walls
    function guard(path, t, base) {          // path: corners from left to right as seen from outside, outer line; the inner line lies 0.95 inside
      var n = path.length, i; for (i = 0; i < n - 1; i++) (function (A, C) {
        var du = C[0] - A[0], dz = C[1] - A[1], l = Math.hypot(du, dz), nx = -dz / l, nz = du / l, tx = du / l, tz = dz / l; function P(a, out, y) { return [A[0] + tx * a + nx * out, y, A[1] + tz * a + nz * out]; }
        var e0 = i ? -0.1 : 0.4, e1 = i < n - 2 ? l + 0.1 : l - 0.1; k.face(P(e1, -0.95, base), P(e0, -0.95, base), P(e0, -0.95, t - 0.28), P(e1, -0.95, t - 0.28), sheet, { cell: 5 });
        k.face(P(-0.13, 0.13, t - 0.30), P(l + 0.13, 0.13, t - 0.30), P(l + 0.13, 0.13, t - 0.03), P(-0.13, 0.13, t - 0.03), cap, { cell: 7 }); k.face(P(l, -1.08, t - 0.30), P(0, -1.08, t - 0.30), P(0, -1.08, t - 0.03), P(l, -1.08, t - 0.03), cap, { cell: 7 }); k.face(P(-0.13, 0.13, t - 0.03), P(l + 0.13, 0.13, t - 0.03), P(l + 0.13, -1.08, t - 0.03), P(-0.13, -1.08, t - 0.03), capTop, { cell: 5 });
      })(path[i], path[i + 1]);
    }
    apart(k, 3, function () { guard([[W, 0], [W, -27.6], [B, -27.6], [B, -42.2], [W, -42.2], [W, -62.5], [B, -62.5], [B, -75.2], [W, -75.2], [W, -L], [16.5, -L]], ST, 31.3); guard([[7, -L], [0, -L]], ST - 1.0, 30.9); guard([[16.5, -L], [16.5, -109.3], [7, -109.3], [7, -L]], 33.5, 31.5); west(k, 0, -L, -L + 0.95, function (l) { k.face([0, EAVE, 0], [l, EAVE, 0], [l, ST - 1.28, 0], [0, ST - 1.28, 0], sheet, C30); }); });
    // the metal edge along the alley, turned round the gap
    mould(k, [[0, -L + 0.95], [0, -N1], [NU, -N1], [NU, -N0], [0, -N0], [0, -0.95]], [[-0.05, EAVE - 0.46], [0.12, EAVE - 0.46], [0.18, EAVE - 0.05], [-0.25, EAVE + 0.03]], edge, { layer: 4, cell: 5 });
    apart(k, 9, function () { north(k, -N0, 0.13, NU - 0.12, function (l) { k.face([0, EAVE - 0.8, 0.04], [l, EAVE - 0.8, 0.04], [l, EAVE - 0.4, 0.04], [0, EAVE - 0.4, 0.04], edge, C30); }); });

    // ---- on the roof: a hatch, two mushroom fans, a low duct and short pipes
    k.fine(3, function () {
      function curb(u, s, w, d, h, m, t) { var y = ry(u) - 0.1; k.box(u - w / 2, u + w / 2, y, y + h, -s - d / 2, -s + d / 2, m, { all: true, skip: "bottom" + (t ? " top" : "") }); if (t) k.box(u - w / 2 - 0.12, u + w / 2 + 0.12, y + h, y + h + 0.22, -s - d / 2 - 0.12, -s + d / 2 + 0.12, t, { all: true, skip: "bottom" }); }
      curb(19.4, 46.4, 3.3, 3.3, 1.25, sheet, grey); curb(19.6, 67.4, 1.5, 3.8, 0.9, grey); curb(17.4, 66.2, 3.2, 1.2, 0.7, grey); [[34.2, 33.8], [34.0, 65.8]].forEach(function (f) { curb(f[0], f[1], 1.9, 1.9, 0.75, sheet); k.lathe([[0.62, 0.6], [0.62, 1.0], [1.05, 1.02], [1.02, 1.5], [0.42, 1.85], [0.02, 1.88]].map(function (q) { return [q[0], q[1] + ry(f[0]) - 0.1]; }), f[0], -f[1], M.paint("#6d6f70", { rough: 0.6, grime: 0.4 }), { n: 10 }); });
      [[2.4, 61.2], [2.9, 82.2], [7.2, 49.4], [28, 14.5], [12, 24]].forEach(function (p) { k.rod([p[0], ry(p[0]) - 0.1, -p[1]], [p[0], ry(p[0]) + 1.15, -p[1]], 0.16, grey, { n: 6 }); });
    });

    // ---- the iron fire stairs in the gap: two landings before the doors, two at the turns, and flights between them
    apart(k, 8, function () {
      function deck(s0, s1, u0, u1, y) { k.box(u0, u1, y - 0.12, y, -s1, -s0, iron, { all: true, cell: 4 }); k.face([u0 - 0.01, y - 0.42, -s1], [u0 - 0.01, y - 0.42, -s0], [u0 - 0.01, y + 0.04, -s0], [u0 - 0.01, y + 0.04, -s1], steel, C30); }
      function flight(s0, y0, s1, y1, u0, u1) {
        var n = Math.round((y0 - y1) / 0.72), i; [u0, u1].forEach(function (u) { k.face([u, y1 - 0.42, -s1], [u, y0 - 0.42, -s0], [u, y0 + 0.12, -s0], [u, y1 + 0.12, -s1], steel, C30); k.face([u + 0.02, y0 - 0.42, -s0], [u + 0.02, y1 - 0.42, -s1], [u + 0.02, y1 + 0.12, -s1], [u + 0.02, y0 + 0.12, -s0], steel, C30); });
        for (i = 1; i < n; i++) { var t = i / n, s = mix(s0, s1, t), y = mix(y0, y1, t), g = (s1 > s0 ? 1 : -1) * 0.36; k.box(u0 + 0.02, u1, y - 0.07, y, -Math.max(s - g, s + g), -Math.min(s - g, s + g), iron, { all: true, skip: "left right", cell: 30 }); }
        k.rod([u0, y0 + 3, -s0], [u0, y1 + 3, -s1], 0.055, steel, { n: 4 }); k.rod([u0, y0 + 1.6, -s0], [u0, y1 + 1.6, -s1], 0.04, steel, { n: 3 }); k.rod([u0, y1, -s1], [u0, y1 + 3, -s1], 0.05, steel, { n: 4 }); k.rod([u0, y0, -s0], [u0, y0 + 3, -s0], 0.05, steel, { n: 4 });
      }
      function rail(s0, s1, u, y) { [3, 1.6].forEach(function (h) { k.rod([u, y + h, -s0], [u, y + h, -s1], 0.05, steel, { n: 4 }); }); }
      [20.55, 11.02].forEach(function (y, i) {
        deck(44.5, 49.5, 0.5, 3.9, y); deck(52.0, 55.3, 0.5, 3.9, y - 3.35); if (!i) rail(44.5, 49.5, 0.5, y); else rail(44.5, 45.2, 0.5, y); rail(52, 55.3, 0.5, y - 3.35); flight(49.5, y, 52.0, y - 3.35, 2.25, 3.8); flight(51.2, y - 3.5, 45.1, i ? 1.0 : y - 9.4, 0.5, 2.1);
        [[0.5, 44.55], [0.5, 49.5]].forEach(function (p) { k.rod([p[0], y, -p[1]], [p[0], y + 3, -p[1]], 0.05, steel, { n: 4 }); });
      });
      [[0.55, 44.6], [0.55, 55.2], [0.55, 51.9]].forEach(function (p, i) { k.rod([p[0], 0, -p[1]], [p[0], i ? 17.1 : 20.5, -p[1]], 0.09, steel, { n: 4 }); });
    });
    // the doors behind them, pale and plain, each with a lamp beside it
    apart(k, 7, function () { [0, 1, 2].forEach(function (i) { west(k, NU + 0.28, -48.05, -45.5, function (l) { var y = 20.95 - F * i; k.box(0, l, y, y + 6.95, -0.1, 0.02, white, C30); k.box(0.16, l - 0.16, y + 0.05, y + 6.75, 0, 0.07, cream, C30); k.box(0.5, l - 0.5, y + 4.2, y + 6.0, 0.07, 0.08, M.paint("#20262a", { rough: 0.2 }), C30); k.box(l - 0.45, l - 0.3, y + 3.0, y + 3.2, 0.07, 0.2, dark, C30); }); if (i < 2) k.box(NU - 0.62, NU, 29.1 - F * i, 29.5 - F * i, -44.95, -44.6, grey, { all: true, cell: 30 }); }); });

    // ---- what stands against the walls: brown rain pipes, the meter, a run of conduit
    apart(k, 5, function () {
      [2.85, 55.95].forEach(function (s) { pipe(k, [[-0.05, EAVE - 0.35, -s], [-0.24, EAVE - 0.9, -s], [-0.2, EAVE - 1.6, -s], [-0.2, 0.5, -s], [-0.55, 0.15, -s]], 0.15, brown); [6, 15, 24].forEach(function (y) { k.box(-0.36, 0, y, y + 0.12, -s - 0.2, -s + 0.2, brown, C30); }); });
      k.box(-0.5, 0, 3.3, 4.4, -29.75, -28.15, grey, C30); k.box(-0.34, 0, 1.95, 3.1, -29.1, -28.45, iron, C30); k.box(-0.52, -0.34, 2.2, 2.8, -29.0, -28.55, dark, C30); pipe(k, [[-0.1, 4.4, -29.4], [-0.1, 11.7, -29.4], [-0.1, 12.0, -42.6], [-0.1, 13.2, -42.75]], 0.05, grey); k.box(-0.3, 0, 12.7, 13.5, -43.0, -42.5, grey, C30); k.box(-0.25, 0, 19.7, 20.1, -27.0, -26.5, grey, C30);
    });
    // the cellar windows of the courtyard in their pale frames, and a course of brick that stands out over them
    east(k, W, -L, 0, function (l) { apart(k, 1, function () { [[18.4, 4.1], [44.6, 3.6], [49.8, 3.6], [55.2, 3.6]].forEach(function (b) { k.box(b[0], b[0] + b[1], 0, 2.15, -0.1, 0.12, stone, C30); k.box(b[0] + 0.8, b[0] + b[1] - 0.8, 0.1, 1.6, 0.1, 0.13, dark, C30); }); k.box(49.6, 53.9, 4.35, 4.8, -0.1, 0.08, grey, C30); }); });

    return function () {
      // ---- the skin of the walls: pale and burnt bricks among the red, arches of upright bricks over the openings, soot under the cap and below the sills. list: the openings, left blank
      function weather(u0, u1, y0, y1, res, seed, list, more) {
        film(k, u0, u1, y0, y1, 0, res, function (c, X, Y, s, r) {
          var i, n = (u1 - u0) * (y1 - y0) / 34, x, y, a, g; for (i = 0; i < n; i++) dab(c, X(mix(u0, u1, r())), Y(mix(y0, y1, r())), s * (1.5 + 4.5 * r()), s * (0.5 + 1.6 * r()), r() < 0.55 ? "46,24,22" : "204,150,126", 0.05 + 0.09 * r());
          for (y = y0, i = 0; y < y1; y += 0.225, i++) for (x = u0 - (i % 2) * 0.34; x < u1; x += 0.675) { a = r(); if (a < 0.026 + 0.03 * Math.sin(x * 0.31 + seed) * Math.sin(y * 0.47 + seed * 2)) { c.fillStyle = "rgba(226,186,164," + (0.34 + 0.5 * r()).toFixed(2) + ")"; c.fillRect(X(x), Y(y + 0.21), s * (r() < 0.45 ? 1.29 : 0.62), s * 0.2); } else if (a < 0.12) { c.fillStyle = "rgba(48,26,26," + (0.14 + 0.26 * r()).toFixed(2) + ")"; c.fillRect(X(x), Y(y + 0.2), s * 0.62, s * 0.18); } }
          g = c.createLinearGradient(0, Y(y1), 0, Y(y1 - 3)); g.addColorStop(0, "rgba(30,20,20,.34)"); g.addColorStop(1, "rgba(30,20,20,0)"); c.fillStyle = g; c.fillRect(0, 0, s * (u1 - u0), s * 3); g = c.createLinearGradient(0, Y(y0), 0, Y(y0 + 2.2)); g.addColorStop(0, "rgba(38,30,24,.42)"); g.addColorStop(1, "rgba(38,30,24,0)"); c.fillStyle = g; c.fillRect(0, Y(y0 + 2.2), s * (u1 - u0), s * 2.2);
          list.forEach(function (e) {
            var R = e.arch || 0, j, m = Math.round((e.w + 0.7) / 0.23), t; for (j = 0; j < m; j++) { t = (j + 0.5) / m; x = e.u - 0.35 + t * (e.w + 0.7); y = e.y + e.h - R * Math.pow(2 * t - 1, 2); c.fillStyle = r() < 0.3 ? "rgba(148,96,74,.4)" : "rgba(74,42,32," + (0.24 + 0.24 * r()).toFixed(2) + ")"; c.fillRect(X(x) - s * 0.1, Y(y + 0.86), s * 0.2, s * 0.86); }
            dab(c, X(e.u + e.w / 2), Y(e.y + e.h + 1.3), s * e.w * 0.6, s * 0.7, "196,176,160", 0.13); if (e.sill !== false) [e.u - 0.35, e.u + e.w + 0.35].forEach(function (x) { dab(c, X(x), Y(e.y - 1.5), s * 0.3, s * (1.2 + r()), "28,18,16", 0.18); });
          });
          if (more) more(c, X, Y, s, r); list.forEach(function (e) { c.clearRect(X(e.u), Y(e.y + e.h), s * e.w, s * e.h); });
        }, { seed: seed, cell: 6.5, color: "#8f6252" });
      }
      weather(0, W, 0, ST - 0.3, 8, 71, END, function (c, X, Y, s, r) {        // with the toothed course under the parapet
        var x; c.fillStyle = "rgba(214,176,150,.42)"; c.fillRect(X(6.2), Y(32.45), s * 32.4, s * 0.83); for (x = 6.3; x < 38.4; x += 0.45) { c.fillStyle = "rgba(112,54,44," + (0.42 + 0.2 * r()).toFixed(2) + ")"; c.fillRect(X(x + 0.24), Y(32.26), s * 0.2, s * 0.44); } c.fillStyle = "rgba(226,192,164,.66)"; c.fillRect(X(6.2), Y(32.45), s * 32.4, s * 0.18); c.fillStyle = "rgba(220,184,158,.5)"; c.fillRect(X(6.2), Y(31.8), s * 32.4, s * 0.17); c.fillStyle = "rgba(40,22,20,.30)"; c.fillRect(X(6.2), Y(31.63), s * 32.4, s * 0.1);
        STEP.forEach(function (p) { c.clearRect(X(p[0]), 0, s * (p[1] - p[0]) + 1, Y(p[2] - 0.31)); });
      });
      west(k, 0, -N0, 0, function (l) { weather(0, l, 0, EAVE - 0.45, 7, 72, flip(NEAR, N0)); }); west(k, 0, -L, -N1, function (l) { weather(0, l, 0, EAVE - 0.45, 7, 73, flip(FAR, L)); });
      // the roof: seams of the sheets, the dirt that water leaves on its way to the alley, patches
      film(k, 0.1, W - 0.9, 0, L - 2, 0, 4, function (c, X, Y, s, r) {
        var i, y; for (i = 0; i < 46; i++) dab(c, X(Math.pow(r(), 1.5) * 40), Y(r() * 98), s * (2 + 6 * r()), s * (1.5 + 5 * r()), r() < 0.7 ? "92,88,80" : "238,238,234", 0.07 + 0.12 * r());
        for (y = 6; y < 98; y += 10.2) { c.fillStyle = "rgba(104,102,98,.42)"; c.fillRect(0, Y(y), s * 41, 1); c.fillStyle = "rgba(246,246,242,.4)"; c.fillRect(0, Y(y) + 1, s * 41, 1.4); } [[34.2, 32.8], [34, 64.8], [19.4, 45.4], [18.6, 66], [7.2, 48.4], [2.6, 81]].forEach(function (p) { dab(c, X(p[0] - 1.5), Y(p[1]), s * 4.2, s * 2.6, "70,64,58", 0.34); });
        [[26, 80, 5, 3.4], [11, 36, 3.2, 4.4], [29, 18, 3, 3]].forEach(function (p) { c.fillStyle = "rgba(240,240,236,.45)"; c.fillRect(X(p[0]), Y(p[1]), s * p[2], s * p[3]); c.strokeStyle = "rgba(110,108,104,.5)"; c.lineWidth = 1; c.strokeRect(X(p[0]), Y(p[1]), s * p[2], s * p[3]); }); c.clearRect(0, Y(N1 - 1), X(NU), s * (N1 - N0));
      }, { seed: 74, cell: 5, color: "#b9b9b2", plane: function (a, b) { return [a, ry(a) + 0.04, -1 - b]; } });

      // ---- green things at the foot of the walls
      var G = [M.leaf("#3a4a24"), M.leaf("#46572a"), M.leaf("#2f3d1e")]; [[25.6, 2.0, 1.5], [28.6, 2.4, 1.9], [32.2, 2.1, 1.7], [35.4, 2.5, 2.0], [39.2, 2.2, 1.7]].forEach(function (b) { k.leaves({ at: [b[0], b[2] * 0.75, b[1]], r: [b[2], b[2] * 0.95, b[2]], n: 92, size: 0.36, m: G, shell: 0.8, share: 2 }); }); k.leaves({ at: [11, 0.4, 0.9], r: [9.5, 0.55, 0.8], n: 60, size: 0.24, m: G, shell: 0.4, share: 2.4 });
      [[-45.5, 1.4], [-50.5, 1.5], [-55.5, 1.4], [-60, 1.4], [-8, 1.8]].forEach(function (b) { k.leaves({ at: [W + 2.2, b[1] * 0.75, b[0]], r: [b[1], b[1] * 0.95, b[1]], n: 44, size: 0.5, m: G, shell: 0.85, share: 1.6 }); });
      // the lamp by the middle door is the one that burns
      k.ball([NU - 0.75, 19.62, -45.1], 0.17, M.light("#ffeccb", 2.2), { n: 8 }); k.light(NU - 0.95, 19.55, -45.4, "#ffe2b4", 0.06, { r: 0.25 }); k.halo(NU - 0.8, 19.6, -45.1, 1.3, "#ffe0ae", 0.08);
    };
  });
})();
