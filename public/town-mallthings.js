// The things of the walking mall, its patios and the little parks round it, set out where the surveyors saw them: umbrellas over
// their tables, patio rails, planted beds inside limestone blocks, the playground at the library, the court in the mini park, the
// benches and walls of Chauncey Swan Park, the ramp's gate, and the ruined basement on Gilbert Street.
// Each was measured on street photographs. Things that stand about their own middle (umbrellas, tables, the round bed, the medallion)
// have the middle at u = 0, o = 0; everything else has its left end at u = 0 and its front at o = 0 and goes back from there.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of, NONE = [0, 0, 900, 900], TAU = 6.283185307;      // NONE: nothing here throws light on the ground

  // ---------- small helpers
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function long(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function iron(c, r) { return M.paint(c || "#1c1e20", { rough: r || 0.5, grime: 0.3 }); }

  // Whatever fn makes takes one sample of light every ft feet: k.leaves widens the grid for as long as it runs, and is told to keep no leaf of its own.
  function sparse(k, ft, fn) { k.leaves({ at: [0, 0, 0], r: 1, n: 1, share: ft, keep: function () { fn(); return false; } }); }

  // A skin over rows of points. Seen from outside a row runs left to right and the rows go upward. q.uv(i, j), q.flip: seen from the other side
  function skin(k, P, m, q) {
    q = q || {}; var n = P.length, w = P[0].length, ix = [], i, j, a, b;
    for (i = 0; i < n; i++) for (j = 0; j < w; j++) {
      a = sub(P[i][Math.min(w - 1, j + 1)], P[i][Math.max(0, j - 1)]); if (long(a) < 1e-5) a = sub(P[i ? i - 1 : 1][Math.min(w - 1, j + 1)], P[i ? i - 1 : 1][Math.max(0, j - 1)]);
      b = cross(a, sub(P[Math.min(n - 1, i + 1)][j], P[Math.max(0, i - 1)][j])); ix.push(k.vert(P[i][j], q.flip ? mul(b, -1) : b, typeof m === "function" ? m(i, j) : m, q.uv && q.uv(i, j)));
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < w - 1; j++) { a = i * w + j; if (q.flip) { k.tri(ix[a], ix[a + w + 1], ix[a + 1]); k.tri(ix[a], ix[a + w], ix[a + w + 1]); } else { k.tri(ix[a], ix[a + 1], ix[a + w + 1]); k.tri(ix[a], ix[a + w + 1], ix[a + w]); } }
  }

  // The dark a thing stands in: a thin plate on the pavement, black under the middle and paler at its rim. The game throws no shadow of ours on the ground.
  // pts: the outline [[u, o], ...]; e: how wide the pale rim is
  var DIM = ["#403d39", "#2a2826", "#191817"].map(function (c) { return M.paint(c, { rough: 1, grime: 0.2 }); });
  function shade(k, pts, e, y) {
    var n = pts.length, cu = 0, co = 0, area = 0, i, R; e = e || 0.3; y = y || 0.035; pts.forEach(function (p, i) { var q = pts[(i + 1) % n]; cu += p[0] / n; co += p[1] / n; area += p[0] * q[1] - q[0] * p[1]; }); if (area > 0) pts = pts.slice().reverse();      // anticlockwise from above
    function ring(d, m) { return pts.map(function (p) { var a = p[0] - cu, b = p[1] - co, l = Math.sqrt(a * a + b * b) || 1; return k.vert([p[0] + a / l * d, y, p[1] + b / l * d], [0, 1, 0], m); }); }
    R = [ring(e, DIM[0]), ring(0, DIM[1]), ring(-Math.min(1.2, e * 2), DIM[2])]; var c = k.vert([cu, y, co], [0, 1, 0], DIM[2]);
    for (i = 0; i < n; i++) { var j = (i + 1) % n; [0, 1].forEach(function (r) { k.tri(R[r][i], R[r][j], R[r + 1][j]); k.tri(R[r][i], R[r + 1][j], R[r + 1][i]); }); k.tri(R[2][i], R[2][j], c); }
  }
  // the same under a long bent row. pts: n points along the front, left to right, then n along the back, right to left
  function shadeRow(k, pts, n, e, y) {
    y = y || 0.035; var i, j, F = pts.slice(0, n), B = pts.slice(n).reverse(), R = [], ix; for (i = 0; i < n; i++) { var a = F[i], b = B[i], d = [a[0] - b[0], a[1] - b[1]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1]) || 1; d = [d[0] / l * e, d[1] / l * e]; R.push([[a[0] + d[0], a[1] + d[1]], a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [b[0] - d[0], b[1] - d[1]]]); }
    ix = R.map(function (r) { return r.map(function (p, j) { return k.vert([p[0], y, p[1]], [0, 1, 0], DIM[[0, 1, 2, 1, 0][j]]); }); }); for (i = 0; i < n - 1; i++) for (j = 0; j < 4; j++) { k.tri(ix[i][j], ix[i + 1][j], ix[i + 1][j + 1]); k.tri(ix[i][j], ix[i + 1][j + 1], ix[i][j + 1]); }
  }
  function oval(u, o, ru, ro, n) { var p = [], i; for (i = 0; i < (n || 10); i++) { var a = i / (n || 10) * TAU; p.push([u + Math.sin(a) * ru, o + Math.cos(a) * (ro || ru)]); } return p; }
  function rect(u0, u1, o0, o1, c) { c = c || 0.5; return [[u0 + c, o1], [u1 - c, o1], [u1, o1 - c], [u1, o0 + c], [u1 - c, o0], [u0 + c, o0], [u0, o0 + c], [u0, o1 - c]]; }      // with its corners cut

  function box4(u0, u1, o0, o1) { return [[u0, o1], [u1, o1], [u1, o0], [u0, o0]]; }

  // ---------- patio furniture. Each chair stands on u = 0, o = 0 and faces the viewer
  // black steel with a mesh seat and a round-topped mesh back, as at the noodle shop and the diner on Dubuque Street
  function chairMesh(k, m, net) {
    [[-0.68, 0.62], [0.68, 0.62], [-0.62, -0.66], [0.62, -0.66]].forEach(function (p) { k.rod([p[0], 0, p[1]], [p[0] * 0.96, 1.42, p[1] * 0.92], 0.042, m, { n: 3 }); });
    k.box(-0.74, 0.74, 1.40, 1.47, -0.66, 0.70, net, { all: true });
    skin(k, [1.52, 2.15, 2.62, 2.80].map(function (y, i) { var w = [0.66, 0.70, 0.60, 0.36][i]; return [1, 0.4, -0.4, -1].map(function (s) { return [-s * w, y - (i === 3 ? 0.05 * s * s : 0), -0.68 - (y - 1.5) * 0.20 + 0.10 * s * s]; }); }), net);
    k.tube([[-0.68, 1.46, -0.58], [-0.72, 2.15, -0.72], [-0.61, 2.64, -0.82], [-0.34, 2.82, -0.90], [0.34, 2.82, -0.90], [0.61, 2.64, -0.82], [0.72, 2.15, -0.72], [0.68, 1.46, -0.58]], 0.045, m, { n: 3, caps: false });
    [-1, 1].forEach(function (s) { k.tube([[s * 0.71, 2.05, -0.70], [s * 0.78, 2.12, 0.30], [s * 0.72, 1.45, 0.60]], 0.04, m, { n: 3, caps: false }); });
  }
  // pressed steel: a dished square seat, legs that spread, a hoop with one broad slat up the middle
  function chairSteel(k, m, m2) {
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (s) { k.rod([s[0] * 0.74, 0, s[1] * 0.72], [s[0] * 0.50, 1.44, s[1] * 0.50], 0.055, m, { n: 4, r2: 0.115 }); });
    k.loft([[1.36, 0.56], [1.47, 0.62], [1.51, 0.60]].map(function (r) { return [[-1, 0.7], [-0.7, 1], [0.7, 1], [1, 0.7], [1, -0.7], [0.7, -1], [-0.7, -1], [-1, -0.7]].map(function (p) { return [p[0] * r[1], r[0], p[1] * r[1]]; }); }), m2 || m, { caps: true });
    k.tube([[-0.52, 1.46, -0.48], [-0.62, 2.12, -0.62], [-0.50, 2.66, -0.74], [-0.18, 2.80, -0.78], [0.18, 2.80, -0.78], [0.50, 2.66, -0.74], [0.62, 2.12, -0.62], [0.52, 1.46, -0.48]], 0.055, m, { n: 3, caps: false });
    k.face([-0.20, 1.48, -0.52], [0.20, 1.48, -0.52], [0.24, 2.80, -0.76], [-0.24, 2.80, -0.76], m2 || m);
  }
  // tan slats on a black frame, with or without arms
  function chairSlat(k, m, wood, arms) {
    [[-0.72, 0.66], [0.72, 0.66], [-0.72, -0.72], [0.72, -0.72]].forEach(function (p) { k.rod([p[0], 0, p[1]], [p[0], p[1] > 0 ? (arms ? 2.08 : 1.42) : 2.72, p[1] > 0 ? 0.60 : -0.92], 0.05, m, { n: 4 }); });
    k.box(-0.74, 0.74, 1.40, 1.50, -0.70, 0.70, wood, { all: true });
    k.at({ at: [0, 1.72, -0.79], lean: -10 }, function () { k.box(-0.72, 0.72, 0, 1.04, -0.05, 0.05, wood, { all: true }); });
    if (arms) [-1, 1].forEach(function (s) { k.box(s * 0.72 - 0.09, s * 0.72 + 0.09, 2.06, 2.14, -0.80, 0.68, m, { all: true }); });
  }
  // chairs round a table: [[u, o, turn], ...]
  function seats(k, list, fn) { list.forEach(function (s, i) { k.at({ at: [s[0], 0, s[1]], turn: s[2] }, function () { fn(i); }); }); }

  // An open umbrella on its pole at u = 0, o = 0. q: {n: ribs, r: middle to the end of a rib, rim: how high its edge hangs, rise, cloth: [one, other], pole, wood: a thick wooden pole and ribs,
  // turn, sag, hem: how far the edge hangs down, waves: scallops to a panel, cap: how far the little second roof reaches, top: the knob}
  function parasol(k, q) {
    var n = q.n, i, turn = (q.turn || 0) * Math.PI / 180, top = q.rim + q.rise, pr = q.wood ? 0.085 : 0.07, SEAM = 1.584, C = q.cloth;
    function at(i, s, t) {                                   // s across a panel, t from the rim up to the top; the cloth is drawn in between the ribs and hangs a little there
      var a = turn + i / n * TAU, b = turn + (i + 1) / n * TAU, w = 4 * s * (1 - s), r = q.r * (1 - t), u = lerp(Math.sin(a), Math.sin(b), s) * r, o = lerp(Math.cos(a), Math.cos(b), s) * r, in2 = 1 - (q.draw === undefined ? 0.035 : q.draw) * w;
      return [u * in2, q.rim + q.rise * (t + 0.16 * t * (1 - t)) - (q.sag || 0.10) * w * (1 - t) * (0.35 + 0.65 * (1 - t)), o * in2];
    }
    for (i = 0; i < n; i++) (function (i) {
      var S = [0, 0.25, 0.5, 0.75, 1], H = [0, 0.33, 0.66, 0.90], c = C[i % C.length], far = q.r * 1.0, uv = function (y, x) { return [SEAM + 3.3 * S[x], H[y] * far]; };
      k.group(function () {
        skin(k, H.map(function (t) { return S.map(function (s) { return at(i, s, t); }); }), c, { uv: uv });
        skin(k, H.map(function (t) { return S.map(function (s) { return add(at(i, s, t), [0, -0.05, 0]); }); }), c, { uv: uv, flip: true });
        if (q.hem) {                                         // what hangs below the edge, cut in waves if there are any
          var L = [], W = q.waves || 0, m = W ? W * 4 : 4, x; for (x = 0; x <= m; x++) L.push(x / m);
          skin(k, [1, 0].map(function (d) { return L.map(function (s) { var p = at(i, s, 0), l = q.hem * (W ? 0.62 + 0.38 * Math.sin(Math.PI * (s * W % 1 || 0)) : 1); return [p[0] * (1 + 0.006 * d), p[1] - l * d, p[2] * (1 + 0.006 * d)]; }); }), c, { uv: function (y, x) { return [SEAM + 3.3 * L[x], y * 0.3]; } });
        }
        if (q.cap) {                                         // the vent on top: a slot of dark, and its own little roof
          var f = q.cap / q.r, ty = 1 - f, rr = function (s, e, y) { var a = turn + i / n * TAU, b = turn + (i + 1) / n * TAU; return [lerp(Math.sin(a), Math.sin(b), s) * e, y, lerp(Math.cos(a), Math.cos(b), s) * e]; }, yb = q.rim + q.rise * (ty + 0.16 * ty * f), lift = q.lift || 0.16, d2 = q.capHem || 0.10;
          k.face(rr(0, q.cap * 0.86, yb + 0.02), rr(1, q.cap * 0.86, yb + 0.02), rr(1, q.cap * 0.86, yb + lift + 0.06), rr(0, q.cap * 0.86, yb + lift + 0.06), M.cloth("#191614", { through: 0 }));
          skin(k, [0, 0.5, 0.93].map(function (t) { return [0, 0.5, 1].map(function (s) { return add(rr(s, q.cap * (1 - t) * (1 - 0.02 * (s === 0.5 ? 1 : 0)), yb + lift), [0, (q.rise * f * 1.05 + 0.06) * t, 0]); }); }), c, { uv: function (y, x) { return [SEAM + 1.65 * x, y]; } });
          var L2 = [0, 0.25, 0.5, 0.75, 1]; skin(k, [1, 0].map(function (d) { return L2.map(function (s, x) { return add(rr(s, q.cap, yb + lift), [0, -d2 * d * (x % 2 ? 1 : 0.55), 0]); }); }), c, { uv: function (y, x) { return [SEAM + 3.3 * L2[x], y * 0.2]; } });
        }
      });
    })(i);
    k.group(function () {
      k.rod([0, 0, 0], [0, top + 0.02, 0], pr, q.pole, { n: 8, long: 4 }); if (q.top) k.ball([0, top + (q.cap ? 0.36 : 0.12), 0], 0.10, q.top, { n: 6 });
      var hub = q.rim + q.rise * 0.28; k.lathe([[0.16, hub - 0.12], [0.16, hub + 0.10]], 0, 0, q.pole, { n: 6 });
      for (i = 0; i < n; i++) { var a = add(at(i, 0, 0.04), [0, -0.09, 0]), b = add(at(i, 0, 0.93), [0, -0.09, 0]), c = add(at(i, 0, 0.45), [0, -0.09, 0]); k.rod(a, b, q.wood ? 0.05 : 0.028, q.pole, { n: 3 }); k.rod([0, hub, 0], c, q.wood ? 0.04 : 0.022, q.pole, { n: 3 }); }
    });
  }

  // ---------- umbrellas
  // The square red ones before the noodle shop and the diner on Dubuque Street: black pole, black mesh table
  T.model("umbrella-red", { w: 1, h: 9.5, d: 1 }, function (k) {
    k.plot = NONE; var blk = iron("#1b1c1e", 0.55), net = M.paint("#232527", { rough: 0.7, grime: 0.3 }), red = M.cloth("#9d323a", { through: 0.30 });
    parasol(k, { n: 4, r: 6.0, rim: 7.05, rise: 1.95, cloth: [red], pole: blk, turn: 45, sag: 0.16, draw: 0.012, hem: 0.12, cap: 1.45, lift: 0.14, capHem: 0.12, top: M.paint("#c9c4b8") });
    k.group(function () {
      k.box(-2.05, 2.05, 2.34, 2.44, -1.32, 1.32, net, { all: true }); [[-1.75, 1.05], [1.75, 1.05], [-1.75, -1.05], [1.75, -1.05]].forEach(function (p) { k.rod([p[0], 0, p[1]], [p[0], 2.36, p[1]], 0.06, blk, { n: 4 }); });
      k.lathe([[0.95, 0.03], [0.92, 0.16], [0.14, 0.24], [0.12, 0.9]], 0, 0, blk, { n: 10 });
      seats(k, [[-1.02, 1.95, 180], [1.08, 1.88, 174], [-1.06, -1.92, 4], [1.0, -1.98, -3]], function () { chairMesh(k, blk, net); });
      shade(k, rect(-2.3, 2.3, -2.6, 2.6, 0.9), 0.5);
    });
  });
  // Octagons of slate gray cloth, very flat, over the tables of the cafes on the mall and on Washington Street
  T.model("umbrella-gray", { w: 1, h: 9.3, d: 1 }, function (k) {
    k.plot = NONE; var blk = iron("#1a1b1d", 0.55), top = M.paint("#8d8e8a", { rough: 0.6, grime: 0.5 }), gray = M.cloth("#484d54", { through: 0.22 });
    parasol(k, { n: 8, r: 4.25, rim: 7.25, rise: 1.42, cloth: [gray], pole: blk, turn: 22.5, sag: 0.09, draw: 0.03, hem: 0.10, cap: 1.25, lift: 0.17, capHem: 0.10, top: blk });
    k.group(function () {
      k.box(-1.3, 1.3, 2.34, 2.44, -1.3, 1.3, top, { all: true }); k.lathe([[0.95, 0.03], [0.92, 0.14], [0.14, 0.22], [0.11, 2.34]], 0, 0, blk, { n: 10 });
      seats(k, [[-0.1, 1.98, 183], [1.95, 0.1, -88], [0.08, -1.98, 2], [-1.98, -0.05, 94]], function () { chairMesh(k, blk, M.paint("#1f2123", { rough: 0.7, grime: 0.3 })); });
      shade(k, oval(0, 0, 2.5, 2.5, 12), 0.5);
    });
  });
  // The hotel's, orange and white by turns with a scalloped edge and a second small roof, on a pale wooden pole over a long orange picnic table
  T.model("umbrella-orange", { w: 1, h: 9.8, d: 1 }, function (k) {
    k.plot = NONE; var blk = iron("#1c1c1e", 0.6), pole = M.boards("#a98a68", { up: true, h: 0.6, wear: 0.3 }), wood = M.boards("#bb7a37", { h: 0.42, wear: 0.35 }), or = M.cloth("#c28631", { through: 0.5 }), wh = M.cloth("#bdb8ab", { through: 0.45 });
    parasol(k, { n: 8, r: 4.35, rim: 7.55, rise: 1.75, cloth: [or, wh], pole: pole, wood: true, turn: 0, sag: 0.05, draw: 0.02, hem: 0.46, waves: 5, cap: 1.85, lift: 0.13, capHem: 0.22, top: pole });
    k.group(function () {
      k.box(-3.1, 3.1, 2.38, 2.52, -1.2, 1.2, wood, { all: true });
      [-1, 1].forEach(function (s) { k.box(-3.1, 3.1, 1.40, 1.52, s * 2.0 - 0.45, s * 2.0 + 0.45, wood, { all: true }); });
      [-2.3, 2.3].forEach(function (u) {
        [-1, 1].forEach(function (s) { k.extrude([[s * 1.18, 0], [s * 1.38, 0], [s * 0.72, 2.38], [s * 0.52, 2.38]], "u", u - 0.09, u + 0.09, blk); k.extrude([[s * 2.22, 0], [s * 2.38, 0], [s * 2.18, 1.42], [s * 2.02, 1.42]], "u", u - 0.09, u + 0.09, blk); });
        k.box(u - 0.09, u + 0.09, 0.42, 0.58, -2.24, 2.24, blk, { all: true });
      });
      k.lathe([[0.9, 0.03], [0.87, 0.18], [0.13, 0.26], [0.13, 0.9]], 0, 0, blk, { n: 10 }); shade(k, rect(-3.1, 3.1, -2.4, 2.4, 0.5), 0.45);
    });
  });

  // ---------- tables
  // The delicatessen's on Washington Street: bright red steel, four chairs of a duller, older red pushed in at the long sides
  T.model("table-red", { w: 1, h: 2.9, d: 1 }, function (k) {
    k.plot = NONE; var red = M.paint("#b5302f", { rough: 0.55, grime: 0.3 }), old = M.paint("#a03b3e", { rough: 0.6, grime: 0.55 }), dark = M.paint("#7c2f31", { rough: 0.6, grime: 0.5 });
    k.group(function () {
      k.box(-2.15, 2.15, 2.33, 2.46, -1.3, 1.3, red, { all: true }); k.lathe([[0.10, 2.465], [0, 2.466]], 0, 0, M.paint("#2a1716"), { n: 6 });
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (s) { k.rod([s[0] * 1.98, 0, s[1] * 1.12], [s[0] * 1.72, 2.34, s[1] * 0.86], 0.06, red, { n: 4, r2: 0.13 }); });
      seats(k, [[-0.92, 1.72, 181], [0.96, 1.66, 176], [-0.98, -1.70, 3], [0.90, -1.76, -4]], function (i) { chairSteel(k, i % 2 ? old : dark, old); }); shade(k, rect(-2.1, 2.1, -2.3, 2.3, 0.8), 0.4);
    });
  });
  // The chop house's next to it: light tan slats on black frames
  T.model("table-wood", { w: 1, h: 2.8, d: 1 }, function (k) {
    k.plot = NONE; var blk = iron("#1e1f20", 0.55), tan = M.boards("#ad9068", { h: 0.30, wear: 0.4 }), tan2 = M.boards("#9f835d", { h: 0.24, wear: 0.45 });
    k.group(function () {
      k.box(-1.86, 1.86, 2.31, 2.40, -1.36, 1.36, blk, { all: true }); k.box(-1.80, 1.80, 2.40, 2.46, -1.30, 1.30, tan, { all: true, skip: "bottom" });
      [-1, 1].forEach(function (s) { [-1, 1].forEach(function (z) { k.rod([s * 1.55, 0, z * 1.05], [s * 1.55, 2.32, z * 1.05], 0.06, blk, { n: 4 }); k.rod([s * 1.55, 0.72, z * 1.05], [s * 0.55, 2.32, z * 1.05], 0.045, blk, { n: 3 }); }); k.rod([s * 1.55, 0.72, -1.05], [s * 1.55, 0.72, 1.05], 0.045, blk, { n: 3 }); });
      seats(k, [[-0.94, 1.86, 178], [0.98, 1.94, 184], [-0.96, -1.90, -3], [0.95, -1.84, 2]], function (i) { chairSlat(k, blk, i % 2 ? tan : tan2, i !== 1); }); shade(k, rect(-2.0, 2.0, -2.5, 2.5, 0.7), 0.4);
    });
  });

  // ---------- Ten feet of the black rail round the patios: square posts on small plates, one bar at hand height and one near the ground, nothing between them.
  // The posts at the two ends are halves, so the next piece makes them whole
  T.model("patio-rail", { w: 10, h: 3.2, d: 0.42 }, function (k) {
    k.plot = NONE; var m = iron("#1b1c1e", 0.5), o = -0.21;
    k.group(function () {
      [[0, 0.075, "left"], [4.925, 5.075, ""], [9.925, 10, "right"]].forEach(function (p) { k.box(p[0], p[1], 0, 3.14, o - 0.075, o + 0.075, m, { all: true, skip: p[2] + " bottom top" }); k.box(p[0] - (p[2] === "left" ? 0 : 0.14), p[1] + (p[2] === "right" ? 0 : 0.14), 0, 0.045, o - 0.21, o + 0.21, m, { all: true, skip: p[2] + " bottom" }); });
      k.box(0, 10, 3.10, 3.20, o - 0.085, o + 0.085, m, { all: true, skip: "left right", cell: 5 }); k.box(0, 10, 0.66, 0.76, o - 0.05, o + 0.05, m, { all: true, skip: "left right", cell: 5 });
    });
  });

  // ---------- pale limestone. The mall's beds stand inside single blocks four to six feet long: split and rough at the sides, sawn flat on top
  var SIDE = M.stone("#978b72", { h: 3.2, long: 6, relief: 0.42 }), SAWN = M.stone("#989080", { h: 3.2, long: 6, relief: 0.2 });
  // P: the block's four corners on the ground, [u, o], front left first, then front right, back right, back left
  function block(k, P, h, q) {
    q = q || {}; var n = 1 + Math.floor(k.rnd() * 60), y = q.y || 0, side = q.side || SIDE, top = q.top || SAWN, jig = q.jig === undefined ? 0.035 : q.jig, c = q.edge === undefined ? 0.05 : q.edge, i, A, B, C, x = 0, cu = 0, co = 0;
    P = P.map(function (p) { return [p[0] + k.between(-jig, jig), p[1] + k.between(-jig, jig)]; }); P.forEach(function (p) { cu += p[0] / 4; co += p[1] / 4; });
    function uv(a, b, r) { return [19.2 * (n + 0.4) + a, 3.2 * r + b]; }      // a patch of the stone with no joint in it, and its own tone
    A = P.map(function (p) { return [p[0], y, p[1]]; }); B = P.map(function (p) { return [p[0], y + h - c + k.between(-0.02, 0.02), p[1]]; }); C = P.map(function (p) { var a = p[0] - cu, b = p[1] - co, l = Math.sqrt(a * a + b * b); return [p[0] - a / l * c * 1.4, y + h + k.between(-0.012, 0.012), p[1] - b / l * c * 1.4]; });
    for (i = 0; i < 4; i++) {
      if (q.skip && q.skip.indexOf(i) >= 0) continue; var j = (i + 1) % 4, L = long(sub(A[j], A[i]));
      k.face(A[i], A[j], B[j], B[i], side, { cell: q.cell || 7, uv: [uv(x - 3, 0, 0), uv(x - 3 + L, 0, 0), uv(x - 3 + L, h, 0), uv(x - 3, h, 0)] }); k.face(B[i], B[j], C[j], C[i], top, { cell: 9, uv: [uv(x, 1.2, 1), uv(x + L, 1.2, 1), uv(x + L, 1.3, 1), uv(x, 1.3, 1)] }); x += 1.7;
    }
    k.face(C[0], C[1], C[2], C[3], top, { cell: 9, uv: [uv(0, 0.8, 2), uv(long(sub(C[1], C[0])), 0.8, 2), uv(long(sub(C[1], C[0])), 0.8 + long(sub(C[2], C[1])), 2), uv(0, 0.8 + long(sub(C[2], C[1])), 2)] });
  }

  // ---------- what grows in the beds, as it looks in November and later. y: the soil it stands on
  function dead(c) { return M.paint(c, { rough: 0.9, grime: 0.2 }); }
  function pine(c, v) { return M.leaf(c, { kind: "needle", sway: 0.15, vary: v || 0.35 }); }
  var STRAW = ["#92805b", "#7f6c4b", "#6b5a40", "#544533"].map(dead), PLUME = ["#a08d6a", "#897555"].map(function (c) { return pine(c, 0.25); }), STEM = ["#5a4034", "#4a352c", "#6a4a3a"].map(dead), HEAD = ["#3d3027", "#4c3b2c"].map(dead), GREEN = ["#566240", "#475535", "#39462b", "#2b3621"].map(function (c) { return M.leaf(c, { kind: "dense", sway: 0.1, vary: 0.35 }); }), SHOOT = ["#4e5b36", "#3f4c2d"].map(dead), CORE = dead("#3a4429");
  var SOIL = M.grass("#574433", { leaves: 0.26 }), LEAVES = ["#7b6040", "#6b4a34", "#8a6a3c"].map(function (c) { return M.leaf(c, { kind: "broad", sway: 0, vary: 0.7 }); });
  // a stalk that bends over: three triangles
  function blade(k, a, b, c, w, m, up) { var s = [b[2] - a[2], 0, a[0] - b[0]], l = long(s) || 1, n = up || [0, 1, 0.3]; if (l < 1e-4) { s = [1, 0, 0]; l = 1; } s = k.rnd() < 0.5 ? [w, 0, 0] : mul(s, w / l); var i = [k.vert(sub(a, s), n, m), k.vert(add(a, s), n, m), k.vert(add(b, mul(s, 0.7)), n, m), k.vert(sub(b, mul(s, 0.7)), n, m), k.vert(c, n, m)]; k.tri(i[0], i[1], i[2]); k.tri(i[0], i[2], i[3]); k.tri(i[3], i[2], i[4]); }
  // a clump of ornamental grass gone to straw: h high, r across at the top; plumes: how many stalks with a feathery head
  function clump(k, u, o, y, h, r, n, plumes) {
    sparse(k, 1.6, function () {
      var i, a, e, l, du, dO, low2 = plumes ? 0.62 : 1; for (i = 0; i < n; i++) { a = (i + k.rnd()) / n * TAU * 3; e = k.between(0.15, 1) * r; l = h * low2 * k.between(0.62, 1); du = Math.sin(a); dO = Math.cos(a); blade(k, [u + du * r * 0.20, y, o + dO * r * 0.20], [u + du * e * 0.60, y + l * 0.72, o + dO * e * 0.60], [u + du * e * 1.15, y + l * (e > r * 0.6 ? 0.66 : 1), o + dO * e * 1.15], 0.036 + 0.018 * k.rnd(), STRAW[Math.floor(k.rnd() * 4) % 4], [du * 0.5, 0.8, dO * 0.5]); }
      for (i = 0; i < (plumes || 0); i++) {
        a = (i + 0.8 * k.rnd()) / plumes * TAU * 2; e = r * k.between(0.05, 0.42); du = Math.sin(a); dO = Math.cos(a); l = h * k.between(0.86, 1.06); var f = 0.66, b = [u + du * e * 0.8, y + l * f, o + dO * e * 0.8], t = [u + du * e * 1.25, y + l, o + dO * e * 1.25], w = 0.052 + 0.02 * k.rnd(), g = k.rnd() * TAU, s = [Math.cos(g) * w, 0, Math.sin(g) * w], m = PLUME[i % 2], n2 = [du * 0.6, 0.6, dO * 0.6], st = STRAW[1 + i % 2], q = [k.vert([u + du * r * 0.12 - 0.018, y, o + dO * r * 0.12], n2, st), k.vert([u + du * r * 0.12 + 0.018, y, o + dO * r * 0.12], n2, st), k.vert(add(b, [0, 0.1, 0]), n2, st)], v = [k.vert(sub(b, mul(s, 0.6)), n2, m, [0.36, 0.02]), k.vert(add(b, mul(s, 0.6)), n2, m, [0.64, 0.02]), k.vert(add(mix(b, t, 0.45), s), n2, m, [0.68, 0.5]), k.vert(sub(mix(b, t, 0.45), s), n2, m, [0.32, 0.5]), k.vert(t, n2, m, [0.5, 0.95])];
        k.tri(q[0], q[1], q[2]); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); k.tri(v[3], v[2], v[4]);
      }
    });
  }
  // a card of leaves lying on a surface that faces n, turned any way, z long
  function card(k, p, n, z, m) {
    var q = [n[0] + k.between(-0.45, 0.45), n[1] + k.between(-0.45, 0.45), n[2] + k.between(-0.45, 0.45)], r = [k.rnd() - 0.5, k.rnd() - 0.5, k.rnd() - 0.5], g = cross(q, r), l = long(g) || 1, f, i; g = mul(g, z / l); f = cross(q, g); f = mul(f, z * 0.6 / (long(f) || 1));
    i = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return k.vert(add(p, add(mul(g, c[0]), mul(f, c[1]))), n, m, [(c[0] + 1) / 2, (c[1] + 1) / 2]); }); k.tri(i[0], i[1], i[2]); k.tri(i[0], i[2], i[3]);
  }
  // a single straight blade: one triangle
  function spike(k, a, b, w, m, n) { var s = [b[2] - a[2], 0, a[0] - b[0]], l = long(s); s = l < 0.02 ? [w, 0, 0] : mul(s, w / l); k.tri(k.vert(sub(a, s), n, m), k.vert(add(a, s), n, m), k.vert(b, n, m)); }
  // the low kind of grass that falls over into a mop: a tuft of blades standing every way, the outermost hanging
  function mop(k, u, o, y, r, h) {
    var i, n = Math.round(30 + 14 * r), g0 = k.rnd() * TAU; k.group(function () { k.lathe([[r * 0.50, y], [r * 0.36, y + h * 0.26], [0, y + h * 0.42]], u, o, STRAW[2], { n: 6 }); });
    sparse(k, 1.6, function () { for (i = 0; i < n; i++) {
      var g = g0 + i * 2.39996, t = Math.sqrt((i + 0.5) / n), c = Math.sin(g), z = Math.cos(g), l = h * k.between(0.78, 1.15), v = lerp(1.45, 0.42, t) + k.between(-0.12, 0.12), m = STRAW[Math.floor(k.rnd() * 3.6)], n2 = [c * 0.5, 0.8, z * 0.5], a = [u + c * r * 0.26 * t, y + h * 0.05, o + z * r * 0.26 * t], e = r * 1.0 * Math.cos(v), b = [u + c * e, y + l * Math.sin(v), o + z * e];
      if (i % 3 || t < 0.55) spike(k, a, b, 0.045, m, n2); else blade(k, a, [lerp(a[0], b[0], 0.62), b[1] * 0.92 + y * 0.08, lerp(a[2], b[2], 0.62)], [u + c * e * 1.25, y + l * 0.16, o + z * e * 1.25], 0.032, m, n2);
    } });
  }
  // a shrub with its leaves off: reddish stems that fork once or twice
  function bare(k, u, o, y, h, r, n) {
    sparse(k, 1.8, function () {
      for (var i = 0; i < n; i++) { var a = (i + 0.8 * k.rnd()) / n * TAU, e = r * k.between(0.35, 1), l = h * k.between(0.65, 1), m = STEM[i % 3], b = [u + Math.sin(a) * e * 0.45, y + l * 0.5, o + Math.cos(a) * e * 0.45], c = [u + Math.sin(a) * e, y + l, o + Math.cos(a) * e]; blade(k, [u + Math.sin(a) * 0.12, y, o + Math.cos(a) * 0.12], b, c, 0.030, m, [Math.sin(a), 0.6, Math.cos(a)]);
        for (var j = 0; j < 2; j++) { var g = a + (j ? 0.9 : -0.8), f = mix(b, c, 0.25 + 0.35 * j), s = 0.020, t = [f[0] + Math.sin(g) * e * 0.42, f[1] + l * 0.30, f[2] + Math.cos(g) * e * 0.42], v = [k.vert([f[0] - s, f[1], f[2]], [0, 0.7, 0.7], m), k.vert([f[0] + s, f[1], f[2] + s], [0, 0.7, 0.7], m), k.vert(t, [0, 0.7, 0.7], m)]; k.tri(v[0], v[1], v[2]); } }
    });
  }
  // coneflowers and the like, dead on their stalks, each with its dark button of seeds
  function buttons(k, u, o, y, h, ru, ro, n) {
    sparse(k, 1.5, function () {
      for (var i = 0; i < n; i++) { var a = k.rnd() * TAU, e = Math.sqrt(k.rnd()), x = u + Math.sin(a) * e * ru, z = o + Math.cos(a) * e * ro, l = h * k.between(0.7, 1.05), dx = k.between(-0.2, 0.2), dz = k.between(-0.2, 0.2), t = [x + dx, y + l, z + dz], m = STEM[i % 2], q = HEAD[i % 2], w = 0.022, b = 0.085, v = [k.vert([x - w, y, z], [0, 0.5, 0.8], m), k.vert([x + w, y, z], [0, 0.5, 0.8], m), k.vert(t, [0, 0.5, 0.8], m)], j, c = [k.vert([t[0], t[1] - 0.05, t[2]], [0, -1, 0], q), k.vert([t[0], t[1] + 0.13, t[2]], [0, 1, 0], q)], ring = []; k.tri(v[0], v[1], v[2]);
        for (j = 0; j < 4; j++) { var g = j / 4 * TAU + a; ring.push(k.vert([t[0] + Math.sin(g) * b, t[1] + 0.02, t[2] + Math.cos(g) * b], [Math.sin(g), 0.3, Math.cos(g)], q)); } for (j = 0; j < 4; j++) { k.tri(ring[j], ring[(j + 1) % 4], c[1]); k.tri(ring[(j + 1) % 4], ring[j], c[0]); }
        if (i % 3 === 0) { var f = [x + dx * 0.4, y + l * 0.4, z + dz * 0.4], g2 = k.rnd() * TAU, p2 = [f[0] + Math.sin(g2) * 0.3, f[1] - 0.1, f[2] + Math.cos(g2) * 0.3]; v = [k.vert(f, [0, 1, 0.3], m), k.vert([f[0] + 0.05, f[1] + 0.12, f[2]], [0, 1, 0.3], m), k.vert(p2, [0, 1, 0.3], m)]; k.tri(v[0], v[1], v[2]); } }
    });
  }
  // a juniper kept low: a dark heart, a thick coat of sprays, and shoots that reach out past it. r: [along, deep], n: how many sprays
  function low(k, u, o, y, r, h, n) {
    k.at({ at: [u, y - 0.05, o], scale: [r[0], 1, r[1]] }, function () { k.group(function () { k.lathe([[0.84, 0], [0.76, h * 0.40], [0.42, h * 0.70], [0, h * 0.80]], 0, 0, CORE, { n: 8 }); }); });
    sparse(k, 1.6, function () {
      var i, g, c, z, v, q; for (i = 0; i < n; i++) { v = Math.asin(Math.pow((i + 0.5) / n, 0.8)); g = i * 2.39996; c = Math.sin(g) * Math.cos(v); z = Math.cos(g) * Math.cos(v); q = 0.88 + 0.20 * k.rnd(); card(k, [u + c * r[0] * q, y + 0.06 + Math.sin(v) * h * q, o + z * r[1] * q], [c, Math.sin(v) + 0.25, z], k.between(0.24, 0.38), GREEN[Math.min(3, Math.floor(k.rnd() * 2.6 + (1 - Math.sin(v)) * 1.3))]); }
      for (i = 0; i < n / 6; i++) { g = i * 2.39996 + 1; c = Math.sin(g); z = Math.cos(g); q = k.between(0.55, 0.8); v = k.between(0.45, 0.95) * h; blade(k, [u + c * r[0] * q, y + v * 0.8, o + z * r[1] * q], [u + c * r[0] * (q + 0.26), y + v, o + z * r[1] * (q + 0.26)], [u + c * r[0] * (q + 0.50), y + v * 1.02 + 0.08, o + z * r[1] * (q + 0.50)], 0.055, SHOOT[i % 2], [c * 0.4, 0.9, z * 0.4]); }
    });
  }
  // leaves blown in under everything: flat scraps with a dozen leaves on each
  function litter(k, list, y) { sparse(k, 3, function () { list.forEach(function (p) { var a = k.rnd() * TAU, s = p[2] || 0.7, c = Math.cos(a) * s, d = Math.sin(a) * s, h = p[3] === undefined ? y : p[3], m = LEAVES[Math.floor(k.rnd() * 3)], v = [[-c + d, -d - c, 0, 0], [c + d, d - c, 1, 0], [c - d, d + c, 1, 1], [-c - d, -d + c, 0, 1]].map(function (e) { return k.vert([p[0] + e[0], h + k.between(0.02, 0.07), p[1] + e[1]], [0, 1, 0], m, [e[2], e[3]]); }); k.tri(v[0], v[2], v[1]); k.tri(v[0], v[3], v[2]); }); }); }
  // the soil: a low mound over a rectangle, y at its rim and top in its middle
  function mound(k, u0, u1, o0, o1, y, top, m) {
    var n = Math.max(2, Math.round((u1 - u0) / 2.4)), P = [], i, j; for (j = 0; j <= 3; j++) { var r = []; for (i = 0; i <= n; i++) { var s = i / n, t = j / 3; r.push([lerp(u0, u1, s), y + (top - y) * Math.sqrt(Math.max(0, 16 * s * (1 - s) * t * (1 - t))) + (i % n && j % 3 ? k.between(-0.05, 0.05) : 0), lerp(o1, o0, t)]); } P.push(r); } sparse(k, 2.2, function () { skin(k, P, m || SOIL); });
  }

  // ---------- the beds of the walking mall
  // a wall of blocks round a rectangle: n along the front and the back, m along each side between them
  function wall(k, W, D, h, t, n, m) {
    var i, a = 0, w = []; for (i = 0; i < n; i++) w.push(k.between(0.88, 1.12)); var sum = w.reduce(function (x, y) { return x + y; }, 0), g = 0.03;
    function cut(list) { var o = [0], x = 0; list.forEach(function (v) { x += v / sum * W; o.push(x); }); return o; }
    var F = cut(w), B = cut(w.slice().reverse());
    for (i = 0; i < n; i++) { block(k, [[F[i] + (i ? g : 0), 0], [F[i + 1] - (i < n - 1 ? g : 0), 0], [F[i + 1] - (i < n - 1 ? g : 0), -t], [F[i] + (i ? g : 0), -t]], h * k.between(0.97, 1.03)); block(k, [[B[i] + (i ? g : 0), t - D], [B[i + 1] - (i < n - 1 ? g : 0), t - D], [B[i + 1] - (i < n - 1 ? g : 0), -D], [B[i] + (i ? g : 0), -D]], h * k.between(0.97, 1.03)); }
    for (i = 0; i < m; i++) { a = (D - 2 * t) / m; [[0, t], [W - t, W]].forEach(function (u) { block(k, [[u[0], -t - i * a - g], [u[1], -t - i * a - g], [u[1], -t - i * a - a + g], [u[0], -t - i * a - a + g]], h * k.between(0.97, 1.03)); }); }
  }
  T.model("bed-long", { w: 16, h: 4.4, d: 7 }, function (k) {
    k.plot = NONE; var y = 1.38; wall(k, 16, 7, 1.78, 1.25, 3, 1); mound(k, 1.15, 14.85, -5.9, -1.1, y, 1.66);
    low(k, 3.0, -2.6, y + 0.05, [1.6, 1.15], 0.85, 62); low(k, 12.8, -4.3, y + 0.05, [1.5, 1.1], 0.75, 56); low(k, 9.7, -2.2, y + 0.1, [1.0, 0.8], 0.5, 30);
    clump(k, 5.7, -4.5, y + 0.1, 2.5, 0.95, 22, 13); clump(k, 7.5, -3.9, y + 0.2, 2.8, 1.0, 24, 15); mop(k, 11.4, -2.5, y + 0.12, 0.95, 1.0); mop(k, 13.8, -2.2, y + 0.05, 0.85, 0.9); mop(k, 1.95, -4.9, y + 0.05, 0.85, 0.95);
    bare(k, 4.1, -4.9, y, 2.3, 1.1, 12); bare(k, 10.4, -4.9, y + 0.05, 2.5, 1.2, 12); buttons(k, 6.6, -2.2, y + 0.15, 1.25, 1.0, 0.5, 13);
    litter(k, [[2.0, -1.8], [5.2, -2.6], [8.6, -4.6], [8.4, -1.9], [14.0, -5.0], [11.6, -5.1, 0.6]], y + 0.16); shade(k, rect(0, 16, -7, 0, 0.1), 0.4);
  });
  T.model("bed-short", { w: 10, h: 4.2, d: 5 }, function (k) {
    k.plot = NONE; var y = 1.36; wall(k, 10, 5, 1.74, 1.15, 2, 1); mound(k, 1.05, 8.95, -3.95, -1.05, y, 1.58);
    low(k, 2.6, -2.7, y + 0.05, [1.4, 1.0], 0.78, 54); mop(k, 4.7, -2.0, y + 0.1, 0.8, 0.9); mop(k, 8.2, -3.1, y + 0.05, 0.75, 0.9); clump(k, 6.2, -2.7, y + 0.15, 2.5, 0.95, 22, 14); bare(k, 7.5, -2.1, y + 0.05, 2.0, 1.0, 11); bare(k, 4.1, -3.4, y + 0.05, 2.2, 1.0, 10);
    litter(k, [[1.7, -1.7, 0.6], [5.5, -3.5, 0.6], [7.0, -1.7, 0.6], [3.6, -1.6, 0.5]], y + 0.12); shade(k, rect(0, 10, -5, 0, 0.1), 0.4);
  });
  // Round, with bare mulch left in the middle for the tree the map stands there
  T.model("bed-round", { w: 1, h: 4.2, d: 1 }, function (k) {
    k.plot = NONE; var y = 1.32, n = 9, i, R = 7, t = 1.25, P = [];
    for (i = 0; i < n; i++) (function () { var a = (i + 0.30) / n * TAU + 0.006, b = (i + 1.30) / n * TAU - 0.006, h = k.between(0.97, 1.03) * 1.70, m = (a + b) / 2; function at(g, r) { return [Math.sin(g) * r, Math.cos(g) * r]; } [[a, m, [1]], [m, b, [3]]].forEach(function (s, e) { var st = k.rnd; block(k, [at(s[0], R), at(s[1], R), at(s[1], R - t), at(s[0], R - t)], h, { skip: s[2], jig: 0.012 }); }); })();
    for (i = 0; i <= 3; i++) { var r = [5.8, 4.2, 2.4, 0.01][i], row = []; for (var j = 0; j <= 18; j++) { var g = j / 18 * TAU; row.push([Math.sin(g) * r, [y, y + 0.16, y + 0.30, y + 0.36][i] + (i === 1 || i === 2 ? 0.05 * Math.sin(j * 5.1 + i) * (j % 18 ? 1 : 0) : 0), Math.cos(g) * r]); } P.push(row); } sparse(k, 2.4, function () { skin(k, P, SOIL); });
    function polar(deg, r) { var g = deg / 360 * TAU; return [Math.sin(g) * r, Math.cos(g) * r]; }
    [[-38, 4.0, [1.5, 1.2], 0.85, 52], [72, 4.2, [1.2, 1.4], 0.7, 48], [188, 4.1, [1.5, 1.2], 0.8, 50]].forEach(function (p) { var q = polar(p[0], p[1]); low(k, q[0], q[1], y + 0.1, p[2], p[3], p[4]); });
    [[2, 4.4], [34, 4.6], [128, 4.5], [250, 4.4]].forEach(function (p, e) { var q = polar(p[0], p[1]); mop(k, q[0], q[1], y + 0.08, 0.85, e % 2 ? 0.9 : 1.05); }); [[104, 4.0], [216, 3.7], [296, 3.9]].forEach(function (p) { var q = polar(p[0], p[1]); clump(k, q[0], q[1], y + 0.15, 2.5, 0.9, 20, 12); });
    [[18, 3.2], [158, 4.2], [276, 4.6]].forEach(function (p) { var q = polar(p[0], p[1]); bare(k, q[0], q[1], y + 0.1, 2.0, 0.95, 10); });
    litter(k, [[1.2, 2.4], [-2.2, 0.8], [2.3, -1.4], [-0.8, -2.5], [-1.4, 4.9, 0.6], [4.9, 0.4, 0.6]], y + 0.24); shade(k, oval(0, 0, 7, 7, 18), 0.4);
  });

  // ---------- Level with the walk, as along Washington Street: a narrow curb of stone, wood chips, small shrubs gone brown and a creeping juniper
  T.model("bed-walk", { w: 12, h: 2.6, d: 6 }, function (k) {
    k.plot = NONE; var curb = M.stone("#928b7d", { h: 2, long: 3.1, relief: 0.2 }), chips = M.grass("#6f6250", { leaves: 0.16 }), i, h = 0.44, t = 0.52, W = 12, D = 6, y = 0.26;
    [[0, W, -t, 0], [0, W, -D, t - D], [0, t, t - D, -t], [W - t, W, t - D, -t]].forEach(function (b, e) { k.box(b[0], b[1], 0, h - 0.04, b[2], b[3], curb, { all: true, skip: "bottom top" + (e > 1 ? " front back" : ""), cell: 6 }); k.box(b[0] + (e === 2 ? 0 : 0.03), b[1] - 0.03, h - 0.04, h, b[2] + 0.03, b[3] - 0.03, curb, { all: true, skip: "bottom", cell: 6 }); });
    mound(k, t, W - t, t - D, -t, y, 0.50, chips);
    low(k, 2.6, -3.4, 0.32, [1.55, 1.3], 0.7, 58); low(k, 9.7, -2.6, 0.32, [1.35, 1.1], 0.6, 48); mop(k, 5.2, -4.4, 0.38, 0.75, 0.9); mop(k, 7.4, -1.7, 0.36, 0.7, 0.8); mop(k, 10.6, -4.6, 0.30, 0.7, 0.85); bare(k, 4.6, -1.8, 0.36, 1.5, 0.85, 11); bare(k, 8.0, -4.5, 0.38, 1.7, 0.9, 11); bare(k, 11.0, -1.3, 0.28, 1.3, 0.6, 8);
    buttons(k, 6.3, -3.0, 0.42, 1.2, 0.9, 0.7, 11); litter(k, [[1.4, -1.4], [3.7, -5.0, 0.6], [6.0, -1.2, 0.6], [8.9, -4.0, 0.6], [6.7, -5.0, 0.55]], 0.42); shade(k, rect(0, W, -D, 0, 0.1), 0.22);
  });

  // ---------- wood and stone, one at a time
  // The big box before the parking ramp on South Dubuque Street: cedar boards that flare outward, corner boards, a flat gray rim, short legs, low evergreens
  T.model("planter-wood", { w: 5.5, h: 3.6, d: 3.6 }, function (k) {
    k.plot = NONE; var wood = M.boards("#a57850", { h: 0.62, wear: 0.4 }), side = M.boards("#986743", { h: 0.62, wear: 0.45 }), post = M.boards("#8c5f3f", { up: true, h: 0.4, wear: 0.4 }), rim = M.boards("#8a7f6e", { h: 0.6, wear: 0.5 }), leg = M.boards("#937a56", { up: true, h: 0.4, wear: 0.4 });
    var y0 = 0.42, y1 = 2.62, f = 0.32, W = 5.38, D = 3.48;          // f: how much narrower it is at the foot, on every side
    function at(u, o, t) { var e = f * (1 - t); return [0.06 + lerp(e, W - e, u), lerp(y0, y1, t), -0.06 - lerp(e, D - e, o)]; }
    k.group(function () {
      [[0, 0, 1, 0, wood], [1, 0, 1, 1, side], [1, 1, 0, 1, wood], [0, 1, 0, 0, side]].forEach(function (s) { k.face(at(s[0], s[1], 0), at(s[2], s[3], 0), at(s[2], s[3], 1), at(s[0], s[1], 1), s[4], { uv: [[0, 0], [s[0] === s[2] ? D : W, 0], [s[0] === s[2] ? D : W, 2.48], [0, 2.48]], cell: 3 }); });
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (c) {      // a corner board on each side of each corner, standing a little proud
        var a = at(c[0], c[1], 0), b = at(c[0], c[1], 1), su = c[0] ? -1 : 1, so = c[1] ? 1 : -1, z = c[1] ? -0.05 : 0.05, x = c[0] ? 0.05 : -0.05;
        function plate(p) { if ((su > 0) !== (so > 0)) p.reverse(); return p; }
        var A = [add(a, [x, 0, z]), add(b, [x, 0, z]), add(b, [su * 0.30, 0, z]), add(a, [su * 0.30, 0, z])], B = [add(a, [x, 0, z]), add(a, [x, 0, so * 0.30]), add(b, [x, 0, so * 0.30]), add(b, [x, 0, z])]; A = plate(A); B = plate(B); k.face(A[0], A[1], A[2], A[3], post); k.face(B[0], B[1], B[2], B[3], post);
        k.box(a[0] + (su > 0 ? 0.02 : -0.34), a[0] + (su > 0 ? 0.34 : -0.02), 0, y0 + 0.02, a[2] + (so > 0 ? 0.02 : -0.34), a[2] + (so > 0 ? 0.34 : -0.02), leg, { all: true, skip: "bottom top" });
      });
      [[0, 5.5, -0.42, 0], [0, 5.5, -3.6, -3.18], [0, 0.42, -3.18, -0.42], [5.08, 5.5, -3.18, -0.42]].forEach(function (b, e) { k.box(b[0], b[1], y1, y1 + 0.13, b[2], b[3], rim, { all: true, skip: e > 1 ? "front back" : "", cell: 4 }); });
      shade(k, rect(0.35, 5.15, -3.3, -0.3, 0.3), 0.45);
    });
    mound(k, 0.36, 5.14, -3.24, -0.36, 2.44, 2.62); low(k, 1.35, -1.9, 2.42, [1.05, 1.25], 0.72, 44); low(k, 2.95, -1.7, 2.45, [1.05, 1.2], 0.9, 46); low(k, 4.35, -1.95, 2.42, [0.9, 1.2], 0.66, 40); bare(k, 2.1, -2.2, 2.5, 1.1, 0.6, 8); bare(k, 3.8, -1.3, 2.5, 0.95, 0.5, 7);
  });

  // Chauncey Swan Park: a row of single blocks, sawn on top and left rough at the sides, laid end to end along a great circle that bulges toward the street.
  // Two of these side by side go on in the same line: each end is cut square to the curve
  T.model("seat-wall", { w: 20, h: 1.62, d: 3.0 }, function (k) {
    k.plot = NONE; var R = 46, side = M.stone("#8c816c", { h: 3.2, long: 6, relief: 0.5 }), top = M.stone("#9b9485", { h: 3.2, long: 6, relief: 0.25 }), L = [4.5, 3.6, 4.9, 3.1, 3.9], a = -Math.asin(10 / R), all = -2 * a, sum = 20, i, x = 0, lines = [];
    function at(t, r) { var g = a + t * all; return [10 + Math.sin(g) * r, -R + Math.cos(g) * r]; }
    for (i = 0; i < L.length; i++) { var s = x / sum, e = (x + L[i]) / sum, h = 1.5 * k.between(0.95, 1.05), g = 0.0022, off = k.between(-0.07, 0.05), d = k.between(1.75, 1.95); s += i ? g : 0; e -= i < L.length - 1 ? g : 0; block(k, [at(s, R + off - 0.05), at(e, R + off - 0.05), at(e, R + off - 0.05 - d), at(s, R + off - 0.05 - d)], h, { side: side, top: top, jig: i && i < L.length - 1 ? 0.03 : 0.01, edge: 0.07 }); x += L[i]; }
    for (i = 0; i <= 8; i++) lines.push(at(i / 8, R)); for (i = 8; i >= 0; i--) lines.push(at(i / 8, R - 1.95)); shadeRow(k, lines, 9, 0.35);
    mop(k, 3.2, at(0.16, R)[1] + 0.35, 0, 0.55, 0.62); mop(k, 12.4, at(0.62, R)[1] + 0.3, 0, 0.5, 0.5); mop(k, 16.9, at(0.845, R)[1] + 0.34, 0, 0.6, 0.66); litter(k, [[6.6, at(0.33, R)[1] + 0.35, 0.5], [14.6, at(0.73, R)[1] + 0.3, 0.5]], 0.05);
  });

  // The planted bench at the park's south end: two long pale blocks with softened edges, a low one between them, others round the sides; the middle is left for the tree
  T.model("planter-bench", { w: 11, h: 2.5, d: 4.6 }, function (k) {
    k.plot = NONE; var side = M.stone("#9f947e", { h: 3.2, long: 6, relief: 0.22 }), top = M.stone("#9f9786", { h: 3.2, long: 6, relief: 0.15 }), q = { side: side, top: top, jig: 0.015, edge: 0.13 };
    function trough(u0, u1, o0, o1, h) {      // one piece, a little wider above than at its foot, its upper edge worn round
      var H = [[0, 0.10], [h * 0.72, 0], [h - 0.09, 0.01], [h, 0.13]], id = 4 + Math.floor(k.rnd() * 50), P = H.map(function (r) { return [[u0 + r[1], r[0], o1 - r[1]], [u1 - r[1], r[0], o1 - r[1]], [u1 - r[1], r[0], o0 + r[1]], [u0 + r[1], r[0], o0 + r[1]]]; }), i, j; function uv(a, b, r) { return [19.2 * (id + 0.4) + a, 3.2 * r + b]; }
      for (i = 0; i < 4; i++) { var n = (i + 1) % 4, l = long(sub(P[1][n], P[1][i])); for (j = 0; j < 3; j++) k.face(P[j][i], P[j][n], P[j + 1][n], P[j + 1][i], j > 1 ? top : side, { cell: 7, uv: [uv(i, H[j][0], 0), uv(i + l, H[j][0], 0), uv(i + l, H[j + 1][0], 0), uv(i, H[j + 1][0], 0)] }); }
      k.face(P[3][0], P[3][1], P[3][2], P[3][3], top, { cell: 7, uv: [uv(0, 0.8, 1), uv(u1 - u0, 0.8, 1), uv(u1 - u0, 0.8 + o1 - o0, 1), uv(0, 0.8 + o1 - o0, 1)] });
    }
    trough(0, 4.95, -1.25, 0, 1.50); trough(5.95, 10.95, -1.25, 0, 1.52); block(k, [[4.98, -0.18], [5.92, -0.18], [5.92, -1.2], [4.98, -1.2]], 0.86, q);
    block(k, [[9.75, -1.30], [11, -1.30], [11, -4.6], [9.75, -4.6]], 1.02, q); block(k, [[0, -1.30], [1.2, -1.30], [1.2, -4.6], [0, -4.6]], 1.02, q); block(k, [[1.24, -3.55], [5.5, -3.55], [5.5, -4.6], [1.24, -4.6]], 1.42, q); block(k, [[5.55, -3.55], [9.71, -3.55], [9.71, -4.6], [5.55, -4.6]], 1.46, q);
    mound(k, 1.1, 9.85, -3.65, -1.15, 1.12, 1.22); mop(k, 2.2, -2.0, 1.16, 0.7, 0.75); mop(k, 3.6, -2.9, 1.18, 0.65, 0.7); low(k, 8.2, -2.3, 1.12, [1.2, 0.95], 0.62, 44); mop(k, 7.0, -2.8, 1.18, 0.6, 0.66); bare(k, 9.2, -3.0, 1.15, 1.2, 0.6, 8); mop(k, 5.45, -0.95, 0.86, 0.42, 0.62); buttons(k, 3.0, -2.2, 1.2, 0.9, 0.7, 0.4, 7);
    litter(k, [[5.4, -2.0, 0.6], [6.3, -2.9, 0.5], [4.4, -2.6, 0.55]], 1.24); shade(k, rect(0.05, 10.95, -4.55, -0.05, 0.1), 0.34);
  });

  // ---------- boards, the arch, the sculpture, the medallion
  // A lawn board on Washington Street: a white panel screwed to the front of two wooden posts
  T.model("board-lawn", { w: 5.1, h: 7.3, d: 0.5 }, function (k) {
    k.plot = NONE; var post = M.boards("#8f7d62", { up: true, h: 0.6, wear: 0.45 }), white = M.paint("#c6cac9", { rough: 0.6, grime: 0.3 }), edge = M.paint("#8e9291", { rough: 0.7, grime: 0.4 });
    k.group(function () { [[0.02, 0.47], [4.58, 5.03]].forEach(function (u) { k.box(u[0], u[1], 0, 7.22, -0.42, -0.08, post, { all: true, skip: "bottom", cell: 3 }); }); k.box(0.10, 5.10, 2.40, 7.30, -0.08, 0, edge, { all: true, skip: "front", cell: 3 }); });
    k.sign({ u: 0.10, y: 2.40, w: 5.0, h: 4.9, o: 0, thick: 0, back: "#c6cac9", color: "#2b3a4c", res: 30, draw: function (c, w, h, F) {
      c.fillStyle = "#c6cac9"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(120,126,120,0.16)"; c.fillRect(0, h * 0.93, w, h * 0.07); c.fillStyle = "rgba(110,112,104,0.12)"; c.fillRect(0, 0, w * 0.02, h);
      c.textBaseline = "middle"; c.textAlign = "center"; c.fillStyle = "#3a5a74"; c.font = "700 " + Math.round(h * 0.33) + "px " + F.plain; c.fillText("ICSC", w * 0.49, h * 0.468, w * 0.68);      // its name in plain letters, not the center's own drawn ones
      c.textAlign = "center"; c.fillStyle = "#4b545c"; c.font = "700 " + Math.round(h * 0.040) + "px " + F.plain; c.fillText("IOWA CITY SENIOR CENTER", w * 0.5, h * 0.655, w * 0.66);
      c.fillStyle = "#7d8180"; [[0.03, 0.035], [0.97, 0.035], [0.03, 0.5], [0.97, 0.5], [0.03, 0.965], [0.97, 0.965]].forEach(function (p) { c.fillRect(w * p[0] - 1, h * p[1] - 1, 2, 2); });
    } });
    shade(k, rect(-0.05, 0.6, -0.5, 0.02, 0.1), 0.18); shade(k, rect(4.5, 5.12, -0.5, 0.02, 0.1), 0.18, 0.037);
  });
  // The library's, at its door on the mall: a white panel between two square dark posts, on a strip of concrete
  T.model("board-library", { w: 4.4, h: 7.65, d: 0.9 }, function (k) {
    k.plot = NONE; var post = M.paint("#2b2725", { rough: 0.5, grime: 0.3, metal: true }), plate = M.paint("#6d6f6e", { rough: 0.5, grime: 0.4 }), edge = M.paint("#a5a8a5", { rough: 0.6 }), slab = M.stone("#8f897c", { h: 3, long: 6, relief: 0.15 });
    k.group(function () { [0.02, 3.97].forEach(function (u) { k.box(u, u + 0.41, 0.10, 7.60, -0.65, -0.24, post, { all: true, skip: "bottom", cell: 3 }); k.box(u - 0.08, u + 0.49, 0.08, 0.13, -0.74, -0.15, plate, { all: true, skip: "bottom" }); }); });
    k.box(0.43, 3.97, 2.70, 7.58, -0.56, -0.33, edge, { all: true, skip: "front left right", cell: 4 }); k.box(-0.0, 4.4, 0.0, 0.08, -0.9, 0, slab, { all: true, skip: "bottom", cell: 4 });
    k.sign({ u: 0.43, y: 2.70, w: 3.54, h: 4.88, o: -0.33, thick: 0, back: "#c9ccc9", color: "#3f4548", res: 30, draw: function (c, w, h, F) {
      c.fillStyle = "#c9ccc9"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(90,94,90,0.14)"; c.fillRect(0, h * 0.965, w, h * 0.035);
      function put(t, x, y, s, f, col, a, max) { c.fillStyle = col; c.font = f + " " + Math.max(4, Math.round(s * h)) + "px " + F.plain; c.textAlign = a || "left"; c.textBaseline = "middle"; c.fillText(t, x * w, y * h, (max || 0.7) * w); }
      put("123 S. Linn St.", 0.5, 0.052, 0.036, "500", "#5d6467", "center"); c.fillStyle = "#8d9395"; c.fillRect(w * 0.06, h * 0.098, w * 0.88, 1);
      put("IOWA CITY", 0.5, 0.205, 0.062, "500", "#4a5154", "center", 0.8); put("PUBLIC LIBRARY", 0.5, 0.275, 0.062, "500", "#4a5154", "center", 0.86);
      [["Book Return", 1], ["Staff Entrance", 1], ["Public Entrance", 0]].forEach(function (r, i) { var y = 0.455 + i * 0.090, x = 0.13 * w, q = y * h, s = h * 0.021; put(r[0], 0.23, y, 0.050, "600", "#3a4043", "left", 0.72); c.fillStyle = "#3a4043"; c.beginPath(); if (r[1]) { c.moveTo(x, q - s * 1.5); c.lineTo(x + s, q); c.lineTo(x - s, q); } else { c.moveTo(x - s * 1.5, q); c.lineTo(x, q - s); c.lineTo(x, q + s); } c.closePath(); c.fill(); if (r[1]) c.fillRect(x - s * 0.35, q - s * 0.2, s * 0.7, s * 1.6); else c.fillRect(x - s * 0.2, q - s * 0.35, s * 1.6, s * 0.7); });
      c.strokeStyle = "#4a5154"; c.lineWidth = Math.max(1, h * 0.007); c.beginPath(); c.arc(w * 0.145, h * 0.885, h * 0.022, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(w * 0.125, h * 0.872); c.lineTo(w * 0.165, h * 0.898); c.stroke(); put("NO SMOKING", 0.23, 0.886, 0.036, "600", "#4a5154", "left");
    } });
    shade(k, rect(-0.02, 4.42, -0.92, 0.02, 0.05), 0.12, 0.02); shade(k, rect(-0.02, 0.47, -0.68, -0.2, 0.05), 0.05, 0.14); shade(k, rect(3.94, 4.42, -0.68, -0.2, 0.05), 0.05, 0.14);
  });

  // The garden arch on the church lawn at College and Gilbert: thin black rods, a round-topped arch with ladders for sides, a low picket wing at each side; a vine with its last leaves
  T.model("garden-arch", { w: 7.8, h: 7.55, d: 1.8 }, function (k) {
    k.plot = NONE; var m = iron("#17191a", 0.55), A = 1.90, B = 5.90, D = 1.7, y0 = 5.55, vine = dead("#54432f"), i;
    function hoop(o, r) { var p = [[A, 0, o]], j; for (j = 0; j <= 10; j++) { var g = Math.PI * (1 - j / 10); p.push([(A + B) / 2 + Math.cos(g) * (B - A) / 2, y0 + Math.sin(g) * 1.95, o]); } p.push([B, 0, o]); k.tube(p, r, m, { n: 4, caps: false }); }
    sparse(k, 1.8, function () {
      hoop(-0.05, 0.055); hoop(-0.05 - D, 0.055);
      for (i = 1; i < 10; i++) { var g = Math.PI * (1 - i / 10), u = (A + B) / 2 + Math.cos(g) * (B - A) / 2, y = y0 + Math.sin(g) * 1.95; k.rod([u, y, -0.05], [u, y, -0.05 - D], 0.030, m, { n: 3 }); }
      [A, B].forEach(function (u) { [0.12, 0.62, 1.95, 2.95, 3.95, 5.1].forEach(function (y) { k.rod([u, y, -0.05], [u, y, -0.05 - D], 0.030, m, { n: 3 }); }); [0.2, 0.4, 0.6, 0.8].forEach(function (t) { k.rod([u, 0, -0.05 - D * t], [u, 5.5, -0.05 - D * t], 0.022, m, { n: 3 }); }); });
      [[0, A], [7.8, B]].forEach(function (w) { [0.28, 1.12].forEach(function (y) { k.rod([w[0], y, -0.05], [w[1], y, -0.05], 0.028, m, { n: 3 }); }); for (i = 0; i < 9; i++) { var t = i / 9, u = lerp(w[0] + (w[0] ? -0.03 : 0.03), w[1], t); k.rod([u, 0, -0.05], [u, 1.45 + 0.95 * t * t, -0.05], i ? 0.026 : 0.04, m, { n: 3 }); } });
      [[A, -1.0, 1], [A, -1.6, -1], [B, -0.6, 1]].forEach(function (v, e) { var p = [], j; for (j = 0; j <= 7; j++) { var h = j * 0.86, r = Math.min(1, j / 6.5); p.push([v[0] + 0.13 * Math.sin(j * 1.9 + e) + (h > 5.4 ? (v[0] === A ? 0.35 : -0.35) * (j - 5.6) : 0), h > 5.4 ? 5.6 + 0.72 * (j - 6) + 0.5 : h, v[1] + 0.22 * Math.sin(j * 2.3 + e * 2)]); } k.tube(p, function (t) { return 0.045 - 0.028 * t; }, vine, { n: 3, caps: false }); });
    });
    k.leaves({ at: [3.9, 7.1, -0.9], r: [2.05, 0.55, 0.85], n: 70, size: 0.26, m: ["#6d5a34", "#7d6a3a", "#5b4a30", "#66693a"].map(function (c) { return M.leaf(c, { kind: "broad", sway: 0.3, vary: 0.6 }); }), shell: 0.7, share: 1.6, keep: function (p) { var e = (p[0] - 3.9) / 2; return p[1] > y0 + 1.95 * Math.sqrt(Math.max(0, 1 - e * e)) - 0.35; } });
    litter(k, [[2.6, -1.0, 0.5], [5.1, -0.5, 0.45], [4.2, -1.5, 0.5]], 0.05); shade(k, rect(0, 1.9, -0.22, 0.12, 0.05), 0.1); shade(k, rect(5.9, 7.8, -0.22, 0.12, 0.05), 0.1); [1.9, 5.9].forEach(function (u) { shade(k, rect(u - 0.12, u + 0.12, -1.8, 0.02, 0.05), 0.12, 0.037); });
  });

  // Linn Street: pale limestone, a tall block with rounded edges, a slab across it that reaches out to the left, a slim upright in two pieces on that. Only its masses are suggested
  T.model("sculpture-pale", { w: 3.5, h: 9.4, d: 1.9 }, function (k) {
    k.plot = NONE; var body = M.stone("#9b968a", { h: 3.2, long: 6, relief: 0.3 }), pale = M.stone("#a5a094", { h: 3.2, long: 6, relief: 0.2 }), wet = M.stone("#6f6c64", { h: 3.2, long: 6, relief: 0.3 }), base = M.stone("#827c6f", { h: 3.2, long: 6, relief: 0.35 });
    // a block with round corners: one skin round its side and a lid. pick(point, height 0 to 1): which tone the stone has there
    function stone(u0, u1, y0, y1, o0, o1, r, pick, n) {
      var C = [[u0 + r, o1 - r, -90], [u1 - r, o1 - r, 0], [u1 - r, o0 + r, 90], [u0 + r, o0 + r, 180]], H = [[y0, 0.03]], P = [], i, X = [0], id = 3 + Math.floor(k.rnd() * 50), f = Math.min(1, 3.0 / (y1 - y0));
      for (i = 0; i <= n; i++) H.push([lerp(y0 + 0.05, y1 - r * 0.8, i / n), 0]); H.push([y1 - r * 0.25, r * 0.25], [y1, r * 0.75]);
      H.forEach(function (h) { var row = []; C.forEach(function (c) { [0, 45, 90].forEach(function (t) { var g = (c[2] + t) * Math.PI / 180; row.push([c[0] + Math.sin(g) * (r - h[1]), h[0], c[1] + Math.cos(g) * (r - h[1])]); }); }); row.push(row[0].slice()); P.push(row); });
      for (i = 1; i < 13; i++) X.push(X[i - 1] + long(sub(P[1][i], P[1][i - 1])));
      skin(k, P, function (i, j) { return pick(P[i][j], (P[i][j][1] - y0) / (y1 - y0)); }, { uv: function (i, j) { return [19.2 * (id + 0.4) - 4 + X[j], (P[i][j][1] - y0) * f + 0.03]; } });
      var top = P[P.length - 1], ix = top.map(function (p) { return k.vert(p, [0, 1, 0], pale, [19.2 * (id + 0.4) + p[0] - u0, 4.6 + p[2] - o1]); }), c = k.vert([(u0 + u1) / 2, y1 + 0.01, (o0 + o1) / 2], [0, 1, 0], pale, [19.2 * (id + 0.4) + (u1 - u0) / 2, 4.6 + (o0 - o1) / 2]); for (i = 0; i < 12; i++) k.tri(ix[i], ix[i + 1], c);
    }
    stone(0.90, 3.44, 0, 5.02, -1.72, -0.14, 0.16, function (p, t) { return t < 0.12 ? base : (p[0] < 1.6 && t > 0.45 && t < 0.9) || (p[0] > 3.2 && t > 0.86) ? base : body; }, 5);
    stone(0.0, 2.94, 5.06, 6.62, -1.60, -0.24, 0.10, function (p, t) { return p[0] > 1.35 && p[0] < 2.9 && t > 0.42 ? wet : body; }, 3);
    stone(1.00, 1.80, 6.65, 8.06, -1.28, -0.52, 0.08, function (p, t) { return t < 0.3 && p[0] > 1.5 ? wet : pale; }, 3);
    stone(1.10, 1.72, 8.09, 9.36, -1.20, -0.60, 0.07, function (p, t) { return t > 0.6 && p[0] < 1.3 ? body : pale; }, 3);
    mop(k, 3.35, 0.12, 0, 0.55, 0.9); mop(k, 0.75, 0.05, 0, 0.45, 0.6); shade(k, rect(0.88, 3.46, -1.75, -0.1, 0.12), 0.32);
  });

  // The round plate let into the paving where a street meets the mall: white, a dark blue ring over its upper half, a walker in the middle
  T.model("medallion", { w: 3.1, h: 0.05, d: 3.1 }, function (k) {
    k.plot = NONE; var r = 1.54, white = M.paint("#a9aaa5", { rough: 0.8, grime: 0.55 }), rim = M.paint("#55534e", { rough: 0.9, grime: 0.5 });
    k.lathe([[r + 0.05, 0.012], [r + 0.01, 0.034]], 0, 0, rim, { n: 28 }); k.lathe([[r + 0.012, 0.034], [r * 0.5, 0.036], [0, 0.037]], 0, 0, white, { n: 28 });
    k.sign({ u: -r, y: -r, w: 2 * r, h: 2 * r, o: 0, thick: 0, cut: true, color: "#3b4a63", res: 30, plane: function (a, b) { return [a, 0.052, -b]; }, draw: function (c, w, h, F) {
      var x = w / 2, y = h / 2, R = w / 2, blue = "#3c4c66", pale = "#b3b5b1"; c.lineCap = "butt"; c.strokeStyle = blue; c.lineWidth = R * 0.25; c.beginPath(); c.arc(x, y, R * 0.80, Math.PI * 1.03, Math.PI * 1.97); c.stroke(); c.lineWidth = R * 0.045; c.beginPath(); c.arc(x, y, R * 0.665, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, y, R * 0.945, 0, TAU); c.stroke();
      function round(t, a0, a1, up, col) { t.split("").forEach(function (ch, i) { var a = lerp(a0, a1, (i + 0.5) / t.length); c.save(); c.translate(x + Math.sin(a) * R * 0.805, y - Math.cos(a) * R * 0.805); c.rotate(up ? a : a + Math.PI); c.fillStyle = col; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 " + Math.max(5, R * 0.20) + "px " + F.plain; c.fillText(ch, 0, 0); c.restore(); }); }
      round("WALK YOUR WHEELS", -1.22, 1.22, true, pale); round("PEDESTRIAN ZONE", Math.PI + 1.2, Math.PI - 1.2, false, blue);
      // someone on foot who pushes a scooter with one hand and carries a skateboard in the other
      function line(l, t) { c.lineWidth = R * t; c.beginPath(); l.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](x + p[0] * R, y + p[1] * R); }); c.stroke(); }
      c.fillStyle = blue; c.strokeStyle = blue; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.arc(x + R * 0.12, y - R * 0.48, R * 0.095, 0, TAU); c.fill(); line([[0.08, -0.28], [0.06, 0.02]], 0.19); line([[0.05, 0.05], [-0.07, 0.22], [-0.17, 0.42]], 0.11); line([[0.08, 0.05], [0.10, 0.25], [0.09, 0.45]], 0.11); line([[0.04, -0.30], [-0.10, -0.22], [-0.28, -0.20]], 0.075); line([[0.14, -0.30], [0.26, -0.20], [0.34, -0.06]], 0.075);
      line([[0.36, -0.12], [0.31, 0.24]], 0.10); line([[-0.34, -0.22], [-0.22, -0.20]], 0.05); line([[-0.28, -0.20], [-0.42, 0.36], [-0.20, 0.42]], 0.05); [[-0.43, 0.44], [-0.19, 0.47]].forEach(function (p) { c.beginPath(); c.arc(x + p[0] * R, y + p[1] * R, R * 0.05, 0, TAU); c.fill(); });
    } });
  });

  // ---------- the mini park and the ramp
  // a thin sheet lying flat, its light taken every few feet
  function flat(k, u0, u1, o0, o1, y, m, cell) { k.face([u0, y, o1], [u1, y, o1], [u1, y, o0], [u0, y, o0], m, { cell: cell || 6 }); }
  // The court beside Washington Street, seen from that street: a teal pad, the blue court, a white hopscotch at the right edge and two shuffleboard triangles at the left
  T.model("pickleball", { w: 36.6, h: 3.2, d: 52.7 }, function (k) {
    k.plot = NONE; var pad = M.pave("#355853", { kind: "asphalt" }), blue = M.pave("#3f6896", { kind: "asphalt" }), line = M.paint("#adb6b8", { rough: 0.8, grime: 0.35 }), blk = iron("#1c1d1f", 0.5), net = M.paint("#222527", { rough: 0.9 }), band = M.paint("#b9bab4", { rough: 0.8, grime: 0.35 });
    var U0 = 11.7, U1 = 31.7, O0 = -48.4, O1 = -4.4, n = -26.4, w = 0.18, i, y = 0.095, rim = M.paint("#4a4d49", { rough: 0.9 });
    flat(k, 0, 36.6, -52.7, 0, 0.035, pad, 9); k.face([0, 0, 0], [36.6, 0, 0], [36.6, 0.035, 0], [0, 0.035, 0], rim, { cell: 9 }); flat(k, U0, U1, O0, O1, 0.065, blue, 8);
    sparse(k, 6, function () {
      [[U0, U1, O1 - w, O1], [U0, U1, O0, O0 + w], [U0, U0 + w, O0, O1], [U1 - w, U1, O0, O1], [U0, U1, n + 7 - w / 2, n + 7 + w / 2], [U0, U1, n - 7 - w / 2, n - 7 + w / 2], [21.7 - w / 2, 21.7 + w / 2, n + 7, O1], [21.7 - w / 2, 21.7 + w / 2, O0, n - 7]].forEach(function (r) { flat(k, r[0], r[1], r[2], r[3], y, line, 9); });
      [[2.4, 8.7, -20.5], [2.4, 8.7, -32.5]].forEach(function (r) { flat(k, r[0], r[1], r[2] - 0.08, r[2] + 0.08, 0.065, line, 9); });
      [[-7, 1], [-46.2, -1]].forEach(function (t) { var a = [2.6, t[0]], b = [8.5, t[0]], c = [5.55, t[0] - 10.6 * t[1]]; function bar(p, q) { var d = [q[0] - p[0], q[1] - p[1]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1]), e = [-d[1] / l * 0.075, d[0] / l * 0.075], v = [[p[0] - e[0], p[1] - e[1]], [q[0] - e[0], q[1] - e[1]], [q[0] + e[0], q[1] + e[1]], [p[0] + e[0], p[1] + e[1]]].map(function (z) { return k.vert([z[0], 0.065, z[1]], [0, 1, 0], line); }); k.tri(v[0], v[2], v[1]); k.tri(v[0], v[3], v[2]); } bar(a, b); bar(b, c); bar(c, a); [0.28, 0.55].forEach(function (s) { bar([lerp(a[0], c[0], s), lerp(a[1], c[1], s)], [lerp(b[0], c[0], s), lerp(b[1], c[1], s)]); }); bar([5.55, t[0]], [5.55, lerp(t[0], c[1], 0.28)]); });
    });
    // hopscotch: single and double boxes, white with a few pale red ones
    k.sign({ u: 32.55, y: 13.3, w: 3.1, h: 24.3, o: 0, thick: 0, cut: true, color: "#b9b6ae", res: 14, plane: function (a, b) { return [a, 0.068, -b]; }, draw: function (c, w, h) {
      var s = h / 16, x = w / 2, y = h, e = Math.max(1, s * 0.13), rows = [1, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1, 2, 1, 1, 2, 1]; rows.forEach(function (n, r) { y -= s; for (var j = 0; j < n; j++) { var X = n === 1 ? x - s * 0.5 : x + (j - 1) * s, q = (r * 7 + j * 3) % 5; c.fillStyle = q === 1 ? "#8d5f5a" : q === 3 ? "#a08c86" : "#a9a79e"; c.fillRect(X, y, s - 1, s - 1); if (q !== 1) { c.fillStyle = "#355853"; c.fillRect(X + e, y + e, s - 1 - 2 * e, s - 1 - 2 * e); c.fillStyle = q === 3 ? "#94706b" : "#a9a79e"; c.fillRect(X + s * 0.42, y + s * 0.25, Math.max(1, s * 0.16), s * 0.5); } } });
    } });
    sparse(k, 2.6, function () {                              // the net on its rolling frame: a tube along the ground, a post and a brace at each end
      var a = 10.7, b = 32.7, N = 34, F = [n - 0.9, n + 0.9]; k.rod([a, 0.24, n], [b, 0.24, n], 0.07, blk, { n: 4 }); [a, b].forEach(function (u, e) { var s = e ? -1 : 1; k.rod([u, 0.12, n], [u, 3.05, n], 0.085, blk, { n: 4 }); k.rod([u, 2.2, n], [u + s * 2.0, 0.26, n], 0.06, blk, { n: 4 }); k.rod([u, 0.16, F[0]], [u, 0.16, F[1]], 0.075, blk, { n: 4, caps: true }); });
      function top(t) { return 3.0 - 0.17 * 4 * t * (1 - t); }
      for (i = 0; i <= N; i++) { var t = i / N, u = lerp(a, b, t); k.face([u - 0.022, 0.42, n], [u + 0.022, 0.42, n], [u + 0.022, top(t), n], [u - 0.022, top(t), n], net, { cell: 9 }); }
      for (i = 0; i < 8; i++) { var y0 = 0.44 + i * 0.31; k.face([a, y0, n], [b, y0, n], [b, y0 + 0.04, n], [a, y0 + 0.04, n], net, { cell: 9 }); }
      for (i = 0; i < 8; i++) { var p = i / 8, q = (i + 1) / 8; [0.035, -0.035].forEach(function (z) { var A = [lerp(a, b, p), top(p) - 0.17, n + z], B = [lerp(a, b, q), top(q) - 0.17, n + z], C = [lerp(a, b, q), top(q), n + z], D = [lerp(a, b, p), top(p), n + z]; if (z > 0) k.face(A, B, C, D, band, { cell: 9 }); else k.face(B, A, D, C, band, { cell: 9 }); }); }
    });
    flat(k, 10.7, 32.7, n - 0.35, n + 0.35, 0.125, M.paint("#2b4d73", { rough: 1 }), 9);
  });

  // The gates of the Dubuque Street ramp at their true distances: a pipe rail, two lanes out past gray booths on yellow-edged islands, a low pebbled wall,
  // and at the right the lane in, under its green board and the hanging yellow bar
  T.model("ramp-gate", { w: 64, h: 10.6, d: 14.5 }, function (k) {
    k.plot = NONE; var yel = M.paint("#b8973c", { rough: 0.65, grime: 0.55 }), curb = M.paint("#bb8a2c", { rough: 0.75, grime: 0.5 }), slab = M.pave("#7d7a74", { kind: "asphalt" }), box = M.paint("#a9adae", { rough: 0.6, grime: 0.35 }), gray = M.paint("#83888d", { rough: 0.7, grime: 0.35 }), dark = M.paint("#565b61", { rough: 0.7, grime: 0.3 }), white = M.paint("#b7b9b6", { rough: 0.6, grime: 0.3 }), glass = M.paint("#1d2226", { rough: 0.15, grime: 0.1 }), steel = M.paint("#6b7074", { rough: 0.55, grime: 0.4 }), blk = iron("#202224"), peb = M.stone("#958e83", { h: 3.2, long: 13, relief: 0.16 });
    function post(u, o, h) { k.lathe([[0.21, 0], [0.21, h - 0.08], [0.12, h], [0, h + 0.02]], u, o, yel, { n: 7 }); shade(k, oval(u, o, 0.24, 0.24, 7), 0.13, 0.036); }
    function island(u0, u1, o0, o1) { var c = 0.5; k.extrude([[u0 + c, o1], [u1 - c, o1], [u1, o1 - c], [u1, o0], [u0, o0], [u0, o1 - c]], "y", 0, 0.62, curb, { cell: 5 }); k.face([u0 + 0.38, 0.65, o1 - 0.42], [u1 - 0.38, 0.65, o1 - 0.42], [u1 - 0.38, 0.65, o0 + 0.05], [u0 + 0.38, 0.65, o0 + 0.05], slab, { cell: 5 }); shade(k, rect(u0, u1, o0, o1, 0.3), 0.3); }
    function stripes(L, w, plane, u, y, o) { k.sign({ u: u, y: y, w: L, h: w, o: o, thick: 0, back: "#b9bab6", color: "#222426", res: 24, plane: plane, draw: function (c, W, H) { c.fillStyle = "#b9bab6"; c.fillRect(0, 0, W, H); c.fillStyle = "#242628"; var s = W / L * 0.42; for (var x = -s; x < W + s; x += s * 2) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + s, H); c.lineTo(x + s + H * 0.8, 0); c.lineTo(x + H * 0.8, 0); c.closePath(); c.fill(); } } }); }
    // the cabinet with its arm. up: raised; the arm reaches to the left
    function gate(u, o, up, L) {
      k.group(function () { k.box(u, u + 1.42, 0.64, 3.86, o - 1.1, o, box, { all: true, skip: "bottom" }); k.box(u - 0.04, u + 1.46, 3.86, 3.96, o - 1.14, o + 0.04, white, { all: true, skip: "bottom" }); k.box(u + 0.5, u + 1.0, 3.35, 3.75, o, o + 0.22, dark, { all: true, skip: "back" }); });
      k.sign({ u: u + 0.90, y: 1.9, w: 0.36, h: 1.3, o: o + 0.012, thick: 0, back: "#26282a", color: "#b9bab6", res: 30, draw: function (c, w, h) { c.fillStyle = "#26282a"; c.fillRect(0, 0, w, h); c.fillStyle = "#b5b7b3"; for (var i = 0; i < 4; i++) { c.fillRect(w * 0.25, h * (0.10 + i * 0.22), w * 0.5, h * 0.10); } } });
      if (up) { k.box(u + 0.60, u + 0.90, 3.7, 3.7 + L, o + 0.10, o + 0.20, white, { all: true, skip: "front", cell: 4 }); stripes(L, 0.30, function (a, b) { return [u + 0.90 - (b - 1), 3.7 + a, o + 0.205]; }, 0, 1, 0); }
      else { k.box(u + 0.9 - L, u + 0.9, 3.40, 3.72, o + 0.10, o + 0.20, white, { all: true, skip: "front", cell: 4 }); stripes(L, 0.32, null, u + 0.9 - L, 3.40, o + 0.205); }
    }
    // the cashier's booth: gray panels, a darker band under a flat lid, white window frames, an air conditioner on top. door: at the right half
    function booth(u0, u1, o0, o1, door) {
      var y = 0.65, h = 8.75, i; k.group(function () { k.box(u0, u1, y, 7.75, o0, o1, gray, { all: true, skip: "bottom top", cell: 3 }); k.box(u0 - 0.06, u1 + 0.06, 7.75, h, o0 - 0.06, o1 + 0.06, dark, { all: true, cell: 3 }); k.box(u0 + 0.7, u0 + 2.5, h, h + 0.72, o1 - 2.2, o1 - 0.6, white, { all: true, skip: "bottom" }); });
      function pane(a, b, y0, y1) { k.box(a, b, y0, y1, o1, o1 + 0.05, white, { all: true, skip: "back", cell: 4 }); k.face([a + 0.14, y0 + 0.14, o1 + 0.062], [b - 0.14, y0 + 0.14, o1 + 0.062], [b - 0.14, y1 - 0.14, o1 + 0.062], [a + 0.14, y1 - 0.14, o1 + 0.062], glass, { cell: 4 }); }
      if (door) { pane(u0 + 0.25, u0 + 3.0, 3.6, 7.45); k.box(u0 + 3.3, u1 - 0.3, y + 0.1, 7.5, o1, o1 + 0.05, white, { all: true, skip: "back", cell: 3 }); k.face([u0 + 3.6, 3.7, o1 + 0.062], [u1 - 0.6, 3.7, o1 + 0.062], [u1 - 0.6, 7.2, o1 + 0.062], [u0 + 3.6, 7.2, o1 + 0.062], glass, { cell: 4 }); } else pane(u0 + 0.22, u1 - 0.22, 3.5, 7.45);
      [u0, u1].forEach(function (u, e) { var s = e ? 1 : -1, a = [u + s * 0.05, 3.6, o0 + 0.5], b = [u + s * 0.05, 3.6, o1 - 0.35], q = e ? [b, a] : [a, b]; k.face(q[0], q[1], add(q[1], [0, 3.7, 0]), add(q[0], [0, 3.7, 0]), glass, { cell: 4 }); });
    }
    // the rail beside the way out: four posts, two bars, bent down at its near end
    k.group(function () { k.tube([[0.2, 0, -1.6], [0.2, 3.0, -1.6], [0.2, 3.3, -1.9], [-0.0 + 0.1, 3.3, -13.6], [0.1, 0, -13.9]], 0.085, yel, { n: 5, caps: false }); k.rod([0.2, 1.7, -1.6], [0.1, 1.7, -13.9], 0.07, yel, { n: 4 }); [-5.6, -9.7].forEach(function (o) { k.rod([0.16, 0, o], [0.16, 3.3, o], 0.075, yel, { n: 5 }); }); }); [-1.6, -5.6, -9.7, -13.9].forEach(function (o) { shade(k, oval(0.17, o, 0.16, 0.16, 6), 0.12, 0.036); });
    island(11.5, 16.3, -14.4, -1.5); gate(11.9, -2.3, false, 7.2); post(15.85, -2.2, 4.0); booth(12.1, 15.9, -14.0, -9.2, false);
    island(25.8, 30.4, -14.4, -1.5); gate(26.2, -2.3, true, 6.8); post(29.9, -2.2, 4.0); booth(25.2, 31.2, -14.0, -9.2, true);
    k.box(31.4, 44.2, 0, 3.0, -0.7, 0, peb, { all: true, skip: "bottom", cell: 4 }); k.box(31.36, 44.24, 3.0, 3.08, -0.74, 0.04, M.paint("#a29c90", { rough: 0.9, grime: 0.4 }), { all: true, skip: "bottom", cell: 5 }); shade(k, rect(31.4, 44.2, -0.7, 0, 0.1), 0.3);
    [33.4, 41.6].forEach(function (u) { post(u, -3.6, 3.6); }); island(48.6, 52.4, -12, -1.5); gate(49.1, -2.6, false, 0.1); post(52.0, -2.1, 3.9); k.box(50.4, 57.8, 3.40, 3.72, -2.50, -2.40, white, { all: true, skip: "front", cell: 4 }); stripes(7.4, 0.32, null, 50.4, 3.40, -2.395);
    // the frame over the way in, the board and the bar on its chains
    k.group(function () { [53.2, 63.7].forEach(function (u) { k.box(u - 0.17, u + 0.17, 0, 10.55, -1.75, -1.41, steel, { all: true, skip: "bottom", cell: 4 }); }); k.box(53.37, 63.53, 10.15, 10.5, -1.72, -1.44, steel, { all: true, skip: "left right", cell: 5 }); [56.2, 61.0].forEach(function (u) { k.rod([u, 9.9, -1.5], [u, 10.2, -1.5], 0.05, blk, { n: 3 }); k.rod([u + (u < 58 ? -0.4 : 0.8), 6.98, -1.5], [u + (u < 58 ? 0.2 : 0.2), 7.35, -1.5], 0.025, blk, { n: 3 }); }); });
    [53.2, 63.7].forEach(function (u) { shade(k, rect(u - 0.18, u + 0.18, -1.77, -1.4, 0.05), 0.16, 0.036); });
    k.box(56.0, 61.2, 7.35, 9.95, -1.52, -1.44, blk, { all: true, skip: "front", cell: 4 }); k.rod([55.2, 6.9, -1.5], [62.0, 6.9, -1.5], 0.14, yel, { n: 6, caps: true });
    k.sign({ u: 56.0, y: 7.35, w: 5.2, h: 2.6, o: -1.435, thick: 0, back: "#2f6d55", color: "#bcc4be", res: 30, draw: function (c, w, h, F) {
      c.fillStyle = "#2f6d55"; c.fillRect(0, 0, w, h); c.strokeStyle = "#b4beb7"; c.lineWidth = 2; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = "#c0c8c2"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 " + Math.round(h * 0.34) + "px " + F.plain; c.fillText("ENTRANCE", w / 2, h * 0.27, w * 0.84);
      var x = w / 2, y = h * 0.55, s = h * 0.10; c.fillRect(x - s * 0.45, y - s * 1.1, s * 0.9, s * 1.2); c.beginPath(); c.moveTo(x - s * 1.1, y); c.lineTo(x + s * 1.1, y); c.lineTo(x, y + s * 1.2); c.closePath(); c.fill(); c.font = "700 " + Math.round(h * 0.20) + "px " + F.plain; c.fillText("7'-0\" CLEARANCE", w / 2, h * 0.81, w * 0.84);
    } });
  });

  // ---------- The hotel's patio on the mall, seen from the mall: three striped rugs, on each two white sofas face to face, a yellow bench with its lattice back
  // to the mall, two low sling chairs across from it, a dark table in the middle; white stools and black pots of dead flowers between them
  T.model("loungers", { w: 45.5, h: 3.9, d: 9.6 }, function (k) {
    k.plot = NONE; var fr = M.paint("#b4b1a7", { rough: 0.65, grime: 0.35 }), weave = M.cloth("#827867", { through: 0 }), seat = M.cloth("#9b9180", { through: 0 }), yel = M.paint("#b8983f", { rough: 0.55, grime: 0.35 }), slats = M.boards("#b1903a", { h: 0.24, wear: 0.15 }), sling = M.cloth("#b67f34", { through: 0.2 }), or = M.paint("#a9772f", { rough: 0.6, grime: 0.3 }), blk = iron("#232426", 0.6), pot = M.paint("#26282a", { rough: 0.5, grime: 0.3 }), wht = M.paint("#aeaca3", { rough: 0.7, grime: 0.35 });
    // each faces the viewer from u = 0, o = 0, its middle at its front edge
    function sofa() {
      [-1, 1].forEach(function (s) { var a = s > 0 ? 3.42 : -3.80, b = a + 0.38; k.box(a, b, 1.86, 2.10, -2.75, 0, fr, { all: true }); k.box(a, b, 0, 1.86, -0.36, 0, fr, { all: true, skip: "top bottom" }); k.box(a, b, 0, 1.86, -2.75, -2.39, fr, { all: true, skip: "top bottom" }); });
      k.box(-3.42, 3.42, 0.86, 1.16, -0.22, -0.06, fr, { all: true, skip: "left right", cell: 4 }); k.box(-3.42, 3.42, 0.86, 1.10, -2.62, -2.46, fr, { all: true, skip: "left right", cell: 4 }); k.box(-3.42, 3.42, 1.12, 1.36, -2.3, -0.08, seat, { all: true, skip: "left right", cell: 3 });
      k.at({ at: [0, 1.30, -2.12], lean: -13 }, function () { k.box(-3.40, 3.40, 0, 1.42, -0.20, 0.0, weave, { all: true, cell: 3 }); }); k.box(-3.42, 3.42, 1.72, 1.90, -2.68, -2.58, fr, { all: true, skip: "left right", cell: 4 });
    }
    function bench() {
      [-2.4, 2.4].forEach(function (u) { k.rod([u, 0, 0.06], [u, 1.45, -0.05], 0.055, yel, { n: 4 }); k.tube([[u, 0, -1.9], [u, 1.45, -1.55], [u * 1.0, 3.0, -1.95]], 0.055, yel, { n: 4, caps: false }); k.tube([[u, 1.45, -0.05], [u, 2.15, 0.02], [u, 2.22, -0.45], [u, 2.10, -1.72]], 0.05, yel, { n: 3, caps: false }); });
      k.box(-2.46, 2.46, 1.40, 1.50, -1.62, 0, slats, { all: true, cell: 3 }); function at(u, t) { return [u, lerp(1.62, 3.0, t), lerp(-1.60, -1.95, t)]; }
      [0, 0.24, 1].forEach(function (t) { k.rod(at(-2.4, t), at(2.4, t), t ? 0.05 : 0.04, yel, { n: 4 }); }); k.fine(2.4, function () { for (var i = 0; i < 14; i++) { var a = -2.4 + i * 4.8 / 14, b = a + 4.8 / 14; [[a, b], [b, a]].forEach(function (p) { [[0.24, 0.62], [0.62, 1]].forEach(function (h) { var A = at(p[0], h[0]), B = at(p[1], h[1]); k.face([A[0] - 0.035, A[1], A[2]], [A[0] + 0.035, A[1], A[2]], [B[0] + 0.035, B[1], B[2]], [B[0] - 0.035, B[1], B[2]], yel, { cell: 4 }); }); }); } });
    }
    function lounge() {
      [-1, 1].forEach(function (s) { k.tube([[s * 1.12, 0.05, 0.2], [s * 1.12, 1.62, -0.05], [s * 1.12, 1.42, -2.2], [s * 1.12, 0.05, -2.0]], 0.05, or, { n: 4, caps: false }); });
      skin(k, [[0.95, 0.25], [0.86, -1.35], [1.5, -1.95], [2.35, -2.35]].map(function (r) { return [-1.08, 0, 1.08].map(function (u) { return [u, r[0] - (u ? 0 : 0.05), r[1]]; }); }), sling); k.rod([-1.12, 2.35, -2.35], [1.12, 2.35, -2.35], 0.05, or, { n: 4 }); k.rod([-1.12, 0.95, 0.25], [1.12, 0.95, 0.25], 0.05, or, { n: 4 });
    }
    function stool(u, o) { k.lathe([[0.52, 0], [0.36, 0.66], [0.37, 0.90], [0.66, 1.28], [0.66, 1.46], [0, 1.48]], u, o, wht, { n: 8 }); shade(k, oval(u, o, 0.55, 0.55, 6), 0.16); }
    function urn(u, o, h, i) { k.lathe([[0.62, 0], [1.04, h], [0.90, h], [0.88, h - 0.2]], u, o, pot, { n: 9 }); k.lathe([[0.88, h - 0.2], [0, h - 0.12]], u, o, dead("#3b2f25"), { n: 6 }); bare(k, u, o, h - 0.2, 1.25, 0.8, 7); buttons(k, u, o, h - 0.2, 1.05, 0.7, 0.7, 3); if (i) mop(k, u, o, h - 0.2, 0.6, 0.55); shade(k, oval(u, o, 0.72, 0.72, 7), 0.22); }
    function place(u, o, t, fn) { k.at({ at: [u, 0.05, o], turn: t }, function () { k.group(fn); }); }
    [[0, 12.8, 1.0], [16.0, 28.1, -1.5], [33.5, 45.5, 1.5]].forEach(function (g, e) {
      var u0 = g[0], w = g[1] - g[0], c = u0 + w / 2;
      k.sign({ u: u0 + 0.05, y: 0, w: w - 0.1, h: 9.1, o: 0, thick: 0, back: "#aca284", color: "#a98d4a", res: 14, cell: 5, plane: function (a, b) { return [a, 0.045, -0.3 - b]; }, draw: function (cx, W, H) { cx.fillStyle = "#aba184"; cx.fillRect(0, 0, W, H); cx.fillStyle = "#ab8f4c"; for (var i = 0; i < 13; i++) cx.fillRect(Math.round(W * (i + 0.25) / 13), 0, Math.max(2, Math.round(W / 26)), H); cx.fillStyle = "rgba(90,80,62,0.16)"; cx.fillRect(W * 0.2, H * 0.25, W * 0.6, H * 0.5); cx.fillRect(W * 0.3, H * 0.1, W * 0.35, H * 0.75); } });
      place(u0 + 3.05, -4.7, 90 + g[2], sofa); place(u0 + w - 3.05, -4.9, -90 + g[2], sofa); place(c + (e - 1) * 0.3, -2.7, 180 - g[2] * 2, bench); place(c - 1.35, -6.9, 6, lounge); place(c + 1.45, -7.0, -9, lounge);
      k.at({ at: [c, 0.05, -4.7], turn: g[2] }, function () { k.group(function () { k.box(-0.9, 0.9, 1.05, 1.18, -1.2, 1.2, blk, { all: true }); [[-0.78, 1.05], [0.78, 1.05], [-0.78, -1.05], [0.78, -1.05]].forEach(function (p) { k.rod([p[0], 0, p[1]], [p[0], 1.05, p[1]], 0.05, blk, { n: 4 }); }); }); });
      [[u0 + 1.65, -4.7, 1.45, 3.7], [u0 + w - 1.65, -4.9, 1.45, 3.7]].forEach(function (p) { shade(k, box4(p[0] - p[2], p[0] + p[2], p[1] - p[3], p[1] + p[3]), 0.3, 0.075); }); shade(k, box4(c - 2.3, c + 2.3, -2.6, -0.9), 0.3, 0.075); shade(k, box4(c - 2.5, c + 2.6, -9.0, -6.9), 0.25, 0.075); shade(k, box4(c - 0.8, c + 0.8, -5.8, -3.6), 0.25, 0.075);
    });
    stool(10.0, -0.75); stool(17.6, -0.9); stool(35.3, -0.8); urn(14.4, -1.4, 2.55, 0); urn(14.5, -4.5, 2.2, 1); urn(29.6, -1.5, 2.2, 1); urn(32.0, -1.2, 2.6, 0); urn(30.9, -4.8, 2.4, 1);
  });

  // ---------- The playground before the library's brick wing, seen from the walk of the mall (its long south edge). Measured on a satellite picture and one photograph.
  // Inside its band of pale concrete the pad is 90 by 35 ft; everything below is given in feet from the pad's own front left corner
  T.model("playground", { w: 92.6, h: 20.6, d: 37.6 }, function (k) {
    k.plot = NONE; var post = M.paint("#6a6c69", { rough: 0.5, grime: 0.3 }), blue = M.paint("#2f699c", { rough: 0.55, grime: 0.3 }), board = M.paint("#2f79ab", { rough: 0.55, grime: 0.35 }), green = M.paint("#4a8144", { rough: 0.5, grime: 0.35 }), leaf = M.paint("#587f49", { rough: 0.55, grime: 0.3 }), gray = M.paint("#74787a", { rough: 0.6, grime: 0.35 }), mesh = M.paint("#23282b", { rough: 0.8 }), dark = M.paint("#1e3322", { rough: 0.9 }), rope = M.paint("#2f6f9f", { rough: 0.8 }), lime = M.paint("#7da045", { rough: 0.5, grime: 0.3 }), band = M.pave("#8f897d", { kind: "asphalt" });
    k.at({ at: [1.3, 0, -1.3] }, function () {
      // the pad: gray-green rubber crumbs, blue-gray along two edges, dark blue rounds where children land, and the dark at the foot of things
      k.sign({ u: 0, y: 0, w: 90, h: 35, o: 0, thick: 0, back: "#445d45", color: "#3f5660", cell: 7, plane: function (a, b) { return [a, 0.045, -b]; }, draw: function (c, W, H) {
        var s = W / 90, r = T.random(7), i; function X(u) { return u * s; } function Y(b) { return H - b * s; } function disc(u, b, q, col, f) { c.fillStyle = col; c.beginPath(); c.ellipse(X(u), Y(b), q * s, q * s * (f || 1), 0, 0, TAU); c.fill(); }
        c.fillStyle = "#3f5660"; c.fillRect(0, 0, W, H); c.fillStyle = "#456145"; c.beginPath(); c.moveTo(X(0), Y(26)); c.bezierCurveTo(X(10), Y(33), X(24), Y(25), X(38), Y(29)); c.bezierCurveTo(X(52), Y(34), X(66), Y(27), X(78), Y(30)); c.bezierCurveTo(X(86), Y(31), X(90), Y(24), X(90), Y(16)); c.lineTo(X(90), Y(0)); c.lineTo(X(58), Y(0)); c.bezierCurveTo(X(46), Y(7), X(34), Y(3), X(22), Y(7)); c.bezierCurveTo(X(12), Y(10), X(6), Y(4), X(0), Y(9)); c.closePath(); c.fill();
        [[54.3, 7.6, 4.6], [76.5, 13, 8.3], [46.6, 21.6, 3.7], [60, 31.7, 2.5], [81, 29.6, 3.0]].forEach(function (q) { disc(q[0], q[1], q[2], "#2b3d57"); }); [[48, 13.4, 2.4], [62, 4.4, 2.3]].forEach(function (q) { disc(q[0], q[1], q[2], "#536f54"); });
        for (i = 0; i < 900; i++) { c.fillStyle = i % 3 ? "rgba(20,28,30,0.20)" : "rgba(170,186,176,0.15)"; c.fillRect(r() * W, r() * H, 1, 1); }
        [[57.5, 19.3, 5.6, 0.14], [57.5, 19.3, 4.9, 0.20], [57.5, 19.3, 4.2, 0.22], [76.5, 13, 3.4, 0.16], [61.6, 11.2, 3.0, 0.14], [61.6, 11.2, 2.2, 0.14], [1.9, 5.3, 0.75, 0.3], [38.1, 5.3, 0.75, 0.3], [1.9, 29.6, 0.75, 0.3], [38.5, 29.7, 0.75, 0.3], [50.5, 21.6, 2.3, 0.16], [42.5, 7, 1.4, 0.25], [30.4, 24, 1.1, 0.25]].forEach(function (q) { disc(q[0], q[1], q[2], "rgba(8,10,12," + q[3] + ")", q[2] > 10 ? 0.8 : 1); });
      } });
      [[-1.3, 91.3, 0, 1.3], [-1.3, 91.3, -36.3, -35], [-1.3, 0, -35, 0], [90, 91.3, -35, 0]].forEach(function (b) { flat(k, b[0], b[1], b[2], b[3], 0.05, band, 8); }); k.face([-1.3, 0, 1.3], [91.3, 0, 1.3], [91.3, 0.05, 1.3], [-1.3, 0.05, 1.3], band, { cell: 9 });

      // the two sails, a lime and a blue triangle with hollow edges, between four thick posts
      [[1.9, -29.6], [38.5, -29.7], [1.9, -5.3], [38.1, -5.3]].forEach(function (p) { k.lathe([[0.33, 0], [0.33, 13.0], [0.24, 13.12], [0, 13.14]], p[0], p[1], post, { n: 8 }); });
      function sail(A, B, C, m) {                             // A, B, C anticlockwise from above
        var n = 7, L = [], i, j, s = 0.085, ab = sub(B, A), l = long(ab); function at(a, b, c) { function e(x, y, P, Q, R) { return mul(sub(P, mix(Q, R, 0.5)), 4 * x * y * s); } var p = add(add(mul(A, a), mul(B, b)), mul(C, c)); p = add(p, e(b, c, A, B, C)); p = add(p, e(c, a, B, C, A)); p = add(p, e(a, b, C, A, B)); p[1] -= 2.4 * a * b * c * 9 / 3; return p; }
        [1, -1].forEach(function (f) {
          var ix = [], nn = cross(sub(B, A), sub(C, A)); nn = mul(nn, f / long(nn)); for (i = 0; i <= n; i++) { ix.push([]); for (j = 0; j <= n - i; j++) { var c = i / n, b = j / n, a = 1 - b - c, p = at(a, b, c), q = sub(p, A), x = (q[0] * ab[0] + q[2] * ab[2]) / l, y = (q[0] * -ab[2] + q[2] * ab[0]) / l; ix[i].push(k.vert(f > 0 ? p : add(p, [0, -0.05, 0]), nn, m, [1.6 + x * 0.9, y])); } }
          for (i = 0; i < n; i++) for (j = 0; j < n - i; j++) { var v = [ix[i][j], ix[i][j + 1], ix[i + 1][j]], w = j < n - i - 1 ? [ix[i][j + 1], ix[i + 1][j + 1], ix[i + 1][j]] : null; if (f < 0) { v.reverse(); if (w) w.reverse(); } k.tri(v[0], v[1], v[2]); if (w) k.tri(w[0], w[1], w[2]); }
        });
      }
      sparse(k, 5, function () { sail([3.0, 11.2, -7.0], [36.6, 10.4, -29.0], [3.1, 12.4, -28.4], M.cloth("#a6b97e", { through: 0.5 })); sail([5.6, 9.9, -6.0], [36.8, 12.2, -6.2], [36.6, 11.6, -27.0], M.cloth("#4f75b0", { through: 0.5 })); });
      sparse(k, 5, function () { [[[1.9, 11.4, -5.3], [3.0, 11.2, -7.0]], [[38.5, 10.5, -29.7], [36.6, 10.4, -29.0]], [[1.9, 12.7, -29.6], [3.1, 12.4, -28.4]], [[1.9, 10.0, -5.3], [5.6, 9.9, -6.0]], [[38.1, 12.6, -5.3], [36.8, 12.2, -6.2]], [[38.5, 11.9, -29.7], [36.6, 11.6, -27.0]]].forEach(function (r) { k.rod(r[0], r[1], 0.045, mesh, { n: 3 }); }); });

      // the tower: eight posts, three floors, sides of blue bars with green and gray panels and dark mesh between them
      var x0 = 53.9, x1 = 61.1, z0 = -23.5, z1 = -15.1, LV = [0.3, 5.2, 10.4, 15.7, 18.9], SIDES = [{ p: [x0, z1], d: [1, 0], n: [0, 1], L: x1 - x0 }, { p: [x1, z1], d: [0, -1], n: [1, 0], L: z1 - z0 }, { p: [x1, z0], d: [-1, 0], n: [0, -1], L: x1 - x0 }, { p: [x0, z0], d: [0, 1], n: [-1, 0], L: z1 - z0 }];
      function on(s, a, y, off) { return [s.p[0] + s.d[0] * a + s.n[0] * off, y, s.p[1] + s.d[1] * a + s.n[1] * off]; }
      function bar(s, a, y, b, z, w, off, m) { var da = b - a, dy = z - y, l = Math.sqrt(da * da + dy * dy), ea = -dy / l * w / 2, ey = da / l * w / 2; k.face(on(s, a - ea, y - ey, off), on(s, b - ea, z - ey, off), on(s, b + ea, z + ey, off), on(s, a + ea, y + ey, off), m, { cell: 6 }); }
      function tri(s, P, off, m) { var v = P.map(function (p) { return k.vert(on(s, p[0], p[1], off), [s.n[0], 0, s.n[1]], m); }); k.tri(v[0], v[1], v[2]); }
      // what fills a field: which half is a panel (1 to 4: the corner it leans in, anticlockwise from the lower left; 0: none), in which color, and mesh in the rest
      function field(s, a, b, y, z, kind, m) {
        var c = [[a, y], [b, y], [b, z], [a, z]], q = 0.10, i, n; bar(s, a, z, b, z, 0.34, 0.10, blue); if (y < 1) bar(s, a, y, b, y, 0.26, 0.10, blue); bar(s, a + 0.2, y, a + 0.2, z, 0.19, 0.09, blue); bar(s, b - 0.2, y, b - 0.2, z, 0.19, 0.09, blue); for (i = 1; i < 8; i++) bar(s, lerp(a, b, i / 8), y, lerp(a, b, i / 8), z, 0.085, 0.02, mesh); for (i = 1; i < 7; i++) bar(s, a, lerp(y, z, i / 7), b, lerp(y, z, i / 7), 0.075, 0.03, mesh);
        if (!kind) { bar(s, a + 0.2, y, b - 0.2, z, 0.22, 0.09, blue); return; } if (kind === 5) { k.face(on(s, a + 0.2, y, 0.05), on(s, b - 0.2, y, 0.05), on(s, b - 0.2, z, 0.05), on(s, a + 0.2, z, 0.05), m, { cell: 6 }); return; }
        n = kind - 1; tri(s, [c[(n + 3) % 4], c[n], c[(n + 1) % 4]], 0.05, m); bar(s, c[(n + 3) % 4][0], c[(n + 3) % 4][1], c[(n + 1) % 4][0], c[(n + 1) % 4][1], 0.24, 0.11, blue);
        for (i = 0; i < 5; i++) { var g = c[n], h = c[(n + 2) % 4], t = 0.12 + i * 0.13, u = lerp(g[0], h[0], t), l = (1 - t - 0.14) * (h[1] - g[1]); if (m === gray) { if (i < 3) bar(s, lerp(g[0], h[0], 0.12 + i * 0.12), lerp(g[1], h[1], 0.14), lerp(g[0], h[0], 0.12 + i * 0.12) + 0.5, lerp(g[1], h[1], 0.40), 0.12, 0.075, blue); } else bar(s, u, g[1] + (h[1] - g[1]) * 0.08, u, g[1] + (h[1] - g[1]) * 0.08 + l, 0.10, 0.075, dark); }
      }
      k.group(function () {
        [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, z1], [(x0 + x1) / 2, z0], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]].forEach(function (p) { k.rod([p[0], 0, p[1]], [p[0], 18.75 + (x1 - p[0]) * 0.10, p[1]], 0.19, post, { n: 6 }); });
        [5.0, 10.2, 15.5].forEach(function (y) { k.box(x0, x1, y, y + 0.16, z0, z1, mesh, { all: true, cell: 4 }); }); [[55.4, -17.2], [59.4, -21.0]].forEach(function (p, i) { k.rod([p[0], 0, p[1]], [p[0], 18.4, p[1]], 0.13, i ? blue : leaf, { n: 5 }); }); [[1, 5.2, 9.6], [-1, 10.4, 14.8]].forEach(function (r) { for (var i = 0; i < 5; i++) k.rod([57.5 + r[0] * (i - 2) * 1.0, lerp(r[1], r[2], i / 4), -20.6], [57.5 + r[0] * (i - 2) * 1.0, lerp(r[1], r[2], i / 4), -18.4], 0.07, i % 2 ? leaf : blue, { n: 3 }); });
      });
      // seen from outside, left bay then right bay, from the ground up. front (south), right (east), back, left (west)
      var F = [[[4, gray], [2, leaf], [1, gray], [0, 0], [5, leaf], [3, gray], [5, leaf], [1, leaf]], [[2, gray], [0, 0], [1, leaf], [3, gray], [0, 0], [4, leaf], [2, gray], [0, 0]], [[0, 0], [0, 0], [2, gray], [0, 0], [0, 0], [1, leaf], [0, 0], [3, leaf]], [[9, 0], [3, leaf], [2, gray], [3, leaf], [9, 0], [0, 0], [0, 0], [4, leaf]]];
      sparse(k, 2.6, function () { SIDES.forEach(function (s, e) { for (var b = 0; b < 2; b++) for (var v = 0; v < 4; v++) { var f = F[e][b * 4 + v]; if (f[0] === 9) { bar(s, b ? s.L / 2 : 0, LV[v + 1], b ? s.L : s.L / 2, LV[v + 1], 0.26, 0.10, blue); continue; } field(s, b ? s.L / 2 + 0.05 : 0.05, b ? s.L - 0.05 : s.L / 2 - 0.05, v ? LV[v] : 0.3, LV[v + 1], f[0], f[1]); } }); });
      // its roof, corrugated and light blue, deep blue below, falling a little to the right
      k.group(function () { var a = 53.1, b = 61.9, c = -23.9, d = -14.7, h = 20.1, l = 19.0, n = 16, i, top = M.metal("#7ea6c0", { rib: 0.55, rough: 0.5 }); k.face([a, h, d], [b, l, d], [b, l, c], [a, h, c], top, { cell: 4 }); k.face([a, h - 0.25, c], [b, l - 0.25, c], [b, l - 0.25, d], [a, h - 0.25, d], M.paint("#2a5a8c", { rough: 0.7 }), { cell: 4 }); [[a, h, d, b, l, d], [b, l, c, a, h, c], [a, h, c, a, h, d], [b, l, d, b, l, c]].forEach(function (e) { k.face([e[0], e[1] - 0.27, e[2]], [e[3], e[4] - 0.27, e[5]], [e[3], e[4] + 0.02, e[5]], [e[0], e[1] + 0.02, e[2]], blue, { cell: 4 }); }); });

      // the closed green slide: out of the third floor, once round, and out low toward the front left
      var S = [[59.8, 12.1, -16.6], [59.5, 11.5, -13.4], [59.6, 10.7, -11.4], [60.4, 9.7, -9.6], [62.0, 8.8, -8.9], [63.6, 7.9, -9.8], [64.0, 7.0, -11.6], [63.0, 6.1, -13.1], [61.2, 5.0, -13.5], [59.2, 3.8, -12.8], [57.3, 2.7, -11.6], [55.9, 1.95, -10.6]];
      sparse(k, 2.4, function () {
        k.tube(S, 1.22, green, { n: 10, caps: false }); [1, 2.6, 4.2, 5.8, 7.6, 9.4, 10.95].forEach(function (t) { var i = Math.floor(t), p = mix(S[i], S[Math.min(11, i + 1)], t - i), d = sub(S[Math.min(11, i + 1)], S[i]); d = mul(d, 0.09 / long(d)); k.tube([sub(p, d), p, add(p, d)], function (q) { return Math.abs(q - 0.5) < 0.3 ? 1.36 : 1.24; }, green, { n: 10, caps: false }); });
        // the open mouth, dark inside, and the wide scoop one slides out on
        var e = S[11], f = sub(S[11], S[10]), h = [f[0], 0, f[2]], g, up = [0, 1, 0], v, i, P = [], c, ring = []; f = mul(f, 1 / long(f)); h = mul(h, 1 / long(h)); g = [-h[2], 0, h[0]]; v = cross(g, f); if (v[1] < 0) v = mul(v, -1); c = k.vert(add(e, mul(f, -0.04)), f, dark);
        for (i = 0; i < 10; i++) { var a = i / 10 * TAU; ring.push(k.vert(add(add(add(e, mul(f, -0.04)), mul(g, Math.cos(a) * 1.2)), mul(v, Math.sin(a) * 1.2)), f, dark)); } for (i = 0; i < 10; i++) { k.tri(c, ring[(i + 1) % 10], ring[i]); }
        [[e, 1.24, v, 0.35, 1], [add(e, mul(f, 0.7)), 1.40, v, 0.10, 0.92], [add(add(e, mul(f, 0.7)), mul(h, 0.9)), 1.58, up, -0.05, 0.66], [add(add(e, mul(f, 0.7)), mul(h, 1.5)), 1.62, up, -0.25, 0.62]].forEach(function (r, n) { var row = []; for (i = 0; i <= 8; i++) { var a = lerp(Math.PI - r[3], TAU + r[3], i / 8); row.push(add(add(r[0], mul(g, Math.cos(a) * r[1])), mul(r[2], Math.sin(a) * r[1] * r[4] - (n > 1 ? 0.10 : 0)))); } P.push(row); }); skin(k, P, green);
        [[62.0, 7.7, -8.9], [63.7, 6.7, -10.1], [60.5, 8.5, -9.5], [58.8, 2.6, -12.4], [55.7, 0.40, -10.4]].forEach(function (p) { k.rod([p[0], 0, p[2]], p, 0.10, green, { n: 4 }); });
      });
      // the short open slide beside it: two lanes and a hood; the blue climbing board with its holds
      sparse(k, 2.6, function () {
        var R = [[54.0, 5.3], [52.6, 5.0], [51.0, 3.5], [49.3, 1.9], [48.0, 1.15], [46.9, 1.05]], w = [-23.3, -23.2, -22.7, -21.75, -21.55, -21.35, -20.4, -19.9, -19.8], hy = [0.55, 0.5, 0, 0, 0.32, 0, 0, 0.5, 0.55]; skin(k, R.slice().reverse().map(function (r) { return w.map(function (o, j) { return [r[0], r[1] + hy[j], o]; }); }), green, { flip: false }); [-23.3, -19.8].forEach(function (o) { k.tube([[53.9, 5.3, o], [53.4, 8.0, o + (o < -21 ? 0.4 : -0.4)], [53.6, 8.6, -21.55]], 0.16, green, { n: 5, caps: false }); }); k.face([53.5, 7.4, -22.9], [53.5, 7.4, -20.2], [53.6, 8.6, -20.7], [53.6, 8.6, -22.4], leaf); k.rod([48.2, 0, -21.5], [48.2, 1.1, -21.5], 0.13, green, { n: 5 });
        k.face([52.7, 0.05, -18.8], [52.7, 0.05, -15.5], [53.8, 5.1, -15.5], [53.8, 5.1, -18.8], board, { cell: 3 }); for (var i = 0; i < 11; i++) { var t = 0.10 + (i * 0.37) % 0.85, o = -18.4 + (i * 1.27) % 2.6, u = lerp(52.7, 53.8, t), y = lerp(0.05, 5.1, t); k.ball([u - 0.06, y, o], [0.10, 0.16, 0.16], M.paint("#55504a"), { n: 5 }); }
      });

      // the climbing net: three steel hoops leaning through one another, green balls where they cross, a web of blue rope inside
      var C = [76.5, 5.75, -13], r = 6.15, th = 63 * Math.PI / 180, N = [], H = [], i, j; for (i = 0; i < 3; i++) { var g = (i * 120 + 25) * Math.PI / 180, rad = [Math.sin(g), 0, Math.cos(g)], e1 = [Math.cos(g), 0, -Math.sin(g)], e2 = [-rad[0] * Math.cos(th), Math.sin(th), -rad[2] * Math.cos(th)]; H.push([e1, e2]); N.push(cross(e1, e2)); }
      sparse(k, 3, function () {
        H.forEach(function (h) { var p = [], a; for (j = 0; j <= 18; j++) { a = j / 18 * TAU; p.push(add(C, add(mul(h[0], Math.cos(a) * r), mul(h[1], Math.sin(a) * r)))); } k.tube(p, 0.21, post, { n: 5, caps: false }); });
        [[0, 1], [1, 2], [2, 0]].forEach(function (q) { var d = cross(N[q[0]], N[q[1]]); d = mul(d, r / long(d)); [add(C, d), sub(C, d)].forEach(function (p) { k.ball(p, 0.42, green, { n: 7 }); }); }); H.forEach(function (h) { k.ball(add(C, mul(h[1], -r + 0.12)), 0.40, green, { n: 7 }); k.ball(add(C, mul(h[1], r)), 0.36, green, { n: 6 }); });
        var LEV = [[0.7, 0.9], [2.5, 3.2], [5.2, 4.5], [7.9, 3.7], [10.2, 1.5]], K = 10, Q = LEV.map(function (l, e) { var row = []; for (j = 0; j < K; j++) { var a = (j + (e % 2) * 0.5) / K * TAU; row.push([C[0] + Math.sin(a) * l[1], l[0] + 0.35 * Math.sin(j * 2.3 + e), C[2] + Math.cos(a) * l[1]]); } return row; });
        function cord(a, b, w) { var d = sub(b, a), m = mix(a, b, 0.5), n = [m[0] - C[0], (m[1] - C[1]) * 0.4, m[2] - C[2]], s = cross(d, n), l = long(s) || 1; s = mul(s, w / l); k.face(add(a, s), add(b, s), sub(b, s), sub(a, s), rope, { cell: 9 }); }
        for (i = 0; i < 5; i++) for (j = 0; j < K; j++) { if (i && i < 4) cord(Q[i][j], Q[i][(j + 1) % K], 0.045); if (i < 4) { cord(Q[i][j], Q[i + 1][j], 0.045); cord(Q[i][j], Q[i + 1][(j + (i % 2 ? 1 : K - 1)) % K], 0.045); } if (i === 2 && j % 2) cord(Q[i][j], [C[0], C[1], C[2]], 0.04); }
      });

      // stepping mushrooms, balance pipes, the low swing, a spring rider, the picture board
      sparse(k, 2.6, function () {
        [[69.2, 22.4, 1.0], [71.1, 21.3, 1.5], [69.5, 19.7, 1.9], [70.3, 17.9, 1.3], [72.1, 16.0, 1.7], [69.7, 15.6, 0.9]].forEach(function (p) { k.rod([p[0], 0, -p[1]], [p[0], p[2] - 0.2, -p[1]], 0.13, post, { n: 5 }); k.lathe([[0.22, p[2] - 0.36], [0.66, p[2] - 0.10], [0.66, p[2]], [0, p[2] + 0.02]], p[0], -p[1], green, { n: 8 }); });
        k.tube([[59.0, 0, -27.2], [59.2, 1.5, -26.9], [62.5, 1.9, -27.6], [66.0, 1.7, -26.0], [68.7, 1.4, -23.8], [68.9, 0, -23.5]], 0.14, leaf, { n: 5, caps: false }); [[71.6, 82.5, 2.6], [71.6, 82.5, 1.6]].forEach(function (b) { k.rod([b[0], b[2], -26.7], [b[1], b[2], -26.7], 0.10, leaf, { n: 4 }); }); [71.8, 77.0, 82.3].forEach(function (u) { k.rod([u, 0, -26.7], [u, 2.7, -26.7], 0.12, leaf, { n: 5 }); });
        k.tube([[40.3, 0, -32.0], [40.5, 3.7, -32.0], [48.6, 3.7, -32.0], [48.8, 0, -32.0]], 0.13, lime, { n: 5, caps: false }); k.rod([44.6, 0, -32.0], [44.6, 3.7, -32.0], 0.11, lime, { n: 5 }); [42.2, 46.8].forEach(function (u) { k.box(u - 0.8, u + 0.8, 1.2, 1.32, -32.4, -31.6, board, { all: true }); [-0.7, 0.7].forEach(function (d) { k.rod([u + d, 1.3, -32], [u + d, 3.7, -32], 0.03, mesh, { n: 3 }); }); });
        k.lathe([[0.30, 0], [0.24, 0.9], [0.95, 1.2], [1.15, 1.6], [0.8, 1.7], [0, 1.45]], 30.4, -24, board, { n: 9 });
      });
      k.at({ at: [42.5, 0, -7], turn: -42 }, function () { var y = M.paint("#b39347", { rough: 0.6, grime: 0.35 }); k.group(function () { k.box(-1.5, 1.5, 0.12, 4.0, -0.42, 0, y, { all: true, skip: "bottom" }); }); k.sign({ u: -1.18, y: 0.50, w: 2.36, h: 3.12, o: 0.012, thick: 0, back: "#6d5a48", color: "#c9c0a4", res: 30, draw: function (c, w, h) { c.fillStyle = "#5e4c3d"; c.fillRect(0, 0, w, h); c.fillStyle = "#b9b092"; c.beginPath(); c.ellipse(w * 0.5, h * 0.43, w * 0.36, h * 0.34, 0, 0, TAU); c.fill(); c.fillStyle = "#48707f"; c.fillRect(w * 0.42, h * 0.22, w * 0.16, h * 0.17); c.fillStyle = "#6e6a62"; c.beginPath(); c.ellipse(w * 0.5, h * 0.46, w * 0.10, h * 0.08, 0, 0, TAU); c.fill(); c.fillStyle = "#7b4a3b"; c.fillRect(w * 0.12, h * 0.74, w * 0.10, h * 0.05); c.fillRect(w * 0.74, h * 0.77, w * 0.12, h * 0.05); c.fillStyle = "#a99f83"; c.fillRect(w * 0.2, h * 0.86, w * 0.6, h * 0.035); } }); });
    });
  });

  // ---------- The empty lot at 109 South Gilbert Street, only what stands at its back: the street wall of a cellar whose house is gone, 101 ft of rubble, plaster and
  // brick with signs painted on it in red like old rock art, a white band at its foot (smooth at the left, small tiles from u 32 on), and the yard above behind a green net.
  // The lawn before it (76 ft of it, to the walk) belongs to the map
  T.model("basement-ruin", { w: 101, h: 14.4, d: 29.6 }, function (k) {
    k.plot = NONE; var O = -1.15, i, stone1 = M.stone("#938e85", { h: 0.5, long: 2.6, relief: 0.6 }), stone2 = M.stone("#a09b8f", { h: 0.62, long: 2.8, relief: 0.6 }), pale = M.stone("#a8a294", { h: 0.74, long: 2.4, relief: 0.6 }), lid = M.stone("#989285", { h: 3.2, long: 6, relief: 0.5 }), big = M.stone("#9c9687", { h: 3.2, long: 6, relief: 0.95 }), plas = M.pave("#94948f", { kind: "asphalt" }), plas2 = M.pave("#9b9a95", { kind: "asphalt" }), tan = M.pave("#8d8577", { kind: "asphalt" }), tan2 = M.pave("#837b6d", { kind: "asphalt" }), brick = M.brick("#84503f", { h: 0.24, long: 3, vary: 0.8, mortar: 0.3 }), cmu = M.brick("#827e73", { h: 0.66, long: 4, vary: 0.25, mortar: 0.25 }), white = M.paint("#b2b1ab", { rough: 0.85, grime: 0.6 }), whiteTop = M.paint("#9a988f", { rough: 0.9, grime: 0.6 }), soil = M.grass("#4f4336", { leaves: 0.2 }), yard = M.pave("#6e6a61", { kind: "asphalt" }), hole = M.paint("#2c2a26", { rough: 1 }), RED = "#74302b";
    pane(0.2, 100.6, 2.0, 9.95, hole, O - 0.5, 9);           // dark behind every gap
    function pane(u0, u1, y0, y1, m, o, c) { o = o === undefined ? O : o; k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m, { cell: c || 5 }); }
    // stones left bare: a rough skin that stands a little before or behind the plaster, its upper edge broken
    function rubble(u0, u1, y0, y1, m, o, rag, jag) {
      var n = Math.max(2, Math.round((u1 - u0) / 1.3)), r = Math.max(2, Math.round((y1 - y0) / 1.5)), P = [], a, b; for (b = 0; b <= r; b++) { var row = []; for (a = 0; a <= n; a++) row.push([lerp(u0, u1, a / n) + (a % n ? k.between(-0.2, 0.2) : 0), lerp(y0, y1, b / r) + (b === r ? k.between(-(rag || 0.1), rag || 0.1) : b ? k.between(-0.2, 0.2) : 0), o + (jag === undefined ? 0.14 : jag) * k.between(-1, 1)]); P.push(row); }
      var sh = k.rnd() * 9, J = P.map(function (row) { return row.map(function (p) { return [p[0] + sh + k.between(-0.45, 0.45), p[1] + sh + k.between(-0.24, 0.24) + 0.16 * Math.sin(p[0] * 1.3)]; }); }); sparse(k, 3, function () { skin(k, P, m, { uv: function (i, j) { return J[i][j]; } }); });      // its courses wander up and down
    }
    // the wall from left to right
    for (i = 0; i < 7; i++) block(k, [[0.05, O + 0.5 - i * 0.05], [1.5 - i * 0.13, O + 0.45 - i * 0.05], [1.5 - i * 0.13, O - 0.8], [0.05, O - 0.8]], 1.36, { y: i * 1.38, side: big, top: lid, jig: 0.16, edge: 0.14 }); rubble(0.8, 6.6, 3.6, 10.1, stone1, O, 0.25); pane(6.6, 9.3, 3.6, 8.5, brick, O - 0.12); rubble(6.5, 9.4, 8.4, 10.0, stone1, O - 0.02, 0.3); pane(9.3, 16.4, 3.6, 9.3, tan); pane(16.4, 20.8, 3.6, 7.7, white, O - 0.02); pane(16.4, 20.8, 7.7, 9.3, tan); rubble(9.3, 20.8, 9.2, 10.2, stone2, O + 0.02, 0.25, 0.08);
    rubble(20.8, 24.4, 3.6, 10.15, stone2, O - 0.10, 0.3, 0.1); pane(24.4, 28.6, 3.6, 8.9, tan2, O + 0.04); rubble(24.4, 28.6, 8.8, 9.9, stone1, O, 0.3); rubble(28.6, 31.7, 3.6, 10.1, pale, O - 0.05, 0.3); rubble(31.7, 32.5, 0, 10.0, stone1, O - 0.10, 0.2, 0.1); pane(32.5, 36.6, 3.0, 8.4, tan2, O + 0.02); pane(32.5, 36.6, 8.4, 9.6, hole, O - 0.35); rubble(32.4, 36.7, 9.3, 10.0, stone1, O - 0.02, 0.2);
    pane(36.6, 48.3, 3.0, 9.1, plas2); pane(48.3, 52.9, 3.0, 9.95, tan, O + 0.05); pane(52.9, 73.0, 3.0, 8.9, plas); rubble(73.0, 74.0, 3.0, 9.6, stone1, O - 0.18, 0.2, 0.12); pane(74.0, 82.6, 3.0, 8.9, plas2); pane(82.6, 87.5, 3.0, 4.8, plas2); pane(82.6, 87.5, 4.8, 9.4, cmu, O + 0.07); rubble(82.5, 87.6, 9.35, 10.15, stone2, O + 0.02, 0.15, 0.06); pane(87.5, 98.2, 3.0, 8.9, plas);
    [[36.6, 48.3], [52.9, 73.0], [74.0, 82.6], [87.5, 98.2]].forEach(function (r) { rubble(r[0], r[1], 8.8, 10.2, stone2, O + 0.07, 0.24, 0.10); }); (function () { var v = [[93.9, 3.05], [97.0, 3.05], [97.0, 6.3]].map(function (p) { return k.vert([p[0], p[1], O + 0.03], [0, 0, 1], M.paint("#6f6248", { rough: 0.9, grime: 0.4 })); }); k.tri(v[0], v[1], v[2]); })();
    // big split stones hold its right end, a few lie broken off at its left
    for (var by = 0, bh, bm; by < 9.6; by += bh) { bh = k.between(0.55, 1.05); bm = 99.6 + k.between(-0.7, 0.7); [[98.15, bm - 0.04], [bm + 0.04, 101 - k.between(0, 0.8)]].forEach(function (e) { var f = O + k.between(0.15, 0.75); block(k, [[e[0], f], [e[1], f - 0.05], [e[1] - k.between(0, 0.3), O - 1.4], [e[0], O - 1.4]], bh - 0.03, { y: by, side: big, top: lid, jig: 0.12, edge: 0.13, skip: [2] }); }); }
    [[0.2, 0, 1.7, 0.9], [1.7, 0.0, 1.2, 0.7], [0.4, 0.88, 1.1, 0.7]].forEach(function (b) { block(k, [[b[0], O + 1.0], [b[0] + b[2], O + 1.05], [b[0] + b[2], O + 0.2], [b[0], O + 0.2]], b[3], { y: b[1], side: big, top: lid, jig: 0.12, edge: 0.12 }); });

    // the white band: smooth and painted, with a dark ledge, then a strip of brick, then the tiles
    pane(1.4, 31.6, 0, 3.6, white, O + 0.32, 6); k.face([1.4, 3.6, O + 0.32], [31.6, 3.6, O + 0.32], [31.6, 3.66, O - 0.1], [1.4, 3.66, O - 0.1], hole, { cell: 6 }); k.box(1.3, 31.7, 3.58, 3.70, O + 0.2, O + 0.40, whiteTop, { all: true, cell: 6 });
    k.face([32.5, 3.05, O + 0.25], [98.2, 3.05, O + 0.25], [98.2, 3.12, O - 0.1], [32.5, 3.12, O - 0.1], whiteTop, { cell: 6 }); k.sign({ u: 32.5, y: 0, w: 65.7, h: 3.06, o: O + 0.25, thick: 0, back: "#b2b3b0", color: "#4a4c4d", res: 15, cell: 6, draw: function (c, w, h) {
      var s = w / 65.7, x, y, r = T.random(11); c.fillStyle = "#b2b3b0"; c.fillRect(0, 0, w, h); for (x = 0; x < w; x += 5) for (y = 11; y < h; y += 5) { var v = r(); if (v < 0.09) { c.fillStyle = v < 0.05 ? "#5b5e60" : "#a0a2a1"; c.fillRect(x + 1, y, v < 0.05 ? 2 : 4, v < 0.05 ? 2 : 4); } }
      c.fillStyle = "#54585a"; for (x = 0; x < w; x += 4) { c.fillRect(x, 3, 2, 2); c.fillRect(x + 2, 8, 2, 2); } for (x = 5; x < w; x += 12) for (y = 17; y < h - 3; y += 11) c.fillRect(x + (y % 2 ? 0 : 6), y, 2, 2);
      c.fillStyle = "#6f7374"; [20.0, 35.6, 38.6, 41.6, 62.5].forEach(function (u) { c.fillRect(u * s, 0, 1, h); c.fillRect(u * s + 3, 0, 1, h); }); c.fillStyle = "rgba(94,86,70,0.45)"; c.fillRect(0, h - 4, w, 4); for (x = 0; x < 26; x++) { c.fillStyle = "rgba(88,84,74,0.16)"; c.fillRect(r() * w, h * 0.2, 1 + r() * 2, h * (0.2 + r() * 0.6)); }
    } });
    // stains and scars on the smooth part and on the plaster, then the paintings
    function paint(u, y, w, h, o, draw) { k.sign({ u: u, y: y, w: w, h: h, o: o, thick: 0, cut: true, color: RED, res: 26, cell: 6, draw: function (c, W, H) { var s = W / w; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = RED; c.fillStyle = RED; draw(c, s, function (x) { return (x - u) * s; }, function (b) { return H - (b - y) * s; }); } }); }
    function path(c, X, Y, l) { c.beginPath(); l.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](X(p[0]), Y(p[1])); }); c.stroke(); }
    function ring(c, X, Y, s, u, y, r, x) { c.beginPath(); c.arc(X(u), Y(y), r * s, 0, TAU); c.stroke(); if (x) { path(c, X, Y, [[u - r, y], [u + r, y]]); path(c, X, Y, [[u, y - r], [u, y + r]]); } }
    function wave(c, X, Y, u, y, l, n, a) { var p = [], i; for (i = 0; i <= n * 4; i++) p.push([u + l * i / (n * 4), y + a * Math.sin(i / 4 * TAU)]); path(c, X, Y, p); }
    paint(9.6, 3.9, 11.0, 4.2, O + 0.035, function (c, s, X, Y) {
      c.lineWidth = s * 0.13; ring(c, X, Y, s, 10.5, 5.9, 0.78, 1); path(c, X, Y, [[11.6, 6.6], [11.9, 6.9], [12.2, 6.6], [12.5, 6.9]]); path(c, X, Y, [[12.2, 5.4], [12.7, 6.0], [13.1, 5.4], [13.6, 6.0], [14.0, 5.4]]); path(c, X, Y, [[13.7, 5.3], [14.4, 6.6], [15.1, 5.3], [13.7, 5.3]]); path(c, X, Y, [[13.9, 5.8], [14.9, 5.8]]); path(c, X, Y, [[15.9, 5.2], [15.9, 7.2]]); path(c, X, Y, [[15.4, 6.5], [16.5, 6.5]]);
      c.beginPath(); c.moveTo(X(16.8), Y(5.0)); c.lineTo(X(17.8), Y(5.0)); c.lineTo(X(17.45), Y(6.3)); c.lineTo(X(17.6), Y(7.2)); c.lineTo(X(17.0), Y(7.2)); c.lineTo(X(17.15), Y(6.3)); c.closePath(); c.fill(); c.lineWidth = s * 0.10; path(c, X, Y, [[18.3, 6.9], [18.6, 7.2], [18.9, 6.8], [19.3, 7.1]]); path(c, X, Y, [[18.3, 6.0], [19.0, 6.0]]); path(c, X, Y, [[18.3, 5.6], [18.9, 5.6]]); ring(c, X, Y, s, 19.6, 5.9, 0.25); path(c, X, Y, [[19.6, 5.6], [19.6, 5.0]]);
      wave(c, X, Y, 15.0, 4.45, 1.6, 3, 0.16); wave(c, X, Y, 17.0, 4.4, 1.4, 2, 0.2); path(c, X, Y, [[18.8, 4.2], [18.8, 4.8], [19.3, 4.2], [19.3, 4.8]]); c.fillStyle = "#4a3a34"; for (var i = 0; i < 9; i++) c.fillRect(X(10.2 + i * 0.5), Y(4.35 + 0.1 * (i % 2)), s * 0.16, s * 0.16);
    });
    paint(21.0, 4.0, 3.3, 4.0, O + 0.09, function (c, s, X, Y) { c.strokeStyle = "#5b3a34"; c.lineWidth = s * 0.10; path(c, X, Y, [[22.2, 6.2], [22.2, 7.0], [21.8, 7.6]]); path(c, X, Y, [[22.2, 7.0], [22.6, 7.6]]); wave(c, X, Y, 23.0, 7.0, 1.2, 1, 0.2); path(c, X, Y, [[21.4, 6.8], [21.8, 6.6], [21.4, 6.3]]); path(c, X, Y, [[22.9, 4.4], [22.9, 5.6], [23.5, 5.6], [23.5, 4.4]]); path(c, X, Y, [[21.6, 5.3], [22.3, 5.3]]); path(c, X, Y, [[21.6, 4.9], [22.3, 4.9]]); });
    paint(24.6, 3.9, 3.9, 4.0, O + 0.075, function (c, s, X, Y) { c.lineWidth = s * 0.13; path(c, X, Y, [[25.4, 5.6], [25.4, 7.2]]); path(c, X, Y, [[25.1, 6.8], [25.4, 7.3], [25.7, 6.8]]); [0, 60, 120].forEach(function (a) { a = a * Math.PI / 180; path(c, X, Y, [[27.1 - Math.cos(a) * 0.55, 6.8 - Math.sin(a) * 0.55], [27.1 + Math.cos(a) * 0.55, 6.8 + Math.sin(a) * 0.55]]); }); path(c, X, Y, [[25.0, 4.7], [25.9, 4.7]]); wave(c, X, Y, 26.2, 4.7, 0.9, 1, 0.25); path(c, X, Y, [[27.9, 4.2], [27.9, 4.9], [27.6, 5.3]]); path(c, X, Y, [[27.9, 4.9], [28.2, 5.3]]); c.fillRect(X(26.3), Y(5.7), s * 0.14, s * 0.14); c.fillRect(X(26.8), Y(5.7), s * 0.14, s * 0.14); });
    paint(32.7, 4.0, 3.9, 4.0, O + 0.055, function (c, s, X, Y) { c.strokeStyle = "#6b2f2a"; c.lineWidth = s * 0.11; path(c, X, Y, [[33.0, 6.8], [34.1, 6.8]]); path(c, X, Y, [[33.5, 7.4], [33.5, 5.9], [34.0, 5.9]]); path(c, X, Y, [[33.1, 6.2], [33.1, 7.2]]); path(c, X, Y, [[34.6, 6.9], [35.0, 7.4], [35.5, 6.9]]); [0.35, 0.7, 1.05].forEach(function (r) { c.beginPath(); c.arc(X(36.4), Y(5.7), r * s, Math.PI * 0.95, Math.PI * 1.6); c.stroke(); }); c.fillStyle = "#6b2f2a"; for (var i = 0; i < 14; i++) c.fillRect(X(33.0 + (i % 7) * 0.45), Y(i < 7 ? 5.1 : 4.5), s * 0.22, s * 0.13); });
    paint(36.9, 3.2, 11.2, 4.4, O + 0.035, function (c, s, X, Y) {
      c.lineWidth = s * 0.30; path(c, X, Y, [[37.0, 7.1], [37.5, 7.0], [38.0, 6.3], [38.25, 4.5]]); path(c, X, Y, [[39.7, 7.1], [39.2, 7.0], [38.85, 6.3], [38.75, 4.5]]); c.lineWidth = s * 0.14; ring(c, X, Y, s, 40.1, 5.0, 0.72, 1); var p = [], i; for (i = 0; i <= 40; i++) p.push([42.55 + Math.sin(i / 40 * TAU * 3) * 1.02 * i / 40, 5.05 + Math.cos(i / 40 * TAU * 3) * 1.02 * i / 40]); path(c, X, Y, p);
      c.beginPath(); c.moveTo(X(43.75), Y(3.95)); c.lineTo(X(44.75), Y(3.95)); c.lineTo(X(44.55), Y(4.5)); c.lineTo(X(44.55), Y(6.0)); c.lineTo(X(44.75), Y(6.5)); c.lineTo(X(44.55), Y(7.35)); c.lineTo(X(43.9), Y(7.35)); c.lineTo(X(43.7), Y(6.5)); c.lineTo(X(43.9), Y(6.0)); c.lineTo(X(43.95), Y(4.5)); c.closePath(); c.fill(); c.lineWidth = s * 0.11; [[45.1, 5.2], [45.1, 4.8], [45.1, 4.4]].forEach(function (q, e) { path(c, X, Y, [q, [q[0] + 0.9 + 0.3 * (e % 2), q[1]]]); }); for (i = 0; i < 5; i++) c.fillRect(X(45.0 + i * 0.5), Y(6.6 + (i % 2) * 0.12), s * 0.15, s * 0.15); path(c, X, Y, [[45.9, 6.0], [45.9, 6.9]]); path(c, X, Y, [[47.4, 4.2], [47.4, 6.0], [46.9, 6.7]]); path(c, X, Y, [[47.4, 6.0], [47.8, 6.6]]); [[39.6, 3.8], [39.6, 3.45], [44.3, 3.65]].forEach(function (q) { wave(c, X, Y, q[0], q[1], 1.5, 2, 0.11); });
    });
    paint(48.7, 4.2, 4.0, 3.2, O + 0.085, function (c, s, X, Y) { c.strokeStyle = "#7d3b34"; c.lineWidth = s * 0.13; path(c, X, Y, [[49.6, 4.4], [49.6, 6.2]]); path(c, X, Y, [[49.0, 6.9], [49.6, 5.6], [50.2, 6.9]]); path(c, X, Y, [[49.3, 4.4], [49.9, 4.4]]); [51.3, 51.8, 52.3].forEach(function (u) { path(c, X, Y, [[u, 4.4], [u + 0.18, 5.0], [u, 5.6], [u + 0.18, 6.2], [u, 6.8]]); }); });
    [[0.9, 3.8, 3.8, 3.8, O + 0.20, function (c, s, X, Y) { var r = T.random(3), i, L = [[1.2, 4.0], [1.25, 4.9], [1.5, 5.6], [2.1, 5.9], [2.5, 6.6], [2.9, 7.2], [3.3, 7.0], [3.4, 6.3], [3.9, 5.9], [4.15, 5.2], [3.8, 4.7], [3.95, 4.0]]; c.fillStyle = "#adaea9"; c.beginPath(); L.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](X(p[0]), Y(p[1])); }); c.closePath(); c.fill(); for (i = 0; i < 26; i++) { var e = L[Math.floor(r() * 12)], f = L[Math.floor(r() * 12)], t = r() * 0.2; c.fillStyle = i % 4 ? "#adaea9" : "rgba(84,80,72,0.55)"; c.beginPath(); c.ellipse(X(lerp(e[0], f[0], t) + (r() - 0.5) * 0.2), Y(lerp(e[1], f[1], t) + (r() - 0.5) * 0.2), s * (0.06 + 0.22 * r()), s * (0.03 + 0.10 * r()), r() * 3, 0, TAU); c.fill(); } c.strokeStyle = "rgba(60,58,54,0.7)"; c.lineWidth = s * 0.09; path(c, X, Y, [[1.6, 5.4], [1.9, 4.9], [1.7, 4.3]]); path(c, X, Y, [[3.4, 5.6], [3.2, 4.9], [3.5, 4.4]]); }], [53.4, 4.0, 9.4, 4.4, O + 0.035, function (c, s, X, Y) { [[55.2, 6.0, 1.7, 1.1], [57.4, 6.6, 2.1, 1.2], [59.8, 6.2, 2.2, 1.2], [61.3, 6.8, 1.2, 0.8], [56.4, 5.2, 1.8, 0.8]].forEach(function (e) { c.fillStyle = "rgba(112,146,164,0.40)"; c.beginPath(); c.ellipse(X(e[0]), Y(e[1]), e[2] * s, e[3] * s, 0, 0, TAU); c.fill(); }); }],
      [12, 0.1, 18, 3.3, O + 0.345, function (c, s, X, Y) { var r = T.random(5); for (var i = 0; i < 90; i++) { var u = 21 + (r() + r() - 1) * 6, y = 3.2 - r() * r() * 2.6; c.fillStyle = r() < 0.5 ? "rgba(112,102,90,0.45)" : "rgba(126,106,90,0.35)"; c.beginPath(); c.ellipse(X(u), Y(y), s * (0.05 + 0.24 * r()), s * (0.04 + 0.12 * r()), r() * 3, 0, TAU); c.fill(); } c.fillStyle = "#6d5145"; c.fillRect(X(27.9), Y(1.5), s * 0.7, s * 0.3); c.fillStyle = "rgba(80,76,70,0.5)"; c.fillRect(X(24.8), Y(2.6), 1, s * 2.4); }],
      [36.7, 3.1, 11.5, 5.8, O + 0.018, null], [53.0, 3.1, 11, 5.6, O + 0.018, null], [64, 3.1, 9, 5.6, O + 0.018, null], [74.1, 3.1, 8.4, 5.6, O + 0.018, null], [87.6, 3.1, 10.5, 5.6, O + 0.018, null], [9.4, 3.7, 7, 5.4, O + 0.018, null]].forEach(function (p, e) { paint(p[0], p[1], p[2], p[3], p[4], p[5] || function (c, s, X, Y) {      // plaster smeared on by hand over the stones: long level strokes, cracks and pale scars
      var r = T.random(20 + e), i, x, y, W = p[2] * s, H = p[3] * s; for (i = 0; i < 150; i++) { var v = r(); c.fillStyle = v < 0.42 ? "rgba(62,62,60,0.20)" : v < 0.80 ? "rgba(190,190,186,0.20)" : v < 0.93 ? "rgba(108,98,80,0.24)" : "rgba(44,42,40,0.42)"; x = r() * W; y = r() * H; c.fillRect(x, y, s * (v < 0.93 ? 0.4 + 2.6 * r() : 0.2 + 0.7 * r()), Math.max(1, s * (v < 0.93 ? 0.05 + 0.16 * r() : 0.05))); }
      c.strokeStyle = "rgba(44,42,40,0.5)"; c.lineWidth = 1; for (i = 0; i < 5; i++) { x = r() * W; y = r() * H * 0.8; c.beginPath(); c.moveTo(x, y); for (var j = 0; j < 5; j++) { x += (r() - 0.35) * s * 0.9; y += (r() - 0.25) * s * 0.5; c.lineTo(x, y); } c.stroke(); }
    }); });

    // its ragged top, the soil behind it and the yard, which rises a little to the foot of the Citizen Building 30 ft behind; the two ends go back into the hill
    var P = [], n = 36, D = -29.6; [O + 0.12, O - 0.9, O - 1.9, -12, D].forEach(function (o, r) { var row = []; for (i = 0; i <= n; i++) row.push([101 * i / n, r > 2 ? (r > 3 ? 11.5 : 10.35) : 10.05 + k.between(-0.12, 0.16) - (r ? 0 : 0.12), o + (r && r < 3 ? k.between(-0.2, 0.2) : 0)]); P.push(row); }); sparse(k, 5, function () { skin(k, P.slice(0, 3), function (r, j) { return r < 1 ? stone2 : soil; }); }); sparse(k, 9, function () { skin(k, P.slice(2), yard); });
    [[0, 1], [101, 0]].forEach(function (e) { var u = e[0], m = u ? M.brick("#6d4a3f", { h: 0.24, vary: 0.6 }) : plas; [[O, 9.9, -12, 10.3], [-12, 10.3, D, 11.4]].forEach(function (z) { if (u) k.face([u, 0, z[0]], [u, 0, z[2]], [u, z[3], z[2]], [u, z[1], z[0]], m, { cell: 9 }); else k.face([u, 0, z[2]], [u, 0, z[0]], [u, z[1], z[0]], [u, z[3], z[2]], m, { cell: 9 }); }); });
    // the net: green plastic tied to wooden posts, with a pale rail on top and one at the bottom; from u 45 on it hangs from a wire, and it stops at u 86
    var post = M.boards("#7d7564", { up: true, h: 0.5, wear: 0.4 }), rail = M.paint("#979080", { rough: 0.85, grime: 0.4 }), wire = M.paint("#4a4a42", { rough: 0.8 }), net = M.cloth("#4c5f56", { through: 0.35 }), z = O - 2.3, H = [[0.2, 12.95], [3.1, 13.15], [5.7, 14.0], [15.1, 14.05], [24.9, 13.95], [34.7, 14.05], [44.8, 14.0], [55.3, 13.9], [67.3, 13.95], [76.7, 14.15], [86.2, 13.55]];
    function top(u) { for (var j = 1; j < H.length - 1 && u > H[j][0]; j++) { } var a = H[j - 1], b = H[j]; return lerp(a[1], b[1], (u - a[0]) / (b[0] - a[0])); }
    sparse(k, 7, function () {
      H.forEach(function (h, j) { var e = k.between(-0.05, 0.05), g = j > 6 ? 0.10 : 0.15; k.box(h[0] - g + e, h[0] + g + e, 9.9, h[1] + 0.16, z + 0.12, z + 0.36, post, { all: true, skip: "bottom" }); if (j) k.rod([H[j - 1][0], H[j - 1][1], z + 0.10], [h[0], h[1], z + 0.10], j < 7 ? 0.16 : j < 10 ? 0.045 : 0.09, j < 7 ? rail : wire, { n: 4, long: 9 }); });
      k.box(4.0, 56.0, 10.50, 10.74, z + 0.08, z + 0.20, rail, { all: true, cell: 9 });
      for (i = 0; i < 215; i++) { var x = 0.35 + i * 0.4, q = 0.10 * Math.sin(i * 0.26) * Math.sin(i * 0.11); k.face([x, 10.25, z - 0.12 + q], [x + 0.13, 10.25, z - 0.12 + q], [x + 0.13, top(x), z - 0.08], [x, top(x), z - 0.08], net, { cell: 9 }); }
      for (i = 0; i < 10; i++) { var y = 10.3 + i * 0.4, l = y > 13.5 ? 5.7 : y > 12.9 ? 5.2 : 0.3, r = y > 13.8 ? 78.6 : y > 13.4 ? 85 : 86.1; k.face([l, y, z + 0.01], [r, y, z + 0.01], [r, y + 0.12, z + 0.01], [l, y + 0.12, z + 0.01], net, { cell: 9 }); }
    });
    [[10.2, 27], [20.8, 25], [49.8, 21]].forEach(function (c) { k.spot("car", c[0], -13.4, { turn: c[1], y: 10.42 }); });      // nose to the street, as they were parked
    // what has grown along the edge above, dead and hanging over, higher where nobody pulls it; three broken stones at the right; weeds and a bare bush at the foot
    var WEED = ["#6d6039", "#7a6a45", "#5a5636", "#6a5038", "#857450"].map(dead); sparse(k, 2.6, function () {
      [[0.6, 1.3, 1.0, 12], [4.2, 1.9, 1.0, 14], [9.2, 1.9, 1.7, 22], [15.9, 0.9, 0.6, 7], [20.5, 0.6, 1.4, 6], [25.0, 1.0, 0.8, 10], [28.4, 0.7, 1.2, 7], [32.4, 1.9, 1.4, 20], [37.0, 0.6, 1.5, 7], [43.0, 3.0, 1.7, 30], [48.0, 0.7, 1.2, 7], [52.5, 1.0, 2.3, 16], [57.5, 0.6, 1.4, 6], [61.3, 1.6, 1.0, 13], [64.9, 2.1, 0.9, 15], [70.5, 1.6, 0.9, 12], [74.4, 0.7, 1.2, 7], [78.6, 3.2, 1.9, 34], [83.4, 1.1, 1.0, 9], [89.4, 3.3, 2.1, 36], [93.4, 2.8, 1.7, 26], [97.2, 1.6, 1.3, 14]].forEach(function (w) {
        for (var j = 0; j < w[3]; j++) { var a = k.rnd() * TAU, t = k.between(-1, 1), x = w[0] + t * w[2] * 0.7, o = O - k.between(0.15, 1.3), h = w[1] * k.between(0.62, 1.08) * (1 - 0.35 * t * t), e = h * k.between(0.10, 0.42), m = WEED[Math.floor(k.rnd() * 4.99)], n2 = [0, 0.6, 0.8]; if (j % 5 === 4) blade(k, [x, 10.05, o], [x + 0.3 * Math.sin(a), 10.05 + h * 0.3, O + 0.3], [x + 0.6 * Math.sin(a), 10.0 - h * 0.45, O + 0.5], 0.05, m, n2); else if (h > 1.4) blade(k, [x, 10.0, o], [x + Math.sin(a) * e * 0.5, 10.0 + h * 0.66, o + Math.cos(a) * e * 0.25], [x + Math.sin(a) * e * 1.3, 10.0 + h, o + Math.cos(a) * e * 0.5], 0.06, m, n2); else spike(k, [x, 10.0, o], [x + Math.sin(a) * e, 10.0 + h, o + Math.cos(a) * e * 0.5], 0.06, m, n2); }
      });
    });
    [[91.8, 2.2, 0.55], [94.2, 1.7, 0.85], [96.2, 2.0, 0.6]].forEach(function (b) { block(k, [[b[0], O + 0.15], [b[0] + b[1], O + 0.1], [b[0] + b[1], O - 1.1], [b[0], O - 1.1]], b[2], { y: 9.95, side: big, top: lid, jig: 0.2, edge: 0.16 }); });
    flat(k, 0.2, 100.8, O + 0.2, -0.02, 0.05, M.grass("#4a4433", { leaves: 0.22 }), 7); bare(k, 2.0, -0.45, 0, 4.6, 1.9, 30); bare(k, 4.2, -0.35, 0, 3.0, 1.3, 16); sparse(k, 2.2, function () { for (i = 0; i < 46; i++) { var a = k.rnd() * TAU, u = 0.3 + 5.2 * Math.pow(k.rnd(), 1.3), h = (4.3 - 0.55 * u) * k.between(0.45, 1), o = -0.45 + k.between(-0.35, 0.4), e = h * k.between(0.08, 0.35); u = Math.max(0.3, u); blade(k, [u, 0, o], [u + Math.sin(a) * e * 0.5, h * 0.66, o + Math.cos(a) * e * 0.3], [Math.max(0.05, u + Math.sin(a) * e * 1.3), h * (i % 3 ? 0.98 : 0.72), o + Math.cos(a) * e * 0.6], 0.055, WEED[i % 5], [0, 0.6, 0.8]); } }); [[4.6, 0.8, 1.0], [6.4, 0.7, 0.8], [2.4, 0.9, 1.3], [13.2, 0.5, 0.5], [22.5, 0.5, 0.55], [32.0, 0.6, 0.8], [47, 0.45, 0.5], [61.5, 0.5, 0.55], [78, 0.45, 0.5], [97.6, 0.7, 0.9], [99.8, 0.6, 0.7]].forEach(function (p) { mop(k, p[0], -0.30, 0.03, p[1], p[2]); });
  });
})();
