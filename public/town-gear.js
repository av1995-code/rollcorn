// What stands and moves on the field: the trampoline, the popcorn cart, the passing machine, the drums, the blocking sled, the
// fireworks, the blimp and the camera on wires. Built with the town's kit (town.js), but drawn by flight-view.js, under the
// stadium's own lights, with the shaders it calls GEAR. Everything here is in YARDS: u runs down the field, y up, o toward the
// near side line. A model called ...-g is what lies on the grass under a thing: its soft shadows, worn turf, scrapes.
// The three colors of the traced light are three banks of lights, not colors: how much of each reaches a place.
(function (w) {
  "use strict";
  var T = w.RCTown; if (!T) return;
  var TURN = Math.PI * 2;
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function size(a) { return Math.sqrt(dot(a, a)); }
  function unit(a) { var l = size(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  // ---------- what things are made of. The numbers are known to GEAR_F in flight-view.js; a, b, c: three settings, 0 to 1
  function M(id, col, a, b, c, more) { var m = { id: id, c: col, a: Math.round(255 * (a || 0)), b: Math.round(255 * (b || 0)), d: Math.round(255 * (c || 0)), e: 0, alb: [Math.min(0.6, col[0]), Math.min(0.6, col[1]), Math.min(0.6, col[2])], emit: null }; for (var k in more || {}) m[k] = more[k]; return m; }
  var TWO = { two: true };
  var OLDGOLD = [0.60, 0.34, 0.030], NIGHT = [0.020, 0.020, 0.023];
  var plain = function (c, rough, grime) { return M(39, c, rough === undefined ? 0.6 : rough, grime === undefined ? 0.4 : grime); };      // anything dull: plastic, rubber, cloth tape
  var paint = function (c, rough, chips) { return M(40, c, rough === undefined ? 0.28 : rough, chips === undefined ? 0.5 : chips); };       // paint on steel, chipped to the metal at its edges
  var galv = function (rust) { return M(41, [0.30, 0.31, 0.32], 0, rust === undefined ? 0.25 : rust); };                                   // galvanized steel
  var metal = function (c, rough, tarnish) { return M(42, c, rough, tarnish === undefined ? 0.2 : tarnish); };                             // bare metal: chrome, brass, steel
  var CHROME = metal([0.74, 0.75, 0.77], 0.08, 0.15), STEEL = metal([0.46, 0.45, 0.44], 0.34, 0.5), BRASS = metal([0.86, 0.60, 0.235], 0.19, 0.35), BOLT = metal([0.40, 0.39, 0.37], 0.30, 0.6);
  var RUBBER = plain([0.016, 0.016, 0.017], 0.62, 0.7), GHOST = M(99, [0.05, 0.05, 0.05]);

  // ---------- the tools
  function Tools(k) {
    var P = [], N = [], g = { k: k, few: 1 }, ghost = false, inside = [], later = [], made = 0, ending = false;
    // a corner, and a triangle between corners, which turns itself the right way out
    function v(p, n, m, uv) { var i = k.vert(p, n, ghost ? GHOST : m, uv || [0, 0]); P[i] = p; N[i] = n; return i; }
    function t(a, b, c) { var n = cross(sub(P[b], P[a]), sub(P[c], P[a])), s = dot(n, add(add(N[a], N[b]), N[c])); if (dot(n, n) < 1e-18) return; made += 1; if (s < 0) k.tri(a, c, b); else k.tri(a, b, c); }
    function q(a, b, c, d) { t(a, b, c); t(a, c, d); }
    g.v = v; g.t = t; g.q = q; g.rnd = k.rnd;
    g.at = function (m, fn) { inside.push(m); k.at(m, function () { fn(g); }); inside.pop(); };
    // Small things: bolts, hooks, blades of grass, loose popcorn. They wait and go in last of all, so that whoever draws the model from
    // afar, or on a slow computer, can stop short of them. finish() puts them in and says how many triangles came before.
    g.small = function (fn) { if (ghost || ending) k.group(function () { fn(g); }); else later.push([inside.slice(), fn]); };
    g.finish = function () { var before = made; ending = true; later.forEach(function (e) { (function go(i) { if (i < e[0].length) k.at(e[0][i], function () { go(i + 1); }); else k.group(function () { e[1](g); }); })(0); }); return before; };
    // the thing itself as something that only casts a shadow: never drawn, few corners, its own light not worked out
    g.ghost = function (fn) { var was = ghost, f = g.few; ghost = true; g.few = 0.5; k.fine(500, function () { k.group(function () { fn(g); }); }); ghost = was; g.few = f; };
    function some(n, least) { return Math.max(least || 4, Math.round(n * g.few)); }
    function basis(d) { d = unit(d); var s = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)); return [s, cross(d, s), d]; }
    g.basis = basis;

    // A pipe along a line of points, its corners bent round (o.bend: how wide the bend), its ends closed. r: how thick, or a function of 0 to 1.
    g.pipe = function (pts, r, m, o) {
      o = o || {}; var n = some(o.n || 10), i, j, L = pts.slice(), loop = !!o.loop, R = [], len = 0, rf = typeof r === "function" ? r : function () { return r; };
      if (o.bend) {
        L = []; pts.forEach(function (p, i) {
          if (!loop && (i === 0 || i === pts.length - 1)) { L.push(p); return; } var a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], da = unit(sub(a, p)), db = unit(sub(b, p)), c = dot(da, db), half = Math.acos(Math.max(-1, Math.min(1, c))) / 2; if (half > 1.53) { L.push(p); return; }
          var cut = Math.min(o.bend / Math.tan(half), size(sub(a, p)) * 0.49, size(sub(b, p)) * 0.49), rad = cut * Math.tan(half), mid = unit(add(da, db)), ce = add(p, mul(mid, rad / Math.sin(half))), s0 = sub(add(p, mul(da, cut)), ce), s1 = sub(add(p, mul(db, cut)), ce), w0 = Math.acos(Math.max(-1, Math.min(1, dot(unit(s0), unit(s1))))), nb = some(o.bn || 6, 2);
          for (var e = 0; e <= nb; e++) { var x = e / nb, k0 = Math.sin((1 - x) * w0) / Math.sin(w0), k1 = Math.sin(x * w0) / Math.sin(w0); L.push(add(ce, add(mul(s0, k0), mul(s1, k1)))); }
        });
      }
      var c = L.length, dir = L.map(function (p, i) { return unit(sub(loop ? L[(i + 1) % c] : L[Math.min(c - 1, i + 1)], loop ? L[(i + c - 1) % c] : L[Math.max(0, i - 1)])); }), B = basis(dir[0]), s = B[0], tw = 0;
      if (o.up) s = unit(cross(o.up, dir[0]));
      function ring(i, tws) {
        var p = L[i % c], d = dir[i % c]; s = unit(sub(s, mul(d, dot(s, d)))); var u = cross(d, s), row = [], rr = rf(loop ? i / c : i / (c - 1)); if (i) len += size(sub(p, L[i - 1]));
        for (j = 0; j <= n; j++) { var a = j / n * TURN + (tws || 0), e = add(mul(s, Math.cos(a)), mul(u, Math.sin(a))); row.push(v(add(p, mul(e, rr)), e, m, [j / n * TURN * rr, len])); } return row;
      }
      if (loop) { var s0 = s; for (i = 1; i <= c; i++) { var d1 = dir[i % c]; s0 = unit(sub(s0, mul(d1, dot(s0, d1)))); } var u0 = cross(dir[0], s); tw = Math.atan2(dot(s0, u0), dot(s0, s)); }
      for (i = 0; i < c + (loop ? 1 : 0); i++) { R.push(ring(i, loop ? -tw * i / c : 0)); if (i) for (j = 0; j < n; j++) q(R[i - 1][j], R[i - 1][j + 1], R[i][j + 1], R[i][j]); }
      if (!loop && o.caps !== false) [0, c - 1].forEach(function (e) { var d = mul(dir[e], e ? 1 : -1), rr = rf(e ? 1 : 0), mid = v(add(L[e], mul(d, rr * 0.18)), d, m, [0, 0]), rim = R[e].map(function (i) { return v(P[i], unit(add(mul(N[i], 0.35), d)), m, [0, 0]); }); for (j = 0; j < n; j++) t(mid, rim[j], rim[j + 1]); });
      return L;
    };
    g.rod = function (a, b, r, m, o) { return g.pipe([a, b], r, m, o); };

    // Something turned on a lathe, standing on p and running along dir. prof: [how far out, how far along, a sharp corner here?]. m may be a function of the step.
    g.turned = function (p, dir, prof, m, o) {
      o = o || {}; var n = some(o.n || 16, 5), B = basis(dir), i, j, c = prof.length, seg = [], along = 0, last = null, from = (o.from || 0) * TURN, arc = (o.arc === undefined ? 1 : o.arc) * TURN;
      for (i = 0; i < c - 1; i++) { var dr = prof[i + 1][0] - prof[i][0], dh = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dh) || 1e-9; seg.push([dh / l, -dr / l, l]); }
      function row(i, nn, mm) { var out = []; for (j = 0; j <= n; j++) { var a = from + j / n * arc, e = add(mul(B[0], Math.cos(a)), mul(B[1], Math.sin(a))); out.push(v(add(add(p, mul(e, prof[i][0])), mul(B[2], prof[i][1])), unit(add(mul(e, nn[0]), mul(B[2], nn[1]))), mm, o.flat ? [prof[i][0] * Math.cos(a), prof[i][0] * Math.sin(a)] : [j / n * arc, along])); } return out; }
      function soft(i) { return i > 0 && i < c - 1 && !prof[i][2] && seg[i - 1][0] * seg[i][0] + seg[i - 1][1] * seg[i][1] > 0.72; }
      for (i = 0; i < c - 1; i++) {
        var mm = typeof m === "function" ? m(i) : m, a = last && soft(i) && !(typeof m === "function" && m(i - 1) !== mm) ? last : row(i, soft(i) ? [seg[i - 1][0] + seg[i][0], seg[i - 1][1] + seg[i][1]] : seg[i], mm); along += seg[i][2];
        var b = row(i + 1, soft(i + 1) ? [seg[i][0] + seg[i + 1][0], seg[i][1] + seg[i + 1][1]] : seg[i], mm); for (j = 0; j < n; j++) q(a[j], a[j + 1], b[j + 1], b[j]); last = b;
      }
    };
    // a bolt's head with its washer, or a domed rivet
    g.bolt = function (p, dir, r, m, dome) { g.turned(p, dir, dome ? [[r, 0], [r * 0.92, r * 0.35], [r * 0.6, r * 0.62], [0, r * 0.74]] : [[r * 1.5, 0], [r * 1.5, r * 0.22, 1], [r, r * 0.24, 1], [r * 0.97, r * 0.85], [r * 0.7, r, 1], [0, r]], m || BOLT, { n: dome ? 9 : 6 }); };

    // A bar from a to b, wide across and high up, its edges taken off (bevel). up: which way its height goes.
    g.bar = function (a, b, wide, high, m, o) {
      o = o || {}; var d = unit(sub(b, a)), up = o.up || (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), s = unit(cross(up, d)), e = cross(d, s), L = size(sub(b, a)) / 2, c = mix(a, b, 0.5), h = [wide / 2, high / 2, L], A = [s, e, d], bv = Math.min(o.bevel === undefined ? 0.012 : o.bevel, wide * 0.45, high * 0.45, L * 0.45), id = {}, taper = o.taper || 1, off = m.id === 49 ? g.rnd() * 60 : 0;
      function corner(sx, sy, sz, ax) { var k0 = ax + "," + sx + "," + sy + "," + sz; if (id[k0] !== undefined) return id[k0]; var S = [sx, sy, sz], w0 = [0, 1, 2].map(function (i) { return S[i] * (h[i] - (i === ax ? 0 : bv)) * (sz > 0 && i < 2 ? taper : 1); }), p = add(c, add(add(mul(A[0], w0[0]), mul(A[1], w0[1])), mul(A[2], w0[2]))); return (id[k0] = v(p, mul(A[ax], S[ax]), ax === 2 && o.endm ? o.endm : m, ax === 0 ? [w0[1] + 3, w0[2] + L + off] : ax === 1 ? [w0[0], w0[2] + L + off] : [w0[0] + 20, w0[1]])); }
      var i, j, l; for (i = -1; i < 2; i += 2) { q(corner(i, -1, -1, 0), corner(i, 1, -1, 0), corner(i, 1, 1, 0), corner(i, -1, 1, 0)); q(corner(-1, i, -1, 1), corner(1, i, -1, 1), corner(1, i, 1, 1), corner(-1, i, 1, 1)); q(corner(-1, -1, i, 2), corner(1, -1, i, 2), corner(1, 1, i, 2), corner(-1, 1, i, 2)); }
      if (ghost) return; for (i = -1; i < 2; i += 2) for (j = -1; j < 2; j += 2) { q(corner(i, j, -1, 0), corner(i, j, 1, 0), corner(i, j, 1, 1), corner(i, j, -1, 1)); q(corner(i, -1, j, 0), corner(i, 1, j, 0), corner(i, 1, j, 2), corner(i, -1, j, 2)); q(corner(-1, i, j, 1), corner(1, i, j, 1), corner(1, i, j, 2), corner(-1, i, j, 2)); for (l = -1; l < 2; l += 2) t(corner(i, j, l, 0), corner(i, j, l, 1), corner(i, j, l, 2)); }
    };
    g.block = function (c, s, m, o) { g.bar([c[0] - s[0] / 2, c[1], c[2]], [c[0] + s[0] / 2, c[1], c[2]], s[2], s[1], m, o); };      // a box: its middle, and how long, high and deep

    // A skin over rows of points, all rows the same length. o.thick: a second skin that far under it, and an edge between them. o.uv(i, j)
    g.skin = function (rows, m, o) {
      o = o || {}; var n = rows.length, w0 = rows[0].length, i, j, NN = [];
      for (i = 0; i < n; i++) for (j = 0; j < w0; j++) { var l = o.closed ? rows[i][(j + w0 - 1) % w0] : rows[i][Math.max(0, j - 1)], r = o.closed ? rows[i][(j + 1) % w0] : rows[i][Math.min(w0 - 1, j + 1)], a = o.loop ? rows[(i + n - 1) % n][j] : rows[Math.max(0, i - 1)][j], b = o.loop ? rows[(i + 1) % n][j] : rows[Math.min(n - 1, i + 1)][j], c = cross(sub(r, l), sub(b, a)); NN.push(mul(unit(c), o.flip ? -1 : 1)); }
      if (o.out) { var ce = o.out.length ? o.out : [0, 0, 0], turn = 0; if (!o.out.length) { rows.forEach(function (r) { r.forEach(function (p) { ce = add(ce, p); }); }); ce = mul(ce, 1 / (n * w0)); } NN.forEach(function (e, x) { turn += dot(e, sub(rows[Math.floor(x / w0)][x % w0], ce)); }); if (turn < 0) NN = NN.map(function (e) { return mul(e, -1); }); }
      function side(off, s, mm) { var ix = [], w1 = w0 + (o.closed ? 1 : 0), n1 = n + (o.loop ? 1 : 0); for (i = 0; i < n1; i++) for (j = 0; j < w1; j++) { var e = (i % n) * w0 + j % w0; ix.push(v(add(rows[i % n][j % w0], mul(NN[e], off)), mul(NN[e], s), mm, o.uv ? o.uv(i, j) : [j / (w0 - 1), i / (n - 1)])); } for (i = 0; i < n1 - 1; i++) for (j = 0; j < w1 - 1; j++) q(ix[i * w1 + j], ix[i * w1 + j + 1], ix[(i + 1) * w1 + j + 1], ix[(i + 1) * w1 + j]); }
      side(0, 1, m); if (!o.thick) return; if (!o.open) side(-o.thick, -1, o.back || m);      // o.open: its underside is never seen
      function lip(list) { var u = null; list.forEach(function (e, x) { var p = rows[e[0]][e[1]], nn = NN[e[0] * w0 + e[1]], pr = list[Math.max(0, x - 1)], nx = list[Math.min(list.length - 1, x + 1)], out = unit(cross(sub(rows[nx[0]][nx[1]], rows[pr[0]][pr[1]]), nn)), inn = rows[Math.min(n - 1, Math.max(0, e[0] + e[2]))][Math.min(w0 - 1, Math.max(0, e[1] + e[3]))]; if (dot(out, sub(p, inn)) < 0) out = mul(out, -1); var a = v(p, out, m, [0, 0]), b = v(add(p, mul(nn, -o.thick)), out, m, [0, 0]); if (u) q(u[0], a, b, u[1]); u = [a, b]; }); }
      if (!o.closed) { var l0 = [], l1 = []; for (i = 0; i < n; i++) { l0.push([i, 0, 0, 1]); l1.push([i, w0 - 1, 0, -1]); } lip(l0); lip(l1); } if (!o.loop) { var l2 = [], l3 = []; for (j = 0; j < w0; j++) { l2.push([0, j, 1, 0]); l3.push([n - 1, j, -1, 0]); } lip(l2); lip(l3); }
    };
    // a flat sheet between four corners, cut nu by nv so that the light can change across it. uv: the same four corners' own numbers
    g.flat = function (p, m, nu, nv, uv) {
      var n = unit(cross(sub(p[1], p[0]), sub(p[3], p[0]))), ix = [], i, j, w1 = nv + 1; function at(c, s, x) { return c[0].map(function (e, a) { return (c[0][a] * (1 - s) + c[1][a] * s) * (1 - x) + (c[3][a] * (1 - s) + c[2][a] * s) * x; }); }
      for (i = 0; i <= nu; i++) for (j = 0; j <= nv; j++) ix.push(v(at(p, i / nu, j / nv), n, m, at(uv, i / nu, j / nv))); for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) q(ix[i * w1 + j], ix[i * w1 + j + 1], ix[(i + 1) * w1 + j + 1], ix[(i + 1) * w1 + j]);
    };
    g.coil = function (a, b, R, r, turns, m, n) { var B = basis(sub(b, a)), c = Math.round(turns * 10), L = []; for (var i = 0; i <= c; i++) { var x = i / c, e = x * turns * TURN; L.push(add(mix(a, b, x), add(mul(B[0], Math.cos(e) * R), mul(B[1], Math.sin(e) * R)))); } g.pipe(L, r, m, { n: n || 5 }); };
    // a smooth line through points, so many steps from one to the next
    g.curve = function (p, per) { var L = [], i, j; for (i = 0; i < p.length - 1; i++) for (j = 0; j < per; j++) { var t0 = j / per, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; L.push([0, 1, 2].map(function (e) { return 0.5 * (2 * b[e] + (c[e] - a[e]) * t0 + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t0 * t0 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t0 * t0 * t0); })); } L.push(p[p.length - 1]); return L; };
    // a line of points sagging between a and b
    g.sag = function (a, b, drop, n) { var L = []; for (var i = 0; i <= n; i++) { var x = i / n, p = mix(a, b, x); p[1] -= drop * 4 * x * (1 - x); L.push(p); } return L; };

    // ---- where it meets the ground
    // Blades of grass standing along a line on the ground, in front of it and behind it. wide: how far out they stand
    g.blades = function (pts, wide, o) {
      if (ghost) return; o = o || {}; var i, j, each = o.each || 26, up = [0, 1, 0], m = M(92, [0.045, 0.075, 0.016]); g.small(function () {
        for (i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1], L = size(sub(b, a)), d = unit(sub(b, a)), s = [-d[2], 0, d[0]], n = Math.round(L * each); for (j = 0; j < n; j++) { var x = k.rnd() * L, off = (wide + Math.abs(k.rnd() - k.rnd()) * 0.05) * (k.rnd() < 0.5 ? -1 : 1), p = add(a, add(mul(d, x), mul(s, off))), h = 0.032 + 0.050 * k.rnd(), g0 = k.rnd() * TURN, wd = 0.007 + 0.005 * k.rnd(), lean = mul(s, -off / Math.abs(off) * h * (0.1 + 0.5 * k.rnd())), l2 = mul(d, (k.rnd() - 0.5) * h * 0.9), hue = k.rnd(); p[1] = -0.005; var e = [Math.cos(g0) * wd, 0, Math.sin(g0) * wd]; t(v(add(p, e), up, m, [hue, 0]), v(sub(p, e), up, m, [hue, 0]), v(add(add(p, [0, h, 0]), add(lean, l2)), up, m, [hue, 1])); } }
      });
    };
    // The grass under and round a thing. kind: which worn patch GEAR_F draws there. hu, ho: how far it reaches each way; du, dO: where its middle is
    g.ground = function (kind, hu, ho, du, dO, step) { du = du || 0; dO = dO || 0; var y = 0.016, m = M(90, [0.05, 0.04, 0.02], hu / 12.75, ho / 12.75, kind / 255), a = du - hu, b = du + hu, c = dO - ho, d = dO + ho; k.face([a, y, d], [b, y, d], [b, y, c], [a, y, c], m, { blend: true, cell: 10 * (step || 0.2), uv: [[-1, 1], [1, 1], [1, -1], [-1, -1]] }); };
    // the dark line where a rail, a foot or a wheel presses into the turf. wide: how far out it has faded away, all round
    g.press = function (a, b, wide, o) {
      var d = unit(sub(b, a)), s = [-d[2] * wide, 0, d[0] * wide], y = 0.022, e = mul(d, wide), m = M(91, [0.012, 0.014, 0.006], (o || {}).deep === undefined ? 0.8 : o.deep); function p(q, k0) { return [q[0] + s[0] * k0, y, q[2] + s[2] * k0]; }
      k.group(function () { [[sub(a, e), a, -1, 0], [a, b, 0, 0], [b, add(b, e), 0, 1]].forEach(function (q) { k.face(p(q[0], -1), p(q[1], -1), p(q[1], 1), p(q[0], 1), m, { blend: true, cell: 99, uv: [[-1, q[2]], [-1, q[3]], [1, q[3]], [1, q[2]]] }); }); });
    };
    // the same along a line with bends in it
    g.pressLine = function (L, wide, o) { var y = 0.021, m = M(91, [0.012, 0.014, 0.006], (o || {}).deep || 0.6), S = L.map(function (p, i) { var d = unit(sub(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)])); return [[p[0] + d[2] * wide, y, p[2] - d[0] * wide], [p[0] - d[2] * wide, y, p[2] + d[0] * wide]]; }); k.group(function () { for (var i = 1; i < S.length; i++) k.face(S[i - 1][0], S[i][0], S[i][1], S[i - 1][1], m, { blend: true, cell: 99, uv: [[-1, 0], [-1, 0], [1, 0], [1, 0]] }); }); };
    g.glass = function (a, b, c, d, kind) { if (!ghost) k.face(a, b, c, d, M(11, [0.5, 0.5, 0.5], kind || 0), { blend: true, cell: 30, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] }); };
    return g;
  }

  // Three banks of lights a long way off, one to each color of the traced light. The same three directions as in GEAR_F: the two
  // banks that throw no sharp shadow, and the one that does.
  var KEY = unit([0.46, 0.80, -0.34]), BANKS = [unit([-KEY[0], KEY[1], KEY[2] * 0.6]), unit([-KEY[0] * 1.7, 0.50, 0.42]), KEY], FAR = 4000, FULL = 4;
  // What hangs in the air or flies off is built this high over the ground, or its light would be traced as if it lay half buried. V.draw takes it off again.
  var LIFT = { "gear-pad": 1, "gear-wheel": 0.62, "gear-awning": 3.25, "gear-cam": 6, "gear-lamp": 6, "gear-wire": 6, "gear-blimp": 9, "gear-prop": 7, "gear-corn": 1, "gear-pot": 1, "gear-shard": 1, "gear-clod": 1, "gear-crumb": 1 };
  function model(name, w0, h0, d0, fn) {
    T.model(name, { w: w0 * 10, h: h0 * 10, d: d0 * 10 }, function (k) {
      k.plot = [0, 0, 900, 900]; BANKS.forEach(function (b, i) { k.light(b[2] * FAR, b[1] * FAR, b[0] * FAR, [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0], FULL * (FAR * FAR + 0.5 + 640 * 640) / 100, { r: 640 }); });
      k.at({ scale: 10 }, function () { k.at({ at: [0, LIFT[name] || 0, 0] }, function () { var g = Tools(k), big; fn(g); big = g.finish(); k.spot("small from here", 0, 0, { kind: big * 3 }); }); });
    });
  }

  // ================================================================ the trampoline
  // A steel ring in six pieces on three U-shaped pairs of legs, 84 springs, a hemmed black mat, and a sewn cover over the springs.
  var TR = { ring: 2.86, mat: 2.53, y: 0.945 };
  function polar(a, r, y) { return [Math.cos(a) * r, y, Math.sin(a) * r]; }
  function trampLegs() { var L = [], i; for (i = 0; i < 6; i++) { var a = i * TURN / 6 + 0.25; L.push([a - 0.215, a + 0.215]); } return L; }
  function trampFrame(g) {
    var i, steel = galv(0.22), joint = galv(0.75), L = [];
    for (i = 0; i < 108; i++) L.push(polar(i / 108 * TURN, TR.ring, TR.y)); g.pipe(L, 0.028, steel, { loop: true, n: 8 });
    trampLegs().forEach(function (e) {
      var up = [polar(e[0], TR.ring, TR.y), polar(e[0], 3.02, 0.012), polar(e[1], 3.02, 0.012), polar(e[1], TR.ring, TR.y)]; g.pipe(up, 0.027, steel, { bend: 0.13, n: 9 });
      e.forEach(function (a) {
        var d = 0.032; g.pipe([polar(a - d, TR.ring, TR.y), polar(a, TR.ring, TR.y), polar(a + d, TR.ring, TR.y)], 0.0365, joint, { n: 10 }); var top = polar(a, TR.ring, TR.y - 0.02), foot = polar(a, 3.02, 0.012), dn = unit(sub(foot, top)); g.rod(top, add(top, mul(dn, 0.13)), 0.0345, joint, { n: 12 });
        g.small(function () { var b = add(top, mul(dn, 0.095)), out = [Math.cos(a), 0, Math.sin(a)]; g.bolt(add(b, mul(out, 0.033)), out, 0.013); });
      });
    });
  }
  model("gear-tramp", 6.6, 1, 6.6, function (g) {
    trampFrame(g); var i, j, n = 84, wire = M(43, [0.60, 0.60, 0.585], 0.30, 0.2, 0), coil = M(43, [0.62, 0.62, 0.60], 0.26, 0.2, 1);
    // the springs: a tight coil with a hook at each end, one through the ring, one in a wire triangle sewn to the mat
    function spring(i) {
      var a = (i + 0.5) / n * TURN, y0 = TR.y + 0.004, y1 = 0.952, c0 = polar(a, 2.795, y0), c1 = polar(a, 2.615, y1 - 0.001);
      var d = sub(c1, c0), l = size(d); g.k.group(function () { g.turned(c0, d, [[0.0165, 0.005], [0.0165, l - 0.005]], coil, { n: 7 }); }); g.small(function () {
      g.turned(c0, d, [[0.006, 0], [0.0165, 0.005]], coil, { n: 7 }); g.turned(c0, d, [[0.0165, l - 0.005], [0.006, l]], coil, { n: 7 });
      g.pipe([polar(a, 2.892, y0 - 0.004), polar(a, 2.878, y0 + 0.030), polar(a, 2.845, y0 + 0.028), c0], 0.0062, wire, { n: 4, caps: false }); g.pipe([c1, polar(a, 2.575, y1 + 0.008), polar(a, 2.560, y1 - 0.006)], 0.0062, wire, { n: 4, caps: false });
      g.pipe([polar(a - 0.0105, 2.515, y1), polar(a - 0.0035, 2.566, y1), polar(a + 0.0035, 2.566, y1), polar(a + 0.0105, 2.515, y1)], 0.0052, wire, { n: 4, caps: false });
      });
    }
    for (i = 0; i < n; i++) spring(i);
    // the mat: it sags a little of its own weight
    var rows = [], R = [0.0001, 0.18, 0.36, 0.54, 0.72, 0.90, 1.08, 1.26, 1.44, 1.62, 1.80, 1.98, 2.16, 2.32, 2.45, TR.mat], S = 108, mat = M(46, [0.021, 0.021, 0.023], 0.8, 0, 0, TWO);
    R.forEach(function (r) { var row = []; for (j = 0; j < S; j++) row.push(polar(j / S * TURN, r, 0.955 - 0.055 * (1 - Math.pow(r / TR.mat, 2)))); rows.push(row); });
    g.skin(rows, mat, { closed: true, flip: false, uv: function (i, j) { return [j / S * TURN, R[i]]; } });
    // the cover over the springs: eight flat pieces, sewn, an inch thick, that droop over the ring
    var vinyl = M(47, [0.52, 0.305, 0.018], 0.30, 0.55, 0, TWO), welt = M(47, [0.44, 0.245, 0.016], 0.4, 0.3, 0.5), X = [[2.705, 0.962], [2.708, 0.978], [2.73, 0.988], [2.80, 0.991], [2.86, 0.999], [2.93, 0.993], [3.00, 0.980], [3.043, 0.962], [3.060, 0.935], [3.066, 0.892]];
    [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (i) {
      var a0 = i / 8 * TURN + 0.10 + 0.0045, a1 = (i + 1) / 8 * TURN + 0.10 - 0.0045, sk = [], c = 22, ph = g.rnd() * 9; for (var j = 0; j <= c; j++) { var x = j / c, a = a0 + (a1 - a0) * x, wv = 0.0016 * Math.sin(a * 31 + ph) + 0.0013 * Math.sin(a * 53 + ph * 2), end = 1 - 0.006 * Math.pow(Math.abs(x - 0.5) * 2, 8); sk.push(X.map(function (p, e) { var k0 = e / (X.length - 1), hang = sm(0.62, 1, k0); return polar(a, p[0] + (hang * wv * 2.4), p[1] * end + wv * (0.5 + Math.abs(k0 - 0.5)) - hang * 0.0055 * Math.sin(a * 17 + ph)); })); }
      g.k.fine(2.5, function () { g.skin(sk, vinyl, { thick: 0.012, open: true, flip: true, uv: function (i, j) { return [(a0 + (a1 - a0) * i / 22) * 2.9, j / 9 * 0.42]; } }); });      // points of light of its own: shared with the steel just under it, some of them would lie in the dark between the two
      g.small(function () { [0, c].forEach(function (e) { g.pipe(sk[e].map(function (p) { return add(p, [0, 0.003, 0]); }), 0.0075, welt, { n: 6 }); }); [0, 9].forEach(function (e) { g.pipe(sk.map(function (r) { return r[e]; }), 0.0072, welt, { n: 5, caps: false }); }); });
      g.small(function () { for (var z = 1; z < 4; z++) { var b = a0 + (a1 - a0) * z / 4; g.pipe([polar(b, 3.055, 0.90), polar(b, 3.02, 0.868), polar(b, 2.93, 0.905), polar(b, 2.90, 0.925)], 0.006, plain(NIGHT, 0.7), { n: 4 }); } });
    });
    trampLegs().forEach(function (e) { g.blades([polar(e[0], 3.02, 0), polar(e[1], 3.02, 0)], 0.022, { each: 130 }); });
  });
  model("gear-tramp-g", 11, 1, 11, function (g) {
    g.ghost(function () { trampFrame(g); var a = [], b = [], c = [], j; for (j = 0; j < 40; j++) { a.push(polar(j / 40 * TURN, 0.001, 0.93)); b.push(polar(j / 40 * TURN, TR.mat, 0.955)); c.push(polar(j / 40 * TURN, 3.05, 0.98)); } g.skin([a, b], GHOST, { closed: true }); g.skin([b.map(function (p) { return mul(p, 2.70 / 2.53); }).map(function (p) { p[1] = 0.98; return p; }), c], GHOST, { closed: true }); });
    g.ground(1, 5.6, 5.6, -0.2, 0.2, 0.2); trampLegs().forEach(function (e) { g.press(polar(e[0] + 0.02, 3.02, 0), polar(e[1] - 0.02, 3.02, 0), 0.165, { deep: 0.88 }); });
  });

  // ================================================================ the popcorn wagon
  // A black cabinet on two big wheels and two small ones, a glass case with one heap of popcorn in it, a kettle and two warm bulbs, and a striped awning.
  var CART = { u: 1.30, o: 0.90, lo: 0.66, hi: 1.55, top: 1.66, lid: 3.00, cu: 1.23, co: 0.83 };
  var BLACK = M(40, [0.0135, 0.0135, 0.0150], 0.14, 0.16, 1), YELLOW = paint([0.56, 0.315, 0.026], 0.26, 0.30), PIN = M(64, [0.0135, 0.0135, 0.0150], 0.14, 0.16, 1), TIRE = metal([0.30, 0.295, 0.29], 0.38, 0.8), VARNISH = M(49, [0.112, 0.043, 0.0145], 0.28, 0.2, 1);
  // a wooden wheel: turned spokes thicker at the hub, a wooden rim, a steel tire. It stands on its axle at c, facing out along +o or -o
  function woodWheel(g, c, R, n, face) {
    var ax = [0, 0, face], i, rim = R - 0.020, B = g.basis(ax);
    g.turned(c, ax, [[rim - 0.058, -0.024, 1], [rim, -0.029, 1], [rim, -0.033, 1], [R, -0.031, 1], [R, 0.031, 1], [rim, 0.033, 1], [rim, 0.029, 1], [rim - 0.058, 0.024, 1], [rim - 0.058, -0.024, 1]], function (i) { return i > 1 && i < 6 ? TIRE : YELLOW; }, { n: 72 });
    for (i = 0; i < n; i++) { var a = (i + 0.5) / n * TURN, d = add(mul(B[0], Math.cos(a)), mul(B[1], Math.sin(a))), p0 = add(c, add(mul(d, 0.07), mul(ax, 0.030))), p1 = add(c, mul(d, rim - 0.05)); g.pipe([p0, mix(p0, p1, 0.30), mix(p0, p1, 0.72), p1], function (t) { return R * (t < 0.3 ? 0.052 : t < 0.8 ? 0.040 : 0.034); }, YELLOW, { n: 7, caps: false }); }
    g.turned(add(c, mul(ax, -0.11)), ax, [[0.052, 0], [0.072, 0.012, 1], [0.074, 0.05], [0.098, 0.10], [0.098, 0.18], [0.076, 0.215], [0.066, 0.245, 1]], YELLOW, { n: 16 }); g.turned(add(c, mul(ax, 0.135)), ax, [[0.060, 0], [0.060, 0.030], [0.050, 0.052], [0.026, 0.066], [0, 0.070]], BRASS, { n: 14 });
    g.small(function () { [0.10, 0.175].forEach(function (h) { g.turned(add(c, mul(ax, -0.11 + h)), ax, [[0.100, 0], [0.1025, 0.003], [0.1025, 0.013], [0.100, 0.016]], TIRE, { n: 16 }); }); });
  }
  // one piece of popcorn: a few lobes
  var CORN = M(52, [0.80, 0.66, 0.36], 0.8, 0, 1);
  function piece(g, p, r) { var t0 = g.rnd() * TURN; for (var i = 0; i < 5; i++) { var a = t0 + i * 1.7, d = [Math.cos(a) * (i ? 0.62 : 0), i ? (g.rnd() - 0.45) * 0.7 : 0.30, Math.sin(a) * (i ? 0.62 : 0)], q = add(p, mul(d, r)), e = r * (0.40 + 0.20 * g.rnd()); g.turned(add(q, [0, -e * 0.8, 0]), [0, 1, 0], [[0, 0], [e * 0.86, e * 0.42], [e * 0.80, e * 1.25], [0, e * 1.75]], CORN, { n: 5 }); } }
  function heapAt(u, o) { var a = Math.abs(u) / 1.21, b = Math.abs(o) / 0.81, m = Math.max(0, 1 - Math.pow(Math.pow(a, 2.6) + Math.pow(b, 2.6), 1 / 2.6)), l = Math.sin(u * 9.1 + o * 4.3) * Math.sin(o * 11.7 - u * 3.1) * 0.020 + Math.sin(u * 23 + 1.7) * Math.sin(o * 21 + 0.6) * 0.011; return 0.16 + 0.42 * (1 - Math.pow(1 - m, 1.7)) + l * (0.5 + m) + (1 - m) * (1 - m) * (0.036 * Math.sin(u * 4.1 + o * 2.3 + 0.9) + 0.022 * Math.sin(u * 11.3 - o * 9.1) + 0.012 * Math.sin(u * 29 + o * 31)); }
  function heap(g) { var rows = [], i, j; for (i = 0; i <= 48; i++) { var row = []; for (j = 0; j <= 24; j++) { var u = (i / 24 - 1) * 1.21, o = (j / 12 - 1) * 0.81; row.push([u, CART.top + 0.01 + heapAt(u, o), o]); } rows.push(row); } g.skin(rows, M(52, [0.80, 0.66, 0.36], 0.8, 0, 0), { out: [0, 1, 0] }); [[0, 1], [48, 1], [0, 0], [24, 0]].forEach(function (e) { var line = e[1] ? rows[e[0]] : rows.map(function (r) { return r[e[0]]; }); g.skin([line.map(function (p) { return [p[0], CART.top, p[2]]; }), line], M(52, [0.80, 0.66, 0.36], 0.8, 0, 0), { out: [0, 1.8, 0] }); }); }
  // the awning: four sides that sag between their edges, striped down the slope, with a loose scalloped skirt
  var STRIPE = M(51, [0.40, 0.225, 0.030], 0.30, 0, 1, TWO), AW = { u: 1.64, o: 1.18, y: 3.07, top: 3.70, ridge: 0.52 };
  function awning(g) {
    function side(e0, e1, r0, r1, along, out) {
      var rows = [], i, j, n = 26, L = size(sub(e1, e0)); for (i = 0; i <= 7; i++) { var t = i / 7, row = []; for (j = 0; j <= n; j++) { var s = j / n, p = mix(mix(r0, r1, s), mix(e0, e1, s), t); p[1] -= 0.055 * Math.sin(Math.PI * t) + 0.030 * Math.sin(Math.PI * s) * t + 0.010 * t * Math.sin(s * 17 + e0[0] * 3); row.push(p); } rows.push(row); }
      g.skin(rows, STRIPE, { out: [0, 2, 0], uv: function (i, j) { return [rows[i][j][along] / L * Math.round(L / 0.205) + 0.5 * (Math.round(L / 0.205) % 2), i / 7]; } });
      var sk = [], c = Math.round(L / 0.205), m = c * 6, edge = rows[7]; [0, 0.35, 0.7, 1].forEach(function (t) { var row = []; for (j = 0; j <= m; j++) { var s = j / m, e = s * n, a = Math.min(n - 1, Math.floor(e)), p = mix(edge[a], edge[a + 1], e - a), sc = Math.abs(Math.sin(s * c * Math.PI)), dp = 0.10 + 0.085 * Math.pow(sc, 0.6); p[1] -= t * dp - 0.002; p = add(p, mul(out, 0.004 + t * (0.022 + 0.016 * Math.sin(s * 23 + e0[2] * 5)))); row.push(p); } sk.push(row); });
      g.skin(sk, M(51, [0.40, 0.225, 0.030], 0.30, 0.5, 1, TWO), { out: [0, 2.6, 0], uv: function (i, j) { return [sk[i][j][along] / L * c + 0.5 * (c % 2), 1 + i]; } }); g.small(function () { g.pipe(sk[3], 0.006, plain([0.36, 0.20, 0.028], 0.8), { n: 4, caps: false }); });
    }
    var U = AW.u, O = AW.o, y = AW.y, t = AW.top, r = AW.ridge; side([-U, y, O], [U, y, O], [-r, t, 0.03], [r, t, 0.03], 0, [0, 0, 1]); side([U, y, -O], [-U, y, -O], [r, t, -0.03], [-r, t, -0.03], 0, [0, 0, -1]); side([U, y, O], [U, y, -O], [r, t, 0.03], [r, t, -0.03], 2, [1, 0, 0]); side([-U, y, -O], [-U, y, O], [-r, t, -0.03], [-r, t, 0.03], 2, [-1, 0, 0]);
    g.pipe([[-r - 0.02, t + 0.012, 0], [r + 0.02, t + 0.012, 0]], 0.024, BRASS, { n: 8 }); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { g.pipe(g.sag([s[0] * r, t + 0.006, s[1] * 0.02], [s[0] * U, y + 0.004, s[1] * O], 0.035, 5), 0.012, plain([0.36, 0.20, 0.028], 0.8), { n: 5 }); });
    [-r, r].forEach(function (u) { g.turned([u, t + 0.02, 0], [0, 1, 0], [[0.030, 0], [0.018, 0.035], [0.050, 0.080], [0.050, 0.108], [0.016, 0.145], [0.006, 0.185], [0, 0.19]], BRASS, { n: 12 }); });
  }
  function cartFrame(g) {                                  // what is under the cabinet: axles, springs, the handle
    [-0.55, 0.55].forEach(function (o) { g.bar([-1.24, 0.605, o], [1.24, 0.605, o], 0.07, 0.10, YELLOW); }); [-1.1, 0.35, 1.12].forEach(function (u) { g.bar([u, 0.60, -0.62], [u, 0.60, 0.62], 0.07, 0.08, YELLOW); });
    g.rod([-0.42, 0.60, -1.0], [-0.42, 0.60, 1.0], 0.034, STEEL); g.rod([0.98, 0.42, -0.80], [0.98, 0.42, 0.80], 0.028, STEEL); g.turned([0.98, 0.42, 0], [0, 1, 0], [[0.05, 0], [0.05, 0.09], [0.24, 0.10, 1], [0.24, 0.125, 1], [0.05, 0.13], [0.05, 0.17]], BOLT, { n: 14 });
    if (g.few === 1) g.small(function () { [-0.74, 0.74].forEach(function (o) { for (var i = 0; i < 4; i++) { var w0 = 0.44 - i * 0.09, row = []; for (var j = 0; j <= 8; j++) { var x = j / 4 - 1; row.push([-0.42 + x * w0, 0.585 - 0.016 * i - 0.055 * (1 - x * x), o]); } g.pipe(row, 0.0085, BOLT, { n: 4 }); } }); });
    [-0.70, 0.70].forEach(function (o) { g.pipe([[1.28, 1.43, o], [1.52, 1.47, o], [1.88, 1.62, o]], 0.021, BRASS, { bend: 0.2, n: 8 }); g.bolt([1.315, 1.43, o], [1, 0, 0], 0.030, BRASS, true); }); g.rod([1.88, 1.62, -0.80], [1.88, 1.62, 0.80], 0.034, VARNISH, { n: 12 }); [-0.80, 0.80].forEach(function (o) { g.turned([1.88, 1.62, o], [0, 0, o], [[0.036, -0.03], [0.040, 0], [0.036, 0.03], [0, 0.045]], BRASS, { n: 12 }); });
  }
  // a raised panel on a wall: u or o runs a to b, from y0 to y1, on the side that faces out (axis 0 or 2, s which way), with two gold pin lines
  function panel(g, ax, s, at, a, b, y0, y1) {
    function p(x, y, out) { return ax === 2 ? [x, y, s * (at + out)] : [s * (at + out), y, x]; }
    var d = ax === 2 ? [0, 0, s] : [s, 0, 0], m = 0.055, mid = (a + b) / 2, h = (y0 + y1) / 2; g.bar(p(mid, h, -0.01), p(mid, h, 0.018), ax === 2 ? b - a - 2 * m : y1 - y0 - 2 * m, ax === 2 ? y1 - y0 - 2 * m : b - a - 2 * m, BLACK, { up: ax === 2 ? [0, 1, 0] : [0, 0, 1], bevel: 0.016 });
    [[0, 0.0045, 0.013], [m + 0.05, 0.0215, 0.008]].forEach(function (q) { var e = q[0], o = q[1], r = q[2] / 2, w1 = 0.021, c = [p(a + e, y0 + e, o), p(b - e, y0 + e, o), p(b - e, y1 - e, o), p(a + e, y1 - e, o)]; c.forEach(function (x, i) { var z = c[(i + 1) % 4], e1 = mul(unit(sub(z, x)), r), e2 = cross(d, e1); e2 = mul(e2, w1 / r); g.flat([sub(sub(x, e1), e2), sub(add(z, e1), e2), add(add(z, e1), e2), add(sub(x, e1), e2)], PIN, 2, 1, [[r, -w1], [r, -w1], [r, w1], [r, w1]]); }); });      // the strip is wider than the line on it, which is painted by the shader and so never breaks up
  }
  function cabinet(g, burnt) {
    var C = CART, y = (C.lo + C.hi) / 2; g.block([0, y, 0], [C.u * 2, C.hi - C.lo, C.o * 2], BLACK, { bevel: 0.02 }); g.block([0, C.lo + 0.005, 0], [C.u * 2 + 0.07, 0.075, C.o * 2 + 0.07], YELLOW, { bevel: 0.016 }); g.block([0, C.hi - 0.012, 0], [C.u * 2 + 0.05, 0.045, C.o * 2 + 0.05], YELLOW, { bevel: 0.014 });
    [1, -1].forEach(function (s) { panel(g, 2, s, C.o, -1.18, -0.05, C.lo + 0.10, C.hi - 0.09); panel(g, 2, s, C.o, 0.05, 1.18, C.lo + 0.10, C.hi - 0.09); panel(g, 0, s, C.u, -0.78, 0.78, C.lo + 0.10, C.hi - 0.09); });
    g.k.group(function () {
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { [C.lo + 0.13, C.hi - 0.13].forEach(function (yy) { g.bar([s[0] * (C.u - 0.055), yy, s[1] * (C.o + 0.003)], [s[0] * (C.u + 0.006), yy, s[1] * (C.o + 0.003)], 0.011, 0.115, BRASS, { bevel: 0.004 }); g.bar([s[0] * (C.u + 0.003), yy, s[1] * (C.o - 0.055)], [s[0] * (C.u + 0.003), yy, s[1] * (C.o + 0.006)], 0.011, 0.115, BRASS, { bevel: 0.004 }); g.small(function () { [-0.034, 0.034].forEach(function (e) { g.bolt([s[0] * (C.u - 0.030), yy + e, s[1] * (C.o + 0.008)], [0, 0, s[1]], 0.0085, BRASS, true); g.bolt([s[0] * (C.u + 0.008), yy + e, s[1] * (C.o - 0.030)], [s[0], 0, 0], 0.0085, BRASS, true); }); }); }); });
      // the door on the near side: two hinges and a latch, and a drop shelf on brackets beside it
      [0.93, 1.33].forEach(function (yy) { g.rod([0.075, yy - 0.05, C.o + 0.022], [0.075, yy + 0.05, C.o + 0.022], 0.011, BRASS, { n: 8 }); g.bar([0.08, yy, C.o + 0.020], [0.16, yy, C.o + 0.020], 0.006, 0.075, BRASS, { bevel: 0.002 }); }); g.block([1.10, 1.13, C.o + 0.024], [0.05, 0.10, 0.012], BRASS, { bevel: 0.004 }); g.pipe([[1.10, 1.16, C.o + 0.03], [1.10, 1.16, C.o + 0.062], [1.10, 1.09, C.o + 0.062]], 0.0095, BRASS, { bend: 0.015, n: 8 });
    });
    g.block([0.62, 1.485, C.o + 0.20], [1.20, 0.034, 0.36], VARNISH, { bevel: 0.012 }); [0.14, 1.10].forEach(function (u) { g.pipe([[u, 1.25, C.o + 0.01], [u, 1.30, C.o + 0.05], [u, 1.465, C.o + 0.30]], 0.012, BRASS, { bend: 0.05, n: 6 }); });
    g.block([0, C.top - 0.050, 0], [C.u * 2 + 0.18, 0.062, C.o * 2 + 0.17], VARNISH, { bevel: 0.022 }); g.block([0, C.top - 0.012, 0], [C.cu * 2 + 0.06, 0.022, C.co * 2 + 0.06], burnt ? metal([0.21, 0.205, 0.20], 0.55, 1) : metal([0.50, 0.50, 0.50], 0.22, 0.5), { bevel: 0.006 });
  }
  function glassCase(g, clear) {
    var C = CART, u = C.cu, o = C.co, a = C.top, b = C.lid, i, v = []; for (i = 0; i <= 4; i++) v.push(-u + i * u / 2);
    if (clear) { for (i = 0; i < 4; i++) { g.glass([v[i], a, o], [v[i + 1], a, o], [v[i + 1], b, o], [v[i], b, o]); g.glass([v[i + 1], a, -o], [v[i], a, -o], [v[i], b, -o], [v[i + 1], b, -o]); } [-1, 0].forEach(function (z) { g.glass([-u, a, o * z], [-u, a, o * (z + 1)], [-u, b, o * (z + 1)], [-u, b, o * z]); g.glass([u, a, o * (z + 1)], [u, a, o * z], [u, b, o * z], [u, b, o * (z + 1)]); }); return; }
    [-1, 1].forEach(function (s) { v.forEach(function (x, i) { var w0 = i % 4 ? 0.026 : 0.046; g.bar([x, a, s * o], [x, b, s * o], w0, w0, BRASS, { bevel: 0.006 }); }); g.bar([s * u, a, 0], [s * u, b, 0], 0.026, 0.026, BRASS, { bevel: 0.006 }); [a + 0.02, b - 0.02].forEach(function (y) { g.bar([-u, y, s * o], [u, y, s * o], 0.034, 0.044, BRASS, { bevel: 0.007 }); g.bar([s * u, y, -o], [s * u, y, o], 0.034, 0.044, BRASS, { bevel: 0.007 }); }); });
    g.block([0, b + 0.028, 0], [u * 2 + 0.10, 0.05, o * 2 + 0.10], plain([0.58, 0.55, 0.47], 0.5, 0.4), { bevel: 0.012 }); g.block([0, b + 0.062, 0], [u * 2 + 0.16, 0.03, o * 2 + 0.16], YELLOW, { bevel: 0.01 });
  }
  var POT = M(42, [0.62, 0.60, 0.57], 0.20, 0.3, 1);
  function pot(g, c) { g.turned(c, [0, 1, 0], [[0, -0.005], [0.13, 0], [0.175, 0.025], [0.19, 0.07], [0.19, 0.235], [0.200, 0.240, 1], [0.200, 0.258, 1], [0.182, 0.258, 1], [0.182, 0.09], [0.12, 0.03], [0, 0.028]], POT, { n: 28 }); }
  function kettle(g) {                                     // hung from the ceiling by its yoke, lid half open, oil burnt onto its side
    var c = [0.10, 2.40, 0]; pot(g, c);
    [0, 1].forEach(function (i) { var h = [c[0], c[1] + 0.262, 0], a = i ? -0.95 : 0, rows = [], e, f; for (e = 0; e <= 3; e++) { var row = []; for (f = 0; f <= 12; f++) { var r = 0.19 * e / 3, z = f / 12 * Math.PI, x = Math.sin(z) * r * (i ? -1 : 1), oo = Math.cos(z) * r, y = 0.020 * (1 - e / 3); row.push([h[0] + (i ? x * Math.cos(a) - y * Math.sin(a) : x), h[1] + (i ? -x * Math.sin(-a) * 1 + y * Math.cos(a) : y), oo]); } rows.push(row); } g.skin(rows, M(42, POT.c, 0.20, 0.3, 1, TWO), { thick: 0.006, flip: !i }); });
    g.pipe([[c[0], c[1] + 0.12, 0.205], [c[0], c[1] + 0.42, 0.205], [c[0], c[1] + 0.42, -0.205], [c[0], c[1] + 0.12, -0.205]], 0.012, STEEL, { bend: 0.04, n: 7 }); g.rod([c[0], c[1] + 0.42, 0], [c[0], CART.lid, 0], 0.014, STEEL); [-0.205, 0.205].forEach(function (o) { g.bolt([c[0], c[1] + 0.12, o * 1.03], [0, 0, o], 0.018, BRASS, true); }); g.pipe([[c[0] - 0.10, c[1] + 0.25, 0], [c[0] - 0.10, c[1] + 0.36, 0], [c[0] - 0.24, c[1] + 0.40, 0]], 0.010, STEEL, { bend: 0.03, n: 6 });
  }
  var BULB = [[-0.62, 2.82, 0], [0.66, 2.82, 0]];
  function bulbs(g) { BULB.forEach(function (p) { g.rod([p[0], CART.lid, 0], [p[0], p[1] + 0.075, 0], 0.007, BRASS, { n: 6 }); g.turned([p[0], p[1] + 0.030, 0], [0, 1, 0], [[0.017, 0], [0.021, 0.012], [0.021, 0.052], [0, 0.062]], BRASS, { n: 10 }); g.turned([p[0], p[1] - 0.045, 0], [0, 1, 0], [[0, 0], [0.018, 0.005], [0.027, 0.024], [0.025, 0.045], [0.015, 0.078]], M(60, [1, 0.70, 0.36], 0, 0, 0, { e: 11.9 }), { n: 10 }); }); }
  function cartWheels(g) { [1, -1].forEach(function (s) { woodWheel(g, [-0.42, 0.60, s * 1.02], 0.62, 14, s); woodWheel(g, [0.98, 0.405, s * 0.86], 0.42, 12, s); }); }
  model("gear-cart", 4.4, 3.9, 2.4, function (g) {
    cartFrame(g); cartWheels(g); cabinet(g); glassCase(g); heap(g); kettle(g); bulbs(g); awning(g); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { g.pipe([[s[0] * CART.cu, 2.80, s[1] * CART.co], [s[0] * (AW.u - 0.02), AW.y - 0.01, s[1] * (AW.o - 0.02)]], 0.011, BRASS, { n: 6 }); });
    var i, u, o; g.small(function () { for (i = 0; i < 56; i++) { u = (g.rnd() * 2 - 1) * 1.15; o = (g.rnd() * 2 - 1) * 0.76; piece(g, [u, CART.top + 0.012 + heapAt(u, o), o], 0.024 + 0.010 * g.rnd()); } for (i = 0; i < 26; i++) { var s = g.rnd() < 0.7 ? 1 : -1; piece(g, g.rnd() < 0.6 ? [(g.rnd() * 2 - 1) * 1.3, CART.top - 0.005, s * (0.89 + 0.07 * g.rnd())] : [0.62 + (g.rnd() - 0.5) * 1.1, 1.515, CART.o + 0.06 + 0.28 * g.rnd()], 0.020 + 0.008 * g.rnd()); } });
    glassCase(g, true); [[-0.42, 1.02], [-0.42, -1.02], [0.98, 0.86], [0.98, -0.86]].forEach(function (p) { g.blades([[p[0] - 0.13, 0, p[1]], [p[0] + 0.13, 0, p[1]]], 0.030, { each: 170 }); }); g.small(function () { for (i = 0; i < 24; i++) { var a = g.rnd() * TURN, r = 1.1 + g.rnd() * 0.7; piece(g, [Math.cos(a) * r * 1.3, 0.030, Math.sin(a) * r], 0.022); } });
  });
  function cartGhost(g) { var C = CART; cartFrame(g); cartWheels(g); g.block([0, 1.12, 0], [2.6, 0.95, 1.8], GHOST); g.block([0, 1.62, 0], [2.78, 0.07, 1.97], GHOST); g.block([0, 1.85, 0], [2.3, 0.35, 1.5], GHOST); g.block([0, 3.04, 0], [2.55, 0.08, 1.75], GHOST); var a = [[-AW.u, 2.93, -AW.o], [AW.u, 2.93, -AW.o], [AW.u, 2.93, AW.o], [-AW.u, 2.93, AW.o]], b = a.map(function (p) { return [p[0], AW.y, p[2]]; }), c = a.map(function (p) { return [p[0] * 0.32, AW.top, p[2] * 0.03]; }); g.skin([a, b, c], GHOST, { closed: true }); }
  model("gear-cart-g", 13, 1, 13, function (g) { g.ghost(function () { cartGhost(g); }); g.ground(3, 6.6, 6.2, 0.4, -0.5, 0.22); [[-0.42, 1.02, 0.17], [-0.42, -1.02, 0.17], [0.98, 0.86, 0.13], [0.98, -0.86, 0.13]].forEach(function (p) { g.press([p[0] - p[2] * 0.7, 0, p[1]], [p[0] + p[2] * 0.7, 0, p[1]], 0.18, { deep: 0.92 }); }); });
  // the pieces it goes up in, and what is left standing
  model("gear-awning", 3.4, 1, 2.4, function (g) { g.at({ at: [0, -3.25, 0] }, function () { awning(g); }); });
  model("gear-wheel", 1.3, 1.3, 0.3, function (g) { woodWheel(g, [0, 0, 0], 0.62, 14, 1); });
  // The spill: a mound that has run down off the tray against the cabinet's side. Its rim goes under the grass, and GEAR_F leaves whole pieces out along it
  var SPILL = M(52, [0.80, 0.66, 0.36], 0.8, 1, 0);
  function spillAt(u, o) { var a = (u + 0.25) / 0.98, b = (o - 1.02) / 0.68, d = Math.sqrt(a * a + b * b), w0 = Math.atan2(b, a), e = 1 + 0.16 * Math.sin(w0 * 3 + 1) + 0.10 * Math.sin(w0 * 5 + 0.4) + 0.06 * Math.sin(w0 * 9 + 2); d /= e; return 0.46 * Math.exp(-d * d * 1.9) - 0.052 + 0.030 * Math.sin(u * 7.1 + o * 5.3) * Math.sin(o * 9.7 - u * 4.1) * Math.exp(-d * d * 0.7) + 0.012 * Math.sin(u * 21) * Math.sin(o * 19 + 1); }
  model("gear-wreck", 4, 2, 4, function (g) {
    var i, j, rows = [], u = CART.cu, o = CART.co;
    g.at({ at: [0.20, -0.335, -0.10], turn: 14, lean: 17.6 }, function () {
      cabinet(g, true); cartFrame(g); woodWheel(g, [-0.42, 0.60, -1.02], 0.62, 14, -1); woodWheel(g, [0.98, 0.405, -0.86], 0.42, 12, -1); [[-u, -o, 0.9, 0.3, -0.2], [-u / 2, -o, 0.5, -0.2, -0.3], [u, -o, 1.2, 0.15, 0.1], [u, o, 0.4, 0.2, 0.3], [0, o, 0.7, 0.5, 0.2]].forEach(function (p) { g.pipe([[p[0], CART.top, p[1]], [p[0] + p[3] * 0.4, CART.top + p[2] * 0.6, p[1] + p[4] * 0.2], [p[0] + p[3], CART.top + p[2], p[1] + p[4]]], 0.018, BRASS, { bend: 0.1, n: 6 }); }); g.pipe([[-u, CART.top + 0.02, -o], [-0.2, CART.top + 0.05, -o - 0.05], [u, CART.top + 0.02, -o]], 0.018, BRASS, { n: 6 });
      g.bar([-u, CART.top + 0.02, o], [0.35, CART.top + 0.02, o], 0.034, 0.044, BRASS, { bevel: 0.007 }); g.bar([-u, CART.top + 0.02, -o], [-u, CART.top + 0.02, o], 0.034, 0.044, BRASS, { bevel: 0.007 });
      // what stayed on the tray, in a tongue toward the low side
      for (i = 0; i <= 26; i++) { var row = []; for (j = 0; j <= 10; j++) { var x = -1.18 + i / 26 * 1.85, z = -0.25 + j / 10 * 1.06, e = Math.sin(i / 26 * Math.PI), h = 0.20 * Math.pow(j / 10, 1.3) * Math.sqrt(e) * (0.75 + 0.25 * Math.sin(x * 5.1 + z * 3)) + 0.012 * Math.sin(x * 23) * Math.sin(z * 19) - 0.020; row.push([x, CART.top + h, z]); } rows.push(row); } g.skin(rows, M(52, [0.80, 0.66, 0.36], 0.8, 0.4, 0), { out: [-0.25, -9, 0.3] }); g.skin([rows.map(function (r) { return [r[10][0], CART.top - 0.01, r[10][2] + 0.03]; }), rows.map(function (r) { return r[10]; })], M(52, [0.80, 0.66, 0.36], 0.8, 0.4, 0), { out: [-0.25, 1.6, -2] });
      g.small(function () { for (i = 0; i < 24; i++) piece(g, [(g.rnd() * 2 - 1) * 1.15, CART.top + 0.012, -0.78 + 1.5 * Math.pow(g.rnd(), 0.6)], 0.022 + 0.008 * g.rnd()); });
    });
    // burnt grass under and round it
    g.k.group(function () { g.k.face([-2.5, 0.024, 2.3], [2.7, 0.024, 2.3], [2.7, 0.024, -2.1], [-2.5, 0.024, -2.1], M(91, [0.0045, 0.0040, 0.0035], 0.86, 0, 1), { blend: true, cell: 99, uv: [[-1, -1], [-1, 1], [1, 1], [1, -1]] }); });
  });

  // what pours out of it. Drawn small at first, close against the cabinet, and let out to its full size over half a second
  model("gear-spill", 4, 1, 4, function (g) {
    var rows = [], i, j; for (i = 0; i <= 44; i++) { var line = []; for (j = 0; j <= 30; j++) { var a = -1.95 + i / 44 * 3.4, b = 0.62 + j / 30 * 1.55; line.push([a, spillAt(a, b), b]); } rows.push(line); } g.skin(rows, SPILL, { out: [-0.25, -9, 1.2] });
    g.small(function () { for (i = 0; i < 110; i++) { var a = g.rnd() * TURN, r = 0.75 + 1.5 * Math.pow(g.rnd(), 1.7), x = -0.25 + Math.cos(a) * r * 1.3, z = 1.2 + Math.sin(a) * r * 0.9; piece(g, [x, Math.max(0.030, spillAt(x, z) + 0.02), z], 0.024 + 0.010 * g.rnd()); } });
  });
  model("gear-corn", 0.2, 0.2, 0.2, function (g) { piece(g, [0, 0, 0], 0.036); });      // one popped kernel
  model("gear-pot", 0.8, 0.8, 0.8, function (g) { pot(g, [0, -0.13, 0]); g.pipe([[0, -0.01, 0.205], [0.06, 0.22, 0.205], [0.10, 0.27, -0.16], [0, -0.01, -0.205]], 0.012, STEEL, { bend: 0.05, n: 7 }); });
  // a splintered board of the cabinet: black lacquer with its gold line on one face, raw wood on the other
  model("gear-shard", 0.8, 0.4, 0.2, function (g) {
    var rows = [], i, j; for (i = 0; i <= 1; i++) { var r = []; for (j = 0; j <= 8; j++) r.push([(i * 2 - 1) * (0.23 + (j % 2 ? 0.055 : -0.02) * (0.4 + g.rnd()) + 0.03 * Math.sin(j * 2.1 + i * 3)), -0.085 + j / 8 * 0.17, 0]); rows.push(r); }
    g.skin(rows, M(40, [0.0135, 0.0135, 0.0150], 0.16, 0.9, 0), { thick: 0.024, back: M(49, [0.30, 0.19, 0.095], 0.8, 0.2, 0), out: [0, 0, -1] }); g.bar([-0.19, 0.052, 0.002], [0.20, 0.052, 0.002], 0.004, 0.010, paint([0.56, 0.315, 0.026], 0.28, 0.4), { up: [0, 1, 0], bevel: 0.001 });
  });
  // a pinch of loose soil: seven crumbs flying close together
  model("gear-crumb", 0.4, 0.4, 0.4, function (g) { var soil = plain([0.026, 0.0185, 0.0105], 0.95, 0), i; for (i = 0; i < 7; i++) { var a = i * 2.4 + g.rnd(), r = 0.05 + 0.11 * g.rnd(), h = 0.005 + 0.0135 * g.rnd() * g.rnd() + 0.004; g.turned([Math.cos(a) * r, (g.rnd() - 0.5) * 0.14, Math.sin(a) * r], unit([g.rnd() - 0.5, 1, g.rnd() - 0.5]), [[0, 0], [h * 0.9, h * 0.4], [h, h * 1.1], [0, h * 1.7]], soil, { n: 5 }); } });
  // a clod of turf: damp soil, and the blades that came out with it
  model("gear-clod", 0.3, 0.3, 0.3, function (g) {
    var soil = plain([0.034, 0.024, 0.0135], 0.95, 0), i; [[0, 0, 0, 0.026], [0.020, 0.005, 0.009, 0.018], [-0.017, -0.004, 0.012, 0.019], [0.004, 0.008, -0.019, 0.016]].forEach(function (p, i) { var r = p[3]; g.turned([p[0], p[1] - r * 0.8, p[2]], unit([0.4 * Math.sin(i * 2.4), 1, 0.4 * Math.cos(i * 1.7)]), [[0, 0], [r * 0.8, r * 0.35], [r * (0.9 + 0.2 * g.rnd()), r * 0.9], [r * 0.7, r * 1.4], [0, r * 1.7]], soil, { n: 6 }); });
    for (i = 0; i < 9; i++) { var a = g.rnd() * TURN, d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2] * 0.0055, 0, d[0] * 0.0055], p = [d[0] * 0.012, 0.012, d[2] * 0.012], h = 0.022 + 0.030 * g.rnd(), q = add(p, add(mul(d, h * 0.45), [0, h * 0.75, 0])), e = add(q, add(mul(d, h * 0.55), [0, h * 0.20, 0])), hue = g.rnd(); (function (hue) { g.skin([[sub(p, s), add(p, s)], [sub(q, mul(s, 0.8)), add(q, mul(s, 0.8))], [e, add(e, mul(s, 0.05))]], M(92, [0.045, 0.075, 0.016], 0, 0, 0, TWO), { uv: function (i) { return [hue, i / 2]; } }); })(hue); }
  });

  // ================================================================ the passing machine
  // Two fat rubber wheels, nearly flat, side by side, tipped toward each other with the ball squeezed between them. Under each a motor.
  // The whole head is rolled toward the near side line, so that both wheels show their faces. a: from the far wheel to the near one, b: up, u: the way the ball goes
  var SR = Math.sin(40 / 180 * Math.PI), CR = Math.cos(40 / 180 * Math.PI), ST = Math.sin(18 / 180 * Math.PI), CT = Math.cos(18 / 180 * Math.PI);
  function hd(a, b, u) { return [u, 1.86 - a * SR + b * CR, a * CR + b * SR]; }
  function hv(a, b) { return [0, -a * SR + b * CR, a * CR + b * SR]; }
  var FRAME = paint([0.56, 0.315, 0.026], 0.24, 0.62), DARK = paint([0.022, 0.022, 0.025], 0.36, 0.45), TIP0 = metal([0.42, 0.41, 0.39], 0.36, 0.7), POST = [0, 0, -0.296], FEET = [[-1.30, -0.03, -0.296], [0.88, -0.03, 0.62], [0.88, -0.03, -1.21]];
  var CORD = [[-0.70, 0.76, 0], [-0.69, 0.42, 0.03], [-0.74, 0.07, 0.12], [-0.98, 0.005, 0.50], [-1.36, 0.007, 0.42], [-1.60, 0.004, 0.80], [-1.38, 0.007, 1.16], [-1.72, 0.004, 1.46], [-2.30, 0.007, 1.36], [-2.95, -0.004, 1.62]];
  function headWheel(g, s) {
    var c = hd(s * 0.86, 0.216, 0), ax = hv(-s * ST, CT), sg = s > 0 ? 0 : 1, rub = M(54, [0.415, 0.345, 0.225], 0.50, sg, 0), disc = M(54, [0.255, 0.258, 0.255], 0.24, sg, 1);
    g.turned(c, ax, [[0.50, -0.150], [0.54, -0.176], [0.615, -0.180], [0.668, -0.166], [0.692, -0.135], [0.699, -0.10], [0.702, 0], [0.699, 0.10], [0.692, 0.135], [0.668, 0.166], [0.615, 0.180], [0.54, 0.176], [0.50, 0.150]], rub, { n: 72 });
    g.turned(c, ax, [[0.515, 0.158], [0.490, 0.155, 1], [0.470, 0.112], [0.430, 0.086], [0.300, 0.066], [0.200, 0.074], [0.165, 0.096], [0.150, 0.128, 1], [0.105, 0.132, 1]], disc, { n: 48, flat: true });
    g.turned(c, ax, [[0.112, 0.120, 1], [0.112, 0.150, 1], [0.082, 0.152, 1], [0.078, 0.176], [0.058, 0.196], [0, 0.204]], CHROME, { n: 20 }); g.turned(c, mul(ax, -1), [[0.515, 0.158], [0.47, 0.12], [0.30, 0.08], [0.10, 0.10], [0, 0.10]], disc, { n: 32, flat: true });
    return [c, ax];
  }
  function machineBody(g) {
    [1, -1].forEach(function (s) {
      var w0 = headWheel(g, s), c = w0[0], ax = w0[1], pl = add(c, mul(ax, -0.232)), pr = [[0, -0.640], [0.10, -0.640], [0.135, -0.622, 1], [0.150, -0.600]], i; for (i = 0; i < 7; i++) pr.push([0.150, -0.585 + i * 0.040, 1], [0.164, -0.580 + i * 0.040, 1], [0.164, -0.566 + i * 0.040, 1], [0.150, -0.561 + i * 0.040, 1]); pr.push([0.150, -0.285], [0.120, -0.255, 1], [0.120, -0.240]); g.turned(c, ax, pr, DARK, { n: 16 });
      g.bar(add(pl, [-0.20, 0, 0]), add(pl, [0.20, 0, 0]), 0.36, 0.028, FRAME, { up: ax, bevel: 0.006 }); g.rod(add(c, mul(ax, -0.25)), add(c, mul(ax, -0.09)), 0.045, STEEL, { n: 12 }); [-0.13, 0.13].forEach(function (u) { g.bar(add(hd(s * 0.80, -0.052, 0), [u, 0, 0]), add(hd(s * 0.56, -0.44, 0), [u, 0, 0]), 0.045, 0.085, FRAME, { up: hv(s * 0.85, -0.5), bevel: 0.008 }); });
      g.small(function () { var q = unit(cross(ax, [1, 0, 0])); [[-0.15, 0.11], [0.15, 0.11], [-0.15, -0.11], [0.15, -0.11]].forEach(function (e) { g.bolt(add(add(pl, mul(ax, -0.014)), add([e[0], 0, 0], mul(q, e[1]))), mul(ax, -1), 0.019); }); });
    });
    g.bar(hd(-0.66, -0.46, 0), hd(0.66, -0.46, 0), 0.115, 0.115, FRAME, { up: hv(0, 1), bevel: 0.014 }); var pv = hd(0, -0.46, 0);
    // the joint it tilts on, the upright, and three thin legs
    g.block([pv[0], pv[1], pv[2]], [0.19, 0.20, 0.17], FRAME, { bevel: 0.02 }); g.turned([0.095, pv[1], pv[2]], [1, 0, 0], [[0.022, 0], [0.022, 0.10, 1], [0.060, 0.105], [0.068, 0.125], [0.060, 0.150], [0, 0.158]], RUBBER, { n: 12 }); g.bolt([-0.096, pv[1], pv[2]], [-1, 0, 0], 0.034);
    g.rod([0, 0.52, POST[2]], [0, pv[1] - 0.05, POST[2]], 0.055, FRAME, { n: 16 }); g.turned([0, 0.44, POST[2]], [0, 1, 0], [[0, 0], [0.050, 0.004], [0.064, 0.02], [0.064, 0.10, 1], [0.05, 0.10]], RUBBER, { n: 14 }); g.turned([0, 1.10, POST[2]], [0, 1, 0], [[0.056, 0, 1], [0.098, 0.004], [0.100, 0.012], [0.100, 0.17], [0.098, 0.178], [0.056, 0.182, 1]], FRAME, { n: 18 }); g.turned([0, 0.66, POST[2]], [0, 1, 0], [[0.056, 0, 1], [0.076, 0.003], [0.076, 0.085], [0.056, 0.088, 1]], FRAME, { n: 16 });
    FEET.forEach(function (f) {
      var d = unit([f[0], 0, f[2] - POST[2]]), a = add([0, 1.21, POST[2]], mul(d, 0.10)), e = sub(f, a), l = size(e), knee = add(a, mul(e, 0.88)), mid = add(a, mul(e, 0.50)); g.bar(add([0, 1.21, POST[2]], mul(d, 0.05)), add([0, 1.19, POST[2]], mul(d, 0.17)), 0.10, 0.13, FRAME, { bevel: 0.012 });
      g.rod(a, knee, 0.036, FRAME, { n: 12 }); g.rod(knee, f, 0.031, TIP0, { n: 12 }); g.pipe([add(a, mul(e, 0.855)), add(a, mul(e, 0.90))], 0.044, FRAME, { n: 12 }); g.bar(add([0, 0.70, POST[2]], mul(d, 0.06)), mid, 0.014, 0.050, STEEL, { bevel: 0.004 }); g.small(function () { g.bolt(add(mid, [0, 0, 0.036]), [0, 0, 1], 0.017); });
    });
    // the tray the ball is laid in: one sheet of aluminium, bent, on two arms
    var X = [[-0.250, 0.275], [-0.232, 0.262], [-0.215, 0.150], [-0.165, 0.050], [-0.085, 0.006], [0, 0], [0.085, 0.006], [0.165, 0.050], [0.215, 0.150], [0.232, 0.262], [0.250, 0.275]], rows = [-1.78, -1.74, -1.5, -1.2, -0.9, -0.70, -0.66].map(function (u) { var up = (-0.66 - u) * 0.11, fl = u < -1.73 ? 1.08 : 1; return X.map(function (x) { return [u, 1.655 + up + x[1], x[0] * fl]; }); });
    g.skin(rows, M(42, [0.68, 0.685, 0.70], 0.33, 0.35, 0.3), { thick: 0.015, flip: false }); g.bar([-0.05, pv[1] + 0.02, pv[2] + 0.02], [-0.92, 1.635, -0.09], 0.05, 0.07, FRAME); g.bar([-0.05, pv[1] - 0.05, pv[2]], [-1.48, 1.70, 0], 0.045, 0.06, FRAME); [[-0.92, 1.655], [-1.48, 1.722]].forEach(function (e) { g.bar([e[0], e[1] - 0.012, -0.17], [e[0], e[1] - 0.012, 0.17], 0.07, 0.022, FRAME); });
    // the box it is worked from: grey paint, a black plate, a dial for each motor one above the other, a switch, and the lamp that is green when it is ready. Then the hose between the motors, and the cord
    var bx = [-0.64, 0.96, 0.0], ink = plain([0.52, 0.52, 0.50], 0.5, 0.2); g.block(bx, [0.30, 0.44, 0.17], paint([0.115, 0.12, 0.125], 0.34, 0.35), { bevel: 0.018 }); g.block([bx[0], bx[1], bx[2] + 0.086], [0.242, 0.372, 0.008], plain([0.013, 0.013, 0.014], 0.42, 0.3), { bevel: 0.003 }); g.bar([0, 0.98, POST[2] + 0.03], [-0.52, 0.98, -0.07], 0.022, 0.07, FRAME);
    g.small(function () {
      [[0.086, 2.5], [-0.090, 0.9]].forEach(function (e) {
        var p = [bx[0] - 0.040, bx[1] + e[0], bx[2] + 0.090], q, a, c, n; for (q = 0; q < 11; q++) { a = (-54 + q * 28.8) / 180 * Math.PI; c = Math.cos(a); n = Math.sin(a); g.flat([[0.056, -0.0022], [q % 5 ? 0.066 : 0.074, -0.0022], [q % 5 ? 0.066 : 0.074, 0.0022], [0.056, 0.0022]].map(function (k) { return add(p, [c * k[0] - n * k[1], n * k[0] + c * k[1], 0.0012]); }), ink, 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
        g.turned(p, [0, 0, 1], [[0.049, 0], [0.047, 0.008, 1], [0.036, 0.011], [0.033, 0.040], [0.028, 0.044, 1], [0, 0.0445]], RUBBER, { n: 16 }); g.bar(add(p, [Math.cos(e[1]) * 0.012, Math.sin(e[1]) * 0.012, 0.045]), add(p, [Math.cos(e[1]) * 0.032, Math.sin(e[1]) * 0.032, 0.045]), 0.006, 0.003, ink, { up: [0, 0, 1], bevel: 0.001 });
      });
      var u = bx[0] + 0.078, o = bx[2] + 0.090; g.turned([u, bx[1] - 0.060, o], [0, 0, 1], [[0.021, 0], [0.021, 0.006, 1], [0.013, 0.007], [0.013, 0.018], [0.009, 0.021]], CHROME, { n: 12 }); g.rod([u, bx[1] - 0.060, o + 0.016], [u, bx[1] - 0.036, o + 0.056], 0.0062, CHROME, { n: 8 });      // the switch, thrown up
      g.turned([u, bx[1] + 0.118, o], [0, 0, 1], [[0.024, 0], [0.024, 0.008, 1], [0.019, 0.010]], CHROME, { n: 14 }); g.turned([u, bx[1] + 0.118, o + 0.008], [0, 0, 1], [[0.0185, 0], [0.0165, 0.010], [0.009, 0.017], [0, 0.019]], M(61, [0.5, 0.5, 0.5], 0.2), { n: 12 });      // the lamp
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (e) { g.bolt([bx[0] + e[0] * 0.108, bx[1] + e[1] * 0.173, bx[2] + 0.090], [0, 0, 1], 0.0075, BOLT, true); }); g.turned([bx[0] - 0.06, bx[1] - 0.215, bx[2]], [0, -1, 0], [[0.030, 0], [0.030, 0.018, 1], [0.019, 0.022], [0.016, 0.050]], RUBBER, { n: 10 });
    });
    var nm = add(hd(0.86, 0.216, 0), mul(hv(-ST, CT), -0.60)), fm = add(hd(-0.86, 0.216, 0), mul(hv(ST, CT), -0.60)), black = plain([0.017, 0.017, 0.018], 0.42, 0.4), cord = plain([0.62, 0.115, 0.012], 0.45, 0.5);
    g.pipe(g.curve([add(nm, [-0.05, 0.02, 0]), [-0.10, 0.72, 0.58], [-0.24, 0.62, 0.16], [-0.26, 0.92, -0.52], [-0.18, 1.62, -1.12], add(fm, [-0.04, 0, -0.02])], 7), 0.030, black, { n: 9 }); g.pipe(g.curve([[bx[0] + 0.09, bx[1] - 0.20, bx[2]], [-0.44, 0.66, 0.06], [-0.26, 0.82, 0.30], [-0.10, 1.06, 0.52]], 6), 0.013, black, { n: 6 });
    g.pipe(g.curve(CORD, 9), 0.0145, cord, { n: 7 });
    // a small tire to wheel it about on
    var t0 = [-1.17, 0.165, POST[2] + 0.115]; g.turned(t0, [0, 0, 1], [[0.085, -0.036], [0.130, -0.042], [0.155, -0.024], [0.158, 0], [0.155, 0.024], [0.130, 0.042], [0.085, 0.036]], RUBBER, { n: 24 }); g.turned(t0, [0, 0, 1], [[0.088, -0.030, 1], [0.088, 0.030, 1], [0.050, 0.020], [0.030, 0.046, 1], [0, 0.048]], plain([0.55, 0.55, 0.53], 0.35, 0.5), { n: 18 }); g.rod([t0[0], t0[1], POST[2] - 0.03], [t0[0], t0[1], t0[2] + 0.05], 0.014, STEEL);
  }
  model("gear-machine", 3.6, 3.5, 3, function (g) { machineBody(g); FEET.forEach(function (f) { g.blades([[f[0] - 0.05, 0, f[2]], [f[0] + 0.05, 0, f[2]]], 0.028, { each: 190 }); }); g.blades(g.curve(CORD, 9).filter(function (p) { return p[1] < 0.03; }).map(function (p) { return [p[0], 0, p[2]]; }), 0.004, { each: 42 }); });
  model("gear-machine-g", 11, 1, 11, function (g) { g.ghost(function () { machineBody(g); }); g.ground(4, 5.4, 5.4, -0.3, -0.2, 0.22); FEET.forEach(function (f) { g.press([f[0] - 0.02, 0, f[2]], [f[0] + 0.02, 0, f[2]], 0.150, { deep: 0.92 }); }); g.press([-1.17, 0, -0.18], [-1.17, 0, -0.17], 0.150, { deep: 0.7 }); g.pressLine(g.curve(CORD, 9).filter(function (p) { return p[1] < 0.03; }).map(function (p) { return [p[0] - 0.012, 0, p[2] - 0.016]; }), 0.050, { deep: 0.62 }); });

  // ================================================================ the drumline's drums, on their low stage
  // Lacquered shells, white heads under flat hoops, ten rods each way into chrome lugs, three legs. They are three times life size, like everything the ball lands on.
  var DR = { r: 1.28, lo: 0.50, hi: 1.36, head: 1.405 };
  function drum(g, dark) {
    var shell = M(44, dark ? [0.0115, 0.0115, 0.0130] : [0.60, 0.365, 0.024], 0.09, dark ? 0.35 : 0.7, 0), band = M(44, [0.0115, 0.0115, 0.0130], 0.10, 0, 0), i, R = DR.r;
    g.turned([0, 0, 0], [0, 1, 0], [[R - 0.03, DR.lo, 1], [R - 0.004, DR.lo], [R, DR.lo + 0.004], [R, DR.hi], [R - 0.01, DR.hi + 0.01, 1]], shell, { n: 56 });
    [[DR.lo - 0.035, 1], [1.268, 0]].forEach(function (h) { var y = h[0]; g.turned([0, 0, 0], [0, 1, 0], [[1.300, y, 1], [1.331, y, 1], [1.338, y + 0.007], [1.338, y + 0.163], [1.331, y + 0.170, 1], [1.300, y + 0.170, 1], [1.294, y + 0.160], [1.294, y + 0.06, 1]], band, { n: 56 }); g.turned([0, 0, 0], [0, 1, 0], [[1.338, y + 0.058, 1], [1.3425, y + 0.062], [1.3425, y + 0.106], [1.338, y + 0.110, 1]], CHROME, { n: 56 }); });
    g.turned([0, 0, 0], [0, 1, 0], [[1.262, DR.head - 0.045, 1], [1.294, DR.head - 0.043], [1.294, DR.head - 0.008], [1.268, DR.head - 0.004, 1]], metal([0.55, 0.55, 0.56], 0.25, 0.3), { n: 56 }); var pr = [0, 0.16, 0.32, 0.48, 0.64, 0.80, 0.96, 1.10, 1.20, 1.245].map(function (r) { return [r, DR.head]; }); pr.push([1.262, DR.head - 0.006], [1.272, DR.head - 0.022]); pr.reverse(); g.turned([0, 0, 0], [0, 1, 0], pr, M(45, [0.36, 0.35, 0.315], 0.30, 0.6, 0), { n: 56, flat: true });
    for (i = 0; i < 10; i++) g.at({ turn: -i * 36 - 18 }, function () {                 // one lug with its two rods, its ears on the hoops, its plate and screws
      g.small(function () { g.bar([R + 0.004, 0.755, 0], [R + 0.004, 1.115, 0], 0.012, 0.115, CHROME, { up: [0, 0, 1], bevel: 0.005 }); [0.770, 1.100].forEach(function (y) { g.bolt([R + 0.010, y, 0], [1, 0, 0], 0.015, BOLT, true); }); });
      g.k.group(function () {
        g.turned([R + 0.032, 0.785, 0], [0, 1, 0], [[0.012, 0], [0.030, 0.012], [0.046, 0.055], [0.051, 0.15], [0.046, 0.245], [0.030, 0.288], [0.012, 0.300]], CHROME, { n: 12 });
        [[1.06, 1.462, 1.350, 1], [0.81, 0.442, 0.555, -1]].forEach(function (e) { var x = R + 0.082, s = e[3]; g.rod([R + 0.060, e[0], 0], [x, e[1], 0], 0.0175, CHROME, { n: 8 }); g.small(function () { g.bar([x, e[1] - s * 0.004, 0], [x, e[1] + s * 0.050, 0], 0.030, 0.030, CHROME, { up: [0, 0, 1], bevel: 0.005 }); g.turned([x, e[1] - s * 0.018, 0], [0, s, 0], [[0.018, 0], [0.034, 0.002], [0.034, 0.014], [0.018, 0.017]], CHROME, { n: 12 }); }); g.bar([x - 0.004, e[2], 0], [x - 0.004, e[2] + s * 0.095, 0], 0.052, 0.088, CHROME, { up: [0, 0, 1], bevel: 0.010 }); g.bar([x - 0.095, e[2] + s * 0.098, 0], [x + 0.022, e[2] + s * 0.098, 0], 0.088, 0.020, CHROME, { bevel: 0.007 }); });
      });
    });
    [40, 160, 280].forEach(function (a) { g.at({ turn: a }, function () { var x = R + 0.10; g.block([R + 0.045, 0.92, 0], [0.10, 0.20, 0.16], CHROME, { bevel: 0.016 }); g.pipe([[x, 1.10, 0], [x, 0.60, 0], [x + 0.13, 0.36, 0]], 0.026, CHROME, { bend: 0.12, n: 9 }); g.turned([x + 0.14, 0.320, 0], [0, 1, 0], [[0, 0], [0.050, 0.002], [0.056, 0.016], [0.046, 0.060], [0.036, 0.085, 1], [0.026, 0.088]], RUBBER, { n: 12 }); g.rod([x, 0.92, -0.08], [x, 0.92, -0.15], 0.012, BOLT); g.bar([x, 0.885, -0.150], [x, 0.955, -0.150], 0.016, 0.030, CHROME, { up: [0, 0, 1], bevel: 0.006 }); }); });
    g.at({ turn: -72 }, function () { g.turned([R, 1.165, 0], [1, 0, 0], [[0.075, 0], [0.074, 0.005], [0.062, 0.008, 1], [0.060, 0.006, 1], [0.022, 0.006, 1], [0.018, 0.012], [0.012, 0.012, 1], [0.010, 0.002]], BRASS, { n: 22 }); });
  }
  function drumGhosts(g, list) { list.forEach(function (u) { g.turned([u, 0, 0], [0, 1, 0], [[0.02, 0.47], [1.34, 0.47, 1], [1.34, 1.43, 1], [0.02, 1.41]], GHOST, { n: 40 }); }); }
  [["gear-drum-a", true], ["gear-drum-b", false]].forEach(function (e) { model(e[0], 3, 1.5, 3, function (g) { drum(g, e[1]); g.ghost(function () { drumGhosts(g, [-3.4, 3.4]); g.block([0, 0.16, 0], [9, 0.32, 3.3], GHOST); }); }); });
  model("gear-stage", 14, 0.4, 3.4, function (g) {
    var i, U = 7, O = 1.65, ply = M(50, [0.30, 0.195, 0.095], 0.50, 0.7, 0), al = metal([0.50, 0.50, 0.51], 0.32, 0.6), cloth = M(51, [0.0125, 0.0125, 0.0140], 0.42, 0, 0, TWO);
    for (i = 0; i < 7; i++) { var u = -U + 1 + i * 2; g.flat([[u - 0.992, 0.320, O - 0.02], [u + 0.992, 0.320, O - 0.02], [u + 0.992, 0.320, -O + 0.02], [u - 0.992, 0.320, -O + 0.02]], ply, 10, 16, [[u - 1, O], [u + 1, O], [u + 1, -O], [u - 1, -O]]); if (i) g.block([u - 1, 0.316, 0], [0.014, 0.006, O * 2 - 0.04], plain([0.010, 0.010, 0.010], 0.8)); }
    [[[-U, O], [U, O]], [[U, -O], [-U, -O]], [[-U, -O], [-U, O]], [[U, O], [U, -O]]].forEach(function (e) {
      g.bar([e[0][0], 0.294, e[0][1]], [e[1][0], 0.294, e[1][1]], 0.040, 0.062, al, { bevel: 0.008 }); var a = [e[0][0], 0, e[0][1]], b = [e[1][0], 0, e[1][1]], L = size(sub(b, a)), d = unit(sub(b, a)), out = [d[2], 0, -d[0]], n = Math.round(L / (e[0][1] < 0 && e[1][1] < 0 ? 0.35 : 0.052)), rows = []; if (dot(out, a) < 0) out = mul(out, -1);
      [[0.272, 0.10], [0.20, 0.55], [0.10, 0.85], [0.012, 1], [0.0, 1.25]].forEach(function (y) { var row = [], j; for (j = 0; j <= n; j++) { var x = j / n * L, f = Math.sin(x * 21 + 0.9 * Math.sin(x * 3.1)) * 0.6 + Math.sin(x * 34 + 2 * Math.sin(x * 1.7)) * 0.4; row.push(add(add(a, mul(d, x)), add([0, y[0], 0], mul(out, 0.004 + y[1] * (0.022 + 0.022 * f))))); } rows.push(row); }); g.skin(rows, cloth, { out: [0, 0.15, 0], uv: function (i, j) { return [j / n * L, 1]; } });
      g.small(function () { for (var j = 0; j <= Math.round(L / 1); j++) g.bolt(add(add(a, mul(d, Math.min(L - 0.08, 0.08 + j))), add([0, 0.294, 0], mul(out, 0.020))), out, 0.010, BOLT, true); });
    });
    [[-U, O], [U, O], [-U, -O], [U, -O]].forEach(function (c) { g.block([c[0], 0.292, c[1]], [0.10, 0.078, 0.10], al, { bevel: 0.022 }); g.pipe([[c[0], 0, c[1]], [c[0], 0.14, c[1]], [c[0], 0.27, c[1]]], function (t) { return 0.060 - 0.028 * t; }, cloth, { n: 10, caps: false }); });      // the cloth gathered round each corner
    // the painted line along its edge, which lights up when a drum is struck
    var line = M(59, [0.52, 0.30, 0.026], 0.4, 0.5); [[[-U + 0.10, O - 0.13], [U - 0.10, O - 0.13]], [[-U + 0.13, -O + 0.10], [-U + 0.13, O - 0.10]]].forEach(function (e) { var d = unit([e[1][0] - e[0][0], 0, e[1][1] - e[0][1]]), s = [-d[2] * 0.035, 0, d[0] * 0.035], a = [e[0][0], 0.3225, e[0][1]], b = [e[1][0], 0.3225, e[1][1]]; g.flat([add(a, s), add(b, s), sub(b, s), sub(a, s)], line, Math.round(size(sub(b, a)) / 0.3), 1, [[0, 0], [14, 0], [14, 1], [0, 1]]); });
    g.ghost(function () { drumGhosts(g, [-5.1, -1.7, 1.7, 5.1]); }); g.blades([[-U, 0, O + 0.05], [U, 0, O + 0.05]], 0.018, { each: 26 }); g.blades([[-U - 0.05, 0, -O], [-U - 0.05, 0, O]], 0.018, { each: 26 });
  });
  model("gear-stage-g", 20, 1, 10, function (g) { g.ghost(function () { g.block([0, 0.16, 0], [14, 0.32, 3.3], GHOST); drumGhosts(g, [-5.1, -1.7, 1.7, 5.1]); }); g.ground(4, 10.4, 5.0, -0.2, 0, 0.3); [1.69, -1.69].forEach(function (o) { g.press([-7, 0, o], [7, 0, o], 0.19, { deep: 0.85 }); }); [-7.04, 7.04].forEach(function (u) { g.press([u, 0, -1.65], [u, 0, 1.65], 0.19, { deep: 0.85 }); }); });

  // ================================================================ the blocking sled
  // Three boxy shields of red vinyl on steel plates, each on a spring arm of its own, on one square beam across two bent runners.
  var SL = { u: 0.44, y: 0.98, o: 1.12, w: 1.44 }, BLK = paint([0.0145, 0.0145, 0.0165], 0.34, 0.85), RED = M(47, [0.215, 0.0085, 0.0135], 0.36, 0.35, 0.5);
  // A sandbag, three quarters full: woven, sewn flat at both ends, with the sand run down into them where it hangs over something. lie(x): how high what it lies on is, x yards from its middle
  function sandbag(g, c, turn, L, m, lie) {
    g.at({ at: c, turn: turn }, function () {
      var rows = [], i, j, ph = g.rnd() * 9, p2 = g.rnd() * 9, p3 = g.rnd() * 9, n = 34, X = 24, bag = M(65, m.c, 0.9, 0, L); lie = lie || function () { return 0; };
      for (i = 0; i <= n; i++) {
        var x = i / n * 2 - 1, e = Math.abs(x), xx = x * L / 2, full = Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, e / 0.92), 5))), hh = 0.006 + full * (0.086 + 0.036 * sm(0.10, 0.72, e) + 0.014 * Math.sin(x * 3.3 + ph) + 0.007 * Math.sin(x * 8.1 + p2)), w = 0.146 + 0.020 * full + 0.008 * Math.sin(x * 4.4 + p3) + 0.016 * sm(0.86, 1, e), row = [];
        for (j = 0; j < X; j++) {
          var a = j / X * TURN, ca = Math.cos(a), sa = Math.sin(a), up = Math.max(0, sa), o = Math.sign(ca) * Math.pow(Math.abs(ca), 0.70) * w, ear = Math.sign(x) * (0.022 * Math.pow(Math.abs(ca), 3) - 0.007 * Math.cos(ca * 7 + p3)) * sm(0.75, 1, e);
          // folds that run into the seams, a few across where it bends, and a flutter in the flat hem
          var fold = 0.012 * sm(0.40, 0.88, e) * Math.sqrt(full) * Math.sin(ca * 10 + ph + x * 1.5) * Math.pow(up, 0.6) + 0.006 * Math.sin(x * 19 + ca * 3 + p2) * full * up, hem = 0.007 * sm(0.90, 1, e) * (1 + Math.sin(ca * 6 + ph + x));
          row.push([xx + ear, lie(xx) + 0.004 + (sa > 0 ? Math.pow(sa, 0.74) * hh : 0) + fold + hem, o]);
        }
        rows.push(row);
      }
      g.skin(rows, bag, { closed: true, out: [0, 0.05, 0], uv: function (i, j) { return [i / n * L, j / X * 0.82]; } });
    });
  }
  function sledFrame(g) {
    var S = SL; g.bar([S.u, S.y, -S.w], [S.u, S.y, S.w], 0.125, 0.125, BLK, { bevel: 0.013 }); [-1, 1].forEach(function (s) { g.block([S.u, S.y, s * (S.w + 0.004)], [0.110, 0.110, 0.010], plain([0.013, 0.013, 0.014], 0.5), { bevel: 0.003 }); });
    [-1, 1].forEach(function (s) {
      var o = s * S.o, i; g.pipe([[-1.20, 0.24, o], [-1.02, 0.012, o], [2.10, 0.012, o], [2.42, 0.46, o], [S.u + 0.02, S.y, o]], 0.046, BLK, { bend: 0.20, bn: 7, n: 12 }); g.rod([S.u, S.y - 0.02, o], [-0.34, 0.03, o], 0.040, BLK, { n: 12 }); g.rod([1.30, 0.03, o], [1.46, 0.71, o], 0.032, BLK, { n: 10 });
      // three-cornered plates where the pipes meet the beam, their welds, and a pin with a clip
      [0.052, -0.052].forEach(function (e) { var a = [S.u - 0.24, S.y - 0.33, o + e], b = [S.u + 0.05, S.y - 0.055, o + e], c = [S.u - 0.01, S.y - 0.40, o + e]; g.skin([[a, a], [c, b]], M(40, BLK.c, 0.34, 0.85, 0, TWO), { thick: 0.010 }); a = [S.u + 0.36, S.y - 0.11, o + e]; b = [S.u + 0.04, S.y + 0.05, o + e]; c = [S.u + 0.04, S.y - 0.16, o + e]; g.skin([[a, a], [c, b]], M(40, BLK.c, 0.34, 0.85, 0, TWO), { thick: 0.010 }); });
      g.small(function () { g.pipe([[S.u - 0.066, S.y - 0.064, o - 0.09], [S.u - 0.066, S.y - 0.064, o + 0.09]], function (t) { return 0.011 + 0.003 * Math.sin(t * 60); }, BOLT, { n: 5 }); [[S.u, S.y + 0.064, o + 0.10], [S.u, S.y + 0.064, o - 0.10]].forEach(function (p) { g.bolt(p, [0, 1, 0], 0.017); }); g.rod([S.u - 0.15, S.y - 0.26, o - 0.075], [S.u - 0.15, S.y - 0.26, o + 0.075], 0.012, STEEL); g.pipe([[S.u - 0.15, S.y - 0.26, o + s * 0.072], [S.u - 0.19, S.y - 0.32, o + s * 0.080], [S.u - 0.14, S.y - 0.36, o + s * 0.078], [S.u - 0.11, S.y - 0.30, o + s * 0.076]], 0.005, STEEL, { loop: true, bend: 0.02, n: 4 }); });
    });
    [[2.16, 0.565], [1.02, 0.115]].forEach(function (e) { g.rod([e[0], e[1], -S.o], [e[0], e[1], S.o], 0.034, BLK, { n: 10 }); }); g.rod([1.84, 0.115, -S.o], [1.84, 0.115, S.o], 0.034, BLK, { n: 10 });
    // the boards the coach stands on, and what stands there in his place
    [1.16, 1.43, 1.70].forEach(function (u, i) { g.bar([u, 0.168, -1.19 + i * 0.012], [u, 0.168, 1.19 - i * 0.02], 0.245, 0.045, M(49, [0.36, 0.245, 0.125], 0.8, 0.7, 0), { bevel: 0.008 }); [-S.o, S.o].forEach(function (o) { g.small(function () { g.bolt([u - 0.06, 0.190, o], [0, 1, 0], 0.013, BOLT, true); g.bolt([u + 0.06, 0.190, o], [0, 1, 0], 0.013, BOLT, true); }); }); });
    var bag = M(65, [0.125, 0.092, 0.048], 0.9, 0, 0); sandbag(g, [1.42, 0.189, -0.37], 82, 0.62, bag); sandbag(g, [1.40, 0.189, 0.33], 98, 0.62, bag); sandbag(g, [1.44, 0.189, -0.03], 86, 0.64, bag, function (x) { return 0.020 + 0.112 * sm(0.03, 0.20, Math.abs(x)); });
    [-1.02, 0, 1.02].forEach(function (o) { [-0.075, 0.075].forEach(function (e) { g.bar([S.u - 0.04, S.y, o + e], [S.u - 0.19, S.y + 0.02, o + e], 0.018, 0.13, BLK, { bevel: 0.005 }); }); g.bar([S.u, S.y + 0.055, o], [S.u + 0.02, S.y + 0.34, o], 0.10, 0.022, BLK, { bevel: 0.006 }); });
  }
  // one shield on its plate, seen from its hinge; its face looks back up the field, at the ball
  function pad(g) {
    var H = [[0, 0.200], [0.35, 0.235], [0.72, 0.268], [1.02, 0.303], [1.15, 0.312], [1.25, 0.304], [1.33, 0.262], [1.385, 0.205], [1.44, 0.178], [1.56, 0.174], [1.64, 0.160], [1.69, 0.125], [1.72, 0.070]], y0 = -0.50, rows = [], fr = [], bk = [], front = -0.382, back = -0.170, i, j;
    function half(y) { for (i = 1; i < H.length; i++) if (y <= H[i][0]) { var a = (y - H[i - 1][0]) / (H[i][0] - H[i - 1][0]); return H[i - 1][1] + (H[i][1] - H[i - 1][1]) * a; } return H[H.length - 1][1]; }
    function sect(y, w0, inn, sw) {                        // one section: down the back, round one side, across the face, round the other
      var s = [], r = Math.max(0.004, Math.min(0.048, w0 * 0.6) - inn), f0 = front + inn, b0 = back - inn, w1 = w0 - inn, e, swell = 0.013 * Math.sin(y * 5 + 1) * (sw === undefined ? 1 : sw); function put(u, o) { s.push([u, y + y0, o]); }
      for (e = 0; e <= 3; e++) put(b0, -w1 + r * 0.4 + (2 * w1 - r * 0.8) * e / 3); put(b0 - r * 0.4, w1); put((f0 + b0) / 2, w1 + 0.004); for (e = 0; e <= 4; e++) { var a = e / 4 * Math.PI / 2; put(f0 + r - r * Math.sin(a), w1 - r + r * Math.cos(a)); }
      for (e = 1; e < 8; e++) { var x = 1 - e / 4; put(f0 - swell * (1 - x * x) - 0.006 * (1 - x * x) * Math.sin(x * 4 + y * 9), x * (w1 - r)); } for (e = 0; e <= 4; e++) { a = e / 4 * Math.PI / 2; put(f0 + r - r * Math.cos(a), -(w1 - r + r * Math.sin(a))); } put((f0 + b0) / 2, -w1 - 0.004); put(b0 - r * 0.4, -w1); return s;
    }
    var hs = [0.012, 0.045, 0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92, 1.02, 1.09, 1.15, 1.20, 1.25, 1.29, 1.33, 1.36, 1.385, 1.41, 1.44, 1.50, 1.56, 1.60, 1.64, 1.67, 1.69, 1.71, 1.72]; rows.push(sect(0, half(0) * 0.05, 0.095, 0), sect(0, half(0), 0.030, 0), sect(0.004, half(0), 0.008, 0.2)); hs.forEach(function (y) { rows.push(sect(y, half(y), y > 1.70 ? 0.020 : 0)); }); rows.push(sect(1.728, half(1.72), 0.045, 0), sect(1.730, half(1.72) * 0.3, 0.098, 0));
    g.skin(rows, RED, { closed: true, out: [-0.27, 0.35, 0], uv: function (i, j) { return [j / rows[0].length * 1.1 + i * 0.013, 0.10 + (i / rows.length) * 0.22]; } }); var pipe = M(66, [0.27, 0.27, 0.275], 0.12, 0, 0);
    [0.02].concat(hs.slice(2)).forEach(function (y) { fr.push([front + 0.014, y + y0, half(y) - 0.006]); bk.push([back - 0.004, y + y0, half(y) - 0.002]); }); [fr, bk].forEach(function (L) { var o = L.slice().reverse().map(function (p) { return [p[0], p[1], -p[2]]; }); g.pipe(L.concat(o), 0.0060, pipe, { loop: true, n: 5 }); });
    // the plate behind it, its bolts, the straps, the bent arm and the spring
    g.bar([-0.157, y0 + 0.16, 0], [-0.157, y0 + 1.30, 0], 0.020, 0.36, BLK, { up: [0, 0, 1], bevel: 0.006 }); [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.58], [0.12, 0.58]].forEach(function (e) { g.bolt([-0.147, e[1], e[0]], [1, 0, 0], 0.022); });
    [-0.24, 0.72].forEach(function (y) { [-1, 1].forEach(function (s) { g.bar([-0.178, y, s * 0.10], [-0.166, y + 0.01, s * 0.29], 0.055, 0.010, plain([0.016, 0.016, 0.017], 0.8), { up: [1, 0, 0], bevel: 0.003 }); }); });
    [-0.042, 0.042].forEach(function (o) { g.pipe([[-0.148, 0.42, o], [-0.045, 0.34, o], [0.012, 0.16, o], [0, 0, o]], 0.021, BLK, { bend: 0.10, n: 8 }); }); g.rod([0, 0, -0.12], [0, 0, 0.12], 0.026, STEEL, { n: 12 }); [-0.12, 0.12].forEach(function (o) { g.bolt([0, 0, o], [0, 0, o], 0.030); });
    g.small(function () { g.coil([-0.145, -0.24, 0], [0.035, -0.055, 0], 0.052, 0.0115, 8, galv(0.8), 6); }); g.turned([-0.147, -0.24, 0], [0.18, 0.185, 0], [[0.066, 0], [0.066, 0.014, 1], [0.03, 0.016]], BLK, { n: 14 });
  }
  model("gear-sled", 4, 1.3, 3, function (g) { sledFrame(g); g.ghost(function () { [-1.02, 0, 1.02].forEach(function (o) { g.at({ at: [SL.u - 0.17, SL.y + 0.02, o] }, function () { g.bar([-0.27, -0.50, 0], [-0.27, 1.2, 0], 0.20, 0.52, GHOST, { up: [0, 0, 1] }); }); }); }); [-SL.o, SL.o].forEach(function (o) { g.blades([[-1.04, 0, o], [2.10, 0, o]], 0.040, { each: 110 }); }); });
  model("gear-pad", 0.6, 1.8, 0.8, function (g) { pad(g); g.ghost(function () { [-1.02, 1.02].forEach(function (o) { g.bar([-0.27, -0.50, o], [-0.27, 1.2, o], 0.20, 0.52, GHOST, { up: [0, 0, 1] }); }); g.block([0.17, 0, 0], [0.12, 0.12, 2.9], GHOST); }); });
  model("gear-sled-g", 10, 1, 10, function (g) { g.ghost(function () { sledFrame(g); [-1.02, 0, 1.02].forEach(function (o) { g.at({ at: [SL.u - 0.17, SL.y + 0.02, o] }, function () { g.bar([-0.27, -0.50, 0], [-0.27, 1.2, 0], 0.20, 0.52, GHOST, { up: [0, 0, 1] }); }); }); }); g.ground(2, 5.2, 5.0, 0.3, 0, 0.2); [-SL.o, SL.o].forEach(function (o) { g.press([-1.00, 0, o], [2.10, 0, o], 0.185, { deep: 0.88 }); }); });
  // two strips of torn turf, one yard long, stretched out behind the runners as it goes
  model("gear-scrape", 1, 0.1, 2.6, function (g) { [-SL.o, SL.o].forEach(function (o) { var s = 0.085, y = 0.020; g.k.group(function () { g.k.face([0, y, o + s], [1, y, o + s], [1, y, o - s], [0, y, o - s], M(91, [0.036, 0.029, 0.017], 0.92, 1), { blend: true, cell: 2, uv: [[-1, -0.8], [-1, 0.8], [1, 0.8], [1, -0.8]] }); }); }); });

  // ================================================================ the rack of fireworks
  // Ten black tubes fanned from left to right in a frame of raw pine. Foil over the mouths until they are fired, two wires out of each to a case.
  var RK = { n: 10, step: 0.355, len: 1.72, r: 0.170, y: 0.20 }, PINE = M(49, [0.42, 0.295, 0.165], 0.85, 0.55, 0);
  function tubeAt(i) { var e = i - (RK.n - 1) / 2, a = e / ((RK.n - 1) / 2) * 20 / 180 * Math.PI, d = [Math.sin(a), Math.cos(a), 0]; return { p: [e * RK.step, RK.y, 0], d: d, a: a, top: add([e * RK.step, RK.y, 0], mul(d, RK.len)) }; }
  function rackWood(g) {
    var i, s; [-1, 1].forEach(function (s) {
      g.bar([-2.02, 0.40, s * 0.235], [2.02, 0.40, s * 0.235], 0.095, 0.235, PINE, { bevel: 0.012 }); g.bar([-2.16, 1.18, s * 0.235], [2.16, 1.18, s * 0.235], 0.095, 0.235, PINE, { bevel: 0.012 }); g.at({ at: [s * 1.90, 0, 0] }, function () { [-1, 1].forEach(function (o) { g.bar([0, -0.01, o * 0.335], [0, 1.42, o * 0.335], 0.095, 0.225, PINE, { up: [1, 0, 0], bevel: 0.012 }); }); g.bar([0, 0.052, -0.98], [0, 0.052, 0.98], 0.225, 0.095, PINE, { bevel: 0.012 }); g.bar([0, 1.02, -0.38], [0, 1.02, 0.38], 0.090, 0.090, PINE, { bevel: 0.010 }); });
      [-1, 1].forEach(function (o) { g.bar([s * 1.76, 0.12, o * 0.92], [s * 1.76, 0.98, o * 0.415], 0.045, 0.16, PINE, { up: [1, 0, 0], bevel: 0.008 }); });
    });
    g.bar([-1.86, 0.155, 0], [1.86, 0.155, 0], 0.36, 0.045, PINE, { bevel: 0.006 });
    g.small(function () {
      for (i = 1; i < RK.n; i++) { var a = tubeAt(i - 1), b = tubeAt(i), m = mix(add(a.p, mul(a.d, 1.0)), add(b.p, mul(b.d, 1.0)), 0.5); g.bar([m[0], 1.06, 0.13], [m[0], 1.30, 0.13], 0.030, 0.060, PINE, { up: [0, 0, 1], bevel: 0.004 }); }
      [-1, 1].forEach(function (s) { [-1, 1].forEach(function (o) { [[1.90, 0.33], [1.90, 0.47], [1.90, 1.11], [1.90, 1.25]].forEach(function (e, i) { g.turned([s * (e[0] + (i % 2 ? 0.05 : -0.05)), e[1], o * 0.384], [0, 0, o], [[0.021, 0], [0.020, 0.005, 1], [0.008, 0.003], [0, 0.002]], BOLT, { n: 9 }); }); }); });
    });
  }
  function rackTubes(g, simple) {
    var tube = M(56, [0.0125, 0.0125, 0.0135], 0.42, 0, 0); function one(i) { var t0 = tubeAt(i), R = RK.r, L = RK.len; g.turned(t0.p, t0.d, simple ? [[R, 0, 1], [R, L, 1], [0, L]] : [[0, 0], [R - 0.01, 0, 1], [R, 0.01], [R, L - 0.006], [R - 0.005, L], [R - 0.017, L], [R - 0.022, L - 0.006], [R - 0.022, L - 0.35], [R - 0.022, L - 0.80, 1], [0, L - 0.80]], tube, { n: 24 }); if (!simple) g.small(function () { g.turned(add(t0.p, mul(t0.d, 0.86)), t0.d, [[R, 0, 1], [R + 0.004, 0.002], [R + 0.004, 0.040], [R, 0.042, 1]], plain([0.022, 0.022, 0.024], 0.35, 0.3), { n: 24 }); }); }
    for (var i = 0; i < RK.n; i++) one(i);
  }
  function rackWires(g, fired) {                           // two to a tube, down its back, along the rail in a loose bundle, and off to the case
    var or = plain([0.62, 0.115, 0.012], 0.45, 0.4), i; for (i = 0; i < RK.n; i++) { var t0 = tubeAt(i), top = t0.top, lift = fired ? 0.02 : 0.055; [-1, 1].forEach(function (s) { var o = -(RK.r + 0.012), a = add(top, [s * 0.03, lift, fired ? o * 0.8 : o * 0.35]), b = add(top, [s * 0.035, 0.01, o - 0.02]), c = add(add(t0.p, mul(t0.d, 1.22)), [s * 0.028 + 0.03 * Math.sin(i * 2.3 + s), 0, o - 0.012]), e = [t0.p[0] + t0.d[0] * 1.15 - 0.10, 1.335 + 0.010 * s, -0.27 + 0.012 * s]; g.small(function () { g.pipe(g.curve([a, b, c, e], 4), 0.0072, or, { n: 4, caps: false }); }); }); }
    for (i = 0; i < 6; i++) { var ph = i * 1.3, L = []; for (var j = 0; j <= 18; j++) { var x = 2.0 - j / 18 * 3.7; L.push([x, 1.335 + 0.022 * Math.sin(ph) + 0.012 * Math.sin(x * 4 + ph * 2), -0.275 + 0.024 * Math.cos(ph) + 0.012 * Math.sin(x * 3.1 + ph)]); } L.push([-1.90, 1.22, -0.40], [-1.86, 0.80, -0.62 - 0.02 * i], [-1.62, 0.32 + 0.02 * i, -0.90], [-1.38, 0.47, -1.12 + 0.02 * i]); g.pipe(g.curve(L, 2), 0.0085, or, { n: 4, caps: false }); }
  }
  function rackCase(g) {                                   // the hard case the wires end in, open a hand's width, with its light
    var c = [-1.10, 0, -1.25], hard = plain([0.020, 0.020, 0.022], 0.42, 0.5); g.block([c[0], 0.19, c[2]], [0.74, 0.36, 0.50], hard, { bevel: 0.035 }); g.block([c[0], 0.415, c[2]], [0.74, 0.085, 0.50], hard, { bevel: 0.03 }); [-0.24, 0, 0.24].forEach(function (u) { g.block([c[0] + u, 0.20, c[2] + 0.252], [0.035, 0.32, 0.020], hard, { bevel: 0.007 }); }); [-0.17, 0.17].forEach(function (u) { g.block([c[0] + u, 0.365, c[2] + 0.262], [0.085, 0.11, 0.022], STEEL, { bevel: 0.006 }); }); g.pipe([[c[0] - 0.12, 0.27, c[2] + 0.255], [c[0] - 0.12, 0.27, c[2] + 0.31], [c[0] + 0.12, 0.27, c[2] + 0.31], [c[0] + 0.12, 0.27, c[2] + 0.255]], 0.014, hard, { bend: 0.03, n: 8 });
    g.rod([c[0] + 0.28, 0.45, c[2] - 0.12], [c[0] + 0.30, 0.98, c[2] - 0.14], 0.010, RUBBER, { n: 6 }); g.turned([c[0] - 0.25, 0.457, c[2] + 0.10], [0, 1, 0], [[0.034, 0], [0.034, 0.012, 1], [0.024, 0.014], [0.022, 0.034], [0, 0.044]], M(61, [0.5, 0.5, 0.5], 0.2, 1), { n: 12 });
  }
  function rackBoard(g) { g.at({ at: [0, 0.74, 0.345], roll: -0.6 }, function () { g.bar([-1.74, 0, 0], [1.74, 0, 0], 0.040, 0.225, M(53, [0.52, 0.29, 0.022], 0.45, 0.6), { up: [0, 1, 0], bevel: 0.007 }); g.small(function () { [-1.62, -0.55, 0.55, 1.62].forEach(function (u) { [-0.055, 0.055].forEach(function (y) { g.bolt([u, y, 0.020], [0, 0, 1], 0.012, BOLT, true); }); }); }); }); [-1.25, 1.25].forEach(function (u) { g.bar([u, 0.50, 0.295], [u, 1.09, 0.295], 0.040, 0.09, PINE, { up: [0, 0, 1], bevel: 0.006 }); }); }
  var RACKBAG = [[-1.915, 0.622, 4], [1.905, 0.628, -5], [1.92, -0.622, 6], [-1.89, -0.625, -4]];      // four bags hung over the feet to hold it down
  function rackAll(g) {
    rackWood(g); rackTubes(g); rackCase(g); rackBoard(g); var bag = M(65, [0.125, 0.092, 0.048], 0.9, 0, 0); RACKBAG.forEach(function (e) { sandbag(g, [e[0], 0.004, e[1]], e[2], 0.68, bag, function (x) { return 0.0985 * (1 - sm(0.106, 0.232, Math.abs(x))); }); });
    [-1.90, 1.90].forEach(function (u) { g.blades([[u + 0.12, 0, -0.96], [u + 0.12, 0, 0.98]], 0.012, { each: 90 }); g.blades([[u - 0.12, 0, -0.96], [u - 0.12, 0, 0.98]], 0.012, { each: 90 }); g.blades([[u - 0.12, 0, 0.99], [u + 0.12, 0, 0.99]], 0.012, { each: 90 }); });
  }
  var FOIL = M(57, [0.62, 0.62, 0.64], 0.20, 0, 0, TWO);
  model("gear-rack", 4.6, 2.3, 2.6, rackAll);
  model("gear-rack-a", 4.6, 2.3, 1, function (g) {         // loaded: foil caps, crimped round the lips
    function cap(i) { var t0 = tubeAt(i), B = g.basis(t0.d), rows = [], P = [[0.0, 0.026], [0.09, 0.022], [0.150, 0.012], [0.176, 0.002], [0.184, -0.030], [0.183, -0.070], [0.196, -0.105]]; P.forEach(function (p, e) { var row = []; for (var j = 0; j < 30; j++) { var a = j / 30 * TURN, cr = e > 3 ? 0.006 * (e - 3) * Math.sin(a * 11 + i * 2) + 0.004 * Math.sin(a * 17 + i) : 0.003 * Math.sin(a * 5 + i + e), r = p[0] + (e ? cr : 0); row.push(add(add(t0.top, mul(t0.d, p[1] + (e === 6 ? 0.018 * Math.sin(a * 9 + i) : e && e < 3 ? 0.005 * Math.sin(a * 4 + i * 3) : 0))), add(mul(B[0], Math.cos(a) * r), mul(B[1], Math.sin(a) * r)))); } rows.push(row); }); g.skin(rows, FOIL, { closed: true, out: add(t0.top, mul(t0.d, -0.05)) }); g.small(function () { var r = []; for (var j = 0; j < 20; j++) { var a = j / 20 * TURN; r.push(add(add(t0.top, mul(t0.d, -0.055)), add(mul(B[0], Math.cos(a) * 0.187), mul(B[1], Math.sin(a) * 0.187)))); } g.pipe(r, 0.0065, plain([0.30, 0.020, 0.014], 0.5), { loop: true, n: 5 }); }); }
    for (var i = 0; i < RK.n; i++) cap(i); rackWires(g, false);
  });
  model("gear-rack-b", 4.6, 2.3, 1, function (g) {         // fired: what is left of the foil, in rags
    for (var i = 0; i < RK.n; i++) { var t0 = tubeAt(i), B = g.basis(t0.d), rows = [[], [], [], []]; for (var j = 0; j < 36; j++) { var a = j / 36 * TURN, h = Math.max(0, Math.sin(a * 5 + i * 1.7) * 0.5 + Math.sin(a * 11 + i) * 0.5) * 0.13, out = 0.05 + 0.05 * Math.sin(a * 3 + i * 2.1); [[0.196, -0.105], [0.184, -0.050], [0.182, 0.004], [0.186 + out * h * 6, 0.010 + h]].forEach(function (p, e) { rows[e].push(add(add(t0.top, mul(t0.d, p[1])), add(mul(B[0], Math.cos(a) * p[0]), mul(B[1], Math.sin(a) * p[0])))); }); } g.skin(rows, M(57, [0.62, 0.62, 0.64], 0.30, 1, 0, TWO), { closed: true, out: add(t0.top, mul(t0.d, -0.05)) }); }
    rackWires(g, true);
  });
  model("gear-rack-g", 11, 1, 10, function (g) { g.ghost(function () { rackWood(g); rackTubes(g, true); rackCase(g); rackBoard(g); }); g.ground(5, 6.0, 5.2, -0.2, -0.1, 0.22); [-1.90, 1.90].forEach(function (u) { g.press([u, 0, -0.90], [u, 0, 0.90], 0.25, { deep: 0.88 }); }); g.press([-1.30, 0, -1.25], [-0.90, 0, -1.25], 0.40, { deep: 0.85 }); RACKBAG.forEach(function (e) { g.press([e[0] - 0.24, 0, e[1]], [e[0] + 0.24, 0, e[1]], 0.27, { deep: 0.80 }); }); });

  // ================================================================ the camera on four wires
  // A tall thin black machine: a round cover, a hub with four arms that end in pulleys, a post, a yoke, a broadcast camera. Its middle is where the ball knocks it.
  model("gear-cam", 2, 1.7, 2, function (g) {
    var fb = function (r, w0) { return M(55, [0.0125, 0.0125, 0.0135], r || 0.46, w0 === undefined ? 0.12 : w0, 0); }, body = fb(0.42), rough = M(55, [0.0135, 0.0135, 0.0145], 0.58, 0.2, 0), cover = M(55, [0.40, 0.405, 0.415], 0.5, 0.3, 1), i;
    g.turned([0, 0.42, 0], [0, 1, 0], [[0, 0], [0.25, 0], [0.315, 0.015], [0.338, 0.045, 1], [0.342, 0.050, 1], [0.342, 0.070, 1], [0.336, 0.074, 1], [0.332, 0.130], [0.312, 0.195], [0.262, 0.252], [0.180, 0.288], [0.090, 0.302], [0, 0.305]], function (i) { return i > 5 ? cover : body; }, { n: 40 }); g.turned([0, 0.725, 0], [0, 1, 0], [[0.050, 0], [0.050, 0.030], [0.036, 0.040, 1], [0, 0.041]], rough, { n: 16 });
    g.turned([0, 0.26, 0], [0, 1, 0], [[0, 0], [0.13, 0], [0.155, 0.02], [0.155, 0.14], [0.13, 0.16, 1], [0, 0.16]], fb(0.36), { n: 24 }); g.small(function () { for (i = 0; i < 8; i++) { var a = i / 8 * TURN; g.bolt([Math.cos(a) * 0.337, 0.52, Math.sin(a) * 0.337], [Math.cos(a), 0.15, Math.sin(a)], 0.011, STEEL, true); g.bolt([Math.cos(a + 0.4) * 0.156, 0.34, Math.sin(a + 0.4) * 0.156], [Math.cos(a + 0.4), 0, Math.sin(a + 0.4)], 0.012, STEEL, true); } });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) {
      var d = unit([s[0], 0, s[1]]), a = add([0, 0.335, 0], mul(d, 0.13)), b = [s[0] * 0.94, 0.335 + 0.25, s[1] * 0.94], n = [-d[2], 0, d[0]]; g.pipe([a, b], function (t) { return 0.034 - 0.010 * t; }, body, { n: 10 }); g.rod(add([0, 0.285, 0], mul(d, 0.12)), mix(a, b, 0.55), 0.013, rough, { n: 7 });
      var c = [s[0], 0.60, s[1]]; g.turned(add(c, mul(n, -0.020)), n, [[0.012, 0], [0.070, 0, 1], [0.072, 0.004], [0.056, 0.015], [0.056, 0.025], [0.072, 0.036], [0.070, 0.040, 1], [0.012, 0.040]], metal([0.20, 0.20, 0.205], 0.30, 0.6), { n: 22 }); [-0.032, 0.032].forEach(function (e) { g.bar(add(add(c, mul(d, -0.12)), add(mul(n, e), [0, -0.022, 0])), add(add(c, mul(d, 0.030)), mul(n, e)), 0.010, 0.052, body, { bevel: 0.004 }); }); g.bolt(add(c, mul(n, 0.036)), n, 0.016, STEEL);
    });
    g.rod([0, 0.27, 0], [0, 0.02, 0], 0.042, body, { n: 14 }); g.turned([0, 0.05, 0], [0, 1, 0], [[0.044, 0], [0.066, 0.005], [0.066, 0.055], [0.044, 0.06]], rough, { n: 16 }); g.block([0, 0.0, 0], [0.16, 0.075, 0.50], body, { bevel: 0.02 });
    [-1, 1].forEach(function (s) { g.pipe([[0, 0.0, s * 0.235], [0, -0.05, s * 0.255], [0, -0.36, s * 0.255]], 0.030, body, { bend: 0.05, n: 10 }); g.turned([0, -0.36, s * 0.225], [0, 0, s], [[0, 0], [0.070, 0.002], [0.076, 0.012], [0.076, 0.052], [0.064, 0.064, 1], [0.03, 0.066], [0, 0.066]], rough, { n: 20 }); });
    // the camera itself: body, side box, handle, eyepiece, a round lens in a hood
    g.block([0.05, -0.36, 0], [0.62, 0.28, 0.32], body, { bevel: 0.022 }); g.block([0.40, -0.35, 0], [0.12, 0.22, 0.25], rough, { bevel: 0.018 }); g.block([0.05, -0.36, 0.172], [0.42, 0.20, 0.030], fb(0.36), { bevel: 0.01 }); g.pipe([[-0.18, -0.225, 0], [-0.18, -0.165, 0], [0.24, -0.165, 0], [0.24, -0.225, 0]], 0.018, rough, { bend: 0.03, n: 8 });
    g.small(function () { [[-0.12, -0.03], [-0.12, 0.05], [-0.04, -0.03]].forEach(function (e) { g.turned([0.05 + e[0], -0.36 + e[1], 0.187], [0, 0, 1], [[0.018, 0], [0.016, 0.012, 1], [0, 0.013]], STEEL, { n: 10 }); }); g.block([0.14, -0.35, 0.188], [0.16, 0.10, 0.006], plain([0.030, 0.034, 0.040], 0.12, 0), { bevel: 0.002 }); });
    g.turned([-0.25, -0.36, 0], [-1, 0, 0], [[0.120, 0], [0.128, 0.01], [0.128, 0.11, 1], [0.120, 0.112], [0.120, 0.15, 1], [0.130, 0.152], [0.132, 0.24], [0.126, 0.25, 1], [0.126, 0.27], [0.150, 0.33], [0.162, 0.42, 1], [0.154, 0.42, 1], [0.142, 0.33], [0.118, 0.285, 1]], body, { n: 36 }); [[0.03, 0.09], [0.17, 0.225]].forEach(function (e) { g.turned([-0.25, -0.36, 0], [-1, 0, 0], [[0.133, e[0]], [0.135, e[0] + 0.004], [0.135, e[1] - 0.004], [0.133, e[1]]], M(48, [0.012, 0.012, 0.013], 0.7, 0.3), { n: 36 }); });
    g.turned([-0.25, -0.36, 0], [-1, 0, 0], [[0.119, 0.283], [0.100, 0.303], [0.070, 0.318], [0.035, 0.326], [0, 0.328]], M(62, [0.010, 0.010, 0.016], 0.04), { n: 32, flat: true });
    // loose wires
    [[[0.40, -0.28, 0.06], [0.52, -0.42, 0.14], [0.44, -0.10, 0.20], [0.12, 0.10, 0.10], [0.05, 0.27, 0.06]], [[0.42, -0.40, -0.06], [0.58, -0.62, -0.10], [0.46, -0.30, -0.24], [0.16, 0.06, -0.14], [0.06, 0.27, -0.08]], [[0.20, -0.49, 0.05], [0.10, -0.66, 0.10], [-0.10, -0.62, 0.12], [-0.20, -0.49, 0.05]]].forEach(function (p) { g.pipe(g.curve(p, 7), 0.0095, rough, { n: 6 }); });
  });
  // its red lamp, which is put down by itself, so that it can be kept big enough to see from afar; and one yard of cable, a yard thick, to be pulled out long and thin
  model("gear-lamp", 0.1, 0.1, 0.1, function (g) { g.turned([0, -0.012, 0], [0, 1, 0], [[0.044, 0], [0.044, 0.014, 1], [0.036, 0.016]], M(55, [0.0125, 0.0125, 0.0135], 0.4, 0, 0), { n: 14 }); g.turned([0, 0, 0], [0, 1, 0], [[0.036, 0], [0.036, 0.014], [0.029, 0.031], [0.015, 0.041], [0, 0.044]], M(61, [0.5, 0.5, 0.5], 0.2, 1), { n: 14 }); });
  model("gear-wire", 1, 2, 2, function (g) { g.turned([0, 0, 0], [1, 0, 0], [[1, 0], [1, 1]], M(58, [0.50, 0.50, 0.51], 0.5, 0, 1), { n: 7 }); });

  // ================================================================ the airship
  // The top of the hull stays where the ball bounces, 2.42 over the middle it was given; the hull itself is slimmer than that and so hangs .30 higher.
  var BL = { r: 2.12, up: 0.30, L: 7.0 };
  function hullR(u) { var t0 = (BL.L - u) / (2 * BL.L); if (t0 <= 0 || t0 >= 1) return 0; var a = t0 < 0.36 ? Math.pow(1 - Math.pow(1 - t0 / 0.36, 2.35), 0.52) : Math.pow(Math.max(0, 1 - Math.pow((t0 - 0.36) / 0.64, 2.05)), 0.80); return BL.r * a; }
  function blimpFin(g, a) {                                // one fin and its rudder: a wing on edge, its root let into the skin
    var ca = Math.cos(a), sa = Math.sin(a), chord = [], i, j; function P(u, h, s) { return [u, BL.up + ca * h - sa * s, sa * h + ca * s]; }
    var prof = []; for (i = 0; i <= 10; i++) { var x = 1 - Math.cos(i / 10 * Math.PI / 2); prof.push([x, (1.4845 * Math.sqrt(x) - 0.63 * x - 1.758 * x * x + 1.4215 * x * x * x - 0.5075 * x * x * x * x)]); }
    function sect(h, a0, a1, thick, from, to, sweep) { var up = [], dn = []; prof.concat().forEach(function (q) { var x = q[0]; if (x < from - 1e-6 || x > to + 1e-6) return; var u = a0 + (a1 - a0) * x; up.push(P(u + sweep(x), h, q[1] * thick)); dn.push(P(u + sweep(x), h, -q[1] * thick)); }); return up.concat(dn.reverse()); }
    var S = [[0.72, -3.55, -6.15, 0.30], [0.98, -3.62, -6.16, 0.215], [1.12, -3.72, -6.17, 0.175], [1.60, -4.02, -6.19, 0.140], [2.10, -4.33, -6.20, 0.100], [2.32, -4.52, -6.19, 0.070], [2.42, -4.72, -6.12, 0.030]], none = function () { return 0; }, fin = M(58, [0.042, 0.042, 0.047], 0.34, 0, 1);
    var cut = 0.71, rows = S.map(function (s) { return sect(s[0], s[1], s[2], s[3], 0, cut, none); }); g.skin(rows, fin, { closed: true, out: P(-5.0, 1.6, 0), uv: function (i, j) { return [j * 0.1, i * 0.3]; } }); g.skin([rows[6], rows[6].map(function () { return P(-5.35, 2.43, 0); })], fin, { closed: true, out: P(-5.3, 1.8, 0) });
    var hx = Math.tan(5 / 180 * Math.PI), rud = S.slice(1, 6).map(function (s) { var h0 = s[1] + (s[2] - s[1]) * (cut + 0.015), pt = [[0, 0.62], [0.05, 0.66], [0.35, 0.42], [0.7, 0.20], [1, 0.03]], row = []; pt.forEach(function (q) { var u = h0 + (s[2] - 0.02 - h0) * q[0]; row.push(P(u, s[0] + 0.02, q[1] * s[3] + (u - h0) * hx)); }); pt.slice().reverse().forEach(function (q) { var u = h0 + (s[2] - 0.02 - h0) * q[0]; row.push(P(u, s[0] + 0.02, -q[1] * s[3] + (u - h0) * hx)); }); return row; }), gold = M(58, [0.50, 0.275, 0.020], 0.32, 0, 1); g.skin(rud, gold, { closed: true, out: P(-5.9, 1.7, 0) }); [rud[0], rud[4]].forEach(function (r, e) { g.skin([r, r.map(function () { return mul(r.reduce(add, [0, 0, 0]), 1 / r.length); })], gold, { closed: true, out: P(-5.9, e ? 1.4 : 2.0, 0) }); });
    g.small(function () { [1.10, 1.60, 2.10].forEach(function (h) { var u = -3.6 - (h - 0.98) * 0.62, e = u + (-6.17 - u) * 0.715; g.rod(P(e + 0.07, h, 0.055), P(e - 0.10, h, 0.050), 0.018, fin, { n: 6 }); }); [[-4.75, 1.72, 0.07, 0.87, 0.49], [-5.6, 1.60, 0.05, 0.80, 0.60]].forEach(function (w0) { [-1, 1].forEach(function (s) { var q = w0[0], r = hullR(q) + 0.004, a = P(q, w0[1], s * w0[2]), n = [0, ca * w0[3] - sa * s * w0[4], sa * w0[3] + ca * s * w0[4]], b = [q + 0.05, BL.up + n[1] * r, n[2] * r], d = unit(sub(b, a)); g.rod(a, b, 0.0075, M(58, [0.115, 0.115, 0.120], 0.4, 0, 1), { n: 6 }); g.bar(add(b, mul(n, -0.004)), add(b, mul(n, 0.012)), 0.13, 0.055, M(58, [0.115, 0.115, 0.120], 0.4, 0, 1), { up: [1, 0, 0], bevel: 0.004 }); g.bar(add(a, mul(d, -0.03)), add(a, mul(d, 0.10)), 0.030, 0.030, M(58, [0.115, 0.115, 0.120], 0.4, 0, 1), { bevel: 0.004 }); }); }); });
  }
  model("gear-blimp", 14, 5, 5, function (g) {
    var rows = [], i, j, N = 56, T0 = [0.0004, 0.004, 0.012, 0.026, 0.048, 0.080, 0.12, 0.17, 0.23, 0.29, 0.36, 0.43, 0.50, 0.57, 0.64, 0.71, 0.77, 0.83, 0.88, 0.92, 0.95, 0.975, 0.990, 0.9992]; T0.forEach(function (t0) { var u = BL.L - t0 * 2 * BL.L, r = hullR(u), row = []; for (j = 0; j < N; j++) { var a = j / N * TURN; row.push([u, BL.up + Math.cos(a) * r, Math.sin(a) * r]); } rows.push(row); });
    g.skin(rows, M(58, [0.0150, 0.0150, 0.0175], 0.30, 0, 0), { closed: true, out: [0, BL.up, 0], uv: function (i, j) { return [BL.L - T0[i] * 2 * BL.L, j / N * TURN]; } });
    for (i = 0; i < 14; i++) { var a = (i + 0.5) / 14 * TURN, L = []; for (j = 0; j <= 7; j++) { var u = 6.965 - j * 0.155 - j * j * 0.012, r = hullR(u) + 0.006; L.push([u, BL.up + Math.cos(a) * r, Math.sin(a) * r]); } g.pipe(L, function (t) { return 0.034 - 0.016 * t; }, M(58, [0.50, 0.275, 0.020], 0.32, 0, 1), { n: 7 }); }      // the battens that stiffen its nose
    g.turned([6.90, BL.up, 0], [1, 0, 0], [[0.36, -0.02], [0.33, 0.035], [0.22, 0.085], [0.10, 0.108], [0.070, 0.12, 1], [0.064, 0.24], [0.040, 0.27], [0, 0.275]], metal([0.46, 0.46, 0.47], 0.30, 0.4), { n: 24 }); g.turned([-6.93, BL.up, 0], [-1, 0, 0], [[0.20, -0.05], [0.16, 0.04], [0.08, 0.10], [0, 0.12]], metal([0.40, 0.40, 0.41], 0.34, 0.4), { n: 18 });
    [45, 135, 225, 315].forEach(function (a) { blimpFin(g, a / 180 * Math.PI); });
    // the cabin: pale, rounded, close up against the belly, with a band of windows all round, and two people in it
    var top = BL.up - BL.r, cab = M(58, [0.155, 0.158, 0.165], 0.26, 0, 1), W = [], y; function C(e, s, dn) { var ex = 3.2, c = Math.cos(e), q = Math.sin(e), x = Math.sign(c) * Math.pow(Math.abs(c), 2 / ex), o = Math.sign(q) * Math.pow(Math.abs(q), 2 / ex); return [0.75 + x * 1.46 * s + (x > 0 ? 0.10 * s : -0.12 * s), dn, o * 0.50 * s]; }
    [[0.96, 0.16], [1.0, 0.02], [1.0, -0.16], [0.995, -0.21], [0.965, -0.50], [0.955, -0.55], [0.90, -0.68], [0.78, -0.76], [0.55, -0.80], [0.02, -0.81]].forEach(function (s) { var row = []; for (j = 0; j < 44; j++) row.push(C(j / 44 * TURN, s[0], top + s[1])); W.push(row); }); g.skin(W.slice(0, 4), cab, { closed: true, out: [0.75, top - 0.3, 0] }); g.skin(W.slice(3, 5), M(63, [1, 0.80, 0.52], 0.06), { closed: true, out: [0.75, top - 0.3, 0], uv: function (i, j) { var p = W[3 + i][j % 44]; return [p[0], i]; } }); g.skin(W.slice(4), cab, { closed: true, out: [0.75, top - 0.3, 0] });
    g.pipe(W[3], 0.012, metal([0.45, 0.45, 0.46], 0.3, 0.3), { loop: true, n: 5 }); g.pipe(W[4], 0.014, metal([0.45, 0.45, 0.46], 0.3, 0.3), { loop: true, n: 5 }); g.rod([0.2, top - 0.84, 0], [1.3, top - 0.84, 0], 0.030, RUBBER, { n: 8 }); [0.35, 1.15].forEach(function (u) { g.rod([u, top - 0.78, 0], [u, top - 0.84, 0], 0.022, STEEL, { n: 7 }); });
    // two engines on struts
    [-1, 1].forEach(function (s) {
      var c = [-1.05, top - 0.18, s * 1.18]; g.turned(c, [1, 0, 0], [[0.075, 0.50, 1], [0.125, 0.52], [0.165, 0.49], [0.198, 0.40], [0.214, 0.20], [0.210, -0.05], [0.180, -0.30], [0.120, -0.50], [0.085, -0.56, 1]], cab, { n: 24 }); g.turned(c, [1, 0, 0], [[0, 0.44], [0.078, 0.44, 1], [0.078, 0.505]], plain([0.010, 0.010, 0.011], 0.7), { n: 16 }); g.turned(c, [-1, 0, 0], [[0.075, 0.54], [0.075, 0.60], [0.062, 0.66], [0.034, 0.71], [0, 0.725]], M(58, [0.50, 0.275, 0.020], 0.25, 0, 1), { n: 16 });
      [[0.22, 0.30], [-0.22, -0.30]].forEach(function (e) { g.pipe([[c[0] + e[0], c[1] + 0.10, c[2] - s * 0.15], [c[0] + e[1], BL.up - Math.sqrt(Math.max(0, BL.r * BL.r - 0.62 * 0.62)) + 0.03, s * 0.60]], 0.034, cab, { n: 9 }); g.pipe([[c[0] + e[0], c[1] - 0.05, c[2] - s * 0.19], [c[0] + e[0] * 2.4 + 0.2, top - 0.30, s * 0.42]], 0.028, cab, { n: 8 }); }); g.small(function () { g.pipe([[c[0] + 0.05, c[1] - 0.20, c[2]], [c[0] - 0.10, c[1] - 0.27, c[2]], [c[0] - 0.32, c[1] - 0.28, c[2]]], 0.026, TIP0, { bend: 0.05, n: 8 }); });
    });
  });
  // a propeller at full speed: a grey blur with two faint blades standing in it. Its axle is the way it flies
  model("gear-prop", 0.1, 0.9, 0.9, function (g) { var r = 0.42; g.k.face([0, -r, r], [0, -r, -r], [0, r, -r], [0, r, r], M(93, [0.10, 0.10, 0.11], 0), { blend: true, cell: 99, uv: [[-1, -1], [1, -1], [1, 1], [-1, 1]] }); });
})(typeof window !== "undefined" ? window : globalThis);
