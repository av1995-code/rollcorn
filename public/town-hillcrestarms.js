// The south end of Hillcrest, the brick residence hall on the west bluff: its long south wing on the grass hill above Grand Avenue, and the court on Byington Road that everyone comes in by.
// Set out to the hall's own measurements, taken from street photographs. The river side of the same hall is "hillcrest" in town-dorms.js; brick, stone and windows here are the same.
// There is no lettering on the building and there are no university marks.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of;

  // ---------- what both share
  var BRICK = M.brick("#944c38", { mortar: 0.36, vary: 0.7 }), ORANGE = M.brick("#a65f44", { mortar: 0.42, vary: 0.45 }), SOLDIER = M.boards("#83412f", { h: 0.24, up: true, wear: 0.55 }), TRIM = M.paint("#d2cab8", { rough: 0.8, grime: 0.5 }), COPE = M.paint("#8f8b79", { rough: 0.85, grime: 0.6 }), STONE = M.stone("#a6a192", { h: 2.24, long: 2.1, relief: 0.16 }), CUT = M.paint("#b6ad98", { rough: 0.85, grime: 0.75 }), CARVED = M.paint("#a79d88", { rough: 0.95, grime: 1 }), SILL = M.paint("#a7a294", { rough: 0.85, grime: 0.6 });
  var WHITE = M.paint("#e2dfd5", { rough: 0.55, grime: 0.3 }), THIN = M.paint("#b4b2a8", { rough: 0.6, grime: 0.4 }), PANEL = M.paint("#bcbcb3", { rough: 0.6, grime: 0.7 }), GRILLE = M.paint("#6b6a64", { rough: 0.8, grime: 0.6 }), IRON = M.paint("#141517", { rough: 0.45 }), SEAM = M.paint("#2c1a15", { rough: 0.9 }), TEAL = M.paint("#29403e", { rough: 0.45 }), GLASSY = M.paint("#0d1214", { rough: 0.12 }), SHADOW = M.paint("#0e0c0b", { rough: 0.9 });
  var ROOF = M.paint("#a9aaa5", { rough: 0.9, grime: 0.7 }), PALE = M.metal("#a7aba9", { rib: 1.5 }), LAWN = M.grass("#41502a", { leaves: 0.09 }), WOOD = M.grass("#34331f", { leaves: 0.24 }), WALK = M.pave("#918c81", { size: 5 }), STEP = M.paint("#7d786d", { rough: 0.95, grime: 0.8 }), CHEEK = M.paint("#a39d8e", { rough: 0.95, grime: 0.8 }), MULCH = M.pave("#35271c", { kind: "gravel" }), STRAW = M.grass("#4f4a2c", { leaves: 0.12 }), ROUGH = M.grass("#33291e", { leaves: 0.3 }), RISER = M.paint("#4a463f", { rough: 0.95, grime: 0.8 }), GROOVE = M.paint("#6b6250", { rough: 1 }), BLOCK = M.stone("#9f927b", { h: 0.66, long: 2.1, relief: 0.6 }), CAP = M.paint("#aa9e88", { rough: 0.95, grime: 0.6 }), PAVER = M.pave("#8a5443", { kind: "brick" });
  var BULB = glow("#ffbf66", 6), SCREEN = glow("#8fb0e8", 0.8), LAMP = glow("#ffdca6", 5), PRINTS = ["#7a2f24", "#2c4a5c", "#c08a34", "#3d5a3a", "#8c8574", "#5a3558", "#b0603a", "#30343c"].map(function (c) { return glow(c, 0.55); });
  var CORE = M.paint("#161d10", { rough: 1 }), HANG = ["#5a6230", "#6b6e35", "#4a532a", "#7c743b"].map(function (c) { return M.leaf(c, { sway: 0.9, vary: 0.4, kind: "small" }); }), HANGS = [["#3b4422", "#474f28"], ["#525b2d", "#5e6431"], ["#6b6d34", "#7a753a", "#60682f"]].map(function (l) { return l.map(function (c) { return M.leaf(c, { sway: 0.7, vary: 0.45, kind: "small" }); }); }), LEAF = [M.leaf("#2f3e20"), M.leaf("#3a4a26"), M.leaf("#25321b")], GOLDEN = [M.leaf("#7b7a34"), M.leaf("#8d8a3e"), M.leaf("#5f6630")], LOW = [M.leaf("#4a5228"), M.leaf("#5c4a28"), M.leaf("#38431f")], BROWN = [M.leaf("#54402a"), M.leaf("#463a26"), M.leaf("#5a4c30")], DIM = [M.leaf("#262f18"), M.leaf("#2f351b"), M.leaf("#3a3118")];
  // Something that shines. It sends back none of the light that falls on it: a lamp close behind its glass would leave sparks in the trace.
  function glow(c, power) { var m = M.light(c, power); m.alb = [0, 0, 0]; return m; }
  function each(n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function quad(k, u0, u1, y0, y1, o, m) { k.face([u0, y0, o], [u1, y0, o], [u1, y1, o], [u0, y1, o], m, { cell: 90 }); }
  function strip(k, u0, u1, y0, y1, o, out, m) { k.box(u0, u1, y0, y1, o - 0.1, o + out, m, { cell: 16 }); }
  // Works on the wall between two spots on the ground, a on its left and b on its right as seen from outside, [u, o] each. fn gets its length.
  function slant(k, a, b, fn) { var x = b[0] - a[0], z = b[1] - a[1]; k.at({ at: [a[0], 0, a[1]], turn: Math.atan2(-z, x) * 180 / Math.PI }, function () { fn(Math.hypot(x, z)); }); }
  // A moulding carried round corners. path: [[u, o], ...] with the outside on its left; prof: [[out, y], ...] from the wall outward and up.
  function sweep(k, path, prof, m, cell) {
    var n = path.length, P = [], i, j; function side(a, b) { var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [-y / l, x / l]; }
    for (i = 0; i < n; i++) { var p = path[i], c = i ? side(path[i - 1], p) : side(p, path[1]), d = i < n - 1 ? side(p, path[i + 1]) : c, s = 1 + c[0] * d[0] + c[1] * d[1]; P.push([p, (c[0] + d[0]) / s, (c[1] + d[1]) / s]); }
    function at(i, j) { var q = P[i]; return [q[0][0] + q[1] * prof[j][0], prof[j][1], q[0][1] + q[2] * prof[j][0]]; }
    for (i = 0; i < n - 1; i++) for (j = 0; j < prof.length - 1; j++) k.face(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), m, { cell: cell || 14 });
  }

  // ---------- rooms
  // Who is in, and by what light: a ceiling light, a desk lamp, blinds or a shade part way down, a television, a string of bulbs, or nobody home. An empty room is not black: a little of the hall or the street gets in.
  function rooms(k, list, on) {
    list.forEach(function (q) {
      if (q.lit !== undefined) return; var a = k.rnd() / (on === undefined ? 0.5 : on), b = k.rnd(), c = k.rnd(); q.life = "";
      if (a > 1) { q.lit = 0.05 + 0.09 * b * b; q.hue = 0.3 + 0.4 * c; q.blind = c < 0.3 ? 0 : c < 0.6 ? 1 : c < 0.8 ? 2 : 3; }
      else if (a < 0.20) { q.lit = 0.85 + 0.5 * b; q.hue = 0.46 + 0.23 * c; q.blind = 0; q.life = c < 0.45 ? "prints" : c < 0.72 ? "bunk" : "sill"; }
      else if (a < 0.44) { q.lit = 0.36 + 0.3 * b; q.hue = 0.05 + 0.25 * c; q.blind = c < 0.4 ? 3 : 0; q.life = c < 0.4 ? "" : c < 0.75 ? "desk" : "prints"; }
      else if (a < 0.60) { q.lit = 0.5 + 0.45 * b; q.hue = 0.22 + 0.4 * c; q.blind = 1; }
      else if (a < 0.72) { q.lit = 0.45 + 0.4 * b; q.hue = 0.18 + 0.4 * c; q.blind = 2; }
      else if (a < 0.82) { q.lit = 0.75 + 0.45 * b; q.hue = 0.38 + 0.3 * c; q.blind = 3; q.life = c < 0.4 ? "sill" : ""; }
      else if (a < 0.92) { q.lit = 0.34 + 0.22 * b; q.hue = 0.8; q.blind = c < 0.35 ? 3 : 0; }
      else { q.lit = 0.3 + 0.2 * b; q.hue = 0.1; q.blind = 0; q.life = "string"; }
    });
    return list;
  }
  // The white frame of a window, flat: one sash, or two side by side, each two panes wide and four high with its meeting rail in the middle; the stone under it and the bricks on end over it; the air conditioner in the right-hand sash; and what stands behind the glass.
  function frames(k, e, o) {
    var d = e.deep === undefined ? 0.36 : e.deep, z = o - d + 0.13, m = e.frame || WHITE, f = e.fw || 0.36, u = e.u, y = e.y, r = u + e.w, t = y + e.h, c = u + e.w / 2, h = e.two ? 0.33 : 0, sash = e.two ? [[u + f, c - h], [c + h, r - f]] : [[u + f, r - f]];
    quad(k, u, u + f, y, t, z, m); quad(k, r - f, r, y, t, z, m); quad(k, u + f, r - f, y, y + f * 0.9, z, m); quad(k, u + f, r - f, t - f, t, z, m); if (e.two) quad(k, c - h, c + h, y + f * 0.9, t - f, z, m);
    if (e.plain !== 2) sash.forEach(function (s, i) { var x = (s[0] + s[1]) / 2, mid = y + e.h * 0.49, ac = e.ac && i === 1, lo = ac ? mid : y; quad(k, s[0], s[1], mid - 0.1, mid + 0.1, z - 0.04, m); if (e.plain) return; quad(k, x - 0.035, x + 0.035, lo, t - f, z - 0.08, THIN); quad(k, s[0], s[1], (mid + t) / 2 - 0.12, (mid + t) / 2 - 0.05, z - 0.08, THIN); if (!ac) quad(k, s[0], s[1], (mid + y) / 2 + 0.11, (mid + y) / 2 + 0.18, z - 0.08, THIN); });
    if (e.sill !== false) k.box(u - 0.16, r + 0.16, y - 0.26, y + 0.02, o - 0.05, o + 0.17, SILL, { skip: "left right bottom" });
    if (e.head !== false) quad(k, u - 0.05, r + 0.05, t, t + 0.68, o + 0.025, SOLDIER);
    if (e.ac && e.plain) { quad(k, c + h, r - f, y + f * 0.5, y + e.h * 0.49, z - 0.03, PANEL); quad(k, c + h + 0.35, r - f - 0.4, y + 0.5, y + 1.5, z - 0.01, GRILLE); }
    else if (e.ac) { var a = e.two ? c + h : u + f, b = r - f, w = Math.min(2.2, b - a - 0.2), x = (a + b) / 2 - w / 2; quad(k, a, b, y + f * 0.5, y + e.h * 0.49, z - 0.03, PANEL); k.box(x, x + w, y + 0.36, y + 1.62, z - 0.02, o + 0.5, PANEL, { skip: "bottom" }); quad(k, x + 0.12, x + w - 0.12, y + 0.5, y + 1.46, o + 0.53, GRILLE); }
    var L = u + f + 0.03, W = e.w - f * 2 - 0.06, Y = y + f, H = e.h - f * 2, g = o - d - 0.06, i, p, v; if (!e.life) return;
    if (e.life === "string") { p = Math.round(W / 0.55); for (i = 0; i < p; i++) { v = Y + H - 0.2 - 0.4 * Math.abs(Math.sin((i + 0.5) / p * 6.2832)); quad(k, L + W * (i + 0.5) / p - 0.07, L + W * (i + 0.5) / p + 0.07, v - 0.07, v + 0.07, g, BULB); } }
    else if (e.life === "prints") for (i = 0; i < 2; i++) { p = L + W * (0.08 + 0.46 * i + 0.1 * k.rnd()); v = Y + H * (0.5 + 0.12 * k.rnd()); quad(k, p, p + 0.7 + 0.4 * k.rnd(), v, v + 0.9 + 0.4 * k.rnd(), g, k.pick(PRINTS)); }
    else if (e.life === "bunk") { v = Y + H * (0.40 + 0.1 * k.rnd()); quad(k, L, L + W * 0.8, v, v + 0.16, g, SHADOW); quad(k, L, L + W * 0.78, v + 0.16, v + 0.48, g - 0.01, k.pick(PRINTS)); }
    else if (e.life === "desk") { p = L + W * (0.15 + 0.4 * k.rnd()); quad(k, p, p + 0.9, Y + 0.25, Y + 0.85, g, SCREEN); quad(k, p + 1.2, p + 1.5, Y + 0.95, Y + 1.2, g, LAMP); }
    else for (i = 0; i < 2; i++) { p = L + W * (0.1 + 0.42 * i + 0.1 * k.rnd()); quad(k, p, p + 0.3 + 0.3 * k.rnd(), Y, Y + 0.4 + 0.6 * k.rnd(), g + i * 0.004, i ? SHADOW : k.pick(PRINTS)); }
  }
  // A wall full of rooms: the openings and the glass are the kit's, the frames my own.
  function walled(k, q, on) { rooms(k, q.windows || (q.windows = []), on); q.windows.forEach(function (e) { if (e.deep === undefined) e.deep = 0.36; }); var g = k.group; k.group = function () {}; k.wall(q); k.group = g; g(function () { q.windows.forEach(function (e) { frames(k, e, q.o || 0); }); }); }
  function pair(c, y, h, more) { var q = { u: c - 3.5, y: y, w: 7, h: h || 5.6, two: true, ac: true }; for (var a in more) q[a] = more[a]; return q; }
  function single(c, y, h, more) { var q = { u: c - 1.7, y: y, w: 3.4, h: h || 5.5 }; for (var a in more) q[a] = more[a]; return q; }

  // ---------- things that stand about
  // Everything built in fn shares its light over ft feet: a crown of leaves needs only a few points of it.
  function sparse(k, ft, fn) { k.leaves({ at: [0, 0, 0], r: 1, n: 1, share: span(ft), keep: function () { fn(); return false; } }); }
  // The kit keeps 64 sizes of light grid apart and no more. So the widths come from a short list, and bushes that stand side by side take turns.
  function span(ft) { return [5, 6.4, 8.6, 11.8].reduce(function (a, b) { return Math.abs(b - ft) < Math.abs(a - ft) ? b : a; }); }
  var turns = 0, lanes = 3; function apart(k, fn) { k.fine(8.95 + 0.1 * (turns++ % lanes), fn); }
  function bush(k, u, y, o, r, h, n, m) { k.leaves({ at: [u, y + h * 0.5, o], r: [r, h * 0.54, r], n: n || 40, size: 0.34 + r * 0.17, m: m || LEAF, shell: 0.85, share: span(r * 2) }); }
  // One clipped into a ball: a dark heart, over it a skin cut out of the picture of thick leaves, and a few loose sprays that break its outline.
  function clip(k, u, y, o, r, h, n, m) { apart(k, function () {
    var R = [[0.80, -0.06], [1.0, 0.34], [0.86, 0.70], [0.44, 0.94], [0, 1]], N = 7, i, j, t0 = k.rnd() * 6; m = m || LEAF; sparse(k, r * 3, function () { k.lathe([[r * 0.72, y - 0.3], [r * 0.86, y + h * 0.4], [0.02, y + h * 0.88]], u, o, CORE, { n: 6 }); });
    function v(i, j, a, b, q) { var t = t0 + i / N * 6.2832, e = r * R[j][0] * (1 + 0.05 * Math.sin(i * 2.4 + j)), up = (j - 1.2) * 0.5; return k.vert([u + Math.sin(t) * e, y + h * R[j][1], o + Math.cos(t) * e], [Math.sin(t), up, Math.cos(t)], q, [a, b]); }
    sparse(k, r * 2.2, function () { for (j = 0; j < 4; j++) for (i = 0; i < N; i++) { var q = m[(i * 2 + j) % m.length], f = (i + j) % 2, a = f ? 0.2 : 0.8, b = f ? 0.8 : 0.2, A = v(i, j, a, 0.2, q), B = v(i + 1, j, b, 0.2, q), C = v(i + 1, j + 1, b, 0.8, q), D = v(i, j + 1, a, 0.8, q); k.tri(A, B, C); if (j < 3) k.tri(A, C, D); } });
    k.leaves({ at: [u, y + h * 0.5, o], r: [r * 1.02, h * 0.54, r * 1.02], n: n || 8, size: 0.24 + r * 0.12, m: m, shell: 1, share: span(r * 2.2) });
  }); }
  // A bunch of leafy twigs hanging from a to b, w wide at its foot, cut out of the picture of small leaves; n: the way it faces
  function bough(k, a, b, w, n, m) {
    var t = k.rnd() * 6.2832, c = Math.cos(t), s = Math.sin(t), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], x = [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]], l = Math.hypot(x[0], x[1], x[2]) || 1; w /= 2 * l;
    var P = [[a, -0.5, -30, 6], [a, 0.5, 30, 6], [b, 1, 98, 218], [b, -1, -98, 218]].map(function (q) { var g = w * q[1]; return k.vert([q[0][0] + x[0] * g, q[0][1] + x[1] * g, q[0][2] + x[2] * g], n, m, [(256 + q[2] * c - q[3] * s) / 512, (256 + q[2] * s + q[3] * c) / 512]); }); k.tri(P[0], P[1], P[2]); k.tri(P[0], P[2], P[3]);
  }
  // A black post with one glass lantern under a flat cap.
  function post(k, u, y, o, h, power) {
    k.group(function () { k.lathe([[0.42, y], [0.42, y + 0.7], [0.2, y + 1.1], [0.15, y + h - 4]], u, o, IRON, { n: 6 }); }); k.group(function () { k.lathe([[0.15, y + h - 4], [0.12, y + h - 1.3], [0.24, y + h - 1.2]], u, o, IRON, { n: 6 }); k.lathe([[0.3, y + h - 1.2], [0.42, y + h - 0.2]], u, o, glow("#ffe9c6", 3.4), { n: 8 }); k.lathe([[0.62, y + h - 0.2], [0.55, y + h], [0.1, y + h + 0.25]], u, o, IRON, { n: 8 }); });
    k.light(u, y + h - 0.7, o, "#ffe2b6", power === undefined ? 0.9 : power, { r: 0.6 }); k.halo(u, y + h - 0.7, o, 2, "#ffe6c0", 0.22);
  }
  // Pipe rails along a line of points [[u, y, o], ...]: the top one h high, the others below it, a post at every point.
  function pipes(k, pts, hs, r, m) { k.group(function () { hs.forEach(function (h) { k.tube(pts.map(function (p) { return [p[0], p[1] + h, p[2]]; }), r, m || IRON, { n: 4, caps: false }); }); pts.forEach(function (p) { k.rod([p[0], p[1], p[2]], [p[0], p[1] + hs[0], p[2]], r * 1.15, m || IRON, { n: 4 }); }); }); }
  // A wall of buff concrete blocks with a cap. pts: [[u, back, top, foot], ...], the side that shows on the left as it is walked.
  function blocks(k, pts, thick) { var i, t = thick || 1.1; for (i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1], x = b[0] - a[0], z = -b[1] + a[1], l = Math.hypot(x, z), n = [-z / l, x / l]; k.face([a[0], a[3], -a[1]], [b[0], b[3], -b[1]], [b[0], b[2] - 0.3, -b[1]], [a[0], a[2] - 0.3, -a[1]], BLOCK, { cell: 8 }); k.face([a[0] + n[0] * 0.14, a[2] - 0.3, -a[1] + n[1] * 0.14], [b[0] + n[0] * 0.14, b[2] - 0.3, -b[1] + n[1] * 0.14], [b[0] + n[0] * 0.14, b[2], -b[1] + n[1] * 0.14], [a[0] + n[0] * 0.14, a[2], -a[1] + n[1] * 0.14], CAP); k.face([a[0] + n[0] * 0.14, a[2], -a[1] + n[1] * 0.14], [b[0] + n[0] * 0.14, b[2], -b[1] + n[1] * 0.14], [b[0] - n[0] * t, b[2], -b[1] - n[1] * t], [a[0] - n[0] * t, a[2], -a[1] - n[1] * t], CAP); } }
  // Ground given as a height over a net of points, smooth to the light. us: columns; rows: how many; at(u, j): [back, height] of row j there; mat(u, j): what covers the square to the right of u and behind row j (null: nothing).
  function ground(k, us, rows, at, mat, cell) {
    function p(i, j) { var a = at(us[i], j); return [us[i], a[1], -a[0]]; }
    function n(i, j) { var a = p(Math.max(0, i - 1), j), b = p(Math.min(us.length - 1, i + 1), j), c = p(i, Math.max(0, j - 1)), d = p(i, Math.min(rows - 1, j + 1)), x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], z = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], q = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]]; return q[1] < 0 ? [-q[0], -q[1], -q[2]] : q; }
    k.fine(cell || 14, function () { for (var i = 0; i < us.length - 1; i++) for (var j = 0; j < rows - 1; j++) { var m = mat((us[i] + us[i + 1]) / 2, j); if (!m) continue; var a = v(i, j, m), b = v(i + 1, j, m), c = v(i + 1, j + 1, m), d = v(i, j + 1, m); k.tri(a, b, c); k.tri(a, c, d); } });
    function v(i, j, m) { var a = p(i, j); return k.vert(a, n(i, j), m, [a[0], a[2] * 1.06]); }
  }
  function table(t, x) { if (x <= t[0][0]) return t[0][1]; for (var i = 1; i < t.length; i++) if (x <= t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[t.length - 1][1]; }

  // ---------- the west end of the south wing, which is also the end of the court's south arm. t runs from the court side to the avenue side, 40.2 ft. Heights are above the avenue; the hall's second floor is the court's first.
  var WE = 40.2;
  function westEnd(k, foot) {
    var ys = [43.95, 52.85, 61.8], c = 20.1, i;
    k.fine(9.3, function () {
      walled(k, { u: [0, c - 6], y: [foot, 72.4], m: BRICK, windows: ys.map(function (y) { return single(9.5, y); }) }, 0.5); walled(k, { u: [c + 6, WE], y: [foot, 72.4], m: BRICK, windows: ys.map(function (y) { return single(30.7, y); }) }, 0.5);
      walled(k, { u: [c - 4.8, c + 4.8], y: [foot, 73.4], o: 1.05, m: BRICK, windows: [single(c, 53.5, 5.4, { lit: 0.7, hue: 0.5, blind: 0, life: "" }), single(c, 62.4)], holes: [{ u: c - 1.75, y: 41.6, w: 3.5, h: 7.3, deep: 1.5, m: CUT }] }, 0.4);
    });
    k.fine(3.35, function () { k.box(0, c - 6, 43.3, 43.9, -0.1, 0.2, SILL, { skip: "bottom" }); }); k.fine(5.3, function () { k.box(-0.08, 3.5, foot, 37.1, -0.1, 0.12, CHEEK); });
    [[c - 6, c - 4.8], [c + 4.8, c + 6]].forEach(function (e, s) { k.fine(7.7 + s * 0.2, function () { k.box(e[0], e[1], foot, 72.9, 0, 0.55, BRICK, { skip: s ? "left top" : "right top" }); var x = s ? c + 4.8 : c - 4.8, p = s ? 1.05 : 0.5, q = s ? 0.5 : 1.05; k.face([x, foot, p], [x, foot, q], [x, 73.4, q], [x, 73.4, p], BRICK); }); });
    [-1, 1].forEach(function (s) {
      var m = c + s * 3.55; k.fine(4.35 + s * 0.05, function () { k.extrude([[m - 0.62, 48], [m + 0.62, 48], [m + 0.62, 52.5], [m + 0.34, 53.25], [m, 53.6], [m - 0.34, 53.25], [m - 0.62, 52.5]], "o", 0.95, 1.95, CARVED, { caps: "front" }); }); k.fine(4.05 + s * 0.05, function () { [-1, 1].forEach(function (g) { var x = m + g * 0.86; k.extrude([[x - 0.25, 49.5], [x + 0.25, 49.5], [x + 0.25, 51.9], [x, 52.45], [x - 0.25, 51.9]], "o", 0.95, 1.55, CARVED, { caps: "front" }); }); }); k.fine(3.75 + s * 0.05, function () { [-0.32, 0, 0.32].forEach(function (g) { quad(k, m + g - 0.05, m + g + 0.05, 49, 52.3, 1.99, GROOVE); }); });
    });
    k.group(function () {
      [[c - 6, c - 4.8], [c + 4.8, c + 6]].forEach(function (e, s) { k.box(e[0] - 0.15, e[1] + 0.15, 72.9, 73.5, -1.2, 0.8, COPE); });
      k.box(c - 4.95, c + 4.95, 73.4, 74.05, -1.2, 1.32, COPE); strip(k, 0, c - 6, 68.0, 68.5, 0, 0.18, TRIM); strip(k, c + 6, WE + 0.7, 68.0, 68.5, 0, 0.18, TRIM); strip(k, c - 6, c + 6, 68.85, 69.35, 0.55, 0.18, TRIM); strip(k, c - 4.8, c + 4.8, 68.85, 69.35, 1.05, 0.18, TRIM);
      strip(k, c + 6, WE + 1.4, 43.3, 43.9, 0, 0.2, SILL);
      // the doorway one floor up: a flat pointed arch of pale stone, a steel door with a notice on it, a carved pillar on either hand and a ledge between them
      var a = [[c - 2.35, 48.9], [c - 2.1, 49.4], [c - 1.4, 49.8], [c, 50.3], [c + 1.4, 49.8], [c + 2.1, 49.4], [c + 2.35, 48.9]]; k.extrude(a.concat([[c + 2.35, 48.3], [c - 2.35, 48.3]]), "o", 0.95, 1.2, CUT, { caps: "front" }); for (i = 0; i < 6; i++) k.face([a[i][0], a[i][1] - 0.02, 1.42], [a[i + 1][0], a[i + 1][1] - 0.02, 1.42], [a[i + 1][0], a[i + 1][1] + 0.34, 1.42], [a[i][0], a[i][1] + 0.34, 1.42], TRIM);
      [[c - 2.35, c - 1.75], [c + 1.75, c + 2.35]].forEach(function (e) { k.box(e[0], e[1], 41.6, 48.6, 0.95, 1.22, CUT); }); quad(k, c - 1.75, c + 1.75, 41.6, 48.9, -0.42, M.paint("#474b4f", { rough: 0.5, grime: 0.5 })); quad(k, c + 0.32, c + 0.38, 41.7, 48.7, -0.39, SHADOW); quad(k, c - 0.35, c + 0.3, 45.2, 46.6, -0.38, WHITE); k.box(c - 0.5, c + 0.7, 51.2, 51.7, 1.05, 1.75, IRON, { skip: "" });
      k.box(c - 4.7, c + 4.7, 52.12, 52.6, 0.95, 1.38, CUT);
      k.box(4.6, 5.2, 41.9, 42.9, 0, 0.35, IRON); k.box(4.62, 5.18, 41.95, 42.6, 0.35, 0.72, glow("#ffe9c8", 3));
    });
    k.light(4.9, 41.2, 3, "#ffe2b6", 0.1, { r: 0.8 }); k.light(c + 0.1, 51.2, 4.6, "#ffe8c8", 0.12, { r: 0.8, down: true });
    // the brick stair up to it, with a sloping stone cap and three black rails
    var Y0 = foot > 33.3 ? foot + 2 : 35.38, X0 = 3.45 + (Y0 - 35.38) / 0.6643, first = foot > 33.3 ? 1 : 0; function cap(x) { return x < 16.35 ? 35.38 + (x - 3.45) * 0.6643 : 43.95; }
    k.fine(8.7, function () {
      var x = X0 + 0.15, y = Y0 - 0.33, z = y - 1.45; k.extrude([[x, foot], [27.9, foot], [27.9, 43.6], [16.45, 43.6], [x, y]], "o", 5.2, 6, ORANGE, { caps: "front", open: true }); k.face([27.9, foot, 6], [27.9, foot, 0], [27.9, 43.6, 0], [27.9, 43.6, 6], ORANGE); k.face([x, foot, 5.2], [x, foot, 6], [x, y, 6], [x, y, 5.2], ORANGE); if (!first) k.face([4.05, foot, 0], [4.05, foot, 5.2], [4.05, 33.9, 5.2], [4.05, 33.9, 0], CUT);
      k.face([16.45, 41.6, 5.2], [27.1, 41.6, 5.2], [27.1, 41.6, 0], [16.45, 41.6, 0], STEP); k.face([x, z, 5.2], [16.45, 41.4, 5.2], [16.45, 41.4, 0], [x, z, 0], STEP); k.face([27.1, 41.6, 5.2], [27.1, 41.6, 0], [27.1, 43.6, 0], [27.1, 43.6, 5.2], ORANGE); k.face([27.1, 41.6, 5.2], [16.45, 41.6, 5.2], [16.45, 43.6, 5.2], [27.1, 43.6, 5.2], ORANGE); k.face([16.45, 41.4, 5.2], [x, z, 5.2], [x, y, 5.2], [16.45, 43.6, 5.2], ORANGE);
    });
    k.group(function () {
      k.extrude([[X0, Y0 - 0.38], [16.45, 43.6], [28.05, 43.6], [28.05, 43.95], [16.35, 43.95], [X0, Y0]], "o", 5.05, 6.2, CUT, { caps: "front" }); k.box(26.95, 28.05, 43.6, 43.95, 0, 5.05, CUT, { skip: "front" }); each(12 - first, function (n) { var x = 4.05 + (n + first) * 1.033, y = 33.9 + (n + first) * 0.6417; k.box(x, x + 1.06, Math.max(foot, y), y + 0.6417, 0, 5.2, STEP, { skip: "right bottom front" }); });
      var U = X0 + 0.38; pipes(k, [U].concat([6.84, 9.96, 13, 16.1, 19.6, 22.75, 26].filter(function (x) { return x > U + 1.6; })).map(function (x) { return [x, cap(x), 5.6]; }), [1.45, 1.02, 0.58], 0.075); pipes(k, [[26, 43.95, 5.6], [26, 43.95, 0.2]], [1.45, 1.02, 0.58], 0.075); k.tube([[U, cap(U) + 1.45, 5.6], [U - 0.98, cap(U) + 0.77, 5.6], [U - 0.98, cap(U) - 0.28, 5.6], [U - 0.33, cap(U) - 0.28, 5.6]], 0.075, IRON, { n: 4, caps: false });
    });
  }

  // Hillcrest's south wing, five floors of brick above a slope of grass: eighteen double windows to a floor, a stone bay in the middle over the door to the avenue, a stair tower at the west corner. The wing is turned five degrees, its far end twenty-four feet farther back than its near one.
  T.model("hillcrest-south", { w: 272, h: 73, d: 160, cell: 9.6 }, function (k) {
    turns = 0; lanes = 3;
    k.plot = [-28, 300, 0, 32];
    var S0 = [0.3, -93.5], TURN = 4.966, L = 272.6, C = 136.35, ROW = [34.9, 43.85, 52.8, 61.75], LOW0 = 26.2, i, j;
    function hall(fn) { k.at({ at: [S0[0], 0, S0[1]], turn: TURN }, fn); }
    function foot(u) { return 93.5 + (u - 0.3) * 0.0869; }                     // how far back the wall stands
    [[-70, 78, -6, 3.4], [-78, 60, -96, 2.6], [40, 84, 4, 3.4], [150, 84, 4, 3.2], [262, 80, 0, 3]].forEach(function (p) { k.light(p[0], p[1], p[2], "#ffe6c8", p[3], { r: 2 }); });      // what the lamps of the road and the field throw on it
    hall(function () {
      var near = [17.4, 30.6, 43.8, 57, 70.2, 83.4, 96.6, 109.8], far = near.map(function (s) { return 2 * C - s; }).reverse();
      function floors(list, plain) { var w = []; list.forEach(function (s) { ROW.forEach(function (y) { w.push(pair(s, y, 5.6, { ac: k.rnd() < 0.93, plain: plain })); }); w.push(pair(s, LOW0, 4, { ac: k.rnd() < 0.6, head: false, plain: plain })); }); return w; }
      walled(k, { u: [9.6, C - 19.65], y: [24.6, 72.4], m: BRICK, windows: floors(near) }, 0.46);
      k.fine(9.45, function () { walled(k, { u: [C + 19.65, L], y: [24.6, 72.4], m: BRICK, windows: floors(far, 1) }, 0.46); });
      // the middle: a little forward, on a base of smooth limestone
      k.fine(9.15, function () {
        [[C - 19.65, C - 7.6, C - 11.8], [C + 7.6, C + 19.65, C + 11.8]].forEach(function (e, s) {
          walled(k, { u: [e[0], e[1]], y: [34.8, 72.7], o: 1, m: BRICK, windows: ROW.map(function (y) { return pair(e[2], y); }) }, 0.46); walled(k, { u: [e[0], e[1]], y: [24.6, 34.2], o: 1.08, m: STONE, windows: [-1.75, 1.75].map(function (d) { return single(e[2] + d, 25.6, 4.9, { u: e[2] + d - 1.1, w: 2.2, fw: 0.3, head: false, sill: false, lit: 0.55, hue: 0.5, blind: 1 }); }) }, 0.6);
          k.box(e[2] - 3.2, e[2] + 3.2, 30.5, 30.8, 1.05, 1.42, SILL); k.box(s ? e[1] - 0.02 : e[0], s ? e[1] : e[0] + 0.02, 24.6, 72.7, 0, 1, BRICK, { skip: "front " + (s ? "left" : "right") });
        });
        k.wall({ u: [C - 7.6, C + 7.6], y: [66.9, 72.7], o: 1, m: BRICK }); k.wall({ u: [C - 7.6, C - 4.9], y: [58, 66.9], o: 1, m: BRICK }); k.wall({ u: [C + 4.9, C + 7.6], y: [58, 66.9], o: 1, m: BRICK });
      });
      // the two stepped piers of brick beside the bay, each layer with light points of its own
      [-1, 1].forEach(function (s) { var a = C + s * 6.5; k.fine(8.05, function () { k.box(a - 1.1, a + 1.1, 34.8, 69.2, 0.9, 1.75, BRICK, { skip: "bottom top" }); }); k.fine(7.15, function () { k.box(a - 1.1, a + 1.1, 34.8, 54.6, 1.7, 2.3, BRICK, { skip: "bottom top" }); }); });
      k.group(function () {
        [-1, 1].forEach(function (s) { var a = C + s * 6.5; k.extrude([[2.42, 54.5], [2.42, 54.8], [1.75, 55.7], [1.7, 55.7], [1.7, 54.5]], "u", a - 1.2, a + 1.2, CUT); k.extrude([[1.95, 69.1], [1.95, 69.4], [1, 70.3], [0.9, 70.3], [0.9, 69.1]], "u", a - 1.2, a + 1.2, CUT); });
        k.box(C - 19.8, C + 19.8, 72.7, 73.35, -1.2, 1.3, COPE, { cell: 20 }); strip(k, C - 19.65, C - 7.6, 68.4, 68.9, 1, 0.2, TRIM); strip(k, C + 7.6, C + 19.65, 68.4, 68.9, 1, 0.2, TRIM); strip(k, C - 19.75, C - 7.6, 34.15, 34.85, 1.02, 0.2, TRIM); strip(k, C + 7.6, C + 19.75, 34.15, 34.85, 1.02, 0.2, TRIM);
        // the top floor's three lights in their stone frame, under a flat hood
        walled(k, { u: [C - 4.9, C + 4.9], y: [60, 66.9], o: 1.12, m: CUT, windows: [-2.85, 0, 2.85].map(function (d) { return single(C + d, 61.6, 4.9, { u: C + d - 1.2, w: 2.4, fw: 0.3, head: false, sill: false, plain: 1, deep: 0.4, lit: 0.62, hue: 0.45, blind: 2 }); }) }); k.box(C - 5.2, C + 5.2, 66.9, 67.9, 0.9, 1.7, CUT);
      });
      // the bay of stone below it, three floors high, canted at the corners
      var P = [[C - 5.4, 1], [C - 2.95, 4.1], [C + 2.95, 4.1], [C + 5.4, 1]];
      [0, 1, 2].forEach(function (s) { slant(k, P[s], P[s + 1], function (w) {
        k.fine(6.35 + s * 0.1, function () { walled(k, { u: [0, w], y: [34.6, 61.4], m: STONE, windows: [[35.4, 4.9], [43.6, 5.6], [52.75, 5.7]].reduce(function (a, y, f) { return a.concat((s === 1 ? [w / 2 - 1.32, w / 2 + 1.32] : [w / 2]).map(function (x) { return { u: x - 1, y: y[0], w: 2, h: y[1], fw: 0.24, head: false, sill: false, plain: 1, deep: 0.5, lit: [0.75, 0.12, 0.5][f], hue: 0.42, blind: [2, 1, 0][f] }; })); }, []) }); });
        k.group(function () { [[43.0, 43.4], [52.15, 52.55], [58.85, 59.3]].forEach(function (y) { k.box(-0.1, w + 0.1, y[0], y[1], -0.05, 0.26, SILL, { skip: "left right" }); }); k.box(-0.1, w + 0.1, 61.1, 61.6, -0.9, 0.16, CUT, { skip: "left right" }); if (s === 1) quad(k, w * 0.62, w * 0.62 + 0.24, 60, 60.6, 0.03, SHADOW); });
      }); });
      k.group(function () { k.face([C - 5.3, 61.2, 1], [C - 2.9, 61.2, 4], [C + 2.9, 61.2, 4], [C + 5.3, 61.2, 1], SILL); });
      // the porch under it: a flat pointed arch between two stepped piers, a lamp in its ceiling, the door behind
      k.fine(5.6, function () {
        k.wall({ u: [C - 6.3, C + 6.3], y: [22, 34.2], o: 4.9, m: STONE, holes: [{ u: C - 2.2, y: 25.2, w: 4.4, h: 7.4, arch: 1.5, deep: 3.4, m: CUT }] }); k.face([C - 6.3, 22, 1], [C - 6.3, 22, 4.9], [C - 6.3, 34.2, 4.9], [C - 6.3, 34.2, 1], STONE); k.face([C + 6.3, 22, 4.9], [C + 6.3, 22, 1], [C + 6.3, 34.2, 1], [C + 6.3, 34.2, 4.9], STONE); k.face([C - 2.2, 25.2, 1.5], [C + 2.2, 25.2, 1.5], [C + 2.2, 32.6, 1.5], [C - 2.2, 32.6, 1.5], CUT);
      });
      k.group(function () {
        k.box(C - 6.5, C + 6.5, 34.2, 34.75, 0.9, 5.15, TRIM); [-1, 1].forEach(function (s) { var a = C + s * 4.9; k.box(a - 1.15, a + 1.15, 22, 31.4, 4.85, 5.9, STONE); k.extrude([[6, 31.3], [6, 31.6], [4.9, 32.9], [4.85, 32.9], [4.85, 31.3]], "u", a - 1.25, a + 1.25, CUT); });
        k.arch(C - 2.2, C + 2.2, 31.1, 1.5, 0.45, 4.85, 5.08, TRIM); k.box(C - 1.7, C + 1.7, 25.2, 31, 1.5, 1.62, TEAL); [-0.85, 0.85].forEach(function (d) { quad(k, C + d - 0.5, C + d + 0.5, 27.6, 30.4, 1.65, glow("#ffcf8c", 0.7)); }); quad(k, C - 0.04, C + 0.04, 25.2, 31, 1.66, SHADOW); k.box(C - 0.3, C + 0.3, 31.7, 31.95, 2.9, 3.5, LAMP);
      });
      k.light(C, 31.2, 3.4, "#ffdcae", 0.2); k.halo(C, 31, 4, 1.4, "#ffd7a0", 0.14);
      // the bands that run the length of it, its thin stone edge, the joints in the brick, and small things on the wall
      k.group(function () {
        [[9.6, C - 19.65], [C + 19.65, L + 0.2]].forEach(function (e) { strip(k, e[0], e[1], 34.2, 34.8, 0, 0.18, TRIM); strip(k, e[0], e[1], 68, 68.45, 0, 0.2, TRIM); k.box(e[0], e[1], 72.35, 73, -1.2, 0.3, COPE, { cell: 20 }); });
        [90, 2 * C - 90].forEach(function (s) { quad(k, s - 0.09, s + 0.09, 22, 68, 0.03, SEAM); }); [57.2, 48.4, 39.6, 30].forEach(function (y) { k.box(75.4, 75.95, y, y + 0.6, 0, 0.32, PANEL); }); [40.5, 66.9, 103.2, 169.5, 205.8, 232].forEach(function (s) { quad(k, s, s + 0.42, 70.4, 70.9, 0.03, SHADOW); }); k.box(104, 105, 33.1, 33.7, 0, 0.6, IRON);
      });
      k.light(104.5, 32.9, 1.3, "#ffe6c2", 0.4, { down: true });
      // the stair tower at the west corner. Its corners step out as they come down
      k.fine(8.9, function () {
        walled(k, { u: [0, 9.6], y: [38, 68.3], o: 1.3, m: BRICK, windows: [40.9, 49.85, 59.1].map(function (y, i) { return single(4.6, y, 5.6, { lit: [0.95, 0.8, 0.9][i], hue: 0.56, blind: 0, life: "", deep: 0.36 }); }) }); k.face([0, 68.3, 0.6], [9.6, 68.3, 0.6], [9.6, 72.9, 0.6], [0, 72.9, 0.6], BRICK);
        k.wall({ u: [0, 10.2], y: [22, 38.2], o: 2.75, m: BRICK, holes: [{ u: 2.75, y: 27.8, w: 3.7, h: 7.1, deep: 1.4, m: CUT }] }); k.face([10.2, 22, 2.75], [10.2, 22, 0], [10.2, 38.2, 0], [10.2, 38.2, 2.75], BRICK);
      });
      k.group(function () {
        k.face([9.6, 39, 1.3], [9.6, 39, 0], [9.6, 72.9, 0], [9.6, 72.9, 1.3], BRICK, { cell: 14 }); k.box(-0.2, 9.85, 68.3, 68.75, 0.5, 1.6, TRIM); k.box(-0.3, 9.8, 72.8, 73.45, -1.2, 0.9, COPE); [3, 6.2].forEach(function (s) { k.box(s - 0.28, s + 0.28, 68.75, 73.62, 0.55, 1.02, TRIM); });
        k.box(-0.02, 1.7, 38.8, 58.6, 1.2, 1.9, BRICK, { skip: "bottom top", cell: 12 }); k.extrude([[1.95, 58.5], [1.95, 58.8], [1.3, 59.6], [1.25, 59.6], [1.25, 58.5]], "u", -0.05, 1.75, CUT); k.box(-0.02, 1.7, 38.8, 43.4, 1.85, 2.6, BRICK, { skip: "bottom top", cell: 12 }); k.extrude([[2.68, 43.3], [2.68, 43.6], [1.9, 44.5], [1.85, 44.5], [1.85, 43.3]], "u", -0.05, 1.75, CUT);
        k.box(9.55, 10.3, 38.8, 58.8, 0, 1.3, BRICK, { skip: "bottom top left", cell: 12 }); k.extrude([[9.5, 58.7], [10.42, 58.7], [10.42, 58.95], [9.65, 59.9], [9.5, 59.9]], "o", 0, 1.42, CUT, { caps: "front" }); k.box(10.25, 11.1, 38.8, 43.2, 0, 1.3, BRICK, { skip: "bottom top left", cell: 12 }); k.extrude([[10.2, 43.1], [11.22, 43.1], [11.22, 43.35], [10.35, 44.6], [10.2, 44.6]], "o", 0, 1.42, CUT, { caps: "front" });
        k.extrude([[2.95, 38.1], [2.95, 38.45], [1.3, 39.1], [1.2, 39.1], [1.2, 38.1]], "u", -0.12, 10.4, TRIM);
        // its door: a stone arch, a dark green door set deep, a lamp on either hand
        var a = [[2.35, 35.6], [2.6, 36.2], [3.4, 36.7], [4.6, 36.95], [5.8, 36.7], [6.6, 36.2], [6.85, 35.6]]; k.extrude(a.concat([[6.85, 34.9], [2.35, 34.9]]), "o", 2.65, 2.91, CUT, { caps: "front" }); k.box(2.35, 2.78, 27.8, 34.9, 2.65, 2.91, CUT); k.box(6.42, 6.85, 27.8, 34.9, 2.65, 2.91, CUT); k.box(2.75, 6.45, 27.8, 34.9, 1.25, 1.37, TEAL); quad(k, 3.1, 6.1, 34, 34.7, 1.41, GLASSY); quad(k, 4.95, 5.7, 31, 33.2, 1.41, glow("#ffd9a0", 0.5));
        [1.35, 7.85].forEach(function (s) { k.box(s - 0.18, s + 0.18, 34.1, 35.3, 2.75, 3.05, IRON); k.box(s - 0.22, s + 0.22, 34.3, 35.1, 3.05, 3.5, glow("#ffe6bd", 3.4)); });
      });
      [1.35, 7.85].forEach(function (s) { k.light(s, 34.5, 4.35, "#ffdfb0", 0.2); k.halo(s, 34.7, 3.55, 1.1, "#ffdca8", 0.2); });
      // the ends: the west one with its own door and stair, the east one toward the river; the back is plain
      k.at({ at: [0, 0, -WE], turn: -90 }, function () { westEnd(k, 26); k.group(function () { [[WE, WE + 0.6, 68.5, 72.8], [WE, WE + 1.3, 39, 68.3], [WE, WE + 2.75, 22, 38.2]].forEach(function (e) { k.face([e[0], e[2], 0], [e[1], e[2], 0], [e[1], e[3], 0], [e[0], e[3], 0], BRICK, { cell: 12 }); }); sweep(k, [[0, 0], [14.1, 0]], [[0, 72.35], [0.3, 72.35], [0.3, 73], [-1.2, 73]], COPE, 20); sweep(k, [[26.1, 0], [WE, 0]], [[0, 72.35], [0.3, 72.35], [0.3, 73], [-1.2, 73]], COPE, 20); }); });
      k.fine(16, function () {
        k.at({ at: [L, 0, 0], turn: 90 }, function () { walled(k, { u: [0, WE], y: [22, 72.4], m: BRICK, windows: [15.4, 20.1, 24.8].map(function (c) { return single(c, 62.2, 4.2, { plain: 1 }); }) }); k.group(function () { k.box(10, 30.2, 22, 57, 0, 3.6, BRICK); [36, 46.4].forEach(function (y) { [12.6, 20.1, 27.6].forEach(function (c) { quad(k, c - 2.4, c + 2.4, y, y + 7.4, 3.64, WHITE); }); }); k.box(9.8, 30.4, 57, 57.7, 0, 3.8, CUT); k.box(-0.3, WE + 0.3, 72.35, 73, -1.2, 0.3, COPE); [2, 3.6, 36.6, 38.2].forEach(function (s) { k.box(s - 0.28, s + 0.28, 67, 73.3, 0, 0.36, TRIM); }); }); });
        k.at({ at: [L, 0, -WE], turn: 180 }, function () { walled(k, { u: [0, L], y: [24, 72.4], m: BRICK, windows: [40, 178, 236].map(function (s) { return pair(s, 61.75, 5.6, { plain: 1, ac: false }); }) }, 0.4); k.box(0, L, 72.35, 73, -1.2, 0.3, COPE); });
      });
      // the white roof with its low screens, a stair house, and the start of the range that runs north from it
      k.fine(22, function () {
        var y = 71; k.face([1, y, -1.2], [L - 1, y, -1.2], [L - 1, y, -WE + 1.2], [1, y, -WE + 1.2], ROOF); k.face([L - 1.2, y, -1.2], [1.2, y, -1.2], [1.2, 73, -1.2], [L - 1.2, 73, -1.2], BRICK, { cell: 34 }); k.face([1.2, y, -WE + 1.2], [L - 1.2, y, -WE + 1.2], [L - 1.2, 73, -WE + 1.2], [1.2, 73, -WE + 1.2], BRICK, { cell: 34 }); k.face([L - 1.2, y, -WE + 1.2], [L - 1.2, y, -1.2], [L - 1.2, 73, -1.2], [L - 1.2, 73, -WE + 1.2], BRICK, { cell: 34 });
        [[10, 56, -34, -13], [186, 221, -35, -13]].forEach(function (e, s) { k.group(function () { k.box(e[0], e[1], y, y + 3.6, e[2], e[2] + 0.3, PALE, { all: true }); k.box(e[0], e[1], y, y + 3.6, e[3] - 0.3, e[3], PALE, { all: true }); k.box(e[0], e[0] + 0.3, y, y + 3.6, e[2], e[3], PALE, { all: true }); k.box(e[1] - 0.3, e[1], y, y + 3.6, e[2], e[3], PALE, { all: true }); }); k.vent(e[0] + 30, -20, y, 1.1); k.vent(e[0] + 14, -26, y, 0.9); });
        k.box(92, 103, y, 80.4, -38, -25, BRICK); k.box(91.7, 103.3, 80.4, 81, -38.3, -24.7, COPE, { all: true }); k.box(249.6, 250.4, y, 72.2, -WE + 1.2, -1.2, PALE); k.vent(70, -12, y, 0.6); k.vent(160, -24, y, 0.7); k.group(function () { [[78, -16], [128, -30], [205, -8], [240, -20]].forEach(function (p) { k.rod([p[0], y, p[1]], [p[0], y + 1.6, p[1]], 0.22, PALE, { n: 6 }); }); });
        k.box(107, 148, 30, 72.4, -WE - 26, -WE, BRICK, { skip: "front bottom", all: true }); k.box(106.7, 148.3, 72.35, 73, -WE - 26.3, -WE, COPE, { skip: "front bottom", all: true });
      });
      // the landing and steps down to the drive, two low walls beside them
      k.group(function () {
        k.box(0.4, 9.4, 22, 27.8, 2.75, 6.6, CHEEK); each(11, function (n) { k.box(0.9, 6.1, 22, 27.8 - n * 0.536, 6.6 + n * 0.86, 6.6 + (n + 1) * 0.86, STEP, { skip: "left right bottom" }); }); [0.3, 6.1].forEach(function (s) { k.extrude([[6.6, 22], [16.6, 21.6], [16.6, 22.6], [6.6, 28.6]], "u", s, s + 0.7, CHEEK); });
        pipes(k, [[6.4, 28.5, 6.8], [6.4, 25.4, 11.8], [6.4, 22.5, 16.4]], [2.6, 1.4], 0.07); k.box(9.4, 31, 22, 27.2, 5.2, 6, CHEEK); k.box(9.2, 31.2, 27.2, 27.5, 5.1, 6.15, CUT); k.box(7.2, 33, 21, 25.3, 10.2, 11, CHEEK); k.box(7, 33.2, 25.3, 25.6, 10.1, 11.15, CUT); k.face([7.2, 25, 10.2], [33, 25, 10.2], [33, 25.6, 6], [7.2, 25.6, 6], MULCH);
      });
      [[11, 8.4], [14.6, 7.8], [18.4, 8.5], [22.2, 7.9], [26, 8.4], [29.8, 8]].forEach(function (p, n) { bush(k, p[0], 25.1, p[1], 1.5, 1.9 + (n % 2) * 0.4, 16, n % 3 ? LOW : LEAF); });
    });

    // ---------- the hill
    // Its slope on the left and in the middle, [feet back, height]; it runs into the bank at either end. Beside the stair it keeps to the steps.
    var NEAR = [[0, 0.1], [8, 1.7], [17, 5.2], [27, 9.4], [37, 13.5], [47, 17.5], [55, 20.2]], MID = [[0, 0.1], [10, 0.7], [20, 3], [28, 5.7], [36, 8.4], [46, 13.6], [55, 18.6]], STAIR = [[0, 0.1], [13, 0.12], [26.5, 5.6], [32, 5.6], [45, 12.4], [49, 12.4], [62, 19.4], [74, 20.6], [78.6, 23.3], [88, 23.78]], B = [0, 8, 17, 27, 37, 47, 55], P0 = 136.2, P1 = 143.8;
    var us = [-28, -22.4, -16.8, -11.2, -5.6, 0, 8, 16, 24, 30, 36, 42, 48, 60, 72, 84, 96, 107, 118, 128, P0, P1, 152, 163, 175, 188, 201, 214, 228, 242, 257, 272, 279.5, 287, 294.5, 302];
    function by(u, b, y) { var t = k.clamp(1 - (Math.abs(u - 140) - 4) / 12, 0, 1); t = t * t * (3 - 2 * t); return y + (table(STAIR, b) + (b < 14 ? 0.02 : 0.3) - y) * t; }
    function high(u, b) { var t = k.clamp((u - 30) / 70, 0, 1), y = by(u, b, table(NEAR, b) * (1 - t) + table(MID, b) * t); if (u < 0) y *= [1, 0.86, 0.6, 0.32, 0.1, 0][Math.min(5, Math.round(-u / 5.6))]; if (u > 272) y *= [1, 0.82, 0.5, 0.18, 0][Math.min(4, Math.round((u - 272) / 7.5))]; return Math.max(0.06, y); }
    // rows of the net: the slope, then the front and back edge of the drive, which narrows to a walk along the hall, then the foot of the wall
    function edge(u, r) { var w = foot(u), t = k.clamp((u - 24) / 24, 0, 1); t = t * t * (3 - 2 * t); return r === 8 ? [58 * (1 - t) + (w - 18) * t, 21 * (1 - t) + 23.7 * t] : [79 * (1 - t) + (w - 12) * t, 21.8 * (1 - t) + 24 * t]; }
    function net(u, j) { if (j < 7) return [B[j], high(u, B[j])]; if (j === 7) { if (u < 0) return [56.6, high(u, 55) + 0.3]; var e = edge(u, 8), b = (55 + e[0]) / 2; return [b, by(u, b, (high(Math.min(272, u), 55) + e[1]) / 2)]; } if (j < 10) return edge(u, j); return [foot(u) + 0.2, 25]; }
    ground(k, us, 11, net, function (u, j) { if (u < 0 && (j > 6 && (j !== 8 || u < -11.2)) || (j === 6 && u < -16.8)) return null; if (u > 272 && j > 7) return null; if (u > P0 && u < P1 && j < 8) return null; return j === 8 ? WALK : u > P1 && j > 0 && j < 8 ? WOOD : LAWN; }, 13);
    // the height of that net under any spot, b feet back
    function surf(u, b) { for (var a = 0; a < us.length - 2 && us[a + 1] < u; a++); var t = (u - us[a]) / (us[a + 1] - us[a]), L0 = net(us[a], 0), R0 = net(us[a + 1], 0), L1, R1, c, f0, f1, v; for (c = 1; c < 11; c++) { L1 = net(us[a], c); R1 = net(us[a + 1], c); f0 = L0[0] + (R0[0] - L0[0]) * t; f1 = L1[0] + (R1[0] - L1[0]) * t; if (b <= f1 || c === 10) { v = k.clamp((b - f0) / (f1 - f0), 0, 1); return t >= v ? L0[1] + t * (R0[1] - L0[1]) + v * (R1[1] - R0[1]) : L0[1] + v * (L1[1] - L0[1]) + t * (R1[1] - L1[1]); } L0 = L1; R0 = R1; } }

    // the west corner, where the hill comes down to Byington Road: a bed of dark mulch with shrubs clipped round, held by a low wall of pale blocks, and two more like it below, planted between; round the back of the hall they run out into the slope
    var W1 = [[8, 149, 33.6], [-3, 147, 33.8], [-6, 141, 34], [-3.4, 122, 33.2], [-1.5, 107, 31.6], [0, 96, 29.8], [0.5, 89.4, 28.4], [0.8, 86, 27.4]], A = [[8, 151, 32, 28], [-11, 150, 31.6, 27.2], [-16.2, 141, 31.2, 26.6], [-13.8, 122, 30.2, 25.7], [-12.2, 107, 29, 24.5], [-10, 96, 27.9, 23.5], [-6.6, 89.4, 27.3, 22.9], [-0.4, 85.6, 27, 22.2]];
    var B1 = [[8, 155, 24, 19.6], [-14, 154.4, 23, 18.6], [-20.4, 141, 22.2, 17.8], [-18.6, 122, 21.7, 17.2], [-17.2, 107, 21.4, 16.9], [-15.2, 94, 21.7, 17.2], [-12.6, 85.4, 22.2, 17.7], [-11.2, 79, 22.5, 17.6]], B2 = [[-11.2, 79, 22.5, 17.4], [-11.2, 68, 22.2, 14.6], [-11.2, 58.8, 21.9, 13.2], [-9.6, 56.9, 21.7, 13.2], [-5, 56.3, 21.3, 17], [1, 56, 20.7, 19.8]];
    var C1 = [[8, 159, 14, 9.6], [-17, 158.4, 12.8, 8.4], [-24.4, 141, 11.8, 7.4], [-23, 122, 12.1, 7.7], [-21.8, 107, 12.3, 7.8], [-20.4, 92, 12.4, 7.9], [-19, 81, 12.3, 7.7], [-18.2, 72, 12, 7.4]], C2 = [[-18.2, 72, 12, 7.2], [-17.2, 62, 11.4, 6.8], [-16.3, 55, 10.6, 6.2], [-12.4, 47.4, 9.7, 8.9]], TOE = [[8, 160], [-19, 160], [-28, 141], [-28, 122], [-28, 107], [-28, 92], [-28, 81], [-28, 72], [-28, 62], [-28, 55]];
    function top(l) { return l.map(function (p) { return [p[0], p[1], p[2] - 0.35]; }); } function toe(l) { return l.map(function (p) { return [p[0], p[1], p[3]]; }); }
    function bed(lo, hi, m) { for (var a = 0; a < lo.length - 1; a++) k.face([lo[a][0], lo[a][2], -lo[a][1]], [lo[a + 1][0], lo[a + 1][2], -lo[a + 1][1]], [hi[a + 1][0], hi[a + 1][2], -hi[a + 1][1]], [hi[a][0], hi[a][2], -hi[a][1]], m, { cell: 9 }); }
    k.fine(7.2, function () { [A, B1, B2, C1, C2].forEach(function (l) { blocks(k, l, l === B2 ? 1.8 : 1.1); }); });
    k.fine(8.3, function () { bed(top(A), W1, MULCH); bed(top(B1), toe(A), MULCH); bed(top(C1), toe(B1), MULCH); bed(top(C2), [[-11.2, 79, 17.6], [-11.2, 68, 15], [-11.2, 57.4, 13.4], [-8.6, 53, surf(-8.6, 53) + 0.03]], LAWN); k.face([-11.2, 22.1, -79], [1, 21.85, -79], [-0.4, 22.4, -85.6], [-0.4, 22.4, -85.6], MULCH); });
    // the bank at the foot of the lowest wall, hollow like the hill and one with it at its end
    (function () { var F = toe(C1).concat(toe(C2).slice(1, 3)); sheet(k, 10, 3, function (i, j) { var a = TOE[i], b = F[i], u; if (i === 9) { u = [-28, -22.4, -15.8][j]; return [u, 55, j < 2 ? high(u, 55) : 7.4]; } return j ? j > 1 ? [b[0] + 0.5, b[1], b[2]] : [(a[0] + b[0] + 0.5) / 2, (a[1] + b[1]) / 2, b[2] * 0.31] : [a[0], a[1], 0.06]; }, function () { return LAWN; }, 8.3); })();
    // on a bed between two lines of points: f of the way from the lower to the upper, t of the way along
    function on(lo, hi, t, f) { var n = lo.length - 1, a = Math.min(n - 1, Math.floor(t * n)), e = t * n - a; function at(l) { return [0, 1, 2].map(function (x) { return l[a][x] + (l[a + 1][x] - l[a][x]) * e; }); } var p = at(lo), q = at(hi); return [0, 1, 2].map(function (x) { return p[x] + (q[x] - p[x]) * f; }); }
    // [along, across, half its width, height] on the uppermost, as they stand in the photograph; loose ones in a close row at the foot of each wall below, tufts of grass before them
    [[0.26, 0.6, 1.5, 2.4], [0.305, 0.34, 1.9, 2.9], [0.37, 0.46, 1.6, 2.3], [0.435, 0.4, 1.8, 2.8], [0.49, 0.62, 2.5, 3.3], [0.56, 0.3, 2.4, 2.8], [0.6, 0.66, 2.8, 3.4], [0.66, 0.72, 1.9, 3], [0.7, 0.32, 2.8, 3.2], [0.735, 0.74, 2.1, 2.9], [0.8, 0.42, 3, 3.3], [0.865, 0.55, 2.4, 3]].forEach(function (b) { var p = on(top(A), W1, b[0], b[1]); yew(k, p[0], p[2] - 0.1, -p[1], b[2], b[3], 1); });
    each(13, function (n) { var p = on(top(B1), toe(A), 0.2 + n * 0.0605, 0.56 + (n * 5 % 3) * 0.08); low(k, p[0], p[2] - 0.1, -p[1], 1.7 + (n * 7 % 5) * 0.14, 2 + (n % 3) * 0.2, [1, 0, 1, 0, 0, 2, 2, 1, 2, 2, 0, 1, 2][n]); });
    each(13, function (n) { var p = on(top(C1), toe(B1), 0.2 + n * 0.0605, 0.58 - (n * 5 % 3) * 0.08); low(k, p[0], p[2] - 0.1, -p[1], 1.75 + (n * 5 % 4) * 0.17, 1.9 + (n % 2) * 0.3, [0, 2, 1, 0, 0, 1, 2, 2, 1, 0, 2, 1, 0][n]); });
    each(8, function (n) { [[top(B1), toe(A)], [top(C1), toe(B1)]].forEach(function (q, i) { var p = on(q[0], q[1], 0.235 + n * 0.094 + i * 0.03, 0.2 + (n % 2) * 0.09); plants(k, p[0], p[2] - 0.1, -p[1], 0.5, 1.4, 5, 1.25, LIMES); }); });

    // the stair that climbs straight up from the avenue to the porch: four flights between low concrete curbs, pipe rails in the middle and on the right
    var UP = [[13, 0.12, 26.5, 5.6, 10], [32, 5.6, 45, 12.4, 13], [49, 12.4, 62, 19.4, 13], [74, 20.6, 78.6, 23.3, 5]], FLAT = [[0, 0.1, 13, 0.12], [26.5, 5.6, 32, 5.6], [45, 12.4, 49, 12.4], [62, 19.4, 74, 20.6], [78.6, 23.3, 88, 23.78]];
    k.fine(6.6, function () { FLAT.forEach(function (f) { k.face([P0, f[1], -f[0]], [P1, f[1], -f[0]], [P1, f[3], -f[2]], [P0, f[3], -f[2]], WALK); }); });
    k.fine(11, function () { UP.forEach(function (f) { each(f[4], function (n) { var d = (f[2] - f[0]) / f[4], h = (f[3] - f[1]) / f[4], b = f[0] + d * n, y = f[1] + h * n; k.face([137, y, -b], [143, y, -b], [143, y + h - 0.12, -b], [137, y + h - 0.12, -b], RISER); k.face([137, y + h - 0.12, -b + 0.05], [143, y + h - 0.12, -b + 0.05], [143, y + h, -b - d], [137, y + h, -b - d], WALK); }); }); });
    k.fine(12.5, function () { for (i = 1; i < 8; i++) { var b0 = net(P0, i), b1 = net(P0, i + 1), c0 = net(P1, i), c1 = net(P1, i + 1); k.face([P0, b0[1] - 3, -b0[0]], [P0, b1[1] - 3, -b1[0]], [P0, b1[1], -b1[0]], [P0, b0[1], -b0[0]], CHEEK); k.face([P1, c1[1] - 3, -c1[0]], [P1, c0[1] - 3, -c0[0]], [P1, c0[1], -c0[0]], [P1, c1[1], -c1[0]], CHEEK); } });      // where the grass stands higher than the curb, on the landings
    k.group(function () {
      [P0, 143].forEach(function (u) { UP.concat(FLAT.slice(1, 4)).forEach(function (f) { var a = -f[0], b = -f[2]; k.face([u, f[1] + 0.55, a], [u + 0.8, f[1] + 0.55, a], [u + 0.8, f[3] + 0.55, b], [u, f[3] + 0.55, b], CHEEK); k.face([u, f[1] - 1.6, b * 0 + a], [u, f[1] + 0.55, a], [u, f[3] + 0.55, b], [u, f[3] - 1.6, b], CHEEK); k.face([u + 0.8, f[1] + 0.55, a], [u + 0.8, f[1] - 1.6, a], [u + 0.8, f[3] - 1.6, b], [u + 0.8, f[3] + 0.55, b], CHEEK); }); k.face([u, 0.1, -13], [u + 0.8, 0.1, -13], [u + 0.8, 0.67, -13], [u, 0.67, -13], CHEEK); });
      [140.3, 142.7].forEach(function (u) { UP.forEach(function (f) { var m = (f[0] + f[2]) / 2, y = (f[1] + f[3]) / 2; [2.9, 1.6].forEach(function (h) { k.tube([[u, f[1] + h, -f[0] + 0.8], [u, f[1] + h, -f[0]], [u, f[3] + h, -f[2]], [u, f[3] + h, -f[2] - 0.8]], 0.075, IRON, { n: 3, caps: false }); }); [[f[0], f[1]], [m, y], [f[2], f[3]]].forEach(function (p) { k.rod([u, p[1], -p[0]], [u, p[1] + 2.9, -p[0]], 0.08, IRON, { n: 3 }); }); }); });
    });

    // the planted patch on the slope beside it: dark mulch, browned plants, a green mass of shrubs at its upper end
    var LOWER = [[83, 42], [92, 37.6], [105, 35.6], [120, 34.6], [P0, 33.8]], UPPER = [[83, 42.6], [90, 49], [102, 54], [118, 57], [P0, 58]];
    function patch(u, f) { var a = table(LOWER, u), b = table(UPPER, u); return a + (b - a) * f; }
    ground(k, [83, 86, 90, 96, 103, 111, 119, 127, P0], 5, function (u, j) { var c = patch(u, [0, 0.12, 0.5, 0.88, 1][j]); return [c, surf(u, c) + (j === 0 || j === 4 ? 0.1 : 0.22)]; }, function (u, j) { return u < 88 || j === 0 || j === 3 ? STRAW : ROUGH; }, 8.1);
    each(30, function (n) { var u = 87 + n * 1.6, c = patch(u, 0.12 + 0.74 * ((n * 0.618) % 1)), r = 1.2 + 0.8 * k.rnd(); bush(k, u, surf(u, c) - 0.25, -c, r, 1 + 0.7 * k.rnd(), 10, n % 9 === 4 ? LOW : BROWN); });
    [[110, 0.8, 2.6, 3], [115, 0.7, 3, 3.6], [120, 0.86, 3, 4], [125.6, 0.72, 3.2, 3.8], [130.6, 0.5, 2.6, 3.2], [131.4, 0.86, 2.6, 3.4]].forEach(function (p, n) { var c = patch(p[0], p[1]); bush(k, p[0], surf(p[0], c) - 0.3, -c, p[2], p[3], 26, n % 2 ? LEAF : LOW); });

    // the small tree with hanging boughs in front of the stair: two trunks, and a full crown of leafy mounds, one over the other, each with twigs let down from its edge
    (function () {
      var u = 126.4, b = 16.5, y = surf(u, b), bark = M.boards("#352c25", { up: true, h: 0.4, wear: 1 }); function P(x, h, z) { return [u + x, y + h, -b + z]; }
      // [x, z, top, radius, foot, sprays, strands]
      var MOUNDS = [[9.6, 1.6, 17, 4.7, 7.6, 24, 17], [5, 2.4, 15.6, 4, 9.4, 18, 10], [7.4, -2.4, 16, 4.2, 9, 14, 8], [12.6, -2.6, 28.6, 4.9, 18.4, 22, 14], [7.6, -1.4, 30.8, 5, 21, 24, 11], [9.4, -6, 27.4, 4.4, 19, 13, 7], [-2.2, -0.6, 30, 5, 20.4, 26, 11], [-7.6, -0.4, 26.8, 4.5, 15.6, 24, 15], [-1.4, 2.4, 23.4, 4.6, 15.4, 22, 13], [-12.2, 0.6, 21.6, 3.2, 14.6, 14, 10], [-15.4, 1.2, 19, 2.5, 11.8, 8, 9], [-2, 3.4, 17.6, 3.7, 11.6, 15, 10], [3, -2, 22.8, 4.6, 16, 16, 7]], fork = [[-4, 12.6, 0.2], [3.9, 11.4, 0.2]];
      k.group(function () {
        k.tube([P(0, -0.4, 0), P(-1, 3.4, 0.2), P(-3, 7.4, 0.3), P(-4, 12.6, 0.2), P(-4.4, 21, -0.4)], function (t) { return 0.6 - 0.42 * t; }, bark, { n: 6, caps: false }); k.tube([P(0.5, -0.4, 0), P(1.3, 3.6, -0.2), P(2, 7, -0.2), P(3.9, 11.4, 0.2), P(6.6, 21, -1.4)], function (t) { return 0.55 - 0.38 * t; }, bark, { n: 6, caps: false });
        MOUNDS.forEach(function (e) { var f = fork[e[0] < 1 ? 0 : 1], t = e[2] - 1.6; k.tube([P(f[0], f[1], f[2]), P(f[0] + (e[0] - f[0]) * 0.45, f[1] + (t - f[1]) * 0.7, f[2] + (e[1] - f[2]) * 0.45), P(e[0], t, e[1])], function (q) { return 0.21 - 0.15 * q; }, bark, { n: 3, caps: false }); });
      });
      MOUNDS.forEach(function (e, n) {
        var c = P(e[0], e[4], e[1]), h = e[2] - e[4], r = e[3];
        shrub(k, c[0], c[1], c[2], r, h, [[0.8, 0], [0.98, 0.2], [1, 0.42], [0.84, 0.7], [0.52, 0.9], [0.1, 1]], 6, null, 0, { coat: e[5], size: 0.62 + r * 0.17, leaves: HANGS });
        apart(k, function () { sparse(k, 11, function () { each(e[6], function (i) {
          var g = i * 2.39996 + n + k.rnd() * 0.5, x = Math.sin(g), z = Math.cos(g), q = r * k.between(0.66, 1.02), t = c[1] + h * k.between(0.18, 0.62), l = k.between(2.4, 4.6);
          bough(k, [c[0] + x * q, t, c[2] + z * q], [c[0] + x * (q + 0.5), t - l, c[2] + z * (q + 0.5)], k.between(1.2, 2), [x * 0.8 + k.between(-0.2, 0.2), 0.42, z * 0.8 + k.between(-0.2, 0.2)], k.pick(HANG));
        }); }); });
      });
    })();

    // the lamps along the upper walk behind the trees, the brick terrace by the far half of the hall
    [[146.6, 84], [190, 90], [238, 94]].forEach(function (p) { post(k, p[0], surf(p[0], p[1]), -p[1], 12, 0.9); });
    hall(function () { k.fine(6.9, function () { k.face([181, 24.12, 12], [196, 24.12, 12], [196, 25.1, 1], [181, 25.1, 1], PAVER); }); [183.5, 193.5].forEach(function (s) { k.at({ at: [0, 24.9, 0] }, function () { k.bench(s, 3.2, 0, { w: 5, wood: "#4a3a2c" }); }); }); });

    // the big trees: an old one high above the roof in front of the seventh window, and the wood that hides the far half of the hall from the avenue
    [[97, 66, "elm", 78], [153, 26, "maple", 50], [161, 56, "oak", 66], [174, 34, "elm", 58], [184, 14, "maple", 48], [195, 52, "maple", 58], [207, 26, "oak", 58], [223, 58, "elm", 66], [232, 30, "maple", 52], [246, 54, "oak", 60], [255, 22, "maple", 50], [268, 44, "oak", 56], [286, 66, "maple", 50]].forEach(function (t) { k.spot("tree", t[0], -t[1], { y: surf(Math.min(t[0], 290), Math.min(t[1], 88)) - 0.3, kind: t[2], h: t[3] }); });
    // what grows wild under them: tangled bushes of different size and color, some of them no more than a spray of shoots, and a few saplings
    each(15, function (n) { var u = 150.5 + n * 9.1 + k.between(-2, 2), b = 8 + ((n * 23) % 56), r = k.between(2.7, 4.3) * (n % 4 === 2 ? 0.7 : 1), h = r * k.between(0.95, 1.35), y = surf(u, b) - 0.35; if (n % 4 === 2) plants(k, u, y, -b, r, h * 1.3, 26, 1.1 + r * 0.6, WILD); else shrub(k, u, y, -b, r, h, [[0.72, 0], [1, 0.3], [0.8, 0.64], [0.4, 0.9], [0.08, 1]], 7, WILDB, 0.24, { heart: 0.74, coat: 17, size: 0.5 + r * 0.17, leaves: WILDS, shoots: 15, long: 0.9 + r * 0.45, twigs: WILD, up: 0.6 }); });
    [[158, 45, 13], [189, 62, 16], [214, 41, 12], [240, 18, 14], [262, 58, 15]].forEach(function (p) { var y = surf(p[0], p[1]) - 0.3; k.rod([p[0], y, -p[1]], [p[0] + 0.5, y + p[2], -p[1] + 0.3], 0.13, BROWN_BARK, { n: 4, r2: 0.03 }); plants(k, p[0] + 0.35, y + p[2] * 0.42, -p[1] + 0.2, p[2] * 0.19, p[2] * 0.6, 20, p[2] * 0.13, WILD); });
    [[58, 82, 90, "walk"], [140, 84, 180, "walk"], [12, 68, 70, "stand"]].forEach(function (p) { k.spot("person", p[0], -p[1], { y: surf(p[0], p[1]) + 0.05, turn: p[2], pose: p[3] }); });
  });

  // ---------- more, for the court
  var PANE = M.paint("#a99a83", { rough: 0.9, grime: 0.45 }), LEDGE = M.stone("#8a7f6b", { h: 0.46, long: 3.4, relief: 0.32 }), THIN = M.stone("#8d816b", { h: 0.27, long: 6.2, relief: 0.36 }), RED = M.brick("#98492f", { mortar: 0.42, vary: 0.5 }), STAIR = M.paint("#64836f", { rough: 0.6, grime: 0.5 }), RAILING = M.paint("#8fa697", { rough: 0.6, grime: 0.35 }), STEEL = M.paint("#566070", { rough: 0.5, grime: 0.5 }), CANOPY = M.paint("#476c6b", { rough: 0.5, grime: 0.4 }), LOT = M.pave("#67645d", { size: 11 }), LINE = M.paint("#c4c2b8", { rough: 0.9, grime: 0.5 }), DECK = M.paint("#6f7072", { rough: 0.95, grime: 0.7 }), HYDRANT = M.paint("#c79a1e", { rough: 0.5, grime: 0.4 }), MAROON = M.paint("#5d2019", { rough: 0.5 }), GRATE = M.paint("#465261", { rough: 0.6, grime: 0.5 }), PLATE = M.paint("#cbc2ae", { rough: 0.9, grime: 0.5 }), BENCH = M.boards("#4a372c", { h: 0.34, wear: 0.5 }), SPOKE = M.paint("#0f1011", { rough: 0.6 });
  var MIDS = ["#4e6128", "#5f6f2f", "#45572a"].map(function (c) { return M.leaf(c); }), LIME = ["#75832f", "#879040", "#667429"].map(function (c) { return M.leaf(c); }), BARK = M.boards("#3a3028", { up: true, h: 0.4, wear: 1 });
  var HOME = ["#ffc982", "#ffe2b4", "#e9a860"].map(function (c) { return glow(c, 0.55); });
  var FRAMES = ["#5d1f1c", "#1f3a52", "#23262a", "#8f8d86", "#2f4a34", "#7a5a22"].map(function (c) { return M.paint(c, { rough: 0.35 }); });
  // Ground over any net of points: at(i, j) gives [u, back, height]; mat(i, j): what covers the square beyond that point (null: nothing).
  function sheet(k, ni, nj, at, mat, cell) {
    var P = [], i, j; for (i = 0; i < ni; i++) { P.push([]); for (j = 0; j < nj; j++) P[i].push(at(i, j)); }
    function n(i, j) { var a = P[Math.max(0, i - 1)][j], b = P[Math.min(ni - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(nj - 1, j + 1)], x = [b[0] - a[0], b[2] - a[2], a[1] - b[1]], z = [d[0] - c[0], d[2] - c[2], c[1] - d[1]], q = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]]; return q[1] < 0 ? [-q[0], -q[1], -q[2]] : q; }
    function v(i, j, m) { var p = P[i][j]; return k.vert([p[0], p[2], -p[1]], n(i, j), m, [p[0], -p[1] * 1.06]); }
    k.fine(cell || 14, function () { for (i = 0; i < ni - 1; i++) for (j = 0; j < nj - 1; j++) { var m = mat(i, j); if (!m) continue; var a = v(i, j, m), b = v(i + 1, j, m), c = v(i + 1, j + 1, m), d = v(i, j + 1, m); k.tri(a, b, c); k.tri(a, c, d); } });
  }
  // A piece of paving (any outline without hollows, [[u, back], ...]) laid on ground whose height is high(u, back): cut where the ground bends (rows) and every span feet across, so that it lies on it without sinking in
  function lay(k, high, rows, poly, m, lift, cell, span) {
    var a = 0, w = span || 22, lo = 1e9, hi = -1e9, c = []; poly.forEach(function (p, i) { var q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); }); if (a < 0) poly = poly.slice().reverse(); for (a = Math.ceil(lo / w + 0.2) * w; a < hi - w * 0.2; a += w) c.push(a);
    function cut(l, x, at, s) { var r = []; l.forEach(function (p, i) { var q = l[(i + 1) % l.length], e = (p[x] - at) * s, f = (q[x] - at) * s; if (e >= 0) r.push(p); if ((e > 1e-6 && f < -1e-6) || (e < -1e-6 && f > 1e-6)) { var t = e / (e - f); r.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return r; }
    function each2(l, x, at, fn) { [-999].concat(at, 999).forEach(function (b, j, R) { if (!j) return; var g = l.length < 3 ? l : cut(cut(l, x, R[j - 1], 1), x, b, -1); if (g.length > 2) fn(g); }); }
    k.fine(cell || 9, function () { each2(poly, 1, rows, function (l) { each2(l, 0, c, function (g) { var v = g.map(function (p) { return k.vert([p[0], high(p[0], p[1]) + lift, -p[1]], [0, 1, 0], m, [p[0], -p[1]]); }); for (var n = 1; n < v.length - 1; n++) k.tri(v[0], v[n], v[n + 1]); }); }); });
  }
  // A walk along a line of points [u, back, width]
  function way(k, high, rows, pts, m, lift, cell) {
    var e = pts.map(function (p, i) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), w = p[2] / 2; return [[p[0] - y / l * w, p[1] + x / l * w], [p[0] + y / l * w, p[1] - x / l * w]]; });
    for (var i = 0; i < e.length - 1; i++) lay(k, high, rows, [e[i][0], e[i][1], e[i + 1][1], e[i + 1][0]], m, lift, cell);
  }
  function oval(u, b, ru, rb, n, turn) { var l = [], c = Math.cos(turn || 0), s = Math.sin(turn || 0); each(n, function (i) { var g = i / n * 6.2832, x = Math.cos(g) * ru, y = Math.sin(g) * rb; l.push([u + x * c - y * s, b + x * s + y * c]); }); return l; }
  // A wall of flat brown stones laid dry, stepping up as it goes: a point more than there are tops; the side that shows as in blocks()
  // slab: how thick the big flat stones are that lie on top and reach out a little over the thin courses
  function stack(k, pts, tops, foot, t, slab, open) {
    var m = slab ? THIN : LEDGE, w = slab ? 0.13 : 0;
    tops.forEach(function (y, i) {
      var S = !slab ? 0 : i ? slab : 0.9;
      var a = pts[i], b = pts[i + 1], x = b[0] - a[0], z = a[1] - b[1], l = Math.hypot(x, z), p = -z / l, q = x / l, e = [x / l * w, z / l * w], A = [a[0] + p * w - e[0], -a[1] + q * w - e[1]], B = [b[0] + p * w, -b[1] + q * w], g = t + w; p *= -1; q *= -1;
      function at(c, d, h) { return [c[0] + p * d, h, c[1] + q * d]; } var a0 = [a[0], -a[1]], b0 = [b[0], -b[1]];
      k.face(at(a0, 0, foot), at(b0, 0, foot), at(b0, 0, y - S), at(a0, 0, y - S), m, { cell: 7 }); if (i || !open) k.face(at(a0, t, foot), at(a0, 0, foot), at(a0, 0, y - S), at(a0, t, y - S), m, { cell: 7 }); k.face(at(A, 0, y), at(B, 0, y), at(B, g, y), at(A, g, y), CROWN, { cell: 7 });
      if (S) k.group(function () { k.face(at(A, 0, y - S), at(B, 0, y - S), at(B, 0, y), at(A, 0, y), CROWN); k.face(at(A, g, y - S), at(A, 0, y - S), at(A, 0, y), at(A, g, y), CROWN); });
    });
  }
  // Foliage. A shrub is a lumpy rounded body, dark at its foot and lighter toward the top, with sprays of leaves lying on it and leafy twigs growing out of it. R: [part of r, part of h] from the foot up; cols: what each of those rings is colored.
  // Its light is taken at a dozen spots: neighboring corners face the same way in pairs, so that the spot they share lies on the skin and not inside, where it is dark.
  var GREENS = ["#202c15", "#384a23", "#4c602b", "#5f7130", "#728035", "#828a3b", "#8c8d3f"].map(function (c) { return M.grass(c); }), YEWS = ["#172010", "#28381c", "#354825", "#43572b", "#4d612e"].map(function (c) { return M.grass(c); }), EARTH = M.grass("#3b2a1e", { leaves: 0.05 }), CROWN = M.paint("#8d7f68", { rough: 0.95, grime: 0.9 }), LIMEB = ["#3a4a20", "#5c6d2c", "#7a8836", "#87933e"].map(function (c) { return M.grass(c); }), LIMEC = [twigs(["#5d6d2c", "#687831"], "dense"), twigs(["#7c8a37", "#87933c"], "dense")];
  function twigs(l, kind) { return l.map(function (c) { return M.leaf(c, { kind: kind || "small", sway: 0.45, vary: 0.5 }); }); }
  var TIPS = [twigs(["#435a2a", "#4f682e"]), twigs(["#5e7831", "#6b8437"]), twigs(["#728a3c", "#7d9140", "#688036"]), twigs(["#859343", "#7b8f3e", "#8d8240"])], COAT = [twigs(["#3a5024", "#466029"], "dense"), twigs(["#52702e", "#5f7c33"], "dense"), twigs(["#6e8a38", "#7b943d"], "dense"), twigs(["#879a42", "#939a48"], "dense")], DARKS = [twigs(["#2b3a1d", "#334522"]), twigs(["#3a4d26", "#46592b"]), twigs(["#52662f", "#4a5e2c"])], NEEDLES = [twigs(["#26351a", "#2e3f20"], "dense"), twigs(["#354827", "#3f532a"], "dense"), twigs(["#4a5d2f", "#54682f"], "dense")], GRAYS = [twigs(["#374730", "#435438"], "dense"), twigs(["#52644a", "#5f7052"], "dense")], SPRAYS = [twigs(["#4c5f43", "#5a6c4c"]), twigs(["#6f8059", "#7c8b62"])], LIMES = [twigs(["#5f6e2b", "#6d7a31"]), twigs(["#7d8a35", "#8a943c"])];
  function from(l, f, a) { var m = l[k0(Math.floor((f + (a - 0.5) * 0.4) * l.length), l.length)]; return m[Math.floor(a * 97) % m.length]; } function k0(i, n) { return Math.max(0, Math.min(n - 1, i)); }
  function dry(k) { return [k.rnd() - 0.5, k.rnd() - 0.5, k.rnd() - 0.5]; }
  function across(k, a, b) { return k.unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]); }
  // more: {coat: how many sprays lie on it, size, leaves, shoots: how many twigs grow out, long, twigs, up: how steeply, low: from where, at: how far in they begin}
  function shrub(k, u, y, o, r, h, R, N, cols, lump, more) {
    var t0 = k.rnd() * 6, H = R.map(function (q) { return [q[1], q[0]]; }), top = R[R.length - 2][1] + 0.03;
    function normal(t, f) { if (f > top) return [0, 1, 0]; var p = Math.floor(((((t - t0) / 6.2832 * N + 0.5) % N) + N) % N / 2), a = t0 + (2 * p + 0.5) / N * 6.2832; return [Math.sin(a), f < 0.2 ? -0.12 : f < 0.62 ? 0.14 : 0.8, Math.cos(a)]; }
    function any(low) { var f, i = 0; do f = low + (1 - low) * k.rnd(); while (k.rnd() > table(H, f) + 0.25 && i++ < 5); return [k.rnd() * 6.2832, f]; }
    apart(k, function () { sparse(k, r * 3, function () {
      if (cols) { var P = R.map(function (q, j) { var l = []; for (var i = 0; i <= N; i++) { var t = t0 + i / N * 6.2832, n = i % N, e = r * q[0] * (more.heart || 1) * (1 + lump * Math.sin(n * 2.1 + j * 1.7 + t0) + lump * 0.6 * Math.sin(n * 3.7 - j * 2.3)); l.push(k.vert([u + Math.sin(t) * e, y + h * (q[1] > 0.5 ? 0.5 + (q[1] - 0.5) * (more.heart || 1) : q[1]), o + Math.cos(t) * e], normal(t, q[1]), cols[Math.min(j, cols.length - 1)], [t * r, h * q[1]])); } return l; }); for (var j = 0; j < R.length - 1; j++) for (var i = 0; i < N; i++) { k.tri(P[j][i], P[j][i + 1], P[j + 1][i + 1]); if (R[j + 1][0] > 0.02) k.tri(P[j][i], P[j + 1][i + 1], P[j + 1][i]); } }
      each(more.coat || 0, function (i) { var t = t0 + i * 2.39996 + 0.3 * k.rnd(), f = 0.06 + 0.92 * Math.pow((i + 0.5) / more.coat, 0.92), g = table(H, f) * r * 0.97, e = dry(k), d = [Math.sin(t) * 0.9, (f - 0.45) * 1.6, Math.cos(t) * 0.9], n = k.unit([d[0] + e[0] * 0.95, d[1] + e[1] * 0.95 + 0.12, d[2] + e[2] * 0.95]), x = across(k, n, dry(k)), v = across(k, n, x), z = more.size * (0.75 + 0.5 * k.rnd()), N0 = normal(t, f), m = from(more.leaves, f, k.rnd()), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return k.vert([u + Math.sin(t) * g + (x[0] * c[0] + v[0] * c[1]) * z, y + h * f + (x[1] * c[0] + v[1] * c[1]) * z, o + Math.cos(t) * g + (x[2] * c[0] + v[2] * c[1]) * z], N0, m, [c[0] / 2 + 0.5, c[1] / 2 + 0.5]); }); k.tri(q[0], q[1], q[2]); k.tri(q[0], q[2], q[3]); });
      each(more.shoots || 0, function () {
        var s = any(more.low || 0.05), t = s[0], f = s[1], g = table(H, f) * r * (more.at || 0.86), e = dry(k), q = k.unit([Math.sin(t) * 0.9 + e[0], (f - 0.45) * 1.6 + e[1] + (more.up === undefined ? 0.45 : more.up), Math.cos(t) * 0.9 + e[2]]), x = across(k, q, dry(k)), L = more.long * (0.7 + 0.6 * k.rnd()), w = k.rnd() * 6.2832, cs = Math.cos(w), sn = Math.sin(w), N0 = normal(t, f), m = from(more.twigs, f, k.rnd());
        var P = [[-0.1, 0], [0.1, 0], [0.24, 0.44], [-0.24, 0.44]].map(function (c) { var a = c[0] / 0.44 * L, v = c[1] / 0.44 * L; return k.vert([u + Math.sin(t) * g + x[0] * a + q[0] * v, y + h * f + x[1] * a + q[1] * v, o + Math.cos(t) * g + x[2] * a + q[2] * v], N0, m, [0.5 + c[0] * cs - c[1] * sn, 0.5 + c[0] * sn + c[1] * cs]); }); k.tri(P[0], P[1], P[2]); k.tri(P[0], P[2], P[3]);
      });
    }); });
  }
  // One of the five tall shrubs, wider above than at its foot, thick with yellow-green shoots
  function egg(k, u, y, o, r, h) { shrub(k, u, y, o, r, h, [[0.36, 0], [0.7, 0.1], [0.93, 0.28], [1, 0.52], [0.86, 0.74], [0.52, 0.91], [0.1, 1]], 8, GREENS, 0.07, { heart: 0.84, coat: 68, size: 1.24, leaves: COAT, shoots: 42, long: 1.7, twigs: TIPS, up: 0.6 }); }
  // A low evergreen, clipped more or less round. long: drawn out sideways to so many times its depth, and flat on top
  function yew(k, u, y, o, r, h, small, cols, long, turn) {
    k.at({ at: [u, y, o], turn: turn || 0, scale: [long || 1, 1, 1] }, function () { shrub(k, 0, 0, 0, r, h, small ? [[0.92, -0.05], [1, 0.4], [0.66, 0.82], [0.08, 1]] : long ? [[0.9, -0.05], [1, 0.26], [0.98, 0.6], [0.78, 0.88], [0.12, 1]] : [[0.86, -0.05], [1, 0.3], [0.9, 0.62], [0.56, 0.88], [0.08, 1]], small ? 6 : 8, cols || YEWS, 0.08, { heart: 0.88, coat: small ? 11 : 30, size: 0.42 + r * 0.2, leaves: cols ? COAT : NEEDLES, shoots: small ? 4 : 9, long: 0.45 + r * 0.24, twigs: cols ? TIPS : DARKS }); });
  }
  // A long mass of yew clipped to one smooth low mound: w half its width, q half its depth
  function hedge(k, u, y, o, w, q, h, turn) {
    k.at({ at: [u, y, o], turn: turn || 0, scale: [w / q, 1, 1] }, function () { shrub(k, 0, 0, 0, q, h, [[0.93, -0.05], [1, 0.22], [0.97, 0.52], [0.84, 0.78], [0.55, 0.95], [0.06, 1]], 14, YEWS, 0.035, { heart: 0.93, coat: 150, size: 0.78, leaves: NEEDLES, shoots: 12, long: 0.8, twigs: DARKS }); });
  }
  // A spreading juniper: low, loose and gray-green
  function juniper(k, u, y, o, r, h) { shrub(k, u, y, o, r, h, [[0.85, -0.08], [1, 0.3], [0.7, 0.75], [0.12, 1]], 6, YEWS, 0.14, { heart: 0.76, coat: 12, size: 0.36 + r * 0.22, leaves: GRAYS, shoots: 15, long: 0.7 + r * 0.32, twigs: SPRAYS, up: 0.3 }); }
  // One of a row of pale green clumps
  function tuft(k, u, y, o, r, h) { shrub(k, u, y, o, r, h, [[0.8, -0.06], [1, 0.42], [0.66, 0.82], [0.1, 1]], 6, LIMEB, 0.1, { heart: 0.86, coat: 9, size: r * 0.42, leaves: LIMEC, shoots: 6, long: 1.1, twigs: LIMES }); }
  // the wild growth on the wooded slope: rust, olive and faded yellow over a dark heart
  var WILDB = ["#1c1a10", "#2a2818", "#36321d", "#403a21"].map(function (c) { return M.grass(c); }), WILDS = [[ "#3a3a1f", "#46381f" ], ["#4c4825", "#5a4425", "#404521"], ["#5f5829", "#6a5128"]].map(function (l) { return twigs(l, "dense"); }), WILD = [twigs(["#4f4a27", "#5c4727"]), twigs(["#66592c", "#6d4c2a", "#565628"])], BROWN_BARK = M.boards("#3a3028", { up: true, h: 0.3, wear: 0.8 });
  var CROWNS = [["#29361d", "#323d22"], ["#3a4727", "#434a26"], ["#565a2d", "#4b5429", "#6a6431"]].map(function (l) { return l.map(function (c) { return M.leaf(c, { sway: 0.7, vary: 0.45, kind: "small" }); }); });
  // A low loose shrub of a bed. c: 0 green, 1 rust, 2 lime
  var RUSTB = ["#2e2318", "#46331f", "#59442b", "#645031"].map(function (c) { return M.grass(c); }), KINDS = [[YEWS, COAT.slice(0, 2), TIPS.slice(0, 2)], [RUSTB, [twigs(["#54462a", "#5e4830"], "dense"), twigs(["#6d5230", "#6a5c34"], "dense")], [twigs(["#5b4a2d", "#66452f"]), twigs(["#785a38", "#706338"])]], [LIMEB, LIMEC, LIMES]];
  function low(k, u, y, o, r, h, c) { shrub(k, u, y, o, r, h, [[0.8, -0.06], [1, 0.42], [0.66, 0.82], [0.1, 1]], 6, KINDS[c][0], 0.12, { heart: 0.84, coat: 11, size: r * 0.44, leaves: KINDS[c][1], shoots: 9, long: 0.5 + r * 0.42, twigs: KINDS[c][2], up: 0.5 }); }
  // Loose low plants: nothing but leafy twigs
  function plants(k, u, y, o, r, h, n, l, m) { shrub(k, u, y, o, r, h, [[0.7, 0], [1, 0.4], [0.7, 0.8], [0.1, 1]], 6, null, 0, { shoots: n, long: l, twigs: m, at: 0.45, up: 0.55 }); }
  // A young tree: a thin trunk with a pale guard round its foot, and an upright crown of twigs
  function young(k, u, y, o, h, r) { k.rod([u, y - 0.2, o], [u + 0.15, y + h * 0.85, o], 0.17, BARK, { n: 5, r2: 0.05 }); k.rod([u, y - 0.2, o], [u + 0.02, y + 1.9, o], 0.22, PLATE, { n: 5 }); shrub(k, u + 0.1, y + h * 0.3, o, r, h * 0.7, [[0.5, 0], [1, 0.3], [0.85, 0.6], [0.4, 0.88], [0.1, 1]], 4, null, 0, { shoots: 44, long: r * 0.84, twigs: [TIPS[1], TIPS[2], TIPS[3]], at: 0.45, up: 0.7 }); }
  // A bicycle, and a hoop to lock it to
  function bike(k, u, y, o, turn, m) {
    k.at({ at: [u, y, o], turn: turn }, function () {
      [-1.72, 1.72].forEach(function (c) { var a = [], b = [], i; for (i = 0; i <= 8; i++) { var g = i / 8 * 6.2832; a.push(k.vert([c + Math.cos(g) * 0.93, 1.12 + Math.sin(g) * 0.93, 0], [0, 0, 1], SPOKE)); b.push(k.vert([c + Math.cos(g) * 1.12, 1.12 + Math.sin(g) * 1.12, 0], [0, 0, 1], SPOKE)); } for (i = 0; i < 8; i++) { k.tri(a[i], b[i], b[i + 1]); k.tri(a[i], b[i + 1], a[i + 1]); } });
      function bar(a, b, r, q) { var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), p = -y / l * r, s = x / l * r; k.face([a[0] - p, a[1] - s, 0.03], [b[0] - p, b[1] - s, 0.03], [b[0] + p, b[1] + s, 0.03], [a[0] + p, a[1] + s, 0.03], q || m); }
      bar([-1.72, 1.12], [-0.15, 1.0], 0.05); bar([-0.15, 1.0], [1.05, 2.45], 0.06); bar([-0.62, 2.5], [1.08, 2.6], 0.06); bar([-0.15, 1.0], [-0.7, 2.95], 0.055); bar([-1.72, 1.12], [-0.55, 2.4], 0.045); bar([1.72, 1.12], [1.0, 3.05], 0.055); bar([-1.05, 3.0], [-0.4, 3.0], 0.09, SPOKE); k.box(0.86, 1.06, 3.02, 3.14, -0.8, 0.8, SPOKE, { skip: "left right" });
    });
  }
  function hoop(k, u, y, o, turn) { k.at({ at: [u, y, o], turn: turn }, function () { k.tube([[-1.1, 0, 0], [-1.1, 2.5, 0], [-0.75, 2.95, 0], [0.75, 2.95, 0], [1.1, 2.5, 0], [1.1, 0, 0]], 0.1, IRON, { n: 4, caps: false }); }); }
  // A long bench of dark slats on black iron
  function seat(k, u, y, o, turn, w) { var L = w / 2; k.at({ at: [u, y, o], turn: turn }, function () { k.fine(6.1, function () { k.box(-L, L, 1.36, 1.5, -0.75, 0.75, BENCH, { all: true }); k.at({ at: [0, 1.6, -0.82], lean: -9 }, function () { k.box(-L, L, 0, 1.6, -0.12, 0, BENCH, { all: true }); }); }); k.group(function () { [-L + 0.5, L - 0.5].forEach(function (x) { k.box(x - 0.07, x + 0.07, 0, 3.1, -1.12, -0.94, IRON, { all: true, skip: "bottom" }); k.box(x - 0.07, x + 0.07, 0, 2.1, 0.62, 0.78, IRON, { all: true, skip: "bottom" }); k.box(x - 0.07, x + 0.07, 2.02, 2.16, -1, 0.78, IRON, { all: true }); }); }); }); }

  // Hillcrest from Byington Road: the court everyone comes in by. The hall's main body closes it 145 ft back, a blank-ended arm with an iron stair reaches out on the left and the end of the south wing on the right; the way in is a low stone arch
  // in the left inner corner. Corners below are [u, o] on the ground, fitted to the street photograph. The main body runs on to the left behind the lawn there, as it does in life.
  T.model("hillcrest-court", { w: 225, h: 59, d: 200, cell: 9.6 }, function (k) {
    // sizes of light grid that never meet on one wall are made the same: there are only 64 (see span)
    var fine = k.fine, SAME = { 3.5: 3.7, 3.6: 3.7, 3.8: 3.7, 4.1: 4.3, 4.4: 4.3, 4.45: 4.6, 4.8: 4.6, 4.9: 4.6, 5.1: 5.4, 5.2: 5.4, 5.3: 5.4, 5.7: 5.4, 5.8: 5.6, 6.2: 6.1, 6.4: 6.1, 6.7: 7.1, 6.9: 7.1, 7.4: 7.1, 7.6: 7.9, 7.7: 7.9, 8.2: 7.9, 8.3: 7.9, 8.4: 8.7, 8.6: 8.7, 8.8: 8.7, 9.9: 9.3, 11.4: 11.8, 12.2: 11.8, 12.3: 11.8, 12.4: 11.8, 12.6: 11.8, 12.8: 13, 13.9: 13.4, 13.95: 13.4, 14.05: 13.4, 14.3: 13.4, 14.1: 14.6, 14.45: 14.6, 14.2: 14.8, 14.25: 14.8, 15: 14.8, 16.4: 16, 16.7: 16, 26.4: 26 };
    k.fine = function (c, fn) { c = Math.round(c * 100) / 100; fine(SAME[c] || c, fn); }; turns = 0; lanes = 5;
    k.plot = [-14, 226, 0, 34];
    var A = [0, -60.2], B = [42.1, -63], C = [39.5, -138.5], D = [47.2, -146.6], E = [98.1, -149.5], F = [186, -153.9], G = [193.5, -146], H = [184.9, -37.5], P = [225, -34.42], Q = [238, -199], N = [-2.1, -136.2], K = [-10.4, -145.9], J = [-50.3, -143.7], i;
    [[-62, 80, 6, 3.2], [-86, 64, -104, 2.4], [38, 84, 12, 3.3], [122, 84, 12, 3.3], [208, 82, 8, 3]].forEach(function (p) { k.light(p[0], p[1], p[2], "#ffe6c8", p[3], { r: 2 }); });      // what the lamps of the road and the field throw on it

    // ---------- the hall
    function wall(a, b, y0, y1, list, on, cell, holes) { slant(k, a, b, function (L) { k.fine(cell || 9.6, function () { walled(k, { u: [0, L], y: [y0, y1], m: BRICK, windows: list ? list(L) : [], holes: holes }, on); }); }); }
    function bays(cs, ys, h, plain, w) { w = w || []; cs.forEach(function (c) { ys.forEach(function (y) { w.push(pair(c, y, h, { ac: k.rnd() < 0.92, plain: plain })); }); }); return w; }
    function far(w) { w.forEach(function (q) { q.deep = 0; }); return w; }
    function flatWindows(cs, ys, w, h) { k.group(function () { cs.forEach(function (c) { ys.forEach(function (y) { var t = k.rnd(); quad(k, c - w / 2, c + w / 2, y, y + h, 0.05, WHITE); [[c - w / 2 + 0.36, c - 0.2], [c + 0.2, c + w / 2 - 0.36]].forEach(function (e) { quad(k, e[0], e[1], y + 0.36, y + h - 0.36, 0.08, t < 0.24 ? HOME[Math.floor(t * 12.4)] : GLASSY); }); }); }); }); }
    function ones(cs, ys, h, more, w) { w = w || []; cs.forEach(function (c) { ys.forEach(function (y) { w.push(single(c, y, h, more)); }); }); return w; }
    function cellar(cs, w) { cs.forEach(function (c) { w.push({ u: c - 1.15, y: 3.95, w: 2.3, h: 2.5, fw: 0.22, head: false, sill: false, plain: 2, deep: 0.3 }); }); return w; }
    function cope(path, y, cell) { sweep(k, path, [[0, y - 0.65], [0.3, y - 0.65], [0.3, y], [-1.2, y]], COPE, cell || 32); }
    function band(path, y, h, out, m) { sweep(k, path, [[0, y], [out, y], [out, y + h], [0, y + h]], m || TRIM, 30); }
    var ARM = [6.45, 18.3, 30.05, 41.5, 52.6, 64.6], ARMY = [29.8, 20.3, 10.7], HI = [36.3, 27.4, 18.3, 9.3], LO = [27.3, 18.2, 9.3], WEST = [27.2, 18.4, 9.6];
    // the middle arm: six double windows and a single one to a floor on either flank, small ones to the cellar
    wall(B, C, 2.4, 40.3, function () { var w = bays(ARM, ARMY, 5.5, 1); ones([71.4], [29.8, 20.3], 5.5, { plain: 1 }, w); return cellar([6.2, 17.8, 28.3, 31.6, 40, 43.2, 52.6], w); }, 0.5);
    wall(N, A, 1.2, 40.3, function (L) { function s(c) { return L - c; } var w = bays(ARM.map(s), ARMY, 5.5, 1); ones([s(71.4)], ARMY, 5.5, { plain: 1 }, w); return cellar([6.2, 17.8, 28.3, 31.6, 40, 43.2, 52.6, 64.6].map(s), w).map(function (q) { if (q.u < L - 41) q.deep = 0; return q; }); }, 0.42, 11.4);
    k.fine(20, function () { cope([N, A, B, C], 40.9); [[N, A], [B, C]].forEach(function (p) { band(p, 36.1, 0.5, 0.18); band(p, 9.9, 0.55, 0.2); band(p, 2.4, 1.1, 0.14, CHEEK); }); });
    k.group(function () { [[B, C, 0], [N, A, 1]].forEach(function (p) { slant(k, p[0], p[1], function (L) { [12.2, 24.2, 35.6, 47.1, 58.3].forEach(function (s) { s = p[2] ? L - s : s; quad(k, s - 0.09, s + 0.09, 36.6, 40.26, 0.03, SEAM); }); }); }); });

    // its blank end: a steel door on each floor, one over the other, and the iron stair that zigzags down past them
    slant(k, A, B, function (L) {
      var DOOR = [28, 18.3, 8.6], X0 = 11.2, X1 = 15.1, X2 = 19.3, X3 = 24.4, OUT = 9.5, TOP = 27.9, MID = 18.2, LU = 23.05, LL = 13.1, FOOT = 2.9;
      k.fine(9.3, function () { k.wall({ u: [0, L], y: [1.6, 40.3], m: BRICK, holes: DOOR.map(function (y) { return { u: 19.6, y: y, w: 3.7, h: 7.2, deep: 0.35, m: SEAM }; }) }); });
      k.group(function () { DOOR.forEach(function (y) { quad(k, 19.6, 23.3, y, y + 7.2, -0.3, STEEL); quad(k, 19.6, 19.85, y, y + 7.2, -0.26, SEAM); quad(k, 23.05, 23.3, y, y + 7.2, -0.26, SEAM); quad(k, 19.85, 23.05, y + 6.95, y + 7.2, -0.26, SEAM); quad(k, 22.6, 22.75, y + 2.9, y + 3.5, -0.24, PANEL); quad(k, 19.4, 23.5, y + 7.2, y + 7.88, 0.03, SOLDIER); k.box(18.55, 19.1, y + 7.0, y + 7.6, 0, 0.55, IRON); }); k.box(0, 17.6, 1.6, 3.3, -0.05, 0.15, CHEEK); k.box(27.2, 27.9, 37.2, 37.5, 0, 0.3, PANEL); quad(k, 25.4, 27, 5.2, 6.5, 4.98, PLATE); });
      DOOR.forEach(function (y, n) { k.box(18.6, 19.05, y + 6.93, y + 7.0, 0.1, 0.5, glow("#ffe0ad", 3)); k.light(18.85, y + 6.6, 1.5, "#ffdcaa", 0.16, { down: true, r: 0.6 }); k.halo(18.85, y + 6.8, 0.8, 1.1, "#ffd9a0", 0.16); });
      k.group(function () { [[X2, X3, TOP], [X2, X3, MID], [X0, X1, LU], [X0, X1, LL]].forEach(function (d) { k.box(d[0], d[1], d[2] - 0.1, d[2], 0.12, OUT, STAIR, { all: true }); k.box(d[0], d[1], d[2] - 0.86, d[2] + 0.02, OUT - 0.1, OUT + 0.04, STAIR, { all: true }); [d[0], d[1]].forEach(function (x) { k.box(x - 0.06, x + 0.06, d[2] - 0.86, d[2] + 0.02, 0.12, OUT - 0.1, STAIR, { all: true, skip: "front" }); }); }); });
      function flight(xa, ya, xb, yb, o0, o1) {      // from its foot to its head
        var n = Math.round((yb - ya) / 0.66), x = xb - xa, y = yb - ya, q = x > 0 ? 1 : -1; each(n - 1, function (i) { var c = xa + x * (i + 1) / n, t = ya + y * (i + 1) / n; k.box(c - 0.1 * q, c + 0.62 * q, t - 0.09, t, o0 + 0.1, o1 - 0.1, STAIR, { skip: "left right bottom" }); });
        [o0, o1].forEach(function (o) { k.extrude([[xa, ya - 0.5], [xb, yb - 0.75], [xb, yb + 0.1], [xa, ya + 0.35]], "o", o - 0.06, o + 0.06, STAIR); });
      }
      k.group(function () { flight(X1, LU, X2, TOP, 0.5, 4.3); flight(X1, LL, X2, MID, 0.5, 4.3); flight(X2, MID, X1, LU, 5.2, 9.3); flight(24.9, FOOT, X1, LL, 5.2, 9.3); });
      var BARS = [3.6, 2.75, 1.9, 1.05], rail = function (pts) { k.group(function () { BARS.forEach(function (h) { k.tube(pts.map(function (p) { return [p[0], p[1] + h, p[2]]; }), 0.06, RAILING, { n: 3, caps: false }); }); pts.forEach(function (p) { k.rod(p, [p[0], p[1] + 3.6, p[2]], 0.07, RAILING, { n: 3 }); }); }); };
      rail([[X2, TOP, 4.6], [X2, TOP, OUT], [X3, TOP, OUT], [X3, TOP, 4.9], [X3, TOP, 0.4]]); rail([[X2 + 0.4, MID, OUT], [X3, MID, OUT], [X3, MID, 4.9], [X3, MID, 0.4]]); [LU, LL].forEach(function (y) { rail([[X1, y, OUT], [X0, y, OUT], [X0, y, 4.9], [X0, y, 0.4]]); });
      rail([[X1, LU, 4.4], [X2, TOP, 4.4]]); rail([[X1, LL, 4.4], [X2, MID, 4.4]]); [5.2, 9.35].forEach(function (o) { rail([[X2, MID, o], [X1, LU, o]]); rail([[24.9, FOOT, o], [20, 8, o], [X1, LL, o]]); });
      k.fine(5.2, function () { k.rod([21.9, 1.8, OUT + 0.3], [21.9, 32.1, OUT + 0.3], 0.36, STAIR, { n: 7, long: 8 }); k.rod([12.2, 1.6, OUT + 0.3], [12.2, 27.2, OUT + 0.3], 0.34, STAIR, { n: 7, long: 9 }); k.rod([12.1, 1.6, 1.2], [12.1, 27, 1.2], 0.26, STAIR, { n: 5, long: 13 }); k.rod([20.6, 1.8, 4.75], [20.6, 17.4, 4.75], 0.24, STAIR, { n: 5 }); });
      // the brick landing and steps of the lowest door
      k.fine(7.4, function () { k.extrude([[18.2, 1.6], [32.9, 1.6], [32.9, 3.1], [23.9, 8.2], [18.2, 8.2]], "o", 4.3, 4.95, BRICK, { caps: "front" }); k.face([18.2, 1.6, 0], [18.2, 1.6, 4.95], [18.2, 8.2, 4.95], [18.2, 8.2, 0], BRICK); });
      k.group(function () { k.box(18.2, 23.9, 8.1, 8.55, 0, 4.4, STEP, { skip: "bottom" }); each(8, function (n) { k.box(23.9 + n * 1.12, 25.02 + n * 1.12, 2, 7.9 - n * 0.64, 0.05, 4.35, STEP, { skip: "left bottom front" }); }); k.extrude([[18, 8.2], [23.85, 8.2], [33.1, 3], [33.1, 3.42], [23.95, 8.62], [18, 8.62]], "o", 4.15, 5.1, CUT, { caps: "front" }); });
      k.group(function () { [2.9, 1.6].forEach(function (h) { k.tube([[18.3, 8.6 + h, 4.6], [23.9, 8.6 + h, 4.6], [33, 3.4 + h, 4.6]], 0.07, IRON, { n: 3, caps: false }); }); [[18.3, 8.6], [23.9, 8.6], [28.4, 6], [33, 3.4]].forEach(function (p) { k.rod([p[0], p[1], 4.6], [p[0], p[1] + 2.9, 4.6], 0.07, IRON, { n: 3 }); }); });
    });

    // the crossing behind the arm, tallest of all, its corners cut off and a window in each cut on every floor
    wall(N, C, 39.2, 57.5, 0, 0, 13); wall(C, D, 14, 57.5, function (L) { return [pair(L / 2, 46.6, 5.7, { ac: false }), pair(L / 2, 34.4, 5.2, { ac: false }), pair(L / 2, 25.2, 5.4, { ac: false })]; }, 0.45);
    wall(K, N, 1, 57.5, function (L) { return [46.6, 36, 26.6, 17, 7.6].map(function (y) { return pair(L / 2, y, 5.4, { ac: false, plain: 1 }); }); }, 0.45); wall([-11.3, -199], K, 45.9, 57.5, 0, 0, 16); wall(D, [45.9, -199], 45.9, 57.5, 0, 0, 16);
    k.fine(26.4, function () { var p = [[-11.3, -199], K, N, C, D, [45.9, -199]]; cope(p, 58.1); band(p, 53.2, 0.5, 0.18); });
    // the main body: four floors for a stretch, then three with a stair house; and as much again to the left
    wall(D, E, 2, 47, function () { var w = bays([18.35, 30.45, 42.4], HI, 5.6, 1); bays([6.2], [36.3, 27.4, 18.3], 5.6, 1, w); w.push({ u: 7.5, y: 9.3, w: 2.5, h: 5.6, plain: 1, fw: 0.26 }); return far(w); }, 0.48, 12.2);
    wall(J, K, -0.2, 47, function (L) { return far(bays([6.5, 18.6, 30.8].map(function (c) { return L - c; }), HI, 5.6, 1)); }, 0.45, 12.4); wall([-51.6, -199], J, -0.2, 47, 0, 0, 15); slant(k, [-51.6, -199], J, function (L) { flatWindows([L * 0.55], HI, 3.4, 5.6); });
    wall(E, F, 2, 37.7, function () { var w = bays([7.4, 19.1, 30.5, 42, 53.5, 67.3], LO, 5.6, 1); ones([80.9], [22.8, 13.7], 5, { lit: 0.8, hue: 0.55, blind: 0, plain: 1 }, w); return far(cellar([30.5, 42, 67.3], w)); }, 0.48, 12.3);
    wall(F, G, 2, 37.7, function () { return far(ones([3.6, 7.9], [27.4, 18.9], 5.3, { plain: 1 })); }, 0.3);
    wall(G, H, 0.2, 37.7, function (L) { function s(c) { return L - c; } var w = bays([57.65, 70.9, 84.15, 99.8].map(s), WEST, 5.4, 1); bays([21.45, 44.35].map(s), WEST, 5.4, 1, w); ones([8.25, 32.9].map(s), WEST, 5.4, { plain: 1 }, w); w.push(pair(s(44.7), 3.95, 2.5, { u: s(47.5), w: 5.6, ac: false, plain: 2, head: false, sill: false })); return cellar([54.6, 57.8, 70, 73.2, 84].map(s), w); }, 0.46, 7.9);
    k.at({ at: [184.9, -34.7, -37.5], turn: -4.4 }, function () { westEnd(k, 34.9); k.fine(12.6, function () { [[1.5, 14.1], [26.1, WE - 1.5]].forEach(function (e) { sweep(k, [[e[0], 0], [e[1], 0]], [[0, 72.35], [0.3, 72.35], [0.3, 73], [-1.2, 73]], COPE, 20); }); }); });
    wall(P, Q, 0, 37.7, 0, 0, 16); slant(k, P, Q, function () { flatWindows([17.4, 30.6, 43.8, 57, 70.2, 83.4, 96.6, 109.8, 126, 142], [27.05, 18.1, 9.15], 7, 5.6); });
    k.fine(26, function () {
      cope([[-51.6, -199], J, K], 47.6); cope([D, E, [96.9, -199]], 47.6); [[J, K], [D, E]].forEach(function (p) { band(p, 42.4, 0.55, 0.18); band(p, 8.45, 0.55, 0.18); });
      cope([E, F, G, H, [186.4, -37.38]], 38.3); band([E, F, G, H], 33.3, 0.5, 0.18); band([E, F, G, H], 8.6, 0.55, 0.18); cope([[223.5, -34.54], P, Q], 38.3); band([P, Q], 33.3, 0.5, 0.18); band([P, Q], 8.6, 0.55, 0.18);
    });
    slant(k, G, H, function (L) { k.fine(6.2, function () { k.box(L - 21, L, 0.1, 4.4, -0.05, 0.16, CHEEK, { cell: 9 }); }); });
    // the stair house on the low part, and the one behind it on the south wing
    slant(k, E, F, function () { k.fine(8.6, function () { walled(k, { u: [75.2, 85.6], y: [36.4, 46.3], o: -1.3, m: BRICK, windows: [single(80.9, 38.4, 5.5, { lit: 0.55, hue: 0.5, blind: 0, plain: 1 })] }); k.face([75.2, 36.4, -19], [75.2, 36.4, -1.3], [75.2, 46.3, -1.3], [75.2, 46.3, -19], BRICK); }); k.box(74.9, 85.9, 46.25, 46.9, -19.3, -1, COPE, { all: true }); });
    slant(k, [193.77, -132.94], [203.34, -132.18], function (L) {
      k.fine(8.6, function () { walled(k, { u: [0, L], y: [36.4, 46.9], m: BRICK, windows: [{ u: 2.63, y: 39.4, w: 2.9, h: 5.5, lit: 0.5, hue: 0.5, blind: 0.45, plain: 1 }] }); k.box(0, L, 36.4, 46.9, -9.6, -0.02, BRICK, { skip: "front top bottom" }); k.box(6, L + 0.02, 46.9, 48.5, -3.6, 0.02, BRICK, { skip: "bottom top" }); });
      k.box(-0.3, L + 0.3, 46.85, 47.45, -9.9, 0.28, COPE, { all: true }); k.box(5.75, L + 0.3, 48.45, 48.95, -3.85, 0.3, COPE, { all: true });
    });
    k.group(function () { slant(k, E, F, function () { [31.4, 28.1].forEach(function (y) { k.box(75, 86.4, y, y + 0.34, -0.02, 0.13, TRIM); }); }); });

    // ---------- the way in: a flattened arch of limestone set across the corner, glass doors under a flat green canopy, a low brick wall on its left
    var PL = [45.7, -131.9], PR = [55.9, -142.7];
    wall([39.6, -131.3], PL, 2.4, 16.9, function () { return [{ u: 2.8, y: 6.8, w: 1.6, h: 8.4, fw: 0.12, frame: IRON, head: false, sill: false, plain: 2, deep: 0.4, lit: 0.6, hue: 0.5, blind: 0, life: "" }]; }, 0.5, 6.7); wall(PR, [51.4, -147.2], 2.4, 16.9, 0, 0, 6.9);
    k.group(function () { band([[39.6, -131.3], PL], 16.85, 0.55, 0.22); band([PR, [51.4, -147.2]], 16.85, 0.55, 0.22); });
    slant(k, PL, PR, function (L) {
      var a = 2.05, b = L - 2.05, c = L / 2, arch = k.bow(a, b, 13.9, 2.9, 12), back = k.bow(0.9, L - 0.9, 17, 1.8, 12).reverse(); k.fine(5.4, function () { k.extrude([[0, 2.4], [a, 2.4]].concat(arch, [[b, 2.4], [L, 2.4], [L, 17]], back, [[0, 17]]), "o", -1.7, 0.15, STONE, { caps: "front" }); });
      k.group(function () { k.arch(a, b, 13.9, 2.9, 0.75, 0.1, 0.32, CUT); [[0, a], [b, L]].forEach(function (e) { k.box(e[0] - 0.08, e[1] + 0.08, 13.35, 13.95, 0.1, 0.34, CUT); k.box(e[0] - 0.08, e[1] + 0.08, 2.4, 4, 0.1, 0.3, CUT); }); });
      k.window({ u: a, y: 14.1, w: b - a, h: 2.7, arch: 2.55, kind: "fixed", cols: 4, lit: 0.42, hue: 0.5, blind: 0, frame: CANOPY, fw: 0.16, sill: false, deep: 0.3 }, -0.9);
      k.shop({ u: [a, b], y: [2.95, 12.45], o: -1.2, frame: CANOPY, parts: ["glass 2.2", "door 6.4", "glass 2.2"], bulk: 0, over: 1.5, scene: "lobby", level: 1.25, deep: 26 });
      k.fine(4.9, function () { k.box(-0.3, L - 0.15, 12.5, 14.1, -1.6, 5.4, CANOPY, { all: true, skip: "back" }); k.box(-0.36, L - 0.09, 13.95, 14.16, -1.6, 5.47, CANOPY, { all: true, skip: "back bottom" }); });
      [c - 3.4, c, c + 3.4].forEach(function (u) { quadDown(u - 0.4, u + 0.4, 12.47, 2.2, 3); k.light(u, 12, 2.7, "#fff0d8", 0.5, { down: true, r: 0.5 }); }); k.halo(c, 11.6, 3.4, 3.2, "#ffeccb", 0.13);
      function quadDown(u0, u1, y, o0, o1) { k.face([u0, y, o0], [u1, y, o0], [u1, y, o1], [u0, y, o1], LAMP); }
      k.group(function () { k.box(1.0, 1.35, 7.3, 8.1, 0.15, 0.4, IRON); quad(k, 3.2, 3.75, 7.2, 8.1, -0.95, glow("#dfe6ea", 0.35)); quad(k, 6.7, 7.05, 7.4, 7.9, -0.9, glow("#e6e2d4", 0.4)); });
    });
    // the small door in the other corner: a bay of stone, a maroon door up two steps
    slant(k, F, G, function (L) {
      var c = L / 2; k.fine(5.7, function () { k.wall({ u: [1.2, L - 1.2], y: [2.4, 16.2], o: 0.5, m: STONE, holes: [{ u: c - 1.75, y: 3.9, w: 3.5, h: 8.4, arch: 1.1, deep: 0.8, m: CUT }] }); k.face([1.2, 2.4, 0], [1.2, 2.4, 0.5], [1.2, 16.2, 0.5], [1.2, 16.2, 0], STONE); k.box(0.9, L - 0.9, 16.2, 16.75, 0, 0.75, CUT); });
      k.group(function () { quad(k, c - 1.75, c + 1.75, 3.9, 12.3, -0.24, MAROON); quad(k, c - 1.2, c + 1.2, 8.2, 10.4, -0.2, glow("#ffd193", 0.8)); k.box(c - 1.75, c + 1.75, 10.85, 11.1, -0.24, 0.1, CUT); k.box(c - 3.2, c + 3.2, 2.4, 3.3, 0.5, 4.3, STEP); k.box(c - 2.6, c + 2.6, 3.3, 3.9, 0.5, 2.6, STEP); k.box(c - 0.35, c + 0.35, 13.1, 13.7, 0.5, 1.1, LAMP); });
      k.light(c, 12.8, 1.8, "#ffdfb0", 0.4, { down: true, r: 0.6 }); k.halo(c, 13.3, 1.4, 1.2, "#ffdca8", 0.2);
    });

    // ---------- the roofs, and the plain side toward the river
    function roof(y, m, pts) { lay(k, function () { return y; }, [], pts.map(function (p) { return [p[0], -p[1]]; }), m, 0, 24, 36); }
    roof(39.2, DECK, [A, B, C, N]); roof(56.3, ROOF, [K, N, C, D, [45.9, -199], [-11.3, -199]]); roof(45.9, ROOF, [J, K, [-11.3, -199], [-51.6, -199]]); roof(45.9, ROOF, [D, E, [96.9, -199], [45.9, -199]]);
    roof(36.6, ROOF, [E, F, [188.5, -199], [96.9, -199]]); roof(36.6, ROOF, [H, P, [233.8, -146], G]); roof(36.6, ROOF, [G, [233.8, -146], Q, [188.5, -199], F]); roof(16.4, DECK, [[39.6, -131.3], PL, PR, [51.4, -147.2], D, C]);
    k.fine(24, function () {
      [[[38.3, -138.4], [40.9, -63], 39.2, 40.3], [[236.8, -199], [223.8, -34.5], 36.6, 37.7], [E, [96.9, -199], 36.6, 47], [[-51.6, -197.8], [-11.3, -197.8], 45.9, 47], [[-11.3, -197.8], [45.9, -197.8], 56.3, 57.5], [[45.9, -197.8], [96.9, -197.8], 45.9, 47], [[96.9, -197.8], [238, -197.8], 36.6, 37.7]].forEach(function (p) { slant(k, p[0], p[1], function (L) { k.face([0, p[2], 0], [L, p[2], 0], [L, p[3], 0], [0, p[3], 0], BRICK); }); });
      [[Q, [96.9, -199], 37.7, [40, 96], [26.5]], [[96.9, -199], [45.9, -199], 47, [25], [36, 18]], [[45.9, -199], [-11.3, -199], 57.5, [28], [36, 18]], [[-11.3, -199], [-51.6, -199], 47, [20], [36, 18]]].forEach(function (p) { wall(p[0], p[1], 0, p[2], 0, 0, 24); slant(k, p[0], p[1], function () { flatWindows(p[3], p[4], 7, 5.6); }); });
      cope([Q, [96.9, -199]], 38.3); cope([[96.9, -199], [45.9, -199]], 47.6); cope([[45.9, -199], [-11.3, -199]], 58.1); cope([[-11.3, -199], [-51.6, -199]], 47.6);
    });
    k.fine(11, function () {
      k.box(68, 97, 45.9, 49, -165, -153.5, PALE, { skip: "bottom" }); k.box(101, 176, 36.6, 41.4, -168, -157, PALE, { skip: "bottom", cell: 16 }); k.group(function () { [42.3, 43].forEach(function (y) { k.tube([[102, y, -157.3], [175, y, -157.6]], 0.07, PALE, { n: 3 }); }); each(13, function (n) { k.rod([102 + n * 6.08, 41.3, -157.4], [102 + n * 6.08, 43, -157.4], 0.06, PALE, { n: 3 }); }); });
      // the plant on the arm's roof in its white frame, another cage beyond, and small things
      k.box(13.5, 25.5, 39.2, 43.6, -131, -119, PALE, { skip: "bottom" }); k.vent(6, -88, 39.2, 0.7); k.vent(31, -106, 39.2, 0.6); k.box(20, 27, 56.3, 58.7, -166, -159, PALE); k.vent(-30, -176, 45.9, 0.9);
      [[10, 29, 39.2, 46.6, -134, -113.5], [-47, -38.5, 45.9, 52.6, -160, -151.5]].forEach(function (e) { k.group(function () { [e[0], e[1]].forEach(function (u) { [e[4], e[5]].forEach(function (o) { k.box(u - 0.16, u + 0.16, e[2], e[3], o - 0.16, o + 0.16, WHITE, { all: true, skip: "bottom" }); }); }); [e[2] + (e[3] - e[2]) * 0.55, e[3]].forEach(function (y) { [e[4], e[5]].forEach(function (o) { k.box(e[0], e[1], y - 0.3, y, o - 0.12, o + 0.12, WHITE, { all: true, skip: "left right" }); }); [e[0], e[1]].forEach(function (u) { k.box(u - 0.12, u + 0.12, y - 0.3, y, e[4], e[5], WHITE, { skip: "front" }); }); }); }); });
      k.group(function () { k.rod([-4, 56.3, -150], [-4, 63.5, -150], 0.09, IRON, { n: 3 }); k.rod([9, 56.3, -144], [9, 62, -144], 0.08, IRON, { n: 3 }); [[60, -170], [84, -178], [130, -180], [166, -184], [204, -120], [212, -96], [206, -64]].forEach(function (p) { var y = p[0] < 97 ? 45.9 : 36.6; k.rod([p[0], y, p[1]], [p[0], y + 1.7, p[1]], 0.24, PALE, { n: 5 }); }); });
      k.box(194, 217, 36.6, 40, -99, -98.7, PALE, { all: true }); k.box(194, 194.3, 36.6, 40, -98.7, -49, PALE); k.box(194, 214, 36.6, 40, -49.3, -49, PALE, { all: true });
    });

    // ---------- the ground: three feet higher at the hall than at the walk; low and flat in front of the south wing, where a wall of flat stones steps down beside the curving walk
    var FALL = [[0, 0.08], [10, 0.3], [22, 0.95], [36, 1.8], [52, 2.9], [70, 3.15], [150, 3.2]], RIGHT = [[0, 0.1], [10, 0.21], [14, 0.42], [22, 1.55], [31, 2.8], [52, 2.9], [70, 3.15], [150, 3.2]], ROWS = [0, 10, 14, 22, 27, 31, 36, 52, 70, 88, 106, 124, 150], BENDS = [10, 14, 22, 31, 36, 52, 70, 98, 124], LINE1 = [[0, 131.9], [10, 133.1], [14, 134.1], [22, 137.5], [27, 141.6], [31, 148.3], [36, 151.5], [150, 151.5]], SIDE = [[36, 1.9], [44, 2.5], [52, 2.9], [70, 3.15], [150, 3.2]];
    function land(u, b) { var t = k.clamp((u - 118) / 28, 0, 1); return table(FALL, b) * (1 - t) + table(RIGHT, b) * t; }
    function flat(u, b) { return 0.07 + 0.0055 * b; }
    sheet(k, 9, 13, function (i, j) { var b = ROWS[j], r = table(LINE1, b), u = i < 6 ? [57, 62, 72, 87, 102, 118][i] : i === 6 ? (118 + r) / 2 : i === 7 ? r : j < 6 ? r + 6 : 185.5 + Math.max(0, b - 37.5) * 0.0793; return i === 8 ? [u, j === 6 ? 37.4 : b, j < 6 ? land(r, b) : table(SIDE, b)] : [u, b, land(u, b)]; }, function (i, j) { return i === 7 && j < 6 ? null : LAWN; }, 13);
    sheet(k, 7, 7, function (i, j) { var b = [0, 10, 14, 22, 27, 31, 37][j], r = table(LINE1, b); return i > 5 ? [230, b, 0.03] : [r + (226 - r) * i / 5, b, flat(0, b)]; }, function () { return LAWN; }, 13.4);
    k.face([133.1, 0, -10], [134.1, 0, -14], [134.1, 0.43, -14], [133.1, 0.22, -10], LAWN); k.face([134.1, 0, -14], [135.1, 0, -16.4], [135.1, 0.77, -16.4], [134.1, 0.43, -14], LAWN);
    var BACK = [22, 36, 52, 62, 88, 112, 137.5];
    sheet(k, 6, 7, function (i, j) { var b = BACK[j]; if (!i) return [-14, b, 0.04]; var u = i === 1 ? (b > 60 ? 0.3 - (b - 60) * 0.0276 : 0) : i === 4 && j > 2 ? 41.9 - (b - 63) * 0.0344 : [0, 0, 14, 30, 44, 57][i]; return [u, b, land(u, b)]; }, function (i, j) { return j > 2 && i > 0 && i < 4 ? null : LAWN; }, 12.6);
    // cars stand at a slant before the arm; behind them a curb and the walk
    k.fine(11, function () {
      k.face([-14, 0.09, -0.12], [57, 0.09, -0.12], [57, 0.09, -15], [-14, 0.09, -15], LOT); k.face([-4, 0.08, -15], [57, 0.08, -15], [57, 0.58, -15], [-4, 0.58, -15], CHEEK); k.face([-4, 0.58, -15], [57, 0.58, -15], [57, 0.6, -15.6], [-4, 0.6, -15.6], CHEEK); k.face([-4, 0.6, -15.6], [57, 0.6, -15.6], [57, 0.97, -22], [-4, 0.97, -22], WALK);
      k.face([-14, 0.05, -15], [-4, 0.58, -15], [-4, 0.97, -22], [-14, 0.05, -22], WALK); k.face([57, 0.08, -15], [57, 0.08, -0.12], [57, 0.12, -0.12], [57, 0.62, -15], CHEEK);
    });
    k.group(function () { each(6, function (n) { var u = -5 + n * 12.6; k.face([u, 0.125, -1.2], [u + 0.42, 0.125, -1.2], [u - 11.2, 0.125, -14.4], [u - 11.62, 0.125, -14.4], LINE); }); });
    [[14, -7.9], [26.6, -7.7], [1.6, -8]].forEach(function (p) { k.spot("car", p[0], p[1], { turn: 222, y: 0.1 }); });

    // walks: the straight one to the door with its line of brick squares and its brick edges, the one behind the sign, the diagonal, the ring with its brick heart, the one along the hall, the curving one on the right
    lay(k, land, BENDS, [[57, 0.12], [62, 0.12], [62, 22], [57, 22]], WALK, 0.07, 14.2); lay(k, land, BENDS, [[62, 0.12], [72, 0.12], [72, 124], [62, 124]], WALK, 0.08, 14.6);
    each(16, function (n) { var b = 5.4 + n * 7.4; lay(k, land, BENDS, [[65.9, b], [68.1, b], [68.1, b + 2.2], [65.9, b + 2.2]], PAVER, 0.12, 14.8); });
    lay(k, land, BENDS, [[-4, 22], [26, 22], [30, 30], [20, 41], [-4, 30]], WALK, 0.07, 14.1); way(k, land, BENDS, [[20, 34, 13], [28, 42, 11], [38, 53.4, 9.4], [47, 58, 8.6], [62, 58.4, 8.6]], WALK, 0.09, 14.3);
    way(k, land, BENDS, [[70.6, 41.8, 7.4], [78.2, 49, 7.2], [84.4, 54.5, 7.2], [90.9, 60.2, 7.4], [97, 64.4, 8]], WALK, 0.1, 14.05); [[[70, 31], [76.6, 33], [81.1, 36.6], [82, 44], [80, 47.2], [70, 42]], [[81.1, 36.6], [88.5, 40], [87.2, 43.6], [82, 44]], [[88.5, 40], [92.2, 42.3], [95.2, 44.3], [94.6, 45.4], [91.5, 44.9], [87.2, 43.6]]].forEach(function (p) { lay(k, land, BENDS, p, WALK, 0.1, 14.05); }); [[[62, 41], [63.3, 41], [63.3, 120], [62, 120]], [[72, 6], [73.1, 6], [73.1, 30.4], [72, 30.4]], [[72, 30.4], [73.1, 30.4], [77.2, 33.2], [76.5, 34.1]]].forEach(function (p) { lay(k, land, BENDS, p, PAVER, 0.12, 14.8); }); lay(k, land, BENDS, oval(121.5, 76, 33.5, 24, 18), WALK, 0.07, 16.4); way(k, land, BENDS, [[72, 92, 9], [86, 92, 9], [98, 88, 9]], WALK, 0.1, 14.25); way(k, land, BENDS, [[150, 49, 6], [150.6, 57, 6.4], [150, 68, 7]], WALK, 0.1, 13.95);
    lay(k, land, BENDS, [[40.6, 122], [166, 122], [166, 140.4], [40.6, 140.4]], WALK, 0.06, 16.7); way(k, land, BENDS, [[146, 92, 6.6], [158, 107, 6.4], [172, 124, 6.4], [183, 140, 6.6], [188, 147.6, 6.6]], WALK, 0.09, 13.9);
    k.fine(7.9, function () { lay(k, land, BENDS, [[101, 72], [116, 60], [136, 63], [128, 75], [117, 84], [107, 81]], PAVER, 0.13, 7.9); }); lay(k, land, BENDS, oval(103.5, 82.5, 6.2, 3.2, 10, 0.5), LAWN, 0.12, 9); lay(k, land, BENDS, oval(139.5, 77.5, 7.4, 3.4, 10, -1), LAWN, 0.12, 9); lay(k, land, BENDS, oval(121, 90.5, 8.4, 2.8, 10, -0.1), STRAW, 0.12, 9);
    (function () {
      var L = [[132, 0.12], [132.4, 5], [132.9, 8.4], [134.3, 13], [135, 15.3], [137.1, 19.6], [139.6, 23.4], [143, 27.2], [150.6, 33.1], [157.4, 33.3], [168, 35], [178, 36.3], [184.8, 37], [191.2, 37]], R = [[138.6, 0.12], [137.4, 3.6], [137.2, 7.2], [138, 10.8], [140.1, 15.6], [142.3, 18.6], [145.6, 21.8], [150.2, 25], [155.7, 27.5], [161, 28.9], [168, 29.6], [178, 30.7], [185, 31.3], [191.2, 31.6]];
      for (i = 0; i < L.length - 1; i++) lay(k, flat, [], [L[i], R[i], R[i + 1], L[i + 1]], WALK, 0.08, 14.45);
    })();

    // the sign: a low wall of red brick set across the corner, humped in the middle under a pale coping, blocks at its ends, two long benches before it
    var PLAZA = [[[17, 22.3], [62, 22.3], [62, 27.6], [19, 27.6]], [[19, 27.6], [36, 27.6], [29, 35.4], [22, 33.4]], [[47.6, 27.6], [62, 27.6], [62, 42]], [[59.6, 40], [62, 42], [62, 53.6], [59.6, 53.6]]]; PLAZA.forEach(function (p) { lay(k, land, BENDS, p, PAVER, 0.1, 7.6); });
    lay(k, land, BENDS, [[30, 30], [47, 29.2], [60.4, 42.4], [60, 52.6], [49, 51], [38, 45.4], [29, 36.4]], EARTH, 0.14, 8.6);
    slant(k, [48, -28], [60, -40], function () {
      var S = [], n = 16, c = 9.4, h = 5.9; S.push([2.2, 6.35]); each(n + 1, function (i) { var x = i / n * 2 - 1; S.push([c + x * h, 6.35 + 1.62 * Math.pow(Math.max(0, Math.cos(x * 1.5708)), 1.3)]); }); S.push([16.6, 6.35]);
      k.fine(4.6, function () { k.extrude([[2.2, 0.7], [16.6, 0.7]].concat(S.slice().reverse()), "o", -1.2, 0, RED); }); k.fine(4.3, function () { k.extrude(S.concat(S.map(function (p) { return [p[0], p[1] + 0.37]; }).reverse()), "o", -1.42, 0.2, PLATE); });
      k.fine(4.1, function () { [[-0.3, 2.2], [16.6, 19.1]].forEach(function (e) { k.box(e[0], e[1], 0.7, 5.75, -1.5, 0.2, RED, { all: true, skip: "bottom" }); k.box(e[0] - 0.16, e[1] + 0.16, 5.75, 6.1, -1.7, 0.4, PLATE, { all: true }); }); });
      k.fine(3.7, function () { k.box(6, 12.8, 5.68, 7.1, -0.05, 0.07, PANE); }); k.sign({ text: "HILLCREST", u: 6.35, y: 5.85, w: 6.1, h: 1.08, o: 0.06, cut: true, lift: 0.03, color: "#2b2622", font: "serif", weight: 700, thick: 0.02, res: 30, cell: 3 });
      k.group(function () { [0.95, 17.85].forEach(function (s) { k.box(s - 0.5, s + 0.5, 3.6, 4.3, 0.15, 0.27, IRON); quad(k, s - 0.36, s + 0.36, 3.72, 3.86, 0.285, glow("#ffdf9f", 0.6)); }); });
      seat(k, 5.3, 1.45, 1.75, 0, 6.9); seat(k, 12.9, 1.95, 1.75, 0, 6.9);
    });
    [[0.95], [17.85]].forEach(function (e) { k.light(48 + e[0] * 0.7071 + 1.1, 3.6, -28 - e[0] * 0.7071 + 1.1, "#ffe6c0", 0.06, { down: true, r: 0.5 }); });
    // its short wing on the left, its return on the right along the walk with a third bench, and the brick posts
    k.fine(4.45, function () { k.box(38.4, 48, 0.8, 3.75, -29.4, -28.2, RED, { all: true, skip: "bottom left" }); k.box(60.4, 61.6, 1.4, 5, -51.2, -41.6, RED, { all: true, skip: "bottom front" }); });
    k.group(function () { k.box(38.3, 48, 3.75, 4.05, -29.6, -28, PLATE, { all: true }); k.box(60.2, 61.8, 5, 5.32, -51.3, -41.6, PLATE, { all: true }); });
    [[24.8, 28.8, 1.1, 4.9], [37.3, 28.8, 1.2, 5], [61, 52.6, 2.3, 5.9]].forEach(function (p, n) { k.fine(3.5 + n * 0.1, function () { k.box(p[0] - 1.25, p[0] + 1.25, p[2] - 0.4, p[3], -p[1] - 1.25, -p[1] + 1.25, RED, { all: true, skip: "bottom" }); k.box(p[0] - 1.42, p[0] + 1.42, p[3], p[3] + 0.36, -p[1] - 1.42, -p[1] + 1.42, PLATE, { all: true }); }); });
    seat(k, 63.4, land(62, 46) + 0.1, -46.4, 90, 6.9); k.group(function () { k.lathe([[0.95, 1.9], [1.02, 4.6], [1.1, 4.7], [0.98, 4.95], [0.5, 5.02]], 63.2, -41.2, IRON, { n: 9 }); });
    [[33.4, 33.4], [37.6, 36.8], [42.2, 34.2], [42.8, 41.2], [47.6, 38.4], [48.4, 46.2], [53.2, 43.2], [54.6, 48.6]].forEach(function (p, n) { plants(k, p[0], land(p[0], p[1]) - 0.1, -p[1], 1.9, 1.7 + (n % 3) * 0.35, 15, 1.5, n % 3 === 1 ? LIMES : DARKS); });
    // bicycles: at hoops by the posts and along the wall of the hall
    [12, 16, 20].forEach(function (u) { hoop(k, u, land(u, 47), -47, 90); }); [30.6, 33.4].forEach(function (u) { hoop(k, u, land(u, 36), -36, 80); }); [[13, 47.4, 78], [20.8, 46.6, 96], [31.4, 36.4, 84], [34.2, 35.6, 70]].forEach(function (p, n) { bike(k, p[0], land(p[0], p[1]) + 0.05, -p[1], p[2], FRAMES[n]); });
    each(5, function (n) { var u = 104 + n * 9.7; if (n !== 3) bike(k, u, 3.28, -138, 62 + (n * 37) % 23, FRAMES[(n * 5 + 1) % 6]); }); k.group(function () { k.tube([[101, 3.3, -139.2], [101, 5.4, -139.2], [150, 5.4, -139.2], [150, 3.3, -139.2]], 0.09, IRON, { n: 3, caps: false }); });

    // ---------- what grows
    // the mound of mulch with its five tall shrubs, low ones clipped round at either end, a low edge of flat stones on the left
    var LO1 = [[95.7, 45.4], [103, 39.2], [111, 35], [119, 33.2], [127, 32], [133, 29.6], [137.4, 24], [146, 29.6]], HI1 = [[95.6, 50.4], [103, 53], [111, 53.6], [119, 53.6], [127, 53], [135, 52], [143, 47.6], [149.6, 44]];
    sheet(k, 8, 5, function (i, j) { var f = [0, 0.16, 0.5, 0.84, 1][j], u = LO1[i][0] + (HI1[i][0] - LO1[i][0]) * f, b = LO1[i][1] + (HI1[i][1] - LO1[i][1]) * f; return [u, b, land(u, b) + [0.06, 0.62, 1.1, 0.75, 0.06][j] * (i === 0 || i === 7 ? 0.45 : 1)]; }, function () { return EARTH; }, 8.7);
    [[103.6, 49.4, 4.2, 10.3], [112.3, 47.4, 4, 9.9], [121.4, 45.4, 3.8, 9.1], [130.6, 44, 4.1, 9.9], [139.6, 42.4, 4.5, 10.5]].forEach(function (p) { egg(k, p[0], land(p[0], p[1]) + 0.85, -p[1], p[2], p[3]); });
    [[84.9, 46.4, 2.8, 2.9], [89.6, 47.6, 2.9, 3.7], [139.7, 33, 2.6, 3.9, 1.34, -8, 0.55], [138.6, 27.2, 2.5, 3.3, 1.3, -14, 0.25], [156.7, 40.9, 2.75, 3.9, 1.26, -6]].forEach(function (p) { yew(k, p[0], land(p[0], p[1]) + (p[6] || 0.05), -p[1], p[2], p[3], 0, 0, p[4], p[5]); });
    [[144.7, 30.8, 1.9, 2.5], [147.9, 32.4, 1.8, 2], [150.3, 38.6, 1.8, 2.1]].forEach(function (p) { juniper(k, p[0], land(p[0], p[1]) + 0.05, -p[1], p[2], p[3]); });
    plants(k, 86.8, land(88, 64) - 0.1, -65, 2.1, 3.4, 36, 1.7, DARKS); lay(k, land, BENDS, [[82, 44], [87.2, 43.6], [91.6, 44.8], [95, 46.4], [92.6, 53.6], [87.4, 51.2], [81, 46]], EARTH, 0.14, 8.3);
    // the low wall of flat stones at the left end of the mound, holding up the grass of the court behind it
    k.fine(6.4, function () { stack(k, [[91.2, 45], [95.3, 46.2], [103.6, 51.6]], [4.05, 3.95], 1.9, 1.2); }); k.fine(12.8, function () { var f = [[92, 46.2, 3.85], [95.4, 47.3, 3.9], [103.8, 52.8, 3.8]], g = [[89.8, 51.6], [94.6, 55.4], [102.6, 57]]; [0, 1].forEach(function (i) { k.face([f[i][0], f[i][2], -f[i][1]], [f[i + 1][0], f[i + 1][2], -f[i + 1][1]], [g[i + 1][0], land(g[i + 1][0], g[i + 1][1]) + 0.05, -g[i + 1][1]], [g[i][0], land(g[i][0], g[i][1]) + 0.05, -g[i][1]], LAWN); }); k.face([91.2, 1.9, -45.6], [92, 3.85, -46.2], [89.8, 3, -51.6], [89.6, 2.6, -51.6], LAWN); });
    // the wall of flat stones that steps down with the walk, the steps up to the court, the long wall beyond with a dark clump behind it
    k.fine(6.2, function () { stack(k, [[134.7, 15.2], [136.8, 19.6], [139.3, 23.4], [142.7, 27.2], [150.5, 31.8]], [1.12, 1.76, 2.36, 2.95], 0.1, 1.45, 0.4); stack(k, [[157.4, 33.8], [170.4, 35.2], [184.8, 37.3]], [2.75, 2.45], 0.15, 1.1, 0, true); k.face([157.4, 1.69, -34.9], [157.4, 1.69, -34], [157.4, 2.75, -34], [157.4, 2.75, -34.9], LEDGE); k.face([157.4, 1.07, -34], [157.4, 1.07, -33.8], [157.4, 2.75, -33.8], [157.4, 2.75, -34], LEDGE); });
    k.group(function () { each(4, function (n) { k.box(150.6, 157.4, 0.2, 1.05 + n * 0.62, -34 - n * 1.05, -32.95 - n * 1.05, STEP, { skip: "left right bottom" }); }); }); k.face([157.4, 2.45, -34.8], [184.8, 2.15, -38.3], [185.1, 2.3, -40], [157.4, 2.76, -36.4], EARTH, { cell: 10 });
    pipes(k, [[151.4, 1.05, -33.4], [151.4, 2.9, -36.6]], [2.8, 1.5], 0.07); pipes(k, [[156.6, 1.05, -33.4], [156.6, 2.9, -36.6]], [2.8, 1.5], 0.07);
    lay(k, land, BENDS, [[157.4, 36.5], [184.9, 39.4], [184.9, 47], [170, 50], [157.4, 45]], EARTH, 0.1, 8.8); hedge(k, 167.3, 2.3, -42, 7.5, 4.5, 4.9, -7);
    // a small tree of several stems there, its crown in flat layers
    (function () {
      var LAYERS = [[-4.4, 1.6, 9.6, 2.5, 5.6, 15], [-2.4, -2.2, 11.6, 2.7, 7.6, 16], [-0.6, 1.4, 13.8, 3, 9.4, 20], [2.6, -1.6, 13, 2.8, 8.8, 17], [3.6, 2, 10.6, 2.7, 6.6, 16], [5.6, -0.4, 8.8, 2.1, 5.4, 11], [0.6, 3.2, 9, 2.4, 5.6, 13]], STEMS = [[-0.35, 0.1, -2.6, 0.6], [0.1, -0.3, -0.6, -0.4], [0.3, 0.15, 2.2, -0.6], [0.05, 0.35, 1.2, 1.7]];
      function P(x, y, z) { return [174.8 + x, 2.2 + y, -40.7 + z]; }
      k.group(function () { STEMS.forEach(function (e) { k.tube([P(e[0], -0.3, e[1]), P(e[0] * 2 + e[2] * 0.25, 2.4, e[1] * 2 + e[3] * 0.25), P(e[2], 6.2, e[3]), P(e[2] * 1.3, 9, e[3] * 1.3)], function (t) { return 0.19 - 0.12 * t; }, BARK, { n: 4, caps: false }); }); });
      LAYERS.forEach(function (e, n) { shrub(k, 174.8 + e[0], e[4], -40.7 + e[1], e[3], e[2] - e[4], [[0.7, 0], [1, 0.3], [0.86, 0.66], [0.5, 0.9], [0.1, 1]], 6, null, 0, { coat: e[5], size: 0.5 + e[3] * 0.18, leaves: CROWNS, shoots: 8, long: 1.9, twigs: n % 3 ? DARKS : [TIPS[0]], at: 0.6, up: 0.35 }); });
    })();
    // in front of the wing: a bed of dark mulch that swings out from that walk to the one along the road, held by a curb of pale stone; across it a wall of cut blocks, a course lower in its right half; shrubs clipped round above the wall, loose ones and tufts of grass below
    var EDGE = [[166.4, 29.8], [168, 25.3], [170.5, 19.3], [173, 14.3], [175.2, 10.4], [177, 7.4], [179.6, 4.9], [182, 3.6], [184.4, 2.8], [186.6, 1.9], [188.5, 0.5]], RISE = [0.1, 0.1, 0.1, 0.14, 0.32, 0.72, 0.6, 0.42, 0.3, 0.2, 0.1], WALL = [[177.7, 8.1], [184, 8.4], [192, 8.7], [200.4, 8.9], [208, 9], [213.6, 9.4], [217.4, 11.3], [220.6, 14.7], [223.2, 19], [224.8, 24]];
    var CREST = [[166, 0.4], [172, 0.42], [175.2, 0.62], [177, 1.35], [178.4, 2], [198.6, 2], [202, 1.45], [221, 1.4], [225, 1.15]], FOOT = [[177, 1.15], [180, 0.95], [182.5, 0.75], [185, 0.6], [188, 0.46], [192, 0.36], [225, 0.34]];
    function above(u, b) { return 0.36 + (table(CREST, u) - 0.36) * k.clamp((31 - b) / 21.4, 0, 1); } function below(u, b) { return 0.17 + (table(FOOT, u) - 0.17) * k.clamp((b - 0.4) / 7.6, 0, 1); }
    var LOWER = [[166.7, 29.7], [168.3, 25.3], [170.8, 19.4], [173.3, 14.5], [175.6, 10.8], [177.2, 8.6], [178.4, 9], [184, 9.3], [192, 9.6], [200.2, 9.8], [203, 9.85], [208, 9.95], [213.2, 10.35], [216.7, 12.1], [219.8, 15.3], [222.3, 19.5], [223.9, 24.3]], UPPER = [[166.8, 29.8], [168.8, 29.9], [171, 30.1], [173.5, 30.4], [176, 30.6], [179, 30.9], [182, 31.1], [186, 31.4], [190.6, 31.6], [196, 31.2], [200, 31], [205, 30.6], [212.6, 30], [213, 35.6], [217, 35.3], [221, 35], [225, 34.7]];
    sheet(k, 17, 4, function (n, j) { var t = [0, 0.34, 0.68, 1][j], u = LOWER[n][0] + (UPPER[n][0] - LOWER[n][0]) * t, b = LOWER[n][1] + (UPPER[n][1] - LOWER[n][1]) * t; return [u, b, above(u, b)]; }, function () { return EARTH; }, 8.4);
    var FRONT = [[177.2, 7.5], [179.8, 5], [182.2, 3.7], [184.6, 2.9], [186.8, 2], [188.7, 0.6], [193, 0.4], [199, 0.4], [206, 0.4], [213, 0.4], [219, 0.4], [225, 0.4], [225, 10], [225, 20]], WALLF = [[177.8, 8.2], [180, 8.3], [182.5, 8.4], [185, 8.5], [188, 8.6], [191, 8.75], [196, 8.9], [200.4, 9], [206, 9.05], [213.6, 9.5], [217.4, 11.4], [220.6, 14.8], [223.2, 19.1], [224.8, 24.1]];
    sheet(k, 14, 3, function (n, j) { var u = FRONT[n][0] + (WALLF[n][0] - FRONT[n][0]) * j / 2, b = FRONT[n][1] + (WALLF[n][1] - FRONT[n][1]) * j / 2; return [u, b, below(u, b)]; }, function () { return EARTH; }, 8.7);
    k.fine(7.1, function () { blocks(k, WALL.slice(0, 4).map(function (p) { return [p[0], p[1], 2.32, 0.2]; }), 1.1); blocks(k, WALL.slice(3).map(function (p) { return [p[0], p[1], 1.74, 0.2]; }), 1.1); }); k.group(function () { k.face([200.4, 1.7, -8.76], [200.4, 1.7, -10], [200.4, 2.32, -10], [200.4, 2.32, -8.76], CAP); k.face([177.7, 1, -9.2], [177.7, 1, -7.96], [177.7, 2.32, -7.96], [177.7, 2.32, -9.2], CAP); });
    k.fine(6.4, function () { blocks(k, EDGE.map(function (p, n) { return [p[0], p[1], flat(0, p[1]) + 0.3 + RISE[n], 0.04]; }), 0.55); blocks(k, [[193.2, 0.36, 0.32, 0.02], [209, 0.36, 0.32, 0.02], [225, 0.36, 0.32, 0.02]], 0.5); });
    // each where the photograph has it: [u, back, half its width, height, kind]
    [[182.5, 18.7, 1.2, 2.5], [185.7, 14.2, 1.45, 2.6], [189.7, 17.2, 1.4, 2.3], [193.1, 14.8, 1.4, 2.6], [197.5, 18.6, 2.2, 3.3], [198.5, 12.3, 1.7, 2.5], [204.7, 20.1, 2.5, 3.2], [204, 12, 2.1, 2.7], [208.9, 12.6, 2.3, 2.8], [213.2, 14, 1.5, 2.5], [214.3, 26.7, 2.5, 3.1], [220.3, 28.1, 2.1, 2.9]].forEach(function (p, n) { yew(k, p[0], above(p[0], p[1]) - 0.05, -p[1], p[2], p[3], 1, n === 4 || n === 9 ? GREENS : 0); });
    [[181.7, 5.9, 1.4, 1.8, 1], [185.3, 5.6, 1.4, 1.9, 0], [188.9, 5.7, 1.55, 2, 1], [192.1, 6.6, 0.9, 1.3, 0], [194.4, 6, 1.1, 2, 0], [196.2, 5, 0.9, 1.8, 2], [199.2, 5.2, 1.6, 1.9, 2], [202.9, 5.2, 1.7, 1.8, 1], [206.6, 5, 1.95, 1.8, 2], [211, 5.3, 1.6, 1.9, 0], [215.2, 6.6, 1.5, 1.7, 1], [219.6, 9.4, 1.6, 1.9, 2], [222.6, 14, 1.4, 1.7, 0]].forEach(function (p) { low(k, p[0], below(p[0], p[1]) - 0.05, -p[1], p[2], p[3], p[4]); });
    [[186.2, 3.6, 0.8], [190.8, 4.1, 1.2], [194.4, 2.7, 1.2], [197.8, 3, 1.2], [201.4, 2.5, 1.1], [205.2, 2.3, 1.2], [209, 2.6, 1.1], [213.4, 2.8, 1.2]].forEach(function (p) { plants(k, p[0], below(p[0], p[1]) - 0.05, -p[1], 0.45, p[2], 5, 0.9 * p[2], LIMES); }); [[175.6, 13.6, 1.6], [178.8, 11.8, 2]].forEach(function (p) { plants(k, p[0], above(p[0], p[1]) - 0.05, -p[1], 0.5, p[2], 6, 0.8 * p[2], LIMES); });
    // along the arm: a strip of mulch with two rows of pale green clumps, a young tree; tall dark yews under the windows beside the entrance; three more young trees out on the grass
    lay(k, land, BENDS, [[41.6, 64], [58.6, 64], [58.6, 121], [39.8, 121]], STRAW, 0.05, 15.6); lay(k, land, BENDS, [[41.6, 64], [51.4, 64], [51.4, 121], [39.8, 121]], EARTH, 0.09, 8.2); each(10, function (n) { var b = 66.5 + n * 5.5; tuft(k, 49.4 + 0.5 * k.rnd(), land(49, b) - 0.05, -b, 1.75 + 0.3 * k.rnd(), 1.8 + 0.35 * k.rnd()); if (n % 2) plants(k, 44.6 + k.rnd(), land(45, b) - 0.1, -b - 2, 1.6, 2, 10, 1.4, DARKS); });
    young(k, 55.4, 3.2, -76, 15, 2.7); young(k, 79, 3.2, -130, 10.6, 2.3); young(k, 170, 3.2, -105.5, 15, 2.3); young(k, 160.7, 3, -59, 13.2, 2.1);
    [[69.8, 142.2, 5, 8], [77.2, 143.4, 4.2, 7.6], [82.8, 143.2, 3.8, 7.9], [180.6, 149, 1.8, 3.6]].forEach(function (p) { yew(k, p[0], 3.15, -p[1], p[2], p[3]); }); [[190.2, 141.6], [189.7, 135.6], [189.2, 129.4], [188.7, 122.8]].forEach(function (p, n) { yew(k, p[0], 3.15, -p[1], 1.6 + (n % 2) * 0.25, 2.1 + (n % 3) * 0.2, 1); });
    slant(k, D, E, function () { k.box(14.8, 15.9, 4.8, 6, -0.05, 0.13, PANEL); }); k.spot("tree", 139, -113, { kind: "maple", h: 28, y: 3.2 });
    // a round planter in the middle of the ring, slabs over the vaults in the front lawn, a yellow hydrant
    k.fine(4.8, function () { k.lathe([[4.3, 3], [4.3, 4.55], [4.05, 4.75], [3.6, 4.75]], 117.5, -65.6, CHEEK, { n: 14 }); }); yew(k, 117.5, 4.2, -65.6, 3.6, 2.6, 0, GREENS);
    [[[102.1, 7.1], [106.8, 5.6], [107.7, 9.6], [102.7, 11.2], 0.84, 1], [[85.1, 25.3], [94.6, 25.1], [94.5, 31.5], [84.9, 31.4], 1.66, 0], [[104.3, 26.7], [109.2, 25.7], [110.1, 30.1], [105.3, 30.9], 1.66, 1]].forEach(function (p, n) {
      var q = p.slice(0, 4), t = p[4]; function on(x, z, y) { var e = [0, 1].map(function (i) { return (q[0][i] * (1 - x) + q[1][i] * x) * (1 - z) + (q[3][i] * (1 - x) + q[2][i] * x) * z; }); return [e[0], y, -e[1]]; } function flatly(x0, x1, z0, z1, y, m) { k.face(on(x0, z0, y), on(x1, z0, y), on(x1, z1, y), on(x0, z1, y), m); }
      k.fine(5.1, function () { flatly(0, 1, 0, 1, t, CHEEK); [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]].forEach(function (e) { k.face(on(e[0], e[1], t - 1.3), on(e[2], e[3], t - 1.3), on(e[2], e[3], t), on(e[0], e[1], t), CHEEK); }); });
      if (p[5]) { k.fine(5.6 + n * 0.1, function () { flatly(0.13, 0.86, 0.17, 0.86, t + 0.03, GRATE); }); k.group(function () { each(7, function (i) { var x = 0.13 + 0.73 * (i + 1) / 8; flatly(x - 0.006, x + 0.006, 0.17, 0.86, t + 0.045, RAILING); }); flatly(0.13, 0.86, 0.6, 0.625, t + 0.05, IRON); }); }
    });
    k.fine(3.1, function () { var y = land(129.5, 13); k.lathe([[0.46, y - 0.2], [0.46, y + 0.2], [0.33, y + 0.26], [0.33, y + 1.5], [0.42, y + 1.56], [0.42, y + 1.75], [0.32, y + 2.1], [0.1, y + 2.3], [0.1, y + 2.45], [0, y + 2.46]], 129.5, -13, HYDRANT, { n: 6 }); k.rod([128.9, y + 1.25, -13], [130.1, y + 1.25, -13], 0.17, HYDRANT, { n: 4 }); k.rod([129.5, y + 1.2, -13], [129.5, y + 1.2, -12.4], 0.22, HYDRANT, { n: 5 }); });

    // lanterns on black posts; who is about
    post(k, 75.8, land(75.8, 58.4), -58.4, 15, 1.35); post(k, 157.2, land(157, 41.6), -41.6, 13.6, 1.1); post(k, 111.6, 3.2, -101, 14.5, 1.3);
    [[66, 40, 184, "walk"], [69.4, 71, 4, "walk"], [60, 116, 40, "talk"], [140.8, 20.6, 208, "walk"], [118, 98, 262, "walk"]].forEach(function (p) { k.spot("person", p[0], -p[1], { y: (p[0] > 133 && p[1] < 30 ? flat(0, p[1]) : land(p[0], p[1])) + 0.09, turn: p[2], pose: p[3] }); });
  });
})();
