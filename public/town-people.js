// The people of Iowa City on a cold fall night: walking, talking, waiting at a bar door, up for the game. Each one is a set of bones
// put in a pose, with the body and the clothes laid over them as skins of small faces. The game picks everybody's colors (M.dye) and
// swings the arms and legs, so an arm or a leg is always a closed piece of its own that starts inside the body.
//
// Everybody faces the viewer (+o). "left" is the viewer's left (u below 0). The bones are for somebody 5.9 ft tall: knees 1.75, hips
// 3.1, shoulders 4.75. People who do not walk are made taller or shorter as a whole.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of, PI = Math.PI;

  // ---------- small sums
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function unit(a) { var l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function soft(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function far(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z) > 1e-5; }
  function mean(r) { return mul(r.reduce(add, [0, 0, 0]), 1 / r.length); }
  function across(v, d) { return unit(sub(v, mul(d, dot(v, d)))); }          // the part of v square to d

  // Turned, leaned and rolled the way k.at does it (degrees): three columns, where u, y and o end up.
  function rot(turn, lean, roll) {
    var a = (turn || 0) * PI / 180, b = (lean || 0) * PI / 180, c = -(roll || 0) * PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(function (v) { var u = v[0] * cc - v[1] * sc, y = v[0] * sc + v[1] * cc, o = v[2], y2 = y * cb - o * sb, o2 = y * sb + o * cb; return [u * ca + o2 * sa, y2, -u * sa + o2 * ca]; });
  }
  function by(R, v) { return add(add(mul(R[0], v[0]), mul(R[1], v[1])), mul(R[2], v[2])); }
  function go(F, v) { return add(F.q, by(F.R, sub(v, F.p))); }              // F: {p: a point at rest, q: where it has moved to, R: how it has turned}
  function joint(A, C, a, b, pole) {                       // where the elbow or knee is between A and C, bones a and b long, bent toward pole
    var d = sub(C, A), l = Math.min(len(d), a + b - 0.002), e = unit(d), x = (a * a - b * b + l * l) / (2 * l); return add(add(A, mul(e, x)), mul(across(pole, e), Math.sqrt(Math.max(0, a * a - x * x))));
  }

  // ---------- what things are made of. {part, limb, loose} is something the game colors; tone, 0 to 1, makes it a little darker or lighter
  var DYES = {};
  function wear(part, limb, loose) { return { part: part, limb: limb || 0, loose: loose === undefined ? 1 : loose }; }
  function tint(hex, rough) { return { hex: hex, rough: rough === undefined ? 0.9 : rough }; }      // a color of our own, that takes a tone the same way
  function stuff(m, tone, sway) {                          // what was picked is kept with m, by number
    if (!m.hex && !m.part) return m; var t = tone === undefined ? 0.71 : tone < 0 ? 0 : tone > 1 ? 1 : tone, s = sway ? Math.round(Math.abs(sway) * 20) * 3 + (sway > 0 ? 1 : 2) : 0, i = s * 15 + Math.round(t * (m.hex ? 7 : 14)), kept = m.kept || (m.kept = []); return kept[i] || (kept[i] = picked(m, tone, sway));
  }
  function picked(m, tone, sway) {                         // sway: how far cloth that hangs over the legs goes with them, + with the left one, - with the right
    if (m.hex) { var g = Math.round((tone === undefined ? 0.71 : clamp(tone, 0, 1)) * 7), id = m.hex + m.rough + "/" + g, p = DYES[id]; if (p) return p; p = DYES[id] = M.paint(m.hex, { rough: m.rough, grime: 0.12 }); p.c = p.alb = mul(p.c, 0.82 + 0.36 * g / 7); return p; }
    if (!m.part) return m; var limb = m.limb, loose = m.loose, t = Math.round((tone === undefined ? 0.71 : clamp(tone, 0, 1)) * 14), key, d;
    if (sway) { limb = sway > 0 ? 1 : 2; loose = Math.round(Math.abs(sway) * 20) / 20; if (!loose) limb = 0; } key = m.part + limb + "/" + loose + "/" + t; d = DYES[key]; if (d) return d;
    d = DYES[key] = M.dye(m.part, { limb: limb, loose: loose }); d.c = [t * t / 196, t * t / 196, t * t / 196]; return d;
  }

  // ---------- a skin over rows of points
  // Each row is a ring with the same number of points (or a strip, with open: true); a row of one point closes an end. m: what it is made of, or
  // function (row, column) for each patch. hard: rows where it turns a sharp corner. front: the column a coat's zip runs down. tone, sway: function
  // (row, column) at each corner. core: a point behind an open strip. level: 0 to 1, how much of its up and down slant shows in the light.
  function skin(k, R, m, o) {
    o = o || {}; var n = R.length, w = Math.max.apply(null, R.map(function (r) { return r.length; })), q = o.open ? w - 1 : w, i, j, N = [], sum = 0, mid = R.map(mean), core = o.core || mean(mid), hard = {}, seen = [], kinds = [], UV = [], down = 0, shift = o.shift || 0;
    (o.hard || []).forEach(function (h) { hard[h < 0 ? n + h : h] = 1; });
    function at(i, j) { return R[i].length === 1 ? R[i][0] : R[i][j % w]; }
    function put(i, j, e, v) { var c = N[i][R[i].length === 1 ? 0 : j % w]; c = c[hard[i] ? e : 0]; c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; }
    for (i = 0; i < n; i++) {                              // how far round and how far along each corner is, so folds in the cloth run on from patch to patch
      N.push([]); if (i) down += len(sub(mid[i], mid[i - 1])); var c = 0, row = [0]; for (j = 0; j < w; j++) { N[i].push([[0, 0, 0], [0, 0, 0]]); c += len(sub(at(i, j + 1), at(i, j))); row.push(c); }
      UV.push(row.map(function (v) { var x = v - row[o.front || 0]; if (o.meet) return [Math.min(v, c - v) + shift, down]; if (o.open) return [x + shift, down]; x = c > 0 ? (x + c) % c : 0; return [Math.min(x, c - x) + shift, down + 0.2 * Math.sin(c > 0 ? x / c * 2 * PI : 0) * Math.min(1, c / 2)]; }));
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < q; j++) { var a = at(i, j), b = at(i, j + 1), d = at(i + 1, j + 1), e = at(i + 1, j), v = cross(sub(d, a), sub(e, b)); put(i, j, 1, v); put(i, j + 1, 1, v); put(i + 1, j + 1, 0, v); put(i + 1, j, 0, v); var x = o.open ? core : j ? x : mix(mid[i], mid[i + 1], 0.5); sum += v[0] * ((a[0] + b[0] + d[0] + e[0]) * 0.25 - x[0]) + v[1] * ((a[1] + b[1] + d[1] + e[1]) * 0.25 - x[1]) + v[2] * ((a[2] + b[2] + d[2] + e[2]) * 0.25 - x[2]); }
    if (o.meet) N.forEach(function (r) { if (r.length > 1) [0, 1].forEach(function (e) { r[0][e] = r[w - 1][e] = add(r[0][e], r[w - 1][e]); }); });
    var f = (o.flip ? -sum : sum) < 0 ? -1 : 1;
    function corner(i, j, side, mm) {
      var one = R[i].length === 1, h = hard[i] ? side : 0, id = kinds.indexOf(mm), key; j = o.open ? j : j % w; if (id < 0) id = kinds.push(mm) - 1; key = ((id * n + i) * (w + 1) + (one ? w : j)) * 2 + h; if (seen[key] !== undefined) return seen[key];
      var v = unit(N[i][one ? 0 : j][h]); if (o.level !== undefined) v = unit([v[0], v[1] * o.level, v[2]]); return seen[key] = k.vert(at(i, j), mul(v, f), stuff(mm, o.tone && o.tone(i, j), o.sway && o.sway(i, j)), UV[i][j]);
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < q; j++) {
      var mm = typeof m === "function" ? m(i, j) : m; if (!mm) continue; var A = corner(i, j, 1, mm), B = corner(i, j + 1, 1, mm), D = corner(i + 1, j + 1, 0, mm), E = corner(i + 1, j, 0, mm);
      var a1 = at(i, j), b1 = at(i, j + 1), d1 = at(i + 1, j + 1), e1 = at(i + 1, j);
      if (R[i].length > 1 && far(a1, b1) && far(b1, d1)) { if (f > 0) k.tri(A, B, D); else k.tri(A, D, B); } if (R[i + 1].length > 1 && far(d1, e1) && far(e1, a1)) { if (f > 0) k.tri(A, D, E); else k.tri(A, E, D); }
    }
  }
  // An oval of points round c: a half as wide, f deep in front, b behind; e: 2 is round, 3 is boxy; tilt lifts the back of it. ang: degrees round from the front
  function oval(c, a, f, b, ang, e, tilt) {
    var g = 2 / (e || 2); return ang.map(function (d) { var s = Math.sin(d * PI / 180), t = Math.cos(d * PI / 180), x = Math.pow(Math.abs(s), g) * (s < 0 ? -a : a), z = Math.pow(Math.abs(t), g) * (t < 0 ? -b : f); return [c[0] + x, c[1] - z * (tilt || 0), c[2] + z]; });
  }
  function even(n, from) { var o = []; for (var i = 0; i < n; i++) o.push((from || 0) + i * 360 / n); return o; }
  // Rings down a limb that bends once, from A by way of B to C. prof: [[t, side, front, back, lift], ...]; t is 0 at A, 1 at B, 2 at C. fold: 1 if it folds to
  // the front (an arm), -1 to the back (a leg). fw: the way its front faces when it is straight
  function limb(A, B, C, fw, fold, prof, n) {
    var ab = unit(sub(B, A)), bc = unit(sub(C, B)), side = unit(add(cross(ab, bc), mul(cross(ab, mul(fw, fold)), 0.16))), ang = even(n);
    function on(t) { return t < 1 ? add(A, mul(sub(B, A), t)) : add(B, mul(sub(C, B), t - 1)); }
    return prof.map(function (p) {
      var t = p[0], d = unit(mix(ab, bc, soft(0.72, 1.28, t))), x = mul(cross(side, d), fold), c = on(t), r = Math.max(0, 1 - Math.abs(t - 1) / 0.3); if (r) c = add(c, mul(sub(mix(on(0.7), on(1.3), 0.5), B), r * r * 0.4));
      return ang.map(function (g) { var s = Math.sin(g * PI / 180), q = Math.cos(g * PI / 180); return add(add(add(c, mul(side, s * p[1])), mul(x, q * (q > 0 ? p[2] : p[3]))), mul(d, -q * (p[4] || 0))); });
    });
  }
  // A strap, a string, a lock of hair: a soft tube through these points. r: [across, thick] at each, or one pair for all; flat: the way its thin side faces
  function strand(k, pts, r, flat, m, o) {
    o = o || {}; var n = o.n || 4, ang = even(n, n === 4 ? 45 : 0), R = pts.map(function (p, i) { var d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), z = across(typeof flat[0] === "number" ? flat : flat[i], d), x = cross(d, z), q = typeof r[0] === "number" ? r : r[i]; if (!q[0]) return [p]; var e = o.rag && i === pts.length - 1 ? o.rag : 0; return ang.map(function (g, j) { return add(add(p, mul(d, e * [0.9, -0.5, 0.35, -0.9, 0.1, 0.6, -0.4][j % 7])), add(mul(x, Math.sin(g * PI / 180) * q[0]), mul(z, Math.cos(g * PI / 180) * q[1]))); }); });
    if (o.shut !== false) { if (R[0].length > 1) R.unshift([mean(R[0])]); if (R[R.length - 1].length > 1) R.push([mean(R[R.length - 1])]); } skin(k, R, m, { tone: o.tone, shift: 1, sway: o.sway });
  }

  // ---------- the bones
  // q.hip, q.chest: {at, turn, lean, roll}; q.head: {turn, nod, tilt}; q.arm: [left, right] of {to: the wrist, pole: the way the elbow points, shrug}; q.leg: [left, right] of {at: where the
  // foot stands, turn, pitch, pole}. Left out, everything hangs as it does when somebody stands up straight.
  function bones(k, q) {
    var g = q.girl, P = { k: k, q: q, girl: g, walk: q.walk, sj: q.sj || (g ? 0.52 : 0.60), hj: q.hj || (g ? 0.275 : 0.27), hs: q.hs || (g ? 0.94 : 1), few: q.few, flip: q.flip, skin: q.skin || wear("skin"), hair: q.hair || wear("hair"), eye: q.eye || (g ? 5.49 : 5.53), arm: [], leg: [] }, h = q.hip || {}, c = q.chest || {}, e = q.head || {}, up = g ? 1.00 : 1.06, fo = g ? 0.85 : 0.90;
    P.pel = { p: [0, 3.1, 0], q: h.at || [0, 3.1, 0], R: rot(h.turn, h.lean, h.roll) };
    P.che = { p: [0, 4.35, -0.03], R: rot(c.turn, c.lean, c.roll) }; P.che.q = add(add(P.pel.q, by(rot(((h.turn || 0) + (c.turn || 0)) / 2, ((h.lean || 0) + (c.lean || 0)) / 2, ((h.roll || 0) + (c.roll || 0)) / 2), [0, 1.25, -0.03])), c.shift || [0, 0, 0]);
    P.hea = { p: [0, 5.24, -0.01], R: rot(e.turn, e.nod, e.tilt) }; P.hea.q = add(go(P.che, P.hea.p), e.shift || [0, 0, 0]);
    P.body = function (v) { return mix(go(P.pel, v), go(P.che, v), soft(3.2, 4.15, v[1])); };      // a point on somebody standing straight, moved to where the pose puts it
    P.up = function (v) { return go(P.che, v); }; P.neck = function (v) { return mix(go(P.che, v), go(P.hea, v), soft(4.96, 5.28, v[1])); };
    P.face = function (v) { return go(P.hea, [v[0] * P.hs, P.eye + v[1] * P.hs, 0.07 + v[2] * P.hs]); };      // the head: from between the ears, at the height of the eyes; the chin is at y -0.39, the crown 0.40
    P.fall = function (v) { var a = P.face(v); return mix(go(P.che, [v[0], P.eye + v[1] * P.hs, 0.07 + v[2]]), a, soft(-0.52, -0.15, v[1])); };      // hair that starts on the head and comes to lie on the shoulders
    [0, 1].forEach(function (i) {
      var s = i ? 1 : -1, a = q.arm && q.arm[i] || {}, l = q.leg && q.leg[i] || {}, A = go(P.che, [s * P.sj, 4.75 + (a.shrug || 0), a.fore || 0]); if (a.free) A = [A[0], 4.75, 0]; var W = a.to || go(P.che, [s * (P.sj + (a.out === undefined ? 0.17 : a.out)), 4.75 - (up + fo) * (a.reach || 0.965), a.swing === undefined ? 0.17 : a.swing]);
      var d = sub(W, A); if (len(d) > up + fo - 0.01) W = add(A, mul(unit(d), up + fo - 0.01)); P.arm.push({ s: s, A: A, W: W, B: joint(A, W, up, fo, a.pole || [s * 0.45, 0, -1]), limb: !a.still && (q.walk || a.free) ? (q.flip ? 4 - i : 3 + i) : 0, loose: a.loose });
      var H = go(P.pel, [s * P.hj, 3.1, 0]), R = rot(l.turn === undefined ? s * 7 : l.turn, l.pitch, l.roll), G = l.at || [s * (q.walk ? 0.17 : 0.25), 0, 0], Q = add(G, by(R, [0, 0.28, -0.03]));
      P.leg.push({ s: s, A: H, C: Q, B: joint(H, Q, 1.35, 1.475, l.pole || add(R[2], mul(R[0], s * 0.10))), R: R, G: G, limb: q.walk ? (q.flip ? 2 - i : 1 + i) : 0, short: len(sub(Q, H)) - 2.825 });
    });
    return P;
  }

  // ---------- legs and feet
  var CUT = {                                              // how trousers hang: [t, side, front, back, lift] from the hip (0) by the knee (1) to the ankle (2)
    jeans: [[0.0, 0.270, 0.225, 0.352], [0.22, 0.298, 0.282, 0.365], [0.52, 0.254, 0.275, 0.268], [0.86, 0.208, 0.242, 0.204], [1.0, 0.198, 0.232, 0.190], [1.14, 0.190, 0.194, 0.210], [1.38, 0.186, 0.176, 0.230], [1.80, 0.166, 0.178, 0.176], [1.95, 0.182, 0.212, 0.222], [2.07, 0.176, 0.204, 0.242, 0.05]],
    slim: [[0.0, 0.262, 0.215, 0.342], [0.22, 0.284, 0.268, 0.345], [0.52, 0.228, 0.252, 0.240], [0.86, 0.180, 0.212, 0.175], [1.0, 0.171, 0.203, 0.162], [1.14, 0.163, 0.170, 0.183], [1.38, 0.162, 0.150, 0.208], [1.76, 0.130, 0.134, 0.148], [1.95, 0.142, 0.158, 0.186], [2.05, 0.140, 0.152, 0.206, 0.04]],
    legging: [[0.0, 0.268, 0.215, 0.350], [0.22, 0.286, 0.262, 0.335], [0.52, 0.222, 0.240, 0.232], [0.86, 0.163, 0.190, 0.154], [1.0, 0.154, 0.182, 0.142], [1.14, 0.146, 0.150, 0.162], [1.38, 0.152, 0.134, 0.198], [1.76, 0.104, 0.108, 0.126], [2.02, 0.092, 0.100, 0.108]],
    slacks: [[0.0, 0.276, 0.276, 0.360], [0.22, 0.304, 0.315, 0.368], [0.52, 0.270, 0.298, 0.290], [0.86, 0.230, 0.268, 0.230], [1.0, 0.220, 0.258, 0.216], [1.14, 0.213, 0.232, 0.224], [1.38, 0.205, 0.212, 0.232], [1.80, 0.190, 0.206, 0.202], [1.97, 0.198, 0.230, 0.232], [2.09, 0.190, 0.218, 0.250, 0.05]]
  };
  function upto(pr, t) { var i = 0; while (i < pr.length && pr[i][0] < t) i++; if (i >= pr.length) return pr; var a = pr[i - 1], b = pr[i], f = (t - a[0]) / (b[0] - a[0]); return pr.slice(0, i).concat([[t].concat([1, 2, 3].map(function (e) { return a[e] + (b[e] - a[e]) * f; }))]); }
  function legs(P, cut, o) {                               // o.only: which rows, for people farther off; to: stop short, inside a boot; under: the hem of a coat, the legs are thin where it hides them; floor: [y, o], the chair somebody sits on
    o = o || {}; var n = o.n || (P.few ? 6 : 8), k = P.k, only = o.only || (P.few ? [0, 1, 3, 5, 6, 8, 9] : null); P.leg.forEach(function (l) {
      var pr = CUT[cut] || cut, f = o.fat || 1; if (only) pr = pr.filter(function (p, i) { return only.indexOf(i) >= 0; }); if (o.to) pr = upto(pr, o.to); pr = pr.map(function (p) { return [p[0], p[1] * f, p[2] * f, p[3] * f, p[4]]; });
      if (o.under) { var tH = (3.1 - o.under) / 1.35 + 0.02, whole = pr; pr = pr.map(function (p) { return p[0] < tH - 0.12 ? [p[0], p[1] * 0.80, p[2] * 0.50, p[3] * 0.62] : p[0] < tH ? upto(whole, tH).pop() : p; }); }
      var R = limb(l.A, l.B, l.C, l.R[2], -1, pr, n), ts = pr.map(function (p) { return p[0]; }); if (o.floor) R.forEach(function (r) { r.forEach(function (p) { if (p[2] < o.floor[1] && p[1] < o.floor[0]) p[1] = o.floor[0]; }); }); R.unshift([add(l.A, mul(unit(sub(l.A, l.B)), 0.14))]); ts.unshift(-1); if (!o.to) { var e = R[R.length - 1], c = mean(e); R.push(e.map(function (p) { return add(mix(p, c, 0.25), [0, 0.07, 0]); })); ts.push(3); }
      skin(k, R, o.m || wear(o.part || "pants", l.limb), { hard: o.to ? [] : [-2], tone: o.tone || function (i, j) { var t = ts[i]; return t > 2.5 ? 0.1 : t < 0 ? 0.4 : (t < 0.75 ? 0.82 : t < 1.1 ? 0.95 : 0.66) - (j > n * 0.3 && j < n * 0.7 ? 0.14 : 0); } });
    });
  }
  function seat(P, o) {                                    // the hips and the seat of the trousers
    o = o || {}; var f = o.fat || 1, g = P.girl, R = [[2.74, 0.24, 0.175, 0.28], [2.90, 0.50, 0.275, 0.42], [3.12, g ? 0.565 : 0.545, 0.325, 0.445], [3.45, g ? 0.49 : 0.52, 0.335, 0.34]].map(function (r) { return oval([0, r[0], 0], r[1] * f, r[2] * f, r[3] * f, even(o.n || (P.few ? 6 : 8)), 2.2).map(P.body); }); R.unshift([P.body([0, 2.62, -0.02])]); if (o.floor) R.forEach(function (r) { r.forEach(function (p) { if (p[1] < o.floor[0]) p[1] = o.floor[0]; }); });
    skin(P.k, R, o.m || wear(o.part || "pants"), { level: 0.25, tone: function () { return 0.80; } });
  }
  // A shoe. o: {long: heel to toe, wide, tall, part, sole, heel}: rows from heel to toe, seven points each, flat underneath
  var LAST = {
    sneaker: [[-0.235, 0.088, 0.190], [-0.09, 0.124, 0.375], [0.10, 0.138, 0.355], [0.29, 0.160, 0.245], [0.48, 0.172, 0.195], [0.625, 0.140, 0.165], [0.685, 0.085, 0.120]],
    boot: [[-0.235, 0.098, 0.22], [-0.09, 0.132, 0.42], [0.10, 0.142, 0.40], [0.29, 0.160, 0.265], [0.48, 0.170, 0.215], [0.625, 0.142, 0.190], [0.69, 0.090, 0.135]],
    dress: [[-0.235, 0.080, 0.185], [-0.09, 0.114, 0.33], [0.10, 0.126, 0.315], [0.29, 0.145, 0.205], [0.48, 0.152, 0.150], [0.64, 0.110, 0.115], [0.72, 0.060, 0.085]]
  };
  function shoes(P, o) {
    o = o || {}; var L = o.long || (P.girl ? 0.84 : 0.97), wd = o.wide || (P.girl ? 0.86 : 1), tl = o.tall || 1, hl = o.heel || 0, rows = LAST[o.kind || "sneaker"], z = L / 0.96; var pick = o.only || (P.few ? [0, 1, 3, 5] : null); if (pick) rows = rows.filter(function (r, i) { return pick.indexOf(i) >= 0; });
    P.leg.forEach(function (l) {
      function at(x, y, r) { return add(l.G, by(l.R, [x, y + (hl ? hl * soft(0.38, 0.0, r) : 0), r * z])); }
      var R = rows.map(function (r) { var hw = r[1] * wd, h = r[2] * tl, x = -l.s * 0.022 * soft(0.2, 0.6, r[0]), b = 0.075 + (r[0] > 0.6 ? 0.02 : 0); return [[-hw * 0.90, 0], [-hw * 1.05, b], [-hw * 0.84, Math.max(b + 0.02, h * 0.74)], [0, h], [hw * 0.84, Math.max(b + 0.02, h * 0.74)], [hw * 1.05, b], [hw * 0.90, 0]].map(function (p) { return at(x + p[0], p[1], r[0]); }); });
      if (P.few) R = R.map(function (r) { return [r[0], r[2], r[3], r[4], r[6]]; });
      R.unshift([at(0, 0.10, rows[0][0] - 0.015)]); R.push([at(-l.s * 0.02, 0.07, rows[rows.length - 1][0] + 0.035)]); var up = o.m || wear(o.part || "shoes", l.limb), so = o.sole || up;
      skin(P.k, R, function (i, j) { return P.few ? up : j === 0 || j > 4 ? so : up; }, { tone: function (i, j) { return P.few ? (j === 0 || j === 4 ? 0.1 : 0.8) : j === 0 || j === 6 ? 0.05 : j === 1 || j === 5 ? 0.30 : 0.85; } });
      if (o.shaft) {                                       // the leg of a tall boot, up to o.shaft, standing a little away from the calf
        var Y = o.shaft, B2 = [0.126, 0.124, 0.158, 0.176].map(function (r, i) { var y = 0.17 + (Y - 0.17) * [0, 0.20, 0.66, 1][i], p = add(l.C, mul(unit(sub(l.B, l.C)), y - 0.28)); r *= o.shaftw || 1; return oval(p, r, r * 0.98, r * 1.10, even(7)); }), t2 = B2[3], c = mean(t2); B2.push(t2.map(function (p) { return add(mix(p, c, 0.22), [0, -0.07, 0]); })); skin(P.k, B2, up, { hard: [-2], shift: 1, tone: function (i) { return i > 3 ? 0 : 0.7; } });
      }
    });
  }

  // ---------- the body and what is worn on it
  var RIB = [180, -146, -112, -82, -50, -22, 0, 22, 50, 82, 112, 146];      // round the chest, from the middle of the back; the front is number 6
  var RIBZ = [180, -140, -100, -64, -30, 0, 30, 64, 100, 140];              // ten will do for most coats
  var RIBS = [180, -135, -95, -58, -22, 22, 58, 95, 135];                   // the same for somebody farther off
  // rows: [y, half width, front, back, boxy, tilt]. m: a wear() or a material; zip: true if it opens down the front; bust: how full the chest is; sway: true for a coat that hangs over walking legs
  function top(P, rows, m, o) {
    o = o || {}; var ang = o.ang || (o.zip ? RIBZ : P.few ? RIBS : RIB), rnd = P.k.rnd, cr = o.crumple === undefined ? (m.hex && !o.puff ? 0.030 : 0.012) : o.crumple, split = o.zip && o.sway === true; if (split) { ang = ang.filter(function (a) { return a >= 0; }); ang = ang.slice(1).concat([180]).concat(ang.slice(2).reverse().map(function (a) { return -a; })).concat([0]); }      // a long coat opens below its last button, and each half goes with its own leg
    var R = rows.map(function (r, i) {
      var low = o.sway ? soft(3.35, 2.95, r[0]) : 0, az = low ? ang.map(function (a) { var g = Math.abs(a); return g > 90 && g < 175 ? a + (a > 0 ? 12 : -12) * low : a; }) : ang;      // room behind for the leg that is left back in a stride
      var ring = oval([0, r[0], 0], r[1], r[2] + (o.puff && o.sway !== true ? 0.045 * low : 0), r[3] + 0.075 * low, az, r[4] || 2.35, r[5] || 0), soak = i && i < rows.length - 2 ? cr : 0; ring.forEach(function (p, j) { var g = Math.abs(ang[j]), a = 1 + (rnd() - 0.5) * 2 * soak; p[0] *= a; p[2] *= a; if (o.bust && g > 10 && g < 70) p[2] += o.bust * Math.exp(-Math.pow((r[0] - 4.26) / 0.21, 2)) * (g < 35 ? 1 : 0.62); if (o.shape) o.shape(p, r[0], ang[j]); }); if (split) { var e = ring[ring.length - 1] = ring[0].slice(); ring[0][0] -= 0.04 * low; ring[0][2] += 0.014 * low; e[0] += 0.04 * low; e[2] -= 0.012 * low; } ring = ring.map(o.move || P.body); if (!P.walk && !o.move && !P.q.sits && r[0] < 3.05) drape(P, ring, i ? 0.05 : -0.02); return ring; });
    if (o.puff) { o.hard = []; for (var h = 1; h < rows.length; h += 2) if (rows[h][0] <= o.puff + 0.01) o.hard.push(h); }
    skin(P.k, R, m, { open: o.open || split, meet: split, front: o.zip ? ang.indexOf(0) : 0, hard: o.hard || [1], shift: o.zip ? 0 : 1, sway: o.sway ? function (i, j) { var a = ang[j], g = Math.abs(a), right = split ? j < ang.length / 2 : a > 0; return (right !== !!P.flip ? -1 : 1) * (o.sway === true ? 0.80 : o.sway) * soft(3.30, Math.min(2.90, rows[0][0] + 0.45), rows[i][0]) * (g > 175 || (g < 5 && !split) ? 0 : 1); } : null,
      tone: o.tone || function (i, j) { var g = Math.abs(ang[j]), y = rows[i][0]; return (o.puff && i && y < o.puff + 0.01 ? (i % 2 ? -0.40 : 0.16) : 0) + (g > 70 && g < 125 && y < 4.62 ? 0.42 : 0.74) + (y > 4.7 ? 0.14 : 0) - (y < 3.0 ? 0.1 : 0) + (m.hex && !o.puff ? crease(i, j) : 0); } });
  }
  function crease(i, j) { return 0.42 * Math.sin(i * 2.3 + j * 1.9) * Math.cos(i * 0.9 - j * 2.2) - 0.06; }      // folds, in a color of our own (the game adds them to its own colors itself)
  function drape(P, ring, d) {                             // a coat lies over a leg that is put forward
    var c = mean(ring); ring.forEach(function (p) {
      var e = unit([p[0] - c[0], 0, p[2] - c[2]]), far = 0; P.leg.forEach(function (l) { var low = p[1] < l.B[1], a = low ? l.B : l.A, b = low ? l.C : l.B, f = clamp((a[1] - p[1]) / Math.max(0.05, a[1] - b[1]), 0, 1), q = mix(a, b, f), r = low ? 0.24 : 0.30 - 0.07 * f; far = Math.max(far, dot(sub(q, c), e) + r + d); });
      var now = Math.sqrt(Math.pow(p[0] - c[0], 2) + Math.pow(p[2] - c[2], 2)); if (now < far) { p[0] = c[0] + e[0] * far; p[2] = c[2] + e[2] * far; }
    });
  }
  function hem(rows, up, thin) { var r = rows[0], d = thin || 0.07; return [[r[0] + (up || 0.10), r[1] - d, r[2] - d, r[3] - d, r[4]]].concat(rows); }      // cloth turned up inside, so an edge has thickness
  var SLEEVE = {
    hoodie: [[0.02, 0.192, 0.188, 0.188], [0.16, 0.210, 0.205, 0.212], [0.45, 0.186, 0.188, 0.192], [0.82, 0.166, 0.160, 0.178], [1.0, 0.160, 0.146, 0.174], [1.22, 0.158, 0.154, 0.156], [1.76, 0.152, 0.154, 0.146], [1.87, 0.108, 0.110, 0.110], [2.0, 0.104, 0.104, 0.104]],
    coat: [[0.02, 0.200, 0.195, 0.195], [0.16, 0.222, 0.215, 0.222], [0.45, 0.200, 0.200, 0.205], [0.82, 0.182, 0.175, 0.194], [1.0, 0.178, 0.160, 0.192], [1.22, 0.174, 0.168, 0.174], [1.98, 0.160, 0.160, 0.160]],
    puff: [[0.02, 0.190, 0.185, 0.188], [0.18, 0.250, 0.244, 0.250], [0.36, 0.196, 0.190, 0.200], [0.56, 0.238, 0.230, 0.242], [0.76, 0.188, 0.180, 0.196], [0.98, 0.228, 0.204, 0.242], [1.20, 0.182, 0.170, 0.190], [1.44, 0.214, 0.206, 0.214], [1.68, 0.168, 0.166, 0.168], [1.88, 0.176, 0.174, 0.176], [2.0, 0.122, 0.122, 0.122]],
    slim: [[0.02, 0.168, 0.164, 0.166], [0.16, 0.180, 0.176, 0.182], [0.45, 0.156, 0.160, 0.162], [0.82, 0.138, 0.134, 0.150], [1.0, 0.134, 0.122, 0.146], [1.22, 0.132, 0.130, 0.132], [1.74, 0.112, 0.112, 0.110], [2.0, 0.098, 0.098, 0.098]]
  };
  // A sleeve and a hand. hand: false for none (it is in a pocket), or {d: the way the fingers point, palm: the way the palm faces, thumb, curl: 0 flat to 1 a fist}
  function arm(P, i, cut, m, o) {
    o = o || {}; var a = P.arm[i], n = o.n || (P.few ? 5 : 7), pr = SLEEVE[cut] || cut, f = o.fat || 1; if (o.only) pr = pr.filter(function (p, j) { return o.only.indexOf(j) >= 0; }); else if (P.few && cut !== "puff") pr = pr.filter(function (p, j) { return j !== 0 && j !== 3 && j !== 5; }); pr = pr.map(function (p) { return [p[0], p[1] * f, p[2] * f, p[3] * f]; }); var R = limb(a.A, a.B, a.W, o.front || [0, 0, 1], 1, pr, n), e = R[R.length - 1], c = mean(e); if (m.hex && cut !== "puff") R.forEach(function (r, q) { if (q > 1 && q < R.length - 2) { var mid = mean(r); r.forEach(function (p, j) { r[j] = mix(mid, p, 1 + (P.k.rnd() - 0.5) * 0.17); }); } }); R.unshift([add(a.A, mul(unit(sub(a.A, a.B)), 0.10))]); R.push(e.map(function (p) { return add(mix(p, c, 0.30), mul(sub(a.W, a.B), -0.06)); }));
    skin(P.k, R, m.part ? wear(m.part, a.limb, a.loose) : m, { hard: cut === "puff" ? [3, 5, 7, 9, -2] : [-2], shift: 1, tone: o.tone || function (i, j) { return i === R.length - 1 ? 0.1 : cut === "puff" ? (i % 2 ? 0.34 : 0.92) : (i < 3 ? 0.85 : 0.72) + (m.hex ? crease(i, j) : 0); } }); if (o.hand !== false) hand(P, i, o.hand || {}, o.glove);
  }
  function hand(P, i, h, m) {
    var a = P.arm[i], s = a.s, d = unit(h.d || add(unit(sub(a.W, a.B)), [0, -0.25, 0.06])), N = across(h.palm || [-s, 0, -0.55], d), B = across(cross(d, N), d), c = h.curl === undefined ? 0.45 : h.curl, z = h.size || (P.girl ? 0.86 : 1), W = a.W; if (dot(B, h.thumb || [0, 0.2, 1]) < 0) B = mul(B, -1);
    function at(x, y, b) { return add(W, add(add(mul(d, x * z), mul(N, y * z)), mul(B, b * z))); }
    if (h.spread) {                                        // an open hand, its fingers apart
      var wv = m || P.skin, tone = { tone: function () { return 0.76; } }; wv = wv.part ? wear(wv.part, a.limb, a.loose) : wv; skin(P.k, [[-0.05, 0.078, 0.058], [0.12, 0.120, 0.055], [0.30, 0.150, 0.045]].map(function (r) { return [[-1, 0], [0, 1], [1, 0], [0, -1]].map(function (p) { return at(r[0], p[1] * r[2], p[0] * r[1]); }); }).concat([[at(0.33, 0, 0)]]), wv, tone);
      [[-0.115, -0.24, 0.27], [-0.040, -0.08, 0.32], [0.038, 0.06, 0.33], [0.112, 0.20, 0.30], [0.10, 1.0, 0.27, 0.10]].forEach(function (f) { var x0 = f[3] === undefined ? 0.27 : f[3], c = Math.cos(f[1]), q = Math.sin(f[1]), L = f[2]; strand(P.k, [at(x0, 0, f[0]), at(x0 + c * L * 0.55, 0.012, f[0] + q * L * 0.55), at(x0 + c * L, 0.045, f[0] + q * L)], [[0.040, 0.036], [0.036, 0.032], [0.024, 0.020]], N, wv, { n: 3, tone: tone.tone }); }); return;
    }
    if (h.fist) {
      var wf = m || P.skin; wf = wf.part ? wear(wf.part, a.limb, a.loose) : wf; var F = [[-0.05, 0.078, 0.060, 0], [0.09, 0.115, 0.085, 0.01], [0.23, 0.142, 0.112, 0.035], [0.345, 0.128, 0.095, 0.045]].map(function (r) { return [[-1, 0.2], [-0.72, 0.95], [0.72, 0.95], [1, 0.2], [0.78, -0.85], [-0.78, -0.85]].map(function (p) { return at(r[0], r[3] + p[1] * r[2], p[0] * r[1]); }); }); F.push([at(0.375, 0.045, 0)]); skin(P.k, F, wf, { tone: function (i, j) { return i === 3 ? 0.9 : j === 1 || j === 2 ? 0.55 : 0.78; } });
      strand(P.k, [at(0.06, 0.03, 0.105), at(0.20, 0.125, 0.105), at(0.235, 0.155, -0.02)], [[0.045, 0.040], [0.042, 0.036], [0.028, 0.026]], N, wf, { n: 3, tone: function () { return 0.8; } }); return;
    }
    var rows = [[-0.05, 0.080, 0.062, 0], [0.11, 0.112, 0.062, 0], [0.26, 0.146, 0.058, 0.02 * c], [0.40 - 0.04 * c, 0.130, 0.050, 0.12 * c], [0.52 - 0.16 * c, 0.104, 0.040, 0.27 * c]]; if (h.few || P.few) rows.splice(1, 1); var R = rows.map(function (r) { return (P.few ? [[-1, 0], [0, 1.2], [1, 0], [0, -1.2]] : [[-1, 0], [-0.5, 1], [0.5, 1], [1, 0], [0.5, -1], [-0.5, -1]]).map(function (p) { return at(r[0], r[3] + p[1] * r[2], p[0] * r[1]); }); });
    R.push([at(0.60 - 0.27 * c, 0.37 * c, 0)]); var w = m || P.skin; w = w.part ? wear(w.part, a.limb, a.loose) : w; skin(P.k, R, w, { tone: function (i) { return i > 3 ? 0.60 : 0.78; } });
    var t = h.out || 0; skin(P.k, [[at(0.0, 0.0, 0.04)], tri(0.13, 0.015, 0.110, 0.048), tri(0.27, 0.050, 0.162 + t, 0.038), [at(0.39, 0.085, 0.150 + t * 1.6)]], w, { tone: function () { return 0.74; } });
    function tri(x, y, b, r) { return [30, 150, 270].map(function (g) { return at(x + Math.sin(g * PI / 180) * r * 0.5, y + Math.cos(g * PI / 180) * r, b + Math.sin(g * PI / 180) * r); }); }
  }

  // ---------- the head
  // half a face, from the middle to the ear: [x, z] and how far each point is moved up. Rows go down from the hairline to under the jaw
  var FACE = [
    [0.290, [[0, 0.236], [0.052, 0.231], [0.108, 0.206], [0.156, 0.150], [0.184, 0.065], [0.192, -0.05]]],
    [0.165, [[0, 0.312], [0.055, 0.308], [0.122, 0.284], [0.186, 0.222], [0.236, 0.118], [0.251, -0.04]]],
    [0.080, [[0, 0.326], [0.050, 0.342], [0.118, 0.324], [0.188, 0.248], [0.240, 0.134], [0.253, -0.04]]],
    [0.012, [[0, 0.316], [0.044, 0.286], [0.110, 0.268], [0.178, 0.226], [0.236, 0.130], [0.250, -0.04]]],
    [-0.075, [[0, 0.374], [0.044, 0.314], [0.118, 0.297], [0.190, 0.245, 0.010], [0.237, 0.136, 0.018], [0.246, -0.03, 0.02]]],
    [-0.140, [[0, 0.418], [0.056, 0.334], [0.116, 0.297, 0.004], [0.185, 0.241, 0.018], [0.231, 0.126, 0.030], [0.243, -0.03, 0.04]]],
    [-0.178, [[0, 0.344], [0.046, 0.334], [0.112, 0.292, 0.002], [0.178, 0.229, 0.012], [0.224, 0.112, 0.024], [0.238, -0.03, 0.04]]],
    [-0.240, [[0, 0.350], [0.050, 0.334], [0.106, 0.278], [0.167, 0.202, 0.012], [0.214, 0.090, 0.030], [0.231, -0.03, 0.05]]],
    [-0.292, [[0, 0.312], [0.048, 0.302], [0.096, 0.250], [0.157, 0.166, 0.018], [0.202, 0.064, 0.045], [0.220, -0.04, 0.09]]],
    [-0.352, [[0, 0.328], [0.050, 0.308], [0.096, 0.236, 0.005], [0.150, 0.142, 0.028], [0.190, 0.044, 0.065], [0.210, -0.05, 0.11]]],
    [-0.392, [[0, 0.270], [0.044, 0.252], [0.086, 0.186, 0.005], [0.130, 0.098, 0.035], [0.166, 0.010, 0.08], [0.192, -0.07, 0.125]]],
    [-0.360, [[0, 0.110], [0.040, 0.106], [0.074, 0.080], [0.100, 0.036, 0.02], [0.128, -0.02, 0.05], [0.150, -0.09, 0.09]]]
  ];
  var SHADE = { "2.0": 0.62, "2.1": 0.78, "2.2": 0.74, "3.0": 0.55, "3.1": 0.04, "3.2": 0, "3.3": 0.40, "4.1": 0.45, "4.2": 0.80, "4.3": 0.84, "5.0": 0.98, "6.0": 0.26, "6.1": 0.36, "7.0": 0.42, "7.1": 0.46, "7.2": 0.6, "8.0": 0.5, "9.0": 0.90, "10.0": 0.4, "11.0": 0.1, "11.1": 0.1, "11.2": 0.1, "11.3": 0.1, "11.4": 0.1 };      // darker under the brow, the nose and the lip
  function face(P, o) {                                    // o: {hat: no need for the hairline, collar: most of the neck is hidden, jaw, full: fuller cheeks, smile, open: the mouth, ears, neck}
    o = o || {}; P.hat = o.hat; var g = P.girl, cols = o.cols || (P.few ? [0, 1, 3, 5] : [0, 1, 2, 3, 5]), use = o.rows || (P.few ? (o.hat ? [1, 2, 3, 5, 6, 7, 9, 10] : [0, 1, 2, 3, 5, 6, 7, 9, 10]) : o.hat ? [1, 2, 3, 4, 5, 6, 7, 9, 10, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11]), smile = o.smile || 0, jaw = o.jaw || (g ? 0.92 : 1), full = o.full || 0;
    var R = use.map(function (r) { var F = FACE[r], half = cols.map(function (c) { var p = F[1][c], x = p[0] * (1 + (jaw - 1) * soft(0.0, -0.39, F[0]) + full * soft(0.05, -0.2, F[0])), z = p[1]; if (g) z -= r === 2 ? 0.014 : r === 5 && !c ? 0.026 : r === 4 && !c ? 0.012 : 0; if (o.nose && r > 3 && r < 6 && !c) z += o.nose; return [x, F[0] + (p[2] || 0) + (r === 7 ? smile * [0, 0.006, 0.024, 0.016, 0, 0][c] : 0) - (r >= 8 && c < 3 ? (o.open || 0) : 0), z]; }); return half.slice(1).reverse().map(function (p) { return [-p[0], p[1], p[2]]; }).concat(half).map(P.face); });
    skin(P.k, R, P.skin, { open: true, core: P.face([0, -0.05, -0.05]), tone: function (i, j) { var c = cols[Math.abs(j - (cols.length - 1))], t = SHADE[use[i] + "." + c]; return t === undefined ? 0.74 : t; } });
    if (P.few ? o.ears : o.ears !== false) [-1, 1].forEach(function (s) { skin(P.k, [[P.face([s * 0.250, -0.02, -0.04])], [[0.246, 0.045, -0.02], [0.292, 0.075, -0.075], [0.300, 0.0, -0.105], [0.272, -0.085, -0.075], [0.244, -0.125, -0.035]].map(function (p) { return P.face([s * p[0], p[1], p[2]]); }), [[0.236, 0.03, -0.08], [0.24, 0.05, -0.10], [0.24, 0.0, -0.12], [0.24, -0.07, -0.10], [0.236, -0.11, -0.07]].map(function (p) { return P.face([s * p[0], p[1], p[2]]); })], P.skin, { open: true, core: P.face([s * 0.2, 0, -0.1]), tone: function (i) { return i ? 0.8 : 0.1; } }); });
    if (o.eyes !== false) eyes(P, o); if (o.neck !== false) neck(P, o); if (o.lips !== false && !(o.open > 0.02)) lips(P, smile, o.soft);
    if (o.brows !== false) [-1, 1].forEach(function (s) { skin(P.k, [[[0.046, 0.098, 0.350], [0.118, 0.118, 0.330], [0.196, 0.092, 0.250]], [[0.050, 0.070, 0.350], [0.118, 0.088, 0.332], [0.192, 0.074, 0.254]]].map(function (r, e) { return r.map(function (p) { return P.face([s * p[0], p[1] + (g ? 0.012 : 0) + (o.soft && e ? 0.011 : 0), p[2] - (g ? 0.012 : 0)]); }); }), o.soft ? tint("#4e3426", 0.8) : (o.part ? wear(o.part) : P.hair), { open: true, core: P.face([0, 0, 0]), tone: function () { return 0.3; } }); });
  }
  function neck(P, o) { var w = o && o.neckw || (P.girl ? 0.78 : 0.97); skin(P.k, (P.few ? [[4.90, 0.24, 0.17, 0.21, -0.055], [5.20, 0.182, 0.140, 0.205, -0.005], [5.62, 0.230, 0.04, 0.285, 0.0]] : [[4.88, 0.25, 0.17, 0.21, -0.06], [5.08, 0.178, 0.156, 0.186, -0.03], [5.34, 0.190, 0.12, 0.228, 0.015], [5.66, 0.236, 0.04, 0.290, 0.0]]).map(function (r) { return oval([0, r[0], r[4]], r[1] * w, r[2] * w, r[3] * w, even(o && o.collar || P.few ? 6 : 8)).map(P.neck); }), P.skin, { tone: function (i) { return i > 1 ? 0.26 : 0.60; } }); }
  // A closed mouth: one line, a little fuller on a woman
  function lips(P, smile, easy) { var h = P.girl ? 0.024 : 0.015, up = 0.014 * smile, m = P.walk ? wear("skin") : tint(easy ? (P.girl ? "#8a4d42" : "#74453a") : P.girl ? "#66382f" : "#54291f", 0.6); skin(P.k, [0, 1].map(function (r) { return [[-0.076, 0.313], [-0.030, 0.353], [0.030, 0.353], [0.076, 0.313]].map(function (p, i) { var e = i % 3 === 0; return P.face([p[0], -0.232 + (e ? up + 0.002 - r * 0.006 : -r * h), p[1] + (P.walk ? 0.010 - r * 0.012 : 0)]); }); }), m, { open: true, core: P.face([0, 0, 0]), shift: 1, tone: function () { return 0; } }); }
  // Eyes. Somebody who walks moves up and down, and only what the game colors goes along, so theirs are blue, brown or gray like the trousers
  function eyes(P, o) {
    var g = P.girl, m = P.walk ? wear("pants") : o && o.soft ? tint("#3a2820", 0.5) : M.paint("#1b1613", { rough: 0.4, grime: 0 }), h = o && o.wide || 1; [-1, 1].forEach(function (s) { skin(P.k, [[[0.064, 0.008, 0.292], [0.106, 0.008 + 0.028 * h, 0.300], [0.154, 0.016, 0.262]], [[0.064, 0.008, 0.292], [0.110, 0.008 - 0.016 * h, 0.288], [0.154, 0.016, 0.262]]].map(function (r) { return r.map(function (p) { return P.face([s * p[0], p[1], p[2] - (g ? 0.004 : 0)]); }); }), m, { open: true, core: P.face([0, 0, 0]), shift: 1, tone: function () { return 0; } }); });
  }

  // ---------- hair and hats. Hair lies over the skull at some thickness, down to a hem that differs all the way round.
  var SKULL = [0.256, 0.335, 0.335], AZ = [0, 28, 55, 80, 104, 134, 180, -134, -104, -80, -55, -28];
  function skull(az, el, th) { var a = az * PI / 180, b = el * PI / 180; return [(SKULL[0] + th) * Math.cos(b) * Math.sin(a), 0.062 + (SKULL[1] + th) * Math.sin(b), -0.035 + (SKULL[2] + th) * Math.cos(b) * Math.cos(a)]; }
  function hang(t, v) { for (var i = 1; i < t.length; i++) if (v <= t[i][0]) { var f = (v - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * f; } return t[t.length - 1][1]; }
  var TRIM = { short: [[0, 36], [28, 36], [55, 25], [80, -10], [104, 5], [134, -30], [180, -44]], nape: [[0, 38], [28, 36], [55, 20], [80, -12], [104, -14], [134, -42], [180, -52]] };
  // o: {hem: [[degrees round from the front, how high], ...], th: function (azimuth, t) how thick, rows: how far down each ring is, 0 at the crown to 1 at the hem, brim: leave out the crown (it is under a hat)}
  function hair(P, o) {
    o = o || {}; var az = o.az || (P.few ? [0, 40, 78, 112, 180, -112, -78, -40] : AZ), H = o.hem || TRIM.short, th = o.th || 0.05, rows = o.rows || (P.few ? [0.42, 0.84, 1] : [0.34, 0.68, 0.92, 1]), tk = function (a, t) { return typeof th === "number" ? th * (t > 0.95 ? 0.45 : 1) : th(a, t); }, rnd = P.k.rnd;
    var R = rows.map(function (t) { return az.map(function (a) { var e = hang(H, Math.abs(a)) - (o.sweep || 0) * Math.sin(a * PI / 180) * (Math.abs(a) < 70 ? 1 : 0.2); return P.face(skull(a, 90 - (90 - e) * t, tk(a, t) + (rnd() - 0.5) * (o.rough === undefined ? 0.022 : o.rough))); }); }); if (!o.brim) R.unshift([P.face([0, 0.062 + SKULL[1] + tk(0, 0), -0.06])]);
    R.push(az.map(function (a) { return P.face(skull(a, hang(H, Math.abs(a)) + 3, -0.03)); })); skin(P.k, R, o.part ? wear(o.part) : P.hair, { hard: [-2], tone: o.tone || function (i, j) { return 0.45 + 0.5 * ((i * 5 + j * 3) % 4) / 3; } });
  }
  // Hair that falls past the jaw: a curtain from one temple round the back to the other. rows: [height on the head, half width, depth behind, depth in front, degrees from the front to its edge]
  function curtain(P, rows, o) {
    o = o || {}; var n = o.n || (P.few ? 6 : 8), rnd = P.k.rnd, R = rows.map(function (r, i) { var ring = []; for (var j = 0; j <= n; j++) { var a = (r[4] + (360 - 2 * r[4]) * j / n) * PI / 180, s = Math.sin(a), c = Math.cos(a), w = i ? (rnd() - 0.5) * (o.wave === undefined ? 0.03 : o.wave) : 0; ring.push(P.fall([(r[5] || 0) + (r[1] + w) * s, r[0] + (i === rows.length - 1 ? (rnd() - 0.5) * (o.up ? 0.03 : 0.10) + (o.up || 0) * (0.5 - c * 0.8) : 0), -0.035 + c * ((c > 0 ? r[3] : r[2]) + w)])); } return ring; });
    skin(P.k, R, (o.part ? wear(o.part) : P.hair), { open: true, core: P.fall([0, rows[rows.length >> 1][0], -0.05]), tone: o.tone || function (i, j) { return 0.35 + 0.55 * ((i * 2 + j * 5) % 3) / 2; } });
  }
  // A lock of hair. pts: on the head's own scale, r: [across, thick] at each, flat: the way its flat side faces
  function lock(P, pts, r, o) { o = o || {}; strand(P.k, pts.map(P.fall), r, o.flat || [0, 0, 1], (o.part ? wear(o.part) : P.hair), { n: o.n || (P.few ? 4 : 5), rag: o.rag, tone: function (i, j) { return 0.4 + 0.5 * ((i + j * 2) % 3) / 2; } }); }
  // Long hair, with or without a hat: down the back, and a part of it over each shoulder in front. o.low: how far down it goes, o.front: 0 for none
  function longhair(P, o) {
    o = o || {}; var w = o.low || 0, z = o.z || 0; var R = [[0.12, 0.268, 0.335, 0.29, 56], [-0.14, P.hat ? 0.286 : 0.300, P.hat ? 0.335 : 0.385, 0.27, 60], [-0.40, 0.302, 0.440, 0.26, 66], [-0.60, 0.315, 0.470, 0.20, 90], [-0.86, 0.300, 0.530 + z, 0.15, 100], [-1.16 - w, 0.220, 0.535 + z, 0.1, 108]]; if (o.tuck) R = R.slice(0, 3).concat([[-0.60, 0.270, 0.370, 0.20, 90]]); curtain(P, R, { n: o.n });
    [-1, 1].forEach(function (s, i) {
      var e = o.front === undefined ? 1 : typeof o.front === "number" ? o.front : o.front[i], d = [0, 0, 0.02, 0.10, 0.14, 0.10][i ? 2 : 0], y = (0.80 + 0.30 * e) - 0.10 * i; if (!e) return;
      lock(P, [[0.196, 0.20, 0.120], [0.260, -0.10, 0.105], [0.276, -0.38, 0.110], [0.285, -0.60, 0.195 + z], [0.272 - d, -0.82, 0.365 + z], [0.228 - d * 0.5, -y - 0.03, 0.405 + z], [0.238, -y - 0.24, 0.392 + z]].map(function (p) { return [p[0] * s, p[1], p[2]]; }), [[0.06, 0.030], [0.112, 0.042], [0.126, 0.046], [0.126, 0.046], [0.120, 0.040], [0.098, 0.030], [0.066, 0.012]], { rag: 0.10, flat: [[s, 0, 0.5], [s, 0, 0.4], [s, 0.1, 0.45], [s * 0.6, 0.5, 0.8], [s * 0.1, 0.25, 1], [0, 0, 1], [0, 0, 1]], n: o.ln });
    });
  }
  // The top of long hair, parted in the middle: a groove from the forehead over the crown
  function parted(P, o) { o = o || {}; var s = o.side || 0; hair(P, { part: o.part, hem: [[0, 41], [28, 26], [55, 2], [80, -6], [104, -9], [134, -11], [180, -12]], rows: P.few ? [0.42, 0.84, 1] : [0.40, 0.80, 1], sweep: s, rough: 0.012, th: function (a, t) { a = Math.abs(a); return t > 0.95 ? (a < 60 ? 0.014 : 0.034) : a < 10 ? 0.018 : a > 150 ? 0.050 : 0.064; } }); }
  // Hair cut level with the jaw. y: how low it hangs
  function bob(P, o) {
    o = o || {}; var y = o.y || -0.34; parted(P, { part: o.part, side: o.side === undefined ? 10 : o.side });
    curtain(P, [[0.20, 0.262, 0.350, 0.30, 48], [-0.06, 0.312, 0.385, 0.31, 54], [y + 0.14, 0.322, 0.360, 0.34, 55], [y - 0.02, 0.292, 0.275, 0.355, 50]], { wave: 0.02, n: o.n || 9, part: o.part, up: 0.15 });
  }
  // Hair pulled back into a tail. at: how high it is tied
  function ponytail(P, o) {
    o = o || {}; var y = o.at === undefined ? 0.14 : o.at, sw = o.sway || 0; if (!o.hat) hair(P, { hem: TRIM.nape, th: function (a, t) { return t > 0.95 ? 0.012 : 0.03; }, rows: [0.38, 0.75, 1] });
    lock(P, [[0, y - 0.01, -0.335], [0, y + 0.01, -0.420], [sw * 0.3, y - 0.10, -0.485], [sw * 0.7, y - 0.33, -0.490], [sw, y - 0.60, -0.455], [sw * 1.1, y - 0.82, -0.440]], [[0.035, 0.035], [0.052, 0.050], [0.082, 0.075], [0.092, 0.075], [0.070, 0.055], [0.015, 0.012]], { flat: [[0, 1, 0], [0, 1, -0.5], [0, 0.3, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]] });
  }

  // A knit cap with its edge turned up. m: what it is made of; o.lean: how far the top flops back
  function beanie(P, m, o) {
    o = o || {}; var H = o.hem || KNIT, fl = o.lean === undefined ? 0.05 : o.lean, az = o.az || even(P.few ? 8 : 10), up = o.up || 17, m2 = o.cuff || m;
    function ring(f, th, dz) { return az.map(function (a) { a = a > 180 ? a - 360 : a; var p = skull(a, f(hang(H, Math.abs(a))), th); p[2] -= dz || 0; p[1] += (dz || 0) * 0.4; return P.face(p); }); }
    var R = [ring(function (e) { return e + 4; }, 0.005), ring(function (e) { return e; }, 0.045), ring(function (e) { return e + up; }, 0.055), ring(function (e) { return e + up + 2; }, 0.030), ring(function (e) { return e + (90 - e) * 0.52; }, 0.066, fl * 0.4), ring(function (e) { return e + (90 - e) * 0.80; }, 0.072, fl)]; R.push([P.face([0, 0.062 + SKULL[1] + 0.070 + fl * 0.35, -0.05 - fl])]);
    skin(P.k, R, function (i) { return i < 3 ? m2 : m; }, { hard: [1, 2, 3], shift: 1, tone: function (i, j) { return i < 1 ? 0 : i < 3 ? 0.75 + 0.2 * (j % 2) : i === 3 ? 0.15 : 0.6 + 0.3 * (j % 2); } }); if (o.pom) P.k.ball(P.face([0, 0.50, -0.06 - fl]), o.pom, stuff(m2), { n: 6 });
  }
  // The hair that shows below a hat. hat: the hat's own hem; o.hem: where the hair stops
  function fringe(P, hat, o) {
    o = o || {}; var az = [58, 80, 104, 136, 180, -136, -104, -80, -58], H = o.hem || TRIM.short, th = o.th || 0.03, R = [[5, 0.012], [0, th], [1, th * 0.7], [2, -0.03]].map(function (q) { return az.map(function (a) { var g = Math.abs(a), top = hang(hat, g), low = Math.min(top - 1, hang(H, g)); return P.face(skull(a, q[0] === 5 ? top + 5 : q[0] === 0 ? (top + low) / 2 : q[0] === 1 ? low : low + 3, q[1])); }); });
    skin(P.k, R, (o.part ? wear(o.part) : P.hair), { open: true, hard: [2], core: P.face([0, 0, -0.04]), tone: function (i, j) { return i > 2 ? 0 : 0.45 + 0.4 * ((i + j) % 2); } });
  }
  var CAPB = [[0, -10], [28, -8], [55, 0], [80, 6], [104, 12], [134, 19], [180, 22]], CAPR = [[0, 22], [46, 19], [76, 12], [100, 6], [125, 0], [152, -8], [180, -10]], CAP = [[0, 21], [28, 19], [55, 13], [80, 6], [104, 2], [134, -4], [180, -6]], KNIT = [[0, 17], [28, 16], [55, 9], [80, 0], [104, -6], [134, -20], [180, -26]];
  // A ball cap: a tall front, a curved bill
  function ballcap(P, m, o) {
    o = o || {}; var H = o.back ? CAPB : CAP, az = even(P.few ? 8 : 10), bill = o.bill || m, back = o.back ? 180 : 0, k = P.k;
    function put(p) { return P.face(back ? [-p[0], p[1], -0.07 - p[2]] : p); }
    function ring(f, th) { return az.map(function (a) { a = a > 180 ? a - 360 : a; var g = Math.abs(a), p = skull(a, f(hang(H, g)), th + (g < 60 ? 0.018 : 0)); return put(p); }); }
    skin(k, [ring(function (e) { return e + 3; }, 0), ring(function (e) { return e; }, 0.030), ring(function (e) { return e + (90 - e) * 0.36; }, 0.052), ring(function (e) { return e + (90 - e) * 0.74; }, 0.050), [put([0, 0.062 + SKULL[1] + 0.045, -0.045])]], m, { hard: [1], shift: 1, tone: function (i, j) { return i < 1 ? 0 : 0.72 + 0.16 * (j % 2); } });
    var R = [-1, -0.72, -0.36, 0, 0.36, 0.72, 1].map(function (t) { var a = t * 52, e = hang(H, Math.abs(a)), p = skull(a, e, 0.035), out = 0.265 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.6) + 0.004, y = p[1] - 0.10 * out - 0.055 * t * t, q = [p[0] * 1.02, y - 0.075 * out - 0.035 * t * t, p[2] + out]; return [[p[0], p[1] + 0.012, p[2] - 0.02], [q[0], q[1] + 0.010, q[2]], [q[0], q[1] - 0.012, q[2]], [p[0], p[1] - 0.016, p[2] - 0.02]].map(put); });
    skin(k, R, bill, { shift: 1, tone: function (i, j) { return j < 2 ? 0.7 : 0; } });
  }
  // A flat wool cap, for an older man
  function flatcap(P, m) {
    var H = [[0, 20], [55, 14], [104, 4], [180, -6]], az = even(10); function ring(f, th, z) { return az.map(function (a) { a = a > 180 ? a - 360 : a; var g = Math.abs(a), p = skull(a, f(hang(H, g)), th + (z || 0) * Math.max(0, Math.cos(a * PI / 180))); return P.face(p); }); }
    skin(P.k, [ring(function (e) { return e + 3; }, 0), ring(function (e) { return e; }, 0.03), ring(function (e) { return e + 9; }, 0.075, 0.13), ring(function (e) { return e + (90 - e) * 0.62; }, 0.045, 0.06), [P.face([0, 0.430, -0.02])]], m, { hard: [1], shift: 1, tone: function (i) { return i < 2 ? 0.1 : 0.75; } });
    skin(P.k, [-1, -0.5, 0, 0.5, 1].map(function (t) { var a = t * 46, p = skull(a, hang(H, Math.abs(a)) + 1, 0.03), out = 0.17 * Math.pow(1 - Math.pow(Math.abs(t), 2.4), 0.6) + 0.004; return [[p[0], p[1] + 0.015, p[2]], [p[0], p[1] - 0.03 - 0.03 * t * t, p[2] + out], [p[0], p[1] - 0.05 - 0.03 * t * t, p[2] + out], [p[0], p[1] - 0.02, p[2]]].map(P.face); }), m, { tone: function (i, j) { return j < 2 ? 0.7 : 0; } });
  }
  // A short beard, over the jaw and the upper lip
  function beard(P, o) {
    o = o || {}; var d = o.d || 0.016, L = [[[0, -0.176, 0.338], [0.06, -0.184, 0.336], [0.118, -0.165, 0.298], [0.188, -0.130, 0.243], [0.242, -0.03, 0.085], [0.253, 0.04, 0.0]], [[0, -0.222, 0.350], [0.058, -0.235, 0.338], [0.112, -0.240, 0.284], [0.172, -0.210, 0.216], [0.233, -0.150, 0.060], [0.249, -0.09, -0.04]], [[0, -0.264, 0.342], [0.056, -0.266, 0.330], [0.106, -0.300, 0.257], [0.160, -0.285, 0.174], [0.213, -0.235, 0.040], [0.238, -0.17, -0.05]], [[0, -0.385, 0.330], [0.052, -0.385, 0.310], [0.096, -0.375, 0.230], [0.142, -0.345, 0.130], [0.184, -0.285, 0.030], [0.208, -0.215, -0.06]], [[0, -0.408, 0.190], [0.048, -0.402, 0.176], [0.084, -0.388, 0.130], [0.118, -0.350, 0.070], [0.150, -0.290, 0.0], [0.178, -0.215, -0.08]]];
    var R = L.map(function (r, i) { var h = r.map(function (p) { var q = d * [0.4, 1, 1, 1.2, 0.8][i]; return [p[0] * (1 + q * 2 + (o.full || 0) * soft(0.05, -0.2, p[1])), p[1] - (i > 2 ? q * 0.5 : 0), p[2] + q]; }); return h.slice(1).reverse().map(function (p) { return [-p[0], p[1], p[2]]; }).concat(h).map(P.face); }), hs = (o.part ? wear(o.part) : P.hair), sk = P.walk ? P.skin : tint("#7d4c41", 0.6); skin(P.k, R, function (i, j) { return i === 1 && (j === 4 || j === 5) ? sk : hs; }, { open: true, core: P.face([0, -0.2, 0]), tone: function (i, j) { return i === 1 ? (j > 3 && j < 7 ? 0.1 : 0.8) : 0.5; } });
  }

  // ---------- collars, hoods, scarves
  // A ring round the neck made of rows [y, half width, front, back, tilt]: a turned up collar, a crew neck, the top of a sweater
  function collar(P, rows, m, o) { o = o || {}; skin(P.k, rows.map(function (r) { return oval([0, r[0], o.z === undefined ? -0.05 : o.z], r[1], r[2], r[3], o.ang || even(o.n || (P.few ? 7 : 10)), 2, r[4] === undefined ? 0.12 : r[4]).map(function (p, j) { if (o.shape) o.shape(p, r[0], j); return P.up(p); }); }), m, { hard: o.hard || [2], shift: 1, tone: o.tone || function (i) { return i > 2 ? 0.05 : 0.8; } }); }
  var STAND = [[4.90, 0.33, 0.27, 0.30], [5.06, 0.275, 0.262, 0.285], [5.20, 0.262, 0.268, 0.278], [5.19, 0.215, 0.215, 0.232], [5.02, 0.195, 0.185, 0.21]], CREW = [[4.93, 0.27, 0.205, 0.265], [5.02, 0.225, 0.190, 0.232], [5.05, 0.205, 0.176, 0.212], [4.98, 0.18, 0.15, 0.19]];
  var UNDER = STAND.map(function (r, i) { return [r[0], r[1] - 0.03, r[2], r[3] - 0.075]; });      // the same collar under long hair
  // A hood lying down behind the neck. fur: something else for its edge
  function hood(P, m, o) {
    o = o || {}; var z = o.big || 1, S = [[30, 0.200, 4.90, 0.040, 0.050], [66, 0.262, 4.985, 0.072, 0.075], [106, 0.305, 5.02, 0.095, 0.120], [146, 0.345, 4.94, 0.125, 0.225], [180, 0.360, 4.86, 0.145, 0.300]], all = S.concat(S.slice(0, 4).reverse().map(function (s) { return [360 - s[0]].concat(s.slice(1)); }));
    var R = all.map(function (s) { var a = s[0] * PI / 180, d = [Math.sin(a), 0, Math.cos(a)], c = [d[0] * s[1], s[2], -0.06 + d[2] * s[1]], rt = s[3] * z, rv = s[4] * z; return [[0.20, -1], [0.95, -0.55], [1.05, 0.25], [0.62, 0.90], [-0.05, 0.42], [-0.90, 0.62], [-0.75, -0.55]].map(function (q) { return P.up([c[0] + d[0] * q[0] * rt, c[1] + q[1] * rv, c[2] + d[2] * q[0] * rt]); }); });
    R.unshift([mean(R[0])]); R.push([mean(R[R.length - 1])]); skin(P.k, R, function (i, j) { return o.fur && j > 1 && j < 3 ? o.fur : m; }, { shift: 1, tone: function (i, j) { return j === 4 ? 0.02 : j === 2 || j === 3 ? 0.95 : 0.66; } });
  }
  // A scarf wound round the neck. tails: [[u, how low, width], ...] hanging down the front
  function scarf(P, m, o) {
    o = o || {}; var n = o.n || (P.few ? 7 : 9), R = [], fat = o.fat || 1; for (var i = 0; i < n; i++) { var a = (i + 0.5) / n * 2 * PI, d = [Math.sin(a), 0, Math.cos(a)], f = Math.max(0, d[2]), r = [0.205, 0, 0.205 + 0.03 * f - (o.hair && d[2] < -0.2 ? 0.025 : 0)], c = [d[0] * r[0], 5.045 - 0.075 * f + 0.02 * Math.sin(a * 3), -0.055 + d[2] * r[2]], slim = o.hair && d[2] < 0.2 ? 0.62 : 1, rt = 0.082 * fat * slim * (1 + 0.15 * Math.sin(a * 5 + 1)), rv = (0.125 + 0.03 * f) * fat * slim; R.push(even(6, 20).map(function (g) { var s = Math.sin(g * PI / 180), q = Math.cos(g * PI / 180), t = q * rt * (g > 90 && g < 270 ? 0.7 : 1.1); return P.up([c[0] + d[0] * t, c[1] + s * rv, c[2] + d[2] * t]); })); }
    R.push(R[0]); skin(P.k, R, m, { tone: function (i, j) { return j % 2 ? 0.9 : 0.45; }, shift: 1 });
    (o.tails || []).forEach(function (t) { var u = t[0], w = t[2] || 0.13, y1 = t[1], z = o.out || 0.46, pts = [[u * 0.6, 4.93, 0.24], [u * 0.9, 4.74, 0.385 + z - 0.46], [u, (4.7 + y1) / 2, z], [u * 1.08, y1, z - 0.01]].map(P.body); strand(P.k, pts, [[w * 0.6, 0.05], [w * 0.95, 0.045], [w, 0.035], [w * 1.08, 0.028]], [0, 0, 1], m, { tone: function (i) { return i % 2 ? 0.85 : 0.55; } }); });
  }
  // The turned back front of a coat: two flat pieces on the chest and a collar behind the neck. y: how low they meet
  function lapels(P, m, o) {
    o = o || {}; var y = o.y || 4.25, z = o.z || 0.44, w = o.w || 0.27; [-1, 1].forEach(function (s) { var a = [[0.150, 5.03, 0.13], [0.115, 4.88, 0.275], [0.065, (4.86 + y) / 2, z - 0.005], [0.030, y, z + 0.03]], b = [[0.235, 5.045, 0.06], [w * 0.98, 4.90, 0.235], [w, 4.70, z - 0.075], [0.060, y + 0.02, z + 0.03]]; skin(P.k, [a, a.map(function (p, i) { return mix(p, b[i], 0.5).map(function (v, e) { return e === 2 ? v + 0.035 : v; }); }), b, b.map(function (p) { return [p[0] - 0.01, p[1], p[2] - 0.035]; })].map(function (r) { return r.map(function (p) { return P.body([p[0] * s, p[1], p[2]]); }); }), m, { open: true, hard: [2], shift: 1, core: P.body([0, 4.7, -0.1]), tone: function (i) { return i > 2 ? 0 : 0.9; } }); });
    if (o.back !== false) collar(P, [[4.94, 0.325, 0.12, 0.345], [5.10, 0.262, 0.10, 0.278], [5.15, 0.235, 0.08, 0.250], [5.02, 0.20, 0.07, 0.21]], m, { ang: [-100, -135, 180, 135, 100, 75, -75].reverse() });
  }

  // ---------- things carried
  function backpack(P, m, o) {
    o = o || {}; var st = o.strap || m, z = o.z || -0.40, f = o.fat || 1, R = [[3.54, 0.33, 0.05, 0.24], [3.72, 0.385, 0.07, 0.40], [4.18, 0.375, 0.07, 0.375], [4.30, 0.37, 0.07, 0.295], [4.72, 0.345, 0.07, 0.26], [4.96, 0.24, 0.05, 0.12]].map(function (r) { return oval([0, r[0], z], r[1] * f, r[2], r[3] * f, even(P.few ? 6 : 8, P.few ? 30 : 22.5), 3).map(P.up); });
    R.unshift([mean(R[0])]); R.push([mean(R[R.length - 1])]); skin(P.k, R, m, { hard: [4], shift: 1, tone: function (i) { return i === 4 ? 0.10 : i < 2 ? 0.3 : 0.80; } });
    [-1, 1].forEach(function (s) { if (o.one && s !== o.one) return; strand(P.k, [[0.22, 4.90, -0.38], [0.285, 5.005, -0.10], [0.315, 4.93, 0.155], [0.340, 4.60, 0.385], [0.440, 4.20, 0.370], [0.575, 4.00, 0.235], [0.650, 3.90, -0.02]].concat(o.long ? [[0.60, 3.80, -0.27], [0.31, 3.70, -0.50]] : []).map(function (p) { return P.body([p[0] * s, p[1] + (o.lift || 0), p[2] + (p[2] > 0.3 ? (o.chest || 0) : 0)]); }), [0.072, 0.024], [[0, 1, 0], [0, 1, 0.1], [0, 1, 0.6], [0, 0.2, 1], [0.35 * s, 0, 1], [s, 0, 0.7], [s, 0, 0]].concat(o.long ? [[s, 0, -0.6], [0.6 * s, 0, -1]] : []).map(function (v) { return by(P.che.R, v); }), st, { n: P.few ? 3 : 4, shut: !P.few, tone: function () { return 0.3; } }); });
  }
  // A box with soft corners between two heights: a bag, a case. c: the middle, r: half sizes [across, up, thick], R: how it is turned
  function pouch(k, c, r, R, m, o) { o = o || {}; var S = [[-1, 0.86], [-0.7, 1.02], [0.2, 1.0], [0.86, 0.90], [1, 0.74]].map(function (q) { return oval([0, q[0] * r[1], 0], r[0] * q[1], r[2] * q[1], r[2] * q[1], even(8, 22.5), 3.2).map(function (p) { return add(c, by(R, p)); }); }); S.unshift([mean(S[0])]); S.push([mean(S[S.length - 1])]); skin(k, S, m, { shift: 1, tone: o.tone }); }
  // A paper cup, standing along d from its foot
  function cup(k, c, d, m, o) { o = o || {}; d = unit(d); var x = across([1, 0.01, 0], d), z = cross(x, d), H = o.h || 0.40, r0 = o.r || 0.095; function ring(h, r) { return even(7).map(function (g) { return add(add(c, mul(d, h)), add(mul(x, Math.sin(g * PI / 180) * r), mul(z, Math.cos(g * PI / 180) * r))); }); } skin(k, [[c], ring(0, r0 * 0.78), ring(H, r0 * 1.12), ring(H * 1.01, r0 * 0.98), [add(c, mul(d, o.lid ? H * 1.10 : H * 0.90))]], function (i) { return i < 2 ? m : o.top || m; }, { hard: [1, 2, 3] }); }

  // ---------- garments: rows for top(), from the hem up
  var CLOTHES = {
    hoodie: [[2.86, 0.565, 0.372, 0.440], [3.00, 0.628, 0.432, 0.482], [3.40, 0.612, 0.436, 0.425], [3.85, 0.612, 0.420, 0.390], [4.25, 0.650, 0.435, 0.420], [4.50, 0.705, 0.415, 0.440], [4.70, 0.742, 0.338, 0.415, 2.3], [4.83, 0.690, 0.272, 0.372, 2.1, 0.05], [4.94, 0.490, 0.222, 0.315, 2, 0.10], [5.03, 0.235, 0.175, 0.240, 2, 0.15]],
    bomber: [[2.90, 0.560, 0.375, 0.440], [3.03, 0.665, 0.470, 0.500], [3.40, 0.655, 0.475, 0.455], [3.85, 0.645, 0.455, 0.420], [4.25, 0.675, 0.460, 0.440], [4.50, 0.730, 0.430, 0.455], [4.70, 0.765, 0.350, 0.425, 2.3], [4.83, 0.710, 0.280, 0.380, 2.1, 0.05], [4.94, 0.500, 0.230, 0.320, 2, 0.10], [5.03, 0.250, 0.185, 0.245, 2, 0.15]],
    peacoat: [[2.52, 0.610, 0.455, 0.510], [2.85, 0.605, 0.440, 0.500], [3.20, 0.585, 0.425, 0.435], [3.60, 0.580, 0.415, 0.395], [4.05, 0.620, 0.435, 0.410], [4.45, 0.690, 0.430, 0.445], [4.68, 0.755, 0.355, 0.425, 2.3], [4.83, 0.715, 0.285, 0.385, 2.1, 0.05], [4.94, 0.490, 0.225, 0.325, 2, 0.10], [5.02, 0.260, 0.185, 0.250, 2, 0.14]],
    long: [[2.06, 0.645, 0.490, 0.535], [2.45, 0.610, 0.455, 0.510], [2.85, 0.595, 0.425, 0.490], [3.20, 0.560, 0.400, 0.440], [3.55, 0.510, 0.375, 0.365], [3.95, 0.545, 0.405, 0.385], [4.35, 0.605, 0.430, 0.420], [4.62, 0.650, 0.375, 0.415], [4.80, 0.625, 0.300, 0.365, 2.2, 0.05], [4.93, 0.440, 0.235, 0.300, 2, 0.10], [5.01, 0.260, 0.190, 0.245, 2, 0.13]],
    barn: [[2.62, 0.665, 0.535, 0.520], [2.95, 0.670, 0.560, 0.515], [3.35, 0.672, 0.590, 0.475], [3.72, 0.665, 0.565, 0.445], [4.10, 0.680, 0.510, 0.445], [4.45, 0.725, 0.460, 0.460], [4.68, 0.765, 0.370, 0.435, 2.3], [4.83, 0.715, 0.285, 0.390, 2.1, 0.05], [4.94, 0.500, 0.230, 0.330, 2, 0.10], [5.03, 0.260, 0.190, 0.250, 2, 0.14]],
    parka: [[2.36, 0.640, 0.480, 0.530], [2.75, 0.640, 0.470, 0.520], [3.15, 0.635, 0.465, 0.475], [3.55, 0.630, 0.455, 0.440], [4.00, 0.650, 0.460, 0.440], [4.42, 0.705, 0.455, 0.460], [4.68, 0.765, 0.370, 0.435, 2.3], [4.83, 0.715, 0.290, 0.390, 2.1, 0.05], [4.94, 0.500, 0.230, 0.330, 2, 0.10], [5.03, 0.260, 0.190, 0.250, 2, 0.14]],
    down: [[2.80, 0.605, 0.435, 0.480], [3.2, 0.605, 0.440, 0.450], [3.6, 0.595, 0.435, 0.415], [4.0, 0.610, 0.440, 0.415], [4.35, 0.660, 0.450, 0.440], [4.62, 0.715, 0.390, 0.430]],
    downtop: [[4.80, 0.700, 0.300, 0.385, 2.2, 0.05], [4.94, 0.490, 0.235, 0.325, 2, 0.10], [5.02, 0.270, 0.195, 0.255, 2, 0.13]]
  };
  // The same garment on a woman: narrower in the shoulder and the waist
  function hers(rows, w) { return rows.map(function (r) { var y = r[0], f = 1 - 0.115 * soft(4.05, 4.6, y) * (y > 4.97 ? 0 : 1) - (w === undefined ? 0.10 : w) * Math.exp(-Math.pow((y - 3.62) / 0.36, 2)); return [y, r[1] * f - 0.012, r[2] * (0.5 + f / 2) - 0.010, r[3] * (0.5 + f / 2) - 0.010, r[4], r[5]]; }); }
  function wide(rows, f) { return rows.map(function (r) { var g = 1 + (f - 1) * (r[0] > 4.75 ? 0.3 : 1); return [r[0], r[1] * g, r[2] * g, r[3] * g, r[4], r[5]]; }); }
  // the seams of a puffer jacket, evenly spaced, with the down standing out between them
  function puffer(rows, n, fat) {
    var o = [], y0 = rows[0][0], y1 = rows[rows.length - 1][0]; function at(y) { for (var i = 1; i < rows.length - 1 && rows[i][0] < y; i++); var a = rows[i - 1], b = rows[i], f = (y - a[0]) / (b[0] - a[0]); return [y, 0, 1, 2].map(function (e, i) { return i ? a[i] + (b[i] - a[i]) * f : y; }).concat([a[4] || 2.35, (a[5] || 0) + ((b[5] || 0) - (a[5] || 0)) * f]); }
    for (var i = 0; i <= n * 2; i++) { var r = at(y0 + (y1 - y0) * i / (n * 2)), d = i % 2 ? fat || 0.05 : 0; o.push([r[0], r[1] + d, r[2] + d, r[3] + d, r[4], r[5]]); } return o;
  }
  function chest(rows, y, u) { for (var i = 1; i < rows.length - 1 && rows[i][0] < y; i++); var a = rows[i - 1], b = rows[i], f = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), w = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f, e = b[4] || 2.35; return z * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) / w, e)), 1 / e); }
  // A flat piece sewn to the front of a garment: a pocket, a flap, a bib. pts: rows of [u, y]; out: how far it stands off
  function patch(P, rows, pts, m, o) {
    o = o || {}; var n = pts.length, R; function on(i, d) { return pts[i].map(function (p) { return P.body([p[0], p[1], chest(rows, p[1], p[0]) + d]); }); } R = pts.map(function (r, i) { return on(i, o.out === undefined ? 0.03 : o.out.length ? o.out[i] : o.out); }); if (o.lip !== false) { R.push(on(n - 1, -0.01)); R.unshift(on(0, -0.01)); }
    skin(P.k, R, m, { open: true, core: P.body([0, pts[0][0][1], -0.2]), hard: o.lip === false ? [] : [1, n], shift: 1, tone: function (i) { return o.lip !== false && (i === 0 || i === n + 1) ? 0 : o.tone === undefined ? 0.85 : o.tone; } });
  }
  function buttons(P, rows, at, m, r) { at.forEach(function (p) { var z = chest(rows, p[1], p[0]) + 0.028, q = r || 0.028; skin(P.k, [[[p[0] - q, p[1] - q, z], [p[0] + q, p[1] - q, z]], [[p[0] - q, p[1] + q, z], [p[0] + q, p[1] + q, z]]].map(function (w) { return w.map(P.body); }), m, { open: true, core: P.body([p[0], p[1], 0]) }); }); }
  // a cord down the front, from the neck of a hood
  function cords(P, rows, m, lo) { [-1, 1].forEach(function (s, i) { var y = lo[i]; strand(P.k, [[s * 0.075, 4.93, chest(rows, 4.93, 0.07) + 0.03], [s * 0.090, 4.74, chest(rows, 4.74, 0.08) + 0.03], [s * 0.085, y, chest(rows, y, 0.08) + 0.028]].map(P.body), [0.018, 0.014], [0, 0, 1], m, { n: 3, shut: false }); }); }
  function belt(P, rows, y, m) { var a = RIBZ; skin(P.k, [y - 0.075, y - 0.065, y + 0.065, y + 0.075].map(function (h, i) { return a.map(function (g) { var r = ring(rows, h), d = i === 1 || i === 2 ? 0.032 : -0.01; return P.body(oval([0, h, 0], r[1] + d, r[2] + d, r[3] + d, [g], r[4] || 2.35)[0]); }); }), m, { hard: [1, 2], shift: 1, tone: function (i) { return i === 0 || i === 3 ? 0 : 0.95; } }); }
  function ring(rows, y) { for (var i = 1; i < rows.length - 1 && rows[i][0] < y; i++); var a = rows[i - 1], b = rows[i], f = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [y, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f, b[4]]; }
  // A bag hung from one shoulder (s: -1 her right side, as we see it on the left), tucked behind the arm
  function shoulderbag(P, m, s) {
    pouch(P.k, P.body([s * 0.60, 3.42, -0.30]), [0.30, 0.27, 0.13], [[Math.sin(0.35) * s, 0, Math.cos(0.35)], [0, 1, 0], [Math.cos(0.35) * s, 0, -Math.sin(0.35)]], m, { tone: function (i) { return i > 4 ? 0.1 : 0.7; } });
    strand(P.k, [[s * 0.60, 3.62, -0.42], [s * 0.50, 4.40, -0.40], [s * 0.42, 4.985, -0.10], [s * 0.425, 4.885, 0.18], [s * 0.45, 4.30, 0.45], [s * 0.60, 3.62, -0.02]].map(P.body), [0.045, 0.02], [[s, 0, 0], [s * 0.3, 0, -1], [0, 1, 0], [0, 0.6, 1], [0, 0, 1], [s, 0, 0.3]], m, { tone: function () { return 0.5; }, shut: false });
  }
  // A band of knitted wool over the ears
  function band(P, m) { var az = even(10); skin(P.k, [[5, 0.01], [0, 0.060], [15, 0.065], [18, 0.02]].map(function (q) { return az.map(function (a) { a = a > 180 ? a - 360 : a; return P.face(skull(a, hang([[0, 22], [55, 8], [80, -8], [104, -10], [180, -8]], Math.abs(a)) + q[0], q[1])); }); }), m, { hard: [1, 2], shift: 1, tone: function (i) { return i === 0 || i === 3 ? 0 : 0.8; } }); }
  // An open, laughing mouth: dark inside, with the upper teeth showing
  function mouth(P) {
    var q = [[-0.078, -0.232, 0.305], [-0.036, -0.226, 0.345], [0.036, -0.226, 0.345], [0.078, -0.232, 0.305]], lo = [[-0.060, -0.285, 0.319], [-0.030, -0.318, 0.336], [0.030, -0.318, 0.336], [0.060, -0.285, 0.319]], mid = q.map(function (p, i) { return mix(p, lo[i], 0.34); });
    function put(a, b, m, d) { skin(P.k, [a, b].map(function (r) { return r.map(function (p) { return P.face([p[0], p[1], p[2] + d]); }); }), m, { open: true, core: P.face([0, 0, 0]), shift: 1 }); } put(q, mid, M.paint("#bdb4a4", { rough: 0.4, grime: 0 }), 0.012); put(mid, lo, M.paint("#3a1512", { rough: 0.6, grime: 0 }), 0.012);
  }
  // A phone held up in front of the face, at c, its screen toward the eyes; what it shows on the face
  function phone(P, c, o) {
    var k = P.k, e = P.face([0, 0, 0.2]), d = unit(sub(e, c)), x = across([1, 0, 0], d), y = cross(d, x), w = 0.115, h = 0.235, t = 0.025; function at(a, b, z) { return add(c, add(add(mul(x, a), mul(y, b)), mul(d, z))); }
    function quad(z, s) { return [at(-w * s, -h * s, z), at(w * s, -h * s, z), at(w * s, h * s, z), at(-w * s, h * s, z)]; }
    skin(k, [[at(0, 0, -t)], quad(-t, 1), quad(0, 1), [at(0, 0, 0)]], tint("#17181b", 0.4), { hard: [1, 2] }); var S = quad(0.008, 0.88); skin(k, [[S[0], S[1]], [S[3], S[2]]], M.light("#c3d2f2", 0.9), { open: true, core: at(0, 0, -1) });
    var g = add(c, mul(d, 0.16)); k.light(g[0], g[1], g[2], "#b9cbf5", (o && o.power) || 0.003, { r: 0.10 });
  }
  // The front of a sweater on somebody who sits: it lies on the lap
  function lap(p, y, a) { var c = Math.cos(a * PI / 180); if (c > 0) { p[1] += 0.50 * soft(3.55, 2.86, y) * soft(0, 0.7, c); p[2] += 0.05 * soft(3.55, 2.86, y) * c; } }
  // Hair pinned up in a knot
  function bun(P) { hair(P, { hem: TRIM.nape, th: function (a, t) { return t > 0.95 ? 0.012 : 0.035; }, rows: [0.38, 0.75, 1] }); P.k.ball(P.face([0, 0.405, -0.215]), 0.135, stuff(P.hair, 0.85), { n: 7 }); }

  // ---------- a guitar, a bicycle
  // An outline seen from the front, [along, across] in feet, made into a box of the given thickness. X, Y, Z: along, across and out of its face
  function slab(k, c, out, X, Y, Z, t, m, side) { function at(p, z) { return add(c, add(add(mul(X, p[0]), mul(Y, p[1])), mul(Z, z))); } var mid = mul(out.reduce(function (a, p) { return [a[0] + p[0], a[1] + p[1], 0]; }, [0, 0, 0]), 1 / out.length); skin(k, [[at(mid, -t)], out.map(function (p) { return at(p, -t); }), out.map(function (p) { return at(p, 0); }), [at(mid, 0)]], function (i) { return i < 2 ? side || m : m; }, { hard: [1, 2] }); }
  var GUITAR = [[-0.80, 0.14], [-0.70, 0.43], [-0.46, 0.605], [-0.16, 0.575], [0.12, 0.385], [0.42, 0.455], [0.66, 0.33], [0.74, 0.10]], AROUND = GUITAR.concat(GUITAR.slice().reverse().map(function (p) { return [p[0], -p[1]]; }));
  function guitar(k, c, X, Z) {                            // c: the middle of the body, X: toward the neck, Z: out of the front
    X = across(X, Z); var Y = cross(Z, X), wood = tint("#ae8450", 0.35), side = tint("#4b2a16", 0.35), dark = tint("#1a1410", 0.6); function at(x, y, z) { return add(c, add(add(mul(X, x), mul(Y, y)), mul(Z, z))); } slab(k, c, AROUND, X, Y, Z, 0.30, wood, side);
    disc(k, at(0.24, 0, 0.012), even(8).map(function (g) { return at(0.24 + 0.165 * Math.sin(g * PI / 180), 0.165 * Math.cos(g * PI / 180), 0.012); }), Z, dark);
    function box(a, b, y0, y1, z0, z1, m) { skin(k, [[a, y0], [b, y1]].map(function (r) { return [[-1, z0], [1, z0], [1, z1], [-1, z1]].map(function (q) { return at(r[0], q[0] * r[1], q[1]); }); }).reduce(function (o, r, i) { return i ? o.concat([r, [mean(r)]]) : [[mean(r)], r]; }, []), m, { hard: [1, 2] }); } box(0.52, 1.98, 0.095, 0.080, -0.09, 0.035, dark); box(1.98, 2.52, 0.11, 0.15, -0.13, -0.03, dark); box(-0.42, -0.34, 0.24, 0.24, 0.0, 0.04, dark);
  }
  // A flat round plate that faces the way n points
  function disc(k, c, ring, n, m) { skin(k, [[c], ring.concat([ring[0]])], m, { open: true, core: sub(c, n) }); }
  function guitarcase(k) {                                 // lying open on the ground, some money in it
    var half = [[-0.88, 0.26], [-0.46, 0.70], [0.14, 0.45], [0.50, 0.51], [2.48, 0.18]], out = half.concat(half.slice().reverse().map(function (p) { return [p[0], -p[1]]; })), shell = tint("#1e1c1b", 0.6), plush = tint("#47201d"), c = [0.70, 0, 2.30], X = unit([1, 0, -0.10]), Y = cross([0, 1, 0], X);
    // both halves are trays: the outside, the rim, the inside. put: where a point of the outline, shrunk by f, at height h over the tray's back, goes
    function tray(put, back) { var R = [[1, 0.97, 0], [1, 1, 0.26], [1, 0.95, 0.26], [1, 0.90, 0.07]].map(function (q) { return out.map(function (p) { return put(0.6 + (p[0] - 0.6) * q[1], p[1] * q[1], q[2]); }); }); if (back) R.unshift([put(0.6, 0, 0)]); R.push([put(0.6, 0, 0.07)]); var n = back ? 3 : 2; skin(k, R, function (i) { return i < n ? shell : plush; }, { hard: back ? [1, 2, 3] : [1, 2] }); }
    tray(function (x, y, h) { return add(c, add(add(mul(X, x), mul(Y, y)), [0, h, 0])); }); var hinge = add(c, add(mul(Y, 0.70), [0, 0.28, 0])), B = unit(add(mul(Y, 0.80), [0, 1, 0])), N = cross(X, B); tray(function (x, y, h) { return add(add(hinge, mul(X, x)), add(mul(B, y + 0.70), mul(N, h - 0.24))); }, true);
    [[-0.2, 0.1, 0.3], [0.1, -0.15, 1.1], [-0.45, -0.1, -0.5], [0.9, 0.05, 0.2]].forEach(function (q, i) { var a = add(c, add(add(mul(X, q[0]), mul(Y, q[1])), [0, 0.095 + 0.01 * i, 0])), x = [Math.cos(q[2]) * 0.22, 0.01, Math.sin(q[2]) * 0.22], y = [-Math.sin(q[2]) * 0.095, 0.02, Math.cos(q[2]) * 0.095]; skin(k, [[add(a, sub(mul(x, -1), y)), add(a, sub(x, y))], [add(a, add(mul(x, -1), y)), add(a, add(x, y))]], tint("#7d8468"), { open: true, core: add(a, [0, -1, 0]) }); });
  }
  function helmet(P, m, dark) {
    var H = [[0, 24], [55, 20], [104, 12], [180, 4]], az = even(10); function ring(f, th, z) { return az.map(function (a) { a = a > 180 ? a - 360 : a; var g = Math.abs(a), p = skull(a, f(hang(H, g)), th); p[2] += (z || 0) * Math.cos(a * PI / 180); return P.face(p); }); }
    skin(P.k, [ring(function (e) { return e; }, 0.0), ring(function (e) { return e; }, 0.075, 0.03), ring(function (e) { return e + (90 - e) * 0.40; }, 0.110, 0.02), ring(function (e) { return e + (90 - e) * 0.78; }, 0.115), [P.face([0, 0.505, -0.05])]], function (i, j) { return i === 2 && j % 2 ? dark : m; }, { hard: [1], shift: 1, tone: function (i) { return i ? 0.8 : 0.1; } });
    [-1, 1].forEach(function (s) { strand(P.k, [[s * 0.262, 0.10, 0.03], [s * 0.225, -0.20, 0.02], [s * 0.02, -0.405, 0.16]].map(P.face), [0.016, 0.010], [s, 0, 0], dark, { n: 3, shut: false }); });
  }
  // A bicycle standing on the ground, its front toward +o. The saddle is at (0, 3.12, -0.92), the grips at (0.72, 3.40, 0.92)
  function bicycle(k) {
    var paint = tint("#2f4a45", 0.35), black = tint("#17181a", 0.7), steel = M.metal("#8f9396", { rough: 0.3 }), R = 1.10, axle = [[0, R + 0.02, -1.66], [0, R + 0.02, 1.70]], bb = [0, 0.92, -0.27], seat = [0, 2.92, -0.88], head = [0, 2.70, 1.10], fork = [0, 2.30, 1.23];
    function bar(a, b, r, m, n) { strand(k, [a, b], [r, r], [1, 0, 0.01], m, { n: n || 4, shut: false }); }
    axle.forEach(function (c, w) {
      var n = 16, T1 = []; for (var i = 0; i < n; i++) { var g = i / n * 2 * PI, d = [0, Math.cos(g), Math.sin(g)]; T1.push([[-0.058, R - 0.075], [0, R + 0.02], [0.058, R - 0.075]].map(function (p) { return add(add(c, mul(d, p[1])), [p[0], 0, 0]); })); } T1.push(T1[0]); skin(k, T1, black, { tone: function (i, j) { return j === 1 ? 0.3 : 0.6; } });
      for (var q = 0; q < 10; q++) { var a = q / 10 * 2 * PI + 0.2, e = [0, Math.cos(a), Math.sin(a)], x = [0, -e[2], e[1]]; skin(k, [[add(c, mul(x, -0.016)), add(c, mul(x, 0.016))], [add(add(c, mul(e, R - 0.11)), mul(x, -0.009)), add(add(c, mul(e, R - 0.11)), mul(x, 0.009))]], steel, { open: true, core: add(c, [-1, 0, 0]) }); }
      bar(add(c, [-0.19, 0, 0]), add(c, [0.19, 0, 0]), 0.045, steel); if (w) [-1, 1].forEach(function (s) { bar(add(c, [s * 0.14, 0, 0]), add(fork, [s * 0.10, 0, 0]), 0.034, paint); }); else [-1, 1].forEach(function (s) { bar(add(c, [s * 0.16, 0, 0]), add(seat, [s * 0.05, -0.38, 0.11]), 0.026, paint); bar(add(c, [s * 0.16, 0, 0]), add(bb, [s * 0.08, 0, 0]), 0.030, paint); });
    });
    bar(bb, seat, 0.050, paint, 5); bar(bb, add(fork, [0, 0.10, -0.03]), 0.062, paint, 5); bar(add(seat, [0, -0.32, 0.10]), add(head, [0, -0.06, 0]), 0.048, paint, 5); bar(fork, add(head, [0, 0.40, -0.12]), 0.058, paint, 5); bar(seat, add(seat, [0, 0.17, -0.05]), 0.036, steel);
    strand(k, [[-0.80, 3.40, 0.86], [-0.34, 3.36, 1.02], [0.34, 3.36, 1.02], [0.80, 3.40, 0.86]], [0.038, 0.038], [0, 1, 0], black, {}); skin(k, [[[0, 3.14, -1.26]], [[-0.23, 3.12, -1.14], [0, 3.17, -1.16], [0.23, 3.12, -1.14], [0, 3.03, -1.12]], [[-0.10, 3.12, -0.78], [0, 3.15, -0.78], [0.10, 3.12, -0.78], [0, 3.05, -0.78]], [[0, 3.11, -0.42]]], black, {});
    [-1, 1].forEach(function (s) { disc(k, add(bb, [s * 0.13, 0, 0]), even(8).map(function (g) { return add(bb, [s * 0.13, Math.cos(g * PI / 180) * 0.32, Math.sin(g * PI / 180) * 0.32]); }), [s, 0, 0], black); }); [[-1, 0.55, 0.20], [1, 1.20, -0.68]].forEach(function (p) { bar(add(bb, [p[0] * 0.17, 0, 0]), [p[0] * 0.19, p[1], p[2]], 0.032, steel); strand(k, [[p[0] * 0.20, p[1], p[2]], [p[0] * 0.48, p[1], p[2]]], [0.13, 0.035], [0, 1, 0], black, {}); });
    var lamp = [0, 3.13, 1.10]; k.ball(lamp, 0.075, M.light("#fff2d8", 2.2), { n: 5 }); k.light(0, 3.12, 1.42, "#fff0d2", 0.012, { r: 0.08 }); k.halo(0, 3.13, 1.22, 0.55, "#fff0d2", 0.20); k.ball([0, 2.96, -1.02], 0.055, M.light("#d8261c", 1.6), { n: 5 }); k.halo(0, 2.96, -1.12, 0.40, "#ff3a28", 0.18);
  }

  // ---------- people walking by. Their arms and legs swing.
  // A young woman in a long down coat, a knit cap over long hair, tall boots
  T.model("walk-a", { w: 1.8, h: 5.8, d: 1.1 }, function (k) {
    k.plot = false; k.at({ scale: 0.96 }, function () {
      var P = bones(k, { girl: true, walk: true, arm: [{ out: 0.22, reach: 0.95 }, { out: 0.22, reach: 0.95 }], head: { turn: -5 } }), coat = wear("coat");
      legs(P, "legging", { to: 1.52, n: 7, under: 2.30 }); shoes(P, { kind: "boot", shaft: 1.06, only: [0, 1, 3, 4, 5] });
      var C = puffer([[2.30, 0.625, 0.455, 0.490], [2.9, 0.590, 0.425, 0.455], [3.5, 0.545, 0.395, 0.395], [3.9, 0.560, 0.405, 0.390], [4.3, 0.600, 0.425, 0.415], [4.62, 0.640, 0.370, 0.410]], 6, 0.052).concat([[4.80, 0.625, 0.300, 0.360, 2.2, 0.05], [4.93, 0.450, 0.240, 0.300, 2, 0.10], [5.01, 0.280, 0.200, 0.250, 2, 0.12]]);
      top(P, hem(C, 0.08, 0.10), coat, { zip: true, sway: true, puff: 4.62, ang: RIBZ }); arm(P, 0, "puff", coat, { fat: 0.90, n: 6 }); arm(P, 1, "puff", coat, { fat: 0.90, n: 6 });
      face(P, { hat: true, ears: false, collar: true }); collar(P, UNDER, coat, { n: 9 }); beanie(P, wear("shirt")); longhair(P, { front: [1, 0.6] });
    });
  });

  // A student in a hooded sweatshirt and a ball cap, his books on his back
  T.model("walk-b", { w: 1.9, h: 6, d: 1.6 }, function (k) {
    k.plot = false; var P = bones(k, { walk: true, chest: { lean: 5 }, head: { nod: 2, turn: 4 } }), shirt = wear("shirt"), H = wide(CLOTHES.hoodie, 0.96);
    seat(P); legs(P, "jeans", { n: 7, only: [0, 1, 2, 3, 4, 6, 7, 8, 9] }); shoes(P, { only: [0, 1, 2, 4, 5] });
    top(P, hem(H), shirt, { ang: RIBZ, sway: 0.45 }); arm(P, 0, "hoodie", shirt, { n: 6 }); arm(P, 1, "hoodie", shirt, { n: 6 }); hood(P, shirt); patch(P, H, [[[-0.24, 3.66], [0.24, 3.66]], [[-0.40, 3.36], [0.40, 3.36]], [[-0.40, 3.08], [0.40, 3.08]]], shirt, { out: 0.035 }); cords(P, H, tint("#b9b3a4"), [4.42, 4.36]);
    face(P, { hat: true, collar: true }); fringe(P, CAP); ballcap(P, wear("coat")); backpack(P, tint("#2b2e33"));
  });

  // A woman in her fifties: a long belted wool coat, a wide scarf, gray or brown hair to the jaw, a bag on her shoulder
  T.model("walk-c", { w: 2, h: 5.6, d: 1.2 }, function (k) {
    k.plot = false; k.at({ scale: 0.95 }, function () {
      var H = CLOTHES.long, P = bones(k, { girl: true, walk: true, chest: { lean: 3 }, arm: [{ to: [-0.40, 4.02, 0.47], pole: [-1, -0.5, -0.5], loose: 0.12 }, { out: 0.20 }], head: { turn: 6 } }), coat = wear("coat");
      legs(P, "slim", { n: 7, only: [0, 2, 3, 4, 6, 7, 8, 9], under: 2.06 }); shoes(P, { kind: "dress", only: [0, 1, 3, 4, 5], heel: 0.10, tall: 1.25 });
      top(P, hem(H, 0.10, 0.06), coat, { ang: RIBZ, zip: true, sway: true }); arm(P, 0, "coat", coat, { n: 6, fat: 0.88, hand: { palm: [0.4, 0, -1], curl: 0.95, d: [0.35, 0.75, -0.1], thumb: [1, 0.2, 0.2] }, glove: wear("shoes") }); arm(P, 1, "coat", coat, { n: 6, fat: 0.88, glove: wear("shoes") });
      belt(P, H, 3.53, coat); lapels(P, coat, { y: 4.15, z: 0.43, w: 0.26, back: false }); scarf(P, wear("shirt"), { fat: 1.12, tails: [[0.13, 3.98, 0.12]], out: 0.485 });
      face(P, { ears: false, full: 0.05, part: "shoes" }); bob(P, { part: "shoes" }); shoulderbag(P, tint("#3a2a20", 0.6), -1);
    });
  });

  // A heavy man in his sixties: a canvas coat over his belly, a cap, khakis, one hand in his pocket
  T.model("walk-d", { w: 2, h: 6, d: 1.3 }, function (k) {
    k.plot = false; var H = CLOTHES.barn, P = bones(k, { walk: true, sj: 0.62, hj: 0.29, chest: { lean: 4 }, head: { shift: [0, 0, 0.03], turn: -6 }, arm: [{ out: 0.24 }, { to: [0.52, 3.06, 0.24], pole: [0.55, 0, -1], loose: 0.10 }] }), coat = wear("coat"), dark = tint("#2c241d", 0.95);
    legs(P, "slacks", { n: 7, fat: 1.10, under: 2.62 }); shoes(P, { wide: 1.06, only: [0, 1, 2, 4, 5] });
    top(P, hem(H, 0.10, 0.06), coat, { ang: RIBZ, zip: true, sway: true }); arm(P, 0, "coat", coat, { n: 6, fat: 1.08 }); arm(P, 1, "coat", coat, { n: 6, fat: 1.08, hand: false });
    [-1, 1].forEach(function (s) { patch(P, H, [[[s * 0.20, 3.34], [s * 0.36, 3.34], [s * 0.50, 3.34]], [[s * 0.20, 3.21], [s * 0.36, 3.21], [s * 0.50, 3.21]]], coat, { out: 0.032 }); });
    collar(P, [[4.90, 0.340, 0.285, 0.345], [5.09, 0.275, 0.245, 0.290], [5.13, 0.235, 0.205, 0.250], [5.00, 0.21, 0.17, 0.22]], dark, { n: 9 });
    face(P, { hat: true, full: 0.10, neckw: 1.08, part: "shoes" }); fringe(P, CAP, { part: "shoes" }); ballcap(P, wear("shirt"));
  });

  // A student out for the evening: a down vest over a hooded sweatshirt, leggings, a band over her ears, her hair in a tail
  T.model("walk-e", { w: 1.7, h: 5.6, d: 1.1 }, function (k) {
    k.plot = false; k.at({ scale: 0.95 }, function () {
      var P = bones(k, { girl: true, walk: true, chest: { lean: 3 }, head: { turn: 8 }, arm: [{ out: 0.20, reach: 0.94 }, { out: 0.20, reach: 0.94 }] }), vest = wear("coat"), shirt = wear("shirt"), H = hers(CLOTHES.down);
      seat(P, { fat: 0.97 }); legs(P, "legging", { n: 7 }); shoes(P, { only: [0, 1, 2, 4, 5] });
      var C = puffer(H, 5, 0.050).concat(hers(CLOTHES.downtop)); top(P, hem(C, 0.08, 0.09), vest, { ang: RIBZ, zip: true, puff: 4.62, sway: 0.45 }); arm(P, 0, "hoodie", shirt, { n: 6, fat: 0.90 }); arm(P, 1, "hoodie", shirt, { n: 6, fat: 0.90 }); hood(P, shirt, { big: 0.92 });
      face(P, { hat: false, ears: false }); ponytail(P, { at: 0.20, sway: 0.10 }); band(P, tint("#1c1c1f"));
    });
  });

  // A tall man of thirty or so: a parka with a furred hood, a short beard, a scarf in gold, a knit cap, both hands in his pockets
  T.model("walk-f", { w: 1.9, h: 6.2, d: 1.3 }, function (k) {
    k.plot = false; k.at({ scale: 1.02 }, function () {
      var H = CLOTHES.parka, P = bones(k, { walk: true, chest: { lean: 4 }, head: { nod: 6 }, arm: [{ to: [-0.47, 3.10, 0.17], pole: [-0.5, 0, -1], shrug: 0.03, loose: 0.10 }, { to: [0.47, 3.10, 0.17], pole: [0.5, 0, -1], shrug: 0.03, loose: 0.10 }] }), coat = wear("coat");
      legs(P, "slim", { n: 7, to: 1.80, under: 2.36 }); shoes(P, { kind: "boot", shaft: 0.66, shaftw: 1.12, only: [0, 1, 3, 4, 5] });
      top(P, hem(H, 0.10, 0.07), coat, { ang: RIBZ, zip: true, sway: true }); arm(P, 0, "coat", coat, { n: 6, hand: false }); arm(P, 1, "coat", coat, { n: 6, hand: false }); hood(P, coat, { fur: tint("#6b5a47", 1), big: 1.12 });
      [-1, 1].forEach(function (s) { patch(P, H, [[[s * 0.20, 3.50], [s * 0.35, 3.475], [s * 0.48, 3.45]], [[s * 0.20, 3.36], [s * 0.35, 3.335], [s * 0.48, 3.31]]], coat, { out: 0.032 }); });
      face(P, { lips: false, hat: true, ears: false }); beard(P); fringe(P, KNIT); beanie(P, wear("shirt")); scarf(P, tint("#a9791f"), { fat: 1.05 });
    });
  });

  // ---------- people standing about
  // Telling a story: her weight on one leg, one hand in the pocket of a short down jacket, the other one talking too
  T.model("stand-a", { w: 2.1, h: 5.8, d: 1.5 }, function (k) {
    k.plot = false; k.at({ scale: 0.96 }, function () {
      var P = bones(k, { girl: true, hip: { at: [0.09, 3.055, 0], roll: -5, turn: 6 }, chest: { turn: 12, roll: 4, lean: -3 }, head: { turn: 26, tilt: -7, nod: 2 },
        leg: [{ at: [-0.36, 0, 0.24], turn: -30 }, { at: [0.17, 0, -0.03], turn: 12 }], arm: [{ to: [-0.47, 3.13, 0.20], pole: [-0.55, 0, -1] }, { to: [0.83, 3.86, 0.66], pole: [0.75, -0.8, -0.3] }] }), coat = wear("coat"), H = hers(CLOTHES.down);
      seat(P); legs(P, "slim", { n: 6, to: 1.86 }); shoes(P, { kind: "boot", m: tint("#3b2c22", 0.7), shaft: 0.60, shaftw: 1.02, heel: 0.05, only: [0, 1, 3, 4, 5] });
      var C = puffer(H, 5, 0.055).concat(hers(CLOTHES.downtop)); top(P, hem(C, 0.08, 0.09), coat, { ang: RIBZ, zip: true, puff: 4.62 }); arm(P, 0, "puff", coat, { n: 6, fat: 0.92, hand: false }); arm(P, 1, "puff", coat, { n: 6, fat: 0.92, hand: { d: [0.55, 0.42, 0.72], palm: [-0.55, 0.85, 0.1], thumb: [0.2, 0.4, -0.9], curl: 0.2 } });
      face(P, { hat: true, ears: false, collar: true, smile: 0.7, open: 0.012 }); collar(P, UNDER, coat, { n: 9 }); beanie(P, tint("#c4bba8"), { pom: 0.105, lean: 0.03 }); longhair(P, { front: [0.6, 1] });
    });
  });

  // Hands deep in his jacket pockets, shoulders up against the cold
  T.model("stand-b", { w: 2, h: 6, d: 1.4 }, function (k) {
    k.plot = false; var H = CLOTHES.bomber, P = bones(k, { hip: { at: [-0.05, 3.075, 0.03], roll: 3, turn: -8 }, chest: { turn: -12, lean: 2, roll: -2 }, head: { turn: -28, tilt: 3, nod: 3 },
      leg: [{ at: [-0.24, 0, 0], turn: -14 }, { at: [0.36, 0, 0.16], turn: 24 }], arm: [{ to: [-0.60, 3.24, 0.23], pole: [-0.6, 0, -1], shrug: 0.05 }, { to: [0.40, 3.24, 0.38], pole: [0.6, 0, -1], shrug: 0.05 }] }), coat = wear("coat"), knit = tint("#26262a", 0.95);
    seat(P); legs(P, "jeans", { n: 8 }); shoes(P, { sole: tint("#c9c5ba") });
    top(P, hem(H, 0.10, 0.04), function (i) { return i < 2 ? knit : coat; }, { zip: true, hard: [1, 2] }); arm(P, 0, "coat", coat, { hand: false }); arm(P, 1, "coat", coat, { hand: false });
    [-1, 1].forEach(function (s) { patch(P, H, [[[s * 0.26, 3.60], [s * 0.34, 3.62]], [[s * 0.42, 3.26], [s * 0.50, 3.28]]], knit, { out: 0.03 }); });
    collar(P, [[4.93, 0.320, 0.255, 0.320], [5.12, 0.240, 0.222, 0.262], [5.12, 0.205, 0.190, 0.228], [5.00, 0.19, 0.16, 0.21]], knit); collar(P, CREW, wear("shirt"), { z: -0.045 });
    face(P, { lips: false }); hair(P, { sweep: 8, th: function (a, t) { a = Math.abs(a); return t > 0.95 ? 0.012 : t > 0.8 ? 0.026 : (a < 60 ? 0.085 : a > 140 ? 0.055 : 0.045); }, hem: [[0, 34], [28, 36], [55, 24], [80, -12], [104, 4], [134, -28], [180, -42]] }); beard(P);
  });

  // Laughing, his head back, a cup in his hand
  T.model("stand-c", { w: 2.3, h: 6, d: 2 }, function (k) {
    k.plot = false; var H = CLOTHES.hoodie, P = bones(k, { hip: { at: [0.06, 3.06, 0.10], roll: -3, turn: 8, lean: -4 }, chest: { turn: 14, lean: -9, roll: 4 }, head: { turn: 20, nod: -17, tilt: 7 },
      leg: [{ at: [-0.32, 0, 0.26], turn: -24 }, { at: [0.22, 0, -0.04], turn: 16 }], arm: [{ to: [-0.12, 3.62, 0.56], pole: [-1, -0.6, -0.2] }, { to: [0.72, 3.92, 0.74], pole: [0.8, -1, -0.2] }] }), shirt = wear("shirt");
    seat(P); legs(P, "jeans", { n: 8 }); shoes(P, { sole: tint("#c9c5ba") });
    top(P, hem(H), shirt, {}); arm(P, 0, "hoodie", shirt, { n: 6, hand: { d: [0.95, -0.15, 0.1], palm: [0, 0, -1], thumb: [0, 1, 0], curl: 0.35 } }); arm(P, 1, "hoodie", shirt, { n: 6, hand: { d: [0.05, 0.25, 1], palm: [-1, 0.1, 0.1], thumb: [0, 1, 0], curl: 0.8 } }); hood(P, shirt); cords(P, H, tint("#b9b3a4"), [4.42, 4.36]);
    var W = P.arm[1].W; cup(k, add(W, [-0.10, -0.20, 0.30]), [0.05, 1, 0.03], tint("#8d2b27", 0.5), { h: 0.42, r: 0.115, top: tint("#cfc9bd") });
    face(P, { hat: true, smile: 1.2, open: 0.045 }); mouth(P); fringe(P, CAPR); ballcap(P, wear("coat"), { back: true });
  });

  // Reading something on her phone. It lights her face
  T.model("stand-d", { w: 1.8, h: 5.5, d: 1.7 }, function (k) {
    k.plot = false; k.at({ scale: 0.95 }, function () {
      var H = hers(CLOTHES.parka, 0.06), P = bones(k, { girl: true, hip: { at: [-0.07, 3.06, 0], roll: 4 }, chest: { lean: 5, turn: -6, roll: -2 }, head: { nod: 27, turn: -6, tilt: 3, shift: [0, -0.02, 0.05] },
        leg: [{ at: [-0.18, 0, -0.02], turn: -10 }, { at: [0.30, 0, 0.18], turn: 22 }], arm: [{ to: [-0.13, 4.02, 0.80], pole: [-0.9, -1, -0.2] }, { to: [0.17, 3.96, 0.76], pole: [0.9, -1, -0.2] }] }), coat = wear("coat");
      legs(P, "slim", { n: 7, under: 2.36 }); shoes(P, { sole: tint("#c9c5ba"), only: [0, 1, 2, 4, 5] });
      top(P, hem(H, 0.10, 0.07), coat, { ang: RIBZ, zip: true }); arm(P, 0, "coat", coat, { n: 6, fat: 0.9, hand: { d: [0.30, 0.65, 0.55], palm: [0.6, 0.45, -0.65], thumb: [0.5, 0.2, -0.6], curl: 0.5 } }); arm(P, 1, "coat", coat, { n: 6, fat: 0.9, hand: { d: [-0.35, 0.60, 0.55], palm: [-0.6, 0.45, -0.65], thumb: [-0.5, 0.2, -0.6], curl: 0.5 } }); hood(P, coat, { fur: tint("#75634e", 1), big: 1.05 });
      [-1, 1].forEach(function (s) { patch(P, H, [[[s * 0.20, 3.42], [s * 0.34, 3.40], [s * 0.46, 3.38]], [[s * 0.20, 3.29], [s * 0.34, 3.27], [s * 0.46, 3.25]]], coat, { out: 0.032 }); });
      face(P, { hat: false, ears: false }); parted(P, { side: 5 }); longhair(P, { front: [0.9, 0.5], z: 0.02, tuck: true }); phone(P, [0.02, 4.36, 0.98]);
    });
  });

  // ---------- people together
  // Arm in arm: he has his hand in his pocket and she has hers through his arm. The free arms and all four legs swing
  T.model("pair-a", { w: 3.2, h: 6, d: 1.3 }, function (k) {
    k.plot = false;
    k.at({ at: [-0.70, 0, 0] }, function () {
      var H = CLOTHES.peacoat, P = bones(k, { walk: true, chest: { lean: 3, turn: 4 }, head: { turn: 24, tilt: 4, nod: 3 }, arm: [{ out: 0.18 }, { to: [0.40, 3.42, 0.40], pole: [0.7, 0, -1], still: true }] }), coat = tint("#33363d", 0.95), dark = tint("#17181a", 0.5);
      legs(P, "jeans", { n: 7, under: 2.52 }); shoes(P, { only: [0, 1, 2, 4, 5] });
      top(P, hem(H, 0.10, 0.06), wear("coat"), { ang: RIBZ, zip: true, sway: true }); arm(P, 0, "coat", wear("coat"), { n: 6 }); arm(P, 1, "coat", wear("coat"), { n: 6, hand: false });
      lapels(P, wear("coat"), { y: 4.12, z: 0.455 }); buttons(P, H, [[-0.14, 3.86], [0.14, 3.86], [-0.13, 3.50], [0.13, 3.50]], dark, 0.030); scarf(P, tint("#8b8478"), { n: 8, fat: 0.92 });
      face(P, { collar: true, smile: 0.5 }); hair(P, { sweep: -8, th: function (a, t) { a = Math.abs(a); return t > 0.95 ? 0.012 : t > 0.8 ? 0.024 : (a < 60 ? 0.075 : a > 140 ? 0.055 : 0.045); }, hem: [[0, 33], [28, 35], [55, 24], [80, -12], [104, 4], [134, -28], [180, -42]] });
    });
    k.at({ at: [0.64, 0, 0], scale: 0.94 }, function () {
      var P = bones(k, { girl: true, walk: true, flip: true, chest: { lean: 3, turn: -8, roll: -2 }, head: { turn: -24, tilt: -11, nod: 2 }, arm: [{ to: [-0.70, 3.90, 0.50], pole: [-0.3, -1, -0.4], still: true }, { out: 0.20 }] }), coat = wear("shirt"), H = hers(CLOTHES.down);
      seat(P); legs(P, "slim", { n: 7, to: 1.80 }); shoes(P, { kind: "boot", shaft: 0.66, only: [0, 1, 3, 4, 5] });
      var C = puffer(H, 5, 0.052).concat(hers(CLOTHES.downtop)); top(P, hem(C, 0.08, 0.09), coat, { ang: RIBZ, puff: 4.62, sway: 0.45 }); arm(P, 0, "puff", coat, { n: 6, fat: 0.88, hand: { d: [-0.8, 0.1, 0.45], palm: [-0.3, -1, 0], thumb: [0.3, 0.2, 1], curl: 0.6 } }); arm(P, 1, "puff", coat, { n: 6, fat: 0.88 });
      face(P, { hat: true, ears: false, collar: true, smile: 0.9 }); collar(P, UNDER, coat, { n: 8 }); beanie(P, wear("coat")); longhair(P, { front: [0.5, 1] });
    });
  });

  // Two friends who have run into each other
  T.model("pair-b", { w: 4.1, h: 6, d: 1.6 }, function (k) {
    k.plot = false;
    k.at({ at: [-1.12, 0, 0.05], turn: 42, scale: 0.95 }, function () {
      var H = hers(CLOTHES.hoodie, 0.04), P = bones(k, { girl: true, hip: { at: [-0.08, 3.055, 0], roll: 5 }, chest: { roll: -4, lean: -2, turn: 6 }, head: { turn: 12, tilt: 5, nod: -3 },
        leg: [{ at: [-0.17, 0, 0], turn: -12 }, { at: [0.36, 0, 0.22], turn: 26 }], arm: [{ to: [-0.40, 3.40, 0.40], pole: [-1, 0, -0.8] }, { to: [0.36, 4.16, 0.62], pole: [0.8, -1, -0.2] }] }), shirt = wear("shirt");
      seat(P); legs(P, "legging", { n: 7 }); shoes(P, { sole: tint("#cfcbc2"), only: [0, 1, 2, 4, 5] });
      top(P, hem(H), shirt, { ang: RIBZ }); arm(P, 0, "hoodie", shirt, { n: 6, fat: 0.92, hand: false }); arm(P, 1, "hoodie", shirt, { n: 6, fat: 0.92, hand: { d: [-0.2, 0.75, 0.6], palm: [-0.7, 0.3, -0.5], thumb: [-0.4, 0.4, -0.6], curl: 0.3 } }); hood(P, shirt); patch(P, H, [[[-0.24, 3.64], [0.24, 3.64]], [[-0.40, 3.36], [0.40, 3.36]], [[-0.40, 3.08], [0.40, 3.08]]], shirt, { out: 0.035 });
      face(P, { ears: false, collar: true, smile: 1, open: 0.01 }); ponytail(P, { at: 0.24, sway: -0.08 });
    });
    k.at({ at: [1.12, 0, -0.05], turn: -40 }, function () {
      var H = CLOTHES.down, P = bones(k, { hip: { at: [0.06, 3.065, 0], roll: -4 }, chest: { roll: 3, turn: -4 }, head: { turn: -8, nod: 5, tilt: -3 }, skin: null,
        leg: [{ at: [-0.36, 0, 0.18], turn: -24 }, { at: [0.20, 0, -0.02], turn: 14 }], arm: [{ to: [-0.62, 3.58, 0.74], pole: [-0.8, -1, -0.1] }, { to: [0.47, 3.20, 0.22], pole: [0.6, 0, -1] }] }), coat = wear("coat");
      seat(P); legs(P, "jeans", { n: 7 }); shoes(P, { kind: "boot", m: tint("#5b4230", 0.75), only: [0, 1, 2, 4, 5] });
      var C = puffer(H, 4, 0.055).concat(CLOTHES.downtop); top(P, hem(C, 0.08, 0.09), coat, { ang: RIBZ, zip: true, puff: 4.62 }); arm(P, 0, "coat", coat, { n: 6, hand: { d: [-0.35, 0.35, 0.9], palm: [0.5, 0.85, 0.1], thumb: [-1, 0.4, 0.1], curl: 0.15 } }); arm(P, 1, "coat", coat, { n: 6, hand: false });
      face(P, { lips: false, hat: true, collar: true, smile: 0.4, open: 0.015 }); collar(P, STAND, coat, { n: 9 }); beanie(P, tint("#2c3440"), { lean: 0.09 }); fringe(P, KNIT); beard(P);
    });
  });

  // Four friends in a loose circle. One has just told the others something
  T.model("group-a", { w: 4.7, h: 6, d: 4.4 }, function (k) {
    k.plot = false;
    k.at({ at: [-1.72, 0, -0.20], turn: 72, scale: 0.95 }, function () {      // on the left, a cup in both hands
      var H = hers(CLOTHES.peacoat, 0.08), P = bones(k, { girl: true, few: true, hip: { at: [0.07, 3.06, 0], roll: -4 }, chest: { roll: 3, turn: -14 }, head: { turn: -22, tilt: 4 }, leg: [{ at: [-0.34, 0, 0.16], turn: -24 }, { at: [0.18, 0, 0], turn: 8 }], arm: [{ to: [-0.12, 3.94, 0.66], pole: [-1, -0.8, 0] }, { to: [0.18, 3.90, 0.64], pole: [1, -0.8, 0] }] }), coat = wear("coat");
      legs(P, "slim", { under: 2.52 }); shoes(P, { kind: "boot", m: tint("#231f1d", 0.55) }); top(P, hem(H, 0.1, 0.06), coat, { zip: true }); [0, 1].forEach(function (i) { arm(P, i, "coat", coat, { fat: 0.9, hand: { d: [i ? -0.7 : 0.7, 0.3, 0.4], palm: [i ? -0.4 : 0.4, 0, -1], thumb: [0, 1, 0], curl: 0.6 } }); });
      cup(k, P.body([0.03, 3.80, 0.76]), [0, 1, 0.05], tint("#d5cfc2"), { h: 0.38, lid: true, top: tint("#2a2622") }); scarf(P, tint("#7c2f2b"), { hair: true }); face(P, { ears: false, smile: 0.8 }); parted(P); longhair(P, { front: [0.7, 0.4] });
    });
    k.at({ at: [0.46, 0, -1.42], turn: -14 }, function () {                   // at the back, facing us, laughing
      var H = CLOTHES.hoodie, P = bones(k, { few: true, hip: { at: [-0.05, 3.06, 0.06], roll: 3, lean: -3 }, chest: { lean: -8, roll: -4, turn: 6 }, head: { nod: -14, turn: 12, tilt: -6 }, leg: [{ at: [-0.22, 0, 0], turn: -14 }, { at: [0.36, 0, 0.16], turn: 24 }], arm: [{ to: [-0.72, 3.88, 0.60], pole: [-0.8, -1, -0.2] }, { to: [0.10, 3.60, 0.55], pole: [1, -0.6, -0.2] }] }), shirt = wear("shirt");
      seat(P); legs(P, "jeans", {}); shoes(P, {}); top(P, hem(H), shirt, {}); arm(P, 0, "hoodie", shirt, { hand: { d: [0, 0.2, 1], palm: [1, 0.1, 0], thumb: [0, 1, 0], curl: 0.8 } }); arm(P, 1, "hoodie", shirt, { hand: { d: [-0.95, -0.1, 0.2], palm: [0, 0, -1], thumb: [0, 1, 0] } }); hood(P, shirt);
      cup(k, add(P.arm[0].W, [0.10, -0.20, 0.28]), [0, 1, 0], tint("#8d2b27", 0.5), { h: 0.42, r: 0.115, top: tint("#cfc9bd") }); face(P, { hat: true, ears: true, smile: 1.2, open: 0.045 }); mouth(P); fringe(P, CAPR); ballcap(P, tint("#1d1e22"), { back: true });
    });
    k.at({ at: [1.72, 0, -0.02], turn: -72 }, function () {                   // on the right, hands in the pockets of a dark coat
      var H = CLOTHES.peacoat, P = bones(k, { few: true, skin: tint("#8f6a53", 0.7), hair: tint("#17130f", 0.7), hip: { at: [0.05, 3.07, 0], roll: -3 }, chest: { turn: 8, lean: 2 }, head: { turn: -10, nod: 4 }, leg: [{ at: [-0.32, 0, 0.12], turn: -20 }, { at: [0.20, 0, 0], turn: 12 }], arm: [{ to: [-0.50, 3.16, 0.18], pole: [-0.5, 0, -1], shrug: 0.04 }, { to: [0.50, 3.16, 0.18], pole: [0.5, 0, -1], shrug: 0.04 }] }), coat = tint("#2c3037");
      legs(P, "slacks", { m: tint("#4b4338"), under: 2.52 }); shoes(P, { kind: "boot", m: tint("#3b2a1e", 0.6) }); top(P, hem(H, 0.1, 0.06), coat, { ang: RIBZ }); arm(P, 0, "coat", coat, { hand: false }); arm(P, 1, "coat", coat, { hand: false }); lapels(P, coat, { y: 4.12, z: 0.455, back: false }); scarf(P, tint("#a9791f"), { tails: [[-0.12, 4.02, 0.12]], out: 0.50 });
      face(P, { lips: false, hat: true, ears: true, smile: 0.6 }); beanie(P, tint("#232427")); fringe(P, KNIT); beard(P);
    });
    k.at({ at: [-0.58, 0, 1.38], turn: 160, scale: 0.96 }, function () {      // her back to us, a denim jacket, her hair in a tail
      var H = hers(CLOTHES.bomber, 0.08), P = bones(k, { girl: true, few: true, hair: tint("#3a2313", 0.6), hip: { at: [-0.08, 3.055, 0], roll: 5 }, chest: { roll: -4, turn: 8 }, head: { turn: 24, tilt: 4 }, leg: [{ at: [-0.16, 0, 0], turn: -6 }, { at: [0.36, 0, 0.14], turn: 26 }], arm: [{ to: [-0.42, 3.14, -0.40], pole: [-1, 0, -0.35] }, { to: [0.42, 3.14, -0.40], pole: [1, 0, -0.35] }] }), jean = tint("#3d4c63");
      seat(P, { m: tint("#232529") }); legs(P, "legging", { m: tint("#232529") }); shoes(P, { m: tint("#bdb7aa", 0.7) }); top(P, hem(H, 0.1, 0.05), jean, {}); arm(P, 0, "coat", jean, { fat: 0.9, hand: false }); arm(P, 1, "coat", jean, { fat: 0.9, hand: false }); hood(P, tint("#8f8b83"), {}); face(P, { ears: false }); ponytail(P, { at: 0.20, sway: 0.08 });
    });
  });

  // Six people waiting to be let in. The door is at the left end
  T.model("group-b", { w: 12.3, h: 6, d: 2.5 }, function (k) {
    k.plot = false;
    k.at({ at: [-5.55, 0, 0.05], turn: -84 }, function () {                   // first in line, cold
      var H = CLOTHES.down, P = bones(k, { few: true, hip: { at: [0.02, 3.07, 0] }, chest: { lean: 4 }, head: { nod: 2, turn: 8 }, leg: [{ at: [-0.25, 0, 0.10], turn: -10 }, { at: [0.25, 0, -0.06], turn: 14 }], arm: [{ to: [-0.46, 3.16, 0.20], pole: [-0.5, 0, -1], shrug: 0.06 }, { to: [0.46, 3.16, 0.20], pole: [0.5, 0, -1], shrug: 0.06 }] }), coat = wear("coat");
      seat(P); legs(P, "jeans", {}); shoes(P, {}); var C = puffer(H, 4, 0.055).concat(CLOTHES.downtop); top(P, hem(C, 0.08, 0.09), coat, { zip: true, puff: 4.62 }); arm(P, 0, "puff", coat, { hand: false }); arm(P, 1, "puff", coat, { hand: false }); collar(P, STAND, coat); face(P, { hat: true, ears: true }); fringe(P, CAP); ballcap(P, tint("#24262b"));
    });
    k.at({ at: [-3.35, 0, 0.18], turn: -20, scale: 0.95 }, function () {      // she has turned round to talk to the one behind her
      var H = hers(CLOTHES.long), P = bones(k, { girl: true, few: true, hip: { at: [0.08, 3.06, 0], roll: -5 }, chest: { turn: 24, roll: 4 }, head: { turn: 48, tilt: -4 }, leg: [{ at: [-0.34, 0, 0.14], turn: -30 }, { at: [0.17, 0, 0], turn: 10 }], arm: [{ to: [-0.44, 3.10, 0.16], pole: [-0.6, 0, -1] }, { to: [0.86, 3.86, 0.42], pole: [0.6, -1, -0.4] }] }), coat = tint("#8b7355");
      legs(P, "slim", { under: 2.06, to: 1.78 }); shoes(P, { kind: "boot", m: tint("#3a2a20", 0.65), shaft: 0.7, shaftw: 1.14 }); top(P, hem(H, 0.1, 0.06), coat, { ang: RIBZ }); belt(P, H, 3.53, coat); arm(P, 0, "coat", coat, { fat: 0.88, hand: false }); arm(P, 1, "coat", coat, { fat: 0.88, hand: { d: [0.7, 0.4, 0.4], palm: [-0.3, 0.9, 0.2], thumb: [0, 0.2, -1], curl: 0.2 } }); scarf(P, wear("shirt"), { fat: 1.05 }); face(P, { ears: false, smile: 0.9 }); bob(P, { n: 7 });
    });
    k.at({ at: [-1.15, 0, -0.05], turn: -72 }, function () {                  // he is laughing at it
      var H = CLOTHES.hoodie, P = bones(k, { few: true, skin: tint("#6c4f3f", 0.7), hair: tint("#120f0d", 0.7), hip: { at: [-0.05, 3.065, 0.04], roll: 3 }, chest: { lean: -5, roll: -3 }, head: { nod: -9, turn: 4 }, leg: [{ at: [-0.22, 0, 0], turn: -12 }, { at: [0.34, 0, 0.16], turn: 24 }], arm: [{ to: [-0.34, 3.36, 0.46], pole: [-1, 0, -0.7] }, { to: [0.34, 3.36, 0.46], pole: [1, 0, -0.7] }] }), shirt = wear("shirt");
      seat(P); legs(P, "jeans", { m: tint("#5a4c39") }); shoes(P, {}); top(P, hem(H), shirt, {}); arm(P, 0, "hoodie", shirt, { hand: false }); arm(P, 1, "hoodie", shirt, { hand: false }); hood(P, shirt); patch(P, H, [[[-0.26, 3.66], [0.26, 3.66]], [[-0.42, 3.10], [0.42, 3.10]]], shirt, { out: 0.045 }); face(P, { ears: true, smile: 1.1, open: 0.04 }); mouth(P); hair(P, { th: 0.035 });
    });
    k.at({ at: [1.10, 0, 0.22], turn: -38, scale: 0.94 }, function () {       // lost in her phone
      var H = hers(CLOTHES.bomber, 0.08), P = bones(k, { girl: true, few: true, hip: { at: [-0.07, 3.06, 0], roll: 4 }, chest: { lean: 5 }, head: { nod: 26, shift: [0, -0.02, 0.05] }, leg: [{ at: [-0.18, 0, 0], turn: -8 }, { at: [0.34, 0, 0.18], turn: 28 }], arm: [{ to: [-0.12, 3.98, 0.76], pole: [-0.9, -1, -0.2] }, { to: [0.46, 3.24, 0.24], pole: [0.6, 0, -1] }] }), coat = tint("#1f2125", 0.6);
      seat(P); legs(P, "slim", {}); shoes(P, { m: tint("#c6c1b5", 0.7) }); top(P, hem(H, 0.1, 0.05), coat, { ang: RIBZ }); arm(P, 0, "coat", coat, { fat: 0.88, hand: { d: [0.30, 0.65, 0.5], palm: [0.5, 0.45, -0.6], thumb: [0.6, 0.2, -0.5], curl: 0.5 } }); arm(P, 1, "coat", coat, { fat: 0.88, hand: false }); hood(P, wear("shirt"), {}); face(P, { hat: true, ears: false }); longhair(P, { front: [0.8, 0.9], tuck: true }); beanie(P, tint("#b88a2a"), { pom: 0.10 }); phone(P, [-0.04, 4.30, 0.92], { power: 0.0025 });
    });
    k.at({ at: [3.30, 0, -0.10], turn: -24 }, function () {                   // arms folded
      var H = CLOTHES.barn.map(function (r) { return [r[0], r[1], Math.min(r[2], 0.47), r[3], r[4], r[5]]; }), P = bones(k, { few: true, hair: tint("#6d6a64", 0.7), hip: { at: [0.06, 3.07, 0], roll: -3 }, chest: { lean: -3, turn: -10 }, head: { turn: -34, nod: 2 }, leg: [{ at: [-0.34, 0, 0.10], turn: -22 }, { at: [0.20, 0, 0], turn: 14 }], arm: [{ to: [0.22, 3.96, 0.60], pole: [-1, -0.7, 0] }, { to: [-0.24, 4.06, 0.66], pole: [1, -0.7, 0] }] }), coat = tint("#4d5140");
      seat(P); legs(P, "slacks", { m: tint("#2f3440") }); shoes(P, { kind: "boot", m: tint("#4a3425", 0.6) }); top(P, hem(H, 0.1, 0.06), coat, { ang: RIBZ }); arm(P, 0, "coat", coat, { hand: { d: [1, 0.05, -0.1], palm: [0, -0.2, -1], thumb: [0, 1, 0], curl: 0.6 } }); arm(P, 1, "coat", coat, { hand: { d: [-1, 0.05, -0.15], palm: [0, -0.2, -1], thumb: [0, 1, 0], curl: 0.6 } }); collar(P, STAND, tint("#2b231c")); face(P, { ears: true, full: 0.06 }); hair(P, { hem: [[0, 44], [40, 42], [78, -8], [112, 0], [180, -40]], th: 0.03 });
    });
    k.at({ at: [5.45, 0, 0.12], turn: -66, scale: 0.96 }, function () {       // last, up on her toes to see how long the line is
      var P = bones(k, { girl: true, few: true, hip: { at: [0, 3.235, 0.14], turn: 6 }, chest: { lean: 5, roll: 5, turn: 8 }, head: { turn: 14, nod: -7, tilt: 8 }, leg: [{ at: [-0.18, 0.165, 0.02], pitch: 19 }, { at: [0.18, 0.165, -0.03], pitch: 19 }], arm: [{ to: [-0.26, 3.98, 0.64], pole: [-1, -0.5, -0.1] }, { to: [0.22, 4.10, 0.68], pole: [1, -0.5, -0.1] }] }), coat = wear("shirt"), C = puffer(hers(CLOTHES.down), 4, 0.052).concat(hers(CLOTHES.downtop));
      seat(P, { m: tint("#1d1e22") }); legs(P, "legging", { m: tint("#1d1e22"), to: 1.5 }); shoes(P, { kind: "boot", m: tint("#221e1d", 0.55), shaft: 1.05 }); top(P, hem(C, 0.08, 0.09), coat, { ang: RIBZ, puff: 4.62 }); arm(P, 0, "puff", coat, { fat: 0.88, hand: { d: [0.8, 0.3, 0.1], palm: [0, 0, -1], thumb: [0, 1, 0], curl: 0.7 } }); arm(P, 1, "puff", coat, { fat: 0.88, hand: { d: [-0.8, 0.3, 0.1], palm: [0, 0, -1], thumb: [0, 1, 0], curl: 0.7 } }); collar(P, STAND, coat); face(P, { hat: true, ears: false }); ponytail(P, { at: -0.05, hat: true }); fringe(P, CAP, { hem: TRIM.nape }); ballcap(P, wear("coat"));
    });
  });

  // ---------- sitting. The seat of the chair is 1.5 ft up and goes from o -0.7 to 0.7; the chair is somebody else's
  // Leaning in, a warm cup in both hands
  T.model("sit-a", { w: 1.9, h: 4.6, d: 2.4 }, function (k) {
    k.plot = false; k.at({ scale: 0.97 }, function () {
      var F = [1.56, 0.70], P = bones(k, { sits: true, girl: true, hip: { at: [0, 1.86, -0.18], lean: -6 }, chest: { lean: 13, turn: 8 }, head: { turn: 26, nod: 4, tilt: 5 }, leg: [{ at: [-0.24, 0, 1.02], turn: -8, pole: [-0.12, 0.4, 1] }, { at: [0.20, 0, 1.24], turn: 10, pole: [0.05, 0.4, 1] }],
        arm: [{ to: [-0.15, 2.78, 0.86], pole: [-1, -0.8, 0] }, { to: [0.17, 2.76, 0.86], pole: [1, -0.8, 0] }] }), shirt = wear("shirt"), H = hers(CLOTHES.hoodie, 0.06);
      seat(P, { floor: F }); legs(P, "slim", { n: 7, floor: F }); shoes(P, { kind: "boot", m: tint("#5a4030", 0.7), only: [0, 1, 2, 4, 5] });
      top(P, hem(H), shirt, { ang: RIBZ, shape: lap }); [0, 1].forEach(function (i) { arm(P, i, "hoodie", shirt, { n: 6, fat: 0.95, hand: { d: [i ? -0.55 : 0.55, 0.35, 0.55], palm: [i ? -0.6 : 0.6, 0, -0.7], thumb: [0, 1, 0.1], curl: 0.55 } }); }); collar(P, [[4.93, 0.26, 0.205, 0.265], [5.03, 0.215, 0.190, 0.228], [5.20, 0.185, 0.175, 0.205], [5.19, 0.155, 0.145, 0.175], [5.06, 0.15, 0.14, 0.17]], shirt, { n: 8, hard: [2, 3] });
      cup(k, [0.01, 2.60, 1.06], [0, 1, 0], tint("#cdc6b8"), { h: 0.36, r: 0.11, top: tint("#3a2417") }); scarf(P, wear("coat"), { n: 8, fat: 0.95, tails: [[-0.13, 4.12, 0.11]], out: 0.47 });
      face(P, { ears: false, collar: true, smile: 0.8 }); bun(P);
    });
  });

  // Leaning back with one leg over the other, telling it with one hand
  T.model("sit-b", { w: 2.4, h: 4.7, d: 3 }, function (k) {
    k.plot = false; var F = [1.55, 0.70], H = CLOTHES.bomber, P = bones(k, { sits: true, hip: { at: [0, 1.86, -0.10], lean: -14 }, chest: { lean: -7, turn: -10 }, head: { turn: -34, nod: 3, tilt: -3, shift: [0, 0, 0.04] }, leg: [{ at: [-0.12, 0, 1.14], turn: -6, pole: [-0.05, 0.4, 1] }, { at: [-0.46, 0.72, 1.62], turn: -34, pitch: -14, pole: [0.1, 1, 0.3] }],
      arm: [{ to: [-0.72, 3.02, 0.62], pole: [-0.8, -1, -0.2] }, { to: [0.36, 2.28, 0.74], pole: [1, -0.1, -0.5] }] }), coat = wear("coat"), dark = tint("#26262a", 0.95);
    seat(P, { floor: F }); legs(P, "jeans", { n: 7, floor: F }); shoes(P, { sole: tint("#c9c5ba"), only: [0, 1, 2, 4, 5] });
    top(P, hem(H, 0.10, 0.04), function (i) { return i < 2 ? dark : coat; }, { ang: RIBZ, zip: true, hard: [1, 2], shape: lap }); arm(P, 0, "coat", coat, { n: 6, hand: { d: [-0.45, 0.55, 0.7], palm: [0.65, 0.65, 0.1], thumb: [-0.4, 0.5, -0.8], curl: 0.15 } }); arm(P, 1, "coat", coat, { n: 6, hand: { d: [-0.35, -0.25, 0.9], palm: [0, -1, -0.2], thumb: [-1, 0, 0.1], curl: 0.35 } });
    collar(P, [[4.93, 0.320, 0.255, 0.320], [5.12, 0.240, 0.222, 0.262], [5.12, 0.205, 0.190, 0.228], [5.00, 0.19, 0.16, 0.21]], dark, { n: 8 });
    face(P, { hat: true, smile: 0.7, open: 0.02 }); fringe(P, CAP); ballcap(P, wear("shirt"));
  });

  // ---------- waving: the game lifts the right arm, which hangs here with its palm turned back
  T.model("wave-a", { w: 2.4, h: 6.1, d: 1.4 }, function (k) {
    k.plot = false; k.at({}, function () {
      var H = hers(CLOTHES.hoodie, 0.05), P = bones(k, { girl: true, hip: { at: [-0.07, 3.06, 0], roll: 4, turn: 6 }, chest: { roll: -5, lean: -2, turn: 8 }, head: { nod: -7, tilt: 6, turn: 6 }, leg: [{ at: [-0.18, 0, 0], turn: -10 }, { at: [0.34, 0, 0.15], turn: 22 }],
        arm: [{ to: [-0.42, 3.40, 0.42], pole: [-1, 0, -0.8] }, { to: [1.02, 3.04, 0.36], pole: [1, -0.2, -0.2], free: true }] }), shirt = wear("shirt");
      seat(P); legs(P, "legging", { n: 7, to: 1.84 }); shoes(P, { kind: "boot", m: tint("#735539", 0.9), shaft: 0.62, only: [0, 1, 3, 4, 5] });
      top(P, hem(H), shirt, { ang: RIBZ }); arm(P, 0, "hoodie", shirt, { n: 6, fat: 0.94, hand: false }); arm(P, 1, "hoodie", shirt, { n: 6, fat: 0.94, hand: { d: [0.02, -1, 0.05], palm: [0, 0.2, -1], thumb: [-1, 0, 0], spread: true, size: 0.95 } }); hood(P, shirt); patch(P, H, [[[-0.24, 3.64], [0.24, 3.64]], [[-0.40, 3.36], [0.40, 3.36]], [[-0.40, 3.08], [0.40, 3.08]]], shirt, { out: 0.035 });
      face(P, { hat: true, ears: false, collar: true, smile: 1.1, open: 0.03 }); mouth(P); beanie(P, wear("coat"), { pom: 0.105, lean: 0.03 }); longhair(P, { front: [1, 0.7], tuck: true });
    });
  });

  T.model("wave-b", { w: 2.5, h: 6, d: 1.3 }, function (k) {
    k.plot = false; var H = CLOTHES.bomber, P = bones(k, { hip: { at: [-0.06, 3.07, 0], roll: 3 }, chest: { roll: -5, turn: 6, lean: -1 }, head: { nod: -5, turn: 10, tilt: 4 }, leg: [{ at: [-0.30, 0, 0.02], turn: -16 }, { at: [0.32, 0, 0.12], turn: 18 }],
      arm: [{ to: [-0.52, 3.18, 0.26], pole: [-0.6, 0, -1] }, { to: [1.14, 3.02, 0.36], pole: [1, -0.2, -0.2], free: true }] }), coat = wear("coat"), knit = tint("#26262a", 0.95);
    seat(P); legs(P, "jeans", { n: 7 }); shoes(P, { sole: tint("#c9c5ba"), only: [0, 1, 2, 4, 5] });
    top(P, hem(H, 0.10, 0.04), function (i) { return i < 2 ? knit : coat; }, { ang: RIBZ, zip: true, hard: [1, 2] }); arm(P, 0, "coat", coat, { n: 6, hand: false }); arm(P, 1, "coat", coat, { n: 6, hand: { d: [0.02, -1, 0.05], palm: [0, 0.2, -1], thumb: [-1, 0, 0], spread: true } });
    [-1, 1].forEach(function (s) { patch(P, H, [[[s * 0.26, 3.60], [s * 0.34, 3.62]], [[s * 0.42, 3.26], [s * 0.50, 3.28]]], knit, { out: 0.03 }); });
    scarf(P, tint("#a9791f"), { n: 8, tails: [[-0.15, 3.86, 0.12], [0.10, 4.12, 0.11]], out: 0.50 }); face(P, { collar: true, smile: 1, open: 0.03 }); mouth(P);
    hair(P, { sweep: 8, th: function (a, t) { a = Math.abs(a); return t > 0.95 ? 0.012 : t > 0.8 ? 0.026 : (a < 60 ? 0.085 : a > 140 ? 0.055 : 0.050); }, hem: [[0, 32], [28, 34], [55, 22], [80, -14], [104, -2], [134, -34], [180, -46]] });
  });

  // ---------- up for the game: black and gold, and no letters or badges on any of it
  // A gold hooded sweatshirt, a black cap, a fist in the air
  T.model("fan-a", { w: 2.9, h: 6.7, d: 1.6 }, function (k) {
    k.plot = false; var H = CLOTHES.hoodie, gold = tint("#bd8a24"), black = tint("#222226"), P = bones(k, { hip: { at: [-0.07, 3.03, 0.04], roll: 4, turn: 6 }, chest: { roll: -6, lean: -4, turn: 10 }, head: { nod: -8, turn: 16, tilt: 3 }, leg: [{ at: [-0.36, 0, -0.10], turn: -26 }, { at: [0.38, 0, 0.26], turn: 14 }],
      arm: [{ to: [-0.66, 3.92, 0.62], pole: [-1, -0.7, -0.1] }, { to: [0.86, 6.32, 0.34], pole: [1, -0.1, 0.1], shrug: 0.13 }] });
    seat(P); legs(P, "jeans", { n: 7 }); shoes(P, { sole: tint("#c9c5ba"), only: [0, 1, 2, 4, 5] });
    top(P, hem(H), gold, { ang: RIBZ }); arm(P, 0, "hoodie", gold, { n: 6, hand: { d: [0.35, 0.75, 0.35], palm: [0.6, 0, -0.7], thumb: [-0.6, 0.2, -0.4], fist: true } }); arm(P, 1, "hoodie", gold, { n: 6, hand: { d: [-0.08, 1, 0.05], palm: [-0.55, 0, 0.8], thumb: [-0.8, 0, -0.5], fist: true } }); hood(P, black); cords(P, H, black, [4.40, 4.34]); patch(P, H, [[[-0.24, 3.66], [0.24, 3.66]], [[-0.40, 3.36], [0.40, 3.36]], [[-0.40, 3.08], [0.40, 3.08]]], gold, { out: 0.035 });
    face(P, { hat: true, smile: 1, open: 0.055 }); mouth(P); fringe(P, CAP); ballcap(P, black);
  });

  // A black down jacket, a gold scarf and a gold cap with a bobble, shouting through her hands
  T.model("fan-b", { w: 2.2, h: 5.9, d: 1.6 }, function (k) {
    k.plot = false; k.at({ scale: 0.97 }, function () {
      var H = hers(CLOTHES.down), gold = tint("#bd8a24"), black = tint("#202125", 0.6), P = bones(k, { girl: true, hip: { at: [0.05, 3.03, -0.04], roll: -4 }, chest: { lean: 7, roll: 3 }, head: { nod: -4, turn: -8 }, leg: [{ at: [-0.34, 0, 0.20], turn: -16 }, { at: [0.28, 0, -0.14], turn: 18 }],
        arm: [{ to: [-0.33, 4.93, 0.66], pole: [-1, -0.75, -0.1] }, { to: [0.27, 4.93, 0.68], pole: [1, -0.75, -0.1] }] });
      seat(P); legs(P, "slim", { n: 6, to: 1.80, only: [0, 1, 2, 4, 6, 7, 8, 9] }); shoes(P, { kind: "boot", m: tint("#211e1d", 0.55), shaft: 0.68, only: [0, 1, 3, 4, 5] });
      var C = puffer(H, 5, 0.055).concat(hers(CLOTHES.downtop)); top(P, hem(C, 0.08, 0.09), black, { ang: RIBZ, puff: 4.62 }); [0, 1].forEach(function (i) { var s = i ? 1 : -1; arm(P, i, "puff", black, { n: 5, fat: 0.94, hand: { d: [-s * 0.18, 0.95, -0.05], palm: [-s, 0, -0.75], thumb: [-s * 0.2, 0.2, -1], curl: 0.35 } }); });
      face(P, { hat: true, ears: false, collar: true, open: 0.06 }); mouth(P); beanie(P, gold, { pom: 0.115, lean: 0.03, cuff: black }); longhair(P, { front: [0.8, 0.5], n: 7, ln: 4 }); scarf(P, gold, { n: 7, tails: [[-0.12, 3.74, 0.12]], out: 0.565, hair: true });
    });
  });

  // Overalls in black and gold stripes over a black shirt, his thumbs behind the straps
  T.model("fan-c", { w: 2.4, h: 6, d: 1.4 }, function (k) {
    k.plot = false; var gold = tint("#bd8a24"), black = tint("#202024"), P = bones(k, { hip: { at: [0.05, 3.06, 0], roll: -3 }, chest: { lean: -4, roll: 2, turn: -6 }, head: { turn: -14, nod: -2, tilt: 3 }, leg: [{ at: [-0.36, 0, 0.12], turn: -26 }, { at: [0.26, 0, 0], turn: 18 }],
      arm: [{ to: [-0.33, 4.22, 0.52], pole: [-1, -0.5, -0.35] }, { to: [0.33, 4.22, 0.52], pole: [1, -0.5, -0.35] }] });
    function stripe(i, j) { return j % 2 ? gold : black; } var S = CLOTHES.hoodie.slice(2), W = [[2.70, 0.22, 0.20, 0.30], [2.98, 0.530, 0.360, 0.465], [3.30, 0.612, 0.435, 0.450], [3.66, 0.630, 0.460, 0.430], [3.67, 0.56, 0.38, 0.36]];
    legs(P, "slacks", { n: 12, fat: 1.06, only: [0, 1, 3, 5, 7, 9], m: stripe }); shoes(P, { kind: "boot", m: tint("#4a3425", 0.6), only: [0, 1, 2, 4, 5] }); top(P, W, stripe, { ang: even(20), hard: [3], crumple: 0, shape: function (p, y, a) { a = a > 180 ? 360 - a : a; if (y > 3.6) p[1] += a < 60 ? 0.04 : a > 120 ? 0.34 * soft(120, 180, a) : -0.10 * Math.sin((a - 60) * PI / 60); } }); top(P, S, black, { hard: [], ang: RIBZ });
    patch(P, CLOTHES.hoodie, [4.44, 4.02, 3.60].map(function (y, i) { return [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5].map(function (c) { return [c * [0.080, 0.092, 0.118][i], y]; }); }), stripe, { out: 0.045 });
    [-1, 1].forEach(function (s) { strand(k, [[s * 0.250, 4.40, 0.490], [s * 0.285, 4.72, 0.385], [s * 0.300, 5.030, 0.02], [s * 0.265, 4.965, -0.31], [s * 0.21, 4.68, -0.475], [s * 0.05, 4.25, -0.475], [-s * 0.16, 3.72, -0.44]].map(P.body), [0.062, 0.020], [[0, 0, 1], [0, 0.5, 1], [0, 1, 0], [0, 0.8, -0.8], [0, 0.2, -1], [0, 0, -1], [0, 0, -1]], gold, { shut: false }); }); buttons(P, CLOTHES.hoodie, [[-0.25, 4.37], [0.25, 4.37]], M.metal("#8d7a4c", { rough: 0.35 }), 0.042);
    arm(P, 0, "hoodie", black, { n: 6, hand: { d: [0.45, 0.35, -0.12], palm: [0.2, 0, -1], thumb: [0, 1, -0.3], curl: 0.95 } }); arm(P, 1, "hoodie", black, { n: 6, hand: { d: [-0.45, 0.35, -0.12], palm: [-0.2, 0, -1], thumb: [0, 1, -0.3], curl: 0.95 } }); collar(P, CREW, black, { z: -0.045, n: 9 });
    face(P, { lips: false, hat: true, full: 0.06, smile: 0.8, collar: true }); beard(P, { full: 0.06 }); fringe(P, KNIT); beanie(P, gold, { cuff: black, lean: 0.07 });
  });

  // ---------- people with something to do
  // Cooking: an apron over his sweatshirt, tongs in one hand, a towel on his shoulder. The grill stands in front of him: the tongs end at (0.2, 3.15, 1.75)
  T.model("cook", { w: 2.6, h: 5.9, d: 2.4 }, function (k) {
    k.plot = false; var H = CLOTHES.barn.map(function (r) { return [r[0] + 0.12 * (r[0] < 3.2 ? 1 : 0), r[1] * (r[0] < 3.2 ? 0.995 : 0.965), r[2] * 0.90, r[3] * 0.95, r[4], r[5]]; }), P = bones(k, { sj: 0.61, hip: { at: [0.04, 3.05, -0.05], roll: -3 }, chest: { lean: 8, turn: -4, roll: 2 }, head: { nod: 22, turn: 6, shift: [0, 0, 0.05] }, leg: [{ at: [-0.36, 0, 0.08], turn: -22 }, { at: [0.24, 0, -0.02], turn: 12 }],
      arm: [{ to: [-0.62, 3.36, 0.06], pole: [-1, 0, -0.25] }, { to: [0.46, 3.66, 0.98], pole: [1, -0.4, -0.5] }] }), shirt = wear("shirt"), cloth = tint("#b3a993"), steel = M.metal("#a4a6a8", { rough: 0.35 });
    seat(P, { fat: 1.08 }); legs(P, "jeans", { n: 7, fat: 1.05 }); shoes(P, { sole: tint("#c9c5ba"), only: [0, 1, 2, 4, 5] }); top(P, hem(H), shirt, { ang: RIBZ }); collar(P, CREW, shirt, { n: 8 });
    arm(P, 0, "hoodie", shirt, { n: 6, hand: { d: [0.75, -0.55, 0.35], palm: [0.6, 0.6, 0], thumb: [0, 0, -1], curl: 0.4 } }); arm(P, 1, "hoodie", shirt, { n: 6, hand: { d: [-0.25, -0.2, 0.9], palm: [-0.8, -0.3, 0], thumb: [0, 1, 0.3], curl: 0.9 } });
    var HA = wide(H, 1.09), A = [[4.50, 0.23], [4.24, 0.25], [3.90, 0.47], [3.50, 0.56], [2.95, 0.56], [2.18, 0.54]].map(function (r) { return [-1, -0.72, -0.36, 0.36, 0.72, 1].map(function (c) { return [c * r[1], r[0]]; }); }); patch(P, HA, A, cloth, { out: [0.02, 0.02, 0.02, 0.02, 0.05, 0.16], tone: 0.8 }); patch(P, HA, [[[-0.26, 3.42], [0.26, 3.42]], [[-0.26, 3.02], [0.26, 3.02]]], cloth, { out: 0.055, tone: 1 });
    [-1, 1].forEach(function (s) { strand(k, [[s * 0.21, 4.48, 0.470], [s * 0.213, 4.78, 0.365], [s * 0.208, 4.95, 0.240], [s * 0.195, 5.07, 0.02], [0, 5.07, -0.275]].map(P.body), [0.040, 0.014], [[0, 0, 1], [0, 0.6, 1], [0, 1, 0.6], [0, 1, 0], [0, 0.6, -1]], cloth, { shut: false }); });
    skin(k, [[0.45, 4.12, -0.45], [0.42, 4.70, -0.44], [0.44, 4.965, -0.12], [0.45, 4.86, 0.20], [0.46, 4.60, 0.42], [0.47, 4.12, 0.475]].map(function (p) { return [-0.15, 0, 0.15].map(function (d, j) { return P.up([-p[0] + d, p[1] - Math.abs(d) * 0.2, p[2] + (j === 1 ? 0.03 : 0)]); }); }), tint("#6f2723"), { open: true, core: P.up([-0.45, 4.3, 0]), tone: function (i, j) { return j === 1 ? 0.95 : 0.4; } });
    var W = add(P.arm[1].W, [-0.05, -0.05, 0.24]), E = [0.20, 3.15, 1.75]; [-1, 1].forEach(function (s) { strand(k, [add(W, [0.01 * s, 0.02, -0.20]), mix(add(W, [0.055 * s, 0, 0]), E, 0.5), add(E, [0.045 * s, 0, 0])], [[0.020, 0.012], [0.028, 0.012], [0.045, 0.012]], [s, 0, 0], steel, {}); });
    face(P, { lips: false, hat: true, full: 0.08, collar: true, part: "shoes" }); fringe(P, CAP, { part: "shoes" }); ballcap(P, tint("#26262a")); beard(P, { part: "shoes", full: 0.08 });
  });

  // Playing for coins: a guitar on a strap, its case open on the ground in front
  T.model("busker", { w: 4.5, h: 6, d: 3.6 }, function (k) {
    k.plot = false; var H = CLOTHES.bomber, P = bones(k, { hip: { at: [-0.05, 3.06, 0], roll: 3, turn: -6 }, chest: { lean: 4, turn: -4, roll: -2 }, head: { nod: 16, turn: 24, tilt: 5 }, leg: [{ at: [-0.24, 0, 0], turn: -16 }, { at: [0.34, 0, 0.30], turn: 20 }],
      arm: [{ to: [-0.34, 3.74, 0.88], pole: [-1, 0.1, -0.3] }, { to: [0.98, 3.97, 0.74], pole: [0.3, -1, -0.1] }] }), coat = wear("coat"), wool = tint("#5a5f66");
    seat(P); legs(P, "slim", { n: 6, only: [0, 1, 2, 3, 4, 6, 7, 8, 9] }); shoes(P, { kind: "boot", m: tint("#46311f", 0.7), only: [0, 1, 3, 4, 5] }); top(P, hem(H, 0.10, 0.05), coat, { ang: RIBZ, zip: true }); arm(P, 0, "coat", coat, { n: 6, hand: { d: [0.55, -0.55, 0.05], palm: [0.1, -0.1, -1], thumb: [0.6, 0.5, 0.2], curl: 0.45 } }); arm(P, 1, "coat", coat, { n: 6, hand: { d: [-0.10, 0.85, 0.35], palm: [-0.5, 0.2, -0.8], thumb: [-1, 0, 0], curl: 0.75 } });
    guitar(k, [-0.16, 3.56, 0.62], unit([0.86, 0.47, 0.13]), unit([0, 0.10, 1])); strand(k, [[-0.74, 3.62, 0.50], [-0.56, 4.30, 0.42], [-0.33, 4.92, 0.12], [-0.20, 4.94, -0.32], [0.28, 4.10, -0.47], [0.66, 3.72, -0.10], [0.62, 3.86, 0.50]], [0.055, 0.014], [[-1, 0, 0.6], [-0.4, 0.2, 1], [0, 1, 0], [0, 0.7, -1], [0, 0, -1], [1, 0, 0], [1, 0, 0.6]], tint("#3a2a1f", 0.6), { shut: false });
    face(P, { lips: false, hat: true, collar: true, open: 0.02 }); collar(P, STAND, coat, { n: 8 }); beard(P); fringe(P, KNIT); beanie(P, wear("shirt"), { lean: 0.10 }); guitarcase(k);
  });

  // Riding home, the front wheel to the left
  T.model("cyclist", { w: 5.6, h: 6, d: 2.2 }, function (k) {
    k.plot = false; k.at({ turn: -90 }, function () {
      var H = CLOTHES.bomber, P = bones(k, { few: true, hip: { at: [0, 3.42, -0.86], lean: 26 }, chest: { lean: 40 }, head: { nod: 6, turn: 10, shift: [0, 0.03, 0.02] }, leg: [{ at: [-0.36, 0.62, -0.17], turn: -4, pitch: 6, pole: [-0.05, 0.2, 1] }, { at: [0.36, 1.25, -1.05], turn: 4, pitch: 12, pole: [0.05, 0.2, 1] }],
        arm: [{ to: [-0.72, 3.52, 0.86], pole: [-0.42, -1, -0.3] }, { to: [0.72, 3.52, 0.86], pole: [0.42, -1, -0.3] }] }), coat = wear("coat");
      seat(P); legs(P, "slim", { n: 6, only: [0, 1, 2, 3, 4, 6, 7, 9] }); shoes(P, {}); top(P, hem(H, 0.10, 0.05), coat, { ang: RIBZ, zip: true }); [0, 1].forEach(function (i) { arm(P, i, "coat", coat, { n: 6, only: [0, 1, 2, 4, 6], hand: { d: [0, -0.35, 1], palm: [0, -1, -0.3], thumb: [i ? -1 : 1, 0, 0.2], curl: 0.85 }, glove: tint("#222326") }); }); backpack(P, tint("#6a5a38"), { fat: 0.92, long: true });
      face(P, { hat: true, collar: true }); collar(P, STAND, coat, { n: 7 }); fringe(P, CAP); helmet(P, tint("#c4c2bb", 0.45), tint("#1b1c1f")); bicycle(k);
    });
  });

  // A girl of eight in a cap with a bobble, holding on to her mother's hand and telling her something
  T.model("child-a", { w: 3.3, h: 5.6, d: 1.3 }, function (k) {
    k.plot = false;
    k.at({ at: [-0.72, 0, 0], scale: 0.96 }, function () {
      var H = hers(CLOTHES.peacoat, 0.10), P = bones(k, { girl: true, hip: { at: [-0.05, 3.065, 0], roll: 3 }, chest: { roll: 3, turn: 10 }, head: { turn: 38, nod: 15, tilt: 8 }, leg: [{ at: [-0.20, 0, 0], turn: -10 }, { at: [0.32, 0, 0.14], turn: 18 }], arm: [{ to: [-0.46, 3.14, 0.17], pole: [-0.5, 0, -1] }, { to: [0.90, 2.93, 0.20], pole: [0.4, 0, -1] }] }), coat = wear("coat");
      legs(P, "slim", { n: 6, to: 1.80, under: 2.52 }); shoes(P, { kind: "boot", m: tint("#33261e", 0.65), shaft: 0.68, only: [0, 1, 3, 4, 5] }); top(P, hem(H, 0.1, 0.06), coat, { zip: true }); arm(P, 0, "coat", coat, { n: 6, fat: 0.88, hand: false }); arm(P, 1, "coat", coat, { n: 6, fat: 0.88, hand: { d: [0.20, -1, 0.05], palm: [0.5, 0, -1], thumb: [0.5, 0, 1], curl: 0.8 } });
      lapels(P, coat, { y: 4.14, z: 0.435, w: 0.26, back: false }); buttons(P, H, [[-0.12, 3.86], [0.12, 3.86], [-0.11, 3.50], [0.11, 3.50]], tint("#1c1c1e", 0.5), 0.028); scarf(P, tint("#a9791f"), { n: 8, hair: true }); face(P, { ears: false, collar: true, smile: 0.9 }); parted(P, { side: 6 }); longhair(P, { front: [0.4, 0.5], low: -0.2, n: 7 });
    });
    k.at({ at: [0.86, 0, 0.10], scale: 0.70, turn: -10 }, function () {
      var P = bones(k, { girl: true, hair: tint("#51341c", 0.6), sj: 0.47, hj: 0.245, hs: 1.22, eye: 5.63, hip: { at: [0.05, 3.06, 0], roll: -4 }, chest: { roll: -3, turn: -10 }, head: { turn: -34, nod: -15, tilt: -6 }, leg: [{ at: [-0.28, 0, 0.22], turn: -20 }, { at: [0.18, 0, 0], turn: 8 }], arm: [{ to: [-0.98, 3.72, 0.22], pole: [-0.4, -1, -0.3] }, { to: [0.62, 3.86, 0.66], pole: [1, -0.8, -0.2] }] }), pink = wear("shirt"), wool = tint("#7d2f38"), C = puffer(hers(CLOTHES.down, 0.03), 4, 0.075).concat(hers(CLOTHES.downtop));
      seat(P, { m: tint("#2f3440") }); legs(P, "slim", { n: 6, m: tint("#2f3440"), to: 1.66, fat: 1.05 }); shoes(P, { kind: "boot", shaft: 0.86, shaftw: 1.12, m: tint("#5c4433", 0.8), only: [0, 1, 3, 4, 5] }); top(P, hem(C, 0.08, 0.09), pink, { ang: RIBZ, puff: 4.62 }); arm(P, 0, "puff", pink, { n: 5, fat: 0.95, glove: wool, hand: { d: [-0.8, 0.35, 0], palm: [0, -0.4, -1], thumb: [0, 1, 0.2], curl: 0.6, few: true } }); arm(P, 1, "puff", pink, { n: 5, fat: 0.95, glove: wool, hand: { d: [-0.1, 0.8, 0.5], palm: [-0.4, 0.3, -0.6], thumb: [-0.6, 0.3, 0.2], curl: 0.2, few: true } });
      collar(P, UNDER, pink, { n: 7 }); face(P, { hat: true, ears: false, collar: true, full: 0.10, smile: 0.9, open: 0.02, jaw: 0.88, nose: -0.045 }); beanie(P, wool, { pom: 0.13, lean: 0.03 }); longhair(P, { front: [0.45, 0.4], low: -0.2, n: 6 });
    });
  });

  // ---------- the crowd. Somebody made up by dice, i says which throw: {full: with legs and shoes, else cut off at the belt; girl, turn, look, lean, pose, kind of coat, hat: 0 bare, 1 cap, 2 knitted, 3 hood up;
  // sit, stool; inside: no coats; paint: the colors of his clothes, else the game picks them}. Whatever is left out, the dice decide.
  var DO = ["pockets", "pockets", "pockets", "pockets", "pockets", "pockets", "lap", "lap", "lap", "folded", "folded", "folded", "cup", "cup", "cup", "warm", "phone", "drink", "clap", "elbows", "elbows", "pockets", "film", "lap"];
  function guest(k, i, o) {
    function h(j) { var x = Math.sin(i * 12.9898 + j * 78.233 + 3.1) * 43758.5453; return x - Math.floor(x); }
    function or(v, w) { return v === undefined ? w : v; }
    var few = or(o.few, true), full = o.full, girl = or(o.girl, h(1) < 0.45), old = or(o.old, !girl && h(2) < 0.22), turn = o.turn || 0, look = o.head !== undefined ? o.head : turn * 0.45 + or(o.look, (h(3) - 0.5) * 34), cold = !o.inside, pose = o.pose || DO[Math.floor(h(5) * 24)], kind = or(o.kind, Math.floor(h(6) * 10)), hat = or(o.hat, h(10) < 0.5 ? 1 : h(21) < 0.2 ? 3 : 2), R = rot(turn), roll = (h(8) - 0.5) * 7;
    var up = o.up, lean = or(o.lean, up ? -5 + 6 * h(7) : -3 + 15 * h(7) * h(7)), nod = or(o.nod, -4 + 9 * h(9)), paint = o.paint || {}, m = paint.coat || wear("shirt"), knit = paint.hat || wear("coat"), pale = paint.cup || wear("shoes"), black = tint("#141417", 0.6), open = 0, cupAt = null, phoneAt = null, boardAt = null, lensAt = null, s, y, hipY = o.sit ? 1.86 : o.stool ? 2.80 : o.kneel ? 1.72 : 3.075, low = hipY - 3.075, hipZ = 0, hipX = 0, bow = 0, look1 = null, tall = o.tall || 1, kid = tall < 0.85, railY = 3.36 / tall - 3.36, railZ = 0.95 / tall - 0.95;
    function to(u, y, z) { return by(R, [u, y + low, z]); }
    var A = [{ to: to(-0.46, 3.2, 0.34), pole: to(-0.7, -low, -1), free: o.free }, { to: to(0.46, 3.2, 0.34), pole: to(0.7, -low, -1), free: o.free }], H = [false, false];
    function put(e, u, y, z, pole, hand, shrug) { A[e] = { to: to(u, y, z), pole: by(R, pole), shrug: shrug || 0, free: o.free }; var q, n = {}; for (q in hand) n[q] = hand[q].length ? by(R, hand[q]) : hand[q]; H[e] = n; }
    function both(f) { f(0, -1); f(1, 1); }
    function set(e, u, y, z, pole, hand, shrug) { A[e] = { to: [u, y + railY, z + railZ], pole: pole, shrug: shrug || 0 }; H[e] = hand; }      // the same for a hand that is on the rail: turning him does not move it, and the shorter he is, the higher it is for him
    // a hand that lies on the rail, its fingers over the far side; and one that hangs down in front of it from a forearm laid across
    var ON = function (s) { return { d: [-s * 0.30, -0.42, 0.86], palm: [0, -1, -0.45], thumb: [-s, 0.1, 0.1], curl: 0.85 }; }, LIMP = function (s) { return { d: [-s * 0.20, -0.92, 0.32], palm: [-s * 0.3, -0.25, -1], thumb: [-s, 0.1, 0.2], curl: 0.38 }; };
    if (up) { open = h(11) < 0.75 ? 0.055 : 0; nod = -10 + 8 * h(9); pose = up; }
    if (pose === "vee") both(function (e, s) { put(e, s * (0.42 + 0.42 * h(12 + e)), 6.42 - 0.5 * h(14 + e), 0.30 + 0.3 * h(16), [s, -0.2, -0.1], { d: [s * 0.1, 1, 0.05], palm: [-s * 0.4, 0, 0.9], thumb: [-s, 0, 0], fist: h(17) < 0.45 }, 0.13); });
    else if (pose === "fist") { s = h(12) < 0.5 ? 1 : -1; put(s > 0 ? 1 : 0, s * (0.36 + 0.3 * h(13)), 6.40 - 0.3 * h(14), 0.32, [s, -0.1, 0.1], { d: [0, 1, 0.05], palm: [0, 0, 1], thumb: [-s, 0, 0.2], fist: h(15) < 0.7 }, 0.13); if (h(16) < 0.5) put(s > 0 ? 0 : 1, -s * 0.58, 4.05, 0.66, [-s, -0.7, 0], { d: [s * 0.35, 0.75, 0.35], palm: [s * 0.6, 0, -0.7], thumb: [0, 0.2, -0.4], fist: true }); }
    else if (pose === "over") both(function (e, s) { put(e, s * 0.10, 6.22, 0.42, [s, -0.2, 0], { d: [-s * 0.12, 1, 0], palm: [-s, 0, 0], thumb: [0, 0, -1] }, 0.12); });
    else if (pose === "fists") both(function (e, s) { put(e, s * (0.72 + 0.12 * h(18 + e)), 5.45 + 0.35 * h(12 + e), 0.42, [s, -0.6, -0.2], { d: [-s * 0.15, 1, 0], palm: [-s * 0.6, 0, 0.7], thumb: [-s, 0, -0.4], fist: true }, 0.06); });
    else if (pose === "shout") both(function (e, s) { put(e, s * 0.29, 4.93, 0.67, [s, -0.75, -0.1], { d: [-s * 0.18, 0.95, -0.05], palm: [-s, 0, -0.75], thumb: [-s * 0.2, 0.2, -1] }); });
    else if (pose === "clap") both(function (e, s) { put(e, s * 0.10, up ? 4.62 + 0.3 * h(12) : 4.20, 0.84, [s, -0.8, 0], { d: [-s * 0.15, 0.75, 0.55], palm: [-s, 0, 0], thumb: [0, 0.35, -1] }); });
    else if (pose === "folded") { put(0, 0.20, 3.96, 0.64, [-1, -0.7, 0], { d: [1, 0.05, -0.1], palm: [0, -0.2, -1], thumb: [0, 1, 0] }); put(1, -0.22, 4.08, 0.70, [1, -0.7, 0], { d: [-1, 0.05, -0.15], palm: [0, -0.2, -1], thumb: [0, 1, 0] }); }
    else if (pose === "cup" || pose === "warm") { y = 3.86 + 0.3 * h(12); both(function (e, s) { put(e, s * 0.14, y, 0.69, [s, -0.8, 0], { d: [-s * 0.7, 0.3, 0.4], palm: [-s * 0.4, 0, -1], thumb: [0, 1, 0] }); }); if (pose === "cup") cupAt = to(0.03, y - 0.10, 0.84); }
    else if (pose === "phone") { both(function (e, s) { put(e, s * 0.15, 4.04, 0.83, [s * 0.9, -1, -0.2], { d: [-s * 0.32, 0.62, 0.55], palm: [-s * 0.6, 0.45, -0.65], thumb: [-s * 0.5, 0.2, -0.6] }); }); phoneAt = to(0.02, 4.38, 1.00); nod = 20; look = turn + 4; }
    else if (pose === "drink") { put(1, 0.20, 4.92, 0.60, [1, -0.8, -0.1], { d: [-0.4, 0.7, 0.1], palm: [-0.5, 0, -0.9], thumb: [-0.5, 0.4, 0] }); cupAt = to(0.05, 4.98, 0.60); nod = -5; }
    else if (pose === "film") { both(function (e, s) { put(e, s * 0.17, 4.86, 0.98, [s, -1, -0.1], { d: [-s * 0.2, 0.95, 0.05], palm: [-s, 0, 0], thumb: [-s * 0.2, 0.3, -1] }); }); phoneAt = to(0, 5.20, 1.06); nod = -2; look = turn; }
    else if (pose === "elbows") { lean = or(o.lean, 20 + 8 * h(12)); both(function (e, s) { put(e, s * 0.09, 3.70, 1.10, [s, -0.6, 0.2], { d: [-s * 0.6, 0.1, 0.6], palm: [0, -0.3, -1], thumb: [0, 1, 0] }); }); nod = 4 - lean * 0.35; }
    else if (pose === "hips") both(function (e, s) { put(e, s * 0.60, 3.42, 0.10, [s, 0.05, -0.75], { d: [-s * 0.4, -0.5, 0.75], palm: [-s, 0, 0], thumb: [0, 0.3, -1] }); });
    else if (pose === "sheet") { put(0, -0.16, 4.18, 0.86, [-0.9, -1, -0.2], { d: [0.35, 0.55, 0.6], palm: [0.5, 0.45, -0.7], thumb: [0.5, 0.3, -0.5] }); boardAt = to(0.05, 4.42, 0.98); nod = 17; look = turn + 3; }
    else if (pose === "shoot") { both(function (e, s) { put(e, s < 0 ? -0.10 : 0.20, s < 0 ? 4.98 : 5.06, s < 0 ? 1.14 : 0.72, [s, -1, 0], { d: [-s * 0.5, 0.75, 0.3], palm: [-s, 0.2, 0], thumb: [0, 0.2, -1] }); }); lensAt = to(0.05, 5.20, 0.60); nod = 0; look = turn; }
    else if (pose === "talk") { s = h(12) < 0.5 ? 1 : -1; put(s > 0 ? 1 : 0, s * 0.42, 3.95 + 0.3 * h(13), 0.86, [s, -0.8, -0.2], { d: [-s * 0.2, 0.35, 0.8], palm: [-s * 0.5, 0.8, -0.1], thumb: [s * 0.3, 0.6, 0.2], spread: 0.3 }); }
    else if (pose === "chin") { s = h(12) < 0.5 ? 1 : -1; put(s > 0 ? 1 : 0, s * 0.13, 4.80, 0.60, [s * 0.8, -1, 0.1], { d: [-s * 0.3, 0.85, -0.25], palm: [0, 0.1, -1], thumb: [-s, 0.3, 0], fist: h(13) < 0.6 }); put(s > 0 ? 0 : 1, s * 0.12, 3.62, 0.72, [-s, -0.6, 0], { d: [s, 0, 0.1], palm: [0, -0.4, -1], thumb: [0, 1, 0] }); }
    else if (pose === "clasp") both(function (e, s) { put(e, s * 0.10, 3.34 + 0.08 * e, 0.98, [s, -0.2, -0.3], { d: [-s * 0.55, -0.2, 0.7], palm: [-s, -0.2, -0.3], thumb: [0, 1, 0.2], curl: 0.8 }); });
    else if (pose === "lap") both(function (e, s) { put(e, s * 0.24, 3.36, 0.78, [s, 0.1, -0.7], { d: [-s * 0.5, -0.3, 0.8], palm: [0, -1, -0.2], thumb: [-s, 0, 0.2] }); });
    // at the fence, whose top rail is 3.36 ft over the grass he stands on and 0.95 ft in front of him. Most lean on it: he bends at the hips, which go back, and his head comes up again to look
    else if (pose === "rest") { bow = 25 + 8 * h(12); both(function (e, s) { var y = h(60 + e); set(e, s * (0.20 + 0.16 * h(13 + e)) + 0.12 * (h(62) - 0.5), 3.56 + 0.05 * y, 1.34 + 0.16 * y, [s * 0.95, -0.42, -0.1], LIMP(s)); }); }
    else if (pose === "clasped") { bow = 29 + 6 * h(12); both(function (e, s) { set(e, s * 0.07 + 0.05, 3.55 + 0.09 * e, 1.36 + 0.06 * e, [s, -0.45, -0.1], { d: [-s * 0.62, -0.45, 0.45], palm: [-s * 0.4, -0.2, -1], thumb: [0, 1, 0.2], curl: 0.75 }); }); }
    else if (pose === "crossed") { bow = 24 + 6 * h(12); set(0, 0.24, 3.57, 1.02, [-1, -0.25, 0.10], { d: [1, -0.12, 0.10], palm: [0, -1, -0.2], thumb: [0.2, 0.2, -1], curl: 0.4 }); set(1, -0.10, 3.68, 1.16, [1, -0.25, 0.10], { d: [-0.75, -0.55, 0.40], palm: [0, -0.6, -1], thumb: [-0.2, 0.6, 0.4], curl: 0.5 }); }
    else if (pose === "wide") { bow = 13 + 7 * h(12); both(function (e, s) { set(e, s * (0.70 + 0.26 * h(13 + e)), 3.47, 0.94, [s * 0.9, 0.15, -0.6], ON(s)); }); }
    else if (pose === "prop") { bow = 33; s = h(12) < 0.5 ? 1 : -1; set(s > 0 ? 1 : 0, s * 0.20, 4.52, 0.97, [s * 0.7, -1, 0.25], { d: [-s * 0.45, 0.85, 0.05], palm: [-s * 0.2, 0.2, -1], thumb: [-s, 0.2, -0.2], fist: true }); set(s > 0 ? 0 : 1, s * 0.22, 3.56, 1.06, [-s, -0.3, 0.1], { d: [s, -0.10, 0.12], palm: [0, -1, -0.1], thumb: [s * 0.2, 0.2, -1], curl: 0.4 }); }
    else if (pose === "side" || pose === "sidecup") {      // one arm along the rail, half turned to whoever is beside him
      s = turn > 0 ? 1 : -1; bow = 13 + 6 * h(12); hipX = -s * 0.06; set(s > 0 ? 0 : 1, -s * 0.10, 3.56, 1.12, [-s, -0.35, -0.1], { d: [s * 0.35, -0.80, 0.45], palm: [0, -0.4, -1], thumb: [s, 0.2, 0], curl: 0.4 });
      if (pose === "side") put(s > 0 ? 1 : 0, s * 0.45, 3.28, 0.30, [s, -0.1, -0.8], { d: [-s * 0.5, -0.7, 0.1], palm: [-s, 0, 0], thumb: [0, 0, 1], fist: true }); else { put(s > 0 ? 1 : 0, s * 0.26, 4.12, 0.92, [s, -0.8, -0.2], { d: [-s * 0.55, 0.25, 0.75], palm: [-s * 0.8, 0, -0.5], thumb: [0, 1, 0.1], curl: 0.8 }); cupAt = to(s * 0.10, 3.98, 1.12); }
    } else if (pose === "one") { bow = 7 + 6 * h(12); s = h(13) < 0.5 ? 1 : -1; set(s > 0 ? 1 : 0, s * (0.62 + 0.2 * h(14)), 3.47, 0.94, [s * 0.8, 0.1, -0.7], ON(s)); put(s > 0 ? 0 : 1, -s * 0.30, 4.16, 0.80, [-s, -0.8, -0.1], { d: [s * 0.55, 0.25, 0.70], palm: [s * 0.8, 0, -0.5], thumb: [0, 1, 0.1], curl: 0.8 }); cupAt = to(-s * 0.15, 4.02, 0.98); }
    else if (pose === "railphone") { bow = 20 + 6 * h(12); set(0, 0.16, 3.57, 1.06, [-1, -0.3, 0.1], { d: [1, -0.1, 0.12], palm: [0, -1, -0.1], thumb: [0.2, 0.2, -1], curl: 0.4 }); set(1, 0.16, 4.06, 1.24, [0.9, -1, 0.1], { d: [-0.30, 0.75, 0.40], palm: [-0.4, 0.3, -0.8], thumb: [-0.6, 0.2, -0.3], curl: 0.5 }); phoneAt = [0.06, 4.38 + railY, 1.36 + railZ]; look1 = 17; look = 5; }
    // a child: the rail is as high as his shoulders, and he holds on to it and looks over the top. 
    else if (pose === "peep") { bow = 5; both(function (e, s) { set(e, s * (0.30 + 0.16 * h(13 + e)), 3.42, 0.95, [s, -1, -0.1], { d: [-s * 0.2, -0.15, 0.95], palm: [0, -1, -0.3], thumb: [-s, 0, 0.1], curl: 0.8 }); }); hipZ = 0.42; look1 = -4; }
    else if (pose === "hold") { put(1, 0.34, 4.10, 0.80, [1, -0.8, -0.1], { d: [-0.55, 0.25, 0.70], palm: [-0.8, 0, -0.5], thumb: [0, 1, 0.1], curl: 0.8 }); cupAt = to(0.19, 3.96, 0.99); put(0, -0.45, 3.24, 0.28, [-1, -0.1, -0.8], { d: [0.5, -0.7, 0.05], palm: [1, 0, 0], thumb: [0, 0, 1], fist: true }); }
    else if (pose === "ankles") both(function (e, s) { put(e, s * 0.16, 4.02, 0.62, [s, -0.7, -0.2], { d: [-s * 0.1, 0.55, 0.75], palm: [-s, 0, 0], thumb: [0, 0.2, 1], curl: 0.8 }); });      // a father, with somebody's feet in his hands (the child on his shoulders)
    else if (pose === "arm") { put(1, 0.98, 4.62, 0.10, [0.6, -0.6, -1], { d: [0.55, -0.70, 0.35], palm: [-0.4, -0.4, -0.8], thumb: [-0.3, 0.8, 0.3], curl: 0.5 }, 0.06); put(0, -0.45, 3.24, 0.28, [-1, -0.1, -0.8], { d: [0.5, -0.7, 0.05], palm: [1, 0, 0], thumb: [0, 0, 1], fist: true }); }      // round the shoulders of whoever is on his left
    else if (pose === "pockets") both(function (e, s) { put(e, s * 0.46, 3.22, 0.28, [s * 0.8, -0.1, -0.9], { d: [-s * 0.5, -0.75, 0.05], palm: [-s, 0, 0], thumb: [0, 0, 1], fist: true }); });      // out of sight, but there when the arm goes up
    if (bow) { lean = or(o.lean, bow); if (!kid) hipZ = -0.018 * bow; nod = lean * 0.5 + (look1 === null ? -9 + 11 * h(9) : look1); }
    var seated = o.sit || o.stool, box = or(o.box, cold), P = bones(k, { few: few, girl: girl, hair: paint.hair, sits: seated, hs: (girl ? 0.94 : 1) * (0.95 + 0.10 * h(50)) * (kid ? 1.24 : 1), eye: kid ? 5.62 : undefined, sj: kid ? 0.50 : undefined, hj: kid ? 0.24 : undefined, hip: { at: by(R, [hipX, hipY, hipZ]), turn: turn, lean: bow ? bow * 0.55 : seated ? -4 : 0 }, chest: { turn: turn, lean: lean, roll: roll }, head: { turn: look, nod: nod - lean * 0.5, tilt: or(o.tilt, (h(20) - 0.5) * 12), shift: by(R, [0, box ? -0.03 : 0, 0.03 + (bow ? 0.05 : 0)]) }, arm: A,
      leg: !full && !seated ? undefined : [-1, 1].map(function (s, e) { var f = s > 0 === h(40) < 0.5; return o.kneel ? (e ? { at: by(R, [0.30, 0, 0.95]), turn: turn + 6 } : { at: by(R, [-0.26, 0.22, -1.25]), turn: turn, pole: by(R, [0, -0.8, 1]) }) : seated ? { at: by(R, [s * ((box && !girl ? 0.36 : 0.22) + 0.1 * h(41 + e)), o.stool ? 0.95 : 0, (o.stool ? 0.62 : 0.95) + 0.3 * h(43 + e)]), turn: turn + s * 8, pole: by(R, [s * 0.08, 0.4, 1]) } : { at: by(R, [s * (0.20 + 0.10 * h(41 + e)), 0, (hipZ ? -0.30 : 0) + (f ? 0.26 + 0.2 * h(44) : -0.08)]), turn: turn + s * (8 + 14 * h(45 + e)) }; }) });
    var fit = girl ? hers : function (r) { return r; }, C = CLOTHES, cut = "coat", zip = false, puff = 0, rows, fat = girl ? 0.90 : 1; if (o.inside) kind = [3, 3, 4, 10, 10, 11, 11, 7, 10, 11][kind];
    if (kind < 3) { rows = puffer(fit(C.down), 4, 0.055).concat(fit(C.downtop)); cut = "puff"; puff = 4.62; zip = true; } else if (kind < 6) { rows = fit(C.hoodie); cut = "hoodie"; } else if (kind < 7) { rows = fit(C.parka); zip = true; } else if (kind < 8) { rows = fit(C.bomber); zip = true; } else if (kind < 9) rows = fit(C.peacoat); else if (kind < 10) rows = wide(fit(C.barn), 0.95); else { rows = wide(fit(C.hoodie), 0.93); cut = "slim"; }
    // in the cold everybody is a box: the coat hangs straight down from the shoulders, the sleeves are thick, and three in five wear it open over something of another color
    var apart = box && (zip || kind === 9) && or(o.open, h(51) < 0.6), under2 = paint.under || wear("pants"); if (box) { rows = boxy(rows); fat *= 1.17; } if (kid) { rows = wide(rows, 0.93); fat *= 0.95; }
    if (!full) rows = rows.filter(function (r) { return r[0] > 3.0; }); if (old) rows = wide(rows, 1.06); top(P, full ? hem(rows, 0.09, 0.07) : rows, apart ? function (i, j) { return j === 5 ? under2 : m; } : m, { ang: apart ? RIBO : RIBZ, zip: zip && !apart, puff: puff, hard: puff ? undefined : full ? [1] : [], shape: seated && full ? lap : undefined }); both(function (e) { arm(P, e, cut, m, { fat: fat * (cut === "slim" ? 1.12 : 1), hand: H[e], glove: !o.inside && h(22) < 0.24 ? black : undefined }); });
    if (apart) both(function (e, s) { strand(k, [4.90, 4.62, 4.1, 3.5, rows[0][0] + 0.02].map(function (y) { var u = ring(rows, y)[1] * 0.40; return P.body([s * u, y, chest(rows, y, u) + 0.03]); }), [[0.05, 0.04], [0.065, 0.045], [0.055, 0.045], [0.055, 0.045], [0.05, 0.04]], [0, 0, 1], m, { n: 3, tone: function (i, j) { return j ? 0.9 : 0.3; } }); });
    if (seated && !full) legs(P, "slacks", { only: [0, 2, 4, 5], to: 1.5, n: 5, fat: 1.12, m: paint.legs || wear("pants") });
    if (kind > 2 && kind < 6 && box && hat !== 3) collar(P, HIGH, m); if (kind > 2 && kind < 7 && hat !== 3) hood(P, m, { big: kind === 6 ? 1.1 : 1 }); else if (kind < 3 || kind === 7) collar(P, girl ? UNDER : STAND, m); else if (kind > 7 && kind < 10) { lapels(P, m, { y: 4.2, z: 0.45 }); collar(P, CREW, black); } else if (kind > 9) collar(P, CREW, m);
    if (!o.inside && (kind === 8 || h(23) < 0.24)) scarf(P, paint.scarf || (hat ? knit : m), { fat: 1.05, hair: girl, tails: h(24) < 0.5 ? [[-0.12, 3.9, 0.12]] : [] });
    if (full) { var under = kind === 6 ? 2.4 : kind === 8 ? 2.55 : kind === 9 ? 2.65 : undefined, tr = paint.legs || wear("pants"); if (!under) seat(P, { m: tr }); legs(P, girl ? "slim" : h(46) < 0.7 ? "jeans" : "slacks", { m: tr, under: seated ? undefined : under }); shoes(P, { kind: h(47) < 0.5 ? "boot" : "sneaker", m: paint.shoes || tint(["#1b1a1b", "#3b2a1e", "#22211f", "#8f8b82"][Math.floor(h(48) * 4)], 0.7) }); }
    face(P, { soft: cold, hat: !!hat, ears: !girl && hat !== 3, collar: true, smile: h(25), open: open, jaw: girl ? 0.92 : 0.96 + 0.1 * h(26), full: h(27) < 0.4 ? 0.07 : 0 }); if (open) mouth(P); if (!girl && or(o.beard, h(28) < 0.28)) beard(P, { full: h(27) < 0.4 ? 0.06 : 0 });
    var hairy = girl ? or(o.wavy, h(29)) : 1, side = [0.3 + 0.5 * h(33), 0.3 + 0.5 * h(34)];                    // hers: on the shoulders, tied back, to the jaw or pinned up
    if (hat === 3) hair(P, { part: paint.coat ? undefined : "shirt", th: function (a, t) { return t > 0.9 ? 0.075 : 0.085; }, rows: [0.38, 0.7, 1], hem: [[0, 34], [28, 31], [55, 12], [80, -30], [104, -64], [134, -72], [180, -76]] });
    else if (hat) { if (hat === 1) { if (!girl) fringe(P, CAP); ballcap(P, knit, { back: !girl && h(30) < 0.12 }); } else { if (!girl) fringe(P, KNIT); beanie(P, knit, { pom: h(31) < 0.4 ? 0.105 : 0, lean: 0.02 + 0.08 * h(32) }); } if (hairy < 0.7) longhair(P, { front: side, tuck: true, low: -0.30 }); else if (girl) { ponytail(P, { at: -0.02, hat: true, sway: 0.1 }); fringe(P, hat === 1 ? CAP : KNIT, { hem: TRIM.nape }); } }
    else if (girl) { if (hairy < 0.42) { parted(P, { side: h(33) * 14 - 7 }); longhair(P, { front: side, low: -0.30 }); } else if (hairy < 0.68) bob(P); else if (hairy < 0.9) ponytail(P, { at: 0.16 + 0.12 * h(33), sway: 0.08 }); else bun(P); }
    else hair(P, old ? { th: 0.030, hem: [[0, 58], [40, 52], [78, -8], [112, -2], [180, -42]] } : h(36) < 0.5 ? { th: box ? 0.075 : 0.045, rough: 0.04 } : { sweep: h(37) < 0.5 ? 9 : -9, th: function (a, t) { a = Math.abs(a); return t > 0.95 ? 0.012 : (a < 60 ? 0.085 : 0.05); }, hem: [[0, 33], [40, 34], [78, -12], [112, -4], [180, -46]] });
    if (cupAt) cup(k, cupAt, [0.02, 1, 0.04], pale, { h: 0.40, r: 0.11, lid: h(38) < 0.5, top: black }); if (phoneAt) phone(P, phoneAt, { power: o.lit || 0.0001 });
    if (lensAt) { var F = by(R, [0, 0.02, 1]); cup(k, lensAt, F, black, { h: 0.30, r: 0.27 }); cup(k, add(lensAt, mul(F, 0.28)), F, black, { h: 0.34, r: 0.13 }); cup(k, add(lensAt, mul(F, 0.62)), F, tint("#b9b6ae", 0.6), { h: 0.55, r: 0.17, top: black }); }      // a camera and the long lens on it
    if (boardAt) skin(k, [[-1, 1], [1, -1]].map(function (q) { return [[-0.30, q[0] * 0.24], [0.30, q[0] * 0.24]].map(function (c) { return add(boardAt, by(R, [c[0], c[1] * 0.75, c[1] * 0.65 - 0.01])); }); }), tint("#e9e6dc", 0.6), { open: true });      // the plays, on a card
    return P;
  }
  var RIBO = [180, -140, -100, -64, -38, -17, 17, 38, 64, 100, 140], HIGH = [[4.90, 0.31, 0.25, 0.275], [5.03, 0.262, 0.240, 0.268], [5.15, 0.245, 0.236, 0.250], [5.14, 0.205, 0.196, 0.212], [5.00, 0.19, 0.17, 0.20]];
  function boxy(rows) { var w = Math.max.apply(null, rows.map(function (r) { return r[1]; })); return rows.map(function (r) { var f = soft(4.62, 4.25, r[0]); return [r[0], r[1] + Math.max(0, w * 0.985 - r[1]) * f * 0.85, r[2] * (1 + 0.07 * f), r[3] * (1 + 0.05 * f), Math.max(r[4] || 2.35, 2.35 + 0.4 * f), r[5]]; }); }
  function rank(k, n, how, wide, from) { wide = wide || 16; k.plot = false; for (var i = 0; i < n; i++) k.at({ at: [(i % wide - wide / 2 + 0.5) * 6, (Math.floor(i / wide) + (from || 0)) * 10, 0] }, how.bind(null, i)); }      // sixteen to a row or as many as you like, six feet apart, one row ten feet over the other
  // Nobody meets these: flight-view.js takes one picture of each (crowded()) and fills the stands with the pictures. First 72 who watch, each of them twice side by side, doing one thing and then another: four rows of
  // twelve sit, two rows stand, seen from the lap or the belt up. Then 36 on their feet with their arms in the air, eighteen to a row. An even one has something on his head, an odd one has not; every fourth, from the second,
  // is a woman. In every row the first face us and the rest turn farther and farther to our right, but most keep an eye on the ball, which is about where we are. In the pictures a "shirt" gets the color of what somebody
  // wears, a "coat" that of his hat and scarf, "pants" that of what he has on under an open coat, and of his trousers; "shoes" are pale
  T.model("crowd", { w: 144, h: 80, d: 5 }, function (k) {
    var SAT = ["lap", "elbows", "pockets", "folded", "clasp", "lap", "warm", "pockets", "cup", "elbows", "chin", "folded", "lap", "phone", "clasp", "drink", "pockets", "talk", "elbows", "lap", "clap", "warm", "film"], UPON = ["pockets", "folded", "pockets", "cup", "clap", "warm", "pockets", "hips", "phone", "drink", "folded", "shout", "talk"],
      UP = ["vee", "fist", "vee", "clap", "fists", "vee", "fist", "over", "vee", "shout", "fist", "vee", "fists", "clap", "over", "fist"];
    function d(i, j) { var x = Math.sin(i * 41.37 + j * 17.91 + 0.7) * 24634.6345; return x - Math.floor(x); }
    rank(k, 144, function (i) {
      var who = i >> 1, row = Math.floor(i / 24), n = who % 12, sit = row < 4, does = sit ? SAT : UPON, turn = (n + d(who, 1) - 0.5) * 5, g = d(i, 2), side = g < 0.12 ? 1 : g < 0.20 ? -1 : 0;
      guest(k, who * 3 + 2000, { turn: turn, hat: who % 2 ? 0 : undefined, girl: who % 2 ? who % 4 === 1 : undefined, sit: sit, pose: does[(who * 5 + (i & 1) * 11 + row) % does.length], head: side ? turn + side * (38 + 26 * d(i, 3)) : turn * 0.18 + (d(i, 3) - 0.5) * 30,
        nod: -9 + 17 * d(i, 4), tilt: (d(i, 5) - 0.5) * 20, lean: sit ? (d(i, 6) < 0.25 ? -7 : 2 + 15 * d(i, 7) * d(i, 8)) : undefined });
    }, 24);
    rank(k, 36, function (i) { guest(k, i + 64, { turn: i / 36 * 60, hat: i % 2 ? 0 : undefined, up: UP[(i * 5) % 16], girl: i % 2 ? i % 4 === 1 : undefined }); }, 18, 6);
  });
  // The people in the suites, the bars and the shops, for whoever looks in at a window: 0 to 15 stand, 16 to 21 sit at a table, 22 to 25 sit on a stool, 26 to 31 talk
  T.model("indoors", { w: 96, h: 20, d: 5 }, function (k) {
    var TURN = [0, 29, -34, 69, -74, 178, 149, -11, 52, -57, 206, 11, -23, 90, -90, 166, 17, 83, -83, -17, 69, 126, 180, 160, 195, 172, 40, -46, 109, -115, 6, 137], DOES = ["cup", "pockets", "folded", "drink", "talk", "cup", "pockets", "phone"];
    rank(k, 32, function (i) { guest(k, i * 3 + 401, { full: true, inside: true, turn: TURN[i], hat: i % 5 === 3 ? 1 : 0, sit: i > 15 && i < 22, stool: i > 21 && i < 26, girl: i % 5 === 1 || i % 7 === 2, pose: i > 25 ? ["talk", "cup", "folded", "talk", "pockets", "talk"][i - 26] : i > 21 ? ["elbows", "cup", "elbows", "drink"][i - 22] : i > 15 ? ["cup", "lap", "elbows", "phone", "talk", "folded"][i - 16] : DOES[(i * 5 + (i >> 3)) % 8] }); });
  });
  // Who has come down to the fence. The first eight lean on the rail or have their hands on it, the rest stand behind them; the last five have their arms up. Each is a model of his own, for near by, and all sixteen
  // stand in the row flight-view.js takes the pictures from (cells 16 to 31 of its sheet), for farther off and for slower machines: an even one with something on his head, an odd one without
  var GRAY = tint("#8d8a84", 0.9), BROWN = tint("#4a3524", 0.8), NEAR = [
    ["rail-a", { pose: "rest", kind: 4, hat: 1, girl: false, old: false, turn: -7 }], ["rail-b", { pose: "sidecup", kind: 1, girl: true, hat: 0, tall: 0.94, turn: 27, wavy: 0.2 }], ["rail-c", { pose: "wide", kind: 6, hat: 2, girl: false, old: false, beard: true, tall: 1.03, turn: 9 }], ["rail-d", { pose: "crossed", kind: 9, hat: 0, girl: false, old: true, turn: 6 }],
    ["rail-e", { pose: "railphone", kind: 0, hat: 2, girl: true, tall: 0.92, turn: -10 }], ["rail-f", { pose: "clasped", kind: 7, hat: 0, girl: false, old: false, beard: false, turn: 12 }], ["rail-g", { pose: "one", kind: 3, hat: 3, girl: false, old: false, turn: -14 }], ["look-a", { pose: "folded", kind: 8, hat: 0, girl: true, tall: 0.95, wavy: 0.25 }],
    ["look-b", { pose: "pockets", kind: 2, hat: 1, girl: false, old: false, tall: 1.02 }], ["look-c", { pose: "hold", kind: 6, hat: 0, girl: false, old: false }], ["look-d", { pose: "pockets", kind: 0, hat: 2, girl: true, tall: 0.93, wavy: 0.3 }], ["", { up: "vee", kind: 4, hat: 0, girl: false, old: false }],
    ["", { up: "fist", kind: 1, hat: 2, girl: true, tall: 0.94 }], ["", { up: "clap", kind: 7, hat: 0, girl: false, old: true }], ["", { up: "over", kind: 5, hat: 1, girl: false, old: false }], ["", { up: "vee", kind: 3, hat: 0, girl: true, tall: 0.95 }],
    // these only near by; farther off one of the first eleven stands in for them (route.js, FAR)
    ["rail-h", { pose: "rest", kind: 5, hat: 0, girl: true, tall: 0.94, turn: 11, wavy: 0.8 }], ["rail-i", { pose: "side", kind: 9, hat: 1, girl: false, old: true, beard: true, turn: -30, paint: { hair: GRAY } }], ["rail-j", { pose: "prop", kind: 8, hat: 0, girl: true, tall: 0.95, turn: -8, wavy: 0.3 }], ["rail-k", { pose: "peep", kind: 1, hat: 2, girl: false, old: false, beard: false, tall: 0.67, turn: 6, paint: { hair: BROWN } }],
    ["rail-l", { pose: "rest", kind: 0, hat: 1, girl: false, old: false, beard: true, tall: 1.01, turn: 14 }], ["rail-m", { pose: "film", kind: 6, hat: 2, girl: true, tall: 0.95, turn: 8, lean: 4 }],
    ["look-e", { pose: "warm", kind: 2, hat: 2, girl: true, tall: 0.74, wavy: 0.1, paint: { hair: BROWN } }], ["look-f", { pose: "ankles", kind: 9, hat: 1, girl: false, old: false, beard: true, open: 0, paint: { hair: BROWN } }], ["look-g", { pose: "arm", kind: 7, hat: 2, girl: false, old: false }]
  ];
  // what he has on under an open coat goes with his hat, not with his trousers; nobody bareheaded has the color of a hat, so there it goes with his hair
  function shirted(o) { var q, p = {}; for (q in o.paint || {}) p[q] = o.paint[q]; p.under = p.under || wear(o.hat ? "coat" : "hair"); return p; }
  function neighbor(k, i, alone) {
    var o = {}, q, name = NEAR[i][0]; for (q in NEAR[i][1]) o[q] = NEAR[i][1][q]; o.full = true; o.turn = o.turn || 0; if (alone) { o.few = false; o.free = /^look-[a-e]/.test(name); } o.paint = shirted(o);
    k.at({ at: [name === "look-g" ? -0.62 : 0, 0, 0], scale: o.free ? 1 : o.tall || 1 }, function () { guest(k, i * 7 + 811, o); });
    if (name === "look-f") k.at({ at: [0, 3.84, -0.13], scale: 0.60 }, function () { guest(k, 977, { full: true, sit: true, few: false, pose: "lap", kind: 1, hat: 2, girl: true, tall: 0.6, turn: 0, lean: 3, wavy: 0.1, paint: { coat: tint("#4a2430", 0.9), hat: tint("#6f561c", 0.9), legs: tint("#23262d", 0.9), hair: BROWN } }); });      // his daughter, on his shoulders
    if (name === "look-g") k.at({ at: [0.62, 0, 0.06], scale: 0.93 }, function () { guest(k, 1019, { full: true, few: false, pose: "pockets", kind: 3, hat: 0, girl: true, tall: 0.93, turn: -14, tilt: 9, wavy: 0.2, paint: { coat: tint("#5d5a55", 0.9), legs: tint("#191a1e", 0.9), hair: BROWN } }); });      // and she who belongs to him
  }
  // and over them, in the last six places of a second row, those on the sideline who are not players: three coaches, two with cameras, one of the doctors (cells 10 to 15)
  var STAFF = [{ pose: "sheet", kind: 7, hat: 1, old: true, turn: 14 }, { pose: "folded", kind: 6, hat: 1, old: false, turn: -20 }, { pose: "hips", kind: 4, hat: 1, old: true, turn: 24 }, { pose: "shoot", kind: 2, hat: 2, old: false, turn: 16 }, { pose: "shoot", kind: 6, hat: 1, old: false, turn: 30, kneel: true, lean: 10 }, { pose: "pockets", kind: 3, hat: 1, old: false, turn: -30 }];
  T.model("neighbors", { w: 96, h: 20, d: 5 }, function (k) { rank(k, 32, function (i) { if (i < 16) neighbor(k, i); if (i > 25) { var o = STAFF[i - 26]; o.full = true; o.girl = false; o.paint = shirted(o); guest(k, i * 5 + 1201, o); } }); });
  NEAR.forEach(function (q, i) { if (q[0]) T.model(q[0], { w: q[0] === "look-g" ? 4.4 : 2.6, h: q[0] === "look-f" ? 7.4 : 6.3, d: 3 }, function (k) { k.plot = false; neighbor(k, i, true); }); });
})();
