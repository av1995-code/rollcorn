// Hang Time: the small things that stand on the ordinary streets of downtown Iowa City, measured on street photographs of
// 2024 to 2026: benches, lamps, bins, meters, signs, cabinets, dumpsters, posts. Lamps, posts and other round things stand
// with their middle on the origin; everything else has its left end at u = 0 and its front at o = 0.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- small helps
  // Where a line of points [a, y] is after s feet, and which way it runs there
  function walk(p, s) {
    for (var i = 1; i < p.length; i++) { var x = p[i][0] - p[i - 1][0], y = p[i][1] - p[i - 1][1], l = Math.hypot(x, y); if (s <= l || i === p.length - 1) return [p[i - 1][0] + x * s / l, p[i - 1][1] + y * s / l, x / l, y / l]; s -= l; }
  }
  // A flat strap or board lying along u, w wide and t thick, s feet along such a line of points [o, y]
  function strap(k, p, s, w, t, u0, u1, m, caps) {
    var q = walk(p, s), a = q[2] * w / 2, b = q[3] * w / 2, c = -q[3] * t / 2, d = q[2] * t / 2;
    k.extrude([[q[0] - a - c, q[1] - b - d], [q[0] + a - c, q[1] + b - d], [q[0] + a + c, q[1] + b + d], [q[0] - a + c, q[1] - b + d]], "u", u0, u1, m, { caps: !!caps });
  }
  // A flat bar t thick bent along a line of points and as wide as from a to b. axis "u": points are [o, y]; "o": [u, y]
  function bent(k, p, axis, a, b, t, m, caps) {
    var f = [], g = []; p.forEach(function (q, i) { var l = p[Math.max(0, i - 1)], r = p[Math.min(p.length - 1, i + 1)], x = r[0] - l[0], y = r[1] - l[1], n = Math.hypot(x, y) || 1; f.push([q[0] - y / n * t / 2, q[1] + x / n * t / 2]); g.unshift([q[0] + y / n * t / 2, q[1] - x / n * t / 2]); });
    k.extrude(f.concat(g), axis, a, b, m, { caps: caps !== false });
  }
  // One line of lettering, made smaller if it would be wider than max
  function put(c, t, x, y, px, face, col, max, wt) { c.font = (wt || 700) + " " + px + "px " + face; var w = c.measureText(t).width; if (max && w > max) { px *= max / w; c.font = (wt || 700) + " " + px + "px " + face; } c.fillStyle = col; c.fillText(t, x, y); }
  // The picture painted for the sign made last, laid on another face without painting it twice
  function last() { return T.sheet.jobs[T.sheet.jobs.length - 1].r; }
  function again(k, r, a, b, c, d, q) {
    var x0 = r.x / T.sheet.w, x1 = (r.x + r.w) / T.sheet.w, y0 = r.y / T.sheet.h, y1 = (r.y + r.h) / T.sheet.h, al = k.hex(q.avg || "#808080");
    k.face(a, b, c, d, { id: 10, c: [1, 1, 1], a: 0, b: 0, d: 0, e: q.power || 0, alb: al, emit: q.power ? al.map(function (v) { return v * q.power; }) : null }, { uv: [[x0, y1], [x1, y1], [x1, y0], [x0, y0]], cell: 5 });
  }
  // Nothing here gives light, so no light is worked out on the ground (k.plot far away). What such a thing leaves there is the
  // shadow it stands in: a flat sheet, darkest round its feet, in the ground's own color toward the edge, which dips just under the ground.
  // u0 to u1 and o0 to o1 is what it covers; on: what it stands on; open: a thing on legs, with light coming in under it
  var GROUND = { walk: [0.131, 0.121, 0.107], brick: [0.118, 0.060, 0.043], both: [0.122, 0.092, 0.076], road: [0.057, 0.057, 0.059], bed: [0.046, 0.045, 0.027] };
  function dim(k, u0, u1, o0, o1, on, open, round, deep) {
    var n = round ? 10 : 4, A = [], B = [], C = B, cu = (u0 + u1) / 2, co = (o0 + o1) / 2, hu = (u1 - u0) / 2, ho = (o1 - o0) / 2, i, a, far = M.paint(GROUND[on], { rough: 1, grime: 0 }), near = M.paint(GROUND[on].map(function (x) { return x * (open ? 0.62 : 0.48); }), { rough: 1, grime: 0 });
    function ring(R, wide, y, m) { for (i = 0; i < n; i++) { a = i / n * 6.2832; R.push(k.vert([cu + (round ? Math.sin(a) : i === 1 || i === 2 ? 1 : -1) * (hu + wide), y, co + (round ? Math.cos(a) : i < 2 ? 1 : -1) * (ho + wide)], [0, 1, 0], m)); } }
    k.plot = [0, 0, 900, 900]; k.fine(5.7, function () { ring(A, 0.42, -0.015, far); }); k.fine(5.9, function () { ring(B, open ? -Math.min(0.6, hu * 0.6, ho * 0.6) : 0.03, 0.05, near); });      // each ring takes its light from points of its own
    if (deep) { C = []; k.fine(5.1, function () { ring(C, -deep, 0.052, near); }); }      // under a body on wheels: so far in that neither lamp nor snow gets there
    for (i = 0; i < n; i++) { a = (i + 1) % n; k.tri(A[i], A[a], B[a]); k.tri(A[i], B[a], B[i]); if (deep) { k.tri(B[i], B[a], C[a]); k.tri(B[i], C[a], C[i]); } if (i > 1) k.tri(C[0], C[i - 1], C[i]); }
  }
  function black(c, r) { return M.paint(c || "#2b2e31", { rough: r || 0.5, grime: 0.35 }); }
  function concrete(c) { return M.paint(c || "#aca89d", { rough: 0.95, grime: 0.55 }); }

  // ---------- benches
  // The city's black bench of flat steel straps: Washington, Iowa Avenue, Dubuque, College
  T.model("bench-slat", { w: 6.2, h: 2.82, d: 2.1 }, function (k) {
    var a = black("#2c2f32", 0.52), b = black("#34383b", 0.5), t = black("#25282b", 0.45), i, W = 6.2;
    var seat = [[-0.26, 1.34], [-0.33, 1.44], [-0.90, 1.38], [-1.40, 1.34]], back = [[-1.45, 1.41], [-1.60, 1.58], [-1.68, 1.88], [-1.79, 2.28], [-1.97, 2.72]];
    dim(k, 0.1, 6.1, -1.95, -0.15, "both", true);
    k.fine(7, function () {
      for (i = 0; i < 7; i++) strap(k, seat, 0.10 + i * 0.176, 0.128, 0.032, 0.11, W - 0.11, i % 3 === 1 ? b : a);
      for (i = 0; i < 8; i++) strap(k, back, 0.09 + i * 0.171, 0.122, 0.032, 0.11, W - 0.11, i % 3 ? a : b);
      k.rod([0.05, 2.76, -1.99], [W - 0.05, 2.76, -1.99], 0.058, t, { n: 6, caps: true });
      [0.25, 0.5, 0.75].forEach(function (f) { var u = W * f; back.slice(1).forEach(function (q, j) { if (!j) return; var p = back[j]; k.face([u + 0.035, p[1], p[0] - 0.05], [u - 0.035, p[1], p[0] - 0.05], [u - 0.035, q[1], q[0] - 0.05], [u + 0.035, q[1], q[0] - 0.05], t); }); });
    });
    k.group(function () {
      [0.09, W / 2, W - 0.09].forEach(function (u, i) {
        k.tube([[u, 1.98, -1.76], [u, 2.16, -1.38], [u, 2.25, -0.90], [u, 2.19, -0.40], [u, 1.98, -0.12], [u, 1.70, -0.10], [u, 1.40, -0.24]], 0.054, t, { n: 5, caps: false });
        if (i === 1) return;
        k.rod([u, 1.42, -0.25], [u, 0.02, -0.04], 0.052, t, { n: 5 }); k.rod([u, 1.42, -1.44], [u, 0.02, -2.02], 0.052, t, { n: 5 });
        bent(k, [[-0.30, 1.38], [-0.90, 1.33], [-1.42, 1.32], [-1.62, 1.58], [-1.80, 2.28], [-1.99, 2.74]], "u", u - 0.02, u + 0.02, 0.09, t);
        [-0.04, -2.02].forEach(function (o) { k.box(u - 0.13, u + 0.13, 0, 0.03, o - 0.10, o + 0.10, t, { all: true, skip: "bottom" }); });
      });
    });
  });

  // The silver bench of the mall since its rebuilding of 2018 to 2019: four frames of flat aluminum bar, long gray weathered boards
  T.model("bench-silver", { w: 10, h: 2.78, d: 2.3 }, function (k) {
    var fr = M.paint("#bfc5c7", { rough: 0.42, grime: 0.2, metal: 0.3 }), wood = ["#9d9993", "#a5a19b", "#95918b", "#a19d98"].map(function (c) { return M.paint(c, { rough: 0.9, grime: 0.5 }); }), W = 10, i;
    var seat = [[-0.10, 1.50], [-1.72, 1.42]], back = [[-1.68, 1.60], [-1.78, 1.80], [-2.08, 2.77]];
    dim(k, 0, 10, -2.05, -0.1, "brick", true);
    k.fine(5.2, function () {
      for (i = 0; i < 4; i++) strap(k, seat, 0.20 + i * 0.405, 0.385, 0.10, 0, W, wood[i], true);
      strap(k, back, 0.31, 0.47, 0.09, 0, W, wood[3], true); strap(k, back, 0.725, 0.30, 0.09, 0, W, wood[0], true); strap(k, back, 1.06, 0.31, 0.09, 0, W, wood[1], true);      // the lowest board is the widest
    });
    k.group(function () {
      [0.28, 3.43, 6.57, 9.72].forEach(function (u) {
        bent(k, [[-0.05, 0], [-0.22, 2.02], [-0.30, 2.22], [-0.48, 2.32], [-1.82, 2.34]], "u", u - 0.10, u + 0.10, 0.07, fr);
        bent(k, [[-2.26, 0], [-1.86, 1.38], [-1.86, 1.66], [-2.14, 2.68]], "u", u - 0.09, u + 0.09, 0.08, fr);
        k.box(u - 0.06, u + 0.06, 1.30, 1.40, -1.86, -0.16, fr, { all: true, skip: "front back" });
      });
    });
  });

  // The pale stone bench before the Senior Center on Linn Street: a thick slab on two blocks as deep as itself, flush with its ends
  T.model("bench-stone", { w: 5, h: 1.5, d: 2.1 }, function (k) {
    var s = M.paint("#bcb9b0", { rough: 0.95, grime: 0.5 }), f = M.paint("#aea294", { rough: 0.95, grime: 0.6 });
    dim(k, 0, 5, -2.1, 0, "walk", true);
    k.extrude([[0.01, 1.04], [0.01, 1.46], [-0.04, 1.5], [-2.06, 1.5], [-2.11, 1.46], [-2.11, 1.04]], "u", 0, 5, s);
    k.fine(2.2, function () { [0.02, 4.2].forEach(function (u) { k.box(u, u + 0.78, 0, 1.04, -2.08, -0.02, f, { all: true, skip: "top bottom" }); }); });
  });

  // ---------- lamps
  // The mall's lamp since 2018 to 2019: a slim dark post that forks into a Y, on it a thin flat disc that shines down
  T.model("lamp-mall", { w: 1.96, h: 12, d: 1.96 }, function (k) {
    var post = M.paint("#444a4d", { rough: 0.45, grime: 0.25 }), foot = concrete("#b9b5ab"), ring = M.metal("#9a9fa0", { rough: 0.5 }), lit = M.light("#fff1d8", 4.2); lit.emit = null;
    dim(k, -0.8, 0.8, -0.8, 0.8, "brick", false, true); k.plot = [-32, 32, -32, 32];
    k.lathe([[0.80, 0], [0.80, 0.10], [0.76, 0.14], [0, 0.14]], 0, 0, foot, { n: 16 });
    k.lathe([[0.40, 0.14], [0.40, 0.20], [0.21, 0.23]], 0, 0, ring, { n: 10 });
    k.fine(3.6, function () { k.lathe([[0.205, 0.21], [0.190, 4], [0.155, 10.10], [0.160, 10.12], [0.160, 10.36], [0.02, 10.40]], 0, 0, post, { n: 10 }); });
    k.box(-0.07, 0.07, 1.55, 2.05, 0.17, 0.215, post);
    // the fork: two flat arms that start as wide apart as the post is thick, go up almost straight and flare out under the disc
    k.fine(2.2, function () {
      [-1, 1].forEach(function (s) { bent(k, [[s * 0.115, 10.30], [s * 0.145, 10.56], [s * 0.225, 10.88], [s * 0.325, 11.24], [s * 0.455, 11.60], [s * 0.62, 11.90]], "o", -0.10, 0.10, 0.075, post); });
      k.lathe([[0.75, 11.895], [0.955, 11.90], [0.98, 11.935], [0.95, 11.975], [0, 12.0]], 0, 0, post, { n: 20 });
    });
    k.fine(1.9, function () { k.lathe([[0, 11.893], [0.75, 11.893]], 0, 0, lit, { n: 20 }); });
    k.light(0, 11.70, 0, "#ffe9c8", 1.25, { r: 0.45, down: true }); k.halo(0, 11.74, 0, 1.7, "#ffeccd", 0.24);
  });

  // The post of Washington Street: two bells low down, a pair of banners, a half-hoop on a cross arm at the top. The arms run
  // across the street, one bell over the road and one over the walk. The posts at the corners go on up and carry a road light.
  function hoop(k, road) {
    var post = M.paint("#2e343c", { rough: 0.42, grime: 0.22 }), top = road ? 31.4 : 28, a, i, p = [], red = M.cloth("#7e3a3b", { through: 0.12 }), navy = M.cloth("#2a3145", { through: 0.12 }), gray = M.cloth("#565a60", { through: 0.12 });
    dim(k, -0.95, 0.95, -0.95, 0.95, "walk", false, true); k.plot = [-36, 36, -36, 36];
    k.lathe([[1.02, 0], [1.02, 0.05], [0, 0.06]], 0, 0, concrete("#a9a59b"), { n: 16 });
    k.fine(4.4, function () { k.lathe([[0.76, 0.05], [0.76, 0.34], [0.63, 0.40], [0.61, 0.74], [0.36, 0.84], [0.33, 1.3], [0.30, 9], [0.235, 20], [0.21, top - 0.36], [0.27, top - 0.32], [0.27, top - 0.07], [0, top]], 0, 0, post, { n: 10 }); });
    k.group(function () {
      k.box(-0.075, 0.075, 25.22, 25.38, -3.15, 3.15, post, { all: true });
      for (i = 0; i <= 10; i++) { a = i / 10 * Math.PI; p.push([0, 25.36 + Math.sin(a) * 2.28, -Math.cos(a) * 2.5]); } k.tube(p, 0.075, post, { n: 5, caps: false });
      [-1, 1].forEach(function (s) {
        k.rod([0, 26.2, s * 0.15], [0, 25.38, s * 1.75], 0.055, post, { n: 4 });
        k.rod([0, 24.36, s * 0.1], [0, 24.36, s * 2.52], 0.04, post, { n: 4 }); k.rod([0, 17.74, s * 0.1], [0, 17.74, s * 2.52], 0.04, post, { n: 4 });
        k.box(-0.09, 0.09, 15.68, 15.88, s > 0 ? 0.2 : -2.35, s > 0 ? 2.35 : -0.2, post, { all: true });
        k.lathe([[0.86, 13.70], [0.84, 13.78], [0.68, 13.92], [0.64, 14.16], [0.52, 14.46], [0.31, 14.62], [0.30, 14.92], [0.22, 15.06], [0.08, 15.14], [0.08, 16.1], [0, 16.12]], 0, s * 2.27, post, { n: 12 });
        k.ball([0, 13.78, s * 2.27], [0.52, 0.32, 0.52], M.light("#ffe9c6", 6), { n: 10 });
      });
      k.box(-0.11, 0.11, 24.7, 25.05, 0.2, 0.42, post, { all: true });
    });
    k.fine(3.2, function () {
      function cloth(o0, o1, m) { var r = [], j; for (j = 0; j <= 3; j++) { var y = 17.76 + j * 2.193, b = Math.sin(j * 1.05) * 0.10; r.push([[b * 0.4, y, o0], [b, y, (o0 + o1) / 2], [b * 0.5, y, o1]]); } k.loft(r, m, { closed: false }); }
      cloth(0.32, 1.40, navy); cloth(1.40, 2.48, red); cloth(-0.32, -2.48, gray);
    });
    [-1, 1].forEach(function (s) { k.light(0, 13.5, s * 2.27, "#ffdfae", 1.15, { r: 0.5, down: true }); k.halo(0, 13.6, s * 2.27, 2.2, "#ffe2b8", 0.24); });
    if (road) {
      k.group(function () { k.rod([0, 29.75, 0.15], [0, 30.02, 1.5], 0.10, post, { n: 5 }); k.ball([0, 30.1, 2.45], [0.46, 0.17, 1.12], post, { n: 10 }); });
      k.fine(1.7, function () { k.face([-0.30, 29.90, 1.75], [0.30, 29.90, 1.75], [0.30, 29.92, 3.15], [-0.30, 29.92, 3.15], lamp()); });
      k.light(0, 29.75, 2.45, "#fff0dc", 2.1, { r: 0.4, down: true }); k.halo(0, 29.8, 2.45, 2.3, "#fff3e2", 0.22);
    }
  }
  function lamp() { var m = M.light("#fff6e8", 5); m.emit = null; return m; }
  T.model("lamp-hoop", { w: 1, h: 28, d: 6.3 }, function (k) { hoop(k, false); });
  T.model("lamp-hoop-road", { w: 1, h: 31.4, d: 6.9 }, function (k) { hoop(k, true); });

  // The tall post of the Linn Street corners: a round post on a small square foot, a flat head on a thin arm over the road
  T.model("lamp-corner", { w: 1.2, h: 25.3, d: 9 }, function (k) {
    var post = M.paint("#33383c", { rough: 0.45, grime: 0.3 }), red = M.cloth("#7e3a3b", { through: 0.12 }), navy = M.cloth("#2a3145", { through: 0.12 }), gray = M.cloth("#565a60", { through: 0.12 });
    dim(k, -0.7, 0.7, -0.7, 0.7, "walk", false, true); k.plot = [-40, 40, -40, 40];
    k.box(-0.72, 0.72, 0, 0.07, -0.72, 0.72, concrete("#a9a59b"), { all: true, skip: "bottom" });
    k.fine(4.4, function () { k.lathe([[0.36, 0.42], [0.34, 2], [0.29, 9], [0.23, 18], [0.19, 24.7], [0.21, 24.72], [0.20, 24.9], [0, 24.96]], 0, 0, post, { n: 10 }); });
    k.group(function () {
      k.box(-0.52, 0.52, 0.07, 0.42, -0.52, 0.52, post, { all: true, skip: "bottom" });
      k.box(-0.13, 0.13, 1.35, 2.05, 0.30, 0.375, post);
      k.tube([[0, 24.45, 0.1], [0, 24.72, 1.6], [0, 24.98, 3.2], [0, 25.08, 4.55]], function (s) { return 0.10 - 0.02 * s; }, post, { n: 5 });
      k.box(-0.36, 0.36, 24.98, 25.18, 4.45, 6.35, post, { all: true, skip: "bottom" }); k.box(-0.24, 0.24, 25.18, 25.28, 4.6, 5.5, post, { all: true, skip: "bottom" });
      [-1, 1].forEach(function (s) { [23.42, 16.36].forEach(function (y) { k.rod([0, y, s * 0.1], [0, y, s * 2.62], 0.045, post, { n: 4 }); k.lathe([[0.27, y - 0.09], [0.27, y + 0.09]], 0, 0, post, { n: 8 }); }); });
    });
    k.fine(3.4, function () {
      function cloth(o0, o1, m) { var r = [], j; for (j = 0; j <= 3; j++) { var y = 16.38 + j * 2.34, b = Math.sin(j * 1.05 + 0.4) * 0.10; r.push([[b * 0.4, y, o0], [b, y, (o0 + o1) / 2], [b * 0.5, y, o1]]); } k.loft(r, m, { closed: false }); }
      cloth(0.28, 1.43, navy); cloth(1.43, 2.58, red); cloth(-0.28, -2.58, gray);
    });
    k.fine(1.7, function () { k.face([-0.36, 24.98, 4.45], [0.36, 24.98, 4.45], [0.36, 24.98, 6.35], [-0.36, 24.98, 6.35], lamp()); });
    k.light(0, 24.8, 5.45, "#fff0dc", 2.2, { r: 0.4, down: true }); k.halo(0, 24.85, 5.45, 2.3, "#fff3e2", 0.22);
  });

  // The concrete block the lamps of Iowa Avenue stand on at the corners; a slab on top reaches out over it. No lettering.
  T.model("lamp-plinth", { w: 4, h: 1.95, d: 4 }, function (k) {
    var a = concrete("#b9b6ab"), b = concrete("#c6c3b8"), h = [[-1.62, 0.02], [-1.78, 1.55]];
    dim(k, -1.7, 1.7, -1.7, 1.7, "walk");
    k.fine(2.1, function () { [0, 90, 180, 270].forEach(function (t) { k.at({ turn: t }, function () { k.face([h[0][0], 0, -h[0][0]], [-h[0][0], 0, -h[0][0]], [-h[1][0], 1.56, -h[1][0]], [h[1][0], 1.56, -h[1][0]], a); }); }); });
    k.box(-1.98, 1.98, 1.55, 1.88, -1.98, 1.98, b, { all: true, skip: "top" }); k.hip({ u: [-1.98, 1.98], o: [-1.98, 1.98], y: 1.88, rise: 0.07, inset: 0.10, m: b });
  });

  // ---------- bins
  // The red pair of solar bins of the downtown district: black frame, two arched lids, red panels all round
  T.model("bin-double", { w: 4.4, h: 4.2, d: 2.25 }, function (k) {
    var blk = black("#232527", 0.45), lid = M.paint("#5d6465", { rough: 0.38, grime: 0.45, metal: 0.25 }), RED = "#b9453f", W = 4.4, D = 2.25, prof = [[0.03, 3.68], [0.03, 3.79], [-0.30, 4.03], [-0.80, 4.17], [-1.45, 4.17], [-1.95, 4.03], [-D - 0.03, 3.79], [-D - 0.03, 3.68]], r, pic = ["#7d2a27", "#e8e2da"];
    function skyline(c, w, h, n) {      // roofs and gables, no building in particular
      c.fillStyle = "#1c1c1e"; var x = 0, i = 0, b = [0.10, 0.17, 0.12, 0.20, 0.09, 0.14, 0.18, 0.11, 0.15, 0.08, 0.16, 0.12]; while (x < w) { var bw = w * (0.05 + 0.035 * (i * 7 % 5)) * n, bh = h * b[i % 12]; c.fillRect(x, h - bh, bw + 1, bh); if (i % 3 === 1) { c.beginPath(); c.moveTo(x - 1, h - bh); c.lineTo(x + bw / 2, h - bh - h * 0.045); c.lineTo(x + bw + 1, h - bh); c.fill(); } if (i % 4 === 2) c.fillRect(x + bw * 0.3, h - bh - h * 0.05, bw * 0.16, h * 0.06); x += bw; i++; } c.fillRect(0, h * 0.95, w, h);
    }
    function shield(c, x, y, s) { c.beginPath(); c.moveTo(x - s * 0.40, y - s * 0.42); c.quadraticCurveTo(x, y - s * 0.62, x + s * 0.40, y - s * 0.42); c.lineTo(x + s * 0.40, y + s * 0.22); c.quadraticCurveTo(x + s * 0.32, y + s * 0.44, x, y + s * 0.56); c.quadraticCurveTo(x - s * 0.32, y + s * 0.44, x - s * 0.40, y + s * 0.22); c.closePath(); c.fillStyle = "#26282d"; c.fill(); c.strokeStyle = pic[1]; c.lineWidth = Math.max(1.5, s * 0.08); c.stroke(); }
    dim(k, 0, 4.4, -2.25, 0, "both");
    k.box(0, W, 0, 0.14, -D, 0, blk, { all: true, skip: "bottom" }); k.box(0.02, W - 0.02, 0.14, 3.70, -D + 0.02, -0.02, blk, { all: true, skip: "bottom" });
    [[0, 2.16], [2.24, W]].forEach(function (u) { k.extrude(prof, "u", u[0], u[1], lid, { capm: blk, open: [7] }); }); k.box(2.16, 2.24, 3.6, 3.98, -D, -0.02, blk, { all: true });
    k.sign({ u: 0.10, y: 0.16, w: 4.2, h: 3.47, o: -0.005, thick: 0, back: RED, color: pic[1], res: 30, draw: function (c, w, h, F) {
      c.fillStyle = RED; c.fillRect(0, 0, w, h); shield(c, w / 2, h * 0.27, h * 0.25); put(c, "DOWNTOWN IOWA CITY", w / 2, h * 0.505, h * 0.125, F.narrow, "#f0ebe4", w * 0.80, 800); put(c, "AMBASSADOR SERVICE LINE", w / 2, h * 0.62, h * 0.115, F.narrow, "#f0ebe4", w * 0.90, 800); skyline(c, w, h, 1); c.fillStyle = "#93332f"; c.fillRect(Math.round(w / 2), 0, 1, h);
    } }); r = last();
    again(k, r, [W - 0.1, 0.16, -D + 0.0], [0.1, 0.16, -D + 0.0], [0.1, 3.63, -D + 0.0], [W - 0.1, 3.63, -D + 0.0], { avg: "#a83a35" });
    k.sign({ u: 0, y: 0.16, w: 1.93, h: 3.42, o: 0, back: RED, color: pic[1], res: 30, plane: function (a, b) { return [W + 0.005, b, -0.16 - a]; }, draw: function (c, w, h, F) {
      c.fillStyle = RED; c.fillRect(0, 0, w, h); shield(c, w / 2, h * 0.33, h * 0.21); put(c, "DOWNTOWN IOWA CITY", w / 2, h * 0.60, h * 0.07, F.narrow, pic[1], w * 0.80, 800); put(c, "AMBASSADOR SERVICE LINE", w / 2, h * 0.655, h * 0.06, F.narrow, pic[1], w * 0.84, 800); skyline(c, w, h, 2);
    } }); r = last();
    again(k, r, [-0.005, 0.16, -D + 0.16], [-0.005, 0.16, -0.16], [-0.005, 3.58, -0.16], [-0.005, 3.58, -D + 0.16], { avg: "#a83a35" });
  });

  // The ordinary round bin of flat black straps with a low bonnet, open at the side
  T.model("bin-single", { w: 2.1, h: 3.6, d: 2.1 }, function (k) {
    var s = black("#323638", 0.55), d = M.paint("#0d0e0f", { rough: 0.9, grime: 0.2 }), bon = black("#3a3e40", 0.5), n = 22, i;
    dim(k, -1, 1, -1, 1, "both", false, true);
    k.fine(3.4, function () { k.lathe([[0.80, 0.22], [0.86, 2.86]], 0, 0, d, { n: 12 }); });
    k.fine(4, function () {
      for (i = 0; i < n; i++) k.at({ turn: i / n * 360 }, function () { k.face([-0.082, 0.24, 0.90], [0.082, 0.24, 0.90], [0.088, 2.86, 0.97], [-0.088, 2.86, 0.97], s); });
      k.lathe([[0.93, 0.18], [0.93, 0.36]], 0, 0, s, { n: 18 }); k.lathe([[0.97, 2.80], [1.035, 2.86], [1.035, 2.96], [0.80, 2.98]], 0, 0, s, { n: 18 });
    });
    k.fine(2.3, function () {
      k.lathe([[0.88, 2.98], [0.90, 3.40], [0.78, 3.53], [0.48, 3.58], [0, 3.60]], 0, 0, bon, { n: 16, from: 62, to: 330 });
      k.lathe([[0.90, 3.32], [0.90, 3.40], [0.78, 3.53], [0.48, 3.58], [0, 3.60]], 0, 0, bon, { n: 6, from: -30, to: 62 }); k.lathe([[0.88, 2.98], [0.88, 3.06]], 0, 0, bon, { n: 6, from: -30, to: 62 });
    });
    k.fine(1.6, function () { k.lathe([[0.62, 2.98], [0.62, 3.42]], 0, 0, d, { n: 10 }); });
    k.group(function () { [45, 135, 225, 315].forEach(function (a) { k.at({ turn: a }, function () { k.box(-0.05, 0.05, 0, 0.26, 0.80, 0.93, s, { all: true, skip: "top bottom" }); k.box(-0.09, 0.09, 0, 0.03, 0.80, 1.02, s, { all: true, skip: "bottom" }); }); }); });
  });

  // ---------- the column kiosk of the mall's corners
  T.model("kiosk-column", { w: 2.8, h: 10.5, d: 2.8 }, function (k) {
    var lime = M.paint("#cbc2ab", { rough: 0.95, grime: 0.5 }), blk = black("#2c3032", 0.5), edge = M.paint("#6d7375", { rough: 0.5, grime: 0.3 }), r, c0 = 1.4;
    function face(q, w, y0, y1, o, draw, back, avg, power) {      // a panel on the front of the column, and the same on its back
      k.sign({ u: c0 - w / 2, y: y0, w: w, h: y1 - y0, o: -c0 + o, thick: 0, back: back, color: q, res: 36, power: power, halo: 0, draw: draw }); r = last();
      again(k, r, [c0 + w / 2, y0, -c0 - o], [c0 - w / 2, y0, -c0 - o], [c0 - w / 2, y1, -c0 - o], [c0 + w / 2, y1, -c0 - o], { avg: avg, power: power });
    }
    function mid(h, y0, y1, m, o) { k.box(c0 - h, c0 + h, y0, y1, -c0 - h, -c0 + h, m, o || { all: true, skip: "top bottom" }); }
    dim(k, 0, 2.8, -2.8, 0, "both");
    mid(1.4, 0, 1.12, lime); k.hip({ u: [0, 2.8], o: [-2.8, 0], y: 1.12, rise: 0.30, inset: 0.24, m: lime });
    mid(1.08, 1.42, 2.78, blk); mid(1.13, 2.78, 2.86, edge, { all: true }); mid(1.00, 2.86, 5.86, blk); mid(1.06, 5.86, 5.93, edge, { all: true }); mid(1.00, 5.93, 10.40, blk); mid(1.07, 10.40, 10.50, blk, { all: true });
    face("#e8e6df", 1.9, 1.62, 2.66, 1.085, function (c, w, h, F) { c.fillStyle = "#2c3032"; c.fillRect(0, 0, w, h); put(c, "COLLEGE", w / 2, h * 0.24, h * 0.27, F.plain, "#e8e6df", w * 0.62, 800); put(c, "&", w / 2, h * 0.51, h * 0.24, F.plain, "#e8e6df", 0, 800); put(c, "CLINTON", w / 2, h * 0.78, h * 0.27, F.plain, "#e8e6df", w * 0.62, 800); }, "#2c3032", "#3a3d3f");
    face("#c8c8c0", 1.72, 3.04, 5.72, 1.005, function (c, w, h, F) {
      c.fillStyle = "#1f2224"; c.fillRect(0, 0, w, h); put(c, "DOWNTOWN IOWA CITY", w / 2, h * 0.045, h * 0.06, F.plain, "#dcdcd6", w * 0.9, 700);
      var x0 = w * 0.24, y0 = h * 0.10, cw = w * 0.74 / 6, ch = h * 0.84 / 9, i, j, R = ["YKKNNK", "YKKNNK", "GYYYKK", "GRRRRK", "RRRRRK", "RRRRRK", "RRRRKK", "KRRRKK", "KKRRKK"], C = { Y: "#c39a2e", K: "#23272b", N: "#2b3c66", G: "#3f6b48", R: "#ab4339" };
      for (j = 0; j < 9; j++) for (i = 0; i < 6; i++) { c.fillStyle = C[R[j].charAt(i)]; c.fillRect(x0 + i * cw, y0 + j * ch, cw, ch); }
      c.strokeStyle = "#c9cbc6"; c.lineWidth = 1.2; for (i = 0; i <= 6; i++) { c.beginPath(); c.moveTo(x0 + i * cw, y0); c.lineTo(x0 + i * cw, y0 + ch * 9); c.stroke(); } for (j = 0; j <= 9; j++) { c.beginPath(); c.moveTo(x0, y0 + j * ch); c.lineTo(x0 + cw * 6, y0 + j * ch); c.stroke(); }
      c.fillStyle = "#6e7274"; for (j = 0; j < 22; j++) c.fillRect(w * 0.04, h * (0.12 + j * 0.037), w * (0.10 + 0.05 * (j * 3 % 4) / 3), 1);
    }, "#1f2224", "#6b4c40");
    face("#2a2c2d", 1.90, 6.02, 9.00, 1.005, function (c, w, h, F) {
      c.fillStyle = "#a9aba8"; c.fillRect(0, 0, w, h); ["KARIBU", "BEM-VINDO", "WELCOME", "BIENVENIDO", "WILLKOMMEN"].forEach(function (t, i) { c.save(); c.translate(w * (0.105 + i * 0.198), h / 2); c.rotate(-Math.PI / 2); c.font = "500 20px " + F.plain; var tw = c.measureText(t).width; c.scale(h * 0.97 / tw, w * 0.27 / 20); c.fillStyle = "#1e2021"; c.fillText(t, 0, 1); c.restore(); });
      c.fillStyle = "#1e2021"; for (var i = 0; i < 6; i++) c.fillRect(Math.min(w - 2, w * i * 0.198), 0, 2, h);
    }, "#a9aba8", "#626463", 0.07);
    face("#26282a", 1.90, 9.04, 10.34, 1.005, function (c, w, h) {
      c.fillStyle = "#e6d596"; c.fillRect(0, 0, w, h); c.strokeStyle = "#1d1e1f"; c.lineCap = "butt"; c.lineWidth = Math.max(2, h * 0.075);
      function line(p, y) { c.beginPath(); p.forEach(function (q, i) { c[i ? "lineTo" : "moveTo"](q[0] * w, (y + q[1] * 0.43) * h); }); c.stroke(); }
      var a = 0.045, b = 0.525; line([[0.09, 0], [0.09, 1]], a); c.beginPath(); c.ellipse(w * 0.30, h * (a + 0.215), w * 0.145, h * 0.215, 0, 0, 6.2832); c.stroke(); line([[0.45, 0], [0.525, 1], [0.60, 0.08], [0.675, 1], [0.75, 0]], a); line([[0.72, 1], [0.845, 0], [0.97, 1]], a); line([[0.765, 0.70], [0.925, 0.70]], a);
      c.beginPath(); c.ellipse(w * 0.21, h * (b + 0.215), w * 0.165, h * 0.215, 0, 0.75, 5.53); c.stroke(); line([[0.43, 0], [0.43, 1]], b); line([[0.49, 0.04], [0.73, 0.04]], b); line([[0.61, 0], [0.61, 1]], b); line([[0.72, 0], [0.845, 0.5], [0.97, 0]], b); line([[0.845, 0.48], [0.845, 1]], b);
    }, "#e6d596", "#a59a72", 0.30);
    k.light(c0, 9.7, 0.35, "#f2dfa4", 0.03, { r: 0.5 }); k.light(c0, 9.7, -3.15, "#f2dfa4", 0.03, { r: 0.5 });
  });

  // ---------- at the curb
  // Two meters on one post, one dark and one blue: a wide half-round dome with a pale green band, shoulders, a tapering body
  // with its keys and its dark window. That side looks at the road; on the other there is only a green label
  T.model("meter-twin", { w: 1.95, h: 4.33, d: 0.5 }, function (k) {
    var pipe = M.metal("#8b9091", { rough: 0.55 }), green = M.paint("#6fb27d", { rough: 0.5, grime: 0.15 }), win = M.paint("#2a3032", { rough: 0.3, grime: 0.1 }), pale = M.paint("#b4babb", { rough: 0.6, grime: 0.3 }), dark = M.paint("#141617", { rough: 0.35, grime: 0.1 });
    function arc(y, r, n, back) { var p = [], j; for (j = 0; j <= n; j++) { var a = (back ? n - j : j) / n * Math.PI; p.push([Math.cos(a) * r, y + Math.sin(a) * r]); } return p; }
    function flat(u0, u1, y0, y1, o, m) { k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m); }
    dim(k, -0.2, 0.2, -0.2, 0.2, "walk", false, true);
    k.lathe([[0.17, 0], [0.17, 0.05], [0.095, 0.08], [0.095, 2.80]], 0, 0, pipe, { n: 8 });
    k.group(function () { k.box(-0.78, 0.78, 2.78, 2.90, -0.085, 0.085, pipe, { all: true }); [-0.67, 0.67].forEach(function (u) { k.box(u - 0.10, u + 0.10, 2.86, 3.0, -0.10, 0.10, pipe, { all: true, skip: "top bottom" }); }); });
    [-0.67, 0.67].forEach(function (u, i) {
      var body = M.paint(i ? "#34639a" : "#474c4e", { rough: 0.5, grime: 0.3 });
      k.at({ at: [u, 0, 0] }, function () {
        k.fine(1.5, function () { k.extrude([[-0.12, 2.96], [0.12, 2.96], [0.225, 3.72], [0.315, 3.87]].concat(arc(3.99, 0.315, 8), [[-0.315, 3.87], [-0.225, 3.72]]), "o", -0.14, 0.14, body); });
        k.fine(1.3, function () { k.extrude(arc(3.99, 0.335, 8).concat(arc(3.99, 0.235, 8, true)), "o", 0.05, 0.175, green, { caps: "front", open: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17] }); k.extrude(arc(3.99, 0.24, 6), "o", 0.10, 0.155, win, { caps: "front", open: [0, 1, 2, 3, 4, 5, 6] }); });
        k.fine(1.7, function () { flat(-0.13, 0.05, 3.42, 3.74, 0.152, pale); flat(-0.13, 0.13, 3.10, 3.32, 0.152, dark); flat(-0.05, 0.04, 3.15, 3.27, 0.160, pale); k.face([0.13, 3.42, -0.152], [-0.13, 3.42, -0.152], [-0.13, 3.70, -0.152], [0.13, 3.70, -0.152], green); });
      });
    });
  });

  // One black bicycle hoop on two round feet
  T.model("bike-hoop", { w: 2.04, h: 3.0, d: 0.36 }, function (k) {
    var iron = black("#26292b", 0.45), i, p = [[0.18, 0.02, -0.18], [0.18, 2.10, -0.18]]; k.plot = [0, 0, 900, 900];
    for (i = 1; i < 9; i++) p.push([1.02 - Math.cos(i / 9 * Math.PI) * 0.84, 2.06 + Math.sin(i / 9 * Math.PI) * 0.84, -0.18]); p.push([1.86, 2.10, -0.18], [1.86, 0.02, -0.18]);
    k.fine(1.9, function () { k.tube(p, 0.098, iron, { n: 6, caps: false }); [0.18, 1.86].forEach(function (u) { k.lathe([[0.24, 0], [0.24, 0.035], [0.10, 0.05]], u, -0.18, iron, { n: 8 }); }); });
  });

  // The rack on Linn Street that looks like a wheel: a ring of black tube on a short split foot
  T.model("bike-wheel", { w: 2.5, h: 2.75, d: 0.5 }, function (k) {
    var iron = black("#26292b", 0.45), i, a, p = []; k.plot = [0, 0, 900, 900];
    for (i = 0; i <= 18; i++) { a = (-80 + i / 18 * 340) * Math.PI / 180; p.push([1.25 + Math.cos(a) * 1.15, 1.52 + Math.sin(a) * 1.15, -0.25]); }
    k.fine(1.9, function () { k.tube([[1.45, 0.02, -0.25]].concat(p, [[1.05, 0.02, -0.25]]), 0.085, iron, { n: 6, caps: false }); k.box(0.85, 1.65, 0, 0.04, -0.45, -0.05, iron, { all: true, skip: "bottom" }); });
  });

  // A square galvanized post full of holes, h high, on a round flange
  function perforated(k, h) {
    var zinc = M.metal("#9fa5a6", { rough: 0.6 }), r = 0.083, s;
    k.lathe([[0.36, 0], [0.36, 0.05], [0.12, 0.07]], 0, 0, zinc, { n: 10 });
    k.sign({ u: -r, y: 0.05, w: r * 2, h: h - 0.05, o: r, thick: 0, back: "#9da3a4", color: "#4a4e4f", res: 36, draw: function (c, w, q) { c.fillStyle = "#9da3a4"; c.fillRect(0, 0, w, q); c.fillStyle = "#7c8283"; for (var y = 2; y < q; y += 4) c.fillRect(w / 2 - 1, y, 2, 2); } }); s = last();
    [90, 180, 270].forEach(function (t) { k.at({ turn: t }, function () { again(k, s, [-r, 0.05, r], [r, 0.05, r], [r, h, r], [-r, h, r], { avg: "#8c9293" }); }); }); k.face([-r, h, r], [r, h, r], [r, h, -r], [-r, h, -r], zinc);
  }
  // A sheet of sign metal before the post: painted in front, bare behind
  function plate(k, y, w, h, o, draw, back, col) { k.sign({ u: -w / 2, y: y, w: w, h: h, o: o, thick: 0.03, rim: M.metal("#a9aeae", { rough: 0.5 }), back: back, color: col, res: 36, draw: draw }); k.face([w / 2, y, o], [-w / 2, y, o], [-w / 2, y + h, o], [w / 2, y + h, o], M.metal("#a4a9a9", { rough: 0.55 })); }
  T.model("sign-noparking", { w: 1.05, h: 7.9, d: 0.4 }, function (k) {
    var W = "#e0e0da", R = "#b23a35"; dim(k, -0.3, 0.3, -0.3, 0.3, "walk", false, true); perforated(k, 7.9);
    k.fine(1.4, function () {
      plate(k, 6.35, 1.0, 1.5, 0.09, function (c, w, h, F) { c.fillStyle = W; c.fillRect(0, 0, w, h); c.strokeStyle = R; c.lineWidth = 1.6; c.strokeRect(1.8, 1.8, w - 3.6, h - 3.6); put(c, "NO", w / 2, h * 0.17, h * 0.21, F.narrow, R, w * 0.8, 800); put(c, "PARKING", w / 2, h * 0.37, h * 0.19, F.narrow, R, w * 0.84, 800); put(c, "2 AM", w / 2, h * 0.57, h * 0.16, F.narrow, R, w * 0.8, 800); put(c, "TO", w / 2, h * 0.71, h * 0.10, F.narrow, R, w * 0.8, 800); put(c, "6 AM", w / 2, h * 0.855, h * 0.16, F.narrow, R, w * 0.8, 800); }, W, R);
      plate(k, 5.80, 1.0, 0.5, 0.09, function (c, w, h, F) { c.fillStyle = W; c.fillRect(0, 0, w, h); c.strokeStyle = R; c.lineWidth = 1.4; c.strokeRect(1.5, 1.5, w - 3, h - 3); put(c, "TOW-AWAY", w / 2, h * 0.33, h * 0.36, F.narrow, R, w * 0.84, 800); put(c, "ZONE", w / 2, h * 0.70, h * 0.36, F.narrow, R, w * 0.84, 800); }, W, R);
    });
  });
  T.model("sign-reserved", { w: 1.05, h: 7.4, d: 0.4 }, function (k) {
    var W = "#e2e4de", G = "#2f7d59", B = "#2c66a6"; dim(k, -0.3, 0.3, -0.3, 0.3, "walk", false, true); perforated(k, 7.4);
    k.fine(1.4, function () {
      plate(k, 5.86, 1.0, 1.5, 0.09, function (c, w, h, F) {
        c.fillStyle = W; c.fillRect(0, 0, w, h); c.strokeStyle = G; c.lineWidth = 1.5; c.strokeRect(1.8, 1.8, w - 3.6, h - 3.6); put(c, "RESERVED", w / 2, h * 0.14, h * 0.15, F.narrow, G, w * 0.84, 800); put(c, "PARKING", w / 2, h * 0.29, h * 0.15, F.narrow, G, w * 0.84, 800);
        var x = w * 0.5, y = h * 0.66, s = w * 0.62; c.fillStyle = B; c.fillRect(x - s / 2, y - s / 2, s, s); c.strokeStyle = W; c.lineWidth = s * 0.085; c.beginPath(); c.arc(x - s * 0.02, y + s * 0.12, s * 0.22, 0.2, 4.2); c.stroke(); c.beginPath(); c.moveTo(x - s * 0.08, y - s * 0.22); c.lineTo(x - s * 0.04, y + s * 0.08); c.lineTo(x + s * 0.17, y + s * 0.08); c.lineTo(x + s * 0.27, y + s * 0.32); c.stroke(); c.beginPath(); c.arc(x - s * 0.09, y - s * 0.32, s * 0.07, 0, 6.3); c.fillStyle = W; c.fill();
      }, W, G);
      plate(k, 5.31, 1.0, 0.5, 0.09, function (c, w, h, F) { c.fillStyle = B; c.fillRect(0, 0, w, h); put(c, "STATE PERMIT", w / 2, h * 0.32, h * 0.32, F.narrow, W, w * 0.86, 700); put(c, "REQUIRED", w / 2, h * 0.69, h * 0.32, F.narrow, W, w * 0.86, 700); }, B, W);
      plate(k, 4.88, 1.0, 0.4, 0.09, function (c, w, h, F) { c.fillStyle = W; c.fillRect(0, 0, w, h); c.strokeStyle = G; c.lineWidth = 1.2; c.strokeRect(1.4, 1.4, w - 2.8, h - 2.8); put(c, "$100 FINE", w / 2, h * 0.52, h * 0.52, F.narrow, G, w * 0.86, 800); }, W, G);
    });
  });

  // A mailbox bank as apartment houses have them: two gray cabinets of small doors, each on one leg
  T.model("mail-bank", { w: 4.75, h: 5.15, d: 2.3 }, function (k) {
    var g = M.paint("#a0a6a5", { rough: 0.55, grime: 0.35 }), g2 = M.paint("#aeb3b2", { rough: 0.6, grime: 0.35 }), dk = M.paint("#5f6566", { rough: 0.6, grime: 0.3 }), foot = concrete();
    function bank(face) {      // 2.55 wide, its doors to the front
      k.box(0.95, 1.60, 0, 0.06, -1.05, -0.40, foot, { all: true, skip: "bottom" }); k.box(1.10, 1.45, 0.06, 1.18, -0.92, -0.56, g, { all: true, skip: "top bottom" });
      k.box(0, 2.55, 1.18, 4.96, -1.45, 0, g, { all: true, skip: "front" }); k.box(-0.06, 2.61, 4.96, 5.15, -1.5, 0.09, g2, { all: true });
      if (face) k.sign({ u: 0, y: 1.18, w: 2.55, h: 3.78, o: 0, thick: 0, back: "#a0a6a5", color: "#6f7676", res: 30, draw: function (c, w, h) {
        c.fillStyle = "#a3a9a8"; c.fillRect(0, 0, w, h); c.strokeStyle = "#737a7a"; c.lineWidth = 1; var x = [0.07, 0.50, 0.93], i, j, n = 9, H = h * 0.70;
        for (i = 0; i < 2; i++) { for (j = 0; j < n; j++) { c.strokeRect(x[i] * w + 1, h * 0.03 + j * H / n, (x[1] - x[0]) * w - 2, H / n); c.fillStyle = "#4d5253"; c.fillRect(x[i] * w + 4, h * 0.03 + (j + 0.5) * H / n, 2, 2); } c.strokeRect(x[i] * w + 1, h * 0.75, (x[1] - x[0]) * w - 2, h * 0.21); c.fillRect(x[i] * w + 5, h * 0.84, 2, 4); } c.fillStyle = "#33383a"; c.fillRect(x[1] * w + 2, h * 0.03 + 4 * H / n - 2, (x[1] - x[0]) * w - 4, 4);
      } }); else k.box(0, 2.55, 1.18, 4.96, -0.05, 0, g);
    }
    dim(k, 0.1, 4.7, -2.2, -0.1, "walk", true);
    k.fine(4, function () { k.at({ at: [0.06, 0, -0.8] }, function () { bank(true); }); k.at({ at: [4.66, 0, -0.10], turn: 90 }, function () { k.at({ at: [0, 0, 0] }, function () { bank(false); }); }); });
    k.box(4.66, 4.70, 2.95, 3.35, -0.42, -0.30, dk);
  });

  // ---------- cabinets and dumpsters
  // The city's green transformer: a cabinet with two doors before a finned tank, on a concrete pad
  T.model("cabinet-green", { w: 6, h: 5.3, d: 5.6 }, function (k) {
    var g = M.paint("#5f7261", { rough: 0.6, grime: 0.5 }), g2 = M.paint("#6a7c6a", { rough: 0.6, grime: 0.4 }), dk = M.paint("#2a312c", { rough: 0.7, grime: 0.4 }), i;
    dim(k, 0, 6, -5.6, 0, "bed");
    k.box(0, 6, 0, 0.32, -5.6, 0, concrete("#aaa69b"), { all: true, skip: "bottom" });
    k.box(0.52, 5.48, 0.32, 1.12, -2.55, -0.62, g, { all: true, skip: "top bottom" }); k.box(0.44, 5.56, 1.12, 5.06, -2.60, -0.52, g, { all: true, skip: "top" });
    k.extrude([[-0.44, 5.04], [-0.44, 5.12], [-1.5, 5.30], [-2.68, 5.22], [-2.68, 5.04]], "u", 0.36, 5.64, g2);
    k.box(0.95, 5.05, 0.32, 4.55, -5.05, -2.60, g, { all: true, skip: "front bottom" }); k.box(0.88, 5.12, 4.55, 4.68, -5.12, -2.60, g2, { all: true, skip: "front" });
    k.group(function () { for (i = 0; i < 9; i++) { k.box(5.05, 5.52, 1.25, 4.15, -4.85 + i * 0.235, -4.80 + i * 0.235, g2, { all: true, skip: "left" }); k.box(0.48, 0.95, 1.25, 4.15, -4.85 + i * 0.235, -4.80 + i * 0.235, g2, { all: true, skip: "right" }); } });
    k.fine(1.7, function () { k.box(2.98, 3.02, 1.14, 5.02, -0.53, -0.512, dk); k.box(0.46, 5.54, 1.10, 1.14, -0.53, -0.512, dk); });
    k.fine(1.5, function () {
      k.box(3.10, 3.18, 2.75, 3.20, -0.52, -0.44, dk); k.box(3.02, 3.26, 2.93, 3.01, -0.44, -0.38, dk);
      k.sign({ u: 0.62, y: 4.60, w: 0.95, h: 0.24, o: -0.508, thick: 0, back: "#c4a233", color: "#1d1d1c", res: 36, draw: function (c, w, h, F) { c.fillStyle = "#c4a233"; c.fillRect(0, 0, w, h); put(c, "409-T3", w / 2, h * 0.52, h * 0.86, F.plain, "#1d1d1c", w * 0.9, 800); } });
      [[1.45, 3.62, 0.62, 0.46], [3.95, 3.55, 0.66, 0.46]].forEach(function (s) { k.sign({ u: s[0], y: s[1], w: s[2], h: s[3], o: -0.508, thick: 0, back: "#cfd0c8", color: "#c2612c", res: 36, draw: function (c, w, h) { c.fillStyle = "#d2d3cb"; c.fillRect(0, 0, w, h); c.fillStyle = "#bf6531"; c.fillRect(0, 0, w, h * 0.30); c.fillStyle = "#77797a"; for (var j = 0; j < 4; j++) c.fillRect(w * 0.1, h * (0.42 + j * 0.14), w * (0.5 + 0.1 * (j % 3)), 1); } }); });
    });
  });

  // A pale steel cabinet with an overhanging lid; a meter with its glass and two pipes on the front
  T.model("cabinet-pale", { w: 4, h: 4.95, d: 2.2 }, function (k) {
    var s = M.paint("#a9afab", { rough: 0.5, grime: 0.45, metal: 0.15 }), s2 = M.paint("#b7bdb8", { rough: 0.5, grime: 0.35, metal: 0.15 }), dk = M.paint("#6b7170", { rough: 0.6, grime: 0.3 }), pipe = M.metal("#9aa0a0", { rough: 0.5 }), box = M.paint("#8f9896", { rough: 0.55, grime: 0.3 });
    dim(k, -0.1, 4.1, -2.3, 0, "bed");
    k.box(-0.12, 4.12, 0, 0.22, -2.3, -0.02, concrete("#aaa69b"), { all: true, skip: "bottom" });
    k.box(0.05, 3.95, 0.22, 4.70, -2.12, -0.30, s, { all: true, skip: "top bottom" });
    k.extrude([[-0.20, 4.66], [-0.20, 4.80], [-1.21, 4.95], [-2.2, 4.80], [-2.2, 4.66]], "u", -0.04, 4.04, s2);
    k.fine(1.6, function () { k.box(0.12, 3.88, 0.86, 0.885, -0.31, -0.288, dk); k.box(2.02, 2.045, 0.885, 4.6, -0.31, -0.288, dk); k.box(1.80, 1.88, 2.35, 2.80, -0.30, -0.24, dk); k.sign({ u: 0.45, y: 3.95, w: 0.7, h: 0.32, o: -0.298, thick: 0, back: "#dadbd4", color: "#4d5152", res: 36, draw: function (c, w, h) { c.fillStyle = "#dadbd4"; c.fillRect(0, 0, w, h); c.fillStyle = "#5b5f60"; c.fillRect(w * 0.1, h * 0.25, w * 0.7, 2); c.fillRect(w * 0.1, h * 0.6, w * 0.5, 2); } }); });
    k.group(function () { k.box(2.60, 3.45, 2.75, 4.15, -0.30, 0.0, box, { all: true, skip: "back" }); k.rod([2.88, 0.2, -0.12], [2.88, 2.78, -0.12], 0.07, pipe, { n: 6 }); k.rod([3.22, 0.2, -0.12], [3.22, 2.78, -0.12], 0.05, pipe, { n: 5 }); });
    k.fine(1.2, function () { k.at({ at: [3.02, 3.48, 0], lean: 90 }, function () { k.lathe([[0.25, 0], [0.25, 0.13], [0.21, 0.19], [0, 0.21]], 0, 0, M.paint("#c5c8b9", { rough: 0.2, grime: 0.1 }), { n: 12 }); }); });
  });

  // The steel dumpster of the alleys, on casters: lower in front than behind, two lids, a sleeve on each side for the truck's fork
  function dumpster(k, col, dark, lid, tag) {
    var m = M.paint(col, { rough: 0.6, grime: 0.6 }), d = M.paint(dark, { rough: 0.65, grime: 0.6 }), l = M.paint(lid, { rough: 0.7, grime: 0.55 }), blk = black("#1f2122", 0.7), side = [[-0.38, 0.62], [-0.10, 3.32], [-3.70, 4.05], [-3.70, 0.62]];
    dim(k, 0.1, 5.9, -3.7, -0.1, "road", false, false, 0.95);
    k.fine(9, function () { k.extrude(side, "u", 0.18, 5.82, m, { open: [1] }); });
    k.extrude([[0.02, 3.24], [0.02, 3.38], [-3.72, 4.15], [-3.72, 4.02]], "u", 0.10, 5.90, d);
    [[0.14, 2.96], [3.04, 5.86]].forEach(function (u) { k.extrude([[0.10, 3.36], [0.10, 3.44], [-1.8, 3.88], [-3.70, 4.22], [-3.70, 4.14]], "u", u[0], u[1], l); });
    k.group(function () {
      [[0, 0.18, "right"], [5.82, 6, "left"]].forEach(function (u) { k.box(u[0], u[1], 2.36, 2.90, -3.1, -0.62, d, { all: true, skip: u[2] }); });
      [0.62, 1.6, 2.98, 4.36, 5.30].forEach(function (u, i) { if (i % 4 && i !== 2) return; k.face([u - 0.06, 0.66, -0.345], [u + 0.06, 0.66, -0.345], [u + 0.06, 3.2, -0.08], [u - 0.06, 3.2, -0.08], d); });
      [[0.7, -0.75], [5.3, -0.75], [0.7, -3.25], [5.3, -3.25]].forEach(function (p) { k.box(p[0] - 0.12, p[0] + 0.12, 0.36, 0.62, p[1] - 0.16, p[1] + 0.16, blk, { all: true, skip: "top bottom" }); k.at({ at: [p[0] - 0.09, 0.26, p[1]], roll: 90 }, function () { k.lathe([[0.26, 0], [0.26, 0.18]], 0, 0, blk, { n: 10 }); k.lathe([[0, 0], [0.26, 0]], 0, 0, blk, { n: 10 }); k.lathe([[0.26, 0.18], [0, 0.18]], 0, 0, blk, { n: 10 }); }); });
    });
    // a paper label, half worn off, and scrapes where the fork has been
    k.fine(1.8, function () { var f = 0.1037; function on(u, y, w, h, c, up) { var o0 = -0.38 + (y - 0.62) * f + 0.010 + (up || 0), o1 = -0.38 + (y + h - 0.62) * f + 0.010 + (up || 0); k.face([u, y, o0], [u + w, y, o0], [u + w, y + h, o1], [u, y + h, o1], c); } on(tag[0], 2.05, 0.95, 0.62, M.paint("#c9c6b8", { rough: 0.9, grime: 0.6 })); on(tag[0] + 0.08, 2.16, 0.5, 0.18, M.paint("#76786f", { rough: 0.9, grime: 0.5 }), 0.012); on(tag[1], 1.1, 0.8, 0.07, M.paint("#8b8781", { rough: 0.8, grime: 0.4 })); on(tag[1] + 0.3, 0.82, 1.1, 0.05, M.paint("#7a4a34", { rough: 0.95, grime: 0.6 })); });
  }
  T.model("dumpster-red", { w: 6, h: 4.22, d: 3.75 }, function (k) { dumpster(k, "#81393a", "#6d3131", "#3a3d40", [3.7, 0.8]); });
  T.model("dumpster-blue", { w: 6, h: 4.22, d: 3.75 }, function (k) { dumpster(k, "#385b7c", "#2f4e6d", "#4a7193", [1.1, 3.4]); });

  // ---------- boards
  // The white folding board on the walk before a restaurant
  T.model("board-sandwich", { w: 2, h: 3.05, d: 1.75 }, function (k) {
    var f = M.paint("#d9d8d2", { rough: 0.6, grime: 0.35 }), dk = M.paint("#5a5c5c", { rough: 0.7, grime: 0.3 }), r; dim(k, 0, 2, -1.75, 0, "walk", true);
    function side(s) {      // one leaf: s = 1 leans back from the front, -1 from behind
      var z = function (y) { return -0.875 + s * (0.875 - (y / 3.0) * 0.80); }, p = function (a, b) { return s > 0 ? [a, b, z(b) + 0.012] : [2 - a, b, z(b) - 0.012]; };
      k.extrude([[z(0.02), 0.02], [z(3.0), 3.0], [z(3.0) - s * 0.07, 3.0], [z(0.02) - s * 0.07, 0.02]], "u", 0, 0.12, f); k.extrude([[z(0.02), 0.02], [z(3.0), 3.0], [z(3.0) - s * 0.07, 3.0], [z(0.02) - s * 0.07, 0.02]], "u", 1.88, 2, f); k.extrude([[z(0.42), 0.42], [z(3.0), 3.0], [z(3.0) - s * 0.06, 3.0], [z(0.42) - s * 0.06, 0.42]], "u", 0.12, 1.88, f);
      return p;
    }
    var p = side(1), q = side(-1);
    k.fine(2.1, function () {
      k.sign({ u: 0.16, y: 0.52, w: 1.68, h: 2.34, o: 0, back: "#e2e0d8", color: "#3f4344", res: 30, plane: p, draw: function (c, w, h, F) {
        c.fillStyle = "#e2e0d8"; c.fillRect(0, 0, w, h); put(c, "LUNCH", w / 2, h * 0.13, h * 0.16, F.serif, "#7c2f2a", w * 0.8, 700); put(c, "BUFFET", w / 2, h * 0.28, h * 0.14, F.serif, "#7c2f2a", w * 0.8, 700); c.fillStyle = "#b98a4a"; c.fillRect(w * 0.14, h * 0.38, w * 0.72, h * 0.24); c.fillStyle = "#8a4a2c"; c.fillRect(w * 0.20, h * 0.43, w * 0.24, h * 0.14); c.fillStyle = "#6f7f45"; c.fillRect(w * 0.54, h * 0.43, w * 0.24, h * 0.14); put(c, "11 TO 2", w / 2, h * 0.72, h * 0.12, F.narrow, "#3f4344", w * 0.8, 700); put(c, "OPEN DAILY", w / 2, h * 0.87, h * 0.09, F.narrow, "#3f4344", w * 0.8, 700);
      } }); again(k, last(), q(0.16, 0.52), q(1.84, 0.52), q(1.84, 2.86), q(0.16, 2.86), { avg: "#b8b2a4" });
    });
    k.group(function () { k.rod([0.05, 1.0, -0.30], [0.05, 1.0, -1.45], 0.02, dk, { n: 4 }); k.rod([1.95, 1.0, -0.30], [1.95, 1.0, -1.45], 0.02, dk, { n: 4 }); });
  });

  // The blue board with posters against the library, on two square black legs that stand on a strip of concrete
  T.model("board-poster", { w: 3.6, h: 6.3, d: 0.9 }, function (k) {
    var leg = black("#26282a", 0.55); dim(k, 0, 3.6, -0.9, 0, "brick", true);
    k.box(0, 3.6, 0, 0.14, -0.9, 0, concrete("#b5b0a4"), { all: true, skip: "bottom" });
    k.fine(3.2, function () { [0.22, 3.10].forEach(function (u) { k.box(u, u + 0.28, 0.14, 6.3, -0.6, -0.32, leg, { all: true, skip: "bottom" }); }); });
    k.fine(1.4, function () { [0.36, 3.24].forEach(function (u) { k.box(u - 0.26, u + 0.26, 0.14, 0.2, -0.72, -0.2, leg, { all: true, skip: "bottom" }); }); });
    k.box(0.12, 3.48, 2.05, 6.0, -0.61, -0.31, M.paint("#2c4f78", { rough: 0.6 }), { all: true, skip: "front back" });
    k.sign({ u: 0.12, y: 2.05, w: 3.36, h: 3.95, o: -0.31, thick: 0, back: "#2f5f93", color: "#e6e4dc", res: 30, draw: function (c, w, h, F) {
      c.fillStyle = "#2f5f93"; c.fillRect(0, 0, w, h); c.fillStyle = "#27527f"; c.fillRect(0, 0, w, h * 0.17); put(c, "THIS WEEK", w / 2, h * 0.09, h * 0.10, F.plain, "#e6e4dc", w * 0.8, 800);
      [[0.07, 0.22, 0.40, 0.34, "#d9d3c2", "#a94b3b"], [0.53, 0.22, 0.40, 0.34, "#c9d2d4", "#3c6a5b"], [0.07, 0.61, 0.40, 0.33, "#d8c98f", "#4a4d58"], [0.53, 0.61, 0.40, 0.33, "#dad8d0", "#5a4a78"]].forEach(function (p, i) { c.fillStyle = p[4]; c.fillRect(w * p[0], h * p[1], w * p[2], h * p[3]); c.fillStyle = p[5]; c.fillRect(w * (p[0] + 0.03), h * (p[1] + 0.03), w * (p[2] - 0.06), h * 0.12); for (var j = 0; j < 4; j++) c.fillRect(w * (p[0] + 0.04), h * (p[1] + 0.185 + j * 0.032), w * (0.22 + 0.05 * ((i + j) % 3)), 1.5); });
    } }); again(k, last(), [3.48, 2.05, -0.61], [0.12, 2.05, -0.61], [0.12, 6.0, -0.61], [3.48, 6.0, -0.61], { avg: "#56708c" });
  });

  // ---------- posts
  // The flat dark light bollard of the beds and walks on Gilbert Street: a slab with a head to one side, lit under the head
  T.model("bollard-light", { w: 1.2, h: 3.05, d: 0.4 }, function (k) {
    var b = black("#26282a", 0.5); dim(k, -0.35, 0.35, -0.25, 0.25, "bed"); k.plot = [-9, 11, -10, 10];
    k.fine(1.8, function () { k.box(-0.31, 0.31, 0, 2.84, -0.17, 0.17, b, { all: true, skip: "bottom" }); });
    k.fine(1.3, function () { k.box(-0.31, 0.78, 2.84, 3.05, -0.17, 0.17, b, { all: true, skip: "bottom" }); k.box(-0.36, 0.36, 0, 0.03, -0.22, 0.22, b, { all: true, skip: "bottom" }); });
    k.fine(1.15, function () { var m = M.light("#ffe6bd", 4); m.emit = null; k.face([0.33, 2.84, -0.15], [0.76, 2.84, -0.15], [0.76, 2.84, 0.15], [0.33, 2.84, 0.15], m); });
    k.light(0.56, 2.70, 0, "#ffdcab", 0.20, { r: 0.16, down: true }); k.halo(0.56, 2.76, 0, 0.55, "#ffe2b5", 0.20);
  });

  // The black round post of Iowa Avenue: a shallow cap, a pale band a third of the way up, a small box head toward the road, rust round its foot
  T.model("bollard-black", { w: 0.6, h: 3.5, d: 0.9 }, function (k) {
    var b = black("#232527", 0.5); dim(k, -0.4, 0.4, -0.4, 0.4, "walk", false, true);
    k.lathe([[0.50, 0], [0.50, 0.012], [0, 0.014]], 0, 0, M.paint("#7d5a43", { rough: 0.95, grime: 0.7 }), { n: 12 });
    k.fine(1.9, function () { k.lathe([[0.42, 0.012], [0.42, 0.05], [0.28, 0.07], [0.28, 0.98], [0.275, 0.985], [0.275, 3.26], [0.285, 3.28], [0.285, 3.36], [0.22, 3.45], [0, 3.5]], 0, 0, b, { n: 12 }); });
    k.fine(1.4, function () { k.lathe([[0.284, 0.985], [0.284, 1.035]], 0, 0, M.paint("#878a8a", { rough: 0.6, grime: 0.5 }), { n: 12 }); k.box(-0.19, 0.19, 2.72, 3.14, 0.2, 0.58, b, { all: true, skip: "back" }); k.box(-0.13, 0.13, 2.78, 3.08, 0.58, 0.592, M.paint("#4d5253", { rough: 0.25, grime: 0.2 })); });
  });

  // The weathered wooden pole of the alleys, with its insulators, a pipe up one side and the rags of old notices
  T.model("pole-wood", { w: 1.1, h: 35, d: 1.1 }, function (k) {
    var w = M.paint("#8d8174", { rough: 0.97, grime: 0.75 }), w2 = M.paint("#70645a", { rough: 0.97, grime: 0.7 }), zinc = M.metal("#8f9596", { rough: 0.65 }), glaze = M.paint("#b8b9b2", { rough: 0.35, grime: 0.3 }), paper = M.paint("#c9c7bd", { rough: 0.95, grime: 0.5 }), i, a, y;
    function r(y) { return 0.53 - y / 35 * 0.17; }
    dim(k, -0.55, 0.55, -0.55, 0.55, "road", false, true);
    k.fine(4.5, function () { k.lathe([[r(0), 0], [r(4), 4], [r(12), 12], [r(35), 35], [0.3, 35.03], [0, 35.05]], 0, 0, w, { n: 11 }); });
    k.fine(2.4, function () {
      for (i = 0; i < 9; i++) { a = i * 137.5; y = 0.6 + i * 3.4; k.at({ turn: a }, function () { k.face([-0.022, y, r(y) + 0.004], [0.026, y, r(y) + 0.004], [0.012, y + 5.2, r(y + 5.2) + 0.004], [-0.012, y + 5.2, r(y + 5.2) + 0.004], w2); }); }
      [[8, 5.0, 0.42, 0.55], [40, 4.1, 0.30, 0.36], [-22, 6.0, 0.34, 0.42], [62, 5.6, 0.26, 0.5], [18, 6.5, 0.22, 0.28], [-50, 4.6, 0.24, 0.3], [-8, 7.0, 0.36, 0.7], [-34, 5.0, 0.2, 0.8], [26, 4.4, 0.16, 0.5], [2, 3.5, 0.3, 0.2]].forEach(function (p) { k.at({ turn: p[0] }, function () { var q = r(p[1]) + 0.012; k.face([-p[2] / 2, p[1], q], [p[2] / 2, p[1] + 0.03, q], [p[2] / 2 - 0.03, p[1] + p[3], q], [-p[2] / 2, p[1] + p[3] - 0.04, q], paper); }); });
    });
    k.group(function () {
      // the pipe, with its straps and hood
      k.rod([-0.55, 0, -0.22], [-0.44, 26.4, -0.18], 0.10, zinc, { n: 6, long: 6.7 }); k.tube([[-0.44, 26.3, -0.18], [-0.46, 26.75, -0.10], [-0.52, 26.85, 0.16], [-0.55, 26.6, 0.34]], 0.13, zinc, { n: 6 });
      [3, 9, 15, 21, 25.6].forEach(function (y) { k.box(-0.62, -0.26, y, y + 0.1, -0.33, 0.02, zinc, { all: true }); });
      // the rack of spools for the low wires, and the pin on top for the high one
      k.box(0.36, 0.44, 25.6, 28.6, -0.06, 0.06, zinc, { all: true }); [25.8, 26.6, 27.4, 28.2].forEach(function (y) { k.box(0.42, 0.72, y - 0.03, y + 0.03, -0.05, 0.05, zinc, { all: true }); k.lathe([[0.06, y - 0.15], [0.15, y - 0.13], [0.15, y - 0.06], [0.08, y], [0.15, y + 0.06], [0.15, y + 0.13], [0.06, y + 0.15]], 0.62, 0, glaze, { n: 8 }); });
      k.box(-0.05, 0.05, 34.2, 35.5, 0.33, 0.40, zinc, { all: true }); k.lathe([[0.05, 35.5], [0.19, 35.54], [0.13, 35.68], [0.17, 35.74], [0.09, 35.92], [0, 35.98]], 0, 0.36, glaze, { n: 8 });
      // a gray box at head height
      k.box(-0.26, 0.26, 8.3, 9.6, 0.44, 0.82, zinc, { all: true });
    });
  });
})();
