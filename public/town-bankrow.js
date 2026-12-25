// The east side of Dubuque Street between Iowa Avenue and Washington Street, as it stood in the summer of 2026: Dulcinea on the corner of the
// avenue with its long painted side wall, The SHOP beside it, and, past the alley, the old bank row down to the corner of Washington Street.
// Every front was measured on street-level photographs (map/survey/deadwood-block.json). Each one is exactly as wide as the real one and stands
// wall to wall with its real neighbors: the front runs from u = 0 to u = w and o = 0 is the building line.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  // Layers that stand out a hair from the wall behind them get light points of their own (n: 1, 2, 3 .. for each layer)
  function apart(k, n, fn) { k.fine(2.6 + n * 0.01, fn); }

  // ---------- paint
  // One painted sheet for a model, cut up and laid down in many places. draw(c, FACE) paints it, w by h pixels (w times h: 150,000 at the most).
  // It gives back lay(four corners, [x, y, w, h], options) and shape(...) for a painted panel with an arched top.
  function sheet(k, w, h, draw) {
    var S = T.sheet, kinds = {}, r;
    k.sign({ cut: true, u: 0, y: 0, w: w, h: h, res: 1, plane: function () { return [0, 0, 0]; }, color: "#888888", draw: function (c, a, b, FACE) { c.save(); c.scale(a / w, b / h); draw(c, FACE); c.restore(); } });
    r = S.jobs[S.jobs.length - 1].r;
    function uv(x, y) { return [(r.x + x * r.w / w) / S.w, (r.y + y * r.h / h) / S.h]; }
    function mat(o) {
      var key = [o.power || 0, o.cut ? 1 : 0, o.c || ""].join(), al; if (kinds[key]) return kinds[key]; al = T.hex(o.c || "#8a7a66");
      return kinds[key] = { id: o.cut ? 11 : 10, c: [1, 1, 1], a: 0, b: 0, d: 0, e: o.power || 0, alb: al, emit: o.power ? al.map(function (v) { return v * o.power; }) : null, thin: !!o.cut };
    }
    return {
      // o: { power: how much it glows, cut: true if it is see-through, c: about what color it is, cell }
      lay: function (a, b, c, d, p, o) { o = o || {}; var z = o.inset === undefined ? 0.5 : o.inset, x0 = p[0] + z, x1 = p[0] + p[2] - z, y0 = p[1] + z, y1 = p[1] + p[3] - z; k.face(a, b, c, d, mat(o), { uv: [uv(x0, y1), uv(x1, y1), uv(x1, y0), uv(x0, y0)], blend: !!o.cut, cell: o.cell || 50 }); },
      // flat on a wall that faces you
      flat: function (u0, u1, y0, y1, z, p, o) { this.lay([u0, y0, z], [u1, y0, z], [u1, y1, z], [u0, y1, z], p, o); },
      // a panel whose top follows top(u) (and its foot o.low(u)); us: where its uprights stand
      shape: function (us, y0, y1, top, z, p, o) {
        o = o || {}; var m = mat(o), a = us[0], b = us[us.length - 1], i; function at(u, y) { return uv(p[0] + 0.5 + (u - a) / (b - a) * (p[2] - 1), p[1] + 0.5 + (y1 - y) / (y1 - y0) * (p[3] - 1)); }
        for (i = 0; i < us.length - 1; i++) { var s = us[i], t = us[i + 1], S0 = top(s), T0 = top(t), s0 = o.low ? o.low(s) : y0, t0 = o.low ? o.low(t) : y0; k.face([s, s0, z], [t, t0, z], [t, T0, z], [s, S0, z], m, { uv: [at(s, s0), at(t, t0), at(t, T0), at(s, S0)], blend: !!o.cut, cell: o.cell || 4.2 }); }
      },
      // letters bent round the front of an awning: a half circle of radius R about u, out feet deep, from g0 to g1 degrees
      wrap: function (u, R, out, g0, g1, y0, y1, p, o) {
        var m = mat(o || {}), n = 10, i; for (i = 0; i < n; i++) { var s = i / n, t = (i + 1) / n, A = mix(g0, g1, s) * Math.PI / 180, B = mix(g0, g1, t) * Math.PI / 180, x0 = p[0] + 0.5 + s * (p[2] - 1), x1 = p[0] + 0.5 + t * (p[2] - 1), a = [u + Math.sin(A) * R, 0, Math.cos(A) * out], b = [u + Math.sin(B) * R, 0, Math.cos(B) * out]; k.face([a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]], m, { uv: [uv(x0, p[1] + p[3] - 0.5), uv(x1, p[1] + p[3] - 0.5), uv(x1, p[1] + 0.5), uv(x0, p[1] + 0.5)], blend: true, cell: 50 }); }
      }
    };
  }
  // Brushes for a canvas: a soft cloud of color, a line through points, an area
  function brush(c) {
    return {
      soft: function (x, y, a, b, rgb, al) { c.save(); c.translate(x, y); c.scale(a, b); var g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, "rgba(" + rgb + "," + al + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); },
      line: function (p, w, ink) { c.strokeStyle = ink; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); p.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke(); },
      area: function (p, ink) { c.fillStyle = ink; c.beginPath(); p.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); },
      // n short strokes scattered over a box: inks take turns; g: which way they run, in radians; len, wid: how long and how thick
      dabs: function (r, n, x, y, w, h, inks, len, wid, g) { inks.forEach(function (ink, e) { c.strokeStyle = ink; c.lineWidth = wid * (0.7 + 0.6 * r()); c.lineCap = "round"; c.beginPath(); for (var i = e; i < n; i += inks.length) { var a = x + w * r(), b = y + h * r(), t = (g || 0) + (r() - 0.5) * 0.7, l = len * (0.4 + 0.9 * r()); c.moveTo(a, b); c.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); } c.stroke(); }); },
      // n little curls, like leaves drawn with a pen, inside an ellipse
      curls: function (r, n, x, y, a, b, ink, wid, s) { c.strokeStyle = ink; c.lineWidth = wid; c.lineCap = "round"; c.beginPath(); for (var i = 0; i < n; i++) { var g = r() * 6.283, q = Math.sqrt(r()), u = x + Math.cos(g) * q * a, v = y + Math.sin(g) * q * b, d = r() < 0.5 ? -1 : 1; c.moveTo(u, v); c.quadraticCurveTo(u + d * s * 0.5, v - s * 0.8, u + d * s * (0.6 + 0.7 * r()), v + s * 0.5 * (r() - 0.3)); } c.stroke(); },
      fade: function (x, y, w, h, stops) { var g = c.createLinearGradient(0, y, 0, y + h); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); c.fillStyle = g; c.fillRect(x, y, w, h); }
    };
  }

  // ---------- masonry
  // A band of bricks on end round a half-round opening, with short straight legs. It begins a feet and ends b feet outside the opening; sp: where the arch springs; y0: where the legs end
  function ring(k, u0, u1, sp, y0, a, b, o0, o1, m, n) {
    var c = (u0 + u1) / 2, R = (u1 - u0) / 2, P = [[u0, y0, -1, 0]], i, s = 0; n = n || 12; for (i = 0; i <= n; i++) { var g = Math.PI * (1 - i / n); P.push([c + R * Math.cos(g), sp + R * Math.sin(g), Math.cos(g), Math.sin(g)]); } P.push([u1, y0, 1, 0]);
    function at(p, e, o) { return [p[0] + p[2] * e, p[1] + p[3] * e, o]; }
    for (i = 0; i < P.length - 1; i++) {
      var p = P[i], q = P[i + 1], e = (a + b) / 2, A = at(p, e, 0), B = at(q, e, 0), l = Math.hypot(B[0] - A[0], B[1] - A[1]), w = b - a;
      k.face(at(p, b, o1), at(p, a, o1), at(q, a, o1), at(q, b, o1), m, { uv: [[0, s], [w, s], [w, s + l], [0, s + l]], cell: 9 });
      if (o1 - o0 > 0.02) { k.face(at(p, b, o0), at(p, b, o1), at(q, b, o1), at(q, b, o0), m, { cell: 9 }); k.face(at(p, a, o1), at(p, a, o0), at(q, a, o0), at(q, a, o1), m, { cell: 9 }); } s += l;
    }
    if (o1 - o0 > 0.02) [[u0 - b, u0 - a], [u1 + a, u1 + b]].forEach(function (e) { k.face([e[0], y0, o0], [e[1], y0, o0], [e[1], y0, o1], [e[0], y0, o1], m); });
  }
  // The flat filling of a half-round arch
  function lunette(k, u0, u1, sp, z, m) { var b = k.bow(u0, u1, sp, (u1 - u0) / 2, 10), i; for (i = 0; i < 10; i++) k.face([b[i][0], sp, z], [b[i + 1][0], sp, z], [b[i + 1][0], b[i + 1][1], z], [b[i][0], b[i][1], z], m, { cell: 9 }); }

  // What old sash windows show by day and by lamplight: a pale roller blind behind the upper sash, a gray insect screen before the lower one.
  // It lies on the window (u, y, w, h; z: the plane of its glass; f: its frame; meet: where the sashes meet); glass(a, b, c, d, n) lays the sheen
  function blinds(k, u, y, w, h, z, f, meet, n, glass, q) {
    q = q || {}; var m = y + h * meet, a = q.up || M.paint("#c9ccc6", { rough: 0.85, grime: 0.15 }), b = q.low || M.paint("#8b908d", { rough: 0.9, grime: 0.3 });
    k.fine(9 + n % 7 * 0.01, function () { k.face([u + f, m, z + 0.02], [u + w - f, m, z + 0.02], [u + w - f, y + h - f, z + 0.02], [u + f, y + h - f, z + 0.02], a); if (q.low !== false) k.face([u + f, y + f, z + 0.07], [u + w - f, y + f, z + 0.07], [u + w - f, m, z + 0.07], [u + f, m, z + 0.07], b); });
    if (glass) glass([u + f, m, z + 0.04], [u + w - f, m, z + 0.04], [u + w - f, y + h - f, z + 0.04], [u + f, y + h - f, z + 0.04], n);
  }
  // Goods on a shelf, painted: books, boxes, jars, bowls, small frames, from x0 to x1 on the line y, none taller than h pixels
  var WARES = ["#b9a17c", "#7a4a35", "#d7cdb8", "#5d6a62", "#a7714f", "#3f474c", "#c49a56", "#8c8f86", "#69493a", "#b8b2a4", "#7f8f8c", "#94644a"];
  function goods(c, r, x0, x1, y, h) {
    var x = x0, i; while (x < x1 - 3) {
      var t = r(), w = h * (0.22 + 0.4 * r()), g = h * (0.35 + 0.6 * r()), ink = WARES[Math.floor(r() * WARES.length)]; if (x + w > x1) break; c.fillStyle = ink;
      if (t < 0.32) { var n = 3 + Math.floor(r() * 5), bw = Math.max(1.4, h * 0.10); for (i = 0; i < n && x + bw < x1; i++) { c.fillStyle = WARES[Math.floor(r() * WARES.length)]; var bh = h * (0.55 + 0.3 * r()); c.fillRect(x, y - bh, bw * 0.92, bh); x += bw; } w = 1; }
      else if (t < 0.52) { c.fillRect(x, y - g, w, g); c.fillStyle = "rgba(255,240,214,.20)"; c.fillRect(x, y - g, w, 1.2); }
      else if (t < 0.72) { c.fillRect(x, y - g * 0.75, w * 0.8, g * 0.75); c.fillRect(x + w * 0.25, y - g, w * 0.3, g * 0.3); c.fillStyle = "rgba(255,244,220,.25)"; c.fillRect(x + 1, y - g * 0.7, 1, g * 0.6); w *= 0.8; }
      else if (t < 0.88) { c.beginPath(); c.ellipse(x + w * 0.6, y - g * 0.36, w * 0.6, g * 0.36, 0, 0, Math.PI); c.fill(); c.fillRect(x, y - g * 0.38, w * 1.2, 1.2); w *= 1.2; }
      else { c.fillRect(x, y - g, w * 1.1, g); c.fillStyle = "#d9d2c0"; c.fillRect(x + 1.4, y - g + 1.4, w * 1.1 - 2.8, g - 2.8); w *= 1.1; } x += w + h * (0.05 + 0.22 * r());
    }
  }
  // A round painted face looking at you: center u, y, radius R, plane z
  function disc(S, u, y, R, z, p, o) { var n = 16, us = [], i; o = o || {}; for (i = 0; i <= n; i++) us.push(u - R * Math.cos(Math.PI * i / n)); function half(v) { return Math.sqrt(Math.max(0, R * R - (v - u) * (v - u))); } S.shape(us, y - R, y + R, function (v) { return y + half(v); }, z, p, { low: function (v) { return y - half(v); }, power: o.power, cut: o.cut, c: o.c, cell: o.cell || 50 }); }

  // ---------- iron, pipes, pots
  var IRON = M.paint("#17181a", { rough: 0.5 }), PIPE = M.metal("#6b7072", { rough: 0.4 });
  function pipe(k, p, r, m, n) { for (var i = 0; i < p.length - 1; i++) k.rod(p[i], p[i + 1], r, m || IRON, { n: n || 5 }); }
  function pot(k, u, o, r, h, m, leaves, y) { y = y || 0; k.group(function () { k.lathe([[r * 0.74, y], [r, y + h * 0.88], [r * 1.10, y + h * 0.9], [r * 1.10, y + h], [r * 0.9, y + h], [0, y + h * 0.94]], u, o, m, { n: 10 }); }); if (leaves) k.leaves(leaves); }
  // A dressmaker's dummy on its stand. top, low: what it wears; long: a skirt to this height above the floor
  function dummy(k, u, y, o, q) {
    var N = 8, linen = M.paint("#c9bda6", { rough: 0.8 }); function row(h, a, b, z) { var r = [], i; for (i = 0; i < N; i++) { var g = (i + 0.5) / N * 6.2832; r.push([Math.sin(g) * a, h, Math.cos(g) * b + (z || 0)]); } return r; }
    k.group(function () { k.fine(4.4, function () { k.at({ at: [u, y, o], turn: q.turn || 0, scale: q.size || 1 }, function () {
      k.lathe([[0.52, 0], [0.50, 0.07], [0.05, 0.12], [0.045, 2.6]], 0, 0, IRON, { n: 7 });
      if (q.long !== undefined) k.loft([row(q.long, 0.80, 0.70), row(1.7, 0.66, 0.54), row(2.7, 0.52, 0.40), row(3.35, 0.37, 0.28)], q.low); else k.loft([row(2.25, 0.54, 0.40), row(2.75, 0.53, 0.40), row(3.35, 0.38, 0.29)], q.low, { caps: true });
      k.loft([row(3.28, 0.40, 0.30), row(3.75, 0.44, 0.33), row(4.15, 0.51, 0.36, 0.05), row(4.62, 0.54, 0.25), row(4.80, 0.30, 0.20)], q.top); k.loft([row(4.74, 0.26, 0.19), row(4.86, 0.15, 0.14), row(5.12, 0.14, 0.13), row(5.18, 0.05, 0.05)], linen);
    }); }); });
  }

  // ---------------------------------------------------------------------------------------------------------------------------------------------
  // Dulcinea, 2 South Dubuque: a narrow orange-brick shop of the 1880s with three blind-arched windows and a corbelled brick cornice; brown upright
  // boards, a glass corner and a dome awning below. Its long left wall runs 82 feet down Iowa Avenue: painted arches, a second shop window, a balcony.
  T.model("dulcinea", { w: 20, h: 31.5, d: 82, cell: 2.8 }, function (k) {
    k.plot = [-40, 44, -84, 64];
    var W = 20, D = 82, brick = M.brick("#c58661", { vary: 0.32, mortar: 0.72 }), upon = M.brick("#b67351", { vary: 0.35, mortar: 0.45, stack: true }), shade = M.brick("#6f3f2c", { vary: 0.3, mortar: 0.3 }), brown = M.brick("#8f6f54", { vary: 0.55, mortar: 0.5 }), brownUp = M.brick("#856449", { vary: 0.45, mortar: 0.4, stack: true }), buff = M.brick("#a98d64", { vary: 0.75, mortar: 0.5 }), buffUp = M.brick("#a08259", { vary: 0.6, mortar: 0.45, stack: true }),
      roman = M.brick("#b07b55", { h: 0.17, long: 7, vary: 0.45, mortar: 0.35 }), foot = M.paint("#3f3835", { rough: 0.9, grime: 1 }), cope = M.stone("#c9ba95", { h: 2, long: 2.4, relief: 0.1 }), tile = M.paint("#6b6259", { rough: 0.85, grime: 0.8 }), sill = M.stone("#b7ad98", { h: 3, long: 3, relief: 0.12 }),
      boards = M.boards("#8a7667", { h: 0.8, up: true, wear: 0.22 }), fascia = M.paint("#4a3a33", { rough: 0.6 }), white = M.paint("#d9dcd6", { rough: 0.5, grime: 0.3 }), blind = M.paint("#dadbd2", { rough: 0.85, grime: 0.35 }), line = M.paint("#5d3425", { rough: 0.95 }), alu = M.metal("#c3c7c6", { rough: 0.35 }), awn = M.cloth("#4a3a36", { through: 0.12 }), concrete = M.paint("#a49d91", { rough: 0.95, grime: 0.8 }), plaster = M.paint("#d5cfc2", { rough: 0.9, grime: 0.15 });
    function U(d) { return D - d; }                        // feet back from the front, to feet along the side wall

    // ---- the paintings: my own, after the subjects of the real ones
    var A = sheet(k, 520, 214, function (c) {
      var r = T.random(21), B = brush(c), i, j, x, y, a, b;
      function lane(t) { return mix(118, 152, t) + 5 * Math.sin(t * 9) + 3 * Math.sin(t * 23); }           // where the cobbles end and the pale lane begins, t: 0 far .. 1 near
      // a village street: dark houses left, white ones with green awnings right, a tree leaning across the sky
      c.save(); c.beginPath(); c.rect(0, 0, 254, 214); c.clip();
      B.fade(0, 0, 254, 130, [[0, "#6fa9a3"], [0.45, "#8fbfb0"], [0.8, "#b7d3c4"], [1, "#c4d9d6"]]); B.soft(74, 44, 52, 40, "196,190,120", 0.62); B.soft(40, 60, 40, 26, "150,184,150", 0.5); B.soft(196, 34, 80, 40, "176,214,206", 0.45);
      B.dabs(r, 170, 60, 4, 194, 92, ["rgba(70,140,142,.30)", "rgba(206,226,214,.34)", "rgba(104,166,162,.34)", "rgba(228,236,226,.26)", "rgba(58,118,124,.24)"], 26, 5, -0.35); B.dabs(r, 70, 10, 20, 100, 70, ["rgba(178,196,150,.30)", "rgba(120,172,160,.30)"], 20, 6, 0.3);
      // the ground: brown flagstones on the left, a white lane on the right
      B.fade(100, 106, 154, 108, [[0, "#cfd6da"], [0.4, "#dfe0e0"], [1, "#d3d3da"]]); B.dabs(r, 90, 140, 130, 114, 84, ["rgba(238,226,206,.40)", "rgba(176,184,204,.34)", "rgba(246,246,244,.42)", "rgba(196,190,196,.34)"], 24, 6, 0.12);
      c.fillStyle = "#85755f"; c.beginPath(); c.moveTo(0, 214); c.lineTo(0, 166); c.lineTo(58, 134); c.lineTo(108, 112); for (i = 0; i <= 24; i++) c.lineTo(lane(i / 24) + (i % 2 ? 3 : -2) * (0.4 + i / 24), 112 + 102 * i / 24); c.closePath(); c.fill();
      c.save(); c.clip(); B.dabs(r, 120, 0, 112, 160, 102, ["rgba(160,142,114,.42)", "rgba(98,82,66,.40)", "rgba(142,136,128,.40)", "rgba(178,156,122,.30)", "rgba(74,64,56,.30)"], 15, 5, 0.05); B.soft(6, 168, 60, 22, "42,36,32", 0.55);
      function row(t) { return mix(112, 216, Math.pow(t, 1.45)); } c.strokeStyle = "rgba(38,30,26,.82)"; c.lineWidth = 1.15; c.beginPath(); for (j = 1; j < 12; j++) { a = row(j / 12); b = row((j + 1) / 12); c.moveTo(-4, a + (r() - 0.2) * 3); for (x = 8; x < 168; x += 13) c.lineTo(x, a + (r() - 0.5) * (b - a) * 0.34 + (168 - x) * 0.018 * (j < 5 ? 1 : 0)); var st = (b - a) * 1.75, sl; for (x = -st * r(); x < 166; x += st * (0.72 + 0.5 * r())) { sl = (x - 108) * 0.010 * (b - a); c.moveTo(x, a + 0.6); c.lineTo(x + sl + (r() - 0.5) * 2, b); } } c.stroke();
      c.strokeStyle = "rgba(190,176,150,.40)"; c.lineWidth = 1; c.beginPath(); for (j = 5; j < 12; j++) { a = row(j / 12); for (x = 4 * r(); x < 160; x += 9 + 22 * r()) { c.moveTo(x, a + 2); c.lineTo(x + 5 + 9 * r(), a + 2 + r()); } } c.stroke(); c.restore();
      // dark houses, then gray ones farther off
      function wall(p, ink) { B.area(p, ink); c.strokeStyle = "rgba(24,22,24,.75)"; c.lineWidth = 1; c.stroke(); }
      wall([[58, 74], [80, 74], [80, 124], [58, 128]], "#5d5254"); wall([[80, 70], [96, 70], [112, 80], [112, 116], [96, 122], [80, 124]], "#7d7980"); B.area([[96, 70], [112, 80], [112, 116], [96, 122]], "#67636b"); B.area([[58, 100], [96, 99], [96, 121], [58, 127]], "rgba(150,148,156,.55)");
      wall([[14, 50], [24, 48], [40, 54], [58, 66], [58, 142], [14, 166]], "#4f443d"); B.area([[40, 54], [58, 66], [58, 142], [40, 150]], "#6d5b45"); B.area([[14, 50], [24, 48], [24, 160], [14, 166]], "#5e5550"); B.area([[14, 108], [58, 106], [58, 140], [14, 164]], "#26282b"); B.dabs(r, 46, 14, 52, 42, 96, ["rgba(30,24,22,.40)", "rgba(142,126,104,.36)"], 9, 2.4, 1.4);
      c.fillStyle = "#1d1d21"; c.beginPath(); [[27, 62, 4, 13], [34, 64, 4, 12], [44, 68, 5, 12], [51, 72, 4, 11], [27, 84, 4, 13], [34, 85, 4, 12], [44, 88, 5, 11], [51, 90, 4, 10], [62, 82, 4, 9], [70, 82, 4, 9], [84, 80, 3, 7], [90, 80, 3, 7], [100, 84, 3, 7], [106, 88, 2, 6], [64, 108, 5, 15], [82, 108, 11, 8], [101, 106, 3, 10], [107, 104, 2, 9]].forEach(function (q) { c.rect(q[0], q[1], q[2], q[3]); }); c.fill(); c.strokeStyle = "rgba(196,190,178,.62)"; c.lineWidth = 0.8; c.beginPath(); [[27, 62, 4, 13], [34, 64, 4, 12], [27, 84, 4, 13], [34, 85, 4, 12], [18, 116, 8, 18], [44, 114, 9, 14]].forEach(function (q) { c.rect(q[0], q[1], q[2], q[3]); }); c.stroke(); c.fillStyle = "rgba(206,176,110,.7)"; c.fillRect(45, 116, 6, 8); B.line([[14, 107], [58, 105]], 1.4, "rgba(170,160,140,.7)"); B.line([[58, 73], [80, 73]], 1.4, "rgba(30,28,30,.8)");
      // white houses, nearest last: [left, right, top left, top right, foot left, foot right, wall, awning]
      [[140, 150, 100, 97, 120, 122, "#a9c6dd", 0], [148, 166, 92, 84, 122, 127, "#dfe3e4", 1], [164, 188, 80, 74, 128, 138, "#d9cfc4", 1], [186, 214, 68, 70, 138, 152, "#e4e8e8", 2], [210, 234, 84, 86, 150, 162, "#b58d45", 3], [232, 256, 56, 62, 158, 172, "#d3dcdc", 0]].forEach(function (q) {
        var L = q[0], R = q[1], w = R - L, u, n = Math.max(1, Math.round(w / 9)); function Y(f, u) { return mix(mix(q[2], q[4], f), mix(q[3], q[5], f), (u - L) / w); }
        wall([[L, q[2]], [R, q[3]], [R, q[5]], [L, q[4]]], q[6]); B.dabs(r, 14, L, q[2] + 4, w * 0.8, (q[4] - q[2]) * 0.8, ["rgba(250,250,246,.40)", "rgba(150,170,176,.36)"], 7, 3, 1.4); B.line([[L - 1, q[2]], [R + 1, q[3]]], 1.8, q[7] === 3 ? "#e6e2d4" : "#5f7f86");
        c.fillStyle = "#39444c"; c.beginPath(); for (i = 0; i < n; i++) { u = L + w * (i + 0.28) / n; c.rect(u, Y(0.16, u), w / n * 0.42, (q[4] - q[2]) * 0.18); if (q[7]) c.rect(u - 1, Y(0.70, u), w / n * 0.60, (q[4] - q[2]) * 0.18); else c.rect(u, Y(0.52, u), w / n * 0.42, (q[4] - q[2]) * 0.16); } c.fill();
        if (q[7]) { var e = q[7] === 3 ? "#33302c" : "#4f938c"; B.area([[L + 1, Y(0.46, L)], [R - 1, Y(0.46, R)], [R + 1, Y(0.62, R) + 1], [L - 3, Y(0.62, L) + 1]], e); if (q[7] < 3) { c.strokeStyle = "rgba(226,240,234,.85)"; c.lineWidth = 1; c.beginPath(); for (u = L + 2; u < R; u += 4) { c.moveTo(u, Y(0.47, u)); c.lineTo(u - 1.6, Y(0.62, u)); } c.stroke(); } }
      });
      B.area([[146, 122], [168, 120], [170, 140], [152, 138]], "#5f9c90"); B.area([[206, 154], [222, 152], [222, 176], [206, 164]], "#5a978c"); B.area([[236, 168], [256, 160], [256, 182], [240, 180]], "#6aa79a"); B.dabs(r, 34, 146, 122, 24, 18, ["rgba(44,96,92,.5)", "rgba(150,204,190,.5)"], 6, 2, 0.4); B.soft(152, 140, 9, 6, "86,96,150", 0.85);
      // the tree
      B.line([[112, 116], [113, 104], [120, 90], [134, 79], [152, 76], [168, 78]], 3.2, "#8a988c"); B.line([[120, 90], [118, 74], [112, 60]], 2, "#7f8f84"); B.line([[134, 79], [150, 62], [170, 52]], 1.8, "#7f8f84"); B.line([[118, 74], [128, 58], [130, 44]], 1.4, "#7f8f84"); B.line([[113, 104], [121, 90], [134, 80]], 0.8, "rgba(40,56,54,.7)");
      [[120, 52, 24, 15], [156, 66, 24, 12], [184, 46, 32, 14], [206, 62, 24, 10], [150, 34, 28, 10]].forEach(function (q) { B.soft(q[0], q[1], q[2], q[3], "70,128,120", 0.46); B.curls(r, 46, q[0], q[1], q[2], q[3], "rgba(38,82,78,.62)", 0.9, 5); B.curls(r, 16, q[0], q[1], q[2], q[3], "rgba(206,228,210,.55)", 1.1, 5); });
      B.curls(r, 26, 236, 190, 14, 16, "rgba(48,66,60,.80)", 1.1, 8); B.curls(r, 12, 238, 192, 12, 13, "rgba(120,160,130,.75)", 1.6, 6); c.restore();
      // a gray path over green hills, and a crow
      c.save(); c.translate(256, 0); c.beginPath(); c.rect(0, 0, 143, 214); c.clip(); B.fade(0, 0, 143, 140, [[0, "#78abb2"], [0.6, "#97bfc2"], [1, "#b9d3cc"]]); B.dabs(r, 90, 0, 0, 143, 120, ["rgba(180,210,208,.30)", "rgba(96,150,160,.26)", "rgba(206,222,214,.24)"], 24, 7, -0.2);
      B.area([[0, 124], [22, 117], [44, 118], [66, 126], [66, 146], [0, 146]], "#64868c"); B.area([[0, 214], [0, 140], [36, 128], [72, 117], [108, 127], [143, 138], [143, 214]], "#a3b77c"); B.dabs(r, 110, 0, 128, 143, 80, ["rgba(196,204,140,.40)", "rgba(112,146,102,.40)", "rgba(146,172,136,.40)", "rgba(214,214,166,.28)"], 20, 6, 0.15); B.soft(72, 128, 56, 9, "124,156,134", 0.7);
      B.area([[100, 142], [114, 142], [116, 152], [104, 168], [112, 190], [134, 214], [6, 214], [30, 190], [58, 168], [86, 152]], "#a4a9b3"); B.dabs(r, 60, 26, 164, 80, 46, ["rgba(206,208,216,.42)", "rgba(116,122,136,.36)", "rgba(150,156,168,.40)"], 20, 4, 0.05); c.strokeStyle = "rgba(86,96,72,.55)"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(6, 214); c.lineTo(30, 190); c.lineTo(58, 168); c.lineTo(86, 152); c.moveTo(134, 214); c.lineTo(112, 190); c.lineTo(104, 168); c.stroke();
      B.soft(108, 146, 5, 4.4, "48,40,40", 0.95); B.soft(84, 152, 2.8, 2.6, "78,70,66", 0.9); c.fillStyle = "#1b1c1f"; c.beginPath(); c.ellipse(52, 194, 8, 3.4, 0.3, 0, 7); c.fill(); c.beginPath(); c.arc(44.6, 190.6, 2.8, 0, 7); c.fill(); B.area([[42.6, 189.6], [38.4, 191.4], [42.8, 192]], "#1b1c1f"); B.area([[57, 194], [69, 201], [55, 197.4]], "#1b1c1f"); B.line([[51, 197], [50, 202]], 1, "#1b1c1f"); B.line([[55, 197], [55, 202]], 1, "#1b1c1f"); c.restore(); c.fillStyle = "rgba(216,232,226,.10)"; c.fillRect(0, 0, 400, 214);
      // the fieldstones painted round the back door: a rough top edge, so this part is see-through. Then the half round over the door
      function stones(x0, y0, w, h, n, m, seed, top) {
        var q = T.random(seed), f = 0, Y = y0, e; c.save(); c.beginPath(); c.rect(x0, y0 - 2, w, h + 4); c.clip(); c.fillStyle = "#575c57"; c.fillRect(x0, y0 + (top ? h / m * 0.6 : 0), w, h);
        while (Y < y0 + h - 1) { var H = h / m * (0.72 + 0.6 * q()), X = x0 - w / n * 0.7 * q(); while (X < x0 + w) { var W2 = w / n * (0.66 + 0.8 * q()), H2 = H * (0.90 + 0.22 * q()), cx = X + W2 / 2, cy = Y + H / 2 + (q() - 0.5) * 2, z = Math.floor(q() * 6), tw = (q() - 0.5) * 0.35; if (!(top && !f && q() < 0.35)) rocks(cx, cy, W2 - 1.5, H2 - 1.3, z, tw, q()); X += W2; } Y += H; f++; } c.restore();
        function rocks(cx, cy, W2, H2, z, tw, k1) { function rock(s, dx, dy, ink) { c.fillStyle = ink; c.beginPath(); for (var g = 0; g < 9; g++) { var t = (g + 0.3) / 9 * 6.283, rr = s * (0.93 + 0.10 * Math.sin(g * 2.3 + k1 * 40)), ux = Math.cos(t), uy = Math.sin(t), px = (ux < 0 ? -1 : 1) * Math.pow(Math.abs(ux), 0.7) * W2 / 2 * rr, py = (uy < 0 ? -1 : 1) * Math.pow(Math.abs(uy), 0.7) * H2 / 2 * rr; px += cx + dx - py * tw; py += cy + dy + px * 0; if (g) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.fill(); } rock(1.09, 0, 0, ["#858a82", "#90918a", "#7b8178", "#959083", "#747a77", "#8a8c88"][z]); rock(0.93, -0.4, -0.6, ["#a5a9a0", "#afafa4", "#9a9f94", "#b2ac9b", "#979d99", "#b7b8ae"][z]); rock(0.5, -1.2 + 2 * k1, -1.4, ["rgba(206,208,198,.40)", "rgba(214,212,200,.36)", "rgba(190,196,184,.36)", "rgba(216,206,184,.36)", "rgba(196,202,200,.36)", "rgba(226,226,218,.42)"][z]); }
      }
      c.save(); c.translate(402, 0); stones(1, 40, 42, 172, 2.7, 11, 5, true); stones(92, 40, 22, 172, 1.6, 11, 9, true); c.beginPath(); c.arc(58, 36, 30, 0, 7); c.clip(); stones(26, 4, 64, 32, 5, 3, 13, false); B.soft(58, 22, 40, 24, "224,226,222", 0.30); c.restore();
    });
    var Z = sheet(k, 640, 234, function (c, FACE) {
      var r = T.random(33), B = brush(c), i, j, x, y;
      // a white tree by a dark sea, a checkered floor, pale dunes and a yellow field
      c.save(); c.beginPath(); c.rect(0, 0, 376, 214); c.clip(); B.fade(0, 0, 376, 214, [[0, "#6fa3ab"], [0.30, "#6697a1"], [0.52, "#587f8b"], [0.62, "#5f8088"], [1, "#7e8d86"]]);
      B.soft(110, 132, 150, 46, "50,62,76", 0.72); B.soft(330, 40, 110, 70, "134,176,176", 0.55); B.soft(226, 86, 34, 44, "190,200,160", 0.60); B.soft(286, 44, 56, 26, "176,196,172", 0.55); B.soft(290, 78, 12, 40, "184,202,178", 0.45);
      B.dabs(r, 150, 0, 0, 376, 112, ["rgba(132,176,180,.26)", "rgba(74,114,128,.26)", "rgba(164,192,184,.20)", "rgba(92,138,148,.28)"], 34, 8, -0.12); B.dabs(r, 60, 20, 86, 190, 40, ["rgba(58,74,90,.34)", "rgba(96,122,132,.30)"], 30, 7, 0);
      B.fade(0, 118, 232, 34, [[0, "rgba(60,74,88,.0)"], [0.25, "rgba(56,68,80,.92)"], [1, "#3c4651"]]); B.dabs(r, 40, 20, 126, 190, 24, ["rgba(120,140,150,.30)", "rgba(34,40,48,.42)"], 26, 1.6, 0);
      // the floor, in true perspective
      (function () { var vx = 122, vy = 130, m = 10, i0 = -9, i1 = 7; function yy(j) { return vy + 90 / (1.02 + (m - j) * 0.33); } function xx(e, y) { return vx + e * 0.29 * (y - vy); } B.area([[xx(-22, yy(0)), yy(0)], [xx(i1, yy(0)), yy(0)], [xx(i1, yy(m)), yy(m)], [0, yy(m)], [0, yy(0)]], "#cdd0ca"); c.fillStyle = "#20242a"; c.beginPath(); for (j = 0; j < m; j++) for (i = -22; i < i1; i++) if ((i + j) % 2) { var a = yy(j), b = yy(j + 1); if (xx(i + 1, a) < 0 && xx(i + 1, b) < 0) continue; c.moveTo(xx(i, a), a); c.lineTo(xx(i + 1, a), a); c.lineTo(xx(i + 1, b), b); c.lineTo(xx(i, b), b); c.closePath(); } c.fill(); })(); B.dabs(r, 40, 0, 152, 200, 60, ["rgba(150,164,166,.34)", "rgba(96,110,118,.26)"], 26, 5, 0.03);
      B.area([[186, 154], [208, 142], [232, 130], [258, 122], [286, 124], [312, 138], [334, 152], [330, 176], [250, 190], [196, 172]], "#c4b69c"); B.dabs(r, 60, 212, 138, 92, 28, ["rgba(222,210,186,.50)", "rgba(176,152,142,.40)", "rgba(206,196,172,.44)"], 20, 5, -0.25); B.line([[196, 156], [220, 146], [244, 138], [262, 134], [286, 136], [304, 144]], 1.3, "rgba(70,58,54,.66)"); B.line([[214, 138], [240, 131], [262, 127], [280, 128]], 0.9, "rgba(90,76,68,.5)");
      B.area([[176, 214], [196, 176], [236, 162], [286, 158], [318, 142], [350, 132], [376, 130], [376, 214]], "#a3aa72"); B.dabs(r, 110, 196, 146, 176, 64, ["rgba(190,194,118,.46)", "rgba(126,146,96,.40)", "rgba(160,178,152,.44)", "rgba(206,204,150,.32)"], 24, 6, 0.08); B.soft(318, 176, 30, 30, "150,168,172", 0.75); B.soft(206, 204, 60, 14, "150,166,158", 0.7); B.soft(352, 152, 26, 14, "186,192,110", 0.6);
      // the tree: a thick white trunk scored with dark strokes, thin black leaves
      B.area([[2, 214], [8, 190], [9, 168], [6, 146], [3, 128], [8, 116], [15, 122], [18, 112], [24, 118], [24, 138], [27, 160], [30, 186], [40, 214]], "#cdd6d5"); B.line([[12, 122], [7, 104], [2, 92]], 4, "#cdd6d5"); B.line([[18, 120], [24, 102], [38, 90]], 4, "#cdd6d5"); B.line([[24, 102], [27, 84], [22, 64]], 2.6, "#c4cecd"); B.line([[38, 90], [58, 84], [76, 72]], 2.2, "#c4cecd"); B.line([[38, 90], [47, 72], [48, 52]], 2, "#c4cecd"); B.line([[22, 132], [36, 124], [52, 126]], 2, "#cdd6d5"); B.line([[36, 124], [48, 114]], 1.5, "#cdd6d5");
      B.dabs(r, 64, 6, 124, 20, 86, ["rgba(36,46,52,.66)", "rgba(90,108,112,.6)", "rgba(240,244,240,.6)"], 13, 1.2, 1.45); [[40, 60, 40, 30], [78, 74, 36, 20], [16, 82, 18, 18], [98, 60, 20, 14], [60, 92, 28, 10]].forEach(function (q, e) { B.soft(q[0], q[1], q[2], q[3], "52,84,92", 0.36); B.curls(r, e < 2 ? 88 : 40, q[0], q[1], q[2], q[3], "rgba(22,32,36,.80)", 1.05, 6); B.curls(r, 12, q[0], q[1], q[2], q[3], "rgba(170,192,186,.55)", 1, 5); });
      B.area([[350, 134], [362, 136], [362, 206], [316, 208], [314, 198], [350, 194]], "#2a2e30"); B.area([[355, 142], [359, 143], [359, 201], [330, 203], [330, 200], [355, 197]], "#565b57"); [[270, 178, 1.1], [246, 172, 0.7]].forEach(function (q) { B.soft(q[0], q[1] - 7 * q[2], 2.8 * q[2], 3.2 * q[2], "52,50,44", 1); B.area([[q[0] - 4 * q[2], q[1] + 5 * q[2]], [q[0] - 2 * q[2], q[1] - 5 * q[2]], [q[0] + 3 * q[2], q[1] - 4 * q[2]], [q[0] + 5 * q[2], q[1] + 5 * q[2]]], "#54584a"); }); c.fillStyle = "rgba(206,232,230,.14)"; c.fillRect(0, 0, 376, 214); c.restore();
      // the far wall of the shop: shelves, two rails of clothes, a mirror
      c.save(); c.translate(380, 0); B.fade(0, 0, 256, 110, [[0, "#8d8676"], [0.5, "#b3a993"], [1, "#8b7f6c"]]); c.fillStyle = "#6a5a48"; c.fillRect(0, 100, 256, 10); [[10, 86], [150, 96]].forEach(function (q, e) { c.fillStyle = "#4a4038"; c.fillRect(q[0], 34, q[1], 1.6); for (i = 0; i < 17; i++) { x = q[0] + 2 + i * (q[1] - 6) / 17; var h = 34 + 22 * r(); c.fillStyle = ["#3b3f46", "#8f6a5c", "#cfc6b4", "#5e6b62", "#a78d6a", "#7c8791", "#c2a49a", "#2c2d31", "#94806a"][Math.floor(r() * 9)]; c.fillRect(x, 36, 3 + 2.4 * r(), h); } c.fillStyle = "rgba(20,14,10,.22)"; c.fillRect(q[0], 36, q[1], 5); }); [8, 20].forEach(function (y1) { c.fillStyle = "#6d5b46"; c.fillRect(12, y1 + 7, 82, 2); c.fillRect(152, y1 + 7, 92, 2); for (i = 0; i < 13; i++) { c.fillStyle = ["#d8cfbd", "#7f7467", "#a5907a", "#4a4f55", "#b7a08c"][Math.floor(r() * 5)]; var w = 4 + 4 * r(), t = 3 + 4 * r(); c.fillRect(14 + i * 6.2, y1 + 7 - t, w, t); c.fillRect(154 + i * 7, y1 + 7 - t, w, t); } });
      c.fillStyle = "#a98a4c"; c.fillRect(106, 22, 34, 78); c.fillStyle = "#8fa0a0"; c.fillRect(109, 25, 28, 72); B.soft(118, 46, 14, 26, "222,220,206", 0.55); c.restore();
      // the name, in thin plain letters
      c.fillStyle = "#e9e5dc"; c.font = "300 33px " + FACE.plain; c.fillText("dulcin\u00e9a", 460, 129, 154); c.font = "300 28px " + FACE.plain; c.fillText("dulcin\u00e9a", 460, 160, 154); c.font = "400 24px " + FACE.plain; c.fillText("dulcin\u00e9a", 590, 129, 88);
      // a chalkboard, a small sign on the door, two white frames, and the sheen on a pane of glass
      c.fillStyle = "#6b533a"; c.fillRect(380, 178, 46, 40); c.fillStyle = "#20231f"; c.fillRect(383, 181, 40, 34); c.fillStyle = "rgba(226,222,206,.8)"; for (i = 0; i < 5; i++) c.fillRect(387, 185 + i * 6, 18 + 14 * r(), 1.8); c.fillStyle = "#e2e0d8"; c.fillRect(430, 178, 20, 26); c.fillStyle = "#4a4c4e"; c.font = "700 7px " + FACE.plain; c.fillText("OPEN", 440, 186, 17); c.fillRect(434, 192, 12, 1.4); c.fillRect(434, 196, 12, 1.4); c.fillStyle = "#e4e2da"; c.fillRect(454, 178, 22, 28); c.fillStyle = "#8f8a80"; c.fillRect(457, 181, 16, 22); c.fillStyle = "#c9b89a"; c.fillRect(459, 184, 12, 10);
      [0, 1].forEach(function (e) { var X = 484 + e * 34, g = c.createLinearGradient(X, 0, X + 32, 40); [[0, 0.20], [0.3, 0.05], [0.44, 0.15], [0.56, 0.03], [1, 0.07]].forEach(function (s) { g.addColorStop(s[0], "rgba(170,186,206," + s[1] * (e ? 0.8 : 1) + ")"); }); c.save(); c.beginPath(); c.rect(X, 178, 32, 54); c.clip(); c.translate(0, 180); c.fillStyle = g; c.fillRect(X, -4, 32, 60); c.restore(); });
    });
    function glass(a, b, c, d, n) { Z.lay(a, b, c, d, [484 + (n % 2) * 34, 178, 32, 54], { cut: true, power: 0.3, c: "#7a828c", inset: 1 }); }

    // ---- the front, upstairs: three openings with half-round heads, the arch filled in white over a small sash, a double ring of brick over each
    var ww = 3.4, us = [2.85, 9.1, 15.45], y0 = 16.17, y1 = 23.93, sp = y1 - ww / 2, sash = 20.6;
    k.wall({ u: [0, W], y: [13.96, 26.35], m: brick, reveal: brick, holes: us.map(function (u) { return { u: u, y: y0, w: ww, h: y1 - y0, arch: true, deep: 0.42 }; }) });
    us.forEach(function (u, i) {
      k.window({ u: u, y: y0, w: ww, h: sash - y0, kind: "sash", frame: white, fw: 0.33, meet: 0.52, deep: 0.30, sill: false, blind: 3, lit: 0.08, hue: 0.45 }, 0); blinds(k, u, y0, ww, sash - y0, -0.40, 0.33, 0.52, i, glass);
      k.face([u, sash, -0.30], [u + ww, sash, -0.30], [u + ww, sp, -0.30], [u, sp, -0.30], blind); lunette(k, u, u + ww, sp, -0.30, blind); k.group(function () { k.box(u, u + ww, sash - 0.02, sash + 0.12, -0.3, -0.12, white, { skip: "left right" }); k.box(u - 0.2, u + ww + 0.2, y0 - 0.44, y0 + 0.02, -0.3, 0.17, sill); });
      ring(k, u, u + ww, sp, 21.0, 0.98, 1.05, 0, 0.014, line); ring(k, u, u + ww, sp, sp - 1.2, 0, 0.32, 0, 0.012, upon); apart(k, 3, function () { ring(k, u, u + ww, sp, 21.5, 0.32, 1.0, 0, 0.21, upon); k.group(function () { [u - 0.98, u + ww + 0.34].forEach(function (a) { k.box(a, a + 0.64, 20.98, 21.5, 0, 0.11, brick, { skip: "top" }); }); }); });
    });
    // the corbelled cornice: each layer stands farther out than the one below. Stepped pendants, a course, a row of blocks, two rows of little dentils
    k.box(0, W, 26.27, 26.36, 0, 0.016, line, { skip: "left right" }); apart(k, 1, function () { k.box(0, W, 26.35, 28.10, 0, 0.10, brick, { skip: "top" }); k.box(0, W, 28.10, 28.99, 0, 0.098, M.brick("#985c42", { vary: 0.35, mortar: 0.5 }), { skip: "top bottom" }); });
    k.group(function () { each(19, function (i) { var u = 0.53 + i * 1.0526, s = 0.445; [[0.15, 28.13], [0.30, 28.36], [s, 28.59]].forEach(function (p, j) { k.box(u - p[0], u + p[0], p[1], j < 2 ? p[1] + 0.235 : 28.99, 0.09, 0.30 + j * 0.03, brick, { skip: "top" }); }); }); });
    apart(k, 2, function () { k.box(0, W, 28.99, 29.24, 0, 0.42, brick, { skip: "top" }); k.box(0, W, 29.70, 29.96, 0, 0.47, brick, { skip: "top" }); });
    k.box(0, W, 29.24, 29.70, 0, 0.08, shade, { skip: "top bottom" }); k.group(function () { each(19, function (i) { var u = 0.53 + i * 1.0526; k.box(u - 0.20, u + 0.20, 29.24, 29.70, 0.08, 0.44, brick, { skip: "top bottom" }); }); });
    apart(k, 4, function () { k.box(0, W, 29.96, 30.17, 0, 0.55, brick, { skip: "top" }); k.box(0, W, 30.64, 31.02, 0, 0.66, brick, { skip: "top" }); });
    k.box(0, W, 30.17, 30.64, 0, 0.28, shade, { skip: "top bottom" }); k.group(function () { each(49, function (i) { var u = i * 0.4082; [[u, 30.17], [u + 0.2041, 30.405]].forEach(function (p) { k.box(p[0], p[0] + 0.2041, p[1], p[1] + 0.235, 0.28, 0.60, brick, { skip: "top bottom" }); }); }); });
    apart(k, 5, function () { k.box(-0.05, W, 31.02, 31.5, -0.95, 0.76, cope, { all: true }); });

    // ---- brown boards over the shop, right round the corner; a thin white flashing above them, a dark strip below
    k.box(0, W, 13.90, 14.03, 0, 0.16, white, { skip: "left right" }); apart(k, 6, function () { k.box(-0.10, W, 9.62, 13.92, 0, 0.10, boards, { skip: "left top" }); k.box(-0.16, W, 9.50, 9.62, 0, 0.16, fascia, { skip: "left" }); k.box(-0.12, 12.5, 9.05, 9.50, 0, 0.12, fascia, { skip: "left" }); k.box(12.5, W, 9.05, 9.50, 0, 0.06, fascia); });

    // ---- the corner window: white posts, thin brick under the glass, the pane that turns back into the doorway
    var gl = [3.05, 9.05], r1 = 12.55, dd = 5.7, post = white;
    apart(k, 7, function () { k.box(0, r1, 0.42, 2.92, -0.4, 0, roman, { skip: "left right top bottom" }); k.box(-0.01, r1 + 0.02, 0, 0.42, -0.4, 0.05, foot, { skip: "left top bottom" }); });
    k.group(function () {
      k.box(0, r1 + 0.05, 2.90, gl[0] + 0.12, -0.42, 0.13, post, { skip: "left bottom" }); k.box(0, 0.34, gl[0], gl[1], -0.34, 0.03, post, { skip: "top bottom left" }); k.box(6.25, 6.41, gl[0], gl[1], -0.2, 0.02, post, { skip: "top bottom" }); k.box(r1 - 0.17, r1 + 0.02, gl[0], gl[1], -0.2, 0.03, post, { skip: "top bottom", all: true }); k.box(0.34, r1, gl[1] - 0.16, gl[1], -0.2, 0.02, post, { skip: "left right" });
      k.lathe([[0.27, gl[0]], [0.27, gl[1]]], 1.15, -1.0, post, { n: 10 });
    });
    glass([0.34, gl[0], -0.08], [6.25, gl[0], -0.08], [6.25, gl[1], -0.08], [0.34, gl[1], -0.08], 0); glass([6.41, gl[0], -0.08], [r1 - 0.17, gl[0], -0.08], [r1 - 0.17, gl[1], -0.08], [6.41, gl[1], -0.08], 1);
    Z.flat(7.4, 12.2, 3.75, 4.75, -0.04, [380, 146, 160, 28], { cut: true, power: 0.25, c: "#a8a498" });

    // ---- the doorway, set back 5.7 feet: a ramp of concrete, thin brick, an aluminum door
    k.face([r1, 0.02, 0.02], [19.5, 0.02, 0.02], [19.5, 0.7, -dd], [r1, 0.7, -dd], concrete, { cell: 2 }); k.face([r1, 9.05, -dd], [19.5, 9.05, -dd], [19.5, 9.05, 0], [r1, 9.05, 0], plaster, { cell: 2.4 });
    k.wall({ u: [r1, 19.5], y: [0.6, 9.05], o: -dd, m: roman, holes: [{ u: 14.1, y: 0.7, w: 3.05, h: 6.85, deep: 0.35 }], cell: 2 }); k.face([19.5, 0, 0], [19.5, 0, -dd], [19.5, 9.05, -dd], [19.5, 9.05, 0], roman, { cell: 2.2 });
    k.face([r1, 0, -dd], [r1, 0, 0], [r1, 2.92, 0], [r1, 2.92, -dd], roman, { cell: 2.2 }); k.group(function () { k.box(r1 - 0.12, r1 + 0.05, 2.90, gl[0] + 0.12, -dd, 0, post, { all: true }); k.box(r1 - 0.12, r1 + 0.02, gl[1] - 0.16, gl[1], -dd, 0, post); k.box(r1 - 0.12, r1 + 0.02, gl[0], gl[1], -dd, -dd + 0.18, post); k.box(r1 - 0.08, r1 + 0.01, gl[0], gl[1], -2.9, -2.8, post); });
    glass([r1 - 0.03, gl[0], -0.2], [r1 - 0.03, gl[0], -dd + 0.18], [r1 - 0.03, gl[1], -dd + 0.18], [r1 - 0.03, gl[1], -0.2], 1);
    k.group(function () {
      var a = 14.1, b = 17.15, z = -dd - 0.12; k.box(a, a + 0.16, 0.7, 7.55, z - 0.2, z + 0.12, alu, { skip: "left top bottom" }); k.box(b - 0.16, b, 0.7, 7.55, z - 0.2, z + 0.12, alu, { skip: "right top bottom" }); k.box(a + 0.16, b - 0.16, 7.38, 7.55, z - 0.2, z + 0.12, alu, { skip: "left right top" });
      k.box(a + 0.18, a + 0.44, 0.76, 7.36, z - 0.14, z + 0.02, alu, { skip: "top bottom" }); k.box(b - 0.44, b - 0.18, 0.76, 7.36, z - 0.14, z + 0.02, alu, { skip: "top bottom" }); [[0.76, 1.12], [3.72, 3.92], [7.06, 7.36]].forEach(function (p) { k.box(a + 0.44, b - 0.44, p[0], p[1], z - 0.14, z + 0.01, alu, { skip: "left right" }); }); k.rod([a + 0.32, 3.7, z + 0.16], [a + 0.32, 4.7, z + 0.16], 0.05, alu, { n: 5 }); k.box(12.95, 13.35, 6.9, 7.25, -dd, -dd + 0.35, IRON);
    });
    glass([14.54, 1.12, -dd - 0.18], [16.71, 1.12, -dd - 0.18], [16.71, 7.06, -dd - 0.18], [14.54, 7.06, -dd - 0.18], 0); Z.flat(15.3, 15.95, 4.7, 5.55, -dd - 0.15, [430, 178, 20, 26], { c: "#c9c7be" });
    // the pier at the right and the brown rain pipe in front of it
    apart(k, 8, function () { k.box(19.5, W, 0, 9.05, -0.4, 0, roman, { skip: "top bottom right" }); }); k.group(function () { k.rod([19.2, 0.35, 0.16], [19.2, 9.3, 0.16], 0.17, M.paint("#4a3832", { rough: 0.55 }), { n: 7, long: 5 }); k.rod([19.2, 0.4, 0.16], [19.2, 0.12, 0.42], 0.17, M.paint("#4a3832", { rough: 0.55 }), { n: 7 }); });

    // ---- the dome awning over the door
    (function () {
      var u = 15.95, R = 3.95, out = 3.7, a0 = 8.5, a1 = 9.95, top = 13.86, n = 18, rows = 7, ix = [], i, j, g, a; k.fine(2.63, function () {
        for (i = 0; i <= rows; i++) { a = i / rows * Math.PI / 2; ix.push([]); for (j = 0; j <= n; j++) { g = (j / n - 0.5) * Math.PI; var c = Math.cos(a), s = Math.sin(g), t = Math.cos(g); ix[i].push(k.vert([u + R * c * s, a1 + (top - a1) * Math.sin(a), out * c * t + 0.10], [c * s / R, Math.sin(a) / (top - a1), Math.max(0.001, c * t / out)], awn)); } }
        for (i = 0; i < rows; i++) for (j = 0; j < n; j++) { k.tri(ix[i][j], ix[i][j + 1], ix[i + 1][j + 1]); k.tri(ix[i][j], ix[i + 1][j + 1], ix[i + 1][j]); }
        for (j = 0; j < n; j++) { var A = (j / n - 0.5) * Math.PI, B = ((j + 1) / n - 0.5) * Math.PI, p = [u + R * Math.sin(A), out * Math.cos(A) + 0.1], q = [u + R * Math.sin(B), out * Math.cos(B) + 0.1]; k.face([p[0], a0, p[1]], [q[0], a0, q[1]], [q[0], a1, q[1]], [p[0], a1, p[1]], awn); var e = 0.985, pi = [u + (p[0] - u) * e, p[1] * e], qi = [u + (q[0] - u) * e, q[1] * e]; k.face([qi[0], a0, qi[1]], [pi[0], a0, pi[1]], [pi[0], a1, pi[1]], [qi[0], a1, qi[1]], awn); }
      });
      k.group(function () { var seam = M.cloth("#3a2d2a", { through: 0.05 }); for (j = 1; j < 9; j++) { g = (j / 9 - 0.5) * Math.PI; var p = []; for (i = 0; i <= 6; i++) { a = i / 6 * Math.PI / 2 * 0.97; p.push([u + (R + 0.01) * Math.cos(a) * Math.sin(g), a1 + (top - a1) * Math.sin(a), (out + 0.01) * Math.cos(a) * Math.cos(g) + 0.10]); } k.tube(p, 0.028, seam, { n: 3, caps: false }); } });
      Z.wrap(u, R + 0.05, out + 0.15, -46, 46, 8.68, 9.92, [380, 114, 160, 30], { cut: true, power: 0.12, c: "#b8b4a8" });
    })();

    // ---- inside: a bright narrow shop. The display floor runs round the corner, with dressed dummies, a white chest of drawers and an olive tree
    var fl = 0.72, back = -19, inner = M.paint("#cfc8b8", { rough: 0.9, grime: 0.15 }), deck = M.boards("#b9ab93", { h: 0.5, wear: 0.2 }), oak = M.boards("#8a6a48", { h: 0.42, wear: 0.4 });
    k.face([0.3, fl, -4.6], [19.6, fl, -4.6], [19.6, fl, back], [0.3, fl, back], oak, { cell: 3 }); k.face([0.3, 9.9, back], [19.6, 9.9, back], [19.6, 9.9, -0.35], [0.3, 9.9, -0.35], inner, { cell: 3 }); k.face([19.6, fl, back], [19.6, fl, -dd - 0.3], [19.6, 9.9, -dd - 0.3], [19.6, 9.9, back], inner, { cell: 3 }); k.face([0.3, fl, -7.5], [0.3, fl, back], [0.3, 9.9, back], [0.3, 9.9, -7.5], inner, { cell: 3 }); k.face([r1, 0.7, -dd - 0.4], [19.6, 0.7, -dd - 0.4], [19.6, 0.72, -dd - 0.4], [r1, 0.72, -dd - 0.4], inner);
    Z.flat(0.3, 19.6, fl, 9.9, back + 0.02, [380, 0, 256, 110], { power: 0.42, c: "#a89c88", cell: 5 });
    k.box(0.3, r1 - 0.14, gl[0] - 0.08, gl[0], -4.6, -0.36, deck, { cell: 2.4, skip: "bottom" }); k.box(0.3, 4.0, gl[0] - 0.08, gl[0], -7.2, -4.6, deck, { cell: 2.4, skip: "bottom front" }); k.face([4.0, fl, -4.62], [r1, fl, -4.62], [r1, gl[0] - 0.08, -4.62], [4.0, gl[0] - 0.08, -4.62], inner);
    dummy(k, 2.7, gl[0], -1.9, { turn: -12, top: M.cloth("#3c4147", { through: 0.05 }), low: M.cloth("#474b52", { through: 0.05 }) }); dummy(k, 8.75, gl[0], -1.7, { turn: 8, top: M.cloth("#d9d3c6", { through: 0.1 }), low: M.cloth("#6f8ba6", { through: 0.05 }) }); dummy(k, 1.9, gl[0], -5.6, { turn: -80, long: 0.5, top: M.cloth("#9a5a48", { through: 0.05 }), low: M.cloth("#a0604c", { through: 0.05 }) });
    k.group(function () {                                  // the chest, and what stands on it
      var a = 4.25, b = 7.6, z0 = -3.0, z1 = -1.5, y = gl[0], cr = M.paint("#d5d8c8", { rough: 0.5, grime: 0.2 }), kn = M.bronze("#6a5a3c"); k.box(a, b, y + 0.3, y + 2.35, z0, z1, cr, { all: true }); k.box(a - 0.1, b + 0.1, y + 2.35, y + 2.48, z0 - 0.05, z1 + 0.1, cr); [a, b - 0.2].forEach(function (u) { k.box(u, u + 0.2, y, y + 0.3, z1 - 0.2, z1, cr); });
      [[a + 0.12, a + 1.6, 1.78], [a + 1.75, b - 0.12, 1.78]].forEach(function (d) { k.box(d[0], d[1], y + d[2], y + d[2] + 0.46, z1, z1 + 0.05, cr); }); [1.12, 0.45].forEach(function (h) { k.box(a + 0.12, b - 0.12, y + h, y + h + 0.56, z1, z1 + 0.05, cr); }); [[a + 0.86, 2.0], [b - 0.92, 2.0], [a + 0.8, 1.4], [b - 0.8, 1.4], [a + 0.8, 0.72], [b - 0.8, 0.72]].forEach(function (p) { k.box(p[0] - 0.14, p[0] + 0.14, y + p[1], y + p[1] + 0.07, z1 + 0.05, z1 + 0.1, kn); });
      k.lathe([[0.16, y + 2.48], [0.22, y + 2.8], [0.12, y + 3.05]], a + 0.7, -2.2, M.paint("#e2e0d6", { rough: 0.3 }), { n: 8 }); k.box(a + 1.6, a + 2.2, y + 2.48, y + 3.2, -2.5, -2.42, M.paint("#e6e4da"));
    });
    k.leaves({ at: [4.95, gl[0] + 3.4, -2.2], r: [0.6, 0.45, 0.45], n: 34, size: 0.20, m: [M.leaf("#c9c2b0", { kind: "small" }), M.leaf("#8f9a72", { kind: "small" }), M.leaf("#b98f8a", { kind: "small" })], shell: 0.5 });
    pot(k, 10.95, -1.9, 0.62, 0.85, M.paint("#a9694a", { rough: 0.85 }), { at: [10.95, gl[0] + 2.5, -1.9], r: [1.1, 1.35, 0.9], n: 150, size: 0.19, m: [M.leaf("#56683f", { kind: "small" }), M.leaf("#6d7f52", { kind: "small" }), M.leaf("#445434", { kind: "small" })], shell: 0.12 }, gl[0]); k.group(function () { k.rod([10.95, gl[0] + 0.8, -1.9], [11.0, gl[0] + 2.6, -1.9], 0.06, M.paint("#5b4a38"), { n: 5 }); });
    // two rails of clothes farther back, and the counter
    k.group(function () { [[3.2, 7.6, -9.5], [9.2, 12.6, -11.5]].forEach(function (p, e) { k.rod([p[0], 5.9, p[2]], [p[1], 5.9, p[2]], 0.05, IRON, { n: 4 }); [p[0], p[1]].forEach(function (u) { k.rod([u, fl, p[2]], [u, 5.9, p[2]], 0.05, IRON, { n: 4 }); }); var n = Math.round((p[1] - p[0]) / 0.36); each(n, function (i) { var u = p[0] + 0.2 + i * 0.36, h = 2.5 + (i * 7 + e * 3) % 5 * 0.34; k.box(u, u + 0.24, 5.75 - h, 5.75, p[2] - 0.7, p[2] + 0.7, M.cloth(["#4b5059", "#a4745f", "#cdc3b0", "#66735f", "#b19a78", "#8791a0", "#c5a59b", "#38393e"][(i * 5 + e) % 8], { through: 0.05 }), { skip: "bottom" }); }); }); k.box(5.2, 11.4, fl, 4.0, -16.6, -14.9, M.boards("#7a5c40", { up: true, h: 0.6 })); k.box(17.6, 19.5, fl, 3.6, -15, -8, M.boards("#8d7256", { h: 0.7 }), { all: true }); });
    [[2.2, -0.62, 0.13], [5.9, -0.62, 0.13], [9.6, -0.62, 0.13], [6.3, -7.5, 0.26], [15.8, -9, 0.20], [9.5, -14.5, 0.24]].forEach(function (p) { k.light(p[0], 9.5, p[1], "#ffe0b8", p[2], { down: true, r: 0.35 }); }); k.group(function () { [[2.2, -0.62], [5.9, -0.62], [9.6, -0.62], [14.0, -8.0], [16.8, -8.0], [5.0, -9.0], [10.0, -9.0]].forEach(function (p) { k.lathe([[0.16, 9.62], [0.13, 9.9]], p[0], p[1], alu, { n: 6 }); k.face([p[0] - 0.12, 9.6, p[1] - 0.12], [p[0] + 0.12, 9.6, p[1] - 0.12], [p[0] + 0.12, 9.6, p[1] + 0.12], [p[0] - 0.12, 9.6, p[1] + 0.12], M.light("#ffe6c6", 4)); }); });

    // ---------------- the long wall on Iowa Avenue. u runs from the back corner (0) to Dubuque Street (82)
    var ends = [0, 17.2, 34.3, 48.4, 64.4, 82], tops = [28.3, 29.0, 29.7, 30.4, 31.1], cut = 14.12;
    k.side("left", function (L) {
      blinds(k, 32.3, 16.2, 3.42, 6.5, -0.46, 0.30, 0.52, 1, glass);
      var arch = [[7.8, 0], [24.5, 1], [40.1, 1], [58.2, 1], [74.9, 0]], flat = [32.3, 49.0], sw = 3.42, sy = 16.2, st = 24.0, ssp = st - sw / 2, dim = [0.08, 0.10, 0.62, 0.07, 0.09], i;
      k.wall({ u: [0, L], y: [cut, 28.0], m: brown, cell: 4.4, windows: flat.map(function (u, i) { return { u: u, y: sy, w: sw, h: 6.5, kind: "sash", frame: white, fw: 0.30, meet: 0.52, deep: 0.36, sill: false, blind: i ? 1 : 3, lit: i ? 0.26 : 0.08, hue: 0.4 }; }), holes: arch.map(function (a) { return { u: a[0], y: sy, w: sw, h: st - sy, arch: true, deep: 0.46 }; }) });
      flat.concat(arch.map(function (a) { return a[0]; })).forEach(function (u) { k.group(function () { k.box(u - 0.18, u + sw + 0.18, sy - 0.42, sy + 0.02, -0.3, 0.15, sill); }); });
      arch.forEach(function (a, i) {
        var u = a[0]; k.window({ u: u, y: sy, w: sw, h: ssp - sy + 0.1, kind: "sash", frame: white, fw: 0.30, meet: 0.53, deep: 0.34, sill: false, blind: [3, 1, 2, 3, 3][i], lit: dim[i], hue: 0.35 }, 0); if (i !== 2) blinds(k, u, sy, sw, ssp - sy + 0.1, -0.44, 0.30, 0.53, i, glass); lunette(k, u, u + sw, ssp + 0.1, -0.34, blind); if (a[1]) k.group(function () { k.box(u + 1.5, u + 2.5, ssp + 0.72, ssp + 0.92, -0.34, -0.30, IRON); });
        ring(k, u, u + sw, ssp, ssp - 1.2, 0, 0.33, 0, 0.012, brownUp, 10); apart(k, 3, function () { ring(k, u, u + sw, ssp, 21.7, 0.33, 0.98, 0, 0.16, brownUp, 10); k.group(function () { [u - 0.96, u + sw + 0.35].forEach(function (e) { k.box(e, e + 0.61, 21.2, 21.7, 0, 0.10, brown, { skip: "top" }); }); }); });
      });
      // the parapet climbs toward the street in four small steps, each with its thin tile
      for (i = 0; i < 5; i++) { k.face([ends[i], 28.0, 0], [ends[i + 1], 28.0, 0], [ends[i + 1], tops[i], 0], [ends[i], tops[i], 0], brown, { cell: 4 }); if (i) k.face([ends[i], tops[i - 1], -0.95], [ends[i], tops[i - 1], 0], [ends[i], tops[i], 0], [ends[i], tops[i], -0.95], brown); k.box(ends[i] - (i ? 0.08 : 0.1), ends[i + 1] - (i < 4 ? 0 : 0.95), tops[i], tops[i] + 0.17, -1.0, 0.09, tile, { cell: 9 }); }
      // ground floor: buff brick up to a thin ledge, with the openings
      k.wall({ u: [0, 74.8], y: [0, cut], m: buff, cell: 3.4, holes: [{ u: 2.9, y: 0, w: 2.95, h: 8.05, deep: 0.4 }, { u: 24.8, y: 3.05, w: 8.9, h: 6.05, deep: 0.5 }, { u: 33.8, y: 0, w: 3.6, h: 9.1, deep: 0.02 }] }); k.wall({ u: [74.8, L], y: [9.05, cut], m: buff, cell: 9 }); k.box(0, L, cut - 0.06, cut + 0.05, 0, 0.06, M.paint("#b9a98c", { rough: 0.9 }), { skip: "left right", cell: 6 });

      // the three paintings, each in its blind arch
      function round(a, b, s, t) { var c = (a + b) / 2, h = (b - a) / 2; return function (u) { var x = Math.min(1, Math.abs(u - c) / h); return s + (t - s) * Math.sqrt(Math.max(0, 1 - x * x)); }; }
      function spread(a, b, n) { var o = [], i; for (i = 0; i <= n; i++) o.push((a + b) / 2 - (b - a) / 2 * Math.cos(Math.PI * i / n)); return o; }
      function corner(a, b, s, t, w) { return function (u) { var d = Math.min(u - a, b - u), x = d >= w ? 0 : 1 - d / w; return s + (t - s) * Math.sqrt(Math.max(0, 1 - x * x)); }; } function edge(a, b, w, n) { var o = [], i; for (i = 0; i <= n; i++) o.push(a + w * (1 - Math.cos(Math.PI / 2 * i / n))); for (i = 1; i < 5; i++) o.push(mix(a + w, b - w, i / 5)); for (i = 0; i <= n; i++) o.push(b - w * (1 - Math.sin(Math.PI / 2 * i / n))); return o; }
      apart(k, 9, function () {
        A.shape(spread(7.3, 23.05, 18), 0.06, 13.3, function (u) { var x = Math.min(1, Math.abs(u - 15.175) / 7.875); return 7.6 + 5.7 * Math.pow(Math.max(0, 1 - Math.pow(x, 2.25)), 0.5); }, 0.03, [0, 0, 254, 214], { c: "#8f9b93" }); A.shape(spread(39.6, 48.45, 14), 0.06, 13.25, round(39.6, 48.45, 7.0, 13.25), 0.03, [256, 0, 143, 214], { c: "#93a896" }); Z.shape(edge(49.95, 73.5, 3.6, 6), 0.06, 13.35, corner(49.95, 73.5, 9.4, 13.35, 3.6), 0.03, [0, 0, 376, 214], { c: "#6f8486" });
      });
      // a painted line of shadow round each arch, and two square iron boxes
      k.group(function () { k.box(46.1, 46.55, 10.4, 10.85, 0.03, 0.25, M.paint("#8f9896")); k.box(6.35, 6.95, 9.0, 9.35, 0, 0.5, M.paint("#c8c9c2")); });

      // the back door: painted fieldstones, a stone lintel, a half round of pale stones under brick, a gray steel door up three steps
      apart(k, 10, function () { A.flat(0.12, 2.9, 0.04, 8.4, 0.035, [403, 40, 42, 174], { cut: true, c: "#6f736d", cell: 3 }); A.flat(5.85, 7.3, 0.04, 8.4, 0.035, [494, 40, 22, 174], { cut: true, c: "#6f736d", cell: 3 }); });
      A.shape(spread(2.92, 5.83, 10), 8.5, 9.95, round(2.92, 5.83, 8.5, 9.95), 0.04, [430, 6, 60, 30], { c: "#8b8f8a" }); apart(k, 11, function () { ring(k, 2.92, 5.83, 8.5, 8.49, 0.02, 0.62, 0, 0.07, buffUp, 10); }); k.box(2.45, 6.30, 8.05, 8.50, 0, 0.16, sill);
      k.group(function () { var steel = M.paint("#66788a", { rough: 0.5, grime: 0.5 }); k.box(2.9, 3.08, 1.2, 8.05, -0.4, -0.16, steel, { skip: "left top bottom" }); k.box(5.67, 5.85, 1.2, 8.05, -0.4, -0.16, steel, { skip: "right top bottom" }); k.box(3.08, 5.67, 7.86, 8.05, -0.4, -0.16, steel, { skip: "left right top" }); k.face([3.08, 1.2, -0.3], [5.67, 1.2, -0.3], [5.67, 7.86, -0.3], [3.08, 7.86, -0.3], steel); k.box(4.92, 5.24, 5.0, 7.0, -0.3, -0.27, M.paint("#14181c", { rough: 0.15 })); k.rod([5.35, 4.1, -0.3], [5.35, 4.1, -0.08], 0.05, PIPE, { n: 5 }); k.rod([5.35, 4.1, -0.1], [5.0, 4.1, -0.1], 0.045, PIPE, { n: 5 }); });
      k.box(1.95, 6.35, 0, 1.22, -0.4, 3.5, concrete, { cell: 2.4 }); [[6.35, 0.82], [7.25, 0.41]].forEach(function (s) { k.box(s[0], s[0] + 0.9, 0, s[1], 0.05, 3.5, concrete, { skip: "left", cell: 3 }); });
      k.group(function () { var z = 3.36; pipe(k, [[2.1, 1.22, z], [2.1, 4.25, z], [6.25, 4.25, z], [9.3, 2.95, z], [10.0, 2.95, z], [10.0, 1.7, z], [9.3, 1.7, z], [6.25, 2.75, z], [2.1, 2.75, z]], 0.075, PIPE); pipe(k, [[6.25, 1.2, z], [6.25, 4.25, z]], 0.075, PIPE); pipe(k, [[9.3, 0, z], [9.3, 2.95, z]], 0.075, PIPE); });
      k.group(function () { k.rod([0.16, 0.2, 0.2], [0.16, 27.4, 0.2], 0.19, M.paint("#33302e", { rough: 0.6 }), { n: 6, long: 9 }); });

      // the second shop window under its flat brown awning, and the door beside it up three steps
      k.group(function () { k.box(24.6, 33.75, 2.82, 3.05, -0.4, 0.14, M.boards("#8a6446", { h: 1 })); [24.8, 33.45].forEach(function (u) { k.box(u, u + 0.25, 3.05, 9.1, -0.42, -0.10, white, { skip: "top bottom" }); }); k.box(29.0, 29.14, 3.05, 9.1, -0.36, -0.14, white, { skip: "top bottom" }); k.box(25.05, 33.45, 3.05, 3.25, -0.42, -0.10, white, { skip: "left right" }); k.box(25.05, 33.45, 8.9, 9.1, -0.42, -0.10, white, { skip: "left right" }); });
      glass([25.05, 3.25, -0.2], [29.0, 3.25, -0.2], [29.0, 8.9, -0.2], [25.05, 8.9, -0.2], 1); glass([29.14, 3.25, -0.2], [33.45, 3.25, -0.2], [33.45, 8.9, -0.2], [29.14, 8.9, -0.2], 0); Z.flat(25.4, 28.8, 3.45, 4.2, -0.17, [380, 146, 160, 28], { cut: true, power: 0.1, c: "#a8a498" });
      var dark = M.paint("#3b3a3a", { rough: 0.95, grime: 0.2 }); k.face([24.8, 3.05, -3.6], [33.7, 3.05, -3.6], [33.7, 9.4, -3.6], [24.8, 9.4, -3.6], dark, { cell: 3 }); k.box(24.8, 33.7, 2.95, 3.05, -3.6, -0.42, deck, { cell: 3, skip: "bottom" }); k.face([24.8, 3.05, -0.42], [24.8, 3.05, -3.6], [24.8, 9.4, -3.6], [24.8, 9.4, -0.42], dark); k.face([33.7, 3.05, -3.6], [33.7, 3.05, -0.42], [33.7, 9.4, -0.42], [33.7, 9.4, -3.6], dark); k.face([24.8, 9.4, -3.6], [33.7, 9.4, -3.6], [33.7, 9.4, -0.42], [24.8, 9.4, -0.42], dark);
      dummy(k, 31.4, 3.05, -1.8, { turn: 6, long: 0.35, top: M.cloth("#b98083", { through: 0.05 }), low: M.cloth("#b57c80", { through: 0.05 }) }); dummy(k, 26.4, 3.05, -2.3, { turn: -14, top: M.cloth("#6a6f6a", { through: 0.05 }), low: M.cloth("#7d6a55", { through: 0.05 }) }); pot(k, 28.7, -1.9, 0.5, 0.7, M.paint("#c9c8be"), { at: [28.7, 5.6, -1.8], r: [1.1, 1.5, 0.8], n: 70, size: 0.27, m: [M.leaf("#5b7a3f"), M.leaf("#7a9450")], shell: 0.45 }, 3.05); k.leaves({ at: [33.0, 6.4, -0.95], r: [0.42, 2.6, 0.3], n: 80, size: 0.22, m: [M.leaf("#a89a80", { kind: "small" }), M.leaf("#8d8069", { kind: "small" })], shell: 0.3 }); Z.lay([32.0, 3.08, -0.62], [33.3, 3.08, -0.62], [33.3, 4.2, -0.9], [32.0, 4.2, -0.9], [380, 178, 46, 40], { c: "#3a3a34" }); k.light(29.2, 8.9, -1.5, "#ffdcae", 0.05, { down: true, r: 0.4 });
      k.group(function () {                                // the doorway: a brown wooden recess, an aluminum door at the back of it
        var wood = M.boards("#4a342a", { up: true, h: 0.5, wear: 0.2 }), z = -2.1, a = 33.8, b = 37.4, y = 1.35; k.face([a, 0, 0], [a, 0, z], [a, 9.1, z], [a, 9.1, 0], wood); k.face([b, 0, z], [b, 0, 0], [b, 9.1, 0], [b, 9.1, z], wood); k.face([a, 9.1, z], [b, 9.1, z], [b, 9.1, 0], [a, 9.1, 0], wood); k.box(a, b, 0, y, z, 0, concrete, { skip: "left right bottom" }); k.box(a, b, 8.3, 9.1, z - 0.1, z + 0.05, wood, { skip: "left right" });
        k.box(a, a + 0.3, y, 8.3, z - 0.2, z + 0.08, alu, { skip: "left top bottom" }); k.box(b - 0.3, b, y, 8.3, z - 0.2, z + 0.08, alu, { skip: "right top bottom" }); k.box(a + 0.3, b - 0.3, 8.06, 8.3, z - 0.2, z + 0.08, alu, { skip: "left right" }); [[y, y + 0.35], [4.3, 4.48]].forEach(function (p) { k.box(a + 0.3, b - 0.3, p[0], p[1], z - 0.16, z + 0.04, alu, { skip: "left right" }); }); k.rod([a + 0.45, 4.2, z + 0.2], [a + 0.45, 5.3, z + 0.2], 0.05, alu, { n: 5 });
      });
      glass([34.1, 1.7, -2.15], [37.1, 1.7, -2.15], [37.1, 8.06, -2.15], [34.1, 8.06, -2.15], 0); Z.flat(35.3, 35.95, 5.2, 6.05, -2.12, [430, 178, 20, 26], { c: "#c9c7be" });
      k.face([33.8, 1.35, -7], [37.4, 1.35, -7], [37.4, 8.6, -7], [33.8, 8.6, -7], M.paint("#a39a88")); k.face([33.8, 1.36, -2.3], [37.4, 1.36, -2.3], [37.4, 1.36, -7], [33.8, 1.36, -7], oak); k.face([33.8, 1.35, -2.3], [33.8, 1.35, -7], [33.8, 8.6, -7], [33.8, 8.6, -2.3], inner); k.face([37.4, 1.35, -7], [37.4, 1.35, -2.3], [37.4, 8.6, -2.3], [37.4, 8.6, -7], inner); k.face([33.8, 8.6, -7], [37.4, 8.6, -7], [37.4, 8.6, -2.3], [33.8, 8.6, -2.3], inner); Z.flat(34.2, 36.9, 1.4, 7.6, -6.97, [386, 0, 88, 110], { power: 0.12, c: "#8a7f6e" }); k.light(35.6, 8.1, -4.4, "#ffd9a6", 0.10, { down: true, r: 0.3 });
      k.steps({ u: [33.75, 37.45], y: 1.35, out: 2.6, n: 3, m: concrete }); k.group(function () { [33.95, 37.25].forEach(function (u) { pipe(k, [[u, 1.35, 0.15], [u, 4.35, 0.15], [u, 4.35, 0.5], [u, 3.0, 2.55], [u, 0, 2.55]], 0.07, IRON); pipe(k, [[u, 2.9, 0.15], [u, 1.6, 2.55]], 0.05, IRON, 4); }); });
      pot(k, 32.5, 1.0, 0.62, 0.95, M.paint("#cfcdc4", { grime: 0.5 }), { at: [32.5, 1.75, 1.0], r: [0.85, 0.85, 0.8], n: 60, size: 0.26, m: [M.leaf("#4a5f36"), M.leaf("#6a7a44"), M.leaf("#7a5a34", { kind: "small" })], shell: 0.6 }); pot(k, 38.5, 0.95, 0.5, 0.8, M.paint("#6f5a48", { grime: 0.5 }), { at: [38.5, 1.5, 0.95], r: [0.7, 0.75, 0.65], n: 44, size: 0.25, m: [M.leaf("#536a3a"), M.leaf("#3f5230")], shell: 0.6 });
      k.fine(2.71, function () { k.awning({ u: [23.2, 38.6], y: 10.65, drop: 0.5, out: 2.7, valance: 0.86, m: M.cloth("#3b2d2a", { through: 0.08 }) }); }); Z.flat(29.9, 32.5, 9.36, 10.06, 2.74, [546, 114, 88, 30], { cut: true, power: 0.12, c: "#b8b4a8" });

      // the iron balcony under the fourth window, with its drop ladder
      k.group(function () {
        var a = 39.8, b = 45.8, z = 3.0, f = 15.5, t = 18.55; k.box(a, b, f - 0.1, f, 0, z, IRON, { all: true }); each(5, function (i) { k.box(a, b, f, f + 0.04, 0.35 + i * 0.6, 0.45 + i * 0.6, IRON, { skip: "bottom" }); });
        [[a, 0.08], [b, 0.08], [a, z], [b, z], [(a + b) / 2 - 0.6, z]].forEach(function (p) { k.rod([p[0], p[1] < 1 ? 12.1 : f, p[1]], [p[0], t, p[1]], 0.075, IRON, { n: 4 }); }); [t, 17.6, 16.7, 16.0].forEach(function (y, i) { var r = i ? 0.04 : 0.06; pipe(k, [[a, y, 0.08], [a, y, z], [b, y, z], [b, y, 0.08]], r, IRON, 4); }); [a, b].forEach(function (u) { k.rod([u, 12.2, 0.1], [u, f - 0.1, z - 0.3], 0.07, IRON, { n: 4 }); });
        [44.05, 45.5].forEach(function (u) { k.rod([u, 6.2, z - 0.25], [u, 18.0, z - 0.25], 0.055, IRON, { n: 4, long: 6 }); }); each(9, function (i) { k.rod([44.05, 6.5 + i * 1.12, z - 0.25], [45.5, 6.5 + i * 1.12, z - 0.25], 0.035, IRON, { n: 3 }); });
      });

      // the corner: brown boards and the show window come round from Dubuque Street
      apart(k, 6, function () { k.box(73.8, L + 0.10, 9.62, 13.92, 0, 0.10, boards, { skip: "right top" }); k.box(73.8, L + 0.16, 9.50, 9.62, 0, 0.16, fascia, { skip: "right" }); k.box(74.8, L + 0.12, 9.05, 9.50, 0, 0.12, fascia, { skip: "right" }); }); k.box(73.8, L + 0.14, 13.90, 14.03, 0, 0.16, white, { skip: "right" });
      apart(k, 7, function () { k.box(74.8, L, 0.42, 2.92, -0.4, 0, roman, { skip: "left right top bottom" }); k.box(74.8, L + 0.05, 0, 0.42, -0.4, 0.05, foot, { skip: "right top bottom" }); });
      k.group(function () { k.box(74.8, L + 0.13, 2.90, gl[0] + 0.12, -0.42, 0.13, post, { skip: "right bottom" }); k.box(L - 0.34, L, gl[0], gl[1], -0.34, 0.03, post, { skip: "top bottom right" }); k.box(74.8, 75.05, gl[0], gl[1], -0.3, 0.03, post, { skip: "top bottom" }); k.box(75.05, L - 0.34, gl[1] - 0.16, gl[1], -0.2, 0.02, post, { skip: "left right" }); });
      glass([75.05, gl[0], -0.08], [L - 0.34, gl[0], -0.08], [L - 0.34, gl[1], -0.08], [75.05, gl[1], -0.08], 1);
    });

    // ---- the roof falls toward the back; plain closed walls behind and on the right, where The SHOP stands
    var tar = M.paint("#34322f", { rough: 0.95, grime: 0.7 }); k.face([0, 29.4, -0.9], [W, 29.4, -0.9], [W, 26.4, -D], [0, 26.4, -D], tar, { cell: 7 }); k.face([W, 29.2, -0.95], [0, 29.2, -0.95], [0, 31.3, -0.95], [W, 31.3, -0.95], brown, { cell: 7 });
    for (var i = 0; i < 5; i++) k.face([0.95, 25.8, -U(ends[i + 1])], [0.95, 25.8, -U(ends[i])], [0.95, tops[i], -U(ends[i])], [0.95, tops[i], -U(ends[i + 1])], brown, { cell: 9 });
    k.face([W - 0.8, 25.8, -D], [W - 0.8, 25.8, -0.9], [W - 0.8, 30.9, -0.9], [W - 0.8, 28.1, -D], brown, { cell: 9 }); k.extrude([[-0.95, 30.9], [-D, 28.1], [-D, 28.3], [-0.95, 31.1]], "u", W - 0.9, W, tile, { cell: 12 }); k.face([W, 0, 0], [W, 0, -D], [W, 28.1, -D], [W, 31.0, 0], brown, { cell: 60 });
    k.side("back", function () { k.wall({ u: [0, W], y: [0, 28.2], m: brown, cell: 9, windows: [{ u: 4, y: 16.2, w: 3, h: 6, frame: white, blind: 3, lit: 0.06 }, { u: 12.5, y: 16.2, w: 3, h: 6, frame: white, blind: 1, lit: 0.3 }] }); }); k.face([0.4, 0, back - 0.4], [W - 0.2, 0, back - 0.4], [W - 0.2, 27, back - 0.4], [0.4, 27, back - 0.4], M.paint("#0a0a0b"), { cell: 60 });
    k.vent(12, -30, 28.2, 1); k.group(function () { k.rod([5.2, 27, -46], [5.2, 31.6, -46], 0.28, M.metal("#7d7f80", { rough: 0.6 }), { n: 8 }); k.lathe([[0.5, 31.6], [0.05, 32.1]], 5.2, -46, M.metal("#7d7f80", { rough: 0.6 }), { n: 8 }); k.rod([14.6, 26.4, -62], [14.6, 30.4, -62], 0.2, IRON, { n: 6 }); });
    k.spot("person", 16.2, 3.4, { turn: 180, pose: "phone" });
  });

  // ---------------------------------------------------------------------------------------------------------------------------------------------
  // The SHOP, 4 South Dubuque: a gift shop behind a front of rough white-painted stone, with one strip of four sashes. Below, thin charcoal brick, a boxy
  // charcoal canopy over the show window, and a recess four and a half feet deep with a door between two planters. A round white sign over the entry.
  T.model("the-shop-dubuque", { w: 20, h: 31.7, d: 82, cell: 2.8 }, function (k) {
    k.plot = [-20, 40, 0, 64];
    var W = 20, D = 82, H = 31.7, white = M.brick("#dfe1e0", { h: 0.45, long: 9, mortar: 1, vary: 0.20 }), split = M.paint("#d3d5d3", { rough: 0.95, grime: 0.55 }), trim = M.paint("#d3d6d6", { rough: 0.6, grime: 0.35 }), coal = M.brick("#3c4245", { h: 0.19, long: 8, vary: 0.45, mortar: 0.12 }), box = M.paint("#383d40", { rough: 0.6, grime: 0.4 }), lip = M.paint("#434a52", { rough: 0.55, grime: 0.3 }), black = M.paint("#26241f", { rough: 0.45, grime: 0.3 }), steel = M.paint("#2c2e30", { rough: 0.4 }), floor = M.paint("#a39a8a", { rough: 0.95, grime: 0.7 }), old = M.brick("#7d6353", { vary: 0.5 }), tar = M.paint("#34322f", { rough: 0.95, grime: 0.7 });
    var A = sheet(k, 500, 292, function (c, FACE) {
      var r = T.random(47), B = brush(c), i, x, y;
      // the far wall: shelves of gifts, a chalkboard, a curtain at the back door
      B.fade(0, 0, 300, 160, [[0, "#7c6a55"], [0.35, "#a8957a"], [1, "#6d5b48"]]); [40, 110, 180, 250].forEach(function (u) { B.soft(u, 34, 46, 60, "255,226,178", 0.40); });
      [[8, 118], [186, 106]].forEach(function (q) { c.fillStyle = "#4b3626"; c.fillRect(q[0], 14, q[1], 140); c.fillStyle = "#6f583f"; c.fillRect(q[0] + 3, 17, q[1] - 6, 136); [40, 63, 86, 109, 132, 152].forEach(function (v) { goods(c, r, q[0] + 5, q[0] + q[1] - 4, v, 17); c.fillStyle = "#4b3626"; c.fillRect(q[0], v, q[1], 2.4); }); B.fade(q[0] + 3, 17, q[1] - 6, 136, [[0, "rgba(255,226,176,.20)"], [0.5, "rgba(255,226,176,0)"], [1, "rgba(20,12,6,.42)"]]); });
      c.fillStyle = "#5a4632"; c.fillRect(134, 30, 44, 122); c.fillStyle = "#2a2e2c"; c.fillRect(138, 34, 36, 26); c.fillStyle = "rgba(230,226,210,.7)"; for (i = 0; i < 4; i++) c.fillRect(142, 38 + i * 5, 14 + 12 * r(), 1.5); B.fade(138, 66, 36, 86, [[0, "#b7ae9c"], [1, "#857b69"]]); c.strokeStyle = "rgba(80,70,56,.5)"; c.lineWidth = 1.4; c.beginPath(); for (i = 0; i < 7; i++) { c.moveTo(141 + i * 5, 66); c.lineTo(141 + i * 5 + (i % 2 ? 1 : -1), 152); } c.stroke();
      // a low run of shelves, to stand in the windows and the room
      c.fillStyle = "#5b432d"; c.fillRect(0, 164, 200, 84); [186, 208, 230, 246].forEach(function (v) { c.fillStyle = "#8a7152"; c.fillRect(3, v - 19, 194, 19); goods(c, r, 5, 196, v, 16); c.fillStyle = "#4b3626"; c.fillRect(0, v, 200, 2.4); });
      // the round sign: plain letters, nothing of the shop's own mark
      c.fillStyle = "#efefea"; c.fillRect(304, 0, 108, 108); c.fillStyle = "#23262a"; c.font = "400 19px " + FACE.plain; c.fillText("the", 358, 34, 40); c.font = "700 33px " + FACE.plain; c.fillText("SHOP", 358, 61, 90);
      // the same name in white for the glass, the hours, a number, a card
      c.fillStyle = "#e9e7df"; c.font = "400 15px " + FACE.plain; c.fillText("the", 460, 10, 40); c.font = "700 25px " + FACE.plain; c.fillText("SHOP", 460, 30, 70); for (i = 0; i < 6; i++) { c.fillRect(424, 54 + i * 5, 25, 2.2); c.fillRect(456, 54 + i * 5, 25, 2.2); } c.font = "700 24px " + FACE.plain; c.fillText("4", 490, 66, 18);
      c.fillStyle = "#e4dfd0"; c.fillRect(304, 112, 40, 52); c.fillStyle = "#b8432e"; c.fillRect(307, 122, 34, 20); c.fillStyle = "#e9d9c0"; c.fillRect(311, 127, 26, 3); c.fillRect(314, 133, 20, 3); c.fillStyle = "#8a7a66"; for (i = 0; i < 4; i++) c.fillRect(309, 146 + i * 4, 24 + 6 * r(), 1.4);
      // sheen on glass
      [0, 1].forEach(function (e) { var X = 352 + e * 34, g = c.createLinearGradient(X, 0, X + 32, 40); [[0, 0.22], [0.3, 0.05], [0.44, 0.16], [0.56, 0.03], [1, 0.08]].forEach(function (s) { g.addColorStop(s[0], "rgba(170,186,206," + s[1] * (e ? 0.8 : 1) + ")"); }); c.save(); c.beginPath(); c.rect(X, 112, 32, 54); c.clip(); c.translate(0, 114); c.fillStyle = g; c.fillRect(X, -4, 32, 60); c.restore(); });
      // a knotted cord hanging: round top, two rings, long fringe
      c.save(); c.translate(444, 128); c.strokeStyle = "#b9a077"; c.lineCap = "round"; c.lineWidth = 2; for (i = 0; i < 26; i++) { x = -17 + 34 * r(); y = 4 + 40 * r(); if (x * x / 300 + (y - 24) * (y - 24) / 480 > 1) continue; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5 - 10 * r(), y + 9); c.stroke(); } c.beginPath(); c.ellipse(0, 22, 17, 21, 0, 0, 7); c.stroke(); c.lineWidth = 1.8; c.beginPath(); [-7, 7].forEach(function (u) { c.moveTo(u + 5, 14); c.arc(u, 14, 5, 0, 7); }); c.stroke(); c.strokeStyle = "#a78d64"; c.lineWidth = 1.5; c.beginPath(); for (i = 0; i < 15; i++) { x = -11 + i * 1.6; c.moveTo(x, 40); c.lineTo(x * 0.5 + 3 * (r() - 0.5), 60 + 22 * r()); } c.stroke(); c.restore();
      // white painted boards, and a globe of the world
      for (i = 0; i < 9; i++) { var v = 176 + i * 12.8; c.fillStyle = ["#9c9c96", "#a6a6a0", "#979892"][i % 3]; c.fillRect(210, v, 90, 12.2); c.fillStyle = "rgba(70,70,66,.7)"; c.fillRect(210, v + 11.8, 90, 1); }
      c.fillStyle = "#a9a488"; c.fillRect(304, 176, 100, 50); for (i = 0; i < 26; i++) B.soft(304 + 100 * r(), 178 + 46 * r(), 6 + 9 * r(), 4 + 5 * r(), i % 3 ? "146,160,128" : "196,164,112", 0.8); c.strokeStyle = "rgba(90,86,66,.5)"; c.lineWidth = 0.8; c.beginPath(); for (i = 0; i < 8; i++) { c.moveTo(304 + i * 12.5, 176); c.lineTo(304 + i * 12.5, 226); } [190, 201, 212].forEach(function (y) { c.moveTo(304, y); c.lineTo(404, y); }); c.stroke();
    });
    var sheen = 0; function glass(a, b, c, d, n) { A.lay(a, b, c, d, [352 + ((n === undefined ? sheen++ : n) % 2) * 34, 112, 32, 54], { cut: true, power: 0.3, c: "#7a828c", inset: 1 }); }

    // ---- upstairs: rough white stone in low courses, two level grooves, four sashes in two pairs
    var wy = 17.0, wh = 3.5, pairs = [4.33, 11.03], gr = M.paint("#8d8f8d", { rough: 0.95 });
    k.wall({ u: [0, W], y: [14.09, H - 0.14], m: white, reveal: trim, holes: pairs.map(function (u) { return { u: u, y: wy, w: 6.05, h: wh, deep: 0.35 }; }) });
    [26.4, 30.38].forEach(function (y) { k.box(0, W, y - 0.05, y + 0.05, 0, 0.012, gr, { skip: "left right" }); }); k.box(0, W, H - 0.14, H, -0.9, 0.10, M.paint("#b9b7ae", { rough: 0.7, grime: 0.7 }), { all: true });
    // every course stands out by its own small amount and has its own joints, so no two rows line up
    (function () { for (var j = 32; j < 70; j++) { var y = j * 0.45, z = 0.012 + 0.045 * k.rnd(), m = M.brick(["#dfe1e0", "#dcdedd", "#e2e3e1", "#dadcdb"][j * 7 % 4], { h: 0.45, long: 5 + j * 3 % 5, mortar: 1, vary: 0.13 }), off = 9 * k.rnd(), y1 = Math.min(y + 0.45, H - 0.15); if (Math.abs(y + 0.2 - 26.4) < 0.24 || Math.abs(y + 0.2 - 30.38) < 0.24) z = 0.006; (y > 16.3 && y < 20.8 ? [[0, 4.1], [17.3, W]] : [[0, W]]).forEach(function (p) { k.fine(9 + j % 9 * 0.02, function () { k.face([p[0], y, z], [p[1], y, z], [p[1], y1, z], [p[0], y1, z], m, { uv: [[p[0] + off, y], [p[1] + off, y], [p[1] + off, y1], [p[0] + off, y1]] }); k.face([p[0], y, 0], [p[1], y, 0], [p[1], y, z], [p[0], y, z], gr); k.face([p[0], y1, z], [p[1], y1, z], [p[1], y1, 0], [p[0], y1, 0], split); }); }); } })();
    pairs.forEach(function (u, e) {
      [0, 1].forEach(function (j) { var a = u + j * 3.025; k.window({ u: a, y: wy, w: 3.025, h: wh, kind: "sash", frame: trim, fw: 0.29, meet: 0.5, deep: 0.28, sill: false, blind: 3, lit: 0.08, hue: 0.4 }, 0); blinds(k, a, wy, 3.025, wh, -0.38, 0.29, 0.5, e * 2 + j, function (p, q, s, t, n) { glass(p, q, s, t, n); }); });
    });
    k.group(function () { k.box(4.12, 17.28, 20.5, 20.92, -0.3, 0.13, trim); k.box(4.05, 17.35, 16.66, 17.0, -0.3, 0.20, trim); k.box(10.38, 11.03, wy, 20.5, -0.1, 0.09, trim, { skip: "top bottom" }); [4.12, 17.08].forEach(function (u) { k.box(u, u + 0.2, wy, 20.5, 0, 0.10, trim, { skip: "top bottom" }); }); });

    // ---- the ground floor: thin charcoal brick
    var a = 2.1, b = 6.55, c = 19.15, dd = 4.5, fy = 0.5, hd = 10.9;
    k.wall({ u: [0, W], y: [0, 14.09], m: coal, cell: 2.4, holes: [{ u: a, y: 1.05, w: b - a, h: 7.85, deep: 0.3 }, { u: b, y: 0, w: c - b, h: hd, deep: 0.02 }] });
    k.box(b, c, hd - 0.12, hd + 0.04, -0.4, 0.04, steel, { skip: "left right" });
    k.face([c, 0, 0], [c, 0, -dd], [c, hd, -dd], [c, hd, 0], coal, { cell: 2.2 }); k.face([b, 0, -dd], [b, 0, 0], [b, 1.05, 0], [b, 1.05, -dd], coal, { cell: 2.2 }); k.face([b, hd, -dd], [c, hd, -dd], [c, hd, 0], [b, hd, 0], M.paint("#4a4b4b", { rough: 0.9 }), { cell: 2.4 }); k.face([b, 0.01, 0.02], [c, 0.01, 0.02], [c, fy, -dd], [b, fy, -dd], floor, { cell: 2 });

    // the boxy canopy over the show window: a crown that leans out, a band, a broad face, a lower lip
    (function () { var u0 = 0.95, u1 = 7.95; k.extrude([[0, 8.90], [1.02, 8.90], [1.02, 9.42], [1.14, 9.50], [1.14, 10.62], [1.26, 10.70], [1.26, 11.28], [1.44, 11.36], [1.56, 11.86], [0, 12.04]], "u", u0 + 0.12, u1 - 0.12, box, { cell: 2.61 }); apart(k, 3, function () { k.extrude([[1.0, 11.36], [1.46, 11.36], [1.60, 11.90], [1.0, 11.98]], "u", u0, u1, lip); k.box(u0 + 0.07, u1 - 0.07, 10.68, 11.36, 1.0, 1.29, lip, { skip: "top" }); k.box(u0 + 0.09, u1 - 0.09, 8.88, 9.42, 0.6, 1.05, lip, { skip: "top" }); }); })();

    // the show window: black posts, glass on the street and glass along the recess
    k.group(function () { k.box(a, a + 0.16, 1.05, 8.9, -0.3, -0.06, black, { skip: "top bottom left" }); k.box(b - 0.34, b, 1.05, 8.9, -0.3, 0.0, black, { skip: "top bottom", all: true }); k.box(a, b, 1.05, 1.2, -0.4, 0.05, black, { skip: "bottom" }); k.box(a, b, 8.72, 8.9, -0.3, -0.04, black, { skip: "top left right" }); k.box(b - 0.12, b, 1.05, 1.22, -dd, -0.3, black); k.box(b - 0.12, b, hd - 2.0, hd, -dd, -0.3, black); k.box(b - 0.12, b, 1.05, hd, -dd, -dd + 0.16, black, { all: true, skip: "top bottom" }); });
    glass([a + 0.16, 1.2, -0.14], [b - 0.34, 1.2, -0.14], [b - 0.34, 8.72, -0.14], [a + 0.16, 8.72, -0.14], 0); glass([b - 0.03, 1.22, -0.3], [b - 0.03, 1.22, -dd + 0.16], [b - 0.03, 8.9, -dd + 0.16], [b - 0.03, 8.9, -0.3], 1); A.flat(3.15, 5.35, 6.15, 7.35, -0.11, [420, 0, 80, 46], { cut: true, power: 0.3, c: "#c9c5ba" });

    // the back of the recess: window, door, window, and a row of glass over all three
    var z = -dd, d0 = 10.42, d1 = 14.0;
    k.group(function () {
      [[b, b + 0.12], [10.2, d0], [d1, d1 + 0.34], [c - 0.12, c]].forEach(function (p) { k.box(p[0], p[1], fy, hd, z - 0.2, z + 0.06, black, { skip: "top bottom" }); }); k.box(b, c, 7.43, 7.88, z - 0.2, z + 0.09, black, { skip: "left right" }); k.box(b, c, hd - 0.34, hd, z - 0.2, z + 0.07, black, { skip: "left right top" }); k.box(b, d0, fy, 2.6, z - 0.2, z + 0.02, black, { skip: "left right bottom" }); k.box(d1, c, fy, 2.6, z - 0.2, z + 0.02, black, { skip: "left right bottom" });
      var e = d0 + 0.02, f = d1 - 0.02, y = z - 0.06; [[e, e + 0.36], [f - 0.36, f]].forEach(function (p) { k.box(p[0], p[1], fy + 0.05, 7.4, y - 0.12, y + 0.08, black, { skip: "top bottom" }); }); [[fy + 0.05, fy + 0.5], [7.05, 7.4]].forEach(function (p) { k.box(e + 0.36, f - 0.36, p[0], p[1], y - 0.12, y + 0.07, black, { skip: "left right" }); });
      k.rod([e + 0.4, 4.15, y + 0.12], [f - 0.4, 4.15, y + 0.12], 0.035, PIPE, { n: 4 }); k.box(f - 0.30, f - 0.18, 3.45, 4.35, y + 0.08, y + 0.2, PIPE);
    });
    glass([b + 0.12, 2.6, z - 0.08], [10.2, 2.6, z - 0.08], [10.2, 7.43, z - 0.08], [b + 0.12, 7.43, z - 0.08], 0); glass([d1 + 0.34, 2.6, z - 0.08], [c - 0.12, 2.6, z - 0.08], [c - 0.12, 7.43, z - 0.08], [d1 + 0.34, 7.43, z - 0.08], 1); glass([d0 + 0.38, fy + 0.5, z - 0.12], [d1 - 0.38, fy + 0.5, z - 0.12], [d1 - 0.38, 7.05, z - 0.12], [d0 + 0.38, 7.05, z - 0.12], 1); glass([b + 0.12, 7.88, z - 0.08], [d1, 7.88, z - 0.08], [d1, hd - 0.34, z - 0.08], [b + 0.12, hd - 0.34, z - 0.08], 0); glass([d1 + 0.34, 7.88, z - 0.08], [c - 0.12, 7.88, z - 0.08], [c - 0.12, hd - 0.34, z - 0.08], [d1 + 0.34, hd - 0.34, z - 0.08], 1);
    A.flat(11.5, 12.9, 3.05, 3.86, z - 0.09, [420, 0, 80, 46], { cut: true, power: 0.25, c: "#c9c5ba" }); A.flat(11.55, 12.85, 1.95, 2.72, z - 0.09, [421, 51, 62, 33], { cut: true, power: 0.25, c: "#b9b5aa" }); A.flat(14.02, 14.32, 6.3, 6.75, z + 0.075, [482, 54, 16, 24], { cut: true, power: 0.15, c: "#c9c5ba" });

    // two charcoal planters with clipped blue-green shrubs; the fire pipe
    [[b + 0.1, 10.25], [d1 + 0.15, c - 0.1]].forEach(function (p, e) { k.fine(2.66 + e * 0.02, function () { k.box(p[0], p[1], 0.38, 2.9, z + 0.06, z + 1.2, box, { skip: "bottom" }); k.box(p[0] - 0.03, p[1] + 0.03, 2.9, 3.0, z + 0.06, z + 1.25, box, { skip: "bottom" }); }); var n = e ? 4 : 3, w = (p[1] - p[0]) / n; each(n, function (i) { k.leaves({ at: [p[0] + w * (i + 0.5), 3.42, z + 0.66], r: [w * 0.60, 0.72, 0.62], n: 84, size: 0.18, m: [M.leaf("#47695f", { kind: "small" }), M.leaf("#5f837a", { kind: "small" }), M.leaf("#35544c", { kind: "small" })], shell: 0.72 }); }); });
    k.group(function () { k.rod([7.55, 0.05, -0.25], [7.55, 2.35, -0.25], 0.16, black, { n: 7 }); k.lathe([[0.17, 2.3], [0.30, 2.36], [0.32, 2.62], [0.20, 2.70], [0, 2.72]], 7.55, -0.25, PIPE, { n: 9 }); [-0.2, 0.2].forEach(function (e) { k.rod([7.55 + e, 2.5, -0.12], [7.55 + e * 1.4, 2.46, 0.14], 0.1, PIPE, { n: 6 }); }); });

    // the round sign, lit from inside: a dark drum, a white face
    k.fine(2.69, function () { var p = [], i; for (i = 0; i < 28; i++) p.push([12.3 + 1.56 * Math.cos(i / 28 * 6.2832), 12.5 + 1.56 * Math.sin(i / 28 * 6.2832)]); k.extrude(p, "o", 0.02, 0.36, M.paint("#2b2e30", { rough: 0.5 }), { caps: "front" }); }); disc(A, 12.3, 12.5, 1.46, 0.375, [304, 0, 108, 108], { power: 0.55, c: "#d9d9d4" });
    // the second round sign hangs out over the walk at the right end, the same plain letters on both faces
    (function () { var cy = 9.0, co = 1.23, R = 0.95, x0 = 19.09, x1 = 19.21, p = [], i, iron = M.paint("#1c1d1f", { rough: 0.45 }); for (i = 0; i < 28; i++) { var g = -i / 28 * 6.2832; p.push([co + Math.cos(g) * R, cy + Math.sin(g) * R]); } k.extrude(p, "u", x0, x1, iron, { capm: iron }); k.box(19.11, 19.19, cy + 0.93, cy + 1.01, 0, co + 0.1, iron, { all: true }); k.box(19.0, 19.3, cy + 0.7, cy + 1.25, 0, 0.06, iron);
      [[x0, -1], [x1, 1]].forEach(function (s) { k.sign({ cut: true, u: 0, y: 0, w: 2 * R, h: 2 * R, res: 40, power: 0.2, halo: 0, color: "#d9d9d4", plane: function (x, y) { return [s[0] + s[1] * 0.012, cy - R + y, s[1] < 0 ? co - R + x : co + R - x]; }, draw: function (c, w, h, F) { c.fillStyle = "#eceae6"; c.beginPath(); c.arc(w / 2, h / 2, w * 0.485, 0, 7); c.fill(); c.fillStyle = "#1d1d1f"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "500 " + h * 0.2 + "px " + F.plain; c.fillText("The", w / 2, h * 0.27); c.font = "800 " + h * 0.36 + "px " + F.plain; c.fillText("SHOP", w / 2, h * 0.56, w * 0.8); } }); });
    })();

    // ---- inside: a long warm room full of small things
    var back = -21, wall = M.paint("#a3937b", { rough: 0.9, grime: 0.2 }), ceil = M.paint("#b7ac98", { rough: 0.95 }), oak = M.boards("#7d5c3e", { h: 0.42, wear: 0.5 }), pine = M.boards("#9a7a54", { h: 0.7, wear: 0.4 }), rust = M.paint("#a9694a", { rough: 0.85 });
    k.face([0.4, fy, -dd], [19.6, fy, -dd], [19.6, fy, back], [0.4, fy, back], oak, { cell: 3 }); k.face([0.4, 10.6, back], [19.6, 10.6, back], [19.6, 10.6, -dd], [0.4, 10.6, -dd], ceil, { cell: 3 }); k.face([0.4, 9.2, -dd], [b, 9.2, -dd], [b, 9.2, -0.3], [0.4, 9.2, -0.3], ceil, { cell: 3 }); k.face([0.4, fy, 0], [0.4, fy, back], [0.4, 10.6, back], [0.4, 10.6, 0], wall, { cell: 3 }); k.face([19.6, fy, back], [19.6, fy, -dd], [19.6, 10.6, -dd], [19.6, 10.6, back], wall, { cell: 3 });
    A.flat(0.4, 19.6, fy, 10.6, back + 0.02, [0, 0, 300, 160], { power: 0.40, c: "#8f7d64", cell: 5 }); A.lay([19.58, fy, back], [19.58, fy, -5], [19.58, 8.2, -5], [19.58, 8.2, back], [0, 164, 200, 84], { power: 0.12, c: "#7d6a50", cell: 4 }); A.lay([0.42, fy, -5], [0.42, fy, back], [0.42, 8.2, back], [0.42, 8.2, -5], [0, 164, 200, 84], { power: 0.12, c: "#7d6a50", cell: 4 });
    k.face([a - 0.1, 1.05, -0.3], [b - 0.1, 1.05, -0.3], [b - 0.1, 1.05, -dd], [a - 0.1, 1.05, -dd], pine, { cell: 2.4 }); k.face([a, 1.05, -0.3], [a, 1.05, -dd], [a, 9.2, -dd], [a, 9.2, -0.3], wall, { cell: 2.4 });
    // the show window: white boards hung behind, a wire lantern, a globe on a crate, a case, a fig tree
    A.flat(3.1, 5.35, 2.0, 8.4, -3.3, [210, 176, 90, 115], { c: "#a3a39c", cell: 2.4 }); k.box(3.1, 5.35, 2.0, 8.4, -3.5, -3.32, M.paint("#a9a9a2"), { skip: "front", all: true });
    k.group(function () { k.box(3.7, 5.6, 1.05, 1.85, -1.7, -0.7, pine); k.box(3.95, 4.95, 1.85, 2.05, -1.55, -0.85, M.paint("#3f5a50")); k.box(4.0, 4.9, 2.05, 2.22, -1.5, -0.9, M.paint("#6d7c63")); k.lathe([[0.26, 2.22], [0.06, 2.34], [0.05, 2.5]], 4.45, -1.2, M.bronze("#7a5a34"), { n: 7 }); k.box(2.3, 3.4, 2.9, 3.4, -2.5, -1.6, M.paint("#8a5d36", { rough: 0.6 })); k.box(2.55, 2.62, 2.88, 3.42, -2.52, -1.57, M.paint("#4d3220")); k.box(3.08, 3.15, 2.88, 3.42, -2.52, -1.57, M.paint("#4d3220")); [[2.35, -2.45], [3.3, -2.45], [2.35, -1.65], [3.3, -1.65]].forEach(function (p) { k.rod([p[0], 1.05, p[1]], [p[0], 2.9, p[1]], 0.05, IRON, { n: 4 }); }); k.lathe([[0.18, 1.05], [0.30, 1.35], [0.27, 1.75], [0.15, 1.98], [0.19, 2.08]], 3.32, -1.0, rust, { n: 9 }); k.lathe([[0.24, 3.4], [0.36, 3.62], [0.36, 3.66]], 2.8, -2.0, M.paint("#c0a040"), { n: 8 }); k.lathe([[0.22, 1.05], [0.26, 1.7], [0.2, 2.0], [0.24, 2.1]], 5.75, -1.5, M.paint("#aab8bd", { rough: 0.4 }), { n: 8 }); });
    (function () { var n = 10, h = 6, R = 0.56, C = [4.45, 3.02, -1.2], i, j; function P(i, j) { var f = (j / h - 0.5) * Math.PI, g = i / n * 6.2832; return [C[0] + R * Math.cos(f) * Math.sin(g), C[1] + R * Math.sin(f), C[2] + R * Math.cos(f) * Math.cos(g)]; } k.group(function () { for (i = 0; i < n; i++) for (j = 0; j < h; j++) A.lay(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [304 + i * 10, 176 + (h - 1 - j) * 8.33, 10, 8.33], { c: "#a09a7c", inset: 0.05 }); }); })();
    k.leaves({ at: [5.35, 4.55, -1.5], r: [0.75, 0.95, 0.6], n: 20, size: 0.40, m: [M.leaf("#3f6130", { kind: "broad" }), M.leaf("#5b7c40", { kind: "broad" })], shell: 0.5 }); k.group(function () { k.rod([5.6, 2.0, -1.5], [5.4, 4.6, -1.5], 0.05, M.paint("#5b4a38"), { n: 5 }); k.rod([5.5, 3.2, -1.5], [5.1, 4.1, -1.4], 0.035, M.paint("#5b4a38"), { n: 4 }); }); k.leaves({ at: [3.32, 3.0, -1.0], r: [0.34, 0.85, 0.3], n: 22, size: 0.16, m: [M.leaf("#8d7a4c", { kind: "small" })], shell: 0.4 });
    k.group(function () { var C = [3.3, 7.9, -1.25], r1 = 0.52, m = IRON, i; k.rod([3.3, 9.2, -1.25], [3.3, 8.5, -1.25], 0.03, m, { n: 4 }); for (i = 0; i < 5; i++) { var g = i / 5 * 6.2832, h = (i + 1) / 5 * 6.2832, p = [C[0] + r1 * Math.sin(g), C[1] + 0.05, C[2] + r1 * Math.cos(g)], q = [C[0] + r1 * Math.sin(h), C[1] + 0.05, C[2] + r1 * Math.cos(h)]; k.rod(p, q, 0.028, m, { n: 3 }); k.rod(p, [C[0], C[1] + 0.62, C[2]], 0.028, m, { n: 3 }); k.rod(p, [C[0], C[1] - 0.55, C[2]], 0.028, m, { n: 3 }); } }); (function () { var m = M.light("#ffcf8a", 5); m.emit = null; k.ball([3.3, 7.95, -1.25], 0.13, m, { n: 7 }); k.light(3.3, 7.9, -1.25, "#ffc987", 0.085); k.halo(3.3, 7.95, -1.0, 1.1, "#ffc37a", 0.22); })();
    // what hangs and stands behind the two inner windows
    A.flat(6.9, 8.1, 4.2, 7.3, z - 0.75, [424, 126, 40, 88], { cut: true, c: "#a9926a" }); A.flat(9.2, 9.95, 3.7, 4.7, z - 0.12, [304, 112, 40, 52], { power: 0.05, c: "#b0705a" }); k.leaves({ at: [9.35, 5.9, z - 0.8], r: [0.28, 1.2, 0.2], n: 26, size: 0.17, m: [M.leaf("#d6d4c8", { kind: "small" })], shell: 0.3 }); k.ball([6.95, 3.75, z - 0.9], 0.46, M.paint("#7f9a7e", { rough: 0.4 }), { n: 9 });
    k.group(function () { k.box(6.7, 10.2, fy, 2.7, z - 1.7, z - 0.3, pine); k.box(14.4, 19.0, fy, 2.9, z - 2.0, z - 0.3, pine); k.box(15.9, 18.8, 4.6, 4.68, z - 1.6, z - 0.7, pine); [[16.0, 0.5, "#7a4a35"], [16.6, 0.7, "#d7cdb8"], [17.3, 0.42, "#5d6a62"], [17.9, 0.62, "#c49a56"], [18.4, 0.5, "#3f474c"]].forEach(function (q) { k.box(q[0], q[0] + 0.42, 4.68, 4.68 + q[1], z - 1.4, z - 0.95, M.paint(q[2])); k.box(q[0] - 0.1, q[0] + 0.36, 2.9, 2.9 + q[1] * 1.3, z - 1.2, z - 0.7, M.paint(q[2])); }); k.lathe([[0.22, 2.9], [0.1, 3.3], [0.06, 4.1]], 15.1, z - 0.9, M.bronze("#6a5236"), { n: 7 }); });
    k.lathe([[0.50, 4.05], [0.36, 4.85]], 15.1, z - 0.9, (function () { var m = M.light("#e9c48c", 1.1); m.emit = null; return m; })(), { n: 9 }); k.light(15.1, 4.3, z - 0.9, "#ffcf92", 0.08); k.leaves({ at: [18.0, 6.0, z - 1.1], r: [0.8, 0.85, 0.5], n: 34, size: 0.24, m: [M.leaf("#6a5a72", { kind: "small" }), M.leaf("#8a7f92", { kind: "small" }), M.leaf("#4d5a3f", { kind: "small" })], shell: 0.5 });
    // tables of wares down the room
    k.group(function () { [[2.2, 8.4, -10.2], [11.6, 17.6, -11.4], [4.2, 9.6, -15.6], [12.4, 17.2, -16.6]].forEach(function (p, e) { k.box(p[0], p[1], 2.9, 3.05, p[2] - 1.3, p[2] + 1.3, pine, { all: true }); [[p[0] + 0.1, p[2] - 1.2], [p[1] - 0.25, p[2] - 1.2], [p[0] + 0.1, p[2] + 1.05], [p[1] - 0.25, p[2] + 1.05]].forEach(function (q) { k.box(q[0], q[0] + 0.15, fy, 2.9, q[1], q[1] + 0.15, black, { skip: "top bottom" }); }); each(9, function (i) { var u = p[0] + 0.3 + i * (p[1] - p[0] - 0.9) / 8, h = 0.25 + (i * 5 + e * 3) % 7 * 0.11, o = p[2] - 0.8 + (i * 3 + e) % 4 * 0.42; k.box(u, u + 0.46, 3.05, 3.05 + h, o, o + 0.4, M.paint(WARES[(i * 5 + e * 7) % 12])); }); }); });
    k.group(function () { [[5.2, -8.4], [14.2, -8.4], [6.8, -14], [14.8, -14]].forEach(function (p) { k.rod([p[0], 10.6, p[1]], [p[0], 8.9, p[1]], 0.03, IRON, { n: 3 }); k.lathe([[0.62, 8.3], [0.50, 8.62], [0.12, 8.9]], p[0], p[1], M.metal("#5a4a38", { rough: 0.5 }), { n: 9 }); }); });
    [[5.2, -8.4, 0.32], [14.2, -8.4, 0.32], [6.8, -14, 0.28], [14.8, -14, 0.28], [12.2, -5.6, 0.12]].forEach(function (p) { k.light(p[0], 8.2, p[1], "#ffcf98", p[2], { r: 0.3 }); });

    // ---- the closed sides, the roof, the back
    k.face([0, 0, -D], [0, 0, 0], [0, H - 0.14, 0], [0, H - 0.14, -D], old, { cell: 9 }); k.face([W, 0, 0], [W, 0, -D], [W, H - 0.14, -D], [W, H - 0.14, 0], old, { cell: 9 }); k.face([0, 29.2, -0.9], [W, 29.2, -0.9], [W, 27.8, -D], [0, 27.8, -D], tar, { cell: 7 }); [0, W - 0.7].forEach(function (u, e) { k.box(u, u + 0.7, H - 0.14, H, -D, -0.9, M.paint("#8d8a82", { rough: 0.8, grime: 0.7 }), { cell: 9 }); if (e) k.face([u, 27.6, -D], [u, 27.6, -0.9], [u, H - 0.14, -0.9], [u, H - 0.14, -D], old, { cell: 9 }); else k.face([0.7, 27.6, -0.9], [0.7, 27.6, -D], [0.7, H - 0.14, -D], [0.7, H - 0.14, -0.9], old, { cell: 9 }); }); k.face([W - 0.7, 29, -0.9], [0.7, 29, -0.9], [0.7, H, -0.9], [W - 0.7, H, -0.9], old, { cell: 9 });
    k.side("back", function () { k.wall({ u: [0, W], y: [0, H - 0.14], m: old, cell: 9, windows: [{ u: 3.5, y: 17, w: 3, h: 5, frame: trim, blind: 3, lit: 0.05 }, { u: 12.5, y: 17, w: 3, h: 5, frame: trim, blind: 2, lit: 0.25 }] }); }); k.face([0.5, 0, back - 0.3], [W - 0.5, 0, back - 0.3], [W - 0.5, 27, back - 0.3], [0.5, 27, back - 0.3], M.paint("#0a0a0b"), { cell: 60 });
    k.vent(7, -26, 28.9, 1.3); k.group(function () { k.box(12, 15.5, 28.3, 30.6, -46, -42, M.metal("#8d9092", { rough: 0.6 }), { all: true }); k.rod([5, 28, -52], [5, 31, -52], 0.2, IRON, { n: 6 }); });
    k.spot("person", 9.2, 2.6, { turn: 65, pose: "talk" }); k.spot("person", 10.9, 3.4, { turn: -115, pose: "talk" });
  });

  // ---------------------------------------------------------------------------------------------------------------------------------------------
  // The old bank row: three buildings behind one stone ground floor, one ledge and one frieze. What they share:
  // a moulding along a path of walls, mitered at the corners. path [[u, o], ..] from left to right as you look at it; prof [[out, y], ..] from the bottom up
  function corners(path) { var n = path.length, N = [], A = [], i; for (i = 0; i < n - 1; i++) { var du = path[i + 1][0] - path[i][0], dz = path[i + 1][1] - path[i][1], l = Math.hypot(du, dz); N.push([-dz / l, du / l]); } for (i = 0; i < n; i++) { var a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], d = 1 + a[0] * b[0] + a[1] * b[1]; A.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d]); } return function (i, out) { return [path[i][0] + A[i][0] * out, path[i][1] + A[i][1] * out]; }; }
  function mould(k, path, prof, m, q) {
    q = q || {}; var n = path.length, C = corners(path), i, j; function at(i, j) { var c = C(i, prof[j][0]); return [c[0], prof[j][1], c[1]]; }
    for (j = 0; j < prof.length - 1; j++) k.fine((q.cell || 4.6) + j % 6 * 0.02, function () { for (i = 0; i < n - 1; i++) k.face(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), m); });
    if (q.ends !== false) [0, n - 1].forEach(function (e) { if (q.ends === "left" && e || q.ends === "right" && !e) return; for (j = 0; j < prof.length - 1; j++) { if (Math.abs(prof[j][1] - prof[j + 1][1]) < 1e-4) continue; var r = [path[e][0], prof[j][1], path[e][1]], s = [path[e][0], prof[j + 1][1], path[e][1]]; if (e) k.face(at(e, j), r, s, at(e, j + 1), m); else k.face(r, at(e, j), at(e, j + 1), s, m); } });
  }
  // One course of smooth stone, blocks of its own length with thin pale upright joints: row: which row of stones it takes its tints from, at: where its first joint falls
  function course(k, a, b, y0, y1, z, m, row, at, s) { s = s || 1; k.face([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z], m, { uv: [[(a + at) * s, row * 1.27 + 0.05], [(b + at) * s, row * 1.27 + 0.05], [(b + at) * s, row * 1.27 + 1.22], [(a + at) * s, row * 1.27 + 1.22]] }); }
  // Courses with a dark groove between them, cut round the openings. rows [[y0, y1], ..]; ms: stone in a few tints
  function ashlar(k, u0, u1, rows, holes, ms, q) {
    q = q || {}; var g = (q.gap === undefined ? 0.09 : q.gap) / 2, o = q.o || 0;
    rows.forEach(function (r, j) {
      var a = u0, cut = [], at = 9 * k.rnd(), row = 2 + j * 3 % 7 + Math.floor(5 * k.rnd()); holes.filter(function (h) { return h.y < r[1] - 0.2 && h.y + h.h > r[0] + 0.2; }).sort(function (s, t) { return s.u - t.u; }).forEach(function (h) { if (h.u > a + 0.02) cut.push([a, h.u]); a = Math.max(a, h.u + h.w); }); if (a < u1 - 0.02) cut.push([a, u1]);
      k.fine((q.cell || 3.0) + j % 5 * 0.02, function () { cut.forEach(function (c) { course(k, c[0], c[1], r[0] + g, r[1] - g, o + (r[2] || 0) + j % 2 * 0.008, ms[(j * 2 + (q.shift || 0)) % ms.length], row, at); }); });
    });
  }
  // The stones and the metal of the whole row
  var STONE = ["#c0b5a4", "#b9b0a1", "#c3b8a6", "#b8ac9b", "#bdb3a5"].map(function (c, i) { return M.brick(c, { h: 1.27, long: 2 + i % 2, mortar: 1, vary: 0.16 }); }), JOINT = M.paint("#6a6154", { rough: 0.95, grime: 0.6 }), FRIEZE = M.brick("#c2b7a5", { h: 1.27, long: 2, mortar: 1, vary: 0.2 }), FOOTING = M.brick("#aaa093", { h: 1.27, long: 3, mortar: 0.8, vary: 0.4 }), BRONZE = M.paint("#4b463c", { rough: 0.45, grime: 0.25, metal: 0.4 }), BEAD = M.paint("#7b7463", { rough: 0.45, grime: 0.2, metal: 0.4 }), TIN = M.paint("#d3d5d0", { rough: 0.6, grime: 0.45 }), COVE = M.paint("#958d7f", { rough: 0.95, grime: 0.5 }), SEAM = M.paint("#d6cfc0", { rough: 0.95, grime: 0.1 });
  // The ledge over the ground floor, its cove, the smooth frieze and the thin fillets under it. path as in mould; y: the top of the ledge
  function belt(k, path, ends) {
    var q = { ends: ends, cell: 4.8 };
    mould(k, path, [[0, 14.95], [0.10, 14.98], [0.22, 15.16], [0.42, 15.30], [0.74, 15.38]], JOINT, q); mould(k, path, [[0.74, 15.38], [0.96, 15.40], [1.0, 15.46], [1.0, 16.02], [0.92, 16.10], [0, 16.24]], LEDGE[0], q);
    mould(k, path, [[0, 11.78], [0.05, 11.80], [0.05, 12.02], [0.10, 12.06], [0.10, 12.26], [0.16, 12.30], [0.16, 12.52], [0.24, 12.58], [0.24, 12.74], [0.02, 12.82]], STONE[2], q);
  }
  // A bronze window of the ground floor: dark glass over a bar, panes under it, upright blinds behind. cuts: where the uprights stand; back, top: patches of the sheet S for the blinds and for the dark ceiling; sheen(a, b, c, d) lays the glass
  function bay0(k, S, q) {
    var u = q.u, y = q.y, w = q.w, t = q.y + q.h, bar = q.bar, z = (q.o || 0) - (q.deep || 0.34), f = 0.2, e = 0.36, x = [u + e].concat(q.cuts || [], [u + w - e]);
    k.group(function () {
      [[u, u + f, "left"], [u + w - f, u + w, "right"]].forEach(function (p) { k.box(p[0], p[1], y, t, z - 0.1, z + 0.2, BRONZE, { skip: "top bottom " + p[2] }); }); k.box(u + f, u + w - f, t - f, t, z - 0.1, z + 0.2, BRONZE, { skip: "left right top" }); k.box(u + f, u + w - f, y, y + f, z - 0.1, z + 0.2, BRONZE, { skip: "left right bottom" });
      [[u + f, u + e, "left"], [u + w - e, u + w - f, "right"]].forEach(function (p) { k.box(p[0], p[1], y + f, t - f, z - 0.1, z + 0.09, BEAD, { skip: "top bottom " + p[2] }); }); k.box(u + e, u + w - e, t - e, t - f, z - 0.1, z + 0.09, BEAD, { skip: "left right top" }); k.box(u + e, u + w - e, y + f, y + e, z - 0.1, z + 0.09, BEAD, { skip: "left right bottom" });
      k.box(u + e, u + w - e, bar - 0.09, bar + 0.09, z - 0.1, z + 0.08, BEAD, { skip: "left right" }); (q.cuts || []).forEach(function (c) { k.box(c - 0.08, c + 0.08, y + e, bar - 0.09, z - 0.1, z + 0.06, BEAD, { skip: "top bottom" }); });
    });
    S.flat(u + 0.1, u + w - 0.1, y, bar + 0.05, z - 0.42, q.back, { c: q.c || "#6d695e", power: q.power || 0.02, cell: 4 }); S.flat(u + 0.1, u + w - 0.1, bar + 0.05, t, z - 0.6, q.top, { c: q.high ? "#3a3933" : "#1d1e1e", power: q.high || 0.05, cell: 5 });
    // closed all round behind the glass, so that no light of another room leaks in
    k.fine(9.2, function () { var d = M.paint("#1b1a17", { rough: 0.95 }), a = u + 0.1, b = u + w - 0.1, h = bar + 0.05; k.face([a, h, z - 0.42], [b, h, z - 0.42], [b, h, z - 0.6], [a, h, z - 0.6], d); k.face([a, t, z - 0.6], [b, t, z - 0.6], [b, t, z], [a, t, z], d); k.face([a, y, z], [b, y, z], [b, y, z - 0.42], [a, y, z - 0.42], d); k.face([a, y, z], [a, y, z - 0.6], [a, t, z - 0.6], [a, t, z], d); k.face([b, y, z - 0.6], [b, y, z], [b, t, z], [b, t, z - 0.6], d); });
    q.sheen([u + e, bar, z], [u + w - e, bar, z], [u + w - e, t - e, z], [u + e, t - e, z]); for (var i = 0; i < x.length - 1; i++) q.sheen([x[i], y + e, z], [x[i + 1], y + e, z], [x[i + 1], bar, z], [x[i], bar, z]);
  }
  // One straight line runs through all three buildings: a footing, one course, a sill band that stands out, seven courses beside the windows, four thin fillets, the frieze, a cove, the ledge
  var SILL = 2.95, BAR = 9.05, HEAD = 12.1, COURSES = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return [SILL + i * 1.307, SILL + (i + 1) * 1.307]; });
  // One stone in five shades, three parts in a hundred up or down
  function shades(c, grime) { return [1, 0.97, 1.025, 0.985, 1.012].map(function (t) { return M.paint("#" + [1, 3, 5].map(function (i) { return (256 + Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * t))).toString(16).slice(1); }).join(""), { rough: 0.93, grime: grime === undefined ? 0.35 : grime }); }); }
  // A flat piece of a wall that faces you, from a to b and from y0 to y1. Its corners take the light of the very spot where they stand, so stones side by side never differ by their light
  function tile(k, a, b, y0, y1, z, m) { if (b - a < 0.004 || y1 - y0 < 0.004) return; var n = [0, 0, 1], i = k.vert([a, y0, z], n, m); k.vert([b, y0, z], n, m); k.vert([b, y1, z], n, m); k.vert([a, y1, z], n, m); k.tri(i, i + 1, i + 2); k.tri(i, i + 2, i + 3); }
  // Smooth stone in courses: every block has a shade of its own, thin pale joints lie flush between them. rows [[y0, y1, [where its upright joints stand]], ..] from the bottom up; holes {u, y, w, h};
  // q: ms the shades, joint its mortar, up: width of an upright joint, level: width of a level one (or gap: the height of a real groove), o
  function stones(k, u0, u1, rows, holes, q) {
    var o = q.o || 0, e = (q.up || 0.06) / 2, v = (q.level || 0) / 2, g = (q.gap || 0) / 2, r = T.random(q.seed || 7), last = -1;
    function runs(y0, y1) { var a = u0, p = []; holes.filter(function (h) { return h.y < y1 && h.y + h.h > y0; }).sort(function (s, t) { return s.u - t.u; }).forEach(function (h) { if (h.u > a + 0.02) p.push([a, h.u]); a = Math.max(a, h.u + h.w); }); if (a < u1 - 0.02) p.push([a, u1]); return p; }
    function shade() { var i = Math.floor(r() * q.ms.length); if (i === last) i = (i + 1) % q.ms.length; last = i; return q.ms[i]; }
    k.fine(q.cell || 5.2, function () {
      rows.forEach(function (w, j) {
        var more = j < rows.length - 1, y0 = w[0] + (j ? v : 0) + g, y1 = w[1] - (more ? v : 0) - g; function cuts(p) { return w[2].filter(function (u) { return u > p[0] + 0.4 && u < p[1] - 0.4; }).concat([p[1]]); }
        runs(w[0] + 0.2, w[1] - 0.2).forEach(function (p) { var at = p[0], c = cuts(p); c.forEach(function (u, i) { if (i === c.length - 1) tile(k, at, u, y0, y1, o, shade()); else { tile(k, at, u - e, y0, y1, o, shade()); tile(k, u - e, u + e, y0, y1, o, q.joint); at = u + e; } }); });
        if (v && more) runs(w[1] - 0.01, w[1] + 0.01).forEach(function (p) { var at = p[0]; cuts(p).forEach(function (u) { tile(k, at, u, w[1] - v, w[1] + v, o, q.joint); at = u; }); });
      });
    });
  }
  // The upright face of a band or a ledge, out feet in front of a path of walls (as in mould), block by block. cuts: where the joints stand on each stretch of the path; left out, they fall 4 to 7 feet apart
  function facing(k, path, out, y0, y1, q) {
    var C = corners(path), r = T.random(q.seed || 3); path.slice(1).forEach(function (_, i) {
      var P = C(i, out), Q = C(i + 1, out), l = Math.hypot(Q[0] - P[0], Q[1] - P[1]), c = (q.cuts || [])[i], s = 2.4 + 3 * r(), skip = ((path[i][0] - P[0]) * (Q[0] - P[0]) + (path[i][1] - P[1]) * (Q[1] - P[1])) / l; if (!c) { c = []; while (s < l - 1.4) { c.push(s); s += 4.1 + 2.7 * r(); } } else c = c.map(function (u) { return u + skip; });
      k.at({ at: [P[0], 0, P[1]], turn: Math.atan2(P[1] - Q[1], Q[0] - P[0]) * 180 / Math.PI }, function () { stones(k, 0, l, [[y0, y1, c]], [], { ms: q.ms, joint: q.joint, up: q.up || 0.05, cell: q.cell || 4.9, seed: (q.seed || 3) + i }); });
    });
  }
  // The ledge over the ground floor with the hollow under it; the thin fillets under the frieze; the footing and the sill band
  function ledge(k, path, q) {
    var e = { ends: q.ends, cell: q.cell || 4.8 }; mould(k, path, [[0, 15.15], [0.10, 15.17], [0.22, 15.29], [0.42, 15.42], [0.76, 15.53], [0.97, 15.55]], COVE, e); mould(k, path, [[0.97, 15.55], [1.0, 15.60]], LEDGE[1], e);
    facing(k, path, 1.0, 15.60, 16.08, { ms: LEDGE, joint: SEAM, cuts: q.cuts, seed: q.seed || 21 }); mould(k, path, [[1.0, 16.08], [0.94, 16.14], [0, 16.24]], LEDGE[3], e);
  }
  function fillets(k, path, m, q) { mould(k, path, [[0, 12.12], [0.05, 12.137], [0.05, 12.318], [0.10, 12.352], [0.10, 12.517], [0.16, 12.55], [0.16, 12.732], [0.24, 12.782], [0.24, 12.914], [0.02, 12.98]], m, q); }
  function base(k, path, ms, q) {
    var e = { ends: q.ends, cell: q.cell || 4.8 }; mould(k, path, [[0, 2.28], [0.12, 2.29], [0.14, 2.33]], ms[1], e); facing(k, path, 0.14, 2.33, 2.88, { ms: ms, joint: q.joint, cuts: q.band, seed: q.seed || 31 }); mould(k, path, [[0.14, 2.88], [0.11, 2.92], [0, 2.95]], ms[2], e);
    facing(k, path, 0.12, q.plinth ? 0.30 : 0, 1.04, { ms: FOOT, joint: q.joint, cuts: q.low, seed: (q.seed || 31) + 5 }); mould(k, path, [[0.12, 1.04], [0.06, 1.10], [-0.07, 1.10]], FOOT[0], e); if (q.plinth) mould(k, path, [[0, 0], [0.27, 0.01], [0.27, 0.25], [0.12, 0.30]], FOOT[3], e);
  }
  // The stone of one ground floor, l feet long. holes {u, y, w, h}: a window (y above 0) gets a plain border where the grooves stop. cuts: the upright joints: under: of the course under the sill band, odd and even: of the
  // courses beside the windows, counted from the top, frieze: of the frieze
  function groundfloor(k, l, holes, cuts, ms, q) {
    var B = 0.23, wide = holes.map(function (h) { var b = h.bare ? 0.05 : h.y > 0 ? B : 0; return { u: h.u - b, y: h.y, w: h.w + 2 * b, h: h.h }; });
    k.wall({ u: [0, l], y: [0, HEAD + 0.03], o: -0.07, m: JOINT, reveal: ms[1], cell: 9, holes: holes.filter(function (h) { return !h.bare; }).map(function (h) { return { u: h.u, y: h.y, w: h.w, h: h.h, deep: h.deep || 0.3 }; }) });
    stones(k, 0, l, [[1.10, 2.28, cuts.under]].concat(COURSES.map(function (c, i) { return [c[0], c[1], i % 2 ? cuts.even : cuts.odd]; })), wide, { ms: ms, joint: q.joint, up: q.up, gap: 0.065, seed: q.seed || 11, cell: 5.21 });
    k.face([0, 12.9, -0.03], [l, 12.9, -0.03], [l, 15.3, -0.03], [0, 15.3, -0.03], ms[1], { cell: 9 }); stones(k, 0, l, [[13.0, 15.12, cuts.frieze]], [], { ms: q.frieze || ms, joint: q.joint, up: q.up, seed: (q.seed || 11) + 3, cell: 5.22 });
    k.fine(4.4, function () { holes.forEach(function (h) { if (h.bare) return; if (h.y > 0) [[h.u - B, h.u, "left"], [h.u + h.w, h.u + h.w + B, "right"]].forEach(function (p, i) { k.box(p[0], p[1], h.y, h.y + h.h, -0.2, 0, ms[i * 2], { skip: "top bottom " + p[2] }); }); k.face([h.u, h.y + h.h, -0.2], [h.u + h.w, h.y + h.h, -0.2], [h.u + h.w, h.y + h.h, 0.05], [h.u, h.y + h.h, 0.05], ms[1]); }); });
  }
  // A bronze window of the ground floor. Its frame lies right against the stone, in two steps (frame: the outer and the inner one). Dark glass over a bar, panes under it; behind them whatever hangs there.
  // cuts: where the uprights stand; back, top: patches of the sheet S for the blinds and for the dark ceiling; power, high: their light, if any; sheen(a, b, c, d) lays the glass
  function bay(k, S, q) {
    var u = q.u, y = q.y, w = q.w, t = q.y + q.h, bar = q.bar, o = q.o || 0, f = 0.19, e = 0.38, z = o - 0.26, b = 0.11, x = [u + e].concat(q.cuts || [], [u + w - e]), A = q.frame[0], B = q.frame[1];
    k.group(function () {
      [[0, f, -0.05, A], [f, e, -0.13, B]].forEach(function (s) {
        var a = s[0], c = s[1], d = o + s[2], m = s[3]; k.box(u + a, u + c, y + a, t - a, z - 0.1, d, m, { skip: "top bottom left" }); k.box(u + w - c, u + w - a, y + a, t - a, z - 0.1, d, m, { skip: "top bottom right" }); k.box(u + c, u + w - c, t - c, t - a, z - 0.1, d, m, { skip: "left right top" }); k.box(u + c, u + w - c, y + a, y + c, z - 0.1, d, m, { skip: "left right bottom" });
      });
      k.box(u + e, u + w - e, bar - b, bar + b, z - 0.1, o - 0.13, B, { skip: "left right" }); (q.cuts || []).forEach(function (c) { k.box(c - b, c + b, y + e, bar - b, z - 0.1, o - 0.14, B, { skip: "top bottom" }); });
    });
    S.flat(u + 0.1, u + w - 0.1, y, bar + 0.05, z - 0.42, q.back, { c: q.c || "#1a1917", power: q.power || 0, cell: 4 }); S.flat(u + 0.1, u + w - 0.1, bar + 0.05, t, z - 0.6, q.top, { c: "#1d1e1e", power: q.high || 0, cell: 5 });
    // closed all round behind the glass, so that no light of another room leaks in
    k.fine(9.2, function () { var d = M.paint("#1b1a17", { rough: 0.95 }), a = u + 0.1, b = u + w - 0.1, h = bar + 0.05; k.face([a, h, z - 0.42], [b, h, z - 0.42], [b, h, z - 0.6], [a, h, z - 0.6], d); k.face([a, t, z - 0.6], [b, t, z - 0.6], [b, t, z], [a, t, z], d); k.face([a, y, z], [b, y, z], [b, y, z - 0.42], [a, y, z - 0.42], d); k.face([a, y, z], [a, y, z - 0.6], [a, t, z - 0.6], [a, t, z], d); k.face([b, y, z - 0.6], [b, y, z], [b, t, z], [b, t, z - 0.6], d); });
    q.sheen([u + e, bar + b, z], [u + w - e, bar + b, z], [u + w - e, t - e, z], [u + e, t - e, z]); for (var i = 0; i < x.length - 1; i++) q.sheen([x[i], y + e, z], [x[i + 1], y + e, z], [x[i + 1], bar - b, z], [x[i], bar - b, z]);
  }
  // The second, inner step of an upstairs window frame: a flat ring from f to e feet inside the opening. z: its face
  function inner(k, u, y, w, h, f, e, z, m) { k.group(function () { k.box(u + f, u + e, y + f, y + h - f, z - 0.1, z, m, { skip: "top bottom left" }); k.box(u + w - e, u + w - f, y + f, y + h - f, z - 0.1, z, m, { skip: "top bottom right" }); k.box(u + e, u + w - e, y + h - e, y + h - f, z - 0.1, z, m, { skip: "left right top" }); k.box(u + e, u + w - e, y + f, y + e, z - 0.1, z, m, { skip: "left right bottom" }); }); }
  // Thin upright slats before a black room, painted: one every step pixels, wid wide, some of them brighter; and the gray growth on the upper edge of a ledge, its lower edge uneven
  function hairs(c, r, x, y, w, h, step, wid, rgb, dark) { c.fillStyle = dark; c.fillRect(x, y, w, h); for (var a = x + step * 0.4; a < x + w - wid; a += step) { c.fillStyle = "rgba(" + rgb + "," + (0.55 + 0.45 * r()).toFixed(2) + ")"; c.fillRect(a + (r() - 0.5) * 0.7, y, wid, h); } var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "rgba(8,8,8,.55)"); g.addColorStop(0.35, "rgba(8,8,8,.10)"); g.addColorStop(1, "rgba(8,8,8,.20)"); c.fillStyle = g; c.fillRect(x, y, w, h); }
  function growth(c, r, x, y, w, h, rgb, al) { var v = 0.4, i; for (i = 0; i < w; i++) { v = Math.max(0.12, Math.min(0.95, v + (r() - 0.5) * 0.34)); var g = c.createLinearGradient(0, y, 0, y + h * v); g.addColorStop(0, "rgba(" + rgb + "," + (al * (0.6 + 0.4 * v)).toFixed(3) + ")"); g.addColorStop(0.6, "rgba(" + rgb + "," + (al * 0.55 * (0.5 + 0.5 * r())).toFixed(3) + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = g; c.fillRect(x + i, y, 1, h * v); } }
  var LEDGE = shades("#b9b29f", 0.3), FOOT = shades("#b7ab9a", 0.55);
  // The two sashes of an upstairs window: a dim room behind them (room: a patch of the sheet S), a pale shade let down to the share shade of the height, and sheen on the glass. z: the plane of the glass
  function sashes(k, S, q) {
    var u0 = q.u + q.f, u1 = q.u + q.w - q.f, y0 = q.y + q.f, y1 = q.y + q.h - q.f, m = q.y + q.h * q.meet, R = (u1 - u0) / 2, sp = q.arch ? y1 - R : y1, us = [], i, z = q.z + 0.02, n = q.arch ? 12 : 1; for (i = 0; i <= n; i++) us.push(q.arch ? u0 + R - R * Math.cos(Math.PI * i / n) : i ? u1 : u0); function top(v) { return q.arch ? sp + Math.sqrt(Math.max(0, R * R - (v - u0 - R) * (v - u0 - R))) : y1; }
    S.shape(us, y0, y1, top, z, q.room, { c: "#24211d", power: q.power || 0.06, cell: 50 });
    if (q.shade) { var s = Math.min(sp, y1 - q.shade * q.h), pale = q.pale || M.paint("#a9a69a", { rough: 0.9, grime: 0.3 }); k.fine(9.1, function () { if (s < sp) k.face([u0, s, z + 0.01], [u1, s, z + 0.01], [u1, sp, z + 0.01], [u0, sp, z + 0.01], pale); for (i = 0; i < n && q.arch; i++) k.face([us[i], sp, z + 0.01], [us[i + 1], sp, z + 0.01], [us[i + 1], top(us[i + 1]), z + 0.01], [us[i], top(us[i]), z + 0.01], pale); }); }
    var g = q.sky, v = (m - y0) / (y1 - y0); S.flat(u0, u1, y0, m, z + 0.03, [g[0], g[1] + g[3] * (1 - v), g[2], g[3] * v], { cut: true, power: 0.3, c: "#7a828c" }); S.shape(us, m, y1, top, z + 0.03, [g[0], g[1], g[2], g[3] * (1 - v)], { cut: true, power: 0.3, c: "#7a828c", cell: 50 });
  }
  // A dim office seen from the street below: the ceiling, the far wall, a door or a cabinet. Painted into a patch of 40 by 70
  function office(c, x, y, e) {
    var g = c.createLinearGradient(0, y, 0, y + 70); [[0, "#33302a"], [0.42, "#4a453b"], [0.44, "#2c2924"], [1, "#1d1b18"]].forEach(function (s) { g.addColorStop(s[0], s[1]); }); c.fillStyle = g; c.fillRect(x, y, 40, 70); c.fillStyle = "rgba(120,118,106,.35)"; c.fillRect(x + (e ? 6 : 14), y + 8, 14, 2.4); c.fillRect(x + (e ? 12 : 19), y + 20, 10, 1.8);
    c.fillStyle = "rgba(14,12,10,.65)"; if (e) { c.fillRect(x + 22, y + 38, 11, 32); c.fillRect(x + 4, y + 52, 14, 18); } else { c.fillRect(x + 5, y + 44, 13, 26); c.fillRect(x + 23, y + 56, 14, 14); } c.fillStyle = "rgba(150,146,130,.18)"; c.fillRect(x + (e ? 5 : 25), y + (e ? 40 : 42), 9, 8);
  }
  // The evening sky in upstairs glass: three patches of 32 by 54, side by side
  function skies(c, x, y, r) { var B = brush(c), e, i; for (e = 0; e < 3; e++) { var X = x + e * 34; c.save(); c.beginPath(); c.rect(X, y, 32, 54); c.clip(); B.fade(X, y, 32, 54, [[0, "rgba(150,164,186,.40)"], [0.5, "rgba(128,140,162,.26)"], [1, "rgba(92,100,116,.10)"]]); for (i = 0; i < 6; i++) B.soft(X + 32 * r(), y + 4 + 30 * r(), 18 + 16 * r(), 3 + 5 * r(), "190,196,210", 0.10 + 0.12 * r()); c.fillStyle = "rgba(20,22,28,.35)"; c.beginPath(); c.moveTo(X, y + 54); c.lineTo(X, y + 42 + 5 * r()); c.lineTo(X + 9, y + 40 + 5 * r()); c.lineTo(X + 10, y + 46); c.lineTo(X + 21, y + 45 - 4 * r()); c.lineTo(X + 22, y + 41); c.lineTo(X + 32, y + 40 + 6 * r()); c.lineTo(X + 32, y + 54); c.fill(); c.restore(); } }
  // Upright blinds, painted: n slats, open: how much dark shows between them
  function slats(c, r, x, y, w, h, n, open, inks) {
    c.fillStyle = "#1c1b19"; c.fillRect(x, y, w, h); var s = w / n, i; for (i = 0; i < n; i++) { var a = s * (1 - open * (0.75 + 0.5 * r())); c.fillStyle = inks[Math.floor(r() * inks.length)]; c.fillRect(x + i * s, y, a, h - 1 - 1.5 * r()); c.fillStyle = "rgba(20,18,14,.35)"; c.fillRect(x + i * s + a * 0.72, y, a * 0.28, h); }
    var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "rgba(12,12,12,.62)"); g.addColorStop(0.3, "rgba(12,12,12,.12)"); g.addColorStop(1, "rgba(12,12,12,.30)"); c.fillStyle = g; c.fillRect(x, y, w, h);
  }
  // Two patches of sheen for panes of glass, 32 by 54, side by side
  function sheens(c, x, y) { [0, 1].forEach(function (e) { var X = x + e * 34, g; c.save(); c.beginPath(); c.rect(X, y, 32, 54); c.clip(); g = c.createLinearGradient(X, y, X + 32, y + 40); [[0, 0.22], [0.3, 0.05], [0.44, 0.16], [0.56, 0.03], [1, 0.08]].forEach(function (s) { g.addColorStop(s[0], "rgba(170,186,206," + s[1] * (e ? 0.8 : 1) + ")"); }); c.fillStyle = g; c.fillRect(X, y, 32, 54); c.restore(); }); }

  // ---------- the painted alley wall
  // Its clouds of color: [feet back from the front corner, height, how far they reach along and up, inks]. The clouds follow the real wall; every dab is thrown by chance
  var CLOUDS = [
    [3, 29, 7, 4, "#d79c97 #c36e6c #e8d6d0 #8f4147 #e2e2de"], [11, 29, 6, 3, "#b9505a #d58a88 #e6c9c4 #7b323b"], [7, 25, 4, 1.6, "#a9b8c5 #dfe3e4 #6d7f95 #c9a3a6"], [2, 25.5, 3, 1.5, "#c9605f #dcb0a6 #e9dfd8 #d8b765"], [6, 22, 7, 2, "#c4524e #e08c6d #d9a652 #923540 #e8c5b8"], [6, 18.6, 5, 1.5, "#4d7d77 #83a48f #cdb953 #35565a #dbe0d5"], [1.6, 18, 2, 1.7, "#b22f38 #d5596b #8d2430 #e7b4ae"],
    [7, 15.4, 8, 1.8, "#c98b91 #8e97a8 #dcc9cb #5d5865 #b05b66"], [3, 12.8, 4, 1.7, "#a7a3b4 #d8d5da #c07680 #6e6c82"], [9, 10.4, 1.8, 2.4, "#c9593f #e07f58 #a8402f #e9b394"], [4.4, 10.2, 3, 1.4, "#8c9c4d #528d82 #cdc88e #38615c #d7ddd2"], [15, 13, 3.4, 3, "#5d8c86 #a3b7a4 #c06a63 #34474f #dcd9cc"], [18, 27, 6, 3.4, "#cf7f7e #ecd2c8 #a24a55 #b7b9c6 #e6e4df"],
    [22, 20, 6, 3, "#6b8f7c #c7b45e #d9d9ca #3c5a52 #b0695f"], [27, 13, 6, 3.4, "#7d9a58 #4f8478 #d3cc96 #2f4f4a #b8574c"], [30, 26, 8, 3.6, "#c9a0a4 #9d8fae #e4d9da #7a5868 #d9c2a4"], [36, 18, 6, 3.4, "#b9545a #d99a8c #5a6f86 #e3dcd6 #7f2f3c"], [40, 10, 7, 3.4, "#567f5d #8aa273 #c9c79c #33493c #a86a56"], [47, 28.5, 7, 3, "#e5c6ab #e3aa9f #f1dfd2 #c0636a #b9a5bb"], [50, 13.5, 6, 3, "#3f8a8d #67aba1 #2d606b #a0cabb #dbe4dc"],
    [50, 5.5, 6, 2.8, "#8e5446 #aa725c #613c36 #c8a48f #6d7464"], [58, 26.5, 5, 2.4, "#9b87a9 #baa4b6 #dacfd8 #6b5b79"], [62, 13.4, 6, 2, "#7b77a1 #565c87 #b3b2c8 #8fa79c"], [62, 6.5, 7, 3.6, "#7e8575 #5c6457 #aaad9a #363b32 #8f6f60"], [77, 20.5, 5, 4, "#8d9ab8 #abb6ca #6f7ca0 #dadde2"], [77, 9, 6, 5, "#7f8778 #a5ac9c #4e564c #6d7a8c #c2c3b4"], [80, 28.5, 5, 2, "#c4565a #e0a294 #a3404a #ead1c6"], [68, 29, 6, 2, "#c8605f #dfa79f #a98fae #efdccf"]];
  // Throws the dabs on a canvas of its own, w by h pixels, for a wall len feet long and H feet high; the picture runs from the back (left) to the front corner (right), as you see it from the alley.
  // red(s): how deep the plain red edge under the roof is, foot(s): where the black foot begins, s feet back from the front
  function thrown(w, h, len, H, red, foot, seed) {
    var o = document.createElement("canvas"), c, D, P, r = T.random(seed), p = w / len, i, j, e, a, b, C = CLOUDS.map(function (q) { return q.slice(0, 4).concat([q[4].split(" ").map(function (x) { return [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)]; })]); }); o.width = w; o.height = h; c = o.getContext("2d"); D = c.createImageData(w, h); P = D.data;
    function pick(s, y) { var W = [], t = 0, e, v; for (e = 0; e < C.length; e++) { var a = (s - C[e][0]) / C[e][2], b = (y - C[e][1]) / C[e][3]; v = Math.exp(-(a * a + b * b) * 1.1) + 0.0012; W.push(v); t += v; } v = r() * t; for (e = 0; e < C.length - 1; e++) { v -= W[e]; if (v < 0) break; } return C[e][4]; }
    function put(z, ink, k, t) { for (var n = 0; n < 3; n++) P[z + n] += (Math.min(248, ink[n] * k) - P[z + n]) * t; }
    // the ground: a coarse patchwork of the middle tone of each cloud, plain red at the top, black at the foot
    var g = 0.8, nx = Math.ceil(len / g) + 1, G = []; for (j = 0; j < Math.ceil(H / g) + 1; j++) for (i = 0; i < nx; i++) { var q = pick(i * g, j * g), m = [0, 0, 0]; q.forEach(function (v) { for (e = 0; e < 3; e++) m[e] += v[e] / q.length * 0.62; }); G.push(m); }
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) { var y = H - (j + 0.5) / p, s = len - (i + 0.5) / p, n = 0.82 + 0.36 * r(), f = y > H - red(s) - 0.5 * r() ? [172, 70, 76] : y < foot(s) - 0.7 * r() ? [25, 26, 31] : G[Math.floor(y / g + r()) * nx + Math.floor(s / g + r())]; e = (j * w + i) * 4; for (a = 0; a < 3; a++) P[e + a] = f[a] * n; P[e + 3] = 255; }
    // [how far apart, half length, half width, brightness, how many of them are there]
    [[0.50, 0.31, 0.17, 0.86, 0.85], [0.46, 0.27, 0.14, 1.04, 0.9], [0.52, 0.16, 0.12, 0, 0.62], [0.50, 0.23, 0.12, 1.2, 0.85], [0.95, 0.15, 0.11, 0, 0.5]].forEach(function (L, layer) {
      var g = L[0], nx = Math.ceil(len / g) + 2, N = nx * (Math.ceil(H / g) + 2), q; for (q = 0; q < N; q++) {
        var id = q * 7919 % N, s = (id % nx - 1 + r()) * g, y = (Math.floor(id / nx) - 1 + r()) * g, top = H - red(s), low = y < foot(s), x = r(); if (x > L[4] || y > top + 0.5 || y > top - 1.2 && x > 0.45 || low && x > (L[3] > 1 ? 0.30 : 0.14)) continue;
        var set = pick(s, y), ink = L[3] ? r() < (L[3] > 1 ? 0.24 : 0.08) ? [222, 219, 216] : set[Math.floor(r() * set.length)] : [30, 23, 29], al = (r() - 0.5) * 1.6 + Math.PI / 2, ca = Math.cos(al), sa = Math.sin(al), A = L[1] * (0.7 + 0.7 * r()), B = L[2] * (0.8 + 0.5 * r()), k = (L[3] || 1) * (0.85 + 0.3 * r()) * (low ? 0.8 : 1), cx = (len - s) * p, cy = (H - y) * p, R = A * p + 1;
        for (b = Math.max(0, Math.floor(cy - R)); b <= Math.min(h - 1, cy + R); b++) for (a = Math.max(0, Math.floor(cx - R)); a <= Math.min(w - 1, cx + R); a++) { var dx = (a + 0.5 - cx) / p, dy = (b + 0.5 - cy) / p, t = Math.max(0, Math.min(1, (1.25 - Math.hypot((dx * ca + dy * sa) / A, (dy * ca - dx * sa) / B)) * B * p)); if (t > 0) put((b * w + a) * 4, ink, k, t); }
      }
    });
    c.putImageData(D, 0, 0);
    // the black foot: hooks and long swings of thin paint, one over the other
    c.lineCap = "round"; [["rgba(84,112,146,.85)", 0.16], ["rgba(150,92,118,.7)", 0.13], ["rgba(112,170,178,.8)", 0.13], ["rgba(12,12,16,.9)", 0.20], ["rgba(206,216,222,.85)", 0.12], ["rgba(120,186,190,.8)", 0.09], ["rgba(240,242,240,.9)", 0.10]].forEach(function (q) {
      c.strokeStyle = q[0]; c.lineWidth = Math.max(0.9, q[1] * p); c.beginPath(); for (i = 0; i < len * 2.1; i++) { var s = len * r(), y = Math.pow(r(), 0.75) * (foot(s) - 0.2), x = (len - s) * p, v = (H - y) * p, z = (0.35 + 0.75 * r() * r()) * p, g = r() * 6.28, d = r() < 0.5 ? -1 : 1, l = 1.2 + 1.9 * r(); c.moveTo(x, v); c.quadraticCurveTo(x + z * Math.cos(g), v + z * Math.sin(g) * 1.3, x + z * l * Math.cos(g + d * 0.9), v + z * l * Math.sin(g + d * 0.9)); if (r() < 0.12) { c.moveTo(x + z * 0.5, v); c.ellipse(x, v, z * 0.5, z * 0.4, 0, 0, 4.6); } } c.stroke();
    });
    return o;
  }

  // 30 South Dubuque: the north end of the row, at the alley. Cream-pink painted brick with six round-arched windows and a white metal cornice on seven scrolled brackets, over the
  // smooth stone ground floor of the bank. Its left wall is covered from the ground to the red edge under the roof with thousands of dabs of paint.
  T.model("bank-row-north", { w: 50, h: 33, d: 83, cell: 2.8 }, function (k) {
    k.plot = [-22, 60, -84, 64];
    var W = 50, D = 83, H = 33, HL = 33.1, pink = M.brick("#d9cabf", { vary: 0.08, mortar: 1 }), sill = M.paint("#c3b8a4", { rough: 0.9, grime: 0.6 }), old = M.brick("#8d7263", { vary: 0.5 }), tar = ["#6d6a64", "#75726b", "#67655f"].map(function (c) { return M.paint(c, { rough: 0.95, grime: 0.8 }); }), cope = M.metal("#a9aba8", { rough: 0.5 }), door = M.paint("#3b3731", { rough: 0.45, metal: 0.4, grime: 0.2 });
    function red(s) { return 0.7 + 0.3 * Math.sin(s * 0.62) + s * 0.030 + (s > 58 ? (s - 58) * 0.17 : 0) + 0.25 * Math.sin(s * 1.9 + 2); } function foot(s) { return 8.4 + 0.9 * Math.sin(s * 0.55 + 1) + 0.5 * Math.sin(s * 1.7) - (s > 12 ? (s - 12) * 0.11 : 0); }
    var P = sheet(k, 612, 244, function (c) { c.drawImage(thrown(612, 244, D, HL, red, foot, 71), 0, 0); c.fillStyle = "#7d5a4b"; c.fillRect(609.5, 0, 3, 244); });
    var S = sheet(k, 384, 132, function (c, FACE) {
      office(c, 302, 0, 0); office(c, 343, 0, 1); skies(c, 282, 76, T.random(8));
      var r = T.random(33), B = brush(c), i; slats(c, r, 0, 0, 100, 52, 21, 0.42, ["#8d897c", "#98958a", "#827e71"]); slats(c, r, 102, 0, 100, 52, 23, 0.06, ["#74756a", "#7b7c70", "#6d6e63"]); c.strokeStyle = "rgba(24,24,20,.7)"; c.lineWidth = 1.2; c.beginPath(); [[112, 20, 118, 50], [131, 4, 129, 40], [160, 10, 166, 52]].forEach(function (q) { c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); }); c.stroke();
      B.fade(0, 54, 100, 26, [[0, "#121314"], [1, "#202121"]]); c.fillStyle = "rgba(150,156,156,.35)"; c.fillRect(40, 62, 14, 3); c.fillRect(74, 59, 9, 2); B.fade(102, 54, 34, 26, [[0, "#121314"], [1, "#1d1e1e"]]);
      sheens(c, 204, 0);
      // rain marks for the frieze, the weathered face of the ledge, the ghost of a plaque
      for (i = 0; i < 46; i++) { var x = 200 * r(), w = 2 + 9 * r(), h = 5 + 19 * r() * r(), g = c.createLinearGradient(0, 82, 0, 82 + h); g.addColorStop(0, "rgba(104,88,70," + (0.18 + 0.32 * r()) + ")"); g.addColorStop(1, "rgba(104,88,70,0)"); c.fillStyle = g; c.fillRect(x, 82, Math.min(w, 200 - x), h); }
      B.fade(0, 108, 256, 9, [[0, "#b3b0a0"], [0.6, "#9a9989"], [1, "#7c7b6d"]]); for (i = 0; i < 70; i++) { c.fillStyle = r() < 0.35 ? "rgba(206,200,182,.30)" : "rgba(86,88,76,.20)"; c.fillRect(256 * r(), 108 + 7 * r(), 5 + 26 * r(), 0.8 + 1.6 * r()); }
      c.strokeStyle = "rgba(128,112,92,.30)"; c.lineWidth = 1; c.setLineDash([7, 3, 12, 5]); c.strokeRect(206, 62, 40, 36); c.setLineDash([3, 4, 6, 2]); c.strokeStyle = "rgba(128,112,92,.22)"; c.strokeRect(211, 66, 30, 12); c.strokeRect(209, 83, 33, 11); c.setLineDash([]); B.soft(226, 80, 20, 18, "150,134,112", 0.16);
      // the number, three cards on the glass, the far wall of the hall
      c.fillStyle = "#e8e6df"; c.font = "700 24px " + FACE.plain; c.fillText("30", 264, 72, 30); [[0, 119, 24, 9], [27, 119, 16, 11], [46, 121, 18, 3], [66, 121, 18, 3]].forEach(function (q) { c.fillStyle = "#d3d2cb"; c.fillRect(q[0], q[1], q[2], q[3]); if (q[3] > 5) { c.fillStyle = "#74777a"; c.fillRect(q[0] + 2, q[1] + 2, q[2] - 6, 1.2); c.fillRect(q[0] + 2, q[1] + 5, q[2] - 9, 1.2); } });
    });
    var n = 0; function sheen(a, b, c, d) { S.lay(a, b, c, d, [204 + n++ % 2 * 34, 0, 32, 54], { cut: true, power: 0.3, c: "#7a828c", inset: 1 }); }

    // ---- upstairs: painted brick, six round-arched sashes, the scars of what once hung here
    var us = [4.45, 12.1, 19.65, 27.9, 36.1, 44.2], ww = 3.3;
    k.wall({ u: [0, W], y: [16.0, 28], m: pink, reveal: pink, holes: us.map(function (u) { return { u: u, y: 17.05, w: ww, h: 8.05, arch: true, deep: 0.2 }; }) });
    us.forEach(function (u, i) { k.window({ u: u, y: 17.05, w: ww, h: 8.05, arch: true, kind: "sash", frame: BRONZE, fw: 0.27, meet: 0.585, deep: 0.2, sill: false, blind: 0, lit: 0.01, hue: 0.4 }, 0); sashes(k, S, { u: u, y: 17.05, w: ww, h: 8.05, arch: true, f: 0.27, meet: 0.585, z: -0.3, room: [302 + i % 2 * 41, 0, 40, 70], sky: [282 + [0, 2, 1, 0, 1, 2][i] * 34, 76, 32, 54], shade: [0, 0, 0, 0, 0.16, 0][i], power: [0.07, 0.05, 0.05, 0.09, 0.06, 0.05][i] }); k.box(u - 0.2, u + ww + 0.2, 16.66, 17.05, -0.2, 0.2, sill); var m = u + ww / 2; k.extrude([[m - 0.225, 25.12], [m + 0.225, 25.12], [m + 0.345, 25.95], [m - 0.345, 25.95]], "o", 0, 0.06, M.paint("#e6e6dc", { rough: 0.8, grime: 0.2 }), { caps: "front" }); });
    k.group(function () { [[2.6, 1.26, 23.7], [8.5, 1.36, 22.5], [1.2, 1.3, 18.25], [9.2, 1.3, 18.96], [16, 1.4, 18.96], [17.4, 1.2, 23.8], [23.75, 1.35, 22.7], [25.8, 1.3, 20.5], [32.4, 1.8, 24], [33.4, 0.6, 19.36], [40.4, 1.85, 21.3], [48.5, 1.2, 19.3], [48.8, 0.6, 23.4], [41.7, 0.5, 17.8], [3.0, 0.9, 26.3], [11.0, 1.9, 26.1], [24.0, 1.5, 26.4], [33.9, 1.1, 26.2], [40.8, 1.4, 26.0]].forEach(function (q) { k.box(q[0], q[0] + q[1], q[2] - 0.07, q[2] + 0.07, -0.02, 0.09, sill, { skip: "left right" }); }); k.box(32.4, 34.75, 20.1, 21.6, -0.02, 0.035, M.brick("#d0c0b4", { vary: 0.35, mortar: 0.3 })); k.box(32.35, 34.85, 19.72, 20.06, -0.02, 0.16, sill); });

    // ---- the white metal cornice
    mould(k, [[0, 0], [49.3, 0]], [[0, 27.25], [0.12, 27.27], [0.12, 28.18], [0.20, 28.22], [0.30, 28.40], [0.30, 28.52], [0.12, 28.60], [0.12, 31.02], [0.28, 31.08], [0.46, 31.30], [0.50, 31.60]], TIN, { ends: "left" }); mould(k, [[0, 0], [49.3, 0]], [[0.50, 31.60], [1.66, 31.60]], M.paint("#b9b2a2", { rough: 0.7, grime: 0.7 }), { ends: false });
    mould(k, [[0, 0], [49.3, 0]], [[1.66, 31.60], [1.68, 32.04], [1.80, 32.08], [1.84, 32.20], [1.98, 32.30], [2.10, 32.48], [2.14, 32.60], [2.30, 32.64], [2.30, 32.84], [2.22, 32.90], [0, 33.02], [-1.0, 33.02]], TIN, { ends: "left" });
    var br = [1.2, 9.7, 17.3, 25.3, 33.6, 41.9, 48.75]; k.fine(4.4, function () {
      br.forEach(function (u) {
        var a = u - 0.44, b = u + 0.44; k.extrude([[0.05, 27.92], [0.42, 27.92], [0.42, 29.72], [0.80, 29.78], [0.86, 29.92], [0.72, 30.02], [0.66, 30.22], [0.74, 30.48], [0.98, 30.74], [1.26, 30.92], [1.40, 31.08], [1.42, 31.22], [1.52, 31.26], [1.52, 31.40], [1.62, 31.44], [1.62, 31.60], [0.05, 31.60]], "u", a, b, TIN);
        k.group(function () { k.extrude([[0.05, 27.50], [0.30, 27.52], [0.46, 27.64], [0.48, 27.80], [0.36, 27.93], [0.05, 27.93]], "u", a + 0.08, b - 0.08, TIN); k.box(a - 0.05, b + 0.05, 28.18, 28.56, 0.2, 0.54, TIN, { skip: "" }); k.box(u - 0.2, u + 0.2, 28.72, 29.6, 0.40, 0.44, M.paint("#aeb0aa", { rough: 0.7 })); });
      });
      br.slice(0, -1).forEach(function (u, i) { var a = u + 1.0, b = br[i + 1] - 1.0; k.group(function () { [[a, b, 30.38, 30.47], [a, b, 29.3, 29.39]].forEach(function (q) { k.box(q[0], q[1], q[2], q[3], 0.1, 0.19, TIN, { skip: "left right" }); }); [a, b - 0.09].forEach(function (v) { k.box(v, v + 0.09, 29.39, 30.38, 0.1, 0.19, TIN, { skip: "top bottom" }); }); }); });
    });

    // ---- the ledge, the frieze, the stone ground floor
    var holes = [{ u: 6.1, y: 2.3, w: 9.25, h: 9.4 }, { u: 19.5, y: 2.3, w: 3.55, h: 9.4 }, { u: 27.15, y: 2.3, w: 9.2, h: 9.4 }, { u: 38.9, y: 0, w: 10.15, h: 11.7 }], rows = [[0.5, 1.54], [1.54, 2.24]].concat([0, 1, 2, 3, 4, 5, 6].map(function (i) { return [2.36 + i * 1.345, 2.36 + (i + 1) * 1.345]; }));
    belt(k, [[0, -1.2], [0, 0], [W, 0]], false); each(2, function (i) { S.flat(i * 25, i * 25 + 25, 15.46, 16.02, 1.012, [0, 108, 256, 9], { c: "#99988a" }); S.lay([i * 25, 12.86, 0.03], [i * 25 + 25, 12.86, 0.03], [i * 25 + 25, 14.94, 0.03], [i * 25, 14.94, 0.03], [0, 82, 200, 24], { cut: true, c: "#a4977f" }); });
    course(k, 0, W, 12.8, 14.97, 0.01, FRIEZE, 3, 0.55, 0.82); k.wall({ u: [0, W], y: [0, 12.8], o: -0.07, m: JOINT, reveal: STONE[1], cell: 4, holes: holes.map(function (h) { return { u: h.u, y: h.y, w: h.w, h: h.h, deep: 0.34 }; }) }); ashlar(k, 0, W, rows, holes, STONE);
    [[0, 38.9], [49.05, W]].forEach(function (p) { mould(k, [[p[0], 0], [p[1], 0]], [[0, 0], [0.12, 0.01], [0.12, 0.44], [0.02, 0.52]], FOOTING, { ends: true }); mould(k, [[p[0], 0], [p[1], 0]], [[0, 2.20], [0.07, 2.22], [0.07, 2.34], [0, 2.38]], STONE[0], { ends: false }); });
    [[0, [9.6, 12.0], [0, 0, 100, 52], "#7d796d"], [1, [], [102, 0, 34, 52], "#72736a"], [2, [30.35, 33.15], [102, 0, 100, 52], "#72736a"]].forEach(function (q) { var h = holes[q[0]]; bay0(k, S, { u: h.u, y: h.y, w: h.w, h: h.h, o: -0.07, bar: 8.7, cuts: q[1], back: q[2], top: q[0] === 1 ? [102, 54, 34, 26] : [0, 54, 100, 26], c: q[3], sheen: sheen }); });
    S.flat(1.75, 4.35, 2.55, 4.75, 0.02, [205, 61, 42, 38], { cut: true, c: "#a2957f" });
    k.group(function () { k.box(4.9, 5.2, 10.35, 10.6, 0, 0.34, M.paint("#d5d6d2")); k.ball([5.05, 10.22, 0.27], 0.19, M.paint("#c3c5c4", { rough: 0.3 }), { n: 8 }); });
    k.group(function () { var brass = M.bronze("#8d8268", { rough: 0.5 }); k.rod([3.4, 0.98, 0], [3.4, 0.98, 0.07], 0.32, brass, { n: 10 }); k.rod([3.4, 0.98, 0], [3.4, 0.98, 0.36], 0.17, brass, { n: 8 }); k.rod([3.4, 0.98, 0.30], [3.4, 0.98, 0.44], 0.24, brass, { n: 8 }); k.box(28.0, 28.24, 0.95, 1.2, 0, 0.2, PIPE); });

    // ---- the entry: a dark bronze box four feet deep, lit from its ceiling
    var a = 38.9, b = 49.05, z = -4.2, hd = 8.6, dl = 40.65, dr = 46.7; k.group(function () {
      [[a, a + 0.5, "left"], [b - 0.4, b, "right"]].forEach(function (p) { k.box(p[0], p[1], 0, 11.7, -0.5, -0.12, BRONZE, { skip: "top bottom " + p[2] }); }); k.box(a + 0.5, b - 0.4, 11.38, 11.7, -0.5, -0.12, BRONZE, { skip: "left right top" }); k.box(a + 0.5, b - 0.4, hd, hd + 0.2, -0.5, -0.12, BEAD, { skip: "left right" }); k.box(a + 0.5, a + 0.6, hd + 0.2, 11.38, -0.4, -0.2, BEAD, { skip: "left top bottom" });
    });
    sheen([a + 0.6, hd + 0.2, -0.3], [b - 0.4, hd + 0.2, -0.3], [b - 0.4, 11.38, -0.3], [a + 0.6, 11.38, -0.3]); S.flat(a + 0.4, b - 0.3, hd + 0.1, 11.5, -1.3, [0, 54, 100, 26], { c: "#262522", power: 0.10 });
    k.face([b - 0.38, hd, -0.3], [b - 0.38, hd, -1.4], [b - 0.38, 11.6, -1.4], [b - 0.38, 11.6, -0.3], door, { cell: 9 }); k.face([a + 0.55, hd, -1.4], [a + 0.55, hd, -0.3], [a + 0.55, 11.6, -0.3], [a + 0.55, 11.6, -1.4], door, { cell: 9 });
    k.face([a + 0.45, 0, z], [a + 0.45, 0, -0.12], [a + 0.45, hd, -0.12], [a + 0.45, hd, z], door, { cell: 2.2 }); k.face([b - 0.35, 0, -0.12], [b - 0.35, 0, z], [b - 0.35, hd, z], [b - 0.35, hd, -0.12], door, { cell: 2.2 }); k.face([a + 0.4, hd, z], [b - 0.3, hd, z], [b - 0.3, hd, -0.12], [a + 0.4, hd, -0.12], M.paint("#5a554b", { rough: 0.8 }), { cell: 2.2 }); k.face([a, 0.02, 0.1], [b, 0.02, 0.1], [b, 0.1, z], [a, 0.1, z], M.paint("#a39c90", { rough: 0.95, grime: 0.7 }), { cell: 2.2 });
    k.group(function () {
      k.box(a + 0.45, b - 0.35, 7.05, hd, z - 0.2, z, door, { skip: "left right top" }); [[a + 0.45, a + 0.62], [dl - 0.1, dl + 0.12], [dr - 0.12, dr + 0.1], [b - 0.5, b - 0.35]].forEach(function (p) { k.box(p[0], p[1], 0.1, 7.05, z - 0.2, z + 0.02, BRONZE, { skip: "top bottom" }); }); [[a + 0.62, dl - 0.1], [dr + 0.1, b - 0.5]].forEach(function (p) { k.box(p[0], p[1], 0.1, 0.42, z - 0.2, z, BRONZE, { skip: "left right bottom" }); });
      var mid = (dl + dr) / 2; [[dl + 0.14, mid - 0.02], [mid + 0.02, dr - 0.14]].forEach(function (p, e) { var y = z - 0.05; [[p[0], p[0] + 0.42], [p[1] - 0.42, p[1]]].forEach(function (q) { k.box(q[0], q[1], 0.14, 7.0, y - 0.12, y + 0.07, BEAD, { skip: "top bottom" }); }); k.box(p[0] + 0.42, p[1] - 0.42, 0.14, 0.75, y - 0.12, y + 0.06, BEAD, { skip: "left right" }); k.box(p[0] + 0.42, p[1] - 0.42, 6.52, 7.0, y - 0.12, y + 0.06, BEAD, { skip: "left right" }); var g = e ? p[0] + 0.2 : p[1] - 0.2; k.rod([g, 2.9, y + 0.24], [g, 4.3, y + 0.24], 0.05, PIPE, { n: 5 }); });
    });
    [[a + 0.62, dl - 0.1, 0.42, 7.05], [dl + 0.56, 43.2, 0.75, 6.52], [44.15, dr - 0.56, 0.75, 6.52], [dr + 0.1, b - 0.5, 0.42, 7.05]].forEach(function (p) { sheen([p[0], p[2], z - 0.1], [p[1], p[2], z - 0.1], [p[1], p[3], z - 0.1], [p[0], p[3], z - 0.1]); });
    S.flat(43.2, 44.3, 7.38, 8.02, z + 0.02, [248, 59, 32, 26], { cut: true, power: 0.35, c: "#c9c7c0" }); [[39.75, 40.45, 5.35, 5.65, 0, 119, 24, 9], [39.85, 40.35, 4.75, 5.12, 27, 119, 16, 11], [39.8, 40.4, 4.4, 4.5, 46, 121, 18, 3], [39.8, 40.4, 3.9, 4.0, 66, 121, 18, 3]].forEach(function (q) { S.flat(q[0], q[1], q[2], q[3], z - 0.06, q.slice(4), { power: 0.2, c: "#b9b8b2" }); });
    S.flat(dr + 0.1, b - 0.45, 0.3, 7.05, z - 0.5, [136, 0, 30, 52], { c: "#66645a", power: 0.02, cell: 4 });
    k.light(43.8, 8.2, -2.1, "#ffdcae", 0.20, { down: true }); k.group(function () { k.lathe([[0.3, 8.55], [0.3, 8.6]], 43.8, -2.1, BEAD, { n: 8 }); });
    // the hall behind the doors: brown boards, a stair going up to the left, a bench
    var oak = M.boards("#7a5636", { h: 0.5, wear: 0.4 }), panel = M.boards("#8a6443", { h: 1.1, up: true, wear: 0.3 }), rail = M.paint("#8f6a3c", { rough: 0.5 }), back = -13.5;
    k.face([a, 0.12, z - 0.2], [b, 0.12, z - 0.2], [b, 0.12, back], [a, 0.12, back], M.paint("#8b8071", { rough: 0.7, grime: 0.3 }), { cell: 2.6 }); k.face([a, 0.1, back], [b, 0.1, back], [b, 9.4, back], [a, 9.4, back], panel, { cell: 2.6 }); k.face([a, 0.1, z - 0.2], [a, 0.1, back], [a, 9.4, back], [a, 9.4, z - 0.2], M.paint("#a08f76"), { cell: 2.6 }); k.face([b, 0.1, back], [b, 0.1, z - 0.2], [b, 9.4, z - 0.2], [b, 9.4, back], M.paint("#7f6d57"), { cell: 2.6 }); k.face([a, 9.4, back], [b, 9.4, back], [b, 9.4, z - 0.2], [a, 9.4, z - 0.2], M.paint("#b3a68f"), { cell: 3 });
    k.group(function () { each(12, function (i) { var u = 47.6 - i * 0.66; k.box(u - 0.72, u, 0.12 + i * 0.66, 0.12 + (i + 1) * 0.66, back + 0.1, back + 3.4, oak, { skip: "back bottom left" }); }); k.extrude([[47.9, 0.12], [47.9, 0.9], [39.7, 9.1], [39.7, 7.9], [47.2, 0.12]], "o", back + 3.4, back + 3.55, rail, { caps: "front" }); k.rod([47.8, 3.3, back + 3.5], [40.4, 9.3, back + 3.5], 0.08, rail, { n: 5 }); each(9, function (i) { var t = i / 8; k.rod([mix(47.7, 41.2, t), mix(0.7, 7.2, t), back + 3.5], [mix(47.7, 41.2, t), mix(3.35, 8.7, t), back + 3.5], 0.035, IRON, { n: 3 }); }); k.box(40.2, 43.6, 1.55, 1.72, -7.2, -5.9, oak, { all: true }); [40.4, 43.2].forEach(function (u) { k.box(u, u + 0.2, 0.12, 1.55, -7.1, -6.0, oak); }); });
    k.light(43.2, 8.7, -7.2, "#ffd29a", 0.17, { r: 0.3 }); k.light(46.8, 8.7, -10.4, "#ffd29a", 0.07, { r: 0.3 });

    // ---- the alley side
    k.side("left", function (L) {
      var op = [[L - 12.4, 3.3, 17.05, 8.05, 1], [L - 59.4, 3.1, 17.05, 8.05, 1], [L - 67.8, 7.5, 17.2, 5.4, 0], [L - 72.1, 3.1, 17.05, 8.05, 1]].map(function (q) { return { u: q[0], w: q[1], y: q[2], h: q[3], arch: q[4] ? true : 0 }; });
      // the painting, cut round the windows: every piece takes its own part of the sheet
      (function (px) {
        var u0 = 0, u1 = L, w = L, hs = op, ys = [0, HL], i, x;
        function box(a, b, c, d) { return [(a - u0) / w * px[0], (HL - d) / HL * px[1], (b - a) / w * px[0], (d - c) / HL * px[1]]; } function patch(a, b, c, d) { P.flat(a, b, c, d, 0, box(a, b, c, d), { c: d < 9 ? "#4a4f55" : "#97807f", cell: 5 }); }
        hs.forEach(function (h) { ys.push(h.y, h.y + h.h); }); ys = ys.sort(function (s, t) { return s - t; }).filter(function (v, i, A) { return !i || v - A[i - 1] > 1e-3; }); ys.splice(1, 0, 8.6);
        for (i = 0; i < ys.length - 1; i++) { x = u0; hs.filter(function (h) { return h.y < ys[i] + 1e-3 && h.y + h.h > ys[i + 1] - 1e-3; }).sort(function (s, t) { return s.u - t.u; }).forEach(function (h) { patch(x, h.u, ys[i], ys[i + 1]); x = h.u + h.w; }); patch(x, u1, ys[i], ys[i + 1]); }
        hs.forEach(function (h) {
          k.wall({ u: [h.u, h.u + h.w], y: [h.y, h.y + h.h], o: -0.012, m: old, reveal: M.paint("#a08d84", { rough: 0.9, grime: 0.5 }), holes: [{ u: h.u, y: h.y, w: h.w, h: h.h, arch: h.arch, deep: 0.32 }] }); k.box(h.u - 0.2, h.u + h.w + 0.2, h.y - 0.36, h.y, -0.3, 0.16, sill);
          if (h.arch) { var R = h.w / 2, sp = h.y + h.h - R, us = [], j; for (j = 0; j <= 14; j++) us.push(h.u + R - R * Math.cos(Math.PI * j / 14)); P.shape(us, sp, h.y + h.h, function () { return h.y + h.h; }, 0, box(h.u, h.u + h.w, sp, h.y + h.h), { low: function (v) { return sp + Math.sqrt(Math.max(0, R * R - (v - h.u - R) * (v - h.u - R))); }, c: "#97807f", cell: 5 }); }
          k.window(h.arch ? { u: h.u, y: h.y, w: h.w, h: h.h, arch: true, kind: "sash", meet: 0.585, frame: BRONZE, fw: 0.26, deep: 0.32, sill: false, blind: 0, lit: 0.01 } : { u: h.u, y: h.y, w: h.w, h: h.h, kind: "case", frame: M.paint("#574b41", { rough: 0.6, grime: 0.4 }), fw: 0.3, deep: 0.32, sill: false, blind: 3, lit: 0.01 }, -0.012); if (h.arch) sashes(k, S, { u: h.u, y: h.y, w: h.w, h: h.h, arch: true, f: 0.26, meet: 0.585, z: -0.432, room: [343, 0, 40, 70], sky: [282 + Math.round(h.u) % 3 * 34, 76, 32, 54] }); else S.flat(h.u + 0.3, h.u + h.w - 0.3, h.y + 0.3, h.y + h.h - 0.3, -0.40, [204, 0, 32, 54], { cut: true, power: 0.3, c: "#7a828c", inset: 1 });
        });
      })([612, 244]); k.box(0, L - 0.2, HL, HL + 0.22, -1.1, 0.13, cope, { cell: 8 });
    });
    // three posts keep the trucks off the corner
    [[-1.2, -5.0, "#d9b52c", 3.6], [-1.3, -9.2, "#26282a", 3.4], [-1.45, -13.4, "#d2ac28", 3.6]].forEach(function (p) { var m = M.paint(p[2], { rough: 0.6, grime: 0.7 }); k.fine(1.9, function () { k.rod([p[0], 0, p[1]], [p[0], p[3], p[1]], 0.27, m, { n: 10 }); k.lathe([[0.27, p[3]], [0.20, p[3] + 0.13], [0, p[3] + 0.18]], p[0], p[1], m, { n: 10 }); }); });

    // ---- the roof: strips of old gray felt falling to the back, two machines, pipes, a hatch; the walls that stand round it; the back
    each(5, function (i) { var u0 = 1 + i * 9.66, u1 = u0 + 9.66; k.face([u0, 31.3, -1], [u1, 31.3, -1], [u1, 30.1, -D], [u0, 30.1, -D], tar[i * 2 % 3], { cell: 6 }); if (i) k.box(u0 - 0.12, u0 + 0.12, 30.7, 30.74, -D, -1, tar[2], { skip: "left right" }); });
    k.face([1.1, 29.9, -1], [1.1, 29.9, -D], [1.1, HL, -D], [1.1, HL, -1], old, { cell: 7 }); k.face([49.3, 29.9, -D], [49.3, 29.9, -1], [49.3, 35, -1], [49.3, 35, -D], M.brick("#b9b0a4", { vary: 0.2, mortar: 0.6 }), { cell: 7 }); k.face([49.3, 30.5, -1], [1.1, 30.5, -1], [1.1, 33.02, -1], [49.3, 33.02, -1], old, { cell: 7 });
    k.box(49.3, W, 27.2, 35, -1, 0.02, pink, { skip: "bottom" }); k.face([W, 0, 0], [W, 0, -D], [W, 35, -D], [W, 35, 0], pink, { cell: 9 }); k.box(49.15, W, 35, 35.22, -D, 0.12, sill, { cell: 8 });
    k.group(function () { [[14, -30, 6, 4.4, 4.2], [31, -44, 4.6, 4, 3.4]].forEach(function (p) { k.box(p[0] - 0.4, p[0] + p[2] + 0.4, 30.2, 31.6, p[1] - p[3] - 0.4, p[1] + 0.4, tar[0]); k.box(p[0], p[0] + p[2], 31.6, 31.6 + p[4], p[1] - p[3], p[1], M.metal("#9a9d9c", { rough: 0.6, rib: 0.5 }), { all: true }); k.lathe([[1.5, 0], [1.5, 0.35], [1.35, 0.38], [0, 0.30]].map(function (q) { return [q[0], q[1] + 31.6 + p[4]]; }), p[0] + p[2] / 2, p[1] - p[3] / 2, IRON, { n: 12 }); }); k.box(38, 41, 30.4, 32.2, -21, -17.5, M.metal("#8b8e8d", { rough: 0.6 }), { all: true }); [[8, -22], [22, -58], [24.5, -58], [40, -62], [9, -66]].forEach(function (p, i) { k.rod([p[0], 30, p[1]], [p[0], 32.4 + i % 2 * 0.7, p[1]], 0.18 + 0.05 * (i % 2), PIPE, { n: 6 }); }); });
    k.vent(28, -20, 31.0, 1.5);
    k.side("back", function () { k.wall({ u: [0, W], y: [0, 33], m: old, cell: 7, windows: [[5, 0.06], [15, 0.3], [27, 0.05], [38, 0.05]].map(function (q, i) { return { u: q[0], y: 17, w: 3.2, h: 6, frame: BRONZE, blind: i % 2 ? 3 : 1, lit: q[1] }; }).concat([{ u: 9, y: 4, w: 4, h: 4, frame: BRONZE, blind: 1, lit: 0.05 }]) }); k.door({ u: 21, w: 3.4, h: 7, m: door, frame: BRONZE }); });
    k.face([0.5, 0, back - 0.3], [W - 0.5, 0, back - 0.3], [W - 0.5, 29.8, back - 0.3], [0.5, 29.8, back - 0.3], M.paint("#0a0a0b"), { cell: 60 });
    k.spot("person", 45.6, 3.4, { turn: -165, pose: "walk" });
  });

  // The middle of the row: tan painted brick, six narrow windows under white pointed metal hoods, and a white metal cornice made like a row of thirty-two little pointed arches.
  // Below, blank smooth stone, and at the right end the bay with the bank's cash machine under a blue awning.
  T.model("bank-row-middle", { w: 40.5, h: 32.7, d: 83, cell: 2.8 }, function (k) {
    k.plot = [-18, 58, 0, 64];
    var W = 40.5, D = 83, tan = M.brick("#cfbda9", { vary: 0.07, mortar: 0.9 }), sill = M.paint("#c9b79f", { rough: 0.9, grime: 0.6 }), old = M.brick("#8d7263", { vary: 0.5 }), zinc = M.paint("#cdd1cb", { rough: 0.6, grime: 0.4 }), dim = M.paint("#8f918a", { rough: 0.8, grime: 0.6 }), frame = M.paint("#857c6c", { rough: 0.5, grime: 0.25, metal: 0.2 }), brown = M.paint("#6b4f38", { rough: 0.5, grime: 0.4, metal: 0.2 }), jamb = M.paint("#a58a66", { rough: 0.5, grime: 0.4, metal: 0.2 }), navy = M.cloth("#27317a", { through: 0.10 }), tar = ["#6d6a64", "#75726b", "#67655f"].map(function (c) { return M.paint(c, { rough: 0.95, grime: 0.8 }); });
    var S = sheet(k, 620, 176, function (c, FACE) {
      var r = T.random(52), B = brush(c), i, x, y; function pen(w, ink) { c.strokeStyle = ink; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); }
      // over the arches: three small leaves cut into the metal above every post; in the arches: a scroll with two curled feet
      pen(1.1, "rgba(66,68,62,.62)"); for (i = 0; i <= 16; i++) { x = i * 24; [[-6, 4, -3, 8], [6, 4, 3, 8], [0, 2, 0, 5], [0, 8, 0, 10]].forEach(function (q) { c.moveTo(x + q[0], q[1]); c.lineTo(x + q[2], q[3]); }); } c.stroke();
      B.fade(0, 20, 384, 44, [[0, "#45433c"], [0.4, "#6d6b63"], [1, "#a3a49c"]]); pen(1.3, "rgba(44,42,36,.75)"); for (i = 0; i < 16; i++) { x = i * 24 + 12; c.moveTo(x, 34); c.bezierCurveTo(x - 1, 44, x - 7, 50, x - 5, 56); c.arc(x - 3, 56, 2, 3.1, 0.6, true); c.moveTo(x, 34); c.bezierCurveTo(x + 1, 44, x + 7, 50, x + 5, 56); c.arc(x + 3, 56, 2, 0, 2.6); c.moveTo(x, 40); c.lineTo(x, 60); } c.stroke();
      // the hoods: the plume on the keystone, a trailing scroll, a square of dots
      pen(1.4, "rgba(70,74,68,.62)"); x = 402; [[0, 4, 0, 14], [-7, 5, -3, 13], [7, 5, 3, 13], [-10, 12, -4, 17], [10, 12, 4, 17], [0, 19, 0, 28], [-6, 24, -2, 32], [6, 24, 2, 32]].forEach(function (q) { c.moveTo(x + q[0], q[1]); c.lineTo(x + q[2], q[3]); }); c.moveTo(x + 2.4, 36); c.arc(x, 36, 2.4, 0, 6.3); c.stroke();
      pen(1.1, "rgba(70,74,68,.50)"); c.moveTo(420, 13); c.bezierCurveTo(432, 4, 440, 16, 452, 8); c.bezierCurveTo(460, 3, 466, 9, 460, 12); for (i = 0; i < 9; i++) { x = 422 + i * 4.6; y = 9 + 3 * Math.sin(i * 1.3); c.moveTo(x, y); c.lineTo(x + 2.5, y + (i % 2 ? 3 : -3.5)); } c.stroke(); c.fillStyle = "rgba(70,74,68,.55)"; for (i = 0; i < 9; i++) { c.fillRect(472 + i % 3 * 5, 3 + Math.floor(i / 3) * 4.6, 2, 2); }
      pen(1.6, "rgba(62,66,60,.9)"); c.moveTo(491, 12); c.lineTo(496, 5); c.lineTo(501, 12); c.stroke();
      office(c, 384, 44, 0); office(c, 425, 44, 1); skies(c, 512, 0, T.random(19)); sheens(c, 512, 56);
      // pale streaks and brown marks for the frieze; the weathered face of the ledge; the ghost of old lettering on the stone
      for (i = 0; i < 34; i++) { var w = 3 + 8 * r(), h = 6 + 20 * r() * r(), g = c.createLinearGradient(0, 66, 0, 66 + h), pale = i % 5 === 0; x = 200 * r(); g.addColorStop(0, pale ? "rgba(226,222,212,.55)" : "rgba(112,90,70," + (0.14 + 0.26 * r()) + ")"); g.addColorStop(1, pale ? "rgba(226,222,212,0)" : "rgba(112,90,70,0)"); c.fillStyle = g; c.fillRect(x, 66, Math.min(w, 200 - x), h); }
      B.fade(0, 94, 256, 9, [[0, "#b3ae9e"], [0.6, "#9b9787"], [1, "#7d7a6c"]]); for (i = 0; i < 70; i++) { c.fillStyle = r() < 0.35 ? "rgba(206,200,182,.30)" : "rgba(86,86,74,.20)"; c.fillRect(256 * r(), 94 + 7 * r(), 5 + 26 * r(), 0.8 + 1.6 * r()); }
      // the cash machine: a mirror and a slot of light, a screen, keys, slots
      B.fade(0, 108, 58, 66, [[0, "#b4b9bc"], [0.5, "#9da3a7"], [1, "#7e8488"]]); c.fillStyle = "#2a2e33"; c.fillRect(4, 112, 50, 40); c.fillStyle = "#16191d"; c.fillRect(5, 113, 48, 7); B.fade(8, 123, 24, 19, [[0, "#9fc0dd"], [0.35, "#5f8fc2"], [1, "#2d568f"]]); c.fillStyle = "rgba(230,240,250,.75)"; [127, 131, 135].forEach(function (v) { c.fillRect(11, v, 9 + v % 5, 1.3); }); c.fillStyle = "#4b5157"; c.fillRect(36, 122, 16, 7); c.fillStyle = "#12151a"; c.fillRect(38, 124.5, 12, 1.8); c.fillStyle = "#4fae6c"; c.fillRect(38, 127, 12, 1); c.fillStyle = "#4b5157"; c.fillRect(36, 131, 16, 10); c.fillStyle = "#12151a"; c.fillRect(38, 135, 12, 2); c.fillStyle = "#c9b45a"; c.fillRect(46, 132.4, 4, 1.4);
      c.fillStyle = "#5d6469"; c.fillRect(8, 143.5, 24, 8); c.fillStyle = "#c3c7ca"; for (i = 0; i < 12; i++) c.fillRect(9.5 + i % 4 * 5.6, 144.4 + Math.floor(i / 4) * 2.4, 4, 1.6); c.fillStyle = "#24272c"; c.fillRect(35, 145, 17, 4); c.fillStyle = "#6d747a"; c.fillRect(4, 155, 50, 1.2); c.fillStyle = "#38507f"; c.fillRect(9, 159, 18, 5); c.fillStyle = "#c9cccd"; [[31, 158], [39, 158], [47, 158]].forEach(function (q) { c.fillRect(q[0], q[1], 6, 4); });
      // its blue cap, and the words on the awning: plain letters
      B.fade(62, 108, 92, 36, [[0, "#2b3a8c"], [1, "#1c2868"]]); c.fillStyle = "#f2f3f6"; c.font = "700 19px " + FACE.plain; c.fillText("US Bank", 108, 127, 80); c.font = "700 27px " + FACE.plain; c.fillText("US Bank", 224, 124, 128); c.font = "700 27px " + FACE.plain; c.fillText("ATM", 328, 124, 62);
      // a card on the door
      c.fillStyle = "#d9d8d0"; c.fillRect(160, 146, 18, 13); c.fillStyle = "#6c7076"; c.fillRect(162, 149, 12, 1.4); c.fillRect(162, 153, 9, 1.4); c.fillStyle = "rgba(214,214,206,.8)"; for (i = 0; i < 4; i++) c.fillRect(182, 147 + i * 3.4, 20 - i * 3, 1.4);
    });
    var n = 0; function sheen(a, b, c, d) { S.lay(a, b, c, d, [512 + n++ % 2 * 34, 56, 32, 54], { cut: true, power: 0.3, c: "#7a828c", inset: 1 }); }

    // ---- upstairs: painted brick and six narrow windows
    var us = [2.3, 9.1, 15.9, 22.7, 29.5, 36.2], ww = 3.05, wy = 17.05, wh = 7.55;
    k.wall({ u: [0, W], y: [16.0, 28.6], m: tan, reveal: tan, holes: us.map(function (u) { return { u: u, y: wy, w: ww, h: wh, deep: 0.36 }; }) });
    us.forEach(function (u, i) { k.window({ u: u, y: wy, w: ww, h: wh, kind: "sash", frame: frame, fw: 0.27, meet: 0.645, deep: 0.36, sill: false, blind: 0, lit: 0.01, hue: 0.4 }, 0); sashes(k, S, { u: u, y: wy, w: ww, h: wh, f: 0.27, meet: 0.645, z: -0.46, room: [384 + i % 2 * 41, 44, 40, 70], sky: [512 + [1, 0, 2, 1, 2, 0][i] * 34, 0, 32, 54], shade: [0, 0.2, 0, 0, 0, 0.12][i], power: [0.05, 0.05, 0.09, 0.05, 0.07, 0.05][i] }); k.box(u - 0.26, u + ww + 0.26, 16.66, wy, -0.3, 0.22, sill); });
    // the hoods: a low gable on two hanging blocks, a carved keystone standing out in the middle
    us.forEach(function (u, i) {
      k.at({ at: [u + ww / 2, 0, 0] }, function () {
        k.fine(2.7 + i % 2 * 0.02, function () { k.extrude([[-2.24, 24.86], [2.24, 24.86], [2.24, 25.5], [0, 26.12], [-2.24, 25.5]], "o", -0.02, 0.42, zinc, { caps: "front" }); [-1, 1].forEach(function (e) { var a = e < 0 ? -2.24 : 1.5, b = a + 0.74; k.box(a, b, 23.2, 24.86, -0.02, 0.42, zinc, { skip: "top" }); }); });
        k.group(function () {
          [-1, 1].forEach(function (e) { var a = e < 0 ? -2.24 : 1.5, b = a + 0.74; k.box(a - 0.05, b + 0.05, 23.52, 23.62, 0.3, 0.50, zinc); k.box(a - 0.05, b + 0.05, 23.72, 23.80, 0.3, 0.48, zinc); k.box(a, b, 24.52, 24.58, 0.3, 0.46, dim, { skip: "left right" }); });
          [[[-2.5, 25.46], [-0.3, 26.07], [-0.3, 26.31], [-2.5, 25.70]], [[0.3, 26.07], [2.5, 25.46], [2.5, 25.70], [0.3, 26.31]]].forEach(function (p) { k.extrude(p, "o", 0, 0.70, zinc, { caps: "front" }); }); [[[-2.4, 25.32], [-0.3, 25.90], [-0.3, 26.09], [-2.4, 25.50]], [[0.3, 25.90], [2.4, 25.32], [2.4, 25.50], [0.3, 26.09]]].forEach(function (p) { k.extrude(p, "o", 0.3, 0.55, zinc, { caps: "front" }); });
          k.extrude([[-0.24, 24.76], [0.24, 24.76], [0.40, 25.45], [0.52, 26.15], [0.66, 26.50], [0.34, 26.62], [-0.34, 26.62], [-0.66, 26.50], [-0.52, 26.15], [-0.40, 25.45]], "o", 0, 0.78, zinc, { caps: "front" });
          S.flat(-0.5, 0.5, 24.92, 26.5, 0.795, [389, 0, 26, 41], { cut: true, c: "#5d605a" }); S.flat(-1.95, -0.5, 24.94, 25.42, 0.435, [418, 0, 48, 18], { cut: true, c: "#8b8e87" }); S.flat(0.5, 1.95, 24.94, 25.42, 0.435, [466, 0, -48, 18], { cut: true, c: "#8b8e87", inset: -0.1 }); [-2.16, 1.58].forEach(function (a) { S.flat(a, a + 0.58, 23.92, 24.46, 0.435, [470, 1, 16, 16], { cut: true, c: "#8b8e87" }); });
        });
      });
    });

    // ---- the cornice: two runs of sixteen pointed arches between three square posts
    var runs = [[1.22, 19.62], [20.88, 39.28]], PL = 0.50; k.face([0, 28.4, 0.14], [W, 28.4, 0.14], [W, 32, 0.14], [0, 32, 0.14], dim, { cell: 5 });
    runs.forEach(function (R, side) {
      var p = (R[1] - R[0]) / 16, h = 0.27, tip = 31.36, sp = 30.86, lo = 29.36, i;
      S.flat(R[0], R[1], lo, tip + 0.05, 0.16, [0, 20, 384, 44], { c: "#5b5951", cell: 5 }); S.flat(R[0], R[1], 31.0, 31.66, PL + 0.014, [0, 0, 384, 16], { cut: true, c: "#a9aca5", cell: 5 });
      k.fine(3.6, function () {
        for (i = 0; i <= 16; i++) { var u = R[0] + i * p, a = i ? u - h : u, b = i < 16 ? u + h : u; k.box(a, b, lo, sp, 0.14, 0.60, zinc, { skip: "top bottom" + (i ? "" : " left") + (i < 16 ? "" : " right") }); }
        for (i = 0; i <= 16; i++) { var v = R[0] + i * p; k.face([i ? v - h : v, sp, PL], [i < 16 ? v + h : v, sp, PL], [i < 16 ? v + h : v, 31.66, PL], [i ? v - h : v, 31.66, PL], zinc); }
        // each arch: two leaves of metal that meet in a point, with a small shoulder on the way
        for (i = 0; i < 16; i++) { var c = R[0] + (i + 0.5) * p, w = p / 2 - h, L = [[-w, sp], [-w * 1.02, sp + 0.14], [-w * 0.55, sp + 0.24], [-w * 0.42, sp + 0.36], [0, tip]]; [-1, 1].forEach(function (e) { for (var j = 0; j < 4; j++) { var A = [c - e * L[j][0] * -1, L[j][1]], E = [c - e * L[j + 1][0] * -1, L[j + 1][1]]; if (e > 0) { k.face([A[0], A[1], PL], [E[0], E[1], PL], [E[0], 31.66, PL], [A[0], 31.66, PL], zinc); k.face([A[0], A[1], 0.16], [E[0], E[1], 0.16], [E[0], E[1], PL], [A[0], A[1], PL], dim); } else { k.face([E[0], E[1], PL], [A[0], A[1], PL], [A[0], 31.66, PL], [E[0], 31.66, PL], zinc); k.face([E[0], E[1], 0.16], [A[0], A[1], 0.16], [A[0], A[1], PL], [E[0], E[1], PL], dim); } } }); }
      });
      k.group(function () { for (i = 0; i <= 16; i++) { var u = R[0] + i * p, a = Math.max(R[0], u - h - 0.04), b = Math.min(R[1], u + h + 0.04); k.box(a, b, sp - 0.05, sp + 0.08, 0.3, 0.68, zinc, { skip: "left right" }); k.box(a, b, lo - 0.34, lo, 0.14, 0.76, zinc); } });
      k.fine(3.61, function () { for (i = 0; i <= 16; i++) { var u = R[0] + i * p; if (i && i < 16) k.box(u - 0.035, u + 0.035, lo + 0.08, sp - 0.12, 0.6, 0.612, dim, { skip: "left right top bottom" }); } });
      mould(k, [[R[0], 0], [R[1], 0]], [[0, 28.12], [0.20, 28.14], [0.34, 28.30], [0.40, 28.52], [0.40, 28.60], [0.26, 28.66], [0.26, 29.02], [0.14, 29.02]], zinc, { ends: false }); mould(k, [[R[0], 0], [R[1], 0]], [[PL, 31.66], [0.60, 31.68], [0.60, 31.80], [0.70, 31.86], [0.86, 32.0], [0.92, 32.10], [1.02, 32.14], [1.02, 32.24], [0.94, 32.28], [0.94, 32.66], [0.86, 32.72], [-1.0, 32.80]], zinc, { ends: false });
    });
    [[0, 1.22], [19.62, 20.88], [39.28, W]].forEach(function (p, i) {
      k.fine(2.9 + i * 0.02, function () { k.extrude([[0, 27.94], [0.30, 27.96], [0.58, 28.08], [0.72, 28.36], [0.74, 28.56], [0.92, 28.62], [0.92, 28.90], [0.80, 28.98], [0.80, 31.0], [0.92, 31.06], [0.92, 31.22], [0.84, 31.34], [0.88, 31.62], [1.04, 31.92], [1.18, 32.06], [1.18, 33.02], [0, 33.02]], "u", p[0], p[1], zinc); k.box(p[0] - (i ? 0.08 : 0), p[1] + (i < 2 ? 0.08 : 0), 33.02, 33.34, -1.0, 1.28, zinc, { all: true, skip: "" }); });
      k.group(function () { [0.32, 0.68].forEach(function (f) { var u = mix(p[0], p[1], f); k.box(u - 0.05, u + 0.05, 29.3, 30.8, 0.8, 0.812, dim, { skip: "left right top bottom" }); }); S.flat(mix(p[0], p[1], 0.28), mix(p[0], p[1], 0.72), 32.4, 32.86, 1.195, [488, 1, 16, 16], { cut: true, c: "#9a9d96" }); });
    });

    // ---- the ledge, the frieze, the blank stone
    var bayU = 32.2, holes = [{ u: bayU, y: 0, w: W - bayU, h: 11.75 }], rows = [[0.5, 1.54], [1.54, 2.24]].concat([0, 1, 2, 3, 4, 5, 6].map(function (i) { return [2.36 + i * 1.345, 2.36 + (i + 1) * 1.345]; })), gray = ["#b7b0a4", "#b1aa9f", "#bab3a7", "#b4aca0", "#afa99e"].map(function (c, i) { return M.brick(c, { h: 1.27, long: 2 + i % 2, mortar: 1, vary: 0.12 }); });
    belt(k, [[0, 0], [W, 0]], false); S.flat(0, 20.25, 15.46, 16.02, 1.012, [0, 94, 200, 9], { c: "#9a9687" }); S.flat(20.25, W, 15.46, 16.02, 1.012, [40, 94, 200, 9], { c: "#9a9687" }); S.flat(0, 20.25, 12.86, 14.94, 0.03, [0, 66, 160, 27], { cut: true, c: "#a4977f" }); S.flat(20.25, W, 12.86, 14.94, 0.03, [40, 66, 160, 27], { cut: true, c: "#a4977f" });
    course(k, 0, W, 12.8, 14.97, 0.01, FRIEZE, 5, 2.1, 0.82); k.wall({ u: [0, W], y: [0, 12.8], o: -0.07, m: JOINT, cell: 4, holes: [{ u: bayU, y: 0, w: W - bayU, h: 11.75, deep: 0.3 }] }); ashlar(k, 0, W, rows, holes, gray, { shift: 1 });
    mould(k, [[0, 0], [bayU, 0]], [[0, 0], [0.12, 0.01], [0.12, 0.44], [0.02, 0.52]], FOOTING, { ends: true }); mould(k, [[0, 0], [bayU, 0]], [[0, 2.20], [0.07, 2.22], [0.07, 2.34], [0, 2.38]], gray[0], { ends: false });

    // ---- the cash-machine bay: brown metal, a glass door on the left, the machine on the right
    var a = bayU, b = W, z = -2.7, top = 8.35;
    k.face([a + 0.38, 0.03, z], [b - 0.5, 0.03, z], [b - 0.5, top, z], [a + 0.38, top, z], brown, { cell: 2 }); k.face([a + 0.38, 0, z], [a + 0.38, 0, -0.4], [a + 0.38, top, -0.4], [a + 0.38, top, z], brown, { cell: 2 }); k.face([b - 0.5, 0, -0.4], [b - 0.5, 0, z], [b - 0.5, top, z], [b - 0.5, top, -0.4], brown, { cell: 2 }); k.face([a, top, z], [b, top, z], [b, top, 0], [a, top, 0], M.paint("#8d7a62", { rough: 0.7 }), { cell: 2 }); k.face([a, 0.02, 0.12], [b, 0.02, 0.12], [b, 0.1, z], [a, 0.1, z], M.paint("#a8a195", { rough: 0.95, grime: 0.8 }), { cell: 2 });
    k.group(function () { k.box(a, a + 0.38, 0, 11.75, -0.4, -0.04, brown, { skip: "top bottom left" }); k.box(b - 0.5, b, 0, 11.75, -0.4, -0.04, jamb, { skip: "top bottom right" }); k.box(a + 0.38, b - 0.5, top, 11.75, -0.4, -0.22, jamb, { skip: "left right top" }); k.box(a + 0.38, b - 0.5, 11.5, 11.75, -0.4, -0.1, jamb, { skip: "left right top" }); });
    var d0 = 32.95, d1 = 36.25; k.group(function () { [[d0, d0 + 0.5], [d1 - 0.55, d1]].forEach(function (p) { k.box(p[0], p[1], 0.1, 7.3, z, z + 0.16, jamb, { skip: "top bottom" }); }); k.box(d0 + 0.5, d1 - 0.55, 6.75, 7.3, z, z + 0.16, jamb, { skip: "left right" }); k.box(d0 + 0.5, d1 - 0.55, 0.1, 1.0, z, z + 0.16, jamb, { skip: "left right" }); k.rod([d1 - 0.8, 2.7, z + 0.34], [d1 - 0.8, 4.4, z + 0.34], 0.05, PIPE, { n: 5 }); k.box(d1 - 0.42, d1 - 0.2, 3.3, 3.9, z + 0.16, z + 0.22, PIPE); });
    k.face([d0 + 0.5, 1.0, z + 0.05], [d1 - 0.55, 1.0, z + 0.05], [d1 - 0.55, 6.75, z + 0.05], [d0 + 0.5, 6.75, z + 0.05], M.paint("#15161a", { rough: 0.3 }), { cell: 9 }); sheen([d0 + 0.5, 1.0, z + 0.07], [d1 - 0.55, 1.0, z + 0.07], [d1 - 0.55, 6.75, z + 0.07], [d0 + 0.5, 6.75, z + 0.07]); S.flat(34.1, 34.65, 4.6, 5.0, z + 0.08, [159, 145, 20, 15], { cut: true, power: 0.15, c: "#bcbbb3" }); S.flat(33.7, 34.5, 5.5, 5.95, z + 0.08, [180, 145, 24, 15], { cut: true, power: 0.12, c: "#a5a59e" });
    // the machine, its shelf and its blue cap, bent forward in the middle; a steel box on the right-hand wall
    k.fine(1.8, function () { k.box(36.85, 39.45, 2.35, 5.25, z, z + 0.42, M.metal("#a9aeb2", { rough: 0.45 }), { skip: "front" }); k.box(36.7, 39.6, 2.15, 2.35, z, z + 0.62, M.metal("#8d9296", { rough: 0.45 })); }); S.flat(36.85, 39.45, 2.35, 5.25, z + 0.42, [0, 108, 58, 66], { power: 0.20, c: "#7f878e", cell: 1.6 });
    (function () { var A = [36.55, z], C = [38.2, z + 1.0], E = [39.75, z], y0 = 5.3, y1 = 6.95; S.lay([A[0], y0, A[1]], [C[0], y0, C[1]], [C[0], y1, C[1]], [A[0], y1, A[1]], [62, 108, 48, 36], { power: 0.55, c: "#3f4f9c", cell: 1.7, inset: 0 }); S.lay([C[0], y0, C[1]], [E[0], y0, E[1]], [E[0], y1, E[1]], [C[0], y1, C[1]], [110, 108, 44, 36], { power: 0.55, c: "#3f4f9c", cell: 1.7, inset: 0 }); k.face([A[0], y0, A[1]], [E[0], y0, E[1]], [C[0], y0, C[1]], [C[0], y0, C[1]], PIPE); k.face([A[0], y1, A[1]], [C[0], y1, C[1]], [E[0], y1, E[1]], [E[0], y1, E[1]], PIPE); })();
    k.group(function () { k.box(39.45, 40.0, 2.5, 4.1, z + 0.75, z + 2.1, M.paint("#7f7868", { rough: 0.6, grime: 0.5 }), { skip: "right", all: true }); k.box(39.43, 39.45, 3.0, 3.7, z + 1.0, z + 1.85, M.paint("#5c574d"), { all: true }); });
    k.light(37.2, 7.9, -1.2, "#e6eeff", 0.17, { down: true, r: 0.25 }); k.light(37.9, 4.4, z + 0.9, "#a9c9f4", 0.05); k.halo(38.1, 5.4, -1.4, 2.6, "#8fa9e6", 0.10);

    // the awning: a ridge on the wall, three slopes, a straight skirt below them. The sides run in toward the front
    (function () {
      var Y = 11.72, e0 = 8.75, e1 = 7.7, A = [32.3, 0], B = [34.2, 3.6], C = [39.2, 3.6], E = [40.45, 0], r0 = 34.2, r1 = 38.9, t = M.cloth("#1a2150", { through: 0.05 }); function p(q, y) { return [q[0], y, q[1]]; }
      k.fine(2.05, function () {
        k.face(p(A, e0), p(B, e0), [r0, Y, 0.02], [r0, Y, 0.02], navy); k.face(p(B, e0), p(C, e0), [r1, Y, 0.02], [r0, Y, 0.02], navy); k.face(p(C, e0), p(E, e0), [r1, Y, 0.02], [r1, Y, 0.02], navy); [[A, B], [B, C], [C, E]].forEach(function (q) { k.face(p(q[0], e1), p(q[1], e1), p(q[1], e0), p(q[0], e0), navy); });
        // the lining, a little inside
        k.face([A[0] + 0.12, e1, 0.02], [B[0] + 0.06, e1, 3.5], [r0 + 0.1, Y - 0.2, 0.04], [r0 + 0.1, Y - 0.2, 0.04], t); k.face([C[0] - 0.06, e1, 3.5], [B[0] + 0.06, e1, 3.5], [r0 + 0.1, Y - 0.2, 0.04], [r1 - 0.1, Y - 0.2, 0.04], t); k.face([E[0] - 0.1, e1, 0.02], [C[0] - 0.06, e1, 3.5], [r1 - 0.1, Y - 0.2, 0.04], [r1 - 0.1, Y - 0.2, 0.04], t);
      });
      k.group(function () { [[A, B], [B, C], [C, E]].forEach(function (q) { k.rod([q[0][0], e1 + 0.03, q[0][1]], [q[1][0], e1 + 0.03, q[1][1]], 0.035, PIPE, { n: 4 }); }); });
      function on(P, Q, s, t0, h0, h1, box) { var dx = Q[0] - P[0], dz = Q[1] - P[1], l = Math.hypot(dx, dz), nx = -dz / l * 0.03, nz = dx / l * 0.03; function at(f, y) { return [P[0] + dx * f + nx, y, P[1] + dz * f + nz]; } S.lay(at(s, h0), at(t0, h0), at(t0, h1), at(s, h1), box, { cut: true, power: 0.75, c: "#c9cbd6", cell: 9 }); }
      on(B, C, 0.14, 0.86, 7.82, 8.64, [158, 108, 132, 32]); on(A, B, 0.24, 0.82, 7.80, 8.66, [296, 108, 64, 32]); on(C, E, 0.14, 0.86, 7.80, 8.66, [296, 108, 64, 32]);
    })();

    // ---- the roof, the walls round it, the back
    each(4, function (i) { var u0 = i * 9.9, u1 = u0 + 9.9; k.face([u0, 31.0, -1], [u1, 31.0, -1], [u1, 29.8, -D], [u0, 29.8, -D], tar[i * 2 % 3], { cell: 6 }); if (i) k.box(u0 - 0.12, u0 + 0.12, 30.4, 30.44, -D, -1, tar[2], { skip: "left right" }); });
    k.face([39.7, 30.2, -1], [0, 30.2, -1], [0, 32.8, -1], [39.7, 32.8, -1], old, { cell: 7 }); k.face([39.7, 29.6, -D], [39.7, 29.6, -0.4], [39.7, 35, -0.4], [39.7, 35, -D], M.brick("#cfc8bb", { vary: 0.12, mortar: 1 }), { cell: 7 }); k.box(39.7, W, 32.8, 35, -1, -0.4, M.paint("#d3cfc4", { grime: 0.5 }), { skip: "bottom" }); k.box(39.6, W, 35, 35.2, -D, -0.3, sill, { cell: 8 }); k.face([W, 0, 0], [W, 0, -D], [W, 35, -D], [W, 35, 0], old, { cell: 9 }); k.face([0, 0, -D], [0, 0, 0], [0, 31, 0], [0, 31, -D], old, { cell: 9 });
    k.group(function () { var p = [15, -26, 7, 5, 4.4]; k.box(p[0] - 0.4, p[0] + p[2] + 0.4, 30.2, 31.4, p[1] - p[3] - 0.4, p[1] + 0.4, tar[0]); k.box(p[0], p[0] + p[2], 31.4, 31.4 + p[4], p[1] - p[3], p[1], M.metal("#9fa2a1", { rough: 0.6, rib: 0.5 }), { all: true }); [16.9, 20.1].forEach(function (u) { k.lathe([[1.3, 0], [1.3, 0.35], [1.15, 0.38], [0, 0.30]].map(function (q) { return [q[0], q[1] + 31.4 + p[4]]; }), u, p[1] - p[3] / 2, IRON, { n: 11 }); }); k.box(17, 19.4, 30.4, 31.7, -50, -31.4, M.metal("#8f9291", { rough: 0.6 }), { all: true }); k.box(6, 9.5, 30.3, 32.0, -18, -14.5, M.metal("#8b8e8d", { rough: 0.6 }), { all: true }); [[4, -34], [27, -20], [29, -20], [31, -58], [10, -64]].forEach(function (p, i) { k.rod([p[0], 29.8, p[1]], [p[0], 32.0 + i % 2 * 0.8, p[1]], 0.18 + 0.05 * (i % 2), PIPE, { n: 6 }); }); });
    k.side("back", function () { k.wall({ u: [0, W], y: [0, 32.6], m: old, cell: 7, windows: [[4, 0.05], [13, 0.05], [22, 0.25], [31, 0.05]].map(function (q, i) { return { u: q[0], y: 17, w: 3.2, h: 6, frame: frame, blind: i % 2 ? 3 : 1, lit: q[1] }; }) }); k.door({ u: 18, w: 3.4, h: 7, m: brown, frame: BRONZE }); });
    k.face([0.4, 0, -4.2], [W - 0.4, 0, -4.2], [W - 0.4, 29.6, -4.2], [0.4, 29.6, -4.2], M.paint("#0a0a0b"), { cell: 60 });
    k.spot("person", 38.1, -0.9, { turn: 180, pose: "stand" });
  });

  // The corner bank at Dubuque and Washington, two streets of smooth buff stone under one deep cornice. Upstairs large blocks with thin pale joints and plain sashes; below, level grooves and wide bronze windows
  // with upright blinds. A long blue board on Dubuque Street, a stone porch with two round columns on Washington Street, and a box sign with a clock set across the corner.
  T.model("us-bank-corner", { w: 60.9, h: 36.7, d: 68.9, cell: 3 }, function (k) {
    k.plot = [-24, 100, -72, 64];
    var W = 60.9, D = 68.9, TOP = 36.66, SMOOTH = shades("#cbbfae", 0.4), cream = M.paint("#e3d6c3", { rough: 0.95, grime: 0.1 }), CROWN = M.paint("#c0beb6", { rough: 0.6, grime: 0.5 }), UNDER = M.paint("#a39d90", { rough: 0.85, grime: 0.5 }), FRAME = [M.paint("#a39b86", { rough: 0.5, grime: 0.2, metal: 0.15 }), M.paint("#968e7a", { rough: 0.5, grime: 0.2, metal: 0.15 })], BAYS = [M.paint("#908977", { rough: 0.5, grime: 0.25, metal: 0.2 }), M.paint("#857e6d", { rough: 0.5, grime: 0.25, metal: 0.2 })], navy = M.paint("#26336c", { rough: 0.5, grime: 0.2 }), faded = M.paint("#415173", { rough: 0.6, grime: 0.25 }), steel = M.paint("#7d94b4", { rough: 0.55, grime: 0.35 }), slate = M.paint("#3f566f", { rough: 0.5, grime: 0.25 }), black = M.paint("#1c1d21", { rough: 0.5 }), old = M.brick("#94796a", { vary: 0.5 }), tar = ["#8a877f", "#928f87", "#85827a"].map(function (c) { return M.paint(c, { rough: 0.95, grime: 0.7 }); });
    var S = sheet(k, 512, 282, function (c, FACE) {
      var r = T.random(91), B = brush(c), i, j, x, y;
      office(c, 0, 0, 0); office(c, 41, 0, 1); skies(c, 84, 0, T.random(5)); sheens(c, 188, 0);
      // what hangs behind the glass of the ground floor: thin upright slats before a black room, and the three flat shades of the first window, each with a black edge
      hairs(c, r, 258, 0, 252, 22, 7.04, 1.3, "61,60,57", "#11110f"); c.fillStyle = "#0b0b0a"; c.fillRect(258, 24, 100, 22); [[2, 36.4], [38.4, 61.4], [63.4, 98]].forEach(function (p) { B.fade(258 + p[0] + 1.7, 25.4, p[1] - p[0] - 2.2, 21, [[0, "#39372a"], [0.25, "#43412f"], [1, "#3c3a2d"]]); });
      B.fade(258, 48, 100, 24, [[0, "#121314"], [1, "#1c1d1c"]]); c.fillStyle = "rgba(196,192,172,.30)"; c.fillRect(276, 54, 15, 2); c.fillRect(312, 54, 15, 2); c.fillStyle = "rgba(160,158,140,.18)"; c.fillRect(296, 60, 9, 1.3); c.fillRect(330, 60, 9, 1.3); B.fade(360, 48, 100, 24, [[0, "#121314"], [1, "#1a1b1b"]]); c.fillStyle = "rgba(150,152,144,.16)"; c.fillRect(400, 56, 13, 2);
      // the gray growth along the upper edge of the ledge; a dirtier patch for the foot of the wall
      growth(c, r, 0, 78, 196, 12, "88,82,68", 0.55);
      for (i = 0; i < 60; i++) { x = 200 * r(); y = 118 + 26 * r(); B.soft(x, y, 7 + 12 * r(), 2 + 4 * r(), r() < 0.5 ? "104,84,70" : "150,122,104", 0.07 + 0.10 * r()); }
      // plain letters for the boards; the blue of the board; the sign across the corner with its name; the clock
      c.fillStyle = "#f3f4f7"; c.textBaseline = "alphabetic"; c.font = "700 31px " + FACE.plain; c.textAlign = "center"; c.fillText("US Bank", 269, 102, 126);
      B.fade(336, 80, 40, 30, [[0, "#2d3c80"], [0.12, "#28367a"], [1, "#1f2b63"]]); B.fade(462, 48, 48, 24, [[0, "#4a5a7c"], [0.12, "#435375"], [1, "#3d4c6d"]]); B.fade(378, 80, 124, 62, [[0, "#2f3f86"], [1, "#212e69"]]); c.strokeStyle = "rgba(170,188,214,.55)"; c.lineWidth = 1.4; c.strokeRect(379, 81, 122, 60); c.fillStyle = "#f3f4f7"; c.font = "700 27px " + FACE.plain; c.fillText("US Bank", 440, 120, 104);
      c.fillStyle = "#17181b"; c.fillRect(378, 144, 124, 48); c.strokeStyle = "rgba(90,94,102,.5)"; c.lineWidth = 1; c.strokeRect(379.5, 145.5, 121, 45); (function () {
        // seven strokes to a figure: top, upper left, upper right, middle, lower left, lower right, foot
        var on = { 8: "1111111", 4: "0111010", 7: "1010010" }; function fig(d, x) { [[x + 2, 154, x + 12, 154], [x + 1, 156, x, 166], [x + 13, 156, x + 12, 166], [x + 1.6, 168, x + 10.6, 168], [x, 170, x - 1, 180], [x + 12, 170, x + 11, 180], [x, 182, x + 10, 182]].forEach(function (s, e) { c.strokeStyle = on[d][e] === "1" ? "#ff9a3c" : "rgba(70,58,50,.55)"; c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); }); } c.lineWidth = 2.6; c.lineCap = "round"; fig(8, 402); fig(4, 432); fig(7, 454); c.fillStyle = "#ff9a3c"; c.fillRect(422.5, 161, 3, 3); c.fillRect(421.5, 172, 3, 3);
      })();
      // a dark bronze plate with the name, a low plate for the porch
      B.fade(204, 118, 72, 52, [[0, "#645d60"], [1, "#575053"]]); c.fillStyle = "#b9a988"; c.font = "700 14px " + FACE.plain; c.fillText("US Bank", 240, 149, 54); B.fade(204, 172, 72, 26, [[0, "#3e3a35"], [1, "#2d2a27"]]); c.strokeStyle = "#8d8470"; c.lineWidth = 1.5; c.strokeRect(205, 173, 70, 24); c.fillStyle = "#a79c84"; c.font = "700 12px " + FACE.plain; c.fillText("US Bank", 240, 189.5, 50);
      // the pierced stone of the porch: rings side by side, each with four leaf-shaped holes, and a pair of small holes where two rings touch
      c.save(); c.beginPath(); c.rect(280, 118, 52, 60); c.clip(); c.fillStyle = "#c6bbaa"; c.fillRect(280, 118, 52, 60); for (i = 0; i < 26; i++) B.soft(280 + 52 * r(), 118 + 60 * r(), 5 + 7 * r(), 3 + 5 * r(), r() < 0.5 ? "112,98,80" : "224,214,196", 0.16); function hole(x, y, a, l, w) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -w, l, 0); c.quadraticCurveTo(0, w, -l, 0); c.fillStyle = "#221f1b"; c.fill(); c.strokeStyle = "rgba(236,228,212,.55)"; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-l, 1); c.quadraticCurveTo(0, w + 1.4, l, 1); c.stroke(); c.restore(); }
      [0.785, 2.356, 3.927, 5.498].forEach(function (a) { hole(306 + 11.5 * Math.cos(a), 148 + 11.5 * Math.sin(a), a, 8.4, 8); }); [280, 332].forEach(function (v) { hole(v, 136, 1.571, 8, 8.5); hole(v, 160, 1.571, 8, 8.5); }); [126, 170].forEach(function (v) { hole(306, v, 0, 7, 5); }); c.strokeStyle = "rgba(96,84,68,.45)"; c.lineWidth = 1.1; c.beginPath(); c.arc(306, 148, 24.5, 0, 6.3); c.moveTo(309.4, 148); c.arc(306, 148, 3.4, 0, 6.3); c.stroke(); c.restore();
      // small square teeth under the ledge; the leaf on the brackets
      c.fillStyle = "#cabfae"; c.fillRect(336, 114, 40, 9); c.fillStyle = "#5e5446"; for (i = 0; i < 8; i++) c.fillRect(336 + i * 5, 115.5, 2, 6);
      c.fillStyle = "#c9beae"; c.fillRect(336, 126, 38, 66); c.fillStyle = "#b3a795"; c.fillRect(336, 126, 5, 66); c.fillRect(369, 126, 5, 66); c.fillStyle = "#ddd4c5"; c.beginPath(); c.moveTo(355, 188); c.bezierCurveTo(340, 176, 341, 150, 347, 132); c.bezierCurveTo(352, 127, 358, 127, 363, 132); c.bezierCurveTo(369, 150, 370, 176, 355, 188); c.fill(); c.strokeStyle = "rgba(98,86,70,.75)"; c.lineWidth = 1.2; c.stroke(); c.beginPath(); c.moveTo(355, 130); c.lineTo(355, 184); for (i = 0; i < 5; i++) { y = 142 + i * 9; c.moveTo(355, y + 6); c.quadraticCurveTo(349, y + 3, 345.5, y - 4); c.moveTo(355, y + 6); c.quadraticCurveTo(361, y + 3, 364.5, y - 4); } c.stroke();
      // the year cut in the corner stone, the number over the door, three cards
      c.font = "600 21px " + FACE.serif; c.fillStyle = "rgba(236,228,214,.75)"; c.fillText("1911", 31, 169, 56); c.fillStyle = "rgba(92,82,68,.95)"; c.fillText("1911", 30, 168, 56); c.fillStyle = "#e6e5df"; c.font = "700 21px " + FACE.plain; c.fillText("204", 88, 166, 40); c.fillStyle = "rgba(226,225,218,.8)"; c.fillRect(70, 171, 36, 1.6);
      c.fillStyle = "#c9c8c1"; c.fillRect(112, 150, 20, 15); c.fillStyle = "#70747a"; c.fillRect(114, 153, 13, 1.3); c.fillRect(114, 157, 15, 1.3); c.fillRect(114, 161, 9, 1.3); c.fillStyle = "#dddcd6"; c.fillRect(136, 150, 10, 8); c.fillStyle = "rgba(222,221,214,.85)"; [0, 5, 9, 13, 19, 23].forEach(function (v, i) { c.fillRect(150, 150 + v, [26, 18, 22, 14, 24, 17][i], i ? 1.4 : 2.6); });
      // the banking hall through the doors: a pale wall with a wood counter, a dark opening, a plant, lamps in the ceiling
      B.fade(0, 200, 180, 80, [[0, "#6f6a5e"], [0.2, "#a89e88"], [0.62, "#8d8370"], [1, "#574c3e"]]); c.fillStyle = "#efe6cf"; [18, 66, 114, 160].forEach(function (v) { c.fillRect(v, 203, 14, 3); }); c.fillStyle = "#5b432d"; c.fillRect(8, 244, 92, 24); c.fillStyle = "#7c5d40"; c.fillRect(8, 242, 92, 3.4); c.fillStyle = "rgba(30,22,14,.4)"; for (i = 0; i < 6; i++) c.fillRect(22 + i * 15, 247, 1.4, 21); c.fillStyle = "#2b2721"; c.fillRect(118, 222, 24, 50); c.fillStyle = "#4b4437"; c.fillRect(121, 225, 18, 47); c.fillStyle = "#28343e"; c.fillRect(30, 233, 13, 9); c.fillRect(62, 233, 13, 9); B.fade(150, 216, 22, 22, [[0, "#44548c"], [1, "#34427a"]]); c.fillStyle = "#8a4d33"; c.fillRect(152, 262, 12, 12); B.curls(r, 60, 158, 250, 10, 14, "#3f5a34", 1.8, 6); B.curls(r, 40, 158, 248, 9, 12, "#5e7d49", 1.3, 5); B.fade(0, 268, 180, 12, [[0, "#5a5146"], [1, "#3c352d"]]);
      c.textAlign = "left";
    });
    var n = 0; function sheen(a, b, c, d) { S.lay(a, b, c, d, [188 + n++ % 2 * 34, 0, 32, 54], { cut: true, power: 0.3, c: "#7a828c", inset: 1 }); }

    // ---- one street front. U: upstairs windows; G: ground-floor windows [u, width]; shut: stretches of the ground floor hidden by the porch
    // where the upright joints stand, read off the photographs for Dubuque Street: a and b take turns on the long courses, p: between the windows, lines: across the five thin lines; the rest is for the ground floor
    var FRONT = { a: [1.25, 4.56, 7.68, 10.78, 14.66, 18.33, 22.06, 25.79, 28.9, 32.4, 36.0, 40.13, 43.2, 46.2, 50.97, 55.7], b: [2.45, 6.68, 8.64, 12.89, 16.25, 20.41, 23.79, 27.94, 29.8, 33.95, 38.07, 42.33, 44.13, 48.4, 53.66, 57.9], p: [14.6, 22.1, 28.9, 36.0, 43.15, 50.97], lines: [2.83, 6.34, 9.04, 12.65, 16.27, 20.45, 23.79, 28.02, 29.82, 33.9, 38.07, 42.4, 44.15, 48.5, 53.66, 57.95],
        odd: [14.52, 22.25, 36.15, 50.9], even: [], under: [4.91, 7.76, 10.41, 14.0, 18.5, 23.1, 28.27, 31.7, 35.6, 40.3, 44.2, 48.05, 52.6, 57.0], frieze: [4.79, 10.33, 15.04, 18.38, 23.3, 28.0, 32.9, 37.6, 42.3, 46.6, 50.56, 54.66, 57.5] },
      SIDE = { a: [3.5, 7.4, 10.4, 13.0, 16.9, 19.5, 22.4, 26.1, 29.3, 32.3, 36.2, 39.0, 41.8, 45.7, 48.4, 50.95, 54.7, 57.3, 59.95, 63.7, 66.4], b: [1.7, 5.4, 8.8, 11.7, 15.2, 18.2, 20.9, 24.4, 27.7, 30.8, 34.3, 37.6, 40.4, 43.8, 47.1, 49.7, 52.9, 56.0, 58.6, 62.0, 65.2], p: [3.5, 13.0, 22.4, 32.3, 41.8, 50.95, 59.95], lines: [1.7, 5.4, 8.8, 11.7, 15.2, 18.2, 20.9, 24.4, 27.7, 30.8, 34.3, 37.6, 40.4, 43.8, 47.1, 49.7, 52.9, 56.0, 58.6, 62.0, 65.2],
        odd: [9.9, 54.0, 61.5], even: [], under: [4.2, 8.0, 12.1, 16.3, 20.2, 45.8, 50.1, 54.4, 58.9, 63.2], frieze: [4.4, 8.9, 13.2, 17.8, 21.3, 46.0, 50.4, 54.7, 59.3, 63.6] };

    // ---- one street front. U: upstairs windows; G: ground-floor windows [u, width]; more: the doors, and stretches of the ground floor hidden by the porch
    var UY = 18.04, UH = 7.84, UW = 3.5;
    function street(L, U, G, more, e) {
      var J = e ? SIDE : FRONT, uh = U.map(function (u) { return { u: u, y: UY, w: UW, h: UH, deep: 0.3 }; }), gh = G.map(function (g) { return { u: g[0], y: SILL, w: g[1], h: HEAD - SILL }; });
      k.wall({ u: [0, L], y: [16.0, 29.1], o: -0.05, m: SMOOTH[1], reveal: SMOOTH[1], cell: 11, holes: uh });
      k.face([0, 30.5, -0.04], [L, 30.5, -0.04], [L, 33.6, -0.04], [0, 33.6, -0.04], SMOOTH[1], { cell: 11 }); stones(k, 0, L, [[16.26, 17.6, J.b]], [], { ms: [SMOOTH[0], SMOOTH[4]], joint: cream, seed: 4 + e });
      stones(k, 0, L, [[17.6, UY, []]].concat([J.p, [], J.p, [], J.p].map(function (c, i) { return [UY + i * 1.573, UY + (i + 1) * 1.573, c]; }), [[UY + 7.865, UY + 9.438, J.b], [UY + 9.438, 29.07, J.a]]), uh.concat(U.map(function (u) { return { u: u - 0.37, y: 17.6, w: UW + 0.74, h: UY - 17.6 }; })), { ms: SMOOTH, joint: cream, level: 0.06, seed: 3 + e }); stones(k, 0, L, [[30.97, 33.37, J.a]], [], { ms: SMOOTH, joint: cream, seed: 5 + e, cell: 5.23 });
      k.fine(4.9, function () { J.lines.forEach(function (u) { [[29.11, 29.55, 0.05], [29.57, 30.05, 0.08], [30.07, 30.54, 0.11]].forEach(function (p) { tile(k, u - 0.03, u + 0.03, p[0], p[1], p[2], cream); }); }); });
      U.forEach(function (u, i) { k.window({ u: u, y: UY, w: UW, h: UH, kind: "sash", frame: FRAME[0], fw: 0.2, meet: 0.63, deep: 0.3, sill: false, blind: 0, lit: 0.01, hue: 0.4 }, 0); inner(k, u, UY, UW, UH, 0.2, 0.4, -0.205, FRAME[1]); sashes(k, S, { u: u, y: UY, w: UW, h: UH, f: 0.4, meet: 0.63, z: -0.40, room: [(i + e) % 2 * 41, 0, 40, 70], sky: [84 + [1, 0, 2, 0, 1, 2, 0, 1][i] * 34, 0, 32, 54], shade: [0, 0, 0.3, 0, 0, 0, 0.12, 0][(i + e * 3) % 8], power: [0.06, 0.05, 0.05, 0.09, 0.05, 0.06, 0.05, 0.08][i] }); k.box(u - 0.34, u + UW + 0.34, 17.6, UY, -0.28, 0.20, SMOOTH[2]); });
      groundfloor(k, L, gh.concat(more), J, SMOOTH, { joint: cream, up: 0.06, seed: 13 + e });
      k.fine(4.8, function () { each(3, function (i) { var a = L * i / 3, b = L * (i + 1) / 3; S.lay([a, 1.13, 0.03], [b, 1.13, 0.03], [b, 2.26, 0.03], [a, 2.26, 0.03], [0, 118, 200, 26], { cut: true, c: "#96816e" }); }); });
      G.forEach(function (g, i) { var big = g[1] > 5; bay(k, S, { u: g[0], y: SILL, w: g[1], h: HEAD - SILL, bar: BAR, cuts: big ? [g[0] + 3.58, g[0] + 5.92] : [], back: g[2] ? [258, 24, 100, 22] : big ? [258, 0, 252, 22] : [258 + i * 30, 0, 91, 22], top: big ? (i + e) % 2 ? [360, 48, 100, 24] : [258, 48, 100, 24] : [330, 48, 28, 24], frame: BAYS, sheen: sheen }); });
    }
    street(W, [2.7, 9.0, 16.6, 24.15, 30.2, 38.3, 44.45, 53.95], [[2.9, 9.51, true], [16.63, 3.54], [24.33, 9.51], [38.47, 9.51], [53.83, 3.54]], [], 0);
    var pa = 23.1, pb = 25.9, qa = 39.1, qb = 41.9, da = 27.9, db = 36.9, PT = 12.1;
    k.side("right", function (L) { street(L, [7.0, 15.5, 25.9, 35.2, 45.0, 53.4, 63.0], [[3.55, 3.54], [12.65, 9.51], [42.5, 9.5], [55.95, 3.54], [63.45, 3.54]], [{ u: da, y: 0, w: db - da, h: PT, deep: 0.8 }, { u: pa, y: 0, w: pb - pa, h: 12.45, bare: true }, { u: qa, y: 0, w: qb - qa, h: 12.45, bare: true }], 1); });

    // ---- the mouldings that run round both streets
    var both = [[0, 0], [W, 0], [W, -D]], west = [[0, 0], [W, 0], [W, -pa + 0.1]], east = [[W, -qb - 0.1], [W, -D]], q = { ends: false, cell: 8.8 }, porch = 3.1, round = [[0, 0], [W, 0], [W, -pa + 0.05], [W + porch, -pa + 0.05], [W + porch, -qb - 0.05], [W, -qb - 0.05], [W, -D]];
    ledge(k, round, { ends: false, cell: 8.8, cuts: [[6.94, 12.0, 16.12, 19.9, 24.0, 28.9, 33.65, 38.6, 43.6, 48.4, 54.05, 58.8]], seed: 41 });
    [west, east].forEach(function (p, i) { fillets(k, p, SMOOTH[2], q); base(k, p, SMOOTH, { ends: false, cell: 8.8, joint: cream, plinth: true, band: i ? [] : [[4.2, 8.6, 13.02, 17.8, 22.6, 27.4, 32.2, 37.0, 41.7, 46.4, 51.3, 56.0]], low: i ? [] : [[3.1, 7.68, 12.6, 16.67, 20.4, 24.4, 29.17, 33.9, 38.6, 43.2, 47.6, 52.2, 56.4]], seed: 51 + i * 9 }); });
    mould(k, both, [[-0.02, 29.08], [0.02, 29.09], [0.02, 29.55], [0.05, 29.56], [0.05, 30.05], [0.08, 30.06], [0.08, 30.54], [0.12, 30.58], [0.20, 30.72], [0.20, 30.84], [0, 30.94]], SMOOTH[0], q);
    // gray growth creeps along the upper edge of the ledge, from fifteen feet beside the neighbor on
    S.flat(15, 38.4, 15.74, 16.09, 1.03, [0, 78, 196, 12], { cut: true, c: "#6f6858" }); S.flat(38.4, W + 1, 15.74, 16.09, 1.03, [196, 78, -196, 12], { cut: true, c: "#6f6858", inset: -0.1 }); k.side("right", function (L) { S.flat(-1, pa - 1, 15.74, 16.09, 1.03, [0, 78, 196, 12], { cut: true, c: "#6f6858" }); S.flat(pa - 0.9, qb + 0.9, 15.74, 16.09, porch + 1.03, [150, 78, -140, 12], { cut: true, c: "#6f6858", inset: -0.1 }); S.flat(qb + 1, L, 15.74, 16.09, 1.03, [0, 78, 196, 12], { cut: true, c: "#6f6858" }); });

    // ---- the cornice: a bed moulding, square blocks under a deep flat eave, a pale face and a gutter with a hollow curve
    var eave = [[3.8, -0.02], [3.8, 0], [W, 0], [W, -D + 3.8], [W - 0.02, -D + 3.8]], ce = { ends: false, cell: 9.2 };
    mould(k, both, [[0, 33.40], [0.10, 33.42], [0.16, 33.54], [0.28, 33.64], [0.30, 33.76], [0.05, 33.80], [0.05, 34.45]], UNDER, ce); mould(k, eave, [[0.0, 34.45], [2.62, 34.45]], UNDER, ce); mould(k, eave, [[2.62, 34.45], [2.62, 35.12], [2.74, 35.16], [2.74, 35.28]], M.paint("#cbcac3", { rough: 0.6, grime: 0.4 }), ce);
    mould(k, eave, [[2.74, 35.28], [2.96, 35.33], [3.00, 35.50], [3.12, 35.66], [3.36, 35.82], [3.62, 35.92], [3.66, 36.04], [3.80, 36.06], [3.80, 36.36], [3.72, 36.44], [0, 36.66]], CROWN, ce);
    k.fine(5.4, function () {
      function blocks(from, to, count) { each(count, function (i) { var u = mix(from, to, i / (count - 1)); k.group(function () { k.box(u - 0.42, u + 0.42, 33.66, 34.30, 0.04, 2.0, UNDER, { skip: "top" }); }); k.group(function () { k.box(u - 0.48, u + 0.48, 34.30, 34.44, 0.04, 2.08, CROWN, { skip: "top" }); }); }); } blocks(3.3, 60.6, 30); k.side("right", function () { blocks(0.9, 66.4, 33); });
    });
    k.face([0, 33.4, -0.01], [4.2, 33.4, -0.01], [4.2, TOP, -0.01], [0, TOP, -0.01], SMOOTH[1]);

    // ---- the long blue board on Dubuque Street
    k.box(22.15, 53.6, 13.32, 15.02, 0, 0.2, faded, { skip: "front", cell: 5 }); S.flat(22.15, 53.6, 13.32, 15.02, 0.2, [462, 48, 48, 24], { power: 0.12, c: "#415173", cell: 3.6 }); S.flat(33.75, 38.35, 13.73, 14.61, 0.23, [204, 79, 130, 25], { cut: true, power: 0.6, c: "#c9ccd8" });
    // bronze plates on both sides of the corner, a camera at each end
    function eye(u, y) { k.group(function () { k.box(u - 0.13, u + 0.13, y, y + 0.24, 0, 0.36, M.paint("#d5d6d2")); k.ball([u, y - 0.12, 0.30], 0.18, M.paint("#c3c5c4", { rough: 0.3 }), { n: 8 }); }); }
    // each plate lies in a raised frame of pale stone that stands on the sill band
    function plate(a, b) { k.group(function () { var y0 = SILL, y1 = 5.55, t = 0.33; k.box(a, a + t, y0, y1, 0, 0.10, sash, { skip: "" }); k.box(b - t, b, y0, y1, 0, 0.10, sash, { skip: "" }); k.box(a + t, b - t, y1 - t, y1, 0, 0.10, sash, { skip: "left right" }); k.box(a + t, b - t, y0, y0 + t, 0, 0.10, sash, { skip: "left right" }); }); S.flat(a + 0.33, b - 0.33, 3.28, 5.22, 0.05, [204, 118, 72, 52], { c: "#5f585b" }); }
    var sash = M.paint("#d0c6b7", { rough: 0.9, grime: 0.25 }); plate(57.5, 60.65); eye(1.75, 10.8);
    k.side("right", function () { plate(0.25, 3.28); S.flat(0.95, 3.0, 0.36, 1.0, 0.135, [0, 148, 60, 26], { cut: true, c: "#8b7d6b" }); eye(2.72, 10.3); eye(60.1, 10.5); });

    // ---- the box sign across the corner. o runs out from the corner along the diagonal; u crosses it
    (function () {
      function arm(y0, y1, t) { var h = 0.5, s = Math.SQRT1_2, m = 0.95 - 2 * h * s, P = [[-2.6, 0], [-2.6, 0.95], [m, 0.95], [(t - h) * s, (t + h) * s], [(t + h) * s, (t - h) * s], [0.95, m], [0.95, -2.6], [0, -2.6], [0, 0]]; k.extrude(P.map(function (p) { return [W + p[0], p[1]]; }), "y", y0, y1, steel); }
      k.fine(2.3, function () { arm(21.55, 22.5, 4.2); arm(16.36, 17.18, 4.6); });
      k.at({ at: [W, 0, 0], turn: 45 }, function () {
        k.fine(2.31, function () { k.box(-0.42, 0.42, 17.18, 21.55, 0.35, 1.2, steel, { skip: "top bottom" }); k.box(-0.75, 0.75, 19.35, 21.8, 1.1, 5.85, steel, { all: true }); k.box(-0.87, 0.87, 17.2, 19.32, 1.12, 6.25, slate, { all: true }); });
        [[-1, "l"], [1, "r"]].forEach(function (e) { var s = e[0]; function put(d, a, b, y0, y1, p, o) { if (s < 0) S.lay([-d, y0, a], [-d, y0, b], [-d, y1, b], [-d, y1, a], p, o); else S.lay([d, y0, b], [d, y0, a], [d, y1, a], [d, y1, b], p, o); } put(0.765, 1.3, 5.68, 19.47, 21.66, [378, 80, 124, 62], { power: 0.42, c: "#3a4a8e", cell: 2.4 }); put(0.885, 1.22, 6.15, 17.3, 19.22, [378, 144, 124, 48], { power: 0.55, c: "#3b2a1d", cell: 2.4 }); });
        k.group(function () { k.box(-0.14, 0.14, 16.86, 17.2, 4.95, 5.4, PIPE); });
      });
      k.halo(W + 2.6, 20.6, 2.6, 3.2, "#7f92d8", 0.08); k.halo(W + 2.9, 18.3, 2.9, 2.2, "#ff9a3c", 0.07);
    })();

    // ---- the porch on Washington Street
    k.side("right", function () {
      var mid = (pa + qb) / 2, fo = 3.0, i;
      [[pa, pb], [qa, qb]].forEach(function (p, e) {
        k.fine(3.4 + e * 0.02, function () {
          k.group(function () { k.box(p[0] + 0.05, p[1] - 0.05, 0, HEAD, 0, fo - 0.05, JOINT, { skip: "top bottom" }); COURSES.forEach(function (r, j) { k.box(p[0], p[1], r[0] + 0.033, r[1] - 0.033, 0, fo, SMOOTH[(j * 2 + e) % 5], { skip: "" }); }); k.box(p[0], p[1], 1.1, 2.28, 0, fo, SMOOTH[(e + 2) % 5]); }); k.box(p[0] - 0.14, p[1] + 0.14, 2.30, 2.92, 0, fo + 0.14, SMOOTH[0]); k.box(p[0] - 0.14, p[1] + 0.14, 0, 1.08, 0, fo + 0.14, FOOT[4]);
          k.box(p[0], p[1], HEAD, 15.2, 0, fo - 0.16, SMOOTH[2]);
        });
        // a scrolled bracket with a leaf holds the ledge over each pier
        var c = (p[0] + p[1]) / 2, z = fo - 0.18, prof = [[0, 12.79], [0.16, 12.79], [0.30, 12.93], [0.32, 13.17], [0.22, 13.37], [0.26, 13.77], [0.38, 14.27], [0.58, 14.67], [0.70, 14.91], [0.70, 15.15], [0, 15.15]]; k.group(function () { k.extrude(prof.map(function (v) { return [z + v[0], v[1]]; }), "u", c - 0.78, c + 0.78, SMOOTH[1]); k.rod([c - 0.84, 14.79, z + 0.42], [c + 0.84, 14.79, z + 0.42], 0.27, SMOOTH[0], { n: 9, caps: true }); k.rod([c - 0.82, 13.03, z + 0.16], [c + 0.82, 13.03, z + 0.16], 0.17, SMOOTH[0], { n: 8, caps: true }); });
        (function () { var L = [[0.33, 13.19], [0.24, 13.37], [0.28, 13.77], [0.40, 14.27], [0.60, 14.67], [0.72, 14.89]], a = L[0][1], b = L[5][1]; for (i = 0; i < 5; i++) { var A = L[i], E = L[i + 1], y0 = 126 + 66 * (b - E[1]) / (b - a), y1 = 126 + 66 * (b - A[1]) / (b - a); S.lay([c - 0.62, A[1], z + A[0]], [c + 0.62, A[1], z + A[0]], [c + 0.62, E[1], z + E[0]], [c - 0.62, E[1], z + E[0]], [336, y0, 38, y1 - y0], { c: "#c0b5a4", inset: 0, cell: 3 }); } })();
      });
      // two round columns, the beam they carry, the blue board on it
      [27.45, 37.55].forEach(function (u, e) {
        k.fine(3.9 + e * 0.02, function () { k.group(function () { k.box(u - 1.32, u + 1.32, 0, 0.36, 0.3, 2.94, SMOOTH[3], { all: true }); k.lathe([[1.20, 0.36], [1.30, 0.44], [1.31, 0.58], [1.22, 0.70], [1.10, 0.74], [1.10, 0.84], [1.02, 0.92]], u, 1.62, SMOOTH[e ? 2 : 0], { n: 18 }); }); k.lathe([[1.02, 0.92], [1.01, 4.2], [0.97, 7.6], [0.89, 11.0]], u, 1.62, SMOOTH[e ? 2 : 0], { n: 18 }); k.group(function () { k.lathe([[0.89, 11.0], [0.98, 11.03], [0.98, 11.14], [0.90, 11.18], [0.90, 11.46], [1.02, 11.54], [1.14, 11.72], [1.14, 11.78]], u, 1.62, SMOOTH[1], { n: 18 }); k.box(u - 1.2, u + 1.2, 11.78, PT, 0.42, 2.82, SMOOTH[2], { all: true, skip: "top" }); }); });
      });
      k.fine(2.7, function () {
        k.box(pb, qa, PT, 13.46, 0, 2.7, SMOOTH[0], { skip: "left right top" }); k.box(pb, qa, 13.46, 13.56, 2.5, 2.82, SMOOTH[2], { skip: "left right" }); k.face([pb, 13.5, 2.62], [qa, 13.5, 2.62], [qa, 15.2, 2.62], [pb, 15.2, 2.62], SMOOTH[1]);
      });
      k.box(26.35, 38.75, 13.62, 15.0, 2.6, 2.80, navy, { skip: "front", cell: 5 }); S.flat(26.35, 38.75, 13.62, 15.0, 2.80, [336, 80, 40, 30], { power: 0.24, c: "#25326f", cell: 3.6 }); S.flat(30.4, 34.7, 13.80, 14.80, 2.815, [204, 76, 130, 30], { cut: true, power: 0.75, c: "#c9ccd8" });
      each(5, function (i) { S.flat(pb + 2.64 * i, pb + 2.64 * (i + 1), 15.04, 15.36, 2.98, [336, 114, 40, 9], { c: "#9d9282" }); });
      // on top a low wall of pierced stone between two blocks
      k.face([pa, 16.26, 0], [pa, 16.26, fo + 0.1], [qb, 16.26, fo + 0.1], [qb, 16.26, 0], tar[0]);
      k.fine(2.62, function () { [[pa - 0.05, pb + 0.02], [qa - 0.02, qb + 0.05]].forEach(function (p) { k.box(p[0], p[1], 16.2, 18.30, 0, fo + 0.1, SMOOTH[2]); k.box(p[0] - 0.12, p[1] + 0.12, 18.30, 18.56, 0, fo + 0.22, SMOOTH[4], { skip: "" }); }); k.box(pb, qa, 16.2, 16.44, 2.55, fo, SMOOTH[1], { skip: "left right" }); k.box(pb, qa, 18.20, 18.46, 2.5, fo + 0.06, SMOOTH[4], { skip: "left right", all: true }); k.face([qa, 16.2, 2.62], [pb, 16.2, 2.62], [pb, 18.3, 2.62], [qa, 18.3, 2.62], SMOOTH[1]); });
      each(8, function (i) { var g = (qa - pb) / 8; S.flat(pb + g * i, pb + g * (i + 1), 16.44, 18.20, fo - 0.06, [280, 118, 52, 60], { c: "#8d8270", cell: 3.1 }); });
      S.flat(qa + 0.14, qb - 0.14, 3.42, 4.32, fo + 0.02, [204, 172, 72, 26], { c: "#38342f" }); k.at({ at: [qb, 0, 0], turn: 90 }, function () { k.box(-1.5, -1.1, 6.1, 6.8, 0, 0.12, black); });

      // the doors: dark bronze, three bays under a high pane with the number; behind them the banking hall, dim at night
      var zz = -0.87, bar = 7.95, up = 8.3, ux = [da + 0.02, 31.05, 33.75, db - 0.02], bz = M.paint("#3a352e", { rough: 0.45, metal: 0.4, grime: 0.2 });
      k.group(function () {
        ux.forEach(function (u, j) { k.box(u - (j ? 0.11 : 0), u + (j < 3 ? 0.11 : 0), 0.05, PT, zz - 0.25, zz + 0.06, bz, { skip: "top bottom" }); }); k.box(da, db, bar, up, zz - 0.25, zz + 0.08, bz, { skip: "left right" }); k.box(da, db, PT - 0.2, PT, zz - 0.25, zz + 0.06, bz, { skip: "left right top" }); k.box(da, db, 0.0, 0.08, zz - 0.3, zz + 0.4, IRON, { skip: "left right bottom" });
        each(3, function (j) { var a = ux[j] + 0.13, b = ux[j + 1] - 0.13; [[a, a + 0.24], [b - 0.24, b]].forEach(function (v) { k.box(v[0], v[1], 0.1, bar, zz - 0.2, zz, bz, { skip: "top bottom" }); }); k.box(a + 0.24, b - 0.24, 0.1, 0.72, zz - 0.2, zz, bz, { skip: "left right" }); k.box(a + 0.24, b - 0.24, bar - 0.3, bar, zz - 0.2, zz, bz, { skip: "left right top" }); if (j) { k.rod([a + 0.2, 3.3, zz + 0.16], [b - 0.2, 3.3, zz + 0.16], 0.05, PIPE, { n: 5 }); } });
      });
      each(3, function (j) { var a = ux[j] + 0.37, b = ux[j + 1] - 0.37; sheen([a, 0.72, zz - 0.08], [b, 0.72, zz - 0.08], [b, bar - 0.3, zz - 0.08], [a, bar - 0.3, zz - 0.08]); sheen([ux[j] + 0.11, up, zz - 0.08], [ux[j + 1] - 0.11, up, zz - 0.08], [ux[j + 1] - 0.11, PT - 0.2, zz - 0.08], [ux[j] + 0.11, PT - 0.2, zz - 0.08]); });
      S.flat(31.7, 33.2, 9.2, 10.1, zz - 0.04, [66, 146, 44, 28], { cut: true, power: 0.4, c: "#bfbeb8" }); S.flat(29.35, 30.15, 4.4, 5.0, zz - 0.04, [111, 149, 22, 17], { cut: true, power: 0.16, c: "#a9a8a2" }); S.flat(31.75, 32.95, 3.95, 5.1, zz - 0.04, [149, 149, 28, 27], { cut: true, power: 0.16, c: "#a9a8a2" }); S.flat(34.95, 35.4, 4.9, 5.25, zz - 0.04, [135, 149, 12, 10], { cut: true, power: 0.16, c: "#a9a8a2" });
      var hz = -9.5, hh = 10.4, plaster = M.paint("#a89f8d", { rough: 0.9 }); k.fine(2.9, function () {
        S.flat(da - 3, db + 3, 0, hh, hz, [0, 200, 180, 80], { power: 0.10, c: "#8d836f", cell: 3 }); k.face([da - 3, 0.05, zz - 0.3], [db + 3, 0.05, zz - 0.3], [db + 3, 0.05, hz], [da - 3, 0.05, hz], M.paint("#6f675b", { rough: 0.5 })); k.face([da - 3, hh, hz], [db + 3, hh, hz], [db + 3, hh, zz - 0.3], [da - 3, hh, zz - 0.3], M.paint("#b8b1a2")); k.face([da - 3, 0, zz - 0.3], [da - 3, 0, hz], [da - 3, hh, hz], [da - 3, hh, zz - 0.3], plaster); k.face([db + 3, 0, hz], [db + 3, 0, zz - 0.3], [db + 3, hh, zz - 0.3], [db + 3, hh, hz], plaster); [[da - 3, da], [db, db + 3]].forEach(function (p) { k.face([p[1], 0, zz - 0.3], [p[0], 0, zz - 0.3], [p[0], hh, zz - 0.3], [p[1], hh, zz - 0.3], black, { cell: 9 }); }); k.face([da, hh, zz - 0.3], [db, hh, zz - 0.3], [db, PT, zz - 0.7], [da, PT, zz - 0.7], black, { cell: 9 });
      });
      k.light(30.4, 9.6, -4.6, "#ffe3b4", 0.24, { r: 0.3 }); k.light(35.4, 9.6, -6.4, "#ffe3b4", 0.18, { r: 0.3 });
      // a round lamp in the ceiling of the porch
      k.group(function () { k.lathe([[0, 11.84], [0.42, 11.88], [0.50, 11.98], [0.50, 12.08]], mid, 1.3, M.light("#ffe2b0", 2.2), { n: 12 }); k.lathe([[0.54, 12.02], [0.58, 12.1]], mid, 1.3, bz, { n: 12 }); }); k.light(mid, 11.5, 1.3, "#ffdca6", 0.42, { down: true, r: 0.3 }); k.halo(mid, 11.8, 1.5, 1.7, "#ffdca6", 0.14);
    });

    // ---- the roof, the back, the walls beside the neighbors
    each(5, function (i) { var u0 = 0.8 + i * 11.86, u1 = u0 + 11.86; k.face([u0, 35.2, -0.8], [u1, 35.2, -0.8], [u1, 34.7, -D + 0.8], [u0, 34.7, -D + 0.8], tar[i * 2 % 3], { cell: 9 }); if (i) k.box(u0 - 0.1, u0 + 0.1, 35.0, 35.24, -D + 0.8, -0.8, tar[1], { skip: "left right bottom", cell: 9 }); });
    (function () { var a = SMOOTH[3], b = CROWN; k.face([0, TOP, 0], [W, TOP, 0], [W, TOP, -0.8], [0, TOP, -0.8], b, { cell: 7 }); k.face([W - 0.8, TOP, 0], [W, TOP, 0], [W, TOP, -D], [W - 0.8, TOP, -D], b, { cell: 7 }); k.face([0, TOP, 0], [0.8, TOP, 0], [0.8, TOP, -D], [0, TOP, -D], b, { cell: 7 }); k.face([0, TOP, -D + 0.8], [W, TOP, -D + 0.8], [W, TOP, -D], [0, TOP, -D], b, { cell: 7 }); k.face([W, 34.6, -0.8], [0, 34.6, -0.8], [0, TOP, -0.8], [W, TOP, -0.8], a, { cell: 7 }); k.face([W - 0.8, 34.6, -D], [W - 0.8, 34.6, 0], [W - 0.8, TOP, 0], [W - 0.8, TOP, -D], a, { cell: 7 }); k.face([0.8, 34.6, 0], [0.8, 34.6, -D], [0.8, TOP, -D], [0.8, TOP, 0], a, { cell: 7 }); k.face([0, 34.6, -D + 0.8], [W, 34.6, -D + 0.8], [W, TOP, -D + 0.8], [0, TOP, -D + 0.8], a, { cell: 7 }); })();
    k.face([0, 0, -D], [0, 0, 0], [0, TOP, 0], [0, TOP, -D], M.brick("#bfb4a3", { vary: 0.16, mortar: 1 }), { cell: 11 });
    k.group(function () {
      var M1 = M.metal("#a6a9a8", { rough: 0.6, rib: 0.5 }), M2 = M.metal("#8f9291", { rough: 0.6 }); [[14, -30, 9, 6, 4.6], [36, -40, 11, 6.5, 5.0]].forEach(function (p) { k.box(p[0] - 0.4, p[0] + p[2] + 0.4, 34.9, 35.9, p[1] - p[3] - 0.4, p[1] + 0.4, tar[2]); k.box(p[0], p[0] + p[2], 35.9, 35.9 + p[4], p[1] - p[3], p[1], M1, { all: true }); [0.28, 0.72].forEach(function (f) { k.lathe([[1.4, 0], [1.4, 0.35], [1.2, 0.38], [0, 0.30]].map(function (q) { return [q[0], q[1] + 35.9 + p[4]]; }), p[0] + p[2] * f, p[1] - p[3] / 2, IRON, { n: 11 }); }); });
      k.box(16, 18.2, 35.1, 36.5, -52, -36, M2, { all: true }); k.box(47, 51.5, 35.0, 37.6, -22, -17, M2, { all: true }); k.box(8, 11, 34.8, 36.0, -58, -54.6, M2, { all: true }); [[25, -14], [27, -14], [30, -55], [52, -48], [9, -20]].forEach(function (p, i) { k.rod([p[0], 34.8, p[1]], [p[0], 37.0 + i % 2 * 0.7, p[1]], 0.18 + 0.05 * (i % 2), PIPE, { n: 6 }); });
    });
    k.side("back", function () { k.wall({ u: [0, W], y: [0, TOP], m: old, cell: 13, windows: [[9, 0.05], [21, 0.25], [34, 0.05], [47, 0.05]].map(function (q, i) { return { u: q[0], y: 19, w: 3.3, h: 6.6, frame: FRAME[1], blind: i % 2 ? 3 : 1, lit: q[1] }; }) }); k.door({ u: 28, w: 3.6, h: 7.2, m: M.paint("#5d5b55"), frame: BRONZE }); });
    k.face([0.5, 0, -4.4], [W - 0.5, 0, -4.4], [W - 0.5, 34.5, -4.4], [0.5, 34.5, -4.4], M.paint("#0a0a0b"), { cell: 60 }); k.face([W - 1.4, 13, -0.6], [W - 1.4, 13, -D + 0.6], [W - 1.4, 34.5, -D + 0.6], [W - 1.4, 34.5, -0.6], M.paint("#0a0a0b"), { cell: 60 });
    k.spot("person", 47.6, 4.6, { turn: 90, pose: "walk" });
  });
})();
