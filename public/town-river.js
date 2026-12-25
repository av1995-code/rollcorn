// The Iowa River through town: its bridges, the dam, the buildings that stand in the water, and the two banks. Sizes and colors
// are taken from photographs. The river runs along the field like a street of water: the near bank is at o = 0, the water lies nine
// feet below the walk between o = -20 and o = -230, and the far bank climbs behind it. The bridges run straight away from you.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of, PI = Math.PI, WATER = -9;

  // ---------- small parts everything on the river shares
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  // A smooth line of heights through [[o, y], ...], o falling away from you. Gives the height at any o
  function track(t) {
    return function (o) {
      var i = 0; while (i < t.length - 2 && o < t[i + 1][0]) i++; var a = t[i], b = t[i + 1], p = t[i - 1] || a, n = t[i + 2] || b, h = b[0] - a[0], q = clamp((o - a[0]) / h, 0, 1), q2 = q * q, q3 = q2 * q;
      return (2 * q3 - 3 * q2 + 1) * a[1] + (q3 - 2 * q2 + q) * h * (b[1] - p[1]) / (b[0] - p[0]) + (3 * q2 - 2 * q3) * b[1] + (q3 - q2) * h * (n[1] - a[1]) / (n[0] - a[0]);
    };
  }
  function stops(a, b, step) { var n = Math.max(1, Math.round(Math.abs(b - a) / step)), o = []; for (var i = 0; i <= n; i++) o.push(mix(a, b, i / n)); return o; }
  // Four corners that show their face toward out, whichever way round they are given
  function quad(k, a, b, c, d, m, out, q) {
    var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) k.face(b, a, d, c, m, q); else k.face(a, b, c, d, m, q);
  }
  // An outline [[u, y], ...] (anticlockwise as you face it) carried back along the stops in os and lifted by lift(o). The outline may be a function of o. open: edges left out
  function run(k, os, outline, lift, m, q) {
    q = q || {}; var get = typeof outline === "function" ? outline : function () { return outline; }, up = lift || function () { return 0; }, i, j;
    for (i = 0; i < os.length - 1; i++) {
      var a = os[i], b = os[i + 1], A = get(a), B = get(b), ya = up(a), yb = up(b); if (a > b) { var t = a; a = b; b = t; t = A; A = B; B = t; t = ya; ya = yb; yb = t; }
      for (j = 0; j < A.length; j++) { if (q.open && q.open.indexOf(j) >= 0) continue; var e = (j + 1) % A.length; k.face([A[j][0], A[j][1] + ya, a], [A[e][0], A[e][1] + ya, a], [B[e][0], B[e][1] + yb, b], [B[j][0], B[j][1] + yb, b], m, q); }
    }
  }
  function rect(u0, u1, y0, y1) { return [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]; }
  // An upright bar you see from the front and the left
  function bar(k, u, o, y0, y1, w, m) { var h = w / 2; k.face([u - h, y0, o - h], [u - h, y0, o + h], [u - h, y1, o + h], [u - h, y1, o - h], m, FLAT); k.face([u - h, y0, o + h], [u + h, y0, o + h], [u + h, y1, o + h], [u - h, y1, o + h], m, FLAT); }
  var FLAT = { cell: 99 };
  // A flat ribbon bent through [[o, y], ...], standing across the view from the left
  function ribbon(k, u, pts, w, m) {
    each(pts.length - 1, function (i) {
      var a = pts[i], b = pts[i + 1], p = pts[i - 1] || a, n = pts[i + 2] || b, na = nor(p, b), nb = nor(a, n), h = w / 2;
      quad(k, [u, a[1] - na[1] * h, a[0] - na[0] * h], [u, b[1] - nb[1] * h, b[0] - nb[0] * h], [u, b[1] + nb[1] * h, b[0] + nb[0] * h], [u, a[1] + na[1] * h, a[0] + na[0] * h], m, [-1, 0, 0], FLAT);
    });
    function nor(a, b) { var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; }
  }
  // Stone or concrete standing in water: the outline [[u, o], ...] stepped up through [[grow, y], ...], stained dark where the river reaches it
  function standing(k, outline, c, steps, m, wet) {
    function grown(g) { return outline.map(function (p) { var x = p[0] - c[0], y = p[1] - c[1], l = Math.hypot(x, y) || 1; return [p[0] + x / l * g, p[1] + y / l * g]; }); }
    each(steps.length - 1, function (i) {
      var A = grown(steps[i][0]), B = grown(steps[i + 1][0]), y0 = steps[i][1], y1 = steps[i + 1][1], n = A.length; each(n, function (j) { var e = (j + 1) % n, x = (A[j][0] + A[e][0]) / 2 - c[0], z = (A[j][1] + A[e][1]) / 2 - c[1]; quad(k, [A[j][0], y0, A[j][1]], [A[e][0], y0, A[e][1]], [B[e][0], y1, B[e][1]], [B[j][0], y1, B[j][1]], y1 <= WATER + 1.6 && wet ? wet : m, Math.abs(y1 - y0) < 0.01 ? [0, 1, 0] : [x, 0.001, z]); });
    });
    var top = steps[steps.length - 1]; k.extrude(grown(top[0]), "y", top[1] - 0.02, top[1], m, { caps: "front", open: outline.map(function (p, i) { return i; }) });
  }

  // ---------- the footbridge at the Union, 1935: slim mint-green steel, gray piers, black lanterns
  function pylonLamp(k, u, y, o, q) {
    q = q || {}; var iron = M.paint("#15171a", { rough: 0.42, grime: 0.2 }), n = q.far ? 8 : 12;
    k.group(function () {
      k.box(u - 0.72, u + 0.72, y, y + 0.34, o - 0.72, o + 0.72, iron, { all: true }); k.box(u - 0.56, u + 0.56, y + 0.34, y + 0.74, o - 0.56, o + 0.56, iron, { skip: "bottom", all: true });
      quadPost(k, u, o, 0.44, y + 0.74, 0.34, y + 3.05, iron);
      k.lathe([[0.34, y + 2.95], [0.66, y + 3.14], [0.66, y + 3.30], [0.48, y + 3.34]], u, o, iron, { n: n }); k.lathe([[0.45, y + 3.34], [0.45, y + 4.62]], u, o, M.light(q.color || "#ffe3b8", 5.0), { n: n });
      each(q.far ? 4 : 6, function (i) { var a = i / (q.far ? 4 : 6) * 2 * PI + 0.3; k.rod([u + Math.sin(a) * 0.50, y + 3.32, o + Math.cos(a) * 0.50], [u + Math.sin(a) * 0.50, y + 4.64, o + Math.cos(a) * 0.50], 0.035, iron, { n: 3 }); });
      k.lathe([[0.64, y + 4.58], [0.70, y + 4.66], [0.66, y + 4.78], [0.32, y + 5.06], [0.13, y + 5.14], [0.10, y + 5.38], [0.01, y + 5.44]], u, o, iron, { n: n });
    });
    k.light(u, y + 3.95, o, "#ffdcae", q.power || 1.5, { r: 0.5 }); k.halo(u, y + 3.95, o, 3.2, "#ffe0b4", 0.30);
  }
  // A square post that narrows as it rises
  function quadPost(k, u, o, a, y0, b, y1, m) { k.face([u - a, y0, o + a], [u + a, y0, o + a], [u + b, y1, o + b], [u - b, y1, o + b], m, FLAT); k.face([u - a, y0, o - a], [u - a, y0, o + a], [u - b, y1, o + b], [u - b, y1, o - b], m, FLAT); k.face([u + a, y0, o + a], [u + a, y0, o - a], [u + b, y1, o - b], [u + b, y1, o + b], m, FLAT); k.face([u + a, y0, o - a], [u - a, y0, o - a], [u - b, y1, o - b], [u + b, y1, o - b], m, FLAT); }
  // A low wall that follows a line of points on the ground, thick through, with a cap
  function lowWall(k, pts, th, y0, y1, m, cap, q) {
    q = q || {}; function side(g) { var L = [], R = []; pts.forEach(function (p, i) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; L.push([p[0] - z / l * g, p[1] + x / l * g]); R.push([p[0] + z / l * g, p[1] - x / l * g]); }); return L.concat(R.reverse()); }
    k.extrude(side(th / 2), "y", y0, y1, m, { caps: false, cell: q.cell }); if (cap) k.extrude(side(th / 2 + (q.over === undefined ? 0.14 : q.over)), "y", y1, y1 + (q.capH || 0.32), cap, { cell: q.cell });
  }

  T.model("imu-footbridge", { w: 24, h: 16, d: 258, cell: 5 }, function (k) {
    var girder = M.paint("#6b9f90", { rough: 0.5, grime: 0.75 }), rail = M.paint("#a4bfa8", { rough: 0.5, grime: 0.45 }), deckM = M.paint("#a19e94", { rough: 0.95, grime: 0.62 }), gray = M.paint("#a7a8a1", { rough: 0.92, grime: 0.95 }), wet = M.paint("#57564b", { rough: 0.55, grime: 1 }), lime = M.stone("#b1a992", { h: 0.62, long: 2.6, relief: 0.4 }), cap = M.stone("#bdb6a4", { h: 2, long: 2.2, relief: 0.2 });
    k.plot = [-16, 40, -16, 32];
    var deck = track([[0, 0.10], [-0.9, 0.31], [-14, 0.33], [-26, 1.0], [-60, 3.9], [-96, 5.9], [-128, 6.5], [-162, 6.1], [-200, 4.4], [-236, 2.2], [-258, 1.3]]), P = [-20, -90, -164, -234], L = 6.55, R = 17.45, near = -92;
    function deep(o) { for (var i = 0; i < 3; i++) if (o <= P[i] && o >= P[i + 1]) { var t = (o - (P[i] + P[i + 1]) / 2) / ((P[i] - P[i + 1]) / 2), ends = i === 0 && t > 0 || i === 2 && t < 0; return 3.0 + (ends ? 0.9 : 2.7) * t * t; } return 3.4; }
    function under(o) { return deck(o) - 0.35 - deep(o); }
    var os = stops(-18, -236, 6);
    // the walk itself, and the steel that carries it
    run(k, stops(-0.9, -258, 5.4), [[L + 0.3, 0], [R - 0.3, 0]], deck, deckM, { open: [0] });
    [[L, -1], [R, 1]].forEach(function (g) {
      var u = g[0], s = g[1], left = s < 0; run(k, os, function (o) { return left ? [[u, under(o)], [u + 0.5, under(o)], [u + 0.5, deck(o)], [u, deck(o)]] : [[u - 0.5, under(o)], [u, under(o)], [u, deck(o)], [u - 0.5, deck(o)]]; }, null, girder, { open: left ? [1, 2] : [2, 3], cell: left ? 3 : 7 });
      k.group(function () {
        run(k, os, function (o) { var y = under(o); return rect(u - 0.55, u + 0.55, y - 0.16, y); }, null, girder, { open: left ? [1] : [3] });
        run(k, stops(-16, -257, 8), rect(u - 0.30, u + 0.30, -0.42, 0.30), deck, rail, { open: [0] });
      });
    });
    k.group(function () {                                  // ribs on the girders' webs
      for (var o = -23, i = 0; o > -234; o -= 5.5, i++) {
        var y0 = under(o), y1 = deck(o) - 0.42; if (i % 2) k.box(L - 0.34, L, y0, y1, o - 0.07, o + 0.07, girder, { all: true, skip: "right top bottom" }); else { k.box(L - 0.12, L, y0, y1, o - 0.48, o + 0.48, girder, { all: true, skip: "right top bottom" }); k.box(L - 0.42, L - 0.12, y0, y1, o - 0.06, o + 0.06, girder, { all: true, skip: "right top bottom" }); }
      }
    });
    run(k, os, function (o) { return [[L + 0.5, under(o) + 1.4], [R - 0.5, under(o) + 1.4]]; }, null, M.paint("#2c3733", { rough: 0.9 }), { open: [1], cell: 14 });      // the dark underneath
    // railings: square posts, thin bars, and a curled ornament in the middle of each panel
    var S = [[0.60, 2.22], [0.47, 2.32], [0.43, 2.52], [0.56, 2.70], [0.78, 2.68], [0.90, 2.48], [0.80, 2.10], [0.46, 1.70], [0.13, 1.42], [0.46, 1.14], [0.80, 0.74], [0.90, 0.36], [0.78, 0.16], [0.56, 0.14], [0.43, 0.32], [0.47, 0.52], [0.60, 0.62]];
    [L + 0.18, R - 0.18].forEach(function (u, side) {
      k.group(function () {
        var o0 = -23.5, gap = 10.6, n = 22; each(n + 1, function (i) { var o = o0 - i * gap, y = deck(o); if (P.some(function (p) { return Math.abs(p - o) < 2.4; })) return; k.box(u - 0.26, u + 0.26, y, y + 4.05, o - 0.26, o + 0.26, rail, { all: true, skip: "bottom top", cell: 9 }); k.box(u - 0.37, u + 0.37, y + 4.05, y + 4.16, o - 0.37, o + 0.37, rail, { all: true, cell: 9 }); k.box(u - 0.22, u + 0.22, y + 4.16, y + 4.26, o - 0.22, o + 0.22, rail, { all: true, skip: "bottom", cell: 9 }); });
        run(k, stops(-22.5, -256.7, 8), rect(u - 0.20, u + 0.20, 3.62, 3.86), deck, rail, FLAT); run(k, stops(-22.5, -256.7, 8), rect(u - 0.12, u + 0.12, 3.40, 3.62), deck, rail, { cell: 99, open: [0, 1, 2] }); run(k, stops(-22.5, -256.7, 8), rect(u - 0.10, u + 0.10, 0.56, 0.74), deck, rail, { cell: 99, open: [0] });
        each(n, function (i) {
          var a = o0 - i * gap, b = a - gap, mid = (a + b) / 2, y = deck(mid), far = mid < near, g = far ? 0.83 : 0.52, w = far ? 0.085 : 0.075, o; if (y === undefined) return;
          for (o = a - g; o > b + g * 0.6; o -= g) if (Math.abs(o - mid) > 1.02) bar(k, u, o, deck(o) + 0.74, deck(o) + 3.42, w, rail);
          [-1, 1].forEach(function (s) { bar(k, u, mid + s * 1.0, y + 0.74, y + 3.42, 0.10, rail); var q = far ? S.filter(function (p, j) { return j % 2 === 0; }) : S; ribbon(k, u - 0.02, q.map(function (p) { return [mid + s * p[0], y + 0.68 + p[1] * 0.97]; }), far ? 0.10 : 0.085, rail); });
        });
      });
    });
    // piers: a boat-shaped foot, a wall under the walk, and a square pylon either side that rises past the railing to carry a lantern
    P.forEach(function (o, i) {
      var y = deck(o), end = i === 0 || i === 3, top = y + 5.1, foot = end ? -5.2 : -5.6;
      if (!end) { standing(k, [[-7.5, o], [-3.6, o + 3.0], [-0.6, o + 4.1], [24.6, o + 4.1], [27.6, o + 3.0], [31.5, o], [27.6, o - 3.0], [24.6, o - 4.1], [-0.6, o - 4.1], [-3.6, o - 3.0]], [12, o], [[0.3, -12], [0.3, -7.6], [0.25, -6.7], [-0.55, -6.7], [-0.6, -5.6]], gray, wet); }
      else standing(k, [[-2, o + 5], [26, o + 5], [26, o - 4], [-2, o - 4]], [12, o + 0.5], [[0.2, -12], [0.2, -7.4], [0, -6.2], [0, i ? -1.4 : -0.6]], gray, wet);
      k.box(5.6, 18.4, foot, under(o) - 0.55, o - 1.5, o + 1.5, gray, { all: true }); k.box(L - 0.7, R + 0.7, under(o) - 0.55, under(o) - 0.15, o - 1.1, o + 1.1, M.paint("#3c4038"), { all: true });      // the bearing shelf
      [3.55, 20.45].forEach(function (u) {
        var w = 2.35, d = 2.55, s = u < 12 ? -1 : 1, g = 0.32, out = [[u - w, o + d], [u - w * 0.36, o + d], [u - w * 0.36, o + d - g], [u - w * 0.14, o + d - g], [u - w * 0.14, o + d], [u + w * 0.14, o + d], [u + w * 0.14, o + d - g], [u + w * 0.36, o + d - g], [u + w * 0.36, o + d], [u + w, o + d], [u + w, o - d], [u - w, o - d], [u - w, o - d * 0.36], [u - w + g, o - d * 0.36], [u - w + g, o - d * 0.14], [u - w, o - d * 0.14], [u - w, o + d * 0.14], [u - w + g, o + d * 0.14], [u - w + g, o + d * 0.36], [u - w, o + d * 0.36]];      // two shallow flutes on the faces that show
        k.extrude(out, "y", foot + (end ? 0 : 1.5), top - 1.3, gray, { caps: false, cell: 4 }); k.box(u - w - 0.02, u + w + 0.02, top - 1.3, top - 0.45, o - d - 0.02, o + d + 0.02, gray, { all: true, skip: "bottom" }); k.box(u - w + 0.35, u + w - 0.35, top - 0.45, top, o - d + 0.35, o + d - 0.35, gray, { all: true, skip: "bottom" });
        if (!end) k.box(u - w - 0.4, u + w + 0.4, foot, foot + 1.5, o - d - 0.4, o + d + 0.4, gray, { all: true, skip: "bottom" }); pylonLamp(k, u, top, o, { far: i > 1 });
      });
    });
    // where it comes ashore: low walls of rough limestone, curving out to meet the path
    [-1, 1].forEach(function (s) {
      var c = 12, e = [c + s * 14.2, -2.6]; lowWall(k, k.curve([[c + s * 6.3, -17.4], [c + s * 6.9, -12.6], [c + s * 9.2, -7.4], [c + s * 13.2, -3.4]], 3), 1.5, -0.3, 2.0, lime, cap, { cell: 3 });
      k.box(e[0] - 1.15, e[0] + 1.15, -0.3, 2.75, e[1] - 1.15, e[1] + 1.15, lime, { all: true, cell: 3 }); k.box(e[0] - 1.35, e[0] + 1.35, 2.75, 3.1, e[1] - 1.35, e[1] + 1.35, cap, { all: true });
    });
    // between those walls the walk fans out to meet the street, a little proud of the grass
    (function () {
      var fan = [[0, -0.9], [-0.9, -1.1], [-3.6, -1.1], [-5.4, 0.9], [-7.4, 2.8], [-10, 4.1], [-12.6, 5.1], [-16.6, 5.6]], broom = M.paint("#96938a", { rough: 0.96, grime: 0.7 }), dark = M.paint("#45443f", { rough: 1 }), a = L + 0.3, b = R - 0.3;
      each(fan.length - 1, function (i) { var p = fan[i], q = fan[i + 1], y = deck(p[0]), z = deck(q[0]); [[p[1], a, a, q[1]], [b, 24 - p[1], 24 - q[1], b]].forEach(function (e) { k.face([e[0], y, p[0]], [e[1], y, p[0]], [e[2], z, q[0]], [e[3], z, q[0]], broom, { cell: 6 }); }); if (!i) k.face([a, y, p[0]], [b, y, p[0]], [b, z, q[0]], [a, z, q[0]], deckM, { cell: 6 }); });
      k.group(function () { [a, b].forEach(function (u) { k.face([u - 0.05, deck(-0.9) + 0.014, -0.9], [u + 0.05, deck(-0.9) + 0.014, -0.9], [u + 0.05, deck(-15.5) + 0.016, -15.5], [u - 0.05, deck(-15.5) + 0.016, -15.5], dark, FLAT); }); [[-6, 1.6], [-11, 4.6]].forEach(function (j) { [[j[1], a], [b, 24 - j[1]]].forEach(function (e) { k.face([e[0], deck(j[0]) + 0.016, j[0] + 0.05], [e[1], deck(j[0]) + 0.016, j[0] + 0.05], [e[1], deck(j[0]) + 0.016, j[0] - 0.05], [e[0], deck(j[0]) + 0.016, j[0] - 0.05], dark, FLAT); }); }); });
    })();
    k.group(function () {                                  // steel joints in the walk by each pier, and the seams between pours
      function seam(o, w, m) { var y = deck(o) + 0.025; k.face([L + 0.3, y, o + w / 2], [R - 0.3, y, o + w / 2], [R - 0.3, y, o - w / 2], [L + 0.3, y, o - w / 2], m, FLAT); }
      P.forEach(function (o) { seam(o + 2.7, 0.34, M.metal("#4c4e4c", { rough: 0.6 })); seam(o - 2.7, 0.34, M.metal("#4c4e4c", { rough: 0.6 })); }); for (var o = -6; o > -256; o -= 10.6) seam(o, 0.10, M.paint("#55534c"));
    });
    k.box(L + 0.3, R - 0.3, -3, 1.2, -258, -238, gray, { skip: "top" });
    k.spot("person", 10.4, -46, { y: deck(-46), turn: 8, pose: "walk" }); k.spot("person", 13.6, -120, { y: deck(-120), turn: 186, pose: "walk" });
  });

  // ---------- the Iowa Avenue bridge, 1916: three long flat arches of weathered concrete carrying a four-lane street
  // A dark square street lamp with one short arm; arm: which way the arm reaches along u, -1 or 1
  function armLamp(k, u, y, o, arm, q) {
    q = q || {}; var iron = M.paint(q.m || "#24272a", { rough: 0.45, grime: 0.25 }), h = q.h || 24, x = u + arm * (q.reach || 5.6);
    k.group(function () {
      k.box(u - 0.55, u + 0.55, y, y + 1.5, o - 0.55, o + 0.55, iron, { all: true, skip: "bottom" }); quadPost(k, u, o, 0.30, y + 1.5, 0.19, y + h, iron); k.box(u - 0.24, u + 0.24, y + h, y + h + 0.12, o - 0.24, o + 0.24, iron, { all: true });
      quadBeam(k, [u, y + h - 1.0, o], [x, y + h - 0.35, o], 0.13, 0.13, iron); k.box(Math.min(x - arm * 1.2, x + arm * 1.0), Math.max(x - arm * 1.2, x + arm * 1.0), y + h - 0.46, y + h - 0.20, o - 0.46, o + 0.46, iron, { all: true }); k.box(x - 0.72, x + 0.72, y + h - 0.53, y + h - 0.46, o - 0.36, o + 0.36, M.light(q.color || "#fff3df", 6.5), { all: true, skip: "top" });
    });
    k.light(x, y + h - 0.8, o, q.color || "#fff0d8", q.power || 3.4, { down: true, r: 0.6 }); k.halo(x, y + h - 0.6, o, 3.0, q.color || "#fff0da", 0.26);
  }
  // A square bar between two points at the same o
  function quadBeam(k, a, b, h, d, m) { var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, nx = -y / l * h, ny = x / l * h, f = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]; k.extrude(f, "o", a[2] - d, a[2] + d, m, { cell: 99 }); }
  // One flat arch from o0 back to o1 springing at ys: gives the height of its underside at any o
  function arc(o0, o1, ys, rise) { var c = (o0 + o1) / 2, h = Math.abs(o1 - o0) / 2, R = (h * h + rise * rise) / (2 * rise); return function (o) { var x = o - c; return ys + rise - R + Math.sqrt(Math.max(0, R * R - x * x)); }; }

  // The whole bridge, for both streets that cross the river on arches like these. lamp(k, u, y, o, arm) plants a street lamp; cross: the river path's painted crossing; far: cells made coarser and fewer
  function archBridge(k, q) {
    var conc = M.paint("#b0a68f", { rough: 0.93, grime: 1 }), edge = M.paint("#bcb29c", { rough: 0.9, grime: 0.8 }), wet = M.paint("#5b574a", { rough: 0.55, grime: 1 }), dark = M.paint("#4a463d", { rough: 0.95, grime: 1 }), pipe = M.paint("#83888a", { rough: 0.5, grime: 0.4 }), road = M.pave("#46464a", { kind: "asphalt" }), walk = M.paint("#a29c8f", { rough: 0.95, grime: 0.7 }), white = M.paint("#c9c7be", { rough: 0.8, grime: 0.9 }), yellow = M.paint("#b98f2c", { rough: 0.8, grime: 0.9 });
    var W = 62, deck = track([[2, 0.10], [-6, 0.20], [-20, 1.0], [-55, 3.3], [-91, 5.0], [-126, 5.7], [-161, 5.5], [-200, 5.0], [-236, 4.7], [-300, 5.0]]), P = [-20, -90.5, -161, -231.5], spans = [[-24.5, -86], [-95, -156.5], [-165.5, -227]], os = stops(-19, -236, 7);
    function under(o) { return deck(o) - 1.75; }
    // the street and its two sidewalks
    run(k, stops(0, -300, 10), [[8.6, 0], [W - 8.6, 0]], deck, road, { open: [0], cell: 9 }); [[0.4, 7.6], [W - 7.6, W - 0.4]].forEach(function (g) { run(k, stops(0, -300, 10), [[g[0], 0.55], [g[1], 0.55]], deck, walk, { open: [0] }); });
    k.group(function () {
      [[W / 2 - 0.42, W / 2 - 0.12], [W / 2 + 0.12, W / 2 + 0.42]].forEach(function (g) { run(k, stops(-15.5, -300, 15), [[g[0], 0.05], [g[1], 0.05]], deck, yellow, { open: [0], cell: 99 }); });
      [19.9, W - 19.9].forEach(function (u) { for (var o = -24; o > -296; o -= 32) run(k, stops(o, o - 10, 10), [[u - 0.17, 0.05], [u + 0.17, 0.05]], deck, white, { open: [0], cell: 99 }); }); [9.3, W - 9.3].forEach(function (u) { run(k, stops(-16, -300, 15), [[u - 0.14, 0.05], [u + 0.14, 0.05]], deck, white, { open: [0], cell: 99 }); });
      if (q.cross) for (var u = 10.4; u < W - 10; u += 4.1) k.face([u, deck(-3.4) + 0.05, -3.4], [u + 2, deck(-3.4) + 0.05, -3.4], [u + 2, deck(-12.6) + 0.05, -12.6], [u, deck(-12.6) + 0.05, -12.6], white, FLAT);      // where the river path crosses
      P.forEach(function (o) { k.face([0.5, deck(o) + 0.04, o + 0.2], [W - 0.5, deck(o) + 0.04, o + 0.2], [W - 0.5, deck(o) + 0.04, o - 0.2], [0.5, deck(o) + 0.04, o - 0.2], M.metal("#38393a", { rough: 0.6 }), { cell: 20 }); });
    });
    // barriers between the traffic and the walks, each with one pipe on top
    [[7.6, 8.6], [W - 8.6, W - 7.6]].forEach(function (g, i) {
      run(k, stops(-15, -300, 10), [[g[0] - 0.1, 0], [g[1] + 0.1, 0], [g[1] - 0.12, 2.5], [g[0] + 0.12, 2.5]], deck, conc, { open: [0] }); var u = (g[0] + g[1]) / 2; k.face([g[0] - 0.1, deck(-15), -15], [g[1] + 0.1, deck(-15), -15], [g[1] - 0.12, deck(-15) + 2.5, -15], [g[0] + 0.12, deck(-15) + 2.5, -15], conc);
      k.group(function () { run(k, stops(-16, -298, q.lite ? 24 : 12), rect(u - 0.11, u + 0.11, 3.18, 3.40), deck, pipe, { open: [0], cell: 99 }); for (var o = -17; o > -296; o -= q.lite ? 18 : 9) k.box(u - 0.09, u + 0.09, deck(o) + 2.5, deck(o) + 3.2, o - 0.09, o + 0.09, pipe, { skip: "top bottom right", cell: 99 }); });
    });
    // the edge of the deck, its brackets, and the balustrade: short concrete posts with three gray rails between them
    [-1, 1].forEach(function (s) {
      function U(x) { return s < 0 ? x : W - x; } function box(a, b, y0, y1, o0, o1, m, q) { k.box(U(a), U(b), y0, y1, o0, o1, m, q); }
      run(k, stops(-14, -300, 8), s < 0 ? [[-0.55, -0.75], [0.9, -0.75], [0.9, 0.95], [-0.2, 0.95], [-0.2, 0.42], [-0.55, 0.30]] : [[W - 0.9, -0.75], [W + 0.55, -0.75], [W + 0.55, 0.30], [W + 0.2, 0.42], [W + 0.2, 0.95], [W - 0.9, 0.95]], deck, edge, { open: s < 0 ? [1] : [5], cell: s < 0 ? 6 : 14 });
      k.group(function () {
        for (var o = -14.8, i = 0; o > -299; o -= 9.4, i++) { var y = deck(o); box(-0.14, 0.84, y + 0.95, y + 4.0, o - 0.52, o + 0.52, edge, { all: true, skip: "top bottom", cell: 9 }); box(-0.28, 0.98, y + 4.0, y + 4.28, o - 0.68, o + 0.68, edge, { all: true, cell: 9, skip: q.lite ? "bottom back " + (s < 0 ? "right" : "left") : "" }); if (s < 0 && o < -26 && o > -226) { k.extrude([[-0.45, y - 0.75], [2.3, y - 0.75], [2.3, y - 2.1], [1.5, y - 1.9]], "o", o - 0.42, o + 0.42, conc, { cell: 9 }); } }
        (q.lite && s > 0 ? [2.2, 3.3] : [1.75, 2.55, 3.35]).forEach(function (y) { run(k, stops(-14.8, -299, q.lite ? 18.8 : 9.4), s < 0 ? rect(0.27, 0.43, y, y + 0.19) : rect(W - 0.43, W - 0.27, y, y + 0.19), deck, pipe, { open: s < 0 ? [0, 1] : [0, 1], cell: 99 }); });
      });
    });
    // arches: slim at the crown and thicker where they spring, with the spandrels left open
    spans.forEach(function (sp) {
      var ys = -7.4, mid = (sp[0] + sp[1]) / 2, half = (sp[0] - sp[1]) / 2, inn = arc(sp[0], sp[1], ys, under(mid) - 1.0 - ys), ss = stops(sp[0], sp[1], 4.4); function outer(o) { var t = (o - mid) / half; return Math.min(under(o) + 0.02, inn(o) + 1.5 + 1.7 * t * t); }
      each(ss.length - 1, function (i) {
        var a = ss[i], b = ss[i + 1], A = inn(a), B = inn(b), C = outer(a), D = outer(b); quad(k, [1.6, A, a], [1.6, B, b], [1.6, D, b], [1.6, C, a], conc, [-1, 0, 0]); quad(k, [W - 1.6, A, a], [W - 1.6, B, b], [W - 1.6, D, b], [W - 1.6, C, a], conc, [1, 0, 0], { cell: 20 });
        quad(k, [1.6, A, a], [W - 1.6, A, a], [W - 1.6, B, b], [1.6, B, b], dark, [0, -1, 0], { cell: 15 }); if (under(a) - C > 0.3 || under(b) - D > 0.3) quad(k, [1.6, C, a], [W - 1.6, C, a], [W - 1.6, D, b], [1.6, D, b], dark, [0, 1, 0], { cell: 20 });
      });
      [-1, 1].forEach(function (s) { [0.86, 0.66, 0.46].forEach(function (t, j) { var o = mid + s * half * t, y0 = outer(o) - 0.4, y1 = under(o); if (y1 - y0 < 0.9) return; [[1.9, 3.9], [21, 23], [40, 42], [W - 3.9, W - 1.9]].forEach(function (g, e) { k.box(g[0], g[1], y0, y1, o - 0.62, o + 0.62, e ? dark : conc, { all: true, skip: "top bottom" }); if (!e) k.box(g[0] - 0.12, g[1], y1 - 0.55, y1, o - 0.95, o + 0.95, conc, { all: true, skip: "top" }); }); }); });
    });
    // the beam under the deck's edge, and the dark beneath the street
    [[1.5, 2.6]].forEach(function (g) { run(k, os, rect(g[0], g[1], -1.75, -0.75), deck, conc, { open: [1, 2] }); }); run(k, os, [[2.6, -1.7], [W - 1.5, -1.7]], deck, dark, { open: [1], cell: 30 });
    // piers: low, broad, and rounded to the current; twin columns stand on them
    [P[1], P[2]].forEach(function (o) {
      var out = [], i; for (i = 0; i <= 8; i++) { var a = -PI / 2 + i / 8 * PI; out.push([W - 1 + Math.cos(a) * 5.2, o - Math.sin(a) * 4.6]); } for (i = 0; i <= 8; i++) { a = PI / 2 + i / 8 * PI; out.push([1 + Math.cos(a) * 5.2, o - Math.sin(a) * 4.6]); }
      standing(k, out, [W / 2, o], [[0.7, -12], [0.7, -7.9], [0.35, -7.4], [0, -6.6], [-0.4, -5.9]], conc, wet);
      [[1.9, 4.3], [21, 23], [40, 42], [W - 4.3, W - 1.9]].forEach(function (g, e) { [-2.0, 2.0].forEach(function (z) { k.box(g[0], g[1], -6, under(o), o + z - 1.05, o + z + 1.05, e ? dark : conc, { all: true, skip: "top bottom" }); }); if (!e) { k.box(g[0] - 0.15, g[1], under(o) - 0.7, under(o), o - 3.5, o + 3.5, conc, { all: true, skip: "top" }); k.box(g[0] + 0.5, g[1], -6, under(o), o - 1.0, o + 1.0, dark, { all: true, skip: "top bottom" }); } });
    });
    // the ends: solid abutments, a stout post at each corner, and the walls that carry the street up the far bank
    [[-14, -26], [-226, -238]].forEach(function (g, i) { k.box(0.4, W - 0.4, -12, deck(g[0]) - 0.7, g[1], g[0], conc, { all: true, skip: "top" }); k.box(-0.4, 6, -12, -7.6, g[1] - 0.6, g[0] + 0.6, wet, { all: true }); });
    k.face([0.4, -10, -300], [0.4, -10, -238], [0.4, deck(-238) - 0.7, -238], [0.4, deck(-300) - 0.7, -300], conc);
    [0.35, W - 0.35].forEach(function (u) { k.group(function () { k.box(u - 1.3, u + 1.3, -0.4, 4.9, -14.4, -11.8, edge, { all: true }); k.box(u - 1.5, u + 1.5, 4.9, 5.35, -14.6, -11.6, edge, { all: true }); k.box(u - 1.05, u + 1.05, 5.35, 5.75, -14.15, -12.05, edge, { all: true }); }); });
    P.concat([-296]).forEach(function (o, i) { q.lamp(k, 5.7, deck(o) + 0.55, o - (i ? 0 : 1), 1); if (i < 4) q.lamp(k, W - 5.7, deck(o - 35) + 0.55, o - 35, -1); });
    k.spot("car", 25, -64, { y: deck(-64), turn: 0, kind: "sedan" }); k.spot("car", 36.5, -142, { y: deck(-142), turn: 180, kind: "suv" }); k.spot("person", 4, -70, { y: deck(-70) + 0.55, turn: 0, pose: "walk" }); k.spot("person", 3.4, -72, { y: deck(-72) + 0.55, turn: 0, pose: "walk" });
    return deck;
  }

  T.model("iowa-avenue-bridge", { w: 62, h: 30, d: 300, cell: 8 }, function (k) { k.plot = [-20, 82, -20, 36]; archBridge(k, { cross: true, lamp: function (k, u, y, o, arm) { armLamp(k, u, y, o, arm, { h: 23, reach: 6.2 }); } }); });

  // ---------- the old railroad bridge: rusty plate girders, dead level, on battered stone piers
  // An uneven patch lying on a surface: bare metal where paint has come away, a stain, a scab of rust. at(a, b) puts it there
  function patch(k, at, n, ra, rb, m, norm) { var i, c = k.vert(at(0, 0), norm, m), ix = []; for (i = 0; i < n; i++) { var a = i / n * 2 * PI, r = 0.55 + 0.55 * k.rnd(); ix.push(k.vert(at(Math.cos(a) * ra * r, Math.sin(a) * rb * r), norm, m)); } for (i = 0; i < n; i++) k.tri(c, ix[i], ix[(i + 1) % n]); }
  // A bare branch or root, bent and tapering, with a few side shoots
  function snag(k, a, dir, len, r, m, deep) {
    var p = [a], c = a, d = k.unit(dir), i; for (i = 0; i < 4; i++) { d = k.unit([d[0] + k.between(-0.3, 0.3), d[1] + k.between(-0.22, 0.26), d[2] + k.between(-0.3, 0.3)]); c = [c[0] + d[0] * len / 4, c[1] + d[1] * len / 4, c[2] + d[2] * len / 4]; p.push(c); }
    k.tube(p, function (t) { return Math.max(0.03, r * (1 - 0.8 * t)); }, m, { n: deep ? 3 : 5, caps: !deep }); if ((deep || 0) < 2) for (i = 0; i < 3; i++) snag(k, p[1 + i], [d[0] + k.between(-1, 1), d[1] + k.between(-0.3, 0.9), d[2] + k.between(-1, 1)], len * k.between(0.3, 0.55), r * 0.45, m, (deep || 0) + 1);
  }

  T.model("railroad-bridge", { w: 18, h: 11, d: 262, cell: 6 }, function (k) {
    var steel = M.paint("#5f4d41", { rough: 0.72, grime: 1 }), rust = M.paint("#7d452a", { rough: 0.9, grime: 0.9 }), bare = M.paint("#9b958c", { rough: 0.8, grime: 0.9 }), pier = M.stone("#a3937c", { h: 1.7, long: 2.6, relief: 0.38 }), copes = M.stone("#ada08a", { h: 1.4, long: 3, relief: 0.2 }), wet = M.stone("#5a5140", { h: 1.7, long: 2.6, relief: 0.35 }), tie = M.boards("#5a4c40", { h: 0.8, up: true, wear: 1 }), rail = M.metal("#8d8984", { rough: 0.28 }), iron = M.paint("#7d8078", { rough: 0.6, grime: 0.8 }), ballast = M.pave("#8a8175", { kind: "asphalt" }), log = M.boards("#7a6a57", { up: true, h: 0.5, wear: 1 });
    k.plot = [-16, 34, -16, 28]; var P = [-20, -62, -104, -146, -188, -230], bot = 0.4, top = 5.7, G = [5.2, 12.8], c = 9, i, o;
    // two riveted plate girders: flanges, ribs, and paint coming off the web in sheets
    each(5, function (j) {
      var a = P[j] - 1.0, b = P[j + 1] + 1.0; G.forEach(function (u, e) {
        var L = u - 0.12, near = !e; k.face([L, bot, b], [L, bot, a], [L, top, a], [L, top, b], steel, { cell: near ? 4 : 14 }); if (!near) k.face([L + 0.2, bot, a], [L + 0.2, bot, b], [L + 0.2, top, b], [L + 0.2, top, a], steel, { cell: 14 });
        k.group(function () { [[bot, bot + 0.14], [top - 0.14, top]].forEach(function (y) { k.box(u - 0.72, u + 0.72, y[0], y[1], b, a, near ? steel : rust, { all: true, cell: 8 }); }); [[bot + 0.14, bot + 0.62], [top - 0.62, top - 0.14]].forEach(function (y) { k.face([L - 0.09, y[0], b], [L - 0.09, y[0], a], [L - 0.09, y[1], a], [L - 0.09, y[1], b], steel, { cell: 8 }); });
          if (near) { var n = 9; each(n + 1, function (i) { var o = mix(a - 0.4, b + 0.4, i / n), wide = i === 0 || i === n; k.box(L - (wide ? 0.55 : 0.42), L, bot + 0.14, top - 0.14, o - 0.05, o + 0.05, steel, { all: true, skip: "right top bottom", cell: 9 }); k.box(L - 0.10, L, bot + 0.14, top - 0.14, o - 0.24, o + 0.24, steel, { all: true, skip: "right top bottom front back", cell: 9 }); }); } });
        if (near) k.group(function () { each(j < 2 ? 34 : j < 4 ? 18 : 8, function (i) { var o = k.between(b + 1, a - 1), y = k.pick([0.9, 0.9, 0.35]) > 0.5 ? k.between(top - 2.4, top - 0.8) : k.between(bot + 0.7, bot + 2.4), big = k.between(0.5, 1.6); patch(k, function (p, q) { return [L - 0.03 - i * 0.0008, clamp(y + q, bot + 0.16, top - 0.2), o + p]; }, 9, 0.42 * big, 1.15 * big, k.rnd() < 0.42 ? bare : rust, [-1, 0, 0]); }); });
      });
      k.group(function () { each(4, function (i) { var o = mix(a - 3, b + 3, i / 3); k.box(G[0], G[1], bot + 0.5, top - 0.5, o - 0.08, o + 0.08, steel, { all: true, cell: 9 }); }); });      // the frames between them
    });
    // ties, two rails, a plank walk each side and a thin pipe handrail
    k.group(function () {
      for (o = -21.4; o > -240; o -= o > -120 ? 1.55 : 2.1) { var a = k.between(-0.12, 0.12), h = k.between(-0.03, 0.03), z = 0.40; k.box(3.3 + a, 14.7 + a, top, top + 0.72 + h, o - z, o + z, tie, { skip: "bottom right", cell: 14 }); }
      [6.65, 11.35].forEach(function (u) { k.box(u - 0.24, u + 0.24, top + 0.72, top + 0.80, -240, -5.2, rust, { skip: "bottom right", cell: 14 }); k.box(u - 0.06, u + 0.06, top + 0.8, top + 1.16, -240, -5.2, rust, { skip: "bottom top", cell: 14 }); k.box(u - 0.13, u + 0.13, top + 1.16, top + 1.34, -240, -5.2, rail, { skip: "bottom", cell: 14 }); });
      [[1.5, 3.2], [14.8, 16.5]].forEach(function (g, e) {
        each(3, function (i) { var x = g[0] + i * 0.58; k.box(x, x + 0.5, top + 0.60, top + 0.74, -240, -20, tie, { skip: "bottom", cell: 11 }); }); var u = e ? 16.45 : 1.55; for (o = -20.6, i = 0; o > -240; o -= 5.25, i++) { k.box(u - 0.07, u + 0.07, top - 0.5, top + 4.0, o - 0.07, o + 0.07, iron, { skip: "top bottom right", cell: 99 }); if (!e) k.extrude([[u - 0.05, top + 0.58], [G[0], top + 0.58], [G[0], top + 0.2], [G[0] - 0.2, top - 1.3]], "o", o - 0.05, o + 0.05, steel, { cell: 99 }); }
        [[2.25, 0.06], [3.92, 0.08]].forEach(function (y) { k.box(u - y[1], u + y[1], top + y[0] - y[1], top + y[0] + y[1], -240, -20.4, iron, { skip: "right", cell: 11 }); });
      });
    });
    // piers of big rough blocks, wider at the foot and pointed at both ends, with rust run down from the bearings
    P.slice(1, 5).forEach(function (o, j) {
      var out = [[-3.6, o], [0.4, o + 3.7], [17.6, o + 3.7], [21.6, o], [17.6, o - 3.7], [0.4, o - 3.7]]; standing(k, out, [c, o], [[1.5, -12], [1.35, -8.6], [1.2, -7.5], [0.35, -1.55]], pier, wet); standing(k, out, [c, o], [[0.75, -1.55], [0.75, -0.55], [0.55, -0.35]], copes);
      G.forEach(function (u, e) { k.box(u - 0.95, u + 0.95, -0.36, 0.0, o - 1.9, o + 1.9, steel, { all: true }); k.box(u - 0.7, u + 0.7, 0, bot, o - 1.5, o + 1.5, rust, { all: true }); });
      k.group(function () { each(4, function (i) { var x = k.between(-2.2, 2.2); patch(k, function (p, q) { var y = -3.6 + q, t = clamp((y + 7.5) / 5.95, 0, 1), g = mix(1.2, 0.35, t) + 0.05; return [G[0] + x * 0.8 + p, y, o + 3.7 + g * 0.42]; }, 8, k.between(0.12, 0.35), k.between(1.0, 1.9), M.paint("#6e5138", { grime: 0.6 }), [0, 0.1, 1]); }); });
    });
    // drift caught on the second pier
    k.group(function () { [[24, -7.9, -58, -0.94, 0.10, 0.10, 21, 0.55], [21, -8.4, -56.5, -0.7, 0.18, -0.42, 15, 0.42], [25, -7.6, -61, -0.5, 0.35, 0.65, 12, 0.36], [13, -8.7, -56.9, -0.95, 0.05, -0.1, 17, 0.4], [22.5, -8.2, -64, 0.2, 0.6, 0.6, 10, 0.3], [4, -8.5, -57.4, -0.6, 0.5, 0.35, 9, 0.28]].forEach(function (q) { snag(k, [q[0], q[1], q[2]], [q[3], q[4], q[5]], q[6], q[7], log); }); });
    // the near end: the line was cut off here long ago, and stops at a bumper on top of its old stone abutment
    var y1 = 4.75; k.extrude([[-1.5, -2.6], [19.5, -2.6], [18.6, -24], [-0.6, -24]], "y", -12, y1, pier, { caps: false, cell: 3.4 }); k.extrude([[-1.8, -2.3], [19.8, -2.3], [18.9, -23], [-0.9, -23]], "y", y1, y1 + 0.75, copes, { cell: 5 }); k.box(0.6, 17.4, y1 + 0.6, top + 0.34, -20.5, -4, ballast, { skip: "bottom" });
    k.group(function () { for (o = -5.8; o > -20.8; o -= 1.55) k.box(3.4, 14.6, top + 0.2, top + 0.72, o - 0.4, o + 0.4, tie, { skip: "bottom right" }); [6.65, 11.35].forEach(function (u) { quadBeam2(k, [u, top + 0.9, -9.4], [u, top + 3.5, -5.3], 0.16, rust); quadBeam2(k, [u, top + 0.8, -5.0], [u, top + 3.6, -5.2], 0.16, rust); }); k.box(4.9, 13.1, top + 2.9, top + 3.9, -5.0, -4.2, tie, { all: true }); k.box(8.7, 9.3, top + 3.12, top + 3.68, -4.2, -4.14, M.paint("#6e2119", { rough: 0.5 }), { all: true });
      for (i = 0; i <= 5; i++) { var u = mix(-1.1, 19.1, i / 5); k.box(u - 0.08, u + 0.08, y1 + 0.75, y1 + 4.4, -3.1, -2.94, iron, { all: true, skip: "bottom" }); } [y1 + 2.7, y1 + 4.3].forEach(function (y) { k.box(-1.1, 19.1, y - 0.07, y + 0.07, -3.1, -2.95, iron, { all: true }); }); });
    // what has grown up round it
    var weeds = [M.leaf("#4c4a24", { kind: "small" }), M.leaf("#6a5426", { kind: "small" }), M.leaf("#39401f", { kind: "small" })], ivy = [M.leaf("#3a4220", { kind: "dense" }), M.leaf("#5d3a1e", { kind: "dense" })];
    k.leaves({ at: [-1.35, 3.0, -13], r: [0.42, 2.9, 7], n: 330, size: 0.27, m: ivy, shell: 0.2, keep: function (p) { return p[0] < -1.05 && p[1] < 5.6; } }); k.leaves({ at: [1.6, 3.4, -2.55], r: [3.4, 2.3, 0.34], n: 170, size: 0.25, m: ivy, shell: 0.2, keep: function (p) { return p[2] > -2.55 && p[1] < 5.5; } });
    [[-3.4, -8.5, 1.6], [-2.8, -16.5, 2.2], [20.6, -4.5, 1.7], [21.4, -11, 2.3]].forEach(function (b) { shrub(k, b[0], b[1], b[2], 0, weeds, M.paint("#14160c", { rough: 1 })); }); each(9, function (i) { k.leaves({ at: [k.between(2, 16), top + 0.7, k.between(-20, -6)], r: [0.5, 0.45, 0.5], n: 7, size: 0.28, m: weeds, shell: 0.2 }); });
    // the walk's own lamps stand a little way off on either side and catch the stone
    [-32, 44].forEach(function (u) { k.light(u, 11.5, -12, "#ffdfae", 2.4, { r: 0.5, down: true }); });
    // and the far end, run into the bank
    k.box(-1, 19, -10, y1 + 0.4, -262, -229, pier, { all: true, cell: 9 }); k.box(3.3, 14.7, y1 + 0.4, top + 0.5, -262, -238, ballast, { skip: "bottom" });
  });
  // A square bar between any two points
  function quadBeam2(k, a, b, r, m) { k.rod(a, b, r * 1.35, m, { n: 4 }); }

  // ---------- the Burlington Street dam: the river slides over a smooth dark lip and breaks up white, with the arch bridge just upstream
  function raft(k, at, n, ra, rb, m, rim, norm) { var i, c = k.vert(at(0, 0), norm, m), ix = []; for (i = 0; i < n; i++) { var a = i / n * 2 * PI + 0.4, r = 0.6 + 0.6 * k.rnd(); ix.push(k.vert(at(Math.cos(a) * ra * r, Math.sin(a) * rb * r), norm, rim)); } for (i = 0; i < n; i++) k.tri(c, ix[i], ix[(i + 1) % n]); }
  var FOAM = [M.paint("#7d8f96", { rough: 0.6, grime: 0.1 }), M.paint("#3c4a50", { rough: 0.3, grime: 0.1 })];
  // A tall street lamp whose arm bends over in one long curve
  function swanLamp(k, u, y, o, arm) {
    var m = M.paint("#6f7476", { rough: 0.5, grime: 0.5 }), h = 27, r = 7; k.group(function () {
      k.box(u - 0.5, u + 0.5, y, y + 0.9, o - 0.5, o + 0.5, m, { all: true, skip: "bottom" }); k.tube([[u, y + 0.9, o], [u, y + h * 0.80, o], [u + arm * 0.9, y + h * 0.90, o], [u + arm * 2.9, y + h * 0.965, o], [u + arm * r, y + h, o]], function (t) { return 0.27 - 0.17 * t; }, m, { n: 4, caps: false });
      var x = u + arm * (r + 0.9); k.lathe([[0.62, y + h - 0.2], [0.58, y + h + 0.05], [0.22, y + h + 0.24]], x, o, m, { n: 7 }); k.ball([x, y + h - 0.30, o], [0.50, 0.26, 0.50], M.light("#ffd9a0", 7), { n: 6 }); k.box(Math.min(u + arm * r, x), Math.max(u + arm * r, x), y + h - 0.09, y + h + 0.09, o - 0.12, o + 0.12, m, { all: true });
    }); k.light(u + arm * (r + 0.9), y + h - 0.7, o, "#ffd090", 3.8, { down: true, r: 0.6 }); k.halo(u + arm * (r + 0.9), y + h - 0.4, o, 3.2, "#ffd49a", 0.28);
  }

  T.model("burlington-dam", { w: 220, h: 38, d: 300, cell: 12 }, function (k) {
    k.plot = [70, 160, -8, 28]; var rnd = k.rnd, B = 88, POOL = -3.7, i, j;
    k.at({ at: [B, 0, 0] }, function () { archBridge(k, { lamp: swanLamp, lite: true }); });
    function crest(o) { return 38 + (o + 125) * 0.085; }      // the lip runs a little aslant, so its face turns toward you
    function wob(o, s) { return Math.sin(o * 0.37 + s) * 0.5 + Math.sin(o * 0.13 + s * 2.3) * 0.5; }
    function skin(rows, norms, mats) { var ix = rows.map(function (r, i) { return r.map(function (p, j) { return k.vert(p, norms(i, j), mats(i, j)); }); }); each(rows.length - 1, function (i) { each(rows[0].length - 1, function (j) { var a = ix[i][j], b = ix[i + 1][j], c = ix[i + 1][j + 1], d = ix[i][j + 1]; k.tri(a, b, c); k.tri(a, c, d); }); }); }
    // the river above the dam, sliding toward the lip, and easing back down to its own level beyond the bridge
    var still = M.paint("#0e171a", { rough: 0.07, grime: 0 }), us = [0, 7, 15, 24, 34, 46, 60, 78, 98, 116, 134, 150, 164, 176];
    k.group(function () { var os = stops(-19.5, -242, 7.5), rows = os.map(function (o) { return us.map(function (x) { return [crest(o) + x, x < 116 ? POOL : mix(POOL, WATER - 0.12, Math.pow((x - 116) / 60, 1.15)), o]; }); }); skin(rows, function (i, j) { var o = os[i], x = us[j]; return [0.045 * Math.sin(x * 0.31 + o * 0.9) + 0.03 * Math.sin(o * 0.51 + 2) + (x > 116 ? 0.09 : -0.006), 1, 0.045 * Math.sin(o * 0.77 + x * 0.23) + 0.03 * Math.sin(x * 0.43)]; }, function () { return still; }); });
    // the slide over the lip: smooth, dark and rounded, paling as it falls. s runs 0 to 1 down the face
    var F = [[0, POOL], [-1.6, POOL - 0.06], [-3.0, POOL - 0.28], [-4.2, POOL - 0.75], [-5.2, POOL - 1.5], [-6.0, POOL - 2.5], [-6.6, POOL - 3.6], [-7.1, POOL - 4.7], [-7.5, WATER - 0.2]];
    function face(s, o, lift) { var x = s * (F.length - 1), i = Math.min(F.length - 2, Math.floor(x)), t = x - i, a = F[i], b = F[i + 1], n = k.unit([-(a[1] - b[1]), a[0] - b[0], 0]); return [crest(o) + mix(a[0], b[0], t) + n[0] * (lift + 0.18 * wob(o, 1) * s), mix(a[1], b[1], t) + n[1] * lift, o]; }
    function norm(s) { var i = Math.min(F.length - 2, Math.floor(s * (F.length - 1))), a = F[i], b = F[i + 1]; return k.unit([-(a[1] - b[1]) - 0.001, a[0] - b[0] + 0.001, 0]); }
    function pale(c, r) { return M.paint(c, { rough: r === undefined ? 0.9 : r, grime: 0.12 }); }
    var white = ["#e2e7e8", "#d2dbdd", "#bdc9cd", "#a3b2b8"].map(function (c) { return pale(c); }), fall = [pale("#0e171a", 0.07), pale("#0f191b", 0.08), pale("#141f20", 0.1), pale("#1d2a2a", 0.14), pale("#33423f", 0.2), pale("#54655f", 0.35), pale("#84948f", 0.6), pale("#a9b6b6", 0.85), pale("#bcc7c8", 0.9)];
    k.group(function () {
      // How white the sheet is, s of the way down at o: glassy at the lip, torn a little sooner here and a little later there
      function tone(s, o) { var j = s * 8, e = 0.9 * wob(o * 2.3, 1.7) + 0.7 * wob(o * 5.1, 0.4); return fall[Math.round(clamp(j * 1.75 - 1.25 + e * Math.min(1, j / 2.5), 0, 8))]; }
      var os = []; for (var z0 = -19.5; z0 > -238; z0 -= z0 > -110 ? 1.9 : 3.6) os.push(z0); os.push(-238);
      skin(os.map(function (o) { return F.map(function (f, j) { return face(j / 8, o, 0); }); }), function (i, j) { var n = norm(Math.min(0.999, j / 8)); return [n[0], n[1], 0.10 * wob(os[i] * 3, j)]; }, function (i, j) { return tone(j / 8, os[i]); });
      // threads in it: pale ones that open out of the dark glass above, and dark ones left between them lower down
      for (var o = -20; o > -236; o -= k.between(0.46, 0.94)) { var far = o < -120, dk = rnd() < 0.3, w = k.between(0.22, 0.72) * (far ? 1.7 : 1), s0 = dk ? k.between(0.38, 0.55) : k.between(0.36, 0.62), s1 = dk ? k.between(0.70, 0.95) : 1, m = dk ? fall[4] : white[Math.floor(Math.pow(rnd(), 1.3) * 3)], ss = [s0], prev = null; if (far) o -= 0.5;
        for (j = Math.ceil(s0 * 8 + 0.2); j / 8 < s1 - 0.03; j++) ss.push(j / 8); ss.push(s1);      // it bends where the sheet bends, so that it lies on it
        ss.forEach(function (s, i) { var t = (s - s0) / (s1 - s0), ww = w * (dk ? 0.15 + 0.85 * Math.sin(t * PI) : 0.08 + 0.92 * Math.pow(t, 0.7)), z = o + wob(o * 7, s * 4) * 0.12, mm = i === 0 || dk && s === s1 ? tone(s, z) : m, y = 0.05 + 0.03 * rnd(), A = k.vert(face(s, z + ww / 2, y), norm(Math.min(s, 0.999)), mm), C = k.vert(face(s, z - ww / 2, y), norm(Math.min(s, 0.999)), mm); if (prev) { k.tri(prev[0], prev[1], C); k.tri(prev[0], C, A); } prev = [A, C]; }); }
      // the boil at the foot: a heaped ridge of foam, brightest along its crown and breaking up downstream
      var rows = [], hs = [0.2, 0.9, 1.35, 1.2, 0.85, 0.55, 0.32, 0.14, -0.16], xs = [-6.3, -7.2, -8.2, -9.4, -10.9, -12.5, -14.4, -16.6, -19], NX = xs.length; for (o = -19.6; o > -238; o -= o > -110 ? 0.95 : 2.4) { var run1 = 0.72 + 0.55 * (0.5 + 0.5 * Math.sin(o * 0.21) * Math.sin(o * 0.083 + 1)) + 0.22 * (rnd() - 0.5); rows.push(xs.map(function (x, j) { var e = j > 1 && j < NX - 1 ? 1 : 0.25; return [crest(o) + (j > 2 ? -8.2 + (x + 8.2) * run1 : x) + e * (rnd() - 0.5) * 1.1, WATER + 0.03 + (hs[j] < 0 ? hs[j] : hs[j] * (0.40 + 1.0 * rnd())), o + (rnd() - 0.5) * 0.7]; })); }
      skin(rows, function (i, j) { var r = rows[i], a = r[Math.max(0, j - 1)], b = r[Math.min(NX - 1, j + 1)], c = rows[Math.max(0, i - 1)][j], d = rows[Math.min(rows.length - 1, i + 1)][j], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return n[1] < 0 ? [-n[0], -n[1] * 1.3, -n[2]] : [n[0], n[1] * 1.3, n[2]]; }, function (i, j) { var q = [1.2, 0.2, 0, 0.6, 1.4, 2.2, 3.1, 4.2, 5][j] + rnd() * 2.6 - 1; return q < 0.5 ? white[0] : q < 1.5 ? white[1] : q < 2.5 ? white[2] : q < 3.4 ? white[3] : q < 4.5 ? FOAM[0] : FOAM[1]; });
    });
    // foam running off down the river: sheets of lace laid flat on the water, close together by the boil, then drawn out along the current and thinning away
    sparse(k, 11, function () {
      function lace(u, y, o, a, b, m) { var t = rnd() * 4 | 0, f = rnd() < 0.5 ? 1 : -1, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (q, e) { var c = [[0, 0], [1, 0], [1, 1], [0, 1]][(e + t) % 4], sk = 0.18 * q[1] * a * f; return k.vert([u + q[0] * a + sk, y, o + q[1] * b], [0, 1, 0], m, f > 0 ? c : [c[1], c[0]]); }); k.tri(P[0], P[1], P[2]); k.tri(P[0], P[2], P[3]); }
      var near = ["#8d9ca4", "#7a8a93", "#697a84"].map(function (c) { return M.leaf(c, { kind: "dense", sway: 0, vary: 0.25 }); }), off = ["#4c5c67", "#3f4e59", "#596972"].map(function (c) { return M.leaf(c, { kind: "dense", sway: 0, vary: 0.25 }); });
      each(96, function (i) { var o = -21 - (i * 0.618034 % 1) * 207, d = Math.pow(rnd(), 1.1) * 9; lace(crest(o) - 14.5 - d, WATER + 0.045 + i * 0.0006, o, k.between(3.4, 6.4), k.between(1.7, 3.3), near[i % 3]); });
      each(88, function (i) { var o = -21 - (i * 0.618034 % 1) * 207, d = Math.pow(rnd(), 1.25) * 24, u = crest(o) - 23 - d; if (u < 4) return; lace(u, WATER + 0.035 + i * 0.0006, o + 3 * Math.sin(u * 0.13 + o), k.between(4.2, 8.5) * (1 + d * 0.02), k.between(0.9, 2.1), off[i % 3]); });
    });
    for (i = 0; i < 7; i++) k.halo(crest(-40 - i * 30) - 9, WATER + 2, -40 - i * 30, 13, "#8ea3b4", 0.030);      // spray hanging over the foot
    // the near end: a concrete wall and landing with a rail round it, a warning board and a light on a pole that falls on the water
    var conc = M.paint("#a59c88", { rough: 0.93, grime: 1 }), wet = M.paint("#57523f", { rough: 0.5, grime: 1 }), c0 = crest(-20), rail = M.paint("#8b8f8e", { rough: 0.5, grime: 0.6 });
    k.extrude([[c0 - 26, -20.4], [c0 + 26, -20.4], [c0 + 26, -25], [c0 + 6, -25], [c0 + 2, -26.8], [c0 - 13, -26.8], [c0 - 17, -25], [c0 - 26, -25]], "y", -12, 1.0, conc, { cell: 6 }); k.box(c0 - 26.2, c0 + 26.2, -12, -7.7, -25.15, -20.4, wet, { all: true, skip: "front" });
    [[-25.6, -24.6, -17, -24.6], [-17, -24.6, -13, -26.4], [-13, -26.4, 2, -26.4], [2, -26.4, 6, -24.6], [6, -24.6, 25.6, -24.6]].forEach(function (r) { k.rail({ from: [c0 + r[0], r[1]], to: [c0 + r[2], r[3]], y: 1.0, h: 3.5, gap: 2.1, m: rail }); });
    k.group(function () { k.box(c0 - 21.1, c0 - 20.9, 0.9, 7.0, -23.5, -23.3, rail, { all: true }); k.box(c0 - 14.4, c0 - 14.2, 0.9, 5.6, -24.7, -24.5, rail, { all: true }); });
    k.at({ at: [c0 - 21, 4.7, -23.2] }, function () { k.sign({ lines: ["DANGER", { t: "DAM AHEAD", size: 0.7 }], u: -1.5, y: 0, w: 3, h: 2.2, o: 0, thick: 0.08, back: "#c9c6ba", color: "#7a1d16", font: "plain", weight: 700, res: 30 }); });
    k.at({ at: [c0 - 14.3, 4.6, -24.4] }, function () { var p = [], a; for (i = 0; i <= 12; i++) { a = i / 12 * 2 * PI; p.push([Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0.1]); } k.group(function () { k.tube(p, 0.17, M.paint("#a8492a", { rough: 0.6 }), { n: 5, caps: false }); }); });      // a life ring
    k.at({ at: [c0 + 9, 1.0, -22.2] }, function () { var m = M.paint("#3a3f42", { rough: 0.5 }); k.group(function () { quadPost(k, 0, 0, 0.22, 0, 0.13, 22, m); k.box(-1.3, 0.2, 21.3, 21.9, -1.1, 0.3, m, { all: true }); k.box(-1.22, 0.1, 21.24, 21.3, -1.0, 0.2, M.light("#eef2ff", 7), { all: true, skip: "top" }); }); k.light(-0.8, 21, -0.8, "#e6edff", 5.5, { down: true, r: 0.6 }); k.halo(-0.7, 21.2, -0.4, 3.2, "#e8eeff", 0.26); });
    // the far end: a concrete wall, and the old hydraulics laboratory stepping up in red brick behind it, a few windows lit
    var c1 = crest(-232), brick = M.brick("#8a4a38", { vary: 0.5 }), lime = M.stone("#b5ab95", { h: 1.5, long: 4, relief: 0.1 }); k.box(c1 - 24, c1 + 40, -12, 0.5, -240, -231, conc, { all: true, cell: 14 });
    [[c1 - 16, c1 + 6, -254, 25], [c1 + 6, c1 + 30, -250, 34], [c1 + 30, c1 + 44, -258, 18]].forEach(function (b, e) {
      var w = b[1] - b[0], n = Math.round(w / 7.6), win = []; [6, 16, 25].forEach(function (y, r) { if (y + 8 > b[3]) return; each(n, function (i) { win.push({ u: b[0] + (i + 0.5) * w / n - 1.5, y: y, w: 3, h: r ? 6 : 6.8, lit: [0, 0.9, 0, 0, 0.8, 0, 0, 0.6][(i * 3 + r * 5 + e) % 8], kind: "fixed", sill: lime, deep: 0.4 }); }); });
      k.wall({ u: [b[0], b[1]], y: [-6, b[3]], o: b[2], m: brick, windows: win, cell: 14 }); k.face([b[0], -6, b[2] - 34], [b[0], -6, b[2]], [b[0], b[3], b[2]], [b[0], b[3], b[2] - 34], brick, { cell: 16 }); k.face([b[1], -6, b[2]], [b[1], -6, b[2] - 34], [b[1], b[3], b[2] - 34], [b[1], b[3], b[2]], brick, { cell: 24 }); k.box(b[0] - 0.4, b[1] + 0.4, b[3], b[3] + 0.9, b[2] - 34, b[2] + 0.4, lime, { cell: 24 }); k.box(b[0] - 0.15, b[1] + 0.15, b[3] - 2.6, b[3] - 2.0, b[2] - 1, b[2] + 0.22, lime, { cell: 24 });
    });
  });

  // ---------- the river power plant: an old brick turbine hall with rusty metal boxes, stacks and a concrete silo piled up beside it
  // A plain working railing: thin bars, a post every few feet. pts: [[u, y, o], ...]
  function workRail(k, pts, m, q) {
    q = q || {}; var h = q.h || 3.6; each(pts.length - 1, function (i) {
      var a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / (q.gap || 5))), up = [0, 0.13], j, along = Math.abs(b[0] - a[0]) >= Math.abs(b[2] - a[2]) ? [0, 0, 1] : [-1, 0, 0];
      [h, h * 0.52].forEach(function (y) { quad(k, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], [b[0], b[1] + y + up[1], b[2]], [a[0], a[1] + y + up[1], a[2]], m, along, FLAT); if (y === h) quad(k, [a[0], a[1] + y + 0.13, a[2]], [b[0], b[1] + y + 0.13, b[2]], [b[0] - along[0] * 0.12, b[1] + y + 0.13, b[2] - along[2] * 0.12 - 0.02], [a[0] - along[0] * 0.12, a[1] + y + 0.13, a[2] - along[2] * 0.12 - 0.02], m, [0, 1, 0], FLAT); });
      for (j = 0; j <= n; j++) { var t = j / n; bar(k, mix(a[0], b[0], t), mix(a[2], b[2], t), mix(a[1], b[1], t), mix(a[1], b[1], t) + h, 0.13, m); }
    });
  }
  // A small caged work light on a wall or rail, and what it throws
  function workLight(k, u, y, o, p, c) { k.group(function () { k.box(u - 0.35, u + 0.35, y + 0.1, y + 0.42, o - 0.3, o + 0.5, M.paint("#3a3c3e", { rough: 0.5 }), { all: true }); k.box(u - 0.28, u + 0.28, y - 0.12, y + 0.1, o - 0.1, o + 0.42, M.light(c || "#ffe2b0", 7), { all: true, skip: "top" }); }); k.light(u, y - 0.4, o + 1.7, c || "#ffd9a0", p === undefined ? 0.9 : p, { down: true, r: 0.4 }); k.halo(u, y, o + 0.5, 2.6, c || "#ffdcaa", 0.24); }

  T.model("power-plant", { w: 232, h: 137, d: 70, cell: 21 }, function (k) {
    k.plot = [-12, 60, 0, 20]; k.lit = 0.4;
    var brick = M.brick("#8a4836", { h: 0.24, vary: 0.45, mortar: 0.4 }), old = M.brick("#6f4336", { h: 0.24, vary: 0.6, mortar: 0.35 }), conc = M.paint("#b0a68e", { rough: 0.93, grime: 1 }), wet = M.paint("#575140", { rough: 0.5, grime: 1 }), rust = M.metal("#84433a", { rib: 1.3, rough: 0.62 }), rustF = M.paint("#7c3f35", { rough: 0.7, grime: 0.9 }), frame = M.paint("#55302a", { rough: 0.6, grime: 0.8 }), dark = M.paint("#1d1a19", { rough: 0.95 }), yellow = M.paint("#b58f34", { rough: 0.55, grime: 0.6 }), silver = M.metal("#aeb2b2", { rough: 0.34 }), lag = M.paint("#b9b5aa", { rough: 0.6, grime: 0.9 }), blue = M.metal("#93a3ab", { rib: 1.4, rough: 0.5 }), roof = M.paint("#3b3736", { rough: 0.95, grime: 0.6 }), stone = M.stone("#b9ae98", { h: 1.2, long: 4, relief: 0.1 }), black = M.paint("#1a1b1d", { rough: 0.7, grime: 0.4 }), white = M.paint("#cdcbc3", { rough: 0.7, grime: 0.85 }), i;
    // the turbine hall. Its front rises straight out of the water on a stained concrete base
    function lookIn(u, y, w, h, z, lit, hue) { k.window({ u: u, y: y, w: w, h: h, kind: "fixed", cols: Math.max(1, Math.round(w / 1.7)), rows: 2, lit: lit, hue: hue, blind: 0, deep: -0.22, fw: 0.2, frame: frame, sill: false }, z); }
    var A = 16, B = 56, C = 36, glass = M.paint("#20262a", { rough: 0.3 }), louver = M.metal("#2e2825", { rib: 0.45, across: true, rough: 0.7 });
    k.box(A - 0.8, B + 0.8, -12, 12.4, -6, 0.8, conc, { all: true, cell: 6 }); k.box(A - 1, B + 1, -12, -7.4, -6, 1.0, wet, { all: true, cell: 9 }); k.box(A - 1.1, B + 1.1, 12.4, 13.1, -6, 1.1, stone, { cell: 9 });
    k.fine(6, function () { k.wall({ u: [A, B], y: [13.1, 45], m: brick, cell: 5, windows: [30.0, 37.0].map(function (u) { return { u: u, y: 24.2, w: 5, h: 13.6, arch: true, kind: "fixed", cols: 3, rows: 5, frame: M.paint("#26292b", { rough: 0.6 }), fw: 0.22, lit: 1.05, hue: 0.12, blind: 0, deep: 0.9, sill: false }; }).concat([[20.9, 33.6], [22.8, 33.6], [47.6, 33.6], [49.5, 33.6], [20.9, 20.4], [22.8, 20.4], [47.6, 20.4], [49.5, 20.4]].map(function (q, i) { return { u: q[0], y: q[1], w: 1.45, h: 2.5, kind: "fixed", lit: i === 2 || i === 7 ? 0.8 : 0, deep: 0.6, blind: 0, sill: false, fw: 0.12 }; })), holes: [30.0, 37.0].map(function (u) { return { u: u, y: 14.0, w: 5, h: 9.6, deep: 0.9 }; }) }); });
    [30.0, 37.0].forEach(function (u) { k.box(u, u + 5, 19.0, 23.6, -0.95, -0.7, rustF); k.box(u, u + 5, 14.0, 18.6, -0.95, -0.72, louver); k.box(u, u + 5, 18.6, 19.0, -0.95, -0.55, frame); [1.67, 3.33].forEach(function (x) { k.box(u + x - 0.1, u + x + 0.1, 19, 23.6, -0.7, -0.6, frame, { skip: "top bottom" }); }); k.arch(u, u + 5, 35.3, 2.5, 0.7, 0, 0.22, M.brick("#7a3d2e", { h: 0.24, vary: 0.4 })); k.box(u - 0.5, u + 5.5, 23.6, 24.2, -0.4, 0.35, stone); });
    // brick piers at the corners and beside the middle bay, tied together at the top by a hanging row of little arches
    [[A, A + 4], [B - 4, B]].forEach(function (g) { k.box(g[0], g[1], 13.1, 46.6, -1, 0.75, brick, { cell: 6 }); k.box(g[0] - 0.15, g[1] + 0.15, 46.6, 47.3, -1.2, 0.95, stone); }); [[26.0, 27.8], [44.2, 46.0]].forEach(function (g) { k.box(g[0], g[1], 13.1, 41.4, -0.2, 0.6, brick, { skip: "back bottom" }); });
    k.group(function () { each(6, function (i) { var u = 26.0 + i * 3.33; k.arch(u + 0.35, u + 2.98, 41.6, 1.3, 0.36, 0, 0.6, brick); k.box(u - 0.2, u + 0.35, 38.6 + (i === 0 || i === 5 ? 1.6 : 0), 41.6, 0, 0.6, brick); }); k.box(45.65, 46.2, 40.2, 41.6, 0, 0.6, brick); k.box(26, 46, 43.35, 44.6, 0, 0.6, brick); [20.4, 47.0].forEach(function (u) { each(3, function (i) { k.arch(u + i * 1.72 + 0.2, u + i * 1.72 + 1.5, 42.4, 0.65, 0.3, 0, 0.45, brick); }); k.box(u, u + 5.2, 43.4, 44.6, 0, 0.5, brick); }); });
    k.extrude([[A + 4, 45], [B - 4, 45], [B - 4, 46.7], [B - 7, 47.6], [C + 6, 50.4], [C - 6, 50.4], [A + 7, 47.6], [A + 4, 46.7]], "o", -1.4, 0.05, brick, { cell: 6 }); k.group(function () { [[A + 4, 46.7, A + 7, 47.6], [A + 7, 47.6, C - 6, 50.4], [C - 6, 50.4, C + 6, 50.4], [C + 6, 50.4, B - 7, 47.6], [B - 7, 47.6, B - 4, 46.7]].forEach(function (q) { k.extrude([[q[0], q[1]], [q[2], q[3]], [q[2], q[3] + 0.5], [q[0], q[1] + 0.5]], "o", -1.6, 0.35, stone, { cell: 12 }); }); });
    // its long left side, with the row of round-topped windows, and the lower wing with the oval lights
    k.at({ at: [A, 0, -62], turn: -90 }, function () { k.wall({ u: [0, 62], y: [28, 45.5], m: brick, cell: 7, windows: [4, 13, 22, 31, 40].map(function (u, i) { return { u: u, y: 33.4, w: 4.2, h: 6.6, arch: true, kind: "fixed", cols: 3, rows: 3, lit: [0, 0.9, 0.9, 0, 0.7][i], hue: 0.15, blind: 0, deep: 0.7, sill: stone, frame: frame }; }).concat([52.6, 55.4].map(function (u) { return { u: u, y: 26.6, w: 1.9, h: 9.4, arch: true, kind: "fixed", cols: 1, rows: 4, lit: 0.8, hue: 0.12, blind: 0, deep: 0.6, sill: stone, frame: frame }; })) }); k.box(0, 62, 45.5, 46.2, -1, 0.3, stone, { cell: 12 }); });
    k.face([A, 44.6, 0], [B, 44.6, 0], [B, 44.6, -62], [A, 44.6, -62], roof, { cell: 14 }); k.face([B, 0, 0], [B, 0, -62], [B, 45.5, -62], [B, 45.5, 0], brick, { cell: 11 });
    k.wall({ u: [0, A], y: [-12, 29.5], o: -11, m: old, cell: 6, windows: [2.2, 9.6].map(function (u, i) { return { u: u, y: 18.4, w: 4.2, h: 7.2, arch: true, kind: "fixed", cols: 3, rows: 3, lit: i ? 0.9 : 0, hue: 0.15, blind: 0, deep: 0.7, sill: stone, frame: frame }; }) }); k.face([0, -12, -62], [0, -12, -11], [0, 29.5, -11], [0, 29.5, -62], old, { cell: 9 }); k.box(-0.3, A, 29.5, 30.3, -62, -10.7, stone, { cell: 14 }); k.face([0, 29.4, -11], [A, 29.4, -11], [A, 29.4, -62], [0, 29.4, -62], roof, { cell: 16 });
    k.box(-1.5, A - 0.8, 3, 14.6, -11, -4.2, brick, { cell: 5 }); k.box(-1.9, A - 0.8, 14.6, 15.4, -11, -3.8, stone); k.box(-1.5, A - 0.8, -12, 3, -11, -5.4, conc, { cell: 7 }); (function () { var p = [], q = [], a, n = 14; for (i = 0; i <= n; i++) { a = i / n * 2 * PI; p.push([7 + Math.sin(a) * 3.4, 9 + Math.cos(a) * 2.3, -4.05]); } k.group(function () { k.tube(p, 0.28, stone, { n: 4, caps: false }); var c = k.vert([7, 9, -4.12], [0, 0, 1], glass), ix = p.map(function (v) { return k.vert([v[0], v[1], -4.12], [0, 0, 1], glass); }); for (i = 0; i < n; i++) k.tri(c, ix[i + 1], ix[i]); [5.9, 7, 8.1].forEach(function (u) { k.box(u - 0.07, u + 0.07, 6.95, 11.05, -4.15, -4.02, frame); }); [8.2, 9.8].forEach(function (y) { k.box(3.8, 10.2, y - 0.07, y + 0.07, -4.15, -4.02, frame); }); }); })();
    // rusty boxes stepping out over the bank on posts, with the dark wall of the bank behind them
    k.face([B, -12, -13], [168, -12, -13], [168, 7, -13], [B, 7, -13], conc, { cell: 14 }); k.face([B, 6.2, -13], [168, 6.2, -13], [168, 6.2, 0], [B, 6.2, 0], dark, { cell: 40 });
    k.box(B, 99, 6.2, 23.6, -13, 0.4, rust, { cell: 6.5, skip: "bottom" }); k.box(B, 99.3, 5.4, 6.4, -13, 0.7, frame, { cell: 14 }); k.box(B, 99.3, 23.6, 24.2, -13, 0.8, frame, { cell: 14 }); k.box(117, 167, 6.2, 23.6, -13, 4.4, rust, { cell: 6.5, skip: "bottom" }); k.box(116.7, 167.3, 5.4, 6.4, -13, 4.7, frame, { cell: 14 }); k.box(116.7, 167.3, 23.6, 24.2, -13, 4.8, frame, { cell: 14 });
    k.group(function () { [58, 66, 74, 82, 90, 98].forEach(function (u, i) { var c = i % 2 ? 0.55 : 0.9; k.box(u - c, u + c, -12, 5.4, -1 - c, -1 + c, i % 2 ? frame : conc, { all: true, skip: "top bottom", cell: 14 }); }); [118.5, 126, 133.5, 141, 148.5, 156, 163.5].forEach(function (u) { k.box(u - 0.5, u + 0.5, -12, 5.4, 2.6, 3.6, frame, { all: true, skip: "top bottom", cell: 14 }); k.box(u - 0.4, u + 0.4, -12, 5.4, -7, -6.2, frame, { skip: "top bottom", cell: 14 }); }); [[118.5, 126], [141, 148.5], [156, 163.5]].forEach(function (g) { quadBeam(k, [g[0], -8, 3.1], [g[1], 5, 3.1], 0.22, 0.2, frame); quadBeam(k, [g[0], 5, 3.1], [g[1], -8, 3.1], 0.22, 0.2, frame); });
      [[60, 3], [72, 3.4], [86, 3], [122, 3], [131, 5], [151, 3], [160, 3.4]].forEach(function (g, i) { var z = i < 3 ? 0.4 : 4.4; lookIn(g[0], 13, g[1], 4.6, z, i === 1 || i === 4 ? 0.8 : 0, 0.2); }); });
    // on the first box: a long steel tank on saddles, pipework, and the brick wall behind with its catwalks
    k.box(B, 104, 23.6, 41, -46, -11, old, { cell: 9, skip: "right" }); k.face([B, 41, -11], [104, 41, -11], [104, 41, -46], [B, 41, -46], roof, { cell: 16 });
    k.rod([60, 28.8, -5.4], [96, 28.8, -5.4], 3.4, silver, { n: 14, caps: true, long: 9 }); k.group(function () { [64, 72, 80, 88, 93].forEach(function (u, i) { k.rod([u - 0.2, 28.8, -5.4], [u + 0.2, 28.8, -5.4], 3.52, i % 2 ? lag : frame, { n: 14 }); if (i % 2 === 0) k.box(u - 0.6, u + 0.6, 24.2, 27, -7.6, -3.2, frame); });
      [[[57.5, 24.2, -3], [57.5, 35, -3], [61, 37, -3], [83, 37, -3], [85, 39, -5], [85, 47, -9]], [[62, 24.2, -9.6], [62, 36, -9.6], [78, 38.6, -9.6], [101, 38.6, -9.6]], [[90, 32, -5.4], [90, 36, -5.4], [94, 39.4, -7], [102, 42, -9]]].forEach(function (p, i) { k.tube(p, [0.75, 0.5, 0.95][i], [lag, rustF, lag][i], { n: 7, caps: false }); }); });
    workRail(k, [[B + 0.6, 24.2, 0.5], [99, 24.2, 0.5]], yellow); workRail(k, [[117, 24.2, -10], [117, 24.2, 4.5], [167, 24.2, 4.5]], yellow); k.box(66, 104, 33.4, 33.8, -11, -8, frame, { cell: 14, all: true }); workRail(k, [[66, 33.8, -8], [104, 33.8, -8]], yellow, { gap: 6 }); quadBeam(k, [58, 24.4, -9.4], [66, 33.6, -9.4], 0.3, 0.12, yellow); quadBeam(k, [58, 24.4, -8.0], [66, 33.6, -8.0], 0.3, 0.12, yellow); workRail(k, [[58, 24.2, -8], [66, 33.6, -8]], yellow, { gap: 3.4 });
    k.face([97, -12, -12.4], [106, -12, -12.4], [106, 24, -12.4], [97, 24, -12.4], old, { cell: 14 });
    k.box(64, 100, 41, 54, -44, -16, rust, { cell: 7.5 }); k.extrude([[63, 54], [101, 54], [94, 62.4], [70, 62.4]], "o", -45, -15, rust, { cell: 9 }); k.box(77, 87, 62.4, 65, -34, -24, silver); k.group(function () { [[68, 45.5], [76, 45.5], [90, 45.5]].forEach(function (g) { k.box(g[0], g[0] + 5, g[1], g[1] + 4.6, -16, -15.86, louver); }); });
    k.group(function () { k.tube([[66, 41, -13], [66, 49, -13], [70, 53, -13], [82, 53, -13]], 1.5, lag, { n: 8 }); k.tube([[93, 41, -12.6], [93, 57, -12.6], [98, 60, -13], [107, 58, -13]], 1.7, lag, { n: 8 }); });
    // the tall rust-red tower, and the gray bins behind it
    k.box(104, 132, -12, 41, -40, -3, rustF, { cell: 8 }); k.box(104, 132, 41, 63.5, -36, -3, rust, { cell: 7.5 }); k.box(103.4, 132.6, 63.5, 64.4, -36.6, -2.4, frame, { cell: 14 }); k.box(103.7, 132.3, 40.4, 41.4, -36.4, -2.6, frame, { cell: 14 }); k.box(109, 117, 64.4, 69, -26, -14, rust); k.group(function () { [[107, 27], [115, 27], [123, 27], [107, 48], [123, 48], [115, 48]].forEach(function (g, i) { if (i === 1 || i === 4) lookIn(g[0], g[1], 5, 5.4, -3, i === 1 ? 1.1 : 0.7, 0.15); else k.box(g[0], g[0] + 5, g[1], g[1] + 5.4, -3, -2.85, louver); k.box(g[0] - 0.25, g[0] + 5.25, g[1] - 0.3, g[1], -3, -2.6, frame); k.box(g[0] - 0.25, g[0] + 5.25, g[1] + 5.4, g[1] + 5.7, -3, -2.6, frame); }); [104.6, 105.9].forEach(function (u) { k.box(u - 0.06, u + 0.06, 24.2, 66, -2.6, -2.45, yellow, { skip: "top bottom" }); }); for (i = 0; i < 27; i++) k.box(104.6, 105.9, 25 + i * 1.5, 25.12 + i * 1.5, -2.58, -2.46, yellow, { skip: "left right bottom", cell: 99 }); });
    [[116, 127, 76, -58], [126, 138, 84, -54]].forEach(function (b) { k.box(b[0], b[1], 40, b[2], b[3], b[3] + 14, M.paint("#93908a", { rough: 0.9, grime: 1 }), { cell: 10 }); k.box(b[0] - 0.4, b[1] + 0.4, b[2], b[2] + 0.8, b[3] - 0.4, b[3] + 14.4, conc, { cell: 14 }); }); workRail(k, [[126, 84.8, -40], [138, 84.8, -40]], yellow);
    // the great stack: white below, black above, ringed with walkways; and two slimmer ones behind
    function stack(u, o, r0, r1, y0, y1, band, q) {
      var n = q.n || 18, h = y1 - y0, cut = y0 + h * band; k.lathe([[r0, y0], [mix(r0, r1, band), cut]], u, o, white, { n: n }); k.lathe([[mix(r0, r1, band), cut], [r1, y1 - r1 * 1.3], [r1 * 1.3, y1 - r1 * 0.9], [r1 * 1.3, y1 - r1 * 0.35], [r1 * 1.12, y1], [r1 * 0.8, y1], [r1 * 0.8, y1 - 3]], u, o, black, { n: n });
      (q.rings || []).forEach(function (y) { var r = mix(r0, r1, (y - y0) / h); k.lathe([[r, y - 0.9], [r + 2.3, y - 0.12], [r + 2.3, y + 0.12], [r, y + 0.12]], u, o, frame, { n: n }); k.group(function () { var p = []; for (var j = 0; j <= n; j++) p.push([u + Math.sin(j / n * 2 * PI) * (r + 2.2), y + 0.12, o + Math.cos(j / n * 2 * PI) * (r + 2.2)]); each(n, function (j) { [3.4, 1.8].forEach(function (z) { quad(k, [p[j][0], p[j][1] + z, p[j][2]], [p[j + 1][0], p[j + 1][1] + z, p[j + 1][2]], [p[j + 1][0], p[j + 1][1] + z + 0.14, p[j + 1][2]], [p[j][0], p[j][1] + z + 0.14, p[j][2]], frame, [p[j][0] - u, 0, p[j][2] - o], FLAT); }); if (j % 2 === 0) bar(k, p[j][0], p[j][2], y, y + 3.5, 0.12, frame); }); }); });
      k.group(function () { k.box(u - r0 - 0.5, u - r1 - 0.2, y0, y1 - 4, o - 0.5, o + 0.5, frame, { skip: "top bottom right", cell: 20 }); }); if (q.red) q.red.forEach(function (y) { [-1, 1].forEach(function (s) { k.ball([u + s * (mix(r0, r1, (y - y0) / h) + 0.5), y, o + 0.6], 0.42, M.light("#ff2a14", 5), { n: 6 }); k.halo(u + s * (r1 + 0.6), y, o + 1, 3.4, "#ff3018", 0.30); }); });
    }
    k.group(function () { stack(140, -4, 4.9, 4.1, 24.2, 136, 0.74, { rings: [76, 129], red: [133.4, 78.6] }); stack(150.5, -30, 2.3, 1.9, 40, 108, 0.66, { n: 9, rings: [80] }); stack(80, -50, 1.9, 1.6, 56, 98, 0.55, { n: 8, red: [96.4] }); });
    // the pale blue boiler house, its strip of windows, and the conveyor climbing across from the silo
    k.box(160, 192, 14, 62, -60, -14, blue, { cell: 8, skip: "bottom" }); k.box(156, 192.6, 52, 53, -60, -11, frame, { all: true, cell: 14 }); k.box(159.6, 192.4, 62, 63.2, -60.4, -13.6, M.paint("#74838a", { rough: 0.6, grime: 0.7 }), { cell: 14 }); workRail(k, [[156, 53, -30], [156, 53, -11.2], [192.4, 53, -11.2]], yellow, { gap: 6 }); k.lathe([[6.4, 63.2], [6.4, 67.4], [5.2, 68.2], [0.2, 68.8]], 172, -32, silver, { n: 14 }); k.box(180, 188, 63.2, 67, -36, -24, silver);
    k.group(function () { each(6, function (i) { var u = 163 + i * 4.7; lookIn(u, 55.6, 3.9, 3.8, -14, [0, 0.9, 0.9, 0, 0.7, 0][i], 0.8); }); k.box(162.5, 191, 59.4, 59.8, -14, -13.5, frame); k.box(162.5, 191, 55.2, 55.6, -14, -13.5, frame); });
    k.box(160, 192, -6, 14, -56, -18, old, { cell: 11 }); k.group(function () { [161, 171, 181, 191].forEach(function (u) { k.box(u - 0.5, u + 0.5, -6, 52, -13.4, -12.4, frame, { skip: "top bottom", cell: 14 }); }); [14, 27, 40].forEach(function (y, j) { k.box(160.5, 191.5, y - 0.4, y + 0.4, -13.3, -12.5, frame, { cell: 14 }); quadBeam(k, [j % 2 ? 171 : 181, y, -12.6], [j % 2 ? 181 : 171, y + 13, -12.6], 0.22, 0.15, yellow); }); });
    k.extrude([[146, 37.8], [198, 19.6], [198, 27.4], [146, 45.6]], "o", -10.4, -3.4, rust, { cell: 7 }); k.extrude([[146, 45.6], [198, 27.4], [198, 28.1], [146, 46.3]], "o", -10.9, -2.9, frame, { cell: 14 }); k.group(function () { [[158, 33.4], [172, 28.5], [186, 23.6]].forEach(function (g) { k.box(g[0] - 0.4, g[0] + 0.4, -4, g[1], -4.6, -3.8, frame, { skip: "top bottom", cell: 14 }); k.box(g[0] - 0.4, g[0] + 0.4, -4, g[1], -10, -9.2, frame, { skip: "top bottom", cell: 14 }); }); each(8, function (i) { var u = 151 + i * 6, y = 45.6 - (u - 146) * 0.35 - 4.6; k.box(u, u + 2, y, y + 1.9, -3.4, -3.28, i % 3 === 0 ? M.light("#ffd08c", 0.35) : glass); }); });
    // the silo, and the low building it stands in
    var bin = M.paint("#a09b91", { rough: 0.92, grime: 1 }); k.group(function () { k.lathe([[15.9, 22], [15.3, 88.4]], 211, -24, bin, { n: 24 }); }); k.group(function () { k.lathe([[15.3, 88.4], [15.75, 88.8], [15.75, 90.8], [15.2, 91.2], [0.3, 92.2]], 211, -24, M.paint("#7f7b74", { rough: 0.9, grime: 0.8 }), { n: 24 }); [34, 46, 58, 70, 82].forEach(function (y) { k.lathe([[mix(15.9, 15.3, (y - 22) / 66) + 0.05, y], [mix(15.9, 15.3, (y - 22) / 66) + 0.05, y + 0.22]], 211, -24, M.paint("#6f6b63", { rough: 0.95 }), { n: 24, from: -100, to: 90 }); }); each(9, function (i) { var a = -1.25 + i * 0.27 + k.rnd() * 0.12, w = 0.02 + 0.045 * k.rnd(), y1 = [82, 70, 58][i % 3] - 0.2, y0 = y1 - k.between(7, 17), n = [Math.sin(a), 0, Math.cos(a)]; function at(x, y) { var r = mix(15.9, 15.3, (y - 22) / 66) + 0.06; return k.vert([211 + Math.sin(a + x) * r, y, -24 + Math.cos(a + x) * r], [Math.sin(a + x), 0, Math.cos(a + x)], x === 0 && y > y0 + 1 ? streak : bin, [a * 15 + x * 15, y]); } var streak = M.paint("#7d776c", { rough: 0.92, grime: 1 }), A = [at(-w, y0), at(0, y0), at(w, y0)], B = [at(-w, y1), at(0, y1), at(w, y1)]; k.tri(A[0], A[1], B[1]); k.tri(A[0], B[1], B[0]); k.tri(A[1], A[2], B[2]); k.tri(A[1], B[2], B[1]); }); });
    k.box(190, 200, 46, 55, -30, -18, frame, { cell: 14, all: true }); k.box(192, 232, -8, 21, -52, -6, M.brick("#74503f", { h: 0.24, vary: 0.5 }), { cell: 8 }); k.box(191.6, 232.4, 21, 22, -52.4, -5.6, conc, { cell: 14 }); k.group(function () { k.box(196, 208, -3, 11, -6, -5.8, M.metal("#6d7072", { rib: 0.9, across: true })); k.box(195.5, 208.5, 11, 11.8, -6, -5.4, conc); [[213, 6], [221, 6]].forEach(function (g, i) { lookIn(g[0], g[1], 4.4, 5.4, -6, i ? 0.9 : 0, 0.2); k.box(g[0] - 0.3, g[0] + 4.7, g[1] - 0.5, g[1], -6, -5.5, stone); }); });
    // the bank it stands on: broken rock, scrub, and a tree that has got in by the wall
    var rock = [M.stone("#958f85", { h: 4, long: 2, relief: 0.8 }), M.stone("#837d72", { h: 4, long: 2, relief: 0.8 }), M.stone("#a49d90", { h: 4, long: 2, relief: 0.8 })]; k.face([166, -10, 5], [234, -10, 5], [234, -2.5, -7], [166, -2.5, -7], M.paint("#5b5546", { rough: 1, grime: 1 }), { cell: 14 }); k.group(function () { each(46, function (i) { var t = rnd2(i), u = k.between(166, 234), r = k.between(0.8, 2.1); boulder(k, u, mix(-10, -3.4, t), mix(5, -5.5, t), r, rock[i % 3]); }); });
    function rnd2() { return k.rnd(); }
    k.group(function () { var bark = M.boards("#4b4036", { up: true, h: 0.42, wear: 1 }), lf = ["#8d7a2e", "#6d6a2a", "#a0862f"].map(function (c) { return M.leaf(c, { kind: "small" }); }); [[[203, -6, 0], [203.6, 4, 0.4], [201, 13, 1], [199, 21, 1.2]], [[203.6, 4, 0.4], [207, 12, 0], [208.6, 20, -0.6]], [[202.4, 8, 0.6], [203.4, 16, 2.6], [203.8, 25, 2.2]]].forEach(function (p, i) { k.tube(p, function (t) { return (i ? 0.42 : 0.7) * (1 - 0.7 * t); }, bark, { n: 5, caps: false }); }); [[199, 20, 1, 5], [208, 19, -0.4, 5], [203.6, 24, 2, 5.4], [203.4, 14, 3, 4]].forEach(function (q) { k.leaves({ at: [q[0], q[1], q[2]], r: [q[3], q[3] * 0.8, q[3]], n: 58, size: 1.05, m: lf, shell: 0.4 }); }); }); [[176, 0, 3.0], [186, 1, 2.4], [226, 0, 3.2], [168, 3, 2.0]].forEach(function (b) { k.bush(b[0], b[1], b[2], { y: -5, n: Math.round(16 * b[2] * b[2]), size: 0.6, m: [M.leaf("#5c5426", { kind: "small" }), M.leaf("#6f5527", { kind: "small" }), M.leaf("#3d4420", { kind: "small" })] }); });
    // work lights, and the steam
    workLight(k, 68, 39, -10.6, 1.5); workLight(k, 92, 39, -10.6, 1.2); workLight(k, 110, 38, -2.9, 1.3); workLight(k, 128, 60, -2.9, 1.0); workLight(k, 60, 21.6, 0.6, 0.6); workLight(k, 122, 21.8, 4.6, 0.8); workLight(k, 158, 21.8, 4.6, 0.8); workLight(k, 176, 51, -11.4, 1.0, "#eaf0ff"); workLight(k, 202, 14.4, -5.7, 0.7); workLight(k, 7, 26.6, -10.7, 0.8); workLight(k, 24.6, 17.2, 0.4, 0.7); workLight(k, 219.6, 14.4, -5.7, 0.55); [23, 49].forEach(function (u) { k.goose(u, 30.2, 0, { out: 2.6, power: 1.25 }); });
    k.light(133.5, 27, 2.6, "#fff0d6", 1.7, { r: 0.5 }); k.light(147, 78.5, 3, "#ffe9c8", 0.9, { r: 0.4 }); k.light(196, 24, -4, "#ffe2b6", 1.6, { r: 0.5 }); k.group(function () { k.box(132.9, 134.1, 24.2, 26.4, 2.2, 3.2, frame); k.box(133, 134, 26.4, 26.8, 1.9, 2.9, M.light("#fff0d6", 5), { all: true }); k.box(195.4, 196.6, 22, 23.6, -4.6, -3.6, frame); k.box(195.5, 196.5, 23.6, 24, -4.9, -4, M.light("#ffe6c0", 5), { all: true }); });
    k.smoke(140, 137, -4, 3.2); k.smoke(150.5, 109, -30, 1.8); k.smoke(82, 66, -29, 2.2);
  });
  // A broken block of limestone, lying as it fell
  function boulder(k, u, y, o, r, m) { var a = k.between(0, 90), tilt = k.between(-24, 24), s = [k.between(0.8, 1.35), k.between(0.45, 0.8), k.between(0.7, 1.15)], q = []; each(8, function (i) { q.push([(i & 1 ? 1 : -1) * r * s[0] * k.between(0.68, 1.05), (i & 2 ? 1 : -1) * r * s[1] * k.between(0.68, 1.05), (i & 4 ? 1 : -1) * r * s[2] * k.between(0.68, 1.05)]); }); k.at({ at: [u, y + r * s[1] * 0.35, o], turn: a, roll: tilt, lean: k.between(-18, 18) }, function () { [[4, 5, 7, 6], [0, 4, 6, 2], [5, 1, 3, 7], [6, 7, 3, 2], [1, 0, 2, 3]].forEach(function (f) { k.face(q[f[0]], q[f[1]], q[f[2]], q[f[3]], m, FLAT); }); }); }

  // ---------- the laser laboratory by the Union footbridge: a heap of tilted steel boxes, a copper tower, a drum and a blue sail
  // Brushed sheets lapped like bricks, each a shade off its neighbors and not quite flat. a, b: the wall's lower corners [u, y, o] from left to right
  // as you face it; h0, h1: how high it stands at each. q: pw, ph (one sheet), lean (feet back per foot up), holes [[x, y, w, h], ...] left open
  function sheets(k, a, b, h0, h1, tones, q) {
    q = q || {}; var W = Math.hypot(b[0] - a[0], b[2] - a[2]), e = [(b[0] - a[0]) / W, 0, (b[2] - a[2]) / W], n = [-e[2], 0, e[0]], pw = q.pw || 5, ph = q.ph || 3.2, lean = q.lean || 0, holes = q.holes || [], H = Math.max(h0, h1), ys = [], j, bend = q.bend === undefined ? 0.022 : q.bend, sky = q.sky === undefined ? 0.10 : q.sky;
    for (j = 0; j * ph < H - 0.3; j++) ys.push(j * ph); ys.push(H); holes.forEach(function (g) { ys.push(g[1], g[1] + g[3]); }); ys = tidy(ys, 0, H);
    function tidy(l, lo, hi) { return l.filter(function (v) { return v >= lo - 1e-6 && v <= hi + 1e-6; }).sort(function (x, y) { return x - y; }).filter(function (v, i, t) { return !i || v - t[i - 1] > 0.02; }); }
    function top(x) { return h0 + (h1 - h0) * x / W; }
    function at(x, y) { return [a[0] + e[0] * x - n[0] * lean * y, a[1] + y, a[2] + e[2] * x - n[2] * lean * y]; }
    for (j = 0; j < ys.length - 1; j++) {
      var ya = ys[j], yb = ys[j + 1], ym = (ya + yb) / 2, row = Math.floor(ym / ph), xs = [0, W], x; for (x = pw * (row % 2 ? 0.5 : 1); x < W - 0.6; x += pw) xs.push(x); var gs = holes.filter(function (g) { return g[1] < ym && g[1] + g[3] > ym; }); gs.forEach(function (g) { xs.push(g[0], g[0] + g[2]); }); xs = tidy(xs, 0, W);
      for (var i = 0; i < xs.length - 1; i++) {
        var xa = xs[i], xb = xs[i + 1], xm = (xa + xb) / 2; if (gs.some(function (g) { return xm > g[0] && xm < g[0] + g[2]; })) { k.rnd(); continue; }
        var ta = top(xa), tb = top(xb); if (Math.max(ta, tb) <= ya + 0.02) continue; if (ta < ya) { xa = (ya - h0) / (h1 - h0) * W; ta = ya; } if (tb < ya) { xb = (ya - h0) / (h1 - h0) * W; tb = ya; }
        var m = tones[Math.floor(k.rnd() * tones.length)], r1 = (k.rnd() - 0.5) * bend, r2 = (k.rnd() - 0.5) * bend + lean + sky, nn = [n[0] + e[0] * r1, r2, n[2] + e[2] * r1], P = [at(xa, ya), at(xb, ya), at(xb, Math.min(yb, tb)), at(xa, Math.min(yb, ta))].map(function (p) { return k.vert(p, unit(nn), m); }); k.tri(P[0], P[1], P[2]); k.tri(P[0], P[2], P[3]);
      }
    }
  }
  function unit(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  // The same over any four corners, for walls that lean or twist
  function facet(k, a, b, c, d, nu, nv, tones, bend) {
    function at(s, t) { return [0, 1, 2].map(function (i) { return mix(mix(a[i], b[i], s), mix(d[i], c[i], s), t); }); } var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = unit([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]); bend = bend === undefined ? 0.022 : bend; n = unit([n[0], n[1] + 0.10, n[2]]);
    each(nv, function (j) { var off = j % 2 ? 0.5 : 0, i, cuts = [0]; for (i = 1; i < nu + (off ? 1 : 0); i++) cuts.push((i - off) / nu); cuts.push(1); for (i = 0; i < cuts.length - 1; i++) { var m = tones[Math.floor(k.rnd() * tones.length)], nn = unit([n[0] + (k.rnd() - 0.5) * bend, n[1] + (k.rnd() - 0.5) * bend, n[2] + (k.rnd() - 0.5) * bend]), P = [at(cuts[i], j / nv), at(cuts[i + 1], j / nv), at(cuts[i + 1], (j + 1) / nv), at(cuts[i], (j + 1) / nv)].map(function (p) { return k.vert(p, nn, m); }); k.tri(P[0], P[1], P[2]); k.tri(P[0], P[2], P[3]); } });
  }

  T.model("iatl", { w: 250, h: 83, d: 96, cell: 14.5 }, function (k) {
    k.plot = [-10, 60, 0, 16]; k.lit = 0.25;
    function set(list, r) { return list.map(function (c, i) { return M.bronze(c, { rough: r + (i % 3) * 0.03 }); }); }
    var steel = set(["#ccd0d3", "#c8ccd0", "#cfd2d4", "#c5cacd", "#cbcecf"], 0.36), bright = set(["#dcdddc", "#d8dada", "#dfdfdd", "#d5d8d9"], 0.30), dull = set(["#9aa2a9", "#969ea5", "#9ea5ab", "#929aa2"], 0.46), copper = set(["#a57e68", "#a07862", "#ab856f", "#9a725d"], 0.46), sail = set(["#aebcd6", "#a3b2cf", "#b8c4da"], 0.24), edge = M.metal("#9ea4a8", { rough: 0.4 }), alu = M.metal("#a3a8aa", { rough: 0.4 }), teal = M.paint("#23504f", { rough: 0.1, grime: 0 }), roof = M.paint("#6f6b66", { rough: 0.95, grime: 0.6 }), stone = M.stone("#bfaf97", { h: 1.9, long: 3.8, relief: 0.1 }), cap = M.stone("#cbbfa8", { h: 2, long: 6, relief: 0.05 }), conc = M.paint("#a6a294", { rough: 0.93, grime: 0.8 }), dark = M.paint("#24282b", { rough: 0.7 });
    // a dark teal window, flush with the metal
    function look(u, y, w, h, o, c, r) { k.group(function () { k.face([u, y, o + 0.05], [u + w, y, o + 0.05], [u + w, y + h, o + 0.05], [u, y + h, o + 0.05], teal, FLAT); var f = 0.24; k.box(u - f, u, y - f, y + h + f, o, o + 0.2, alu, { cell: 99, skip: "bottom" }); k.box(u + w, u + w + f, y - f, y + h + f, o, o + 0.2, alu, { cell: 99, skip: "bottom" }); k.box(u, u + w, y - f, y, o, o + 0.24, alu, { cell: 99, skip: "left right bottom" }); k.box(u, u + w, y + h, y + h + f, o, o + 0.2, alu, { cell: 99, skip: "left right" }); each((c || 2) - 1, function (i) { var x = u + w * (i + 1) / (c || 2); k.box(x - 0.09, x + 0.09, y, y + h, o + 0.05, o + 0.14, alu, { cell: 99, skip: "top bottom" }); }); each((r || 2) - 1, function (i) { var x = y + h * (i + 1) / (r || 2); k.box(u, u + w, x - 0.09, x + 0.09, o + 0.05, o + 0.14, alu, { cell: 99, skip: "left right" }); }); }); }
    // a lit laboratory you see into through a hole in the wall: bench, shelves, tube lights
    var wallIn = [M.light("#dfe8b0", 0.30), M.light("#e6ebc4", 0.24), M.light("#dbe3a4", 0.36)], tube = M.light("#f3ffdc", 3.2), inside = M.paint("#aab08c", { rough: 0.9 }), shade = M.paint("#59604c", { rough: 0.9 });
    function lab(u, y, w, h, o, i) { k.group(function () { var b = o - 4.4; k.face([u, y, b], [u + w, y, b], [u + w, y + h, b], [u, y + h, b], wallIn[i % 3], FLAT); k.face([u, y, o], [u, y, b], [u, y + h, b], [u, y + h, o], inside, FLAT); k.face([u + w, y, b], [u + w, y, o], [u + w, y + h, o], [u + w, y + h, b], inside, FLAT); k.face([u, y, o], [u + w, y, o], [u + w, y, b], [u, y, b], shade, FLAT); k.face([u, y + h, b], [u + w, y + h, b], [u + w, y + h, o], [u, y + h, o], inside, FLAT);
        k.box(u + 0.5, u + w - 0.5, y + h - 0.34, y + h - 0.16, o - 2.6, o - 2.2, tube, { cell: 99, skip: "top left right" }); k.box(u + 0.3, u + w * 0.66, y, y + 2.1, o - 3.4, o - 1.9, shade, { cell: 99, skip: "bottom left" }); [0.16, 0.34, 0.5].forEach(function (t, j) { k.box(u + w * t, u + w * t + 0.7, y + 2.1, y + 2.9 + (i * 7 + j * 5) % 4 * 0.32, o - 3.1, o - 2.5, dark, { cell: 99, skip: "bottom" }); }); k.box(u + w * 0.72, u + w * 0.95, y, y + h * 0.78, b + 0.05, b + 1.0, M.paint(["#5b6b62", "#7a6a4c", "#4d5b66"][i % 3], { rough: 0.8 }), { cell: 99, skip: "bottom" });
        var f = 0.24; k.box(u - 0.1, u + w + 0.1, y - f, y, o - 0.1, o + 0.2, alu, { cell: 99 }); k.box(u - 0.1, u + w + 0.1, y + h, y + h + f, o - 0.1, o + 0.16, alu, { cell: 99 }); k.box(u - f, u, y - f, y + h + f, o - 0.1, o + 0.16, alu, { cell: 99 }); k.box(u + w, u + w + f, y - f, y + h + f, o - 0.1, o + 0.16, alu, { cell: 99 }); each(Math.round(w / 2.4) - 1, function (q) { var x = u + w * (q + 1) / Math.round(w / 2.4); k.box(x - 0.1, x + 0.1, y, y + h, o - 0.16, o + 0.06, alu, { cell: 99, skip: "top bottom" }); }); k.box(u, u + w, y + h * 0.62 - 0.08, y + h * 0.62 + 0.08, o - 0.14, o + 0.05, alu, { cell: 99, skip: "left right" }); }); k.light(u + w / 2, y + h * 0.5, o + 1.2, "#dcecA0", 0.16, { r: 0.8 }); }
    // One box of the heap: front, left side, roof and coping. top: its heights at the left and the right
    function heap(u0, u1, o0, o1, y0, top, tones, q) {
      q = q || {}; var g = q.sheet || {}; sheets(k, [u0, y0, o1], [u1, y0, o1], top[0] - y0, top[1] - y0, tones, { holes: q.holes, pw: g[0], ph: g[1] }); if (q.left !== false) sheets(k, [u0, q.leftFrom === undefined ? y0 : q.leftFrom, o0], [u0, q.leftFrom === undefined ? y0 : q.leftFrom, o1], top[0] - (q.leftFrom === undefined ? y0 : q.leftFrom), top[0] - (q.leftFrom === undefined ? y0 : q.leftFrom), tones, { holes: q.leftHoles, pw: g[0], ph: g[1] });
      k.face([u1, y0, o1], [u1, y0, o0], [u1, top[1], o0], [u1, top[1], o1], tones[0]); k.face([u0, top[0] - 0.5, o1], [u1, top[1] - 0.5, o1], [u1, top[1] - 0.5, o0], [u0, top[0] - 0.5, o0], q.roof || roof);
      k.group(function () { quadBeam(k, [u0 - 0.16, top[0] + 0.05, o1 + 0.02], [u1 + 0.16, top[1] + 0.05, o1 + 0.02], 0.62, 0.36, edge); k.box(u0 - 0.18, u0 + 0.5, top[0] - 0.26, top[0] + 0.36, o0, o1 + 0.18, edge, { cell: 30 }); k.at({ at: [0, 0, 0] }, function () { quad(k, [u0, top[0] + 0.36, o0], [u1, top[1] + 0.36, o0], [u1, top[1] - 0.5, o0], [u0, top[0] - 0.5, o0], edge, [0, 0, 1], { cell: 30 }); }); });
    }
    // foundation, so that it can stand on a slope
    var lawn = M.grass("#39431f", { leaves: 0.08 }); k.face([-3, -7, 7], [251, -7, 7], [248.4, 0.16, 0.6], [-0.4, 0.16, 0.6], lawn, { cell: 22 }); k.face([-5, -7, -72], [-3, -7, 7], [-0.4, 0.16, 0.6], [-0.4, 0.16, -72], lawn, { cell: 26 }); k.face([-0.4, 0.16, 0.6], [248.4, 0.16, 0.6], [248.4, 0.16, -12], [-0.4, 0.16, -12], lawn, { cell: 22 });
    // the limestone wing with its tall strip of lit windows
    k.wall({ u: [0, 29], y: [0.2, 55], o: -8, m: stone, cell: 9, windows: [[1.6, 9], [15.4, 10], [29.8, 9.4]].map(function (g, i) { return { u: 2, y: g[0], w: 7.4, h: g[1], kind: "fixed", cols: 3, rows: 3, lit: [1.15, 0.85, 1.3][i], hue: 0.66, blind: 0, deep: 0.8, frame: alu, sill: false, fw: 0.22 }; }).concat([[17, 16, 0], [17, 30.4, 0]].map(function (g) { return { u: g[0], y: g[1], w: 4.2, h: 4.2, kind: "fixed", cols: 2, rows: 2, lit: g[2], blind: 1, deep: 0.8, frame: alu, sill: false }; })) });
    k.at({ at: [0, 0, -72], turn: -90 }, function () { k.wall({ u: [0, 64], y: [0.2, 55], m: stone, cell: 12, windows: k.rows(6, [8, 56], [4, 18, 32], 4.2, 5, { kind: "fixed", cols: 2, rows: 2, deep: 0.8, frame: alu, sill: false, hue: 0.62, blind: 1 }) }); }); k.box(-0.4, 29.4, 55, 56.2, -72.4, -7.6, cap, { cell: 16 }); k.face([0.5, 55.4, -8.5], [28.5, 55.4, -8.5], [28.5, 55.4, -71], [0.5, 55.4, -71], roof, { cell: 24 }); k.face([29, 0, -8], [29, 0, -72], [29, 55, -72], [29, 55, -8], stone, { cell: 16 }); k.vent(9, -28, 56, 1.3); k.vent(19, -46, 56, 1.0);
    // the glass porch beside it
    k.group(function () { var w = M.paint("#c9ccca", { rough: 0.5 }); [20, 24.2, 28.4, 32.6].forEach(function (u, i) { k.box(u - 0.17, u + 0.17, 0, 13.6, -1.4, -1.06, w, { cell: 14 }); if (i === 0) [-7.6, -4.4].forEach(function (o) { k.box(u - 0.17, u + 0.17, 0, 13.6, o - 0.17, o + 0.17, w, { cell: 14 }); }); }); [4.4, 8.9, 13.4].forEach(function (y) { k.box(19.8, 32.8, y, y + 0.32, -1.42, -1.04, w, { cell: 14 }); k.box(19.8, 20.2, y, y + 0.32, -8, -1.1, w, { cell: 14 }); }); k.face([19.8, 13.72, -1], [32.8, 13.72, -1], [32.8, 13.72, -8], [19.8, 13.72, -8], teal, FLAT); k.box(24.4, 28.2, 0, 7.4, -7.9, -7.7, M.light("#ffe6b4", 0.8), { cell: 99 }); }); k.light(26, 11, -4, "#ffe3b0", 0.7, { down: true, r: 0.6 });
    // the low front of the laboratories: a row of lit rooms at the lawn
    var labs = [[41, 6.4], [55, 7.2], [68, 9], [82, 5.2], [96, 7], [107, 7], [117, 7]]; sheets(k, [29, 0.2, -10], [128, 0.2, -10], 11.4, 11.4, steel, { holes: labs.map(function (g) { return [g[0] - 29, 1.5, g[1], 6.2]; }) }); labs.forEach(function (g, i) { if (i === 0 || i === 3) k.group(function () { k.face([g[0], 1.7, -10.7], [g[0] + g[1], 1.7, -10.7], [g[0] + g[1], 7.9, -10.7], [g[0], 7.9, -10.7], teal, FLAT); k.box(g[0], g[0] + g[1], 1.5, 1.75, -10.7, -9.8, alu); k.box(g[0] + g[1] / 2 - 0.1, g[0] + g[1] / 2 + 0.1, 1.7, 7.9, -10.7, -10.5, alu, { skip: "top bottom" }); k.box(g[0], g[0] + g[1], 7.7, 7.95, -10.7, -9.8, alu); }); else lab(g[0], 1.7, g[1], 6.2, -10, i); }); k.box(28.8, 128, 11.4, 12.1, -36, -9.7, edge, { cell: 16 });
    // the dark block with the sloping roof behind the trees
    sheets(k, [40, 12, -35], [50, 12, -35], 42, 52, dull); sheets(k, [50, 12, -35], [92, 12, -35], 52, 42.5, dull, { pw: 6, ph: 3.8 }); sheets(k, [92, 12, -35], [104, 12, -35], 42.5, 41.5, dull); sheets(k, [40, 12, -76], [40, 12, -35], 42, 42, dull, { pw: 6, ph: 3.8 }); var seam = M.metal("#6b737a", { rib: 1.7, rough: 0.42 }); k.face([39.6, 54, -34.4], [50, 64.4, -34.4], [50, 64.4, -76], [39.6, 54, -76], seam, { cell: 16 }); k.face([50, 64.4, -34.4], [92, 54.9, -34.4], [92, 54.9, -76], [50, 64.4, -76], seam, { cell: 16 }); k.face([92, 54.9, -34.4], [104, 53.9, -34.4], [104, 53.9, -76], [92, 54.9, -76], seam, { cell: 16 }); k.group(function () { quadBeam(k, [39.5, 54, -34.6], [50, 64.5, -34.6], 0.6, 0.5, edge); quadBeam(k, [50, 64.5, -34.6], [92, 55, -34.6], 0.6, 0.5, edge); }); heap(64, 92, -40, -32, 40, [58.6, 56.6], steel); [[69, 45], [81, 45]].forEach(function (g) { look(g[0], g[1], 6, 6, -32, 2, 2); }); [[46, 22], [56, 22], [66, 22], [76, 22], [86, 22]].forEach(function (g, i) { if (i === 2) k.window({ u: g[0], y: g[1], w: 5, h: 5.4, kind: "fixed", cols: 2, rows: 2, lit: 0.8, hue: 0.6, blind: 1, deep: -0.2, frame: alu, sill: false, fw: 0.24 }, -35); else look(g[0], g[1], 5, 5.4, -35, 2, 2); });
    // the broad silver block, and the step in front of it with its three windows on three
    heap(98, 154, -56, -8, 11, [55, 55], steel, { leftHoles: null }); [[117, 28.6, 7, 6.6], [117, 15.4, 7, 6], [131.6, 41.4, 5.6, 8.2], [140.4, 41.4, 5.6, 8.2], [131.6, 30.4, 5.6, 8], [140.4, 30.4, 5.6, 8], [103.4, 41.4, 6, 6]].forEach(function (g, i) { if (i === 4) k.window({ u: g[0], y: g[1], w: g[2], h: g[3], kind: "fixed", cols: 2, rows: 3, lit: 0.75, hue: 0.55, blind: 1, deep: -0.2, frame: alu, sill: false, fw: 0.24 }, -8); else look(g[0], g[1], g[2], g[3], -8, 2, i > 1 && i < 6 ? 3 : 2); }); k.at({ at: [98, 0, -56], turn: -90 }, function () { [[26, 41], [36, 41], [26, 28], [36, 28]].forEach(function (g, i) { look(g[0], g[1], 5, 6, 0, 2, 2); }); });
    heap(127, 168, -10, 0, 0.2, [28, 28], steel, { holes: [[12.4, 1.5, 7.2, 6.2], [23.6, 1.5, 7.2, 6.2]] }); lab(139.4, 1.7, 7.2, 6.2, 0, 4); lab(150.6, 1.7, 7.2, 6.2, 0, 2); look(129.4, 1.7, 7, 6.2, 0, 3, 2); [129.4, 139.4, 150.6].forEach(function (u) { look(u, 16, 7.2, 6.4, 0, 3, 2); });
    // the plates and towers on top of it: silver, copper, and the bright one that stands highest at its right
    sheets(k, [104, 55, -13], [131, 55, -13], 12.4, 6.4, bright, { lean: 0.10 }); k.face([131, 55, -16], [104, 55, -16], [104, 67, -17.4], [131, 61, -16.8], edge); k.face([104, 55, -16], [104, 55, -13], [104, 67.4, -14.2], [104, 67.4, -17.2], edge, { cell: 20 }); k.face([104, 67.4, -14.2], [131, 61.4, -13.6], [131, 61.4, -16.6], [104, 67.4, -17.2], edge, { cell: 20 });
    facet(k, [133, 55, -12.4], [153, 55, -12.4], [153, 69, -13.9], [137.0, 69, -13.9], 5, 5, copper); facet(k, [137.0, 69, -13.9], [153, 69, -13.9], [151.6, 81.6, -15.3], [141.4, 83.4, -15.5], 4, 5, copper); facet(k, [133, 55, -38], [133, 55, -12.4], [137.0, 69, -13.9], [137.0, 69, -37], 5, 5, copper); facet(k, [137.0, 69, -37], [137.0, 69, -13.9], [141.4, 83.4, -15.5], [141.4, 83.4, -36], 5, 5, copper); facet(k, [153, 55, -12.4], [153, 55, -38], [153, 69, -37], [153, 69, -13.9], 3, 3, copper); facet(k, [153, 69, -13.9], [153, 69, -37], [151.6, 81.6, -36], [151.6, 81.6, -15.3], 3, 3, copper); k.face([141.4, 83.4, -15.5], [151.6, 81.6, -15.3], [151.6, 81.6, -36], [141.4, 83.4, -36], copper[1], { cell: 20 }); k.group(function () { quadBeam(k, [141.3, 83.5, -15.3], [151.7, 81.7, -15.1], 0.4, 0.3, edge); });
    heap(152, 174, -36, -10, 28, [72, 74.2], bright, { leftFrom: 55.6 }); heap(156.4, 163.6, -11, -8.9, 28.4, [51, 51.6], copper, { sheet: [3.6, 2.6] }); look(166.4, 58, 4, 8.6, -10, 1, 3); k.face([98.6, 54.6, -8.6], [153.4, 54.6, -8.6], [153.4, 54.6, -55], [98.6, 54.6, -55], roof, { cell: 30 }); k.vent(112, -34, 54.6, 1.4); k.vent(122, -42, 54.6, 1.1);
    // the silver drum
    each(13, function (j) { var y = 0.2 + j * 3.2; k.lathe([[7.6, y], [7.6, Math.min(y + 3.2, 41.4)]], 180.8, -9, bright[(j * 5 + 1) % 4], { n: 20, from: -110, to: 110 }); }); k.group(function () { k.lathe([[7.6, 41.4], [7.85, 41.5], [7.85, 42.1], [7.4, 42.2], [7.4, 41.4], [0.1, 41.2]], 180.8, -9, edge, { n: 20 }); each(9, function (i) { var a = -1.7 + i * 0.42; k.box(180.8 + Math.sin(a) * 7.63 - 0.05, 180.8 + Math.sin(a) * 7.63 + 0.05, 0.4, 41.4, -9 + Math.cos(a) * 7.63 - 0.05, -9 + Math.cos(a) * 7.63 + 0.05, edge, { cell: 99, skip: "top bottom" }); }); });
    // the blue sail over the way in, and the glass under it
    (function () {
      var A = [178.4, 24.0, -1.4], B = [190.6, 21.4, -0.6], C = [193.6, 15.2, 4.4], D = [182.4, 16.6, 6.4], E = [204.6, 13.4, 1.6], F = [202.2, 9.8, 8.4], G = [184.0, 9.2, 10.6], H = [176.6, 13.2, 3.4];
      facet(k, D, C, B, A, 4, 3, sail, 0.05); facet(k, G, F, C, D, 6, 3, sail, 0.05); facet(k, C, E, E, B, 3, 3, sail, 0.05); facet(k, F, E, C, C, 2, 2, sail, 0.05); facet(k, H, D, A, A, 3, 3, sail, 0.05); facet(k, G, D, D, H, 2, 2, sail, 0.05);
      k.group(function () { [[H, G], [G, F], [F, E]].forEach(function (e) { quad(k, [e[0][0], e[0][1] - 0.62, e[0][2]], [e[1][0], e[1][1] - 0.62, e[1][2]], e[1], e[0], edge, [e[1][2] - e[0][2] ? -(e[1][2] - e[0][2]) : 0, 0, e[1][0] - e[0][0]], { cell: 30 }); }); [[184.6, 9.2, 10], [196, 9.4, 8.8]].forEach(function (g) { k.rod([g[0], 0.2, g[2] - 0.6], [g[0], g[1], g[2] - 0.6], 0.2, alu, { n: 7 }); }); });
      facet(k, [193.6, 0.3, 3.6], [201.6, 0.3, 7.0], [202, 9.6, 7.8], [194, 14.6, 4.0], 3, 4, steel); facet(k, [192.8, 0.3, -1], [193.6, 0.3, 3.6], [194, 14.6, 4.0], [192.4, 15, -1], 2, 4, steel);
    })();
    k.group(function () { k.box(176, 203, -0.6, 0.34, -2, 11.5, conc, { cell: 14 }); k.box(174.6, 204.4, -0.8, -0.1, -2, 13, conc, { cell: 14 }); k.box(182, 189, 0.34, 10.2, -3.2, -3, M.light("#fff0c8", 0.55), { cell: 99 }); [182, 184.3, 186.6, 188.9].forEach(function (u) { k.box(u - 0.12, u + 0.12, 0.34, 10.2, -3, -2.6, alu, { cell: 99 }); }); [3.4, 7.6, 10.1].forEach(function (y) { k.box(182, 189, y - 0.1, y + 0.1, -3, -2.64, alu, { cell: 99 }); }); k.box(184.5, 186.4, 0.34, 1.4, -3, -2.8, dark, { cell: 99 }); k.box(187.0, 188.4, 0.34, 3.0, -3, -2.8, M.paint("#6a5a44"), { cell: 99 }); }); k.light(187, 9.4, 2.4, "#ffe9bf", 0.5, { down: true, r: 0.6 });
    // the three-story block at the right, its tilted box, and the low piece at the end
    heap(189, 232, -40, 0, 0.2, [25.6, 25.6], steel, { holes: [[33.4, 1, 6.8, 7]] }); lab(222.4, 1.2, 6.8, 7, 0, 3); [[196.4, 15.4], [208.2, 15.4], [208.2, 1.6]].forEach(function (g) { look(g[0], g[1], 7.4, 6.2, 0, 3, 2); }); look(220.8, 15.4, 5, 6.2, 0, 2, 2);
    facet(k, [194, 25.4, -3], [228, 25.4, -3], [228.6, 42.4, -1.8], [194.8, 37.6, -1.8], 7, 5, bright); facet(k, [194, 25.4, -26], [194, 25.4, -3], [194.8, 37.6, -1.8], [194.8, 37.6, -27], 5, 4, bright); k.face([228, 25.4, -3], [228, 25.4, -26], [228.6, 42.4, -27], [228.6, 42.4, -1.8], bright[1]); k.face([194.8, 37.6, -1.8], [228.6, 42.4, -1.8], [228.6, 42.4, -27], [194.8, 37.6, -27], bright[2], { cell: 20 });
    heap(232, 248, -30, -4, 0.2, [11.4, 13.2], dull); k.group(function () { k.box(235.4, 239.2, 0.2, 7.4, -4, -3.86, dark, { cell: 20 }); k.box(235, 239.6, 7.4, 7.9, -4, -2.6, edge); k.box(241.6, 246, 3.4, 7.4, -4, -3.8, teal, { cell: 20 }); }); workLight(k, 237.3, 9.2, -3.9, 0.7);
    // lights set on the roofs to show the metal off, and what grows along the foot of the walls
    k.light(163, 29.6, 4.6, "#ffe7c4", 0.95, { r: 0.5 }); k.light(143, 56.6, -5.4, "#ffe2b8", 0.62, { r: 0.5 }); k.light(211, 27.4, 5.5, "#fff0d8", 0.6, { r: 0.6 }); k.light(172, 2.4, 13, "#ffe6c2", 0.7, { r: 0.6 }); k.group(function () { [[163, 28.2, -1.2], [140, 55.2, -9.4], [210, 25.8, -0.8]].forEach(function (g) { k.box(g[0] - 0.8, g[0] + 0.8, g[1], g[1] + 1.0, g[2] - 0.4, g[2] + 0.4, dark, { cell: 99 }); }); });
    [[36, -7.4, 1.9], [48.6, -7.6, 1.5], [64, -7.8, 1.4], [78.6, -7.2, 1.8], [92, -7.4, 1.6], [104.8, -7.6, 1.3], [124, -7, 1.6], [137.6, 1.4, 1.3], [148.6, 1.6, 1.4], [163, 1.8, 1.8], [205.4, 2, 1.9], [218.4, 1.6, 1.4]].forEach(function (b, i) { [[0, 1], [1.5, 0.74], [-1.4, 0.8]].forEach(function (g, j) { var r = b[2] * g[1]; k.leaves({ at: [b[0] + g[0] * b[2], 0.1 + r * 0.46, b[1] + j * 0.3], r: [r * 1.35, r * 0.72, r], n: Math.round(15 * r * r), size: 0.52, m: [M.leaf("#3f4c28", { kind: "dense" }), M.leaf("#4a5630", { kind: "dense" }), M.leaf(i % 4 === 1 ? "#7a5228" : "#36431f", { kind: "dense" })], shell: 0.7, share: 3 }); }); });
    // two big trees on the lawn at the left, and a small one by the step
    var gold = ["#9c7c38", "#87692e", "#a98d48", "#6f5a2c"].map(function (c) { return M.leaf(c, { kind: "small", sway: 0.6, vary: 0.4 }); }); young(k, 44, 6, -0.6, 50, { n: 15, leaf: gold, thick: 0.62, size: 1.15 }); young(k, 76, 9, -1.4, 44, { n: 14, leaf: gold, thick: 0.55, size: 1.1 }); young(k, 104, 5, -0.6, 27, { n: 9, leaf: gold, thick: 0.4 }); young(k, 239, 7, -1, 24, { n: 8, leaf: gold, thick: 0.4 });
    // the long plain wing at the back
    var bar2 = M.metal("#9aa0a4", { rib: 2.6, rough: 0.46 }); k.box(30, 244, 0, 45.4, -96, -62, bar2, { cell: 18 }); k.box(29.6, 244.4, 45.4, 46.4, -96.4, -61.6, edge, { cell: 24 }); [178, 190, 202, 214, 226].forEach(function (u, i) { [18, 32].forEach(function (y, j) { if ((i * 3 + j) % 5 === 1) k.window({ u: u, y: y, w: 7, h: 6.6, kind: "fixed", cols: 3, rows: 3, lit: 0.8, hue: 0.6, blind: 1, deep: -0.2, frame: alu, sill: false, fw: 0.24 }, -62); else look(u, y, 7, 6.6, -62, 3, 2); }); }); [[80, -80], [150, -78], [205, -80], [232, -76]].forEach(function (g, i) { k.vent(g[0], g[1], 46.4, 1.5 + i % 2 * 0.5); }); k.group(function () { k.box(100, 118, 46.4, 52.4, -90, -72, dull[1], { cell: 20 }); k.lathe([[1.3, 46.4], [1.3, 56], [1.5, 56], [1.5, 56.8], [1, 56.8]], 172, -80, edge, { n: 10 }); k.lathe([[1.3, 46.4], [1.3, 56], [1.5, 56], [1.5, 56.8], [1, 56.8]], 177, -80, edge, { n: 10 }); });
  });

  // ---------- the trees of the river bank, grown limb by limb. They stand on their own origin
  // Whatever fn makes shares its light over ft feet, which is plenty for a tree
  function sparse(k, ft, fn) { k.leaves({ at: [0, 0, 0], r: 1, n: 1, share: ft, keep: function () { fn(); return false; } }); }
  // A limb of n joints from a along d, L feet long: crook is how far it wanders, pull(t) how hard it is drawn up (or down) along its way
  function limb(k, a, d, L, n, crook, pull) { var p = [a], e = [d], c = a, i, w = [0, 0, 0]; for (i = 0; i < n; i++) { w = [w[0] * 0.4 + (k.rnd() - 0.5) * crook, w[1] * 0.4 + (k.rnd() - 0.5) * crook * 0.7, w[2] * 0.4 + (k.rnd() - 0.5) * crook]; d = unit([d[0] + w[0], d[1] + w[1] + pull((i + 0.5) / n) / n, d[2] + w[2]]); c = [c[0] + d[0] * L / n, c[1] + d[1] * L / n, c[2] + d[2] * L / n]; p.push(c); e.push(d); } return { p: p, d: e, L: L, n: n }; }
  function on(l, t) { var f = clamp(t, 0, 0.999) * l.n, i = Math.floor(f), g = f - i, a = l.p[i], b = l.p[i + 1]; return { p: [mix(a[0], b[0], g), mix(a[1], b[1], g), mix(a[2], b[2], g)], d: l.d[i + 1] }; }
  function wood(k, l, r0, r1, m, n) { k.tube(l.p, function (t) { return mix(r0, r1, Math.pow(t, 0.85)); }, m, { n: n, caps: false }); }
  // d swung a radians off its line, phi round it
  function swung(d, a, phi) { var s = unit(Math.abs(d[1]) > 0.94 ? [0, d[2], -d[1]] : [d[2], 0, -d[0]]), q = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], c = Math.cos(a), i = Math.sin(a), x = Math.cos(phi) * i, y = Math.sin(phi) * i; return unit([d[0] * c + s[0] * x + q[0] * y, d[1] * c + s[1] * x + q[1] * y, d[2] * c + s[2] * x + q[2] * y]); }
  // Single twigs cut out of the picture of small leaves: where each starts and ends on it, in 512ths
  var TWIGS = [[196, 286, 52, 362], [306, 222, 474, 184], [276, 186, 318, 50], [198, 256, 62, 274], [232, 300, 228, 490], [306, 198, 430, 112], [284, 306, 344, 440], [222, 176, 172, 52]];
  // One leafy twig from a to b, w wide, seen best from along n
  function twig(k, a, b, w, n, m) {
    var g = TWIGS[Math.floor(k.rnd() * 8)], x = g[2] - g[0], y = g[3] - g[1], l = Math.hypot(x, y), px = -y / l * 23, py = x / l * 23, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = unit([e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]]), h = w / 2;
    var P = [[a, -1, 0], [a, 1, 0], [b, 1, 1], [b, -1, 1]].map(function (q) { var p = q[0]; return k.vert([p[0] + s[0] * h * q[1], p[1] + s[1] * h * q[1], p[2] + s[2] * h * q[1]], n, m, [(g[q[2] * 2] + px * q[1]) / 512, (g[q[2] * 2 + 1] + py * q[1]) / 512]); }); k.tri(P[0], P[1], P[2]); k.tri(P[0], P[2], P[3]);
  }

  // A sprig: the same, but running to a point, for leaves that stand alone
  function sprig(k, a, b, w, n, m) { var g = TWIGS[Math.floor(k.rnd() * 8)], x = g[0] - g[2], y = g[1] - g[3], l = Math.hypot(x, y), px = -y / l * 24, py = x / l * 24, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = unit([e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]]), h = w / 2, cx = mix(g[0], g[2], 0.55), cy = mix(g[1], g[3], 0.55); k.tri(k.vert([a[0] - s[0] * h, a[1] - s[1] * h, a[2] - s[2] * h], n, m, [(cx - px) / 512, (cy - py) / 512]), k.vert([a[0] + s[0] * h, a[1] + s[1] * h, a[2] + s[2] * h], n, m, [(cx + px) / 512, (cy + py) / 512]), k.vert(b, n, m, [g[2] / 512, g[3] / 512])); }

  // An old willow: a short thick leaning trunk, limbs that arch up and over, and curtains of yellowing leaves let down from them
  T.model("willow", { w: 1, h: 42, d: 1, cell: 3 }, function (k) {
    k.plot = [-1, 1, -1, 1]; var bark = M.boards("#564b3d", { up: true, h: 0.5, wear: 1 }), leaf = ["#8b8549", "#9b904c", "#75723d", "#a99753", "#7f7842", "#8f7f42"].map(function (c) { return M.leaf(c, { sway: 1, vary: 0.4, kind: "small" }); }), crowns = [[1.0, -0.5, 42, 10.5, 84], [-9.5, 3, 32, 9.5, 68], [11, 4.5, 35.5, 9.5, 70], [3.5, -10, 34, 9.5, 48], [1.5, 10.5, 29, 9, 68], [-7, -7, 37, 8.5, 46]];
    sparse(k, 14, function () {
      k.tube([[0, -0.6, 0], [0.1, 0.5, 0], [0.5, 3, -0.2], [1.1, 6, -0.2], [1.5, 8.8, 0.1]], function (t) { return t < 0.2 ? 2.9 - t * 4.4 : 2.02 - (t - 0.2) * 0.42; }, bark, { n: 11, caps: false }); each(5, function (i) { var a = i * 1.26 + 0.4; k.tube([[Math.sin(a) * 3.6, -0.5, Math.cos(a) * 3.6], [Math.sin(a) * 2.3, 0.35, Math.cos(a) * 2.3], [0.3 + Math.sin(a) * 1.2, 2.4, Math.cos(a) * 1.2]], function (t) { return 0.34 + t * 0.5; }, bark, { n: 5, caps: false }); });
      crowns.forEach(function (c, i) {
        var l = arcTo([1.3 + c[0] * 0.05, 7.4 + (i % 3) * 0.6, c[1] * 0.05], [mix(1.4, c[0], 0.28), mix(8, c[2], 0.72), c[1] * 0.3], [c[0], c[2] - 1.0, c[1]], 7, 0.8); wood(k, l, i ? 0.92 : 1.2, 0.18, bark, 6);
        each(6, function (j) { var g = j * 1.047 + i + k.between(-0.3, 0.3), q = k.between(0.55, 1.0), f = on(l, 0.56 + j * 0.075), t = [c[0] + Math.sin(g) * q * c[3], dome(c, g, q) - 0.8, c[1] + Math.cos(g) * q * c[3]], m = [mix(f.p[0], t[0], 0.45), Math.max(f.p[1], t[1]) + 1.4, mix(f.p[2], t[2], 0.45)]; wood(k, arcTo(f.p, m, t, 4, 0.4), 0.24, 0.045, bark, 4); });
      });
    });
    // It is several crowns, one to a limb: each a lumpy dome about its own middle. g is the bearing, q how far out
    function dome(c, g, q) { return c[2] - c[3] * 0.62 * Math.pow(q, 2.1) + 1.3 * Math.sin(g * 3 + c[0]) * q; }
    function arcTo(a, c, b, n, crook) { var p = [], d = [], i, t; for (i = 0; i <= n; i++) { t = i / n; p.push([0, 1, 2].map(function (x) { return (1 - t) * (1 - t) * a[x] + 2 * t * (1 - t) * c[x] + t * t * b[x] + (i && i < n ? k.between(-crook, crook) : 0); })); } for (i = 0; i <= n; i++) d.push(unit([0, 1, 2].map(function (x) { return p[Math.min(n, i + 1)][x] - p[Math.max(0, i - 1)][x]; }))); return { p: p, d: d, n: n }; }
    // the curtains: every strand sets out along the crown, bends over and falls. The city keeps them cut clear of the walks, eight feet and more
    // above the ground, but nobody cuts them straight: they hang in locks, one short, the next one long
    function hem(x, z) { var g = Math.atan2(x, z); return 9.6 + 1.5 * Math.sin(g * 5 + 0.8) + 1.1 * Math.sin(g * 11 + 2) + 0.05 * Math.hypot(x, z); }
    sparse(k, 18, function () {
      crowns.forEach(function (c) { var many = Math.round(c[4] * 1.62); each(many, function (i) {
        var g = i * 2.39996 + c[0] + k.between(-0.25, 0.25), q = Math.pow((i + 0.5) / many, 0.6) * k.between(0.84, 1.1), out = [Math.sin(g), 0, Math.cos(g)], a = [c[0] + out[0] * q * c[3], dome(c, g, q) + k.between(-1.4, 0.6), c[1] + out[2] * q * c[3]], away = Math.hypot(a[0] - 1.5, a[2]), low = Math.max(away < 4 ? 5 : 7.7, away > 10.5 ? hem(a[0], a[2]) + k.between(-1.6, 2.2) + (i % 9 ? 0 : k.between(2, 6)) : a[1] - k.between(6, 16)), m = leaf[Math.floor(k.rnd() * 6)], w = i % 3 ? k.between(0.22, 0.34) : k.between(0.36, 0.52), spread = 1.5 * (1.05 - q) + 0.42, twist = k.between(-0.7, 0.7), j = 0;
        while (a[1] > low && j < 7) { var h = spread * Math.exp(-j * 0.70), d = unit([out[0] * h + k.between(-0.07, 0.07), -1, out[2] * h + k.between(-0.07, 0.07)]), L = Math.min([2.8, 3.4][j] || 5.4, a[1] - low + 1.2), b = [a[0] + d[0] * L, a[1] + d[1] * L, a[2] + d[2] * L], n = unit([out[0] + out[2] * twist, h * 0.8 + 0.1, out[2] - out[0] * twist]); twig(k, j ? [a[0] - d[0] * 0.25, a[1] - d[1] * 0.25, a[2] - d[2] * 0.25] : a, b, w * (a[1] - low < 4 ? 0.72 : 1), n, m); a = b; j++; }
      }); });
    });
  });

  // A cottonwood: a gray furrowed trunk that parts into great rising limbs, ragged, half its small wood dead, a few yellow leaves still up there
  T.model("cottonwood", { w: 1, h: 78, d: 1, cell: 4 }, function (k) {
    k.plot = [-1, 1, -1, 1]; var bark = [M.boards("#6b6457", { up: true, h: 0.62, wear: 1 }), M.boards("#615a4d", { up: true, h: 0.5, wear: 1 }), M.paint("#585146", { rough: 0.9, grime: 0.8 }), M.paint("#4c463c", { rough: 0.9 })], leaf = ["#bfa04b", "#a78b40", "#8b7436", "#c9af5c"].map(function (c) { return M.leaf(c, { sway: 0.8, vary: 0.4, kind: "small" }); }), tips = [];
    function blade(a, b, w, m) { var e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = unit([e[2] + 0.01, 0.3 * k.between(-1, 1), -e[0]]), n = unit([e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]]); k.tri(k.vert([a[0] - s[0] * w, a[1] - s[1] * w, a[2] - s[2] * w], n, m), k.vert([a[0] + s[0] * w, a[1] + s[1] * w, a[2] + s[2] * w], n, m), k.vert(b, n, m)); }
    sparse(k, 20, function () {
      k.tube([[0, -0.6, 0], [0, 0.7, 0], [0.2, 2.6, 0], [0.4, 8, 0.2], [0.2, 14.5, 0.1]], function (t) { return t < 0.26 ? 4.0 - t * 5.4 : 2.62 - (t - 0.26) * 0.5; }, bark[0], { n: 12, caps: false }); each(6, function (i) { var a = i * 1.05 + 0.2; k.tube([[Math.sin(a) * 4.8, -0.5, Math.cos(a) * 4.8], [Math.sin(a) * 3.2, 0.5, Math.cos(a) * 3.2], [Math.sin(a) * 1.9, 3.2, Math.cos(a) * 1.9]], function (t) { return 0.4 + t * 0.6; }, bark[0], { n: 5, caps: false }); });
      [[-0.55, 1.35, 0.12, 60, 1.75], [0.50, 1.25, -0.30, 58, 1.65], [0.12, 1.5, 0.52, 48, 1.3]].forEach(function (g, i) {
        var l = limb(k, [g[0] * 0.9, 13.2, g[2]], unit([g[0], g[1], g[2]]), g[3], 9, 0.32, function (t) { return t < 0.5 ? 0.5 : 0.15; }); wood(k, l, g[4], 0.14, bark[0], 8);
        each(10, function (j) {
          var t = 0.14 + j * 0.088 + k.rnd() * 0.03, q = on(l, t), len = k.between(16, 26) * (1.2 - 0.8 * t), b = limb(k, q.p, swung(q.d, 0.75 + 0.38 * k.rnd(), j * 2.4 + i * 1.3), len, 5, 0.5, function (s) { return 0.7 - 0.4 * s; }), r = g[4] * (1 - 0.8 * t) * 0.42 + 0.06; wood(k, b, r, 0.045, bark[1], 5); if (j % 5 === 3) return;      // some limbs have lost their small wood
          each(6, function (h) {
            var e = on(b, 0.24 + h * 0.145), c = limb(k, e.p, swung(e.d, 0.55 + 0.45 * k.rnd(), h * 2.4 + j), len * k.between(0.26, 0.44), 2, 0.5, function () { return 0.4; }); wood(k, c, r * 0.32 * (1.2 - 0.12 * h) + 0.03, 0.03, bark[2], 3);
            each(5, function (z) { var f = on(c, 0.18 + z * 0.19), d = swung(f.d, 0.45 + 0.45 * k.rnd(), z * 2.4 + h), L = k.between(2.2, 4.8), m = [f.p[0] + d[0] * L, f.p[1] + d[1] * L + 0.3, f.p[2] + d[2] * L]; blade(f.p, m, 0.055, bark[3]); tips.push([f.p, m]); });
          });
        });
      });
      // two dead stubs where limbs came down in some storm
      [[0.3, 9.4, 0.3, 1.1, 5.2], [-0.4, 19, 0.6, 2.6, 7]].forEach(function (g) { var l = limb(k, [g[0] * 0.4, g[1], g[2]], unit([Math.sin(g[3]), 0.7, Math.cos(g[3])]), g[4], 3, 0.4, function () { return 0.4; }); wood(k, l, 0.55, 0.26, bark[2], 6); });
    });
    // what leaves are left: more of them low down and on the sheltered side, where the wind has not had them
    sparse(k, 26, function () { tips.forEach(function (p) { var y = p[1][1], keep = 0.60 - (y - 25) * 0.007 + (p[1][0] > 4 ? 0.10 : -0.10); each(4, function (h) { if (k.rnd() > keep) return; var n = unit([k.between(-1, 1), 0.5, k.between(-1, 1)]), t = 0.2 + h * 0.2 + k.rnd() * 0.2, a = [mix(p[0][0], p[1][0], t), mix(p[0][1], p[1][1], t), mix(p[0][2], p[1][2], t)]; sprig(k, a, [a[0] + k.between(-0.55, 0.55), a[1] - k.between(0.2, 0.85), a[2] + k.between(-0.55, 0.55)], k.between(0.42, 0.7), n, leaf[Math.floor(k.rnd() * 4)]); }); }); });
  });

  // ---------- the near bank: a strip of lawn, a walk along the water, and an iron railing on a limestone wall. Sixty feet that repeat
  // One hanging bell lamp on a black post, its arm reaching out along +o or -o
  function bellLamp(k, u, y, o, way, q) {
    q = q || {}; var iron = M.paint("#15171a", { rough: 0.42, grime: 0.2 }), z = o + way * 1.9;
    k.group(function () {
      k.lathe([[0.78, y], [0.78, y + 0.34], [0.56, y + 0.44], [0.50, y + 1.5], [0.34, y + 1.9], [0.27, y + 2.1], [0.23, y + 6], [0.17, y + 12.6], [0.24, y + 12.7], [0.24, y + 13.0], [0.10, y + 13.2], [0.03, y + 14.0]], u, o, iron, { n: 9 });
      k.tube(k.curve([[u, y + 12.0, o], [u, y + 13.1, o + way * 0.55], [u, y + 13.5, o + way * 1.25], [u, y + 13.2, z], [u, y + 12.6, z]], 3), 0.075, iron, { n: 5 });
      k.lathe([[0.86, y + 11.5], [0.80, y + 11.75], [0.52, y + 12.15], [0.24, y + 12.5], [0.10, y + 12.72]], u, z, iron, { n: 10 }); k.ball([u, y + 11.58, z], [0.5, 0.33, 0.5], M.light("#ffe9c6", 6), { n: 8 });
    });
    k.light(u, y + 11.3, z, "#ffdfae", q.power || 1.15, { r: 0.5, down: true }); k.halo(u, y + 11.4, z, 2.2, "#ffe2b8", 0.24);
  }
  // A clump of tall dry grass: blades that lean out from one root, some with seed heads
  function tuft(k, u, o, y, h, n, ms, q2) { k.group(function () { each(n, function (i) { var a = i * 2.4 + k.rnd(), t = Math.sqrt((i + 0.5) / n), r = 0.35 * t, L = h * k.between(0.66, 1.1), b = 0.14 + 0.62 * t * k.between(0.7, 1.2), p = [u + Math.sin(a) * r, y, o + Math.cos(a) * r], m = ms[Math.floor(k.rnd() * ms.length)], q = [p[0] + Math.sin(a) * L * b * 0.45, y + L * 0.62, p[2] + Math.cos(a) * L * b * 0.45], e = [p[0] + Math.sin(a) * L * b * 1.05, y + L * (1 - b * 0.35), p[2] + Math.cos(a) * L * b * 1.05], g = a + k.between(-0.8, 0.8), w = (q2 || 1) * (0.026 + 0.022 * k.rnd()), c = [Math.cos(g) * w, 0, -Math.sin(g) * w], v = unit([Math.sin(a), 0.7, Math.cos(a)]), A = k.vert([p[0] - c[0], p[1], p[2] - c[2]], v, m), B = k.vert([p[0] + c[0], p[1], p[2] + c[2]], v, m), C = k.vert([q[0] + c[0] * 1.1, q[1], q[2] + c[2] * 1.1], v, m), D = k.vert([q[0] - c[0] * 1.1, q[1], q[2] - c[2] * 1.1], v, m), E = k.vert(e, v, m); k.tri(A, B, C); k.tri(A, C, D); k.tri(D, C, E); }); }); }
  // Leaves that have come down: a piece of the leaf picture laid on the ground, w by d feet about u, o. up(o) gives the height there
  function strew(k, u, o, w, d, up, m, rim) {
    var ft = 5.4, x = Math.min(1, w / ft), z = Math.min(1, d / ft), a = k.rnd() * (1 - x), c = k.rnd() * (1 - z), f = k.rnd() < 0.5, g = k.rnd() < 0.5, y = 0.034 + 0.012 * k.rnd(), j = [k.between(-0.3, 0.3), k.between(-0.3, 0.3)];
    // brown in its middle and taking the color of the grass toward its edge, so that one piece runs into the next
    var P = [[-1, 1], [1, 1], [1, -1], [-1, -1], j].map(function (q, i) { var s = a + (q[0] + 1) / 2 * x, t = c + (q[1] + 1) / 2 * z; if (g) s = 1 - s; return k.vert([u + q[0] * w / 2, up(o + q[1] * d / 2) + y, o + q[1] * d / 2], [0, 1, 0], i < 4 && rim ? rim : m, f ? [t, s] : [s, t]); }); each(4, function (i) { k.tri(P[i], P[(i + 1) % 4], P[4]); });
  }
  // A shrub: leaves over a dark heart, so that it does not look hollow
  function shrub(k, u, o, r, y, ms, heart) { k.ball([u, y + r * 0.62, o], [r * 0.82, r * 0.66, r * 0.82], heart, { n: 7 }); k.leaves({ at: [u, y + r * 0.66, o], r: [r * 1.05, r * 0.80, r * 1.05], n: Math.round(38 * r * r), size: 0.40, m: ms, shell: 0.75 }); k.leaves({ at: [u + r * 0.7, y + r * 0.4, o + r * 0.25], r: [r * 0.62, r * 0.5, r * 0.6], n: Math.round(13 * r * r), size: 0.36, m: ms, shell: 0.75 }); }

  // how: "gap" leaves the railing open for a bridge to come in, "b" has other planting and no bench
  function riverWall(k, how) {
    var gap = how === "gap", other = how === "b";
    k.plot = [-6, 66, 0, 16]; var i, iron = M.paint("#17191b", { rough: 0.45, grime: 0.3 }), stone = [M.stone("#b4ab98", { h: 3, long: 5, relief: 0.05 }), M.stone("#aca28e", { h: 3, long: 5, relief: 0.05 }), M.stone("#bab2a1", { h: 3, long: 5, relief: 0.05 })], face = M.stone("#a39a86", { h: 1.3, long: 3.2, relief: 0.35 }), wet = M.stone("#4f493c", { h: 1.3, long: 3.2, relief: 0.35 }), slab = [M.paint("#a3a095", { rough: 0.95, grime: 0.6 }), M.paint("#9c998e", { rough: 0.95, grime: 0.7 }), M.paint("#a8a599", { rough: 0.95, grime: 0.5 })], seam = M.paint("#45443f", { rough: 1 }), lawn = M.grass("#3a4320", { leaves: 0.03 }), heart = M.paint("#12150b", { rough: 1 }), open = gap ? 29 : 0;
    // lawn, stone edging, the walk in five-foot slabs
    var L = [[0, 0.10], [-1.2, 0.20], [-4.5, 0.26], [-9, 0.26], [-12.3, 0.20]]; each(4, function (i) { k.face([0, L[i][1], L[i][0]], [60, L[i][1], L[i][0]], [60, L[i + 1][1], L[i + 1][0]], [0, L[i + 1][1], L[i + 1][0]], lawn, { cell: 3.4 }); });
    k.box(0, 60, 0, 0.30, -12.9, -12.3, stone[1], { cell: 3.4, skip: "left right bottom" }); each(12, function (i) { k.face([i * 5, 0.16, -12.9], [i * 5 + 5, 0.16, -12.9], [i * 5 + 5, 0.16, -19], [i * 5, 0.16, -19], slab[(i * 5 + (i >> 2)) % 3], { cell: 3.1 }); }); k.group(function () { each(12, function (i) { k.face([i * 5 - (i ? 0.035 : 0), 0.172, -12.9], [i * 5 + 0.035, 0.172, -12.9], [i * 5 + 0.035, 0.172, -19], [i * 5 - (i ? 0.035 : 0), 0.172, -19], seam, FLAT); }); });
    // the wall down to the river, its coping, and the railing on it
    k.face([60, 0.4, -20.3], [open, 0.4, -20.3], [open, -7.6, -20.3], [60, -7.6, -20.3], face, { cell: 20 }); if (gap) k.face([open, 0.1, -20.3], [0, 0.1, -20.3], [0, -7.6, -20.3], [open, -7.6, -20.3], face, { cell: 20 }); k.face([60, -7.6, -20.3], [0, -7.6, -20.3], [0, -11.5, -20.3], [60, -11.5, -20.3], wet, { cell: 20 });
    each(12, function (i) { var a = i * 5, b = a + 5; if (b <= open) return; a = Math.max(a, open); k.box(a, b, 0.1, 1.05, -20.6, -19, stone[(i * 7 + 1) % 3], { cell: 3.4, skip: a > 0 && a === open ? "bottom right" : "left right bottom" }); }); k.group(function () { each(12, function (i) { if (i * 5 <= open && i) return; k.box(i * 5 - (i ? 0.03 : 0), i * 5 + 0.03, 0.16, 1.062, -20.6, -18.985, seam, { cell: 99, skip: "left right bottom" }); });
      function post(u, w) { quadPost(k, u, -19.8, w, 1.05, w * 0.86, 4.9, iron); k.ball([u, 5.12, -19.8], 0.24, iron, { n: 6 }); k.box(u - w * 1.5, u + w * 1.5, 1.05, 1.22, -19.8 - w * 1.5, -19.8 + w * 1.5, iron, { cell: 99, skip: "bottom" }); } for (i = 0; i < 6; i++) if (i * 10 >= open + (gap ? 2 : 0)) post(i * 10 + (i ? 0 : 0.001), 0.19); if (gap) post(open + 0.35, 0.24);
      [[4.62, 0.17], [4.02, 0.09], [1.42, 0.10]].forEach(function (r) { k.box(open, 60, r[0], r[0] + r[1], -19.8 - r[1] * 0.7, -19.8 + r[1] * 0.7, iron, { cell: 20, skip: "left right" }); }); for (var u = open + (open ? 0.9 : 0.55); u < 59.8; u += 0.55) if (Math.abs(u % 10) > 0.3 || gap && u < 32) bar(k, u, -19.8, 1.5, 4.04, 0.085, iron); });
    // between the walk and the street: one lamp, a bench that looks at the water, and planting
    bellLamp(k, gap ? 44 : 30, 0.2, -11.6, -1); if (gap) { k.light(-30, 11.5, -13.5, "#ffdfae", 1.15, { r: 0.5, down: true }); k.light(90, 11.5, -13.5, "#ffdfae", 1.15, { r: 0.5, down: true }); } else [-30, 90].forEach(function (u) { k.light(u, 11.5, -13.5, "#ffdfae", 1.15, { r: 0.5, down: true }); });
    var dx = gap ? 38 : 0, green = ["#2f3a1f", "#3a4522", "#4a4a24", "#28321b"].map(function (c) { return M.leaf(c, { kind: "dense", vary: 0.5 }); }), russet = ["#57301e", "#643c20", "#462818", "#5b4122"].map(function (c) { return M.leaf(c, { kind: "dense", vary: 0.5 }); }), straw = [M.paint("#a08c5e", { rough: 0.9 }), M.paint("#8d7a50", { rough: 0.9 }), M.paint("#b09b6c", { rough: 0.9 }), M.paint("#77693f", { rough: 0.9 })], fall = ["#66563a", "#574a30", "#786845", "#4a402b", "#6a5535"].map(function (c) { return M.leaf(c, { kind: "dense", sway: 0, vary: 0.65 }); }), turf = M.leaf("#2b3017", { kind: "dense", sway: 0, vary: 0.5 }), swept = M.leaf("#8b8678", { kind: "dense", sway: 0, vary: 0.2 }), ground = track(L);
    if (!other) k.box(8.4 + dx, 18.2 + dx, 0.1, 0.24, -12.4, -9.4, slab[1], { cell: 5, skip: "bottom" }); if (!other) k.at({ at: [0, 0.2, 0] }, function () { k.bench(13 + dx, -10.7, 180, { w: 6, wood: "#5d452c" }); k.group(function () { var c = 17.0 + dx; k.lathe([[0.72, 0.05], [0.84, 0.2], [0.84, 2.7], [0.92, 2.76], [0.92, 2.94], [0.66, 3.0], [0.62, 2.7]], c, -10.9, iron, { n: 10 }); each(9, function (j) { var a = j * 0.7 - 2.8; k.box(c + Math.sin(a) * 0.87 - 0.05, c + Math.sin(a) * 0.87 + 0.05, 0.3, 2.6, -10.9 + Math.cos(a) * 0.87 - 0.05, -10.9 + Math.cos(a) * 0.87 + 0.05, M.paint("#2a2c2e", { rough: 0.4 }), { cell: 99, skip: "top bottom" }); }); }); });
    var P = how === "gap" ? [[[34.2, -9.6, 1.7, 0], [37.4, -8.6, 1.3, 1], [58, -8.8, 1.3, 0]], [[32.0, -10.8, 3.6], [40.2, -10.9, 3.8], [58.0, -10.9, 3.5]]]
      : other ? [[[9.4, -9.6, 1.6, 1], [12.6, -8.6, 1.9, 0], [16.0, -9.8, 1.4, 0], [53.4, -9.8, 1.7, 0], [56.2, -8.9, 1.2, 1]], [[6.6, -10.6, 3.8], [18.4, -10.9, 3.4], [20.2, -10.0, 3.9], [50.6, -10.9, 3.7], [35.0, -10.8, 3.3]]]
      : [[[41.6, -9.2, 1.9, 0], [44.8, -8.0, 1.5, 1], [47.2, -9.8, 1.7, 0], [37.2, -9.9, 1.15, 1], [2.6, -9.6, 1.4, 1]], [[39.4, -10.6, 3.6], [49.6, -10.7, 3.9], [52.0, -9.7, 3.4], [6.2, -10.9, 3.5], [54.4, -10.8, 3.7], [22.6, -11.0, 3.6]]];
    P[0].forEach(function (b) { shrub(k, b[0], b[1], b[2], 0.1, b[3] ? russet : green, heart); }); P[1].forEach(function (g) { tuft(k, g[0], g[1], 0.2, g[2], 60, straw); });
    if (other) {      // a young maple in a ring of mulch, and a panel by the walk that tells about the river
      k.lathe([[2.5, 0.24], [2.2, 0.42], [0.2, 0.52]], 43.5, -7.4, M.paint("#2f2418", { rough: 1 }), { n: 13 }); young(k, 43.5, -7.4, 0.4, 19, { n: 8, leaf: russet.concat(fall.slice(0, 2)), thick: 0.75, size: 1.1 });
      k.at({ at: [24.4, 0.16, -12.1], turn: 180 }, function () { k.group(function () { [-1.1, 1.1].forEach(function (u) { k.box(u - 0.07, u + 0.07, 0, 2.75, -0.07, 0.07, iron, { all: true, cell: 99, skip: "top bottom" }); }); k.extrude([[-0.55, 3.15], [0.65, 2.45], [0.68, 2.52], [-0.52, 3.22]], "u", -1.5, 1.5, iron, { cell: 99 }); quad(k, [-1.4, 3.24, -0.50], [1.4, 3.24, -0.50], [1.4, 2.55, 0.67], [-1.4, 2.55, 0.67], M.paint("#8d9488", { rough: 0.4 }), [0, 1, 0.5], FLAT); }); });
    }
    sparse(k, 5, function () {
      each(3, function (r) { each(11, function (c) { if (k.rnd() > [1, 0.86, 0.5][r]) return; var w = k.between(5.0, 7.4), d = k.between(3.8, 5.2), u = clamp((c + 0.5) * 60 / 11 + k.between(-1.3, 1.3), w / 2 + 0.05, 60 - w / 2 - 0.05); if (gap && u + w / 2 > 1.5 && u - w / 2 < 27.5) return; strew(k, u, [-9.6, -6.4, -3.4][r] + k.between(-0.6, 0.6), w, d, ground, fall[Math.floor(k.rnd() * 5)], turf); }); });
      each(13, function (i) { var w = k.between(2.6, 5.2), u = clamp((i * 0.618034 % 1) * 60, w / 2 + 0.05, 60 - w / 2 - 0.05), d = i % 3 ? k.between(0.5, 1.1) : k.between(1.6, 2.8); if (gap && u - w / 2 < 29) return; strew(k, u, i % 3 ? -18.95 + d / 2 : -13.1 - d / 2 - k.rnd() * 3, w, d, function () { return 0.16; }, fall[(i + 1) % 5], swept); });
    });
    if (other) { k.spot("person", 35.2, -17.9, { turn: 180, pose: "stand", y: 0.16 }); k.spot("person", 37.4, -17.6, { turn: 215, pose: "talk", y: 0.16 }); } else k.spot("person", gap ? 40 : 24, -15.8, { turn: 90, pose: "walk", y: 0.16 }); if (!gap && !other) k.spot("person", 14.2, -10.7, { turn: 180, pose: "sit", y: 0.2 });
  }
  T.model("river-wall", { w: 60, h: 14.2, d: 20.6, cell: 3 }, function (k) { riverWall(k); });
  // the same length planted another way, to go turn about with the first so that a long walk does not repeat
  T.model("river-wall-b", { w: 60, h: 20, d: 20.6, cell: 3 }, function (k) { riverWall(k, "b"); });
  // the same length with the railing left open for its first 29 feet, where a footbridge comes in
  T.model("river-wall-gap", { w: 60, h: 14.2, d: 20.6, cell: 3 }, function (k) { riverWall(k, "gap"); });

  // ---------- the far bank: broken limestone at the water, brush, a grass slope, a lit path, and the slope above it. A hundred feet that repeat
  // A young tree, bare or nearly: h feet tall. leaf: what is left on it, thick: how much
  function young(k, u, o, y, h, q) {
    q = q || {}; var bark = q.bark || M.paint("#4a4239", { rough: 0.9, grime: 0.7 }), fine = M.paint("#40392f", { rough: 0.9 }), tips = [], n = q.n || 7;
    sparse(k, 9, function () {
      var t = limb(k, [u, y - 0.4, o], unit([k.between(-0.06, 0.06), 1, k.between(-0.06, 0.06)]), h * 0.94, 6, 0.14, function () { return 0.4; }); wood(k, t, h * 0.017 + 0.06, 0.05, bark, 5);
      each(n, function (i) { var s = 0.26 + 0.62 * i / (n - 1), a = on(t, s), b = limb(k, a.p, swung(a.d, 0.85 - 0.25 * s + 0.2 * k.rnd(), i * 2.4 + u), h * (0.50 - 0.30 * s) * k.between(0.85, 1.15), 3, 0.3, function () { return 0.6; }); wood(k, b, h * 0.008 * (1.3 - s) + 0.02, 0.03, bark, 3); each(6, function (j) { var e = on(b, 0.2 + j * 0.15), d = swung(e.d, 0.6 + 0.4 * k.rnd(), j * 2.4 + i), L = h * k.between(0.08, 0.15) * (1.25 - 0.1 * j), g = [e.p[0] + d[0] * L, e.p[1] + d[1] * L + L * 0.25, e.p[2] + d[2] * L]; spike(k, e.p, g, 0.05, fine); tips.push([e.p, g]); each(2, function (z) { var f = [mix(e.p[0], g[0], 0.45 + z * 0.25), mix(e.p[1], g[1], 0.45 + z * 0.25), mix(e.p[2], g[2], 0.45 + z * 0.25)], c = swung(d, 0.7, z * 3 + j), v = [f[0] + c[0] * L * 0.6, f[1] + c[1] * L * 0.6 + 0.2, f[2] + c[2] * L * 0.6]; spike(k, f, v, 0.035, fine); tips.push([f, v]); }); }); });
    });
    if (q.leaf) sparse(k, 12, function () { tips.forEach(function (p) { if (k.rnd() > (q.thick || 0.5)) return; each(3, function (z) { var a = p[0], b = p[1], t = 0.15 + z * 0.3 + 0.3 * k.rnd(), c = [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], r = k.between(0.4, 0.75) * (q.size || 1); sprig(k, c, [c[0] + k.between(-0.8, 0.8) * r, c[1] - k.between(0.2, 1.1) * r, c[2] + k.between(-0.8, 0.8) * r], r, unit([k.between(-1, 1), 0.6, k.between(-1, 1)]), q.leaf[Math.floor(k.rnd() * q.leaf.length)]); }); }); });
  }
  // One thin bare twig, a single sliver
  function spike(k, a, b, w, m) { var e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = unit([e[2] + 0.01, 0.3 * k.between(-1, 1), -e[0]]), n = unit([e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]]); k.tri(k.vert([a[0] - s[0] * w, a[1] - s[1] * w, a[2] - s[2] * w], n, m), k.vert([a[0] + s[0] * w, a[1] + s[1] * w, a[2] + s[2] * w], n, m), k.vert(b, n, m)); }

  var SHORE = track([[-227, -12], [-231, -9.6], [-236, -6.6], [-242, -4.2], [-251, -2.0], [-260.5, 0.5], [-271.5, 0.75], [-278, 2.0], [-289, 4.0], [-300, 5.0]]);
  // How high the far bank stands at u, o. Its lumps come round again every hundred feet, so that one length meets the next
  function bankAt(u, o) { var f = u / 100 * 2 * PI, a = o > -261 ? clamp((o + 229) / -8, 0, 1) * clamp((-260.5 - o) / -8, 0, 1) : clamp((o + 272) / -6, 0, 1) * clamp((-300 - o) / -8, 0, 1); return SHORE(o) + a * (0.55 * Math.sin(f + 0.8) * Math.cos(o * 0.21) + 0.42 * Math.sin(2 * f + o * 0.13) + 0.30 * Math.sin(5 * f + 2 + o * 0.3)); }
  function farBank(k, q) {
    // where there are steps the ground is let down out of their way
    function rise(u, o) { return bankAt(u, o) - (q.steps && o > -260.5 ? 1.9 * clamp((u - q.steps[0] + 3) / 3, 0, 1) * clamp((q.steps[1] + 3 - u) / 3, 0, 1) : 0); }
    function clear(u, r) { return !q.steps || u < q.steps[0] - r || u > q.steps[1] + r; }
    k.plot = [-1, 1, -1, 1]; var mud = M.paint("#4d4738", { rough: 0.95, grime: 1 }), rough = M.grass("#575133", { leaves: 0.02 }), mown = M.grass("#474c28", { leaves: 0.05 }), rock = ["#9a948a", "#8a847a", "#a8a295", "#7a756b"].map(function (c) { return M.paint(c, { rough: 0.95, grime: 0.55 }); }), wetRock = M.paint("#47433a", { rough: 0.6, grime: 0.6 }), path = M.paint("#98958a", { rough: 0.95, grime: 0.7 }), iron = M.paint("#17191b", { rough: 0.45, grime: 0.3 }), i;
    // the ground itself: a net of points with the slope's own normals
    var os = [-227, -231, -235, -240, -245, -251, -256, -261.9], os2 = [-270.1, -275, -281, -288, -295, -300.5];
    function net(list, pick, N) { var g = list.map(function (o, r) { var m = pick(o), m2 = pick(o + 0.01), row = [], c; for (c = 0; c <= N; c++) { var u = c / N * 100, y = rise(u, o), du = (rise(u + 1, o) - rise(u - 1, o)) / 2, d = (rise(u, o + 1) - rise(u, o - 1)) / 2; row.push([[u, y, o], unit([-du, 1, -d])]); } return row; }); each(list.length - 1, function (r) { var m = pick((list[r] + list[r + 1]) / 2), A = g[r].map(function (p) { return k.vert(p[0], p[1], m); }), B = g[r + 1].map(function (p) { return k.vert(p[0], p[1], m); }); each(N, function (c) { k.tri(A[c], A[c + 1], B[c + 1]); k.tri(A[c], B[c + 1], B[c]); }); }); }
    net(os, function (o) { return o > -243 ? mud : rough; }, 16); net(os2, function () { return mown; }, 12);
    each(20, function (i) { k.face([i * 5, 0.62, -261.8], [i * 5 + 5, 0.62, -261.8], [i * 5 + 5, 0.72, -270.2], [i * 5, 0.72, -270.2], path, { cell: 6 }); }); k.group(function () { each(10, function (i) { k.face([i * 10 - 0.05, 0.64, -261.8], [i * 10 + 0.05, 0.64, -261.8], [i * 10 + 0.05, 0.74, -270.2], [i * 10 - 0.05, 0.74, -270.2], M.paint("#55534c", { rough: 1 }), FLAT); }); });
    var thick = ["#4d4a26", "#5f4a24", "#3c4222", "#6b5a2c"].map(function (c) { return M.leaf(c, { kind: "small", vary: 0.6 }); }), straw = ["#8f7d50", "#7d6c43", "#a08d5c", "#6a5c3a"].map(function (c) { return M.paint(c, { rough: 0.95 }); }), stems = [M.paint("#5b3a30", { rough: 0.9 }), M.paint("#4d463b", { rough: 0.9 }), M.paint("#6a4a34", { rough: 0.9 })];
    // stone tipped along the water: big pieces low down, smaller above, some of it wet
    sparse(k, 7, function () { each(176, function (i) { var t = Math.pow((i + 0.5) / 176, 0.85), u = (i * 38.1966 + k.between(-2, 2) + 100) % 100, o = mix(-229.8, -243.5, t) + k.between(-1.1, 1.1), r = mix(2.05, 0.8, t) * k.between(0.6, 1.25); if (clear(u, -0.4)) boulder(k, u, rise(u, o) - r * 0.15, o, r, o > -232 ? wetRock : rock[Math.floor(k.rnd() * 4)]); }); });
    // tall bare brush in clumps, dogwood red and willow gray
    sparse(k, 9, function () { each(q.brush.length / 2 | 0, function (i) { var c = q.brush[i * 2], cu = c[0] + 3.5, co = c[1] - k.between(-1.5, 3), y = rise(cu, co), h = k.between(5, 9.5); each(17, function (j) { var a = j * 2.4 + i, r = 0.9 * Math.sqrt((j + 0.5) / 17), L = h * k.between(0.6, 1.05), x = cu + Math.sin(a) * r, z = co + Math.cos(a) * r, e = [x + Math.sin(a) * L * 0.3 * r + k.between(-0.4, 0.4), y + L, z + Math.cos(a) * L * 0.3 * r], m = stems[(i + (j % 4 ? 0 : 1)) % 3]; spike(k, [x, y - 0.2, z], e, 0.065, m); if (j % 2) spike(k, [mix(x, e[0], 0.5), y + L * 0.5, mix(z, e[2], 0.5)], [mix(x, e[0], 0.9) + k.between(-0.9, 0.9), y + L * k.between(0.86, 1.0), mix(z, e[2], 0.9) + k.between(-0.9, 0.9)], 0.045, m); }); }); });
    // brush: low thickets, dry grass, red and gray stems
    q.brush.forEach(function (b, i) { var y = rise(b[0], b[1]); k.leaves({ at: [b[0], y + b[2] * 0.55, b[1]], r: [b[2] * 1.25, b[2] * 0.8, b[2]], n: Math.round(8.5 * b[2] * b[2]), size: 0.85, m: [thick[i % 4], thick[(i + 1) % 4]], shell: 0.35, share: 3.5 }); sparse(k, 8, function () { each(9, function (j) { var a = j * 2.4 + i, L = b[2] * k.between(1.3, 2.1), t = [b[0] + Math.sin(a) * L * 0.42, y + L, b[1] + Math.cos(a) * L * 0.42]; spike(k, [b[0] + Math.sin(a) * 0.5, y - 0.2, b[1] + Math.cos(a) * 0.5], t, 0.06, stems[(i + j) % 3]); }); }); });
    sparse(k, 8, function () { each(q.tufts || 26, function (i) { var u = (i * 61.8 + k.between(-3, 3) + 100) % 100, o = k.between(-243, -259.5); if (clear(u, 1)) tuft(k, u, o, rise(u, o) - 0.1, k.between(1.9, 4.2), 9, straw, 2.5); }); });
    // broad steps of cut limestone going down into the water, laid in long slabs that have settled a little, each its own way
    if (q.steps) (function () {
      var cut = ["#a6a39b", "#9a968c", "#b0aca2", "#8f8b80"].map(function (c) { return M.paint(c, { rough: 0.92, grime: 0.8 }); }), slick = M.paint("#57544a", { rough: 0.6, grime: 0.9 }), w0 = q.steps[0], w1 = q.steps[1], n = 7, j;
      for (j = 0; j < n; j++) { var o1 = -226.5 - j * 3.85, y = -7.9 + j * 1.4, u = w0 - k.between(0, 1.6); while (u < w1 - 1) { var l = k.between(4.2, 8.4), e = Math.min(u + l, w1 + k.between(0, 1.6)), z = o1 + k.between(-0.14, 0.14), t = y + k.between(-0.05, 0.05), m = j ? cut[Math.floor(k.rnd() * 4)] : slick; if (w1 - e < 2) e = w1 + k.between(0, 1.6); k.box(u + 0.03, e - 0.03, y - 1.6, t, z - 4.3, z, m, { cell: 9, skip: "bottom back" }); u = e; } }
      k.box(w0 - 0.6, w1 + 0.6, -1.4, 0.60, -262, -252.6, path, { cell: 9, skip: "bottom back" });
      [w0 - 1.8, w1 + 1.8].forEach(function (u, s) { for (j = 0; j < 8; j++) boulder(k, u + k.between(-1, 1), -8.4 + j * 1.18, -228 - j * 3.4, k.between(1.3, 2.1), rock[(j + s) % 4]); });
      [w0 + 5, w1 - 5].forEach(function (u) { k.at({ at: [0, 0.7, 0] }, function () { k.bench(u, -272.6, 0, { w: 6, wood: "#5d452c" }); }); });
      k.spot("person", w0 + 9, -239.8, { turn: 10, pose: "sit", y: -3.7 }); k.spot("person", w0 + 11.4, -239.8, { turn: -14, pose: "sit", y: -3.7 }); k.spot("person", w1 - 8, -256, { turn: 24, pose: "stand", y: 0.6 });
    })();
    // the path's lamps
    (q.lamps || []).forEach(function (u) { k.group(function () { k.lathe([[0.55, 0.6], [0.55, 1.0], [0.36, 1.5], [0.2, 3.2], [0.16, 10.0], [0.42, 10.3], [0.5, 10.6]], u, -271.8, iron, { n: 6 }); k.lathe([[0.42, 10.6], [0.53, 11.0], [0.51, 11.7], [0.32, 12.1]], u, -271.8, M.light("#ffe2b4", 4.2), { n: 7 }); k.lathe([[0.72, 12.0], [0.5, 12.4], [0.1, 12.7]], u, -271.8, iron, { n: 7 }); }); k.light(u, 11.3, -271.8, "#ffdca8", 1.5, { r: 0.5 }); k.halo(u, 11.3, -271.2, 2.8, "#ffe2b8", 0.26); });
    (q.trees || []).forEach(function (t) { young(k, t[0], t[1], rise(t[0], t[1]), t[2], { leaf: t[3] ? t[3].map(function (c) { return M.leaf(c, { kind: "small", sway: 0.6, vary: 0.4 }); }) : null, thick: t[4], n: t[5] || 7 }); });
  }
  var OAKY = ["#9a7a34", "#8a6a2c", "#a88b40"], RUST = ["#7d4a28", "#6a3d24", "#8f5c30"];
  T.model("far-bank", { w: 100, h: 13, d: 300, cell: 7 }, function (k) { farBank(k, { lamps: [25, 75], brush: [[4, -246, 1.9], [9, -250, 2.6], [17, -247, 2.3], [23, -252, 1.8], [30, -246, 2.4], [38, -251, 2.8], [45, -247, 2.0], [51, -249, 3.0], [59, -246, 1.8], [66, -251, 2.3], [73, -247, 2.9], [80, -252, 2.0], [87, -247, 2.5], [95, -250, 2.2]], trees: [[52, -283, 25, OAKY, 0.42]] }); });
  // two more lengths of the same bank: one with other brush and trees, so that a long shore does not repeat, and a plain one with neither lamps nor trees, to run under a bridge
  T.model("far-bank-b", { w: 100, h: 13, d: 300, cell: 7 }, function (k) { k.rnd(); k.rnd(); farBank(k, { lamps: [25, 75], brush: [[6, -248, 2.8], [14, -246, 1.9], [21, -250, 2.5], [28, -247, 3.1], [37, -246, 2.0], [44, -251, 2.4], [55, -247, 2.6], [63, -250, 3.1], [70, -246, 1.9], [78, -249, 2.3], [84, -246, 2.7], [93, -251, 2.1]], trees: [[12, -290, 31, RUST, 0.5, 9], [86, -278, 19, OAKY, 0.3], [40, -254, 15, null, 0, 6]] }); });
  // and one with steps down to the water, as there are below the Union
  T.model("far-bank-steps", { w: 100, h: 13, d: 300, cell: 7 }, function (k) { k.rnd(); farBank(k, { steps: [31, 69], tufts: 18, lamps: [25, 50, 75], brush: [[5, -248, 2.6], [12, -246, 2.0], [18, -251, 2.8], [25, -248, 2.2], [76, -248, 2.4], [83, -246, 1.9], [89, -251, 2.9], [96, -248, 2.1]], trees: [[14, -284, 27, OAKY, 0.5, 8], [88, -286, 23, RUST, 0.4]] }); });
  T.model("far-bank-under", { w: 100, h: 5, d: 300, cell: 8 }, function (k) { k.rnd(); farBank(k, { tufts: 12, brush: [[8, -247, 2.2], [50, -246, 2.0], [92, -248, 2.3]] }); });
})();
