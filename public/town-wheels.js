// Everything on wheels, and the furniture of a downtown street: cars, a bus, bicycles, a mailbox, signals and signs.
// Vehicles lie along u with the nose at u = 0, driving to the viewer's left; o = 0 runs down the middle, the driver sits at o > 0.
// None of them is anybody's make: no names, no badges.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; }
  function span(a, b, n) { var o = []; for (var i = 0; i <= n; i++) o.push(lerp(a, b, i / n)); return o; }

  // A smooth line through [[x, y], ...] that never runs past its points; a plain number stays that number.
  function run(p) {
    if (typeof p === "number") return function () { return p; };
    var n = p.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
    for (i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return function (x) {
      if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
      for (var j = 0; x > p[j + 1][0]; j++); var h = p[j + 1][0] - p[j][0], t = (x - p[j][0]) / h, a = t * t, b = a * t;
      return p[j][1] * (2 * b - 3 * a + 1) + h * m[j] * (b - 2 * a + t) + p[j + 1][1] * (3 * a - 2 * b) + h * m[j + 1] * (b - a);
    };
  }

  // Half of a car's outline from above, from the middle of its nose round to the middle of its tail, measured in feet along the way.
  function outline(k, p) {
    var c = k.curve(p, 10), s = [0], i, n = c.length, far = 0;
    for (i = 1; i < n; i++) { s.push(s[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); if (c[i][1] > c[far][1] + 1e-6) far = i; }
    var way = c.map(function (q, j) { return j === 0 ? [0, 1] : j === n - 1 ? [0, -1] : [c[j + 1][0] - c[j - 1][0], c[j + 1][1] - c[j - 1][1]]; });
    function find(from, to, w, x) { var up = c[to][w] > c[from][w], lo = from, hi = to; while (hi - lo > 1) { var m = lo + hi >> 1; if (c[m][w] <= x === up) lo = m; else hi = m; } var e = c[hi][w] - c[lo][w]; return lerp(s[lo], s[hi], Math.abs(e) < 1e-9 ? 0 : clamp((x - c[lo][w]) / e, 0, 1)); }
    return {
      len: s[n - 1],
      at: function (a) { a = clamp(a, 0, s[n - 1]); var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = lo + hi >> 1; if (s[m] <= a) lo = m; else hi = m; } var t = (a - s[lo]) / (s[hi] - s[lo]), l0 = Math.hypot(way[lo][0], way[lo][1]), l1 = Math.hypot(way[hi][0], way[hi][1]), du = lerp(way[lo][0] / l0, way[hi][0] / l1, t), dv = lerp(way[lo][1] / l0, way[hi][1] / l1, t), l = Math.hypot(du, dv) || 1; return { u: lerp(c[lo][0], c[hi][0], t), o: lerp(c[lo][1], c[hi][1], t), nu: -dv / l, no: du / l }; },
      side: function (u) { return find(0, n - 1, 0, u); },        // how far round the point beside u is
      nose: function (o) { return find(0, far, 1, o); },          // and the points o out from the middle, on the nose and on the tail
      tail: function (o) { return find(far, n - 1, 1, o); }
    };
  }

  // Glass you see in through. It is drawn as the street's reflection laid over whatever is behind, and once a model is finished
  // the light tracer is told to look straight through it. solid: tinted so dark that nothing shows.
  var panes = [];
  function pane(solid) { var g = M.paint("#0b0d0f"); g.id = 6; g.raw = [0.05, 0.05, 0.4]; g.a = g.b = g.d = 0; g.solid = !!solid; panes.push(g); return g; }
  function model(name, size, fn) { T.model(name, size, function (k) { panes = []; fn(k); panes.forEach(function (g) { g.id = 11; }); }); }

  // ---------- how a car is put together
  // Below the windows it is one skin: round the outline (S.plan) and up through feature lines (S.rows: rocker, door, crease, shoulder,
  // window sill). Each row gives its height y and how far it stands in from the outline d along the side (both by u), at the nose f: [y, d]
  // and at the tail r: [y, d]. Wheel arches are cut out of it. Above it stands the glasshouse, between the sills and the rails of the roof.
  function auto(k, S) {
    var Z = 1, A = { k: k, S: S }, PL = outline(k, S.plan), RW = S.rows.map(function (r) { return { y: run(r.y), d: run(r.d), f: r.f, r: r.r, crease: r.crease, m: r.m }; }), nr = RW.length, known = {}, as = [];
    A.PL = PL;
    function vert(p, n, m) { return k.vert([p[0], p[1], p[2] * Z], [n[0], n[1], n[2] * Z], m); }
    function tri(a, b, c) { if (Z > 0) k.tri(a, b, c); else k.tri(a, c, b); }
    function flat(p) { return [p[0], p[1], p[2] * Z]; }
    // four corners, anticlockwise from outside, on whichever side is being built
    function quad(a, b, c, d, m, o) { a = flat(a); b = flat(b); c = flat(c); d = flat(d); if (Z > 0) k.face(a, b, c, d, m, o); else k.face(b, a, d, c, m, o); }
    function both(fn) { Z = 1; fn(1); Z = -1; fn(-1); Z = 1; }
    A.quad = quad; A.both = both;
    // a smooth sheet over points P[i][j]: anticlockwise from outside runs i, then j
    function sheet(P, m, N, miss) {
      var n = P.length, w = P[0].length, i, j, ix = []; function same(p, q) { return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-3; }
      for (i = 0; i < n; i++) for (j = 0; j < w; j++) { var a = P[Math.max(0, i - 1)][j], b = P[Math.min(n - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(w - 1, j + 1)]; ix.push(vert(P[i][j], N ? N[i][j] : unit(cross(sub(b, a), sub(d, c))), m.length ? m[j] : m)); }
      for (i = 0; i < n - 1; i++) if (!miss || !miss(i)) for (j = 0; j < w - 1; j++) { var e = i * w + j, p = P[i][j], q = P[i + 1][j], r = P[i + 1][j + 1], t = P[i][j + 1]; if (!same(p, q) && !same(q, r)) tri(ix[e], ix[e + w], ix[e + w + 1]); if (!same(r, t) && !same(t, p)) tri(ix[e], ix[e + w + 1], ix[e + 1]); }
    }
    A.sheet = sheet;

    function raw(a, r) { var q = PL.at(a), R = RW[r], w = q.nu * q.nu, e = q.nu < 0 ? R.f : R.r, y = lerp(R.y(q.u), e[0], w), d = lerp(R.d(q.u), e[1], w); return [q.u - q.nu * d, y, q.o - q.no * d]; }
    function node(a, r) {
      var key = Math.round(a * 1e4) + "|" + r; if (known[key]) return known[key];
      var p = raw(a, r), e = 0.05, t = sub(raw(a + e, r), raw(a - e, r)), up = r < nr - 1 ? unit(sub(raw(a, r + 1), p)) : null, dn = r > 0 ? unit(sub(p, raw(a, r - 1))) : null; if (a < e) t = [0, 0, 1]; if (a > PL.len - e) t = [0, 0, -1];
      up = up || dn; dn = dn || up; var cr = RW[r].crease; return known[key] = { p: p, b: unit(cross(t, cr ? dn : add(up, dn))), t: unit(cross(t, cr ? up : add(up, dn))) };
    }
    // the skin at a feet along the outline and y up, h off it
    function on(a, y, h) { var r = 0, P, Q, t; while (r < nr - 2 && raw(a, r + 1)[1] < y) r++; P = node(a, r); Q = node(a, r + 1); t = clamp((y - P.p[1]) / (Q.p[1] - P.p[1]), 0, 1); var n = unit(mix(P.t, Q.b, t)); return { p: add(mix(P.p, Q.p, t), mul(n, h || 0)), n: n }; }
    A.on = on; A.raw = raw; A.top = nr - 1;
    A.sill = function (u) { var lo = 0, hi = PL.len, key = "s" + Math.round(u * 1e4); if (known[key]) return known[key]; for (var i = 0; i < 26; i++) { var m = (lo + hi) / 2; if (raw(m, nr - 1)[0] < u) lo = m; else hi = m; } return known[key] = raw((lo + hi) / 2, nr - 1); };
    function ends(v) { return typeof v === "function" ? v : typeof v === "number" ? function () { return v; } : function (t) { return lerp(v[0], v[1], t); }; }
    function between(a0, a1) { return [a0].concat(as.filter(function (a) { return a > a0 + 0.03 && a < a1 - 0.03; }), [a1]); }
    // Something laid on the skin, h off it, from a0 to a1 along the outline and between two heights (numbers, [at a0, at a1], or functions of 0 to 1).
    // It bends exactly where the skin does, so it never sinks into it. o.pane: clear glass
    A.patch = function (a0, a1, lo, hi, h, m, o) {
      o = o || {}; lo = ends(lo); hi = ends(hi); var st = between(a0, a1), P = [], N = [], i, j, rs = []; for (i = 1; i < nr - 1; i++) if (st.some(function (a) { var t = (a - a0) / (a1 - a0), y = raw(a, i)[1]; return y > lo(t) + 0.01 && y < hi(t) - 0.01; })) rs.push(i);
      st.forEach(function (a) { var t = (a - a0) / (a1 - a0), l = lo(t), g = hi(t), p = [], n = []; [l].concat(rs.map(function (r) { return clamp(raw(a, r)[1], l, g); }), [g]).forEach(function (y) { var q = on(a, y, h); p.push(q.p); n.push(q.n); }); P.push(p); N.push(n); });
      if (o.pane) { for (i = 0; i < P.length - 1; i++) for (j = 0; j < P[0].length - 1; j++) quad(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], m, { blend: true }); } else sheet(P, m, N);
    };
    // a small block standing on the skin, from h0 to h1 off it: a handle, a lamp
    A.slab = function (a0, a1, y0, y1, h0, h1, m, face) { function at(a, y, h) { return on(a, y, h).p; } var A0 = at(a0, y0, h1), B0 = at(a1, y0, h1), C0 = at(a1, y1, h1), D0 = at(a0, y1, h1), a = at(a0, y0, h0), b = at(a1, y0, h0), c = at(a1, y1, h0), d = at(a0, y1, h0); quad(A0, B0, C0, D0, face || m); quad(D0, C0, c, d, m); quad(a, b, B0, A0, m); quad(a, A0, D0, d, m); quad(B0, b, c, C0, m); };
    // a round lens in a bright ring
    A.lens = function (a, y, r, h, ring, m) {
      var n = 8, c = on(a, y, h), q = PL.at(a), t = [-q.no, 0, q.nu], v = unit(cross(t, c.n)), i; if (v[1] < 0) v = mul(v, -1); t = unit(cross(v, c.n)); function at(g, e, d) { return add(add(c.p, mul(c.n, d)), add(mul(t, Math.cos(g) * e), mul(v, Math.sin(g) * e))); }
      var P = [], N = []; for (i = 0; i <= n; i++) { var g = i / n * 6.2832; P.push([at(g, r * 1.32, -0.015), at(g, r, 0.012)]); N.push([c.n, unit(sub(c.n, mul(sub(at(g, 1, 0), c.p), 0.9)))]); } var s = cross(sub(P[1][0], P[0][0]), sub(P[0][1], P[0][0])), back = s[0] * c.n[0] + s[1] * c.n[1] + s[2] * c.n[2] < 0; if (back) { P.reverse(); N.reverse(); } sheet(P, ring, N);
      var mid = vert(c.p, c.n, m), rim = P.map(function (p) { return vert(add(p[1], mul(c.n, -0.004)), c.n, m); }); for (i = 0; i < n; i++) tri(mid, rim[i], rim[i + 1]);
    };
    // a bar standing off the skin with a top and an underside: a bumper. bow: how round its face is lit, so that chrome mirrors sky above and road below
    A.band = function (a0, a1, lo, hi, h, m, bow) {
      lo = ends(lo); hi = ends(hi); var last = -9, st = between(a0, a1).filter(function (a, i, l) { if (i < l.length - 1 && (a - last < 0.34 || i && a1 - a < 0.2)) return false; last = a; return true; }), P = [], N = []; st.forEach(function (a) { var t = (a - a0) / (a1 - a0), l = lo(t), g = hi(t), e = Math.min(0.06, (g - l) / 4), n = on(a, (l + g) / 2, 0).n, up = [0, 1, 0]; n = unit([n[0], 0, n[2]]); function at(y, d) { var q = on(a, y, 0).p; return [q[0] + n[0] * d, y, q[2] + n[2] * d]; } P.push([at(l, 0), at(l, h * 0.8), at(l + e, h), at(g - e, h), at(g, h * 0.8), at(g, 0)]); N.push([[0, -1, 0], unit(sub(n, up)), unit(add(n, mul(up, -(bow || 0)))), unit(add(n, mul(up, bow || 0))), unit(add(n, up)), up]); }); sheet(P, m, N);
      [0, P.length - 1].forEach(function (i) { var p = P[i]; if (i ? a1 < PL.len - 0.01 : a0 > 0.01) { if (i) { quad(p[1], p[0], p[5], p[4], m); quad(p[2], p[1], p[4], p[3], m); } else { quad(p[0], p[1], p[4], p[5], m); quad(p[1], p[2], p[3], p[4], m); } } });
    };
    // a thin dark line on the side through [[u, y], ...]: where two panels meet
    A.seam = function (pts, w, m, h, arc) {      // arc: the points are [feet along the outline, y], for lines on the nose and the tail
      var at = arc ? function (x) { return x; } : PL.side, all = [], P = [], N = []; pts.forEach(function (q, i) { var b = pts[i + 1], c = [0], r; if (b) { for (r = 1; r < nr - 1; r++) { var y = raw(at(q[0]), r)[1], y2 = raw(at(b[0]), r)[1], f = (y - q[1]) / ((b[1] - q[1]) - (y2 - y)); if (f > 0.04 && f < 0.96) c.push(f); } if (Math.abs(b[0] - q[0]) > 0.6) as.forEach(function (a) { var f = ((arc ? a : PL.at(a).u) - q[0]) / (b[0] - q[0]); if (f > 0.04 && f < 0.96) c.push(f); }); } c.sort(function (x, y) { return x - y; }).forEach(function (f) { all.push(f ? [lerp(q[0], b[0], f), lerp(q[1], b[1], f)] : q); }); });
      all.forEach(function (q, i) { var a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], du = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(du, dy), x = -dy / l * w / 2, y = du / l * w / 2, s = on(at(q[0] - x), q[1] - y, h || 0.014), t = on(at(q[0] + x), q[1] + y, h || 0.014); P.push([s.p, t.p]); N.push([s.n, t.n]); }); sheet(P, m, N);
    };

    // ---- the skin, with its wheel arches. cuts: how far along the outline to bend it, besides at the arches. A row marked crease starts a new surface,
    // of material S.bands[its m] if it has one. gone(side, u): true where a doorway is left open
    A.skin = function (cuts, m, gone) {
      var st = cuts.map(function (a) { return { a: a }; }), i, r, na = S.archn || 10;
      S.wheels.forEach(function (w) { st.push({ a: PL.side(w.u - w.arch) }); for (i = 0; i <= na; i++) { var g = i / na * Math.PI; st.push({ a: PL.side(w.u - w.arch * Math.cos(g)), y: w.y + w.arch * Math.sin(g) * (w.tall || 1) }); } st.push({ a: PL.side(w.u + w.arch) }); });
      st.forEach(function (s, q) { s.q = q; }); st.sort(function (a, b) { return a.a - b.a || a.q - b.q; }); st.forEach(function (s) { if (!as.length || s.a - as[as.length - 1] > 0.015) as.push(s.a); });
      A.both(function (z) { var low = [], N = [], miss = gone ? function (i) { return gone(z, (PL.at(st[i].a).u + PL.at(st[i + 1].a).u) / 2); } : 0, V = st.map(function (s) { var o = [], t; for (r = 0; r < nr; r++) o.push(node(s.a, r)); if (s.y) { t = on(s.a, s.y, 0); for (r = 0; r < nr; r++) if (o[r].p[1] < s.y - 1e-4) o[r] = { p: t.p, b: t.n, t: t.n }; } return o; });
        var from = 0; for (r = 1; r < nr; r++) if (RW[r].crease || r === nr - 1) { low = V.map(function (o) { return o.slice(from, r + 1).map(function (q) { return q.p; }); }); N = V.map(function (o) { return o.slice(from, r + 1).map(function (q, i) { return i === 0 ? q.t : q.b; }); }); sheet(low, RW[from].m ? S.bands[RW[from].m] : m, N, miss); from = r; } });
    };
    // the turned edge of each arch, and the dark well behind it. w.lip: how wide the edge is, w.trim: what it is made of, w.flare: how far it stands out
    A.arches = function (m, dark) {
      S.wheels.forEach(function (w) {
        var n = S.archn || 10, g, i, pts = [[-1, S.low]], L = w.lip || 0.10, f = w.flare === undefined ? 0.035 : w.flare, deep = w.deep || 1.0, tl = w.tall || 1; for (i = 0; i <= n; i++) { g = i / n * Math.PI; pts.push([-Math.cos(g), w.y + w.arch * Math.sin(g) * tl, Math.sin(g)]); } pts.push([1, S.low]);
        A.both(function () {
          var P1 = [], N1 = [], P2 = [], N2 = [], P3 = []; pts.forEach(function (q) { var c = q[0], s = q[2] || 0, foot = q[2] === undefined, leg = foot && w.trim, e = on(PL.side(w.u + c * (w.arch + L)), leg ? w.y : foot ? q[1] : w.y + (w.arch * tl + L) * s, leg ? 0.012 : 0.006), p = on(PL.side(w.u + c * w.arch), leg ? w.y : q[1], 0), x = foot && !w.trim ? 0.004 : f; if (leg) { e.p[1] = p.p[1] = q[1]; } var b = [p.p[0], p.p[1], p.p[2] + x], d = unit([-c, -s, 0]), z = [b[0], b[1], b[2] - 0.16 - x]; P1.push([b, e.p]); N1.push([unit(add(e.n, mul(d, -0.35))), e.n]); P2.push([z, b]); N2.push([d, d]); P3.push([[b[0], b[1], b[2] - deep], z]); });
          sheet(P1, w.trim || m, N1); sheet(P2, w.trim || dark, N2); sheet(P3, dark, N2); var o = on(PL.side(w.u), w.y + w.arch, 0).p[2] - deep + f, y1 = w.y + w.arch * tl; quad([w.u - w.arch, 0.5, o], [w.u + w.arch, 0.5, o], [w.u + w.arch, y1, o], [w.u - w.arch, y1, o], dark);
        });
      });
    };
    // A lid over the nose or the tail: straight across between the two edges of the skin, rising to mid(u) down the middle. shape: [[across, how much of the rise], ...]
    A.lid = function (from, to, mid, shape, m, every, bow) {      // bow: how far the front edge curves back in the middle, to follow the foot of a bowed window
      var c = 0, st = between(from, to).filter(function (a, i, l) { return i === 0 || i === l.length - 1 || !every || a - l[i - 1] > every || c++ % 3 === 0; }), P; mid = run(mid); shape = shape.concat(shape.slice(0, -1).reverse().map(function (s) { return [-s[0], s[1]]; }));
      P = st.map(function (a) { var e = raw(a, nr - 1), g = (bow || 0) * Math.max(0, 1 - (e[0] - raw(from, nr - 1)[0]) / 0.95); return shape.map(function (s) { var u = e[0] + g * (1 - s[0] * s[0]); return [u, lerp(e[1], mid(u), s[1]), e[2] * s[0]]; }); }); if (P[0][0][0] > P[P.length - 1][0][0]) P.reverse(); sheet(P, m);
      return { y: function (u, o) { var e = A.sill(u), v = Math.abs(o) / e[2], i = 0; while (i < shape.length - 2 && shape[i + 1][0] > v) i++; var a = shape[i], b = shape[i + 1], t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return lerp(e[1], mid(u), lerp(a[1], b[1], t)); } };
    };
    // the shut line between a lid and the skin beside it
    A.gap = function (L, from, to, m) { sheet(between(from, to).map(function (a) { var e = raw(a, nr - 1), o = e[2] - 0.062; return [[e[0], e[1] + 0.014, e[2] + 0.002], [e[0], L.y(e[0], o) + 0.014, o]]; }), m); };
    // The shadow it stands in, fading from the road's own gray outside to nothing underneath, and a plate under the body, both the shape of the car. The shadow
    // is lit as if it faced down: then it sees no sky, so no snow lies on it and no rain shines on it, and what little light it has follows the pavement's.
    A.under = function (m, y) {
      var st = [0], n = 13, N = 320, i, a, q, was = PL.at(0), turn = [0], tone = [1, 0.40, 0.003].map(function (f) { f = Math.pow(f * (S.shade || 0.92), 1 / 2.2); return M.paint("#" + [146, 148, 153].map(function (c) { c = Math.round(c * f); return (c < 16 ? "0" : "") + c.toString(16); }).join(""), { rough: 1, grime: 0 }); });
      for (i = 1; i <= N; i++) { q = PL.at(PL.len * i / N); turn.push(turn[i - 1] + Math.abs(Math.atan2(was.nu * q.no - was.no * q.nu, was.nu * q.nu + was.no * q.no)) + 0.02 / N); was = q; }      // a point wherever the outline has turned another so many degrees, so its corners come out round
      for (i = a = 1; i < n; i++) { while (turn[a] < turn[N] * i / n) a++; st.push(PL.len * (a - 1 + (turn[N] * i / n - turn[a - 1]) / (turn[a] - turn[a - 1])) / N); } st.push(PL.len);
      function ring(i, h, every) { return st.filter(function (s, j) { return !every || j % every === 0 || j === n; }).map(function (a) { var q = PL.at(a); return [q.u - q.nu * i, h, Math.max(0, q.o - q.no * i)]; }); }
      function plate(p, m2, u) { sheet(p.map(function (q) { return [q, [q[0], q[1], -q[2]]]; }), m2, p.map(function () { return [[0, u, 0], [0, u, 0]]; })); }
      plate(ring(0.62, y, 2), m, -1); plate(ring(0.52, 0.04), tone[2], -1); both(function () { var R = [-0.60, -0.06, 0.52].map(function (d) { return ring(d, 0.04); }); sheet(R[0].map(function (q, i) { return R.map(function (a) { return a[i]; }); }), tone, R[0].map(function () { return tone.map(function () { return [0, -1, 0]; }); })); });
    };

    // ---- The glasshouse: sides between the sill and the rail of the roof, then one surface over the top that is windshield, roof and back glass by turns.
    // C.rail: [[u, y, o], ...] the edge where side turns to roof, from the foot of the windshield to the foot of the back glass; C.rise and C.bow: how far the middle
    // stands above it and forward of it; C.wt: the top of the side windows; C.glass: [front, back] of them; C.head, C.back: where roof meets windshield and back glass;
    // C.posts: [[u, width, slant], ...]; C.dark: windows from this post back are tinted; C.fold: how far up the side stays flat before it turns to roof; C.wrap: the sides turn the corner at the back
    A.cabin = function (C, m, q) {
      var ry = run(C.rail.map(function (r) { return [r[0], r[1]]; })), wide = run(C.rail.map(function (r) { return [r[0], r[2]]; })), ro = function (u) { return Math.min(wide(u), A.sill(u)[2] - 0.015); }, rise = run(C.rise), bow = run(C.bow), wt = run(C.wt), u0 = C.rail[0][0], u1 = C.rail[C.rail.length - 1][0], g0 = C.glass[0], g1 = C.glass[1], black = q.black, glass = pane(), tint = pane(true), rear = C.dark ? tint : glass, lining = q.lining || M.paint("#1f1e1c", { rough: 0.95, grime: 0 }), i, j, vs = C.across || [1, 0.75, 0.5, 0.25, 0, -0.25, -0.5, -0.75, -1];
      function bend(u) { var a = A.sill(u - 0.02), b = A.sill(Math.min(u + 0.012, u1)); return (b[2] - a[2]) / Math.max(0.01, b[0] - a[0]); }
      function side(u, y, h) { var b = A.sill(u), r = [u, ry(u), ro(u)], up = Math.max(0.05, r[1] - b[1]), n = unit([C.wrap ? -bend(u) * up : 0, b[2] - r[2], up]), t = clamp((y - b[1]) / Math.max(0.02, r[1] - b[1]), 0, 1); return { p: [u, y + n[1] * (h || 0), lerp(b[2], r[2], t) + 0.16 * t * (1 - t) + n[2] * (h || 0)], n: n }; }
      var pw = C.round || 2;
      function over0(u, v) { var w = 1 - Math.pow(Math.abs(v), pw); return [u - bow(u) * w, ry(u) + rise(u) * w, ro(u) * v]; }
      function over(u, v, h) { var p = over0(u, v), n = unit(cross(sub(over0(Math.min(u1, u + 0.04), v), over0(Math.max(u0, u - 0.04), v)), sub(over0(u, v - 0.03), over0(u, v + 0.03)))); return { p: add(p, mul(n, h || 0)), n: n }; }
      A.side = side; A.over = over;
      function strip(us, lo, hi, h, mm) { var P = [], N = []; us.forEach(function (u) { var s = side(u, lo(u), h), t = side(u, hi(u), h); P.push([s.p, t.p]); N.push([s.n, t.n]); }); sheet(P, mm, N); }
      function low(u) { var b = A.sill(u)[1]; return u <= g0 || u >= g1 ? b : Math.max(b, wt(u)); }
      function sill(u) { return A.sill(u)[1]; }
      function top(us, v2, mm, h) { Z = 1; var P = [], N = []; us.forEach(function (u) { var a = [], b = []; v2.forEach(function (v) { var s = over(u, v, h); a.push(s.p); b.push(s.n); }); P.push(a); N.push(b); }); sheet(P, mm, N); }
      A.strip = strip; A.topOver = top;
      var us = span(u0, g0, 2).concat(span(g0, C.head, 3).slice(1), span(C.head, C.back, C.long || 4).slice(1), span(C.back, g1, g1 > C.back + 0.5 ? 3 : 1).slice(1), g1 < u1 - 0.05 ? span(g1, u1, 3).slice(1) : []).concat(C.dark ? [C.dark] : [], C.at || [], wt(g1) > A.sill(g1)[1] + 0.12 ? [g1 - 0.04] : []).sort(function (a, b) { return a - b; }).filter(function (u, i, l) { return !i || u - l[i - 1] > 0.02; }), gs = us.filter(function (u) { return u >= g0 - 1e-6 && u <= g1 + 1e-6; });
      A.both(function () {
        // pillars and rails, in one sweep from the hood to the tail
        var P = [], N = []; us.forEach(function (u) { var y0 = low(u), y1 = ry(u), a = side(u, y0), b = side(u, lerp(y0, y1, C.fold || 0.62)), c = side(u, y1), t = over(u, 1); P.push([a.p, b.p, c.p]); N.push([a.n, unit(add(mul(a.n, 3), t.n)), unit(add(a.n, mul(t.n, 1.3)))]); }); sheet(P, q.pillar || m, N);
        for (i = 0; i < gs.length - 1; i++) { var a = gs[i], b = gs[i + 1], w = C.dark && a >= C.dark - 0.02 ? tint : glass; if (w === glass) quad(side(a, sill(a), -0.03).p, side(b, sill(b), -0.03).p, side(b, low(b), -0.03).p, side(a, low(a), -0.03).p, w, { blend: true }); }
        // tinted panes are lit as if they were gently curved, so what they mirror slides over them instead of filling them all at once
        if (C.dark) { var ds = gs.filter(function (u) { return u >= C.dark - 0.02; }), um = (ds[0] + ds[ds.length - 1]) / 2, uh = ds[ds.length - 1] - um, PT = [], NT = []; ds.forEach(function (u) { var p = [], n = []; [0, 0.5, 1].forEach(function (t) { var s = side(u, lerp(sill(u), low(u), t), -0.03); p.push(s.p); n.push(unit(add(s.n, [(u - um) / uh * 0.12, (t - 0.5) * 0.34, 0]))); }); PT.push(p); NT.push(n); }); sheet(PT, tint, NT); }
        k.group(function () {
          strip(us.filter(function (u, e) { return C.at || e % 2 === 0 || u === g0 || u === g1; }), low, ry, -0.07, lining);
          strip(gs, function (u) { return sill(u) - 0.015; }, function (u) { return sill(u) + 0.055; }, 0.008, q.trim || black); strip(gs, function (u) { return Math.max(sill(u), wt(u) - 0.07); }, function (u) { return Math.max(sill(u) + 0.01, wt(u) + 0.02); }, 0.008, black);
          (C.posts || []).forEach(function (o) { strip([o[0] - o[1] / 2, o[0] + o[1] / 2], sill, function (u) { return wt(u) - 0.05; }, 0.004, o[3] || black); });
        });
      });
      Z = 1; var h = C.head, b = C.back; top(span(h, b, C.roof || 6), vs, q.roof || m);
      function glaze(u2, w) { if (w.solid) return top(u2, vs, w, -0.02); for (i = 0; i < u2.length - 1; i++) for (j = 0; j < vs.length - 1; j++) quad(over(u2[i], vs[j], -0.02).p, over(u2[i + 1], vs[j], -0.02).p, over(u2[i + 1], vs[j + 1], -0.02).p, over(u2[i], vs[j + 1], -0.02).p, w, { blend: true }); }
      glaze(span(u0, h, 3), glass); if (C.closed) top(span(b, u1, 2), vs, m); else glaze(span(b, u1, 2), rear);
      k.group(function () {
        if (!C.open) top([h + 0.1, (h + b) / 2, b - 0.1], [0.96, 0.4, -0.4, -0.96], lining, -0.09);
        if (q.hood) { var P = vs.map(function (v) { var e = over0(u0, v), a = e[0] - 0.26; return [[a, q.hood.y(a, e[2]) + 0.012, e[2] * 1.01], [e[0] + 0.03, e[1] + 0.012, e[2]]]; }); sheet(P, q.plastic || black, P.map(function () { return [[0, 1, 0], [0, 1, 0]]; })); [[0.55, 0.02, 0.30], [-0.28, -0.80, 0.24]].forEach(function (w) { k.rod(over(u0 + 0.05, w[0], 0.05).p, over(u0 + w[2], w[1], 0.05).p, 0.022, black, { n: 3 }); }); }
        top([u0, u0 + (C.frit || 0.17)], vs, black, 0.004); top([h - (C.frit || 0.13), h], vs, black, 0.004); if (!C.closed) { top([b, b + (C.dark ? 0.08 : 0.16)], vs, black, 0.004); top([u1 - (C.dark ? 0.06 : 0.16), u1], vs, black, 0.004); }
        [[1, 0.945], [-0.945, -1]].forEach(function (e) { top(span(u0, h, 3), e, black, 0.004); if (!C.closed) top(span(b, u1, 2), e, black, 0.004); });
      });
    };
    return A;
  }

  // One wheel, its face at o, on side z: tire, rim and spokes. R: the tire's radius, r: the rim's. fork: how far the two halves of each spoke open (0: plain spokes)
  function wheel(k, u, y, o, z, R, r, w, q) {
    q = q || {}; var tire = M.paint("#131415", { rough: 0.92, grime: 0.2 }), rim = q.rim || M.paint("#9da1a4", { rough: 0.28, metal: 0.75, grime: 0.15 }), dark = M.paint("#0a0a0b", { rough: 0.7, grime: 0 }), n = q.n || 16, ns = q.spokes || 5, i;
    k.group(function () { k.at({ at: [u, y, z * o], turn: z > 0 ? 0 : 180 }, function () { k.at({ lean: 90 }, function () {
      k.lathe([[R, -w], [R, -0.12], [R - 0.07, -0.02]], 0, 0, tire, { n: n }); k.lathe([[R - 0.07, -0.02], [r + 0.03, 0.0]], 0, 0, tire, { n: n });
      k.lathe([[r + 0.03, 0.0], [r - 0.045, -0.035]], 0, 0, rim, { n: n }); k.lathe([[r - 0.045, -0.035], [r - 0.07, -0.42], [0.1, -0.42]], 0, 0, dark, { n: 12 }); k.lathe([[0.62 * r + 0.10, -0.33], [0.2, -0.33]], 0, 0, M.paint("#55585a", { rough: 0.35, metal: 0.8 }), { n: 10 });
      if (q.steel) { k.lathe([[r - 0.045, -0.035], [r - 0.12, -0.10], [r * 0.80, -0.26], [0.44, -0.24], [0.40, -0.02], [0.30, 0.03], [0, 0.04]], 0, 0, rim, { n: 14 }); for (i = 0; i < 8; i++) { var a8 = i / 8 * 6.2832 + 0.2, c8 = Math.cos(a8), s8 = Math.sin(a8), rr = r * 0.70; k.face([rr * s8 - 0.09 * c8 - 0.05 * s8, -0.215, rr * c8 + 0.09 * s8 - 0.05 * c8], [rr * s8 + 0.09 * c8 - 0.05 * s8, -0.215, rr * c8 - 0.09 * s8 - 0.05 * c8], [rr * s8 + 0.07 * c8 + 0.07 * s8, -0.215, rr * c8 - 0.07 * s8 + 0.07 * c8], [rr * s8 - 0.07 * c8 + 0.07 * s8, -0.215, rr * c8 + 0.07 * s8 + 0.07 * c8], dark); } return; }
      function bar(g, h, r0, r1, w0, w1, y0, y1, d) { var a = [Math.sin(g), Math.cos(g)], b = [Math.sin(h), Math.cos(h)], s = [-a[1], a[0]]; function P(p, rr, e, yy) { return [p[0] * rr + s[0] * e, yy, p[1] * rr + s[1] * e]; } var A0 = P(a, r0, w0, y0), A1 = P(a, r0, -w0, y0), B0 = P(b, r1, w1, y1), B1 = P(b, r1, -w1, y1); function dn(p) { return [p[0], p[1] - d, p[2]]; } k.face(A1, A0, B0, B1, rim); k.face(dn(A0), dn(B0), B0, A0, rim); k.face(dn(B1), dn(A1), A1, B1, rim); }
      for (i = 0; i < ns; i++) { var g = i / ns * 6.2832 + (q.spin || 0.2), sp = q.fork === undefined ? 0.16 : q.fork, f = q.fat || (sp ? 0.075 : 0.11); if (sp) { bar(g - sp * 0.45, g - sp, 0.13, r - 0.04, f, f * 0.6, -0.07, -0.045, 0.14); bar(g + sp * 0.45, g + sp, 0.13, r - 0.04, f, f * 0.6, -0.07, -0.045, 0.14); } else bar(g, g, 0.13, r - 0.04, f, f * 0.8, -0.07, -0.045, 0.14); }
      k.lathe([[0.19, -0.14], [0.17, -0.055], [0, -0.045]], 0, 0, rim, { n: 6 });
    }); }); });
  }

  // ---------- what every car has inside: seats, something to steer by, and dark trim
  function seat(k, u, y, o, w, h, m, q) {
    q = q || {}; var lean = q.lean === undefined ? 0.30 : q.lean, i, t = (q.t || 0.34) / 2, hw = w / 2, n = q.heads || (q.head === 0 ? 0 : 1);
    function ring(yy, a, b, du, c) { return [[-b, -a + c], [-b, a - c], [0, a], [b, a - c], [b, -a + c], [0, -a]].map(function (p) { return [u + du + p[0], yy, o + p[1]]; }); }
    k.loft([[-(q.foot || 0.32) / h, 0.90, 1], [0.35, 1, 1.05], [0.82, 0.94, 0.85], [1, 0.74, 0.55]].map(function (r) { return ring(y + h * r[0], hw * r[1], t * r[2], lean * h * Math.max(0, r[0]), 0.12); }), m, { caps: true });
    for (i = 0; i < n; i++) { var x = o + (n > 1 ? (i / (n - 1) - 0.5) * w * 0.68 : 0), y1 = y + h - 0.025; k.loft([[0, 0.30, 0.08], [0.20, 0.36, 0.13], [0.38, 0.26, 0.08]].map(function (r) { return ring(y1 + r[0], r[1], r[2], lean * h + 0.04 + r[0] * 0.2, 0.09).map(function (p) { return [p[0], p[1], p[2] - o + x]; }); }), m, { caps: true }); }
  }
  // I.u0..u1: how far the cabin runs, floor, sill: heights, hw: half its width, dash: [u, y, half width], wheel: [u, y, o], seats: [[u, y, o, w, h, more]...], shelf: [u0, u1, y, half width]
  function insides(k, I, tone) {
    var dark = M.paint("#0d0d0e", { rough: 0.9, grime: 0 }), trim = M.paint("#17181a", { rough: 0.75, grime: 0 }), cloth = M.paint(tone || "#1d1c1b", { rough: 0.8, grime: 0 }), i, p = [];
    k.group(function () {
      k.face([I.u0, I.floor, I.hw], [I.u1, I.floor, I.hw], [I.u1, I.floor, -I.hw], [I.u0, I.floor, -I.hw], dark, { cell: 9 }); [1, -1].forEach(function (z) { var a = [I.u0, I.floor, z * I.hw], b = [I.u1, I.floor, z * I.hw], c = [I.u1, I.sill, z * (I.hw + 0.05)], d = [I.u0, I.sill, z * (I.hw + 0.05)]; if (z < 0) k.face(a, b, c, d, trim, { cell: 9 }); else k.face(b, a, d, c, trim, { cell: 9 }); });
      if (I.shelf) { var s = I.shelf, e = s[4] || s[3]; k.face([s[0], s[2], s[3]], [s[1], s[2], e], [s[1], s[2], -e], [s[0], s[2], -s[3]], trim, { cell: 9 }); }
      if (I.dash) { var D = I.dash; k.loft([-1, -0.4, 0.4, 1].map(function (v) { var b = 0.10 * (1 - v * v); return [[D[0], D[1] + 0.02], [D[0] + 0.75, D[1] + 0.06 + b], [D[0] + 1.1, D[1] - 0.02 + b], [D[0] + 1.15, D[1] - 0.55]].map(function (q) { return [q[0], q[1], -v * D[2]]; }); }), trim, { closed: false, flip: true }); }
      if (I.wheel) { var c = I.wheel, t = I.flat || 0.42; for (i = 0; i <= 7; i++) { var g = i / 7 * 6.2832; p.push([c[0] + Math.cos(g) * 0.60 * t, c[1] + Math.cos(g) * 0.60 * Math.sqrt(1 - t * t), c[2] + Math.sin(g) * 0.60]); } k.tube(p, 0.045, trim, { n: 3, caps: false }); k.rod(c, [c[0] - 0.7, c[1] - 0.25, c[2]], 0.12, trim, { n: 4 }); k.box(c[0] - 0.05, c[0] + 0.04, c[1] - 0.10, c[1] + 0.10, c[2] - 0.55, c[2] + 0.55, trim, { all: true }); }
      (I.seats || []).forEach(function (s) { seat(k, s[0], s[1], s[2], s[3], s[4], cloth, s[5]); });
    });
  }
  // the two mirrors: a painted shell turned back at the edges, a dark glass, a foot on the door
  function mirrors(k, A, u, y, o, m, black, s, w) {
    s = s || 1; w = w || 1; var back = pane(true); A.both(function (z) { k.group(function () {
      k.loft([[0.06, 0.55], [0.16, 0.92], [0.40, 1], [0.58, 0.86], [0.66, 0.46]].map(function (r) { return [[-0.27, 0], [-0.21, 0.15], [-0.06, 0.22], [0.13, 0.20], [0.16, 0], [0.13, -0.17], [-0.06, -0.19], [-0.21, -0.13]].map(function (p) { return [u + p[0] * r[1] * s + r[0] * 0.12, y + p[1] * r[1] * s * (0.7 + 0.3 * w), z * (o + r[0] * s * w)]; }); }), m, { caps: true });
      var x = u + 0.175 * s; A.quad([x + 0.06, y - 0.12 * s, o + 0.57 * s * w], [x + 0.03, y - 0.12 * s, o + 0.15 * s * w], [x + 0.03, y + 0.15 * s, o + 0.15 * s * w], [x + 0.06, y + 0.15 * s, o + 0.57 * s * w], back); k.rod([u + 0.02, y - 0.10 * s, z * (o + 0.14 * s)], [u + 0.10, y - 0.26 * s, z * (o - 0.16)], 0.06, black, { n: 4 });
    }); });
  }
  function handle(A, u, y, m, ink) { var a = A.PL.side(u); A.patch(a - 0.20, a + 0.20, y - 0.07, y + 0.07, 0.012, ink); A.slab(a - 0.27, a + 0.27, y - 0.03, y + 0.035, 0.035, 0.085, m); }
  // a number plate: no state in particular, just a pale plate with dark figures
  function plate(k, u, y, z, text, lean) { k.at({ at: [u, y, 0], turn: z < 0 ? -90 : 90, lean: lean || 0 }, function () { k.sign({ u: -0.5, y: -0.25, w: 1, h: 0.5, o: 0, thick: 0.03, res: 64, back: "#c9ccc8", draw: function (c, w, h) { c.fillStyle = "#c6cac8"; c.fillRect(0, 0, w, h); c.fillStyle = "#8fa3b4"; c.fillRect(0, 0, w, h * 0.16); c.fillStyle = "#22303f"; c.font = "700 " + h * 0.62 + "px 'Roboto Condensed','Arial Narrow',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h * 0.60, w * 0.86); } }); }); }
  // a rectangle with rounded corners, [o, y]: half as wide as w, from y0 to y1
  function soft(w, y0, y1, r) { var p = []; [[w - r, y1 - r], [r - w, y1 - r], [r - w, y0 + r], [w - r, y0 + r]].forEach(function (c, q) { for (var g = 0; g < 4; g++) { var a = (q + g / 3) * Math.PI / 2; p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } }); return p; }
  // paints and trims most of them use
  function trims() { return { paint: M.car(), dark: M.light("#0b0b0c", 0), black: M.paint("#101113", { rough: 0.34, grime: 0.1 }), plastic: M.paint("#191a1c", { rough: 0.62, grime: 0.2 }), chrome: M.bronze("#c9ced2", { rough: 0.16 }), ink: M.paint("#060607", { rough: 0.6, grime: 0 }), clear: pane(), ruby: M.paint("#3d0806", { rough: 0.14, grime: 0 }), red: M.light("#ff2414", 0.72), glow: M.light("#fff0d8", 2.4), beam: M.light("#fff3e2", 1.4), amber: M.paint("#a8590f", { rough: 0.2, grime: 0 }) }; }

  // Everything but the face and the tail: skin, arches, lids, glasshouse, seats, wheels, doors
  function body(k, S, t) {
    var A = auto(k, S), PL = A.PL, side = PL.side, c = S.cut; A.skin(span(0, side(c[0]), c[3] || 10).concat(c[1].map(side), span(side(c[2]), PL.len, c[4] || 11)), t.paint, S.gone); A.arches(t.paint, t.dark); A.under(t.dark, S.belly || 0.6);
    A.hood = A.lid(0, side(S.hood.to), S.hood.mid, S.hood.shape || [[1, 0], [0.84, 0.50], [0.62, 0.84], [0.32, 0.93], [0, 1]], t.paint, 0.3); if (S.deck) A.deck = A.lid(side(S.deck.from), PL.len, S.deck.mid, [[1, 0], [0.8, 0.6], [0.4, 0.92], [0, 1]], t.paint, 0, S.deck.bow);
    A.cabin(S.cabin, t.paint, { black: t.black, plastic: t.plastic, hood: A.hood, lining: S.lining }); if (S.inside) insides(k, S.inside); [1, -1].forEach(function (z) { S.wheels.forEach(function (w) { wheel(k, w.u, w.y, S.tread, z, w.y, S.rim, 0.75, S.spokes); }); });
    A.both(function () { S.doors.forEach(function (d) { A.seam(d, 0.03, t.ink); }); S.handles.forEach(function (h) { handle(A, h[0], h[1], t.paint, t.ink); }); A.gap(A.hood, side(S.hood.gap || 1.35), side(S.hood.to - 0.15), t.ink); }); return A;
  }

  // ---------- a family sedan
  var SEDAN = { len: 16.1, low: 0.66, plan: [[0, 0], [0.02, 0.8], [0.09, 1.4], [0.24, 1.9], [0.52, 2.32], [0.98, 2.63], [1.65, 2.86], [2.5, 2.97], [3.6, 3.01], [5.5, 3.02], [8, 3.02], [11, 3.02], [12.6, 3.0], [13.9, 2.92], [14.9, 2.76], [15.5, 2.48], [15.84, 2.0], [16.02, 1.35], [16.09, 0.7], [16.1, 0]],
    wheels: [{ u: 3.05, y: 1.10, arch: 1.24 }, { u: 12.35, y: 1.10, arch: 1.24 }], tread: 2.93, rim: 0.76, cut: [1.6, [4.7, 5.6, 7.2, 8.8, 10.2], 14],
    rows: [
      { y: 0.62, d: 0.34, f: [0.55, 0.50], r: [0.80, 0.40] }, { y: 0.78, d: 0.12, f: [0.70, 0.18], r: [0.95, 0.14] }, { y: [[4, 1.06], [11, 1.22]], d: 0.025, f: [0.98, 0.06], r: [1.25, 0.04] }, { y: [[4, 1.44], [11, 1.62]], d: 0.095, f: [1.42, 0], r: [1.65, 0] }, { y: 2.12, d: 0.04, f: [1.82, 0.02], r: [2.10, 0.05] },
      { y: [[1, 2.36], [4, 2.55], [9, 2.68], [15, 2.88]], d: 0, f: [2.10, 0.09], r: [2.62, 0.12], crease: 1 }, { y: [[1, 2.52], [4, 2.76], [9, 2.89], [15, 3.10]], d: 0.13, f: [2.34, 0.17], r: [3.08, 0.17] },
      { y: [[1.2, 2.70], [2.5, 2.90], [4.7, 3.10], [9, 3.20], [12, 3.32], [15, 3.42]], d: [[1, 0.42], [4.5, 0.42], [6, 0.33], [12, 0.36], [14.5, 0.46]], f: [2.48, 0.42], r: [3.46, 0.16] }],
    hood: { to: 4.7, mid: [[0.5, 2.48], [1.2, 2.76], [2.4, 2.99], [3.6, 3.11], [4.7, 3.20]] }, deck: { from: 13.95, bow: 0.34, mid: [[13.95, 3.54], [15, 3.57], [15.95, 3.46]] },
    cabin: { wrap: true, rail: [[4.7, 3.14, 2.52], [6.0, 3.80, 2.26], [7.3, 4.36, 2.03], [8.6, 4.56, 1.97], [10.2, 4.52, 1.94], [11.5, 4.30, 1.93], [12.7, 3.93, 2.02], [14.1, 3.47, 2.30]], rise: [[4.7, 0.05], [7.3, 0.16], [9, 0.20], [11.5, 0.17], [14.1, 0.09]], bow: [[4.7, 0.46], [7.3, 0.24], [9, 0.02], [11.5, -0.14], [14.1, -0.34]],
      wt: [[5.3, 3.10], [6.3, 3.62], [7.4, 4.13], [8.6, 4.35], [10.2, 4.31], [11.3, 4.05], [12.3, 3.34]], glass: [5.3, 12.25], head: 7.3, back: 11.5, posts: [[8.72, 0.42], [11.05, 0.09]] },
    inside: { u0: 4.9, u1: 13.6, floor: 1.9, sill: 3.16, hw: 2.58, dash: [4.95, 3.08, 2.51], wheel: [6.35, 3.05, 1.18], shelf: [11.5, 14.4, 3.40, 2.3, 2.0], seats: [[7.75, 2.0, 1.18, 1.62, 1.72], [7.75, 2.0, -1.18, 1.62, 1.72], [11.0, 2.0, 0, 4.3, 1.55, { heads: 3 }]] },
    doors: [[[5.06, 3.08], [4.98, 2.60], [4.74, 1.90], [4.62, 1.0]], [[8.72, 3.18], [8.70, 2.60], [8.66, 1.0]], [[11.72, 3.28], [11.62, 2.74], [11.24, 2.18], [10.98, 1.72], [10.90, 1.0]], [[4.62, 1.0], [10.90, 1.0]]], handles: [[8.12, 2.80], [10.95, 2.89]] };
  function sedan(k, m, text) {
    var t = trims(), ink = t.ink, A, PL, nose, tail, side; if (m) t.paint = m; A = body(k, SEDAN, t); PL = A.PL; nose = PL.nose; tail = PL.tail; side = PL.side;
    A.both(function (z) {
      // nose: slim lamps swept back into the wings, a thin upper grille, a wide lower one, a slot at each corner
      var h0 = nose(1.36), h1 = side(1.62); A.patch(h0, h1, [2.02, 2.33], [2.20, 2.53], 0.016, ink); A.patch(h0 + 0.03, lerp(h0, h1, 0.82), [2.035, 2.28], [2.075, 2.32], 0.03, t.glow);
      [0.18, 0.36].forEach(function (f) { A.lens(lerp(h0, h1, f), lerp(2.135, 2.415, f), 0.052, 0.036, t.chrome, t.beam); }); A.patch(h0, h1, [2.02, 2.33], [2.20, 2.53], 0.055, t.clear, { pane: true });
      A.patch(0, h0, 2.03, [2.17, 2.19], 0.016, ink); A.patch(0, h0, [2.165, 2.185], [2.20, 2.21], 0.03, t.chrome); A.patch(0, nose(2.0), 2.405, 2.43, 0.012, ink);
      A.patch(0, nose(1.80), [0.88, 1.02], [1.70, 1.46], 0.016, ink); [0.22, 0.42, 0.62, 0.82].forEach(function (f) { A.patch(0, nose(1.74), [lerp(0.88, 1.70, f) - 0.02, lerp(1.02, 1.46, f) - 0.02], [lerp(0.88, 1.70, f) + 0.025, lerp(1.02, 1.46, f) + 0.025], 0.035, t.plastic); });
      A.patch(nose(2.12), nose(2.44), [0.98, 1.10], [1.62, 1.50], 0.016, ink); A.slab(nose(2.17), nose(2.40), 1.215, 1.250, 0, 0.035, t.plastic, t.beam); A.patch(0, side(1.72), 0.56, [0.74, 0.80], 0.016, t.plastic);
      // tail: a lamp round each corner, joined by one thin line
      var t0 = side(14.55), t1 = tail(1.45); A.patch(t0, t1, [2.76, 2.64], [3.02, 3.0], 0.016, t.ruby); A.patch(t0 + 0.12, t1 - 0.05, [2.80, 2.69], [2.85, 2.74], 0.03, t.red); A.patch(lerp(t0, t1, 0.5), t1 - 0.05, [2.87, 2.82], [2.95, 2.94], 0.03, t.red); A.patch(t1, PL.len, 2.80, 2.90, 0.016, t.ruby); A.patch(t1, PL.len, 2.83, 2.865, 0.03, t.red);
      A.patch(tail(0.80), PL.len, 1.90, 2.50, 0.012, ink); A.patch(tail(2.0), PL.len, 0.82, [1.14, 1.20], 0.016, t.plastic); A.patch(side(14.9), PL.len, 1.72, 1.745, 0.012, ink); A.patch(tail(2.42), tail(1.95), 1.36, 1.43, 0.016, t.ruby); A.patch(tail(1.92), tail(1.36), [0.90, 0.89], [1.07, 1.08], 0.032, t.chrome); A.patch(tail(1.885), tail(1.395), [0.925, 0.915], [1.045, 1.055], 0.046, ink);
      A.patch(side(4.42), side(10.98), 0.68, 0.88, 0.012, t.plastic); A.gap(A.deck, side(14.2), tail(1.9), ink);
    });
    mirrors(k, A, 5.72, 3.44, 2.76, t.paint, t.black); plate(k, -0.045, 1.30, -1, text); plate(k, 16.075, 2.20, 1, text, 4); fin(k, A, 11.0, t.paint); return A;
  }
  function fin(k, A, u, m) { var a = A.over(u, 0, -0.015).p, b = A.over(u + 0.5, 0, -0.015).p; k.extrude([[a[0], a[1]], [b[0], b[1]], [b[0] - 0.08, b[1] + 0.21], [b[0] - 0.17, b[1] + 0.225], [b[0] - 0.33, b[1] + 0.13]], "o", -0.035, 0.035, m); }
  model("car-sedan", { w: 16.1, h: 4.8, d: 6 }, function (k) { k.plot = false; sedan(k, null, "417 KMR"); });

  // ---------- the sedan as a taxi: yellow, a lit sign on the roof, a dark check along the doors
  model("taxi-cab", { w: 16.1, h: 5.6, d: 6 }, function (k) {
    k.plot = false; var A = sedan(k, M.car("#c8921a"), "TX 118"), ink = M.paint("#0c0c0d", { rough: 0.5, grime: 0.1 }), y = 4.74, amber = M.light("#ffb84a", 0.8);
    k.group(function () { k.box(8.05, 9.35, y - 0.02, y + 0.10, -1.12, 1.12, ink, { all: true }); k.loft([[y + 0.10, 0.42, 1.0], [y + 0.64, 0.19, 0.94]].map(function (r) { return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(function (p) { return [8.7 + p[0] * r[1], r[0], p[1] * r[2]]; }); }), M.light("#ffdf9c", 0.5), { caps: true }); });
    [[-90, 1], [90, -1]].forEach(function (f) { k.at({ at: [8.7 - f[1] * 0.324, y + 0.37, 0], turn: f[0], lean: -23 }, function () { k.sign({ u: -0.90, y: -0.25, w: 1.80, h: 0.50, o: 0.004, thick: 0, res: 72, power: 0.9, halo: 0, back: "#f1cf88", color: "#c9a050", draw: function (c, W, H) { c.fillStyle = "#f1cf88"; c.fillRect(0, 0, W, H); c.fillStyle = "#15110a"; c.font = "700 " + H * 0.92 + "px 'Roboto Condensed','Arial Narrow',Arial,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; ["T", "A", "X", "I"].forEach(function (l, e) { c.fillText(l, W * [0.20, 0.42, 0.65, 0.84][e], H * 0.55); }); } }); }); }); k.halo(8.7, y + 0.35, 0, 1.4, "#ffc860", 0.10);
    A.both(function () { for (var i = 0; i < 24; i++) { var a = A.PL.side(4.95 + i * 0.25), b = A.PL.side(4.95 + (i + 1) * 0.25), e = i % 2 ? 0 : 0.12; if (Math.abs(4.95 + i * 0.25 + 0.125 - 8.67) > 0.15) A.patch(a, b, 2.26 + e, 2.38 + e, 0.013, ink); } });
  });

  // ---------- a crossover: taller, squarer, black cladding round the wheels, rails on the roof, dark glass behind the driver
  var SUV = { len: 15.9, low: 0.88, belly: 0.8, plan: [[0, 0], [0.02, 0.9], [0.08, 1.5], [0.2, 2.0], [0.45, 2.42], [0.85, 2.72], [1.45, 2.93], [2.4, 3.04], [3.6, 3.08], [5.5, 3.09], [8, 3.10], [11, 3.09], [13, 3.05], [14.2, 2.96], [15, 2.78], [15.45, 2.48], [15.7, 2.05], [15.84, 1.4], [15.89, 0.7], [15.9, 0]],
    wheels: [{ u: 3.15, y: 1.18, arch: 1.34, lip: 0.2, flare: 0.05 }, { u: 12.2, y: 1.18, arch: 1.34, lip: 0.2, flare: 0.05 }], tread: 3.0, rim: 0.80, spokes: { fork: 0, spokes: 7, fat: 0.10, rim: M.paint("#84888c", { rough: 0.26, metal: 0.75, grime: 0.1 }) }, cut: [1.6, [4.75, 5.8, 7.2, 8.8, 10.4], 13.9, 9, 10],
    rows: [
      { y: 0.82, d: 0.20, f: [0.80, 0.45], r: [1.0, 0.4] }, { y: 0.96, d: 0.05, f: [0.95, 0.16], r: [1.15, 0.14] }, { y: 1.42, d: 0.03, f: [1.35, 0.05], r: [1.6, 0.03] }, { y: 2.0, d: 0.09, f: [1.9, 0], r: [2.1, 0] }, { y: 2.6, d: 0.04, f: [2.4, 0.02], r: [2.7, 0.06] },
      { y: [[1, 2.92], [4, 3.02], [9, 3.10], [15, 3.25]], d: 0, f: [2.78, 0.08], r: [3.15, 0.10], crease: 1 }, { y: [[1, 3.10], [4, 3.28], [9, 3.36], [15, 3.50]], d: 0.12, f: [2.98, 0.16], r: [3.5, 0.16] },
      { y: [[1.2, 3.28], [2.5, 3.45], [4.7, 3.58], [9, 3.66], [12, 3.74], [15, 3.86]], d: [[1, 0.40], [4.5, 0.40], [6, 0.30], [12, 0.32], [14.5, 0.36]], f: [3.12, 0.40], r: [3.84, 0.24] }],
    hood: { to: 4.5, mid: [[0.5, 3.10], [1.2, 3.38], [2.4, 3.58], [3.5, 3.68], [4.5, 3.74]], shape: [[1, 0], [0.86, 0.42], [0.70, 0.86], [0.36, 0.90], [0, 1]] }, deck: { from: 15.08, mid: [[15.08, 3.90], [15.7, 3.88]] },
    cabin: { wrap: true, rail: [[4.5, 3.64, 2.62], [5.7, 4.42, 2.42], [6.95, 5.12, 2.22], [8.5, 5.36, 2.16], [10.5, 5.38, 2.14], [12.5, 5.28, 2.12], [14.15, 5.08, 2.10], [14.72, 4.50, 2.13], [15.16, 3.93, 2.14]], rise: [[4.5, 0.05], [6.95, 0.16], [9, 0.20], [12.5, 0.18], [14.15, 0.14], [15.16, 0.02]], bow: [[4.5, 0.48], [6.95, 0.24], [9, 0.02], [12.5, -0.04], [14.15, -0.12], [14.72, -0.32], [15.16, -0.48]],
      wt: [[5.1, 3.66], [6.1, 4.30], [7.0, 4.86], [8.5, 5.08], [11.5, 5.06], [13.0, 4.92], [13.8, 4.60], [14.2, 4.05]], glass: [5.1, 14.15], head: 6.95, back: 14.15, long: 5, roof: 5, dark: 8.95, posts: [[8.82, 0.40], [11.95, 0.34], [14.10, 0.10]] },
    inside: { u0: 4.7, u1: 14.0, floor: 2.1, sill: 3.66, hw: 2.64, dash: [4.75, 3.58, 2.59], wheel: [6.25, 3.55, 1.2], seats: [[7.6, 2.4, 1.2, 1.66, 1.88], [7.6, 2.4, -1.2, 1.66, 1.88], [10.7, 2.4, 0, 4.4, 1.75, { heads: 3 }]] },
    doors: [[[4.98, 3.56], [4.86, 3.0], [4.76, 2.2], [4.74, 1.42]], [[8.82, 3.64], [8.78, 3.0], [8.72, 1.42]], [[11.98, 3.72], [11.86, 3.1], [11.42, 2.5], [11.0, 2.05], [10.86, 1.42]]], handles: [[8.2, 3.24], [11.2, 3.32]] };
  function suv(k, text) {
    var t = trims(), ink = t.ink, A, PL, nose, tail, side, silver = M.paint("#8d9194", { rough: 0.4, metal: 0.4, grime: 0.3 }), steel = M.paint("#3c3f42", { rough: 0.3, metal: 0.7, grime: 0.1 }); SUV.wheels.forEach(function (w) { w.trim = t.plastic; }); A = body(k, SUV, t); PL = A.PL; nose = PL.nose; tail = PL.tail; side = PL.side;
    A.both(function (z) {
      var h0 = nose(1.55), h1 = side(1.45), i; A.patch(side(4.7), side(10.68), 0.86, 1.42, 0.02, t.plastic); A.patch(0, side(1.64), 0.80, [1.06, 1.42], 0.02, t.plastic); A.patch(0, nose(1.35), 0.82, 1.03, 0.035, silver);
      // nose: a wide grille of bars under a thin line of lamps, the main lamps lower down in the corners
      A.patch(0, nose(1.60), [1.66, 1.98], [2.76, 2.66], 0.02, ink); for (i = 0; i < 6; i++) { var f = 0.10 + i * 0.155; A.patch(0, nose(1.54), [lerp(1.66, 2.76, f), lerp(1.98, 2.66, f)], [lerp(1.66, 2.76, f) + 0.06, lerp(1.98, 2.66, f) + 0.04], 0.045, i === 5 ? t.chrome : steel); } A.patch(0, nose(1.6), 1.14, 1.44, 0.03, ink); A.patch(0, nose(1.56), 1.26, 1.30, 0.045, t.plastic);
      A.patch(h0, h1, [2.72, 2.86], [2.88, 3.0], 0.02, ink); A.patch(h0 + 0.03, h1 - 0.10, [2.76, 2.90], [2.82, 2.955], 0.035, t.glow); A.patch(nose(1.92), nose(2.62), [1.92, 1.98], [2.42, 2.46], 0.02, ink); [2.10, 2.42].forEach(function (o) { A.lens(nose(o), 2.20, 0.115, 0.045, t.chrome, t.beam); }); A.patch(nose(1.92), nose(2.62), [1.92, 1.98], [2.42, 2.46], 0.075, t.clear, { pane: true }); A.patch(0, nose(2.1), 3.03, 3.055, 0.014, ink);
      // tail: a hatch as wide as the car, lamps that run onto it, a black skirt
      var t0 = side(14.35), t1 = tail(1.62), g = tail(2.22); A.patch(t0, t1, [3.18, 3.02], [3.42, 3.40], 0.018, t.ruby); A.patch(t0 + 0.10, t1 - 0.06, [3.32, 3.30], [3.375, 3.355], 0.034, t.red); A.patch(lerp(t0, t1, 0.42), t1 - 0.06, [3.14, 3.07], [3.24, 3.22], 0.034, t.red); A.patch(t1, PL.len, 3.12, 3.30, 0.018, t.ruby); A.patch(t1, PL.len, 3.265, 3.295, 0.034, t.red);
      A.seam([[g, 3.76], [g, 3.4], [tail(2.18), 2.0], [tail(2.0), 1.72], [PL.len, 1.72]], 0.028, ink, 0.02, true); A.patch(tail(0.85), PL.len, 2.18, 2.80, 0.014, ink); A.patch(side(13.76), PL.len, [0.98, 0.98], [1.42, 1.52], 0.02, t.plastic); A.patch(tail(1.5), PL.len, 1.0, 1.2, 0.034, silver); A.patch(tail(2.4), tail(1.85), 1.62, 1.70, 0.018, t.ruby);
      // roof rails
      k.tube([[7.3, 0.02], [7.7, 0.17], [10.2, 0.20], [13, 0.18], [13.5, 0.02]].map(function (q) { return A.over(q[0], z * 0.955, q[1]).p; }), 0.045, t.black, { n: 4 }); k.rod(A.over(10.4, z * 0.955, 0).p, A.over(10.4, z * 0.955, 0.19).p, 0.05, t.black, { n: 4, caps: false });
    });
    // a lip over the back glass, with the third brake lamp under it, and a wiper
    var vs = [1, 0.6, 0.2, -0.2, -0.6, -1]; A.sheet(vs.map(function (v) { var a = A.over(14.05, v, 0.015).p, b = A.over(14.34, v, 0.02).p, e = a[0] + 0.56; return [b, [e, a[1] - 0.14, a[2] * 0.95], [e - 0.02, a[1] - 0.06, a[2] * 0.95], a]; }), t.paint); A.topOver([14.42, 14.48], [0.22, 0, -0.22], t.red, -0.045); k.rod(A.over(15.06, -0.1, 0.04).p, A.over(14.8, 0.62, 0.05).p, 0.024, t.black, { n: 3 });
    mirrors(k, A, 5.55, 3.98, 2.84, t.paint, t.black, 1.08); plate(k, -0.055, 1.82, -1, text); plate(k, 15.90, 2.50, 1, text, 3); fin(k, A, 12.9, t.black);
  }
  model("car-suv", { w: 15.9, h: 5.8, d: 6.2 }, function (k) { k.plot = false; suv(k, "JVD 082"); });

  // ---------- a small hatchback
  var HATCH = { shade: 0.85, len: 14.1, low: 0.64, plan: [[0, 0], [0.02, 0.8], [0.09, 1.35], [0.22, 1.8], [0.48, 2.2], [0.9, 2.5], [1.5, 2.73], [2.3, 2.86], [3.4, 2.91], [5.2, 2.92], [8, 2.92], [10.3, 2.92], [11.8, 2.88], [12.8, 2.76], [13.4, 2.52], [13.78, 2.1], [13.98, 1.4], [14.08, 0.7], [14.1, 0]],
    wheels: [{ u: 2.75, y: 1.06, arch: 1.19 }, { u: 11.35, y: 1.06, arch: 1.19 }], tread: 2.84, rim: 0.70, spokes: { fork: 0, spokes: 9, fat: 0.055 }, cut: [1.45, [4.2, 5.2, 6.6, 8.0, 9.4], 12.7],
    rows: [
      { y: 0.60, d: 0.34, f: [0.55, 0.48], r: [0.75, 0.4] }, { y: 0.76, d: 0.11, f: [0.70, 0.17], r: [0.90, 0.14] }, { y: 1.1, d: 0.03, f: [1.0, 0.05], r: [1.3, 0.03] }, { y: 1.6, d: 0.10, f: [1.45, 0], r: [1.75, 0] }, { y: 2.15, d: 0.045, f: [1.85, 0.03], r: [2.2, 0.05] },
      { y: [[1, 2.42], [4, 2.60], [8, 2.72], [13, 2.95]], d: 0, f: [2.15, 0.10], r: [2.75, 0.10], crease: 1 }, { y: [[1, 2.58], [4, 2.82], [8, 2.95], [13, 3.18]], d: 0.12, f: [2.40, 0.19], r: [3.1, 0.17] },
      { y: [[1.1, 2.78], [2.3, 2.98], [4.2, 3.16], [8, 3.28], [11, 3.42], [13, 3.52]], d: [[1, 0.42], [4, 0.40], [5.5, 0.30], [11, 0.32], [13, 0.36]], f: [2.56, 0.45], r: [3.5, 0.22] }],
    hood: { to: 4.2, gap: 1.25, mid: [[0.5, 2.56], [1.1, 2.84], [2.2, 3.07], [3.3, 3.20], [4.2, 3.27]], shape: [[1, 0], [0.82, 0.60], [0.56, 0.88], [0.28, 0.97], [0, 1]] }, deck: { from: 13.17, bow: 0.46, mid: [[13.17, 3.56], [13.9, 3.54]] },
    cabin: { wrap: true, rail: [[4.2, 3.20, 2.44], [5.4, 3.92, 2.22], [6.65, 4.48, 2.02], [8.0, 4.70, 1.96], [9.8, 4.68, 1.93], [11.3, 4.52, 1.90], [12.0, 4.38, 1.89], [12.7, 3.96, 1.93], [13.32, 3.57, 1.96]], rise: [[4.2, 0.05], [6.65, 0.15], [8, 0.18], [11, 0.16], [12, 0.12], [13.32, 0.02]], bow: [[4.2, 0.44], [6.65, 0.22], [8, 0.02], [11, -0.05], [12, -0.12], [12.7, -0.32], [13.32, -0.50]],
      wt: [[4.8, 3.18], [5.8, 3.72], [6.7, 4.22], [8, 4.46], [9.8, 4.43], [11, 4.22], [11.7, 3.92], [12.2, 3.52]], glass: [4.8, 12.1], head: 6.65, back: 12.0, posts: [[7.95, 0.40], [10.45, 0.30], [12.05, 0.10]] },
    inside: { u0: 4.4, u1: 12.3, floor: 1.85, sill: 3.22, hw: 2.48, dash: [4.45, 3.13, 2.44], wheel: [5.85, 3.09, 1.12], shelf: [10.9, 13.6, 3.40, 2.43, 1.72], seats: [[7.1, 2.05, 1.12, 1.55, 1.72], [7.1, 2.05, -1.12, 1.55, 1.72], [9.9, 2.05, 0, 4.0, 1.6, { heads: 2 }]] },
    doors: [[[4.62, 3.14], [4.52, 2.6], [4.32, 1.9], [4.22, 0.98]], [[7.95, 3.24], [7.92, 2.6], [7.86, 0.98]], [[10.62, 3.38], [10.50, 2.8], [10.12, 2.2], [9.98, 1.7], [9.92, 0.98]], [[4.22, 0.98], [9.92, 0.98]]], handles: [[7.36, 2.86], [10.0, 2.95]] };
  function hatch(k, text) {
    var t = trims(), ink = t.ink, A = body(k, HATCH, t), PL = A.PL, nose = PL.nose, tail = PL.tail, side = PL.side;
    A.both(function (z) {
      // nose: big rounded lamps, a small mouth over a wide one
      var h0 = nose(1.62), h1 = side(1.62); A.patch(h0, h1, function (f) { return 1.94 + 0.36 * f - 0.05 * Math.sin(f * 3.14); }, function (f) { return 2.22 + 0.32 * f + 0.10 * Math.sin(f * 3.14); }, 0.016, ink); A.lens(lerp(h0, h1, 0.27), 2.175, 0.095, 0.04, t.chrome, t.beam); A.lens(lerp(h0, h1, 0.50), 2.27, 0.075, 0.04, t.chrome, t.beam); A.patch(lerp(h0, h1, 0.06), lerp(h0, h1, 0.60), [1.96, 2.13], [2.0, 2.17], 0.032, t.glow); A.patch(lerp(h0, h1, 0.68), lerp(h0, h1, 0.94), [2.29, 2.38], [2.40, 2.48], 0.03, t.amber);
      A.patch(h0, h1, function (f) { return 1.94 + 0.36 * f - 0.05 * Math.sin(f * 3.14); }, function (f) { return 2.22 + 0.32 * f + 0.10 * Math.sin(f * 3.14); }, 0.06, t.clear, { pane: true }); A.patch(0, nose(1.45), 2.02, [2.12, 2.14], 0.016, ink); A.patch(0, nose(1.95), 2.46, 2.485, 0.012, ink);
      A.patch(0, nose(1.72), [0.86, 0.98], [1.62, 1.30], 0.016, ink); [0.25, 0.5, 0.75].forEach(function (f) { A.patch(0, nose(1.66), [lerp(0.86, 1.62, f) - 0.025, lerp(0.98, 1.30, f) - 0.02], [lerp(0.86, 1.62, f) + 0.025, lerp(0.98, 1.30, f) + 0.02], 0.035, t.plastic); }); A.patch(nose(1.98), nose(2.30), [1.02, 1.08], [1.34, 1.36], 0.016, ink); A.slab(nose(2.06), nose(2.22), 1.12, 1.24, 0, 0.03, t.plastic, t.beam); A.patch(0, side(1.5), 0.55, [0.72, 0.78], 0.016, t.plastic);
      // tail: upright lamps at the corners of the hatch
      var t0 = side(12.7), t1 = tail(1.55), g = tail(1.95); A.patch(t0, t1, function (f) { return 2.98 - 0.20 * f; }, function (f) { return 3.24 - 0.02 * f; }, 0.018, t.ruby); A.patch(t0 + 0.14, t1 - 0.06, [3.14, 3.12], [3.185, 3.165], 0.034, t.red); A.patch(lerp(t0, t1, 0.5), t1 - 0.06, [2.93, 2.84], [3.06, 3.04], 0.034, t.red); A.patch(tail(1.4), tail(1.05), 2.86, 2.98, 0.018, t.ruby);
      A.seam([[g, 3.42], [g, 2.7], [tail(1.85), 1.72], [PL.len, 1.72]], 0.028, ink, 0.02, true); A.patch(tail(0.8), PL.len, 2.02, 2.62, 0.014, ink); A.patch(tail(1.9), PL.len, 0.80, [1.16, 1.22], 0.016, t.plastic); A.patch(tail(2.3), tail(1.75), 1.34, 1.42, 0.016, t.ruby); A.patch(side(4.0), side(10.1), 0.66, 0.84, 0.012, t.plastic);
    });
    var vs = [1, 0.6, 0.2, -0.2, -0.6, -1]; A.sheet(vs.map(function (v) { var a = A.over(11.9, v, 0.015).p, b = A.over(12.18, v, 0.02).p, e = a[0] + 0.52; return [b, [e, a[1] - 0.16, a[2] * 0.95], [e - 0.02, a[1] - 0.08, a[2] * 0.95], a]; }), t.paint); A.topOver([12.30, 12.36], [0.22, 0, -0.22], t.red, 0.03); k.rod(A.over(13.22, 0, 0.04).p, A.over(12.8, 0.6, 0.05).p, 0.024, t.black, { n: 3 }); k.rod([13.3, 0.72, 1.5], [13.88, 0.67, 1.5], 0.075, M.paint("#5d5b57", { rough: 0.5, metal: 0.4 }), { n: 7, caps: false }); k.rod([13.84, 0.672, 1.5], [13.885, 0.67, 1.5], 0.058, ink, { n: 6, caps: true });
    mirrors(k, A, 5.2, 3.50, 2.68, t.black, t.black, 0.95); plate(k, -0.045, 1.24, -1, text); plate(k, 14.075, 2.32, 1, text, 4); k.rod([11.1, 4.70, 0], [11.6, 5.12, 0], 0.018, t.black, { n: 3 });
  }
  model("car-hatch", { w: 14.1, h: 5.2, d: 5.9 }, function (k) { k.plot = false; hatch(k, "230 BTH"); });

  // ---------- a crew-cab pickup, with a tool box and a few things left in the bed
  var TRUCK = { len: 18.9, shade: 0.82, low: 1.46, belly: 1.36, plan: [[0, 0], [0.02, 1.0], [0.07, 1.7], [0.16, 2.2], [0.36, 2.62], [0.72, 2.94], [1.25, 3.14], [2.1, 3.25], [3.5, 3.29], [6, 3.3], [10, 3.3], [14, 3.3], [16.5, 3.28], [18.0, 3.24], [18.5, 3.16], [18.75, 2.98], [18.85, 2.6], [18.88, 1.8], [18.9, 0]],
    wheels: [{ u: 3.3, y: 1.33, arch: 1.52, lip: 0.14, flare: 0.07, deep: 1.1 }, { u: 15.05, y: 1.33, arch: 1.52, lip: 0.14, flare: 0.07, deep: 0.5 }], tread: 3.22, rim: 0.80, spokes: { fork: 0, spokes: 6, fat: 0.15 }, cut: [1.7, [5.2, 6.4, 7.9, 9.4, 10.8, 12.55, 12.8], 16.75, 8, 6],
    rows: [
      { y: 1.40, d: 0.22, f: [1.40, 0.34], r: [1.55, 0.3] }, { y: 1.56, d: 0.06, f: [1.55, 0.12], r: [1.70, 0.1] }, { y: 2.1, d: 0.03, f: [2.05, 0.03], r: [2.2, 0.02] }, { y: 2.75, d: 0.09, f: [2.6, 0], r: [2.8, 0] }, { y: 3.3, d: 0.04, f: [3.15, 0], r: [3.35, 0.01] },
      { y: [[1, 3.58], [5, 3.66], [12, 3.72]], d: 0, f: [3.52, 0.03], r: [3.76, 0.02], crease: 1 }, { y: [[1, 3.80], [5, 3.94], [12, 4.02]], d: 0.09, f: [3.74, 0.10], r: [4.08, 0.05] },
      { y: [[1.2, 3.98], [3, 4.10], [5.2, 4.20], [12, 4.28]], d: [[1, 0.36], [5, 0.34], [6.5, 0.27], [12, 0.27], [13, 0.12]], f: [3.88, 0.36], r: [4.26, 0.10] }],
    hood: { to: 5.1, gap: 1.5, mid: [[0.4, 3.90], [1.2, 4.10], [2.6, 4.24], [4, 4.31], [5.1, 4.35]], shape: [[1, 0], [0.88, 0.30], [0.74, 0.92], [0.38, 0.80], [0, 0.78]] },
    cabin: { wrap: true, rail: [[5.1, 4.26, 2.84], [6.2, 5.0, 2.64], [7.25, 5.62, 2.46], [8.6, 5.88, 2.40], [10.4, 5.92, 2.38], [11.6, 5.88, 2.38], [12.1, 5.80, 2.38], [12.35, 5.1, 2.48], [12.55, 4.32, 2.62]], rise: [[5.1, 0.05], [7.25, 0.16], [9, 0.20], [11.6, 0.18], [12.1, 0.16], [12.55, 0.02]], bow: [[5.1, 0.42], [7.25, 0.22], [9, 0.02], [11.6, 0], [12.1, 0], [12.55, 0]],
      wt: [[5.8, 4.26], [6.6, 4.88], [7.3, 5.34], [8.6, 5.58], [10.5, 5.60], [11.6, 5.54], [11.9, 5.42]], glass: [5.8, 11.9], head: 7.25, back: 12.1, dark: 9.1, roof: 4, posts: [[8.96, 0.42], [11.84, 0.14]] },
    inside: { u0: 5.3, u1: 12.2, floor: 2.9, sill: 4.2, hw: 2.86, dash: [5.35, 4.18, 2.85], wheel: [6.85, 4.16, 1.32], seats: [[8.0, 3.0, 1.32, 1.8, 1.86], [8.0, 3.0, -1.32, 1.8, 1.86]] },
    doors: [[[5.62, 4.16], [5.5, 3.6], [5.36, 2.8], [5.32, 1.60]], [[8.96, 4.24], [8.94, 3.6], [8.9, 1.60]], [[12.06, 4.24], [12.02, 3.4], [11.9, 1.60]], [[5.32, 1.60], [11.9, 1.60]]], handles: [[8.36, 3.78], [11.5, 3.82]] };
  function pickup(k, text) {
    var t = trims(), ink = t.ink, A, PL, nose, tail, side, liner = M.paint("#17181a", { rough: 0.85, grime: 0.3 }), i; TRUCK.wheels.forEach(function (w) { w.trim = t.plastic; }); A = body(k, TRUCK, t); PL = A.PL; nose = PL.nose; tail = PL.tail; side = PL.side;
    A.both(function (z) {
      // nose: an upright grille framed in chrome, tall lamps with a bracket of light round them, a chrome bumper with hooks
      var h0 = nose(2.02), h1 = side(1.05); A.patch(0, nose(1.96), 2.30, [3.62, 3.58], 0.02, ink); for (i = 0; i < 5; i++) A.patch(0, nose(1.90), 2.42 + i * 0.235, 2.50 + i * 0.235, 0.07, i === 2 ? t.chrome : t.plastic); A.patch(0, nose(1.98), 3.56, 3.65, 0.09, t.chrome); A.patch(0, nose(1.98), 2.26, 2.33, 0.09, t.chrome); A.patch(nose(1.90), nose(2.0), 2.30, 3.60, 0.09, t.chrome);
      A.patch(h0, h1, 2.62, 3.56, 0.02, ink); A.patch(h0 + 0.05, h1 - 0.05, 3.46, 3.525, 0.045, t.glow); A.patch(h0 + 0.05, h0 + 0.115, 2.70, 3.46, 0.045, t.glow); A.patch(h0 + 0.05, h1 - 0.05, 2.66, 2.72, 0.045, t.glow); [3.22, 2.93].forEach(function (y) { A.lens(lerp(h0, h1, 0.42), y, 0.10, 0.05, t.chrome, t.beam); }); A.patch(lerp(h0, h1, 0.72), h1 - 0.08, 2.78, 3.40, 0.04, t.amber); A.patch(h0, h1, 2.62, 3.56, 0.075, t.clear, { pane: true });
      A.band(0, side(1.35), 1.62, [2.18, 2.14], 0.12, t.chrome, 0.42); A.patch(0, nose(1.55), 1.74, 2.02, 0.135, ink); A.lens(nose(2.55), 1.90, 0.12, 0.13, t.plastic, t.beam); A.patch(0, side(1.55), 1.38, 1.62, 0.03, t.plastic); k.rod([0.32, 1.50, z * 1.35], [0.02, 1.52, z * 1.35], 0.05, M.paint("#3b3d3e", { rough: 0.5 }), { n: 5 }); A.patch(0, nose(2.5), 3.80, 3.825, 0.014, ink);
      // steps under the doors, the gap between cab and bed, the fuel door
      k.box(5.2, 12.9, 1.16, 1.28, z > 0 ? 3.0 : -3.46, z > 0 ? 3.46 : -3.0, t.plastic, { all: true }); [5.9, 9, 12.3].forEach(function (u) { k.rod([u, 1.22, z * 3.05], [u, 1.47, z * 2.5], 0.05, t.plastic, { n: 4, caps: false }); }); A.patch(side(12.60), side(12.76), 1.42, 4.24, 0.012, ink); A.seam([[16.9, 3.52], [17.45, 3.52], [17.45, 3.02], [16.9, 3.02], [16.9, 3.52]], 0.022, ink);
      // the top of the bed's wall and its lined inside
      var P = [], N = [], Q = [], st = [12.78, 14, 15.2, 16.4, 17.6, 18.3].map(side).concat([lerp(side(18.3), tail(1.4), 0.4), lerp(side(18.3), tail(1.4), 0.75), tail(1.4), PL.len]), up = [0, 1, 0]; st.forEach(function (a) { var e = A.raw(a, A.top), b = [Math.min(e[0] - (a > side(18.4) ? 0.22 : 0), 18.55), e[1], Math.min(e[2], 2.86)]; P.push([[e[0], e[1], e[2]], [b[0], e[1] + 0.03, b[2]]]); N.push([up, up]); Q.push([b[0], e[1] + 0.03, b[2]]); }); A.sheet(P, t.plastic, N);
      A.quad([18.55, 2.86, 2.86], [12.8, 2.86, 2.86], [12.8, 4.30, 2.86], [18.55, 4.30, 2.86], liner); A.quad([13.7, 2.86, 2.30], [16.4, 2.86, 2.30], [16.1, 3.62, 2.36], [14.0, 3.62, 2.36], liner); A.quad([14.0, 3.62, 2.36], [16.1, 3.62, 2.36], [16.1, 3.62, 2.86], [14.0, 3.62, 2.86], liner);
      // tail: upright lamps, a chrome step bumper
      A.patch(side(18.05), tail(2.62), 2.72, 4.0, 0.02, t.ruby); A.patch(side(18.12), tail(2.68), 3.62, 3.92, 0.04, t.red); A.patch(side(18.12), tail(2.68), 3.0, 3.10, 0.04, t.red); A.patch(tail(2.94), tail(2.68), 3.10, 3.62, 0.04, t.red); A.patch(side(18.12), tail(2.68), 2.78, 2.95, 0.035, M.paint("#b9bab4", { rough: 0.2, grime: 0 }));
      A.band(side(17.75), PL.len, 1.66, 2.20, 0.16, t.chrome, 0.42); A.patch(tail(0.95), PL.len, 1.72, 2.16, 0.175, ink); A.seam([[tail(2.54), 4.2], [tail(2.54), 2.42], [PL.len, 2.42]], 0.03, ink, 0.02, true); A.patch(tail(2.3), PL.len, 3.60, 3.64, 0.02, ink);
    });
    k.face([12.8, 2.86, 2.86], [18.55, 2.86, 2.86], [18.55, 2.86, -2.86], [12.8, 2.86, -2.86], liner); k.face([12.84, 2.86, 2.86], [12.84, 2.86, -2.86], [12.84, 4.30, -2.86], [12.84, 4.30, 2.86], liner); k.face([18.5, 2.86, -2.86], [18.5, 2.86, 2.86], [18.5, 4.30, 2.86], [18.5, 4.30, -2.86], liner); k.box(12.45, 12.84, 4.18, 4.24, -2.95, 2.95, ink, { all: true });
    // the cab's back wall: painted corners round the rear glass
    [[1, 0.76], [-0.76, -1]].forEach(function (e) { A.topOver([12.1, 12.14, 12.19, 12.33, 12.55], e, t.paint, 0.02); }); A.topOver([12.42, 12.55], [0.78, 0, -0.78], t.paint, 0.02); A.topOver([12.08, 12.14], [0.35, 0, -0.35], t.red, 0.03);
    // in the bed: a tool box across the front, a spare board or two, a bucket
    var alu = M.metal("#a4a8aa", { rib: 0.12, rough: 0.4 }); k.box(12.95, 14.45, 3.45, 4.42, -2.8, 2.8, alu, { all: true }); k.box(12.9, 14.5, 4.42, 4.50, -2.84, 2.84, M.metal("#b4b7b9", { rough: 0.35 }), { all: true }); k.box(14.45, 14.52, 4.12, 4.24, -0.25, 0.25, ink, { all: true }); [[1.6, 0.02], [1.1, -0.05]].forEach(function (b, e) { k.at({ at: [16.4, 2.90 + e * 0.15, b[0]], turn: b[1] * 57 }, function () { k.box(-1.9, 1.95, 0, 0.14, -0.23, 0.23, M.paint(e ? "#9a7a52" : "#a98a60", { rough: 0.9 }), { all: true }); }); }); k.lathe([[0.36, 2.87], [0.45, 3.92], [0.40, 3.92], [0.34, 2.97]], 17.4, -1.7, M.paint("#b7672a", { rough: 0.6 }), { n: 8 });
    mirrors(k, A, 6.35, 4.72, 3.02, t.plastic, t.black, 1.35, 1.15); plate(k, -0.09, 1.88, -1, text); plate(k, 19.03, 1.94, 1, text); fin(k, A, 11.2, t.black);
  }
  model("car-pickup", { w: 18.9, h: 6.3, d: 6.6 }, function (k) { k.plot = false; pickup(k, "RCT 551"); });

  // ---------- a plain white step van
  var VAN = { len: 21, shade: 0.80, low: 1.8, belly: 1.6, plan: [[0, 0], [0.02, 1.4], [0.07, 2.2], [0.2, 2.75], [0.45, 3.12], [0.85, 3.36], [1.4, 3.47], [2.2, 3.5], [4, 3.5], [9, 3.5], [15, 3.5], [19.8, 3.5], [20.6, 3.48], [20.86, 3.36], [20.97, 3.1], [21, 2.6], [21, 1.4], [21, 0]],
    wheels: [{ u: 3.35, y: 1.38, arch: 1.58, lip: 0.10, flare: 0.05, deep: 1.0 }, { u: 15.6, y: 1.38, arch: 1.60, lip: 0.10, flare: 0.05, deep: 1.0 }], tread: 3.36, rim: 0.80, spokes: { steel: true, rim: M.paint("#b3b5b2", { rough: 0.5, metal: 0.3, grime: 0.5 }) }, cut: [1.4, [5.0, 7.6, 10, 12.6, 18.5], 20.4, 7, 5],
    rows: [{ y: 1.72, d: 0.05, f: [1.72, 0.25], r: [1.72, 0.05] }, { y: 1.9, d: 0, f: [1.98, 0.05], r: [1.9, 0] }, { y: 3.0, d: 0, f: [3.05, 0], r: [3.0, 0] }, { y: 3.7, d: 0, f: [3.55, 0.10], r: [3.7, 0] }, { y: 4.2, d: 0, f: [3.88, 0.42], r: [4.2, 0] }, { y: [[1, 4.32], [2, 4.5], [21, 4.5]], d: 0.015, f: [4.04, 0.95], r: [4.5, 0.01] }],
    hood: { to: 1.85, gap: 1.0, mid: [[0.9, 4.10], [1.35, 4.34], [1.85, 4.56]], shape: [[1, 0], [0.9, 0.7], [0.6, 1], [0, 1]] },
    cabin: { round: 7, frit: 0.07, across: [1, 0.985, 0.94, 0.84, 0.5, 0, -0.5, -0.84, -0.94, -0.985, -1], rail: [[1.75, 4.55, 3.34], [2.4, 6.9, 3.36], [3.0, 8.95, 3.38], [3.6, 9.12, 3.42], [20.4, 9.12, 3.42], [20.72, 9.07, 3.40], [20.9, 8.99, 3.30], [20.985, 8.88, 2.95]], rise: [[1.75, 0], [3.0, 0.36], [3.6, 0.52], [20.4, 0.52], [20.72, 0.48], [20.9, 0.42], [20.985, 0.34]], bow: [[1.75, 0.55], [3.0, 0.34], [3.6, 0], [20.985, 0]],
      wt: [[2.15, 4.9], [3.0, 7.4], [3.5, 8.05], [7.3, 8.1]], glass: [2.2, 7.3], head: 3.0, back: 20.72, long: 7, roof: 5, closed: true, fold: 0.93, wrap: true, at: [3.6, 5.0, 7.26, 7.6, 20.45, 20.86, 20.94], posts: [[4.85, 0.62], [7.2, 0.22]] },
    inside: { u0: 1.95, u1: 8.6, floor: 2.3, sill: 4.4, hw: 3.3, dash: [2.0, 4.35, 3.28], wheel: [3.45, 4.35, 1.75], flat: 0.75, seats: [[4.9, 2.9, 1.75, 1.7, 2.3, { lean: 0.12 }]] },
    doors: [[[5.0, 4.46], [5.0, 1.95]], [[7.58, 4.46], [7.58, 1.95]], [[5.0, 1.95], [7.58, 1.95]]], handles: [] };
  model("van-delivery", { w: 21, h: 9.9, d: 7.1 }, function (k) {
    k.plot = false; var t = trims(), ink = t.ink, A, PL, nose, tail, side, white = M.paint("#c4c6c3", { rough: 0.38, grime: 0.55 }), alu = M.metal("#a9adae", { rough: 0.4 }), line = M.paint("#8d908e", { rough: 0.6 }), shade = M.paint("#1b1c1c", { rough: 0.9, grime: 0 }), i;
    t.paint = white; A = body(k, VAN, t); PL = A.PL; nose = PL.nose; tail = PL.tail; side = PL.side;
    A.both(function (z) {
      // nose: a black grille between round lamps, a steel bumper
      A.patch(0, nose(1.75), 2.36, 3.38, 0.02, ink); for (i = 0; i < 5; i++) A.patch(0, nose(1.70), 2.46 + i * 0.19, 2.54 + i * 0.19, 0.06, t.plastic); A.patch(nose(1.98), nose(2.92), 2.40, 3.32, 0.02, t.plastic); A.lens(nose(2.40), 2.90, 0.27, 0.05, t.chrome, t.beam); A.patch(nose(2.80), nose(2.98), 2.52, 3.22, 0.03, t.amber); A.band(0, side(1.25), 1.60, 2.14, 0.22, t.plastic);
      // the sliding door, a rail to pull up by, panel joints, rub strips and lamps along the side
      A.seam([[5.0, 4.46], [5.0, 1.95]], 0.05, ink); [4.98, 7.58].forEach(function (u) { A.strip([u - 0.025, u + 0.025], function () { return 4.5; }, function () { return 8.75; }, 0.006, ink); }); A.strip([5.0, 7.56], function () { return 8.72; }, function () { return 8.78; }, 0.006, ink); k.tube([[7.86, 3.2, z * 3.52], [7.86, 3.25, z * 3.66], [7.86, 5.9, z * 3.64], [7.86, 5.95, z * 3.48]], 0.045, alu, { n: 5 }); k.box(7.28, 7.44, 4.9, 5.25, z > 0 ? 3.46 : -3.54, z > 0 ? 3.54 : -3.46, ink, { all: true });
      [10.2, 12.9, 18.2].forEach(function (u) { A.seam([[u, 4.5], [u, 1.9]], 0.03, line, 0.008); }); [10.2, 12.9, 15.6, 18.2].forEach(function (u) { A.strip([u - 0.015, u + 0.015], function () { return 4.5; }, function () { return 8.74; }, 0.008, line); });
      k.group(function () { [[2.95, 7.7, 13.9], [2.95, 17.3, 20.6], [4.42, 7.7, 20.6]].forEach(function (r) { var a = z > 0 ? 3.49 : -3.56, b = z > 0 ? 3.56 : -3.49; k.box(r[1], r[2], r[0], r[0] + 0.15, a, b, alu, { all: true, skip: "top" }); k.box(r[1], r[2], r[0], r[0] + 0.15, a, b, shade, { skip: "front left right bottom" }); }); k.box(3.4, 20.6, 8.98, 9.08, z > 0 ? 3.40 : -3.50, z > 0 ? 3.50 : -3.40, alu, { all: true }); [[4.6, t.amber], [12.0, t.amber], [20.2, t.ruby]].forEach(function (r) { k.box(r[0], r[0] + 0.3, 2.45, 2.58, z > 0 ? 3.49 : -3.54, z > 0 ? 3.54 : -3.49, r[1], { all: true }); }); });
      // tall mirrors on arms
      var x = 2.0, o0 = 3.42; k.tube([[x + 0.2, 7.6, z * 3.3], [x - 0.35, 7.55, z * (o0 + 0.62)], [x - 0.35, 5.3, z * (o0 + 0.62)], [x + 0.05, 5.0, z * 3.35]], 0.04, t.black, { n: 4 }); k.box(x - 0.45, x - 0.22, 5.75, 7.15, z > 0 ? o0 + 0.32 : -(o0 + 0.95), z > 0 ? o0 + 0.95 : -(o0 + 0.32), t.black, { all: true }); A.quad([x - 0.21, 5.82, o0 + 0.9], [x - 0.21, 5.82, o0 + 0.37], [x - 0.21, 7.08, o0 + 0.37], [x - 0.21, 7.08, o0 + 0.9], pane(true));
      // tail lamps, and the row of small ones up top
      A.patch(tail(3.34), tail(2.98), 2.55, 3.55, 0.03, t.ruby); A.patch(tail(3.30), tail(3.02), 3.12, 3.48, 0.05, t.red); A.patch(tail(3.30), tail(3.02), 2.62, 2.80, 0.05, M.paint("#b9bab4", { rough: 0.2, grime: 0 }));
    });
    [-2.4, -0.55, 0, 0.55, 2.4].forEach(function (o) { var a = A.over(3.0, o / 3.4, 0).p; k.box(a[0] - 0.05, a[0] + 0.16, a[1] - 0.05, a[1] + 0.09, o - 0.13, o + 0.13, M.light("#ff9a2e", 0.8), { all: true }); k.box(20.97, 21.05, 8.75, 8.87, o - 0.13, o + 0.13, M.light("#ff2414", 0.6), { all: true }); }); A.sheet(VAN.cabin.across.map(function (v) { var e = A.over(20.985, v).p; return [[20.985, 4.4, e[2]], e]; }), white);
    [[-1.5, 0.35], [1.4, 0.5]].forEach(function (w) { k.rod(A.over(1.85, w[0] / 3.4, 0.05).p, A.over(2.35, (w[0] + w[1] * 2.4) / 3.4, 0.05).p, 0.028, t.black, { n: 3 }); }); A.topOver([1.75, 2.4, 3.0], [0.012, -0.012], t.black, 0.006);
    // the wall behind the driver, with a door in it
    k.face([8.2, 2.3, 3.3], [8.2, 2.3, -3.3], [8.2, 9.0, -3.3], [8.2, 9.0, 3.3], M.paint("#5b5e5d", { rough: 0.8 })); k.box(8.12, 8.19, 2.35, 8.3, -1.2, 1.2, M.paint("#3f4243", { rough: 0.6 }), { all: true }); k.box(3.0, 4.0, 2.3, 3.6, -2.9, -1.3, t.plastic, { all: true });
    // the back: a roll-up door in a frame, a step bumper, plate, handle
    k.at({ at: [21.0, 0, 0], turn: 90 }, function () {
      k.box(-2.86, 2.86, 2.1, 8.6, -0.10, 0.03, alu); k.box(-2.68, 2.68, 2.2, 8.42, 0.02, 0.05, M.metal("#c2c5c3", { rib: 0.95, across: true, rough: 0.45 })); for (i = 1; i < 7; i++) k.box(-2.68, 2.68, 2.2 + i * 0.89 - 0.02, 2.2 + i * 0.89 + 0.02, 0.05, 0.062, line); k.box(-0.35, 0.35, 2.55, 2.72, 0.05, 0.13, ink); k.rod([-2.3, 2.9, 0.12], [-2.3, 3.4, 0.12], 0.03, t.black, { n: 4 });
      k.box(-3.3, 3.3, 1.42, 1.72, -0.2, 0.75, t.plastic, { all: true }); k.box(-3.3, 3.3, 1.72, 1.75, -0.2, 0.75, M.metal("#7e8183", { rib: 0.12, rough: 0.5 }), { all: true }); [-2.2, 2.2].forEach(function (x) { k.box(x - 0.1, x + 0.1, 0.95, 1.42, 0.1, 0.5, t.plastic, { all: true }); });
    });
    plate(k, -0.175, 1.88, -1, "78 412 C"); k.at({ at: [0, 0, 1.95] }, function () { plate(k, 21.77, 1.40, 1, "30 786 D"); }); k.box(12.4, 13.6, 9.62, 9.86, -0.6, 0.6, M.paint("#9a9d9b", { rough: 0.6 }), { all: true });
  });

  // ---------- a low-floor city bus, lit inside, with people going home
  var LEGS = M.paint("#17191d", { rough: 0.95, grime: 0 }), SHOE = M.paint("#0f0e0d", { rough: 0.8, grime: 0 });
  var EYE = M.paint("#49342b", { rough: 0.7, grime: 0 }), LIP = M.paint("#6b3b30", { rough: 0.7, grime: 0 }),
    HEAD = [[-0.36, 0.17, 0.02, 0.05], [-0.27, 0.262, 0.09, 0.155], [-0.08, 0.282, 0.18, 0.212], [0.10, 0.268, 0.225, 0.228], [0.27, 0.205, 0.19, 0.19]];      // [y, how far forward, how far back, half as wide], from the chin up
  function rider(k, u, y, o, coat, hair, skin, turn, up, long) {      // y: how high the middle of the head is; up: standing, one hand on the rail; long: long hair
    function ring(r) { return [[-1, 0], [-0.84, 0.60], [-0.05, 1], [0.72, 0.72], [1, 0], [0.72, -0.72], [-0.05, -1], [-0.84, -0.60]].map(function (p) { return [p[0] * (p[0] < 0 ? r[1] : r[2]), r[0], p[1] * r[3]]; }); }
    function face(h, z, d) { var i = 0; while (i < 3 && HEAD[i + 1][0] < h) i++; var a = HEAD[i], b = HEAD[i + 1], t = (h - a[0]) / (b[0] - a[0]); return [-lerp(a[1], b[1], t) * (1 - 0.16 * Math.min(1, Math.abs(z) / (0.6 * lerp(a[3], b[3], t)))) - d, h, z]; }
    function mark(y0, y1, z0, z1, m) { k.face(face(y0, z0, 0.007), face(y0, z1, 0.007), face(y1, z1, 0.007), face(y1, z0, 0.007), m); }
    k.at({ at: [u, y, o], turn: turn || 0 }, function () {
      k.loft([[-2.6, 0.36, 0.50], [-1.35, 0.33, 0.52], [-0.97, 0.31, 0.59], [-0.79, 0.26, 0.52], [-0.66, 0.18, 0.27], [-0.52, 0.165, 0.175]].map(function (r) { return [[-1, 0.5], [0, 1], [1, 0.5], [1, -0.5], [0, -1], [-1, -0.5]].map(function (p) { return [p[0] * r[1], r[0], p[1] * r[2]]; }); }), coat, {});
      [1, -1].forEach(function (z) { var lift = up && z > 0, e = lift ? [-0.28, -0.35, z * 0.86] : [-0.10, -1.78, z * 0.65], h = lift ? [-0.30, 0.55, z * 0.70] : [-0.72, -1.95, z * 0.30]; k.rod([0, -0.88, z * 0.47], e, 0.17, coat, { n: 5, r2: 0.14 }); k.rod(e, h, 0.13, coat, { n: 5, r2: 0.10 }); if (lift) k.ball(h, 0.10, skin, { n: 5 }); if (up) { var f = 1.38 - y; k.rod([0.02, -2.5, z * 0.22], [0.06, f + 0.1, z * 0.26], 0.25, LEGS, { n: 5, r2: 0.17, caps: false }); k.box(-0.42, 0.22, f, f + 0.24, z * 0.26 - 0.14, z * 0.26 + 0.14, SHOE); } });
      k.rod([0.05, -0.68, 0], [0.01, -0.16, 0], 0.122, skin, { n: 6, caps: false }); k.loft(HEAD.map(ring), skin, {});
      k.loft([[long ? -0.66 : -0.21, 0.02, long ? 0.21 : 0.175, long ? 0.20 : 0.17], [0.02, 0.05, 0.265, long ? 0.262 : 0.238], [0.19, 0.215, 0.268, 0.246], [0.335, 0.19, 0.20, 0.175], [0.395, 0.03, 0.06, 0.04]].map(ring), hair, {});
      mark(0.034, 0.064, 0.044, 0.112, EYE); mark(0.034, 0.064, -0.112, -0.044, EYE); mark(-0.196, -0.176, -0.058, 0.058, LIP); var a = face(0.04, 0, 0.004), b = face(-0.10, 0, 0.055), c = face(-0.125, 0.045, 0.002), d = face(-0.125, -0.045, 0.002); k.face(a, b, c, c, skin); k.face(a, d, b, b, skin); k.face(d, c, b, b, skin);
    });
  }
  var BUS = { len: 35, shade: 0.76, low: 1.1, belly: 0.9, plan: [[0, 0], [0.03, 1.4], [0.12, 2.4], [0.3, 3.1], [0.6, 3.6], [1.05, 3.95], [1.7, 4.14], [2.6, 4.2], [6, 4.22], [12, 4.22], [20, 4.22], [28, 4.22], [33.6, 4.2], [34.4, 4.1], [34.8, 3.85], [34.95, 3.4], [35, 2.4], [35, 0]],
    wheels: [{ u: 8.3, y: 1.58, arch: 1.84, lip: 0.09, flare: 0.02, deep: 1.1 }, { u: 26.3, y: 1.58, arch: 1.84, lip: 0.09, flare: 0.02, deep: 1.1 }], tread: 4.08, rim: 0.94, spokes: { steel: true, n: 18, rim: M.paint("#a8abaa", { rough: 0.4, metal: 0.5, grime: 0.4 }) }, cut: [1.5, [1.9, 3.6, 5.3, 12, 17.1, 18.85, 20.6, 23.4, 29.6], 33.7, 8, 6],
    gone: function (z, u) { return z < 0 && (u > 1.9 && u < 5.3 || u > 17.1 && u < 20.6); }, lining: M.paint("#878b8c", { rough: 0.7, grime: 0 }),
    rows: [{ y: 1.02, d: 0.1, f: [1.02, 0.25], r: [1.02, 0.1] }, { y: 1.16, d: 0, f: [1.2, 0.06], r: [1.16, 0] }, { y: 2.15, d: 0, f: [2.2, 0], r: [2.15, 0], crease: 1, m: 1 }, { y: 3.58, d: 0, f: [3.4, 0.05], r: [3.58, 0], crease: 1 }, { y: 4.12, d: 0.02, f: [3.9, 0.16], r: [4.12, 0.02] }],
    hood: { to: 1.0, gap: 0.9, mid: [[0.1, 3.96], [0.6, 4.02], [1.0, 4.08]], shape: [[1, 0], [0.8, 0.8], [0, 1]] },
    cabin: { round: 5, frit: 0.04, across: [1, 0.985, 0.94, 0.84, 0.5, 0, -0.5, -0.84, -0.94, -0.985, -1], rail: [[0.75, 3.98, 3.74], [1.15, 6.6, 3.82], [1.55, 9.0, 3.86], [2.2, 9.3, 3.9], [33.7, 9.3, 3.9], [34.4, 9.23, 3.86], [34.78, 9.08, 3.64], [34.93, 8.90, 3.30]], rise: [[0.75, 0], [1.55, 0.30], [2.2, 0.55], [33.7, 0.55], [34.4, 0.50], [34.78, 0.40], [34.93, 0.30]], bow: [[0.75, 0.6], [1.55, 0.38], [2.2, 0], [34.93, 0]],
      wt: [[1.5, 8.3], [31.5, 8.3]], glass: [1.5, 31.5], head: 1.55, back: 34.4, long: 1, roof: 7, closed: true, open: true, wrap: true, at: [1.53, 2.2, 5.4, 9.3, 13.2, 17.0, 20.7, 24.3, 27.9, 31.47, 33.7, 34.65, 34.82], posts: [[1.8, 0.24], [5.4, 0.3], [9.3, 0.24], [13.2, 0.24], [17.0, 0.3], [20.7, 0.3], [24.3, 0.24], [27.9, 0.24], [31.35, 0.24]] },
    doors: [], handles: [] };
  model("bus-city", { w: 35, h: 10.5, d: 8.5 }, function (k) {
    k.plot = [-20, 55, -20, 24]; var t = trims(), ink = t.ink, A, PL, nose, tail, side, i, up = [0, 1, 0]; t.paint = M.paint("#c9cbc8", { rough: 0.3, grime: 0.4 }); BUS.bands = [0, M.paint("#566b7d", { rough: 0.3, grime: 0.4 })]; BUS.wheels.forEach(function (w) { w.trim = t.plastic; });
    A = body(k, BUS, t); PL = A.PL; nose = PL.nose; tail = PL.tail; side = PL.side;
    var wall = M.paint("#7d8283", { rough: 0.6, grime: 0.1 }), floor = M.paint("#2b2d30", { rough: 0.7, grime: 0.3 }), seatM = M.paint("#1c2836", { rough: 0.8, grime: 0.1 }), shell = M.paint("#4d5358", { rough: 0.5, grime: 0.1 }), pipe = M.bronze("#7b8082", { rough: 0.42 }), yellow = M.paint("#c79a1f", { rough: 0.4, grime: 0.1 }), tube = M.light("#fff4e0", 0.95);
    // inside: a low floor, a raised one over the back axle, walls, a ceiling with two lines of light
    [[1.3, 6.3, 4.0], [6.3, 10.3, 3.0], [10.3, 22.6, 4.0]].forEach(function (r) { k.face([r[0], 1.36, r[2]], [r[1], 1.36, r[2]], [r[1], 1.36, -r[2]], [r[0], 1.36, -r[2]], floor, { cell: 6 }); }); [[22.6, 24.35, 4.0], [24.35, 28.25, 3.0], [28.25, 34.2, 4.0]].forEach(function (r) { k.face([r[0], 2.5, r[2]], [r[1], 2.5, r[2]], [r[1], 2.5, -r[2]], [r[0], 2.5, -r[2]], floor, { cell: 6 }); }); k.face([22.6, 1.36, 4.0], [22.6, 1.36, -4.0], [22.6, 2.5, -4.0], [22.6, 2.5, 4.0], yellow);
    k.face([1.7, 8.62, -3.0], [34.2, 8.62, -3.0], [34.2, 8.62, 3.0], [1.7, 8.62, 3.0], wall, { cell: 5 }); k.face([34.1, 2.5, 3.95], [34.1, 2.5, -3.95], [34.1, 8.7, -3.72], [34.1, 8.7, 3.72], wall, { cell: 5 }); [2.9, 8.3, 13.7, 19.1, 24.5, 29.9].forEach(function (u) { [2.7, -2.7].forEach(function (o) { k.light(u, 8.36, o, "#fff0d8", 0.165, { r: 0.4 }); }); });      // under the two strips, clear of the heads of those who stand
    A.both(function (z) {
      function inner(a, b, y0, y1, m) { if (z > 0) k.face([b, y0, 4.04], [a, y0, 4.04], [a, y1, 4.02], [b, y1, 4.02], m, { cell: 5 }); else k.face([a, y0, -4.04], [b, y0, -4.04], [b, y1, -4.02], [a, y1, -4.02], m, { cell: 5 }); }
      (z > 0 ? [[1.5, 6.3], [10.3, 24.35], [28.25, 34.2]] : [[5.3, 6.3], [10.3, 17.1], [20.6, 24.35], [28.25, 34.2]]).forEach(function (r) { inner(r[0], r[1], 1.36, 4.12, wall); }); inner(6.3, 10.3, 3.5, 4.12, wall); inner(24.35, 28.25, 3.5, 4.12, wall); if (z > 0) k.face([34.2, 8.34, 3.92], [1.7, 8.34, 3.92], [1.7, 8.62, 3.0], [34.2, 8.62, 3.0], wall, { cell: 6 }); else k.face([1.7, 8.34, -3.92], [34.2, 8.34, -3.92], [34.2, 8.62, -3.0], [1.7, 8.62, -3.0], wall, { cell: 6 });
      for (i = 0; i < 6; i++) { var a = 2.6 + i * 5.2; k.face([a, 8.60, z * 2.3 - 0.22], [a + 4.6, 8.60, z * 2.3 - 0.22], [a + 4.6, 8.60, z * 2.3 + 0.22], [a, 8.60, z * 2.3 + 0.22], tube, { cell: 9 }); }
      k.group(function () {
        [[6.3, 10.3, 1.36], [24.35, 28.25, 2.5]].forEach(function (r) { k.box(r[0], r[1], r[2], 3.5, z > 0 ? 2.4 : -3.0, z > 0 ? 3.0 : -2.4, shell); k.face([r[0], 3.5, z * 3.5 + 0.55], [r[1], 3.5, z * 3.5 + 0.55], [r[1], 3.5, z * 3.5 - 0.55], [r[0], 3.5, z * 3.5 - 0.55], shell); }); (z > 0 ? [11.6, 14.2, 16.8, 19.4, 23.4, 26.0, 28.6, 31.2] : [11.6, 14.2, 23.4, 26.0, 28.6, 31.2]).forEach(function (u) { var f = u > 22 ? 1.14 : 0; k.at({ at: [u, 1.36 + f, z * 2.85] }, function () { k.loft([[0.95, 0, 1.18], [2.1, 0.16, 1.18], [3.2, 0.34, 1.05]].map(function (r) { return [[r[1] - 0.09, r[0], r[2]], [r[1] + 0.09, r[0], r[2]], [r[1] + 0.09, r[0], -r[2]], [r[1] - 0.09, r[0], -r[2]]]; }), seatM, { caps: true }); k.box(-1.35, 0.05, 0.98, 1.22, -1.18, 1.18, seatM, { all: true }); k.rod([0.35, 3.15, -z * 1.05], [0.35, 7.27 - f, -z * 1.05], 0.055, pipe, { n: 4, caps: false }); }); });
        k.rod([5.6, 7.55, z * 1.7], [33.6, 7.55, z * 1.7], 0.055, pipe, { n: 4, caps: false }); if (z < 0) [5.5, 16.9, 20.8].forEach(function (u) { k.rod([u, 1.36, -3.3], [u, 8.6, -3.3], 0.065, yellow, { n: 5, caps: false }); });
      });
      if (z < 0) [[1.9, 5.3], [17.1, 20.6]].forEach(function (d) { var m = (d[0] + d[1]) / 2, f = t.black; [[d[0], d[0] + 0.16], [m - 0.13, m + 0.13], [d[1] - 0.16, d[1]]].forEach(function (r) { k.box(r[0], r[1], 1.06, 8.30, -4.24, -4.08, f, { all: true }); }); k.box(d[0], d[1], 1.04, 1.42, -4.23, -4.08, f, { all: true }); [[d[0] + 0.16, m - 0.13], [m + 0.13, d[1] - 0.16]].forEach(function (r) { A.quad([r[0], 1.42, 4.14], [r[1], 1.42, 4.14], [r[1], 4.12, 4.14], [r[0], 4.12, 4.14], t.clear, { blend: true }); k.rod([(r[0] + r[1]) / 2 + 0.45, 2.7, -4.0], [(r[0] + r[1]) / 2 + 0.45, 5.6, -4.0], 0.05, yellow, { n: 4, caps: false }); }); k.light(m, 8.0, -4.6, "#fff0d8", 0.12, { down: true }); });
      if (z > 0) { var D = [0.84, 0.5, 0, -0.5, -0.84].map(function (v) { var e = A.over(0.80, v, -0.05).p; return [[e[0], e[1] + 0.04, e[2]], [1.75, 4.30, v * 4.3], [1.80, 3.6, v * 4.3]]; }); A.sheet(D, M.paint("#141517", { rough: 0.8, grime: 0 })); }
      // nose: twin lamps each side, a black bumper, wide-armed mirrors
      A.patch(nose(2.35), nose(3.72), 2.26, 2.86, 0.02, ink); [2.68, 3.22].forEach(function (o) { A.lens(nose(o), 2.56, 0.20, 0.05, t.chrome, t.beam); }); A.patch(nose(3.50), nose(3.68), 2.36, 2.76, 0.035, t.amber); A.band(0, side(1.35), 1.0, 1.80, 0.2, t.plastic); A.patch(0, nose(1.9), 2.30, 2.72, 0.016, ink); A.patch(0, nose(1.86), 2.40, 2.46, 0.03, t.plastic); A.patch(0, nose(1.86), 2.56, 2.62, 0.03, t.plastic);
      k.group(function () { k.tube([[1.72, 9.02, z * 3.66], [1.05, 8.98, z * 3.98], [-0.25, 8.68, z * 4.55], [-0.55, 8.3, z * 4.62], [-0.55, 7.5, z * 4.62]], 0.055, t.black, { n: 4 }); k.loft([[6.05, 0.7], [6.2, 1], [7.4, 1], [7.55, 0.7]].map(function (r) { return [[-0.18, -0.36], [-0.18, 0.36], [0.12, 0.42], [0.12, -0.42]].map(function (p) { return [-0.5 + p[0] * r[1], r[0], z * 4.62 + p[1] * r[1]]; }); }), t.black, { caps: true }); });
      // along the side: lamps, a fuel door, panel joints, the engine's louvers
      [[5.7, t.amber], [15.6, t.amber], [33.4, t.ruby]].forEach(function (r) { k.box(r[0], r[0] + 0.36, 1.66, 1.80, z > 0 ? 4.21 : -4.26, z > 0 ? 4.26 : -4.21, r[1], { all: true }); }); [11.2, 14.4, 23.3, 29.3].forEach(function (u) { A.seam([[u, 2.12], [u, 1.12]], 0.025, ink); }); A.patch(side(30.0), side(33.0), 2.30, 3.44, 0.012, ink); for (i = 0; i < 6; i++) A.patch(side(30.0), side(33.0), 2.36 + i * 0.185, 2.45 + i * 0.185, 0.035, t.plastic); A.strip([1.9, 31.3], function () { return 7.12; }, function () { return 7.20; }, 0.010, t.black);
      // tail lamps in a stack, reflectors
      [[3.0, t.red], [3.55, t.ruby], [4.5, t.amber]].forEach(function (r) { var y = r[0]; k.at({ at: [35.0 - (y > 4.2 ? 0.02 : 0), y, z * 3.35], turn: 90 }, function () { k.at({ lean: 90 }, function () { k.lathe([[0.25, 0], [0.24, 0.05], [0.20, 0.07]], 0, 0, t.black, { n: 8 }); k.lathe([[0.20, 0.06], [0, 0.085]], 0, 0, r[1], { n: 8 }); }); }); });
    });
    // the driver in a corner behind a low partition, a fare box, and passengers
    k.group(function () {
      seat(k, 4.0, 2.4, 2.35, 1.8, 2.3, shell, { lean: 0.15, foot: 1.06 }); k.box(4.95, 5.05, 1.36, 6.6, 0.75, 4.0, shell, { all: true }); k.box(1.35, 2.3, 1.36, 4.25, 0.4, 3.9, shell, { all: true }); k.box(2.0, 2.6, 1.36, 4.1, -1.25, -0.65, shell, { all: true }); var p = [], c = [2.75, 4.5, 2.35]; for (i = 0; i <= 8; i++) { var g = i / 8 * 6.2832; p.push([c[0] + Math.cos(g) * 0.55, c[1] + Math.cos(g) * 0.45, c[2] + Math.sin(g) * 0.72]); } k.tube(p, 0.05, ink, { n: 3, caps: false });
      var C = ["#1b2530", "#351d1b", "#222b20", "#2c2a27", "#1a1a1d", "#212b28", "#27232e", "#1f3040"].map(function (c) { return M.paint(c, { rough: 0.95, grime: 0 }); }), H = ["#17110f", "#2a1b12", "#35261a", "#111011", "#4f4a44"].map(function (c) { return M.paint(c, { rough: 0.8, grime: 0 }); }), F = ["#9a7159", "#734c36", "#a67f68", "#4d3223"].map(function (c) { return M.paint(c, { rough: 0.7, grime: 0 }); });
      [[3.7, 5.55, 2.35, 0, 3, 0, 0], [11.35, 5.05, 3.2, 1, 1, 0, 0], [11.35, 5.15, 2.1, 5, 2, 2, 20], [16.55, 5.1, 3.25, 2, 0, 1, -15], [23.1, 6.2, 3.1, 4, 4, 2, 0], [28.3, 6.15, 3.2, 7, 1, 3, 10], [25.7, 6.2, -3.1, 6, 0, 0, 0], [13.9, 5.05, -3.1, 3, 3, 3, 0], [18.3, 6.95, 0.4, 0, 0, 1, 90], [15.6, 7.05, -0.9, 6, 2, 2, 60]].forEach(function (r, i) { rider(k, r[0], r[1], r[2], C[r[3]], H[r[4]], F[r[5]], r[6], r[1] > 6.5, i === 2 || i === 4 || i === 6 || i === 9); });
    });
    // the route, in amber lamps on black, over the windshield and by the door
    function route(w, h) { return function (c, W, H) { c.fillStyle = "#050504"; c.fillRect(0, 0, W, H); c.fillStyle = "#ffae35"; c.font = "700 " + H * 0.80 + "px 'Roboto Condensed','Arial Narrow',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("DOWNTOWN", W / 2, H * 0.54, W * 0.94); c.fillStyle = "rgba(0,0,0,.55)"; var g = Math.max(3, Math.round(H / 14)); for (var x = 0; x < W; x += g) c.fillRect(x, 0, 1, H); for (var y = 0; y < H; y += g) c.fillRect(0, y, W, 1); }; }
    k.box(0.98, 1.34, 8.22, 9.12, -3.05, 3.05, ink, { all: true }); k.at({ at: [0.965, 8.32, 0], turn: -90 }, function () { k.sign({ u: -2.7, y: 0, w: 5.4, h: 0.72, o: 0, thick: 0.02, res: 60, power: 2.0, back: "#050504", color: "#ffae35", halo: 0, draw: route() }); }); k.halo(0.5, 8.7, 0, 2.6, "#ffa030", 0.07); k.at({ at: [7.35, 7.62, -4.07], turn: 180 }, function () { k.sign({ u: -1.4, y: 0, w: 2.8, h: 0.5, o: 0, thick: 0.02, res: 50, power: 1.6, back: "#050504", color: "#ffae35", halo: 0, draw: route() }); k.box(-1.45, 1.45, -0.05, 0.56, -0.12, -0.02, ink, { all: true }); });
    // roof: the air conditioner, hatches, marker lamps front and back
    k.loft([[22.0, 2.3, 0.30], [22.5, 2.7, 0.66], [23.3, 2.85, 0.90], [30.2, 2.85, 0.90], [31.0, 2.7, 0.70], [31.5, 2.3, 0.30]].map(function (r) { return [[1, 0], [0.97, 0.55], [0.82, 0.88], [0.4, 1], [-0.4, 1], [-0.82, 0.88], [-0.97, 0.55], [-1, 0]].map(function (q) { return [r[0], 9.5 + q[1] * r[2], q[0] * r[1]]; }); }), t.paint, { closed: false }); [0, 1, 2].forEach(function (e) { k.box(23.9 + e * 2.15, 25.5 + e * 2.15, 10.34, 10.44, -1.5, 1.5, t.plastic, { all: true }); }); [8.2, 17.6].forEach(function (u) { k.box(u, u + 2.2, 9.78, 9.98, -1.1, 1.1, t.paint, { all: true }); }); [-2.6, -0.5, 0, 0.5, 2.6].forEach(function (o) { var a = A.over(1.62, o / 3.86, 0).p; k.box(a[0] - 0.02, a[0] + 0.2, a[1] - 0.10, a[1] + 0.07, o - 0.14, o + 0.14, M.light("#ff9a2e", 0.7), { all: true }); k.box(34.92, 35.01, 8.74, 8.86, o - 0.14, o + 0.14, M.light("#ff2414", 0.6), { all: true }); });
    // windshield: the bar down the middle, two wipers; in front, a rack for bicycles folded up against the nose
    A.topOver([0.76, 1.15, 1.5], [0.014, -0.014], t.black, 0.006); [[-1.9, 1.5], [0.5, 1.6]].forEach(function (w) { k.rod(A.over(0.8, w[0] / 3.7, 0.06).p, A.over(1.06, (w[0] + w[1]) / 3.7, 0.06).p, 0.035, t.black, { n: 3 }); });
    k.group(function () { [[1.62, 3.75, 2.75, -0.42], [1.9, 3.45, 2.45, -0.62]].forEach(function (r) { k.tube([[0.16, r[0], -r[2]], [r[3], r[0] + 0.3, -r[2]], [r[3] - 0.06, r[1], -r[2] + 0.12], [r[3] - 0.06, r[1] + 0.12, 0], [r[3] - 0.06, r[1], r[2] - 0.12], [r[3], r[0] + 0.3, r[2]], [0.16, r[0], r[2]]], 0.05, t.black, { n: 4 }); }); [-1.3, 1.3].forEach(function (o) { k.rod([-0.10, 1.70, o], [-0.50, 3.80, o], 0.04, t.black, { n: 4 }); }); });
    // the back: engine doors, a wall with a tinted window in a rubber frame
    k.at({ at: [35.0, 0, 0], turn: 90 }, function () { k.box(-2.7, 2.7, 1.5, 3.95, 0, 0.03, t.plastic); for (i = 0; i < 7; i++) k.box(-2.5, 2.5, 1.68 + i * 0.3, 1.80 + i * 0.3, 0.03, 0.07, ink); k.box(-3.6, 3.6, 0.95, 1.45, 0, 0.28, t.plastic, { all: true }); });
    A.sheet(BUS.cabin.across.map(function (v) { var e = A.over(34.93, v).p; return [[34.975, 4.0, e[2] * 1.045], e]; }), t.paint); k.extrude(soft(2.80, 5.50, 8.34, 0.42), "u", 34.90, 35.0, t.black, { caps: "front" }); k.extrude(soft(2.68, 5.62, 8.22, 0.32), "u", 34.95, 35.015, pane(true), { caps: "front" });
    plate(k, 35.32, 1.2, 1, "T 0318"); plate(k, -0.165, 1.42, -1, "T 0318");
  });

  // ---------- the furniture of a downtown street ----------
  function steelM() { return M.metal("#8f9496", { rough: 0.45 }); }
  function blackM(r) { return M.paint("#141517", { rough: r || 0.42, grime: 0.3 }); }

  // One bicycle standing on y = 0 along u, its front wheel at the left. The spokes and rim are painted on a clear disc.
  function bike(k, q) {
    var fr = M.paint(q.c, { rough: 0.3, grime: 0.3 }), blk = M.paint("#121314", { rough: 0.7, grime: 0.2 }), alu = M.paint("#a5a9ab", { rough: 0.3, metal: 0.8, grime: 0.2 }), tire = M.paint(q.tire || "#151515", { rough: 0.95, grime: 0.3 }), R = 1.11, t = q.fat || 0.062, rear = [1.66, R, 0], fore = [-1.72, R, 0], bb = [0.26, 0.93, 0], st = q.step ? [0.76, 2.28, 0] : [0.78, 2.50, 0], h1 = [-1.10, 2.72, 0], h2 = [-1.25, 2.26, 0], i;
    var rimM = M.paint("#9da1a3", { rough: 0.35, metal: 0.7, grime: 0.2 }); rimM.two = true; tire.two = true; blk.two = true;
    [rear, fore].forEach(function (c) {
      k.at({ at: c, lean: 90 }, function () { k.lathe([[R - t * 2.1, -t], [R, 0], [R - t * 2.1, t]], 0, 0, tire, { n: 17 }); k.lathe([[R - t * 1.7, 0], [R - t * 1.7 - 0.055, 0.004]], 0, 0, rimM, { n: 17 }); });
      for (i = 0; i < 16; i++) { var g = i / 16 * 6.2832, e = g + (i % 2 ? 0.95 : -0.95), a = [Math.cos(e) * 0.07, Math.sin(e) * 0.07], b = [Math.cos(g) * (R - t * 1.8), Math.sin(g) * (R - t * 1.8)], n = unit([a[1] - b[1], b[0] - a[0], 0]), z = i % 4 < 2 ? 0.05 : -0.05; n = [n[0] * 0.007, n[1] * 0.007]; k.face([c[0] + a[0] - n[0], c[1] + a[1] - n[1], z], [c[0] + a[0] + n[0], c[1] + a[1] + n[1], z], [c[0] + b[0] + n[0], c[1] + b[1] + n[1], 0], [c[0] + b[0] - n[0], c[1] + b[1] - n[1], 0], rimM); }
      k.rod([c[0], c[1], -0.19], [c[0], c[1], 0.19], 0.055, alu, { n: 3 });
      if (q.fender) { var F = []; for (i = 0; i <= 7; i++) { var f = (c === rear ? -0.35 : 0.45) + i / 7 * 2.5; F.push([[c[0] + Math.cos(f) * (R + 0.07), c[1] + Math.sin(f) * (R + 0.07), -0.08], [c[0] + Math.cos(f) * (R + 0.12), c[1] + Math.sin(f) * (R + 0.12), 0], [c[0] + Math.cos(f) * (R + 0.07), c[1] + Math.sin(f) * (R + 0.07), 0.08]]); } k.loft(F, fr, { closed: false }); }
    });
    function rod(a, b, r, m) { k.rod(a, b, r, m || fr, { n: r < 0.05 ? 3 : 4, caps: false }); }
    rod(bb, st, 0.062); rod(h2, h1, 0.075); rod(bb, h2, 0.068); if (q.step) { rod([0.42, 1.42, 0], [-1.2, 2.44, 0], 0.06); } else rod(st, [h1[0] - 0.03, h1[1] - 0.10, 0], 0.056); [1, -1].forEach(function (z) { rod([bb[0], bb[1], z * 0.09], [rear[0], rear[1], z * 0.17], 0.036); rod([st[0], st[1] - 0.10, z * 0.07], [rear[0], rear[1], z * 0.17], 0.032); k.tube([[h2[0], h2[1], z * 0.11], [-1.44, 1.62, z * 0.16], [fore[0], fore[1], z * 0.17]], 0.042, q.fork || fr, { n: 3, caps: false }); });
    // saddle, bars, cranks, chain
    rod(st, [0.93, q.step ? 2.98 : 2.92, 0], 0.045, alu); k.loft([[0.46, 0.05, 0.06], [0.78, 0.11, 0.09], [1.14, 0.30, 0.11], [1.30, 0.20, 0.06]].map(function (r) { return [[r[0], 0, -r[1]], [r[0], r[2], -r[1] * 0.5], [r[0], r[2], r[1] * 0.5], [r[0], 0, r[1]]].map(function (p) { return [p[0], p[1] + (q.step ? 3.0 : 2.94), p[2]]; }); }), M.paint(q.saddle || "#17181a", { rough: 0.6, grime: 0.2 }), { caps: true });
    rod(h1, [-1.05, 2.90, 0], 0.05, alu); if (q.bar === "drop") [1, -1].forEach(function (z) { k.tube([[-1.05, 2.90, 0], [-1.06, 2.91, z * 0.62], [-1.36, 2.87, z * 0.68], [-1.45, 2.62, z * 0.68], [-1.28, 2.42, z * 0.69], [-1.05, 2.40, z * 0.70]], 0.045, blk, { n: 4 }); k.rod([-1.38, 2.88, z * 0.68], [-1.46, 3.02, z * 0.66], 0.045, blk, { n: 4 }); });
    else { var sw = q.bar === "swept" ? 0.55 : 0.12, up = q.bar === "swept" ? 0.28 : 0.05; k.tube([[-1.05 + sw, 2.90 + up, 1.02], [-1.05 + sw * 0.4, 2.90 + up, 0.6], [-1.05, 2.90, 0], [-1.05 + sw * 0.4, 2.90 + up, -0.6], [-1.05 + sw, 2.90 + up, -1.02]], 0.04, alu, { n: 3 }); [1, -1].forEach(function (z) { k.rod([-1.05 + sw * 0.72, 2.90 + up, z * 0.72], [-1.05 + sw, 2.90 + up, z * 1.04], 0.062, M.paint(q.saddle || "#17181a", { rough: 0.7 }), { n: 4 }); }); }
    k.at({ at: bb, lean: 90 }, function () { k.lathe([[0.31, 0.15], [0.10, 0.165]], 0, 0, alu, { n: 9 }); }); k.rod([bb[0], bb[1], 0.2], [bb[0] + 0.32, bb[1] - 0.45, 0.24], 0.035, alu, { n: 3 }); k.rod([bb[0], bb[1], -0.2], [bb[0] - 0.32, bb[1] + 0.45, -0.24], 0.035, alu, { n: 3 }); [1, -1].forEach(function (z) { k.rod([bb[0] + z * 0.32, bb[1] - z * 0.45, z * 0.24], [bb[0] + z * 0.32, bb[1] - z * 0.45, z * 0.54], 0.075, blk, { n: 4, caps: false }); }); [[0.30, 0.09], [-0.28, -0.08]].forEach(function (c) { k.face([bb[0], bb[1] + c[0] - 0.02, 0.145], [rear[0], rear[1] + c[1] - 0.02, 0.145], [rear[0], rear[1] + c[1] + 0.02, 0.145], [bb[0], bb[1] + c[0] + 0.02, 0.145], blk); });
    if (q.basket) { k.loft([[2.62, 0.34, 0.42], [3.28, 0.44, 0.56]].map(function (r) { return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(function (p) { return [-1.62 + p[0] * r[1], r[0], p[1] * r[2]]; }); }), M.boards("#6a5134", { h: 0.09 }), {}); k.face([-2.02, 3.16, 0.52], [-1.22, 3.16, 0.52], [-1.22, 3.16, -0.52], [-2.02, 3.16, -0.52], M.paint("#0d0b09", { rough: 0.9 })); }
    if (q.rack) { [0.14, -0.14].forEach(function (z) { rod([0.95, 2.36, z], [2.25, 2.36, z], 0.028, blk); rod([1.68, 1.16, z * 1.3], [1.95, 2.36, z], 0.022, blk); }); k.box(2.24, 2.28, 2.20, 2.38, -0.14, 0.14, M.paint("#5c0d09", { rough: 0.2, grime: 0 }), { all: true }); }
  }
  model("bike-rack", { w: 11.5, h: 3.4, d: 0 }, function (k) {
    k.plot = [-2, 13.5, -3, 3]; var iron = blackM(0.4), at = [2.55, 6.0, 9.35], turn = -27;
    k.group(function () {
      at.forEach(function (u) { k.at({ at: [u, 0, 0], turn: turn }, function () { var p = [[-1.15, 0, 0], [-1.15, 1.95, 0]]; for (var i = 1; i < 5; i++) p.push([-Math.cos(i / 5 * 3.1416) * 1.15, 1.95 + Math.sin(i / 5 * 3.1416) * 1.08, 0]); p.push([1.15, 1.95, 0], [1.15, 0, 0]); k.tube(p, 0.085, iron, { n: 4, caps: false }); [-1.15, 1.15].forEach(function (x) { k.lathe([[0.25, 0.005], [0.08, 0.06]], x, 0, iron, { n: 6 }); }); }); });
      [[0, 0.36, 0.1, -7, 0, { c: "#28465f", bar: "drop", fork: M.paint("#1b1c1e", { rough: 0.3 }) }], [0, -0.40, 0.25, 6, 180, { c: "#6d2a22", rack: true, tire: "#1a1815" }], [1, 0.37, -0.1, -6.5, 0, { c: "#6f8a80", step: true, bar: "swept", basket: true, fender: true, saddle: "#5a3a22" }], [2, 0.38, 0.15, -7.5, 0, { c: "#1d1e21", fat: 0.085, rack: true }]].forEach(function (b) {
        k.at({ at: [at[b[0]], 0, 0], turn: turn }, function () { k.at({ at: [b[2], 0, b[1]], lean: b[3], turn: 0 }, function () { k.at({ turn: b[4] }, function () { bike(k, b[5]); }); }); }); });
      // a lock through frame and hoop
      [[0, 0.30]].forEach(function (l) { k.at({ at: [at[l[0]], 0, 0], turn: turn }, function () { k.tube([[0.95, 1.75, 0.44], [0.95, 1.75, -0.14], [1.36, 1.75, -0.14], [1.36, 1.75, 0.44]], 0.035, M.paint("#2a2c2f", { rough: 0.5 }), { n: 3 }); k.rod([0.86, 1.75, 0.44], [1.45, 1.75, 0.44], 0.055, M.paint("#1a1b1d", { rough: 0.6 }), { n: 5, caps: true }); }); });
    });
  });

  // ---------- a moped, the way half the campus gets to class
  model("scooter", { w: 5.7, h: 4.2, d: 0 }, function (k) {
    k.plot = [-2, 7.7, -3, 3]; var paint = M.car(), blk = blackM(0.6), rub = M.paint("#141415", { rough: 0.95, grime: 0.3 }), alu = M.paint("#a2a6a8", { rough: 0.3, metal: 0.8, grime: 0.2 }), vinyl = M.paint("#1a1715", { rough: 0.5, grime: 0.1 }), i;
    function hoop(x, y, a) { return function (r) { return [[-1, -0.55], [-1, 0.45], [-0.62, 0.95], [0, 1], [0.62, 0.95], [1, 0.45], [1, -0.55], [0.6, -1], [-0.6, -1]].map(function (p) { return [r[0], r[1] + p[1] * r[2], p[0] * r[3]]; }); }; } var ring = hoop();
    k.at({ at: [0, 0, 0], lean: 5 }, function () { k.group(function () {
      [0.86, 4.74].forEach(function (x) { k.at({ at: [x, 0.70, 0], lean: 90 }, function () { k.lathe([[0.44, -0.16], [0.62, -0.17], [0.70, -0.09], [0.70, 0.09], [0.62, 0.17], [0.44, 0.16]], 0, 0, rub, { n: 20 }); k.lathe([[0.45, 0.15], [0.40, 0.13], [0.36, 0.05]], 0, 0, alu, { n: 20 }); k.lathe([[0.37, 0.05], [0.14, 0.07]], 0, 0, blk, { n: 10 }); [0, 1, 2, 3, 4].forEach(function (e) { k.at({ turn: e * 72 + 20 }, function () { k.box(-0.055, 0.055, 0.05, 0.10, 0.10, 0.39, alu, { skip: "back front" }); }); }); k.lathe([[0.13, 0.06], [0.11, 0.14], [0, 0.14]], 0, 0, alu, { n: 9 }); k.lathe([[0, -0.14], [0.10, -0.14], [0.36, -0.06], [0.44, -0.15]], 0, 0, alu, { n: 10 }); }); });
      // front fender, leg shield, floor
      var P = []; for (i = 0; i <= 6; i++) { var g = 0.25 + i / 6 * 2.55, c = Math.cos(g), s = Math.sin(g); P.push([[-0.24, 0.72], [-0.19, 0.83], [0, 0.87], [0.19, 0.83], [0.24, 0.72]].map(function (q) { return [0.86 + c * q[1], 0.70 + s * q[1], q[0]]; })); } k.loft(P, paint, { closed: false, flip: true }); k.loft([[1.00, 1.42, 0.13], [1.12, 2.2, 0.14], [1.24, 3.22, 0.12]].map(function (r) { return [[-1, 0], [0, 1], [1, 0], [0, -1]].map(function (p) { return [r[0] + p[0] * r[2], r[1], p[1] * r[2]]; }); }), paint, {});
      var S = [[1.94, 1.03, 0.55, 0.02], [1.64, 1.16, 0.59, 0.08], [1.46, 1.75, 0.66, 0.16], [1.42, 2.45, 0.64, 0.18], [1.46, 2.95, 0.44, 0.14], [1.52, 3.08, 0.24, 0.08]]; function sheetOf(d, m, f) { k.loft(S.map(function (r) { return [1, 0.75, 0.35, 0, -0.35, -0.75, -1].map(function (v) { return [r[0] - r[3] * (1 - v * v) + d, r[1], v * r[2]]; }); }), m, { closed: false, flip: f }); } sheetOf(0, paint, false); sheetOf(0.05, blk, true);
      k.box(1.9, 3.12, 0.88, 1.02, -0.56, 0.56, blk, { all: true }); [-0.3, 0, 0.3].forEach(function (z) { k.box(2.0, 3.0, 1.02, 1.045, z - 0.07, z + 0.07, rub, { all: true }); });
      // body under the seat, seat, rail, lamps, plate
      k.loft([[2.74, 1.40, 0.34, 0.16], [2.80, 1.50, 0.52, 0.32], [2.95, 1.56, 0.68, 0.45], [3.25, 1.59, 0.72, 0.54], [3.9, 1.62, 0.72, 0.62], [4.6, 1.86, 0.52, 0.60], [5.2, 2.10, 0.32, 0.46], [5.62, 2.22, 0.18, 0.24]].map(ring), paint, { caps: true }); k.loft([[2.74, 2.40, 0.10, 0.26], [2.95, 2.44, 0.16, 0.42], [3.7, 2.46, 0.17, 0.47], [3.95, 2.52, 0.20, 0.46], [4.9, 2.56, 0.18, 0.40], [5.12, 2.52, 0.10, 0.28]].map(ring), vinyl, { caps: true });
      k.tube([[4.7, 2.36, 0.46], [5.3, 2.52, 0.44], [5.78, 2.56, 0.26], [5.78, 2.56, -0.26], [5.3, 2.52, -0.44], [4.7, 2.36, -0.46]], 0.045, alu, { n: 4 }); k.loft([[5.52, 2.20, 0.13, 0.26], [5.70, 2.20, 0.10, 0.21]].map(ring), M.light("#d11d12", 0.28), { caps: true }); k.at({ at: [5.60, 1.74, 0], turn: 90, lean: -16 }, function () { k.box(-0.34, 0.34, -0.19, 0.19, 0, 0.02, M.paint("#b9bdbb", { rough: 0.4 }), { all: true }); k.box(-0.26, 0.26, -0.08, 0.08, 0.02, 0.028, M.paint("#2c3c4a", { rough: 0.6 })); }); k.loft([[4.9, 1.62, 0.06, 0.10], [5.62, 1.50, 0.05, 0.14]].map(ring), blk, { caps: true });
      // the belt case on the near side, exhaust on the far one, stand
      k.loft([[3.45, 0.86, 0.22, 0], [3.7, 0.80, 0.30, 0], [4.5, 0.74, 0.30, 0], [5.0, 0.72, 0.18, 0]].map(function (r) { return [[-1, 0.22], [-0.7, 0.44], [0.7, 0.44], [1, 0.22]].map(function (p) { return [r[0], r[1] + p[0] * r[2], p[1]]; }); }), M.paint("#5a5d5f", { rough: 0.45, metal: 0.5 }), { closed: true, caps: true }); k.rod([4.2, 0.72, -0.42], [5.5, 0.92, -0.46], 0.15, blk, { n: 8, caps: true }); k.rod([3.62, 1.02, -0.18], [4.26, 0.74, -0.42], 0.05, alu, { n: 5, caps: false }); [0.4, -0.4].forEach(function (z) { k.rod([3.5, 0.9, z * 0.7], [3.72, 0.02, z], 0.05, blk, { n: 4 }); });
      // headset, bars, mirrors, a helmet on the hook
      k.loft([[1.02, 3.28, 0.15, 0.20], [1.16, 3.30, 0.24, 0.34], [1.5, 3.32, 0.22, 0.32], [1.68, 3.34, 0.10, 0.18]].map(ring), paint, { caps: true }); k.at({ at: [1.03, 3.28, 0], turn: -90 }, function () { k.at({ lean: 90 }, function () { k.lathe([[0.20, 0], [0.19, 0.06], [0.16, 0.07]], 0, 0, alu, { n: 9 }); k.lathe([[0.16, 0.05], [0, 0.09]], 0, 0, M.paint("#c8ccca", { rough: 0.1, grime: 0 }), { n: 9 }); }); });
      [1, -1].forEach(function (z) { k.rod([1.42, 3.36, z * 0.28], [1.62, 3.38, z * 0.72], 0.05, alu, { n: 4 }); k.rod([1.62, 3.38, z * 0.70], [1.76, 3.36, z * 1.12], 0.07, rub, { n: 5, caps: true }); k.rod([1.53, 3.39, z * 0.50], [1.49, 3.36, z * 1.02], 0.022, alu, { n: 3 }); k.tube([[1.44, 3.42, z * 0.42], [1.32, 3.72, z * 0.62], [1.34, 3.86, z * 0.78]], 0.022, blk, { n: 3 }); k.at({ at: [1.36, 3.90, z * 0.86], turn: 90 }, function () { k.at({ lean: 90 }, function () { k.lathe([[0.06, -0.10], [0.19, -0.03], [0.19, 0.01]], 0, 0, blk, { n: 8 }); k.lathe([[0.17, 0.012], [0, 0.012]], 0, 0, pane(true), { n: 8 }); }); }); });
      k.ball([2.22, 1.45, 0.02], [0.40, 0.42, 0.36], M.paint("#1c2026", { rough: 0.2, grime: 0.1 }), { n: 10 }); k.loft([[1.27, 0.41], [1.47, 0.42], [1.59, 0.39]].map(function (r) { return [-1, -0.4, 0.4, 1].map(function (v) { return [2.22 - Math.cos(v * 0.9) * r[1] * 1.02, r[0], Math.sin(v * 0.9) * r[1] * 0.94]; }); }), pane(true), { closed: false, flip: false });
    }); });
  });

  // ---------- a mailbox: a round top, a pull-down door, four short legs
  model("mailbox", { w: 1.9, h: 4.3, d: 0 }, function (k) {
    k.plot = [-3, 5, -2, 4]; var blue = M.paint("#1d3d70", { rough: 0.32, grime: 0.45 }), edge = M.paint("#1a3663", { rough: 0.32, grime: 0.4 }), ink = M.paint("#0a0f18", { rough: 0.6 }), pale = M.paint("#b9bdb8", { rough: 0.5, grime: 0.3 }), i;
    function shape(r, lo) { var p = [[-r, lo], [r, lo], [r, 3.28]]; for (var j = 1; j < 16; j++) p.push([Math.cos(j / 16 * 3.1416) * r, 3.28 + Math.sin(j / 16 * 3.1416) * r]); p.push([-r, 3.28]); return p; }
    k.group(function () {
      k.extrude(shape(0.86, 0.62), "u", 0.07, 1.83, blue, { cell: 9 }); [[0, 0.09], [1.81, 1.90]].forEach(function (e) { k.extrude(shape(0.91, 0.58), "u", e[0], e[1], edge, { cell: 9 }); });
      [[0.10, -0.74], [1.62, -0.74], [0.10, 0.56], [1.62, 0.56]].forEach(function (l) { k.box(l[0], l[0] + 0.18, 0.05, 0.62, l[1], l[1] + 0.18, edge, { all: true }); k.box(l[0] - 0.05, l[0] + 0.23, 0, 0.05, l[1] - 0.05, l[1] + 0.23, edge, { all: true }); });
      // the pull-down door on the shoulder, its bar and hinges; the locked one below; blank pale labels
      var S = [0.16, 0.29, 0.42, 0.55, 0.68, 0.80].map(function (t) { return [[0.20, 3.28 + Math.sin(t * 1.5708) * 0.885, Math.cos(t * 1.5708) * 0.885], [1.70, 3.28 + Math.sin(t * 1.5708) * 0.885, Math.cos(t * 1.5708) * 0.885]]; }); k.loft(S, edge, { closed: false }); [0.16, 0.80].forEach(function (t) { var y = 3.28 + Math.sin(t * 1.5708) * 0.89, o = Math.cos(t * 1.5708) * 0.89; k.rod([0.20, y, o], [1.70, y, o], 0.018, ink, { n: 4 }); }); k.tube([[0.42, 3.44, 0.88], [0.42, 3.46, 1.04], [0.52, 3.47, 1.08], [1.38, 3.47, 1.08], [1.48, 3.46, 1.04], [1.48, 3.44, 0.88]], 0.035, edge, { n: 5 });
      k.box(0.24, 1.66, 0.86, 2.46, 0.86, 0.895, blue, { skip: "bottom" }); k.box(0.22, 1.68, 2.46, 2.52, 0.86, 0.93, edge); k.box(1.42, 1.54, 1.60, 1.80, 0.895, 0.93, M.paint("#8a8d8c", { rough: 0.3, metal: 0.7 })); [1.05, 2.2].forEach(function (y) { k.rod([0.235, y, 0.91], [0.235, y + 0.22, 0.91], 0.03, edge, { n: 4 }); }); k.box(0.42, 1.30, 2.72, 3.10, 0.86, 0.872, pale); k.box(0.48, 1.24, 2.80, 2.84, 0.872, 0.878, M.paint("#707a84")); k.box(0.48, 1.10, 2.92, 2.96, 0.872, 0.878, M.paint("#707a84"));
    });
  });

  // ---------- a fire hydrant
  model("hydrant", { w: 1.9, h: 2.7, d: 0 }, function (k) {
    k.plot = [-3, 5, -2, 4]; var red = M.paint("#7b2a20", { rough: 0.5, grime: 0.7 }), cap = M.paint("#a9adab", { rough: 0.45, grime: 0.6 }), iron = M.paint("#4a2a22", { rough: 0.8, grime: 0.6 }), i, u = 0.95;
    k.group(function () {
      k.lathe([[0.44, 0], [0.44, 0.09], [0.30, 0.12], [0.27, 0.20], [0.27, 0.50], [0.42, 0.52], [0.42, 0.62], [0.42, 0.66], [0.30, 0.70], [0.285, 1.62], [0.40, 1.70], [0.40, 1.80]], u, 0, red, { n: 18 }); k.lathe([[0.41, 1.80], [0.41, 1.88], [0.37, 1.92], [0.345, 2.06], [0.25, 2.22], [0.12, 2.30], [0.11, 2.38], [0, 2.38]], u, 0, cap, { n: 18 }); k.rod([u, 2.36, 0], [u, 2.52, 0], 0.065, cap, { n: 5, caps: true });
      for (i = 0; i < 8; i++) { var g = i / 8 * 6.2832 + 0.2, s = Math.sin(g), c = Math.cos(g); k.rod([u + s * 0.36, 0.44, c * 0.36], [u + s * 0.36, 0.72, c * 0.36], 0.032, iron, { n: 4, caps: true }); k.rod([u + s * 0.355, 1.64, c * 0.355], [u + s * 0.355, 1.94, c * 0.355], 0.032, iron, { n: 4, caps: true }); }
      [[90, 0.15, 1.36], [-90, 0.15, 1.36], [0, 0.22, 1.30]].forEach(function (n) { k.at({ at: [u, n[2], 0], turn: n[0] }, function () { k.at({ lean: 90 }, function () { var r = n[1]; k.lathe([[r + 0.05, 0.22], [r + 0.02, 0.34], [r, 0.42]], 0, 0, red, { n: 10 }); k.lathe([[r + 0.055, 0.40], [r + 0.055, 0.56], [r * 0.6, 0.60], [0, 0.60]], 0, 0, cap, { n: 14 }); k.rod([0, 0.58, 0], [0, 0.70, 0], 0.055, cap, { n: 5, caps: true }); }); var h = n[1]; k.tube([[0.03, -h - 0.04, 0.50], [0.07, -h - 0.15, 0.45], [0.08, -h - 0.21, 0.38], [0.07, -h - 0.17, 0.31], [0.04, -h - 0.10, 0.27]], 0.015, iron, { n: 4 }); }); });
    });
  });

  // ---------- a litter bin of flared steel slats
  model("trash-can", { w: 2.5, h: 3.8, d: 0 }, function (k) {
    k.plot = [-3, 5.5, -2.5, 4]; var iron = M.paint("#2b2e30", { rough: 0.36, grime: 0.3 }), dark = M.paint("#060607", { rough: 0.95, grime: 0 }), u = 1.25, i, n = 24;
    k.group(function () {
      k.lathe([[0.91, 0.08], [0.78, 0.16], [0.78, 2.86]], u, 0, dark, { n: 12 }); for (i = 0; i < n; i++) { var g = i / n * 6.2832, s = Math.sin(g), c = Math.cos(g), w = 0.075, P = [[0.90, 0.16], [0.94, 1.2], [0.98, 2.1], [1.08, 2.62], [1.20, 2.96]]; k.loft(P.map(function (q) { return [[u + s * q[0] - c * w, q[1], c * q[0] + s * w], [u + s * q[0] + c * w, q[1], c * q[0] - s * w]]; }), iron, { closed: false }); }
      [[0.965, 0.55, 0.10], [1.0, 2.1, 0.10]].forEach(function (b) { k.lathe([[b[0], b[1]], [b[0], b[1] + b[2]]], u, 0, iron, { n: 22 }); }); k.lathe([[0.88, 0.02], [0.92, 0.06], [0.92, 0.18]], u, 0, iron, { n: 16 }); k.lathe([[1.18, 2.92], [1.24, 2.95], [1.24, 3.02], [1.16, 3.05]], u, 0, iron, { n: 18 }); k.lathe([[1.14, 3.02], [1.10, 3.16], [0.86, 3.32], [0.62, 3.37], [0.58, 3.30]], u, 0, iron, { n: 18 }); k.lathe([[0.62, 3.31], [0, 3.16]], u, 0, dark, { n: 10 });
      // someone's cup left on the rim
      k.lathe([[0.10, 3.30], [0.135, 3.66], [0.145, 3.67], [0.145, 3.71], [0.05, 3.73], [0, 3.73]], u + 0.72, 0.42, M.paint("#b8aa92", { rough: 0.7 }), { n: 8 }); k.lathe([[0.125, 3.42], [0.138, 3.56]], u + 0.72, 0.42, M.paint("#6b4a30", { rough: 0.9 }), { n: 8 });
    });
  });

  // ---------- three newspaper boxes, no two alike
  model("news-box", { w: 5.4, h: 4.2, d: 0 }, function (k) {
    k.plot = [-3, 8.5, -2, 4]; function paper(seed) { return function (c, w, h) { c.fillStyle = "#b9b4a6"; c.fillRect(0, 0, w, h); c.fillStyle = "#3a3835"; c.fillRect(w * 0.10, h * 0.09, w * 0.80, h * 0.10); c.fillStyle = seed ? "#8c7a62" : "#6d7780"; c.fillRect(w * 0.10, h * 0.27, w * 0.46, h * 0.34); c.fillStyle = "rgba(50,48,44,.55)"; for (var y = 0.28; y < 0.92; y += 0.055) { c.fillRect(w * 0.62, h * y, w * 0.28, h * 0.022); if (y > 0.64) c.fillRect(w * 0.10, h * y, w * 0.46, h * 0.022); } }; }
    [[0.10, "#2b435e", 1], [1.95, "#69302a", -2], [3.72, "#8d7436", 2.5]].forEach(function (b, e) {
      k.at({ at: [b[0] + 0.78, 0, 0], turn: b[2] }, function () { k.group(function () {
        var m = M.paint(b[1], { rough: 0.36, grime: 0.5 }), d = M.paint("#0d0e10", { rough: 0.6, grime: 0.1 }), alu = M.paint("#94989a", { rough: 0.35, metal: 0.7, grime: 0.3 });
        if (e < 2) {      // coin boxes on a pedestal
          k.box(-0.62, 0.62, 0, 0.10, -0.55, 0.55, d, { all: true }); k.box(-0.42, 0.42, 0.10, 1.42, -0.36, 0.36, e ? m : d, { all: true }); k.extrude([[-0.66, 1.42], [0.66, 1.42], [0.70, 2.02], [0.62, 3.42], [0.40, 3.62], [-0.66, 3.62]], "u", -0.76, 0.76, m, { cell: 9 });
          k.at({ at: [0, 2.14, 0.70], lean: -3.3 }, function () { k.box(-0.62, 0.62, 0, 1.18, -0.04, 0.012, d); k.sign({ u: -0.50, y: 0.07, w: 1.0, h: 1.0, o: 0.012, thick: 0.02, res: 48, back: "#b9b4a6", draw: paper(e) }); [[-0.62, 0.62, 0, 0.07], [-0.62, 0.62, 1.11, 1.18], [-0.62, -0.55, 0.07, 1.11], [0.55, 0.62, 0.07, 1.11]].forEach(function (f) { k.box(f[0], f[1], f[2], f[3], 0.012, 0.075, d); }); k.face([-0.55, 0.07, 0.06], [0.55, 0.07, 0.06], [0.55, 1.11, 0.06], [-0.55, 1.11, 0.06], pane(), { blend: true }); }); k.box(-0.50, 0.50, 1.94, 2.04, 0.70, 0.80, alu, { all: true }); k.box(-0.30, 0.52, 3.62, 4.12, -0.30, 0.34, m, { all: true }); k.box(-0.18, 0.40, 3.72, 4.02, 0.34, 0.37, alu); k.box(0.22, 0.26, 3.80, 3.96, 0.37, 0.38, d); k.lathe([[0.07, 3.76], [0.07, 3.79]], 0, 0.40, alu, { n: 6 });
        } else {      // a molded one for a free weekly
          k.box(-0.66, 0.66, 0, 0.12, -0.58, 0.58, d, { all: true }); k.loft([[0.12, 0.50, 0.44], [1.1, 0.58, 0.50], [1.5, 0.70, 0.62], [3.1, 0.74, 0.64], [3.5, 0.68, 0.50], [3.72, 0.46, 0.26]].map(function (r) { return [[-1, 0.7], [-0.75, 1], [0.75, 1], [1, 0.7], [1, -0.7], [0.75, -1], [-0.75, -1], [-1, -0.7]].map(function (p) { return [p[0] * r[1], r[0], p[1] * r[2]]; }); }), m, { caps: true });
          k.box(-0.50, 0.50, 1.86, 3.10, 0.60, 0.665, d); k.sign({ u: -0.42, y: 1.98, w: 0.84, h: 0.98, o: 0.635, thick: 0.04, res: 48, back: "#b9b4a6", draw: paper(0) }); k.face([-0.48, 1.88, 0.70], [0.48, 1.88, 0.70], [0.48, 3.08, 0.70], [-0.48, 3.08, 0.70], pane(), { blend: true }); k.box(-0.24, 0.24, 1.70, 1.80, 0.62, 0.76, d, { all: true });
        }
      }); });
    });
  });

  // ---------- a parking meter
  model("parking-meter", { w: 0.9, h: 4.9, d: 0 }, function (k) {
    k.plot = [-2.5, 3.5, -2, 3]; var post = steelM(), grey = M.paint("#4b4f53", { rough: 0.4, grime: 0.3 }), d = M.paint("#0c0d0e", { rough: 0.4, grime: 0.1 }), u = 0.45;
    k.group(function () {
      k.lathe([[0.20, 0], [0.20, 0.05], [0.11, 0.09], [0.10, 3.25], [0.14, 3.28], [0.14, 3.42]], u, 0, post, { n: 10 }); k.lathe([[0.112, 2.80], [0.112, 2.98]], u, 0, M.paint("#b08a22", { rough: 0.5 }), { n: 10 });
      k.loft([[3.40, 0.17, 0.15], [3.56, 0.26, 0.21], [3.95, 0.33, 0.25], [4.30, 0.36, 0.26], [4.52, 0.335, 0.235], [4.70, 0.24, 0.17], [4.78, 0.11, 0.08]].map(function (r) { return [[-1, 0.45], [-0.62, 0.92], [0, 1], [0.62, 0.92], [1, 0.45], [1, -0.45], [0.62, -0.92], [0, -1], [-0.62, -0.92], [-1, -0.45]].map(function (p) { return [u + p[0] * r[1], r[0], p[1] * r[2]]; }); }), grey, { caps: true });
      k.box(u - 0.22, u + 0.22, 4.12, 4.44, 0.22, 0.275, d, { all: true }); k.box(u - 0.17, u + 0.17, 4.17, 4.40, 0.275, 0.28, M.light("#8fb0a0", 0.35)); k.box(u - 0.20, u + 0.02, 3.80, 4.02, 0.22, 0.275, d, { all: true }); k.box(u + 0.08, u + 0.13, 3.82, 4.0, 0.22, 0.28, d, { all: true }); [0, 1, 2].forEach(function (i) { k.box(u - 0.17 + i * 0.068, u - 0.125 + i * 0.068, 3.90, 3.95, 0.275, 0.29, M.paint("#8d9194", { rough: 0.4 })); }); k.ball([u + 0.19, 4.53, 0.205], 0.026, M.light("#48d06a", 1.6), { n: 5 }); k.box(u - 0.24, u + 0.24, 4.30, 4.60, -0.28, -0.25, d, { all: true });
    });
  });

  // ---------- traffic signals: a black mast at the curb (u = 1.5, o = 0), its arm reaching out over the street toward o = 23
  function hood(k, r, m) { k.loft([-1.9, -1.35, -0.7, 0, 0.7, 1.35, 1.9].map(function (g) { return [[Math.sin(g) * r, Math.cos(g) * r, 0], [Math.sin(g) * r, Math.cos(g) * r - 0.06, 0.62 - Math.abs(g) * 0.13]]; }), m, { closed: false }); k.loft([-1.9, -1.35, -0.7, 0, 0.7, 1.35, 1.9].map(function (g) { return [[Math.sin(g) * (r - 0.02), Math.cos(g) * (r - 0.02), 0], [Math.sin(g) * (r - 0.02), Math.cos(g) * (r - 0.02) - 0.06, 0.62 - Math.abs(g) * 0.13]]; }), m, { closed: false, flip: true }); }
  function signalHead(k, q) {      // three lamps, top at y = 0, facing +o. on: which one is lit
    var blk = M.paint("#0f1011", { rough: 0.55, grime: 0.4 }), off = ["#3a0c09", "#3a2806", "#062c22"], hot = ["#ff2a18", "#ffa21c", "#2cf0b0"], on = q.on || 0, i; k.group(function () {
      k.box(-0.56, 0.56, -3.5, 0, -0.38, 0.30, blk, { all: true }); k.box(-0.86, 0.86, -3.8, 0.30, -0.06, -0.02, blk, { all: true });
      for (i = 0; i < 3; i++) k.at({ at: [0, -0.60 - i * 1.15, 0.30] }, function () { k.at({ lean: 90 }, function () { k.lathe([[0.46, 0], [0.44, 0.05]], 0, 0, blk, { n: 12 }); k.lathe([[0.44, 0.03], [0.26, 0.09], [0, 0.11]], 0, 0, i === on ? M.light(hot[i], 1.9) : M.paint(off[i], { rough: 0.18, grime: 0.2 }), { n: 16 }); }); hood(k, 0.50, blk); });
    }); k.halo(0, -0.60 - on * 1.15, 0.7, 1.6, hot[on], 0.17); k.light(0, -0.62 - on * 1.15, 0.66, hot[on], 0.009, { r: 0.12 });
  }
  function walker(k, q) {      // the lamp for people on foot: a hand, or somebody walking
    var blk = M.paint("#0f1011", { rough: 0.55, grime: 0.4 }), c = q.walk ? "#e8eef0" : "#ff7a22"; k.group(function () { k.box(-0.68, 0.68, -0.68, 0.68, -0.30, 0.26, blk, { all: true }); k.box(-0.76, 0.76, 0.66, 0.72, 0.24, 0.62, blk, { all: true }); k.box(-0.76, -0.70, -0.2, 0.68, 0.24, 0.55, blk, { all: true }); k.box(0.70, 0.76, -0.2, 0.68, 0.24, 0.55, blk, { all: true }); });
    k.sign({ u: -0.58, y: -0.58, w: 1.16, h: 1.16, o: 0.26, thick: 0.01, res: 64, power: 1.7, halo: 0, back: "#060606", color: c, draw: function (g, w, h) {
      g.fillStyle = "#070707"; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = c; g.lineCap = "round"; g.lineJoin = "round"; function X(a) { return a * w; } g.lineWidth = w * 0.10;
      if (q.walk) { g.beginPath(); g.arc(X(0.55), X(0.18), w * 0.085, 0, 7); g.fill(); [[0.53, 0.34, 0.50, 0.58], [0.50, 0.58, 0.64, 0.86], [0.50, 0.58, 0.32, 0.86], [0.53, 0.36, 0.70, 0.52], [0.53, 0.36, 0.34, 0.50]].forEach(function (l) { g.beginPath(); g.moveTo(X(l[0]), X(l[1])); g.lineTo(X(l[2]), X(l[3])); g.stroke(); }); }
      else { g.beginPath(); g.ellipse(X(0.50), X(0.64), w * 0.19, w * 0.21, 0, 0, 7); g.fill(); [[0.36, 0.56, 0.34, 0.24], [0.46, 0.52, 0.45, 0.15], [0.56, 0.52, 0.57, 0.17], [0.65, 0.56, 0.68, 0.27], [0.34, 0.68, 0.20, 0.50]].forEach(function (l) { g.beginPath(); g.moveTo(X(l[0]), X(l[1])); g.lineTo(X(l[2]), X(l[3])); g.stroke(); }); }
      g.fillStyle = "rgba(0,0,0,.4)"; var p = Math.max(3, Math.round(w / 22)), x; for (x = 0; x < w; x += p) { g.fillRect(x, 0, 1, h); g.fillRect(0, x, w, 1); } } });
    k.halo(0, 0, 0.6, 0.9, c, 0.10);
  }
  model("traffic-signal", { w: 3, h: 21.5, d: 0 }, function (k) {
    k.plot = [-12, 15, -3, 34]; var blk = blackM(0.4), u = 1.5, i, grey = M.paint("#83888a", { rough: 0.5, grime: 0.3 });
    k.lathe([[0.72, 0], [0.72, 0.10]], u, 0, grey, { n: 4 }); k.lathe([[0.66, 0.10], [0.62, 0.30], [0.50, 1.6], [0.44, 1.75], [0.40, 1.9], [0.27, 20.9]], u, 0, blk, { n: 12 }); k.lathe([[0.31, 20.9], [0.31, 21.02], [0.18, 21.2], [0.04, 21.34]], u, 0, blk, { n: 10 }); k.group(function () { [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]].forEach(function (b) { k.rod([u + b[0], 0.08, b[1]], [u + b[0], 0.30, b[1]], 0.05, grey, { n: 5, caps: true }); }); k.box(u - 0.17, u + 0.17, 2.6, 3.5, 0.34, 0.42, blk); k.lathe([[0.42, 17.85], [0.42, 18.75]], u, 0, blk, { n: 8 }); });
    k.rod([u, 18.3, 0.2], [u, 19.6, 23.2], 0.25, blk, { n: 10, r2: 0.12, long: 6, caps: true }); k.rod([u, 17.0, 0.28], [u, 18.62, 5.2], 0.06, blk, { n: 5 });
    [[11.4, 0], [19.6, 0]].forEach(function (a) { var y = 18.3 + (a[0] - 0.2) / 23 * 1.3; k.rod([u - 0.34, y - 1.9, a[0]], [u - 0.34, y + 0.35, a[0]], 0.055, blk, { n: 5 }); k.box(u - 0.4, u + 0.3, y - 0.12, y + 0.12, a[0] - 0.16, a[0] + 0.16, blk, { all: true }); k.at({ at: [u - 0.72, y + 0.95, a[0]], turn: -90 }, function () { signalHead(k, { on: 0 }); }); });
    // on the mast: one more for the near lane, lamps for people on foot, the button to ask with
    k.at({ at: [u - 0.95, 13.4, 0.75], turn: -90 }, function () { signalHead(k, { on: 0 }); }); [12.9, 10.4].forEach(function (y) { k.rod([u, y, 0], [u - 0.85, y, 0.62], 0.05, blk, { n: 5 }); });
    k.at({ at: [u + 0.1, 8.9, 0.78] }, function () { walker(k, { walk: true }); }); k.at({ at: [u - 0.80, 8.9, -0.25], turn: -90 }, function () { walker(k, {}); }); [8.5, 9.3].forEach(function (y) { k.rod([u, y, 0], [u + 0.05, y, 0.5], 0.045, blk, { n: 4 }); k.rod([u, y, 0], [u - 0.5, y, -0.2], 0.045, blk, { n: 4 }); });
    k.group(function () { k.box(u - 0.22, u + 0.22, 3.55, 4.55, 0.30, 0.40, M.paint("#a9aca6", { rough: 0.5 })); k.box(u - 0.17, u + 0.17, 4.05, 4.50, 0.40, 0.41, M.paint("#22262a", { rough: 0.6 })); k.at({ at: [u, 3.78, 0.40], lean: 90 }, function () { k.lathe([[0.13, 0], [0.12, 0.05], [0.07, 0.07], [0, 0.07]], 0, 0, M.paint("#b8962e", { rough: 0.4 }), { n: 8 }); }); });
  });

  // ---------- a stop sign
  model("stop-sign", { w: 2.6, h: 9.6, d: 0 }, function (k) {
    k.plot = [-3, 5.6, -3, 4]; var post = steelM(), u = 1.3, y = 8.2, red = M.paint("#8d1a17", { rough: 0.34, grime: 0.3 }), white = M.paint("#c2c4c0", { rough: 0.34, grime: 0.3 }), i; function oct(r) { var p = []; for (var j = 0; j < 8; j++) { var g = (j + 0.5) / 8 * 6.2832; p.push([u + Math.cos(g) * r, y + Math.sin(g) * r]); } return p; }
    k.group(function () { k.box(u - 0.085, u + 0.085, 0, 9.5, -0.085, 0.085, post, { all: true }); k.box(u - 0.12, u + 0.12, 0, 0.9, -0.12, 0.12, post, { all: true }); for (i = 0; i < 34; i++) k.box(u - 0.03, u + 0.03, 1.1 + i * 0.25, 1.16 + i * 0.25, 0.085, 0.088, M.paint("#1a1b1c")); });
    k.extrude(oct(1.35), "o", 0.10, 0.13, white, { capm: white }); k.extrude(oct(1.27), "o", 0.13, 0.136, red); k.sign({ u: u - 1.02, y: y - 0.48, w: 2.04, h: 0.96, o: 0.136, lift: 0.006, cut: true, res: 64, text: "STOP", font: "narrow", weight: 700, color: "#c9cbc7" }); [-0.75, 0.75].forEach(function (d) { k.rod([u, y + d, 0.10], [u, y + d, 0.16], 0.045, post, { n: 6, caps: true }); });
  });

  // ---------- street names on green blades
  function streetSign(name, text, w) {
    model(name, { w: w, h: 10.4, d: 0 }, function (k) {
      k.plot = [-3, w + 3, -3, 4]; var blk = blackM(0.42), green = M.paint("#1d5a3a", { rough: 0.34, grime: 0.25 }), u = w / 2, y = 9.12, h = 0.78, i;
      k.group(function () {
        k.lathe([[0.30, 0], [0.30, 0.12], [0.22, 0.20], [0.19, 0.95], [0.13, 1.10], [0.105, 1.2], [0.095, 8.9]], u, 0, blk, { n: 10 }); k.lathe([[0.15, 8.86], [0.15, 8.98], [0.10, 9.06]], u, 0, blk, { n: 10 }); k.box(u - 0.30, u + 0.30, 8.98, 9.14, -0.075, 0.075, blk, { all: true });
        var p = [], r = 0.09; [[w - 0.05 - r, y + h - r, 0], [0.05 + r, y + h - r, 1], [0.05 + r, y + r, 2], [w - 0.05 - r, y + r, 3]].forEach(function (c) { for (i = 0; i <= 3; i++) { var g = (c[2] + i / 3) * 1.5708; p.push([c[0] + Math.cos(g) * r, c[1] + Math.sin(g) * r]); } }); k.extrude(p, "o", -0.022, 0.022, green);
        k.box(u - 0.10, u + 0.10, y + h - 0.02, y + h + 0.05, -0.06, 0.06, blk, { all: true }); k.lathe([[0.05, y + h + 0.05], [0.05, y + h + 0.12], [0.13, y + h + 0.24], [0.13, y + h + 0.30], [0.02, y + h + 0.46]], u, 0, blk, { n: 8 });
      });
      [0, 180].forEach(function (t) { k.at({ at: [u, 0, 0], turn: t }, function () { k.sign({ u: -w / 2 + 0.05, y: y, w: w - 0.1, h: h, o: 0.022, lift: 0.006, cut: true, res: 72, color: "#cfd3ce", draw: function (c, W, H, FACE) { c.strokeStyle = c.fillStyle = "#d3d7d2"; c.lineWidth = Math.max(1, H * 0.028); var m = H * 0.055, q = H * 0.10; c.beginPath(); c.moveTo(m + q, m); c.lineTo(W - m - q, m); c.quadraticCurveTo(W - m, m, W - m, m + q); c.lineTo(W - m, H - m - q); c.quadraticCurveTo(W - m, H - m, W - m - q, H - m); c.lineTo(m + q, H - m); c.quadraticCurveTo(m, H - m, m, H - m - q); c.lineTo(m, m + q); c.quadraticCurveTo(m, m, m + q, m); c.stroke(); c.textBaseline = "alphabetic"; c.textAlign = "left"; var big = H * 0.70, a = text.split(" "), st = a.pop(), f = "'Roboto Condensed','Arial Narrow',Arial,sans-serif"; a = a.join(" "); c.font = "700 " + big + "px " + f; var w1 = c.measureText(a).width; c.font = "700 " + big * 0.64 + "px " + f; var w2 = c.measureText(st).width, x = (W - w1 - w2 - big * 0.24) / 2; c.fillText(st, x + w1 + big * 0.24, H * 0.745); c.font = "700 " + big + "px " + f; c.fillText(a, x, H * 0.745); } }); }); });
    });
  }
  streetSign("sign-clinton", "Clinton St", 3.5); streetSign("sign-dubuque", "Dubuque St", 3.8); streetSign("sign-linn", "Linn St", 2.8); streetSign("sign-melrose", "Melrose Ave", 4.1);

  // ---------- a bus shelter: glass on three sides, open to the street, lit from the roof
  model("bus-shelter", { w: 14.9, h: 9.4, d: 0 }, function (k) {
    k.plot = [-8, 22, -6, 16]; var blk = M.paint("#17191b", { rough: 0.36, grime: 0.2 }), glass = pane(), etch = M.paint("#6b7476", { rough: 0.8, grime: 0 }), lampM = M.light("#ffecd0", 1.1), steel = M.metal("#7f8587", { rough: 0.4 }), x0 = 0.35, x1 = 12.75, back = 0.35, front = 4.7, i;
    k.box(x0 - 0.3, x1 + 0.3, 0, 0.05, 0.1, 5.1, M.pave("#6a6761", { kind: "slab", size: 5 }));
    k.group(function () {
      [x0, 4.48, 8.62, x1].forEach(function (u) { k.box(u - 0.11, u + 0.11, 0.05, 8.42, back - 0.11, back + 0.11, blk, { all: true }); k.box(u - 0.2, u + 0.2, 0.05, 0.09, back - 0.2, back + 0.2, blk); }); [x0, x1].forEach(function (u) { k.box(u - 0.11, u + 0.11, 0.05, 8.42, front - 0.11, front + 0.11, blk, { all: true }); k.box(u - 0.06, u + 0.06, 0.62, 0.76, back, front, blk, { all: true }); k.box(u - 0.06, u + 0.06, 7.10, 7.24, back, front, blk, { all: true }); });
      [0.62, 7.10].forEach(function (y) { k.box(x0, x1, y, y + 0.14, back - 0.06, back + 0.06, blk, { all: true }); }); k.box(x0 - 0.1, x1 + 0.1, 7.80, 8.0, front - 0.1, front + 0.1, blk, { all: true }); k.box(x0 - 0.1, x1 + 0.1, 7.80, 8.0, back - 0.1, back + 0.1, blk, { all: true });
      // the roof: a shallow curve, pale underneath, with a gutter edge
      var A = [], B = []; for (i = 0; i <= 6; i++) { var t = i / 6, o = -0.55 + t * 6.2, y = 8.02 + 0.62 * Math.sin(t * 2.6 + 0.27); A.push([[x0 - 0.45, y + 0.10, o], [x1 + 0.45, y + 0.10, o]]); B.push([[x0 - 0.45, y, o], [x1 + 0.45, y, o]]); } k.loft(A, blk, { closed: false, flip: true }); k.loft(B, M.paint("#9a9d9a", { rough: 0.7, grime: 0.1 }), { closed: false }); [x0 - 0.45, x1 + 0.45].forEach(function (u) { for (i = 0; i < 6; i++) { var a = A[i][0], b = A[i + 1][0], c = [[u, a[1] - 0.16, a[2]], [u, b[1] - 0.16, b[2]], [u, b[1] + 0.02, b[2]], [u, a[1] + 0.02, a[2]]]; if (u < 1) k.face(c[0], c[1], c[2], c[3], blk); else k.face(c[1], c[0], c[3], c[2], blk); } }); k.box(x0 - 0.45, x1 + 0.45, 8.10, 8.32, 5.62, 5.70, blk, { all: true });
      k.box(1.4, 11.7, 8.51, 8.66, 2.35, 2.65, blk, { all: true }); k.box(1.5, 11.6, 8.46, 8.51, 2.38, 2.62, lampM, { all: true });
      // a bench with arms, a leaning rail
      for (i = 0; i < 6; i++) k.box(1.0, 7.9, 1.50, 1.58, 0.84 + i * 0.225, 1.00 + i * 0.225, steel, { all: true }); [1.5, 4.45, 7.4].forEach(function (u) { k.box(u - 0.08, u + 0.08, 1.42, 1.495, 0.86, 2.10, blk, { all: true }); }); k.box(1.0, 7.9, 2.15, 2.75, 0.66, 0.72, steel, { all: true }); [1.5, 4.45, 7.4].forEach(function (u) { k.box(u - 0.06, u + 0.06, 0.05, 1.5, 1.0, 1.9, blk, { all: true }); k.rod([u, 1.44, 0.86], [u, 1.9, 0.60], 0.045, blk, { n: 4 }); k.rod([u, 1.9, 0.60], [u, 2.70, 0.60], 0.045, blk, { n: 4 }); }); [2.95, 5.95].forEach(function (u) { k.tube([[u, 1.55, 0.95], [u, 2.15, 1.0], [u, 2.2, 1.9], [u, 1.55, 2.05]], 0.045, blk, { n: 4 }); });
    });
    // glass, with a line of etched dashes at eye height so nobody walks into it
    [[x0, 4.48], [4.48, 8.62], [8.62, x1]].forEach(function (b) { k.face([b[0] + 0.11, 0.76, back], [b[1] - 0.11, 0.76, back], [b[1] - 0.11, 7.10, back], [b[0] + 0.11, 7.10, back], glass, { blend: true }); }); [x0, x1].forEach(function (u) { k.face([u, 0.76, back + 0.11], [u, 0.76, front - 0.11], [u, 7.10, front - 0.11], [u, 7.10, back + 0.11], glass, { blend: true }); });
    k.group(function () { for (i = 0; i < 17; i++) if (i !== 8) k.box(0.62 + i * 0.47, 0.88 + i * 0.47, 4.72, 4.80, back + 0.004, back + 0.012, etch); for (i = 0; i < 8; i++) [x0, x1].forEach(function (u) { k.box(u - 0.006, u + 0.006, 4.72, 4.80, 0.75 + i * 0.48, 1.0 + i * 0.48, etch, { all: true }); }); });
    // the map: streets, a river and a few colored routes, lit from behind
    k.box(9.05, 12.35, 2.75, 6.75, back + 0.02, back + 0.24, blk, { all: true }); k.sign({ u: 9.2, y: 2.9, w: 3.0, h: 3.7, o: back + 0.24, thick: 0.01, res: 54, power: 0.34, halo: 0, back: "#cfcabb", color: "#d9d2bf", draw: function (c, w, h) {
      c.fillStyle = "#cdc8b8"; c.fillRect(0, 0, w, h); c.fillStyle = "#2c3a46"; c.fillRect(0, 0, w, h * 0.10); c.strokeStyle = "#a9a493"; c.lineWidth = w * 0.006; for (var a = 0; a < 13; a++) { c.beginPath(); c.moveTo(w * (0.04 + a * 0.077), h * 0.13); c.lineTo(w * (0.04 + a * 0.077), h * 0.80); c.stroke(); c.beginPath(); c.moveTo(w * 0.04, h * (0.14 + a * 0.054)); c.lineTo(w * 0.96, h * (0.14 + a * 0.054)); c.stroke(); }
      c.lineJoin = c.lineCap = "round"; c.strokeStyle = "#8fa7b3"; c.lineWidth = w * 0.05; c.beginPath(); c.moveTo(w * 0.24, h * 0.13); c.bezierCurveTo(w * 0.10, h * 0.34, w * 0.40, h * 0.46, w * 0.22, h * 0.80); c.stroke(); [["#9c3d2e", [0.08, 0.30, 0.42, 0.30, 0.42, 0.62, 0.92, 0.62]], ["#2f6a4c", [0.50, 0.14, 0.50, 0.46, 0.80, 0.46, 0.80, 0.80]], ["#2f4f7c", [0.04, 0.68, 0.34, 0.68, 0.58, 0.41, 0.96, 0.41]], ["#b07a1f", [0.65, 0.14, 0.65, 0.73, 0.12, 0.73]]].forEach(function (r) { c.strokeStyle = r[0]; c.lineWidth = w * 0.016; c.beginPath(); for (var i = 0; i < r[1].length; i += 2) { if (i) c.lineTo(w * r[1][i], h * r[1][i + 1]); else c.moveTo(w * r[1][0], h * r[1][1]); } c.stroke(); c.fillStyle = "#e4dfd0"; for (i = 0; i < r[1].length; i += 2) { c.beginPath(); c.arc(w * r[1][i], h * r[1][i + 1], w * 0.013, 0, 7); c.fill(); } });
      c.fillStyle = "rgba(50,52,54,.6)"; for (a = 0; a < 6; a++) { c.fillRect(w * 0.08, h * (0.845 + a * 0.022), w * (0.34 - (a % 3) * 0.05), h * 0.008); c.fillRect(w * 0.54, h * (0.845 + a * 0.022), w * (0.36 - (a % 2) * 0.08), h * 0.008); } } });
    [2.8, 6.6, 10.4].forEach(function (u) { k.light(u, 8.30, 2.5, "#ffe9c8", 0.17, { r: 0.4 }); }); k.halo(6.6, 8.1, 2.8, 3.4, "#ffeccb", 0.05);
    // the flag that marks the stop
    k.group(function () { k.rod([14.25, 0, 4.9], [14.25, 9.35, 4.9], 0.07, steel, { n: 7, caps: true }); k.lathe([[0.2, 0.005], [0.08, 0.05]], 14.25, 4.9, steel, { n: 8 }); }); [0, 180].forEach(function (t) { k.at({ at: [14.25, 0, 4.9], turn: t }, function () { k.sign({ u: -0.55, y: 7.6, w: 1.1, h: 1.6, o: 0.075, thick: 0.03, res: 60, back: "#1f3f63", draw: function (c, w, h) { c.fillStyle = "#1f3d60"; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = "#cdd2d2"; c.lineWidth = w * 0.02; c.strokeRect(w * 0.045, w * 0.045, w * 0.91, h - w * 0.09); var x = w * 0.22, y = h * 0.14, W = w * 0.56, H = h * 0.40; c.fillRect(x, y, W, H); c.fillStyle = "#1f3d60"; c.fillRect(x + W * 0.10, y + H * 0.24, W * 0.80, H * 0.36); c.fillRect(x + W * 0.24, y + H * 0.07, W * 0.52, H * 0.09); [0.12, 0.70].forEach(function (e) { c.fillRect(x + W * e, y + H * 0.72, W * 0.18, H * 0.11); }); c.fillStyle = "#cdd2d2"; [0.08, 0.70].forEach(function (e) { c.fillRect(x + W * e, y + H * 0.98, W * 0.22, H * 0.12); }); c.font = "700 " + h * 0.135 + "px 'Roboto Condensed','Arial Narrow',Arial,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("BUS", w / 2, h * 0.71); c.fillText("STOP", w / 2, h * 0.86); } }); }); });
    k.spot("person", 2.2, 1.45, { pose: "sit", turn: 0 }); k.spot("person", 10.6, 3.3, { pose: "phone", turn: -25 });
  });

  // ---------- a big round planter, still going in the fall: grasses, mums, ivy over the edge
  model("sidewalk-planter", { w: 3.8, h: 5.3, d: 0 }, function (k) {
    k.plot = [-3, 7, -4, 5]; var pot = M.paint("#6f6a62", { rough: 0.92, grime: 0.7 }), u = 1.9, i, ivy = [M.leaf("#2d3d20"), M.leaf("#3a4a25"), M.leaf("#4a4f28")];
    k.group(function () { k.lathe([[1.12, 0], [1.18, 0.10], [1.12, 0.20], [1.30, 1.0], [1.52, 1.62], [1.70, 1.70], [1.74, 1.86], [1.70, 1.98], [1.54, 2.0], [1.50, 1.84]], u, 0, pot, { n: 18 }); k.lathe([[1.52, 1.86], [0, 1.94]], u, 0, M.paint("#1f1812", { rough: 1, grime: 0 }), { n: 10 }); });
    var fir = [M.leaf("#3b5433", { kind: "needle", sway: 0.15 }), M.leaf("#48613c", { kind: "needle", sway: 0.15 }), M.leaf("#2f462a", { kind: "needle", sway: 0.15 })]; k.lathe([[0.62, 1.95], [0.60, 2.5], [0.34, 3.5], [0.02, 4.5]], u, -0.1, M.paint("#0c120b", { rough: 1, grime: 0 }), { n: 7 });
    [[2.25, 0.86, 44], [2.75, 0.76, 40], [3.25, 0.60, 32], [3.72, 0.44, 24], [4.15, 0.28, 16], [4.52, 0.12, 9]].forEach(function (t) { k.leaves({ at: [u, t[0], -0.1], r: [t[1], 0.34, t[1]], n: t[2], size: 0.46, m: fir, shell: 0.85 }); });
    [[-0.95, 0.60, "#8a3420", "#a8522f"], [-0.12, 1.06, "#ad8230", "#c39a45"], [0.84, 0.80, "#76283a", "#913f54"], [1.15, -0.20, "#ad8230", "#98702a"], [-1.15, -0.45, "#76283a", "#8a3420"]].forEach(function (f) { var a = M.leaf(f[2], { kind: "small" }), b = M.leaf(f[3], { kind: "small" }); k.leaves({ at: [u + f[0], 2.10, f[1]], r: [0.44, 0.26, 0.42], n: 20, size: 0.27, m: [M.leaf("#38431f", { kind: "small" }), M.leaf("#2f3a1d", { kind: "small" })], shell: 0.8 }); k.leaves({ at: [u + f[0], 2.20, f[1]], r: [0.48, 0.36, 0.46], n: 46, size: 0.23, m: [a, b, a], shell: 1 }); });
    k.leaves({ at: [u, 1.84, 0], r: [1.66, 0.24, 1.66], n: 96, size: 0.30, m: ivy, shell: 1, keep: function (p) { var d = Math.hypot(p[0] - u, p[2]); return d > 1.40; } }); [[-1.30, 0.95], [0.45, 1.58], [1.46, 0.62], [-1.60, 0.1]].forEach(function (d, e) { k.leaves({ at: [u + d[0], 1.48 + e % 2 * 0.14, d[1]], r: [0.24, 0.50, 0.20], n: 22, size: 0.28, m: ivy, shell: 0.4 }); });
  });

  // ---------- two cafe tables, four chairs, and a heater to sit by
  function bistro(k, u, o, turn, m, q) {
    k.at({ at: [u, 0, o], turn: turn }, function () {
      [[-0.52, 0.48, -0.60, 0.62], [0.52, 0.48, 0.60, 0.62], [-0.50, -0.50, -0.62, -0.72], [0.50, -0.50, 0.62, -0.72]].forEach(function (l) { k.rod([l[2], 0, l[3]], [l[0], 1.50, l[1]], 0.038, m, { n: 4 }); }); k.lathe([[0.66, 1.48], [0.70, 1.51], [0.66, 1.56], [0, 1.54]], 0, 0, q && q.seat || m, { n: 12 }); k.tube([[-0.52, 1.50, -0.48], [-0.60, 2.2, -0.62], [-0.52, 2.72, -0.72], [-0.22, 2.92, -0.78], [0.22, 2.92, -0.78], [0.52, 2.72, -0.72], [0.60, 2.2, -0.62], [0.52, 1.50, -0.48]], 0.045, m, { n: 4 });
      [-0.24, 0, 0.24].forEach(function (x) { k.rod([x, 1.54, -0.58], [x, 2.90, -0.78], 0.028, m, { n: 3 }); }); k.lathe([[0.84, 0.62], [0.84, 0.66]], 0, -0.03, m, { n: 10 });
    });
  }
  model("cafe-set", { w: 10, h: 8.2, d: 0 }, function (k) {
    k.plot = [-6, 16, -7, 9]; var iron = blackM(0.42), top = M.paint("#6d6659", { rough: 0.35, grime: 0.2 }), steel = M.bronze("#74797c", { rough: 0.42 }), wood = M.boards("#5a4535", { h: 0.2 }), i;
    k.group(function () {
      [[2.55, 0.55], [7.45, 0.25]].forEach(function (t, e) {
        k.lathe([[0.72, 0], [0.70, 0.05], [0.16, 0.14], [0.085, 0.3], [0.085, 2.30], [0.24, 2.45]], t[0], t[1], iron, { n: 10 }); k.lathe([[1.10, 2.36], [1.14, 2.39], [1.14, 2.44], [1.10, 2.46], [0, 2.46]], t[0], t[1], e ? wood : top, { n: 18 });
        // a candle in a jar, glasses, a plate, a menu standing up
        k.lathe([[0.13, 2.47], [0.15, 2.52], [0.15, 2.76]], t[0] - 0.05, t[1], M.light("#ff9b3a", 0.75), { n: 8 }); k.lathe([[0.155, 2.46], [0.155, 2.56]], t[0] - 0.05, t[1], iron, { n: 8 }); k.light(t[0] - 0.05, 3.0, t[1], "#ff9d42", 0.013, { r: 0.12 }); k.halo(t[0] - 0.05, 2.68, t[1] + 0.2, 0.7, "#ff9d42", 0.12);
        k.lathe([[0.10, 2.47], [0.13, 2.86]], t[0] + 0.52, t[1] + 0.28, M.paint(e ? "#7a4a16" : "#a3711f", { rough: 0.12, grime: 0 }), { n: 8 }); k.lathe([[0.13, 2.86], [0, 2.86]], t[0] + 0.52, t[1] + 0.28, M.paint("#cfc4a8", { rough: 0.8, grime: 0 }), { n: 8 }); k.lathe([[0.09, 2.47], [0.11, 2.80]], t[0] - (e ? 0.30 : 0.55), t[1] + (e ? 0.62 : -0.22), M.paint("#46545a", { rough: 0.08, grime: 0 }), { n: 8 }); if (!e) { k.lathe([[0.22, 2.47], [0.36, 2.51], [0.20, 2.50], [0, 2.50]], t[0] + 0.1, t[1] + 0.62, M.paint("#b7b3a8", { rough: 0.3, grime: 0 }), { n: 12 }); k.ball([t[0] + 0.08, 2.53, t[1] + 0.62], [0.17, 0.07, 0.13], M.paint("#8a5a2a", { rough: 0.8 }), { n: 6 }); } else k.extrude([[-0.16, 2.46], [0.16, 2.46], [0, 2.98]], "u", t[0] - 0.62, t[0] - 0.16, M.paint("#a39a84", { rough: 0.8 }));
      });
      bistro(k, 0.95, 0.10, 68, iron); bistro(k, 4.05, 1.25, -118, iron); bistro(k, 5.95, 0.95, 116, iron, {}); bistro(k, 9.0, -0.10, -78, iron);
      // a denim jacket left over the back of one: shoulders on the top rail, the body hanging behind, sleeves down the sides
      k.at({ at: [9.0, 0, -0.10], turn: -78 }, function () {
        var den = M.cloth("#3f5163", { through: 0 }), dn2 = M.cloth("#374859", { through: 0 });
        k.loft([[1.72, -0.92, 0.60], [2.10, -0.95, 0.60], [2.60, -0.95, 0.60], [2.86, -0.92, 0.62], [2.99, -0.84, 0.64], [3.01, -0.75, 0.62], [2.92, -0.69, 0.58], [2.55, -0.62, 0.50]].map(function (r, e) { return [-1, -0.62, -0.22, 0.2, 0.62, 1].map(function (v, f) { return [v * r[2], r[0] - v * v * (e > 2 && e < 7 ? 0.07 : 0) + (f % 2 ? 0.02 : 0), r[1] - (e < 4 ? 0.05 * Math.cos(v * 5.2) + 0.03 : 0)]; }); }), den, { closed: false });
        [1, -1].forEach(function (z) { k.tube([[z * 0.56, 2.90, -0.86], [z * 0.69, 2.66, -0.90], [z * 0.72, 2.20, -0.92], [z * 0.70, 1.72, -0.84 - z * 0.05]], function (t) { return 0.13 - 0.03 * t; }, dn2, { n: 6 }); });
      });
      // the heater: tank in a drum, a post, a glowing screen under a wide dish
      var hx = 5.0, ho = -1.75; k.lathe([[0.82, 0], [0.82, 0.12], [0.70, 0.16], [0.70, 2.55], [0.62, 2.68], [0.16, 2.74], [0.12, 2.9], [0.10, 6.22], [0.37, 6.31]], hx, ho, steel, { n: 14 }); k.lathe([[0.36, 6.30], [0.40, 6.36], [0.40, 6.46]], hx, ho, iron, { n: 12 }); k.lathe([[0.33, 6.46], [0.35, 6.9], [0.32, 7.30]], hx, ho, M.light("#ff5a17", 0.85), { n: 12 }); for (i = 0; i < 8; i++) { var g = i / 8 * 6.2832; k.rod([hx + Math.sin(g) * 0.365, 6.44, ho + Math.cos(g) * 0.365], [hx + Math.sin(g) * 0.34, 7.32, ho + Math.cos(g) * 0.34], 0.018, iron, { n: 3 }); }
      k.lathe([[0.40, 7.30], [0.31, 7.45], [0.07, 7.54], [0.06, 7.86]], hx, ho, steel, { n: 10 }); k.lathe([[0.10, 7.88], [0.90, 7.74], [1.40, 7.52], [1.42, 7.46]].reverse(), hx, ho, M.bronze("#85898b", { rough: 0.4 }), { n: 18 }); k.lathe([[0.12, 7.84], [0.90, 7.70], [1.40, 7.47]], hx, ho, M.paint("#5f5a55", { rough: 0.6, grime: 0.2 }), { n: 18 }); k.box(hx - 0.12, hx + 0.12, 5.7, 6.15, ho + 0.08, ho + 0.26, iron, { all: true });
    });
    k.light(5.0, 6.7, -1.75, "#ff6a22", 0.10, { r: 0.35 }); k.halo(5.0, 6.9, -1.3, 1.3, "#ff5e1a", 0.09);
  });

  // ---------- a pole and its run of bulbs; the next one stands 16 feet to the right
  model("string-light-pole", { w: 16, h: 14.2, d: 0 }, function (k) {
    k.plot = [-8, 26, -10, 12]; var iron = blackM(0.45), u = 0.9, box = M.boards("#4d3a28", { h: 0.42, wear: 0.6 }), i, m = M.light("#ffb765", 2.6);
    k.group(function () {
      k.box(u - 0.85, u + 0.85, 0.08, 1.72, -0.85, 0.85, box, { all: true }); [[-0.9, -0.9], [0.8, -0.9], [-0.9, 0.8], [0.8, 0.8]].forEach(function (c) { k.box(u + c[0], u + c[0] + 0.1, 0, 1.80, c[1], c[1] + 0.1, iron, { all: true }); }); k.box(u - 0.92, u + 0.92, 1.72, 1.82, -0.92, 0.92, iron, { all: true }); k.box(u - 0.78, u + 0.78, 1.80, 1.84, -0.78, 0.78, M.paint("#1f1812", { rough: 1, grime: 0 }));
      k.lathe([[0.15, 1.8], [0.13, 2.1], [0.10, 13.5]], u, 0, iron, { n: 8 }); k.lathe([[0.10, 13.48], [0.15, 13.60], [0.07, 13.70], [0.16, 13.86], [0.02, 14.04]], u, 0, iron, { n: 8 }); k.rod([u, 13.3, 0], [u + 0.34, 13.24, 0], 0.03, iron, { n: 4 });
      // the wire hangs in one long curve, bulbs on short drops, a little uneven
      var p = [], n = 12, W = 16; for (i = 0; i <= n * 2; i++) { var t = i / (n * 2); p.push([u + t * W, 13.25 - 1.35 * 4 * t * (1 - t), 0]); } k.tube(p, 0.022, iron, { n: 3, caps: false });
      for (i = 0; i < n; i++) { var q = p[i * 2 + 1], d = k.between(-0.05, 0.05); k.rod([q[0], q[1], 0], [q[0] + d, q[1] - 0.24, 0], 0.045, iron, { n: 4 }); k.ball([q[0] + d, q[1] - 0.40, 0], [0.105, 0.155, 0.105], m, { n: 8 }); k.halo(q[0] + d, q[1] - 0.40, 0.1, 0.55, "#ffb060", 0.10); }
    });
    [3.6, 6.3, 9, 11.7, 14.4].forEach(function (x) { var t = (x - u) / 16; k.light(x, 13.25 - 5.4 * t * (1 - t) - 0.5, 0, "#ffb765", 0.17, { r: 0.6 }); });
    k.leaves({ at: [u, 2.25, 0], r: [0.80, 0.52, 0.80], n: 64, size: 0.34, m: [M.leaf("#2f3d22"), M.leaf("#465026"), M.leaf("#5d4a25")], shell: 0.7 });
  });

  // ---------- Dubuque Street since 2024: two tall black posts at the curb and between them a long cable of white globes a foot across
  model("globe-string", { w: 80, h: 23, d: 0 }, function (k) {
    k.plot = [-8, 88, -10, 12]; var iron = blackM(0.45), m = M.light("#fff1dc", 2.1), S = 78, n = 15, p = [], i, t;
    function y(t) { return 21.8 - 3.4 * 4 * t * (1 - t); }
    k.group(function () {
      [1, 79].forEach(function (u) { k.box(u - 0.38, u + 0.38, 0, 22.4, -0.38, 0.38, iron, { all: true }); k.box(u - 0.5, u + 0.5, 0, 0.9, -0.5, 0.5, iron, { all: true }); });
      for (i = 0; i <= 30; i++) { t = i / 30; p.push([1 + t * S, y(t), 0]); } k.tube(p, 0.035, iron, { n: 4, caps: false });
      for (i = 0; i < n; i++) { t = (i + 0.5) / n; k.rod([1 + t * S, y(t), 0], [1 + t * S, y(t) - 0.4, 0], 0.09, iron, { n: 5 }); k.ball([1 + t * S, y(t) - 0.88, 0], 0.5, m, { n: 12 }); k.halo(1 + t * S, y(t) - 0.88, 0.1, 1.5, "#ffe9c8", 0.14); }
    });
    [0.1, 0.3, 0.5, 0.7, 0.9].forEach(function (t) { k.light(1 + t * S, y(t) - 1.2, 0, "#ffeed4", 0.3, { r: 0.8 }); });
  });

  // ---------- a striped barricade for a closed street
  model("barricade", { w: 8.2, h: 6.9, d: 0 }, function (k) {
    k.plot = [-3, 11, -5, 6]; var post = steelM(), u = [1.35, 6.85], amber = M.light("#ff9a1c", 1.7, { blink: 25 }), blk = blackM(0.6), sand = M.cloth("#4a4438", { through: 0 }), i;
    function stripes(flip) { return function (c, w, h) { c.fillStyle = "#c3c5c0"; c.fillRect(0, 0, w, h); c.fillStyle = "#b8501a"; var s = h * 0.92; for (var x = -h * 2; x < w + h * 2; x += s * 2) { c.beginPath(); if (flip) { c.moveTo(x, 0); c.lineTo(x + s, 0); c.lineTo(x + s + h, h); c.lineTo(x + h, h); } else { c.moveTo(x, h); c.lineTo(x + s, h); c.lineTo(x + s + h, 0); c.lineTo(x + h, 0); } c.fill(); } c.fillStyle = "rgba(40,34,28,.16)"; for (x = 0; x < 9; x++) c.fillRect((x * 0.137 % 1) * w, (x * 0.37 % 1) * h, w * 0.035, h * 0.12); }; }
    k.group(function () {
      u.forEach(function (x) { k.box(x - 0.08, x + 0.08, 0.16, 5.15, -0.08, 0.08, post, { all: true }); k.box(x - 0.08, x + 0.08, 0, 0.16, -2.3, 2.3, post, { all: true }); [1, -1].forEach(function (z) { k.rod([x, 0.12, z * 1.15], [x, 1.25, z * 0.08], 0.045, post, { n: 4 }); k.loft([[-0.92, 0.06, 0.08, 0.20], [-0.80, 0, 0.24, 0.40], [-0.50, 0, 0.35, 0.48], [-0.20, 0.03, 0.36, 0.46], [0.22, 0.04, 0.36, 0.45], [0.52, 0, 0.33, 0.48], [0.82, 0, 0.22, 0.40], [0.93, 0.06, 0.08, 0.20]].map(function (r) { return [[-1, 0], [-0.92, 0.6], [-0.4, 1], [0.4, 1], [0.92, 0.6], [1, 0]].map(function (p) { return [x + r[0], r[1] + p[1] * r[2], z * 1.74 + p[0] * r[3] + r[0] * 0.08]; }); }), sand, { caps: true }); }); });
      [1.15, 2.75, 4.35].forEach(function (y) { k.box(0.1, 8.1, y, y + 0.70, -0.13, -0.085, M.paint("#a9aba6", { rough: 0.6 }), { all: true }); k.box(0.1, 8.1, y, y + 0.70, 0.085, 0.13, M.paint("#a9aba6", { rough: 0.6 }), { all: true }); });
      // two flashers on top
      u.forEach(function (x) { k.box(x - 0.20, x + 0.20, 5.15, 5.75, -0.15, 0.15, M.paint("#8d6a1a", { rough: 0.6 }), { all: true }); [0, 180].forEach(function (t) { k.at({ at: [x, 6.08, 0], turn: t }, function () { k.at({ lean: 90 }, function () { k.lathe([[0.34, 0.02], [0.34, 0.12], [0.28, 0.14]], 0, 0, blk, { n: 14 }); k.lathe([[0.29, 0.13], [0.17, 0.20], [0, 0.22]], 0, 0, amber, { n: 14 }); }); }); }); k.halo(x, 6.08, 0.35, 0.85, "#ff9420", 0.14, 25); });
    });
    [0, 180].forEach(function (t) { k.at({ at: [4.1, 0, 0], turn: t }, function () { [1.15, 2.75, 4.35].forEach(function (y, e) { k.sign({ u: -4.0, y: y, w: 8.0, h: 0.70, o: 0.134, thick: 0, back: "#a9aba6", draw: stripes(!!t) }); }); k.sign({ u: -2.0, y: 2.18, w: 4.0, h: 1.95, o: 0.145, thick: 0.03, res: 60, back: "#c3c5c0", rim: post, draw: function (c, w, h) { c.fillStyle = "#c3c5c0"; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = "#17181a"; c.lineWidth = h * 0.025; c.strokeRect(h * 0.05, h * 0.05, w - h * 0.10, h * 0.90); c.font = "700 " + h * 0.36 + "px 'Roboto Condensed','Arial Narrow',Arial,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("ROAD", w / 2, h * 0.30); c.fillText("CLOSED", w / 2, h * 0.70); } }); }); });
  });

  // ---------- an iron cover in the street with steam coming through
  model("manhole-steam", { w: 2.6, h: 0.1, d: 0 }, function (k) {
    k.plot = [-3, 6, -3, 3]; var u = 1.3, iron = M.paint("#141414", { rough: 0.75, grime: 0.4 });      // painted darker than iron is: a thing lying on the road gets more of the lamps than the road does
    k.group(function () { k.lathe([[1.26, 0.012], [1.22, 0.035], [1.10, 0.036]], u, 0, M.paint("#161514", { rough: 0.8, grime: 0.4 }), { n: 24 }); k.lathe([[1.10, 0.036], [1.09, 0.018], [1.06, 0.018], [1.05, 0.038], [0, 0.04]], u, 0, iron, { n: 24 }); });
    k.sign({ u: 0, y: 0, w: 2.1, h: 2.1, cut: true, res: 60, color: "#1c1b1a", cell: 9, plane: function (a, b) { return [u - 1.05 + a, 0.052, 1.05 - b]; }, draw: function (c, w, h) {
      var x = w / 2, i, j; c.translate(x, x); c.strokeStyle = "rgba(37,35,33,.9)"; c.lineWidth = w * 0.018; [0.97, 0.80].forEach(function (r) { c.beginPath(); c.arc(0, 0, x * r, 0, 7); c.stroke(); }); for (i = 0; i < 36; i++) { var g = i / 36 * 6.2832; c.beginPath(); c.moveTo(Math.cos(g) * x * 0.83, Math.sin(g) * x * 0.83); c.lineTo(Math.cos(g) * x * 0.93, Math.sin(g) * x * 0.93); c.stroke(); }
      for (i = -7; i <= 7; i++) for (j = -7; j <= 7; j++) { var a = i * x * 0.105, b = j * x * 0.105, d = Math.hypot(a, b); if (d > x * 0.74) continue; if (i % 3 === 0 && j % 3 === 0) { c.fillStyle = "rgba(2,2,2,.95)"; c.beginPath(); c.arc(a, b, x * 0.036, 0, 7); c.fill(); } else { c.fillStyle = "rgba(41,39,36,.9)"; c.fillRect(a - x * 0.030, b - x * 0.030, x * 0.060, x * 0.060); } } } });
    k.smoke(u - 0.3, 0.1, 0.1, 0.8); k.smoke(u + 0.4, 0.1, -0.2, 1.1); [[0, 0.4, 0.9, 0.034], [0.12, 1.1, 1.1, 0.026], [-0.06, 2.0, 1.4, 0.016]].forEach(function (h) { k.halo(u + h[0], h[1], 0, h[2], "#a9a49a", h[3]); });
  });
})();
