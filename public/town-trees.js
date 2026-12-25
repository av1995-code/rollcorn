// The trees and shrubs of Iowa City in the first days of November: some still in leaf, some half bare, some bare.
// Each tree is grown limb by limb, then given its leaves a few at a time at the ends of its twigs, so the sky shows through it.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of, TAU = 6.283185307, GOLD = 2.399963;
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var l = Math.sqrt(dot(a, a)); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; }
  function far(a, b) { var d = sub(a, b); return Math.sqrt(dot(d, d)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function aside(d) { return unit(cross(Math.abs(d[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0], d)); }      // a direction square to d, level when it can be
  function turned(d, a, phi) { var s = aside(d), q = cross(d, s), c = Math.cos(a), i = Math.sin(a); return unit(add(mul(d, c), add(mul(s, Math.cos(phi) * i), mul(q, Math.sin(phi) * i)))); }      // d swung a radians off its line, phi round it
  function table(t, y) { var i; if (y <= t[0][0]) return t[0][1]; for (i = 1; i < t.length; i++) if (y <= t[i][0]) { var u = (y - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return lerp(t[i - 1][1], t[i][1], u * u * (3 - 2 * u)); } return t[t.length - 1][1]; }
  function step(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  // Lumps in space, -1 to 1: nothing that grows is even
  function lump(x, y, z, s) {
    var i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), a = x - i, b = y - j, c = z - l, o = 0, q, h, x0 = Math.imul(i, 374761393), x1 = Math.imul(i + 1, 374761393), y0 = Math.imul(j, 668265263), y1 = Math.imul(j + 1, 668265263), z0 = Math.imul(l, 1274126177), z1 = Math.imul(l + 1, 1274126177), w = Math.imul(s, 69069);
    a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c); for (q = 0; q < 8; q++) { h = (q & 1 ? x1 : x0) ^ (q & 2 ? y1 : y0) ^ (q & 4 ? z1 : z0) ^ w; h = Math.imul(h ^ h >>> 13, 1274126177); o += (((h ^ h >>> 16) >>> 0) / 2147483648 - 1) * (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); } return o;
  }

  // k.leaves decides how far apart the light is sampled for what is made inside it. A leaf that is never kept is the way in:
  // whatever fn makes takes one sample every ft feet, which is plenty for a tree and keeps the light file small.
  function sparse(k, ft, fn) { k.leaves({ at: [0, 0, 0], r: 1, n: 1, share: ft, keep: function () { fn(); return false; } }); }

  // ---------- growing. Works out every limb (a line of points and its thickness) before anything is made.
  // S: seed, h, r (the trunk's radius), clear (no limbs below), stem (how far up the trunk stays one stem), wide, shape (the crown's
  // outline: [height 0 to 1, reach 0 to 1], ...), rough (how uneven that outline is), low (nothing hangs below this), lean, wob, and
  // b: how limbs, branches and twigs grow. b[1]: n of them, a: how far off upright the lowest and the highest set out, len, lessen.
  // The others: per (to a foot), a, l (their share of the parent's length), drop (how much shorter toward the tip), r.
  // All: step, crook (how much they wander), rise (turning up or down, at the root and at the tip), end (thickness left at the tip).
  function grow(S) {
    var R = T.random(S.seed), all = [], i, y0 = S.y0 === undefined ? S.clear : S.y0, sx = S.lean ? S.lean[0] : 0, sz = S.lean ? S.lean[1] : 0, low = S.low || 0;
    function rr(a, b) { return a + (b - a) * R(); }
    function heart(y) { var t = Math.max(0, y / S.h); return [sx * t * t, y, sz * t * t]; }
    function past(p, slack) { if (p[1] > S.h * (0.94 + 0.06 * slack) || p[1] < low) return true; var c = heart(p[1]), x = p[0] - c[0], z = p[2] - c[2], l = Math.sqrt(x * x + z * z) || 1e-6, t = (p[1] - y0) / (S.h - y0), w = S.wide * table(S.shape, t) * slack; if (l <= w * (1 - S.rough) || l > w * (1 + S.rough)) return l > w; return l > w * (1 + S.rough * lump(x / l * 1.4 + 7, t * 2.6, z / l * 1.4, S.seed)); }
    function limb(o, p, d, L, r, slack) {
      var B = S.b[o], n = Math.max(o > 1 && L < B.step * 1.2 ? 1 : 2, Math.round(L / B.step)), st = L / n, pts = [p], dir = [d], c = p, w = [0, 0, 0], len = 0, j;
      for (j = 0; j < n; j++) {
        w = add(mul(w, 0.45), mul([R() - 0.5, (R() - 0.5) * 0.8, R() - 0.5], B.crook)); var a = heart(c[1]), h = unit([c[0] - a[0], 0.0001, c[2] - a[2]]), up = lerp(B.rise[0], B.rise[1], n > 1 ? j / (n - 1) : 0) * st;
        d = unit([d[0] + w[0] + h[0] * (B.out || 0) * st, d[1] + w[1] + up, d[2] + w[2] + h[2] * (B.out || 0) * st]); c = add(c, mul(d, st)); pts.push(c); dir.push(d); len += st; if (past(c, slack)) break;
      }
      var me = { o: o, p: pts, r: r, end: B.end === undefined ? 0.3 : B.end, len: len }; all.push(me); kids(o, me, dir, slack); return me;
    }
    function at(me, dir, t) { var f = t * (me.p.length - 1), i = Math.min(me.p.length - 2, Math.floor(f)); return { p: mix(me.p[i], me.p[i + 1], f - i), d: unit(mix(dir[i], dir[i + 1], f - i)), r: me.r * (1 - (1 - me.end) * Math.pow(t, 0.9)) }; }
    function kids(o, me, dir, slack) {
      var K = S.b[o + 1], j, phi = R() * TAU, n; if (!K) return; n = Math.max(K.least || 1, Math.round(me.len * K.per * rr(0.85, 1.15)));
      for (j = 0; j < n; j++) {
        var t = Math.min(1, K.from + (1 - K.from) * (j + 0.25 + 0.6 * R()) / (n - 0.15)), q = at(me, dir, t); phi = K.flat ? (j % 2 ? 0 : Math.PI) + rr(-K.flat, K.flat) : phi + GOLD + rr(-0.5, 0.5);
        var e = turned(q.d, rr(K.a[0], K.a[1]) * (1 - 0.35 * t), phi), L = me.len * K.l * (1.2 - K.drop * t) * rr(0.65, 1.3); if (K.up) e = unit([e[0], e[1] + K.up, e[2]]); if (K.most && L > K.most) L = K.most * rr(0.8, 1); if (L < 0.5) L = 0.5; limb(o + 1, q.p, e, L, Math.max(K.thin || 0.032, q.r * rr(K.r[0], K.r[1])), slack * rr(0.92, 1.12));
      }
    }
    // the trunk, which may wander and lean, and stops where the big limbs take over: the last of them carries straight on from it
    var top = S.h * S.stem, ys = (S.feet || [0.12, 0.5, 1.1, 2.2, 4.2]).filter(function (y) { return y < top * 0.6; }), sp = [[0, -0.3, 0]], sd = [], w = [0, 0], wob = S.wob || 0.3, was = ys[ys.length - 1], n = Math.max(2, Math.round((top - was) / (S.joint || 5)));
    for (i = 1; i <= n; i++) ys.push(lerp(was, top, i / n)); ys.forEach(function (y) { w = [w[0] * 0.7 + (R() - 0.5) * wob, w[1] * 0.7 + (R() - 0.5) * wob]; var c = heart(y), f = Math.min(1, y / 6); sp.push([c[0] + w[0] * f, y, c[2] + w[1] * f]); }); for (i = 1; i < sp.length; i++) sd.push(unit(sub(sp[i], sp[i - 1])));
    var end = S.thin === undefined ? 0.35 : S.thin; all.push({ o: 0, p: sp, r: S.r, end: end, len: top, trunk: true });
    function stem(y) { for (var i = 1; i < sp.length; i++) if (y <= sp[i][1]) return { p: mix(sp[i - 1], sp[i], (y - sp[i - 1][1]) / (sp[i][1] - sp[i - 1][1])), r: S.r * (1 - (1 - end) * y / top) }; return { p: sp[sp.length - 1], r: S.r * end }; }
    var B = S.b[1], phi = S.turn === undefined ? R() * TAU : S.turn;
    for (i = 0; i < B.n; i++) {
      var f = B.n > 1 ? i / (B.n - 1) : 0, last = i === B.n - 1 && !S.fork, y1 = last ? top : lerp(S.clear, top - (S.fork ? 0.3 : 0.8), S.tiers ? Math.min(1, (Math.floor(Math.pow(f, B.crowd || 1) * S.tiers) + 0.5 + rr(-0.5, 0.5) * 0.4) / S.tiers) : Math.pow(f, B.crowd || 1)), q = stem(y1), a = lerp(B.a[0], B.a[1], f) + rr(-0.12, 0.12); phi += GOLD + rr(-0.35, 0.35);
      var dd = [Math.sin(phi) * Math.sin(a), Math.cos(a), Math.cos(phi) * Math.sin(a)], rad = Math.min(q.r * 0.92, S.r * lerp(B.r[0], B.r[1], f) * rr(0.85, 1.15)); if (last) { dd = unit(add(mul(sd[sd.length - 1], 1.6), dd)); rad = q.r; }
      limb(1, q.p, dd, B.len * lerp(1, B.lessen || 0.8, f) * rr(0.85, 1.15), rad, last ? 1.05 : rr(0.82, 1.1));
    }
    all.heart = heart; all.y0 = y0; return all;
  }

  // ---------- making the wood
  // A round limb. Its rings are carried along without twisting, so it never pinches, and the furrows of the bark run its whole
  // length. n sides; rad: how thick at 0 to 1 along it; more: how far each side of a ring swells. Thin limbs go without the side
  // that looks at the sky: nobody sees it, and the outline is the same.
  function round(k, pts, rad, m, n, more) {
    var rows = [], ats = [], s = null, i, j, way = 0, q = [], wide = TAU * rad(0, pts[0][1]), last = pts.length - 1, first = n < 5 ? 1 : 0, g0 = TAU / 4 - Math.PI / n;
    for (i = 0; i <= last; i++) {
      var e = unit(sub(pts[Math.min(last, i + 1)], pts[Math.max(0, i - 1)])), row = []; s = s ? unit(sub(s, mul(e, dot(s, e)))) : aside(e); var t = cross(e, s), r = rad(i / last, pts[i][1]); if (i) way += far(pts[i], pts[i - 1]); ats.push(way);
      for (j = 0; j < n; j++) { var g = g0 + j / n * TAU, w = more ? r * more(g, pts[i][1]) : r; row.push(add(pts[i], add(mul(s, Math.cos(g) * w), mul(t, Math.sin(g) * w)))); } rows.push(row);
    }
    for (i = 0; i <= last; i++) for (j = first; j <= n; j++) { var c = j % n, nn = unit(cross(sub(rows[i][(c + 1) % n], rows[i][(c + n - 1) % n]), sub(rows[Math.min(last, i + 1)][c], rows[Math.max(0, i - 1)][c]))); q.push(k.vert(rows[i][c], nn, m, [j / n * wide, ats[i] * 0.4])); }
    for (i = 0; i < last; i++) for (j = 0; j < n - first; j++) { var v = i * (n + 1 - first) + j; k.tri(q[v], q[v + 1], q[v + n + 2 - first]); k.tri(q[v], q[v + n + 2 - first], q[v + n + 1 - first]); }
  }
  // A twig: a sliver, wide at its root and nothing at its tip, or two end to end if it bends at b
  function sliver(k, a, b, c, r, n, m, roll) {
    var d = unit(sub(c, a)), s = turned(d, Math.PI / 2, roll), v = mul(s, r), e = b ? add(b, mul(sub(c, b), 0.08)) : c; k.tri(k.vert(sub(a, v), n, m, [0, 0]), k.vert(add(a, v), n, m, [r * 2, 0]), k.vert(e, n, m, [r, 1]));
    if (b) { v = mul(s, r * 0.62); k.tri(k.vert(sub(b, v), n, m, [0, 1]), k.vert(add(b, v), n, m, [r * 2, 1]), k.vert(c, n, m, [r, 2])); }
  }
  // m: [trunk, limbs, branches, twigs]. The thick ones are round, with fewer sides the thinner they are; the rest are slivers.
  function wood(k, S, G, m) { sparse(k, 10, function () { some(k, S, G, m, 0, 1); }); sparse(k, 24, function () { some(k, S, G, m, 2, 9); }); }
  function some(k, S, G, m, from, to) {
    var thin = S.sliver || 0.11; G.forEach(function (b) {
      if (b.o < from || b.o > to) return; var mm = m[Math.min(m.length - 1, b.o)], fat = function (t) { return b.r * (1 - (1 - b.end) * Math.pow(t, 0.9)) * (b.o ? 1 + 0.35 * Math.pow(1 - t, 9) : 1); };
      if (b.trunk) { var ph = S.seed % 6, roots = S.roots || 0.5, n = S.sides || 9; round(k, b.p, function (t, y) { return b.r * (1 - (1 - b.end) * Math.max(0, y) / b.len) * (1 + 0.20 * Math.exp(-Math.max(0, y) / 2.2)); }, mm, n, function (g, y) { var f = Math.exp(-Math.max(0, y) / (S.r * 0.8)); return 1 + roots * f * (0.75 + 0.5 * Math.cos(g * Math.floor(n / 2) + ph) + 0.35 * Math.sin(g * 2 + ph)) + 0.05 * Math.sin(g * 3 + y * 0.35 + ph); }); return; }
      if (b.r > thin) { round(k, b.p, fat, mm, b.r > 0.55 ? 7 : b.r > 0.28 ? 5 : b.r > 0.17 ? 4 : 3); return; }
      var p = b.p, e = p.length - 1, out = unit(sub(p[0], [0, p[0][1] - 3, 0])); if (S.normal) out = S.normal(out); sliver(k, p[0], e > 1 ? p[Math.round(e * 0.55)] : null, p[e], b.r, out, mm, p[e][0] * 7 % TAU);
    });
  }

  // ---------- making the leaves
  // Slices of the kit's pictures of sprays, each with its point at the middle of the picture and a drawn twig running up it, so
  // that no leaf hangs in the air: [middle], [corner], [corner]. broad has twigs at six angles, small at thirteen, dense has none.
  function slices(list, half, reach) { return list.map(function (a) { var c = Math.sin(a), s = Math.cos(a); return [0.5, 0.5, 0.5 + c * reach - s * half, 0.5 + s * reach + c * half, 0.5 + c * reach + s * half, 0.5 + s * reach - c * half]; }); }
  var SLICE = [slices([0.3, 1.35, 2.4, 3.45, 4.5, 5.55], 0.24, 0.47), slices([0, 0.97, 1.94, 2.9, 3.87, 4.84, 5.6], 0.21, 0.48), [[0.5, 1, 0.06, 0.16, 0.94, 0.16]], slices([0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6], 0.26, 0.47)];
  // A few leaves on the end of a twig: one slice, opening out along d. n: the way it faces, for the light; z picks the slice
  function spray(k, p, d, s, n, L, W, m, z) {
    var set = SLICE[m.d], q = set[z % set.length], f = z & 64 ? 2 : 0, e = add(p, mul(d, L)), v = mul(s, W), a = k.vert(p, n, m, [q[0], q[1]]), b = k.vert(add(e, v), n, m, [q[2 + f], q[3 + f]]), c = k.vert(sub(e, v), n, m, [q[4 - f], q[5 - f]]); k.tri(a, b, c);
  }
  // Leaves for a grown tree. F: size, per (sprays to a foot of twig), on: the least order of limb that carries them, less: how much
  // of that the lowest order gets, tones: light to dark, hang: how much they droop, gap: [how fine, how much] holes in the crown,
  // keep: function (p, deep, t) 0 to 1, how many are still on (t: height in the crown, deep: 0 at the trunk to 1 at the edge)
  function foliage(k, S, G, F) {
    var R = T.random(S.seed + 99), mid = lerp(G.y0, S.h, 0.42), made = 0, low = S.low || 0; G.forEach(function (b) {
      if (b.o < F.on || b.trunk) return; var e = b.p.length - 1, n = b.len * (b.o === F.on && S.b.length - 1 > F.on ? F.less === undefined ? 0.6 : F.less : 1) * F.per, i; n = Math.floor(n + R());
      for (i = 0; i < n; i++) {
        var t = Math.pow((i + 0.3 + 0.7 * R()) / n, F.tips || 0.8), f = Math.min(e - 1e-6, t * e), j = Math.floor(f), p = mix(b.p[j], b.p[j + 1], f - j), dir = unit(sub(b.p[j + 1], b.p[j])), hc = G.heart(p[1]), out = unit([p[0] - hc[0], (p[1] - mid) * 0.8, p[2] - hc[2]]), deep = Math.hypot(p[0] - hc[0], p[2] - hc[2]) / (S.wide * 0.9);
        var r1 = R(), r2 = R(), r3 = R(), r4 = R(), r5 = R(), r6 = R(), r7 = R(), on = F.keep ? F.keep(p, deep, (p[1] - G.y0) / (S.h - G.y0)) : 1; if (on < r7) continue; if (F.gap) on *= step(F.gap[1] - 0.22, F.gap[1] + 0.22, lump(p[0] / F.gap[0], p[1] / F.gap[0] * 1.25, p[2] / F.gap[0], S.seed + 5)); if (on < r7) continue;
        var d = unit([dir[0] * 0.7 + (r1 - 0.5) * 1.9, (dir[1] * 0.5 + (r2 - 0.5) * 1.3) * (F.flat || 1) - F.hang, dir[2] * 0.7 + (r3 - 0.5) * 1.9]), s = turned(d, Math.PI / 2, F.flat ? (r4 - 0.5) * 0.9 : r4 * TAU), nn = cross(s, d); if (dot(nn, out) < 0) nn = mul(nn, -1);
        var L = F.size * (0.7 + 0.65 * r5), dark = r6 + Math.max(0, 0.75 - deep) * 0.75, tn = F.tones, m = tn[Math.min(tn.length - 1, Math.floor(dark * tn.length * 0.82))]; if (p[1] + Math.min(0, d[1] * L) < low) continue; spray(k, p, d, s, F.normal ? F.normal(out) : unit(add(mul(out, 0.9), mul(nn, 0.42))), L, L * (F.fat || 0.52) * (0.9 + 0.3 * r1), m, Math.floor(r2 * 997) + i); made++;
      }
    }); return made;
  }

  // ---------- what they are made of
  function bark(c, h) { return M.boards(c, { up: true, h: h || 0.36, wear: 1 }); }
  function barks(a, b, c, d, h) { return [bark(a, h), bark(b, h), bark(c, h), M.paint(d, { rough: 0.9 })]; }
  function leaves(cs, kind, vary) { return cs.map(function (c) { return M.leaf(c, { sway: 0.5, vary: vary === undefined ? 0.5 : vary, kind: kind || "broad" }); }); }
  var NONE = [0, 0, 0, 0];      // no ground of its own to light

  // Grow it, make its wood, hang its leaves
  function tree(k, S, w, F) { k.plot = NONE; var G = grow(S); wood(k, S, G, w); if (F) sparse(k, 17, function () { foliage(k, S, G, F); }); return G; }

  // Its own leaves lying round it, thick near the trunk and thinning out. n of them, out to r feet
  function fallen(k, seed, n, r, z, tones) {
    var R = T.random(seed + 7), i; sparse(k, 17, function () { for (i = 0; i < n; i++) { var g = R() * TAU, f = 1.6 + (r - 1.6) * Math.pow(R(), 0.8) * (0.8 + 0.35 * lump(Math.cos(g) * 1.5, 2, Math.sin(g) * 1.5, seed)), a = R() * TAU, up = 0.12 * R(); spray(k, [Math.cos(g) * f, 0.09, Math.sin(g) * f], [Math.cos(a), up, Math.sin(a)], [-Math.sin(a), (R() - 0.5) * 0.16, Math.cos(a)], [0, 1, 0], z * (0.7 + 0.6 * R()), z * 0.6, tones[Math.floor(R() * Math.min(3, tones.length))], i); } });
  }

  // ---------- the big trees of the lawns
  // a red maple gone to rust: broad, low limbs, most of its leaves still on
  T.model("tree-maple-a", { w: 1, h: 45, d: 1 }, function (k) {
    var rust = leaves(["#97624a", "#824d3a", "#6a3b2e", "#482a22"]);
    tree(k, { seed: 17, h: 45, r: 0.98, clear: 7.5, stem: 0.60, thin: 0.34, wide: 23, rough: 0.34, wob: 0.8, y0: 6, shape: [[0, 0.60], [0.18, 0.92], [0.40, 1], [0.65, 0.88], [0.85, 0.58], [1, 0.14]],
      b: [null, { n: 12, a: [1.22, 0.28], len: 27, lessen: 0.55, step: 4.2, crook: 0.30, rise: [0.055, 0.015], r: [0.50, 0.34], end: 0.26, crowd: 0.9 }, { per: 0.40, from: 0.20, a: [0.6, 1.05], l: 0.40, drop: 0.7, r: [0.40, 0.60], step: 4.2, crook: 0.40, rise: [0.05, 0.03], end: 0.3 }, { per: 0.62, from: 0.12, a: [0.6, 1.05], l: 0.46, drop: 0.55, r: [0.5, 0.7], step: 2.2, crook: 0.3, rise: [0.03, 0.01] }] },
      barks("#4a4037", "#463c33", "#40362e", "#3a3029"), { on: 2, less: 0.35, size: 1.3, per: 2.55, hang: 0.25, gap: [6, -0.30], tones: rust });
    fallen(k, 17, 130, 19, 0.75, rust);
  });

  // a sugar maple past its best: amber low down and inside, the top blown bare
  T.model("tree-maple-b", { w: 1, h: 50, d: 1 }, function (k) {
    var amber = leaves(["#b08a4e", "#96713a", "#78572c", "#4d3a20"]);
    tree(k, { seed: 24, h: 50, r: 0.95, clear: 8.5, stem: 0.62, thin: 0.32, wide: 20, rough: 0.30, wob: 0.6, y0: 7, shape: [[0, 0.50], [0.15, 0.86], [0.38, 1], [0.62, 0.86], [0.84, 0.54], [1, 0.12]],
      b: [null, { n: 13, a: [1.05, 0.22], len: 26, lessen: 0.55, step: 4.2, crook: 0.26, rise: [0.05, 0.02], r: [0.46, 0.34], end: 0.24, crowd: 0.9 }, { per: 0.42, from: 0.18, a: [0.55, 0.95], l: 0.42, drop: 0.7, r: [0.40, 0.60], step: 4, crook: 0.34, rise: [0.05, 0.03], end: 0.28 }, { per: 0.55, from: 0.14, a: [0.55, 0.95], l: 0.46, drop: 0.5, r: [0.5, 0.7], step: 2.2, crook: 0.3, rise: [0.04, 0.02] }, { per: 0.75, from: 0.2, a: [0.5, 0.9], l: 0.5, most: 2.6, drop: 0.4, r: [0.5, 0.7], thin: 0.045, step: 3, crook: 0.2, rise: [0.03, 0.02] }] },
      barks("#514940", "#4a423a", "#433a32", "#3d342d"), { on: 3, less: 1, size: 1.18, per: 3.1, hang: 0.3, gap: [6, -0.05], tones: amber, keep: function (p, deep, t) { return 1.25 - 1.35 * t; } });
    fallen(k, 24, 210, 18, 0.75, amber);
  });

  // a white oak: wide, crooked, its russet leaves hanging on in ragged bunches
  T.model("tree-oak-a", { w: 1, h: 55, d: 1 }, function (k) {
    var russet = leaves(["#866446", "#6f4e36", "#583c2a", "#39281d"]);
    tree(k, { seed: 32, low: 7.5, h: 55, r: 1.35, clear: 9, stem: 0.60, thin: 0.42, wide: 28, rough: 0.36, wob: 1.0, roots: 0.6, y0: 7, shape: [[0, 0.55], [0.12, 0.90], [0.35, 1], [0.60, 0.93], [0.80, 0.68], [1, 0.20]],
      b: [null, { n: 12, a: [1.42, 0.34], len: 34, lessen: 0.5, step: 3.8, crook: 0.56, rise: [0.045, 0.02], r: [0.44, 0.30], end: 0.24, crowd: 0.9 }, { per: 0.34, from: 0.2, a: [0.65, 1.15], l: 0.36, drop: 0.7, r: [0.40, 0.58], step: 3.4, crook: 0.56, rise: [0.04, 0.02], end: 0.3 }, { per: 0.60, from: 0.15, a: [0.7, 1.2], l: 0.42, drop: 0.5, r: [0.5, 0.7], step: 2.0, crook: 0.4, rise: [0.02, 0] }] },
      barks("#4b443b", "#453d34", "#3e362e", "#372f28"), { on: 2, less: 0.4, size: 1.36, per: 2.15, hang: 0.35, gap: [6, -0.18], tones: russet });
    fallen(k, 36, 140, 23, 0.8, russet);
  });

  // an old bur oak: a thick trunk, heavy limbs, spiky twigs, a few tan leaves left near the middle
  T.model("tree-oak-b", { w: 1, h: 60, d: 1 }, function (k) {
    tree(k, { seed: 46, low: 7, h: 60, r: 1.75, clear: 10, stem: 0.52, thin: 0.5, wide: 31, rough: 0.34, wob: 1.2, roots: 0.65, y0: 8, shape: [[0, 0.60], [0.14, 0.92], [0.38, 1], [0.62, 0.90], [0.82, 0.62], [1, 0.16]],
      b: [null, { n: 11, a: [1.42, 0.36], len: 38, lessen: 0.6, step: 4.0, crook: 0.62, rise: [0.045, 0.015], r: [0.50, 0.38], end: 0.20, crowd: 0.9 }, { per: 0.27, from: 0.2, a: [0.6, 1.15], l: 0.36, drop: 0.7, r: [0.42, 0.60], step: 3.6, crook: 0.6, rise: [0.04, 0.02], end: 0.26 }, { per: 0.50, from: 0.15, a: [0.7, 1.2], l: 0.42, drop: 0.5, r: [0.5, 0.7], thin: 0.06, step: 2.4, crook: 0.4, rise: [0.03, 0.01] }, { per: 0.70, from: 0.2, a: [0.6, 1.1], l: 0.5, most: 2.4, drop: 0.4, r: [0.5, 0.7], thin: 0.05, step: 3, crook: 0.2, rise: [0.03, 0.02] }] },
      barks("#474037", "#413930", "#3a322b", "#342c26"), { on: 3, less: 1, size: 1.15, per: 1.9, hang: 0.4, gap: [7, 0.05], tones: leaves(["#8a6f50", "#735a40", "#594431", "#3b2d22"]), keep: function (p, deep, t) { return 1.1 - 1.2 * t - 0.5 * deep; } });
  });

  // an American elm: parts into a sheaf of limbs that lean out and arch over, drooping at the ends
  T.model("tree-elm-a", { w: 1, h: 60, d: 1 }, function (k) {
    tree(k, { seed: 57, h: 54.5, r: 1.45, clear: 11, stem: 0.23, thin: 0.78, fork: true, wide: 27, rough: 0.24, wob: 0.5, roots: 0.6, y0: 8, shape: [[0, 0.16], [0.2, 0.38], [0.45, 0.74], [0.7, 1], [0.86, 0.94], [1, 0.40]],
      b: [null, { n: 7, a: [0.72, 0.14], len: 54, lessen: 1, step: 5, crook: 0.20, rise: [0.018, -0.018], out: 0.008, r: [0.56, 0.52], end: 0.16 }, { per: 0.27, from: 0.24, a: [0.35, 0.75], l: 0.36, drop: 0.75, r: [0.40, 0.58], step: 4, crook: 0.28, rise: [0.02, -0.04], end: 0.25 }, { per: 0.42, from: 0.15, a: [0.45, 0.9], l: 0.40, drop: 0.5, r: [0.5, 0.7], thin: 0.055, step: 2.6, crook: 0.3, rise: [-0.02, -0.10] }, { per: 0.50, from: 0.2, a: [0.4, 0.8], l: 0.5, most: 3.2, thin: 0.045, drop: 0.4, r: [0.5, 0.7], step: 3, crook: 0.2, rise: [-0.08, -0.12] }] },
      barks("#4a433b", "#443c34", "#3d352e", "#372f29"), { on: 4, less: 1, size: 0.85, per: 0.62, hang: 0.4, gap: [8, 0.15], tones: leaves(["#9a8450", "#806b3e", "#64522f", "#453a24"], "small") });
  });

  // a hackberry, bare: forks low into many rising limbs, a broad fan of fine twigs
  T.model("tree-bare-a", { w: 1, h: 44, d: 1 }, function (k) {
    tree(k, { seed: 65, h: 44, r: 1.0, clear: 9, stem: 0.27, thin: 0.8, fork: true, wide: 21, rough: 0.26, wob: 0.6, y0: 7, shape: [[0, 0.40], [0.2, 0.82], [0.45, 1], [0.7, 0.90], [0.88, 0.62], [1, 0.22]],
      b: [null, { n: 9, a: [1.10, 0.14], len: 36, lessen: 1, step: 4.2, crook: 0.30, rise: [0.035, -0.006], out: 0.004, r: [0.50, 0.46], end: 0.14 }, { per: 0.40, from: 0.14, a: [0.45, 0.95], l: 0.40, drop: 0.8, r: [0.36, 0.52], step: 3.8, crook: 0.34, rise: [0.02, -0.03], end: 0.22 }, { per: 0.50, from: 0.15, a: [0.5, 0.95], l: 0.42, drop: 0.5, r: [0.45, 0.65], thin: 0.055, step: 2.6, crook: 0.3, rise: [0, -0.06] }, { per: 0.80, from: 0.15, a: [0.45, 0.9], l: 0.5, most: 3.0, drop: 0.4, r: [0.5, 0.7], thin: 0.045, step: 4, crook: 0.2, rise: [-0.05, -0.08] }] },
      barks("#514a42", "#4a423a", "#433b34", "#3d352f"), null);
  });

  // a green ash, bare: one stem nearly to the top, limbs sweeping up, twigs in pairs
  T.model("tree-bare-b", { w: 1, h: 49, d: 1 }, function (k) {
    tree(k, { seed: 77, h: 49, r: 0.92, clear: 10, stem: 0.74, thin: 0.26, wide: 17, rough: 0.28, wob: 0.5, y0: 8, shape: [[0, 0.55], [0.15, 0.88], [0.4, 1], [0.65, 0.80], [0.85, 0.46], [1, 0.10]],
      b: [null, { n: 18, a: [1.15, 0.36], len: 24, lessen: 0.42, step: 4, crook: 0.22, rise: [0.07, 0.03], r: [0.40, 0.30], end: 0.2, crowd: 0.92 }, { per: 0.52, from: 0.16, a: [0.5, 0.85], l: 0.36, drop: 0.7, r: [0.40, 0.58], step: 3.6, crook: 0.26, rise: [0.06, 0.04], end: 0.25, flat: 0.5 }, { per: 0.72, from: 0.12, a: [0.5, 0.8], l: 0.46, drop: 0.5, r: [0.5, 0.7], thin: 0.055, step: 2.4, crook: 0.24, rise: [0.05, 0.03], flat: 0.5 }, { per: 1.4, from: 0.12, a: [0.45, 0.8], l: 0.6, most: 3.0, thin: 0.045, drop: 0.4, r: [0.5, 0.7], step: 3, crook: 0.2, rise: [0.04, 0.02] }] },
      barks("#4d463e", "#463f37", "#3f3831", "#39322c"), null);
  });

  // a ginkgo: a straight stem, stiff limbs, the leaves in tufts along them, a good part of them already down
  T.model("tree-ginkgo", { w: 1, h: 35, d: 1 }, function (k) {
    var yellow = leaves(["#c6ab58", "#b39545", "#967b37", "#66552a"]);
    tree(k, { seed: 85, h: 35, r: 0.60, clear: 7, stem: 0.90, thin: 0.14, wide: 12.5, rough: 0.34, wob: 0.25, y0: 6, joint: 4, shape: [[0, 0.62], [0.2, 1], [0.5, 0.82], [0.8, 0.46], [1, 0.10]],
      b: [null, { n: 20, a: [1.18, 0.55], len: 15, lessen: 0.34, step: 3.6, crook: 0.16, rise: [0.02, 0.01], r: [0.36, 0.30], end: 0.24 }, { per: 0.50, from: 0.18, a: [0.6, 1.0], l: 0.36, drop: 0.7, r: [0.45, 0.62], step: 3, crook: 0.2, rise: [0.02, 0.01], end: 0.3 }, { per: 0.70, from: 0.2, a: [0.6, 1.0], l: 0.4, most: 1.9, drop: 0.5, r: [0.5, 0.7], step: 3, crook: 0.2, rise: [0.02, 0.01] }] },
      barks("#5a5248", "#51493f", "#493f36", "#42382f"), { on: 1, less: 1, tips: 1, size: 0.92, per: 5.6, hang: 0.1, gap: [5, -0.05], tones: yellow });
    fallen(k, 82, 360, 13, 0.6, yellow);
  });

  // ---------- the sidewalk trees
  // A round iron grate let into the walk, two rings of slots round the trunk, soil and a few leaves showing between the bars.
  // Round, because these trees are set down at any turn.
  function grate(k, tones) {
    var iron = M.paint("#2a2a2b", { rough: 0.55, grime: 0.6 }), soil = M.paint("#17130f", { rough: 1 }), R = T.random(7), i, j;
    function ring(a, b, y, n, m) { var v = [], g; for (i = 0; i <= n; i++) { g = i / n * TAU; v.push(k.vert([Math.cos(g) * a, y, Math.sin(g) * a], [0, 1, 0], m, [g * a, 0]), k.vert([Math.cos(g) * b, y, Math.sin(g) * b], [0, 1, 0], m, [g * b, 1])); } for (i = 0; i < n; i++) { k.tri(v[i * 2], v[i * 2 + 2], v[i * 2 + 3]); k.tri(v[i * 2], v[i * 2 + 3], v[i * 2 + 1]); } }
    sparse(k, 3, function () {
      ring(0.2, 2.5, 0.02, 12, soil); ring(2.34, 2.56, 0.05, 20, iron); ring(1.5, 1.66, 0.05, 14, iron); ring(0.74, 0.9, 0.05, 10, iron);
      [[0.88, 1.52, 12], [1.64, 2.36, 22]].forEach(function (q) { for (j = 0; j < q[2]; j++) { var g = (j + 0.5) / q[2] * TAU, c = Math.cos(g), s = Math.sin(g), w = 0.055, v = [[c * q[0] - s * w, 0.05, s * q[0] + c * w], [c * q[0] + s * w, 0.05, s * q[0] - c * w], [c * q[1] + s * w, 0.05, s * q[1] - c * w], [c * q[1] - s * w, 0.05, s * q[1] + c * w]].map(function (p) { return k.vert(p, [0, 1, 0], iron, [p[0], p[2]]); }); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); } });
      for (j = 0; j < 14; j++) { var g = R() * TAU, r = 0.8 + 1.9 * R(), a = R() * TAU, d = [Math.cos(a), 0.06, Math.sin(a)], sd = [-Math.sin(a), 0.1 * (R() - 0.5), Math.cos(a)]; spray(k, [Math.cos(g) * r, 0.08, Math.sin(g) * r], d, sd, [0, 1, 0], 0.55 + 0.4 * R(), 0.32, tones[Math.floor(R() * 3)], j); }
    });
  }

  // a honeylocust: open and airy, thin zigzag limbs, fine gold leaves in flat layers
  T.model("tree-street-a", { w: 1, h: 26, d: 1 }, function (k) {
    var gold = leaves(["#ab9357", "#948049", "#796939", "#544a2b"], "small");
    tree(k, { seed: 104, h: 26, r: 0.40, clear: 9.4, stem: 0.62, thin: 0.42, wide: 12.5, rough: 0.36, wob: 0.5, roots: 0.35, low: 9, y0: 8, joint: 3, shape: [[0, 0.50], [0.2, 0.86], [0.45, 1], [0.7, 0.92], [0.88, 0.62], [1, 0.18]],
      b: [null, { n: 9, a: [1.12, 0.36], len: 15.5, lessen: 0.62, step: 2.4, crook: 0.42, rise: [0.05, -0.02], r: [0.50, 0.40], end: 0.22, crowd: 0.9 }, { per: 0.52, from: 0.2, a: [0.5, 0.95], l: 0.42, drop: 0.7, r: [0.42, 0.60], step: 2.2, crook: 0.44, rise: [0.02, -0.02], end: 0.3, flat: 0.8 }, { per: 0.85, from: 0.15, a: [0.55, 1.0], l: 0.45, drop: 0.5, r: [0.5, 0.7], step: 1.6, crook: 0.3, rise: [0, -0.03], flat: 0.7 }] },
      barks("#4a423a", "#453d35", "#3e3730", "#38312b", 0.24), { on: 2, less: 0.6, size: 0.70, per: 9.6, hang: 0.12, flat: 0.45, fat: 0.42, gap: [4, -0.10], tones: gold });
    grate(k, gold);
  });

  // a callery pear: tight and upright, a teardrop, wine red going to rust, the last of the street trees to turn
  T.model("tree-street-b", { w: 1, h: 25, d: 1 }, function (k) {
    var wine = leaves(["#8c5640", "#7a3d34", "#602e2c", "#3f2122"], "dense");
    tree(k, { seed: 116, h: 25, r: 0.42, clear: 8.6, stem: 0.60, thin: 0.45, wide: 7.6, rough: 0.26, wob: 0.3, roots: 0.35, low: 8.8, y0: 8, joint: 3, shape: [[0, 0.55], [0.14, 0.92], [0.32, 1], [0.58, 0.82], [0.82, 0.48], [1, 0.10]],
      b: [null, { n: 13, a: [0.82, 0.16], len: 13.5, lessen: 0.7, step: 2.4, crook: 0.20, rise: [0.06, 0.03], r: [0.46, 0.36], end: 0.22, crowd: 0.8 }, { per: 0.62, from: 0.16, a: [0.5, 0.85], l: 0.34, drop: 0.7, r: [0.42, 0.60], step: 2.2, crook: 0.28, rise: [0.05, 0.04], end: 0.3 }, { per: 0.95, from: 0.15, a: [0.5, 0.9], l: 0.45, drop: 0.5, r: [0.5, 0.7], step: 1.6, crook: 0.2, rise: [0.04, 0.02] }] },
      barks("#4b443d", "#453f38", "#3e3832", "#37312c", 0.24), { on: 2, less: 0.7, size: 0.78, per: 7.0, hang: 0.15, gap: [3.2, -0.40], tones: wine });
    grate(k, wine);
  });

  // a young elm, half bare, with small warm lights wound round its trunk and up its limbs
  T.model("tree-street-c", { w: 1, h: 28, d: 1 }, function (k) {
    var S = { seed: 126, h: 27, r: 0.42, clear: 8.8, stem: 0.36, thin: 0.8, fork: true, wide: 12, rough: 0.28, wob: 0.3, roots: 0.35, low: 8.8, y0: 7, joint: 2.5, shape: [[0, 0.22], [0.2, 0.52], [0.45, 0.85], [0.7, 1], [0.86, 0.90], [1, 0.35]],
      b: [null, { n: 6, a: [0.66, 0.14], len: 21, lessen: 1, step: 2.6, crook: 0.22, rise: [0.03, -0.012], out: 0.006, r: [0.56, 0.50], end: 0.16 }, { per: 0.55, from: 0.22, a: [0.4, 0.85], l: 0.36, drop: 0.75, r: [0.40, 0.56], step: 2.2, crook: 0.28, rise: [0.02, -0.03], end: 0.25 }, { per: 0.75, from: 0.15, a: [0.5, 0.95], l: 0.45, drop: 0.5, r: [0.5, 0.7], thin: 0.032, step: 1.8, crook: 0.25, rise: [0, -0.06] }] };
    var amber = leaves(["#a08a4c", "#88743d", "#6b5b31", "#4a3f25"], "dense"), G = tree(k, S, barks("#4a433b", "#443c34", "#3d352e", "#372f29", 0.24), { on: 2, less: 0.5, size: 0.7, per: 4.4, hang: 0.3, gap: [4, 0.08], tones: amber });
    grate(k, amber); k.plot = [-12, 12, -12, 12]; var bulb = M.light("#ffc67a", 6), made = 0;
    // the string goes round and round, a bulb every five inches; each bulb is a tiny point with eight sides
    function wind(b, from, to, pitch, gap) {
      var i, turn = 0, way = 0, next = 0, last = b.p.length - 1, s = null; for (i = 0; i < last; i++) {
        var A = b.p[i], B = b.p[i + 1], L = far(A, B), e = unit(sub(B, A)); s = s ? unit(sub(s, mul(e, dot(s, e)))) : aside(e); var t = cross(e, s), n = Math.max(1, Math.ceil(L / 0.05)), j;
        for (j = 0; j < n; j++) { var f = (i + j / n) / last, r = b.r * (1 - (1 - b.end) * Math.pow(f, 0.9)) + 0.05; way += L / n; turn += L / n / pitch * TAU; next += Math.hypot(L / n, L / n / pitch * TAU * r); if (way < from || way > to || next < gap) continue; next = 0; var c = add(mix(A, B, j / n), add(mul(s, Math.cos(turn) * r), mul(t, Math.sin(turn) * r))), q = 0.062; if (c[1] < 0.6) continue;
          var v = [[0, q * 1.25, 0], [q, 0, 0], [0, 0, q], [-q, 0, 0], [0, 0, -q], [0, -q * 1.25, 0]].map(function (d) { return k.vert(add(c, d), unit(d), bulb, [0, 0]); }); for (var h = 1; h < 5; h++) { k.tri(v[0], v[h % 4 + 1], v[h]); k.tri(v[5], v[h], v[h % 4 + 1]); } made++; }
      }
    }
    sparse(k, 40, function () { G.forEach(function (b) { if (b.trunk) wind(b, 0.8, 99, 0.62, 0.62); else if (b.o === 1) wind(b, 0.4, 9.5, 0.62, 0.55); }); });
    [[0, 3, 0.62], [0, 6.4, 0.62], [0, 9.6, 0.7]].forEach(function (q) { [0, 1, 2].forEach(function (i) { var g = i * TAU / 3 + q[1]; k.light(Math.cos(g) * q[2], q[1], Math.sin(g) * q[2], "#ffc67a", 0.022, { r: 0.15 }); }); });
    G.forEach(function (b) { if (b.o === 1) { [1, 3].forEach(function (i) { var p = b.p[Math.min(i, b.p.length - 1)]; k.light(p[0] * 1.04, p[1] + 0.3, p[2] * 1.04, "#ffc67a", 0.045, { r: 0.2 }); }); } }); k.halo(0, 5, 0, 3.4, "#ffc67a", 0.07); k.halo(0, 12, 0, 5.5, "#ffc67a", 0.06);
  });

  // ---------- evergreens
  // One sprig: broad where it leaves the twig and pointed at its tip, or, from the picture of small leaves, a soft brush that opens
  // out like the needles of a pine. d: its direction, s: the way it is wide
  function sprig(k, p, d, s, n, L, W, m) { if (m.d !== 2) { spray(k, p, d, s, n, L, W * 1.5, m, Math.floor(Math.abs(p[0] * 37 + p[1] * 13 + p[2] * 91))); return; } var v = mul(s, W); k.tri(k.vert(sub(p, v), n, m, [0.05, 0.20]), k.vert(add(p, v), n, m, [0.95, 0.20]), k.vert(add(p, mul(d, L)), n, m, [0.5, 1])); }
  // C: seed, h, r, base (the lowest boughs), n (boughs), wide, shape ([height 0 to 1, length 0 to 1] ...), rough, rise: how steeply the
  // boughs set out at the bottom and the top (radians above level), sag and tip: how far they bend down and turn up again, to a foot;
  // per: sprigs to a foot of bough, L: how long the sprigs are, W: how wide to their length, hang: how much of each hangs down,
  // tones: light to dark, bough: how thick, tier: 0 even, 1 in whorls
  function evergreen(k, C, w) {
    var R = T.random(C.seed), i, lx = C.lean ? C.lean[0] : 0, lz = C.lean ? C.lean[1] : 0; if (!C.plain) k.plot = NONE; function rr(a, b) { return a + (b - a) * R(); } function heart(y) { var t = Math.max(0, y / C.h); return [lx * t * t, y, lz * t * t]; }
    var ph = C.seed % 6, ys = C.plain ? [-0.5, 4.2] : [-0.3, 0.12, 0.5, 1.1, 2.2, 4.2], n = C.plain ? 1 : Math.round(C.h / 7), tr; for (i = 1; i <= n; i++) ys.push(lerp(4.2, C.h * 0.985, i / n)); tr = ys.map(function (y) { return heart(y); });
    sparse(k, 10, function () { round(k, tr, function (t, y) { return C.r * Math.max(0.05, 1 - Math.max(0, y) / C.h) * (1 + 0.20 * Math.exp(-Math.max(0, y) / 2.2)); }, w[0], C.sides || 7, function (g, y) { return 1 + 0.45 * Math.exp(-Math.max(0, y) / (C.r * 0.8)) * (0.75 + 0.5 * Math.cos(g * 3 + ph)); }); });
    var boughs = [], phi = R() * TAU, tiers = C.tier || 0; for (i = 0; i < C.n; i++) {
      var f = (i + 0.5) / C.n, t = Math.pow(f, C.crowd || 0.8), tt = tiers ? (Math.floor(t * tiers) + 0.5 + rr(-0.5, 0.5) * (C.loose || 0.35)) / tiers : t; phi += GOLD + rr(-0.4, 0.4); if (C.skip && lump(Math.sin(phi) * 1.3, tt * 5, Math.cos(phi) * 1.3, C.seed + 3) < C.skip) continue;
      var y = lerp(C.base, C.h * 0.975, tt), L = C.wide * table(C.shape, tt) * rr(0.80, 1.12) * (1 + C.rough * lump(Math.sin(phi) * 1.6, tt * 4, Math.cos(phi) * 1.6, C.seed)), e = lerp(C.rise[0], C.rise[1], tt) + rr(-0.10, 0.10), m = Math.max(2, Math.min(4, Math.round(L / 3.4))), p = heart(y), d = [Math.sin(phi) * Math.cos(e), Math.sin(e), Math.cos(phi) * Math.cos(e)], pts = [p], j;
      for (j = 0; j < m; j++) { var u = j / m; d = unit([d[0] + rr(-0.12, 0.12), d[1] + (u < 0.55 ? -C.sag : C.tip) * L / m, d[2] + rr(-0.12, 0.12)]); p = add(p, mul(d, L / m)); pts.push(p); } boughs.push({ p: pts, L: L, t: tt, phi: phi });
    }
    if (!C.plain) sparse(k, 24, function () { boughs.forEach(function (b) { var q = b.p, e = q.length - 1, r = Math.max(0.05, (C.bough || 0.02) * b.L), out = unit([q[e][0] - q[0][0], 0.6, q[e][2] - q[0][2]]); sliver(k, q[0], e > 1 ? q[Math.round(e / 2)] : null, q[e], r, out, w[2], 1); }); });
    sparse(k, C.share || 17, function () { boughs.forEach(function (b) {
      var q = b.p, e = q.length - 1, n = Math.max(3, Math.round(b.L * C.per * rr(0.9, 1.1))), z; for (z = 0; z <= n; z++) {
        var t = z === n ? 0.94 : lerp(C.from === undefined ? 0.2 : C.from, 1, Math.pow((z + 0.3 + 0.5 * R()) / n, 0.85)), f = Math.min(e - 1e-6, t * e), j = Math.floor(f), p = mix(q[j], q[j + 1], f - j), d = unit(sub(q[j + 1], q[j])), s = aside(d), side = z % 2 ? 1 : -1, hc = heart(p[1]), out = unit([p[0] - hc[0], C.up === undefined ? 0.5 : C.up, p[2] - hc[2]]);
        var hang = R() < C.hang, spread = z === n ? 0.1 : rr(0.45, 1.05), dd = hang ? unit([d[0] * 0.35 + s[0] * side * 0.35, -1, d[2] * 0.35 + s[2] * side * 0.35]) : unit(add(add(mul(d, Math.cos(spread)), mul(s, side * Math.sin(spread))), [0, rr(C.lift ? C.lift[0] : -0.35, C.lift ? C.lift[1] : 0.12), 0])), L = C.L * rr(0.7, 1.3) * (z === n ? 1.1 : lerp(1.15, 0.7, t)) * (0.55 + 0.45 * Math.min(1, b.L / C.wide * 1.6)), W = C.W * (hang ? C.fringe || 1 : 1), roll = rr(-0.6, 0.6) + (hang ? rr(-0.8, 0.8) : 0), sd = turned(dd, Math.PI / 2, roll), nn = cross(sd, dd); if (dot(nn, out) < 0) nn = mul(nn, -1);
        var dark = R() * 0.8 + (1 - t) * 0.75 + (hang ? 0.25 : 0), tn = C.tones; sprig(k, p, dd, sd, C.normal ? C.normal(out) : unit(add(mul(out, 0.9), mul(nn, 0.4))), L, L * W * rr(0.85, 1.2), tn[Math.min(tn.length - 1, Math.floor(dark * tn.length * 0.72))]);
      }
    }); });
    return { heart: heart, boughs: boughs, R: R };
  }

  // Needles for a pine that was grown like any other tree: tufts standing up from the outer part of every branch
  function tufts(k, S, G, F) {
    var R = T.random(S.seed + 99); G.forEach(function (b) {
      if (b.trunk) return; var e = b.p.length - 1, first = b.o === 1 ? F.from : 0.1, n = Math.max(2, Math.round(b.len * (1 - first) * F.per)), i, j; for (i = 0; i <= n; i++) {
        var t = i === n ? 0.97 : lerp(first, 1, (i + 0.8 * R()) / n), f = Math.min(e - 1e-6, t * e), a = Math.floor(f), p = mix(b.p[a], b.p[a + 1], f - a), d = unit(sub(b.p[a + 1], b.p[a])), s = aside(d), hc = G.heart(p[1]), out = unit([p[0] - hc[0], 9, p[2] - hc[2]]), deep = Math.hypot(p[0] - hc[0], p[2] - hc[2]) / S.wide;
        for (j = 0; j < F.each; j++) { var g = (j + 0.5 * R()) / F.each * TAU * 0.5 - 0.6 + (i % 2) * 0.5, dd = unit(add(add(mul(d, 0.65), mul(s, Math.cos(g) * 1.0)), [0, 0.18 + 0.75 * Math.abs(Math.sin(g)) * R(), 0])), L = F.size * (0.7 + 0.6 * R()), sd = turned(dd, Math.PI / 2, (R() - 0.5) * 1.4), nn = cross(sd, dd); if (dot(nn, out) < 0) nn = mul(nn, -1); var tn = F.tones; sprig(k, p, dd, sd, unit(add(mul(out, 0.8), mul(nn, 0.4))), L, L * F.W * (0.85 + 0.35 * R()), tn[Math.min(tn.length - 1, Math.floor((R() * 0.8 + Math.max(0, 0.7 - deep) * 0.8) * tn.length * 0.8))]); }
      }
    });
  }

  // a Norway spruce: long boughs that sweep down and turn up at their ends, with branchlets hanging from them like fringe
  T.model("tree-spruce-a", { w: 1, h: 50, d: 1 }, function (k) {
    evergreen(k, { seed: 135, h: 50, r: 0.80, base: 3.2, n: 140, wide: 12, crowd: 1.0, tier: 26, loose: 0.9, rough: 0.35, shape: [[0, 0.88], [0.10, 1], [0.35, 0.80], [0.65, 0.50], [0.88, 0.20], [1, 0.05]], rise: [0.04, 0.75], sag: 0.055, tip: 0.09, per: 3.4, L: 2.4, W: 0.22, hang: 0.45, fringe: 0.62, from: 0.12, bough: 0.014, tones: leaves(["#3a4836", "#2d3a2b", "#212c21", "#161d16"], "small", 0.35) }, barks("#39312a", "#332b25", "#2d2620", "#28211c"));
  });

  // a blue spruce: narrower and denser, stiff boughs, gray green
  T.model("tree-spruce-b", { w: 1, h: 32, d: 1 }, function (k) {
    evergreen(k, { seed: 141, h: 32, r: 0.55, base: 0.7, n: 200, wide: 6.4, crowd: 1.2, rough: 0.28, shape: [[0, 0.88], [0.08, 1], [0.35, 0.80], [0.65, 0.48], [0.88, 0.18], [1, 0.05]], rise: [0.12, 0.85], sag: 0.035, tip: 0.05, per: 3.6, L: 1.7, W: 0.24, hang: 0.20, fringe: 0.7, from: 0.22, bough: 0.012, tones: leaves(["#4b5c58", "#3b4a47", "#2b3735", "#1c2423"], "small", 0.35) }, barks("#4a4038", "#40372f", "#362e28", "#2f2923"));
  });

  // an old white pine: a tall bare stem and flat tiers of long boughs with sky between them
  T.model("tree-pine-a", { w: 1, h: 55, d: 1 }, function (k) {
    k.plot = NONE; var S = { seed: 154, h: 51.5, r: 1.05, clear: 14, stem: 0.93, thin: 0.16, wide: 15.5, rough: 0.55, wob: 0.5, y0: 11, tiers: 11, lean: [2.4, 1], shape: [[0, 0.50], [0.15, 0.90], [0.4, 1], [0.7, 0.80], [0.9, 0.50], [1, 0.20]],
      b: [null, { n: 36, a: [1.52, 0.85], len: 17, lessen: 0.5, step: 3.6, crook: 0.22, rise: [-0.01, 0.045], r: [0.26, 0.20], end: 0.25, crowd: 1 }, { per: 0.44, from: 0.30, a: [0.6, 1.05], l: 0.38, drop: 0.75, r: [0.40, 0.60], step: 3.4, crook: 0.25, rise: [0.02, 0.05], end: 0.3, flat: 0.28, most: 6 }] };
    var G = grow(S); wood(k, S, G, barks("#4b4138", "#443a32", "#3a322b", "#332c26")); sparse(k, 17, function () { tufts(k, S, G, { from: 0.45, per: 0.78, each: 3, size: 2.2, W: 0.23, tones: leaves(["#42523c", "#33422f", "#263225", "#192118"], "small", 0.35) }); });
  });

  // a red cedar: dense to the ground, a flame of a tree, gone bronze as they do in the cold
  T.model("tree-cedar-a", { w: 1, h: 28, d: 1 }, function (k) {
    evergreen(k, { seed: 161, h: 28, r: 0.55, base: 0.2, n: 215, wide: 5.8, crowd: 1.15, rough: 0.55, shape: [[0, 0.74], [0.12, 0.94], [0.3, 1], [0.6, 0.72], [0.85, 0.36], [1, 0.08]], rise: [0.62, 1.25], sag: -0.03, tip: 0.05, per: 3.0, L: 1.5, W: 0.24, hang: 0.03, from: 0.35, lift: [0.1, 0.8], bough: 0.012, tones: leaves(["#4a4a30", "#3b3c28", "#2b2d20", "#1c1e15"], "small", 0.4) }, barks("#54473c", "#463b32", "#3a312a", "#332b25"));
  });

  // ---------- low things: hedges, shrubs, grasses, flowers, leaves on the ground
  // One spray lying near a surface: at p, n: straight out from it, tilt: how far it lifts off it, all round at random
  function lying(k, R, p, n, tilt, L, W, m, z, nn) { var a = R() * TAU, s = aside(n), t = cross(n, s), d = add(mul(s, Math.cos(a)), mul(t, Math.sin(a))), up = tilt * (0.3 + 0.9 * R()); d = unit(add(mul(d, Math.cos(up)), mul(n, Math.sin(up)))); if (p[1] + d[1] * L < 0) d[1] = -d[1]; spray(k, p, d, unit(add(cross(d, n), mul(n, (R() - 0.5) * tilt))), nn || n, L, W, m, z); }
  function tone(R, list, dark) { return list[Math.max(0, Math.min(list.length - 1, Math.floor((R() * 0.85 + dark) * list.length)))]; }

  // a clipped yew hedge. It runs from u = 0 to 16 and is made to join on to another: its lumps come round again every sixteen feet.
  // face: [height, how far out] from the ground up one side, over the top and down the other
  function clipped(k, H) {
    var R = T.random(H.seed), L = 16, nu = H.nu || 16, prof = H.face, rows = [], i, j; function wave(u, v) { var c = Math.cos(u / L * TAU), s = Math.sin(u / L * TAU); return lump(c * 2.2 + 9, s * 2.2, v * 1.3, H.seed) * 0.6 + lump(c * 5.5, s * 5.5 + 4, v * 2.6, H.seed + 2) * 0.4; }
    function at(u, v) { var f = Math.min(prof.length - 1.0001, v), a = Math.floor(f), t = f - a, y = lerp(prof[a][0], prof[a + 1][0], t), o = lerp(prof[a][1], prof[a + 1][1], t), dy = prof[a + 1][0] - prof[a][0], d0 = prof[a + 1][1] - prof[a][1], l = Math.hypot(dy, d0) || 1, n = [0, -d0 / l, dy / l], w = wave(u, v) * H.lump * (y < 0.05 ? 0 : 1) + (H.top ? H.top(u) * step(0.5, 1, y / H.h) : 0); return { p: [u, Math.max(0, y + n[1] * w), o + n[2] * w], n: n }; }
    var core = M.paint(H.core, { rough: 1, grime: 0.2 }); sparse(k, H.share || 5, function () { for (i = 0; i <= nu; i++) rows.push(prof.map(function (q, j) { var a = at(i / nu * L, j); return k.vert(sub(a.p, mul(a.n, j && j < prof.length - 1 ? 0.10 : 0)), a.n, core, [i, j]); })); for (i = 0; i < nu; i++) for (j = 0; j < prof.length - 1; j++) { k.tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]); k.tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]); } });
    var len = 0, ends = []; for (j = 0; j < prof.length - 1; j++) { len += Math.hypot(prof[j + 1][0] - prof[j][0], prof[j + 1][1] - prof[j][1]); ends.push(len); }
    sparse(k, H.share || 5, function () { for (i = 0; i < H.n; i++) { var s = R() * len, a = 0; while (ends[a] < s) a++; var v = a + 1 - (ends[a] - s) / (ends[a] - (a ? ends[a - 1] : 0)), q = at((i + R()) / H.n * L, v), y = q.p[1] / H.h, z = H.size * (0.7 + 0.6 * R()); H.leaf(k, R, q, z, tone(R, H.tones, (1 - y) * 0.45 - 0.05), i); }
      // the two ends, for where a row of them stops; inside a row they are hidden
      [0, L].forEach(function (u) { var n = [u ? 1 : -1, 0, 0], c = [u, H.h * 0.45, prof[prof.length >> 1][1]], ring = prof.map(function (q, j) { var a = at(u, j); return sub(a.p, mul(a.n, 0.14)); }), mid = k.vert(sub(c, mul(n, 0.1)), n, core, [0, 0]), rim = ring.map(function (p) { return k.vert(sub(p, mul(n, 0.1)), n, core, [p[1], p[2]]); }), e; for (j = 0; j < rim.length; j++) k.tri(mid, rim[j], rim[(j + 1) % rim.length]);
        for (i = 0; i < H.ends; i++) { j = Math.floor(R() * ring.length); e = mix(ring[j], ring[(j + 1) % ring.length], R()); e = mix(c, e, Math.sqrt(R()) * 0.98); H.leaf(k, R, { p: e, n: n }, H.size * (0.7 + 0.6 * R()), tone(R, H.tones, (1 - e[1] / H.h) * 0.45 - 0.05), i); } }); });
  }
  T.model("hedge", { w: 16, h: 3, d: 3 }, function (k) {
    k.plot = NONE; var yew = leaves(["#38472b", "#2f3d25", "#26331e", "#1b2516"], "dense", 0.3);
    clipped(k, { seed: 201, h: 3, lump: 0.12, core: "#1c2716", size: 0.44, n: 1650, ends: 90, tones: yew, face: [[0, -0.14], [0.5, -0.04], [1.7, 0], [2.7, -0.05], [2.96, -0.22], [3, -1.5], [2.96, -2.78], [2.7, -2.95], [1.7, -3], [0.5, -2.96], [0, -2.86]], leaf: function (k, R, q, z, m, i) { if (q.p[1] > 0.16) lying(k, R, q.p, q.n, 0.42, z, z * 0.62, m, i); } });
  });

  // a screen of arborvitae, six plants to the piece, grown together, each with its own top: flat ferny fans standing on edge
  T.model("hedge-tall", { w: 16, h: 6.2, d: 3.4 }, function (k) {
    k.plot = NONE; var arb = leaves(["#424c2c", "#384125", "#2c341e", "#1f2516"], "small", 0.3), tops = [0.30, -0.20, 0.10, 0.42, -0.35, 0.05];
    function top(u) { var c = u / 16 * 6, i = Math.floor(c) % 6, f = c - Math.floor(c); return tops[(i + 6) % 6] + 0.10 - 0.85 * Math.pow(Math.abs(f - 0.5) * 2, 2.2); }
    clipped(k, { seed: 211, h: 6, nu: 24, lump: 0.16, top: top, core: "#1a2012", size: 0.80, n: 1650, ends: 130, tones: arb, face: [[0, -0.35], [0.6, -0.08], [2.4, 0], [4.4, -0.35], [5.6, -0.95], [6, -1.7], [5.6, -2.45], [4.4, -3.05], [2.4, -3.4], [0.6, -3.32], [0, -3.05]], leaf: function (k, R, q, z, m, i) { var f = (q.p[0] / 16 * 6) % 1 - 0.5, d = unit([f * 0.8 + (R() - 0.5) * 1.1, 1, q.n[2] * 0.40 + (R() - 0.5) * 0.7]), s = turned(d, Math.PI / 2, R() * TAU); if (q.p[1] < 0.2) return; spray(k, add(q.p, [0, -0.45 * z, 0]), d, s, unit(add(q.n, [f * 1.2, 0.2, 0])), z, z * 0.34, m, Math.floor(R() * 99)); } });
  });

  // a spirea by a front step: a sheaf of thin stems, leaves gone to wine and russet, a third of them down
  T.model("bush-a", { w: 1, h: 4, d: 1 }, function (k) {
    k.plot = NONE; var R = T.random(221), all = [], i, j, wood = M.paint("#3f2f26", { rough: 0.9 }), tn = leaves(["#845038", "#6e3f32", "#54302a", "#38211e"], "dense");
    for (i = 0; i < 62; i++) { var g = i * GOLD, a = 0.10 + 0.95 * Math.sqrt((i + 0.5) / 62) * (0.8 + 0.3 * R()), L = (3.9 - 0.9 * a) * (0.75 + 0.35 * R()), d = unit([Math.sin(g) * Math.sin(a), Math.cos(a), Math.cos(g) * Math.sin(a)]), p = [Math.sin(g) * 0.35 * a, 0, Math.cos(g) * 0.35 * a], pts = [p]; for (j = 0; j < 4; j++) { p = add(p, mul(d, L / 4)); pts.push(p); d = unit([d[0] * 1.10 + (R() - 0.5) * 0.25, d[1] - 0.16 * (1 + a), d[2] * 1.10 + (R() - 0.5) * 0.25]); } all.push(pts); }
    sparse(k, 5, function () { all.forEach(function (q, i) { var n = unit([q[2][0], 0.7, q[2][2]]); sliver(k, q[0], q[2], q[4], 0.035, n, wood, i); }); });
    sparse(k, 3.2, function () { all.forEach(function (q, i) { for (j = 0; j < 9; j++) { var t = 1.3 + 2.68 * (j + R()) / 9, a = Math.floor(t), p = mix(q[a], q[a + 1], t - a), n = unit([p[0], p[1] - 1.5, p[2]]), z = 0.40 + 0.28 * R(); if (R() > 0.92 - 0.12 * lump(p[0] * 0.9, p[1], p[2] * 0.9, 5)) continue; lying(k, R, p, unit(add(n, [(R() - 0.5) * 0.9, (R() - 0.5) * 0.9, (R() - 0.5) * 0.9])), 0.6, z, z * 0.6, tone(R, tn, (1 - p[1] / 3.6) * 0.5 - 0.08), i + j, n); } }); });
  });

  // a yew that nobody has clipped for a year or two: broad, dark, its new growth sticking out
  T.model("bush-b", { w: 1, h: 3.4, d: 1 }, function (k) {
    k.plot = NONE; var R = T.random(231), core = M.paint("#182014", { rough: 1, grime: 0.2 }), tn = leaves(["#3a482e", "#303c27", "#253020", "#1a2217"], "dense", 0.3), i, j, rows = [], nr = 5, ng = 10;
    function skin(g, v) { var y = Math.sin(v), c = Math.cos(v), w = 1 + 0.22 * lump(Math.cos(g) * 1.5 + 3, y * 1.7, Math.sin(g) * 1.5, 231); return { p: [Math.cos(g) * c * 2.5 * w, 0.12 + y * 2.75 * w, Math.sin(g) * c * 2.1 * w], n: unit([Math.cos(g) * c, y + 0.15, Math.sin(g) * c]) }; }
    sparse(k, 3.2, function () { for (i = 0; i <= nr; i++) { rows.push([]); for (j = 0; j <= ng; j++) { var a = skin(j % ng / ng * TAU, i / nr * Math.PI / 2); rows[i].push(k.vert(sub(a.p, mul(a.n, i ? 0.25 : 0.1)), a.n, core, [i, j])); } } for (i = 0; i < nr; i++) for (j = 0; j < ng; j++) { k.tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]); k.tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]); }
      for (i = 0; i < 860; i++) { var v = Math.asin(Math.pow(R(), 1.05)), q = skin(i * GOLD, v * 0.97 + 0.02), z = 0.44 * (0.65 + 0.75 * R()); if (q.p[1] < 0.14) continue; lying(k, R, sub(q.p, mul(q.n, 0.08)), unit(add(q.n, [(R() - 0.5) * 0.9, (R() - 0.5) * 0.7, (R() - 0.5) * 0.9])), 1.0, z, z * 0.58, tone(R, tn, (1 - Math.sin(v)) * 0.4 - 0.06), i, q.n); } });
  });

  // feather grass gone to straw: a fountain of blades, thin stems above them, a plume on each
  T.model("grass-tall", { w: 1, h: 6, d: 1 }, function (k) {
    k.plot = NONE; var R = T.random(241), straw = ["#8f7d58", "#7c6a4a", "#64563c", "#483f2d"].map(function (c) { return M.paint(c, { rough: 0.9, grime: 0.2 }); }), plume = leaves(["#ac9a78", "#978363", "#796850"], "needle", 0.4), i, j;
    sparse(k, 3.2, function () {
      for (i = 0; i < 190; i++) { var g = i * GOLD, a = 0.04 + 0.42 * Math.pow(R(), 0.7), L = 3.0 + 1.7 * R(), c = [Math.sin(g), 0, Math.cos(g)], s = [c[2], 0, -c[0]], b = mul(c, 0.08 + 0.42 * Math.sqrt(R())), q = [b], d = [c[0] * Math.sin(a), Math.cos(a), c[2] * Math.sin(a)], m = tone(R, straw, 0.05), n = unit([c[0], 0.8, c[2]]), w = 0.034, v, bend = 0.10 + 0.55 * R(); for (j = 0; j < 3; j++) { q.push(add(q[j], mul(d, L / 3))); d = unit([d[0] + c[0] * (0.15 + 0.5 * bend), d[1] - bend * (0.4 + j * 0.8), d[2] + c[2] * (0.15 + 0.5 * bend)]); }
        v = q.slice(0, 3).map(function (p, j) { var e = mul(s, w * (1 - j * 0.2)); return [k.vert(sub(p, e), n, m, [0, j]), k.vert(add(p, e), n, m, [1, j])]; }); for (j = 0; j < 2; j++) { k.tri(v[j][0], v[j][1], v[j + 1][1]); k.tri(v[j][0], v[j + 1][1], v[j + 1][0]); } k.tri(v[2][0], v[2][1], k.vert(q[3], n, m, [0.5, 3])); }
      for (i = 0; i < 40; i++) { var f = Math.sqrt((i + 0.5) / 40), g2 = i * GOLD + 1, a2 = 0.03 + 0.34 * f * (0.6 + 0.7 * R()), L2 = (5.1 - 0.9 * f) * (0.76 + 0.26 * R()), c2 = [Math.sin(g2), 0, Math.cos(g2)], b2 = mul(c2, 0.35 * f), d2 = unit([c2[0] * Math.sin(a2), Math.cos(a2), c2[2] * Math.sin(a2)]), e2 = add(b2, mul(d2, L2)), n2 = unit([c2[0], 0.5, c2[2]]), d3 = unit(add(d2, [c2[0] * 0.18 + (R() - 0.5) * 0.35, -0.05, c2[2] * 0.18 + (R() - 0.5) * 0.35])), m2 = plume[Math.floor(R() * 3)], z2 = 0.85 + 0.55 * R(); sliver(k, b2, null, add(e2, mul(d3, 0.9)), 0.034, n2, straw[1], g2); [0, 1].forEach(function (h) { var s2 = turned(d3, Math.PI / 2, h * Math.PI / 2 + g2); sprig(k, e2, d3, s2, n2, z2, 0.075, m2); sprig(k, e2, mul(d3, -1), s2, n2, z2 * 0.42, 0.075, m2); }); }
    });
  });

  // a bed of mums along a walk, deep gold and burgundy, in dark mulch, with a few maple leaves blown in among them
  T.model("flower-bed", { w: 6, h: 1.4, d: 3 }, function (k) {
    k.plot = NONE; var R = T.random(251), mulch = M.paint("#1d1612", { rough: 1, grime: 0.6 }), leaf = leaves(["#33401f", "#262f19"], "dense"), gold = leaves(["#937843", "#7d6335", "#5f4a28"], "dense", 0.4), wine = leaves(["#6c3040", "#562534", "#3c1a26"], "dense", 0.4), blown = leaves(["#84694a", "#745041", "#61493a"]), i, j, rows = [], nr = 3, ng = 18, sites = [[0.85, -0.75, 0.60, 1], [2.0, -0.62, 0.66, 0], [3.2, -0.70, 0.62, 1], [4.3, -0.62, 0.66, 0], [5.25, -0.85, 0.56, 1], [1.35, -1.70, 0.70, 0], [2.65, -1.75, 0.72, 1], [3.95, -1.68, 0.72, 0], [5.0, -1.85, 0.62, 1], [0.8, -2.2, 0.50, 1], [2.0, -2.45, 0.5, 0], [3.3, -2.5, 0.5, 1], [4.4, -2.45, 0.5, 0]];
    // the mulch: a low heap with rounded corners and a ragged edge
    sparse(k, 2.6, function () { for (i = 0; i <= nr; i++) { rows.push([]); for (j = 0; j <= ng; j++) { var g = j % ng / ng * TAU, c = Math.cos(g), z = Math.sin(g), f = [1.0, 0.86, 0.6, 0][i], w = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(z), 4), -0.25) * (1 + 0.05 * lump(c * 3, z * 3, 0, 251)); rows[i].push(k.vert([3 + c * w * f * 3.05, [0, 0.13, 0.20, 0.23][i], -1.5 + z * w * f * 1.55], unit([c * (1 - i / 3), 1.4, z * (1 - i / 3)]), mulch, [c * f * 3, z * f * 1.5])); } } for (i = 0; i < nr; i++) for (j = 0; j < ng; j++) { k.tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]); if (i < nr - 1) k.tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]); } });
    sparse(k, 2.2, function () { sites.forEach(function (q, h) { var r = q[2], y0 = 0.14, pal = q[3] ? wine : gold, under = M.paint(q[3] ? "#3a1a20" : "#54401f", { rough: 1 }), ring = [], i, j; for (i = 0; i <= 2; i++) { ring.push([]); for (j = 0; j <= 8; j++) { var g = j / 8 * TAU, v = i / 2 * Math.PI / 2, n = [Math.cos(g) * Math.cos(v), Math.sin(v), Math.sin(g) * Math.cos(v)]; ring[i].push(k.vert([q[0] + n[0] * r * 0.9, y0 + n[1] * r * 1.22, q[1] + n[2] * r * 0.9], n, i ? under : leaf[1], i ? [i, j] : [0.5, 0.5])); } } for (i = 0; i < 2; i++) for (j = 0; j < 8; j++) { k.tri(ring[i][j], ring[i + 1][j + 1], ring[i][j + 1]); if (i < 1) k.tri(ring[i][j], ring[i + 1][j], ring[i + 1][j + 1]); }
        for (i = 0; i < 62; i++) { var vv = Math.asin(Math.pow((i + 0.5) / 62, 0.75)), gg = i * GOLD + h, nn = unit([Math.cos(gg) * Math.cos(vv), Math.sin(vv), Math.sin(gg) * Math.cos(vv)]), pp = [q[0] + nn[0] * r * 0.97, y0 + nn[1] * r * 1.28, q[1] + nn[2] * r * 0.97], low = nn[1] < 0.20; lying(k, R, pp, nn, 0.28, 0.24 + 0.08 * R(), 0.17, low ? leaf[i % 2] : tone(R, pal, (1 - nn[1]) * 0.35 - 0.1), i + h, nn); } });
      for (i = 0; i < 22; i++) { var gu = R() * TAU, u = 3 + Math.cos(gu) * 3.3 * Math.sqrt(R()), o = -1.5 + Math.sin(gu) * 1.8 * Math.sqrt(R()), z = 0.30 + 0.16 * R(); lying(k, R, [u, 0.24, o], [0, 1, 0], 0.4, z, z * 0.6, blown[Math.floor(R() * 3)], i); } });
  });

  // raked leaves: a slumped heap, the freshest on top, some already blown off it
  T.model("leaf-pile", { w: 1, h: 1.7, d: 1 }, function (k) {
    k.plot = NONE; var R = T.random(261), under = M.paint("#3a2415", { rough: 1, grime: 0.8 }), tn = leaves(["#957650", "#8a5c45", "#77553f", "#573c30"]), i, j, rows = [], ng = 14, nr = 4;
    function heap(g, f) { var w = 2.35 * (1 + 0.20 * lump(Math.cos(g) * 1.2 + 5, 0, Math.sin(g) * 1.2, 9)), x = Math.cos(g) * f * w + 0.25 * (1 - f), z = Math.sin(g) * f * w * 0.86; return [x, 1.55 * Math.pow(Math.cos(Math.min(1, f) * Math.PI / 2), 1.25) * (1 + 0.22 * lump(x * 0.9, z * 0.9, 2, 9)) + 0.01, z]; }
    sparse(k, 2.6, function () { for (i = 0; i <= nr; i++) { rows.push([]); for (j = 0; j <= ng; j++) { var g = j % ng / ng * TAU, p = heap(g, i / nr); rows[i].push(k.vert(p, unit([p[0] * 0.5, 1.2, p[2] * 0.5]), under, [p[0], p[2]])); } } for (i = 0; i < nr; i++) for (j = 0; j < ng; j++) { if (i) k.tri(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]); k.tri(rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]); }
      for (i = 0; i < 520; i++) { var f = Math.sqrt((i + 0.5) / 520) * 1.0, g2 = i * GOLD, p2 = heap(g2, f), z = 0.34 + 0.24 * R(), n = unit([p2[0] * 0.5, 1.2, p2[2] * 0.5]); lying(k, R, add(p2, mul(n, 0.02)), n, 0.75, z, z * 0.62, tone(R, tn, (1 - p2[1] / 1.6) * 0.3 - 0.05), i, n); }
      for (i = 0; i < 90; i++) { var f3 = 1 + 0.55 * Math.pow(R(), 1.6), g3 = R() * TAU, p3 = heap(g3, 1), z3 = 0.30 + 0.24 * R(); lying(k, R, [p3[0] * f3, 0.03, p3[2] * f3], [0, 1, 0], 0.22, z3, z3 * 0.6, tone(R, tn, 0), i); } });
  });

  // fallen leaves on grass or pavement: thick in places, thinning out to nothing at the edges, so copies can overlap
  T.model("leaves-ground", { w: 30, h: 0.3, d: 20 }, function (k) {
    k.plot = NONE; var R = T.random(271), tn = leaves(["#8a7354", "#78574a", "#695244", "#50423a"]), made = 0, i;
    sparse(k, 12, function () { for (i = 0; made < 640 && i < 6000; i++) { var u = R() * 30, o = -R() * 20, e = step(0, 6, Math.min(u, 30 - u)) * step(0, 5, Math.min(-o, 20 + o)), d = 0.5 + 0.75 * lump(u * 0.22, o * 0.22, 4, 271) + 0.35 * lump(u * 0.6, o * 0.6, 8, 271); if (R() > e * d) continue; var z = 0.55 + 0.55 * R(); lying(k, R, [u, 0.04, o], [0, 1, 0], 0.16, z, z * 0.62, tn[Math.floor(R() * 4)], i); made++; } });
  });

  // ---------- woods for the hills and the skyline: seen from three hundred feet and more, and always from the front. Each tree is
  // grown like the near ones, with slivers for limbs. Its sprays are as long as a bough and stand square to the viewer, so that the
  // leaves drawn on them are large enough to be told apart out there and the sky shows between them.
  function facing(v) { return v[1] > 0.86 ? [0, 0.96, 0.28] : v[0] < -0.4 ? [-0.60, 0.45, 0.66] : v[0] > 0.4 ? [0.60, 0.45, 0.66] : [0, 0.45, 0.893]; }      // four ways to face are enough out there, and keep the light file small
  function woods(k, W) {
    k.plot = NONE; var R = T.random(W.seed), i, wd = [bark("#443c34", 1), M.paint("#3b342d", { rough: 0.95 }), M.paint("#373029", { rough: 0.95 })];
    var P = { rust: leaves(["#7c4e39", "#64402f", "#452c23"]), oak: leaves(["#725940", "#5a4431", "#3f3024"]), gold: leaves(["#8c7547", "#715d39", "#4d402a"]), green: leaves(["#34402f", "#273224", "#1a2219"], "needle", 0.3) };
    function shade(tn, x) { return tn[Math.max(0, Math.min(tn.length - 1, Math.floor(x * tn.length)))]; }
    function broad(q, seed) {
      var h = q[3], bare = q[0] === "bare", thin = q[4] || 0, wide = h * (q[5] || 0.42), S = { seed: seed, h: h * (bare ? 1 : 0.93), r: h * 0.018, clear: h * 0.16, stem: bare ? 0.36 : 0.45, thin: 0.5, wide: wide * (bare ? 1 : 0.80), rough: 0.40, wob: 1.4, y0: h * 0.06, feet: [2], joint: 40, sides: 4, sliver: 9, normal: facing, shape: [[0, 0.62], [0.18, 0.92], [0.42, 1], [0.68, 0.84], [0.88, 0.50], [1, 0.12]],
        b: [null, { n: bare ? 9 : 8, a: [1.25, 0.12], len: h * 0.62, lessen: 0.75, step: h * 0.16, crook: 0.34, rise: [0.02, 0], r: [0.36, 0.30], end: 0.2 }, { per: bare ? 0.30 : 0.12, from: 0.2, a: [0.45, 0.95], l: 0.42, drop: 0.7, r: [0.4, 0.6], thin: 0.14, step: 7, crook: 0.3, rise: [0.01, 0] }] };
      if (bare) S.b.push({ per: 0.26, from: 0.2, a: [0.45, 0.9], l: 0.5, drop: 0.5, r: [0.5, 0.7], thin: 0.11, step: 30, crook: 0.2, rise: [0.01, 0] }); var G = grow(S), mid = h * 0.45; sparse(k, 26, function () { some(k, S, G, wd, 0, 9); }); if (bare) return;
      var tn = P[q[0]], Q = T.random(seed + 5); sparse(k, 26, function () { G.forEach(function (b) { if (b.trunk) return; var e = b.p.length - 1, n = Math.floor(b.len * 0.34 + Q()), i; for (i = 0; i < n; i++) {
        var t = Math.pow((i + 0.3 + 0.7 * Q()) / n, 0.7), f = Math.min(e - 1e-6, t * e), j = Math.floor(f), p = mix(b.p[j], b.p[j + 1], f - j), out = unit([p[0], (p[1] - mid) * 0.8, p[2]]), deep = Math.hypot(p[0], (p[1] - mid) * 0.9) / wide, d = unit([out[0] * 0.8 + (Q() - 0.5) * 1.7, out[1] * 0.6 + 0.15 + (Q() - 0.5) * 1.5, out[2] * 0.3]), s = unit(cross(d, [(Q() - 0.5) * 0.9, (Q() - 0.5) * 0.5, 1])), L = h * 0.19 * (0.65 + 0.7 * Q()) * (1.2 - 0.5 * Math.min(1, deep)), z = Math.floor(Q() * 997), dk = Q();
        if (lump(p[0] / h * 6, p[1] / h * 7, p[2] / h * 6, seed) < thin * 4 - 0.7) continue; spray(k, sub(p, mul(d, L * 0.35)), d, s, facing(out), L, L * 0.56 * (0.9 + 0.3 * dk), shade(tn, dk * 0.8 + 0.5 * (1 - Math.min(1, deep)) + (p[2] < 0 ? 0.15 : 0)), z); }
        // the end of every limb: a bare twig sticking out and a few smaller sprays, so that the outline frays
        var a = b.p[e], v = unit([a[0], (a[1] - mid) * 0.9 + 3, a[2] * 0.3]), g; for (g = 0; g < 3; g++) { var w = unit([v[0] + (Q() - 0.5) * 1.3, v[1] + (Q() - 0.5) * 1.1, 0]), c = add(a, mul(w, h * 0.05 * Q())), r = h * (0.07 + 0.05 * Q()); if (g) spray(k, c, w, [w[1], -w[0], 0], facing(v), r, r * 0.6, shade(tn, Q() * 0.8), Math.floor(Q() * 99)); else sliver(k, a, null, add(a, mul(w, h * (0.10 + 0.08 * Q()))), 0.10, facing(v), wd[2], 0); } }); });
    }
    // an evergreen: every bough is the end of the needle picture, its spine along the bough, its ragged side hanging, and a thin
    // point running out past it; the boughs that come toward the viewer are seen as tongues hanging down
    function fir(q, seed) {
      var h = q[3], wide = h * (q[4] || 0.19), Q = T.random(seed), n = q[5] || 124, i, phi = Q() * TAU, tn = P.green; sparse(k, 26, function () {
        sliver(k, [0, -0.5, 0], null, [0, h, 0], h * 0.012, [0, 0.3, 0.95], wd[1], 0);
        for (i = 0; i < n; i++) {
          var t = Math.pow((i + 0.5) / n, 1.05), y = lerp(h * 0.05, h * 0.98, t), L = wide * table([[0, 0.86], [0.10, 1], [0.35, 0.80], [0.65, 0.50], [0.88, 0.22], [1, 0.07]], t) * (0.62 + 0.55 * Q()) * (1 + 0.3 * lump(i * 0.13, 0, 0, seed)); phi += GOLD + (Q() - 0.5) * 0.8; var c = Math.sin(phi), z = Math.cos(phi), e = lerp(-0.30, 0.85, t * t) + (Q() - 0.5) * 0.35, m = shade(tn, Q() * 0.7 + (z < -0.2 ? 0.35 : 0.05) + (1 - t) * 0.12), nn = facing(unit([c, 0.4, z]));
          if (Math.abs(c) > 0.35) { var a = [0, y, z * 0.5], b = [c * L, y + Math.sin(e) * L, z * L * 0.6], r = Q(), g = add(mix(a, b, 0.30 + 0.2 * r), [0, -L * (0.20 + 0.18 * Q()) - 0.3, 0.3]); k.tri(k.vert(a, nn, m, [0.5, 0.58]), k.vert(b, nn, m, [0.5, 1]), k.vert(g, nn, m, [-0.10, 0.62])); if (t < 0.9) sliver(k, mix(a, b, 0.55), null, add(b, mul(sub(b, a), 0.10 + 0.12 * r)), L * 0.035, nn, m, 0); }
          else { var w = L * (0.22 + 0.14 * Q()), x = c * L * 0.8; k.tri(k.vert([x - w, y - L * 0.10, z], nn, m, [0.1, 0.60]), k.vert([x + w, y, z], nn, m, [0.9, 0.60]), k.vert([x + (Q() - 0.5) * w * 2, y - L * (0.45 + 0.3 * Q()), z * 1.4], nn, m, [0.5, 1])); }
        } });
    }
    W.trees.forEach(function (q, i) { k.at({ at: [q[1], 0, q[2]] }, function () { var seed = W.seed * 31 + i * 7; if (q[0] === "green") fir(q, seed); else broad(q, seed); }); });
    // brush and saplings along the bottom, so that no light comes through under the crowns
    sparse(k, 26, function () { var low = [P.oak[2], P.rust[2], P.oak[1], P.oak[2]], n = 62; for (i = 0; i < n; i++) { var u = (i + R()) / n * 120, o = -5 - 28 * R(), y = Math.pow(R(), 1.6) * (8 + 6 * lump(u / 12, 0, 3, W.seed)), L = 8 + 4 * R(), d = unit([(R() - 0.5) * 2.2, 0.9, 0]); spray(k, [u, y - 2.5, o], d, [d[1], -d[0], 0], facing([0, 0, 1]), L, L * 0.60, low[Math.floor(R() * 4)], Math.floor(R() * 99)); if (i % 4 === 0) sliver(k, [u, 0, o], null, [u + (R() - 0.5) * 7, 14 + 9 * R(), o], 0.16, facing([0, 0, 1]), wd[1], 0); } });
  }
  // [kind, u, o, height, how thin its leaves are, how wide]: the tall ones stand behind, and the outermost reach over the ends
  T.model("trees-far-a", { w: 120, h: 62, d: 40 }, function (k) {
    woods(k, { seed: 301, trees: [["oak", 5, -14, 47, 0.05], ["bare", 20, -30, 57, 0, 0.38], ["rust", 32, -22, 45, 0.02, 0.46], ["green", 44, -12, 41, 0.2], ["oak", 57, -30, 61, 0.14, 0.40], ["green", 71, -22, 53, 0.18], ["bare", 80, -12, 42], ["gold", 93, -26, 53, 0.17, 0.42], ["oak", 112, -18, 43, 0.05, 0.46]] });
  });
  T.model("trees-far-b", { w: 120, h: 58, d: 40 }, function (k) {
    woods(k, { seed: 302, trees: [["gold", 8, -18, 44, 0.16, 0.44], ["green", 21, -29, 57, 0.17], ["green", 31, -18, 44, 0.19], ["bare", 43, -26, 53, 0, 0.42], ["oak", 57, -13, 40, 0, 0.48], ["rust", 72, -30, 52, 0.17, 0.42], ["bare", 86, -16, 45], ["oak", 98, -30, 57, 0.05, 0.40], ["green", 111, -14, 37, 0.21]] });
  });
  T.model("trees-far-c", { w: 120, h: 64, d: 40 }, function (k) {
    woods(k, { seed: 303, trees: [["bare", 4, -24, 48, 0, 0.42], ["oak", 19, -14, 42, 0.05, 0.48], ["rust", 36, -30, 55, 0.18, 0.40], ["bare", 50, -14, 44], ["oak", 63, -28, 63, 0.05, 0.40], ["gold", 79, -14, 39, 0.08, 0.46], ["green", 91, -27, 60, 0.16], ["bare", 102, -18, 44, 0, 0.40], ["oak", 115, -24, 47, 0.15, 0.44]] });
  });
})();
