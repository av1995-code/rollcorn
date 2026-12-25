// Three houses that were missing from the measured streets: the Art Deco apartment house on Ellis Avenue with its two wings turned 45 degrees and
// its blue and white stair tower, the empty cream Queen Anne house on the corner of Clinton and Davenport, and the brown brick foursquare with
// the white sun porch on Melrose Avenue. Everything is measured on street-level photographs, with the camera of each photograph worked out first.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- small parts they share
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function line(a, b, n) { var o = [], i; for (i = 0; i <= n; i++) o.push(mix(a, b, i / n)); return o; }
  // Every part of a building goes in one group, so that all of it samples the light on the same grid. What a model gives back is built outside the group: small bright things.
  function model(name, size, fn) { T.model(name, size, function (k) { var more; k.group(function () { more = fn(k); }); if (more) more(); }); }
  // Pieces that stand out from a wall get light points of their own (n: 1, 2, 3 .. for each layer): a point shared with the wall behind would lie inside the piece, in the dark
  function apart(k, n, fn) { k.fine(2.6 + n * 0.01, fn); }
  // Work on a wall that runs at a slant between two spots on the ground, a on the left and b on the right as seen from outside
  function slant(k, a, b, fn) { var x = b[0] - a[0], z = b[1] - a[1]; k.at({ at: [a[0], 0, a[1]], turn: Math.atan2(-z, x) * 180 / Math.PI }, function () { fn(Math.hypot(x, z)); }); }
  // A moulding that follows a line of walls and turns its corners neatly. path: [[u, o], ...] from left to right as seen from outside; prof: [[how far out, y], ...] from the bottom up; m: one material, or one for each face
  function mould(k, path, prof, m, q) {
    q = q || {}; var n = path.length, N = [], i, j, A = [], C = { cell: q.cell || 7 }; for (i = 0; i < n - 1; i++) { var du = path[i + 1][0] - path[i][0], dz = path[i + 1][1] - path[i][1], l = Math.hypot(du, dz); N.push([-dz / l, du / l]); }
    for (i = 0; i < n; i++) { var a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], d = 1 + a[0] * b[0] + a[1] * b[1]; A.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d]); }
    function at(i, j) { return [path[i][0] + A[i][0] * prof[j][0], prof[j][1], path[i][1] + A[i][1] * prof[j][0]]; }
    for (j = 0; j < prof.length - 1; j++) apart(k, (q.layer || 5) + j % 6, function () { for (i = 0; i < n - 1; i++) k.face(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), m[j] || m, C); });
    if (q.ends !== false) [0, n - 1].forEach(function (e) { for (j = 0; j < prof.length - 1; j++) { var r = [path[e][0], prof[j][1], path[e][1]], s = [path[e][0], prof[j + 1][1], path[e][1]], mm = m[j] || m; if (e) k.face(at(e, j), r, s, at(e, j + 1), mm, C); else k.face(r, at(e, j), at(e, j + 1), s, mm, C); } });
  }
  // One small painted sheet, cut up and laid down many times (all the signs in the game share one big sheet, and it is nearly full). draw(c, w, h) paints it; the function it gives back
  // lays the piece [x, y, w, h] of it on four corners
  function tile(k, w, h, color, draw) {
    var S = T.sheet, r, m = { id: 11, c: [1, 1, 1], a: 0, b: 0, d: 0, e: 0, alb: T.hex(color), emit: null, thin: true }; k.sign({ cut: true, u: 0, y: 0, w: w, h: h, res: 1, plane: function () { return [0, 0, 0]; }, color: color, draw: function (c) { draw(c, w, h); } }); r = S.jobs[S.jobs.length - 1].r;
    return function (a, b, c, d, p, cell) { var kx = r.w / w, ky = r.h / h, x0 = (r.x + p[0] * kx) / S.w, x1 = (r.x + (p[0] + p[2]) * kx) / S.w, y0 = (r.y + p[1] * ky) / S.h, y1 = (r.y + (p[1] + p[3]) * ky) / S.h; k.face(a, b, c, d, m, { uv: [[x0, y1], [x1, y1], [x1, y0], [x0, y0]], blend: true, cell: cell || 3.4 }); };
  }
  // Bricks of several colors. The kit's brick has one color, brighter and darker; this paints the odd ones over it, each just where a brick is: 24 bricks across, 40 courses, seamless.
  // kinds: [[share, "r,g,b", how strong], ...]
  var BW = 0.675, BH = 0.225;
  function odd(k, color, kinds, seed) {
    return tile(k, 240, 120, color, function (c, w, h) {
      var r = T.random(seed), i, j, q, t, n, s; for (j = 0; j < 40; j++) for (i = 0; i < 24; i++) { t = r(); s = 0.75 + 0.5 * r(); n = r() < 0.22 ? 2 : 1; for (q = 0; q < kinds.length; q++) { if (t < kinds[q][0]) break; t -= kinds[q][0]; } if (q === kinds.length) continue; c.fillStyle = "rgba(" + kinds[q][1] + "," + Math.min(1, kinds[q][2] * s).toFixed(2) + ")"; var x = i * 10 - (j % 2 ? 5 : 0); [x, x + 240, x - 240].forEach(function (a) { if (a < 240 && a + 10 * n > 0) c.fillRect(a, h - (j + 1) * 3, 10 * n - 1, 3); }); }
    });
  }
  // Lay those over a wall given as for k.wall, leaving its openings free. off: which way it is shifted, so that no two walls are alike
  function flecks(k, put, w, off) {
    var o = (w.o || 0) + 0.03, A = k.point([0, 0, 0]), B = k.point([1, 0, 0]), s0 = A[0] * (B[0] - A[0]) + A[2] * (B[2] - A[2]), hs = (w.windows || []).concat(w.holes || []), ys = [w.y[0], w.y[1]], i, r = T.random(off || 5), sx = [], TX = 24 * BW, TY = 40 * BH; each(12, function () { sx.push(Math.floor(r() * 24)); });
    hs.forEach(function (q) { ys.push(q.y, q.y + q.h); }); ys = ys.filter(function (y) { return y >= w.y[0] - 1e-6 && y <= w.y[1] + 1e-6; }).sort(function (a, b) { return a - b; }).filter(function (y, i, a) { return !i || y - a[i - 1] > 1e-4; });
    function rect(u0, u1, y0, y1) { for (var cy = Math.floor(y0 / TY); cy * TY < y1 - 1e-4; cy++) { var a = Math.max(y0, cy * TY), b = Math.min(y1, (cy + 1) * TY), sh = sx[(cy + 12) % 12] * BW; if (b - a < 0.02) continue; for (var cx = Math.floor((s0 + u0 + sh) / TX); cx * TX - s0 - sh < u1 - 1e-4; cx++) { var l = Math.max(u0, cx * TX - s0 - sh), m = Math.min(u1, (cx + 1) * TX - s0 - sh); if (m - l < 0.02) continue; put([l, a, o], [m, a, o], [m, b, o], [l, b, o], [(l + s0 + sh - cx * TX) / TX * 240, (1 - (b - cy * TY) / TY) * 120, (m - l) / TX * 240, (b - a) / TY * 120], w.cell); } } }
    for (i = 0; i < ys.length - 1; i++) { var ya = ys[i], yb = ys[i + 1], from = w.u[0]; hs.filter(function (q) { return q.y < ya + 1e-4 && q.y + q.h > yb - 1e-4; }).sort(function (a, b) { return a.u - b.u; }).forEach(function (q) { if (q.u > from + 1e-4) rect(from, q.u, ya, yb); from = Math.max(from, q.u + q.w); }); if (from < w.u[1] - 1e-4) rect(from, w.u[1], ya, yb); }
  }
  // A course of bricks standing on end
  function soldiers(k, u0, u1, y0, y1, o, m) { k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m, { uv: [[y0, u0], [y0, u1], [y1, u1], [y1, u0]], cell: 4 }); }

  // ==================== The Art Deco apartment house, Ellis Avenue
  // About 1940. Two square wings stand turned 45 degrees, each with a corner to the street; in the notch between them a half-round white stair tower with a tall slot of glass behind white iron zigzags, its reveals,
  // sill and crown painted blue, and a raised slab of brick behind its top. Mixed buff brick over a brown brick base that is drawn in level lines, a course of red-brown bricks on end along the top. Groups of three white
  // windows with blue panels between them look into the notch, plain pairs look out at the sides. Low brick garden walls run on from the two corners to a pair of piers at the front walk, which stand at o = 0.
  model("deco-apartments", { w: 76, h: 48.7, d: 70 }, function (k) {
    k.lit = 0; k.plot = [-10, 86, -20, 22];
    var brick = M.brick("#d0ba8e", { h: BH, mortar: 0.72, vary: 0.16 }), base = M.brick("#8b6950", { h: BH, mortar: 0.42, vary: 0.24 }), red = M.brick("#a36a4e", { h: BH, mortar: 0.45, vary: 0.5 }), hood = M.brick("#765240", { h: BH, mortar: 0.4, vary: 0.3 }), groove = M.paint("#4a3126", { rough: 0.95, grime: 0.3 }), ledge = M.paint("#a9998a", { rough: 0.9, grime: 0.5 }),
      white = M.paint("#e4e2db", { rough: 0.5, grime: 0.12 }), wash = M.paint("#e2dfd6", { rough: 0.6, grime: 0.26 }), blue = M.paint("#3f7ccc", { rough: 0.45, grime: 0.15 }), navy = M.paint("#2857a6", { rough: 0.45, grime: 0.12 }), panel = M.paint("#5b9ad6", { rough: 0.5, grime: 0.12 }), conc = M.paint("#aba598", { rough: 0.95, grime: 0.65 }), walk = M.pave("#a29d91", { size: 4 }), cope = M.paint("#c3bdaf", { rough: 0.9, grime: 0.6 }),
      roof = M.paint("#b4b4b0", { rough: 0.95, grime: 0.55 }), dark = M.paint("#1c1b1a", { rough: 0.6 }), brown = M.paint("#4b382d", { rough: 0.6 }), turf = M.grass("#4a592c", { leaves: 0.25 }), plaster = M.paint("#b9ad97", { rough: 0.8, grime: 0.3 }), slats = M.paint("#cdcac2", { rough: 0.5, grime: 0.08 }), shade = M.paint("#cbc2ac", { rough: 0.45, grime: 0.12 }), tread = M.paint("#4a4038", { rough: 0.7 });
    var put = odd(k, "#b08a68", [[0.18, "152,121,80", 0.50], [0.15, "212,166,112", 0.50], [0.24, "240,230,204", 0.60], [0.05, "112,95,70", 0.52]], 41);
    var F = 17.4, G = 6.95, FL = [[7.08, 4.8], [16.26, 4.85], [25.58, 4.88]], CAP = 34.65, TOP = 35.95, B = [-38, -18.67], A = [-19.33, 0], L = [-5.53, -13.8], K = [5.53, -13.8], J = [19.33, 0], I = [38, -18.67], H = [22.1, -34.6], C = [-22.1, -34.6];
    k.at({ at: [38, 0, -F] }, function () {
      // one white window, two sashes, in an opening that is already there. q: [lit, hue, blind]
      // and, for a dark room, how far down its pale blind hangs (from 0 to 1; below zero: a plain roller shade)
      function win(u, y, w, h, q) { k.window({ u: u, y: y, w: w, h: h, fw: 0.25, deep: 0.02, frame: white, sill: false, lit: q[0], hue: q[1], blind: q[2] }, -0.24); if (q[3]) apart(k, 11, function () { var z = -0.33, d = Math.abs(q[3]) * (h - 0.4), t = y + h - 0.2; k.face([u + 0.2, t - d, z], [u + w - 0.2, t - d, z], [u + w - 0.2, t, z], [u + 0.2, t, z], q[3] < 0 ? shade : slats, { cell: 9 }); }); }
      // A brick wall from a to b. ups: the windows on the three floors, each { u, n: 2 or 3, q: [..for each window] }; low: basement windows [u, y, w, h, q]
      function wall(a, b, off, ups, low, vent, y0) {
        slant(k, a, b, function (len) {
          k.wall({ u: [0, len], y: [y0 || 0, G], m: base, reveal: base, cell: 3.4, holes: low.map(function (w) { return { u: w[0], y: w[1], w: w[2], h: w[3], deep: 0.4 }; }) }); low.forEach(function (w) { win(w[0], w[1], w[2], w[3], w[4]); });
          var w = { u: [0, len], y: [G, CAP], m: brick, reveal: hood, cell: 3.4, holes: ups.map(function (g, i) { return { u: g.u, y: FL[i][0], w: g.n > 2 ? 10.45 : 4.4, h: FL[i][1], deep: 0.4 }; }) }; k.wall(w); flecks(k, put, w, off); soldiers(k, 0, len, CAP, TOP, 0.03, red);
          ups.forEach(function (g, i) {
            var y = FL[i][0], h = FL[i][1], wd = g.n > 2 ? 10.45 : 4.4; if (g.n > 2) each(3, function (j) { win(g.u + j * 3.825, y, 2.8, h, g.q[j]); if (j < 2) k.box(g.u + j * 3.825 + 2.76, g.u + j * 3.825 + 3.865, y - 0.02, y + h + 0.02, -0.4, -0.12, panel, { skip: "top bottom", cell: 4 }); }); else each(2, function (j) { win(g.u + j * 2.2, y, 2.2, h, g.q[j]); });
            apart(k, 1, function () { k.box(g.u - 0.38, g.u + wd + 0.38, y + h, y + h + 0.42, -0.1, 0.34, hood, { cell: 6 }); }); if (i) apart(k, 2, function () { k.box(g.u - 0.22, g.u + wd + 0.22, y - 0.24, y, -0.3, 0.13, hood, { cell: 6 }); });
          });
          apart(k, 3, function () { each(4, function (i) { var y = G - 1.52 * (i + 1); if (y < 0.3) return; var from = 0; low.concat([[len]]).forEach(function (w) { if (w.length > 1 && (y < w[1] - 0.1 || y > w[1] + w[3])) return; if (w[0] > from) k.face([from, y - 0.05, 0.015], [w[0], y - 0.05, 0.015], [w[0], y + 0.05, 0.015], [from, y + 0.05, 0.015], groove, { cell: 6 }); from = w[0] + (w[2] || 0); }); }); });
          if (vent) k.box(vent, vent + 1.15, 32.65, 33.1, 0, 0.05, dark);
        });
      }
      var OFF = [0.024, 0.4, 0, 0.5], OFF2 = [0.024, 0.2, 2, -0.42], OFF3 = [0.024, 0.5, 2], OFF4 = [0.024, 0.3, 0, 0.97];
      wall(B, A, 3, [{ u: 17.35, n: 2, q: [[0.85, 0.16, 3], [0.85, 0.16, 3]] }, { u: 17.35, n: 2, q: [OFF, OFF3] }, { u: 17.35, n: 2, q: [OFF4, OFF2] }],
        [[3.8, 1.0, 1.2, 2.5, OFF4], [7.9, 0.35, 2.6, 3.2, OFF3], [14.6, 0.35, 2.7, 3.2, [0.6, 0.12, 2]], [19.9, 0.35, 2.6, 3.25, OFF3]], 19.3);
      wall(A, L, 8, [{ u: 8.5, n: 3, q: [OFF4, OFF4, [0.024, 0.3, 0, 0.75]] }, { u: 8.5, n: 3, q: [[0.75, 0.22, 1], [0.75, 0.22, 1], OFF2] }, { u: 8.5, n: 3, q: [OFF4, OFF, OFF3] }], [[12.5, 0.35, 2.7, 3.05, OFF3]], 13.2, 0.3);
      wall(K, J, 5, [{ u: 0.55, n: 3, q: [OFF2, OFF, [0.024, 0.3, 0, 0.7]] }, { u: 0.55, n: 3, q: [[0.95, 0.24, 2], [0.95, 0.24, 0], [0.95, 0.24, 1]] }, { u: 0.55, n: 3, q: [OFF3, [0.024, 0.3, 0, 0.25], OFF4] }], [[4.3, 0.35, 2.7, 3.05, OFF]], 5.2, 0.3);
      wall(J, I, 9, [{ u: 4.45, n: 2, q: [OFF, OFF] }, { u: 4.45, n: 2, q: [[0.7, 0.34, 1], [0.7, 0.34, 1]] }, { u: 4.45, n: 2, q: [OFF, OFF] }], [[10.2, 0.35, 3.0, 1.6, OFF3]], 5.8);
      // the walls at the back, plain
      function plain(a, b, us) { slant(k, a, b, function (len) { k.wall({ u: [0, len], y: [0, G], m: base, cell: 6 }); var ws = []; us.forEach(function (u) { FL.forEach(function (f, i) { ws.push({ u: u - 1.5, y: f[0], w: 3, h: f[1], deep: 0.3, frame: white, sill: false, lit: (u * 7 + i * 3 | 0) % 5 ? 0.06 : 0.4, hue: 0.25, blind: 1 + (u + i | 0) % 3 }); }); }); k.wall({ u: [0, len], y: [G, CAP], m: brick, cell: 5, windows: ws }); soldiers(k, 0, len, CAP, TOP, 0.03, red); }); }
      plain(C, B, [6, 16]); plain(I, H, [6.5, 16.5]); plain(H, [22.1, -52.3], [9]); plain([22.1, -52.3], [-22.1, -52.3], [6, 14, 22, 30, 38]); plain([-22.1, -52.3], C, [8.5]);

      // ---- the strips of brick on both sides of the tower, grooved like cut blocks, each with a blue ball on a stepped foot
      [-1, 1].forEach(function (s) {
        var a = s < 0 ? L[0] : 3.3, b = s < 0 ? -3.3 : K[0]; k.box(a, b, 0, G, -14.6, -13.8, base, { skip: "left right top bottom" }); k.box(a, b, G, 36.8, -15.5, -13.8, brick, { skip: "bottom" }); flecks(k, put, { u: [a, b], y: [G, 36.7], o: -13.8, cell: 4 }, 13 + s);
        apart(k, 3, function () { each(13, function (i) { var y = G + 2.1 + i * 2.12; k.face([a, y, -13.785], [b, y, -13.785], [b, y + 0.08, -13.785], [a, y + 0.08, -13.785], groove); }); }); apart(k, 4, function () { k.box(a - 0.06, b + 0.06, 36.8, 37.0, -15.5, -13.7, ledge); });
        k.fine(3.3, function () { k.box(s * 4.5 - 0.55, s * 4.5 + 0.55, 37.0, 37.22, -15.1, -14.0, blue, { all: true }); k.lathe([[0.46, 37.22], [0.30, 37.5], [0.26, 37.7]], s * 4.5, -14.55, blue, { n: 8 }); k.ball([s * 4.5, 38.3, -14.55], 0.70, blue, { n: 10 }); });
        k.rod([s * 5.28, 0.9, -13.5], [s * 5.28, 35.6, -13.5], 0.13, brown, { n: 5, long: 9 });
      });
      // ---- the slab of brick behind the top of the tower
      [[-6.2, -4.2, 36.8], [-4.2, 4.2, 41], [4.2, 6.2, 36.8]].forEach(function (p) { var w = { u: [p[0], p[1]], y: [p[2], 44.55], o: -15.5, m: brick, cell: 3.2 }; k.wall(w); flecks(k, put, w, 21); }); k.box(-6.2, 6.2, 34.9, 44.55, -16.8, -15.5, brick, { all: true, skip: "front bottom top" }); apart(k, 4, function () { k.box(-6.28, 6.28, 44.55, 44.7, -16.88, -15.42, ledge, { all: true, skip: "bottom" }); });

      // ---- the tower. CO: the middle of its curve
      var CO = -16.1, R = 4.3, OG = -13.05, Y0 = 11.9, Y1 = 37.35, SO = CO + Math.sqrt(R * R - 1.75 * 1.75) - 0.02, TA = Math.asin(1.72 / R) * 57.29578;
      [[-62, -TA, 5], [TA, 62, 5]].forEach(function (g) { k.lathe([[R, 11.05], [R, Y0], [R, Y1], [R, 39.2]], 0, CO, wash, { n: g[2], from: g[0], to: g[1] }); }); k.lathe([[R, Y1], [R, 39.2]], 0, CO, wash, { n: 6, from: -TA, to: TA }); k.lathe([[R, 36.7], [R, 39.2]], 0, CO, wash, { n: 2, from: 62, to: 84 }); k.lathe([[R, 36.7], [R, 39.2]], 0, CO, wash, { n: 2, from: -84, to: -62 });
      k.face([-1.75, Y0, SO], [-1.05, Y0, OG], [-1.05, Y1, OG], [-1.75, Y1, SO], blue, { cell: 4 }); k.face([1.05, Y0, OG], [1.75, Y0, SO], [1.75, Y1, SO], [1.05, Y1, OG], blue, { cell: 4 }); k.face([-1.75, Y0, SO], [1.75, Y0, SO], [1.05, Y0 + 0.2, OG], [-1.05, Y0 + 0.2, OG], blue); k.face([-1.05, Y1, OG], [1.05, Y1, OG], [1.75, Y1, SO], [-1.75, Y1, SO], blue);
      apart(k, 5, function () { k.lathe([[R, 11.1], [R + 0.10, 11.12], [R + 0.10, Y0 - 0.04], [R, Y0]], 0, CO, blue, { n: 6, from: -26, to: 26 }); });
      k.lathe([[R, 39.2], [R + 0.16, 39.26], [R + 0.16, 40.95], [R, 41.05], [0, 41.05]], 0, CO, blue, { n: 16, from: -84, to: 84 });
      k.fine(3.1, function () { [-50, -25, 0, 25, 50].forEach(function (g) { k.at({ at: [0, 0, CO], turn: g }, function () { var o = R + 0.12; k.box(-0.50, -0.27, 39.42, 40.68, o, o + 0.16, navy, { skip: "bottom" }); k.box(0.27, 0.50, 39.42, 40.68, o, o + 0.16, navy, { skip: "bottom" }); k.box(-0.27, 0.27, 40.44, 40.68, o, o + 0.16, navy, { skip: "left right" }); }); }); });
      // white iron in the slot: a pane with a cross, two small panes, and so on up
      k.fine(3.2, function () {
        var P = 3.86, y = Y0 + 0.2, i; function bar(a, b, w) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2; k.face([a[0] - nx, a[1] - ny, OG + 0.03], [b[0] - nx, b[1] - ny, OG + 0.03], [b[0] + nx, b[1] + ny, OG + 0.03], [a[0] + nx, a[1] + ny, OG + 0.03], white, { cell: 5 }); }
        [-1.05, 0.95].forEach(function (u) { k.box(u, u + 0.10, y, Y1, OG - 0.12, OG + 0.05, white, { skip: "top bottom", cell: 5 }); });
        function across(z) { k.box(-0.95, 0.95, z - 0.06, z + 0.06, OG - 0.12, OG + 0.05, white, { skip: "left right" }); } across(y + 0.06);
        for (i = 0; i < 7; i++) { var z = y + i * P, e = Math.min(z + 1.05, Y1); across(e); k.box(-0.05, 0.05, z, e, OG - 0.10, OG + 0.04, white, { skip: "top bottom" }); if (i < 6) { across(z + P); bar([-0.95, e], [0.95, z + P], 0.10); bar([0.95, e], [-0.95, z + P], 0.10); } }
      });
      // the stairs behind it: landings, flights, cream walls and a lamp on every floor
      k.fine(3.4, function () {
      k.face([-3.2, 9.2, -21.5], [3.2, 9.2, -21.5], [3.2, 34.6, -21.5], [-3.2, 34.6, -21.5], plaster, { cell: 4 }); k.face([-3.2, 9.2, -13.25], [-3.2, 9.2, -21.5], [-3.2, 34.6, -21.5], [-3.2, 34.6, -13.25], plaster, { cell: 5 }); k.face([3.2, 9.2, -21.5], [3.2, 9.2, -13.25], [3.2, 34.6, -13.25], [3.2, 34.6, -21.5], plaster, { cell: 5 }); k.face([-3.2, 34.6, -21.5], [3.2, 34.6, -21.5], [3.2, 34.6, -15.4], [-3.2, 34.6, -15.4], plaster);
      k.face([-3.2, 34.6, -15.4], [3.2, 34.6, -15.4], [3.2, 39.5, -15.4], [-3.2, 39.5, -15.4], plaster); k.face([-3.2, 34.6, -13.25], [-3.2, 34.6, -15.4], [-3.2, 39.5, -15.4], [-3.2, 39.5, -13.25], plaster); k.face([3.2, 34.6, -15.4], [3.2, 34.6, -13.25], [3.2, 39.5, -13.25], [3.2, 39.5, -15.4], plaster); k.lathe([[0, 39.5], [R + 0.1, 39.5]], 0, CO, plaster, { n: 16, from: -84, to: 84 });
      k.face([L[0], 34.86, L[1]], [K[0], 34.86, K[1]], [3.43, 34.86, -15.45], [-3.43, 34.86, -15.45], plaster);
      });
      k.fine(3.4, function () {
        [7.4, 16.6, 25.9].forEach(function (y, i) {
          k.box(-3.2, 3.2, y - 0.5, y, -21.5, -19.0, i ? plaster : tread, { skip: "left right" }); if (i > 1) return; var z = y + 4.62; k.box(-3.15, 3.15, z - 0.5, z, -15.4, -13.45, plaster, { all: true, skip: "left right" });
          [[-3.2, -0.15, y, z], [0.15, 3.2, y + 9.25, z]].forEach(function (f) { k.face([f[0], f[2] - 0.7, -19.0], [f[1], f[2] - 0.7, -19.0], [f[1], f[3] - 0.7, -15.4], [f[0], f[3] - 0.7, -15.4], plaster); k.face([f[0], f[3], -15.4], [f[1], f[3], -15.4], [f[1], f[2], -19.0], [f[0], f[2], -19.0], tread); k.face([f[0] < 0 ? f[1] : f[0], f[2] - 0.7, -19.0], [f[0] < 0 ? f[1] : f[0], f[3] - 0.7, -15.4], [f[0] < 0 ? f[1] : f[0], f[3] + 2.9, -15.4], [f[0] < 0 ? f[1] : f[0], f[2] + 2.9, -19.0], i % 2 ? tread : brown); });
        });
      });

      // ---- the white drum at its foot, with the door
      var DR = 5.1, DO = CO + Math.sqrt(DR * DR - 1.75 * 1.75) - 0.02, DP = -12.05, DA = Math.asin(1.72 / DR) * 57.29578;
      [[-64, -DA, 6], [DA, 64, 6]].forEach(function (g) { k.lathe([[DR, 1.4], [DR, 8.5]], 0, CO, wash, { n: g[2], from: g[0], to: g[1] }); });
      k.fine(3.0, function () { k.lathe([[DR - 0.1, 8.5], [DR + 0.26, 8.5], [DR + 0.26, 10.74]], 0, CO, wash, { n: 17, from: -66, to: 66 }); }); apart(k, 6, function () { k.lathe([[DR + 0.26, 10.74], [DR + 0.34, 10.76], [DR + 0.34, 11.02], [R, 11.06]], 0, CO, blue, { n: 17, from: -67, to: 67 }); });
      k.face([-1.75, 1.4, DO], [-1.75, 1.4, DP], [-1.75, 8.5, DP], [-1.75, 8.5, DO], wash); k.face([1.75, 1.4, DP], [1.75, 1.4, DO], [1.75, 8.5, DO], [1.75, 8.5, DP], wash); k.face([-1.75, 8.5, DP], [1.75, 8.5, DP], [1.75, 8.5, DO + 0.02], [-1.75, 8.5, DO + 0.02], wash); k.face([-1.75, 1.4, DP], [1.75, 1.4, DP], [1.75, 8.5, DP], [-1.75, 8.5, DP], white);
      apart(k, 7, function () { k.box(-1.475, 1.475, 1.55, 7.95, DP - 0.1, DP + 0.12, blue); [[-1.62, -1.475], [1.475, 1.62]].forEach(function (a) { k.box(a[0], a[1], 1.5, 8.1, DP - 0.1, DP + 0.18, white); }); k.box(-1.62, 1.62, 7.95, 8.1, DP - 0.1, DP + 0.18, white); });
      k.window({ u: 0.10, y: 4.55, w: 0.62, h: 2.6, kind: "fixed", fw: 0.06, deep: 0.02, frame: navy, sill: false, lit: 0.55, hue: 0.2, blind: 0 }, DP + 0.24); k.box(1.12, 1.24, 4.2, 5.0, DP + 0.12, DP + 0.24, M.bronze("#b9b2a2", { rough: 0.35 }));
      k.fine(3.5, function () { [3.9, 5.45, 7.0].forEach(function (y) { [-1, 1].forEach(function (s) { var f = s < 0 ? -63 : 37, t = s < 0 ? -37 : 63; k.lathe([[DR, y], [DR + 0.12, y], [DR + 0.12, y + 0.2], [DR, y + 0.2]], 0, CO, brown, { n: 4, from: f, to: t }); k.box(s < 0 ? -5.5 : 4.4, s < 0 ? -4.4 : 5.5, y, y + 0.2, -13.8, -13.66, brown); }); }); });
      apart(k, 8, function () { k.box(-4.8, 4.8, 0, 1.42, -14, -8.4, conc, { cell: 3 }); k.box(-3.3, 3.3, 0, 0.98, -8.4, -7.3, conc, { cell: 3 }); k.box(-3.3, 3.3, 0, 0.54, -7.3, -6.2, conc, { cell: 3 }); });

      // ---- roof, its low wall, the tall chimney
      var RY = 34.85; k.face([A[0], RY, A[1]], [-3.43, RY, -15.9], [C[0], RY, C[1]], [B[0], RY, B[1]], roof, { cell: 6 }); k.face([J[0], RY, J[1]], [I[0], RY, I[1]], [H[0], RY, H[1]], [3.43, RY, -15.9], roof, { cell: 6 }); k.face([-3.43, RY, -15.9], [3.43, RY, -15.9], [H[0], RY, H[1]], [C[0], RY, C[1]], roof, { cell: 7 }); k.face([C[0], RY, C[1]], [H[0], RY, H[1]], [22.1, RY, -52.3], [-22.1, RY, -52.3], roof, { cell: 7 }); 
      [[[0, -52.3], [-22.1, -52.3], C, B, A, L], [K, J, I, H, [22.1, -52.3], [0, -52.3]]].forEach(function (ring) { mould(k, ring, [[0.03, TOP], [0.12, TOP], [0.12, TOP + 0.15], [-0.85, TOP + 0.15], [-0.85, RY]], [ledge, ledge, ledge, brick], { ends: false, cell: 6, layer: 1 }); });
      mould(k, [B, A, L, [-3.4, -13.8]], [[0, 6.74], [0.13, 6.76], [0.13, 6.92], [0, 6.98]], ledge, { cell: 6 }); mould(k, [[3.4, -13.8], K, J, I], [[0, 6.74], [0.13, 6.76], [0.13, 6.92], [0, 6.98]], ledge, { cell: 6 });
      mould(k, [B, A, L], [[0, 30.98], [0.15, 31.0], [0.15, 31.2], [0, 31.22]], hood, { cell: 6 }); mould(k, [K, J, I], [[0, 30.98], [0.15, 31.0], [0.15, 31.2], [0, 31.22]], hood, { cell: 6 });
      k.box(-10.8, -5.4, RY, 45.9, -32.4, -28.2, brick, { all: true, skip: "bottom", cell: 4 }); apart(k, 4, function () { k.box(-11.0, -5.2, 45.9, 46.35, -32.6, -28.0, conc, { all: true }); }); k.box(-10.2, -6.0, 46.35, 48.3, -31.8, -28.8, dark, { all: true, skip: "bottom" }); k.box(-10.5, -5.7, 48.3, 48.6, -32.1, -28.5, dark, { all: true });
      k.box(-6.7, -6.2, RY, 35.5, -34, -16.8, roof, { all: true, cell: 8 }); [[-20, -14], [9, -28], [24, -20], [-8, -44], [14, -46]].forEach(function (p) { k.lathe([[0.2, RY], [0.2, RY + 1.5], [0.32, RY + 1.55], [0.32, RY + 1.8], [0, RY + 1.9]], p[0], p[1], ledge, { n: 6 }); }); k.box(12, 15, RY, RY + 1.1, -40, -37, ledge, { all: true });

      // ---- the terrace: two garden walls with a pale coping run on from the corners of the wings. The left one ends at a pier and goes on along the front walk, the right one just stops beside it
      function low(a, b, h0, h1, u1) { slant(k, a, b, function (len) {      // a garden wall from a to b; h0, h1: its height at both ends
        if (u1) len = u1; var P = [[-1.12, 0], [-1.12, 0.17], [0.12, 0.17], [0.12, 0]]; k.face([0, 0, 0], [len, 0, 0], [len, h1, 0], [0, h0, 0], base, { cell: 3 }); k.face([len, 0, -1], [0, 0, -1], [0, h0, -1], [len, h1, -1], base, { cell: 4 }); k.face([len, 0, 0], [len, 0, -1], [len, h1, -1], [len, h1, 0], base); k.face([0, 0, -1], [0, 0, 0], [0, h0, 0], [0, h0, -1], base);
        apart(k, 9, function () { k.face([len, h1, -1.12], [0, h0, -1.12], [0, h0 + 0.17, -1.12], [len, h1 + 0.17, -1.12], cope, { cell: 5 }); k.face([0, h0 + 0.17, 0.12], [len, h1 + 0.17, 0.12], [len, h1 + 0.17, -1.12], [0, h0 + 0.17, -1.12], cope, { cell: 5 }); k.face([0, h0, 0.12], [len, h1, 0.12], [len, h1 + 0.17, 0.12], [0, h0 + 0.17, 0.12], cope, { cell: 5 }); k.face([len, h1, 0.12], [len, h1, -1.12], [len, h1 + 0.17, -1.12], [len, h1 + 0.17, 0.12], cope); });
      }); }
      low(A, [A[0] + 15, 15], 1.8, 1.72, 20.9); slant(k, A, [A[0] + 15, 15], function () { k.box(20.9, 22.9, 0, 4.75, -1.6, 0.4, base, { all: true, skip: "bottom top" }); apart(k, 10, function () { k.box(20.78, 23.02, 4.75, 5.0, -1.72, 0.52, cope, { all: true }); }); }); low([-3.55, 16.6], [-3.55, 21.4], 1.7, 1.7); low([J[0] - 18.1, 18.1], J, 1.35, 1.8);
      k.face([A[0], 0.3, 0], [-3.4, 0.12, 15.5], [-3.4, 0.45, -6.2], [-5.53, 0.35, -13.8], turf, { cell: 4 }); k.face([-3.4, 0.45, -6.2], [-3.3, 0.45, -6.2], [-3.3, 0.45, -13.8], [-5.53, 0.35, -13.8], turf); k.face([1.6, 0.12, 17.6], [J[0], 0.3, 0], [5.53, 0.35, -13.8], [1.6, 0.45, -6.2], turf, { cell: 4 }); k.face([1.6, 0.45, -6.2], [5.53, 0.35, -13.8], [3.3, 0.45, -13.8], [3.3, 0.45, -6.2], turf);
      k.face([-2.4, 0.06, 22.4], [1.2, 0.06, 22.4], [1.2, 0.14, 16], [-2.4, 0.14, 16], walk, { cell: 4 }); k.face([-2.4, 0.14, 16], [1.2, 0.14, 16], [1.6, 0.47, -6.2], [-2.0, 0.47, -6.2], walk, { cell: 4 }); k.face([-3.4, 0.10, 16.2], [-2.4, 0.13, 16.2], [-2.0, 0.45, -6.2], [-3.4, 0.45, -6.2], turf, { cell: 6 });
      slant(k, A, L, function () { k.box(16.9, 19.3, 0, 2.2, 0, 1.3, wash); });
      // low growth at the foot of the walls
      [[A, L, 1.2, 11.5, 0.3], [K, J, 8, 18, 0.3]].forEach(function (g, gi) { slant(k, g[0], g[1], function () { var u = g[2]; while (u < g[3]) { var r = k.between(0.32, 0.72); k.leaves({ at: [u, g[4] + r * 0.6, k.between(0.7, 1.2)], r: [r * 1.2, r, r], n: 14, size: 0.55, m: M.leaf(k.pick(["#4d5a32", "#5a5f34", "#6a5a34"]), { kind: "dense", sway: 0.2 }) }); u += k.between(1.6, 3.6); } }); });
    });
    return function () {
      k.at({ at: [38, 0, -F] }, function () {
        k.fine(1.7, function () { [[15.75, -20.2], [25.05, -20.2], [33.9, -20.2], [38.5, -14.6]].forEach(function (p) { k.ball([0, p[0], p[1]], 0.30, M.light("#ffe3b4", 1.6), { n: 8 }); k.light(0, p[0] - 0.05, p[1], "#ffd9a6", 0.085, { r: 0.3 }); }); });
        k.box(-0.4, 0.4, 8.38, 8.5, -11.75, -11.35, M.light("#ffe6bd", 1.6), { all: true, skip: "top" }); k.light(0, 8.2, -11.5, "#ffd9a2", 0.055, { down: true, r: 0.3 }); k.halo(0, 8.3, -11.2, 1.6, "#ffd9a2", 0.10);
      });
    };
  });

  // ==================== The empty Queen Anne house on the corner of Clinton and Davenport
  // About 1895, cream siding, dark red gable boards, light gray shingles. Built in map feet: E and N on the map and Z over the street (the lawn at the house lies at 2.7), with the camera of the photograph worked out from
  // the map's outline of the eaves; every roof below then falls on the photograph within a foot. Clinton Street sees a porch as wide as the house and one broad gable over it; Davenport Street, on the right, sees
  // a small dormer, a round bay with its own little gable, a wide dormer with an old aerial, and a big gable that hangs out over a slanted bay. Nobody lives here: no lamp is lit, some shades are down, the shrubs have grown wild.
  model("victorian-corner", { w: 39, h: 41.6, d: 62.5 }, function (k) {
    k.lit = 0; k.plot = [0, 0, 900, 900];
    var side = M.boards("#cdc7ac", { h: 0.42, wear: 0.14 }), side2 = M.boards("#d0cab2", { h: 0.42, wear: 0.12 }), plain = M.paint("#d3cdb6", { rough: 0.85, grime: 0.3 }), trim = M.paint("#c4c5c4", { rough: 0.6, grime: 0.3 }), red = M.paint("#682c2d", { rough: 0.66, grime: 0.4 }), dred = M.paint("#4c2425", { rough: 0.7, grime: 0.3 }), bare = M.paint("#aea68f", { rough: 0.95, grime: 0.7 }),
      roof = M.shingle("#b9b4ac", { h: 0.42, vary: 0.34 }), lip = M.paint("#c4c1ba", { rough: 0.9, grime: 0.4 }), gutter = M.paint("#c3c2bc", { rough: 0.5, grime: 0.4 }), soffit = M.paint("#bdb7a2", { rough: 0.9, grime: 0.3 }), stone = M.stone("#918b81", { h: 1.1, long: 1.7, relief: 0.3 }), conc = M.paint("#98938a", { rough: 0.95, grime: 0.8 }), deck = M.boards("#6f6a62", { h: 0.35, wear: 0.6 }), white = M.paint("#d8d7d1", { rough: 0.5, grime: 0.14 }),
      stain = M.paint("#33191e", { rough: 0.3 }), shade = M.paint("#b4b1a7", { rough: 0.6, grime: 0.2 }), cloth = M.paint("#94928b", { rough: 0.8, grime: 0.4 }), mesh = M.paint("#43484a", { rough: 0.55, grime: 0.2 }), green = M.paint("#868a78", { rough: 0.8, grime: 0.3 }), dark = M.paint("#1b1a1a", { rough: 0.6 }), wire = M.paint("#4c4a48", { rough: 0.5 }), door = M.paint("#4d2a23", { rough: 0.55, grime: 0.25 });
    var G = 2.7; function part(n, fn) { k.fine(4.2 + n * 0.02, fn); } function X(p) { return [1740.4 - p[1], p[2] - G, 78.2 - p[0]]; } function gnd(p) { return [1740.4 - p[1], 78.2 - p[0]]; } function on(a, b, fn) { slant(k, gnd(a), gnd(b), fn); }
    // A flat piece between three or four spots of the map, whichever way round they are given; up: roughly where its face looks (east, north, up)
    function flat(p, up, m, cell) { var q = p.map(X), a = q[0], b = q[1], c = q[2], x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; if (n[2] * -up[0] + n[0] * -up[1] + n[1] * up[2] < 0) q.reverse(); k.face(q[0], q[1], q[2], q[3] || q[2], m, { cell: cell || 6 }); }
    // One window on a wall face at o: white trim, sash and glass. s: how far a pale shade hangs down behind it (0 to 1; below zero: thin curtains). top: height of a stained pane over the sashes
    function win(u, z, w, h, o, s, top, q0) {
      var y = z - G, ws = h - (top || 0), z0 = o - 0.17; k.window({ u: u, y: y, w: w, h: ws, fw: 0.15, deep: 0.05, frame: white, sill: false, lit: 0.022, hue: 0.3, blind: s ? 0 : 2 }, o);
      if (top) { k.face([u + 0.12, y + ws, z0], [u + w - 0.12, y + ws, z0], [u + w - 0.12, y + h, z0], [u + 0.12, y + h, z0], stain, { cell: 9 }); k.box(u, u + w, y + ws - 0.06, y + ws + 0.14, z0, o + 0.05, trim, { cell: 9 }); }
      if (s) part(11, function () { var d = Math.abs(s) * (ws - 0.3), t = y + ws - 0.15, q = o - 0.125; k.face([u + 0.15, t - d, q], [u + w - 0.15, t - d, q], [u + w - 0.15, t, q], [u + 0.15, t, q], s < 0 ? cloth : shade, { cell: 9 }); });
      if (!q0 && !(s > 0.85)) part(12, function () { var q = o + 0.02; k.face([u + 0.15, y + 0.15, q], [u + w - 0.15, y + 0.15, q], [u + w - 0.15, y + ws / 2 - 0.1, q], [u + 0.15, y + ws / 2 - 0.1, q], mesh, { cell: 9 }); });
      part(2, function () { var f = o + 0.075, a = 0.36; function bd(u0, u1, y0, y1, z) { k.face([u0, y0, z], [u1, y0, z], [u1, y1, z], [u0, y1, z], trim, { cell: 9 }); } bd(u - a, u, y, y + h, f); bd(u + w, u + w + a, y, y + h, f); bd(u - a - 0.06, u + w + a + 0.06, y + h, y + h + 0.4, f + 0.05); k.box(u - a - 0.05, u + w + a + 0.05, y - 0.2, y, o - 0.1, f + 0.12, trim, { skip: "left right bottom", cell: 9 }); });
    }
    // A stretch of wall from the stones up to the eaves. lo, up: its windows on the two floors, each [u, z, w, h, shade, stained pane]
    function wall(a, b, lo, up, q) {
      q = q || {}; on(a, b, function (len) {
        function holes(ws) { return ws.map(function (w) { return { u: w[0], y: w[1] - G, w: w[2], h: w[3], deep: 0.12, m: trim }; }); }
        k.wall({ u: [0, len], y: [0, 1.25], m: stone, cell: 5 }); k.wall({ u: [0, len], y: [1.2, 10.75], m: q.m || side, cell: q.cell || 3.6, holes: holes(lo) }); k.wall({ u: [0, len], y: [10.75, q.top ? q.top - G : 22.45], o: 0.08, m: q.m || side, cell: q.cell || 3.6, holes: holes(up) });
        lo.forEach(function (w) { win(w[0], w[1], w[2], w[3], 0, w[4], w[5]); }); up.forEach(function (w) { win(w[0], w[1], w[2], w[3], 0.08, w[4], w[5]); });
      });
    }
    // The red board over the stones, the thin sill course and the belt between the floors, all along a line of walls
    function courses(path) { path = path.map(gnd); mould(k, path, [[0, 1.2], [0.13, 1.2], [0.13, 1.85], [0, 1.95]], red, { cell: 7, layer: 3 }); mould(k, path, [[0, 3.92], [0.11, 3.94], [0.11, 4.12], [0, 4.16]], red, { cell: 8, layer: 4 }); mould(k, path, [[0, 10.62], [0.17, 10.64], [0.17, 10.82], [0.08, 10.9]], dred, { cell: 7, layer: 5 }); }
    function corner(E, N, e, n, z1) { var u = 1740.4 - N, o = 78.2 - E; part(4, function () { k.box(u - (n < 0 ? 0.36 : 0.16), u + (n < 0 ? 0.16 : 0.36), 1.95, (z1 || 25.1) - G, o - (e < 0 ? 0.36 : 0.16), o + (e < 0 ? 0.16 : 0.36), trim, { all: true, skip: "top bottom", cell: 9 }); }); }
    function pipe(E, N, z0, z1) { var p = gnd([E, N]); k.rod([p[0], z0 - G, p[1]], [p[0], z1 - G, p[1]], 0.13, gutter, { n: 5, long: 9 }); }

    // ---- walls. South side, along Davenport Street, from left to right
    var A0 = [100.6, 1707.9], A1 = [101.2, 1705.3], A2 = [103.5, 1703.2], A3 = [106.2, 1702.5];
    wall([90.1, 1707.9], A0, [], [[4.2, 17.6, 2.5, 4.9, 0.5]]);
    wall(A0, A1, [[0.75, 6.95, 1.5, 5.7, -1]], [[0.75, 17.45, 1.5, 5.3, 0.6, 0.85]], { m: plain }); wall(A1, A2, [[0.72, 6.95, 1.65, 5.7, -1]], [[0.72, 17.45, 1.65, 5.3, 0.62, 0.85]], { m: plain }); wall(A2, A3, [[0.6, 6.95, 1.5, 5.7, 0.4]], [[0.6, 17.45, 1.5, 5.3, 0.45, 0.85]]);
    wall([106.2, 1702.5], [106.2, 1703.3], [], []); wall([106.2, 1703.3], [123.9, 1703.3], [[2.35, 7.0, 5.2, 5.5, 0.22], [13.4, 7.0, 2.6, 5.4, -1]], [[4.35, 17.5, 3.3, 5.4, 0.5], [14.9, 18.0, 2.1, 4.7, -0.5]]);
    wall([123.9, 1703.3], [123.9, 1699.3], [], []); wall([123.9, 1699.3], [130.4, 1699.3], [[1.45, 6.95, 3.5, 5.7, 0.3, 0.95]], [[1.45, 17.6, 3.5, 5.7, 0.47, 1.15]]); wall([130.4, 1699.3], [134.4, 1703.3], [[1.75, 6.95, 2.1, 5.7, 0.4, 0.95]], [[1.75, 17.6, 2.1, 5.7, 0.5, 1.15]]); wall([134.4, 1703.3], [138.4, 1703.3], [], []);
    on([106.2, 1703.3], [123.9, 1703.3], function () { part(13, function () { k.box(14.95, 16.95, 15.5, 16.6, 0, 0.95, shade, { cell: 9 }); k.face([15.1, 15.62, 0.97], [16.8, 15.62, 0.97], [16.8, 16.48, 0.97], [15.1, 16.48, 0.97], M.metal("#77766f", { rib: 0.16, across: true }), { cell: 9 }); }); });
    on(A0, A1, function () { part(13, function () { k.box(0.8, 2.2, 14.8, 15.8, 0, 0.8, shade, { cell: 9 }); }); });
    // the back, the north side, and the front behind its porch
    wall([138.4, 1703.3], [138.4, 1738.2], [[6, 7.0, 2.6, 5.4, 0.5], [24, 7.0, 2.6, 5.4, 0.7]], [[6, 17.6, 2.5, 4.9, 0.4], [16, 17.6, 2.5, 4.9, 0], [26, 17.6, 2.5, 4.9, 0.8]], { cell: 6 });
    wall([138.4, 1738.2], [90.1, 1738.2], [[4, 8.6, 2.2, 3.9, 0.6], [12.5, 7.0, 2.6, 5.5, -1], [24.1, 7.0, 3.1, 5.6, 0.3], [30.7, 7.0, 3.1, 5.6, -0.8], [40.6, 7.0, 2.7, 5.5, 0.55]], [[4.6, 17.6, 2.5, 4.9, 0.9], [14, 18.4, 2.1, 4.0, -1], [24.8, 17.6, 2.5, 4.9, 0.45], [34, 17.6, 2.5, 4.9, 0], [41.6, 17.6, 2.5, 4.9, 0.7]], { cell: 4.2 });
    wall([90.1, 1738.2], [90.1, 1707.9], [[3.4, 7.2, 4.4, 5.0, 0.35], [21.6, 7.2, 4.4, 5.0, -0.9]], [[7.9, 17.6, 2.6, 4.9, 0.35], [19.8, 17.6, 2.6, 4.9, 0.62]]);
    courses([[90.1, 1707.9], A0, A1, A2, A3, [106.2, 1703.3], [123.9, 1703.3], [123.9, 1699.3], [130.4, 1699.3], [134.4, 1703.3], [138.4, 1703.3], [138.4, 1738.2], [90.1, 1738.2], [90.1, 1707.9]]);
    corner(90.1, 1707.9, -1, -1); corner(90.1, 1738.2, -1, 1); corner(138.4, 1703.3, 1, -1); corner(138.4, 1738.2, 1, 1); corner(123.9, 1699.3, -1, -1, 22.1); [[130.4, 1699.3], A1, A2, [106.15, 1702.6]].forEach(function (p) { var g = gnd(p); part(4, function () { k.lathe([[0.2, 1.95], [0.2, 22.4]], g[0], g[1], trim, { n: 6 }); }); });
    pipe(92.7, 1707.68, 4, 25.2); pipe(106.65, 1703.08, 3.3, 25.2); pipe(91.3, 1738.42, 3.4, 25.2); pipe(137.6, 1703.08, 3.3, 25.2); k.rod([37.3, 0.62, -28.45], [38.6, 0.2, -28.9], 0.14, gutter, { n: 5 });

    // ---- the eaves: soffit, red board, gutter, all the way round; the front ones hang out further
    mould(k, [[118.2, 1702.1], [118.2, 1698.2], [135.9, 1698.2], [135.9, 1702.1], [140.4, 1702.1], [140.4, 1739.4], [87.7, 1739.4], [87.7, 1706.7], [98.3, 1706.7], [104.9, 1700.6], [106.2, 1702.1], [118.2, 1702.1], [118.2, 1698.2]].slice(0, 12).map(gnd), [[-1.5, 22.4], [-0.16, 22.4], [-0.16, 22.8], [0.0, 22.84], [0.13, 23.2], [0.1, 23.32], [-0.08, 23.32]], [soffit, red, red, gutter, gutter, gutter], { ends: false, cell: 6 });
    flat([[88.9, 1739, 25.1], [90.3, 1739, 25.1], [90.3, 1707, 25.1], [88.9, 1707, 25.1]], [0, 0, -1], soffit); flat([[130.2, 1699, 25.09], [136, 1699, 25.09], [136, 1703.5, 25.09], [134.6, 1703.5, 25.09]], [0, 0, -1], plain);
    on([130.6, 1699.1], [134.6, 1703.1], function (l) { k.box(0, l, 22.28, 22.44, 0, 0.16, red, { skip: "top" }); }); on([134.8, 1703.1], [134.8, 1699.1], function (l) { k.box(0, l, 22.28, 22.42, 0, 0.16, red, { skip: "top" }); });

    // ---- roofs, all at the same steep pitch
    var U = [0, 0, 1];
    flat([[87.55, 1706.65, 26], [99.3, 1706.65, 26], [115.65, 1723.05, 41.96], [87.55, 1723.05, 41.96]], U, roof); flat([[100.42, 1707.82, 27.09], [104.7, 1707.5, 31.3], [117.95, 1720.75, 44.2], [115.65, 1723.05, 41.96]], U, roof);
    flat([[105.76, 1702.05, 26], [140.45, 1702.05, 26], [121.75, 1720.75, 44.2], [117.95, 1720.75, 44.2]], U, roof); flat([[105.76, 1702.05, 26], [117.95, 1720.75, 44.2], [104.7, 1707.5, 31.3]], U, roof); flat([[140.45, 1702.05, 26], [140.45, 1739.45, 26], [121.75, 1720.75, 44.2]], U, roof);
    flat([[115.65, 1739.45, 26], [87.55, 1739.45, 26], [87.55, 1723.05, 41.96], [115.65, 1723.05, 41.96]], U, roof); flat([[140.45, 1739.45, 26], [115.65, 1739.45, 26], [117.95, 1720.75, 44.2], [121.75, 1720.75, 44.2]], U, roof); flat([[115.65, 1739.45, 26], [115.65, 1723.05, 41.96], [117.95, 1720.75, 44.2]], U, roof);
    (function () { var v = X([120.6, 1717.6, 41.1]); k.box(v[0] - 0.6, v[0] + 0.6, v[1] - 0.6, v[1] + 0.75, v[2] - 0.6, v[2] + 0.6, dark, { all: true, skip: "bottom" }); v = X([129.5, 1732.4, 32.7]); k.lathe([[0.17, v[1] - 0.4], [0.17, v[1] + 1.5], [0, v[1] + 1.5]], v[0], v[2], wire, { n: 6 }); })();

    // A gable over the eaves, its foot line from a to b in the plane of its boards. zf, zp: height of feet and peak; bk: how far back the wall in it stands; zb: the foot of that wall; zc: the cross board; ws: windows, from the middle
    function gable(a, b, zf, zp, q) {
      on(a, b, function (L) {
        var c = L / 2, f = zf - G, p = zp - G, s = (p - f) / c, w = q.wide || 1.3, y0 = q.zc - G, y1 = y0 + (q.cross || 0.85), yb = q.zb - G, bk = q.bk, i = p - w; function h(y) { return (i - y) / s; }
        k.face([0, f, 0], [w / s, f, 0], [c, i, 0], [c, p, 0], red, { cell: 5 }); k.face([L - w / s, f, 0], [L, f, 0], [c, p, 0], [c, i, 0], red, { cell: 5 });
        part(1, function () { k.face([-0.16, f - 0.05, 0.12], [0.02, f - 0.05, 0.12], [c, p, 0.12], [c, p + 0.18, 0.12], lip, { cell: 7 }); k.face([L - 0.02, f - 0.05, 0.12], [L + 0.16, f - 0.05, 0.12], [c, p + 0.18, 0.12], [c, p, 0.12], lip, { cell: 7 }); k.face([0.02, f - 0.05, -0.05], [c, p, -0.05], [c, p, 0.12], [0.02, f - 0.05, 0.12], lip, { cell: 9 }); k.face([c, p, -0.05], [L - 0.02, f - 0.05, -0.05], [L - 0.02, f - 0.05, 0.12], [c, p, 0.12], lip, { cell: 9 }); });
        k.face([c - h(y0), y0, 0.03], [c + h(y0), y0, 0.03], [c + h(y1), y1, 0.03], [c - h(y1), y1, 0.03], red, { cell: 5 }); k.face([c - h(y1), y1, -0.04], [c + h(y1), y1, -0.04], [c, i, -0.04], [c, i, -0.04], plain); k.face([c - h(y0), y0, -bk], [c + h(y0), y0, -bk], [c + h(y0), y0, 0.03], [c - h(y0), y0, 0.03], soffit);
        k.face([c - h(f), f, -bk], [c - h(y0), y0, -bk], [c - h(y0), y0, 0], [c - h(f), f, 0], soffit, { cell: 5 }); k.face([c + h(y0), y0, -bk], [c + h(f), f, -bk], [c + h(f), f, 0], [c + h(y0), y0, 0], soffit, { cell: 5 });
        k.at({ at: [0, 0, -bk] }, function () {
          var H = h(yb), J = h(y0), S = 0.42, ws = q.ws || []; k.wall({ u: [c - J, c + J], y: [yb, y0], m: q.m || plain, cell: 4, holes: ws.map(function (g) { return { u: c + g[0], y: g[1] - G, w: g[2], h: g[3], deep: 0.12, m: trim }; }) }); k.face([c - H, yb, 0], [c - J, yb, 0], [c - J, y0, 0], [c - J, y0, 0], q.m || plain); k.face([c + J, yb, 0], [c + H, yb, 0], [c + J, y0, 0], [c + J, y0, 0], q.m || plain); ws.forEach(function (g) { win(c + g[0], g[1], g[2], g[3], 0, g[4]); });
          part(3, function () { var t = S / s * 1.3; k.face([c - H, yb, 0.06], [c - H + t, yb, 0.06], [c - J + t, y0, 0.06], [c - J, y0, 0.06], dred, { cell: 7 }); k.face([c + H - t, yb, 0.06], [c + H, yb, 0.06], [c + J, y0, 0.06], [c + J - t, y0, 0.06], dred, { cell: 7 }); k.box(c - H, c + H, yb - 0.02, yb + 0.2, 0, 0.09, dred, { cell: 7 }); (q.bars || []).forEach(function (g) { k.box(c + g[0], c + g[0] + 0.24, yb + 0.2, g[1] - G, 0, 0.07, red, { cell: 7 }); }); (q.rails || []).forEach(function (g) { k.box(c + g[0], c + g[1], g[2] - G, g[2] - G + 0.24, 0, 0.08, red, { cell: 7 }); }); });
        });
      });
    }
    // the broad gable toward Clinton Street
    gable([87.45, 1739.45], [87.45, 1706.65], 26.05, 42.1, { bk: 2.2, zb: 28.0, zc: 34.75, cross: 1.05, wide: 1.4, ws: [[-4.3, 29.2, 3.3, 4.5, 0.4], [1.0, 29.2, 3.3, 4.5, -0.7]], bars: [[-8.1, 32.4], [-5.85, 34.6], [5.6, 34.6], [7.85, 32.4]], rails: [[-5.85, 5.84, 34.45]] });
    flat([[87.7, 1739.2, 26.02], [87.7, 1706.9, 26.02], [89.75, 1709.2, 28.02], [89.75, 1736.9, 28.02]], U, roof);
    // the one toward Davenport Street, over the slanted bay
    gable([118.15, 1697.8], [135.95, 1697.8], 26.15, 34.85, { bk: 2.2, zb: 27.8, zc: 31.2, cross: 0.85, ws: [[-1.65, 28.45, 3.3, 2.75, 0.12]] });
    flat([[118.4, 1698.2, 26.02], [135.7, 1698.2, 26.02], [133.7, 1700.1, 27.85], [120.4, 1700.1, 27.85]], U, roof); flat([[118.1, 1697.7, 26.17], [127.05, 1697.7, 34.93], [127.05, 1711.25, 34.93], [118.1, 1702.27, 26.17]], U, roof); flat([[136, 1697.7, 26.17], [127.05, 1697.7, 34.93], [127.05, 1711.25, 34.93], [136, 1702.27, 26.17]], U, roof);
    // the one on the north side, known only from above
    gable([119.95, 1739.6], [104.65, 1739.6], 26.05, 34.6, { bk: 1.45, zb: 26.6, zc: 31.6, cross: 0.7, wide: 1.1, ws: [[-1.3, 27.5, 2.6, 3.6, 0.6]] });
    flat([[104.6, 1739.7, 26.07], [112.3, 1739.7, 34.68], [112.3, 1730.5, 34.68], [104.6, 1739.35, 26.07]], U, roof); flat([[120, 1739.7, 26.07], [112.3, 1739.7, 34.68], [112.3, 1730.5, 34.68], [120, 1739.35, 26.07]], U, roof);

    // A dormer: closed gable in front of a wall with windows that stands on the roof. a, b: its feet; n0: the wall below stands this far back; e0, e1: that wall; ns, ne: where peak and eaves run into the roof
    function dormer(E0, E1, N, zf, zp, q) {
      var c = (E0 + E1) / 2, f = zf - G, p = zp - G; on([E0, N], [E1, N], function (L) {
        var m = L / 2, s = (p - f) / m, w = q.wide, i = p - w; k.face([0, f, 0], [w / s, f, 0], [m, i, 0], [m, p, 0], red); if (q.bare) { var t = 0.62, a = [L - (L - m) * (1 - t), f + (p - f) * (1 - t)]; k.face([m + (w / s) * 0, i, -0.02], [L - w / s, f, -0.02], [L, f, -0.02], [m, p, -0.02], bare); k.face([L - w / s - (a[0] - m) * 0.42, f + (i - f) * 0.42, 0.02], [L - w / s, f, 0.02], [L, f, 0.02], [L - (L - m) * 0.42, f + (p - f) * 0.42, 0.02], red); } else k.face([L - w / s, f, 0], [L, f, 0], [m, p, 0], [m, i, 0], red);
        part(1, function () { k.face([-0.12, f - 0.03, 0.08], [0.02, f - 0.03, 0.08], [m, p, 0.08], [m, p + 0.14, 0.08], lip); k.face([L - 0.02, f - 0.03, 0.08], [L + 0.12, f - 0.03, 0.08], [m, p + 0.14, 0.08], [m, p, 0.08], lip); });
        k.face([w / s, f, -0.1], [L - w / s, f, -0.1], [m, i, -0.1], [m, i, -0.1], plain); k.box(0, L, f - 0.46, f, -0.3, 0.05, red, { skip: "top" }); k.face([0, f - 0.45, -q.bk], [L, f - 0.45, -q.bk], [L, f - 0.45, 0], [0, f - 0.45, 0], soffit);
      });
      on([q.e0, N + q.bk], [q.e1, N + q.bk], function (L) {
        k.wall({ u: [0, L], y: [q.z0 - G - 0.6, f - 0.45], m: side2, cell: 4, holes: q.ws.map(function (g) { return { u: g[0], y: g[1] - G, w: g[2], h: g[3], deep: 0.12, m: trim }; }) }); q.ws.forEach(function (g) { win(g[0], g[1], g[2], g[3], 0, g[4]); }); part(3, function () { k.box(0, L, f - 0.8, f - 0.46, 0, 0.1, dred); [[0, 0.34], [L - 0.34, L]].forEach(function (g) { k.box(g[0], g[1], q.z0 - G - 0.3, f - 0.8, -0.1, 0.07, trim, { cell: 9 }); }); });
      });
      // cheeks, and the eaves running back along them
      [[q.e0, -1], [q.e1, 1]].forEach(function (g) { flat([[g[0], N + q.bk, q.z0 - 0.7], [g[0], N + q.bk, zf - 0.4], [g[0], q.ne, zf - 0.4]], [g[1], 0, 0], side2); });
      [[E0, -1], [E1, 1]].forEach(function (g) { flat([[g[0], N, zf - 0.46], [g[0], q.ne, zf - 0.46], [g[0], q.ne, zf], [g[0], N, zf]], [g[1], 0, 0], red); flat([[g[0], N, zf - 0.45], [g[0], q.ne, zf - 0.45], [g[0] - g[1] * 0.9, q.ne, zf - 0.45], [g[0] - g[1] * 0.9, N, zf - 0.45]], [0, 0, -1], soffit); flat([[g[0] + g[1] * 0.08, N - 0.08, zf - 0.02], [g[0] + g[1] * 0.08, q.ne, zf - 0.02], [c, q.ns, zp + 0.06], [c, N - 0.08, zp + 0.06]], [g[1], 0, 1], roof); });
    }
    dormer(93.3, 99.6, 1707.45, 33.2, 36.4, { bk: 1.15, wide: 0.78, e0: 93.9, e1: 99.0, z0: 27.7, ne: 1714.0, ns: 1717.35, ws: [[1.08, 28.0, 2.85, 4.4, 0.48]] });
    dormer(108.2, 120.4, 1702.85, 33.4, 39.4, { bk: 1.15, wide: 0.9, bare: true, e0: 109.0, e1: 119.7, z0: 27.8, ne: 1709.6, ns: 1715.8, ws: [[1.0, 28.15, 2.95, 4.55, 0.42], [6.7, 28.15, 2.85, 4.55, 0.97]] });

    // ---- the little gable that sits askew over the round bay
    on([98.15, 1706.85], [104.95, 1700.95], function (L) {
      var m = 4.55, f = 23.62, p = 28.75, a = 0.35, b = 8.55, w = 0.95, s = (p - f) / (m - a), i = p - w; k.face([a, f, -0.5], [a + w / s, f, -0.5], [m, i, -0.5], [m, p, -0.5], red); k.face([b - w / s, f, -0.5], [b, f, -0.5], [m, p, -0.5], [m, i, -0.5], red); k.face([a + 0.5, f + 0.2, -1.15], [b - 0.5, f + 0.2, -1.15], [m, i + 0.1, -1.15], [m, i + 0.1, -1.15], plain);
      k.face([a + w / s, f, -1.15], [m, i, -1.15], [m, i, -0.5], [a + w / s, f, -0.5], soffit); k.face([m, i, -1.15], [b - w / s, f, -1.15], [b - w / s, f, -0.5], [m, i, -0.5], soffit); part(3, function () { k.face([a + w / s, f + 0.1, -1.1], [a + w / s + 0.34, f + 0.1, -1.1], [m, i - 0.4, -1.1], [m, i, -1.1], dred); k.box(1.9, 7.1, f + 0.22, f + 0.4, -1.2, -1.08, red); });
      k.face([0.1, 23.3, 0.0], [L + 0.1, 23.3, 0.0], [L - 0.5, 24.3, -1.2], [0.9, 24.3, -1.2], roof); part(1, function () { k.face([a - 0.12, f - 0.03, -0.42], [a + 0.02, f - 0.03, -0.42], [m, p, -0.42], [m, p + 0.14, -0.42], lip); k.face([b - 0.02, f - 0.03, -0.42], [b + 0.12, f - 0.03, -0.42], [m, p + 0.14, -0.42], [m, p, -0.42], lip); });
    });
    flat([[98.35, 1706.95, 26.2], [101.55, 1703.95, 31.38], [104.75, 1707.45, 31.38], [100.42, 1707.86, 27.12]], [-1, 1, 1], roof); flat([[104.7, 1701.1, 26.2], [101.55, 1703.95, 31.38], [104.75, 1707.45, 31.38], [105.85, 1702.1, 26.05]], [1, -1, 1], roof);
    // under its eaves: panels between small brackets, and a cut-out valance of red and green
    var val = tile(k, 40, 14, "#6d3034", function (c) { for (var x = -5; x < 45; x += 10) { c.fillStyle = "#6a2a30"; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 10, 0); c.lineTo(x + 10, 7); c.arc(x + 5, 7, 5, 0, Math.PI); c.fill(); c.fillStyle = "#8b9080"; c.fillRect(x + 4, 6, 2, 3); c.fillRect(x + 1, 3, 2, 2); c.fillRect(x + 7, 3, 2, 2); c.fillStyle = "#3f1d22"; c.fillRect(x, 0, 10, 1.6); } });
    [[A0, A1], [A1, A2], [A2, A3]].forEach(function (g) { on(g[0], g[1], function (L) { part(6, function () { val([0, 20.45, 0.3], [L, 20.45, 0.3], [L, 21.3, 0.3], [0, 21.3, 0.3], [0, 0, Math.min(40, L / 2.9 * 40), 14], 6); k.box(-0.05, L + 0.05, 21.28, 21.44, 0.05, 0.34, green, { skip: "" }); [0.12, L / 2, L - 0.12].forEach(function (u) { k.box(u - 0.11, u + 0.11, 21.44, 22.4, 0.05, 0.24, green, { skip: "top bottom" }); }); }); }); });

    // ---- where the big gable hangs out over the wall: siding down to a red edge, its left side sloping
    flat([[116.6, 1699.35, 22.2], [124.0, 1699.35, 22.2], [124.0, 1699.35, 25.15], [119.2, 1699.35, 25.15]], [0, -1, 0], side); flat([[116.6, 1703.3, 22.2], [116.6, 1699.35, 22.2], [119.2, 1699.35, 25.15], [119.2, 1703.3, 25.15]], [-1, 0, 1], roof); flat([[116.6, 1703.3, 22.0], [116.6, 1699.35, 22.0], [124, 1699.35, 22.0], [124, 1703.3, 22.0]], [0, 0, -1], soffit);
    mould(k, [[116.6, 1703.3], [116.6, 1699.35], [123.75, 1699.35]].map(gnd), [[0, 19.2], [0.1, 19.2], [0.1, 19.52], [0, 19.56]], red, { cell: 6, layer: 3 });

    // ---- the aerial on the wide dormer
    k.fine(5, function () {
      var a = X([114.2, 1703.6, 39.3]), y0 = a[1]; function stick(p, q, r) { k.rod(p, q, r, wire, { n: 3 }); } k.rod([a[0], y0 - 0.4, a[2]], [a[0] + 0.12, y0 + 8.1, a[2]], 0.055, wire, { n: 4 });
      // each: height on the mast, half length of the boom, which way it points, where its rods sit, their half length, how it tips
      [[1.15, 3.0, 0.15, [-2.95, -2.2, -1.45, -0.5, 0.9, 1.8, 2.95], 2.0, 0.05], [2.5, 2.2, 1.45, [-2.1, -1.2, 0.6, 1.4, 2.1], 1.5, 0.1], [5.6, 1.5, 0.3, [-1.4, -1.0, -0.6, 0.5, 0.9, 1.4], 0.42, 0.16], [6.7, 0.5, 1.2, [0], 0.9, 0]].forEach(function (g) {
        var c = Math.cos(g[2]), s = Math.sin(g[2]); function at(t, e) { return [a[0] + s * t - c * e, y0 + g[0] + t * g[5], a[2] - c * t - s * e]; } stick(at(-g[1], 0), at(g[1], 0), 0.045); g[3].forEach(function (t) { stick(at(t, -g[4]), at(t, g[4]), 0.024); });
      });
    });

    // ---- the porch across the front: a floor on a red board, low walls of siding, posts, a deep cream beam, and a flat roof with a red edge
    var W0 = 79.7, S0 = 1706.95, N0 = 1738.2; flat([[W0, S0, 4.95], [W0, N0, 4.95], [90.1, N0, 4.95], [90.1, S0, 4.95]], U, deck); flat([[W0, S0, 12.9], [W0, N0, 12.9], [90.1, N0, 12.9], [90.1, S0, 12.9]], [0, 0, -1], soffit);
    [[[90.1, N0], [W0, N0]], [[W0, N0], [W0, S0]], [[W0, S0], [83.3, S0]]].forEach(function (g) {
      on(g[0], g[1], function (L) { k.wall({ u: [0, L], y: [0, 1.25], m: stone, cell: 5 }); k.wall({ u: [0, L], y: [1.2, 4.6], m: side, cell: 4 }); k.face([L, 2.2, -0.45], [0, 2.2, -0.45], [0, 4.6, -0.45], [L, 4.6, -0.45], side, { cell: 5 }); part(3, function () { k.box(-0.08, L + 0.08, 4.6, 4.78, -0.55, 0.12, trim, { all: true, cell: 7 }); k.box(0, L, 1.2, 1.9, 0, 0.12, red, { skip: "left right", cell: 7 }); }); });
    });
    on([90.1, N0], [W0, N0], function (L) { k.box(0, L, 9.3, 10.2, -0.7, 0.02, plain, { all: true, cell: 5 }); }); on([W0, N0], [W0, S0], function (L) { k.box(0, L, 9.3, 10.2, -0.7, 0.02, plain, { all: true, cell: 5 }); }); on([W0, S0], [90.6, S0], function (L) { k.box(0, L, 9.3, 10.2, -0.7, 0.02, plain, { all: true, cell: 5 }); });
    mould(k, [[93.3, 1707.9], [93.3, 1705.55], [78.6, 1705.55], [78.6, 1739.6], [90.1, 1739.6]].reverse().map(gnd), [[-1.5, 10.18], [0, 10.18], [0.02, 10.84], [-0.02, 10.9]], [soffit, red, lip], { cell: 6, layer: 1 });
    flat([[78.58, 1705.53, 13.58], [78.58, 1739.62, 13.58], [90.2, 1739.62, 14.78], [90.2, 1705.53, 14.78]], U, lip); flat([[78.58, 1705.54, 13.56], [90.2, 1705.54, 13.56], [90.2, 1705.54, 14.78]], [0, -1, 0], lip); flat([[90.2, 1739.61, 13.56], [78.58, 1739.61, 13.56], [90.2, 1739.61, 14.78]], [0, 1, 0], lip); flat([[90.2, 1705.53, 14.78], [93.32, 1705.53, 13.58], [93.32, 1707.95, 13.58], [90.2, 1707.95, 14.78]], U, lip); flat([[90.2, 1705.54, 13.56], [93.32, 1705.54, 13.56], [90.2, 1705.54, 14.78]], [0, -1, 0], lip);
    function post(E, N, s) { var g = gnd([E, N]); k.box(g[0] - s, g[0] + s, 4.78, 9.3, g[1] - s, g[1] + s, plain, { all: true, skip: "top bottom", cell: 5 }); part(2, function () { [[8.95, 9.3], [4.78, 5.05]].forEach(function (y) { k.box(g[0] - s - 0.09, g[0] + s + 0.09, y[0], y[1], g[1] - s - 0.09, g[1] + s + 0.09, trim, { all: true, cell: 9 }); }); }); }
    [1737.65, 1730.1, 1722.55, 1715.0, 1707.5].forEach(function (N) { post(80.25, N, 0.52); }); post(89.5, 1737.65, 0.52); post(82.7, 1707.5, 0.6); var pu = gnd([90.35, 1707.1]); k.box(pu[0] - 0.5, pu[0] + 0.2, 2.25, 9.3, pu[1] - 0.35, pu[1] + 0.35, trim, { all: true, skip: "top bottom", cell: 5 });
    // a screen of small squares beside the steps, the steps with their stone cheeks, the front door
    on([80.8, 1707.2], [82.1, 1707.2], function (L) { each(4, function (i) { k.box(0, L, 7.4 + i * 0.5, 7.5 + i * 0.5, -0.05, 0.05, white); k.box(L * (i + 0.5) / 4 - 0.05, L * (i + 0.5) / 4 + 0.05, 7.4, 9.3, -0.04, 0.04, white); }); });
    on([83.6, S0], [88.1, S0], function (L) { each(4, function (i) { k.box(0, L, 0, 2.2 - i * 0.55, i * 1.0 - 0.02, i * 1.0 + 1.0, conc, { cell: 4 }); }); [[-0.9, 0], [L, L + 0.95]].forEach(function (g) { k.box(g[0], g[1], 0, 2.1, 0, 2.3, stone, { cell: 3 }); k.box(g[0], g[1], 0, 1.1, 2.3, 4.2, stone, { cell: 3 }); }); }); on([88.9, S0], [90.6, S0], function (L) { k.wall({ u: [0, L], y: [0, 2.25], m: stone }); });
    on([90.1, 1738.2], [90.1, 1707.9], function () { k.door({ u: 13.2, y: 2.25, w: 3.3, h: 6.9, o: 0.05, m: door, frame: trim, panes: 0.52, lit: 0.02 }); });

    // ---- what has grown up round it
    // One mass of brush: soft lumps run together, then sprays of leaves laid over the whole skin of it, each a little askew. list: [E, N, height, half depth, half width]
    var yew = ["#384a2e", "#465836", "#2f3f27", "#505f36"].map(function (c) { return M.leaf(c, { kind: "dense", sway: 0.1, vary: 0.25 }); }), wild = [["#647739", "dense"], ["#7b8d48", "small"], ["#546834", "dense"], ["#858b4a", "dense"]].map(function (c) { return M.leaf(c[0], { kind: c[1], sway: 0.25, vary: 0.3 }); });
    function thicket(list, q) {
      var B = list.map(function (b) { var g = gnd([b[0], b[1]]); return { c: [g[0], b[2] * 0.45, g[1]], r: [b[4], b[2] * 0.55, b[3]] }; }), lo = [1e3, 0, 1e3], hi = [-1e3, 0, -1e3];
      function sd(p) { var d = 99; B.forEach(function (b) { var e = k.sd.egg(p, b.c, b.r); d = d > 98 ? e : k.sd.blend(d, e, 1.3); }); return d + 0.36 * Math.sin(p[0] * 1.9 + p[1] * 0.7) * Math.sin(p[1] * 1.7 + p[2]) + 0.22 * Math.sin(p[0] * 3.1 - p[2] * 2.3) * Math.sin(p[1] * 3.3 + p[0]); }
      function slope(p) { var e = 0.3, g = [0, 1, 2].map(function (i) { var a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return sd(a) - sd(b); }), l = Math.hypot(g[0], g[1], g[2]) || 1; return g.map(function (v) { return v / l; }); }
      B.forEach(function (b) { [0, 1, 2].forEach(function (i) { if (i === 1) hi[1] = Math.max(hi[1], b.c[1] + b.r[1] + 0.8); else { lo[i] = Math.min(lo[i], b.c[i] - b.r[i] - 0.8); hi[i] = Math.max(hi[i], b.c[i] + b.r[i] + 0.8); } }); });
      k.fine(8, function () { k.group(function () {
        k.sculpt(function (p) { return sd(p) + (q.in || 0.65); }, lo, hi, q.step, q.core);
        for (var i = 0, tries = 0; i < q.n && tries < q.n * 6; tries++) {
          var b = B[tries % B.length], y = k.between(-0.72, 1), t = k.between(0, 6.2832), h = Math.sqrt(1 - y * y), p = [b.c[0] + b.r[0] * h * Math.sin(t), b.c[1] + b.r[1] * y, b.c[2] + b.r[2] * h * Math.cos(t)], j, n, v; if (sd(p) < -0.5) continue;
          for (j = 0; j < 3; j++) { n = slope(p); v = sd(p); p = p.map(function (c, i) { return c - n[i] * v * 0.8; }); } if (p[1] < 0.35 || Math.abs(sd(p)) > 0.4 || q.keep && !q.keep(p)) continue; i++;
          (function (n, once) { k.leaves({ at: [p[0] + n[0] * 0.14, p[1] + n[1] * 0.14, p[2] + n[2] * 0.14], r: 0.01, n: 60, size: q.size, m: q.m, shell: 1, share: 3.6, keep: function (v) { if (once || (v[0] - p[0]) * n[0] + (v[1] - p[1]) * n[1] + (v[2] - p[2]) * n[2] < 0.1480) return false; once = 1; return true; } }); })(n, 0);
        }
      }); });
    }
    thicket([[77.7, 1728.4, 10.6, 2.3, 2.7], [77.5, 1723.6, 12.4, 2.4, 2.9], [77.9, 1718.6, 11.2, 2.3, 2.8], [77.6, 1713.9, 13.3, 2.5, 2.8], [77.7, 1709.0, 12.2, 2.5, 2.9], [79.2, 1704.4, 10.2, 2.7, 2.4], [76.6, 1721.0, 6.4, 1.6, 2.4], [76.7, 1711.2, 7.2, 1.7, 2.3], [78.1, 1732.4, 5.0, 1.6, 1.7]], { step: 1.6, core: M.grass("#38472a"), m: yew, n: 760, size: 1.15 });
    thicket([[111.0, 1698.9, 8.0, 2.9, 2.4], [116.0, 1698.0, 10.8, 3.0, 2.7], [120.6, 1697.0, 14.4, 2.7, 2.7], [124.4, 1695.6, 12.6, 2.9, 2.6], [128.6, 1695.0, 8.6, 2.6, 2.4], [134.2, 1697.2, 7.4, 2.9, 2.5], [139.0, 1698.6, 6.0, 2.3, 2.1]], { step: 1.9, core: M.grass("#4c5a2e"), m: wild, n: 420, size: 1.2 });
    [[91.7, 1705.4, 8.4, 1.4, 1.4], [99.4, 1704.9, 9.0, 1.1, 1.1]].forEach(function (b) { thicket([b], { step: 1.1, in: 0.4, core: M.grass("#4c5a2e"), m: wild, n: 52, size: 0.8 }); });
  });
})();
