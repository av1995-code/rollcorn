// What stands along the edge of the field, out past the stadium: floodlights, fences, benches, bleachers and the rest of the
// gear a big football program leaves on its sidelines. All of it plain: no names, letters, logos or marks.
// The field lies in front (o above 0). Poles stand at u = 0, o = 0, as the street lamps do; everything else runs from u = 0 to w.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- small parts these pieces share
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  // Light from the banks across the field: a strong cool one, high on the left, and a weaker one on the right. The game lights the
  // ground itself, so the ground is left out of the tracing (its only point is far away). far: for tall things, move them back.
  // up: raise them too, so that both ends of a long piece are lit alike and it joins on to its own copy
  function field(k, u, o, much, far, up) {
    var f = far || 1, p = (much === undefined ? 1 : much) * f * f, r = { r: up ? 4 * f : 4 }; k.plot = [0, 0, 900, 900];
    k.light(u - 32 * f, 60 * (up || (far ? 1.6 : 1)), o + 62 * f, "#f2f5ff", 66 * p, r); k.light(u + 58 * f, 36 * (up || (far ? 1.4 : 1)), o + 58 * f, "#dfe8ff", 24 * p, r);
  }
  // A lamp you can look into. Its light is left to a k.light beside it, which is smoother than waiting for rays to find it
  function bulb(c, power, more) { var m = M.light(c, power, more); m.emit = null; return m; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  // A square-cut bar from a to b, h deep (up and down) and t thick. ends: true to close them
  function beam(k, a, b, h, t, m, ends) {
    var e = k.unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = k.unit(cross(e, Math.abs(e[1]) > 0.94 ? [0, 0, -1] : [0, 1, 0])), n = cross(s, e);
    function p(q, y, z) { return [q[0] + n[0] * y * h / 2 + s[0] * z * t / 2, q[1] + n[1] * y * h / 2 + s[1] * z * t / 2, q[2] + n[2] * y * h / 2 + s[2] * z * t / 2]; }
    k.face(p(a, -1, 1), p(b, -1, 1), p(b, 1, 1), p(a, 1, 1), m); k.face(p(b, -1, -1), p(a, -1, -1), p(a, 1, -1), p(b, 1, -1), m); k.face(p(a, 1, 1), p(b, 1, 1), p(b, 1, -1), p(a, 1, -1), m); k.face(p(a, -1, -1), p(b, -1, -1), p(b, -1, 1), p(a, -1, 1), m);
    if (ends) { k.face(p(a, -1, -1), p(a, -1, 1), p(a, 1, 1), p(a, 1, -1), m); k.face(p(b, -1, 1), p(b, -1, -1), p(b, 1, -1), p(b, 1, 1), m); }
  }
  // An open sheet over rows of points, like k.loft, but its weave starts at x (a cloth has a seam every 3.3 ft, the first at 1.6)
  function sheet(k, rows, m, x) {
    var n = rows.length, w = rows[0].length, ix = [], d = 0; rows.forEach(function (r, i) { var a = x; r.forEach(function (p, j) { var l = r[Math.max(0, j - 1)], q = r[Math.min(w - 1, j + 1)], e = rows[Math.max(0, i - 1)][j], f = rows[Math.min(n - 1, i + 1)][j]; if (j) a += Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]); ix.push(k.vert(p, k.unit(cross([q[0] - l[0], q[1] - l[1], q[2] - l[2]], [f[0] - e[0], f[1] - e[1], f[2] - e[2]])), m, [a, d])); }); if (i < n - 1) d += Math.hypot(rows[i + 1][0][0] - r[0][0], rows[i + 1][0][1] - r[0][1], rows[i + 1][0][2] - r[0][2]); });
    for (var i = 0; i < n - 1; i++) for (var j = 0; j < w - 1; j++) { var v = i * w + j; k.tri(ix[v], ix[v + 1], ix[v + w + 1]); k.tri(ix[v], ix[v + w + 1], ix[v + w]); }
  }
  // A tuft of long grass, where no mower reaches: loose blades, some up, some fallen over. s: how tall, n: how thick
  function tuft(k, u, o, s, n, m) {
    k.group(function () { each((n || 2) * 7, function () {
      var a = k.rnd() * 6.2832, c = Math.sin(a), d = Math.cos(a), g = k.rnd(), r = s * 0.42 * g * g, h = s * (0.35 + 0.75 * k.rnd()) * (1 - 0.35 * g), l = s * k.between(0.05, 0.55) * (0.5 + g), w = 0.026 + 0.022 * s, x = u + c * r, z = o + d * r, b = k.rnd() * 3.1416, e = Math.cos(b) * w, f = Math.sin(b) * w, nn = k.unit([c * 0.3, 0.75, d * 0.3 + 0.5]), t = [0.4, 1.2];
      var p = k.vert([x - e, -0.04, z - f], nn, m, t), q = k.vert([x + e, -0.04, z + f], nn, m, t), v = k.vert([x + c * l, h, z + d * l], nn, m, t); k.tri(p, q, v);
    }); });
  }
  var STRAW = function () { return [M.cloth("#465225", { through: 0.5 }), M.cloth("#6d6640", { through: 0.5 }), M.cloth("#3d4a22", { through: 0.5 })]; };
  // Rough grass along the foot of a fence: thin in places, thick in others
  function verge(k, u0, u1, n, m) { var u = u0; each(n, function (i) { u += (u1 - u0) / n * k.between(0.3, 1.7); if (u > u1) return; var s = k.rnd() < 0.3 ? k.between(0.8, 1.35) : k.between(0.3, 0.62); tuft(k, u, k.between(-0.34, 0.36), s, s > 0.7 ? 2 : 1, k.pick(m)); }); }

  // Soft dark ground round the foot of things, where their own bulk keeps the light off. It is a cut-out laid flat on the grass, face
  // down, so that no light falls on it to shine back.
  // list: [[u, o, half its width, half its depth, how dark], ...] for round patches that fade to nothing at that size; a sixth value
  // squares a patch off, with an edge that many feet soft. rect: [u0, u1, o0, o1] when the patches must run on into the next copy
  function shade(k, list, rect) {
    var b = rect || list.reduce(function (r, q) { var g = q[5] || 0; return [Math.min(r[0], q[0] - q[2] - g), Math.max(r[1], q[0] + q[2] + g), Math.min(r[2], q[1] - q[3] - g), Math.max(r[3], q[1] + q[3] + g)]; }, [99, -99, 99, -99]), W = b[1] - b[0], H = b[3] - b[2];
    k.sign({ cut: true, u: b[0], y: 0, w: W, h: H, res: Math.max(5, Math.min(9, 150 / W)), cell: 60, color: "#000000", plane: function (a, c) { return [a, 0.03, b[2] + c]; }, draw: function (c, w, h) {
      var x = w / W, y = h / H; list.forEach(function (q) {
        c.save(); c.translate((q[0] - b[0]) * x, h - (q[1] - b[2]) * y);
        if (q[5]) { c.fillStyle = "rgba(0,0,0," + (1 - Math.pow(1 - q[4], 1 / 9)).toFixed(4) + ")"; for (var i = 0; i < 9; i++) { var g = (i - 4) / 4 * q[5]; c.fillRect((-q[2] - g) * x, (-q[3] - g) * y, (q[2] + g) * 2 * x, (q[3] + g) * 2 * y); } }
        else { c.scale(q[2] * x, q[3] * y); var a = c.createRadialGradient(0, 0, 0, 0, 0, 1); [[0, 1], [0.40, 0.94], [0.58, 0.62], [0.78, 0.24], [1, 0]].forEach(function (t) { a.addColorStop(t[0], "rgba(0,0,0," + (q[4] * t[1]).toFixed(3) + ")"); }); c.fillStyle = a; c.fillRect(-1, -1, 2, 2); }
        c.restore(); });
    } });
  }

  // One round floodlight, hung in a yoke below an arm. (u, y, o): the middle of its face. q: turn and lean (degrees: which way it looks, and how far down),
  // up (feet to the arm above), body (its outline from back to front, as [radius, feet forward]), visor (how long), lens and ring (what it shines with), color and cast (the light it throws)
  function flood(k, u, y, o, q, m) {
    k.at({ at: [u, y, o], turn: q.turn }, function () {
      k.group(function () {
        [-1.09, 1.09].forEach(function (s) { k.box(s - 0.03, s + 0.03, -0.12, q.up, -0.10, 0.10, m.steel, { all: true, skip: "top bottom" }); }); k.box(-1.12, 1.12, q.up - 0.06, q.up, -0.10, 0.10, m.steel, { all: true, skip: "left right" });
        k.tube([[0.25, 0.32, -0.95], [0.52, 0.78, -0.85], [0.42, q.up, -0.4]], 0.04, m.wire || m.shell, { n: 3, caps: false });
      });
      k.at({ lean: q.lean }, function () {
        if (q.lens) { k.halo(0, -0.1, 1.2, 1.9, q.color, 0.05); k.light(0, -0.1, 1.2, q.color, q.cast === undefined ? 0.05 : q.cast, { r: 0.5 }); }
        k.at({ lean: 90 }, function () {                   // from here on, up is the way the lamp looks, and 180 degrees is its top
          k.group(function () { k.lathe(q.body, 0, 0, m.shell, { n: 10 }); }); k.lathe([[1.0, -0.02], [1.05, 0.02], [1.05, 0.12], [0.95, 0.12]], 0, 0, m.shell, { n: 10 });
          k.lathe([[0.95, 0.10], [0.66, -0.06]], 0, 0, q.ring || m.shell, { n: 10 }); k.lathe([[0.66, -0.06], [0, -0.10]], 0, 0, q.lens || m.out, { n: 10 });
          if (!q.visor) return; var a = [], b = [], a2 = [], b2 = [];
          each(9, function (j) { var t = (j / 8 - 0.5) * 3.7, g = Math.PI + t, s = Math.sin(g), c = Math.cos(g), L = 0.12 + q.visor * Math.pow(Math.max(0, Math.cos(t * 0.84)), 0.75); a.push([1.04 * s, 0.10, 1.04 * c]); b.push([1.10 * s, 0.10 + L, 1.10 * c]); a2.push([1.07 * s, 0.10, 1.07 * c]); b2.push([1.13 * s, 0.10 + L, 1.13 * c]); });
          k.loft([a, b], m.inner, { closed: false, flip: true }); k.loft([a2, b2], m.shell, { closed: false });
        });
      });
    });
  }

  // The steel floodlight pole that stands along the field every 130 ft
  T.model("light-tower", { w: 1, h: 64, d: 1, cell: 7 }, function (k) {
    var galv = M.metal("#7e8689", { rough: 0.55 }), dull = M.metal("#697175", { rough: 0.62 }), shell = M.paint("#1a1b1e", { rough: 0.42, grime: 0.2 }), conc = M.paint("#8f8c83", { rough: 0.95, grime: 0.9 }), steel = M.paint("#868d8f", { rough: 0.5, grime: 0.7, metal: 0.25 }), black = M.paint("#141517", { rough: 0.6 }); field(k, 0, 0, 0.62, 2);
    var foot = M.paint("#3c4143", { rough: 0.9, grime: 0.8, metal: 0.1 }), waist = M.paint("#4b5153", { rough: 0.86, grime: 0.5, metal: 0.1 }), high = M.paint("#5e6567", { rough: 0.82, grime: 0.3, metal: 0.1 }); function R(y) { return 0.56 - 0.29 * (y - 1) / 61; }
    // the footing, the base plate and its bolts
    k.group(function () {
      k.lathe([[1.56, 0], [1.56, 0.66], [1.46, 0.78], [0, 0.78]], 0, 0, conc, { n: 18 }); k.lathe([[1.16, 0.78], [1.16, 0.92], [0.7, 0.92]], 0, 0, dull, { n: 8, from: 22.5, to: 382.5 }); k.lathe([[0.82, 0.92], [0.70, 1.12]], 0, 0, dull, { n: 14 });
      each(8, function (j) { var a = j / 8 * 6.2832 + 0.39, u = Math.sin(a) * 0.95, o = Math.cos(a) * 0.95; k.rod([u, 0.9, o], [u, 1.30, o], 0.045, galv, { n: 4 }); k.lathe([[0.10, 0.92], [0.10, 1.04], [0, 1.04]], u, o, galv, { n: 6 }); });
    });
    // the pole, in three lengths that sleeve over one another
    k.lathe([[R(1), 1.0], [R(23), 23]], 0, 0, foot, { n: 14 }); k.lathe([[R(23), 23], [R(23) + 0.05, 23.02], [R(44) + 0.05, 44]], 0, 0, waist, { n: 14 }); k.lathe([[R(44) + 0.05, 44], [R(44) + 0.10, 44.02], [R(62) + 0.08, 62], [0, 62.12]], 0, 0, high, { n: 14 });
    each(36, function (j) { var y = 12.6 + j * 1.18, s = j % 2 ? 1 : -1, r = R(y) + (y > 44 ? 0.10 : y > 23 ? 0.05 : 0); k.rod([s * (r - 0.05), y, 0], [s * (r + 0.50), y + 0.02, 0], 0.036, dull, { n: 3 }); });
    // the box that starts the lamps, on struts clamped to the pole: a door with its hinges and latch, louvers, and a rain hood
    k.group(function () {
      [4.15, 6.45].forEach(function (y) { k.box(-2.42, -0.4, y - 0.07, y + 0.07, -0.34, -0.20, dull, { all: true }); }); k.fine(2, function () { k.box(-2.34, -0.86, 3.45, 7.0, -0.20, 0.58, steel, { all: true }); }); k.box(-2.25, -0.95, 3.60, 6.86, 0.58, 0.635, steel);
      k.extrude([[-0.24, 7.0], [0.74, 7.0], [0.74, 7.06], [-0.24, 7.22]], "u", -2.42, -0.78, dull); [3.95, 5.2, 6.45].forEach(function (y) { k.rod([-2.27, y - 0.13, 0.66], [-2.27, y + 0.13, 0.66], 0.035, dull, { n: 5 }); });
      k.box(-1.16, -1.04, 5.0, 5.5, 0.635, 0.70, black); k.box(-1.14, -1.06, 4.82, 5.0, 0.64, 0.72, M.bronze("#b08d3a", { rough: 0.35 })); k.box(-1.95, -1.25, 3.74, 4.24, 0.635, 0.65, M.metal("#555b5f", { rib: 0.10, across: true })); k.box(-2.36, -2.34, 6.05, 6.60, 0.0, 0.40, M.metal("#555b5f", { rib: 0.10, across: true }), { all: true });
      k.box(-1.78, -1.42, 5.9, 6.2, 0.635, 0.645, M.paint("#b8921f", { rough: 0.6 })); k.box(-1.72, -1.48, 5.5, 5.72, 0.635, 0.642, M.paint("#c9c9c2", { rough: 0.6 }));
      // pipes: two up out of the ground, one on up the pole
      [[-1.15, 0.12], [-1.95, 0.12], [-1.55, 0.32]].forEach(function (p, i) { k.rod([p[0], 0, p[1]], [p[0], 3.45, p[1]], i === 2 ? 0.055 : 0.09, galv, { n: 6 }); k.rod([p[0], 3.25, p[1]], [p[0], 3.45, p[1]], i === 2 ? 0.08 : 0.125, dull, { n: 6 }); k.rod([p[0], 0.95, p[1]], [p[0], 1.2, p[1]], i === 2 ? 0.075 : 0.115, dull, { n: 6 }); });
      k.tube([[-1.35, 7.1, 0.16], [-1.35, 7.55, 0.16], [-1.22, 7.92, 0.17], [-0.86, 8.3, 0.18], [-0.75, 8.7, 0.19], [-0.67, 17.6, 0.17]], 0.075, galv, { n: 6 }); [9.6, 12.4, 15.2].forEach(function (y) { k.box(-0.86, -0.50, y, y + 0.12, 0.06, 0.29, dull); }); k.box(-0.80, -0.52, 17.5, 18.2, 0.05, 0.31, dull, { all: true });
      k.box(-0.17, 0.17, 2.2, 2.85, 0.60, 0.75, dull); k.box(0.24, 0.52, 1.75, 2.2, 0.46, 0.72, M.paint("#6d7275", { rough: 0.5 }));      // the hand hole, and an outlet under a cover
    });
    // two arms, six lamps on each, and the wire between them
    var m = { shell: shell, steel: dull, inner: M.paint("#2c2f33", { rough: 0.5 }), wire: black };
    [[59.9, 29], [55.5, 36]].forEach(function (q, row) {
      k.box(-7.75, 7.75, q[0] - 0.19, q[0] + 0.19, 0.46, 0.84, galv, { all: true }); k.box(-0.62, 0.62, q[0] - 0.42, q[0] + 0.42, 0.30, 0.46, dull, { all: true }); [[-0.48, -0.31], [0.48, -0.31], [-0.48, 0.31], [0.48, 0.31]].forEach(function (b) { k.box(b[0] - 0.06, b[0] + 0.06, q[0] + b[1] - 0.06, q[0] + b[1] + 0.06, 0.46, 0.92, dull); });
      each(6, function (j) { flood(k, (j - 2.5) * 2.62, q[0] - 1.34, 0.80, { turn: (j - 2.5) * 6.5 + k.between(-2.5, 2.5), lean: q[1] + k.between(-2, 2), up: 1.16, visor: 1.02, body: [[0.32, -1.22], [0.40, -1.16], [0.42, -0.62], [0.82, -0.40], [1.0, -0.02]], lens: bulb("#eaf1ff", 7), ring: bulb("#b9cdf5", 0.8), color: "#e4edff", cast: 0.03 }, m); });
    });
    k.rod([0, 62, 0], [0, 62.7, 0], 0.05, dull, { n: 5 }); k.lathe([[0.13, 62.66], [0.13, 62.78]], 0, 0, black, { n: 7 }); k.ball([0, 62.92, 0], [0.12, 0.17, 0.12], bulb("#ff2414", 5), { n: 7 }); k.halo(0, 62.92, 0.2, 1.2, "#ff3020", 0.30); k.rod([0.32, 62, 0], [0.32, 64, 0], 0.018, dull, { n: 3 }); k.halo(0, 57.3, 3, 12, "#cfe0ff", 0.07);
  });

  // Out among the farms: the same job done by two old telephone poles and some timbers. Its twelve lamps hang where the steel
  // tower's do (rows at 58.5 and 54.1 ft, 2.62 ft apart), because the game lays the same glare over both
  T.model("light-tower-wood", { w: 1, h: 62, d: 1, cell: 6 }, function (k) {
    var pole = M.boards("#5f4e3f", { up: true, h: 0.24, wear: 1 }), timber = M.boards("#64543f", { h: 0.55, wear: 0.7 }), rust = M.paint("#5a4032", { rough: 0.8, grime: 1 }), gray = M.metal("#83898c", { rough: 0.6 }), pipe = M.metal("#4d5254", { rough: 0.8 }), can = M.paint("#7e8588", { rough: 0.55, grime: 0.8 }), black = M.paint("#17181a", { rough: 0.6 }), dirt = M.pave("#4a4031", { kind: "gravel" }), grass = STRAW(); field(k, 0, 0, 0.8, 2);
    var foot = [[-5.42, 0], [5.3, -0.25]], P = [[[-5.42, -0.2, 0], [-5.46, 15, 0.05], [-5.33, 30, 0.02], [-5.25, 45, -0.06], [-5.23, 62.0, 0.02]], [[5.3, -0.2, -0.25], [5.45, 15, -0.18], [5.36, 30, -0.05], [5.26, 45, 0.0], [5.23, 60.9, 0.02]]];
    function at(i, y) { var p = P[i], j = 0; while (j < 3 && p[j + 1][1] < y) j++; var t = (y - p[j][1]) / (p[j + 1][1] - p[j][1]); return [lerp(p[j][0], p[j + 1][0], t), y, lerp(p[j][2], p[j + 1][2], t)]; }
    function r(y) { return 0.60 - 0.21 * y / 62; }
    P.forEach(function (p, i) { k.tube(p, function (t) { return 0.60 - 0.21 * t; }, pole, { n: 9 }); k.lathe([[1.15, 0.02], [0.8, 0.14], [0.55, 0.24]], foot[i][0], foot[i][1], dirt, { n: 8 }); each(4, function (j) { var a = j * 1.57 + i; tuft(k, foot[i][0] + Math.sin(a) * 0.82, foot[i][1] + Math.cos(a) * 0.82, k.between(0.6, 1.1), 1, grass[j % 2]); }); });
    // the crossarms, a timber either side of the poles, bolted through, with flat iron braces behind
    k.group(function () {
      [[60.0, 7.9], [55.6, 7.9]].forEach(function (q, row) { [[0.42, 0.74], [-0.74, -0.42]].forEach(function (z, back) { k.at({ at: [0, q[0], 0], roll: row ? -0.35 : 0.5 }, function () { k.box(-q[1], q[1] - (back ? 0.3 : 0), -0.29, 0.29, z[0], z[1], timber, { all: true, cell: 5 }); }); });
        [0, 1].forEach(function (i) { var c = at(i, q[0]); k.rod([c[0], q[0], -0.9], [c[0], q[0], 0.88], 0.05, rust, { n: 4 }); [-1, 1].forEach(function (s) { k.rod([c[0] + s * 0.1, q[0] - 2.2, -0.44], [c[0] + s * 2.2, q[0] - 0.1, -0.80], 0.05, rust, { n: 3 }); }); }); });
      // timbers crossed between the poles, high and low, and a plank to stand on under the lamps
      [[44.4, 31], [28.2, 13]].forEach(function (y) { var a = at(0, y[0]), b = at(1, y[1]), c = at(1, y[0]), d = at(0, y[1]); k.rod([a[0], a[1], 0.55], [b[0], b[1], 0.55], 0.17, timber, { n: 4 }); k.rod([c[0], c[1], -0.55], [d[0], d[1], -0.55], 0.17, timber, { n: 4 }); }); k.box(-6.1, 6.2, 29.4, 29.84, 0.52, 0.80, timber, { all: true });
      k.box(-7.5, 7.5, 47.95, 48.10, 0.55, 1.35, timber, { all: true, cell: 5 }); k.box(-7.3, 7.4, 47.92, 48.06, 1.42, 2.15, timber, { all: true, cell: 5 }); [-7.0, -5.24, 0, 5.24, 7.0].forEach(function (u) { k.rod([u, 47.9, 0.5], [u, 47.9, 2.15], 0.07, rust, { n: 3 }); k.rod([u, 47.9, 2.1], [u, 50.5, 2.12], 0.045, rust, { n: 3 }); }); k.tube([[-7.0, 50.4, 2.12], [-3.6, 50.18, 2.12], [0, 50.4, 2.12], [3.4, 50.15, 2.12], [7.0, 50.4, 2.12]], 0.04, rust, { n: 3 });
    });
    // the lamps: bare spun bowls, no two alike by now
    var m = { shell: M.metal("#74797c", { rough: 0.6 }), steel: rust, inner: gray, wire: black }, tint = ["#fff3da", "#eef4ff", "#fff0cf", "#f2fff2", "#eaf1ff", "#fff6e6", "#fff3da", "#eaf1ff", "#ffeccb", "#fff6e6", "#eef4ff", "#fff0cf"], bowl = [[0.40, -1.58], [0.42, -0.98], [0.30, -0.88], [0.72, -0.44], [1.0, -0.02]];
    each(12, function (j) { var row = j < 6 ? 0 : 1, i = j % 6, c = tint[j], u = (i - 2.5) * 2.62 + k.between(-0.10, 0.10); flood(k, u, (row ? 54.1 : 58.5) + (row ? 1 : -1) * u * 0.007, 0.74, { turn: (i - 2.5) * 6.5 + k.between(-6, 6), lean: (row ? 36 : 30) + k.between(-5, 5), up: 1.24, body: bowl, lens: bulb(c, 6.5), ring: bulb(c, 1.0), color: c, cast: 0.03 }, m); });
    // iron steps up one pole, pipe and wire up the other
    each(22, function (j) { var y = 8.5 + j * 1.6, c = at(1, y), s = j % 2 ? 1 : -1; k.rod([c[0] + s * (r(y) - 0.05), y, c[2]], [c[0] + s * (r(y) + 0.42), y + 0.05, c[2]], 0.035, rust, { n: 3 }); });
    k.at({ at: [-0.82, 0, 0] }, function () { k.group(function () {
      function on(y) { var c = at(0, y); return [c[0] + 0.82, c[2]]; }
      var f = at(0, 5), z = r(5) + f[2]; k.box(-5.35, -3.95, 4.0, 6.9, z - 0.08, z + 0.06, timber); k.box(-5.22, -4.42, 4.5, 6.3, z + 0.06, z + 0.62, can, { all: true }); k.box(-5.15, -4.49, 4.58, 6.22, z + 0.62, z + 0.66, can); k.box(-4.34, -4.02, 5.2, 6.4, z + 0.06, z + 0.48, can); k.box(-4.03, -3.93, 5.6, 6.1, z + 0.2, z + 0.32, M.paint("#7a2a1c", { rough: 0.6 }), { all: true });
      k.at({ at: [-4.18, 4.78, z + 0.06] }, function () { k.lathe([[0.26, -0.26], [0.26, 0.26]], 0, 0.1, can, { n: 9 }); k.ball([0, 0, 0.38], [0.20, 0.20, 0.12], M.paint("#20262a", { rough: 0.1 }), { n: 6 }); });
      k.rod([-4.8, 0, z + 0.2], [-4.8, 4.5, z + 0.2], 0.085, pipe, { n: 6 }); k.tube([[-4.8, 6.3, z + 0.2], [-4.8, 8, z + 0.12], [-4.78, 9, z + 0.05], [on(30)[0] - 0.2, 30, 0.58], [on(57)[0] - 0.2, 57, 0.50]], 0.07, pipe, { n: 5 }); [11, 16, 21, 34, 41, 52].forEach(function (y) { var c = on(y); k.box(c[0] - 0.36, c[0] - 0.02, y, y + 0.10, c[1] + r(y) - 0.12, c[1] + r(y) + 0.13, rust); });
      // the transformer, hung on the back, and a stay that runs down along the line of the fence
      k.lathe([[0.70, 36.2], [0.74, 36.4], [0.74, 38.9], [0.62, 39.2], [0, 39.3]], -4.5, -1.25, can, { n: 11 }); [-0.3, 0.3].forEach(function (s) { k.lathe([[0.10, 39.2], [0.13, 39.4], [0.07, 39.5], [0.12, 39.7], [0.04, 39.8]], -4.5 + s, -1.25, M.paint("#5a3a2a", { rough: 0.25 }), { n: 6 }); k.tube([[-4.5 + s, 39.8, -1.25], [-4.6 + s * 0.6, 40.9, -0.9], [-4.5 + s * 0.6, 42.2, -0.5]], 0.02, black, { n: 3 }); });
      k.rod([-4.45, 59.4, -0.3], [-14.2, 0, -1.1], 0.045, M.paint("#26282a", { rough: 0.6 }), { n: 3 }); k.rod([lerp(-14.2, -4.45, 0.165), 9.8, lerp(-1.1, -0.3, 0.165)], [lerp(-14.2, -4.45, 0.005), 0.3, -1.1], 0.085, M.paint("#b3901f", { rough: 0.6, grime: 0.6 }), { n: 5 }); k.box(-4.85, -4.35, 1.2, 1.75, f[2] + r(1.5) - 0.02, f[2] + r(1.5) + 0.03, M.metal("#8a8f8c", { rough: 0.4 }));
    }); });
    shade(k, [[-5.2, -0.4, 2.2, 1.9, 0.6], [5.5, -0.5, 2.2, 1.9, 0.6]]); k.halo(0, 56.2, 3, 12, "#fff0d8", 0.06);
  });

  // ---------- fences. Each is 24 ft long and carries on into a copy of itself: the post at u = 24 belongs to the next one
  var IRON = "#1b1c1f";
  function ironFence(k) {
    var iron = M.paint(IRON, { rough: 0.42, grime: 0.15 }), pad = M.paint("#27292c", { rough: 0.8, grime: 0.35 }), strap = M.paint("#0f1011", { rough: 0.7 }), conc = M.paint("#2e2d27", { rough: 0.95, grime: 1 }), low = M.paint("#33342b", { rough: 0.9, grime: 0.6 }); field(k, 12, 0, 1, 3, 3);
    k.box(0, 24, 0, 0.05, -0.30, 0.30, conc, { skip: "left right bottom", cell: 8 });                     // a curb to mow against
    each(3, function (i) { var u = i * 8; k.rod([u, 0, 0], [u, 3.40, 0], 0.10, iron, { n: 8 }); k.lathe([[0.17, 0.05], [0.13, 0.14]], u, 0, iron, { n: 8 }); });
    k.rod([0, 3.42, 0], [24, 3.42, 0], 0.07, iron, { n: 5, long: 8 }); k.rod([0, 0.34, 0], [24, 0.34, 0], 0.06, low, { n: 6, long: 8 });
    // the cap: foam in black vinyl, laced on, a length to each bay
    each(3, function (i) { k.loft([[0.05, 0.12], [0.12, 0.185], [2.0, 0.20], [6.0, 0.20], [7.88, 0.185], [7.95, 0.12]].map(function (q) { var w = []; each(9, function (j) { var a = 0.45 + j / 8 * 5.38; w.push([i * 8 + q[0], 3.46 - Math.cos(a) * q[1], Math.sin(a) * q[1] * 1.08]); }); return w; }), pad, { closed: false, flip: true }); });
    k.group(function () { each(9, function (i) { var u = i * 2.667 + 1.333; k.box(u - 0.035, u + 0.035, 3.26, 3.32, -0.17, 0.19, strap, { skip: "top" }); }); });
  }
  T.model("fence", { w: 24, h: 3.7, d: 1, cell: 8 }, function (k) {
    ironFence(k);
    k.sign({ cut: true, u: 0, y: 0.34, w: 24, h: 3.06, o: 0, lift: 0, res: 42, cell: 8, color: "#131415", draw: function (c, w, h) { var p = w / 102, i; c.strokeStyle = "rgba(15,16,18,.72)"; c.lineWidth = 1; c.beginPath(); for (i = -18; i < 121; i++) { c.moveTo(i * p, 0); c.lineTo(i * p + h, h); c.moveTo(i * p + h, 0); c.lineTo(i * p, h); } c.stroke(); } });
  });
  // the same, with a windscreen laced to it
  T.model("fence-cloth", { w: 24, h: 3.7, d: 1, cell: 8 }, function (k) {
    var cloth = M.cloth("#2f3337", { through: 0.12 }), hem = M.cloth("#1b1d1f", { through: 0 }), tie = M.paint("#0e0f10", { rough: 0.6 }), n = 24; ironFence(k);
    function up(x) { return 0.5 + 0.5 * Math.sin(x); }
    function out(u, t) { var bay = Math.sin(u / 8 % 1 * Math.PI), q = u / 24 * 6.2832; return 0.105 + Math.sin(t * Math.PI) * (0.21 * bay * up(q * 2 + 0.6) + 0.085 * up(q * 7 + t * 2.2) + 0.055 * up(q * 11 + 1 - t * 3)) + 0.018 * up(q * 12); }
    k.fine(2.6, function () { k.loft([0, 0.12, 0.38, 0.66, 0.90, 1].map(function (t) { var w = []; each(n + 1, function (i) { var u = i * 24 / n; w.push([u, lerp(0.16, 3.30, t) - (t < 0.05 ? 0.05 * Math.sin(u / 24 * 6.2832 * 6) : 0) - (t > 0.95 ? 0.03 * Math.abs(Math.sin(u / 2 * Math.PI)) : 0), out(u, t)]); }); return w; }), cloth, { closed: false }); });
    [[0.14, 0.30], [3.12, 3.28]].forEach(function (y) { var a = [], b = []; each(13, function (i) { a.push([i * 2, y[0], 0.135]); b.push([i * 2, y[1], 0.135]); }); k.loft([a, b], hem, { closed: false }); });
    k.group(function () { each(12, function (i) { k.box(i * 2 + 0.97, i * 2 + 1.03, 3.16, 3.36, 0.13, 0.16, tie, { skip: "top bottom" }); if (i % 2) k.box(i * 2 + 0.97, i * 2 + 1.03, 0.18, 0.36, 0.13, 0.16, tie, { skip: "top bottom" }); }); });
  });
  // farm board: four weathered planks on rough posts, no two nailed up quite level
  T.model("fence-wood", { w: 24, h: 4.7, d: 1, cell: 4 }, function (k) {
    var post = M.boards("#6d6358", { up: true, h: 0.16, wear: 1 }), grass = STRAW(), nail = M.paint("#3a2a20", { rough: 0.8 }), Y = [0.62, 1.58, 2.54, 3.50], j, off = [0.03, -0.05, 0.04]; field(k, 12, 0, 1, 3, 3);
    each(3, function (i) { var u = i * 8, r = [0.27, 0.24, 0.26][i], top = [4.55, 4.36, 4.62][i], l = [0.05, -0.08, 0.03][i]; k.loft([[0, 1.08], [0.3, 1.02], [2.2, 1], [top - 0.05, 0.93]].map(function (q) { var w = []; each(7, function (j) { var a = (j + 0.3 * i) / 7 * 6.2832; w.push([u + l * q[0] / 4 + Math.sin(a) * r * q[1] * (1 + 0.08 * Math.sin(j * 5 + i)), q[0] + (q[0] > 4 ? 0.07 * Math.sin(a + i * 2) : 0), Math.cos(a) * r * q[1]]); }); return w; }), post, { caps: true }); });
    // boards 16 ft long, their joints staggered, so that a board runs on into the next length of fence
    Y.forEach(function (y, row) {
      var at = row % 2 ? [[0, 16], [16, 24]] : [[0, 8], [8, 24]], m = M.boards(["#7d7468", "#867c6e", "#756b5f", "#80776b"][row], { h: 0.96, wear: 0.62 }), z = 0.25, V = row * 0.96 + 0.20;
      at.forEach(function (s, b) { var n = (s[1] - s[0]) / 8, c = Math.sin(row * 7 + b * 3) * 0.05, prev = null; each(n * 2 + 1, function (i) { var u = lerp(s[0] + (s[0] ? 0.02 : 0), s[1] - (s[1] < 24 ? 0.02 : 0), i / (n * 2)), edge = u < 0.1 || u > 23.9, dy = edge ? 0 : (i % 2 ? -0.05 : 0) + (i ? c * i / n / 2 : 0) + 0.02 * Math.sin(u + row), dz = i % 2 ? 0.02 : 0, now = { u: u, y0: y + dy, y1: y + dy + 0.47, z: z + dz };
        if (prev) { var p = prev, q = now; k.face([p.u, p.y0, p.z + 0.085], [q.u, q.y0, q.z + 0.085], [q.u, q.y1, q.z + 0.085], [p.u, p.y1, p.z + 0.085], m, { uv: [[p.u * 0.22 + row * 3.1, V], [q.u * 0.22 + row * 3.1, V], [q.u * 0.22 + row * 3.1, V + 0.47], [p.u * 0.22 + row * 3.1, V + 0.47]] }); k.face([p.u, p.y1, p.z + 0.085], [q.u, q.y1, q.z + 0.085], [q.u, q.y1, q.z], [p.u, p.y1, p.z], m); k.face([q.u, q.y0, q.z], [p.u, p.y0, p.z], [p.u, p.y1, p.z], [q.u, q.y1, q.z], m, { uv: [[q.u * 0.22 + 5, V], [p.u * 0.22 + 5, V], [p.u * 0.22 + 5, V + 0.47], [q.u * 0.22 + 5, V + 0.47]] }); k.face([p.u, p.y0, p.z], [q.u, q.y0, q.z], [q.u, q.y0, q.z + 0.085], [p.u, p.y0, p.z + 0.085], m); if (i === n * 2 && s[1] < 24) k.face([q.u, q.y0, q.z + 0.085], [q.u, q.y0, q.z], [q.u, q.y1, q.z], [q.u, q.y1, q.z + 0.085], m); if (i === 1 && s[0]) k.face([p.u, p.y0, p.z], [p.u, p.y0, p.z + 0.085], [p.u, p.y1, p.z + 0.085], [p.u, p.y1, p.z], m); }
        prev = now; }); });
    });
    verge(k, 0.2, 23.8, 26, grass); [0.35, 8.2, 16.1].forEach(function (u, i) { tuft(k, u, 0.36, [1.1, 0.7, 1.25][i], 2, grass[i]); });
  });
  // farm wire: steel T posts, woven wire, and a strand of barbed wire along the top
  T.model("fence-wire", { w: 24, h: 5.2, d: 1, cell: 6 }, function (k) {
    var green = M.paint("#34402f", { rough: 0.55, grime: 0.7 }), white = M.paint("#c4c2b6", { rough: 0.6, grime: 0.5 }), wire = M.metal("#5c605f", { rough: 0.7 }), grass = STRAW(), i; field(k, 12, 0, 1, 3, 3);
    [0, 8, 16].forEach(function (u, i) { k.at({ at: [u, 0, -0.03], roll: [0, 1.2, -0.8][i], lean: [0.6, -1, 0.4][i] }, function () { [[0, 4.55, green], [4.55, 5.0, white]].forEach(function (q) { k.box(-0.06, 0.06, q[0], q[1], -0.02, 0.0, q[2], { all: true, cell: 5 }); k.box(-0.012, 0.012, q[0], q[1], -0.13, -0.02, q[2], { all: true, skip: "front", cell: 5 }); }); each(9, function (j) { k.box(-0.022, 0.022, 0.55 + j * 0.47, 0.61 + j * 0.47, 0, 0.03, green); }); }); });
    function sag(u, d) { var b = u / 8 % 1; return d * 4 * b * (1 - b); }
    [[4.72, 0.05, 0.026], [4.05, 0.03, 0.026], [0.22, 0.0, 0.022]].forEach(function (q) { var p = []; for (i = 0; i <= 12; i++) p.push([i * 2, q[0] - sag(i * 2, q[1]), 0.03]); k.tube(p, q[2], wire, { n: 3, caps: false }); });
    each(18, function (i) { var u = 0.7 + i * 1.333, y = 4.72 - sag(u, 0.05); k.rod([u - 0.05, y - 0.05, 0.03], [u + 0.05, y + 0.05, 0.05], 0.016, wire, { n: 3 }); });
    k.sign({ cut: true, u: 0, y: 0.18, w: 24, h: 3.92, o: 0.03, lift: 0, res: 42, cell: 8, color: "#6f7372", draw: function (c, w, h) { var s = w / 24, rows = [0.05, 0.30, 0.58, 0.90, 1.27, 1.70, 2.18, 2.70, 3.26, 3.86]; c.strokeStyle = "rgba(128,132,130,.85)"; c.lineWidth = 0.9; rows.forEach(function (y, n) { c.beginPath(); for (var u = 0; u <= 24.01; u += 1) { var b = u / 8 % 1, d = 0.03 * 4 * b * (1 - b); if (u) c.lineTo(u * s, h - (y - d) * s); else c.moveTo(0, h - y * s); } c.stroke(); }); c.beginPath(); for (var x = 0; x <= 48; x++) { c.moveTo(x * s / 2, h - 3.86 * s); c.lineTo(x * s / 2 + Math.sin(x * 2.3) * 1.2, h - 0.05 * s); } c.stroke(); } });
    verge(k, 0.2, 23.8, 28, grass);
  });

  // ---------- what lies about on a sideline
  function kitbag() {
    return { shell: M.paint("#111214", { rough: 0.12, grime: 0.05 }), mask: M.paint("#8f9396", { rough: 0.35, metal: 0.5, grime: 0.2 }), pad: M.paint("#1a1b1d", { rough: 0.9 }), white: M.paint("#b9b6ab", { rough: 0.6, grime: 0.5 }), hide: M.paint("#6a3a22", { rough: 0.55, grime: 0.4 }), steel: M.metal("#9ca2a6", { rough: 0.42 }), iron: M.paint("#1b1c1f", { rough: 0.42, grime: 0.3 }), orange: M.paint("#b9501b", { rough: 0.55, grime: 0.45 }), rubber: M.paint("#232527", { rough: 0.9, grime: 0.6 }), alu: M.metal("#b4b9bc", { rough: 0.34 }) };
  }
  // A plain football helmet, sitting level at y, its face to the front
  function helmet(k, u, y, o, q, g) {
    k.group(function () { k.at({ at: [u, y, o], turn: q.turn || 0, lean: q.lean || 0, roll: q.roll || 0 }, function () {
      k.at({ scale: [1, 1, 1.24] }, function () { k.lathe([[0.365, 0.40], [0.34, 0.57], [0.21, 0.73], [0, 0.79]], 0, 0, g.shell, { n: 11 }); k.lathe([[0.33, 0.04], [0.355, 0.20], [0.365, 0.40]], 0, 0, g.shell, { n: 8, from: 58, to: 302 }); });
      k.ball([0, 0.32, -0.02], [0.29, 0.28, 0.33], g.pad, { n: 5 }); [0.34, 0.19, 0.05].forEach(function (h) { k.tube([[-0.36, h + 0.03, 0.18], [-0.20, h, 0.57], [0.20, h, 0.57], [0.36, h + 0.03, 0.18]], 0.026, g.mask, { n: 3, caps: false }); }); [-0.11, 0.11].forEach(function (s) { k.rod([s, 0.05, 0.57], [s, 0.34, 0.57], 0.024, g.mask, { n: 3 }); });
    }); });
  }
  // A football lying down. at: its middle; it points along turn
  function football(k, at, q, g) {
    k.group(function () { k.at({ at: at, turn: q.turn || 0, roll: q.roll || 0, lean: 90 + (q.up || 0) }, function () { k.lathe([[0, -0.46], [0.155, -0.34], [0.265, -0.11], [0.265, 0.11], [0.155, 0.34], [0, 0.46]], 0, 0, g.hide, { n: 8 }); [-1, 1].forEach(function (s) { k.lathe(s < 0 ? [[0.180, -0.32], [0.228, -0.23]] : [[0.228, 0.23], [0.180, 0.32]], 0, 0, g.white, { n: 5, from: 80, to: 280 }); }); k.box(-0.02, 0.02, -0.12, 0.12, -0.282, -0.255, g.white, { all: true, skip: "front" }); [-0.075, 0, 0.075].forEach(function (y) { k.box(-0.055, 0.055, y - 0.012, y + 0.012, -0.279, -0.25, g.white, { all: true, skip: "front left right" }); }); }); });
  }
  // Folded towels in a pile: a round fold to the front of each, and a top on the last one only
  function pile(k, u, y, o, n, m) {
    each(n, function (i) {
      var a = k.between(-0.03, 0.03), f = o + 0.36 + k.between(-0.035, 0.035), l = u - 0.50 + a, r = u + 0.50 + a, h = y + i * 0.15, b = o - 0.36;
      k.loft([[-0.06, 0], [0.015, 0.03], [0.03, 0.075], [0.015, 0.12], [-0.06, 0.148]].map(function (q) { return [[l, h + q[1], f + q[0]], [r, h + q[1], f + q[0]]]; }), m, { closed: false });
      k.face([l, h, b], [l, h, f - 0.02], [l, h + 0.148, f - 0.02], [l, h + 0.148, b], m); k.face([r, h, f - 0.02], [r, h, b], [r, h + 0.148, b], [r, h + 0.148, f - 0.02], m); if (i === n - 1) k.face([l, h + 0.148, f - 0.06], [r, h + 0.148, f - 0.06], [r, h + 0.148, b], [l, h + 0.148, b], m);
    });
  }
  // A case of water in its wrap: the bottles stand in ribs behind the plastic, with their caps along the top
  function crate(k, at, turn, m, under) {
    k.group(function () { k.at({ at: at, turn: turn }, function () {
      k.box(-0.75, 0.75, 0, 0.58, -0.5, 0.5, m.wrap, { all: true, skip: "bottom" }); k.box(-0.754, 0.754, 0.17, 0.40, -0.504, 0.504, m.band, { all: true, skip: "top bottom" }); if (under) return; k.box(-0.72, 0.72, 0.58, 0.66, -0.47, 0.47, m.neck, { all: true, skip: "bottom" });
      each(24, function (i) { k.lathe([[0.066, 0.672], [0, 0.69]], -0.625 + (i % 6) * 0.25, -0.375 + Math.floor(i / 6) * 0.25, m.cap, { n: 5 }); });
    }); });
  }
  function bottle(k, u, y, o, g, cap) { k.group(function () { k.lathe([[0.12, y], [0.125, y + 0.40], [0.07, y + 0.52]], u, o, g, { n: 7 }); k.lathe([[0.085, y + 0.52], [0.075, y + 0.60], [0.025, y + 0.70], [0, y + 0.70]], u, o, cap, { n: 6 }); }); }

  // Water, towels and a place to charge a phone: the table behind the bench that everything ends up on
  T.model("cart-phone", { w: 12, h: 4.2, d: 4 }, function (k) {
    var g = kitbag(), top = M.paint("#aaa89e", { rough: 0.55, grime: 0.8 }), leg = M.metal("#6d7378", { rough: 0.5 }), blue = M.paint("#274159", { rough: 0.45, grime: 0.6 }), jug = M.paint("#9d451d", { rough: 0.45, grime: 0.6 }), lidw = M.paint("#b8b5a9", { rough: 0.5, grime: 0.6 }), cups = M.metal("#b3b1a7", { rib: 0.075, across: true, rough: 0.7 }), gold = M.cloth("#8b6419", { through: 0 }), linen = M.cloth("#a9a69a", { through: 0 }), y = 2.46; field(k, 6, 0);
    k.fine(1.6, function () { k.box(0.3, 11.7, 0, 0.05, -2.1, 2.3, g.rubber, { skip: "bottom" }); });
    k.fine(1.2, function () { k.box(2, 10, 2.36, y, -1.25, 1.25, top, { all: true }); }); k.box(2.06, 9.94, 2.22, 2.36, -1.19, 1.19, top, { all: true, skip: "top" });
    k.group(function () { [3.0, 9.0].forEach(function (u, i) { var s = i ? -1 : 1; [-1.0, 1.0].forEach(function (o) { k.rod([u, 0.05, o], [u, 2.3, o], 0.05, leg, { n: 5 }); }); [0.42, 1.95].forEach(function (h) { k.rod([u, h, -1.0], [u, h, 1.0], 0.04, leg, { n: 4 }); }); k.rod([u, 1.3, 0.4], [u + s * 1.4, 2.25, 0], 0.035, leg, { n: 4 }); k.rod([u, 1.3, -0.4], [u + s * 1.4, 2.25, 0], 0.035, leg, { n: 4 }); }); });
    // the big round coolers, each with its tap over the edge of the table
    function cooler(u, o, s, body, turn) {
      k.at({ at: [u, y, o], turn: turn || 0, scale: s }, function () {
        k.lathe([[0.57, 0], [0.61, 0.07], [0.617, 0.55], [0.625, 1.08], [0.655, 1.12], [0.655, 1.24]], 0, 0, body, { n: 15 }); k.lathe([[0.675, 1.24], [0.675, 1.38], [0.62, 1.44], [0.24, 1.47], [0.22, 1.55], [0, 1.55]], 0, 0, lidw, { n: 14 });
        k.group(function () { [-1, 1].forEach(function (e) { k.box(e * 0.60, e * 0.74, 0.86, 1.02, -0.17, 0.17, body, { all: true }); }); k.box(-0.09, 0.09, 0.10, 0.24, 0.58, 0.74, lidw, { all: true }); k.rod([0, 0.17, 0.74], [0, 0.0, 0.76], 0.05, lidw, { n: 5 }); k.box(-0.05, 0.05, 0.24, 0.31, 0.66, 0.74, g.iron); });
      });
    }
    cooler(2.78, 0.28, 1, jug, -6); cooler(4.18, 0.36, 1, blue, 5); cooler(5.44, 0.22, 0.84, jug, 10);
    // cups: sleeves of them, one gone over, and the ones that were used
    k.group(function () { [[3.50, 1.0, 0.95, 0], [3.76, 0.98, 1.25, 0], [4.90, 0.95, 0.80, 0], [5.16, 1.04, 1.1, 0]].forEach(function (c) { k.at({ at: [c[0], y, c[1]], roll: k.between(-1.5, 1.5) }, function () { k.lathe([[0.135, 0], [0.12, c[2]], [0.085, c[2]]], 0, 0, cups, { n: 8 }); }); }); k.at({ at: [6.2, y + 0.13, 0.98], turn: 64, lean: 90 }, function () { k.lathe([[0.135, -0.5], [0.12, 0.5]], 0, 0, cups, { n: 8 }); });
      [[2.35, 1.05, 0], [6.45, 0.55, 0], [6.75, 1.12, 0], [1.2, -3, 1], [1.62, -3, 1], [8.0, -3, 1]].forEach(function (c, i) { k.at({ at: [c[0], c[2] ? 0.17 : y, c[2] ? 1.5 + i * 0.11 : c[1]], turn: i * 70, lean: c[2] ? 84 : 0 }, function () { k.lathe([[0.095, 0], [0.135, 0.31]], 0, 0, lidw, { n: 7 }); k.lathe([[0.090, 0.05], [0, 0.05]], 0, 0, lidw, { n: 7 }); }); }); });
    // squeeze bottles in their rack
    k.group(function () { k.box(6.42, 7.50, y, y + 0.05, -0.70, 0.02, g.iron, { all: true }); [6.44, 7.48].forEach(function (u) { k.rod([u, y, -0.34], [u, y + 0.95, -0.34], 0.025, g.iron, { n: 4 }); }); k.rod([6.44, y + 0.95, -0.34], [7.48, y + 0.95, -0.34], 0.035, g.iron, { n: 4 }); [[-0.68, 0.0]].forEach(function (z) { z.forEach(function (o) { k.rod([6.42, y + 0.30, o], [7.50, y + 0.30, o], 0.02, g.iron, { n: 4 }); }); }); });
    var squeeze = M.paint("#959d98", { rough: 0.35, grime: 0.3 }); each(6, function (i) { bottle(k, 6.62 + (i % 3) * 0.34, y + 0.05, i < 3 ? -0.16 : -0.52, squeeze, i % 4 === 1 ? blue : g.orange); }); bottle(k, 9.72, y, 0.86, squeeze, g.orange);
    // towels: a stack of white, a stack of gold, one let drop over the edge
    pile(k, 7.98, y, 0.42, 6, linen); pile(k, 8.02, y, -0.62, 5, gold);
    k.group(function () { k.loft([[1.28, 2.0], [1.30, 2.2], [1.29, y + 0.015], [1.20, y + 0.06], [0.72, y + 0.05]].map(function (p, i) { var w = []; each(6, function (j) { w.push([6.95 + j * 0.17 + i * 0.02, p[1] - (i ? 0 : 0.10 + 0.02 * Math.sin(j * 1.3)), p[0] + (i < 3 ? 0.035 * Math.sin(j * 2.2) : 0)]); }); return w; }), linen, { closed: false, flip: false }); });
    // the charging case, its lid up: phones on end in the foam, some of them awake, and a tangle of leads
    var screen = M.light("#a9c4f2", 0.9), glass = M.paint("#0d0f13", { rough: 0.10, grime: 0 }), lead = M.paint("#c9c7be", { rough: 0.6 }); k.halo(9.05, y + 0.6, 0.35, 0.9, "#9dbcff", 0.05);
    k.group(function () { k.box(8.62, 9.62, y, y + 0.36, -0.42, 0.46, g.iron, { all: true }); k.at({ at: [9.12, y + 0.36, -0.42], lean: -14 }, function () { k.box(-0.50, 0.50, 0, 0.86, -0.10, 0, g.iron, { all: true }); k.box(-0.42, 0.42, 0.08, 0.78, 0, 0.01, g.pad); }); [-0.3, 0.3].forEach(function (s) { k.box(9.12 + s - 0.06, 9.12 + s + 0.06, y + 0.2, y + 0.38, 0.46, 0.50, g.steel); });
      each(8, function (i) { var u = 8.76 + (i % 4) * 0.24, o = i < 4 ? 0.26 : -0.10; k.at({ at: [u, y + 0.20, o], lean: -8 + (i * 5 % 3) * 2 }, function () { k.box(-0.095, 0.095, 0, 0.44, -0.018, 0.016, g.iron, { all: true }); k.face([-0.082, 0.02, 0.022], [0.082, 0.02, 0.022], [0.082, 0.42, 0.022], [-0.082, 0.42, 0.022], i === 1 || i === 2 || i === 6 ? screen : glass); }); });
      each(4, function (i) { var u = 8.80 + i * 0.25; k.tube(k.curve([[u, y + 0.36, 0.30], [u + 0.05, y + 0.42, 0.52], [u + 0.12 - i * 0.05, y + 0.03, 0.62 + i * 0.05], [9.45, y + 0.03, 0.70 + i * 0.03]], 2), 0.012, lead, { n: 3, caps: false }); }); k.box(9.40, 9.92, y, y + 0.09, 0.62, 0.80, lead);
      k.tube(k.curve([[9.9, y + 0.05, 0.70], [10.12, y - 0.05, 0.62], [10.2, 1.4, 0.55], [10.35, 0.12, 0.7], [10.9, 0.08, 0.5], [11.1, 0.08, -0.4], [10.75, 0.25, -0.9]], 3), 0.03, M.paint("#b8541a", { rough: 0.6 }), { n: 4 }); });
    // under the table and beside it: the ice chest, cases of water, a battery pack to run it all
    k.group(function () { k.box(3.55, 6.45, 0.12, 1.28, -0.75, 0.72, blue, { all: true }); k.box(3.48, 6.52, 1.28, 1.52, -0.80, 0.78, lidw, { all: true }); k.box(3.62, 6.38, 0.05, 0.14, -0.68, 0.66, lidw, { all: true }); k.box(4.85, 5.15, 1.10, 1.34, 0.72, 0.82, lidw); [3.55, 6.45].forEach(function (u, i) { k.box(u - (i ? 0 : 0.09), u + (i ? 0.09 : 0), 0.85, 0.98, -0.42, 0.42, lidw, { all: true }); });
      k.box(10.25, 11.35, 0.05, 0.98, -1.45, -0.62, M.paint("#3a3d40", { rough: 0.6, grime: 0.4 }), { all: true }); k.box(10.32, 11.28, 0.60, 0.90, -0.62, -0.60, g.iron); k.box(10.42, 10.78, 0.66, 0.84, -0.60, -0.59, M.light("#7fe0a0", 0.5)); k.tube([[10.35, 0.98, -1.04], [10.4, 1.18, -1.04], [11.2, 1.18, -1.04], [11.25, 0.98, -1.04]], 0.05, g.iron, { n: 4 }); });
    var water = { wrap: M.boards("#8fa0a6", { up: true, h: 0.25, wear: 0.1 }), band: M.paint("#35607f", { rough: 0.3, grime: 0.1 }), neck: M.paint("#7d8f96", { rough: 0.25 }), cap: M.paint("#c4c8c4", { rough: 0.4 }) }; crate(k, [7.62, 0.05, -0.05], 0, water, true); crate(k, [7.70, 0.64, -0.08], 7, water);
    k.spot("person", 8.6, -2.1, { turn: 0, pose: "stand" }); k.spot("person", 1.0, 1.5, { turn: 150, pose: "phone" });
  });

  // The players' bench: a hollow aluminum one with warm air blown through it, its back turned to the wind. The heater stands at the left end
  T.model("bench-team", { w: 23, h: 4.3, d: 4 }, function (k) {
    var g = kitbag(), alu = M.metal("#6c7376", { rough: 0.52 }), vent = M.metal("#2b2f32", { rib: 0.17, across: true, rough: 0.7 }), seam = M.paint("#1a1c1e", { rough: 0.8 }), parka = M.cloth("#202327", { through: 0 }), lining = M.cloth("#8a6a24", { through: 0 }), towel = M.cloth("#918e82", { through: 0 }), hose = M.metal("#7a6c38", { rib: 0.16, across: true, rough: 0.7 }), can = M.paint("#8b897f", { rough: 0.5, grime: 0.8 }), plank = M.metal("#565c5f", { rib: 0.262, across: true, rough: 0.62 }); field(k, 12, 0);
    k.fine(2, function () { k.box(0.2, 22.8, 0, 0.045, -2.2, 2.5, g.rubber, { skip: "bottom" }); });
    var out = [[0.50, 0.04], [0.56, 0.34], [0.78, 1.34], [0.96, 1.42], [0.95, 1.53], [-0.20, 1.49], [-0.44, 3.18], [-0.52, 3.29], [-0.68, 3.29], [-0.76, 3.18], [-1.30, 0.04]];
    function rest(y, z) { return -0.20 - (y - 1.49) * 0.142 + z; }                     // the face of the back, z feet in front of it
    k.fine(2.5, function () { [[2.75, 12.70], [12.80, 22.75]].forEach(function (u) { k.extrude(out, "u", u[0], u[1], alu); }); });
    k.group(function () {
      k.box(2.72, 22.78, 0.10, 0.17, 0.50, 0.60, seam); 
      [2.75, 12.80].forEach(function (u) { [1.78, 2.86].forEach(function (y) { beam(k, [u + 0.35, y, rest(y, 0.0)], [u + 9.6, y, rest(y, 0.0)], 0.07, 0.07, alu); }); k.box(u + 0.02, u + 9.93, 1.47, 1.53, -0.21, -0.15, seam); each(5, function (i) { var x = u + 0.08 + i * 2.43; k.box(x, x + 0.12, 0.36, 1.32, 0.56, 0.80, alu, { skip: "top bottom" }); }); });
      [2.75, 12.80].forEach(function (u) { each(4, function (i) { var x = u + 0.23 + i * 2.43; k.face([x, 1.82, rest(1.82, 0.03)], [x + 2.26, 1.82, rest(1.82, 0.03)], [x + 2.26, 2.83, rest(2.83, 0.03)], [x, 2.83, rest(2.83, 0.03)], plank, { cell: 2.4 }); }); each(5, function (i) { var x = u + 0.14 + i * 2.42; beam(k, [x, 1.56, rest(1.56, 0.03)], [x, 3.10, rest(3.10, 0.03)], 0.10, 0.07, alu); }); });          // the windbreak: planks in a frame
      [2.75, 12.80].forEach(function (u) { each(4, function (i) { var x = u + 0.30 + i * 2.43; k.face([x, 0.34, 0.60], [x + 2.12, 0.34, 0.60], [x + 2.12, 1.24, 0.80], [x, 1.24, 0.80], vent, { cell: 2.4 }); }); });          // the panels the warm air comes out of
    });
    // warm pegs along the top for the helmets, and the ones that got set down on the seat
    each(8, function (i) { var u = 3.95 + i * 2.5; k.group(function () { k.rod([u, 3.28, -0.60], [u, 3.60, -0.58], 0.10, g.pad, { n: 6, caps: true }); }); if (i === 0 || i === 1 || i === 4 || i === 7) helmet(k, u, 3.34, -0.58, { turn: [8, -14, 0, 4, -22, 0, 12, -6][i] }, g); });
    helmet(k, 5.6, 1.52, 0.40, { turn: -30 }, g); helmet(k, 10.7, 1.52, 0.34, { turn: 18 }, g); helmet(k, 14.9, 1.52, 0.42, { turn: 34 }, g); helmet(k, 19.6, 0.05, 1.35, { turn: 60, roll: 4 }, g);
    // a coat slung over the back, a towel, bottles, a ball
    k.group(function () {
      function drape(u, w, path, m, fold) { k.loft(path.map(function (p, i) { var r = []; each(8, function (j) { var t = j / 7, a = Math.sin(j * 1.9 + i * 0.35); r.push([u + (t - 0.5) * w * (1 + 0.10 * Math.abs(i - 3)) + 0.03 * i, p[1] + (i === 0 || i === path.length - 1 ? 0.03 * Math.sin(j * 0.9 + u) : 0), p[0] + fold * a * (i > 2 && i < 5 ? 0.3 : 1)]); }); return r; }), m, { closed: false }); }
      drape(16.95, 1.9, [[rest(1.72, 0.13), 1.60], [rest(2.3, 0.14), 2.3], [rest(3.0, 0.12), 3.02], [-0.45, 3.37], [-0.72, 3.38], [-0.90, 3.05], [-1.22, 1.6]], parka, 0.055); drape(16.72, 0.55, [[rest(1.9, 0.24), 1.9], [rest(2.3, 0.24), 2.3], [rest(3.0, 0.22), 3.0], [-0.42, 3.43], [-0.70, 3.44], [-0.98, 3.05], [-1.2, 2.3]], lining, 0.03);
      k.tube([[17.85, 3.15, -0.24], [18.08, 2.62, -0.10], [18.12, 2.02, 0.06], [18.0, 1.66, 0.22]], function (t) { return 0.17 - 0.03 * t; }, parka, { n: 6 }); k.tube([[16.05, 3.1, -0.24], [15.86, 2.5, -0.08], [15.95, 1.95, 0.08]], function (t) { return 0.17 - 0.03 * t; }, parka, { n: 6 });
      drape(8.9, 0.95, [[rest(2.2, 0.07), 2.15], [rest(2.6, 0.08), 2.6], [rest(3.05, 0.08), 3.05], [-0.45, 3.35], [-0.72, 3.36], [-0.90, 3.0], [-1.05, 2.4]], towel, 0.03);
      k.box(12.9, 14.0, 1.53, 1.62, 0.10, 0.75, towel, { all: true }); k.box(12.95, 13.96, 1.63, 1.72, 0.13, 0.73, towel, { all: true });
    });
    var squeeze = M.paint("#828a85", { rough: 0.35, grime: 0.3 }); bottle(k, 7.2, 1.53, 0.55, squeeze, g.orange); bottle(k, 11.5, 0.05, 1.15, squeeze, g.orange); bottle(k, 11.84, 0.05, 1.28, squeeze, g.orange); football(k, [20.9, 1.80, 0.36], { turn: 70 }, g); football(k, [4.6, 0.31, 1.7], { turn: -35, roll: 30 }, g);
    // the heater: a blower on skids, its gas bottle, and the duct that feeds the bench
    k.group(function () {
      k.at({ at: [1.15, 0, -0.7] }, function () { [-0.42, 0.42].forEach(function (s) { k.rod([s, 0.1, -0.95], [s, 0.1, 0.85], 0.05, g.iron, { n: 4 }); }); k.box(-0.55, 0.55, 0.2, 1.42, -0.85, 0.62, M.paint("#7d3a1b", { rough: 0.5, grime: 0.8 }), { all: true }); k.box(-0.44, 0.44, 0.34, 1.0, 0.62, 0.65, M.metal("#3c4043", { rib: 0.11, across: true })); k.box(0.12, 0.42, 1.10, 1.32, 0.62, 0.66, g.iron); k.box(0.18, 0.24, 1.18, 1.24, 0.66, 0.67, M.light("#ff5a2a", 2)); k.tube([[-0.4, 1.42, -0.7], [-0.4, 1.68, -0.6], [-0.4, 1.68, 0.4], [-0.4, 1.42, 0.5]], 0.04, g.iron, { n: 4 }); k.lathe([[0.28, 1.42], [0.28, 1.56], [0.2, 1.6], [0, 1.6]], 0.15, -0.15, M.metal("#55595c", { rough: 0.6 }), { n: 8 }); });
      k.lathe([[0.40, 0.05], [0.42, 0.18], [0.42, 1.0], [0.30, 1.18], [0.10, 1.22], [0.10, 1.32]], 0.95, 1.15, can, { n: 9 }); k.lathe([[0.22, 1.2], [0.22, 1.46]], 0.95, 1.15, can, { n: 7, from: -130, to: 130 }); k.tube([[0.95, 1.3, 1.15], [1.1, 1.36, 0.95], [1.3, 1.0, 0.4], [1.25, 0.85, 0.0]], 0.03, g.iron, { n: 3 });
      k.tube(k.curve([[1.68, 0.75, -0.85], [2.1, 0.78, -0.92], [2.45, 0.66, -0.75], [2.85, 0.62, -0.6]], 2), 0.27, hose, { n: 8, caps: false });
    });
  });

  // A net to kick into, on its own frame, and a stand to hold the ball
  T.model("kicking-net", { w: 9, h: 9.8, d: 3 }, function (k) {
    var g = kitbag(), tube = M.paint("#1c1d20", { rough: 0.35, grime: 0.2 }), sleeve = M.paint("#2a2c2f", { rough: 0.6, grime: 0.4 }), cord = M.paint("#5f5d56", { rough: 0.95, grime: 0.2 }), weave = M.paint("#24272b", { rough: 0.95, grime: 0.2 }), tape = M.cloth("#7d7a6e", { through: 0 }); field(k, 4.5, 0);
    var A = 0.7, B = 8.3, H = 9.5; k.group(function () {
      [A, B].forEach(function (u) { k.rod([u, 0.1, 0.02], [u, H, -0.25], 0.085, tube, { n: 7, long: 4 }); k.rod([u, 0.55, 0.0], [u, 6.2, -0.16], 0.155, sleeve, { n: 8, long: 3, caps: true }); k.rod([u, 0.10, 1.5], [u, 0.10, -3.1], 0.075, tube, { n: 6, caps: true }); k.rod([u, 0.12, -2.8], [u, 5.4, -0.18], 0.055, tube, { n: 5 }); k.rod([u, 0.12, 1.25], [u, 1.6, 0.02], 0.05, tube, { n: 5 }); k.ball([u, 0.08, 1.52], 0.11, g.pad, { n: 6 }); k.at({ at: [u, 0.24, -3.05], roll: 90 }, function () { k.lathe([[0.10, -0.09], [0.24, -0.08], [0.24, 0.08], [0.10, 0.09]], 0, 0, g.pad, { n: 10 }); }); k.ball([u, H, -0.25], 0.12, tube, { n: 6 }); });
      k.rod([A, H, -0.25], [B, H, -0.25], 0.085, tube, { n: 7 }); k.rod([A, 0.12, -2.8], [B, 0.12, -2.8], 0.075, tube, { n: 6 });
    });
    // the net hangs from the top bar and bellies out behind
    function N(s, t) { var w = Math.pow(Math.sin(Math.PI * clampf(s, 0.001, 0.999)), 0.7), b = Math.sin(Math.PI * Math.pow(t, 0.8) * 0.86); return [lerp(A + 0.05, B - 0.05, s) + 0.03 * Math.sin(t * 9 + s * 5), H - 0.05 - t * (H - 0.5) - 0.16 * w * Math.sin(Math.PI * t) + (t < 0.01 ? -0.05 * Math.abs(Math.sin(s * 22)) : 0), -0.27 - 2.35 * t * 0.92 - 0.95 * w * b + (1 - w) * 2.0 * t * 0.35 * (1 - t)]; }
    function clampf(x, a, b) { return x < a ? a : x > b ? b : x; }
    k.group(function () { each(13, function (i) { var p = []; each(9, function (j) { p.push(N(i / 12, j / 8)); }); k.tube(p, i % 12 ? 0.022 : 0.036, cord, { n: 3, caps: false }); }); each(14, function (i) { var p = []; each(9, function (j) { p.push(N(j / 8, i / 13)); }); k.tube(p, i % 13 ? 0.022 : 0.036, cord, { n: 3, caps: false }); }); });
    // the tighter weave in the middle that takes the beating, edged in white tape
    function patch(s0, s1, t0, t1, m, z) { var r = []; each(4, function (i) { var w = []; each(5, function (j) { var p = N(lerp(s0, s1, j / 4), lerp(t1, t0, i / 3)); w.push([p[0], p[1], p[2] + z]); }); r.push(w); }); k.loft(r, m, { closed: false }); }
    k.group(function () { each(8, function (i) { [0, 1].forEach(function (h) { var f = lerp(0.35, 0.65, i / 7), p = []; each(4, function (j) { var g = lerp(0.34, 0.66, j / 3), n = h ? N(f, g) : N(g, f); p.push([n[0], n[1], n[2] + 0.03]); }); k.tube(p, 0.034, weave, { n: 3, caps: false }); }); }); }); patch(0.325, 0.675, 0.33, 0.35, tape, 0.09); patch(0.325, 0.675, 0.65, 0.67, tape, 0.09); patch(0.32, 0.335, 0.33, 0.67, tape, 0.09); patch(0.665, 0.68, 0.33, 0.67, tape, 0.09);
    shade(k, [[4.5, -1.7, 5.6, 2.6, 0.34], [0.7, -0.8, 0.75, 3.2, 0.5], [8.3, -0.8, 0.75, 3.2, 0.5], [4.5, -2.8, 5.0, 0.7, 0.4], [2.15, 1.82, 0.95, 0.62, 0.7], [2.8, 2.42, 0.95, 0.62, 0.7], [6.65, -1.18, 0.95, 0.62, 0.7], [4.95, 2.36, 0.62, 0.5, 0.7]]);
    // the stand: three legs, an arm, and a ball under it
    k.group(function () { [[0.42, 0.55], [-0.52, 0.30], [0.05, -0.62]].forEach(function (p) { k.rod([5.6 + p[0], 0.02, 2.4 + p[1]], [5.6, 0.62, 2.4], 0.03, g.iron, { n: 4 }); }); k.tube([[5.6, 0.6, 2.4], [5.6, 1.35, 2.4], [5.45, 1.46, 2.4], [5.0, 1.40, 2.42], [4.92, 1.12, 2.42]], 0.03, g.iron, { n: 4 }); });
    football(k, [4.90, 0.45, 2.42], { turn: 0, up: -84 }, g); football(k, [2.1, 0.27, 1.9], { turn: 55 }, g); football(k, [2.75, 0.27, 2.5], { turn: -20, roll: 40 }, g); football(k, [6.6, 0.27, -1.1], { turn: 80 }, g);
  });

  // The chain gang's gear, stuck in the grass until it is wanted: two sticks and the box that shows the down
  T.model("down-crew", { w: 9, h: 8.4, d: 1 }, function (k) {
    var g = kitbag(), black = M.paint("#17181a", { rough: 0.5, grime: 0.2 }), orange = M.paint("#d65f1a", { rough: 0.5, grime: 0.25 }), chain = M.metal("#7d8284", { rib: 0.11, across: true, rough: 0.55 }), grass = STRAW(); field(k, 4.5, 0);
    function stick(u, o, roll, lean, turn, fn) { k.at({ at: [u, 0, o], roll: roll, lean: lean, turn: turn }, function () { k.group(function () { k.rod([0, -0.1, 0], [0, 7.0, 0], 0.052, M.paint("#c9c7bd", { rough: 0.45, grime: 0.4 }), { n: 6 }); k.rod([0, 0.85, 0], [0, 5.0, 0], 0.115, orange, { n: 8, caps: true }); [1.9, 2.95, 4.0].forEach(function (y) { k.rod([0, y, 0], [0, y + 0.24, 0], 0.121, black, { n: 8 }); }); k.lathe([[0.16, 0.02], [0.13, 0.10], [0.05, 0.14]], 0, 0, black, { n: 7 }); }); fn(); }); }
    function target() { k.at({ at: [0, 7.45, 0], lean: 90 }, function () { k.lathe([[0.74, -0.12], [0.80, -0.07], [0.80, 0.07], [0.74, 0.12]], 0, 0, black, { n: 20 }); [-1, 1].forEach(function (s) { [[0.74, 0.50, orange], [0.50, 0.26, black], [0.26, 0, orange]].forEach(function (r) { k.lathe(s > 0 ? [[r[0], 0.12], [r[1], 0.12]] : [[r[1], -0.12], [r[0], -0.12]], 0, 0, r[2], { n: r[0] > 0.6 ? 20 : 14 }); }); }); }); }
    stick(1.15, 0.15, -3.5, 2, -10, target); stick(7.75, -0.1, 2.6, -2.5, 12, target);
    stick(4.35, 0.05, 1.2, 1.5, -4, function () {
      k.group(function () { k.box(-0.60, 0.60, 6.45, 7.95, -0.26, 0.26, black, { all: true }); [0.26, -0.26].forEach(function (z) { var s = z > 0 ? 1 : -1; [[-0.60, 0.60, 7.83, 7.95], [-0.60, 0.60, 6.45, 6.57], [-0.60, -0.48, 6.57, 7.83], [0.48, 0.60, 6.57, 7.83]].forEach(function (b) { k.box(b[0], b[1], b[2], b[3], z, z + s * 0.05, orange, { all: true }); }); }); k.rod([0.60, 7.2, 0], [0.80, 7.2, 0], 0.07, g.steel, { n: 6, caps: true }); k.box(-0.14, 0.14, 6.25, 6.45, -0.12, 0.12, black, { all: true }); });
      [0, 180].forEach(function (t) { k.at({ turn: t }, function () { k.sign({ u: -0.47, y: 6.58, w: 0.94, h: 1.24, o: 0.265, thick: 0.012, back: "#141517", res: 60, draw: function (c, w, h, FACE) { c.fillStyle = "#141517"; c.fillRect(0, 0, w, h); c.fillStyle = "#e8d9c0"; c.font = "700 " + h * 0.94 + "px " + FACE.narrow; c.fillText("4", w / 2, h * 0.54); c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(0, h * 0.495, w, h * 0.014); } }); }); });
    });
    shade(k, [[1.2, 0, 1.0, 0.8, 0.6], [4.4, -0.1, 1.0, 0.8, 0.6], [7.8, -0.25, 1.0, 0.8, 0.6], [3.05, 1.15, 1.7, 1.05, 0.42]]);
    // ten yards of chain, dropped in loops between them
    var p = [[1.18, 0.16, 0.2], [1.3, 0.05, 0.5], [1.9, 0.05, 1.05]]; each(27, function (i) { var a = i / 27 * 6.2832 * 3.1, r = 0.95 - 0.012 * i + 0.14 * Math.sin(i * 1.9); p.push([3.05 - Math.cos(a) * r * 1.2, 0.05 + 0.03 * (i % 3), 1.25 + Math.sin(a) * r * 0.72]); }); p.push([5.0, 0.05, 1.7], [6.3, 0.05, 0.9], [7.3, 0.05, 0.35], [7.76, 0.16, 0.0]);
    k.group(function () { k.tube(k.curve(p, 2), 0.036, chain, { n: 3 }); k.box(6.15, 6.35, 0.04, 0.12, 0.84, 1.0, orange, { all: true }); });
    [[1.15, 0.15], [4.35, 0.05], [7.75, -0.1]].forEach(function (q, i) { tuft(k, q[0] + 0.1, q[1] - 0.1, 0.42, 2, grass[0]); });
  });

  // Orange pylons in a heap, and the bag the balls come in
  T.model("pylon-bag", { w: 7, h: 1.7, d: 3 }, function (k) {
    var g = kitbag(), foam = M.paint("#d45c1b", { rough: 0.62, grime: 0.45 }), base = M.paint("#2a2b2d", { rough: 0.8 }), nylon = M.cloth("#1f2225", { through: 0.05 }), web = M.cloth("#3a3d40", { through: 0 }), grass = STRAW(); field(k, 3.5, 0);
    function pylon(at, q) { k.fine(1.6, function () { k.at({ at: at, turn: q.turn || 0, lean: q.lean || 0, roll: q.roll || 0 }, function () { k.box(-0.19, 0.19, 0.10, 1.46, -0.19, 0.19, foam, { all: true, skip: "bottom top" }); k.extrude([[-0.19, 1.46], [0.19, 1.46], [0.13, 1.52], [-0.13, 1.52]], "o", -0.17, 0.17, foam); k.box(-0.20, 0.20, 0, 0.10, -0.20, 0.20, base, { all: true }); k.box(-0.193, 0.193, 0.98, 1.14, -0.193, 0.193, g.white, { all: true, skip: "bottom top" }); }); }); }
    // two standing, the rest stacked on their sides like cordwood
    pylon([0.62, 0, 0.75], { turn: 20 }); pylon([1.35, 0, -0.85], { turn: -12, roll: 3 }); [[0.95, 0.20, 0.0], [1.40, 0.20, 3], [1.85, 0.20, -2], [1.17, 0.58, 2], [1.62, 0.58, -4], [1.41, 0.96, 6]].forEach(function (p, i) { pylon([p[0] + 0.1, p[1], -0.62 + (i % 2) * 0.09], { lean: 90, turn: p[2] }); });
    // the bag: a long soft sack on its side, unzipped, with the balls showing
    var rows = [[2.95, 0.18], [3.0, 0.42], [3.25, 0.66], [3.75, 0.76], [4.4, 0.78], [5.0, 0.76], [5.45, 0.66], [5.68, 0.42], [5.73, 0.18]]; k.group(function () { k.loft(rows.map(function (q, i) { var w = []; each(12, function (j) { var a = j / 12 * 6.2832, r = q[1] * (1 + 0.05 * Math.sin(j * 2.7 + i * 1.9)), y = Math.cos(a) * r * 0.86, open = i > 1 && i < 7 && Math.cos(a) > 0.8; w.push([q[0], Math.max(0.02, 0.60 + y - (open ? 0.20 : 0)), Math.sin(a) * r * 1.02]); }); return w; }), nylon, { caps: true });
      [3.55, 5.05].forEach(function (u) { k.tube([[u, 0.10, 0.62], [u, 0.62, 0.86], [u, 1.12, 0.62], [u, 1.28, 0.42]], 0.045, web, { n: 4, caps: false }); }); k.tube(k.curve([[3.55, 1.20, 0.50], [3.7, 1.0, 1.0], [4.3, 0.62, 1.22], [4.9, 0.95, 1.02], [5.05, 1.20, 0.50]], 3), 0.045, web, { n: 4, caps: false }); });
    football(k, [3.85, 1.20, 0.02], { turn: 78, up: 8 }, g); football(k, [4.55, 1.24, 0.08], { turn: 40, up: -10, roll: 20 }, g); football(k, [5.10, 1.16, -0.06], { turn: 96 }, g); football(k, [4.25, 1.22, -0.30], { turn: 60 }, g); football(k, [6.35, 0.27, 0.95], { turn: 30 }, g); football(k, [2.55, 0.27, 1.45], { turn: -50, roll: 60 }, g); each(6, function (i) { tuft(k, 3 + i * 0.6, 0.72 + 0.12 * (i % 2), 0.30, 1, grass[i % 3]); });
    shade(k, [[1.5, -0.3, 2.3, 2.0, 0.74], [0.7, 0.62, 1.1, 0.95, 0.66], [4.4, -0.15, 2.9, 1.8, 0.80], [6.4, 0.90, 0.95, 0.65, 0.7], [2.6, 1.40, 0.95, 0.65, 0.7]]);
  });

  // ---------- for television and for the crowd
  // A scissor lift with a television camera on its deck. Whoever works the camera stands at the mark behind it
  T.model("camera-lift", { w: 10, h: 16, d: 6 }, function (k) {
    var g = kitbag(), body = M.paint("#3f4549", { rough: 0.5, grime: 0.7 }), arm = M.paint("#80682a", { rough: 0.55, grime: 0.8 }), rail = M.metal("#7e8689", { rough: 0.55 }), deck = M.metal("#5f6569", { rib: 0.25, rough: 0.65 }), cam = M.paint("#1a1b1e", { rough: 0.5, grime: 0.2 }), rim = M.paint("#2b2d31", { rough: 0.45 }), glass = M.paint("#0a0f1a", { rough: 0.04, grime: 0 }), cord = M.paint("#141517", { rough: 0.65 }), wood = M.boards("#7a6a55", { h: 0.7, wear: 0.9 }), chrome = M.metal("#a9aeb0", { rough: 0.25 }), hub = M.paint("#6b6f70", { rough: 0.6, grime: 0.9 }), Y0 = 1.95, H = 1.84, D = Y0 + H * 4, P = D + 0.36, j; field(k, 5, 0);
    // the chassis, its trays and hatches, wheels, and the legs that hold it level on grass
    k.group(function () {
      k.box(1.0, 9.0, 0.78, 1.62, -1.22, 1.22, body, { all: true, cell: 4 }); k.box(1.4, 8.6, 1.62, 1.80, -1.05, 1.05, body, { all: true, cell: 4 }); [1, -1].forEach(function (s) { [[3.05, 4.85], [5.05, 6.85]].forEach(function (u) { k.box(u[0], u[1], 0.88, 1.52, s * 1.22, s * 1.27, body, { all: true }); k.box(u[0] + 0.25, u[1] - 0.25, 1.0, 1.24, s * 1.27, s * 1.285, M.metal("#2c3033", { rib: 0.08, across: true }), { all: true }); k.box(u[1] - 0.2, u[1] - 0.08, 1.32, 1.44, s * 1.27, s * 1.30, g.steel, { all: true }); }); k.box(1.0, 9.0, 0.78, 0.86, s * 1.22, s * 1.235, M.paint("#8d7320", { rough: 0.7, grime: 0.8 }), { all: true, cell: 9 }); });
      [2.05, 7.95].forEach(function (u) { [1, -1].forEach(function (s) { k.at({ at: [u, 0.86, s * 1.52], lean: s * 90 }, function () { k.lathe([[0.50, -0.30], [0.80, -0.28], [0.84, -0.14], [0.84, 0.16], [0.79, 0.29], [0.52, 0.30]], 0, 0, g.rubber, { n: 14 }); k.lathe([[0.52, 0.30], [0.48, 0.18], [0.22, 0.20], [0.20, 0.32], [0, 0.32]], 0, 0, hub, { n: 10 }); }); }); });
      [[0.35, 1], [9.65, -1]].forEach(function (q) { [1, -1].forEach(function (s) { var u = q[0], o = s * 2.05; beam(k, [u + q[1] * 1.0, 1.25, s * 1.0], [u, 1.25, o], 0.30, 0.24, body, true); k.rod([u, 0.62, o], [u, 1.95, o], 0.16, body, { n: 6, caps: true }); k.rod([u, 0.30, o], [u, 0.70, o], 0.09, chrome, { n: 6 }); k.lathe([[0.40, 0.24], [0.40, 0.31], [0.12, 0.38]], u, o, g.steel, { n: 9 }); k.box(u - 0.52, u + 0.52, 0, 0.24, o - 0.35, o + 0.35, wood, { all: true }); }); });
    });
    // four pairs of crossed arms, their pins, and the rams that open them
    k.group(function () {
      each(4, function (i) { var a = Y0 + H * i, b = a + H, x = 1.9, z = 8.1; [1, -1].forEach(function (s) { beam(k, [x, a, s * 0.92], [z, b, s * 0.92], 0.30, 0.13, arm); beam(k, [z, a, s * 0.74], [x, b, s * 0.74], 0.30, 0.13, arm); k.rod([5, a + H / 2, s * 0.62], [5, a + H / 2, s * 1.04], 0.12, g.steel, { n: 7, caps: true }); }); [x, z].forEach(function (u) { k.rod([u, a, -1.04], [u, a, 1.04], 0.09, g.steel, { n: 5, caps: true }); }); });
      [1.9, 8.1].forEach(function (u) { k.rod([u, D, -1.04], [u, D, 1.04], 0.09, g.steel, { n: 5 }); }); [[2.9, Y0 + 0.16 * H, 6.6, Y0 + H * 1.76], [7.1, Y0 + H * 2.16, 3.4, Y0 + H * 3.758]].forEach(function (q) { [[q[0], q[1]], [q[2], q[3]]].forEach(function (e) { k.rod([e[0], e[1], -0.92], [e[0], e[1], 0.92], 0.10, arm, { n: 6 }); }); k.rod([q[0], q[1], 0], [lerp(q[0], q[2], 0.62), lerp(q[1], q[3], 0.62), 0], 0.18, body, { n: 7, caps: true }); k.rod([lerp(q[0], q[2], 0.6), lerp(q[1], q[3], 0.6), 0], [q[2], q[3], 0], 0.09, chrome, { n: 6 }); });
    });
    // the deck and its rails; a chain across the way in
    [-2.0, 2.0].forEach(function (o) { k.box(0.68, 9.32, P, P + 0.42, o - 0.03, o + 0.03, M.metal("#6d7478", { rough: 0.6 }), { all: true, cell: 2.4 }); }); k.box(9.27, 9.33, P, P + 0.42, -1.97, 1.97, M.metal("#6d7478", { rough: 0.6 }), { all: true });
    k.box(0.75, 9.25, D + 0.02, D + 0.18, -1.95, 1.95, body, { all: true, cell: 4 }); k.box(0.65, 9.35, D + 0.18, P, -2.05, 2.05, deck, { all: true, cell: 3 });
    k.group(function () {
      var R = [P + 0.42, P + 1.95, P + 3.5]; [-2.0, 2.0].forEach(function (o) { [R[1], R[2]].forEach(function (y) { k.rod([0.7, y, o], [9.3, y, o], 0.068, rail, { n: 6, long: 4.5 }); }); each(5, function (i) { var u = 0.7 + i * 2.15; k.rod([u, P, o], [u, R[2], o], 0.068, rail, { n: 6 }); }); });
      [R[1], R[2]].forEach(function (y) { k.rod([9.3, y, -2], [9.3, y, 2], 0.068, rail, { n: 6 }); }); k.rod([9.3, P, 0], [9.3, R[2], 0], 0.068, rail, { n: 6 }); [0.55, -0.55].forEach(function (o) { k.rod([0.7, P, o * 2.2], [0.7, R[2], o * 2.2], 0.06, rail, { n: 5 }); k.rod([0.7, R[2], o * 2.2], [0.7, R[2], o * 3.63], 0.068, rail, { n: 5 }); }); [R[1], R[2] - 0.05].forEach(function (y) { k.tube([[0.7, y, -1.2], [0.7, y - 0.16, -0.6], [0.7, y - 0.22, 0], [0.7, y - 0.16, 0.6], [0.7, y, 1.2]], 0.028, g.steel, { n: 3 }); });
      k.box(8.35, 8.95, P + 2.9, P + 3.55, 1.72, 1.94, body, { all: true }); k.box(8.42, 8.88, P + 3.0, P + 3.4, 1.70, 1.72, rim, { all: true }); k.box(1.0, 2.5, P, P + 0.85, -1.75, -0.85, cam, { all: true }); k.box(0.98, 2.52, P + 0.60, P + 0.66, -1.77, -0.83, rim, { all: true }); k.box(1.55, 1.95, P + 0.85, P + 0.95, -1.38, -1.22, rim, { all: true });      // the controls, and the case the camera came in
    });
    // the legs, the head and the camera, looking back up the field and down
    var T0 = [5.1, P + 3.05, 0.35]; k.group(function () {
      [[0.95, -0.55], [-0.95, -0.55], [0.0, 1.1]].forEach(function (f) { var n = Math.hypot(f[0], f[1]), a = -f[1] / n * 0.09, b = f[0] / n * 0.09; [1, -1].forEach(function (s) { k.rod([T0[0] + f[0] * 0.12 + a * s, T0[1], T0[2] + f[1] * 0.12 + b * s], [T0[0] + f[0] * 0.62 + a * s, P + 1.18, T0[2] + f[1] * 0.62 + b * s], 0.042, g.steel, { n: 5 }); }); k.rod([T0[0] + f[0] * 0.55, P + 1.5, T0[2] + f[1] * 0.55], [T0[0] + f[0], P + 0.08, T0[2] + f[1]], 0.055, cam, { n: 5 }); k.box(T0[0] + f[0] - 0.09, T0[0] + f[0] + 0.09, P, P + 0.10, T0[2] + f[1] - 0.09, T0[2] + f[1] + 0.09, g.rubber); k.rod([T0[0], P + 0.95, T0[2]], [T0[0] + f[0] * 0.72, P + 0.9, T0[2] + f[1] * 0.72], 0.03, cam, { n: 4 }); });
      k.lathe([[0.16, T0[1] - 0.3], [0.30, T0[1] - 0.05], [0.30, T0[1] + 0.12], [0.20, T0[1] + 0.16], [0.20, T0[1] + 0.36]], T0[0], T0[2], cam, { n: 10 });
      k.at({ at: [T0[0], T0[1] + 0.52, T0[2]], turn: -17, lean: 6 }, function () {
        k.rod([-0.30, 0, 0], [0.30, 0, 0], 0.17, rim, { n: 9, caps: true }); k.box(-0.24, 0.24, 0.15, 0.24, -0.72, 0.75, rim, { all: true });
        k.box(-0.29, 0.29, 0.24, 1.18, -1.05, 0.26, cam, { all: true }); k.box(-0.32, 0.32, 0.34, 1.02, -0.9, -0.05, rim, { all: true }); k.box(-0.23, 0.23, 0.38, 0.98, -1.16, -1.05, rim, { all: true }); k.tube([[0, 1.18, -0.85], [0, 1.42, -0.72], [0, 1.42, -0.12], [0, 1.18, 0.02]], 0.045, cam, { n: 5 });
        k.box(-0.43, 0.43, 0.20, 1.20, 0.26, 1.80, cam, { all: true }); k.box(-0.46, 0.46, 0.17, 1.23, 0.45, 0.52, rim, { all: true }); k.box(-0.46, 0.46, 0.17, 1.23, 1.55, 1.62, rim, { all: true }); k.at({ at: [0, 0.70, 1.80], lean: 90 }, function () { k.lathe([[0.37, 0.10], [0.33, 0.02]], 0, 0, rim, { n: 14 }); k.lathe([[0.33, 0.03], [0.17, 0.07], [0, 0.085]], 0, 0, glass, { n: 14 }); });
        [[[-0.43, 0.20], [0.43, 0.20], [0.60, 0.04], [-0.60, 0.04]], [[0.43, 0.20], [0.43, 1.20], [0.60, 1.38], [0.60, 0.04]], [[0.43, 1.20], [-0.43, 1.20], [-0.60, 1.38], [0.60, 1.38]], [[-0.43, 1.20], [-0.43, 0.20], [-0.60, 0.04], [-0.60, 1.38]]].forEach(function (q) { function f(p, z, r) { return [p[0] * r, 0.70 + (p[1] - 0.70) * r, z]; } k.face(f(q[1], 1.80, 1.03), f(q[0], 1.80, 1.03), f(q[3], 2.50, 1.03), f(q[2], 2.50, 1.03), cam); k.face(f(q[0], 1.80, 1), f(q[1], 1.80, 1), f(q[2], 2.50, 1), f(q[3], 2.50, 1), g.pad); });      // the hood
        k.box(-0.42, 0.42, 1.42, 1.98, -0.92, -0.42, cam, { all: true }); k.box(-0.10, 0.10, 1.18, 1.44, -0.76, -0.56, rim); [[-0.46, -0.42], [0.42, 0.46]].forEach(function (u) { k.box(u[0], u[1], 1.40, 2.02, -1.35, -0.6, g.pad, { all: true }); }); k.box(-0.46, 0.46, 1.98, 2.02, -1.35, -0.6, g.pad, { all: true }); k.face([0.38, 1.47, -0.925], [-0.38, 1.47, -0.925], [-0.38, 1.93, -0.925], [0.38, 1.93, -0.925], M.light("#9fb4d6", 0.35)); k.box(-0.07, 0.07, 2.02, 2.11, -0.62, -0.50, bulb("#ff2a1c", 3), { all: true }); k.halo(0, 2.06, -0.45, 0.35, "#ff3020", 0.20);
        [-1, 1].forEach(function (s) { k.rod([s * 0.30, -0.02, -0.12], [s * 0.56, -0.24, -1.05], 0.035, rim, { n: 4 }); k.rod([s * 0.56, -0.24, -1.05], [s * 0.64, -0.31, -1.35], 0.065, g.pad, { n: 5, caps: true }); k.box(s * 0.56 - 0.06, s * 0.56 + 0.06, -0.30, -0.10, -1.08, -0.92, rim, { all: true }); });
      });
    });
    // the cable: down off the camera, over the edge, and into a coil on the grass
    k.group(function () {
      k.tube(k.curve([[5.45, P + 3.85, -0.72], [5.6, P + 2.2, -1.1], [5.7, P + 0.3, -1.45], [4.9, P + 0.05, -1.6], [2.9, P + 0.05, -1.7], [0.95, P + 0.05, -1.55], [0.52, P - 0.05, -1.4], [0.5, 6.0, -1.55], [0.7, 2.4, -1.45], [0.75, 0.9, -1.55], [0.1, 0.1, -1.0], [-0.3, 0.05, 0.6], [-0.1, 0.05, 2.1]], 2), 0.045, cord, { n: 4 });
      var c = []; each(37, function (i) { var a = i / 12 * 6.2832 + 3.6, r = 0.86 + 0.06 * Math.sin(i * 1.7) - i * 0.004; c.push([0.95 + Math.sin(a) * r, 0.06 + i * 0.006 + 0.02 * Math.sin(i * 2.3), 2.75 + Math.cos(a) * r * 0.92]); }); c.push([2.6, 0.05, 2.9], [4.2, 0.05, 2.5], [5.9, 0.05, 2.8], [7.35, 0.22, 2.75]); k.tube(c, 0.045, cord, { n: 3 });
      k.box(7.3, 8.5, 0.03, 0.62, 2.45, 3.1, M.paint("#4b4f52", { rough: 0.6, grime: 0.5 }), { all: true }); k.box(7.27, 8.53, 0.62, 0.68, 2.42, 3.13, rim, { all: true }); [7.55, 7.9, 8.25].forEach(function (u) { k.box(u - 0.07, u + 0.07, 0.22, 0.36, 3.10, 3.17, rim); });
    });
    shade(k, [[5, -0.3, 8.6, 4.4, 0.48], [5, 0, 3.7, 1.3, 0.72, 1.6], [0.35, 2.05, 1.2, 0.85, 0.6], [9.65, 2.05, 1.2, 0.85, 0.6], [0.35, -2.05, 1.2, 0.85, 0.6], [9.65, -2.05, 1.2, 0.85, 0.6], [0.9, 2.7, 1.9, 1.5, 0.5], [7.9, 2.7, 1.5, 1.0, 0.65]]);
    k.spot("person", 5.3, -1.35, { y: P, turn: -14, pose: "stand" });
  });

  // Two weatherproof loudspeakers near the top of a steel pole, turned a little apart and down
  T.model("speaker-stack", { w: 1, h: 17, d: 1, cell: 5 }, function (k) {
    var g = kitbag(), zinc = M.metal("#7e8689", { rough: 0.55 }), dull = M.metal("#62696c", { rough: 0.62 }), shell = M.paint("#2c2f32", { rough: 0.78, grime: 0.4 }), mesh = M.paint("#131416", { rough: 0.85, grime: 0.5 }), rim = M.paint("#1c1d20", { rough: 0.5 }), conc = M.paint("#7d7a71", { rough: 0.95, grime: 1 }), cord = M.paint("#121315", { rough: 0.6 }); field(k, 0, 0, 0.9);
    k.group(function () { k.lathe([[0.98, 0], [0.98, 0.30], [0.90, 0.40], [0, 0.40]], 0, 0, conc, { n: 14 }); k.box(-0.52, 0.52, 0.40, 0.48, -0.52, 0.52, dull, { all: true }); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) { k.rod([c[0] * 0.40, 0.48, c[1] * 0.40], [c[0] * 0.40, 0.72, c[1] * 0.40], 0.04, zinc, { n: 4 }); k.lathe([[0.085, 0.48], [0.085, 0.58], [0, 0.58]], c[0] * 0.40, c[1] * 0.40, zinc, { n: 6 }); }); [0, 90, 180, 270].forEach(function (a) { k.at({ turn: a }, function () { k.extrude([[0.20, 0.48], [0.50, 0.48], [0.22, 0.95]], "u", -0.03, 0.03, dull); }); }); });
    k.lathe([[0.25, 0.48], [0.19, 15.9], [0.21, 15.92], [0.21, 16.0], [0, 16.06]], 0, 0, zinc, { n: 12 });
    // the yokes and the cabinets: narrower behind than in front, a steel grille over the face
    [[-34, 13.35, 13], [32, 13.05, 16]].forEach(function (q) { k.at({ at: [0, q[1], 0], turn: q[0] }, function () {
      k.group(function () { k.box(-0.30, 0.30, -0.95, -0.75, -0.32, 0.55, dull, { all: true }); k.box(-0.30, 0.30, 0.75, 0.95, -0.32, 0.55, dull, { all: true }); k.box(-0.13, 0.13, -1.95, 1.95, 0.52, 0.64, dull, { all: true }); [-1.95, 1.83].forEach(function (y) { k.rod([0, y < 0 ? -1.9 : 1.9, 1.98], [0, y < 0 ? -1.5 : 1.5, 1.98], 0.07, zinc, { n: 6 }); k.box(-0.13, 0.13, y, y + 0.12, 0.52, 2.10, dull, { all: true }); k.lathe([[0.12, y + (y < 0 ? -0.05 : 0.12)], [0.12, y + (y < 0 ? 0 : 0.18)], [0, y + (y < 0 ? 0 : 0.18)]], 0, 2.0, zinc, { n: 6 }); }); });
      k.at({ at: [0, 0, 1.98], lean: q[2] }, function () {
        k.fine(1.7, function () { k.extrude([[-0.62, -0.86], [0.62, -0.86], [1.02, 0.62], [1.02, 0.80], [0.94, 0.88], [-0.94, 0.88], [-1.02, 0.80], [-1.02, 0.62]], "y", -1.66, 1.66, shell); });
        k.group(function () { k.box(-0.93, 0.93, -1.56, 1.56, 0.88, 0.95, mesh, { cell: 2 }); [[-0.98, 0.98, -1.62, -1.55], [-0.98, 0.98, 1.55, 1.62], [-0.98, -0.91, -1.55, 1.55], [0.91, 0.98, -1.55, 1.55]].forEach(function (b) { k.box(b[0], b[1], b[2], b[3], 0.88, 0.975, rim); }); [-1, 1].forEach(function (s) { k.box(s * 0.83, s * 1.0, -0.35, 0.35, -0.25, 0.05, rim, { all: true }); }); k.box(-0.35, 0.35, -1.3, -0.7, -0.93, -0.86, rim, { all: true }); });
      });
      k.group(function () { k.tube(k.curve([[0.12, 1.3, -0.12], [0.34, 1.55, 0.25], [0.42, 0.1, 0.55], [0.30, -1.35, 0.72], [0.18, -1.05, 1.02]], 2), 0.035, cord, { n: 4 }); });
    }); });
    shade(k, [[0, 0, 2.4, 1.9, 0.76], [0, -0.3, 5.2, 1.5, 0.30]]);
    // power: a pipe up from the ground to a box, and on up the pole
    k.group(function () { k.rod([0.30, 0, 0.30], [0.30, 4.1, 0.30], 0.07, zinc, { n: 6 }); k.box(-0.42, 0.42, 4.1, 5.5, 0.27, 0.72, M.paint("#6f7678", { rough: 0.55, grime: 0.6 }), { all: true }); k.box(-0.36, 0.36, 4.16, 5.44, 0.72, 0.755, M.paint("#767d7f", { rough: 0.55, grime: 0.6 })); k.box(0.22, 0.30, 4.65, 4.95, 0.755, 0.80, rim); k.rod([0.0, 5.5, 0.34], [0.0, 12.0, 0.28], 0.055, zinc, { n: 6 }); [2.2, 7.4, 9.8].forEach(function (y) { k.box(-0.20, 0.42, y, y + 0.10, 0.16, 0.36, dull); }); k.box(-0.16, 0.16, 12.0, 12.35, 0.14, 0.42, dull, { all: true }); [-0.5, 0.5].forEach(function (s) { k.box(s * 0.2 - 0.05, s * 0.2 + 0.05, 4.55, 4.75, 0.755, 0.765, M.paint("#8d7320", { rough: 0.6 })); }); });
  });

  // A small scoreboard on two steel posts. The clock is stopped with 8:47 to play; the score has been switched off
  T.model("scoreboard-small", { w: 12, h: 11.2, d: 2, cell: 5 }, function (k) {
    var g = kitbag(), black = M.paint("#141518", { rough: 0.5, grime: 0.35 }), trim = M.metal("#666c70", { rough: 0.5 }), post = M.metal("#5e6568", { rough: 0.62 }), dull = M.metal("#5a6064", { rough: 0.65 }), conc = M.paint("#7d7a71", { rough: 0.95, grime: 1 }), box = M.paint("#6f7678", { rough: 0.55, grime: 0.6 }), B = 5.35, C = 10.85; field(k, 6, 0);
    [2.3, 9.7].forEach(function (u) { k.lathe([[0.95, 0], [0.95, 0.16], [0.86, 0.24], [0, 0.24]], u, -0.62, conc, { n: 14 }); [[-0.92, -0.86], [-0.38, -0.32]].forEach(function (o) { k.box(u - 0.27, u + 0.27, 0.2, 10.4, o[0], o[1], post, { all: true }); }); k.box(u - 0.035, u + 0.035, 0.2, 10.4, -0.86, -0.38, post, { all: true, skip: "front back top" }); });
    k.group(function () { [B + 0.5, C - 0.7].forEach(function (y) { k.box(0.5, 11.5, y, y + 0.22, -0.32, -0.20, dull, { all: true }); [2.3, 9.7].forEach(function (u) { [-0.4, 0.4].forEach(function (s) { k.rod([u + s, y + 0.11, -1.0], [u + s, y + 0.11, -0.2], 0.035, g.steel, { n: 4, caps: true }); }); k.box(u - 0.5, u + 0.5, y + 0.03, y + 0.19, -1.0, -0.94, dull, { all: true }); }); }); beam(k, [2.55, 1.9, -0.62], [9.45, 5.1, -0.62], 0.16, 0.1, dull); beam(k, [9.45, 1.9, -0.62], [2.55, 5.1, -0.62], 0.16, 0.1, dull); });
    k.box(0.3, 11.7, B, C, -0.20, 0.52, black, { all: true });
    k.fine(2.6, function () { [[0.24, 11.76, B - 0.06, B + 0.10], [0.24, 11.76, C - 0.10, C + 0.06], [0.24, 0.42, B + 0.10, C - 0.10], [11.58, 11.76, B + 0.10, C - 0.10]].forEach(function (b) { k.box(b[0], b[1], b[2], b[3], -0.24, 0.60, trim, { all: true }); }); });
    k.group(function () { [2.6, 9.4].forEach(function (u) { k.rod([u, C + 0.05, 0.15], [u, C + 0.22, 0.15], 0.05, g.steel, { n: 5 }); k.tube([[u - 0.12, C + 0.22, 0.15], [u - 0.10, C + 0.40, 0.15], [u + 0.10, C + 0.40, 0.15], [u + 0.12, C + 0.22, 0.15]], 0.035, g.steel, { n: 4 }); }); [[1.2, 4.6], [7.4, 10.8]].forEach(function (u) { k.box(u[0], u[1], B + 0.9, C - 1.2, -0.26, -0.20, box, { all: true }); k.box(u[1] - 0.3, u[1] - 0.18, B + 2.2, B + 2.6, -0.32, -0.26, g.iron, { all: true }); }); });
    k.sign({ u: 0.42, y: B + 0.10, w: 11.16, h: C - B - 0.20, o: 0.50, thick: 0.04, back: "#0c0d0f", color: "#2a1a08", power: 2.4, halo: 0, res: 84, draw: function (c, w, h) {
      var f = w / 11.16, D = { "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "7": ["11111", "00001", "00010", "00100", "00100", "01000", "01000"], "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"] };
      c.fillStyle = "#0c0d0f"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(255,255,255,.022)"; for (var i = 0; i < 6; i++) c.fillRect(i * w / 6, 0, w / 12, h); c.strokeStyle = "rgba(0,0,0,.8)"; c.lineWidth = 2; for (i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.lineTo(i * w / 6, h); c.stroke(); }
      function dot(x, y, r, on) { if (on) { var gl = c.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9); gl.addColorStop(0, "rgba(255,150,30,.55)"); gl.addColorStop(1, "rgba(255,120,10,0)"); c.fillStyle = gl; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); } c.fillStyle = on ? "#ffa726" : "#241d14"; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); if (on) { c.fillStyle = "#ffdf9a"; c.beginPath(); c.arc(x, y, r * 0.45, 0, 6.2832); c.fill(); } }
      function digit(u, v, p, ch, lit) { for (var y = 0; y < 7; y++) for (var x = 0; x < 5; x++) dot((u + (x + 0.5) * p) * f, h - (v + (6.5 - y) * p) * f, p * 0.36 * f, lit && D[ch][y].charAt(x) === "1"); }
      function frame(u, v, a, b) { c.strokeStyle = "#5f5e58"; c.lineWidth = 0.045 * f; c.strokeRect(u * f, h - (v + b) * f, a * f, b * f); }
      [[1.42, "8", false], [3.36, "8", true], [6.24, "4", true], [8.18, "7", true]].forEach(function (q) { digit(q[0], 2.42, 0.312, q[1], q[2]); }); dot(5.58 * f, h - 3.10 * f, 0.12 * f, true); dot(5.58 * f, h - 3.92 * f, 0.12 * f, true); frame(1.12, 2.14, 8.92, 2.72);
      [[0.62, 2], [4.86, 1], [8.18, 2]].forEach(function (q) { for (var i = 0; i < q[1]; i++) digit(q[0] + 0.22 + i * 1.10, 0.36, 0.172, "8", false); frame(q[0], 0.18, q[1] * 1.10 + 0.24, 1.56); }); [3.62, 6.92].forEach(function (u) { for (var i = 0; i < 3; i++) dot((u + i * 0.36) * f, h - 0.95 * f, 0.10 * f, false); });
    } });
    k.halo(6, B + 3.6, 1.0, 3.4, "#ff9a2c", 0.10); k.light(6, B + 3.6, 2.2, "#ffa234", 0.35, { r: 1.5 });
    shade(k, [[2.3, -0.5, 2.3, 1.8, 0.74], [9.7, -0.5, 2.3, 1.8, 0.74], [6, -1.8, 8.0, 2.4, 0.36]]);
    // its power, up one post
    k.group(function () { k.rod([10.25, 0, -0.62], [10.25, 3.6, -0.62], 0.07, dull, { n: 6 }); k.box(9.99, 10.65, 3.6, 4.7, -0.85, -0.40, box, { all: true }); k.box(10.03, 10.61, 3.66, 4.64, -0.40, -0.37, box); k.box(10.65, 10.73, 4.0, 4.4, -0.68, -0.56, M.paint("#6b2519", { rough: 0.6 }), { all: true }); k.rod([10.3, 4.7, -0.62], [10.3, B + 0.02, -0.45], 0.06, dull, { n: 5 }); });
  });

  // Eight rows of aluminum seats, 40 ft long, the front row at o = 0 and the back one 17 ft behind it. Drawn once, and shown from either side
  function stand(k) {
    var g = kitbag(), alu = M.metal("#858b8e", { rib: 0.16, across: true, rough: 0.5 }), foot = M.metal("#73797c", { rib: 0.12, across: true, rough: 0.6 }), rise = M.metal("#686e71", { rough: 0.6 }), frame = M.metal("#5b6164", { rough: 0.65 }), rail = M.metal("#838a8d", { rough: 0.5 }), nose = M.paint("#8f7a2a", { rough: 0.7, grime: 0.7 }), pad = M.boards("#5f5548", { h: 0.6, wear: 0.9 }), r, L = 0.3, R = 39.7, A = 18.1, B = 21.9;
    function F(r) { return 1.0 + 0.66 * r; } function Z(r) { return -0.2 - 2.05 * r; }
    for (r = 0; r < 8; r++) {
      var y = F(r), z = Z(r), O = { all: true, cell: 10 };
      k.box(L, R, y - 0.15, y, z - 0.80, z, foot, O); if (r) k.box(L, R, y - 0.15, y, z - 0.80 + 1.28, z + 0.06, foot, O);                       // two planks to put your feet on
      k.box(L, A, y + 1.28, y + 1.42, z - 2.02, z - 1.20, alu, O); k.box(B, R, y + 1.28, y + 1.42, z - 2.02, z - 1.20, alu, O);                 // and one to sit on
      if (r < 7) k.box(L, R, y + 0.02, y + 0.50, z - 2.08, z - 2.04, rise, { all: true, cell: 10, skip: "left right top bottom" }); k.box(A + 0.1, B - 0.1, y - 0.16, y + 0.012, z - 0.10, z + 0.022 + (r ? 0.055 : 0), nose, { skip: "left right bottom" });
    }
    k.box(L, R, 0.42, 0.84, -0.34, -0.28, rise, { all: true, cell: 7 }); k.box(A + 0.2, B - 0.2, 0.34, 0.48, -0.25, 0.70, foot, { all: true }); k.box(A + 0.2, B - 0.2, 0.33, 0.49, 0.62, 0.722, nose, { skip: "bottom" }); [A + 0.4, B - 0.52].forEach(function (u) { k.box(u, u + 0.12, 0, 0.34, -0.2, 0.55, frame, { all: true }); });
    // seven frames under it: a sill on the ground, legs, a sloping beam, and a bracket up to every seat
    k.group(function () {
      var U = [1.0, 7.3, 13.6, 20.0, 26.4, 32.7, 39.0], yb = function (o) { return 0.62 + (-o - 0.2) * 0.322; };
      U.forEach(function (u, i) {
        k.box(u - 0.11, u + 0.11, 0.10, 0.26, -16.9, -0.4, frame, { all: true, cell: 8 }); beam(k, [u, yb(-0.4), -0.4], [u, yb(-16.8), -16.8], 0.26, 0.14, frame, true); [-0.9, -8.6, -16.4].forEach(function (o) { k.box(u - 0.45, u + 0.45, 0, 0.10, o - 0.4, o + 0.4, pad, { all: true, skip: "bottom" }); });
        [[-0.55], [-5.6], [-11.0], [-16.5]].forEach(function (o) { beam(k, [u, 0.26, o[0]], [u, yb(o[0]) - 0.1, o[0]], 0.16, 0.14, frame); }); beam(k, [u, 0.3, -5.8], [u, yb(-10.8) - 0.1, -10.8], 0.10, 0.08, frame); beam(k, [u, 0.3, -11.2], [u, yb(-16.3) - 0.1, -16.3], 0.10, 0.08, frame);
        if (i !== 3) for (r = 0; r < 8; r++) k.box(u - 0.05, u + 0.05, yb(Z(r) - 1.6), F(r) + 1.28, Z(r) - 1.70, Z(r) - 1.56, frame, { all: true, skip: "top bottom" });
      });
      [[0, 1], [2, 3], [3, 4], [5, 6]].forEach(function (b) { [[-16.55, 5.75], [-11.05, 4.0]].forEach(function (q) { beam(k, [U[b[0]], 0.35, q[0]], [U[b[1]], q[1] - 0.2, q[0]], 0.10, 0.07, frame); beam(k, [U[b[1]], 0.35, q[0] - 0.08], [U[b[0]], q[1] - 0.2, q[0] - 0.08], 0.10, 0.07, frame); }); }); beam(k, [1, 3.0, -16.62], [39, 3.0, -16.62], 0.14, 0.08, frame);
    });
    // rails: up both ends, along the back, and hoops in the middle of the steps
    k.group(function () {
      [0.12, 39.88].forEach(function (u) { [3.55, 2.75, 1.95, 1.15].forEach(function (h) { k.rod([u, F(1) + h, Z(1) - 0.5], [u, F(7) + h + (h > 3 ? 1.0 : h > 2 ? 0.7 : 0.35), Z(7) - 2.2], h > 3 ? 0.075 : 0.055, rail, { n: 5, long: 7.5 }); }); [1, 2.5, 4, 5.5, 7].forEach(function (r) { var t = (r - 1) / 6 * (6 * 2.05) / (6 * 2.05 + 1.7); k.rod([u, F(r) - 0.6, Z(r) - 0.5], [u, F(1) + 3.55 + (F(7) - F(1) + 1.0) * t, Z(r) - 0.5], 0.065, rail, { n: 5 }); }); });
      var K = F(7), W = Z(7) - 2.2; [1.0, 1.85, 2.7, 3.6, 4.55].forEach(function (h) { k.rod([0.12, K + h, W], [39.88, K + h, W], h > 4 ? 0.075 : 0.055, rail, { n: 4, long: 10 }); }); [0.12, 7.3, 13.6, 20, 26.4, 32.7, 39.88].forEach(function (u) { k.rod([u, K - 0.6, W], [u, K + 4.55, W], 0.075, rail, { n: 6, long: 3 }); });
      [0, 2, 4, 6].forEach(function (r) { var a = [20, F(r), Z(r) - 0.45], b = [20, F(r + 1), Z(r + 1) - 0.75]; k.tube([a, [20, a[1] + 2.55, a[2]], [20, a[1] + 2.82, a[2] - 0.25], [20, b[1] + 2.90, b[2] + 0.25], [20, b[1] + 2.62, b[2]], b], 0.07, rail, { n: 6 }); k.rod([20, a[1] + 1.5, a[2]], [20, b[1] + 1.5, b[2]], 0.05, rail, { n: 4 }); });
    });
    // what gets left on the seats: cushions, a blanket, cups
    var gold = M.cloth("#8a6a24", { through: 0 }), dark = M.cloth("#26292d", { through: 0 }), cup = M.paint("#b9b6ab", { rough: 0.6 });
    k.fine(2.6, function () {
      [[4.1, 1, 0], [9.6, 3, 1], [24.8, 0, 1], [30.7, 4, 0], [36.4, 2, 1], [12.8, 6, 0], [34.2, 6, 1]].forEach(function (q) { var y = F(q[1]) + 1.42, z = Z(q[1]) - 1.6; k.box(q[0], q[0] + 1.25, y, y + 0.16, z - 0.48, z + 0.50, q[2] ? gold : dark, { all: true, skip: "bottom" }); });
      [[7.6, 2], [27.1, 1], [15.2, 4], [37.6, 5], [23.3, 5]].forEach(function (q) { k.lathe([[0.12, F(q[1])], [0.17, F(q[1]) + 0.52], [0.15, F(q[1]) + 0.52], [0, F(q[1]) + 0.46]], q[0], Z(q[1]) - 0.62, cup, { n: 7 }); });
      var y = F(5) + 1.42, z = Z(5) - 1.2; k.loft([[z - 0.75, y + 0.05], [z - 0.4, y + 0.09], [z + 0.02, y + 0.06], [z + 0.09, y - 0.35], [z + 0.06, y - 0.95]].map(function (p, i) { var w = []; each(8, function (j) { w.push([8.0 + j * 0.42 + 0.05 * Math.sin(i * 2 + j), p[1] + (i === 4 ? 0.10 * Math.sin(j * 1.7) : 0), p[0] + (i > 2 ? 0.05 * Math.sin(j * 2.1) : 0)]); }); return w; }), M.cloth("#4d2a26", { through: 0 }), { closed: false, flip: true });
    });
    // room for about forty people, none of them sitting on a cushion: y is the plank under their feet, o the middle of the seat
    var who = [[2.2, 6.6, 11.2, 14.3, 16.7, 27.0, 32.6, 37.4], [6.8, 8.7, 13.6, 24.1, 29.3, 31.2, 35.8], [3.0, 4.9, 10.4, 12.3, 23.6, 26.2, 31.8], [2.4, 6.0, 14.9, 16.8, 25.0, 28.4, 33.9], [5.2, 9.3, 25.8, 27.7, 36.6], [3.6, 14.2, 29.0, 34.4], [6.2, 26.0, 38.0]];
    who.forEach(function (row, r) { row.forEach(function (u) { k.spot("person", u, Z(r) - 1.58, { y: F(r), turn: k.between(-10, 10), pose: "sit" }); }); });
  }
  T.model("bleacher", { w: 40, h: 10.3, d: 17, cell: 5 }, function (k) { field(k, 20, 0); stand(k); shade(k, [[20, -8.9, 18.6, 7.3, 0.74, 3.4], [20.5, -11.5, 17.5, 6.5, 0.34, 6]]); });
  // the same stand with its back to the field: frames, braces and the undersides of the seats
  T.model("bleacher-back", { w: 40, h: 10.3, d: 17, cell: 5 }, function (k) {
    field(k, 20, 0); k.at({ at: [40, 0, -16.9], turn: 180 }, function () { stand(k); });
    var cup = M.paint("#b9b6ab", { rough: 0.6 }), grass = STRAW(); k.group(function () { [[6.4, -2.2, 40], [15.1, -1.1, 130], [16.0, -4.4, 75], [29.7, -0.7, 10], [33.8, -3.1, 100]].forEach(function (q) { k.at({ at: [q[0], 0.15, q[1]], turn: q[2], lean: 86 }, function () { k.lathe([[0.12, 0], [0.17, 0.52]], 0, 0, cup, { n: 7 }); k.lathe([[0.115, 0.03], [0, 0.03]], 0, 0, cup, { n: 7 }); }); }); });
    each(18, function (i) { tuft(k, 1.0 + i * 2.2 + k.between(-0.8, 0.8), k.between(-1.2, -0.1), k.between(0.4, 0.85), 1, grass[i % 3]); });
    shade(k, [[20, -8.4, 18.6, 7.0, 0.74, 3.4], [20, -7.5, 17.5, 6, 0.30, 6]]);
  });

  // A slim black pole with a plain gold banner on it
  T.model("banner-pole", { w: 3, h: 16.6, d: 1, cell: 3 }, function (k) {
    var iron = M.paint("#17181b", { rough: 0.36, grime: 0.15 }), gold = M.cloth("#1a1b1e", { through: 0.10 }), hem = M.cloth("#a87a22", { through: 0 }), conc = M.paint("#7d7a71", { rough: 0.95, grime: 1 }), rows = []; field(k, 1, 0);
    k.group(function () { k.lathe([[0.62, 0], [0.62, 0.16], [0.55, 0.22], [0, 0.22]], 0, 0, conc, { n: 12 }); k.lathe([[0.36, 0.22], [0.36, 0.34], [0.27, 0.46], [0.25, 1.35], [0.30, 1.42], [0.30, 1.52], [0.17, 1.72]], 0, 0, iron, { n: 10 }); });
    shade(k, [[0, 0, 1.7, 1.3, 0.74], [0.4, -0.2, 3.6, 1.1, 0.26]]); k.lathe([[0.155, 1.7], [0.125, 15.9]], 0, 0, iron, { n: 9 }); k.group(function () { k.lathe([[0.19, 15.85], [0.19, 15.98], [0.07, 16.06], [0.07, 16.14]], 0, 0, iron, { n: 9 }); k.ball([0, 16.32, 0], 0.21, iron, { n: 9 });
      [15.35, 8.55].forEach(function (y) { k.lathe([[0.21, y - 0.16], [0.21, y + 0.16]], 0, 0, iron, { n: 9 }); k.rod([0.1, y, 0], [2.95, y + (y > 10 ? 0.04 : -0.05), 0], 0.055, iron, { n: 6 }); k.ball([2.98, y + (y > 10 ? 0.04 : -0.05), 0], 0.095, iron, { n: 6 }); }); });
    // the cloth is sewn round both arms; the wind leans on the middle of it
    function at(s, t, z) { var b = Math.sin(t * Math.PI), e = 0.35 + 0.65 * s; return [0.42 + s * 2.38 - 0.06 * b * s, 8.55 + t * 6.8 + 0.03 * s, 0.46 * b * e * Math.sin(s * 2.8 + 0.5 + t * 1.2) + 0.035 * Math.sin(s * 10 + t * 4) * (0.35 + b) * (s > 0.02 && s < 0.98 ? 1 : 0.6) + z]; }
    each(11, function (i) { var w = []; each(11, function (j) { w.push(at(j / 10, i / 10, 0)); }); rows.push(w); }); k.fine(1.3, function () { sheet(k, rows, gold, 1.95); });
    // ROLL CORN printed on it in gold, read upward: a sign cut into pieces that follow the cloth
    (function () {
      var face = k.face; k.face = function (a, b, c, d, m, o) { var U = o.uv; function p(i, j) { return at(i / 5, j / 10, 0.06); } function t(i, j) { return [lerp(U[0][0], U[1][0], i / 5), lerp(U[0][1], U[3][1], j / 10)]; } each(10, function (j) { each(5, function (i) { face(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), m, { uv: [t(i, j), t(i + 1, j), t(i + 1, j + 1), t(i, j + 1)], blend: true, cell: 9 }); }); }); };
      k.sign({ cut: true, u: 0, y: 0, w: 2.38, h: 6.8, res: 36, color: "#d8a437", plane: function (a, b) { return [a, b, 0]; }, draw: function (c, w, h) { c.save(); c.translate(w * 0.50, h * 0.5); c.rotate(-Math.PI / 2); c.fillStyle = "#d8a437"; c.textAlign = "center"; c.textBaseline = "alphabetic"; var z = w * 0.62; c.font = "700 " + z + "px 'Antonio','Arial Narrow',sans-serif"; var l = c.measureText("ROLL CORN").width, b = c.measureText("R").actualBoundingBoxAscent || z * 0.86; c.scale(h * 0.84 / l, w * 0.60 / b); c.fillText("ROLL CORN", 0, b / 2); c.restore(); } }); k.face = face;
    })();
    k.group(function () { [[0, 0.045], [0.955, 1]].forEach(function (t) { [1, -1].forEach(function (s) { var r = []; [0, 1].forEach(function (i) { var w = []; each(5, function (j) { var p = at(j / 4, t[i], 0); w.push([p[0], p[1], s * 0.075]); }); r.push(w); }); k.loft(r, hem, { closed: false, flip: s < 0 }); }); }); [0.42, 1.2, 2.0, 2.8].forEach(function (u) { [15.35, 8.55].forEach(function (y) { k.lathe([[0.085, -0.05], [0.085, 0.05]].map(function (q) { return [q[0], y + q[1] + 0.02]; }), u, 0, iron, { n: 6 }); }); }); });
  });

  // Three trash barrels at the end of a game: steel drums, dented, with bags in them
  T.model("barrels", { w: 8.4, h: 3.8, d: 2.4 }, function (k) {
    var g = kitbag(), bag = M.paint("#1a1b1d", { rough: 0.35, grime: 0.1 }), cup = M.paint("#c1beb2", { rough: 0.6 }), card = M.paint("#8a6f4c", { rough: 0.9, grime: 0.6 }), foil = M.metal("#8d9294", { rough: 0.4 }), grass = STRAW(); field(k, 4.2, 0);
    function drum(u, o, turn, m, dents, y1) {
      var ys = [[0, 0.90], [0.05, 0.95], [0.92, 0.94], [1.0, 1.0], [1.08, 0.94], [1.86, 0.94], [1.94, 1.0], [2.02, 0.94], [2.84, 0.95], [2.90, 0.99]]; k.at({ at: [u, 0, o], turn: turn }, function () { k.fine(1.5, function () { k.loft(ys.map(function (q) { var w = []; each(15, function (j) { var a = j / 15 * 6.2832, r = q[1]; dents.forEach(function (d) { var da = Math.atan2(Math.sin(a - d[0]), Math.cos(a - d[0])); r -= d[2] * Math.exp(-da * da * 5 - (q[0] - d[1]) * (q[0] - d[1]) * 2.2); }); w.push([Math.sin(a) * r, q[0], Math.cos(a) * r]); }); return w; }), m, {}); }); });
    }
    function liner(u, o, low, s) { k.group(function () { k.loft([[1.03, 2.90 - low], [1.05, 2.93], [0.96, 2.97], [0.88, 2.92], [0.80, 2.45]].map(function (q, i) { var w = []; each(15, function (j) { var a = j / 15 * 6.2832; w.push([u + Math.sin(a) * q[0] * (1 + 0.02 * Math.sin(j * 4 + s)), q[1] - (i ? 0 : 0.07 * Math.sin(j * 2.3 + s) + 0.05 * Math.sin(j * 5.1 + s)), o + Math.cos(a) * q[0] * (1 + 0.02 * Math.sin(j * 5 + s))]); }); return w; }), bag, {}); }); }
    drum(1.3, 0, 20, M.paint("#3d4a3a", { rough: 0.5, grime: 0.9 }), [[0.4, 1.5, 0.16], [2.6, 0.5, 0.1], [-1.2, 2.4, 0.08]]); drum(3.75, 0.22, 140, M.metal("#50575a", { rough: 0.62 }), [[2.2, 1.45, 0.13], [-2.6, 2.3, 0.10]]); drum(6.4, -0.12, 75, M.paint("#2b3f57", { rough: 0.5, grime: 0.8 }), [[-1.0, 0.6, 0.12], [0.6, 2.2, 0.07]]);
    liner(1.3, 0, 0.5, 1); liner(3.75, 0.22, 0.75, 4);
    // the first is heaped, the second has room yet, the third has its lid
    k.group(function () {
      k.loft([[0.86, 2.70], [0.80, 3.02], [0.55, 3.26], [0.20, 3.36]].map(function (q, i) { var w = []; each(10, function (j) { var a = j / 10 * 6.2832; w.push([1.3 + Math.sin(a) * q[0] * (1 + 0.10 * Math.sin(j * 3 + i)), q[1] + 0.07 * Math.sin(j * 2.2 + i * 2), Math.cos(a) * q[0]]); }); return w; }), M.paint("#6f6a5e", { rough: 0.9, grime: 1 }), { caps: true });
      function litter(u, y, o, t, l, r) { k.at({ at: [u, y, o], turn: t, lean: l, roll: r || 0 }, function () { k.lathe([[0.12, 0], [0.17, 0.5]], 0, 0, cup, { n: 7 }); k.lathe([[0.115, 0.02], [0, 0.02]], 0, 0, cup, { n: 7 }); }); }
      litter(1.05, 3.22, 0.35, 30, 70); litter(1.6, 3.16, 0.30, -60, 60); litter(1.45, 3.30, -0.25, 170, 20); litter(0.75, 3.02, -0.1, 250, 80); litter(3.6, 2.62, 0.5, 80, 75); litter(4.0, 2.60, 0.1, 10, 80); litter(2.35, 0.14, 1.5, 35, 88);
      k.at({ at: [1.0, 3.20, -0.35], turn: 24, roll: 16 }, function () { k.box(-0.42, 0.42, 0, 0.12, -0.3, 0.3, card, { all: true }); }); k.at({ at: [1.62, 3.12, 0.02], turn: -30, roll: -28 }, function () { k.box(-0.30, 0.30, 0, 0.45, -0.22, 0.22, card, { all: true }); }); k.ball([1.28, 3.38, 0.08], [0.17, 0.13, 0.15], foil, { n: 5 }); k.ball([3.4, 2.58, 0.05], [0.42, 0.22, 0.38], M.paint("#6f6a5e", { rough: 0.9, grime: 1 }), { n: 7 }); k.ball([4.05, 2.55, 0.45], [0.36, 0.2, 0.32], card, { n: 6 }); bottle(k, 4.02, 2.62, -0.2, M.paint("#75857f", { rough: 0.2 }), g.orange);
      k.lathe([[1.04, 2.74], [1.05, 2.96], [0.99, 3.02], [0.86, 3.28], [0.60, 3.50], [0.28, 3.62], [0, 3.65]], 6.4, -0.12, M.paint("#22344a", { rough: 0.45, grime: 0.7 }), { n: 15 }); k.at({ at: [6.4, 3.23, -0.12], turn: 12, lean: -28 }, function () { k.box(-0.42, 0.42, -0.24, 0.24, 0.70, 0.84, g.iron, { all: true }); k.box(-0.36, 0.36, -0.18, 0.16, 0.84, 0.86, M.metal("#6d7478", { rough: 0.45 })); });
      // a bag tied off and left beside them
      k.loft([[0.10, 0.02], [0.62, 0.05], [0.80, 0.45], [0.72, 0.95], [0.42, 1.32], [0.13, 1.50], [0.10, 1.60], [0.22, 1.80]].map(function (q, i) { var w = []; each(11, function (j) { var a = j / 11 * 6.2832; w.push([7.78 + Math.sin(a) * q[0] * (1 + 0.09 * Math.sin(j * 2.7 + i * 1.3)), q[1] + (i > 0 && i < 6 ? 0.04 * Math.sin(j * 3.3 + i) : 0), 0.62 + Math.cos(a) * q[0] * (1 + 0.08 * Math.sin(j * 1.9 + i))]); }); return w; }), bag, { caps: true });
    });
    [[0.4, 0.7], [2.5, 0.9], [5.2, 0.75], [7.1, -0.9], [1.6, 1.0], [4.6, 1.15]].forEach(function (q, i) { tuft(k, q[0], q[1], 0.38, 1, grass[i % 3]); });
    shade(k, [[1.35, -0.05, 2.35, 2.0, 0.80], [3.75, 0.15, 2.35, 2.0, 0.80], [6.4, -0.15, 2.35, 2.0, 0.80], [7.85, 0.45, 1.7, 1.5, 0.76], [2.35, 1.5, 0.6, 0.4, 0.55]]);
  });

  // Crowd-control barriers: two 8 ft lengths hooked end to end, and on into the next copy
  T.model("bike-police-rail", { w: 16, h: 3.8, d: 2, cell: 5 }, function (k) {
    var zinc = M.metal("#646b6e", { rough: 0.55 }), dull = M.metal("#50575a", { rough: 0.65 }); field(k, 8, 0, 1, 3, 3); shade(k, [[1.25, 0, 0.75, 1.5, 0.58], [6.75, 0, 0.75, 1.5, 0.58], [9.25, 0, 0.75, 1.5, 0.58], [14.75, 0, 0.75, 1.5, 0.58], [8, -0.5, 40, 0.3, 0.22, 0.5]], [0, 16, -1.7, 1.7]);
    [0, 8].forEach(function (u0, n) { k.at({ at: [u0, 0, 0], lean: n ? 0.8 : -0.6 }, function () {
      var a = 0.14, b = 7.86, lo = 0.62, hi = 3.62; k.group(function () {
        k.tube([[a, 0.10, 0], [a, hi - 0.30, 0], [a + 0.09, hi - 0.09, 0], [a + 0.30, hi, 0], [2.7, hi, 0], [5.3, hi, 0], [b - 0.30, hi, 0], [b - 0.09, hi - 0.09, 0], [b, hi - 0.30, 0], [b, 0.10, 0]], 0.068, zinc, { n: 6 }); k.rod([a, lo, 0], [b, lo, 0], 0.06, zinc, { n: 5, long: 2.7 });
        each(16, function (i) { var u = a + (i + 1) * (b - a) / 17; k.rod([u, lo, 0], [u, hi, 0], 0.036, zinc, { n: 4 }); });
        [1.25, 6.75].forEach(function (u, i) { k.box(u - 0.14, u + 0.14, 0.0, 0.055, -0.95, 0.95, dull, { all: true }); k.extrude([[-0.42, 0.055], [0.42, 0.055], [0.07, 0.56], [-0.07, 0.56]], "u", u - 0.03, u + 0.03, dull); });
        [1.1, 2.9].forEach(function (y) { k.tube([[a, y, 0], [a - 0.13, y, 0.05], [a - 0.15, y - 0.16, 0.05]], 0.032, dull, { n: 4 }); k.lathe([[0.10, y - 0.06], [0.10, y + 0.02]], b + 0.02, 0, dull, { n: 7 }); });
      });
    }); });
  });
})();
