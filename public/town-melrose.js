// Melrose Avenue beside the stadium on a football Saturday night: the row of rented houses, the food tents on their lawns,
// Stella, and the children's hospital that stands over all of it. Sizes and colors are taken from photographs.
// Nothing here carries the university's name, marks or slogans, and the hospital has no lettering at all.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---- small things used by several of the models, drawn with few faces because there are so many of them
  // apart(k): from here on every part has light samples of its own, so that none borrows from a neighbour; only things made of very many
  // small pieces (leaves, pickets, bulbs) still share, through many().
  function own(fn) { fn(this); }
  function apart(k) { k.many = k.group; k.group = own; }
  function many(k, fn) { if (k.many) k.many(fn); else k.group(fn); }
  // An iron or wooden fence of thin upright bars from a to b ([u, o] each), y: its foot, h: its height. way: which side of each bar shows, -1 the left, 1 the right.
  function fence(k, a, b, y, h, m, o) {
    o = o || {}; var L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (o.gap || 0.45))), r = o.r || 0.036, way = o.way || -1, every = Math.max(1, Math.round((o.post || 6.2) / (o.gap || 0.45))), one = { cell: 40 };
    many(k, function () { k.at({ at: [a[0], y, a[1]], turn: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 57.29578 }, function () {
      for (var i = 0; i <= n; i++) { var x = L * i / n, p = i % every === 0 || i === n, w = p ? 0.11 : r, t = p ? h + 0.12 : h; k.face([x - w, 0, w], [x + w, 0, w], [x + w, t, w], [x - w, t, w], m, one); if (way < 0) k.face([x - w, 0, -w], [x - w, 0, w], [x - w, t, w], [x - w, t, -w], m, one); else k.face([x + w, 0, w], [x + w, 0, -w], [x + w, t, -w], [x + w, t, w], m, one); }
      (o.rails || [0.35, h - 0.5, h - 0.08]).forEach(function (v) { for (var j = 0, c = Math.ceil(L / 9); j < c; j++) k.box(L * j / c, L * (j + 1) / c, v - 0.045, v + 0.045, -0.05, 0.06, m, { skip: "left right", cell: 40 }); });
    }); });
  }
  function gem(k, u, y, o, r, m) { var t = [u, y + r * 1.1, o], b = [u, y - r * 1.32, o], c = [[u - r, y, o], [u, y, o + r * 1.22], [u + r, y, o], [u, y, o - r * 1.22]], e = { cell: 40 }; for (var i = 0; i < 4; i++) { var p = c[i], q = c[(i + 1) % 4]; k.face(p, q, t, t, m, e); if (i < 2) k.face(q, p, b, b, m, e); } }
  // A line of small bulbs from a to b ([u, y, o]), sagging. lamps: how many of them light the ground.
  function bulbs(k, a, b, o) {
    o = o || {}; var L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(L / (o.gap || 1.7))), sag = o.sag === undefined ? 0.8 : o.sag, m = M.light(o.color || "#ffc67a", o.power || 5), w = M.paint("#0c0c0d"), p = [], i, q, c = { cell: 40 };
    for (i = 0; i <= n; i++) { q = i / n; p.push([k.lerp(a[0], b[0], q), k.lerp(a[1], b[1], q) - sag * 4 * q * (1 - q), k.lerp(a[2], b[2], q)]); }
    k.fine(8, function () { many(k, function () { for (i = 0; i < n; i++) { q = p[i]; var e = p[i + 1]; k.face([q[0], q[1] - 0.03, q[2]], [e[0], e[1] - 0.03, e[2]], [e[0], e[1] + 0.03, e[2]], [q[0], q[1] + 0.03, q[2]], w, c); if (i) gem(k, q[0], q[1] - 0.17, q[2], 0.13, m); } }); });
    for (i = 1; i <= (o.lamps === undefined ? 2 : o.lamps); i++) { q = p[Math.round(n * i / ((o.lamps || 2) + 1))]; k.light(q[0], q[1] - 0.3, q[2], o.color || "#ffc67a", o.cast || 0.10, { r: 0.6 }); }
  }
  // A plump upright column of arborvitae: flat green sprays, each standing on its base and leaning out a little, laid over one another
  // like feathers round a dark heart. blunt: 2.8 for a rounded top, about 1.2 for a point.
  function column(k, u, o, y, h, r, q) {
    q = q || {}; var ms = (q.color || ["#3c5230", "#4a6239", "#2f4226", "#445a2c"]).map(function (c) { return M.leaf(c, { kind: "needle", sway: 0.03, vary: 0.45 }); }), blunt = q.blunt || 2.8, S = q.size || 1, t = 0, row = 0;
    function R(t) { return r * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, t), blunt)), blunt > 2 ? 0.62 : 0.9) * (0.80 + 0.20 * Math.min(1, t * 6)); }
    many(k, function () {
      k.lathe([0.01, 0.12, 0.3, 0.5, 0.68, 0.8, 0.9, 0.96].map(function (t) { return [Math.max(0.03, R(t) * 0.80 - 0.1), y + h * t]; }), u, o, M.paint("#1b2614", { grime: 0 }), { n: 9 });
      while (t < 0.975) {
        var L = k.lerp(2.9, 1.7, t) * S, n = Math.max(4, Math.round(6.283 * R(t) / (1.02 * S))), j;
        for (j = 0; j < n; j++) {
          var a = (j + 0.8 * k.rnd()) / n * 6.283 + row * 2.4, t0 = Math.max(0, t + k.between(-0.5, 0.5) * L / h * 0.5), t1 = t0 + L * k.between(0.8, 1.15) / h, b = R(t0) * 0.80, e = Math.max(0.04 * r, R(t1) * k.between(0.93, 1.07)) + 0.06, da = k.between(-0.22, 0.22) * L / Math.max(0.8, R(t0)) * 0.5, w = L * k.between(0.30, 0.40), rl = k.between(-0.5, 0.5);
          var s0 = Math.sin(a), c0 = Math.cos(a), s1 = Math.sin(a + da), c1 = Math.cos(a + da), y0 = y + h * t0, y1 = y + h * Math.min(t1, 1.02), m = ms[Math.floor(k.rnd() * ms.length)], nn = [s0 * 0.92, 0.36, c0 * 0.92], gx = c0 * w, gz = -s0 * w, ox = s0 * rl * w * 0.6, oz = c0 * rl * w * 0.6;
          var A = [[u + s0 * b - gx - ox, y0, o + c0 * b - gz - oz], [u + s0 * b + gx + ox, y0, o + c0 * b + gz + oz], [u + s1 * e + gx + ox, y1, o + c1 * e + gz + oz], [u + s1 * e - gx - ox, y1, o + c1 * e - gz - oz]].map(function (p, i) { return k.vert(p, nn, m, [[0, 0], [1, 0], [1, 1], [0, 1]][i]); }); k.tri(A[0], A[1], A[2]); k.tri(A[0], A[2], A[3]);
        }
        t += L * 0.36 / h; row++;
      }
    });
  }
  // A clipped bush: a lumpy rounded body with a fine leafy grain, and loose sprays along it that break the outline.
  // r: half its width, t: half its height. kind: what the loose sprays look like. mix: the sprays' own colors, three times as many of them.
  var WAYS = [[0, 1, 0], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 0.7, 0.71], [-0.7, 0, 0.71], [0.7, 0, 0.71], [-0.57, 0.57, 0.59], [0.57, 0.57, 0.59]];      // the few ways a loose spray may face, so that sprays share their light
  function shrub(k, u, o, y, r, t, color, kind, mix) {
    var c = k.hex(color || "#3e5124"), sq = function (f) { return "#" + c.map(function (v) { return ("0" + Math.round(255 * Math.min(1, Math.pow(v * f, 1 / 2.2))).toString(16)).slice(-2); }).join(""); }, body = M.grass(sq(0.86)), ms = (mix || [0.92, 1.12, 1.35].map(sq)).map(function (f) { return M.leaf(f, { kind: kind || "needle", sway: 0.04, vary: 0.4 }); });
    var cy = y + t * 0.85, n = r < 1.7 ? 8 : Math.min(14, Math.round(6 + r * 3)), rows = [], i, j, f0 = 6 * k.rnd(), f1 = 6 * k.rnd();
    function bump(a, v) { return 1 + 0.045 * Math.sin(a * 3 + f0 + v * 4) + 0.04 * Math.sin(a * 5 - v * 7 + f1); }
    function at(a, v, f) { var h = Math.pow(1 - Math.pow(Math.abs(v), 2.5), 0.45), b = bump(a, v) * f; return [u + h * Math.sin(a) * r * b, cy + v * t * (v > 0 ? b : 1), o + h * Math.cos(a) * r * b]; }
    (r < 1.7 ? [-0.85, -0.1, 0.5, 0.88, 1] : [-0.85, -0.4, 0.05, 0.45, 0.78, 0.95, 1]).forEach(function (v) { var w = []; for (j = 0; j < n; j++) w.push(at(j / n * 6.283185, v, 0.97)); rows.push(w); });
    if (r < 2) many(k, function () { k.loft(rows, body); }); else k.loft(rows, body);
    many(k, function () {
      var N = Math.round((12 + 15 * r * (r + t) / 2) * (mix ? 3 : 1)), z = k.clamp(0.16 + r * 0.05, 0.2, 0.32);
      for (i = 0; i < N; i++) {
        var v = 1 - (i + 0.5) / N * 1.6, a = i * 2.39996 + k.rnd(), d = [Math.sin(a) * Math.sqrt(1 - v * v), v, Math.cos(a) * Math.sqrt(1 - v * v)], P = at(a, v, 1.0), s = z * k.between(0.75, 1.3), g = 6.283 * k.rnd(), m = ms[Math.floor(k.rnd() * ms.length)]; if (d[2] < -0.5 && v < 0.5) continue;
        var q = Math.hypot(d[0], d[2]) || 1e-4, nn = WAYS[0], e1 = [d[2] / q, 0, -d[0] / q], e2 = [-d[1] * d[0] / q, q, -d[1] * d[2] / q], c0 = Math.cos(g), b0 = Math.sin(g), l1 = k.between(-0.6, 0.6), l2 = k.between(0.2, 1.1);
        var ax = [0, 1, 2].map(function (w) { return (e1[w] * c0 + e2[w] * b0 + d[w] * l1) * s * 0.8; }), ay = [0, 1, 2].map(function (w) { return (e2[w] * c0 - e1[w] * b0 + d[w] * l2) * s; });
        WAYS.forEach(function (w) { if (w[0] * d[0] + w[1] * d[1] + w[2] * d[2] > nn[0] * d[0] + nn[1] * d[1] + nn[2] * d[2]) nn = w; });
        var A = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (w) { return k.vert([P[0] + ax[0] * w[0] + ay[0] * w[1], P[1] + ax[1] * w[0] + ay[1] * w[1], P[2] + ax[2] * w[0] + ay[2] * w[1]], nn, m, [(w[0] + 1) / 2, (w[1] + 1) / 2]); }); k.tri(A[0], A[1], A[2]); k.tri(A[0], A[2], A[3]);
      }
    });
  }
  // A plain chair and a round table, enough of each to read as one across the street.
  function chair(k, u, o, turn, m, y) {
    many(k, function () { k.at({ at: [u, y || 0, o], turn: turn }, function () { var c = { cell: 40 }, e = { cell: 40, all: true, skip: "bottom" }; k.box(-0.72, 0.72, 1.42, 1.52, -0.7, 0.7, m, e); [-0.68, 0.68].forEach(function (x) { k.box(x - 0.045, x + 0.045, 0, 2.95, -0.7, -0.61, m, { cell: 40, all: true, skip: "bottom top" }); k.face([x - 0.045, 0, 0.66], [x + 0.045, 0, 0.66], [x + 0.045, 1.42, 0.66], [x - 0.045, 1.42, 0.66], m, c); k.face([x + 0.045, 0, 0.58], [x - 0.045, 0, 0.58], [x - 0.045, 1.42, 0.58], [x + 0.045, 1.42, 0.58], m, c); }); [2.0, 2.45, 2.85].forEach(function (v) { k.face([-0.66, v - 0.09, -0.61], [0.66, v - 0.09, -0.61], [0.66, v + 0.09, -0.61], [-0.66, v + 0.09, -0.61], m, c); k.face([0.66, v - 0.09, -0.69], [-0.66, v - 0.09, -0.69], [-0.66, v + 0.09, -0.69], [0.66, v + 0.09, -0.69], m, c); }); }); });
  }
  function table(k, u, o, y, n, m, people) {
    var s = k.rnd() * 6, i; many(k, function () { k.lathe([[0.6, y], [0.1, y + 0.12], [0.08, y + 2.35]], u, o, m, { n: 5 }); k.lathe([[1.2, y + 2.38], [1.25, y + 2.48], [0.01, y + 2.5]], u, o, m, { n: 9 }); });
    for (i = 0; i < n; i++) { var a = s + i / n * 6.2832, x = u + Math.sin(a) * 2.0, z = o + Math.cos(a) * 2.0; chair(k, x, z, a * 57.2958 + 180, m, y); if (k.rnd() < people) k.spot("person", x, z, { y: y, turn: a * 57.2958 + 180, pose: "sit" }); }
  }

  // ---- the things people bring to the street on a game day
  // A ten-foot pop-up canopy about the present origin. The cloth is drawn facing in, so the lamp hung inside shows through it as it does at night.
  // {top, val: cloths, legs, eave, lamp: power, color}
  function popup(k, q) {
    var S = 5, e = q.eave || 7.1, pk = e + 3.7, leg = q.legs || M.metal("#d3d5d6", { rough: 0.35 }), one = { cell: 40 }, i;
    function R(side, x, z) { return side === 0 ? [x, z] : side === 1 ? [z, -x] : side === 2 ? [-x, -z] : [-z, x]; }
    k.group(function () {
      for (i = 0; i < 4; i++) {
        var rows = [0, 0.3, 0.62, 0.9, 1].map(function (t) { return [-1, -0.5, 0, 0.5, 1].map(function (s) { var r = Math.max(0.12, S * (1 - t)), p = R(i, s * r, r); return [p[0], e + 0.85 + (pk - e - 0.85) * Math.pow(t, 1.15) - 0.24 * (1 - s * s) * Math.sin(Math.PI * Math.min(1, t * 1.05)), p[1]]; }); });
        k.loft(rows, i % 2 ? q.top2 || q.top : q.top, { closed: false, flip: true }); var f = -S, w; k.loft([-0.12, 0.86].map(function (y) { var g = []; for (w = 0; w <= 10; w++) { var x = -S + w, p = R(i, x, S + 0.03 + (y < 0 ? 0.09 * Math.sin(w * 2.2 + i) : 0)); g.push([p[0], e + y, p[1]]); } return g; }), i % 2 ? q.val2 || q.val : q.val, { closed: false, flip: true });
        [[-1, 0], [0, 1]].forEach(function (h) { [[0, 1], [1, 0]].forEach(function (v) { var a = R(i, h[0] * S * 0.97, S - 0.2), b = R(i, h[1] * S * 0.97, S - 0.2), y0 = e - 0.25 + v[0] * 0.85, y1 = e - 0.25 + v[1] * 0.85; k.face([a[0], y0, a[1]], [b[0], y1, b[1]], [b[0], y1 + 0.09, b[1]], [a[0], y0 + 0.09, a[1]], leg, one); }); });
        var c = R(i, S - 0.16, S - 0.16); k.box(c[0] - 0.07, c[0] + 0.07, 0, e + 0.8, c[1] - 0.07, c[1] + 0.07, leg, { all: true, skip: "top bottom", cell: 40 }); k.box(c[0] - 0.42, c[0] + 0.42, 0, 0.42, c[1] - 0.42, c[1] + 0.42, q.weight || M.cloth("#17181a"), { all: true, skip: "bottom", cell: 40 });
        var d = R(i, S * 0.55, S * 0.55); k.face([c[0], e + 0.1, c[1]], [0.12, e + 1.7, 0], [0.12, e + 1.8, 0], [c[0], e + 0.2, c[1]], leg, one);
      }
      if (q.lamp) { k.box(-0.3, 0.3, e + 1.45, e + 1.75, -0.22, 0.22, M.paint("#1b1c1d"), { all: true, cell: 40 }); k.face([-0.26, e + 1.43, -0.18], [0.26, e + 1.43, -0.18], [0.26, e + 1.43, 0.18], [-0.26, e + 1.43, 0.18], M.light(q.color || "#fff3dc", 8), one); }
    });
    if (q.lamp) k.light(0, e + 1.2, 0, q.color || "#fff0d6", q.lamp, { r: 0.8 });
  }
  // A folding table under a cloth that hangs to the ground in folds.
  function drape(k, u0, u1, o0, o1, y, m) {
    k.group(function () {
      function side(a, b) { var L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 1.1)), nx = (b[1] - a[1]) / L, no = -(b[0] - a[0]) / L, g = [], h = [], i; for (i = 0; i <= n; i++) { var x = k.lerp(a[0], b[0], i / n), z = k.lerp(a[1], b[1], i / n), w = i && i < n ? (i % 2 ? 0.12 : -0.03) : 0; g.push([x - nx * w, 0.04, z - no * w]); h.push([x, y, z]); } k.loft([g, h], m, { closed: false }); }
      side([u0, o1], [u1, o1]); side([u0, o0], [u0, o1]); side([u1, o1], [u1, o0]); k.face([u0, y, o1], [u1, y, o1], [u1, y, o0], [u0, y, o0], m, { cell: 9 });
    });
  }
  function pile(k, u, o, y, n, m) { var a = k.between(-0.07, 0.07); k.box(u - 0.46 + a, u + 0.46 + a, y, y + 0.13 * n, o - 0.36, o + 0.36, m, { cell: 40 }); }
  function cap(k, u, y, o, turn, lean, m) { k.at({ at: [u, y, o], turn: turn, lean: lean }, function () { k.lathe([[0.30, 0], [0.26, 0.20], [0.03, 0.35]], 0, 0, m, { n: 5 }); k.face([-0.22, 0.03, 0.2], [0.22, 0.03, 0.2], [0.15, -0.03, 0.62], [-0.15, -0.03, 0.62], m, { cell: 40 }); }); }
  function shirt(k, u, y, o, turn, m) { k.at({ at: [u, y, o], turn: turn }, function () { var c = { cell: 40 }; k.face([-0.72, -2.0, 0.02], [0.72, -2.0, 0.06], [0.70, -0.1, 0.02], [-0.70, -0.1, 0.02], m, c); k.face([-1.18, -0.72, 0.02], [-0.85, -0.92, 0.02], [-0.55, -0.35, 0.02], [-0.68, -0.08, 0.02], m, c); k.face([0.85, -0.92, 0.02], [1.18, -0.72, 0.02], [0.68, -0.08, 0.02], [0.55, -0.35, 0.02], m, c); k.face([-0.68, -0.12, 0.02], [0.68, -0.12, 0.02], [0.28, 0.1, 0.02], [-0.28, 0.1, 0.02], m, c); }); }
  function cooler(k, u, o, turn, c, y) { k.group(function () { k.at({ at: [u, y || 0, o], turn: turn }, function () { var e = { all: true, skip: "bottom", cell: 40 }, m = M.paint(c, { rough: 0.35, grime: 0.15 }), w = M.paint("#e8e8e4", { rough: 0.35, grime: 0.15 }); k.box(-1.15, 1.15, 0.05, 1.05, -0.62, 0.62, m, { all: true, skip: "bottom top", cell: 40 }); k.box(-1.2, 1.2, 1.05, 1.32, -0.67, 0.67, w, e); k.box(-1.32, -1.15, 0.72, 0.85, -0.3, 0.3, w, e); k.box(1.15, 1.32, 0.72, 0.85, -0.3, 0.3, w, e); }); }); }
  // A long steel grill over charcoal, with food on it and smoke going up. s: length in feet.
  function grill(k, s, power) {
    var st = M.metal("#54575a", { rough: 0.45 }), blk = M.paint("#1a1a1b", { rough: 0.6 }), e = { all: true, cell: 40 }, i; k.group(function () {
      k.extrude([[-1.0, 3.0], [-0.92, 2.45], [-0.55, 2.08], [0, 1.95], [0.55, 2.08], [0.92, 2.45], [1.0, 3.0]], "u", -s / 2, s / 2, st, { open: [6], cell: 40 }); [-1, 1].forEach(function (v) { k.face([v * s / 2, 3.0, 1.0 * v], [v * s / 2, 3.0, -1.0 * v], [v * s / 2, 2.0, -0.45 * v], [v * s / 2, 2.0, 0.45 * v], st, { cell: 40 }); [-0.75, 0.75].forEach(function (z) { k.box(v * (s / 2 - 0.35) - 0.06, v * (s / 2 - 0.35) + 0.06, 0, 2.3, z - 0.06, z + 0.06, blk, { all: true, skip: "top bottom", cell: 40 }); }); k.box(v > 0 ? s / 2 : -s / 2 - 1.1, v > 0 ? s / 2 + 1.1 : -s / 2, 2.86, 2.95, -0.8, 0.8, M.boards("#7a5434", { h: 0.4 }), e); });
      k.box(-s / 2 + 0.4, s / 2 - 0.4, 0.55, 0.62, -0.8, 0.8, blk, e); k.face([-s / 2, 2.62, 0.93], [s / 2, 2.62, 0.93], [s / 2, 2.62, -0.93], [-s / 2, 2.62, -0.93], M.light("#ff4a12", 0.9), { cell: 40 }); for (i = 0; i <= Math.round(s / 0.42); i++) k.face([-s / 2 + i * 0.42 - 0.03, 2.97, 0.98], [-s / 2 + i * 0.42 + 0.03, 2.97, 0.98], [-s / 2 + i * 0.42 + 0.03, 2.97, -0.98], [-s / 2 + i * 0.42 - 0.03, 2.97, -0.98], blk, { cell: 40 });
      for (i = 0; i < s * 2.6; i++) { var u = -s / 2 + 0.4 + k.rnd() * (s - 0.8), z = k.between(-0.7, 0.7); if (k.rnd() < 0.5) k.box(u - 0.26, u + 0.26, 2.99, 3.10, z - 0.055, z + 0.055, M.paint(k.pick(["#6e3018", "#8a4322", "#54230f"]), { rough: 0.4 }), { all: true, skip: "bottom", cell: 40 }); else k.lathe([[0.19, 2.99], [0.18, 3.08], [0.01, 3.1]], u, z, M.paint(k.pick(["#4a2413", "#3a1c10"]), { rough: 0.5 }), { n: 6 }); }
    });
    k.light(0, 3.25, 0, "#ff6a24", power || 0.05, { r: 0.8 }); k.halo(0, 2.9, 0.3, 2.6, "#ff5a1c", 0.10); k.smoke(-s * 0.2, 3.3, 0, 1.6); k.smoke(s * 0.25, 3.3, 0, 1.2);
  }

  // ---- the rented houses: every one stands on its own lawn, a few feet above the walk
  // A lawn with a bank down to the walk, steps cut through the bank and a path to the house. {w, y: its height, bank: how far the bank runs back, back: how deep the lawn is,
  // side: width of the slopes at the two ends, steps: [u0, u1], path: [[u, o] ...] corners to follow, wide: of the path}
  function lot(k, q) {
    var g = q.grass || M.grass("#3d5026", { leaves: 0.2 }), c = M.pave("#99948a", { size: 4 }), stone = M.paint("#a29c90", { rough: 0.9, grime: 0.5 }), b = q.bank || 5, s = q.side === undefined ? 3 : q.side, y = q.y, W = q.w, a = q.steps ? q.steps[0] : 0, z = q.steps ? q.steps[1] : 0, n = Math.max(2, Math.round(y / 0.52)), i, m = b * 0.45;
    function slope(u0, u1, t0, t1) { k.face([u0, 0.06, 0], [u1, 0.06, 0], [u1 + (t1 - u1) * 0.55, y * 0.66, -m], [u0 + (t0 - u0) * 0.55, y * 0.66, -m], g, { cell: 4 }); k.face([u0 + (t0 - u0) * 0.55, y * 0.66, -m], [u1 + (t1 - u1) * 0.55, y * 0.66, -m], [t1, y, -b], [t0, y, -b], g, { cell: 4 }); }
    k.group(function () {   // (in a group, so that it cannot share a light sample with the small things standing on it)
    if (q.steps) { slope(0, a - 0.4, s, a - 0.4); slope(z + 0.4, W, z + 0.4, W - s); } else slope(0, W, s, W - s); if (s) { var v = s * 0.55, x = y * 0.66; k.face([0, 0.06, -m], [0, 0.06, 0], [v, x, -m], [v, x, -m], g); k.face([0, 0.06, -b], [0, 0.06, -m], [v, x, -m], [s, y, -b], g); k.face([0, 0.06, -q.back], [0, 0.06, -b], [s, y, -b], [s, y, -q.back], g, { cell: 7 }); k.face([W, 0.06, 0], [W, 0.06, -m], [W - v, x, -m], [W - v, x, -m], g); k.face([W, 0.06, -m], [W, 0.06, -b], [W - s, y, -b], [W - v, x, -m], g); k.face([W, 0.06, -b], [W, 0.06, -q.back], [W - s, y, -q.back], [W - s, y, -b], g, { cell: 14 }); }
    k.face([s, y, -b], [W - s, y, -b], [W - s, y, -q.back], [s, y, -q.back], g, { cell: 4.4 });
    });
    if (q.steps) k.group(function () { for (i = 0; i < n; i++) k.box(a, z, 0, y * (i + 1) / n, -b, -b * i / n - 0.05, stone, { skip: "left right", cell: 40 }); [[a - 0.5, a], [z, z + 0.5]].forEach(function (e) { k.extrude([[0.12, 0], [0.12, 0.5], [-b * 0.55, y + 0.2], [-b - 0.3, y + 0.2], [-b - 0.3, 0]], "u", e[0], e[1], stone, { cell: 40 }); }); });
    (function () { var P = q.path || [], n = P.length, w = (q.wide || z - a) / 2, L = [], R = [], h = y + 0.05, e, f; for (i = 0; i < n; i++) { e = i ? [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]] : [P[1][0] - P[0][0], P[1][1] - P[0][1]]; f = i < n - 1 ? [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]] : e; var l1 = Math.hypot(e[0], e[1]), l2 = Math.hypot(f[0], f[1]), nx = -e[1] / l1 - f[1] / l2, nz = e[0] / l1 + f[0] / l2, l = Math.hypot(nx, nz), g = w * 2 / l; L.push([P[i][0] - nx / l * g, h, P[i][1] - nz / l * g]); R.push([P[i][0] + nx / l * g, h, P[i][1] + nz / l * g]); } for (i = 1; i < n; i++) k.face(L[i - 1], R[i - 1], R[i], L[i], c, { cell: 4 }); })();
  }
  // n joined windows from u on, each w wide, with a slim post between; give the list to a wall, then put the boards round them.
  function row(u, y, n, w, h, more) { var o = []; for (var i = 0; i < n; i++) { var q = { u: u + i * (w + 0.34), y: y, w: w, h: h, sill: false, deep: 0.2, fw: 0.16 }; for (var a in more) q[a] = more[a]; o.push(q); } return o; }
  function boards(k, u, y, n, w, h, m, o, cap) { var L = n * w + (n - 1) * 0.34, z = (o || 0), i, e = { cell: 40, skip: "bottom" }, t = 0.42; k.group(function () { k.box(u - t, u, y - 0.12, y + h + 0.1, z, z + 0.12, m, e); k.box(u + L, u + L + t, y - 0.12, y + h + 0.1, z, z + 0.12, m, e); for (i = 1; i < n; i++) k.box(u + i * (w + 0.34) - 0.34, u + i * (w + 0.34), y, y + h, z - 0.05, z + 0.1, m, e); k.box(u - t - 0.12, u + L + t + 0.12, y - 0.36, y - 0.1, z, z + 0.3, m, { cell: 40 }); k.box(u - t - (cap ? 0.14 : 0), u + L + t + (cap ? 0.14 : 0), y + h, y + h + 0.5, z, z + (cap ? 0.24 : 0.14), m, { cell: 40 }); }); }
  // An air conditioner sitting in a window, and a drain pipe down a corner.
  function cooling(k, u, y, o) { var m = M.metal("#b9b7ae", { rough: 0.5 }), d = M.metal("#55575a", { rib: 0.16, across: true }); k.group(function () { k.box(u - 1.05, u + 1.05, y, y + 1.3, o - 0.2, o + 1.35, m, { cell: 40 }); k.face([u - 0.92, y + 0.12, o + 1.37], [u + 0.92, y + 0.12, o + 1.37], [u + 0.92, y + 1.18, o + 1.37], [u - 0.92, y + 1.18, o + 1.37], d, { cell: 40 }); [-0.8, 0.8].forEach(function (x) { k.face([u + x - 0.05, y - 1.2, o + 0.02], [u + x + 0.05, y - 1.2, o + 0.02], [u + x + 0.05, y, o + 1.2], [u + x - 0.05, y, o + 1.2], d, { cell: 40 }); }); }); }
  function spout(k, u, o, y0, y1, m) { k.group(function () { k.box(u - 0.13, u + 0.13, y0, y1, o, o + 0.24, m, { skip: "top bottom", cell: 12 }); k.box(u - 0.13, u + 0.13, y0, y0 + 0.25, o, o + 1.0, m, { cell: 40 }); }); }
  // A bare porch bulb in a small holder.
  function porch(k, u, y, o, p, c) { k.group(function () { k.box(u - 0.2, u + 0.2, y + 0.1, y + 0.28, o - 0.2, o + 0.2, M.paint("#2a2a2a"), { all: true, cell: 40 }); gem(k, u, y - 0.06, o, 0.2, M.light(c || "#ffcf8a", 7)); }); k.light(u, y - 0.35, o, c || "#ffcf8a", p || 0.2, { r: 0.35 }); k.halo(u, y - 0.05, o + 0.2, 1.7, c || "#ffcf8a", 0.16); }
  // A wall with windows and the boards round them in one go. defs: [{u, y, n: how many side by side, w, h, lit, hue, blind, cols, rows, kind}]
  function dress(k, wall, defs, sash, trim, cap) {
    var ws = []; defs.forEach(function (d) { var q = { frame: sash, reveal: trim }, n = d.n || 1; for (var a in d) if (a !== "u" && a !== "y" && a !== "w" && a !== "h" && a !== "n") q[a] = d[a]; ws = ws.concat(row(d.u, d.y, n, d.w, d.h, q)); boards(k, d.u, d.y, n, d.w, d.h, trim, wall.o || 0, cap); });
    wall.windows = ws; k.wall(wall);
  }
  // A paved drive beside a lawn: up a ramp to the lawn's height, then level to the back.
  function drive(k, u0, u1, y, run, back, m) { m = m || M.pave("#8f8b80", { size: 9 }); k.face([u0, 0.05, 0], [u1, 0.05, 0], [u1, y, -run], [u0, y, -run], m, { cell: 5 }); k.face([u0, y, -run], [u1, y, -run], [u1, y, -back], [u0, y, -back], m, { cell: 7 }); }
  // The pointed end of a roof with windows in it. The windows sit in a block h high in the middle, the rest is filled round it.
  function peak(k, u0, u1, y, rise, h, m, defs, sash, trim) {
    var c = (u0 + u1) / 2, w = (u1 - u0) / 2 * (1 - h / rise); k.face([u0, y, 0], [c - w, y, 0], [c - w, y + h, 0], [c - w, y + h, 0], m, { cell: 6 }); k.face([c + w, y, 0], [u1, y, 0], [c + w, y + h, 0], [c + w, y + h, 0], m, { cell: 6 }); k.face([c - w, y + h, 0], [c + w, y + h, 0], [c, y + rise, 0], [c, y + rise, 0], m, { cell: 6 });
    dress(k, { u: [c - w, c + w], y: [y, y + h], m: m }, defs, sash, trim);
  }
  // A folding camp chair of cloth.
  function camp(k, u, o, turn, m, y) {
    var s = M.metal("#2b2c2e", { rough: 0.5 }), c = { cell: 40 }; k.group(function () { k.at({ at: [u, y || 0, o], turn: turn }, function () {
      k.face([-0.85, 1.42, 0.78], [0.85, 1.42, 0.78], [0.72, 1.22, -0.55], [-0.72, 1.22, -0.55], m, c); k.face([-0.72, 1.25, -0.5], [0.72, 1.25, -0.5], [0.86, 2.95, -0.98], [-0.86, 2.95, -0.98], m, c); k.face([0.72, 1.25, -0.56], [-0.72, 1.25, -0.56], [-0.86, 2.95, -1.04], [0.86, 2.95, -1.04], m, c); k.face([-0.85, 1.1, 0.8], [0.85, 1.1, 0.8], [0.85, 1.44, 0.8], [-0.85, 1.44, 0.8], m, c);
      [-1, 1].forEach(function (e) { k.box(e * 0.95 - 0.1, e * 0.95 + 0.1, 2.02, 2.08, -0.75, 0.82, m, { all: true, cell: 40 }); [[0.8, 0, -0.65, 1.3], [-0.7, 0, 0.78, 2.05], [-0.9, 1.2, -1.0, 3.0]].forEach(function (g) { k.face([e * 0.92 - 0.04, g[1], g[0]], [e * 0.92 + 0.04, g[1], g[0]], [e * 0.88 + 0.04, g[3], g[2]], [e * 0.88 - 0.04, g[3], g[2]], s, c); k.face([e * 0.92, g[1], g[0] + 0.05], [e * 0.92, g[1], g[0] - 0.05], [e * 0.88, g[3], g[2] - 0.05], [e * 0.88, g[3], g[2] + 0.05], s, c); }); }); k.face([-0.9, 0.05, 0.75], [-0.9, 0.12, 0.75], [0.9, 1.25, 0.75], [0.9, 1.18, 0.75], s, c); k.face([0.9, 0.05, 0.75], [0.9, 0.12, 0.75], [-0.9, 1.25, 0.75], [-0.9, 1.18, 0.75], s, c);
    }); });
  }
  // A cloth hanging from a staff that leans out of a wall. at: foot of the staff, len, lean: degrees from upright, turn; two cloths, upper and lower band.
  // A mat laid on the grass under a canopy: it catches the lamp's light. An edge band, and a runner of the same stuff a little askew.
  function mat(k, u0, u1, o0, o1, m, edge) {
    k.fine(1.7, function () { k.face([u0, 0.1, o1], [u1, 0.1, o1], [u1, 0.1, o0], [u0, 0.1, o0], m); }); k.group(function () { k.box(u0, u1, 0, 0.1, o0, o1, edge, { all: true, skip: "top bottom", cell: 40 }); [[u0, u1, o1 - 0.22, o1], [u0, u1, o0, o0 + 0.22]].forEach(function (b) { k.face([b[0], 0.112, b[3]], [b[1], 0.112, b[3]], [b[1], 0.112, b[2]], [b[0], 0.112, b[2]], edge, { cell: 3 }); }); });
  }
  // A sheet of cloth through a grid of points (rows from the bottom up, each from left to right as seen from its bright side), laid so that no seam falls on it.
  function sheet(k, rows, m) {
    var n = rows.length, w = rows[0].length, V = [], i, j; function d(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    for (i = 0; i < n; i++) for (j = 0; j < w; j++) { var a = d(rows[i][Math.min(w - 1, j + 1)], rows[i][Math.max(0, j - 1)]), b = d(rows[Math.min(n - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(c[0], c[1], c[2]) || 1; V.push(k.vert(rows[i][j], [c[0] / l, c[1] / l, c[2] / l], m, [-1.5 + 2.9 * j / (w - 1), i * 0.7])); }
    for (i = 0; i < n - 1; i++) for (j = 0; j < w - 1; j++) { var q = i * w + j; k.tri(V[q], V[q + 1], V[q + w + 1]); k.tri(V[q], V[q + w + 1], V[q + w]); }
  }
  function hung(k, at, len, lean, turn, m1, m2, drop) {
    k.group(function () { k.at({ at: at, turn: turn }, function () { var s = Math.sin(lean / 57.2958), c = Math.cos(lean / 57.2958), i, j, st = M.paint("#d8d4c8", { rough: 0.4 }), d = drop || 3; k.rod([0, 0, 0], [0, c * len, s * len], 0.05, st, { n: 4 }); k.ball([0, c * len + 0.06, s * len + 0.05], 0.11, M.metal("#c9a24a", { rough: 0.3 }), { n: 5 }); var rows = []; for (i = 0; i <= 4; i++) { var g = []; for (j = 0; j <= 5; j++) { var t = 0.36 + 0.62 * j / 5; g.push([0.03 + 0.22 * (i / 4) * Math.sin(j * 2.1 + 0.4), c * len * t - d * (1 - i / 4) * (0.96 + 0.04 * j / 5), s * len * t * (1 - 0.18 * (1 - i / 4))]); } rows.push(g); } sheet(k, rows.slice(2), m1); sheet(k, rows.slice(0, 3), m2); }); });
  }
  // A pitched roof with boards along its sloping edges. {u, o: [back, front], y: eave, rise, over, m, trim, thick, ridge: "u" along the street or "o" toward it, gable: wall of the pointed end, both: the far end too}
  function pitched(k, q) {
    if (q.ridge === "u") { k.at({ at: [q.u[0], 0, q.o[0]], turn: -90 }, function () { var c = {}; for (var a in q) c[a] = q[a]; c.ridge = "o"; c.u = [0, q.o[1] - q.o[0]]; c.o = [q.u[0] - q.u[1], 0]; pitched(k, c); }); return; }
    var u0 = q.u[0], u1 = q.u[1], c = (u0 + u1) / 2, v = q.over === undefined ? 0.8 : q.over, y = q.y, t = y + q.rise, l = y - q.rise * v / (c - u0), h = q.thick || 0.35, A = q.o[1] + v, B = q.o[0] - (q.both ? v : 0), w = { cell: q.cell || 9 }, tr = q.trim || q.m, d = q.rake === undefined ? 0.3 : q.rake, z = A + 0.03;
    k.face([u1 + v, l + h, A], [u1 + v, l + h, B], [c, t + h, B], [c, t + h, A], q.m, w); k.face([u0 - v, l + h, B], [u0 - v, l + h, A], [c, t + h, A], [c, t + h, B], q.m, w); k.face([u1 + v, l, B], [u1 + v, l, A], [c, t, A], [c, t, B], tr, w); k.face([u0 - v, l, A], [u0 - v, l, B], [c, t, B], [c, t, A], tr, w);
    k.face([u1 + v, l, A], [u1 + v, l, B], [u1 + v, l + h, B], [u1 + v, l + h, A], tr, w); k.face([u0 - v, l, B], [u0 - v, l, A], [u0 - v, l + h, A], [u0 - v, l + h, B], tr, w); k.face([c, t - d, z], [u1 + v, l - d, z], [u1 + v, l + h, z], [c, t + h, z], tr, w); k.face([u0 - v, l - d, z], [c, t - d, z], [c, t + h, z], [u0 - v, l + h, z], tr, w);
    function end(g) { k.face([u0, y, q.o[1]], [u1, y, q.o[1]], [c, t, q.o[1]], [c, t, q.o[1]], q.gable, { cell: g }); } if (q.gable) { if (q.glow) k.fine(q.glow, function () { end(q.glow); }); else end(5); } if (q.both) { z = B - 0.03; k.face([u1 + v, l - d, z], [c, t - d, z], [c, t + h, z], [u1 + v, l + h, z], tr, w); k.face([c, t - d, z], [u0 - v, l - d, z], [u0 - v, l + h, z], [c, t + h, z], tr, w); if (q.gable) k.face([u1, y, q.o[0]], [u0, y, q.o[0]], [c, t, q.o[0]], [c, t, q.o[0]], q.gable, { cell: 9 }); }
  }
  // A dormer with a pointed roof standing on a slope that rises "slope" feet a foot from the line o = f at height e. face: how far up the slope its front stands.
  function dormer(k, u0, u1, f, e, slope, face, h, rise, sid, roof, trim, sash, win) {
    var z = f - face, y0 = e + face * slope - 0.4, y1 = y0 + h, b = f - (y1 - e) / slope, c = f - (y1 + rise - e) / slope - 0.4; dress(k, { u: [u0, u1], y: [y0, y1], o: z, m: sid }, [win], sash, trim); k.face([u0, y0, z], [u0, y1, z], [u0, y1, b], [u0, y1, b], sid); k.face([u1, y0, z], [u1, y1, b], [u1, y1, z], [u1, y1, z], sid);
    pitched(k, { u: [u0, u1], o: [c, z], y: y1, rise: rise, over: 0.45, m: roof, gable: sid, ridge: "o", thick: 0.28, trim: trim });
  }
  // The old couch that lives on a porch.
  function couch(k, u, o, turn, c, y) { var m = M.cloth(c), e = { cell: 40, all: true, skip: "bottom" }; k.group(function () { k.at({ at: [u, y, o], turn: turn }, function () { k.box(-3.1, 3.1, 0.25, 1.05, -1.3, 1.2, m, e); [-1.5, 0, 1.5].forEach(function (x) { k.box(x - 0.72, x + 0.72, 1.05, 1.5, -0.7, 1.25, m, e); }); k.box(-3.1, 3.1, 1.05, 2.8, -1.4, -0.7, m, e); [-1, 1].forEach(function (s) { k.box(s > 0 ? 2.45 : -3.2, s > 0 ? 3.2 : -2.45, 0.25, 2.05, -1.35, 1.2, m, e); }); }); }); }
  // People for the far side of a lit window or a roof terrace: flat cut-outs in ordinary clothes, turned to the street. h: height; pose: 0 arms down, 1 one arm up, 2 both, 3 holding a cup.
  var FOLK;
  function figure(k, u, y, o, h, turn, pose, legs) {
    if (!FOLK) FOLK = { c: ["#2b2c30", "#c98f1c", "#1c1d21", "#8b8d91", "#c98f1c", "#5d2a28", "#24406e", "#d0ccc0", "#3d4a3a"].map(function (c) { return M.cloth(c); }), d: ["#22304a", "#2b2c30", "#4a4236", "#1b1d22"].map(function (c) { return M.cloth(c); }), s: ["#a87a5e", "#7d553f", "#c29274", "#5b3e30"].map(function (c) { return M.paint(c, { grime: 0 }); }), h: ["#241a14", "#4a3420", "#15120f", "#7a5c34", "#c98f1c"].map(function (c) { return M.paint(c, { grime: 0 }); }) };
    k.group(function () { k.at({ at: [u, y, o], turn: turn }, function () {
      var top = k.pick(FOLK.c), leg = k.pick(FOLK.d), sk = k.pick(FOLK.s), hr = k.pick(FOLK.h), lean = k.between(-0.03, 0.03), wd = h * k.between(0.94, 1.1), z = 0, hair = Math.floor(k.rnd() * 3), side = k.rnd() < 0.5 ? -1 : 1, short = k.rnd() < 0.4;
      function v(x, t, m) { return k.vert([x * wd + lean * t * h, t * h, z], [0, 0, 1], m); }
      function strip(rows, m) { var a = null; rows.forEach(function (r) { var l = v(r[0], r[2], m), e = v(r[1], r[2], m); if (a) { k.tri(a[0], a[1], e); k.tri(a[0], e, l); } a = [l, e]; }); }
      function arm(p, w) { for (var i = 0; i < p.length - 1; i++) { var dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w, m = i && short ? sk : top, f = i ? 0.8 : 1, g = i ? 0.5 : 0.8, a = v(p[i][0] - nx * f, p[i][1] - ny * f, m), b = v(p[i + 1][0] - nx * g, p[i + 1][1] - ny * g, m), c = v(p[i + 1][0] + nx * g, p[i + 1][1] + ny * g, m), d = v(p[i][0] + nx * f, p[i][1] + ny * f, m); k.tri(a, b, c); k.tri(a, c, d); } var e = p[p.length - 1], q = p[p.length - 2], s = e[1] > q[1] ? 1 : -1; strip(s > 0 ? [[e[0] - 0.014, e[0] + 0.014, e[1] - 0.01], [e[0] - 0.026, e[0] + 0.026, e[1] + 0.026], [e[0] - 0.016, e[0] + 0.018, e[1] + 0.056]] : [[e[0] - 0.018, e[0] + 0.016, e[1] - 0.05], [e[0] - 0.022, e[0] + 0.022, e[1] - 0.02], [e[0] - 0.014, e[0] + 0.014, e[1] + 0.008]], sk); }
      if (legs !== false) { strip([[-0.082, -0.022, 0], [-0.085, 0, 0.47]], leg); strip([[0.020, 0.080, 0], [0, 0.085, 0.47]], leg); }
      strip([[-0.092, 0.092, 0.44], [-0.080, 0.080, 0.60], [-0.105, 0.105, 0.735], [-0.118, 0.118, 0.795], [-0.050, 0.050, 0.845]], top); z = 0.02; strip([[-0.026, 0.026, 0.835], [-0.048, 0.048, 0.90], [-0.047, 0.047, 0.955], [-0.028, 0.028, 0.992]], sk); z = 0.04; strip(hair === 2 ? [[-0.054, 0.085, 0.945], [-0.054, 0.054, 0.965], [-0.030, 0.030, 1.004]] : [[-0.056, 0.056, 0.940], [-0.046, 0.046, 0.985], [-0.018, 0.018, 1.006]], hr); if (hair === 1) { z = -0.02; strip([[-0.066, 0.066, 0.80], [-0.066, 0.066, 0.93]], hr); } z = 0.05;
      [-1, 1].forEach(function (e) { if (pose === 2 || (pose === 1 && e === side)) arm([[e * 0.105, 0.775], [e * 0.205, 0.80 + 0.05 * k.rnd()], [e * k.between(0.15, 0.27), k.between(1.02, 1.12)]], 0.026); else if (pose === 3 && e === side) { arm([[e * 0.105, 0.775], [e * 0.155, 0.64], [e * 0.06, 0.70]], 0.026); strip([[e * 0.06 - 0.018, e * 0.06 + 0.018, 0.70], [e * 0.06 - 0.022, e * 0.06 + 0.022, 0.76]], FOLK.c[5]); } else arm([[e * 0.105, 0.785], [e * 0.142, 0.63], [e * 0.118, 0.47]], 0.027); });
    }); });
  }

  // The children's hospital: an oval drum of pale metal, three panels of windows between tall strips of colored glass, and under
  // a wide flat lid the clear glass top floor, where the families stand on game days and wave to the stands.
  T.model("childrens-hospital", { w: 312, h: 167, d: 184, cell: 8 }, function (k) {
    var A = 144, B = 80, CU = 156, CO = -92, S0 = [0], N = 1440, i, j, q, s; k.plot = [0, 312, 0, 28];
    // s: feet along the wall from the middle of the front, right is +. out: feet out from the wall.
    for (i = 1; i <= N; i++) { q = (i - 0.5) / N * 6.283185; S0.push(S0[i - 1] + Math.hypot(A * Math.cos(q), B * Math.sin(q)) * 6.283185 / N); }
    var ROUND = S0[N];
    function ang(s) { s = (s % ROUND + ROUND) % ROUND; var a = 0, b = N, c; while (b - a > 1) { c = (a + b) >> 1; if (S0[c] <= s) a = c; else b = c; } return (a + (s - S0[a]) / (S0[b] - S0[a])) / N * 6.283185; }
    function E(s, y, out) { var t = ang(s), nu = B * Math.sin(t), no = A * Math.cos(t), l = Math.hypot(nu, no); return [CU + A * Math.sin(t) + out * nu / l, y, CO + B * Math.cos(t) + out * no / l]; }
    function on(s, y, out, fn) { var t = ang(s); k.at({ at: E(s, y, out), turn: Math.atan2(B * Math.sin(t), A * Math.cos(t)) * 57.29578 }, fn); }
    // A skin along the wall from s0 to s1 in n pieces. prof: [[y, out], ...] from the bottom up and round the outside.
    function skin(s0, s1, n, prof, m) {
      for (var a = 0; a < prof.length - 1; a++) for (var b = 0; b < n; b++) {
        var p = prof[a], r = prof[a + 1], sa = k.lerp(s0, s1, b / n), sb = k.lerp(s0, s1, (b + 1) / n), va = p[0], vb = r[0] === p[0] ? p[0] + Math.abs(r[1] - p[1]) : r[0];
        k.face(E(sa, p[0], p[1]), E(sb, p[0], p[1]), E(sb, r[0], r[1]), E(sa, r[0], r[1]), m, { uv: [[sa, va], [sb, va], [sb, vb], [sa, vb]], cell: 40 });
      }
    }
    function flat(a, b, c, d, m) { k.face(a, b, c, d, m, { cell: 40 }); }
    // A smooth hoop right round the building: prof as above.
    var TS = []; for (i = 0; i < 41; i++) TS.push(-126 + i * 6.3); for (i = 1; i < 5; i++) TS.push(126 + i * 21.6);
    function hoop(prof, m) { k.loft(prof.map(function (p) { return TS.map(function (t) { t = t / 57.29578; var nu = B * Math.sin(t), no = A * Math.cos(t), l = Math.hypot(nu, no); return [CU + A * Math.sin(t) + p[1] * nu / l, p[0], CO + B * Math.cos(t) + p[1] * no / l]; }); }), m); }

    var panel = M.stone("#b4b3b0", { h: 4.7, long: 3.2, relief: 0.03 }), blank = M.stone("#adadab", { h: 4.7, long: 6, relief: 0.03 }), hoodM = M.metal("#c2bfb8", { rough: 0.38 }), trim = M.metal("#8f9192", { rough: 0.35 }), fin = M.paint("#bdbbb6", { rough: 0.45, grime: 0.1, metal: 0.2 }), slab = M.metal("#7f868b", { rough: 0.4 }), dark = M.paint("#17191c", { rough: 0.5 }), rib = M.metal("#9aa0a4", { rough: 0.3 }), spot = M.light("#fff0cf", 2.6);
    var UP = 13.1, SILL = 29, HH = 8.0, H = 2.3, W = 12.5, GAP = 3.9, HALF = 31.25, STRIP = 20.6, TOP = SILL + 9 * UP, R = HALF * 3 + STRIP * 2;

    // One storey of a panel: a hood the length of it, and the wall under the hood folding back to each sill, which gives the saw-tooth edge.
    // By floor from the bottom: how many rooms are lit, and how white the light is. On a real night whole floors go warm, cool or dark together.
    var FLOOR = [[0.45, 0.60], [0.07, 0.5], [0.14, 0.5], [0.20, 0.66], [0.90, 0.70], [0.86, 0.62], [1.00, 0.30], [0.94, 0.10], [0.36, 0.34]];
    function jamb(s, y, way) { var a = E(s, y, 0.08), b = E(s, y + HH, H), c = E(s, y + HH, -0.45), d = E(s, y, -0.45); if (way > 0) flat(a, d, c, b, fin); else flat(d, a, b, c, fin); }
    function pier(sl, sr, y) { var tl = E(sl, y + HH, H), tr = E(sr, y + HH, H), bl = E(sl, y, 0.08), br = E(sr, y, 0.08), a = E(sl + 0.35, y + HH * 0.80, H + 0.22); flat(a, br, tr, tl, fin); flat(bl, br, a, tl, fin); jamb(sr, y, 1); jamb(sl, y, -1); }
    function storey(s0, n, y, f) {
      var w = n * W + (n - 1) * GAP, s1 = s0 + w, c, z, L = FLOOR[f];
      skin(s0 - 0.4, s1 + 0.4, n, [[y + HH, -0.5], [y + HH, H], [y + HH + 0.75, H], [y + HH + 0.95, 0], [y + UP, 0]], panel); skin(s0 - 0.4, s1 + 0.4, n, [[y, 0.08], [y, -0.5]].reverse().reverse(), hoodM);
      [[s0 - 0.4, s0, s0 - 0.4, 1], [s1, s1 + 0.4, s1 + 0.4, -1]].forEach(function (e) {      // the two ends of the panel
        flat(E(e[0], y, 0.08), E(e[1], y, 0.08), E(e[1], y + HH, H), E(e[0], y + HH, H), fin); jamb(e[3] > 0 ? s0 : s1, y, e[3]); var p = E(e[2], y, 0), r = E(e[2], y + HH + 0.75, H), t = E(e[2], y + HH + 0.95, 0); if (e[3] > 0) flat(p, E(e[2], y + HH, H), r, t, fin); else flat(E(e[2], y + HH, H), p, t, r, fin);
      });
      if (f === 1 || f === 2) {                           // the two floors that are one long dark window
        c = Math.round(w / 7.4); for (z = 0; z < c; z++) (function (sa, sb) { k.face(E(sa, y, -0.5), E(sb, y, -0.5), E(sb, y + HH, -0.5), E(sa, y + HH, -0.5), M.glaze("#2a2f34", { bay: 7.4, floor: 14.1, lit: L[0] }), { uv: [[sa - s0, 2.6], [sb - s0, 2.6], [sb - s0, 10.6], [sa - s0, 10.6]], cell: 40 }); })(s0 + w * z / c, s0 + w * (z + 1) / c); return;
      }
      for (z = 0; z < n; z++) {
        c = s0 + W / 2 + z * (W + GAP); var lit = k.rnd() < L[0] ? k.between(0.85, 1.45) : k.rnd() < 0.3 ? 0.14 : 0, hue = k.clamp(L[1] + k.between(-0.1, 0.08), 0.03, 0.71), bl = k.pick([0, 0, 1, 3, 3]);
        on(c, y, 0, function () { k.window({ u: -W / 2, y: 0.02, w: W, h: HH, kind: "fixed", deep: 0.6, frame: trim, fw: 0, sill: false, lit: lit, hue: hue, blind: bl }, 0); }); if (z < n - 1) pier(c + W / 2, c + W / 2 + GAP, y);
      }
    }
    var PANELS = [[-HALF - STRIP - HALF * 2 + 0.4, 4], [-HALF + 0.4, 4], [HALF + STRIP + 0.4, 4], [R + 5.5, 3]];
    k.fine(12, function () { k.group(function () { PANELS.forEach(function (p) { for (var f = 0; f < 9; f++) storey(p[0], p[1], SILL + f * UP, f); }); }); });
    // the plain band over each panel, and the parapet the people upstairs look over
    PANELS.forEach(function (p) { var e = p[0] + p[1] * W + (p[1] - 1) * GAP + 0.4; skin(p[0] - 0.4, e, 5, [[TOP - 0.02, 0], [TOP + 2.2, 0], [TOP + 2.2, 0.3], [TOP + 2.7, 0.3], [TOP + 2.7, -1.3], [TOP + 1.2, -1.3]], hoodM); });

    // The glass strips between: every floor its own color behind thin silver louvres, and here and there a bright open lounge.
    var GLOW = { a: ["#ff9d2e", 0.15], b: ["#2b46ff", 0.30], v: ["#7a2cff", 0.25], r: ["#ff2c5c", 0.16] }, back = M.paint("#c2ced6", { rough: 0.6, grime: 0.05 });
    [["w", "a", "w", "w", "a", "a", "w", "a", "a"], ["w", "b", "w", "w", "b", "b", "b", "w", "b"], ["a", "r", "r", "w", "r", "r", "r", "w", "r"], ["w", "v", "w", "v", "v", "w", "v", "v", "v"]].forEach(function (cols, n) {
      var sl = [-HALF - STRIP - HALF * 2 - STRIP, -HALF - STRIP, HALF, HALF + STRIP + HALF * 2][n], g0 = sl + 3.4, g1 = sl + STRIP - 3.4, mid = sl + STRIP / 2, hw = (g1 - g0) / 2;
      k.group(function () { for (var f = 0; f < 9; f += 3) { var y = SILL + f * UP, t = y + UP * 3; k.face(E(sl, y, 0), E(g0, y, -3.3), E(g0, t, -3.3), E(sl, t, 0), panel, { uv: [[0, y - SILL], [5, y - SILL], [5, t - SILL], [0, t - SILL]], cell: 16 }); k.face(E(g1, y, -3.3), E(sl + STRIP, y, 0), E(sl + STRIP, t, 0), E(g1, t, -3.3), panel, { uv: [[9, y - SILL], [14, y - SILL], [14, t - SILL], [9, t - SILL]], cell: 16 }); } });
      cols.forEach(function (c, f) {
        on(mid, SILL + f * UP, 0, function () {
          k.group(function () { k.box(-hw, hw, -0.1, 1.5, -6, -3.0, slab, { skip: "left right", cell: 40 }); for (var z = 1; z < 6; z++) k.face([-hw, 1.42 + z * 2.1, -3.12], [hw, 1.42 + z * 2.1, -3.12], [hw, 1.58 + z * 2.1, -2.75], [-hw, 1.58 + z * 2.1, -2.75], rib, { cell: 40 }); });
          if (c === "w") { k.fine(13, function () { k.window({ u: -hw, y: 1.5, w: hw * 2, h: UP - 1.6, kind: "fixed", deep: 3.25, frame: rib, fw: 0, sill: false, lit: k.between(1.3, 1.9), hue: k.between(0.5, 0.7), blind: 0 }, 0); }); return; }
          k.fine(6.2, function () { k.face([-hw, 1.5, -7.6], [hw, 1.5, -7.6], [hw, UP - 0.1, -7.6], [-hw, UP - 0.1, -7.6], back); }); k.face([-hw, 1.5, -7.6], [-hw, 1.5, -3.2], [-hw, UP - 0.1, -3.2], [-hw, UP - 0.1, -7.6], back); k.face([hw, 1.5, -3.2], [hw, 1.5, -7.6], [hw, UP - 0.1, -7.6], [hw, UP - 0.1, -3.2], back); k.face([-hw, UP - 0.1, -7.6], [hw, UP - 0.1, -7.6], [hw, UP - 0.1, -3], [-hw, UP - 0.1, -3], back, { cell: 40 });
          var G = GLOW[c]; k.light(-hw * 0.5, 2.6, -5.4, G[0], G[1] * k.between(0.8, 1.25), { r: 0.6 }); k.light(hw * 0.5, 2.6, -5.4, G[0], G[1] * k.between(0.8, 1.25), { r: 0.6 });
        });
      });
      on(mid, TOP, 0, function () { k.box(-hw, hw, -0.1, 0.9, -6, -2.9, hoodM, { skip: "left right", cell: 40 }); });
    });

    // the tall blank wall at the left end, a plain pier at the right, and the back, which nobody sees
    skin(-R - 5, -R, 1, [[26.5, 0], [60, 0], [90, 0], [120, 0], [TOP + 4.5, 0]], panel); flat(E(-R, 26.5, 0), E(-R, 26.5, -3.4), E(-R, TOP + 4.5, -3.4), E(-R, TOP + 4.5, 0), panel); skin(-240, -R - 5, 14, [[26.5, 0], [60, 0], [90, 0], [120, 0], [TOP + 4.5, 0], [TOP + 4.5, -4]], blank);
    skin(R, R + 5.1, 1, [[26.5, 0], [TOP + 2.7, 0]], panel); skin(R + 51.2, R + 55.6, 1, [[26.5, 0], [TOP + 4.5, 0]], panel); k.group(function () { skin(R + 55.6, ROUND - 240, 14, [[26.5, 0], [TOP + 4.5, 0]], M.glaze("#8b8e90", { bay: 7.5, floor: 14.1, lit: 0.3 })); });

    // the lid: a saucer turned over, soft at the rim, thin rods along it
    var under = M.paint("#a08263", { rough: 0.55, grime: 0.15, metal: 0.2 }), rim = M.metal("#c9c5bd", { rough: 0.36 }), Y1 = TOP + 11.3, GL = -3.4;
    k.group(function () {
      hoop([[Y1 - 0.4, GL - 0.6], [Y1 + 0.4, 3], [Y1 + 1.0, 7.0]], under); hoop([[Y1 + 1.0, 7.0], [Y1 + 1.3, 7.7], [Y1 + 2.2, 8.3], [Y1 + 3.2, 8.1], [Y1 + 4.1, 6.4], [Y1 + 4.8, -24]], rim); for (i = -9; i <= 9; i++) { q = E(i * 19, Y1 + 3.7, 7.0); k.rod(q, [q[0], q[1] + 3.6, q[2]], 0.05, rib, { n: 3 }); }
    }); k.face([CU - 100, Y1 + 4.5, CO + 44], [CU + 100, Y1 + 4.5, CO + 44], [CU + 100, Y1 + 4.5, CO - 44], [CU - 100, Y1 + 4.5, CO - 44], M.paint("#6b6a67"), { cell: 60 });

    // the top floor: glass all along the front, a warm ceiling, wood and cream walls behind
    var FL = TOP + 1.9, wood = M.boards("#b98650", { up: true, h: 0.9, wear: 0.2 }), pale = M.paint("#dccba6", { grime: 0.1 }), brown = M.paint("#5b4936"), ceil = M.paint("#eadcbe", { grime: 0.05 });
    // Glass rooms with open bays between them, over the second and third strips; the part over the left panel is a plain wall of dark blue glass.
    function gap(s) { return (s > -52 && s < -30) || (s > 32 && s < 52.5); }
    skin(-114.4, -52, 6, [[FL, GL + 0.25], [Y1 - 0.4, GL + 0.25]], M.glaze("#233f6d", { bay: 9, floor: 9, lit: 0 })); [[-52, -30], [32, 52.5]].forEach(function (g) { var d = M.paint("#3a3128", { rough: 0.8 }); skin(g[0], g[1], 2, [[FL, -12], [Y1 - 0.4, -12]], d); g.forEach(function (s, n) { var a = E(s, FL, GL), b = E(s, FL, -12), c = E(s, Y1 - 0.4, -12), f = E(s, Y1 - 0.4, GL); flat(a, b, c, f, d); flat(b, a, f, c, d); }); });
    k.group(function () {
      skin(-132, 188, 20, [[FL - 1.6, GL + 0.1], [FL, GL + 0.1]], slab); skin(-132, 188, 20, [[FL, GL + 0.1], [FL, -20]], M.paint("#8d8478")); skin(-132, 188, 30, [[Y1 - 0.4, -20], [Y1 - 0.4, GL]], ceil); skin(-132, 188, 30, [[Y1 - 1.2, GL], [Y1 - 0.2, GL]], dark);
      for (i = 0; i < 24; i++) { s = -132 + i * 13.333; skin(s, s + 13.334, 1, [[FL, -20], [Y1 - 0.4, -20]], i % 5 === 2 ? pale : i % 7 === 3 ? brown : wood); if (i % 4 === 1) on(s, FL, -20, function () { k.box(-0.3, 0.3, 0, Y1 - 0.4 - FL, 0, 9, i % 8 === 1 ? pale : brown, { skip: "top bottom", cell: 40 }); }); }
      for (i = 0; i <= 36; i++) if (!gap(-132 + i * 8.889)) on(-132 + i * 8.889, 0, GL, function () { k.box(-0.12, 0.12, FL - 0.4, Y1, -0.35, 0.1, dark, { skip: "top bottom", cell: 40 }); }); for (i = 0; i < 11; i++) { q = E(-112 + i * 27, 0, -7.4); k.lathe([[0.8, FL], [0.8, Y1 - 0.4]], q[0], q[2], pale, { n: 7 }); }
      for (i = 0; i < 46; i++) if (-120 + i * 6.4 > -29 && !gap(-120 + i * 6.4)) on(-120 + i * 6.4, Y1 - 0.45, i % 2 ? -9 : -14, function () { k.face([-0.4, 0, -0.4], [0.4, 0, -0.4], [0.4, 0, 0.4], [-0.4, 0, 0.4], spot); });
      [-22, 24, 62, 90, 128].forEach(function (s) { q = E(s, 0, -11); k.lathe([[2.3, Y1 - 2.4], [2.0, Y1 - 1.9], [0.3, Y1 - 1.3]], q[0], q[2], pale, { n: 10 }); k.lathe([[2.1, Y1 - 2.38], [0.01, Y1 - 2.36]], q[0], q[2], M.light("#fff0d2", 1.5), { n: 10 }); });
    });
    [-41, 1, 42.5, 124].forEach(function (s) { q = E(s, Y1 - 3.4, 3.4); k.light(q[0], q[1], q[2], "#ffc68c", 0.42, { r: 1 }); });
    for (i = 0; i < 23; i++) { s = -118 + i * 12.7; if (gap(s) || s < -30) continue; q = E(s, FL + 6.4, -10.5); k.light(q[0], q[1], q[2], "#ffdfb0", 0.29, { r: 1.2 }); }

    // The people at the glass: flat cut-outs, dark against the room, nobody in particular. h: height; pose: what the arms do.
    var CLOTHES = ["#3a352c", "#262b36", "#463c2e", "#6a5220", "#33292a", "#3c4756", "#75591c", "#4a3c40"].map(function (c) { return M.paint(c, { grime: 0 }); }), SKIN = ["#7a5743", "#5e4233", "#94705a", "#432f25"].map(function (c) { return M.paint(c, { grime: 0 }); });
    function person(s, out, h, pose, hair, legs, up) {
      on(s, FL + (up || 0), out, function () {
        var m = k.pick(CLOTHES), sk = k.pick(SKIN), hr = k.pick(CLOTHES), lean = k.between(-0.03, 0.03), wd = h * k.between(0.92, 1.12) * (h < 4.6 ? 1.12 : 1), z = 0;
        function v(x, y, m) { return k.vert([x * wd + lean * y * h, y * h, z], [0, 0, 1], m); }
        function strip(rows, m) { var a = null; rows.forEach(function (r) { var l = v(r[0], r[2], m), e = v(r[1], r[2], m); if (a) { k.tri(a[0], a[1], e); k.tri(a[0], e, l); } a = [l, e]; }); }
        function arm(p, w) { for (var i = 0; i < p.length - 1; i++) { var dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w, a = v(p[i][0] - nx, p[i][1] - ny, m), b = v(p[i + 1][0] - nx * 0.8, p[i + 1][1] - ny * 0.8, m), c = v(p[i + 1][0] + nx * 0.8, p[i + 1][1] + ny * 0.8, m), d = v(p[i][0] + nx, p[i][1] + ny, m); k.tri(a, b, c); k.tri(a, c, d); } var e = p[p.length - 1]; strip([[e[0] - 0.018, e[0] + 0.018, e[1] - 0.012], [e[0] - 0.034, e[0] + 0.030, e[1] + 0.028], [e[0] - 0.020, e[0] + 0.026, e[1] + 0.062]], sk); }
        if (legs) { strip([[-0.082, -0.022, 0], [-0.085, 0, 0.47]], m); strip([[0.020, 0.080, 0], [0, 0.085, 0.47]], m); }
        strip([[-0.092, 0.092, 0.44], [-0.080, 0.080, 0.60], [-0.105, 0.105, 0.735], [-0.118, 0.118, 0.795], [-0.060, 0.060, 0.838], [-0.030, 0.030, 0.85]], m); z = 0.02;
        if (hair === 1) strip([[-0.060, 0.060, 0.80], [-0.066, 0.066, 0.90], [-0.052, 0.052, 0.985], [-0.022, 0.022, 1.012]], hr);
        strip([[-0.026, 0.026, 0.835], [-0.040, 0.040, 0.872], [-0.050, 0.050, 0.915], [-0.049, 0.049, 0.955], [-0.028, 0.028, 0.992]], sk); z = 0.04;
        if (hair !== 1) strip(hair === 2 ? [[-0.054, 0.085, 0.948], [-0.054, 0.054, 0.965], [-0.030, 0.030, 1.004]] : [[-0.056, 0.056, 0.940], [-0.046, 0.046, 0.985], [-0.018, 0.018, 1.006]], hr);
        var side = k.rnd() < 0.5 ? -1 : 1, up2 = k.between(1.02, 1.12), wide = k.between(0.15, 0.27);
        [-1, 1].forEach(function (e) { if (pose === 2 || (pose === 1 && e === side)) arm([[e * 0.105, 0.775], [e * 0.205, 0.80 + 0.05 * k.rnd()], [e * wide, up2]], 0.026); else if (pose === 3) arm([[e * 0.105, 0.775], [e * 0.150, 0.68], [e * 0.105, 0.80]], 0.026); else if (pose !== 4 || e !== side) arm([[e * 0.105, 0.785], [e * 0.142, 0.63], [e * 0.118, 0.47]], 0.027); });
        if (pose === 4) k.at({ at: [side * 0.155 * h, h * 0.50, 0.05] }, function () { var was = [h, wd]; h = h * 0.50; wd = h * 1.2; strip([[-0.10, 0.10, 0.30], [-0.095, 0.095, 0.62], [-0.115, 0.115, 0.79], [-0.03, 0.03, 0.84]], hr); strip([[-0.03, 0.03, 0.82], [-0.068, 0.068, 0.89], [-0.062, 0.062, 0.97], [-0.02, 0.02, 1.02]], sk); if (k.rnd() < 0.7) arm([[side * 0.10, 0.76], [side * 0.22, 0.85], [side * 0.26, 1.08]], 0.03); h = was[0]; wd = was[1]; });
      });
    }
    k.group(function () {
      // a long low window seat behind each panel; the children stand on it
      [[-28, -15], [17, 31], [53.5, 113]].forEach(function (r) { skin(r[0], r[1], 7, [[FL, GL - 0.8], [FL + 1.3, GL - 0.8], [FL + 1.3, GL - 2.1]], M.boards("#6d4a2c", { h: 0.65, wear: 0.1 })); });
      var at = -28.5; while (at < 113) { if (gap(at)) { at = 53.5; continue; } if (Math.abs(at - 15.5) < 1) at += 2;
        var strip = at > -15 && at < 17, kid = k.rnd() < 0.40, h = kid ? k.between(3.5, 4.7) : k.between(5.1, 6.2), r = k.rnd(); 
        person(at, strip ? GL - 1.1 - k.between(0, 0.5) : kid ? GL - 1.45 : GL - 2.5 - k.between(0, 0.4), h, r < 0.42 ? 1 : r < 0.52 ? 2 : r < 0.62 ? 3 : r < 0.72 && !kid ? 4 : 0, k.pick([0, 0, 1, 2]), true, kid && !strip ? 1.3 : 0);
        if (k.rnd() < 0.24) person(at + 0.9, GL - 4.0, k.between(5.5, 6.3), k.rnd() < 0.4 ? 1 : 0, k.pick([0, 1, 2]), true, 0); at += (kid ? 1.55 : 1.95) * k.between(0.88, 1.2) + (k.rnd() < 0.10 ? k.between(1, 3) : 0);
      }
    });

    // the thin rounded ledge that runs round the building over the lobby, lit from below
    k.group(function () { hoop([[23.4, -11], [23.5, 6], [24.1, 10.6], [25, 11.8], [25.9, 10.8], [26.7, 6], [29.02, -0.5]], rim); for (i = 0; i < 24; i++) on(-120 + i * 12, 23.44, 4, function () { k.face([-0.45, 0, -0.45], [0.45, 0, -0.45], [0.45, 0, 0.45], [-0.45, 0, 0.45], spot); }); });
    for (i = 0; i < 11; i++) { q = E(-115 + i * 26, 22.6, 2); k.light(q[0], q[1], q[2], "#f2f0e4", 0.55, { down: true, r: 0.6 }); }
    // the lobby: two floors of clear glass, pale curtains behind, big smooth piers in front
    var cur = M.cloth("#d3e2d9", { through: 0.3 }), tile = M.paint("#a9a79f", { rough: 0.35, grime: 0.1 }); k.group(function () {
      for (i = 0; i < 23; i++) skin(-134 + i * 14, -120 + i * 14, 1, [[0.1, -22], [11.4, -22], [23.4, -22]], i % 7 === 3 ? M.stone("#c9b48f", { h: 2, long: 2, relief: 0.1 }) : i % 7 === 5 ? wood : cur); skin(-134, 188, 20, [[0.12, 14], [0.12, -10], [0.12, -22]], M.pave("#9a958a", { size: 5 })); skin(-134, 188, 26, [[11.4, -10.6], [12.6, -10.6]], tile);
      for (i = 0; i <= 52; i++) on(-132 + i * 6.1, 0, -10, function () { k.box(-0.13, 0.13, 0, 23.5, -0.3, 0.1, rib, { skip: "top bottom left right", cell: 40 }); }); skin(-134, 188, 26, [[6.6, -9.9], [6.85, -9.9]], rib); skin(-134, 188, 26, [[17.6, -9.9], [17.85, -9.9]], rib);
      for (i = 0; i < 10; i++) on(-122 + i * 30, 0, 0, function () { k.extrude([[-2.1, 0], [2.1, 0], [1.6, 23.6], [-1.6, 23.6]], "o", -5.5, 0.6, fin, { caps: "front" }); });
    });
    for (i = 0; i < 12; i++) { q = E(-118 + i * 25, 20.8, -15); k.light(q[0], q[1], q[2], "#e2f3f4", 1.1, { r: 1 }); q = E(-105 + i * 25, 9.8, -15); k.light(q[0], q[1], q[2], "#e6f4ee", 0.65, { r: 1 }); }
    // the saucer over the front door
    k.at({ at: [CU - 108, 0, CO + B + 10], turn: -29.5 }, function () {
      function oval(p) { var w = []; for (var a = 0; a < 22; a++) { var t = a / 22 * 6.2832; w.push([Math.sin(t) * 45.5 * p[1], p[0], Math.cos(t) * 24.5 * p[1]]); } return w; }
      k.group(function () { k.loft([[20, 0.05], [20.3, 0.6], [21.6, 0.84], [23.3, 0.97]].map(oval), rim); k.loft([[23.3, 0.97], [23.7, 0.985]].map(oval), M.light("#f4f7ff", 1.3)); k.loft([[23.7, 0.985], [24.4, 1.0], [25.3, 0.97], [27.4, 0.66], [29.4, 0.3], [30, 0.02]].map(oval), rim); k.box(-15, 15, 22.6, 25.6, -46, -20, rim, { skip: "front back" }); [[-30, 0], [-15, 9], [15, 9], [30, 0], [-15, -9], [15, -9]].forEach(function (p) { k.lathe([[0.55, 0], [0.42, 20.8]], p[0], p[1], fin, { n: 6 }); }); [-24, 0, 24].forEach(function (u) { k.face([u - 1, 19.9, -1], [u + 1, 19.9, -1], [u + 1, 19.9, 1], [u - 1, 19.9, 1], spot); }); }); [-24, 0, 24].forEach(function (u) { k.light(u, 19.3, 0, "#fff0d4", 0.8, { down: true, r: 0.5 }); });
    });
    // the long glass-roofed canopy at the right end, along the drive: half-round ends, a thick silver rim, twelve panes that glow yellow from below
    k.at({ at: [CU + 142, 0, CO + 67], turn: 60 }, function () {
      function ring(p) { var w = []; for (var a = 0; a < 24; a++) { var t = (a + 0.5) / 24 * 6.2832; w.push([(Math.sin(t) > 0 ? 44.7 : -44.7) + Math.sin(t) * 10.8 * p[1], p[0], Math.cos(t) * 10.8 * p[1]]); } return w; }
      var glow = M.light("#e2d27e", 0.42), post = M.metal("#7f8183", { rough: 0.4 }), foot = M.paint("#8d939c", { rough: 0.8, grime: 0.3 });
      k.group(function () {
        k.loft([[10.5, 0.9], [10.4, 0.97], [10.8, 1.04], [11.4, 1.07], [12.0, 1.04], [12.4, 0.97], [12.3, 0.9]].map(ring), rim);
        for (var i = 0; i < 12; i++) { var a = -53 + i * 8.833, b = a + 8.833, z = i % 11 ? 9.8 : 6.6; k.face([a, 12.1, z], [b, 12.1, z], [b, 12.1, -z], [a, 12.1, -z], glow); k.face([a, 10.7, -z], [b, 10.7, -z], [b, 10.7, z], [a, 10.7, z], glow); if (i) k.box(a - 0.22, a + 0.22, 12.0, 12.35, -9.9, 9.9, fin, { skip: "bottom" }); }
        [-42, -21, 0, 21, 42].forEach(function (u) { [-7.4, 7.4].forEach(function (z) { k.lathe([[0.42, 0], [0.36, 10.7]], u, z, post, { n: 7 }); }); }); k.box(-46, 46, 0, 3.4, 6.9, 7.9, foot, { skip: "bottom" });
        k.box(-6.5, 6.5, 0, 11, -34, -10.2, M.glaze("#2a2f34", { bay: 5, floor: 11, lit: 0.6 }), { skip: "bottom" });
      });
      [-36, -12, 12, 36].forEach(function (u) { k.light(u, 9.6, 0, "#ffe0ac", 0.34, { r: 0.8 }); });
    });
    // what the banks of lights over the field throw this far, which is what shows the curve of the wall at night
    k.light(20, 150, 120, "#dfe6f2", 17, { r: 6 }); k.light(270, 130, 150, "#e8e2d6", 9, { r: 6 });
    [[-41.5, 94, "#4a5cff"], [41.5, 98, "#ff4a70"], [-125, 90, "#ffb050"]].forEach(function (g) { q = E(g[0], g[1], 9); k.halo(q[0], q[1], q[2], 34, g[2], 0.045); });
  });

  // Stella, on the corner: one low storey of brick and cream plaster under a wide flat eave, behind an iron-fenced patio with
  // the name in big open letters on the fence. The side street is at the left.
  T.model("stella", { w: 70, h: 18, d: 62, cell: 3.4 }, function (k) {
    k.plot = [-12, 82, 0, 40]; apart(k);
    var brick = M.brick("#96503d", { mortar: 0.5 }), cream = M.paint("#e6dfcd", { rough: 0.85, grime: 0.3 }), iron = M.paint("#141517", { rough: 0.45 }), fascia = M.metal("#c8c8c2", { rough: 0.4 }), soffit = M.paint("#c9c6bc", { grime: 0.2 }), slab = M.pave("#908b80", { size: 4.5 }), tan = M.paint("#a38b71", { rough: 0.6, grime: 0.3 }), stone = M.stone("#c6b38c", { h: 0.5, long: 5, relief: 0.8 }), slabs = ["#cdbb95", "#bfaa82", "#d6c6a4", "#b8a583"].map(function (c) { return M.stone(c, { h: 6, long: 3, relief: 0.75 }); }), mulch = M.pave("#3b2a1e", { kind: "gravel" }), silver = M.metal("#b9bcbe", { rough: 0.3 }), black = M.metal("#1b1c1e"), F = -17, i, j;
    // the patio floor and the ground behind the stone edging
    k.face([32.8, 0.35, -3.4], [70, 0.35, -3.4], [70, 0.35, F], [32.8, 0.35, F], slab, { cell: 5 }); k.face([0, 0.1, 0], [32.8, 0.18, 0], [32.8, 0.35, F], [0, 0.35, F], M.pave("#a8a296", { size: 5 }), { cell: 4 }); k.face([0, 0.35, F], [14, 0.35, F], [14, 0.35, -46], [0, 0.35, -46], slab, { cell: 6 });
    k.face([32.8, 0.42, -0.5], [70, 0.42, -0.5], [70, 0.42, -3.4], [32.8, 0.42, -3.4], mulch);
    many(k, function () { [[32.8, 0.02, 70, 0.52]].forEach(function (c, row) { var x = c[0], w; while (x < c[2] - 0.4) { w = Math.min(k.between(1.3, 3.6), c[2] - x); if (c[2] - x - w < 1) w = c[2] - x; j = 0.16 * k.rnd(); k.box(x, x + w, c[1], c[1] + c[3] * k.between(0.86, 1.12), -0.9, -0.02 - j, k.pick(slabs), { cell: 40, skip: "left right bottom" + "" }); x += w; } k.box(c[0] + 0.05, c[2] - 0.05, 0, c[1] + c[3] * 0.84, -0.6, -0.21, M.stone("#6b5f4a", { h: 6, long: 3, relief: 0.3 }), { cell: 40, skip: "bottom" }); }); for (i = 0; i < 9; i++) k.at({ at: [35.5 + i * 4 + k.rnd(), 0.45, -2], turn: 40 * k.rnd() }, function () { k.box(-0.9, 0.9, 0, 0.09, -0.6, 0.6, M.stone("#d3c7ad", { h: 3, long: 3, relief: 0.4 })); }); });

    // the front wall: cream round the corner and the door, brick with tall dark windows beyond
    var win = { frame: iron, scene: "cafe", deep: 26, bulk: 0.35, fw: 0.2 };
    function glass(u0, u1, y0, y1, parts, o, level) { var q = { u: [u0, u1], y: [y0, y1], o: o, parts: parts, level: level }; for (var a in win) q[a] = win[a]; k.shop(q); }
    k.wall({ u: [14, 26.5], y: [0.35, 9.35], o: F, m: cream, holes: [{ u: 16.8, y: 0.35, w: 3.9, h: 7.75, arch: 1.9, deep: 0.7 }] });
    k.wall({ u: [26.5, 70], y: [0.35, 9.35], o: F, m: brick, holes: [{ u: 29.5, y: 0.6, w: 10.4, h: 7.5 }, { u: 43.1, y: 0.6, w: 9.9, h: 7.5 }, { u: 56.2, y: 0.35, w: 4.2, h: 7.5, deep: 0.3 }] });
    glass(29.5, 39.9, 0.6, 8.1, ["glass 1.2", "glass 1.2", "door 1.3", "glass 1.2", "glass 1.2", "glass 1.2"], F - 0.3, 0.22); glass(43.1, 53, 0.6, 8.1, ["glass 1", "glass 1", "glass 1", "glass 1"], F - 0.3, 0.2);
    k.door({ u: 56.2, y: 0.35, w: 4.2, h: 7.5, o: F - 0.12, m: M.paint("#98736c", { rough: 0.6 }), frame: M.paint("#7d5f59"), panes: 0 }); [45.4, 49.6].forEach(function (u) { k.box(u - 0.95, u + 0.95, 5.4, 6.5, F - 2.6, F - 2.4, iron); k.face([u - 0.85, 5.48, F - 2.38], [u + 0.85, 5.48, F - 2.38], [u + 0.85, 6.42, F - 2.38], [u - 0.85, 6.42, F - 2.38], M.light("#5a86d8", 0.8)); });
    // the black board over the door with the name glowing red on it
    k.extrude([[16.4, 8.15], [21.0, 8.15], [21.0, 8.95], [20.2, 9.18], [18.7, 9.3], [17.2, 9.18], [16.4, 8.95]], "o", F + 0.02, F + 0.2, M.paint("#1f1c1d", { rough: 0.5 })); k.sign({ text: "STELLA", u: 16.75, y: 8.28, w: 3.9, h: 0.75, o: F + 0.24, font: "plain", weight: 700, color: "#ff2f4a", cut: true, power: 1.5 }); k.light(18.7, 8.6, F + 1.2, "#ff3a50", 0.05, { r: 0.4 });
    // the arched plank door, its iron grille, and a lantern each side
    k.at({ at: [-11.38, 0, 0] }, function () { k.group(function () {
      var plank = M.boards("#4c2418", { up: true, h: 0.62, wear: 0.5 }), a = k.bow(28.18, 32.08, 6.2, 1.85, 10); k.face([28.1, 0.35, F - 0.62], [32.3, 0.35, F - 0.62], [32.3, 6.2, F - 0.62], [28.1, 6.2, F - 0.62], plank); for (i = 0; i < 10; i++) k.face([a[i][0], 6.2, F - 0.62], [a[i + 1][0], 6.2, F - 0.62], [a[i + 1][0], a[i + 1][1], F - 0.62], [a[i][0], a[i][1], F - 0.62], plank);
      k.arch(28.18, 32.08, 6.2, 1.85, 0.28, F - 0.3, F + 0.10, iron); [27.83, 32.08].forEach(function (u) { k.box(u, u + 0.35, 0.35, 6.2, F - 0.3, F + 0.10, iron); }); k.box(29.55, 30.85, 5.0, 6.5, F - 0.6, F - 0.52, M.paint("#0d0a08")); for (i = 0; i < 5; i++) k.box(29.6 + i * 0.29, 29.67 + i * 0.29, 5.0, 6.5, F - 0.52, F - 0.44, iron, { skip: "top bottom" }); [5.35, 5.95].forEach(function (y) { k.box(29.55, 30.85, y, y + 0.06, F - 0.5, F - 0.4, iron); }); [1.6, 4.6, 6.6].forEach(function (y) { k.box(28.3, 30.0, y, y + 0.14, F - 0.62, F - 0.55, iron); }); k.box(31.6, 31.75, 3.1, 4.4, F - 0.6, F - 0.34, M.bronze("#8a7142"));
      k.box(35.4, 36.6, 4.1, 6.0, F, F + 0.22, iron); k.face([35.52, 4.22, F + 0.23], [36.48, 4.22, F + 0.23], [36.48, 5.88, F + 0.23], [35.52, 5.88, F + 0.23], M.light("#fff1d6", 0.35));
    }); });
    k.lantern(15.6, 6.3, F, { size: 1.0, power: 0.05, color: "#f4ffff" }); k.lantern(22.0, 6.3, F, { size: 1.0, power: 0.05, color: "#f4ffff" });

    // the side toward Golfview, mostly under the slatted cover; the plain back and right
    k.at({ at: [14, 0, -62], turn: -90 }, function () {
      k.wall({ u: [32.1, 45], y: [0.35, 9.35], m: cream, holes: [{ u: 37.9, y: 1.0, w: 5.7, h: 7.1 }, { u: 32.6, y: 1.0, w: 3.2, h: 7.1 }] }); k.wall({ u: [0, 32.1], y: [0.35, 9.35], m: brick, holes: [{ u: 22.2, y: 0.5, w: 2.9, h: 7.4 }, { u: 9, y: 2.4, w: 5.4, h: 5.6 }] }); glass(37.9, 43.6, 1.0, 8.1, ["glass 1", "glass 1"], -0.3, 0.35); glass(32.6, 35.8, 1.0, 8.1, ["glass 1"], -0.3, 0.3); glass(22.2, 25.1, 0.5, 7.9, ["door 1"], -0.3, 0.5); glass(9, 14.4, 2.4, 8.0, ["glass 1", "glass 1"], -0.3, 0.4);
      k.at({ at: [18.2, 7.6, 0], turn: 3 }, function () { k.goose(0, 0, 0, { power: 0.5 }); });
    });
    k.face([70, 0, F], [70, 0, -62], [70, 9.35, -62], [70, 9.35, F], brick, { cell: 9 }); k.face([70, 0, -62], [14, 0, -62], [14, 9.35, -62], [70, 9.35, -62], brick, { cell: 16 });

    // the eave: a wide flat brim with a stepped pale edge, and the brick band standing up behind it
    k.face([10.5, 9.32, -62], [14, 9.32, -62], [14, 9.32, F + 3.5], [10.5, 9.32, F + 3.5], soffit); k.face([14, 9.32, F], [70, 9.32, F], [70, 9.32, F + 3.5], [14, 9.32, F + 3.5], soffit); var lead = M.paint("#6d6a66");
    k.box(10.5, 70, 9.3, 9.8, -62, F + 3.5, M.metal("#8d8b85", { rough: 0.5 }), { skip: "right top bottom", cell: 9 }); k.face([10.5, 9.8, F + 3.5], [70, 9.8, F + 3.5], [70, 9.82, F], [14, 9.82, F], lead); k.face([10.5, 9.8, -62], [10.5, 9.8, F + 3.5], [14, 9.82, F], [14, 9.82, -62], lead);
    [[9.8, 10.7, 0.05, M.paint("#51585e", { rough: 0.6 })], [10.7, 11.2, 0.15, M.paint("#a7afb2", { rough: 0.6 })], [11.2, 11.7, 0.05, M.brick("#86634e", { mortar: 0.45 })], [11.7, 12.0, 0.25, M.metal("#959f99", { rough: 0.5 })]].forEach(function (s) { k.box(14 - s[2], 70, s[0], s[1], -62, F + s[2], s[3], { skip: "top bottom", cell: 8 }); }); k.face([13.9, 11.9, F + 0.1], [70, 11.9, F + 0.1], [70, 11.9, -62], [13.9, 11.9, -62], M.paint("#4c4a47"), { cell: 14 }); k.at({ at: [0, -1.8, 0] }, function () { k.box(48, 50.6, 13.7, 16.4, -48, -45.6, brick); k.vent(34, -40, 13.7, 1); k.vent(60, -34, 13.7, 0.8); k.lathe([[0.45, 13.7], [0.45, 16.6], [0.62, 16.6], [0.62, 17.1], [0.05, 17.3]], 26, -36, M.metal("#8b8e90", { rough: 0.5 }), { n: 10 }); });

    // the fences: tall round the corner, lower along the right, on slim posts that also carry the slatted cover and the lights
    fence(k, [-2.2, -16.8], [5.9, -7.2], 0.35, 5.5, iron, { gap: 0.46 }); fence(k, [-2.2, -45], [-2.2, -16.8], 0.35, 5.5, iron, { gap: 0.8, way: 1 }); fence(k, [5.9, -7.2], [13.8, F + 0.2], 0.35, 5.5, iron, { gap: 0.46, way: 1 }); fence(k, [32.8, -3.5], [69.6, -3.5], 0.35, 3.5, iron, { gap: 0.42, post: 9.2 }); fence(k, [69.6, F + 0.2], [69.6, -3.5], 0.35, 3.5, iron, { gap: 0.9, way: 1 }); fence(k, [32.8, -3.5], [35.4, -7.6], 0.35, 5.4, iron, { gap: 0.42, post: 5 });
    k.group(function () {
      [[5.9, -7.2], [-2.2, -17], [-2.2, -31], [-2.2, -45]].forEach(function (p) { k.box(p[0] - 0.16, p[0] + 0.16, 0.35, 8.6, p[1] - 0.16, p[1] + 0.16, iron, { all: true, skip: "top bottom", cell: 40 }); }); [32.8, 42, 51.2, 60.4, 69.6].forEach(function (u) { k.box(u - 0.14, u + 0.14, 0.35, 9.0, -3.64, -3.36, iron, { all: true, skip: "top bottom", cell: 40 }); }); k.box(32.8, 69.7, 8.6, 9.0, -3.62, -3.38, iron, { all: true, cell: 40 });
      k.box(-2.4, -2.04, 8.4, 8.8, -45, -16.8, iron, { all: true, cell: 40 }); [42, 51.2, 60.4, 69.55].forEach(function (u) { k.box(u - 0.08, u + 0.08, 8.7, 8.95, -13.6, -3.4, iron, { all: true, cell: 40 }); });
      for (i = 0; i < 18; i++) k.box(-2.3, 13.9, 8.8, 9.05, -17 - i * 1.58, -16.86 - i * 1.58, M.paint("#6b4636"), { skip: "top left right", all: true, cell: 40 });
    });

    // the name on the fence: tall thin letters cut from flat bar between two rails
    k.at({ at: [-1.75, 1.55, -15.95], turn: -42.7, scale: 0.62 }, function () { k.at({ at: [-5.1, 0, 3.35] }, function () { k.group(function () {
      var L0 = 5.6, y0 = 2.05, H = 3.15, t = 0.13, z0 = -3.28, z1 = -3.08, at = L0;
      function bar(a, b, c) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * (c || t), ny = dx / l * (c || t), p = [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]].map(function (q) { return [at + q[0], y0 + q[1]]; }); k.face([p[0][0], p[0][1], z1], [p[1][0], p[1][1], z1], [p[2][0], p[2][1], z1], [p[3][0], p[3][1], z1], tan); [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(function (e) { var m = p[e[0]], n = p[e[1]]; k.face([m[0], m[1], z0], [n[0], n[1], z0], [n[0], n[1], z1], [m[0], m[1], z1], tan); }); }
      function run(pts) { for (var g = 0; g < pts.length - 1; g++) bar(pts[g], pts[g + 1]); }
      run(k.curve([[1.62, 2.62], [1.30, 3.02], [0.85, 3.12], [0.38, 2.92], [0.18, 2.42], [0.42, 1.92], [0.95, 1.52], [1.45, 1.12], [1.62, 0.66], [1.35, 0.18], [0.85, 0.02], [0.35, 0.20], [0.10, 0.62]].map(function (p) { return [p[0], p[1], 0]; }), 2)); at += 2.25;
      run([[0, H], [2.1, H]]); run([[1.05, 0], [1.05, H]]); run([[0.02, H], [0.02, H - 0.5]]); run([[2.08, H], [2.08, H - 0.5]]); run([[0.7, 0], [1.4, 0]]); at += 2.65;
      run([[0.13, 0], [0.13, H]]); run([[0, H], [1.6, H]]); run([[0, 0.02], [1.65, 0.02]]); run([[0.13, 1.72], [1.15, 1.72]]); run([[1.6, H], [1.6, H - 0.45]]); run([[1.65, 0], [1.65, 0.45]]); run([[1.15, 1.5], [1.15, 1.94]]); at += 2.2;
      for (j = 0; j < 2; j++) { run([[0.13, 0], [0.13, H]]); run([[0, 0.02], [1.55, 0.02]]); run([[1.55, 0], [1.55, 0.5]]); run([[-0.12, H], [0.4, H]]); at += 2.15; } run([[0.05, 0], [1.0, H]]); run([[1.95, 0], [1.0, H]]); run([[0.45, 0.95], [1.58, 0.95]]); run([[-0.2, 0], [0.3, 0]]); run([[1.7, 0], [2.2, 0]]);
      k.box(L0 - 0.5, L0 + 14.0, 5.42, 5.66, -3.34, -3.02, tan); k.box(L0 - 0.5, L0 + 14.0, 1.66, 1.88, -3.34, -3.02, tan); [L0 - 0.5, L0 + 13.8].forEach(function (u) { k.box(u, u + 0.2, 1.66, 5.66, -3.34, -3.02, tan); });
    }); }); }); [[0.6, -12.2], [4.4, -7.8]].forEach(function (p) { k.light(p[0], 1.6, p[1], "#ffdba6", 0.07, { r: 0.2 }); });

    // tables, chairs, gas heaters
    [[37.5, -11], [44, -8.2], [51.5, -11.4], [58, -8.4], [65, -11]].forEach(function (p, n) { table(k, p[0], p[1], 0.35, 3, n % 2 ? silver : black, 0.55); }); [[6.2, -13.2], [7.0, -30], [7.8, -22]].forEach(function (p, n) { table(k, p[0], p[1], 0.35, n < 2 ? 3 : 2, n % 2 ? black : silver, 0.55); });
    [[48, -13.4], [2.2, -20], [62, -6.2]].forEach(function (p) { k.at({ at: [p[0], 0.35, p[1]] }, function () { k.group(function () { k.box(-0.85, 0.85, 0, 2.3, -0.85, 0.85, iron, { all: true, skip: "bottom" }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { k.rod([c[0] * 0.8, 2.3, c[1] * 0.8], [c[0] * 0.34, 7.0, c[1] * 0.34], 0.05, silver, { n: 4 }); }); k.lathe([[0.17, 2.4], [0.15, 6.6]], 0, 0, M.light("#ff7d22", 1.5), { n: 6 }); k.lathe([[0.9, 7.0], [0.75, 7.25], [0.05, 7.5]], 0, 0, silver, { n: 9 }); }); k.light(0, 4.4, 0, "#ff8c38", 0.13, { r: 0.8 }); k.halo(0, 4.6, 0, 2.6, "#ff8a30", 0.10); }); });

    // strings of bulbs from the posts to the eave and through the slats
    [32.8, 42, 51.2, 60.4].forEach(function (u, n) { bulbs(k, [u, 8.8, -3.5], [u + 9.2, 9.0, n % 2 ? -13.4 : -3.6], { sag: 0.9, gap: 2.4 }); bulbs(k, [u, 9.0, -13.4], [u + 9.2, 8.9, n % 2 ? -3.6 : -13.4], { sag: 0.8, gap: 2.4 }); }); bulbs(k, [-2, 8.5, -17.2], [13.6, 8.6, -21], { sag: 0.8, gap: 2.1 }); bulbs(k, [-2, 8.5, -29], [13.6, 8.6, -25], { sag: 0.8, gap: 2.1 });

    // plants: clipped round bushes, a tall cone, pots of fall flowers, ferns under the eave
    var box = [M.leaf("#3d4f22"), M.leaf("#4b5f2a"), M.leaf("#2d3c1a")], rust = [M.leaf("#6d3a1c"), M.leaf("#8a4a20"), M.leaf("#4f4a22")], mum = [["#c98a1e", "#d9a02c"], ["#8d2a1c", "#a83a22"], ["#b8641c", "#d08328"]].map(function (c) { return c.map(function (h) { return M.leaf(h, { sway: 0.03 }); }); });
    [[34.0, -4.6, 1], [68.4, -5, 2], [28.0, -15.8, 1], [41.5, -15.8, 0]].forEach(function (p) { many(k, function () { k.lathe([[0.62, 0.3], [0.86, 1.5], [0.94, 1.55], [0.94, 1.75], [0.8, 1.75]], p[0], p[1], M.paint("#7d1f1c", { rough: 0.35 }), { n: 10 }); k.leaves({ at: [p[0], 2.15, p[1]], r: [1.0, 0.6, 1.0], n: 42, size: 0.32, m: mum[p[2]], shell: 0.8 }); }); });
    [37.4, 46.6, 55.8, 65].forEach(function (u) { k.rod([u, 8.2, -13.6], [u, 9.3, -13.6], 0.02, iron, { n: 3 }); many(k, function () { k.leaves({ at: [u, 7.8, -13.6], r: [0.85, 0.7, 0.85], n: 34, size: 0.42, m: box, shell: 0.6 }); }); });
  });

  // The game-day stalls beside Stella: a food tent on the strip of lawn, tables of plain black and gold caps and shirts under a
  // clothesline, and behind them the brick 1950s building with its deep flat canopy and big corner window.
  T.model("marcos-game-day", { w: 61, h: 30, d: 58, cell: 3.2 }, function (k) {
    k.plot = [-14, 74, -24, 40]; apart(k);
    var red = M.brick("#a4553a", { mortar: 0.45 }), dim = M.brick("#54362b", { mortar: 0.35 }), tan = M.metal("#9b8a70", { rough: 0.5 }), conc = M.paint("#a7a399", { rough: 0.85, grime: 0.45 }), edge = M.metal("#c6c3ba", { rough: 0.5 }), white = M.paint("#e7e6e0", { rough: 0.5, grime: 0.2 }), F = -27, i, one = { cell: 40 };
    var gold = M.cloth("#e2a01c"), black = M.cloth("#1a1a1d"), grey = M.cloth("#8d9094"), pale = M.cloth("#dedbd2"), CL = [gold, black, gold, black, gold, grey, pale];
    // the ground: a strip of lawn at the left, concrete everywhere else
    k.face([0, 0.42, -0.6], [16, 0.42, -0.6], [16, 0.55, -26], [0, 0.95, -26], M.grass("#3a4d22", { leaves: 0.3 }), { cell: 4 }); k.box(0, 16.4, 0, 0.48, -0.62, 0, M.stone("#a9a08c", { h: 2, long: 4, relief: 0.2 })); k.box(16, 16.45, 0, 0.5, -26, 0, M.stone("#a9a08c", { h: 2, long: 4, relief: 0.2 })); k.face([16.4, 0.1, 0], [61, 0.1, 0], [61, 0.18, F], [16.4, 0.18, F], M.pave("#8e897f", { size: 5 }), { cell: 4 });

    // ground floor: red brick, a shop window and a glass door at the left, two low pairs of dark windows with a second glass door between them, then bare brick
    var pf = M.metal("#d3d0bf", { rough: 0.45 }), wf = M.paint("#4e4237", { rough: 0.6 }), band = M.brick("#3f2a22", { mortar: 0.35 });
    function pane(u, y, w, h, n, more) { var q = { u: u, y: y, w: w, h: h, cols: n, rows: 1, lit: 0, blind: 1, kind: "fixed", frame: wf, fw: 0.22, deep: 0.3, sill: red }; for (var z in more) q[z] = more[z]; return q; }
    k.wall({ u: [0, 61], y: [0.1, 8.7], o: F, m: red, windows: [pane(19.5, 4.3, 9, 2.3, 2, { blind: 0 }), pane(34.8, 4.3, 8.9, 2.3, 2, { blind: 0 })], holes: [{ u: 4.1, y: 0.1, w: 13.7, h: 7.4 }, { u: 30, y: 0.1, w: 3.8, h: 6.4 }] });
    k.shop({ u: [4.1, 14.65], y: [0.9, 7.5], o: F - 0.3, scene: "lobby", level: 0.14, bulk: 0, frame: pf, parts: ["glass 1", "glass 1"] }); k.box(4.1, 14.65, 0.1, 0.9, F - 0.3, F - 0.02, red); k.shop({ u: [14.65, 17.8], y: [0.1, 7.5], o: F - 0.3, scene: "lobby", level: 0.2, bulk: 0, frame: pf, parts: ["door 1"] }); k.shop({ u: [30, 33.8], y: [0.1, 6.5], o: F - 0.3, scene: "lobby", level: 0.2, bulk: 0, frame: pf, parts: ["door 1"] });
    [[17.9, 29.9], [33.9, 61]].forEach(function (s) { k.box(s[0], s[1], 6.75, 7.6, F, F + 0.05, band, { cell: 6 }); }); k.box(29.9, 33.9, 6.75, 7.6, F, F + 0.05, band, { cell: 6 });
    k.group(function () { [[19.3, "#bd8fa4"], [24.1, "#8fb3bd"]].forEach(function (p) { k.box(p[0], p[0] + 4.6, 0.3, 8.0, F + 0.1, F + 0.24, M.paint(p[1], { rough: 0.8, grime: 0.5 })); }); });
    // the eave, one tube lamp and one round lamp under it, the pipe railing on top
    k.box(0, 61, 8.6, 9.0, F, F + 5.6, conc, { skip: "right left" }); k.box(-0.05, 61, 8.75, 9.12, F, F + 5.75, edge, { skip: "right top left" }); k.face([0, 9.12, F + 5.7], [61, 9.12, F + 5.7], [61, 9.12, -58], [0, 9.12, -58], M.pave("#5d5850", { kind: "gravel" }), { cell: 9 });
    k.group(function () { k.box(10.3, 17.9, 8.42, 8.6, F + 1.2, F + 1.5, M.light("#f3f1e2", 2.2), { all: true, cell: 40 }); k.lathe([[0.02, 8.36], [0.45, 8.42], [0.45, 8.6]], 31.7, F + 1.6, M.light("#ffe2b4", 2.6), { n: 9 }); }); [12, 16].forEach(function (u) { k.light(u, 8.1, F + 1.6, "#f6eeda", 0.36, { down: true, r: 0.5 }); }); k.light(31.7, 8.0, F + 1.9, "#ffdcaa", 0.4, { down: true, r: 0.4 });
    fence(k, [19.5, F + 5.1], [60.7, F + 5.1], 9.12, 3.4, white, { gap: 6.1, r: 0.07, post: 90, rails: [1.15, 2.3, 3.36] }); fence(k, [19.5, F - 1.5], [19.5, F + 5.1], 9.12, 3.4, white, { gap: 4.6, r: 0.07, post: 90, way: 1, rails: [1.15, 2.3, 3.36] });
    // the upper floor over the left two thirds only, going back to the right in three steps; over the rest there is flat roof and sky
    var S1 = F - 1.5, S2 = F - 12, S3 = F - 27, BK = -58;
    k.wall({ u: [0, 19], y: [9.1, 19.7], o: S1, m: red, windows: [pane(12.3, 11.7, 6.2, 3.9, 3, { lit: 0.8, hue: 0.3 })] }); k.wall({ u: [19, 29.5], y: [9.1, 19.7], o: S2, m: red, windows: [pane(22, 11.8, 6.2, 3.6, 3)] }); k.wall({ u: [29.5, 40.5], y: [9.1, 22.6], o: S3, m: red });
    k.at({ at: [19, 0, S1], turn: 90 }, function () { k.wall({ u: [0, 10.5], y: [9.1, 19.7], m: red, windows: [pane(0.5, 11.7, 6, 3.9, 3, { lit: 0.8, hue: 0.3 })] }); }); k.face([29.5, 9.1, S2], [29.5, 9.1, S3], [29.5, 19.7, S3], [29.5, 19.7, S2], red, { cell: 6 }); k.face([40.5, 9.1, S3], [40.5, 9.1, BK], [40.5, 22.6, BK], [40.5, 22.6, S3], red, { cell: 6 }); k.face([29.5, 19.7, BK], [29.5, 19.7, S3], [29.5, 22.6, S3], [29.5, 22.6, BK], red);
    [[0, 19, 19.7, S1, BK], [19, 29.5, 19.7, S2, BK], [29.5, 40.5, 22.6, S3, BK]].forEach(function (s) { k.box(s[0] - 0.1, s[1] + 0.22, s[2], s[2] + 0.4, s[4], s[3] + 0.22, edge, { skip: "top", cell: 9 }); k.face([s[0], s[2] + 0.38, s[3] + 0.2], [s[1] + 0.2, s[2] + 0.38, s[3] + 0.2], [s[1] + 0.2, s[2] + 0.38, s[4]], [s[0], s[2] + 0.38, s[4]], M.paint("#4b4946"), { cell: 12 }); });
    k.at({ at: [0, 0, BK], turn: -90 }, function () { k.wall({ u: [0, 31], y: [0, 9.1], m: red }); k.wall({ u: [0, 29.5], y: [9.1, 19.7], m: red, windows: [pane(8, 12, 4.4, 3.8, 2)] }); }); k.face([61, 0, F], [61, 0, BK], [61, 9.1, BK], [61, 9.1, F], red, { cell: 12 }); k.face([61, 0, BK], [0, 0, BK], [0, 9.1, BK], [61, 9.1, BK], red, { cell: 20 }); k.face([29.5, 9.1, BK], [0, 9.1, BK], [0, 19.7, BK], [29.5, 19.7, BK], red, { cell: 20 }); k.face([40.5, 9.1, BK], [29.5, 9.1, BK], [29.5, 22.6, BK], [40.5, 22.6, BK], red, { cell: 20 });
    k.vent(9, -44, 20.1, 0.9);

    // the plain white tent on the grass with racks of shirts under it
    var wt = M.cloth("#e4e1d8"); k.at({ at: [9.6, 0.5, -10.5], turn: -4 }, function () {
      popup(k, { top: wt, val: wt, lamp: 0.19 }); drape(k, -4.4, 4.4, 2.6, 4.7, 2.75, M.cloth("#d9d4c6"));
      k.group(function () { for (i = 0; i < 12; i++) pile(k, -3.8 + (i % 6) * 1.5, i < 6 ? 4.2 : 3.2, 2.75, 2 + Math.floor(k.rnd() * 4), k.pick(CL)); [-0.6, -3.4].forEach(function (z, n) { k.rod([-4, 6.4, z], [4, 6.4, z], 0.05, white, { n: 4 }); [-4, 4].forEach(function (u) { k.rod([u, 0, z], [u, 6.4, z], 0.05, white, { n: 4 }); }); for (i = 0; i < 5; i++) shirt(k, -3.1 + i * 1.55, 6.2, z + 0.1, 0, CL[(i + n * 2) % 7]); }); });
    });
    cooler(k, 14.2, -16.8, 25, "#a3261d", 0.55); cooler(k, 11.4, -18.2, -8, "#274d86", 0.6); chair(k, 4.2, -20, 40, M.metal("#1b1c1e"), 0.75); chair(k, 7.4, -21, 5, M.metal("#1b1c1e"), 0.75); k.group(function () { k.lathe([[0.75, 0.5], [0.86, 3.1], [0.94, 3.15], [0.94, 3.35]], 15, -2.4, M.metal("#6a6d70", { rib: 0.3, across: false }), { n: 9 }); });

    // the long table of caps, the clothesline over it and its silver pole
    drape(k, 19.5, 43, -8.6, -5.4, 2.6, black); k.group(function () { k.rod([18.6, 0.1, -6.2], [18.6, 9.4, -6.2], 0.07, white, { n: 5 }); k.rod([43.4, 0.1, -6.0], [43.6, 10.2, -6.0], 0.08, M.metal("#c9cccf", { rough: 0.25 }), { n: 6 }); });
    k.fine(6, function () { k.group(function () {
      var CC = [black, gold, black, black, gold, M.cloth("#d8d5cc"), M.cloth("#4d5236"), black], a, p, m = 34; function line(t) { return [k.lerp(18.6, 43.6, t), 9.3 + 0.2 * t - 1.25 * 4 * t * (1 - t) * (1 - 0.25 * t), -6.1]; } for (i = 0; i < m; i++) { a = line(i / m); p = line((i + 1) / m); k.face([a[0], a[1] - 0.02, a[2]], [p[0], p[1] - 0.02, p[2]], [p[0], p[1] + 0.02, p[2]], [a[0], a[1] + 0.02, a[2]], white, one); if (i > 0) cap(k, a[0], a[1] - 0.12, a[2] + 0.08, k.between(-35, 35), 78, k.pick(CC)); }
      for (i = 0; i < 40; i++) cap(k, 20.2 + (i % 20) * 1.17 + k.rnd() * 0.3, 2.62, i < 20 ? -6.1 + 0.2 * k.rnd() : -7.5 + 0.2 * k.rnd(), k.between(-50, 50), 0, k.pick(CC)); [[23, 3.6], [31.5, 3.4], [38.8, 3.8]].forEach(function (s) { k.box(s[0] - 0.8, s[0] + 0.8, 2.6, s[1], -8.3, -7.9, M.paint("#26211c"), one); });
      for (i = 0; i < 7; i++) shirt(k, 21.4 + i * 3.35, 2.42, -5.32, 0, [gold, pale, gold, grey, gold, black, gold][i]); [[22.6, "#f2efe2"], [29.4, "#c22a1c"], [36, "#f2efe2"], [41.4, "#c22a1c"]].forEach(function (c) { k.at({ at: [c[0], 2.6, -5.75], turn: 8, lean: -14 }, function () { k.box(-0.42, 0.42, 0, 0.95, 0, 0.04, M.paint(c[1], { rough: 0.6 }), one); k.box(-0.3, 0.3, 0.2, 0.75, 0.04, 0.06, M.paint("#f6f3ea"), one); }); });
      k.at({ at: [18.2, 0.1, -9.4], turn: -30 }, function () { [-1.3, 1.3].forEach(function (u) { k.box(u - 0.05, u + 0.05, 0, 6.6, -0.3, -0.2, white, one); k.box(u - 0.05, u + 0.05, 0, 0.1, -0.3, 1.1, white, one); }); for (i = 0; i < 5; i++) { k.box(-1.3, 1.3, 1.5 + i * 1.12, 1.56 + i * 1.12, -0.2, -0.1, white, { skip: "left right top", cell: 40 }); for (a = 0; a < 4; a++) cap(k, -0.98 + a * 0.65, 1.62 + i * 1.12, 0.12, k.between(-14, 14), 0, k.pick(CC)); } });
      k.at({ at: [26.5, 0.1, -13.2] }, function () { k.box(-0.05, 0.05, 0, 8.4, -0.05, 0.05, dim, one); [-0.55, 0.55].forEach(function (u) { k.at({ at: [u, 8.3, 0], lean: 24 }, function () { k.box(-0.42, 0.42, -0.3, 0.3, -0.2, 0.16, M.paint("#d0a020", { rough: 0.5 }), one); k.face([-0.36, -0.24, 0.17], [0.36, -0.24, 0.17], [0.36, 0.24, 0.17], [-0.36, 0.24, 0.17], M.light("#fff6e4", 9), one); }); }); [0, 2.1, 4.2].forEach(function (a) { k.rod([0, 2.4, 0], [Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4], 0.04, dim, { n: 3 }); }); });
    }); }); k.light(26.5, 8.3, -12.6, "#fff2dc", 0.42, { r: 0.7 }); k.halo(26.5, 8.4, -12.7, 2.6, "#fff0d8", 0.18);
    // the tent of shirts: black top, gold edge, shirts in heaps and on hangers all round
    k.at({ at: [51.8, 0.12, -11.5], turn: 5 }, function () {
      popup(k, { top: M.cloth("#22232a"), val: gold, lamp: 0.42, color: "#fff6e6" }); drape(k, -4.6, 4.6, 2.5, 4.9, 2.6, black); drape(k, -4.8, -2.6, -4.4, 2.3, 2.6, black);
      k.group(function () { for (i = 0; i < 16; i++) pile(k, -4.0 + (i % 8) * 1.14, i < 8 ? 4.35 : 3.3, 2.6, 2 + Math.floor(k.rnd() * 5), k.pick(CL)); for (i = 0; i < 9; i++) pile(k, i % 2 ? -4.2 : -3.2, 1.6 - i * 0.66, 2.6, 2 + Math.floor(k.rnd() * 5), k.pick(CL)); for (i = 0; i < 7; i++) shirt(k, -4.0 + i * 1.33, 6.75, -4.7, 0, CL[i]); for (i = 0; i < 4; i++) shirt(k, -4.85, 6.75, -3.6 + i * 1.9, -90, CL[(i + 1) % 7]); shirt(k, 4.3, 6.7, 4.6, 0, gold); shirt(k, -4.3, 6.7, 4.6, 0, black); k.box(1.2, 4.2, 0, 1.4, -3.6, -1.6, M.paint("#2c5c8c", { rough: 0.4 }), one); k.box(1.4, 4.0, 1.4, 2.6, -3.5, -1.8, M.paint("#a57c4c"), one); });
    });
    // shirts pinned over the panels, boxes and bins under them, a tall plain flag
    k.group(function () { for (i = 0; i < 8; i++) shirt(k, 20.5 + (i % 4) * 2.35, i < 4 ? 7.6 : 5.0, F + 0.28, 0, CL[(i * 3 + (i >> 2)) % 7]); [[30, 1.7, "#2c5c8c"], [33.4, 1.4, "#a57c4c"], [36.4, 2.2, "#a57c4c"], [40, 1.5, "#22262b"], [44, 1.7, "#2f6b52"]].forEach(function (b) { k.box(b[0], b[0] + 2.5, 0.15, b[1], F + 0.4, F + 2.4, M.paint(b[2], { rough: 0.5 }), one); }); });
    k.group(function () { sheet(k, [[[44.02, 6.2, -5.98], [44.08, 6.2, -5.98]], [[43.8, 9, -5.9], [44.5, 9, -5.9]]], M.cloth("#cfcac2", { through: 0.3 })); });
    [[24, -10.4, 10], [33, -10.8, -20], [40, -10.2, 0], [22.5, -3.2, 170], [30, -2.6, 200], [31.8, -2.8, 165], [49, -4.6, 190], [54.6, -4.8, 175], [52.4, -11, 0], [9.6, -9.6, 0], [7.4, -4.2, 160], [11.4, -4, 185]].forEach(function (p) { k.spot("person", p[0], p[1], { y: p[0] < 16 ? 0.5 : 0.12, turn: p[2] }); });
  });

  // The corner house at the lane: chocolate brown below, faded salmon shingles above, a low hipped roof with a wide brim.
  // Its long left side runs down Triangle Place, so that side is finished too.
  T.model("house-801-melrose", { w: 48, h: 33, d: 97, cell: 3.4 }, function (k) {
    k.plot = [-10, 58, 0, 32]; apart(k);
    var F = -28, X0 = 9, X1 = 32, G = 2.2, B0 = 4.5, B1 = 13.1, B2 = 22.0, L = 66, i, brown = M.metal("#403a3d", { rib: 0.45, rough: 0.95, across: true }), side = M.metal("#7a4c3f", { rib: 0.45, rough: 0.95, across: true }), pink = M.shingle("#cc9480", { h: 0.62, vary: 0.4 }), trim = M.paint("#e9e2d2", { rough: 0.6, grime: 0.3 }), roof = M.shingle("#6a6d75", { h: 0.5, vary: 0.4 }), base = M.stone("#a89a80", { h: 0.9, long: 1.8, relief: 0.6 }), iron = M.paint("#161617", { rough: 0.5 }), conc = M.paint("#9d978b", { rough: 0.9, grime: 0.6 }), sash = M.paint("#1d1b1e", { rough: 0.5 });
    // level ground, thin grass before the wall and beside the house, the front only 6 ft behind the walk (everything below is moved there in one go)
    (function () { var g = M.grass("#3d5026", { leaves: 0.2 }); k.face([15.8, 0.08, 0], [48, 0.08, 0], [48, 0.12, -96], [15.8, 0.12, -96], g, { cell: 5 }); k.face([0, 0.08, 0], [9.8, 0.08, 0], [9.8, 0.12, -96], [0, 0.12, -96], g, { cell: 5 }); k.face([9.8, 0.08, 0], [15.8, 0.08, 0], [15.8, 0.1, -7], [9.8, 0.1, -7], M.pave("#99948a", { size: 4 }), { cell: 4 }); k.face([36.4, 0.12, 0], [39.6, 0.12, 0], [39.6, 0.14, -9.8], [36.4, 0.14, -9.8], M.pave("#99948a", { size: 4 }), { cell: 4 }); })();
    k.at({ at: [0, -2.08, 22] }, function () {
    var up = { frame: sash, reveal: trim, cols: 2, rows: 2 }, dn = { frame: sash, reveal: trim };

    // the front: door and a pair of windows under the hood at the left, one wide pair at the right, three joined windows above
    k.wall({ u: [X0, X1], y: [B0, B1], o: F, m: brown, windows: row(14.35, 7.4, 2, 2.55, 4.5, { cols: 1, lit: 1.1, hue: 0.25, blind: 2, frame: sash, reveal: trim }).concat(row(24.45, 7.4, 2, 2.5, 4.5, { cols: 1, lit: 0.9, hue: 0.5, blind: 3, frame: sash, reveal: trim })), holes: [{ u: 10.55, y: 4.9, w: 3.0, h: 7.0, deep: 0.3, m: trim }] });
    boards(k, 14.35, 7.4, 2, 2.55, 4.5, trim, F); boards(k, 24.45, 7.4, 2, 2.5, 4.5, trim, F); k.box(10.2, 10.55, 4.9, 12.2, F, F + 0.12, trim); k.box(13.55, 13.9, 4.9, 12.2, F, F + 0.12, trim); k.door({ u: 10.55, y: 4.9, w: 3.0, h: 7.0, o: F - 0.12, m: trim, frame: trim, panes: 0.6, lit: 1.2 });
    k.wall({ u: [X0 - 0.35, X1 + 0.35], y: [B1, B2], o: F + 0.35, m: pink, windows: row(15.45, 15.5, 3, 3.15, 5.2, { lit: 1.2, hue: 0.35, blind: 0, cols: 2, rows: 2, frame: sash, reveal: trim }) }); boards(k, 15.45, 15.5, 3, 3.15, 5.2, trim, F + 0.35); k.box(X0 - 0.35, X1 + 0.35, B1 - 0.14, B1 + 0.02, F - 0.1, F + 0.42, M.paint("#2c1f1b"), { cell: 9 });
    // the long side on the lane, back corner first
    k.at({ at: [X0, 0, F - L], turn: -90 }, function () {
      k.wall({ u: [0, L], y: [B0, B1], m: side, windows: row(45.2, 7.2, 2, 3.5, 4.2, { lit: 0.95, hue: 0.45, blind: 1, frame: sash, reveal: trim }).concat(row(35, 7.6, 1, 2.6, 3.8, { lit: 0, blind: 3, frame: sash, reveal: trim }), row(10.4, 7.2, 2, 2.5, 4.2, { lit: 1.2, hue: 0.1, blind: 2, frame: sash, reveal: trim })) }); boards(k, 45.2, 7.2, 2, 3.5, 4.2, trim, 0, true); boards(k, 35, 7.6, 1, 2.6, 3.8, trim, 0, true); boards(k, 10.4, 7.2, 2, 2.5, 4.2, trim, 0, true);
      k.wall({ u: [-0.35, L + 0.35], y: [B1, B2], o: 0.35, m: pink, windows: row(4, 16, 1, 2.5, 4.4, up).concat(row(11, 16, 1, 2.5, 4.4, { lit: 0.8, hue: 0.8, blind: 0, frame: sash, reveal: trim }), row(26, 15.6, 2, 2.8, 5, { lit: 1.0, hue: 0.4, blind: 3, cols: 2, rows: 2, frame: sash, reveal: trim }), row(47.2, 15.6, 2, 3.0, 5, { lit: 1.2, hue: 0.2, blind: 1, cols: 2, rows: 2, frame: sash, reveal: trim })) }); [[4, 16, 1, 2.5, 4.4], [11, 16, 1, 2.5, 4.4], [26, 15.6, 2, 2.8, 5], [47.2, 15.6, 2, 3.0, 5]].forEach(function (b) { boards(k, b[0], b[1], b[2], b[3], b[4], trim, 0.35); });
      k.box(-0.35, L + 0.35, B1 - 0.14, B1 + 0.02, -0.1, 0.42, M.paint("#2c1f1b"), { cell: 9 }); cooling(k, 48.8, 15.6, 0.35); k.box(0, L, G - 0.3, B0, 0, 0.12, base, { cell: 5 }); k.group(function () { [[31, 2.2], [52, 3.0]].forEach(function (b) { k.box(b[0], b[0] + b[1], 2.75, 4.1, 0.1, 0.2, trim); k.face([b[0] + 0.2, 2.9, 0.21], [b[0] + b[1] - 0.2, 2.9, 0.21], [b[0] + b[1] - 0.2, 3.95, 0.21], [b[0] + 0.2, 3.95, 0.21], M.glaze("#9aa3a0", { bay: 1, floor: 4, lit: 0 })); }); });
      k.door({ u: 27.6, y: 4.9, w: 3, h: 6.8, o: 0.02, m: trim, frame: trim, panes: 0 }); k.door({ u: 2.2, y: 4.9, w: 3, h: 6.8, o: 0.02, m: trim, frame: trim, panes: 0.5, lit: 1 }); k.steps({ u: [1.6, 5.8], y: 2.7, out: 3.4, m: conc, n: 5, o: 1.6 }); k.box(1.6, 5.8, 0, 4.9, 0, 1.7, conc); k.steps({ u: [27, 31.4], y: 2.7, out: 3.0, m: conc, n: 5 });
      hood(1.0, 6.6, 12.5, 3.2); porch(k, 4.9, 11.4, 2.0, 0.08);
      // the iron ladder to the roof
      k.group(function () { [59.4, 61.2].forEach(function (u) { k.box(u - 0.06, u + 0.06, 6.2, 19.6, 0.95, 1.07, iron, { all: true, skip: "top bottom", cell: 6 }); [7, 13, 19].forEach(function (y) { k.box(u - 0.05, u + 0.05, y, y + 0.1, 0, 1, iron, { cell: 40 }); }); }); for (i = 0; i < 13; i++) k.box(59.4, 61.2, 6.8 + i, 6.88 + i, 0.98, 1.04, iron, { skip: "left right", cell: 40 }); });
      spout(k, 65.3, 0.35, G + 0.2, B2, trim); spout(k, 21.6, 0.35, G + 0.2, B2, trim);
    });
    // a small sloping hood on struts: from u0 to u1 along the wall we are working on, y at the wall, out: how far it comes
    function hood(u0, u1, y, out) { k.group(function () { k.face([u0, y - 1.05, out], [u1, y - 1.05, out], [u1, y + 0.55, 0], [u0, y + 0.55, 0], roof, { cell: 5 }); k.face([u0, y + 0.3, 0], [u1, y + 0.3, 0], [u1, y - 1.3, out], [u0, y - 1.3, out], trim, { cell: 5 }); k.box(u0 - 0.05, u1 + 0.05, y - 1.38, y - 0.96, out - 0.05, out + 0.1, trim, { cell: 9 }); [u0, u1].forEach(function (u, n) { k.at({ at: [u, 0, 0], turn: n ? 90 : -90 }, function () { var e = n ? 1 : -1, a = e > 0 ? 0 : 0; k.face(e > 0 ? [-out, y - 1.38, 0.04] : [0, y + 0.18, 0.04], e > 0 ? [0, y + 0.18, 0.04] : [out, y - 1.38, 0.04], e > 0 ? [0, y + 0.6, 0.04] : [out, y - 0.96, 0.04], e > 0 ? [-out, y - 0.96, 0.04] : [0, y + 0.6, 0.04], trim, { cell: 40 }); }); }); [u0 + 0.5, u1 - 0.7].forEach(function (u) { [0, 0.2].forEach(function (d) { k.face([u + d, y - 3.0, 0.02], [u + d, y - 1.35, out - 0.5], [u + d, y - 1.02, out - 0.5], [u + d, y - 2.6, 0.02], trim, { cell: 40 }); }); k.face([u, y - 3.0, 0.03], [u + 0.2, y - 3.0, 0.03], [u + 0.2, y - 1.35, out - 0.48], [u, y - 1.35, out - 0.48], trim, { cell: 40 }); }); }); }
    k.at({ at: [0, 0, F] }, function () { hood(8.8, 15.5, 13.0, 3.0); }); porch(k, 12.1, 11.6, F + 1.8, 0.10);

    // foundation, plain right and back
    k.box(X0, X1, G - 0.3, B0, F, F + 0.12, base, { cell: 5 }); k.face([X1, G, F], [X1, G, F - L], [X1, B1, F - L], [X1, B1, F], brown, { cell: 12 }); k.face([X1 + 0.35, B1, F + 0.35], [X1 + 0.35, B1, F - L], [X1 + 0.35, B2, F - L], [X1 + 0.35, B2, F + 0.35], pink, { cell: 12 }); k.face([X1, G, F - L], [X0, G, F - L], [X0, B2, F - L], [X1, B2, F - L], side, { cell: 16 });
    k.at({ at: [X1, 0, F], turn: 90 }, function () { hood(0.1, 5.1, 12.6, 4); k.door({ u: 0.5, y: 4.9, w: 3, h: 6.8, o: 0.04, m: trim, frame: trim, panes: 0.55, lit: 0.9 }); k.box(0.2, 4.6, G - 0.2, 4.9, 0, 4.2, conc, { cell: 4 }); k.at({ at: [0, G, 4.2] }, function () { k.steps({ u: [0.4, 4.2], y: 2.5, out: 3.6, n: 4, m: conc }); }); [0.4, 4.3].forEach(function (u) { k.rail({ from: [u, 7.8], to: [u, 4.2], y: G + 0.2, y2: 4.9, h: 2.9, m: M.metal("#8b8f92"), gap: 3.4 }); }); porch(k, 2, 11.3, 1.8, 0.08); });
    (function () { var R0 = X1, R1 = X1 + 13, Z = F - 29, ZB = F - L, w3 = { cols: 1, lit: 0.9, hue: 0.35, blind: 2, frame: sash, reveal: trim }, w4 = { cols: 2, rows: 2, lit: 0, blind: 3, frame: sash, reveal: trim };
      k.wall({ u: [R0, R1], y: [B0, B1], o: Z, m: brown, windows: row(R0 + 1.45, 7.4, 3, 2.8, 4.5, w3) }); boards(k, R0 + 1.45, 7.4, 3, 2.8, 4.5, trim, Z); k.wall({ u: [R0, R1 + 0.35], y: [B1, B2], o: Z + 0.35, m: pink, windows: row(R0 + 1.45, 15.5, 3, 2.8, 5.0, w4) }); boards(k, R0 + 1.45, 15.5, 3, 2.8, 5.0, trim, Z + 0.35); k.box(R0, R1 + 0.35, B1 - 0.14, B1 + 0.02, Z - 0.1, Z + 0.42, M.paint("#2c1f1b"), { cell: 9 }); k.box(R0, R1, G - 0.3, B0, Z, Z + 0.12, base, { cell: 5 });
      k.face([R1, G, Z], [R1, G, ZB], [R1, B1, ZB], [R1, B1, Z], brown, { cell: 10 }); k.face([R1 + 0.35, B1, Z + 0.35], [R1 + 0.35, B1, ZB], [R1 + 0.35, B2, ZB], [R1 + 0.35, B2, Z + 0.35], pink, { cell: 10 }); k.face([R1, G, ZB], [R0, G, ZB], [R0, B2, ZB], [R1, B2, ZB], side, { cell: 16 });
      k.hip({ u: [R0 - 9, R1], o: [ZB, Z], y: B2, rise: 6.4, over: 2.0, m: roof, trim: trim }); k.box(R0 + 2.2, R1 + 2.05, B2 - 0.16, B2 + 0.42, Z + 2.0, Z + 2.15, trim, { cell: 9 });
    })();
    // the stoop and its rails, a cooler and bins beside it
    k.box(10.2, 15.3, G, 4.85, F, F + 2.4, base, { cell: 4 }); k.box(10.0, 15.5, 4.75, 5.0, F, F + 2.5, conc, { cell: 4 }); k.at({ at: [0, G, F + 2.4] }, function () { k.steps({ u: [10.4, 15.1], y: 2.75, out: 3.5, n: 5, m: conc }); }); [10.4, 15.1].forEach(function (u) { k.rail({ from: [u, F + 5.8], to: [u, F + 2.4], y: G + 0.2, y2: 5.0, h: 2.9, m: iron, gap: 1.4 }); });
    [[18.2, 1.0], [22.2, 0.9], [29.8, 1.05]].forEach(function (b) { shrub(k, b[0], F + 1.5, G, b[1], b[1] * 0.9); });

    // the roof: wide white brim and gutter, a little hipped dormer on the lane side, the brick chimney behind it
    k.fine(8, function () { k.hip({ u: [X0, X1], o: [F - L, F], y: B2, rise: 7.2, over: 2.25, m: roof, trim: trim }); }); k.box(X0 - 2.3, X1 + 2.3, B2 - 0.16, B2 + 0.42, F + 2.25, F + 2.4, trim, { cell: 8 }); k.box(X0 - 2.4, X0 - 2.25, B2 - 0.16, B2 + 0.42, F - L - 2.25, F + 2.4, trim, { cell: 9 });
    k.at({ at: [X0, 0, F - L], turn: -90 }, function () {
      var a = 27, b = 37.4, z = -2.4; k.wall({ u: [a, b], y: [23.8, 26.9], o: z, m: pink, windows: row(28.6, 24.7, 3, 2.2, 1.7, { kind: "fixed", lit: 0.9, hue: 0.4, frame: sash, reveal: trim }) }); boards(k, 28.6, 24.7, 3, 2.2, 1.7, trim, z); k.face([a, 23.6, -13], [a, 23.6, z], [a, 26.9, z], [a, 26.9, -13], pink, { cell: 6 }); k.face([b, 23.6, z], [b, 23.6, -13], [b, 26.9, -13], [b, 26.9, z], pink, { cell: 6 });
      k.hip({ u: [a, b], o: [-15, z], y: 26.9, rise: 1.9, over: 1.4, inset: 4.6, m: roof, trim: trim }); k.box(a - 1.45, b + 1.45, 26.76, 27.2, z + 1.4, z + 1.52, trim, { cell: 9 }); k.chimney(21.5, -14.6, 25, 32.6, { w: 2.3, m: M.brick("#8d5140") });
    });
    k.spot("tree", 4, -108, { y: 0, kind: "maple", h: 42 }); k.spot("person", 24, F + 3.6, { y: G, turn: 20 });
    });
  });

  // The slate-grey farmhouse: a plain box with its long side to the street and a small boxed-in entry, on a raised lawn.
  // The wide drive up to the lot behind it is on its right.
  T.model("grey-house-817-melrose", { w: 61, h: 30, d: 80, cell: 3.4 }, function (k) {
    k.plot = [-8, 69, 0, 32]; apart(k);
    var F = -27, H = 5.5, W = 36, D = 24, G = 2.4, E = G + 18.3, i, one = { cell: 40 };
    var sid = M.metal("#7d838e", { rib: 0.45, rough: 0.95, across: true }), trim = M.paint("#e8e7e2", { rough: 0.6, grime: 0.3 }), sash = M.paint("#e2e1dc", { rough: 0.5 }), roof = M.shingle("#6c6f78", { h: 0.45, vary: 0.4 }), conc = M.paint("#a29c90", { rough: 0.9, grime: 0.6 }), base = M.paint("#7d786e", { rough: 0.95, grime: 0.6 }), dark = M.paint("#1c1d1f", { rough: 0.5 });
    lot(k, { w: 47, y: G, bank: 5.5, back: 80, side: 3, steps: [15.6, 20], path: [[17.8, -5.5], [17.8, F + 4]] }); drive(k, 45, 61, G - 0.12, 24, 80);

    // the front: four tall windows above, one at each end below
    k.box(H, H + W, G - 0.2, G + 0.75, F, F + 0.06, base, { cell: 8 });
    k.fine(2, function () { dress(k, { u: [H, H + W], y: [G + 0.75, E], o: F, m: sid }, [
      { u: H + 4.4, y: G + 12.5, w: 2.75, h: 4.6, lit: 1.1, hue: 0.3, blind: 3 }, { u: H + 11.2, y: G + 11.8, w: 2.3, h: 5.3, lit: 0, blind: 1 }, { u: H + 21.2, y: G + 11.8, w: 2.3, h: 5.3, lit: 0.85, hue: 0.35, blind: 0 }, { u: H + 28.4, y: G + 12.5, w: 2.75, h: 4.6, lit: 0.95, hue: 0.5, blind: 2 },
      { u: H + 4.3, y: G + 2.9, w: 2.85, h: 5.7, lit: 1.0, hue: 0.4, blind: 1 }, { u: H + 28.6, y: G + 2.9, w: 2.85, h: 5.7, lit: 1.25, hue: 0.1, blind: 3 }
    ], sash, trim); }); cooling(k, H + 22.35, G + 11.8, F);
    [H, H + W - 0.5].forEach(function (u) { k.box(u, u + 0.5, G + 0.4, E, F, F + 0.13, trim, { cell: 9 }); }); k.box(H, H + W, E - 0.75, E, F, F + 0.1, trim, { cell: 9 });

    // the entry: a box four feet deep with a pair of windows, its door in the left side, a low roof with a white edge
    var a = H + 17.4, b = H + 26.3, P = F + 4.4, T1 = G + 9.7;
    dress(k, { u: [a, b], y: [G + 0.5, T1], o: P, m: sid }, [{ u: a + 1.75, y: G + 2.5, n: 2, w: 2.5, h: 5.9, lit: 1.2, hue: 0.35, blind: 3 }], sash, trim); k.box(a, a + 0.4, G + 0.3, T1, P, P + 0.13, trim, { cell: 9 }); k.box(b - 0.4, b, G + 0.3, T1, P, P + 0.13, trim, { cell: 9 }); k.box(a, b, G - 0.2, G + 0.5, P - 1, P + 0.02, base, { cell: 8 });
    k.at({ at: [a, 0, F], turn: -90 }, function () { k.wall({ u: [0, 4.4], y: [G + 0.3, T1], m: sid, holes: [{ u: 0.75, y: G + 0.75, w: 2.95, h: 6.9, deep: 0.2, m: trim }] }); k.door({ u: 0.75, y: G + 0.75, w: 2.95, h: 6.9, o: -0.08, m: M.paint("#d9d8d2"), frame: trim, panes: 0.45, lit: 1.1 }); }); k.face([b, G, P], [b, G, F], [b, T1, F], [b, T1, P], sid);
    k.box(a - 1.7, b + 0.6, T1, T1 + 0.75, F, P + 0.9, trim, { all: true, skip: "back top", cell: 6 }); k.group(function () { var q = [a - 1.7, b + 0.6, P + 0.9], t = T1 + 0.75; k.face([q[0], t, q[2]], [q[1], t, q[2]], [q[1] - 2.2, t + 1.0, F], [q[0] + 2.2, t + 1.0, F], roof, { cell: 5 }); k.face([q[0], t, F], [q[0], t, q[2]], [q[0] + 2.2, t + 1.0, F], [q[0] + 2.2, t + 1.0, F], roof); k.face([q[1], t, q[2]], [q[1], t, F], [q[1] - 2.2, t + 1.0, F], [q[1] - 2.2, t + 1.0, F], roof); });
    k.box(H + 8.6, a + 0.2, G - 0.2, G + 0.32, F, F + 5.2, conc, { cell: 4 }); k.box(a - 3.4, a, G + 0.32, G + 0.74, F, F + 4.2, conc, { cell: 4 }); porch(k, a - 0.85, T1 - 0.25, F + 2.2, 0.13); k.lantern(H + 12.2, G + 8.1, F, { size: 0.8, power: 0.10 });

    // left end: a window on each floor, corner boards, the louvre in the gable
    k.at({ at: [H, 0, F - D], turn: -90 }, function () {
      k.box(0, D, G - 0.2, G + 0.75, 0, 0.06, base, { cell: 8 }); dress(k, { u: [0, D], y: [G + 0.75, E], m: sid }, [{ u: 5.2, y: G + 12.3, w: 2.6, h: 4.7, lit: 0, blind: 3 }, { u: 16.2, y: G + 12.3, w: 2.6, h: 4.7, lit: 1.0, hue: 0.25, blind: 1 }, { u: 5.2, y: G + 2.9, w: 2.7, h: 5.5, lit: 1.1, hue: 0.6, blind: 2 }, { u: 16.2, y: G + 2.9, w: 2.7, h: 5.5, lit: 0, blind: 1 }], sash, trim);
      k.box(0, 0.5, G + 0.4, E, 0, 0.13, trim, { cell: 9 }); k.box(D - 0.5, D, G + 0.4, E, 0, 0.13, trim, { cell: 9 }); k.box(10.9, 13.1, E + 2.4, E + 4.9, 0.02, 0.14, trim, one); for (i = 0; i < 6; i++) k.box(11.1, 12.9, E + 2.6 + i * 0.36, E + 2.8 + i * 0.36, 0.14, 0.2, dark, one); cooling(k, 6.5, G + 2.9, 0); 
    });
    pitched(k, { both: true, u: [H, H + W], o: [F - D, F], y: E, rise: 8.2, over: 0.95, m: roof, gable: sid, ridge: "u", thick: 0.45, trim: trim }); k.box(H - 0.9, H + W + 0.9, E - 0.35, E + 0.05, F + 0.85, F + 1.25, trim, { cell: 9 }); k.vent(H + 9, F - 16, E + 5.3, 0.6); k.vent(H + 25, F - 15.5, E + 5.6, 0.6);
    k.face([H + W, G, F], [H + W, G, F - D], [H + W, E, F - D], [H + W, E, F], sid, { cell: 9 }); k.face([H + W, G, F - D], [H, G, F - D], [H, E, F - D], [H + W, E, F - D], sid, { cell: 16 });

    // electric meter and its pipe, a yard light over the drive, the drain at the corner
    spout(k, H + 0.75, F + 0.13, G, E, trim);
    // what is round the house on a game day
    k.group(function () { var t = M.paint("#7b8387", { rough: 0.6 }), w = M.paint("#e6e6e2", { rough: 0.5 }); [[46.4, F - 9, "#7b8387"], [46.4, F - 13.6, "#6f8b76"]].forEach(function (p) { t = M.paint(p[2], { rough: 0.6 }); k.box(p[0] - 1.8, p[0] + 1.8, G - 0.1, G + 7.0, p[1] - 1.8, p[1] + 1.8, t, { cell: 40 }); k.box(p[0] - 1.9, p[0] + 1.9, G + 7.0, G + 7.5, p[1] - 1.9, p[1] + 1.9, w, { cell: 40 }); k.box(p[0] - 1.3, p[0] + 1.3, G + 0.3, G + 6.6, p[1] + 1.8, p[1] + 1.88, M.paint("#969d9f", { rough: 0.6 }), one); }); });
    cooler(k, H + 10.6, F + 1.4, 4, "#a3261d", G + 0.32); camp(k, H + 7.6, F + 3.8, 24, M.cloth("#202227"), G); camp(k, H + 4.5, F + 3.5, -14, M.cloth("#d9a022"), G); [[H + 2.2, 1.1], [H + 29.4, 1.2], [H + 33.4, 1.0]].forEach(function (s) { shrub(k, s[0], F + 1.6, G, s[1], s[1] * 0.85); });

    [[H + 14, F + 6, 20], [H + 6.4, F + 5.6, 160], [H + 23, F + 9, 200], [H + 31, F + 8, 170]].forEach(function (p) { k.spot("person", p[0], p[1], { y: G, turn: p[2] }); }); k.spot("tree", 3, -68, { y: G, kind: "oak", h: 46 }); k.spot("tree", 36, -74, { y: G, kind: "elm", h: 40 }); k.spot("car", 53, -52, { y: G - 0.12, turn: 8 }); k.spot("car", 54, -72, { y: G - 0.12, turn: -4 });
  });

  // The white cottage under the rust-red roof, last before the tracks: a steep main block whose left end, with the side door, faces
  // the drive, and a gabled wing toward the street. Two columns of arborvitae stand close against its right side.
  T.model("red-roof-cottage-melrose", { w: 60, h: 30, d: 80, cell: 3.3 }, function (k) {
    k.plot = [-8, 68, 0, 32]; apart(k);
    var G = 1.9, X = 7.5, W = 33, F = -26, A = F - 12.5, B = A - 20, E = G + 9.5, wu = X + 2.5, wv = X + 16.6, Q = F - 3.5, qv = X + 23.5, i, one = { cell: 40 };
    var sid = M.metal("#efece2", { rib: 0.5, rough: 0.95, across: true }), trim = M.paint("#f1efe7", { rough: 0.55, grime: 0.25 }), sash = M.paint("#dedbd2", { rough: 0.5 }), roof = M.shingle("#8a6358", { h: 0.45, vary: 0.35 }), brick = M.brick("#91493a"), conc = M.paint("#a39d92", { rough: 0.9, grime: 0.6 }), base = M.paint("#8d887d", { rough: 0.95, grime: 0.6 });
    k.at({ at: [4, 0, 0] }, function () { lot(k, { w: 56, y: G, bank: 9, back: 80, side: 3, steps: [X + 15, X + 18], path: [[X + 16.5, -9], [X + 16.5, F + 0.6]] }); }); drive(k, 0, 5.6, G - 0.06, 25, 80);

    // the end toward the drive: a window each side of the door, one more up in the peak
    k.at({ at: [X, 0, B], turn: -90 }, function () {
      k.box(0, 20, G - 0.3, G + 0.6, 0, 0.05, base, { cell: 9 }); var p = 9.3, q = 12.2;
      dress(k, { u: [0, 20], y: [G + 0.6, E], m: sid, holes: [{ u: p, y: G + 0.75, w: 2.9, h: 6.8, deep: 0.25, m: trim }] }, [{ u: 3.9, y: G + 4.1, w: 1.8, h: 3.6, lit: 0, blind: 1 }, { u: 15.0, y: G + 4.3, w: 1.8, h: 3.4, lit: 1.1, hue: 0.3, blind: 3 }], sash, trim); k.door({ u: p, y: G + 0.75, w: 2.9, h: 6.8, o: -0.1, m: M.paint("#e6e2d6"), frame: trim, panes: 0.5, lit: 1.1 });
      peak(k, 0, 20, E, 10.4, 5.2, sid, [{ u: 9.0, y: E + 0.9, w: 2.0, h: 3.0, lit: 0.95, hue: 0.45, blind: 2 }], sash, trim);
      k.box(8.6, 12.9, G - 0.2, G + 0.55, 0, 2.7, conc, { cell: 4 }); k.box(8.3, 13.2, G - 0.2, G + 0.2, 2.7, 4.0, conc, { cell: 4 });
      pitched(k, { u: [8.5, 13.0], o: [0, 2.5], y: G + 8.0, rise: 1.9, over: 0.25, m: roof, gable: trim, ridge: "o", thick: 0.2, trim: trim }); [8.75, 12.6].forEach(function (u) { k.face([u, G + 6.2, 0.02], [u + 0.18, G + 6.2, 0.02], [u + 0.18, G + 7.9, 2.2], [u, G + 7.9, 2.2], trim, one); k.face([u, G + 6.2, 0.02], [u, G + 7.7, 2.3], [u, G + 7.95, 2.3], [u, G + 6.6, 0.02], trim, one); }); porch(k, 10.75, G + 7.75, 1.4, 0.10);
      k.box(19.55, 20, G + 0.3, E, 0, 0.12, trim, { cell: 9 }); k.box(0, 0.45, G + 0.3, E, 0, 0.12, trim, { cell: 9 }); k.group(function () { k.box(6.0, 7.9, G, G + 3.2, 0.5, 2.4, M.paint("#23362c", { rough: 0.6 }), one); k.box(5.9, 8.0, G + 3.2, G + 3.45, 0.4, 2.55, M.paint("#1c2c24", { rough: 0.5 }), one); });
    });
    // the street side of the main block, the wing in front of it
    k.box(X, wu, G - 0.3, G + 0.6, A, A + 0.05, base, { cell: 9 }); k.wall({ u: [X, wu], y: [G + 0.6, E], o: A, m: sid }); k.box(X, X + 0.45, G + 0.3, E, A, A + 0.12, trim, { cell: 9 }); k.face([qv, G, A], [X + W, G, A], [X + W, E, A], [qv, E, A], sid);
    // the second gable with the front door in it, close behind the wing
    k.wall({ u: [wv, qv], y: [G + 0.6, E], o: Q, m: sid, holes: [{ u: X + 19, y: G + 1.1, w: 3, h: 7, deep: 0.2, m: trim }] }); k.box(wv, qv, G - 0.3, G + 0.6, Q, Q + 0.05, base, { cell: 9 }); k.door({ u: X + 19, y: G + 1.1, w: 3, h: 7, o: Q - 0.08, m: trim, frame: trim, panes: 0 }); boards(k, X + 19, G + 1.12, 1, 3, 7, trim, Q);
    k.group(function () { var du = X + 19.5, dy = G + 4.7; k.box(du, du + 2, dy, dy + 2.8, Q - 0.02, Q + 0.03, M.glaze("#c8b48c", { bay: 2, floor: 3, lit: 0.8 }), one); [0.62, 1.29].forEach(function (d) { k.box(du + d, du + d + 0.09, dy, dy + 2.8, Q, Q + 0.07, trim, one); }); k.box(du, du + 2, dy + 1.35, dy + 1.45, Q, Q + 0.07, trim, one); k.box(du, du + 2, G + 1.7, G + 4.3, Q - 0.02, Q + 0.03, M.paint("#4a4a52", { rough: 0.7 }), one); k.box(X + 17.2, X + 23.6, G - 0.1, G + 1.05, Q, Q + 3.2, conc, { cell: 4 }); k.box(X + 17.2, X + 23.6, G - 0.1, G + 0.5, Q + 3.2, Q + 4.4, conc, { cell: 4 }); });
    k.face([qv, G, Q], [qv, G, A], [qv, E, A], [qv, E, Q], sid, { cell: 6 }); k.box(qv - 0.4, qv, G + 0.3, E, Q, Q + 0.12, trim, { cell: 9 }); pitched(k, { u: [X + 3, qv], o: [A - 10, Q], y: E, rise: 10.4, over: 0.6, m: roof, gable: sid, ridge: "o", thick: 0.4, trim: trim }); porch(k, X + 20.5, G + 9.1, Q + 0.7, 0.12);
    k.box(wu, wv, G - 0.3, G + 0.6, F, F + 0.05, base, { cell: 9 }); k.fine(1.8, function () { dress(k, { u: [wu, wv], y: [G + 0.6, E], o: F, m: sid }, [{ u: wu + 4.45, y: G + 3.7, n: 2, w: 2.43, h: 4.5, cols: 3, rows: 2, lit: 1.15, hue: 0.4, blind: 2 }], sash, trim); }); [wu, wv - 0.45].forEach(function (u) { k.box(u, u + 0.45, G + 0.3, E, F, F + 0.12, trim, { cell: 9 }); });
    k.at({ at: [wu, 0, A], turn: -90 }, function () { dress(k, { u: [0, 12.5], y: [G - 0.2, E], m: sid }, [{ u: 4.6, y: G + 5.7, w: 4.8, h: 2.3, cols: 4, rows: 2, kind: "fixed", lit: 1.1, hue: 0.15, blind: 2 }], sash, trim); k.box(12.05, 12.5, G + 0.3, E, 0, 0.12, trim, { cell: 9 }); spout(k, 11.6, 0.12, G, E, trim); }); k.face([wv, G, F], [wv, G, Q], [wv, E, Q], [wv, E, F], sid, { cell: 4 });
    pitched(k, { both: true, u: [X, X + W], o: [B, A], y: E, rise: 10.4, over: 0.7, m: roof, ridge: "u", thick: 0.4, trim: trim }); pitched(k, { u: [wu, wv], o: [A - 8.6, F], y: E, rise: 6.3, over: 0.7, m: roof, gable: sid, glow: 1.9, ridge: "o", thick: 0.4, trim: trim });
    k.group(function () { var c = (wu + wv) / 2; k.face([c - 1.15, E + 3.9, F + 0.06], [c + 1.15, E + 3.9, F + 0.06], [c, E + 5.0, F + 0.06], [c, E + 5.0, F + 0.06], M.paint("#4a4a48"), one); for (i = 0; i < 3; i++) k.box(c - 0.95 + i * 0.28, c + 0.95 - i * 0.28, E + 4.0 + i * 0.3, E + 4.1 + i * 0.3, F + 0.06, F + 0.14, trim, one); }); k.box(X - 0.7, wu - 0.6, E - 0.42, E - 0.05, A + 0.62, A + 0.98, trim, { cell: 9 }); spout(k, X + 0.7, A + 0.12, G, E, trim); k.vent(X + 8, A - 8, E + 6.8, 0.6);
    // right end with the wide chimney, plain back
    k.face([X + W, G, A], [X + W, G, B], [X + W, E, B], [X + W, E, A], sid, { cell: 9 }); k.face([X + W, E, A], [X + W, E, B], [X + W, E + 10.4, B + 10], [X + W, E + 10.4, B + 10], sid, { cell: 9 }); k.box(X + W, X + W + 1.9, G - 0.3, E + 1.5, B + 7.2, B + 12.8, brick, { all: true }); k.box(X + W - 0.2, X + W + 1.8, E + 1.5, E + 12.6, B + 8.1, B + 11.9, brick, { all: true }); k.box(X + W - 0.45, X + W + 2.05, E + 12.6, E + 13.0, B + 7.85, B + 12.15, conc, { all: true }); [9.1, 10.9].forEach(function (z) { k.lathe([[0.42, E + 13], [0.38, E + 14.1]], X + W + 0.8, B + z, M.paint("#9c5a40"), { n: 7 }); }); k.smoke(X + W + 0.8, E + 14.3, B + 9.1, 0.9);
    k.face([X + W, G, B], [X, G, B], [X, E, B], [X + W, E, B], sid, { cell: 16 });

    // what grows round it: a big clipped bush, the evergreens, a low hedge under the window
    var bs = "#41552b"; shrub(k, wu + 3.0, F + 1.7, G, 1.2, 0.95, bs); shrub(k, wv - 3.4, F + 1.6, G, 1.05, 0.85, bs);
    column(k, X + 26.2, F - 0.5, G, 33.5, 3.3); column(k, X + 29.6, F - 1.2, G, 30.5, 3.3);
    // the edge of the lawn kept clear with cones, chairs on the grass, a flag at the corner
    k.group(function () { [[9.4, -9.5], [18.5, -8.6]].forEach(function (c) { var y = G * 0.93; k.box(c[0] - 0.6, c[0] + 0.6, y, y + 0.1, c[1] - 0.6, c[1] + 0.6, M.paint("#1b1b1b"), one); k.lathe([[0.42, y + 0.1], [0.3, y + 0.85]], c[0], c[1], M.paint("#c8511d", { rough: 0.7 }), { n: 6 }); k.lathe([[0.3, y + 0.85], [0.22, y + 1.35]], c[0], c[1], M.paint("#e8e4da", { rough: 0.5 }), { n: 6 }); k.lathe([[0.22, y + 1.35], [0.1, y + 2.1]], c[0], c[1], M.paint("#c8511d", { rough: 0.7 }), { n: 6 }); }); });
    k.group(function () { var y = E - 0.75; k.box(wu + 0.9, wu + 1.3, y - 0.2, y + 0.2, F, F + 0.35, trim, one); [-0.45, 0.45].forEach(function (d) { k.at({ at: [wu + 1.1 + d, y - 0.05, F + 0.45], lean: 38, turn: d * 40 }, function () { k.lathe([[0.1, 0], [0.24, 0.3], [0.26, 0.5]].map(function (r) { return [r[0], -r[1]]; }).reverse(), 0, 0, trim, { n: 7 }); k.face([-0.2, -0.52, -0.2], [0.2, -0.52, -0.2], [0.2, -0.52, 0.2], [-0.2, -0.52, 0.2], M.light("#fff0d4", 9), one); }); }); }); k.light(wu + 1.1, E - 1.4, F + 2.3, "#ffeccc", 0.27, { down: true, r: 0.7 }); k.halo(wu + 1.1, E - 1.1, F + 1.2, 1.9, "#ffeccc", 0.2);
    hung(k, [wv - 0.25, G + 6.6, F + 0.12], 6.2, 44, 14, M.cloth("#e2a01c"), M.cloth("#e2a01c"), 3.6); camp(k, wu + 9.6, F + 4.4, -16, M.cloth("#202227"), G); camp(k, wu + 12.4, F + 7.0, 14, M.cloth("#7e2622"), G); cooler(k, wu + 6.6, F + 4.6, 10, "#274d86", G);
    k.spot("tree", X + 47, F - 14, { y: G, kind: "spruce", h: 47 }); k.spot("tree", X + 8, B - 12, { y: G, kind: "elm", h: 38 }); [[X - 3, B + 14, 80], [wu + 9.6, F + 4.5, -16], [wu + 5, F + 8, 150], [wu + 22, F + 11, 200]].forEach(function (p) { k.spot("person", p[0], p[1], { y: G, turn: p[2] }); });
  });

  // Two neighbours on one raised lawn with a drive between them: a low grey bungalow with a deep gabled porch, and a white
  // one-and-a-half-storey Cape with dark window frames, a gabled bay for its door and two dormers.
  T.model("white-and-grey-cottages-melrose", { w: 106, h: 28, d: 84, cell: 3.5 }, function (k) {
    k.plot = [-8, 114, 0, 32]; apart(k);
    var G = 2.3, i, one = { cell: 40 }, trim = M.paint("#eeece4", { rough: 0.55, grime: 0.25 }), sash = M.paint("#e0ddd4", { rough: 0.5 }), conc = M.paint("#a29c90", { rough: 0.9, grime: 0.6 }), red = M.brick("#8a4a3a", { mortar: 0.4 }), roof = M.shingle("#6f6b66", { h: 0.45, vary: 0.4 });
    lot(k, { w: 49, y: G, bank: 5.5, back: 84, side: 3, steps: [22.0, 26.2], path: [[24.1, -5.5], [24.1, -23.4]] }); k.at({ at: [56, 0, 0] }, function () { lot(k, { w: 50, y: G, bank: 5.5, back: 84, side: 3, steps: [7.4, 11.6], path: [[9.5, -5.5], [9.5, -10.5], [25.1, -15.5], [25.1, -20]], wide: 3.6 }); }); drive(k, 47, 58, G - 0.1, 24, 84);

    // ---- the grey bungalow
    (function () {
      var X = 6.5, W = 35, F = -30, D = 40, Y = G + 2.1, E = Y + 8.5, L = X + 10.8, R = X + 24.3, P = F + 3, sid = M.metal("#c9c6c0", { rib: 0.45, rough: 0.95, across: true }), floor = M.boards("#8a857c", { h: 0.45 });
      k.box(X, X + W, G - 0.3, Y, F, F + 0.08, red, { cell: 7 });
      dress(k, { u: [X, X + W], y: [Y, E], o: F, m: sid, holes: [{ u: X + 14.5, y: Y + 0.05, w: 6.2, h: 6.9, deep: 0.2, m: trim }] }, [{ u: X + 3.4, y: Y + 2.0, n: 2, w: 2.0, h: 4.6, lit: 1.1, hue: 0.35, blind: 2 }, { u: X + 26.5, y: Y + 1.9, n: 3, w: 2.0, h: 4.7, lit: 1.05, hue: 0.25, blind: 3 }], sash, trim, true);
      // one white door in the middle with a row of small panes at its top, a strip of five panes on each side
      k.door({ u: X + 16.1, y: Y + 0.05, w: 3.0, h: 6.8, o: F - 0.1, m: M.paint("#e4e1d6"), frame: trim, panes: 0 }); k.group(function () { var lit = M.light("#e8c890", 0.55); k.box(X + 16.5, X + 18.7, Y + 5.6, Y + 6.3, F - 0.1, F + 0.02, lit, one); for (i = 1; i < 4; i++) k.box(X + 16.46 + i * 0.55, X + 16.54 + i * 0.55, Y + 5.6, Y + 6.3, F, F + 0.05, trim, one); [X + 14.95, X + 19.55].forEach(function (u) { k.box(u - 0.45, u + 1.15, Y + 0.05, Y + 6.95, F - 0.14, F - 0.04, trim, one); k.box(u, u + 0.7, Y + 1.3, Y + 6.5, F - 0.06, F, lit, one); for (i = 1; i < 5; i++) k.box(u, u + 0.7, Y + 1.26 + i * 1.04, Y + 1.34 + i * 1.04, F - 0.02, F + 0.04, trim, one); }); });
      // the small portico in the middle: brick blocks, posts in pairs, a flat arch in a sided gable
      k.box(L, R, G - 0.3, Y - 0.12, F, P, red, { cell: 6 }); k.box(L - 0.15, R + 0.15, Y - 0.14, Y + 0.02, F, P + 0.18, floor, { cell: 5 }); [[L, L + 3], [R - 3, R]].forEach(function (s) { k.box(s[0], s[1], E - 1.0, E + 0.02, P - 0.6, P, sid, { all: true, cell: 9 }); }); k.arch(L + 3, R - 3, E - 1.0, 0.95, 0.3, P - 0.6, P, trim); k.box(L, L + 0.45, E - 0.95, E - 0.05, F, P - 0.5, trim, { cell: 9 }); k.box(R - 0.45, R, E - 0.95, E - 0.05, F, P - 0.5, trim, { cell: 9 }); k.face([L, E - 0.12, F], [R, E - 0.12, F], [R, E - 0.12, P], [L, E - 0.12, P], M.boards("#e2dfd4", { h: 0.4 }), { cell: 5 });
      k.group(function () { [L + 0.35, L + 2.2, R - 2.2, R - 0.35].forEach(function (u) { k.box(u - 0.2, u + 0.2, Y, E - 1.0, P - 0.5, P - 0.1, trim, { all: true, skip: "top bottom", cell: 4 }); k.box(u - 0.3, u + 0.3, Y, Y + 0.3, P - 0.6, P, trim, one); k.box(u - 0.3, u + 0.3, E - 1.2, E - 0.95, P - 0.6, P, trim, one); }); });
      fence(k, [L + 0.35, P - 0.3], [L + 2.2, P - 0.3], Y + 0.05, 2.7, trim, { gap: 0.42, r: 0.045, post: 90, rails: [0.3, 2.66] }); fence(k, [R - 2.2, P - 0.3], [R - 0.35, P - 0.3], Y + 0.05, 2.7, trim, { gap: 0.42, r: 0.045, post: 90, rails: [0.3, 2.66] });
      k.at({ at: [0, G, P] }, function () { k.steps({ u: [X + 13.8, X + 21.4], y: Y - G - 0.1, out: 3.5, n: 5, m: conc }); }); [X + 13.8, X + 21.4].forEach(function (u) { k.rail({ from: [u, P + 3.5], to: [u, P], y: G, y2: Y, h: 2.8, m: trim, gap: 0.9 }); });
      pitched(k, { u: [L, R], o: [F - 13.5, P], y: E, rise: 3.8, over: 0.75, m: roof, gable: sid, ridge: "o", thick: 0.42, trim: trim }); pitched(k, { both: true, u: [X, X + W], o: [F - D, F], y: E, rise: 6.4, over: 1.5, m: roof, gable: sid, ridge: "u", thick: 0.42, trim: trim });
      porch(k, X + 17.6, E - 0.45, F + 1.6, 0.09);
      // left end, a guess: no photo shows it
      k.at({ at: [X, 0, F - D], turn: -90 }, function () { k.box(0, D, G - 0.3, Y, 0, 0.08, red, { cell: 7 }); dress(k, { u: [0, D], y: [Y, E], m: sid }, [{ u: 6, y: Y + 2.6, w: 2.4, h: 4.0, lit: 0, blind: 3 }, { u: 17.5, y: Y + 3.6, w: 2.4, h: 2.8, lit: 1.1, hue: 0.7, blind: 1 }, { u: 29, y: Y + 2.2, n: 2, w: 2.4, h: 4.4, lit: 1.05, hue: 0.4, blind: 2 }], sash, trim); k.box(D - 0.45, D, Y, E, 0, 0.12, trim, { cell: 9 }); k.box(18.9, 21.1, E + 2.5, E + 4.2, 0.02, 0.12, trim, one); for (i = 0; i < 4; i++) k.box(19.1, 20.9, E + 2.7 + i * 0.36, E + 2.86 + i * 0.36, 0.12, 0.17, M.paint("#55534f"), one); });
      k.box(X + W - 0.45, X + W, Y, E, F, F + 0.12, trim, { cell: 9 }); spout(k, X + W - 0.8, F + 0.12, G, E, trim); k.box(X - 1.4, L - 0.8, E - 0.5, E - 0.1, F + 1.35, F + 1.7, trim, { cell: 9 }); k.box(R + 0.8, X + W + 1.4, E - 0.5, E - 0.1, F + 1.35, F + 1.7, trim, { cell: 9 });
      k.face([X + W, G, F], [X + W, G, F - D], [X + W, E, F - D], [X + W, E, F], sid, { cell: 10 }); k.face([X + W, G, F - D], [X, G, F - D], [X, E, F - D], [X + W, E, F - D], sid, { cell: 16 }); k.chimney(X + 5.5, F - 23, E + 4, E + 9.2, { w: 2.2, m: M.brick("#5c3a31") }); k.vent(X + 33, F - 13, E + 4.0, 0.6);
      var gr = "#4d5e2f"; shrub(k, X - 0.3, F + 5.4, G, 2.7, 2.1, gr, "small"); shrub(k, X + 26.4, F + 1.8, G, 1.2, 0.9); shrub(k, X + 30.6, F + 1.7, G, 1.35, 1.0); shrub(k, X + 33.8, F + 1.8, G, 1.0, 0.8); shrub(k, X + 6.6, F + 1.8, G, 1.1, 0.9);
      [[X + 15.5, F + 1.6, 20], [X + 10, P + 7, 170]].forEach(function (p) { k.spot("person", p[0], p[1], { y: p[1] > P ? G : Y, turn: p[2] > 180 ? p[2] - 180 : p[2], pose: p[3] }); });
    })();

    // ---- the white Cape
    (function () {
      var X = 60.5, W = 41, F = -29, D = 28, Y = G + 0.8, E = G + 10.6, S = 9.8, a = X + 12.6, b = X + 28.6, P = F + 4, sid = M.metal("#f3f0e8", { rib: 0.55, rough: 0.95, across: true }), dk = M.paint("#33271f", { rough: 0.6 }), base = M.paint("#8f8a80", { rough: 0.95, grime: 0.6 }), wd = { u: 0 };
      k.box(X, X + W, G - 0.3, Y, F, F + 0.05, base, { cell: 9 }); dress(k, { u: [X, X + W], y: [Y, E], o: F, m: sid }, [{ u: X + 2.9, y: G + 3.4, n: 2, w: 2.35, h: 5.3, lit: 1.05, hue: 0.3, blind: 1, cols: 1 }, { u: X + 31.4, y: G + 3.4, n: 2, w: 2.35, h: 5.3, lit: 0, blind: 2 }], dk, dk);
      // the bay with the door
      k.fine(1.9, function () { k.wall({ u: [a, b], y: [Y, E], o: P, m: sid, holes: [{ u: a + 6.5, y: Y + 0.1, w: 3.0, h: 7.0, deep: 0.2, m: trim }] }); }); k.box(a, b, G - 0.3, Y, P, P + 0.05, base, { cell: 9 }); k.door({ u: a + 6.5, y: Y + 0.1, w: 3.0, h: 7.0, o: P - 0.12, m: M.paint("#e9e6dc"), frame: trim, panes: 0.55, lit: 1.0 }); k.face([a, G, F], [a, G, P], [a, E, P], [a, E, F], sid); k.face([b, G, P], [b, G, F], [b, E, F], [b, E, P], sid); boards(k, a + 6.5, Y + 0.12, 1, 3.0, 7.0, trim, P);
      pitched(k, { u: [a, b], o: [F - 12.4, P], y: E, rise: 8.7, over: 0.45, m: roof, gable: sid, glow: 1.9, ridge: "o", thick: 0.32, trim: dk }); pitched(k, { both: true, u: [X, X + W], o: [F - D, F], y: E, rise: S, over: 0.7, m: roof, ridge: "u", thick: 0.32, trim: dk }); k.lantern(a + 8, Y + 8.4, P, { size: 0.75, power: 0.10 }); k.box(a + 4.6, a + 11.4, G - 0.2, Y - 0.05, P, P + 4, conc, { cell: 4 }); k.box(a + 5.6, a + 10.4, G - 0.2, G + 0.35, P + 4, P + 5.1, conc, { cell: 4 });
      [[X + 3.6, X + 9.4, 1.0, 0.45], [X + 30.6, X + 36.4, 0.95, 0.2]].forEach(function (q) { dormer(k, q[0], q[1], F, E, S / 14, 3.4, 3.9, 2.85, sid, roof, trim, dk, { u: q[0] + 1.75, y: E + 2.6, w: 2.3, h: 2.7, lit: q[2], hue: q[3], blind: 3 }); });
      // left end, two dark-framed windows below, one in the peak
      k.at({ at: [X, 0, F - D], turn: -90 }, function () { k.box(0, D, G - 0.3, Y, 0, 0.05, base, { cell: 9 }); dress(k, { u: [0, D], y: [Y, E], m: sid }, [{ u: 5.2, y: G + 3.8, w: 2.2, h: 4.4, lit: 0.9, hue: 0.55, blind: 3 }, { u: 19.4, y: G + 3.8, w: 2.2, h: 4.4, lit: 0, blind: 1 }], dk, dk); peak(k, 0, D, E, S, 5.2, sid, [{ u: 12.8, y: E + 1.0, w: 2.4, h: 3.6, lit: 1.1, hue: 0.25, blind: 0 }], dk, dk); spout(k, D - 0.6, 0.02, G, E, dk); });
      k.box(X - 0.6, a - 0.5, E - 0.42, E - 0.06, F + 0.62, F + 0.96, dk, { cell: 9 }); k.box(b + 0.5, X + W + 0.6, E - 0.42, E - 0.06, F + 0.62, F + 0.96, dk, { cell: 9 }); spout(k, X + W - 0.5, F + 0.02, G, E, dk);
      k.face([X + W, G, F], [X + W, G, F - D], [X + W, E, F - D], [X + W, E, F], sid, { cell: 10 }); k.face([X + W, E, F], [X + W, E, F - D], [X + W, E + S, F - D / 2], [X + W, E + S, F - D / 2], sid, { cell: 10 }); k.face([X + W, G, F - D], [X, G, F - D], [X, E, F - D], [X + W, E, F - D], sid, { cell: 16 }); k.chimney(X + 27.4, F - 13.4, E + 7, E + 14.2, { w: 2.5, m: M.brick("#9a4b3a") });
      shrub(k, X + 2.2, F + 1.6, G, 1.0, 0.8); shrub(k, X + 6.4, F + 1.7, G, 1.2, 0.85); shrub(k, X + 28.4, F + 1.7, G, 1.25, 0.9); shrub(k, X + 33.4, F + 1.7, G, 1.1, 0.95); shrub(k, X + 38.0, F + 1.6, G, 1.0, 0.8); camp(k, X + 29.6, F + 6.4, -12, M.cloth("#d9a022"), G); camp(k, X + 32.8, F + 6.0, 10, M.cloth("#202227"), G); camp(k, X + 36, F + 6.6, 26, M.cloth("#24406e"), G); cooler(k, X + 27, F + 6.6, 14, "#24282d", G);
      hung(k, [b - 0.5, G + 7.0, P + 0.1], 6.4, 46, 14, M.cloth("#1b1b1e"), M.cloth("#e2a01c"), 3.4); [[a + 8, P + 2.6, 0], [X + 29.6, F + 6.5, -12], [X + 36, F + 6.7, 26], [X + 33, F + 10, 180]].forEach(function (p) { k.spot("person", p[0], p[1], { y: p[1] === P + 2.6 ? Y : G, turn: p[2] }); });
    })();
    k.spot("tree", 16, -80, { y: G, kind: "elm", h: 44 }); k.spot("tree", 47, -92, { y: G, kind: "maple", h: 46 }); k.spot("tree", 88, -74, { y: G, kind: "oak", h: 42 }); k.spot("car", 52.4, -44, { y: G - 0.1, turn: 90 });
  });

  // The small grey bungalow far back on its open lawn, where people gather on game days: a raised floor on rough blocks, a deep corner
  // porch with steel stairs, one hipped dormer. A line of old slabs leads to it, and there is a fire going in the grass.
  T.model("cottage-727-melrose", { w: 66, h: 28, d: 100, cell: 3.4 }, function (k) {
    k.plot = [-8, 74, -58, 32]; apart(k);
    var G = 1.7, X = 17, W = 34, F = -54, D = 40, Y = G + 3.4, E = G + 14.4, p = X + 16.6, Q = F - 7.4, i, one = { cell: 40 };
    var sid = M.metal("#a9b3ab", { rib: 0.45, rough: 0.95, across: true }), trim = M.paint("#35564f", { rough: 0.6, grime: 0.3 }), pale = M.paint("#d5d6cc", { rough: 0.6, grime: 0.3 }), roof = M.shingle("#6a6b6f", { h: 0.45, vary: 0.4 }), block = M.paint("#76726c", { rough: 0.95, grime: 0.5 }), steel = M.metal("#2a3036", { rough: 0.5 }), conc = M.paint("#a8a296", { rough: 0.9, grime: 0.7 }), floor = M.boards("#6f6a60", { h: 0.45 });
    lot(k, { w: 66, y: G, bank: 15, back: 100, side: 2.5 });
    function high(o) { return o > -6.75 ? 0.06 + (G * 0.66 - 0.06) * -o / 6.75 : o > -15 ? G * (0.66 + 0.34 * (-o - 6.75) / 8.25) : G; }
    k.group(function () { for (i = 0; i < 13; i++) { var o = -1.8 - i * 3.72, y = high(o), a = high(o + 1.5), b = high(o - 1.5), u = X - 1.5 + i * 0.16 + k.between(-0.16, 0.16), w = 1.25 + k.between(-0.12, 0.12), s = k.between(-0.12, 0.12); k.face([u - w, a + 0.1, o + 1.5 + s], [u + w, a + 0.1, o + 1.5 - s], [u + w, b + 0.12, o - 1.5 - s], [u - w, b + 0.12, o - 1.5 + s], conc, { cell: 4 }); k.face([u - w, a - 0.06, o + 1.5 + s], [u + w, a - 0.06, o + 1.5 - s], [u + w, a + 0.1, o + 1.5 - s], [u - w, a + 0.1, o + 1.5 + s], conc, one); } });

    // rough block base, dark band, walls: porch open at the left, one big window at the right
    k.box(X, X + W, G - 0.3, Y - 0.35, F, F + 0.14, block, { cell: 6 }); k.box(X - 0.05, X + W + 0.05, Y - 0.35, Y + 0.1, F, F + 0.22, trim, { cell: 9 });
    dress(k, { u: [p, X + W], y: [Y + 0.1, E], o: F, m: sid }, [{ u: X + 23.6, y: Y + 2.1, w: 4.4, h: 6.2, kind: "fixed", lit: 1.2, hue: 0.3, blind: 0 }], trim, trim); k.wall({ u: [X, p], y: [Y + 8.9, E], o: F, m: sid }); k.wall({ u: [X + 5.2, p], y: [Y + 0.1, Y + 1.7], o: F, m: sid }); k.box(X + 5.2, p, Y + 1.7, Y + 1.95, F - 0.3, F + 0.16, trim, { all: true, cell: 9 }); k.box(X, X + 0.85, Y + 0.1, Y + 8.9, F - 0.8, F, sid, { all: true, cell: 9 }); k.box(X + 5.2, X + 6.0, Y + 0.1, Y + 8.9, F - 0.8, F, sid, { all: true, cell: 9 }); k.box(X, p, Y + 8.6, Y + 8.95, F - 0.7, F + 0.12, trim, { all: true, cell: 9 }); k.box(X, X + W, E - 0.55, E, F, F + 0.12, trim, { cell: 9 });
    k.face([X, Y, F], [p, Y, F], [p, Y, Q], [X, Y, Q], floor, { cell: 5 }); k.face([X, Y + 8.9, Q], [p, Y + 8.9, Q], [p, Y + 8.9, F], [X, Y + 8.9, F], pale, { cell: 5 }); k.face([p, Y, Q], [p, Y, F], [p, Y + 9, F], [p, Y + 9, Q], sid);
    dress(k, { u: [X, p], y: [Y, Y + 8.9], o: Q, m: sid, holes: [{ u: X + 5.6, y: Y + 0.05, w: 3, h: 6.9, deep: 0.2, m: pale }] }, [{ u: X + 10.4, y: Y + 2.2, n: 2, w: 2.0, h: 4.6, lit: 1.1, hue: 0.45, blind: 2 }], pale, pale); k.door({ u: X + 5.6, y: Y + 0.05, w: 3, h: 6.9, o: Q - 0.1, m: M.paint("#2f4f49"), frame: pale, panes: 0.4, lit: 1 }); porch(k, X + 9.6, Y + 8.5, F - 3.6, 0.17, "#ffd59a"); couch(k, X + 13.0, F - 2.4, 180, "#5b6b52", Y); k.group(function () { [[X + 7.6, "#a0421f"], [X + 9.2, "#c2761c"]].forEach(function (t) { k.ball([t[0], Y + 2.3, F - 0.05], 0.42, M.paint(t[1], { rough: 0.5 }), { n: 7 }); }); });
    // the steel stairs, turned a little toward the drive
    k.at({ at: [X + 3.1, G, F], turn: -24 }, function () { k.group(function () { for (i = 0; i < 6; i++) k.box(-1.95, 1.95, (i + 1) * 0.55 - 0.1, (i + 1) * 0.55, 4.9 - i * 0.92, 5.85 - i * 0.92, steel, { all: true, cell: 40 }); [-2.0, 2.0].forEach(function (u) { k.face([u, 0, 5.9], [u, 3.2, 0.2], [u, 3.5, 0.2], [u, 0.35, 5.9], steel, one); k.box(u - 0.06, u + 0.06, 0, 3.3, 5.6, 5.72, steel, { all: true, cell: 40 }); k.box(u - 0.06, u + 0.06, 3, 6.6, 0.3, 0.42, steel, { all: true, cell: 40 }); [1.7, 3.2].forEach(function (h) { k.face([u, h, 5.7], [u, 3.3 + h, 0.3], [u, 3.42 + h, 0.3], [u, h + 0.12, 5.7], steel, one); k.face([u - 0.06, h + 0.12, 5.7], [u + 0.06, h + 0.12, 5.7], [u + 0.06, 3.42 + h, 0.3], [u - 0.06, 3.42 + h, 0.3], steel, one); }); }); }); });

    // left side, half of it the open end of the porch
    k.at({ at: [X, 0, F - D], turn: -90 }, function () { k.box(0, D, G - 0.3, Y - 0.35, 0, 0.14, block, { cell: 6 }); k.box(0, D, Y - 0.35, Y + 0.1, 0, 0.22, trim, { cell: 9 }); var c = D - 7.4; dress(k, { u: [0, c], y: [Y + 0.1, E], m: sid }, [{ u: 5, y: Y + 2.8, w: 2.6, h: 4.8, lit: 0, blind: 3 }, { u: 14.4, y: Y + 2.8, n: 2, w: 2.5, h: 4.8, lit: 0.95, hue: 0.6, blind: 1 }, { u: 26.2, y: Y + 3.6, w: 2.4, h: 3.4, lit: 1.1, hue: 0.2, blind: 3 }], trim, trim); k.wall({ u: [c, D], y: [Y + 8.9, E], m: sid }); k.wall({ u: [c, D], y: [Y + 0.1, Y + 1.7], m: sid }); k.box(c, D, Y + 1.7, Y + 1.95, -0.3, 0.16, trim, { cell: 9 }); k.box(0, D, E - 0.55, E, 0, 0.12, trim, { cell: 9 }); });
    k.fine(9, function () { k.hip({ u: [X, X + W], o: [F - D, F], y: E, rise: 11, over: 1.3, m: roof, trim: trim }); }); k.box(X - 1.3, X + W + 1.3, E - 0.35, E + 0.1, F + 1.28, F + 1.42, trim, { cell: 9 }); k.box(X - 1.42, X - 1.28, E - 0.35, E + 0.1, F - D, F + 1.42, trim, { cell: 9 });
    // the dormer: two square windows under a hipped cap
    var a = X + 10.8, b = X + 23.2, z = F - 3.0; dress(k, { u: [a, b], y: [E + 1.4, E + 6.6], o: z, m: sid }, [{ u: a + 1.7, y: E + 2.5, w: 3.6, h: 3.6, cols: 2, rows: 1, lit: 0.95, hue: 0.35, blind: 1 }, { u: a + 7.1, y: E + 2.5, w: 3.6, h: 3.6, cols: 2, rows: 1, lit: 0, blind: 3 }], trim, trim); k.face([a, E + 1.2, z - 9], [a, E + 1.2, z], [a, E + 6.6, z], [a, E + 6.6, z - 9], sid, { cell: 6 }); k.face([b, E + 1.2, z], [b, E + 1.2, z - 9], [b, E + 6.6, z - 9], [b, E + 6.6, z], sid, { cell: 6 }); k.fine(9, function () { k.hip({ u: [a, b], o: [z - 12.4, z], y: E + 6.6, rise: 3.5, over: 1.0, m: roof, trim: pale }); }); k.box(a - 1, b + 1, E + 6.3, E + 6.72, z + 0.98, z + 1.1, trim, { cell: 9 });
    k.chimney(X + 23.5, F - 22, E + 6, E + 11.6, { w: 2.1, m: M.brick("#7a4738") }); k.group(function () { k.at({ at: [X + W - 3.4, E + 2.0, F - 1.6], turn: 32, lean: -28 }, function () { k.lathe([[0.02, 0], [0.7, 0.1], [1.05, 0.32]], 0, 0, M.paint("#7c8084", { rough: 0.5 }), { n: 9 }); }); k.rod([X + W - 3.4, E + 0.6, F - 1.6], [X + W - 3.4, E + 2.1, F - 1.6], 0.06, steel, { n: 4 }); });
    k.face([X + W, G, F], [X + W, G, F - D], [X + W, E, F - D], [X + W, E, F], sid, { cell: 10 }); k.face([X + W, G, F - D], [X, G, F - D], [X, E, F - D], [X + W, E, F - D], sid, { cell: 16 }); [[X + 20, 1.2], [X + 29.6, 1.35], [X + 32.6, 1.05]].forEach(function (s) { shrub(k, s[0], F + 1.7, G, s[1], s[1] * 0.9); });

    // the lawn at night: lamps strung from the house to two poles, a fire in an iron bowl with chairs round it, a game of bags
    k.group(function () { [[13, -30], [54, -30]].forEach(function (q) { k.rod([q[0], G, q[1]], [q[0], G + 11.4, q[1]], 0.13, M.boards("#7a5c3e", { up: true, h: 0.5 }), { n: 5 }); }); }); bulbs(k, [X + 1, E - 0.8, F + 1.4], [13, G + 11.2, -30], { gap: 2.1, sag: 1.5, lamps: 1, cast: 0.16 }); bulbs(k, [13, G + 11.2, -30], [54, G + 11.2, -30], { gap: 2.3, sag: 2.1, lamps: 3, cast: 0.16 }); bulbs(k, [X + W - 1, E - 0.8, F + 1.4], [54, G + 11.2, -30], { gap: 2.1, sag: 1.5, lamps: 1, cast: 0.16 });
    var fu = 43.5, fo = -38.5; k.group(function () { k.lathe([[1.0, G + 0.62], [1.55, G + 1.2], [1.62, G + 1.26]], fu, fo, M.metal("#2b2724", { rough: 0.8 }), { n: 10 }); for (i = 0; i < 3; i++) { var q = i * 2.094; k.rod([fu + Math.sin(q) * 1.1, G, fo + Math.cos(q) * 1.1], [fu + Math.sin(q) * 0.9, G + 0.75, fo + Math.cos(q) * 0.9], 0.05, steel, { n: 3 }); } k.lathe([[1.3, G + 1.12], [0.02, G + 1.28]], fu, fo, M.light("#ff5a14", 2.2), { n: 9 }); for (i = 0; i < 4; i++) k.rod([fu + Math.sin(i * 1.7) * 1.1, G + 1.2, fo + Math.cos(i * 1.7) * 1.1], [fu - Math.sin(i * 1.7) * 0.4, G + 1.75, fo - Math.cos(i * 1.7) * 0.4], 0.15, M.boards("#2a1a10", { h: 0.4 }), { n: 5 }); for (i = 0; i < 9; i++) { var g = i * 0.7, r = 0.75 - 0.05 * i, h = 0.8 + 0.9 * k.rnd(), w = 0.34, cx = fu + Math.sin(g * 2.3) * r * 0.7, cz = fo + Math.cos(g * 2.3) * r * 0.7; k.face([cx - w * Math.cos(g), G + 1.2, cz + w * Math.sin(g)], [cx + w * Math.cos(g), G + 1.2, cz - w * Math.sin(g)], [cx + 0.12, G + 1.3 + h, cz], [cx + 0.12, G + 1.3 + h, cz], M.light(i % 3 ? "#ff8a24" : "#ffc45a", i % 3 ? 4 : 6), one); } });
    k.light(fu, G + 2.6, fo, "#ff9440", 0.62, { r: 1 }); k.halo(fu, G + 2.3, fo, 4.2, "#ff8a30", 0.24); k.smoke(fu, G + 3.4, fo, 1.8); [[0.35, "#202227"], [1.35, "#d9a022"], [2.5, "#7e2622"], [3.7, "#202227"], [4.9, "#24406e"]].forEach(function (c) { var u = fu + Math.sin(c[0]) * 4.4, o = fo + Math.cos(c[0]) * 4.4; camp(k, u, o, c[0] * 57.3 + 180, M.cloth(c[1]), G); if (c[0] !== 2.5) k.spot("person", u, o, { y: G, turn: c[0] * 57.3 + 180, pose: "sit" }); });
    k.group(function () { [[12.5, -40, 90], [34, -40, -90]].forEach(function (q, n) { k.at({ at: [q[0], G, q[1]], turn: q[2] }, function () { var m = M.paint(n ? "#1c1c1f" : "#d9a022", { rough: 0.45 }), w = M.paint("#b98d58", { rough: 0.6 }); k.face([-1, 0.32, 2], [1, 0.32, 2], [1, 1.05, -2], [-1, 1.05, -2], m, { cell: 40 }); k.face([-1, 0.04, 2], [1, 0.04, 2], [1, 0.32, 2], [-1, 0.32, 2], w, one); [-1, 1].forEach(function (e) { k.face([e, 0.04, -2 * e], [e, 0.04, 2 * e], [e, 0.32, 2], [e, 0.32, 2], w, one); k.face([e, 0.77, -2], [e, 0.04, 2], [e, 0.32, 2], [e, 1.05, -2], w, one); k.box(e * 0.9 - 0.08, e * 0.9 + 0.08, 0, 0.9, -1.9, -1.7, w, { all: true, cell: 40 }); }); k.at({ at: [0, 0.86, -1.0], lean: 10.3 }, function () { k.lathe([[0.27, 0.02], [0.01, 0.03]], 0, 0, M.paint("#050505"), { n: 9 }); }); }); }); }); cooler(k, 46.5, -45, 20, "#a3261d", G); cooler(k, 37.6, -34.4, -30, "#24282d", G);
    [[10.4, -40.5, 90], [36.4, -41.5, 270], [29, -36, 150], [32, -35, 210], [X + 9, F - 3, 0]].forEach(function (q, n) { k.spot("person", q[0], q[1], { y: n === 4 ? Y : G, turn: q[2] }); }); [[8, -104, "oak", 58], [36, -110, "oak", 62], [60, -100, "elm", 48]].forEach(function (t) { k.spot("tree", t[0], t[1], { y: G, kind: t[2], h: t[3] }); });
  });

  // The red-brick apartments at Melrose Place: a half-sunk garden floor and two more above it, a steep gable at each end of the front
  // and a plain door in the middle. The long left side runs down the side street.
  T.model("brick-apartments-melrose-place", { w: 69, h: 37, d: 82, cell: 3.6 }, function (k) {
    k.plot = [-8, 77, 0, 32]; apart(k);
    var G = 1.6, X = 1.75, W = 65.5, F = -33, D = 43, E = G + 24.6, R = 7.0, Z = F, XA = X + 11.6, XB = X + 53.2, i, one = { cell: 40 }, V = [G + 0.55, G + 9.7, G + 18.9];
    var br = M.brick("#96402f", { mortar: 0.5 }), trim = M.paint("#e6e3da", { rough: 0.6, grime: 0.35 }), sash = M.paint("#dcd9cf", { rough: 0.5 }), roof = M.shingle("#807d79", { h: 0.45, vary: 0.35 }), conc = M.paint("#a49e92", { rough: 0.9, grime: 0.6 }), iron = M.paint("#151617", { rough: 0.5 }), sill = M.stone("#b6aa96", { h: 1, long: 6 });
    lot(k, { w: 69, y: G, bank: 5, back: 82, side: 3, path: [[X + 11, 0.1], [X + 11, -5], [X + 13.5, -12], [X + 21, -21], [X + 29.5, -26.5], [X + 32.3, F + 1]], wide: 4 });
    // n windows side by side in a brick opening, white posts between, a stone sill
    function flat(u, y, n, w, h, l, hue, b) { return row(u, y, n, w, h, { lit: l, hue: hue, blind: b, frame: sash, reveal: trim }); }
    function sills(k, u, y, n, w, h, o) { var L = n * w + (n - 1) * 0.34; k.group(function () { k.box(u - 0.2, u + L + 0.2, y - 0.34, y, o, o + 0.26, sill, one); for (var j = 1; j < n; j++) k.box(u + j * (w + 0.34) - 0.34, u + j * (w + 0.34), y, y + h, o - 0.12, o + 0.03, trim, one); }); }
    var lit = [[1.0, 0.3, 3], [0, 0.5, 1], [1.15, 0.2, 2], [0.9, 0.75, 1], [0, 0.2, 3], [1.1, 0.45, 0], [1.05, 0.1, 3], [0, 0.6, 2], [0.95, 0.85, 1], [1.2, 0.35, 2], [0, 0.4, 1], [1.0, 0.55, 3]], li = 0; function next() { return lit[li++ % lit.length]; }

    // the two gabled ends; the whole front is one flat wall
    [[X, XA], [XB, X + W]].forEach(function (b, side) {
      var ws = []; V.forEach(function (y) { var l = next(); ws = ws.concat(flat(side ? X + 56.6 : X + 3.1, y, 2, 2.55, 4.8, l[0], l[1], l[2])); sills(k, side ? X + 56.6 : X + 3.1, y, 2, 2.55, 4.8, F); }); k.wall({ u: b, y: [G - 0.3, E], o: F, m: br, windows: ws }); k.face([b[0], E, F], [b[1], E, F], [(b[0] + b[1]) / 2, E + R, F], [(b[0] + b[1]) / 2, E + R, F], br, { cell: 5 }); k.group(function () { k.box((b[0] + b[1]) / 2 - 0.7, (b[0] + b[1]) / 2 + 0.7, E + 1.8, E + 3.6, F, F + 0.08, trim, one); for (i = 0; i < 4; i++) k.box((b[0] + b[1]) / 2 - 0.55, (b[0] + b[1]) / 2 + 0.55, E + 1.98 + i * 0.4, E + 2.18 + i * 0.4, F + 0.08, F + 0.13, M.paint("#55534f"), one); });
      pitched(k, { u: b, o: [F - D, F], y: E, rise: R, over: 0.9, m: roof, ridge: "o", thick: 0.4, rake: 0.55, trim: trim, both: true });
      k.group(function () { for (i = 0; i < 13; i++) { var y = G + 0.4 + i * 1.82; k.box(b[0] - 0.09, b[0] + (i % 2 ? 1.15 : 0.7), y, y + 1.3, F, F + 0.1, br, one); k.box(b[1] - (i % 2 ? 1.15 : 0.7), b[1] + 0.09, y, y + 1.3, F, F + 0.1, br, one); } });
    });
    (function () { var a = XA, b = XB, c = X + 32.3, ws = [], f; V.forEach(function (y) { [X + 12.1, X + 44.6].forEach(function (u) { var l = next(); ws = ws.concat(flat(u, y, 3, 2.5, 4.8, l[0], l[1], l[2])); sills(k, u, y, 3, 2.5, 4.8, Z); }); }); V.forEach(function (y, n) { [X + 23.7, X + 37.9].forEach(function (u) { var l = next(); ws = ws.concat(flat(u, y + 0.9, 1, 3.1, 3.9, l[0], l[1], l[2])); sills(k, u, y + 0.9, 1, 3.1, 3.9, Z); }); }); ws = ws.concat(flat(X + 30.8, V[2] + 0.6, 2, 2.13, 4.2, 0, 0.3, 2)); sills(k, X + 30.8, V[2] + 0.6, 2, 2.13, 4.2, Z);
      // the entry: a shallow brick bay with a round arch, the white door 5 ft back in it between two strips of small panes, a globe lamp each side
      var h0 = X + 29.8, H1 = Z + 0.8; k.wall({ u: [a, b], y: [G - 0.3, E], o: Z, m: br, windows: ws, holes: [{ u: h0, y: G + 0.1, w: 5, h: 9.4, arch: 1.5, deep: 4, m: br }] }); k.wall({ u: [X + 27.3, X + 36.9], y: [G - 0.3, G + 12.9], o: H1, m: br, holes: [{ u: h0, y: G + 0.1, w: 5, h: 9.4, arch: 1.5, deep: 0.8, m: br }] });
      k.face([X + 27.3, G - 0.3, Z], [X + 27.3, G - 0.3, H1], [X + 27.3, G + 12.9, H1], [X + 27.3, G + 12.9, Z], br); k.face([X + 36.9, G - 0.3, H1], [X + 36.9, G - 0.3, Z], [X + 36.9, G + 12.9, Z], [X + 36.9, G + 12.9, H1], br); k.box(X + 27.2, X + 37.2, G + 12.9, G + 13.8, Z, H1 + 0.35, trim, { cell: 5 }); k.arch(h0, h0 + 5, G + 8, 1.5, 0.9, H1, H1 + 0.08, M.brick("#8a3a2a", { mortar: 0.5, stack: true }));
      k.box(h0, h0 + 5, G - 0.2, G + 1.7, Z - 4, H1 - 0.6, conc, { cell: 4 }); k.box(h0, h0 + 5, G - 0.2, G + 0.9, H1 - 0.6, H1 + 0.6, conc, { cell: 4 }); k.face([h0, G + 1.7, Z - 3.98], [h0 + 5, G + 1.7, Z - 3.98], [h0 + 5, G + 9.6, Z - 3.98], [h0, G + 9.6, Z - 3.98], trim, { cell: 3 }); k.door({ u: c - 1.55, y: G + 1.7, w: 3.1, h: 6.8, o: Z - 3.9, m: trim, frame: trim, panes: 0.5, lit: 1.1 });
      k.group(function () { [h0 + 0.12, h0 + 4.23].forEach(function (u) { k.box(u, u + 0.65, G + 4.2, G + 8.2, Z - 3.95, Z - 3.88, M.light("#e8c890", 0.5), one); for (i = 1; i < 4; i++) k.box(u, u + 0.65, G + 4.16 + i, G + 4.24 + i, Z - 3.88, Z - 3.84, trim, one); k.box(u + 0.29, u + 0.36, G + 4.2, G + 8.2, Z - 3.88, Z - 3.84, trim, one); }); for (i = 1; i < 7; i++) [[X + 27.3, h0], [h0 + 5, X + 36.9]].forEach(function (s) { k.box(s[0], s[1], G + i * 1.9 - 0.06, G + i * 1.9 + 0.06, H1, H1 + 0.02, sill, one); }); [X + 28.6, X + 36.0].forEach(function (u) { k.box(u - 0.1, u + 0.1, G + 6.7, G + 6.9, H1, H1 + 0.5, iron, one); k.ball([u, G + 7.25, H1 + 0.45], 0.36, M.light("#ffeed2", 2.4), { n: 9 }); }); });
      [X + 28.6, X + 36.0].forEach(function (u) { k.light(u, G + 7.25, H1 + 0.45, "#ffe6c0", 0.16, { r: 0.3 }); }); k.light(c, G + 8.2, Z - 1.6, "#ffe0b0", 0.16, { r: 0.5 });
      pitched(k, { u: [X + 5.8, X + 59.3], o: [F - D + 14, Z], y: E, rise: R - 0.4, over: 0.9, m: roof, ridge: "u", thick: 0.4, trim: trim }); k.box(a + 0.9, b - 0.9, E - 0.36, E, Z + 0.85, Z + 1.2, trim, { cell: 9 }); spout(k, X + 21.7, Z + 0.02, G, E, trim); spout(k, X + 42.9, Z + 0.02, G, E, trim); k.chimney(c + 7, F - 20, E + 4, E + 10.4, { w: 2.6, m: br });
      cooling(k, X + 16.05, V[1], Z); cooling(k, X + 48.6, V[2], Z); cooling(k, X + 4.4, V[2], F);
    })();
    // the long side on the side street: four windows to a floor, hooded vents, the meters at the back
    k.at({ at: [X, 0, F - D], turn: -90 }, function () {
      var ws = []; [33.5 - 1.5, 25.1 - 1.4, 17.9 - 1.4, 9.3 - 1.4].forEach(function (u, c) { V.forEach(function (y, f) { var l = next(), h = f ? 4.7 : 3.2, w = c ? 2.6 : 3.0; ws = ws.concat(flat(u, y + (f ? 0.1 : 1.3), 1, w, h, l[0], l[1], l[2])); sills(k, u, y + (f ? 0.1 : 1.3), 1, w, h, 0); }); }); k.wall({ u: [0, D], y: [G - 0.3, E], m: br, windows: ws });
      k.group(function () { V.forEach(function (y, f) { if (f < 2) [21.6, 23.0].forEach(function (u) { k.box(u - 0.4, u + 0.4, y + 5.1, y + 5.75, 0, 0.6, trim, one); }); }); for (i = 0; i < 13; i++) k.box(D - (i % 2 ? 1.15 : 0.7), D + 0.09, G + 0.4 + i * 1.82, G + 1.7 + i * 1.82, 0, 0.1, br, one); for (i = 0; i < 4; i++) k.box(2.4 + i * 1.3, 3.3 + i * 1.3, G + 3.2, G + 5.1, 0, 0.55, M.metal("#a9aba8", { rough: 0.5 }), one); k.box(2.2, 7.6, G + 5.4, G + 5.62, 0, 0.3, M.metal("#8d9090"), one); k.box(4.6, 4.8, G + 5.6, E, 0, 0.25, M.metal("#8d9090"), one); }); spout(k, 0.5, 0.02, G, E, trim); spout(k, D - 1.9, 0.02, G, E, trim); cooling(k, 26.4, V[1] + 0.1, 0);
      k.box(29.4, 30.4, G + 17.0, G + 17.6, 0, 0.7, iron, one); k.face([29.5, G + 16.98, 0.1], [30.3, G + 16.98, 0.1], [30.3, G + 16.98, 0.65], [29.5, G + 16.98, 0.65], M.light("#ffdca4", 7), one); k.light(29.9, G + 16.4, 1.7, "#ffd49a", 0.42, { down: true, r: 0.5 }); k.halo(29.9, G + 16.6, 1.6, 2.0, "#ffd49a", 0.2);
      var gr = "#4b5d2f"; [[9, 2.0, 1.4], [15.5, 2.5, 1.7], [22, 2.2, 1.3], [31, 2.6, 1.6], [37, 2.1, 1.2]].forEach(function (s) { shrub(k, s[0], 2.4, G - 0.4, s[1], s[2], gr, "small"); });
    });
    k.face([X + W, G - 0.3, F], [X + W, G - 0.3, F - D], [X + W, E, F - D], [X + W, E, F], br, { cell: 10 }); k.face([X + W, G - 0.3, F - D], [X, G - 0.3, F - D], [X, E, F - D], [X + W, E, F - D], br, { cell: 16 }); k.face([XA, E, F - D], [XA, E + 7, F - D + 9], [XB, E + 7, F - D + 9], [XB, E, F - D], roof, { cell: 16 });
    // clipped bushes, the low black fence along the walk, the grey cabinet of the power company
    [[X + 2.2, F + 1.8, 1.4, 1.1], [X + 11, F + 1.9, 1.6, 1.2], [X + 17, Z + 1.9, 1.5, 1.0], [X + 23, Z + 1.8, 1.3, 1.1], [X + 39.4, Z + 1.8, 1.3, 1.0], [X + 45.6, Z + 1.9, 1.6, 1.1], [X + 51.4, F + 1.9, 1.5, 1.2], [X + 61, F + 1.8, 1.3, 1.0]].forEach(function (s) { shrub(k, s[0], s[1], G, s[2], s[3]); });
    fence(k, [3.4, -6.2], [X + 8.4, -6.2], G, 3.3, iron, { gap: 0.52, r: 0.035, post: 7, rails: [0.35, 2.95] }); fence(k, [X + 14, -6.2], [65.6, -6.2], G, 3.3, iron, { gap: 0.52, r: 0.035, post: 7, rails: [0.35, 2.95] });
    k.at({ at: [X + 60 - 20.7, 0, 3.6], scale: 1 }, function () {k.group(function () { var m = M.paint("#b6a695", { rough: 0.6, grime: 0.6 }); k.box(20.4, 26, G - 0.1, G + 0.5, -11.8, -8, conc, { cell: 40 }); k.box(20.7, 25.7, G + 0.5, G + 4.4, -11.5, -8.3, m, { all: true, cell: 4 }); k.box(20.5, 25.9, G + 4.4, G + 4.6, -11.7, -8.1, m, { all: true, cell: 40 }); [22.8, 24.9].forEach(function (u) { k.box(u - 0.03, u + 0.03, G + 0.8, G + 4.2, -8.3, -8.26, iron, one); k.box(u + 0.2, u + 0.4, G + 2.8, G + 3.3, -8.3, -8.2, iron, one); }); }); });
    [[9, -11, "maple", 50], [45, -13, "maple", 54], [30, -84, "oak", 56]].forEach(function (t) { k.spot("tree", t[0], t[1], { y: G, kind: t[2], h: t[3] }); }); [[31, Z + 3, 10], [31, F + 9, 150], [38.6, F + 11, 210]].forEach(function (p, n) { k.spot("person", p[0], p[1], { y: G, turn: p[2] }); });
  });

  // The corner at Triangle Place: a small gabled building whose upper front is all glass, glowing over a blank grey wall and a black
  // picket fence. The lane runs back on its right to a rented house with its porch light on.
  T.model("triangle-place-corner", { w: 70, h: 28, d: 152, cell: 3.4 }, function (k) {
    k.plot = [-8, 78, 0, 32]; apart(k);
    var G = 1.0, X = 12, W = 29.4, F = -25, E = G + 17.6, R = 5.8, Y = G + 8.9, c = X + W / 2, i, one = { cell: 40 };
    var wall = M.metal("#979ba2", { rib: 0.6, rough: 0.95, across: true }), block = M.brick("#8d9199", { h: 0.6, long: 2, mortar: 0.52, vary: 0.05 }), tan = M.metal("#a99d86", { rough: 0.45 }), roof = M.metal("#343a47", { rib: 1.4, across: false, rough: 0.4 }), edge = M.metal("#1c2029", { rough: 0.4 }), iron = M.paint("#141516", { rough: 0.5 }), warm = M.paint("#dbc9a8", { rough: 0.8 }), wood = M.boards("#a87a4c", { h: 0.5 }), floor = M.boards("#7c5a3a", { h: 0.5 }), dark = M.paint("#17130f"), mulch = M.pave("#3a2a20", { kind: "gravel" });
    k.at({ at: [0, 0, 0] }, function () { lot(k, { w: 47, y: G, bank: 9, back: 152, side: 2 }); }); k.face([46, 0.05, 0], [70, 0.05, 0], [70, 0.4, -152], [46, 0.4, -152], M.pave("#85817a", { size: 10 }), { cell: 6 });

    // the front building: blank block below, a room of glass above under a wood ceiling
    function under(s) { return E + R * (1 - Math.abs(s - 0.5) * 2); }
    k.wall({ u: [X, X + W], y: [G - 0.3, Y - 0.4], o: F, m: block }); k.box(X - 0.1, X + W + 0.1, Y - 0.45, Y, F, F + 0.14, edge, { cell: 9 }); var D = 17, B = F - D;
    k.face([X, Y, F], [X + W, Y, F], [X + W, Y, B], [X, Y, B], floor, { cell: 5 }); k.face([X, Y, B], [X + W, Y, B], [X + W, E, B], [X, E, B], warm, { cell: 5 }); k.face([X, E, B], [X + W, E, B], [c, E + R, B], [c, E + R, B], warm, { cell: 5 }); k.face([X + 0.2, Y, F], [X + 0.2, Y, B], [X + 0.2, E, B], [X + 0.2, E, F], warm, { cell: 5 }); k.face([X + W - 0.2, Y, B], [X + W - 0.2, Y, F], [X + W - 0.2, E, F], [X + W - 0.2, E, B], warm, { cell: 5 }); k.face([X, E - 0.1, F], [X, E - 0.1, B], [c, E + R - 0.1, B], [c, E + R - 0.1, F], wood, { cell: 5 }); k.face([X + W, E - 0.1, B], [X + W, E - 0.1, F], [c, E + R - 0.1, F], [c, E + R - 0.1, B], wood, { cell: 5 });
    k.group(function () {
      var L = [0, 0.25, 0.5, 0.75, 1], p, q; L.forEach(function (s) { var u = k.lerp(X + 0.17, X + W - 0.17, s); k.box(u - 0.17, u + 0.17, Y, under(s) - 0.05, F - 0.3, F + 0.06, tan, { all: true, skip: "top bottom", cell: 9 }); }); [0.36, 0.64].forEach(function (s) { var u = X + W * s; k.box(u - 0.09, u + 0.09, Y + 2.5, Y + 8.4, F - 0.25, F, tan, { all: true, skip: "top bottom", cell: 9 }); }); [Y, Y + 2.35, Y + 8.4].forEach(function (y) { k.box(X, X + W, y, y + 0.3, F - 0.3, F + 0.03, tan, { all: true, cell: 9 }); });
      [[0, 0.5], [0.5, 1]].forEach(function (h) { p = X + W * h[0]; q = X + W * h[1]; k.face([p, under(h[0]) - 0.55, F + 0.05], [q, under(h[1]) - 0.55, F + 0.05], [q, under(h[1]) - 0.1, F + 0.05], [p, under(h[0]) - 0.1, F + 0.05], tan, { cell: 9 }); });
      [6, 12].forEach(function (z) { k.box(X + 0.2, X + W - 0.2, E - 0.5, E, F - z - 0.3, F - z + 0.3, wood, { all: true, cell: 9 }); k.box(c - 0.2, c + 0.2, E, E + R - 0.6, F - z - 0.2, F - z + 0.2, wood, { all: true, cell: 9 }); });
      [[0.2, 5], [0.5, 8.6], [0.8, 5]].forEach(function (g) { var u = X + W * g[0]; k.rod([u, E - 2.1, F - g[1]], [u, E + 1.6, F - g[1]], 0.03, dark, { n: 3 }); k.lathe([[0.85, E - 2.9], [0.7, E - 2.4], [0.15, E - 2.05]], u, F - g[1], M.light("#ffd79a", 2.6), { n: 9 }); });
      [[0.63, 2.0, 5.6, 0], [0.70, 2.6, 5.9, 3], [0.565, 3.4, 5.4, 1], [0.33, 1.8, 5.7, 2], [0.27, 2.4, 5.3, 0], [0.12, 4.6, 5.8, 3], [0.17, 5.4, 5.3, 0], [0.88, 2.2, 5.6, 1], [0.83, 3.6, 5.2, 3], [0.45, 9, 5.8, 0]].forEach(function (f, n) { figure(k, X + W * f[0], Y, F - f[1], f[2], (n * 37) % 50 - 32, f[3]); });
      k.box(X + 3, X + 11, Y + 2.5, Y + 2.75, F - 9, F - 6.4, floor, { all: true, cell: 40 }); [3.4, 10.4].forEach(function (d) { k.box(X + d, X + d + 0.25, Y, Y + 2.5, F - 8.8, F - 6.6, dark, { all: true, cell: 40 }); }); k.box(X + 19, X + 27, Y, Y + 3.5, B + 0.2, B + 2, wood, one); [[X + 3, "#c2502a"], [X + 10.4, "#4d6d8e"], [X + 20.6, "#caa24a"]].forEach(function (a) { k.box(a[0], a[0] + 3.4, Y + 4.4, Y + 7.2, B, B + 0.12, M.paint(a[1]), one); });
    });
    [[0.2, 5], [0.5, 8.6], [0.8, 5]].forEach(function (g) { k.light(X + W * g[0], E - 3.4, F - g[1], "#ffd09a", 0.42, { r: 0.8 }); });
    pitched(k, { u: [X, X + W], o: [F - 40, F], y: E, rise: R, over: 1.1, m: roof, ridge: "o", thick: 0.32, rake: 0.28, trim: edge });
    // its left side, and the older, wider part behind that shows past it
    k.at({ at: [X, 0, F - 24], turn: -90 }, function () { k.wall({ u: [0, 24], y: [G - 0.3, E], m: wall, windows: [{ u: 3.2, y: Y + 1.6, w: 3.4, h: 4.6, lit: 1.0, hue: 0.3, blind: 1, kind: "fixed", frame: tan, sill: false }, { u: 9.4, y: Y + 1.6, w: 3.4, h: 4.6, lit: 1.0, hue: 0.3, blind: 1, kind: "fixed", frame: tan, sill: false }] }); k.box(0, 24, Y - 0.45, Y, 0, 0.1, edge, { cell: 9 }); spout(k, 23.2, 0.02, G, E, edge); }); k.face([X + W, G, F], [X + W, G, F - 60], [X + W, E, F - 60], [X + W, E, F], wall, { cell: 9 });
    (function () { var a = X - 6.4, b = X + 22, z = F - 24, e = E + 0.4; k.wall({ u: [a, X], y: [G - 0.3, e], o: z, m: wall }); k.face([a, e, z], [b, e, z], [(a + b) / 2, e + 6.9, z], [(a + b) / 2, e + 6.9, z], wall, { cell: 6 }); pitched(k, { u: [a, b], o: [z - 38, z], y: e, rise: 6.9, over: 1.0, m: roof, ridge: "o", thick: 0.32, rake: 0.28, trim: edge }); k.at({ at: [a, 0, z - 38], turn: -90 }, function () { k.wall({ u: [0, 38], y: [G - 0.3, e], m: wall, windows: [5, 14.5, 24].map(function (u, n) { return { u: u, y: G + 10.6, w: 3.2, h: 4.4, lit: n === 1 ? 0 : 1, hue: 0.3 + 0.2 * n, blind: n + 1, kind: "case", frame: tan, sill: false }; }) }); }); })();
    k.group(function () { k.box(X + W, X + W + 0.7, E - 3.2, E - 2.7, F - 5, F - 4.2, edge, one); k.face([X + W + 0.1, E - 3.22, F - 4.9], [X + W + 0.65, E - 3.22, F - 4.9], [X + W + 0.65, E - 3.22, F - 4.3], [X + W + 0.1, E - 3.22, F - 4.3], M.light("#fff0d2", 8), one); }); k.light(X + W + 1.4, E - 3.8, F - 4.6, "#ffeac6", 0.5, { down: true, r: 0.6 });



    // fence, bed of bark with tufts and round bushes, hydrant, the little blue street sign, a stop sign at the lane
    k.face([0.6, 0.22, -0.3], [45.8, 0.22, -0.3], [45.8, 0.84, -4.9], [0.6, 0.84, -4.9], mulch, { cell: 5 }); k.box(0.5, 45.9, 0, 0.26, -0.3, -0.1, M.stone("#8d877b", { h: 1, long: 3 }), { cell: 9 }); fence(k, [1, -4.6], [45.2, -4.6], 0.55, 6.2, iron, { gap: 0.5, r: 0.04, post: 8, rails: [0.9, 5.4, 5.8] }); fence(k, [45.2, -4.6], [45.2, -34], 0.55, 6.2, iron, { gap: 0.62, r: 0.04, post: 8, way: 1, rails: [0.9, 5.4, 5.8] });
    var tuft = "#5f6b3b"; [4, 9.6, 15, 20.8, 26, 31.6, 37, 42].forEach(function (u, n) { shrub(k, u, -2.4 - (n % 2) * 0.5, 0.3, 0.85 + (n % 3) * 0.12, 0.7 + (n % 2) * 0.2, n % 2 ? tuft : null); }); [[3, F + 7, 2.4, 3.4], [6.5, F + 4, 2.7, 4.6], [2.6, F + 1.4, 2.3, 5.2]].forEach(function (s) { shrub(k, s[0], s[1], G, s[2], s[3]); });
    k.group(function () { var r = M.paint("#a32018", { rough: 0.4 }); k.lathe([[0.5, 0.25], [0.5, 0.42], [0.36, 0.45], [0.36, 1.8], [0.46, 1.84], [0.46, 1.96], [0.34, 2.15], [0.12, 2.38], [0.1, 2.5], [0.02, 2.5]], 43.6, -1.4, r, { n: 9 }); k.box(43.05, 44.15, 1.34, 1.66, -1.56, -1.24, r, { all: true, cell: 40 }); k.lathe([[0.2, 0], [0.2, 0.2]].map(function (q) { return q; }), 43.6, -1.0, r, { n: 6 }); });
    k.group(function () { var p = M.metal("#8f9496", { rough: 0.5 }); k.box(44.92, 45.08, 0, 9.6, -1.68, -1.52, p, { all: true, cell: 9 }); k.box(47.12, 47.28, 0, 7.4, -3.4, -3.24, p, { all: true, cell: 9 }); var g = []; for (i = 0; i < 8; i++) g.push([47.2 + 1.25 * Math.sin((i + 0.5) * Math.PI / 4), 7.1 + 1.25 * Math.cos((i + 0.5) * Math.PI / 4), -3.18]); for (i = 0; i < 8; i++) k.face(g[(i + 1) % 8], g[i], [47.2, 7.1, -3.18], [47.2, 7.1, -3.18], M.paint("#b01c17", { rough: 0.35 }), one); }); k.sign({ text: "STOP", u: 46.25, y: 6.62, w: 1.9, h: 0.95, o: -3.14, font: "narrow", weight: 700, color: "#f2f0ea", cut: true, power: 0 }); k.at({ at: [45, 0, -1.6], turn: -90 }, function () { k.sign({ text: "Triangle Pl", u: -1.6, y: 8.8, w: 3.2, h: 0.75, o: 0.12, thick: 0.04, font: "plain", weight: 600, color: "#f1f1ee", back: "#1f4d92", power: 0.05 }); }); k.sign({ text: "Triangle Pl", u: 43.4, y: 9.62, w: 3.2, h: 0.75, o: -1.5, thick: 0.04, font: "plain", weight: 600, color: "#f1f1ee", back: "#1f4d92", power: 0.05 });

    // the rented house that closes the lane
    k.at({ at: [38, 0.3, -114], turn: -6 }, function () {
      var sid = M.metal("#9fa5ab", { rib: 0.45, rough: 0.95, across: true }), tr = M.paint("#ebe8df", { rough: 0.6, grime: 0.3 }), rf = M.shingle("#66676c", { h: 0.45 }); dress(k, { u: [0, 28], y: [0, 19], m: sid }, [{ u: 3.4, y: 11.6, n: 2, w: 2.3, h: 4.6, lit: 1.1, hue: 0.3, blind: 1 }, { u: 13.2, y: 12.4, w: 2.2, h: 3.4, lit: 0, blind: 3 }, { u: 19.6, y: 11.6, n: 2, w: 2.3, h: 4.6, lit: 1.0, hue: 0.65, blind: 2 }, { u: 3.4, y: 3.2, n: 2, w: 2.3, h: 4.8, lit: 1.1, hue: 0.2, blind: 3 }, { u: 19.6, y: 3.2, n: 2, w: 2.3, h: 4.8, lit: 0, blind: 1 }], tr, tr); k.door({ u: 12.6, y: 1.4, w: 3, h: 6.8, o: 0.03, m: M.paint("#7a2f26"), frame: tr, panes: 0.4, lit: 1 });
      k.box(1, 27, 0, 1.4, 0, 6.6, M.paint("#837d73", { rough: 0.9 }), { cell: 9 }); [1.4, 9.4, 18.2, 26.2].forEach(function (u) { k.box(u, u + 0.42, 1.4, 9.4, 6, 6.42, tr, { all: true, cell: 9 }); }); k.face([0.4, 9.3, 7.2], [27.6, 9.3, 7.2], [27.6, 11.1, 0], [0.4, 11.1, 0], rf, { cell: 6 }); k.box(0.4, 27.6, 8.9, 9.4, 6.4, 7.2, tr, { all: true, cell: 9 }); porch(k, 15.6, 8.6, 3.2, 0.2); k.at({ at: [0, 0, -26], turn: -90 }, function () { k.wall({ u: [0, 26], y: [0, 19], m: sid, windows: [{ u: 5, y: 11.6, w: 2.5, h: 4.6, lit: 0, sill: false }, { u: 17, y: 11.6, w: 2.5, h: 4.6, lit: 1, hue: 0.4, sill: false }] }); }); pitched(k, { both: true, u: [0, 28], o: [-26, 0], y: 19, rise: 7.4, over: 1.1, m: rf, gable: sid, ridge: "u", thick: 0.4, trim: tr });
    });
    [[52, -70, 12], [64, -84, -8], [66, -58, 4]].forEach(function (q) { k.spot("car", q[0], q[1], { y: 0.3, turn: q[2] }); }); [[4, -32, "pear", 34], [18, -92, "elm", 46], [66, -148, "oak", 52]].forEach(function (t) { k.spot("tree", t[0], t[1], { y: G, kind: t[2], h: t[3] }); }); [[54, -20, 30], [57, -21, 210], [30, -9, 160]].forEach(function (p) { k.spot("person", p[0], p[1], { y: p[0] > 46 ? 0.1 : G, turn: p[2] }); });
  });

  // The big brick hotel beyond the houses: two long wings that meet at a panelled corner, five floors of windows, and on top the glass
  // party room with its one tilted roof and a terrace full of people looking at the stadium. It carries no name.
  T.model("courtyard-heights-rooftop", { w: 312, h: 80, d: 100, cell: 7 }, function (k) {
    k.plot = [-10, 330, -30, 40];
    var P = 152.4, F = -30, T0 = 13, TP = 61.3, TL = 67.5, ROW = [15, 26, 37, 47.6], HT = 7.4, i, j, f, one = { cell: 40 }, wide = { cell: 14 }, brick = M.brick("#a4664f", { mortar: 0.42 }), GR = ["#6b7078", "#7d828a", "#989ca2", "#5b6068"].map(function (c) { return M.paint(c, { rough: 0.55, grime: 0.15 }); }), wood = M.boards("#b0713f", { h: 0.9 }), blk = M.metal("#1d1f22", { rough: 0.4 }), cap = M.metal("#33363c", { rough: 0.4 }), white = M.metal("#dfe2e4", { rough: 0.4 }), stone = M.stone("#cbbfa6", { h: 0.8, long: 2.2, relief: 0.5 }), gravel = M.pave("#77746d", { kind: "gravel" }), amber = "#ffc078";
    // squares of mixed grey panel, s feet each
    function panels(u0, u1, y0, y1, o, s) { var a = Math.round((u1 - u0) / s), b = Math.round((y1 - y0) / s), p = (u1 - u0) / a, q = (y1 - y0) / b; for (var x = 0; x < a; x++) for (var y = 0; y < b; y++) k.face([u0 + x * p, y0 + y * q, o], [u0 + x * p + p, y0 + y * q, o], [u0 + x * p + p, y0 + y * q + q, o], [u0 + x * p, y0 + y * q + q, o], k.pick(GR), one); }
    // one column of room windows. strip: a dark frame round two floors at a time with wood between the windows
    function column(u, w, o, strip, n0, n1) { if (strip) { k.box(u - 0.4, u + w + 0.4, ROW[n0] - 0.4, ROW[n1] + HT + 0.4, o, o + 0.14, blk, { skip: "left right top bottom", cell: 40 }); for (var g = n0; g < n1; g++) k.face([u, ROW[g] + HT + 0.3, o + 0.17], [u + w, ROW[g] + HT + 0.3, o + 0.17], [u + w, ROW[g + 1] - 0.3, o + 0.17], [u, ROW[g + 1] - 0.3, o + 0.17], wood, one); } for (var h = n0; h <= n1; h++) pane(u, ROW[h], w, HT, o + (strip ? 0.62 : 0.36)); }
    function pane(u, y, w, h, o) { var r = k.rnd(); k.window({ u: u, y: y, w: w, h: h, kind: "fixed", cols: 2, rows: 1, lit: r < 0.52 ? k.between(0.8, 1.25) : 0, hue: k.pick([0.15, 0.3, 0.3, 0.45, 0.6, 0.9]), blind: k.pick([0, 2, 2, 3, 1]), frame: blk, fw: 0.24, sill: false, deep: 0.16 }, o); }
    function sconce(u, y, o) { k.box(u - 0.35, u + 0.35, y - 0.8, y + 0.8, o, o + 0.6, blk, one); k.face([u - 0.3, y + 0.82, o + 0.6], [u + 0.3, y + 0.82, o + 0.6], [u + 0.3, y + 0.82, o], [u - 0.3, y + 0.82, o], M.light(amber, 9), one); k.light(u, y + 2.0, o + 0.95, "#ffe4be", 0.10, { r: 0.5 }); k.light(u, y - 2.0, o + 0.95, "#ffe4be", 0.09, { r: 0.5 }); }

    // A brick wall with lamps on it: broad pieces, and round every lamp a finer patch so that its light falls off softly.
    function lampWall(u0, u1, y0, y1, o, us, y) {
      var a = y - 7.5, b = y + 7.8, at = u0; function part(c, d, e, f, g) { k.face([c, e, o], [d, e, o], [d, f, o], [c, f, o], brick, { cell: g }); }
      part(u0, u1, y0, a, 6.5); part(u0, u1, b, y1, 6.5); us.concat(u1 + 4.2).forEach(function (u) { if (u - 4.2 > at + 0.1) part(at, u - 4.2, a, b, 6.5); if (u < u1) k.fine(1.6, function () { part(u - 4.2, u + 4.2, a, b, 1.92); }); at = u + 4.2; });
    }

    k.fine(7, function () {
      // ---- the right wing, under the party room
      var R0 = P, R1 = 311, cols = [[18.6, 24.6, 1], [31.2, 36.7, 0], [45.7, 52.2, 1], [58.6, 64.6, 0], [81.6, 87.4, 0], [96.3, 102.2, 1], [108.4, 114.4, 0], [123.9, 130.3, 1], [136.4, 141.7, 0], [152.2, 157.7, 1]];
      var ls = [164, 192, 206, 238, 283], lw = [-106.4, -76, -45]; lampWall(R0, R1, T0, TP, F, ls, 33.6); cols.forEach(function (c) { column(R1 - c[1], c[1] - c[0], F, c[2], 0, 1); column(R1 - c[1], c[1] - c[0], F, c[2], 2, 3); }); ls.forEach(function (u) { sconce(u, 33.6, F); }); panels(R1 - 15, R1, 0, 44.8, F + 0.3, 5); k.box(R1 - 15.4, R1 + 0.4, 44.8, 45.8, F, F + 1.1, cap); k.box(R1 - 15.4, R1 - 15, 0, 44.8, F, F + 0.6, cap); [[1.2, 7], [16.2, 6.7], [27, 6.5], [37.4, 6.7], [48, 7]].forEach(function (q) { pane(R1 - 10.7, q[0], 5.6, q[1], F + 0.62); }); k.box(R0, R1 + 0.4, TP - 0.2, TP + 0.7, F - 0.5, F + 0.5, cap, wide);
      // ground floor: glass lobby, wood-look panels, a run of stone
      k.shop({ u: [R0 + 50, R0 + 104], y: [0.3, 12.6], o: F - 0.2, scene: "lobby", level: 0.62, deep: 20, frame: blk, bulk: 0, parts: ["glass 1", "glass 1", "glass 1", "glass 1", "glass 1", "glass 1"] }); k.box(R0, R1 - 15, 12.4, T0, F - 0.1, F + 0.5, cap, wide); k.box(R0 + 104, R1 - 15, 0, 12.4, F - 0.3, F, wood, wide); pane(R0 + 112, 4, 3.4, 5.4, F + 0.3); pane(R0 + 118, 4, 3.4, 5.4, F + 0.3); pane(R0 + 134, 4, 3.4, 5.4, F + 0.3); k.box(R0 + 48, R0 + 50, 0, 12.4, F - 0.3, F + 0.3, stone);

      // ---- the left half stands 12 ft in front of the right one and is 6 ft higher: brick below, wood and grey panel on its top floor, a grey corner at each end
      ROW = [21, 32, 42.2]; HT = 7; k.at({ at: [P, 0, F + 12] }, function () {
        lampWall(-118, -30, T0, 52.4, 0, lw, 33.6); k.box(-96, -30, 52.4, TL, -1, 0.15, wood, wide); panels(-118, -96, 52.4, TL, 0.15, 4.4); panels(-30, 0, 0, TL - 5, 0.7, 5); k.box(-30.2, 0, TL - 5, TL + 2, -1, 0.9, wood, wide); k.box(-30.3, -29.9, 0, TL - 5, 0, 0.7, cap); panels(-133, -118, 0, TL, 0.5, 5);
        [[-112, 1], [-101.5, 0], [-91, 1], [-81, 0], [-71, 0], [-60.5, 1], [-50, 0], [-40, 1]].forEach(function (c) { column(c[0], c[1] ? 5.6 : 5, 0, 0, 0, 0); column(c[0], c[1] ? 5.6 : 5, 0, c[1], 1, 2); pane(c[0] + 0.4, 56, 4.4, 5.6, 0.42); }); ROW.concat(55.6).forEach(function (y) { pane(-128.6, y, 6, 6.2, 0.8); }); lw.forEach(function (u) { sconce(u, 33.6, 0); });
        // thin lines of light set in the grey panels of the corner
        k.group(function () { [[-24, 40], [-19, 24], [-13, 45], [-8, 31], [-22, 18], [-5, 17]].forEach(function (s) { k.face([s[0], s[1], 0.74], [s[0] + 0.32, s[1], 0.74], [s[0] + 0.32, s[1] + 7, 0.74], [s[0], s[1] + 7, 0.74], M.light("#dfe8ff", 2.4), one); }); });
        k.wall({ u: [-118, -30], y: [0, T0], o: -0.2, m: GR[0], holes: [] }); k.box(-118, -30, 12.6, T0, -0.2, 0.4, cap, wide); k.shop({ u: [-112, -70], y: [0.3, 11.6], o: 0.05, scene: "cafe", level: 0.7, deep: 14, frame: blk, bulk: 0, parts: ["glass 1", "glass 1", "glass 1", "glass 1"] }); k.box(-133, -30, TL - 0.2, TL + 0.7, -0.6, 0.5, cap, wide);
        k.face([-133, TL - 1.5, 0], [0, TL - 1.5, 0], [0, TL - 1.5, -62], [-133, TL - 1.5, -62], gravel, { cell: 24 }); k.at({ at: [-133, 0, -62], turn: -90 }, function () { k.face([0, 0, 0], [46, 0, 0], [46, TL, 0], [0, TL, 0], brick, { cell: 8 }); panels(46, 62, 0, TL, 0.3, 5.2); column(24, 5.6, 0, 1, 1, 2); ROW.concat(55.6).forEach(function (y) { pane(51, y, 6, 6.2, 0.6); }); k.box(0, 62, TL - 0.2, TL + 0.7, -0.6, 0.5, cap, wide); }); k.face([0, 0, -62], [-133, 0, -62], [-133, TL, -62], [0, TL, -62], brick, { cell: 30 });
        [[-100, -30, 9, 5], [-78, -40, 7, 4], [-50, -28, 10, 5.5]].forEach(function (b) { k.box(b[0], b[0] + b[2], TL - 1.5, TL - 1.5 + b[3], b[1] - 6, b[1], M.metal("#9da2a4", { rib: 0.8, across: true }), { all: true, cell: 14 }); });
        k.face([0, 0, 0.7], [0, 0, -12], [0, TL, -12], [0, TL, 0.7], brick, { cell: 6 }); k.face([0, TP - 2, -12], [0, TP - 2, -62], [0, TL, -62], [0, TL, -12], brick, { cell: 14 });
      }); ROW = [15, 26, 37, 47.6]; HT = 7.4;

      // ---- the porte-cochere: stone piers, a deep ribbed edge, wood underneath with small lamps
      var c0 = R0 + 4, c1 = R0 + 46, co = F + 28.6; [[c0 + 2, co - 5.4], [c1 - 7, co - 5.4], [c0 + 2, F + 5], [c1 - 7, F + 5]].forEach(function (q) { k.box(q[0], q[0] + 5, 0, 13.2, q[1] - 4.6, q[1], stone, { all: true, cell: 7 }); }); k.box(c1 - 7.6, c1 - 1.4, 13.2, 19.4, co - 10.6, co - 4.8, stone, { all: true, cell: 7 });
      k.box(c0, c1, 13.2, 17.2, F, co, M.metal("#565a66", { rib: 1.1, across: false }), { cell: 8, skip: "top bottom" }); k.face([c0, 17.2, co], [c1, 17.2, co], [c1, 17.2, F], [c0, 17.2, F], gravel, wide); k.face([c0, 13.2, F], [c1, 13.2, F], [c1, 13.2, co], [c0, 13.2, co], wood, { cell: 7 }); k.group(function () { for (i = 0; i < 4; i++) for (j = 0; j < 2; j++) { var u = c0 + 8 + i * 9, o = F + 9 + j * 11; k.face([u, 13.16, o], [u + 1, 13.16, o], [u + 1, 13.16, o + 1], [u, 13.16, o + 1], M.light("#ffd9a0", 8), one); } }); [[12, 12], [32, 12], [22, 23]].forEach(function (q) { k.light(c0 + q[0], 12.4, F + q[1], "#ffcf90", 0.62, { down: true, r: 1 }); });
      k.shop({ u: [R0 + 4, R0 + 46], y: [0.3, 12], o: F + 0.1, scene: "lobby", level: 0.85, deep: 18, frame: blk, bulk: 0, parts: ["glass 1.2", "glass 1.2", "door 1", "door 1", "glass 1.2", "glass 1.2"] });
      k.face([0, 0.1, 0], [312, 0.1, 0], [312, 0.1, F], [0, 0.1, F], M.pave("#8b877e", { size: 10 }), { cell: 13 }); k.face([216, 0.16, -4], [309, 0.16, -4], [309, 0.16, F + 12], [216, 0.16, F + 12], M.grass("#3b4d25", { leaves: 0.15 }), { cell: 12 });
      k.group(function () { [223, 235, 247, 259].forEach(function (u, n) { var o = F + 7 + (n % 2) * 2; k.rod([u, 0, o], [u, 9.2, o], 0.09, blk, { n: 4 }); k.lathe([[4.4, 7.4], [4.3, 7.9], [0.1, 9.4]], u, o, M.cloth("#e0a522"), { n: 9 }); k.lathe([[1.7, 2.5], [0.02, 2.55]], u, o, blk, { n: 9 }); }); }); [229, 253].forEach(function (u) { k.light(u, 8.6, F + 7, "#ffd9a0", 0.42, { r: 1 }); });

      // ---- the party room on the roof: glass to the street under one tilted roof with a wood soffit
      var A = R0 + 0.4, B = R0 + 90, fl = TP - 2.6, back = F - 40, ov = 4.6; function lid(u, o) { var s = (u - A) / (B - A), t = (F - o) / 40; return 72.6 + 5.0 * s - (3.0 + 1.6 * s) * t; }
      function plate(d, m, flip) { var rows = [back - 1, F - 18, F, F + ov].map(function (o) { return [A - 0.2, A + 30, A + 60, B, B + ov].map(function (u) { return [u, lid(u, o) + d, o]; }); }); k.loft(rows, m, { closed: false, flip: flip }); } plate(0, wood, false); plate(1.0, M.metal("#8d9297", { rough: 0.5 }), true); for (i = 0; i < 4; i++) { var ua = k.lerp(A - 1, B + ov, i / 4), ub = k.lerp(A - 1, B + ov, (i + 1) / 4); k.face([ua, lid(ua, F + ov), F + ov], [ub, lid(ub, F + ov), F + ov], [ub, lid(ub, F + ov) + 1, F + ov], [ua, lid(ua, F + ov) + 1, F + ov], cap, one); } k.face([A - 1, lid(A - 1, back - 1), back - 1], [A - 1, lid(A - 1, F + ov), F + ov], [A - 1, lid(A - 1, F + ov) + 1, F + ov], [A - 1, lid(A - 1, back - 1) + 1, back - 1], cap, one); k.face([B + ov, lid(B + ov, F + ov), F + ov], [B + ov, lid(B + ov, back), back], [B + ov, lid(B + ov, back) + 1, back], [B + ov, lid(B + ov, F + ov) + 1, F + ov], cap, one);
      var cream = M.paint("#d8c6a4", { rough: 0.8 }); k.face([A, fl, F], [B, fl, F], [B, fl, back], [A, fl, back], M.boards("#80603f", { h: 0.6 }), { cell: 10 }); k.face([A, fl, F - 24], [B, fl, F - 24], [B, lid(B, F - 24), F - 24], [A, lid(A, F - 24), F - 24], cream, { cell: 8 }); k.box(A + 24, A + 62, fl, fl + 9.4, F - 23.9, F - 22.8, wood, wide); k.face([A + 0.1, fl, F], [A + 0.1, fl, F - 24], [A + 0.1, lid(A, F - 24), F - 24], [A + 0.1, lid(A, F), F], wood, wide); panels(A - 0.2, A + 11, TP, TP + 9.6, F + 0.12, 4.8); k.face([A - 0.2, TP + 9.6, F + 0.12], [A + 11, TP + 9.6, F + 0.12], [A + 11, lid(A + 11, F), F + 0.12], [A - 0.2, lid(A, F), F + 0.12], GR[2], one);
      k.group(function () { for (i = 0; i <= 15; i++) { var u = A + 11 + i * 5.2; k.box(u - 0.16, u + 0.16, TP + 0.5, lid(u, F) - 0.1, F - 0.35, F + 0.1, white, { all: true, skip: "top bottom back", cell: 40 }); } [TP + 5.4, TP + 10.6].forEach(function (y) { k.box(A + 11, B, y, y + 0.24, F - 0.3, F + 0.05, white, one); }); k.box(B - 0.5, B, fl, lid(B, F), F - 0.5, F + 0.15, white, { all: true, cell: 40 }); for (i = 1; i < 6; i++) k.box(B - 0.25, B, fl, lid(B, F - i * 6.6), F - i * 6.6 - 0.16, F - i * 6.6 + 0.16, white, { all: true, skip: "top bottom", cell: 40 });
        for (i = 0; i < 6; i++) { var pu = A + 20 + i * 13.4, py = 67.4 + (i % 2); k.rod([pu, py, F - 9], [pu, lid(pu, F - 9), F - 9], 0.05, blk, { n: 3 }); k.lathe([[1.0, py - 0.9], [0.9, py - 0.2], [0.1, py]], pu, F - 9, M.light("#ffd28c", 3), { n: 7 }); } k.box(A + 28, A + 58, fl, fl + 3.8, F - 20, F - 18, wood, one); for (i = 0; i < 22; i++) k.box(A + 30 + i * 1.25, A + 30.4 + i * 1.25, fl + 5.4, fl + 6.2 + 0.5 * k.rnd(), F - 22.7, F - 22.4, M.light(k.pick(["#ffb14a", "#e8743a", "#8fc7a0", "#f2d58a"]), 0.8), one); });
      for (i = 0; i < 6; i++) k.light(A + 20 + i * 13.4, 66.2, F - 9, "#ffcb88", 0.68, { r: 1 }); [A + 30, A + 70].forEach(function (u) { k.light(u, 62.5, F + 5.6, "#ffbe78", 0.24, { r: 1 }); });
      var room = A + 13; for (i = 0; i < 17; i++) { figure(k, room, fl, F - k.between(1.2, 6), k.between(5.2, 6.2), k.between(-35, 20), k.pick([0, 0, 1, 3, 3])); room += k.between(3.2, 6.6); if (room > B - 3) break; }

      // ---- the terrace beyond it: paving, a rail, lamps on strings, heaters, people along the edge
      var t0 = B + 1, t1 = R1 - 1; k.face([B, fl, F], [R1, fl, F], [R1, fl, back], [B, fl, back], M.pave("#8c8478", { size: 4 }), { cell: 9 }); fence(k, [B + 0.4, F - 0.6], [R1 - 0.4, F - 0.6], TP + 0.7, 1.5, white, { gap: 6.8, r: 0.07, post: 90, rails: [0.7, 1.45] }); k.box(B + 26, R1 - 2, fl, fl + 11, F - 34, F - 20, wood, { cell: 9 }); k.box(B + 24, R1, fl + 11, fl + 12, F - 36, F - 17, cap, { all: true, cell: 9 }); k.shop({ u: [B + 28, R1 - 8], y: [fl + 0.2, fl + 9.6], o: F - 19.9, scene: "bar", level: 1.0, deep: 8, frame: blk, bulk: 0, parts: ["glass 1", "glass 1", "glass 1", "glass 1"] });
      k.group(function () { [B + 22, B + 46, R1 - 3].forEach(function (u) { k.box(u - 0.12, u + 0.12, fl, fl + 12.6, F - 1.4, F - 1.16, blk, { all: true, cell: 40 }); }); [B + 12, B + 37, B + 58].forEach(function (u) { k.rod([u, fl, F - 5], [u, fl + 7, F - 5], 0.1, white, { n: 4 }); k.lathe([[0.5, fl + 6.1], [0.45, fl + 7]], u, F - 5, M.light("#ff7a30", 5), { n: 7 }); k.lathe([[1.5, fl + 7.1], [0.1, fl + 7.7]], u, F - 5, white, { n: 9 }); }); });
      [[B + ov - 1, lid(B, F) - 0.4, B + 22, fl + 12.5], [B + 22, fl + 12.5, B + 46, fl + 12.5], [B + 46, fl + 12.5, R1 - 3, fl + 12.5]].forEach(function (s) { bulbs(k, [s[0], s[1], F - 1.3], [s[2], s[3], F - 1.3], { gap: 2.4, sag: 1.7, lamps: 2, cast: 0.24, power: 6 }); }); [B + 12, B + 37, B + 58].forEach(function (u) { k.light(u, fl + 6.4, F - 4.4, "#ff9a50", 0.22, { r: 0.6 }); });
      var at = B + 3; while (at < R1 - 2) { figure(k, at, fl, F - k.between(1.6, 2.6), k.between(5.2, 6.3), k.between(-25, 15), k.pick([0, 1, 1, 2, 3, 3]), true); if (k.rnd() < 0.4) figure(k, at + 0.9, fl, F - k.between(4, 8), k.between(5.3, 6.2), k.between(-50, 40), k.pick([0, 3, 3]), true); at += k.between(1.7, 3.1); }
      // the right end and the back, plain
      k.at({ at: [R1, 0, F], turn: 90 }, function () {      // u: feet back from the front corner. This is the side the player sees.
        var door = M.paint("#1e2125", { rough: 0.45 }), fr = M.metal("#92a4a8", { rough: 0.4 }), fin = M.paint("#949a98", { rough: 0.8, grime: 0.25 }), plate2 = M.paint("#dfe0dc", { rough: 0.6 });
        lampWall(0, 41, 0, TP, 0, [25], 35.8); lampWall(41.2, 65, 0, TP, -3.9, [53], 35.8); sconce(25, 35.8, 0); sconce(53, 35.8, -3.9);
        panels(0, 17.4, 0, 44, 0.3, 5); k.box(-0.4, 17.8, 44, 45, 0, 1.3, cap); k.box(17.4, 17.8, 0, 44, 0, 0.6, cap); [[0.9, 7.6], [16.2, 6.7], [27, 6.5], [37.4, 6.5]].forEach(function (q) { pane(7.3, q[0], 6, q[1], 0.62); pane(0.7, q[0], 1.7, q[1], 0.62); });
        k.box(21.9, 28.9, 0, 7.5, 0, 0.12, fr); k.box(22.2, 25.32, 0, 7.2, 0.1, 0.2, door); k.box(25.48, 28.6, 0, 7.2, 0.1, 0.2, door); [8.2, 12.5].forEach(function (y) { k.box(24, 26, y, y + 1.4, 0, 0.1, plate2, one); });
        var B0 = [0.3, 4.3, 7, 9, 13.5, 16, 18.3, 24.2, 26.7, 29.3, 34.8, 37.2, 39.8, 45.9, 48.2, 50.9, 56.3], lit = M.light("#cdb275", 0.75), off = M.glaze("#3a4044", { bay: 5, floor: 6, lit: 0 });
        for (var n = 0; n < 16; n++) { var dim = n === 4 || n === 7 || n === 10 || n === 13; k.face([33.7, B0[n], 0.1], [38.7, B0[n], 0.1], [38.7, B0[n + 1], 0.1], [33.7, B0[n + 1], 0.1], dim ? off : lit, one); k.box(33.7, 38.6, B0[n + 1] - 0.14, B0[n + 1] + 0.14, 0.1, 0.35, fr, one); } [33.5, 36.05, 38.35].forEach(function (u) { k.box(u, u + 0.3, 0, 56.3, 0.1, 0.4, fr, { cell: 14 }); });
        [12, 30, 48].forEach(function (y) { k.light(36.2, y, 2.6, "#e8c988", 0.16, { r: 0.8 }); });
        k.box(38.7, 41.3, 0, 63.4, -4, 1.7, fin, { all: true, cell: 7 }); k.box(-0.5, 38.7, TP - 0.2, TP + 0.7, -0.6, 0.5, cap, wide); k.box(41.3, 65, TP - 0.2, TP + 0.7, -4.5, -3.4, cap, wide);
      }); k.face([R1, 0, F - 62], [R0, 0, F - 62], [R0, TP, F - 62], [R1, TP, F - 62], brick, { cell: 30 }); k.face([R0, TP - 1.5, back], [R1, TP - 1.5, back], [R1, TP - 1.5, F - 62], [R0, TP - 1.5, F - 62], gravel, { cell: 30 }); k.face([B, fl, back], [A, fl, back], [A, lid(A, back), back], [B, lid(B, back), back], GR[1], { cell: 14 }); k.face([A, fl, back], [A, fl, F], [A, lid(A, F), F], [A, lid(A, back), back], GR[1], wide);
      k.group(function () { [R0 + 100, R0 + 126, R0 + 150, R1 - 0.6].forEach(function (u) { k.rod([u, TP + 0.6, F - 0.3], [u, TP + 5.4, F - 0.3], 0.05, white, { n: 3 }); }); });
    });
    [[207, -8, "elm", 28], [273, -10, "maple", 30], [301, -7, "maple", 26], [71, -6, "elm", 30], [35, -4, "maple", 34]].forEach(function (t) { k.spot("tree", t[0], t[1], { kind: t[2], h: t[3] }); }); [[161, -14, 20], [167, -12, 200], [191, -20, 90]].forEach(function (p) { k.spot("person", p[0], p[1], { y: 0.1, turn: p[2] }); }); k.spot("car", 179, -10, { y: 0.1, turn: 90 });
  });

  // A gold ten-foot canopy with supper laid out: a cloth-covered table of trays, buns and cups, a slow cooker, two coolers, chairs.
  T.model("tent-gold", { w: 13, h: 11, d: 13, cell: 2.6 }, function (k) {
    k.plot = [-9, 22, -22, 9]; apart(k); var i, one = { cell: 40 }, g = M.cloth("#eaa81f"), foil = M.metal("#c9ccce", { rough: 0.25 }), red = M.paint("#b3231b", { rough: 0.4 }), wht = M.paint("#e9e7e0", { rough: 0.5 });
    k.at({ at: [6.5, 0, -6.5] }, function () {
      var dk = M.cloth("#26262c"); popup(k, { top: g, val: g, top2: dk, val2: dk, lamp: 0.27, color: "#fff1d6" }); drape(k, -4.2, 3.8, -3.9, -1.5, 2.7, M.cloth("#1d1d20")); mat(k, -4.5, 4.5, -4.4, 4.7, M.paint("#3f6a36", { rough: 1, grime: 0.7 }), M.paint("#2b4a26", { rough: 1 }));
      k.group(function () {
        [[-3.3, "#6b3319"], [-1.9, "#b98a45"], [-0.5, "#7d3a1c"], [0.9, "#c9b27a"]].forEach(function (t) { k.box(t[0] - 0.6, t[0] + 0.6, 2.7, 2.95, -3.4, -2.4, foil, one); k.face([t[0] - 0.52, 2.96, -2.46], [t[0] + 0.52, 2.96, -2.46], [t[0] + 0.52, 2.96, -3.34], [t[0] - 0.52, 2.96, -3.34], M.paint(t[1], { rough: 0.8 }), one); });
        for (i = 0; i < 6; i++) k.ball([-3.6 + i * 0.36, 2.86 + (i % 2) * 0.05, -1.95 - 0.16 * (i % 2)], 0.2, M.paint("#c98d45"), { n: 5 }); k.lathe([[0.5, 2.7], [0.55, 3.3], [0.5, 3.36], [0.1, 3.55]], 2.5, -2.9, M.paint("#22201f", { rough: 0.3 }), { n: 9 }); [[1.7, 0], [1.95, 1], [2.2, 0], [1.82, 2], [2.08, 2]].forEach(function (c, n) { k.lathe([[0.1, 2.7 + (n > 2 ? 0.02 : 0)], [0.15, 3.1]], c[0], -1.75 - 0.24 * (c[1] === 1 ? 1 : 0), red, { n: 6 }); }); [["#b3231b", 0.0], ["#d9a514", 0.24], ["#e7e2d2", 0.48]].forEach(function (b) { k.lathe([[0.1, 2.7], [0.1, 3.25], [0.03, 3.42]], 0.1 + b[1], -1.8, M.paint(b[0], { rough: 0.3 }), { n: 5 }); }); k.box(3.0, 3.6, 2.7, 3.5, -3.6, -3.0, wht, one); k.box(-4.0, -3.3, 2.7, 3.05, -2.0, -1.7, M.paint("#d8c08a"), one);
        k.lathe([[0.55, 0], [0.62, 2.0], [0.66, 2.06]], 4.3, -3.6, M.paint("#24282c", { rough: 0.6 }), { n: 9 }); k.box(-0.3, 0.3, 6.0, 8.4, -0.3, 0.3, M.paint("#0f0f10"), { skip: "front back left right top bottom", cell: 40 });
      });
      cooler(k, 3.0, 2.4, 80, "#a3261d"); cooler(k, 3.1, -0.4, 95, "#274d86"); k.at({ at: [3.0, 1.32, 2.4] }, function () { for (i = 0; i < 3; i++) k.lathe([[0.11, 0], [0.11, 0.42], [0.08, 0.46]], -0.2 + i * 0.26, 0.1 * (i % 2), foil, { n: 5 }); }); camp(k, -3.2, 2.7, 38, M.cloth("#202227")); camp(k, -3.6, 0.2, 62, M.cloth("#202227"));
      bulbs(k, [-5, 7.7, 5.14], [5, 7.7, 5.14], { gap: 1.2, sag: 0.28, lamps: 0, power: 4 });
    });
    [[5.4, -5.4, 150], [7.4, -4.4, 215], [7.7, -7.2, 175], [3.2, -3.8, 38], [6, 0.6, 180], [9.8, -1.2, 230]].forEach(function (p, n) { k.spot("person", p[0], p[1], { turn: p[2], pose: n === 3 ? "sit" : undefined }); });
  });

  // A black canopy with the game on a television, a tall table to stand at, coolers and a string of lamps round the edge.
  T.model("tent-black", { w: 13, h: 11, d: 13, cell: 2.6 }, function (k) {
    k.plot = [-9, 22, -22, 9]; apart(k); var i, one = { cell: 40 }, b = M.cloth("#26262c"), blk = M.paint("#131314", { rough: 0.4 }), foil = M.metal("#c9ccce", { rough: 0.25 }), wood = M.boards("#7c5a38", { h: 0.5 });
    k.at({ at: [6.5, 0, -6.5] }, function () {
      popup(k, { top: b, val: M.cloth("#eaa81f"), lamp: 0.30, color: "#ffe9c4" }); drape(k, -3.9, 2.6, -4.1, -2.2, 2.7, M.cloth("#d79a1e")); mat(k, -4.5, 4.5, -4.4, 4.7, M.paint("#8d8371", { rough: 1, grime: 0.7 }), M.paint("#2c2b2b", { rough: 1 }));
      k.group(function () {
        // the television: grass, a painted line or two, a crowd, no marks
        k.box(-2.7, 1.5, 3.3, 5.75, -3.5, -3.3, blk, one); k.box(-0.9, -0.3, 2.7, 3.3, -3.5, -3.3, blk, one); k.box(-1.5, 0.3, 2.7, 2.78, -3.8, -3.0, blk, one); k.face([-2.58, 3.42, -3.28], [1.38, 3.42, -3.28], [1.38, 4.8, -3.28], [-2.58, 4.8, -3.28], M.light("#3f9a3c", 1.5), one); k.face([-2.58, 4.8, -3.28], [1.38, 4.8, -3.28], [1.38, 5.63, -3.28], [-2.58, 5.63, -3.28], M.light("#59607c", 1.1), one); [-1.9, -0.9, 0.1, 1.0].forEach(function (x) { k.face([x - 0.03, 3.42, -3.26], [x + 0.03, 3.42, -3.26], [x * 0.86 - 0.05, 4.8, -3.26], [x * 0.86 - 0.1, 4.8, -3.26], M.light("#e8f2e4", 1.6), one); }); for (i = 0; i < 9; i++) { var x = -2.2 + i * 0.4, y = 3.62 + 0.75 * k.rnd(); k.face([x - 0.05, y, -3.25], [x + 0.05, y, -3.25], [x + 0.05, y + 0.26, -3.25], [x - 0.05, y + 0.26, -3.25], M.light(i % 2 ? "#e8b02a" : "#e6e9ee", 1.4), one); } for (i = 0; i < 26; i++) { var u = -2.5 + 3.8 * k.rnd(), v = 4.86 + 0.68 * k.rnd(); k.face([u, v, -3.26], [u + 0.09, v, -3.26], [u + 0.09, v + 0.08, -3.26], [u, v + 0.08, -3.26], M.light(k.pick(["#e0a92a", "#c9ccd6", "#8e3a30", "#2a2c38"]), 1.4), one); }
        k.box(-3.7, -2.9, 2.7, 3.9, -3.4, -2.7, blk, one); k.lathe([[0.27, 0], [0.28, 0.02], [0.02, 0.04]].map(function (r) { return [r[0], 3.0 + r[1]]; }), -3.3, -2.65, M.paint("#3a3b3e"), { n: 7 }); for (i = 0; i < 5; i++) k.lathe([[0.1, 2.7], [0.15, 3.1]], 1.75 + (i % 3) * 0.3, -2.7 - 0.32 * (i > 2 ? 1 : 0), M.paint("#b3231b", { rough: 0.4 }), { n: 6 });
        // tall round table with a jug and a bowl
        [[2.3, 1.7]].forEach(function (t) { k.lathe([[0.85, 0.02], [0.1, 0.12], [0.09, 3.4], [1.15, 3.42], [1.17, 3.52], [0.01, 3.54]], t[0], t[1], blk, { n: 9 }); k.lathe([[0.32, 3.54], [0.36, 4.1], [0.3, 4.3], [0.1, 4.42]], t[0] - 0.3, t[1], M.paint("#cf5a1c", { rough: 0.3 }), { n: 9 }); k.lathe([[0.2, 3.54], [0.46, 3.84]], t[0] + 0.5, t[1] + 0.2, foil, { n: 9 }); });
        k.box(-4.4, -2.0, 0.0, 0.18, 0.2, 2.6, wood, one); k.box(-4.3, -2.1, 0.18, 1.5, 0.35, 2.45, M.paint("#30373d", { rough: 0.5 }), { skip: "top", cell: 40 }); k.box(-4.35, -2.05, 1.5, 1.72, 0.3, 2.5, M.paint("#e2e2dd", { rough: 0.4 }), one);
      });
      cooler(k, 3.3, -3.0, 86, "#24282d"); cooler(k, 3.4, -0.7, 94, "#e2a01c"); camp(k, -1.2, 1.6, 176, M.cloth("#d9a022")); [[[-5.12, 7.7, 5.12], [5.12, 7.7, 5.12]], [[-5.12, 7.7, -5.0], [-5.12, 7.7, 5.12]]].forEach(function (q) { bulbs(k, q[0], q[1], { gap: 1.15, sag: 0.24, lamps: 1, cast: 0.05, power: 4.5 }); });
    });
    k.light(5.9, 4.6, -8.9, "#8fc58a", 0.07, { r: 0.8 }); [[5.3, -4.9, 176, "sit"], [8.0, -3.4, 200], [10.5, -4.8, 265], [3.2, -2.2, 160], [7, 0.4, 185]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2], pose: p[3] }); });
  });

  // The big striped tent before the red-roofed cottage on a game day: forty feet along the walk, twenty deep, hipped at both ends, black and gold from
  // the ridge down to the eave, long tables under it. No word and no mark on it.
  T.model("tent-striped", { w: 40, h: 14, d: 20, cell: 2.8 }, function (k) {
    k.plot = [-9, 49, -28, 9]; apart(k); var i, one = { cell: 40 }, dk = M.cloth("#1d1d21"), gd = M.cloth("#eaa81f"), leg = M.metal("#d3d5d6", { rough: 0.35 }), E = 8, PK = 13.4;
    function slope(w, h, D, n) {      // one side, seen from outside: w feet of eave, the hips h feet in from its ends, the ridge D feet back, n stripes
      function t(x) { return Math.max(0, Math.min(1, x / h, (w - x) / h)); } function P(x) { return [x, E + (PK - E) * t(x), -D * t(x)]; }
      for (var j = 0; j < n; j++) { var m = j % 2 ? gd : dk, cut = [w * j / n].concat([h, w - h].filter(function (x, q) { return x > w * j / n + 0.01 && x < w * (j + 1) / n - 0.01 && !(q && h === w - h); }), [w * (j + 1) / n]);
        for (var c = 0; c < cut.length - 1; c++) { var a = cut[c], b = cut[c + 1], A = [a, E, 0], B = [b, E, 0], U = P(b), V = P(a); if (t(a) < 0.001) V = U; if (t(b) < 0.001) U = V; k.face(A, B, U, V, m, { cell: 6 }); k.face(B, A, V, U, m, { cell: 6 });
          k.face([a, E - 0.95, 0.03], [b, E - 0.95, 0.03], [b, E + 0.04, 0.03], [a, E + 0.04, 0.03], m, one); k.face([b, E - 0.95, 0.01], [a, E - 0.95, 0.01], [a, E + 0.04, 0.01], [b, E + 0.04, 0.01], m, one); } }
    }
    k.group(function () { slope(40, 6, 10, 17); k.at({ at: [40, 0, 0], turn: 90 }, function () { slope(20, 10, 6, 7); }); k.at({ at: [40, 0, -20], turn: 180 }, function () { slope(40, 6, 10, 17); }); k.at({ at: [0, 0, -20], turn: -90 }, function () { slope(20, 10, 6, 7); }); });
    k.group(function () { [0.25, 13.4, 26.6, 39.75].forEach(function (u) { [-0.25, -19.75].forEach(function (o) { k.box(u - 0.1, u + 0.1, 0, E, o - 0.1, o + 0.1, leg, { all: true, skip: "top bottom", cell: 40 }); }); }); [0.25, 39.75].forEach(function (u) { k.box(u - 0.1, u + 0.1, 0, E, -10.1, -9.9, leg, { all: true, skip: "top bottom", cell: 40 }); }); });
    drape(k, 4, 15.5, -7.6, -4.8, 2.6, gd); drape(k, 22, 35, -7.6, -4.8, 2.6, dk); drape(k, 8, 30, -17.4, -14.8, 2.6, M.cloth("#dedbd2")); cooler(k, 17.4, -5.6, 88, "#a3261d"); cooler(k, 19.6, -5.4, 92, "#274d86"); cooler(k, 37.4, -12, 15, "#24282d"); camp(k, 12, -11.2, 20, M.cloth("#202227")); camp(k, 27, -11, -25, M.cloth("#d9a022"));
    k.group(function () { for (i = 0; i < 9; i++) { var u = i < 4 ? 5 + i * 2.8 : 23 + (i - 4) * 2.7; k.box(u - 0.7, u + 0.7, 2.6, 2.85, -6.9, -5.8, M.metal("#c9ccce", { rough: 0.25 }), one); } });
    bulbs(k, [0.4, 7.9, 0.1], [20, 7.9, 0.1], { gap: 1.7, sag: 0.25, lamps: 1, cast: 0.06, power: 4 }); bulbs(k, [20, 7.9, 0.1], [39.6, 7.9, 0.1], { gap: 1.7, sag: 0.25, lamps: 1, cast: 0.06, power: 4 });
    [8, 20, 32].forEach(function (u) { k.light(u, 8.6, -10, "#fff0d6", 0.34, { r: 0.9 }); });
    [[6.5, -3.4, 176], [10.2, -3.2, 190], [13.6, -9.4, 5], [18.4, -8.6, 120], [24.5, -3.3, 170], [28.2, -3.0, 200], [31, -9.6, 0], [35.6, -3.6, 215], [21, -12.4, 60], [2.6, 1.4, 160], [16.5, 1.8, 200], [38.4, 1.6, 230]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2] }); });
  });

  // The gyro stand of game days: a white peaked tent behind royal-blue banners with gold letters, a counter with the spit turning
  // under a red lamp, a tub of lemons, and the menu on a tall white board.
  T.model("vendor-stand", { w: 18, h: 12, d: 14, cell: 2.6 }, function (k) {
    k.plot = [-9, 27, -22, 9]; apart(k); var i, one = { cell: 40 }, wt = M.cloth("#e6e4dc"), blue = "#1f4fae", steel = M.metal("#b9bdc0", { rough: 0.25 }), blk = M.paint("#161617", { rough: 0.5 }), gold = "#f0b323";
    k.at({ at: [9, 0, -9.4], turn: 45 }, function () {      // one corner points to the road, a banner on each side of it
      popup(k, { top: wt, val: wt, lamp: 0.21, eave: 7.6, color: "#fff4e0" }); k.group(function () { for (i = 0; i < 3; i++) { k.loft([0, 1].map(function (r) { var g = []; for (var j = 0; j <= 6; j++) { var x = -4.9 + 9.8 * j / 6; g.push(i === 0 ? [x, r * 7.4, -4.9 + 0.12 * Math.sin(j * 2.2)] : [i === 1 ? -4.9 : 4.9, r * 7.4, i === 1 ? -4.9 + (x + 4.9) * 0.55 : 0.5 - (x + 4.9) * 0.55]); } return g; }), wt, { closed: false }); } });
      // the banners hang round the front and the left side
      function banner(w, t) { k.sign({ text: t, u: 0, y: 0, w: w, h: 2.6, o: 0.06, thick: 0.05, font: "fat", weight: 700, color: gold, back: blue, power: 0.0, res: 48, draw: function (c, cw, ch) { c.fillStyle = blue; c.fillRect(0, 0, cw, ch); c.fillStyle = "#dfe6f2"; c.fillRect(0, 0, cw * 0.012, ch); 
        // a thin Greek key along both edges: it reads as plain trim from the street
        var g = ch * 0.026, unit = g * 6, n = Math.floor(cw * 0.965 / unit), x0 = (cw - n * unit) / 2, i; c.fillStyle = "#dfe6f2"; [ch * 0.035, ch * 0.835].forEach(function (y) { for (i = 0; i < n; i++) { var x = x0 + i * unit; c.fillRect(x, y, g * 5, g); c.fillRect(x, y, g, g * 5); c.fillRect(x + g * 4, y, g, g * 3); c.fillRect(x + g * 2, y + g * 2, g * 3, g); c.fillRect(x, y + g * 4, g * 6, g); } }); c.fillStyle = gold; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "800 " + Math.round(ch * 0.72) + "px 'Archivo Black','Arial Black',Impact,sans-serif"; c.fillText(t, cw / 2, ch * 0.525, cw * 0.66); } }); }
      k.at({ at: [-5.2, 7.0, 5.2] }, function () { banner(10.4, "GYROS"); }); k.at({ at: [-5.25, 7.0, -5.0], turn: -90 }, function () { banner(10.2, "GYROS"); });
      k.light(0, 7.4, 7.6, "#fff0d8", 0.085, { r: 0.6 }); k.light(-7.4, 7.4, 0, "#fff0d8", 0.06, { r: 0.6 }); k.light(0, 5.6, 7.2, "#ffe9c8", 0.10, { r: 0.8 });
      // counter along the front, another down the left
      drape(k, -4.6, 4.6, 3.0, 4.8, 3.1, M.cloth("#2f62bd")); drape(k, -4.7, -3.1, -3.8, 3.0, 3.1, M.cloth("#2f62bd"));
      k.group(function () {
        // the spit: a cone of meat between two steel posts, a red-hot grille behind it
        k.box(-4.0, -2.3, 3.1, 3.3, 3.2, 4.4, steel, one); k.box(-3.95, -2.35, 3.3, 6.0, 3.2, 3.32, steel, one); for (i = 0; i < 4; i++) k.face([-3.8, 3.55 + i * 0.58, 3.34], [-2.5, 3.55 + i * 0.58, 3.34], [-2.5, 3.9 + i * 0.58, 3.34], [-3.8, 3.9 + i * 0.58, 3.34], M.light("#ff4a16", 3), one); k.rod([-3.15, 3.3, 3.85], [-3.15, 6.1, 3.85], 0.05, steel, { n: 4 }); k.lathe([[0.2, 3.5], [0.36, 3.7], [0.44, 4.3], [0.56, 4.9], [0.6, 5.4], [0.42, 5.62], [0.02, 5.66]], -3.15, 3.85, M.paint("#7a3c1c", { rough: 0.45 }), { n: 9 });
        k.box(-1.7, 0.7, 3.1, 3.5, 3.3, 4.5, steel, one); for (i = 0; i < 4; i++) k.face([-1.6 + i * 0.58, 3.51, 4.4], [-1.12 + i * 0.58, 3.51, 4.4], [-1.12 + i * 0.58, 3.51, 3.4], [-1.6 + i * 0.58, 3.51, 3.4], M.paint(["#c4a05c", "#8a4422", "#c9402c", "#8fae4e"][i], { rough: 0.8 }), one); k.box(-1.75, 0.75, 4.55, 4.62, 4.3, 4.6, M.metal("#d5dadb", { rough: 0.15 }), one); [-1.7, 0.66].forEach(function (x) { k.box(x, x + 0.06, 3.5, 4.55, 4.4, 4.5, steel, one); });
        // lemonade: a clear-sided jug with a tap, lemons in a tub, cups
        k.lathe([[0.6, 3.1], [0.62, 3.2], [0.62, 4.7], [0.66, 4.75], [0.6, 5.0], [0.15, 5.1]], 2.2, 3.9, M.paint("#ecd65a", { rough: 0.2 }), { n: 9 }); k.box(2.1, 2.3, 3.4, 3.6, 4.5, 4.75, blk, one); k.lathe([[0.62, 3.1], [0.8, 3.65]], 3.7, 3.85, steel, { n: 9 }); for (i = 0; i < 8; i++) { var a = i * 0.9; k.ball([3.7 + Math.sin(a) * 0.42 * (i ? 1 : 0), 3.72 + (i ? 0 : 0.18), 3.85 + Math.cos(a) * 0.42 * (i ? 1 : 0)], 0.21, M.paint("#ecc62a", { rough: 0.4 }), { n: 7 }); } for (i = 0; i < 4; i++) k.lathe([[0.13, 3.1], [0.18, 4.2 - 0.25 * (i % 2)]], 1.0 + i * 0.13 * (i % 2 ? 1 : 3) * 0.7, 3.55 + (i % 2) * 0.4, M.paint("#f0eee6"), { n: 6 });
        // behind: a griddle on a stand with its gas bottle, boxes, a fan of light over it
        k.box(-1.8, 1.8, 2.7, 3.2, -3.9, -2.2, blk, one); k.face([-1.7, 3.21, -2.3], [1.7, 3.21, -2.3], [1.7, 3.21, -3.8], [-1.7, 3.21, -3.8], M.metal("#4a4541", { rough: 0.3 }), one); [-1.6, 1.6].forEach(function (x) { k.box(x - 0.06, x + 0.06, 0, 2.7, -2.5, -2.38, blk, one); }); for (i = 0; i < 7; i++) k.box(-1.4 + i * 0.42, -1.1 + i * 0.42, 3.22, 3.3, -3.2 + 0.4 * (i % 2), -2.8 + 0.4 * (i % 2), M.paint(i % 2 ? "#a4602c" : "#caa15a"), one); k.lathe([[0.5, 0], [0.55, 0.3], [0.55, 1.1], [0.3, 1.37], [0.12, 1.4], [0.12, 1.6]], 2.6, -3.1, M.paint("#dcdcd6", { rough: 0.4 }), { n: 9 }); k.box(3.2, 4.6, 0, 1.3, -4.3, -2.9, M.paint("#a57c4c"), one); k.box(3.3, 4.5, 1.3, 2.3, -4.2, -3.0, M.paint("#94703f"), one);
      }); cooler(k, 3.6, 0.4, 90, "#24406e"); k.light(-3.1, 5.0, 4.6, "#ff7a3a", 0.035, { r: 0.4 }); k.smoke(0, 3.5, -3, 1.3);
    });
    [[5.5, -6.4, 0], [8.4, -6.0, 10], [4.5, -8.8, 30], [5, 0.8, 180], [7.6, 1.6, 170], [10.4, 2.4, 200], [14.8, 2.2, 185]].forEach(function (p) { k.spot("person", p[0], p[1], { turn: p[2] }); });
  });

  // A long steel charcoal grill with supper on it, smoke going up, its bag of coals, a side table and a tub for the ash.
  T.model("grill", { w: 9.5, h: 5, d: 5, cell: 2.5 }, function (k) {
    k.plot = [-10, 20, -14, 10]; apart(k); var one = { cell: 40 }, blk = M.paint("#1a1a1b", { rough: 0.6 }), i; k.at({ at: [4.1, 0, -2.5], turn: -4 }, function () { grill(k, 5.6, 0.06); });
    k.group(function () {
      // the spit rail and its hood of steel at the back, tools on a hook
      k.at({ at: [4.1, 0, -2.5], turn: -4 }, function () { var st = M.metal("#5b5e61", { rough: 0.45 }); var lid = M.paint("#2a2826", { rough: 0.8 }); k.at({ at: [0, 3.02, -1.0], lean: 0 }, function () { var g = []; for (i = 0; i <= 6; i++) { var a = -0.35 + i / 6 * 2.55; g.push([-0.86 - Math.cos(a) * 0.92 + 0.92, 0.92 * Math.sin(a) + 0.32]); } for (i = 0; i < 6; i++) k.face([-2.8, g[i][1], g[i][0]], [2.8, g[i][1], g[i][0]], [2.8, g[i + 1][1], g[i + 1][0]], [-2.8, g[i + 1][1], g[i + 1][0]], lid, one); [-2.8, 2.8].forEach(function (x) { for (i = 0; i < 5; i++) k.face([x, g[0][1], g[0][0]], [x, g[i + 1][1], g[i + 1][0]], [x, g[i + 2][1], g[i + 2][0]], [x, g[i + 2][1], g[i + 2][0]], lid, one); }); k.rod([-1.6, g[6][1] + 0.16, g[6][0] + 0.12], [1.6, g[6][1] + 0.16, g[6][0] + 0.12], 0.05, M.metal("#c9ccce", { rough: 0.25 }), { n: 5 }); [-1.6, 1.6].forEach(function (x) { k.box(x - 0.05, x + 0.05, g[6][1] - 0.02, g[6][1] + 0.16, g[6][0] + 0.04, g[6][0] + 0.16, blk, one); }); }); [[-3.6, 0.7], [-3.4, 0.5], [-3.75, 0.45]].forEach(function (t, n) { k.box(t[0], t[0] + 0.05, 1.5, 2.86, t[1], t[1] + 0.05, M.metal("#c4c8ca", { rough: 0.25 }), { all: true, cell: 40 }); k.box(t[0] - 0.08, t[0] + 0.13, 1.3, 1.55, t[1], t[1] + 0.05, M.metal("#c4c8ca", { rough: 0.25 }), one); }); [[3.05, "#b3231b"], [3.28, "#d9a514"], [3.5, "#4c2413"]].forEach(function (b) { k.lathe([[0.1, 2.95], [0.1, 3.5], [0.03, 3.66]], b[0], 0.25, M.paint(b[1], { rough: 0.3 }), { n: 5 }); }); k.box(3.0, 3.75, 2.95, 3.05, -0.65, -0.1, M.metal("#c9ccce", { rough: 0.25 }), one); for (i = 0; i < 4; i++) k.box(3.05, 3.7, 3.05 + i * 0.07, 3.1 + i * 0.07, -0.6, -0.15, M.paint("#caa15a"), one); });
      k.box(8.0, 9.2, 0, 1.75, -3.4, -2.7, M.cloth("#2a4d8a"), { cell: 40, all: true, skip: "bottom" }); k.face([8.12, 0.45, -2.68], [9.08, 0.45, -2.68], [9.08, 1.35, -2.68], [8.12, 1.35, -2.68], M.cloth("#d8d3c4"), one); k.lathe([[0.42, 0], [0.5, 1.15], [0.54, 1.2]], 8.7, -1.3, M.metal("#8d9295", { rough: 0.4 }), { n: 9 }); k.lathe([[0.46, 1.0], [0.02, 1.06]], 8.7, -1.3, M.paint("#3d3a37"), { n: 9 });
    }); k.spot("person", 3.2, -5.4, { turn: 8 }); k.spot("person", 6.4, -0.3, { turn: 200 });
  });

  // A tall pole run up out of the back of the tailgate, a gold flag over a black one. Plain cloth, nothing on it.
  T.model("flag-pole", { w: 8, h: 25, d: 2, cell: 2.6 }, function (k) {
    k.plot = [-8, 16, -10, 8]; apart(k); var one = { cell: 40 }, al = M.metal("#d2d5d7", { rough: 0.25 }), U = 1, O = -1, i, j; k.group(function () {
      [[0, 8, 0.13], [8, 16, 0.105], [16, 24.2, 0.08]].forEach(function (s) { k.lathe([[s[2], s[0]], [s[2], s[1]]], U, O, al, { n: 7 }); k.lathe([[s[2] + 0.04, s[1] - 0.25], [s[2] + 0.04, s[1]]], U, O, M.paint("#222326"), { n: 7 }); }); k.ball([U, 24.4, O], 0.22, M.metal("#d6a93a", { rough: 0.25 }), { n: 10 });
      k.box(U - 0.9, U + 0.9, 0, 0.14, O - 0.9, O + 0.9, M.metal("#3b3d40", { rough: 0.6 }), { all: true, cell: 40 }); k.lathe([[0.3, 0.14], [0.26, 1.5], [0.18, 1.55]], U, O, M.metal("#3b3d40", { rough: 0.6 }), { n: 7 }); [0, 2.1, 4.2].forEach(function (a) { k.box(U + Math.sin(a) * 0.62 - 0.32, U + Math.sin(a) * 0.62 + 0.32, 0.14, 0.62, O + Math.cos(a) * 0.62 - 0.24, O + Math.cos(a) * 0.62 + 0.24, M.cloth("#6b6558"), one); });
      // cloth: each flag swings from the pole in long folds that deepen toward the free end
      function cloth(y, h, w, m, ph) { var rows = []; for (i = 0; i <= 6; i++) { var g = []; for (j = 0; j <= 18; j++) { var t = j / 18, f = i / 6, s = 1 - f; g.push([U + 0.1 + w * t * (0.98 - 0.025 * Math.cos(f * 5 + ph)) - 0.35 * s * t, y - h + h * f - (0.55 + 0.35 * f) * t * t - 0.12 * Math.sin(t * 6 + ph) * t, O + 0.6 * Math.pow(t, 0.8) * Math.sin(t * 7.6 + s * 1.7 + ph) + 0.13 * t * Math.sin(t * 19 + s * 3.4 + ph * 2)]); } rows.push(g); } sheet(k, rows, m); [0.02, h - 0.1].forEach(function (d) { k.ball([U + 0.12, y - d, O], 0.07, al, { n: 4 }); }); }
      cloth(23.8, 4, 6.2, M.cloth("#e6a41e"), 0.3); cloth(19.2, 3.8, 6, M.cloth("#1d1d21"), 1.7);
    });
  });

  // A wooden power pole, grey with age and a little out of true: crossarm across the street line, transformer, the clamps lower down where
  // the telephone lines hang, a pipe up one side. The wires themselves are drawn by the street.
  T.model("utility-pole", { w: 4, h: 40, d: 9, cell: 4 }, function (k) {
    k.plot = [-8, 12, -14, 8]; apart(k); var U = 2, O = -4.5, i, one = { cell: 40 }, wood = M.boards("#8c7d6b", { up: true, h: 0.34, wear: 1 }), arm = M.boards("#7d7060", { h: 0.4, wear: 1 }), st = M.metal("#8f9496", { rough: 0.5 }), can = M.metal("#9da3a5", { rough: 0.45 }), por = M.paint("#7b4a35", { rough: 0.2 }), blk = M.paint("#1a1a1b", { rough: 0.5 });
    k.lathe([[0.62, -0.2], [0.58, 1], [0.5, 12], [0.42, 26], [0.34, 38.6], [0.02, 38.8]], U, O, wood, { n: 9 });
    k.group(function () {
      // the arm, its two flat braces, four insulators on top
      k.box(U - 0.62, U - 0.3, 35.2, 35.6, O - 4.2, O + 4.2, arm, { all: true, cell: 6 }); [-1, 1].forEach(function (e) { k.face([U - 0.64, 33.6, O + e * 0.1], [U - 0.64, 33.6, O + e * 0.3], [U - 0.64, 35.3, O + e * 2.5], [U - 0.64, 35.3, O + e * 2.3], st, one); k.face([U - 0.6, 33.5, O + e * 0.3], [U - 0.4, 33.5, O + e * 0.3], [U - 0.4, 35.3, O + e * 2.5], [U - 0.6, 35.3, O + e * 2.5], st, one); }); function pin(u, y, o) { k.lathe([[0.05, y], [0.05, y + 0.3], [0.2, y + 0.32], [0.12, y + 0.44], [0.19, y + 0.5], [0.1, y + 0.66], [0.02, y + 0.7]], u, o, por, { n: 7 }); } [-3.9, -2.2, 2.2, 3.9].forEach(function (o) { pin(U - 0.46, 35.6, O + o); }); pin(U, 38.7, O);
      // transformer on its bracket with bushings, fuse and leads
      k.box(U - 0.2, U + 0.2, 27.2, 27.6, O + 0.3, O + 0.9, st, one); k.box(U - 0.2, U + 0.2, 29.4, 29.8, O + 0.3, O + 0.9, st, one); k.lathe([[0.62, 26.4], [0.72, 26.52], [0.72, 29.6], [0.76, 29.62], [0.76, 29.8], [0.5, 30.0], [0.02, 30.1]], U, O + 1.55, can, { n: 10 }); [[-0.3, 1.4], [0.3, 1.75]].forEach(function (b) { k.lathe([[0.1, 30], [0.17, 30.15], [0.1, 30.3], [0.15, 30.45], [0.06, 30.7]], U + b[0], O + b[1], por, { n: 6 }); }); for (i = 0; i < 3; i++) k.lathe([[0.06, 29.0 - i * 0.55], [0.09, 29.1 - i * 0.55]], U + 0.74, O + 1.55, blk, { n: 5 }); k.box(U + 0.42, U + 0.62, 31.4, 33.0, O - 0.4, O - 0.2, por, { all: true, cell: 40 }); k.box(U + 0.3, U + 0.72, 32.1, 32.3, O - 0.44, O - 0.16, st, one);
      k.fine(12, function () { [[[U - 0.3, 30.7, O + 1.4], [U - 0.9, 32.5, O + 1.8], [U - 0.46, 35.9, O + 2.2]], [[U + 0.3, 30.7, O + 1.75], [U + 0.9, 31.6, O + 0.8], [U + 0.5, 31.5, O - 0.3]], [[U + 0.52, 33.0, O - 0.3], [U + 0.8, 34.6, O - 1.2], [U - 0.4, 36.0, O - 2.2]], [[U + 0.74, 28.2, O + 1.6], [U + 1.1, 26.6, O + 0.9], [U + 0.45, 25.1, O + 0.2]]].forEach(function (w) { k.tube(k.curve(w, 5), 0.03, blk, { n: 3, caps: false }); }); });
      // clamps for the lower lines, a small box, the pipe down the back, steps, old staples and a tag
      [[25.1, 0.5], [21.6, 0.46], [20.4, 0.48]].forEach(function (c) { k.box(U - 0.14, U + 0.14, c[0] - 0.3, c[0] + 0.1, O + c[1] - 0.1, O + c[1] + 0.32, blk, one); }); k.box(U - 0.35, U + 0.35, 17.6, 19.2, O + 0.42, O + 0.86, M.metal("#a7abab", { rough: 0.5 }), one); k.box(U - 0.78, U - 0.6, 0, 20.4, O - 0.12, O + 0.12, M.metal("#8b9092", { rough: 0.5 }), { all: true, skip: "top bottom", cell: 7 }); k.box(U - 0.84, U - 0.54, 0, 8, O - 0.18, O + 0.18, M.paint("#55595b"), { all: true, cell: 8 }); k.box(U - 0.14, U + 0.14, 5.6, 6.1, O + 0.5, O + 0.6, M.paint("#d8c23a"), one); k.box(U - 0.2, U + 0.16, 6.6, 7.0, O + 0.49, O + 0.58, M.paint("#cfd2d0"), one);
      for (i = 0; i < 9; i++) { var y = 3.6 + 4.2 * k.rnd(), a = k.between(-0.3, 0.3); k.box(U + a - 0.1, U + a + 0.12, y, y + 0.14 + 0.2 * k.rnd(), O + 0.5, O + 0.58, M.paint(k.pick(["#d9d4c6", "#c8bfae", "#b9742c"])), one); } k.fine(12, function () { k.tube([[U + 0.3, 33.4, O - 0.2], [U + 1.9, 0.2, O - 0.6]], 0.03, st, { n: 3, caps: false }); }); k.box(U + 1.28, U + 1.98, 0.2, 7.8, O - 0.7, O - 0.62, M.paint("#d8b52a", { rough: 0.5 }), { skip: "front back left right top bottom", cell: 40 });
    });
  });
})();
