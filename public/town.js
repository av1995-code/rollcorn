// Iowa City, out past the stands: how every building, monument, tree and car is put together, and how it is drawn.
// Each one is a solid model made here out of walls, windows, signs and so on. No pictures are loaded. The light on them, from
// every window, sign and lamp, is worked out ahead of time by tools/bake_town.js and kept in town-light.js.
//
// A model is written in FEET, as you stand on the sidewalk facing it: u runs left to right, y up, and o out toward you. The
// front wall stands at o = 0, the building goes back from there (o below 0), and awnings and signs come forward (o above 0).
(function () {
  "use strict";
  var ROOT = typeof window !== "undefined" ? window : globalThis;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mulv(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function unit(a) { var l = len(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; }
  function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function hyp(x, y, z) {                                  // Math.hypot, sum for sum as Chrome does it, but many times faster (and the same in every browser)
    x = Math.abs(x); y = Math.abs(y); z = Math.abs(z); var m = x > y ? x : y, a, b, s, c; if (z > m) m = z; if (!(m > 0)) return x + y + z; a = x / m; s = a * a; a = y / m; a = a * a; b = s + a; c = b - s - a; s = b; a = z / m; return Math.sqrt(s + (a * a - c)) * m;
  }
  function random(seed) { var a = seed | 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function word(s) { for (var h = 2166136261, i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; }
  function hex(h) {                                        // "#8a3b2c", as printed on a paint chip, to light reflected
    if (typeof h !== "string") return h.slice(); var n = parseInt(h.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  }

  // ---------- what things are made of. Each gives the shader a number and three settings, 0 to 255
  function mat(id, c, a, b, d, power, more) { c = hex(c); var m = { id: id, c: c, a: clamp(Math.round(a || 0), 0, 255), b: clamp(Math.round(b || 0), 0, 255), d: clamp(Math.round(d || 0), 0, 255), e: power || 0, alb: c, emit: power ? mulv(c, power) : null }; for (var k in more) m[k] = more[k]; return m; }
  var OF = {
    paint: function (c, o) { o = o || {}; return mat(0, c, 255 * (o.rough === undefined ? 0.8 : o.rough), 255 * (o.grime === undefined ? 0.35 : o.grime), 255 * (o.metal || 0)); },      // paint, plaster, plain concrete
    brick: function (c, o) { o = o || {}; return mat(1, c, 200 * (o.h || 0.222), Math.round(15 * (o.mortar === undefined ? 0.5 : o.mortar)) * 16 + (o.stack ? 8 : 0) + clamp(Math.round((o.long || 3) - 2), 0, 7), 255 * (o.vary === undefined ? 0.5 : o.vary)); },      // h: one course, feet; long: times as long as tall (3; thin Roman brick is 6 to 9); stack: joints in straight lines; mortar 0 dark to 1 pale; vary: how mixed the bricks are
    stone: function (c, o) { o = o || {}; return mat(2, c, 40 * (o.h || 1.1), 40 * (o.long || 2), 255 * (o.relief === undefined ? 0.35 : o.relief)); },      // cut blocks: h tall, long times as wide; relief 1 is rock-faced
    boards: function (c, o) { o = o || {}; return mat(3, c, 100 * (o.h || 0.42), o.up ? 255 : 0, 255 * (o.wear === undefined ? 0.3 : o.wear)); },      // clapboard, or upright boards
    shingle: function (c, o) { o = o || {}; return mat(4, c, 100 * (o.h || 0.5), 255 * (o.vary === undefined ? 0.5 : o.vary), 0); },
    metal: function (c, o) { o = o || {}; return mat(5, c, 40 * (o.rib || 0), 255 * (o.rough === undefined ? 0.45 : o.rough), o.across ? 255 : 0); },      // rib: feet between ribs, 0 for flat sheet
    light: function (c, power, o) { o = o || {}; return mat(8, c, o.blink || 0, 0, 0, power === undefined ? 2 : power); },      // gives light; power 1 is about as bright as a lit ceiling
    cloth: function (c, o) { o = o || {}; return mat(9, c, 255 * (o.through === undefined ? 0.35 : o.through), 0, 0, 0, { two: true }); },
    leaf: function (c, o) { o = o || {}; return mat(12, c, 255 * (o.sway === undefined ? 0.4 : o.sway), 255 * (o.vary === undefined ? 0.5 : o.vary), { broad: 0, small: 1, needle: 2, dense: 3 }[o.kind || "dense"], 0, { two: true, thin: true }); },      // each card shows a spray of leaves. kind: broad (maple, oak), small (locust), needle, dense (bushes, ivy)
    pave: function (c, o) { o = o || {}; return mat(13, c, { slab: 0, brick: 1, asphalt: 2, cobble: 3, gravel: 4 }[o.kind || "slab"] * 40, 40 * (o.size || 4), 0); },
    grass: function (c, o) { o = o || {}; return mat(14, c || "#4d5a2c", 255 * (o.leaves || 0), 0, 0); },      // leaves: how many have fallen on it
    bronze: function (c, o) { o = o || {}; return mat(15, c, 255 * (o.rough === undefined ? 0.4 : o.rough), 255 * (o.patina || 0), 255); },      // any polished or weathered metal
    gold: function () { return mat(15, "#d9a53a", 60, 0, 255); },
    water: function () { return mat(16, "#0b1216", 0, 0, 0); },
    glaze: function (c, o) { o = o || {}; return mat(17, c || "#1c2226", 20 * (o.bay || 5), 16 * (o.floor || 13), 255 * (o.lit === undefined ? 0.45 : o.lit), 0, { emit: mulv([1, 0.82, 0.58], 0.30 * (o.lit === undefined ? 0.45 : o.lit)) }); },      // a wall of glass: bays and floors in feet, and how many rooms are lit
    car: function (c) { return mat(18, c || "#8a8d90", c ? 0 : 1, 0, 0); },      // leave the color out and each car on the street gets its own
    // What people wear, and their skin and hair: the color is picked for each person. part: shirt pants skin hair coat shoes. limb: 1 left leg, 2 right leg, 3 left arm, 4 right arm (these swing when walking), loose: 0 to 1, how much
    dye: function (part, o) { o = o || {}; var n = { shirt: 0, pants: 1, skin: 2, hair: 3, coat: 4, shoes: 5 }[part]; return mat(19, "#bcbcbc", n, o.limb || 0, 255 * (o.loose === undefined ? 1 : o.loose), 0, { alb: [[0.3, 0.25, 0.2], [0.09, 0.1, 0.13], [0.42, 0.25, 0.17], [0.05, 0.04, 0.03], [0.14, 0.12, 0.08], [0.1, 0.1, 0.1]][n] }); }
  };
  var ROOMS = { bar: 0, tavern: 1, diner: 2, kitchen: 3, cafe: 4, books: 5, grocery: 6, lobby: 7 };      // what can be seen through a shop window
  var ROOMLIGHT = [[1.0, 0.52, 0.22], [1.0, 0.46, 0.16], [1.0, 0.70, 0.40], [1.0, 0.78, 0.50], [1.0, 0.66, 0.36], [1.0, 0.72, 0.42], [1.0, 0.90, 0.72], [1.0, 0.72, 0.40]];
  function pane(w, h, seed, kind, level, hue) { return { id: 6, raw: [w / 64, h / 64, hue], a: seed & 255, b: kind, d: clamp(Math.round(level * 85), 0, 255), e: 0, alb: [0.02, 0.02, 0.02], emit: level > 0 ? mulv(hue < 0.72 ? [1, 0.62, 0.32] : [0.80, 0.90, 1], level * 0.34) : null }; }
  function shopPane(w, h, d, scene, seed, level) { return { id: 7, raw: [w / 128, h / 32, d / 64], a: scene * 16 + (seed & 15), b: seed >> 4 & 255, d: clamp(Math.round(level * 85), 0, 255), e: 0, alb: [0.02, 0.02, 0.02], emit: level > 0 ? mulv(ROOMLIGHT[scene], level * 0.62) : null }; }

  // ---------- letters bent out of one glass tube. x 0 to 8, y 0 to 9; ~ is a curve
  var TUBE = {
    A: "00 49 80|13 73", B: "00 09|~09 59 78 76 55 05|~05 65 83 81 60 00", C: "~87 69 29 07 02 20 60 82", D: "00 09|~09 49 87 82 40 00", E: "80 00 09 89|05 65", F: "00 09 89|05 65", G: "~87 69 29 07 02 20 60 82|82 84 54", H: "00 09|80 89|05 85", I: "40 49",
    J: "79 73|~73 70 40 10 03", K: "00 09|89 04|35 80", L: "09 00 80", M: "00 09 44 89 80", N: "00 09 80 89", O: "~40 71 84 85 78 49 18 05 04 11 40", P: "00 09|~09 69 88 86 64 04", Q: "~40 71 84 85 78 49 18 05 04 11 40|53 90", R: "00 09|~09 69 88 86 64 04|44 80",
    S: "~88 69 29 08 06 25 54 83 81 60 20 01", T: "09 89|49 40", U: "~09 04 01 30 50 81 84 89", V: "09 40 89", W: "09 20 45 60 89", X: "00 89|09 80", Y: "09 45 89|45 40", Z: "09 89 00 80", "&": "~80 26 18 39 58 56 13 11 30 50 73", "'": "49 37", ".": "40 41", "-": "24 64", "!": "49 43|41 40",
    0: "~40 71 84 85 78 49 18 05 04 11 40", 1: "27 49 40", 2: "~08 29 69 87 65 00|00 80", 3: "~08 39 78 76 45|~45 85 82 50 01", 4: "60 69 03 83", 5: "89 19 05|~05 55 84 82 50 01", 6: "~78 49 07 02 30 60 83 65 05", 7: "09 89 30", 8: "~45 08 29 69 88 45 01 30 50 81 45", 9: "~10 50 82 87 59 29 06 24 84"
  };
  function curve(p, n) {                                   // a smooth line through these points
    var o = [], i, j; for (i = 0; i < p.length - 1; i++) { var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (j = 0; j < n; j++) { var t = j / n, u = t * t, v = u * t; o.push(b.map(function (q, h) { return 0.5 * (2 * q + (c[h] - a[h]) * t + (2 * a[h] - 5 * q + 4 * c[h] - d[h]) * u + (3 * q - a[h] - 3 * c[h] + d[h]) * v); })); } }
    o.push(p[p.length - 1]); return o;
  }

  // ---------- the kit a model is built with
  // Every model has a sheet of its own for its painted signs, just as large as they need. While it is being built they are laid out in the order they come, on a blank sheet of SHEET.w by SHEET.h;
  // then pack() lays them out tightly. SKY is the outline of what is taken so far, as steps from left to right: [x, y, width].
  var SHEET = { w: 4096, h: 4096, jobs: [] }, SKY = [[0, 0, 4096]];
  // A piece of w by h goes where the least of the sheet is lost under it: [x, y], or null if there is no room
  function stow(sky, w, h, wide, tall) {
    var best = null, i, j, x, y, left, lost, u, out;
    for (i = 0; i < sky.length && sky[i][0] + w <= wide; i++) {
      y = 0; for (j = i, left = w; left > 0; left -= sky[j++][2]) y = Math.max(y, sky[j][1]); if (y + h > tall) continue;
      lost = 0; for (j = i, left = w; left > 0; left -= sky[j++][2]) lost += (y - sky[j][1]) * Math.min(left, sky[j][2]);
      u = lost + (y + h) * w; if (!best || u < best.u) best = { u: u, i: i, y: y };
    }
    if (!best) return null; x = sky[best.i][0]; out = sky.slice(0, best.i); out.push([x, best.y + h, w]);
    sky.slice(best.i).forEach(function (s) { var r = s[0] + s[2], l = Math.max(s[0], x + w); if (r > l) out.push([l, s[1], r - l]); });
    sky.length = 0; out.forEach(function (s) { var p = sky[sky.length - 1]; if (p && p[1] === s[1]) p[2] += s[2]; else sky.push(s); });
    return [x, best.y];
  }
  function room4(w, h) { var p = stow(SKY, w + 4, h + 4, SHEET.w, SHEET.h); return p && { x: p[0], y: p[1], w: w, h: h }; }
  // The signs of the model that has just been built, laid out anew from the tallest down on the smallest sheet that holds them; and every corner that shows a piece of one is told where it has gone.
  // Gives the size of that sheet
  function tight(jobs, b) {
    var R = [], area = 0, wide = 0, best = null, hued = b.hued && b.hued(), tones = b.tones || [], N, W, H, w, n, i, p, r, q, x, y, id, at;
    jobs.forEach(function (j) { if (R.indexOf(j.r) < 0) { R.push(j.r); area += (j.r.w + 4) * (j.r.h + 4); wide = Math.max(wide, j.r.w + 4); } }); if (!R.length) return [0, 0];
    N = R.slice().sort(function (p, q) { return q.h - p.h || q.w - p.w || p.y - q.y || p.x - q.x; });
    for (n = 0; n < 10; n++) {
      w = Math.min(SHEET.w, Math.ceil(Math.max(wide, Math.sqrt(area) * (0.7 + n * 0.1)) / 2) * 2); var sky = [[0, 0, w]]; at = []; W = H = 0;
      for (i = 0; i < N.length; i++) { r = N[i]; p = stow(sky, r.w + 4 + r.w % 2, r.h + 4 + r.h % 2, w, SHEET.h); if (!p) break; at.push(p); W = Math.max(W, p[0] + r.w); H = Math.max(H, p[1] + r.h); }
      if (i === N.length && (!best || W * H < best.W * best.H)) best = { W: W, H: H, at: at };
    }
    if (!best) return [SHEET.w, SHEET.h]; W = Math.ceil(best.W / 4) * 4; H = Math.ceil(best.H / 4) * 4; N.forEach(function (r, i) { r.at = best.at[i]; }); r = null;
    function on(r, x, y) { return x > r.x - 1 && y > r.y - 1 && x < r.x + r.w + 1 && y < r.y + r.h + 1; }
    for (i = 0; i < nv; i++) {
      id = hued ? b.Q[i * 4] : tones[VM[i]][4]; if (id !== 10 && id !== 11) continue; x = VT[i * 2] * SHEET.w; y = VT[i * 2 + 1] * SHEET.h;
      if (!r || !on(r, x, y)) { r = null; for (q = 0; q < R.length && !r; q++) if (on(R[q], x, y)) r = R[q]; if (!r) continue; }
      VT[i * 2] = (x - r.x + r.at[0]) / W; VT[i * 2 + 1] = (y - r.y + r.at[1]) / H;
    }
    R.forEach(function (r) { r.x = r.at[0]; r.y = r.at[1]; delete r.at; }); return [W, H];
  }

  // The corners of the model being built stand in long rows of plain numbers, which grow as they are needed and are used again for the next model: with a list of its own for
  // each corner, building took several times as long. VP: where a corner is, VN: which way it is shaded, VT: its place on the material, VQ and VL: the spot and the direction
  // its light is looked up by, VM: its material, VG: the grid that light is shared on, VS: which sampling point that comes to. VI: the triangles, VJ: those that are blended.
  var CAP = 8192, VP = new Float64Array(CAP * 3), VN = new Float64Array(CAP * 3), VT = new Float64Array(CAP * 2), VQ = new Float64Array(CAP * 3), VL = new Float64Array(CAP * 3), VM = new Int32Array(CAP), VG = new Int32Array(CAP), VS = new Int32Array(CAP), nv = 0, VI = new Uint32Array(CAP * 6), ni = 0, VJ = new Uint32Array(1536), nj = 0;
  var XS = new Float64Array(12 * 24), xo = 0, CO = new Float64Array(24), LP = new Float64Array(3072), LN = new Float64Array(3072), LM = new Float64Array(384), RND = new Int32Array(1);      // XS: how what is built now is moved and turned, one inside another; the others are scratch paper
  function wider(a, n) { var b = new a.constructor(Math.max(n, a.length * 2)); b.set(a); return b; }
  function more(n) { CAP = Math.max(CAP * 2, nv + n); VP = wider(VP, CAP * 3); VN = wider(VN, CAP * 3); VT = wider(VT, CAP * 2); VQ = wider(VQ, CAP * 3); VL = wider(VL, CAP * 3); VM = wider(VM, CAP); VG = wider(VG, CAP); VS = wider(VS, CAP); }
  function tri(a, b, c) { if (ni + 3 > VI.length) VI = wider(VI, ni + 3); VI[ni] = a; VI[ni + 1] = b; VI[ni + 2] = c; ni += 3; }

  // The grids the light is shared on: one for each pair of cell and width in use. GB and GD: how big its squares are, GS: the list it shares (two that are the same to a thousandth share one).
  // GH finds a pair, HK HS HI a sampling point (its key, list and number). What an earlier model left in them has a number below g0 or s0, so they never need to be wiped.
  var GC = new Float64Array(256), GW = new Float64Array(256), GB = new Float64Array(256), GD = new Float64Array(256), GS = new Int32Array(256), GH = new Int32Array(1024), ng = 0, g0 = 1, ns = 0, s0 = 1, HK = new Float64Array(16384), HS = new Int32Array(16384), HI = new Int32Array(16384), SS = new Float64Array(7 * 4096), nS = 0;
  function spotOf(c, w) { return (Math.imul(c * 8192 | 0, 0x9E3779B1) ^ Math.imul(w * 8192 | 0, 0x85EBCA6B)) >>> 12; }
  function gridOf(c, w, lists) {
    var m = GH.length - 1, h = spotOf(c, w) & m, g, i, key; while ((g = GH[h] - g0) >= 0) { if (GC[g] === c && GW[g] === w) return g; h = h + 1 & m; }
    if (ng * 2 >= m) { GH = new Int32Array(GH.length * 2); m = GH.length - 1; for (i = 0; i < ng; i++) { h = spotOf(GC[i], GW[i]) & m; while (GH[h]) h = h + 1 & m; GH[h] = g0 + i; } h = spotOf(c, w) & m; while (GH[h]) h = h + 1 & m; }
    if (ng === GC.length) { GC = wider(GC, ng); GW = wider(GW, ng); GB = wider(GB, ng); GD = wider(GD, ng); GS = wider(GS, ng); }
    key = Math.round(c * 1000) * 65536 + Math.round(w * 1000); i = lists.get(key); if (i === undefined) { i = s0 + ns++; lists.set(key, i); }
    GH[h] = g0 + ng; GC[ng] = c; GW[ng] = w; GB[ng] = 1.25 * w * Math.max(1, c / 2.6); GD[ng] = 0.5 * w; GS[ng] = i; return ng++;
  }
  // Which sampling point of the light each corner uses: near ones facing the same way share, if they were built on the same size of
  // grid. The three directions are weighed a hair apart: sines differ in their last digit from one browser to the next, and a face
  // at exactly 45 degrees has to go the same way in all of them or the traced light would not fit.
  function gather() {                                      // a few hundred corners at a time: the engine only makes a function fast that is called again and again
    var n = nv, size = 16384, i; nS = 0; while (size < n * 1.5) size *= 2; if (size > HK.length) { HK = new Float64Array(size); HS = new Int32Array(size); HI = new Int32Array(size); } if (n * 7 > SS.length) SS = new Float64Array(n * 7);
    for (i = 0; i < n; i += 256) meet(i, Math.min(n, i + 256), size - 1, s0); for (i = 0; i < nS; i += 256) settle(i, Math.min(nS, i + 256)); s0 += ns; g0 += ng; ns = ng = 0;
  }
  function meet(i, n, m, first) {
    var j = i * 3, g, last = -1, big = 1, dep = 1, list = 0, x, y, z, a, b, c, ax, ay, az, key, h, s, o = -1, top = nS, px = NaN, py = 0, pz = 0, pa = 0, pb = 0, pc = 0, Q = VQ, L = VL, G = VG, V = VS, K = HK, W = HS, I = HI, S = SS;
    for (; i < n; i++, j += 3) {
      g = G[i]; x = Q[j]; y = Q[j + 1]; z = Q[j + 2]; a = L[j]; b = L[j + 1]; c = L[j + 2]; if (x === px && y === py && z === pz && a === pa && b === pb && c === pc && g === last) { V[i] = V[i - 1]; S[o] += x; S[o + 1] += y; S[o + 2] += z; S[o + 3] += a; S[o + 4] += b; S[o + 5] += c; S[o + 6] += 1; continue; }      // the corners of a small face all ask for the same spot
      if (g !== last) { last = g; big = GB[g]; dep = GD[g]; list = GS[g]; } px = x; py = y; pz = z; pa = a; pb = b; pc = c; ax = Math.abs(a) + 0.0009; ay = Math.abs(b) + 0.0005; az = Math.abs(c);
      key = ((Math.floor((x + 0.01371) / (ax > ay && ax > az ? dep : big)) + 1024) * 4096 + Math.floor((y + 0.02113) / (ay >= ax && ay > az ? dep : big)) + 1024) * 4096 + Math.floor((z + 0.00731) / (az >= ax && az >= ay ? dep : big)) + 2048;
      key = ((key * 8 + Math.floor(a * 1.9 + 0.513) + 3) * 8 + Math.floor(b * 1.9 + 0.513) + 3) * 8 + Math.floor(c * 1.9 + 0.513) + 3; if (key !== key) key = -1e300;
      h = Math.imul(key | 0, 0x9E3779B1) ^ Math.imul(key / 16777216 | 0, 0x85EBCA6B) ^ Math.imul(list, 0x27D4EB2F); h = (h ^ h >>> 15) & m;
      while ((s = W[h]) >= first && (s !== list || K[h] !== key)) h = h + 1 & m;
      if (s >= first) { V[i] = o = I[h]; o *= 7; S[o] += x; S[o + 1] += y; S[o + 2] += z; S[o + 3] += a; S[o + 4] += b; S[o + 5] += c; S[o + 6] += 1; }
      else { W[h] = list; K[h] = key; V[i] = I[h] = o = top++; o *= 7; S[o] = 0 + x; S[o + 1] = 0 + y; S[o + 2] = 0 + z; S[o + 3] = 0 + a; S[o + 4] = 0 + b; S[o + 5] = 0 + c; S[o + 6] = 1; }
    }
    nS = top;
  }
  function settle(i, n) { var S = SS, o = i * 7, s, a, b, c; for (; i < n; i++, o += 7) { s = S[o + 6]; S[o] /= s; S[o + 1] /= s; S[o + 2] /= s; a = S[o + 3]; b = S[o + 4]; c = S[o + 5]; s = Math.sqrt(a * a + b * b + c * c); if (s > 1e-9) { S[o + 3] = a / s; S[o + 4] = b / s; S[o + 5] = c / s; } else { S[o + 3] = 0; S[o + 4] = 1; S[o + 5] = 0; } } }      // the middle of each, and the way it faces
  var RING = []; function ring(n) { var r = RING[n], j, g; if (!r) { r = RING[n] = new Float64Array(n * 2 + 2); for (j = 0; j <= n; j++) { g = j / n * 6.2832; r[j * 2] = Math.cos(g); r[j * 2 + 1] = Math.sin(g); } } return r; }      // the corners of a ring of n
  var SIDES = Object.create(null); function sides(o) { var w = o.skip || "", n = SIDES[w], s; if (n === undefined) { s = " " + w + " "; n = 0; ["front", "back", "left", "right", "top", "bottom"].forEach(function (q, i) { if (s.indexOf(" " + q + " ") >= 0) n |= 1 << i; }); SIDES[w] = n; } return o.all ? n : n | 2; }      // the sides of a box to leave out, one bit each

  function Kit(name, size) {
    var k = { name: name, w: size.w, h: size.h, d: size.d }, mats = [], wide = 1, cell = size.cell || 2.6, tones = [], thins = [], greens = [], lists = new Map(), gc = 0, gw = 0, gn = 0, i0;
    var lights = [], halos = [], spots = [], smokes = [], panes = [];
    nv = ni = nj = xo = 0; for (i0 = 0; i0 < 12; i0++) XS[i0] = i0 % 4 ? 0 : 1; g0 += ng; s0 += ns; ng = ns = 0; RND[0] = word(name);
    function rnd() { var a = RND[0] + 0x6D2B79F5 | 0, t = Math.imul(a ^ a >>> 15, 1 | a); RND[0] = a; t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }      // as random(word(name))
    k.rnd = rnd; k.hex = hex; k.of = OF; k.lerp = lerp; k.clamp = clamp; k.unit = unit; k.curve = curve;
    k.pick = function (a) { return a[Math.floor(rnd() * a.length)]; }; k.between = function (a, b) { return a + (b - a) * rnd(); };
    function pt(p) { var X = XS, i = xo, a = p[0], b = p[1], c = p[2]; return [X[i] * a + X[i + 3] * b + X[i + 6] * c + X[i + 9], X[i + 1] * a + X[i + 4] * b + X[i + 7] * c + X[i + 10], X[i + 2] * a + X[i + 5] * b + X[i + 8] * c + X[i + 11]]; }
    function dr(p) { var X = XS, i = xo, a = p[0], b = p[1], c = p[2], x = X[i] * a + X[i + 3] * b + X[i + 6] * c, y = X[i + 1] * a + X[i + 4] * b + X[i + 7] * c, z = X[i + 2] * a + X[i + 5] * b + X[i + 8] * c, l = Math.sqrt(x * x + y * y + z * z); return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0]; }
    function put(p, at) { var X = XS, i = xo, a = p[0], b = p[1], c = p[2]; CO[at] = X[i] * a + X[i + 3] * b + X[i + 6] * c + X[i + 9]; CO[at + 1] = X[i + 1] * a + X[i + 4] * b + X[i + 7] * c + X[i + 10]; CO[at + 2] = X[i + 2] * a + X[i + 5] * b + X[i + 8] * c + X[i + 11]; }
    k.point = pt;
    // Move, turn (degrees, about the upright: + swings the front to the viewer's right), lean (forward), roll (clockwise) or resize everything built inside fn.
    k.at = function (m, fn) {
      var w = xo, X = XS, a = (m.turn || 0) * Math.PI / 180, b = (m.lean || 0) * Math.PI / 180, c = -(m.roll || 0) * Math.PI / 180, s = m.scale || 1, sv = typeof s === "number" ? [s, s, s] : s, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
      function rot(v) { var u = v[0] * cc - v[1] * sc, y = v[0] * sc + v[1] * cc, o = v[2], y2 = y * cb - o * sb, o2 = y * sb + o * cb; return [u * ca + o2 * sa, y2, -u * sa + o2 * ca]; }
      var U = rot([sv[0], 0, 0]), Y = rot([0, sv[1], 0]), O = rot([0, 0, sv[2]]), t = m.at || [0, 0, 0];
      if (w + 24 > X.length) X = XS = wider(X, w + 24); function ap(v, at) { var p = v[0], q = v[1], r = v[2], i; for (i = 0; i < 3; i++) X[at + i] = X[w + i] * p + X[w + 3 + i] * q + X[w + 6 + i] * r; }
      ap(U, w + 12); ap(Y, w + 15); ap(O, w + 18); ap(t, w + 21); for (var e = 0; e < 3; e++) X[w + 21 + e] += X[w + 9 + e]; xo = w + 12; fn(k); xo = w;
    };
    // Work on one side of the building's body as though it were the front: "left", "right" or "back". fn gets that side's length.
    k.side = function (which, fn) { var D = k.d, W = k.w; if (which === "left") k.at({ at: [0, 0, -D], turn: -90 }, function () { fn(D); }); else if (which === "right") k.at({ at: [W, 0, 0], turn: 90 }, function () { fn(D); }); else if (which === "back") k.at({ at: [W, 0, -D], turn: 180 }, function () { fn(W); }); else fn(W); };
    // Small things built inside share their light, which keeps the light file small.
    k.group = function (fn) { var was = wide; wide = 2.64; fn(k); wide = was; };
    k.fine = function (c, fn) { var was = cell; cell = c; fn(k); cell = was; };

    function grid() { if (cell === gc && wide === gw) return gn; gc = cell; gw = wide; return gn = gridOf(cell, wide, lists); }      // the grid that corners built now share their light on
    function use(m) { var i = m.ix; if (i === undefined || mats[i] !== m) { i = m.ix = mats.length; mats.push(m); tones.push(tone(m)); } return i; }      // its color is taken down at its first use: a model may change it for the tracer at the end
    function vert(p, n, uv, m, q, nl) {
      if (nv === CAP) more(1); var i = nv++, j = i * 3; if (!q) q = p; if (!nl) nl = n; VP[j] = p[0]; VP[j + 1] = p[1]; VP[j + 2] = p[2]; VN[j] = n[0]; VN[j + 1] = n[1]; VN[j + 2] = n[2]; VT[i * 2] = uv[0]; VT[i * 2 + 1] = uv[1];
      VQ[j] = q[0]; VQ[j + 1] = q[1]; VQ[j + 2] = q[2]; VL[j] = nl[0]; VL[j + 1] = nl[1]; VL[j + 2] = nl[2]; VG[i] = grid(); VM[i] = use(m); return i;
    }
    function main(n) { var a = Math.abs(n[0]), b = Math.abs(n[1]), c = Math.abs(n[2]); return b >= a && b >= c ? [0, n[1] > 0 ? 1 : -1, 0] : a > c ? [n[0] > 0 ? 1 : -1, 0, 0] : [0, 0, n[2] > 0 ? 1 : -1]; }      // leaves need only know roughly which way they face
    function along(p, n) { if (Math.abs(n[1]) > 0.94) return [p[0], p[2]]; var t = unit(cross([0, 1, 0], n)), b = cross(n, t); return [dot(p, t), dot(p, b)]; }      // where a point is on its own surface, in feet
    k.vert = function (p, n, m, uv, flat) {                // for shapes of your own: a corner (n: how it is shaded; flat: which way the surface really faces, when n is tilted to look like a bump), then
      if (nv === CAP) more(1); var X = XS, e = xo, i = nv++, j = i * 3, a = p[0], b = p[1], c = p[2], x0 = X[e], x1 = X[e + 1], x2 = X[e + 2], x3 = X[e + 3], x4 = X[e + 4], x5 = X[e + 5], x6 = X[e + 6], x7 = X[e + 7], x8 = X[e + 8], x = x0 * a + x3 * b + x6 * c + X[e + 9], y = x1 * a + x4 * b + x7 * c + X[e + 10], z = x2 * a + x5 * b + x8 * c + X[e + 11], n0, n1, n2, l, t0, t1, t2;
      VP[j] = VQ[j] = x; VP[j + 1] = VQ[j + 1] = y; VP[j + 2] = VQ[j + 2] = z; a = n[0]; b = n[1]; c = n[2]; n0 = x0 * a + x3 * b + x6 * c; n1 = x1 * a + x4 * b + x7 * c; n2 = x2 * a + x5 * b + x8 * c; l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2); if (l > 1e-9) { n0 /= l; n1 /= l; n2 /= l; } else { n0 = 0; n1 = 1; n2 = 0; } VN[j] = n0; VN[j + 1] = n1; VN[j + 2] = n2;
      if (flat) { a = flat[0]; b = flat[1]; c = flat[2]; n0 = x0 * a + x3 * b + x6 * c; n1 = x1 * a + x4 * b + x7 * c; n2 = x2 * a + x5 * b + x8 * c; l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2); if (l > 1e-9) { n0 /= l; n1 /= l; n2 /= l; } else { n0 = 0; n1 = 1; n2 = 0; } } VL[j] = n0; VL[j + 1] = n1; VL[j + 2] = n2;
      if (uv) { VT[i * 2] = uv[0]; VT[i * 2 + 1] = uv[1]; } else if (Math.abs(n1) > 0.94) { VT[i * 2] = x; VT[i * 2 + 1] = z; } else { t0 = 1 * n2 - 0 * n1; t1 = 0 * n0 - 0 * n2; t2 = 0 * n1 - 1 * n0; l = Math.sqrt(t0 * t0 + t1 * t1 + t2 * t2); if (l > 1e-9) { t0 /= l; t1 /= l; t2 /= l; } else { t0 = 0; t1 = 1; t2 = 0; } VT[i * 2] = x * t0 + y * t1 + z * t2; VT[i * 2 + 1] = x * (n1 * t2 - n2 * t1) + y * (n2 * t0 - n0 * t2) + z * (n0 * t1 - n1 * t0); }      // as along(p, n)
      VG[i] = grid(); VM[i] = use(m); return i;
    };
    k.tri = function (a, b, c) { tri(a, b, c); };                                                          // the triangles between corners, anticlockwise from outside

    // Four corners, anticlockwise as seen from outside, starting lower left. o: uv (four pairs), cell, blend, noLight
    function quad(ia, ib, ic, id, m, o) {                  // the same, for corners that have been moved to their place: where in CO each begins
      var K = CO, ax = K[ia], ay = K[ia + 1], az = K[ia + 2], bx = K[ib], by = K[ib + 1], bz = K[ib + 2], cx = K[ic], cy = K[ic + 1], cz = K[ic + 2], dx = K[id], dy = K[id + 1], dz = K[id + 2];
      var ex = bx - ax, ey = by - ay, ez = bz - az, fx = dx - ax, fy = dy - ay, fz = dz - az, gx = cx - bx, gy = cy - by, gz = cz - bz, hx = cx - dx, hy = cy - dy, hz = cz - dz, nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, l = Math.sqrt(nx * nx + ny * ny + nz * nz), px, py, pz, qx, qy, qz;
      if (l < 1e-7) { px = ax - bx; py = ay - by; pz = az - bz; nx = gy * pz - gz * py; ny = gz * px - gx * pz; nz = gx * py - gy * px; l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-7) { px = dx - cx; py = dy - cy; pz = dz - cz; qx = bx - cx; qy = by - cy; qz = bz - cz; nx = py * qz - pz * qy; ny = pz * qx - px * qz; nz = px * qy - py * qx; l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-9) return; } }
      if (l > 1e-9) { nx /= l; ny /= l; nz /= l; } else { nx = 0; ny = 1; nz = 0; }
      var g = o && o.cell || cell, uv = o ? o.uv : null, la = Math.max(Math.sqrt(ex * ex + ey * ey + ez * ez), Math.sqrt(hx * hx + hy * hy + hz * hz)), lb = Math.max(Math.sqrt(fx * fx + fy * fy + fz * fz), Math.sqrt(gx * gx + gy * gy + gz * gz)), na = la > g ? Math.ceil(la / g - 1e-6) : 1, nb = lb > g ? Math.ceil(lb / g - 1e-6) : 1, i, j;
      // A face of one cell has one light for the whole of it, unless it is long: then each end has its own. And a big face is no small thing, even when it is built inside k.group: it shares only with what is right beside it. (Odd numbers on purpose: no two browsers may disagree about which side of the line a face falls.)
      var was = wide, thin = Math.min(la, lb), long = was > 1 ? thin > 1.5137 ? 3.0137 : thin > 0.5137 ? 4.0137 : 1e9 : thin > 1.0137 ? 4.0137 : 1e9, ea = na > 1 ? 0.12 / na : la > long ? 0.2 : 0.5, eb = nb > 1 ? 0.12 / nb : lb > long ? 0.2 : 0.5, gr, mi = use(m), from = nv, n = (na + 1) * (nb + 1), flat = Math.abs(ny) > 0.94;
      if (was > 1 && thin > 1.5137) { wide = 0.4; gr = grid(); wide = was; } else gr = grid(); if (nv + n > CAP) more(n);
      var P = VP, N = VN, T = VT, Q = VQ, L = VL, M = VM, G = VG, v = nv, w = v * 3, s, t, si, ti, u0 = 0, u1 = 0, u2 = 0, u3 = 0, v0 = 0, v1 = 0, v2 = 0, v3 = 0, tx = 0, ty = 0, tz = 0, sx = 0, sy = 0, sz = 0, x, y, z, r, q, ea2 = 1 - ea, eb2 = 1 - eb;
      if (uv) { u0 = uv[0][0]; v0 = uv[0][1]; u1 = uv[1][0]; v1 = uv[1][1]; u2 = uv[2][0]; v2 = uv[2][1]; u3 = uv[3][0]; v3 = uv[3][1]; }
      else if (!flat) { tx = 1 * nz - 0 * ny; ty = 0 * nx - 0 * nz; tz = 0 * ny - 1 * nx; l = Math.sqrt(tx * tx + ty * ty + tz * tz); if (l > 1e-9) { tx /= l; ty /= l; tz /= l; } else { tx = 0; ty = 1; tz = 0; } sx = ny * tz - nz * ty; sy = nz * tx - nx * tz; sz = nx * ty - ny * tx; }      // as along(p, n)
      for (j = 0; j <= nb; j++) for (t = j / nb, ti = t < eb ? eb : t > eb2 ? eb2 : t, i = 0; i <= na; i++, v++, w += 3) {
        s = i / na; si = s < ea ? ea : s > ea2 ? ea2 : s;
        q = ax + ex * s; r = dx + hx * s; P[w] = x = q + (r - q) * t; q = ay + ey * s; r = dy + hy * s; P[w + 1] = y = q + (r - q) * t; q = az + ez * s; r = dz + hz * s; P[w + 2] = z = q + (r - q) * t; N[w] = L[w] = nx; N[w + 1] = L[w + 1] = ny; N[w + 2] = L[w + 2] = nz; G[v] = gr; M[v] = mi;
        if (uv) { q = u0 + (u1 - u0) * s; r = u3 + (u2 - u3) * s; T[v * 2] = q + (r - q) * t; q = v0 + (v1 - v0) * s; r = v3 + (v2 - v3) * s; T[v * 2 + 1] = q + (r - q) * t; } else if (flat) { T[v * 2] = x; T[v * 2 + 1] = z; } else { T[v * 2] = x * tx + y * ty + z * tz; T[v * 2 + 1] = x * sx + y * sy + z * sz; }
        q = ax + ex * si; r = dx + hx * si; Q[w] = q + (r - q) * ti; q = ay + ey * si; r = dy + hy * si; Q[w + 1] = q + (r - q) * ti; q = az + ez * si; r = dz + hz * si; Q[w + 2] = q + (r - q) * ti;
      }
      nv = v; var blend = o && o.blend, at = blend ? nj : ni, X = blend ? VJ : VI, ends = at + na * nb * 6; if (ends > X.length) { X = wider(X, ends); if (blend) VJ = X; else VI = X; }
      for (j = 0; j < nb; j++) for (i = 0; i < na; i++) { v = from + j * (na + 1) + i; X[at] = v; X[at + 1] = v + 1; X[at + 2] = v + na + 2; X[at + 3] = v; X[at + 4] = v + na + 2; X[at + 5] = v + na + 1; at += 6; }
      // The flat strips of small things (rails, cords, bars) are noted as the rods are (see k.loft), as a number below 0: those fade out when they get too thin to draw.
      x = ni; if (blend) nj = at; else ni = at; if (!bar && (wide < 2 || body) || thin >= 0.31 || Math.max(la, lb) < thin * 6) return; if (name === "park-201" && ay > 134) ni = x; else thins.push(from, nv - from, -thin / 2);      // (the top joint of park-201 hung in the air four feet above its wall)
    }
    function face(a, b, c, d, m, o) { put(a, 0); put(b, 3); put(c, 6); put(d, 9); quad(0, 3, 6, 9, m, o); }
    var body = 0, bar = 0; k.face = face;
    // A box between two corners. skip: any of "front back left right top bottom"; the back is left out unless you say all: true.
    k.box = function (u0, u1, y0, y1, o0, o1, m, o) {
      var x = Math.abs(u1 - u0), y = Math.abs(y1 - y0), z = Math.abs(o1 - o0), mid = Math.max(Math.min(x, y), Math.min(Math.max(x, y), z)), was = body, had = bar, s, t, K = CO, X = XS, i = xo, e; bar = mid < 0.31 && Math.max(x, y, z) > mid * 6 ? 1 : 0; body = bar ? 0 : 1;
      o = o || {}; s = sides(o); if (u0 > u1) { t = u0; u0 = u1; u1 = t; } if (y0 > y1) { t = y0; y0 = y1; y1 = t; } if (o0 > o1) { t = o0; o0 = o1; o1 = t; }
      if (k.face === face) {                               // its eight corners once: 0 and 3 below at the back, 6 and 9 below in front, 12 to 21 the same above
        for (e = 0; e < 3; e++, i++) { x = X[i] * u0; y = X[i] * u1; z = X[i + 3] * y0; t = X[i + 3] * y1; mid = X[i + 6] * o0; var fr = X[i + 6] * o1, to = X[i + 9]; K[e] = x + z + mid + to; K[e + 3] = y + z + mid + to; K[e + 6] = x + z + fr + to; K[e + 9] = y + z + fr + to; K[e + 12] = x + t + mid + to; K[e + 15] = y + t + mid + to; K[e + 18] = x + t + fr + to; K[e + 21] = y + t + fr + to; }
        if (!(s & 1)) quad(6, 9, 21, 18, m, o); if (!(s & 2)) quad(3, 0, 12, 15, m, o); if (!(s & 4)) quad(0, 6, 18, 12, m, o); if (!(s & 8)) quad(9, 3, 15, 21, m, o); if (!(s & 16)) quad(18, 21, 15, 12, m, o); if (!(s & 32)) quad(0, 3, 9, 6, m, o);
      } else {
        if (!(s & 1)) k.face([u0, y0, o1], [u1, y0, o1], [u1, y1, o1], [u0, y1, o1], m, o); if (!(s & 2)) k.face([u1, y0, o0], [u0, y0, o0], [u0, y1, o0], [u1, y1, o0], m, o);
        if (!(s & 4)) k.face([u0, y0, o0], [u0, y0, o1], [u0, y1, o1], [u0, y1, o0], m, o); if (!(s & 8)) k.face([u1, y0, o1], [u1, y0, o0], [u1, y1, o0], [u1, y1, o1], m, o);
        if (!(s & 16)) k.face([u0, y1, o1], [u1, y1, o1], [u1, y1, o0], [u0, y1, o0], m, o); if (!(s & 32)) k.face([u0, y0, o0], [u1, y0, o0], [u1, y0, o1], [u0, y0, o1], m, o);
      }
      body = was; bar = had;
    };
    // A rounded skin over rows of points: rows[i][j], every row the same length. closed: each row is a loop. caps closes the two ends.
    // sharp: true, or degrees: where the skin turns by more than that (35 when true) the edge is kept, instead of being smoothed over.
    function loft(rows, m, o) {
      o = o || {}; var closed = o.closed !== false, n = rows.length, w = rows[0].length, i, j, R = rows.map(function (r) { return r.map(pt); }), ix = [], mid = R.map(function (r) { return mulv(r.reduce(add, [0, 0, 0]), 1 / w); }), sign = 0, NN = [], a0 = nv * 3;
      for (i = 0; i < n; i++) for (j = 0; j < w; j++) { var l = closed ? R[i][(j + w - 1) % w] : R[i][Math.max(0, j - 1)], r2 = closed ? R[i][(j + 1) % w] : R[i][Math.min(w - 1, j + 1)], dn = R[Math.max(0, i - 1)][j], up = R[Math.min(n - 1, i + 1)][j], nn = unit(cross(sub(r2, l), sub(up, dn))); NN.push(nn); sign += dot(nn, sub(R[i][j], mid[i])); }
      var f = (closed ? sign < 0 : !!o.flip) ? -1 : 1, along2 = 0;
      if (o.sharp) edged(); else {
      for (i = 0; i < n; i++) { var around = 0; if (i) along2 += len(sub(mid[i], mid[i - 1])); for (j = 0; j < w + (closed ? 1 : 0); j++) { var jj = j % w; if (j) around += len(sub(R[i][jj], R[i][(j - 1) % w])); ix.push(vert(R[i][jj], mulv(NN[i * w + jj], f), [around, along2], m)); } }
      var ww = w + (closed ? 1 : 0); for (i = 0; i < n - 1; i++) for (j = 0; j < ww - 1; j++) { var a = ix[i * ww + j], b = ix[i * ww + j + 1], c = ix[(i + 1) * ww + j + 1], d = ix[(i + 1) * ww + j]; if (f > 0) { tri(a, b, c); tri(a, c, d); } else { tri(a, c, b); tri(a, d, c); } } }
      function edged() {                                   // every face has corners of its own here; at each it is smoothed with those neighbors only that lie nearly level with it
        var lim = Math.cos((o.sharp === true ? 35 : o.sharp) * Math.PI / 180) - 1e-4, nc = closed ? w : w - 1, FN = [], i, j, up = [0], ro = [];
        for (i = 0; i < n - 1; i++) { up.push(up[i] + len(sub(mid[i + 1], mid[i]))); for (j = 0; j < nc; j++) { var c = mulv(cross(sub(R[i + 1][(j + 1) % w], R[i][j]), sub(R[i + 1][j], R[i][(j + 1) % w])), f); FN.push({ v: c, n: len(c) > 1e-9 ? unit(c) : null }); } }
        for (i = 0; i < n; i++) { ro.push([0]); for (j = 1; j <= nc; j++) ro[i].push(ro[i][j - 1] + len(sub(R[i][j % w], R[i][j - 1]))); }
        for (i = 0; i < n - 1; i++) for (j = 0; j < nc; j++) {
          var me = FN[i * nc + j], q = []; if (!me.n) continue;
          for (var e = 0; e < 4; e++) { var a = i + (e > 1 ? 1 : 0), b = j + (e === 1 || e === 2 ? 1 : 0), s = [0, 0, 0]; for (var x = a - 1; x <= a; x++) for (var y = b - 1; y <= b; y++) { if (x < 0 || x >= n - 1 || !closed && (y < 0 || y >= nc)) continue; var g = FN[x * nc + (y + nc) % nc]; if (g.n && dot(g.n, me.n) >= lim) s = add(s, g.v); } q.push(vert(R[a][b % w], unit(s), [ro[a][b], up[a]], m)); }
          if (f > 0) { tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } else { tri(q[0], q[2], q[1]); tri(q[0], q[3], q[2]); }
        }
      }
      if (o.caps) [0, n - 1].forEach(function (e) { var nn = unit(sub(mid[e], mid[e ? e - 1 : 1])), c = vert(mid[e], nn, [0, 0], m), q = R[e].map(function (p) { return vert(p, nn, along(p, nn), m); }), turn = R[e].reduce(function (a, p, j) { return a + dot(nn, cross(sub(p, mid[e]), sub(R[e][(j + 1) % w], mid[e]))); }, 0) < 0; for (var j = 0; j < w; j++) if (turn) tri(c, q[(j + 1) % w], q[j]); else tri(c, q[j], q[(j + 1) % w]); });
      if (closed) thick(a0, n, w);
    }
    // How thick a rod or a wire is, noted with its corners (under two inches or so), so that one thinner than a point of the picture can still be drawn as a line. pack hands it on, flight-view.js uses it.
    function thick(a, n, w) {
      var P = VP, end = nv * 3, over = (w >> 1) * 3, i, j, x, y, z, u, v, q, r; for (i = 0; i < n; i++, a += (w + 1) * 3) {
        if (a + w * 3 > end) return; x = P[a] - P[a + over]; y = P[a + 1] - P[a + over + 1]; z = P[a + 2] - P[a + over + 2]; if (x * x + y * y + z * z > 0.11) continue;      // most are far thicker: two corners on opposite sides show it
        x = y = z = r = 0; for (j = a; j < a + w * 3; j += 3) { x += P[j] / w; y += P[j + 1] / w; z += P[j + 2] / w; } for (j = a; j < a + w * 3; j += 3) { u = P[j] - x; v = P[j + 1] - y; q = P[j + 2] - z; r = Math.max(r, u * u + v * v + q * q); } r = Math.sqrt(r); if (r < 0.158) thins.push(a / 3, w + 1, r);
      }
    }
    // The same skin (but for a sharp one), over n rows of w points that stand in LP: nearly every one is made here
    function skin(n, w, closed, flip, m, caps) {
      var R = LP, X = XS, e = xo, x0 = X[e], x1 = X[e + 1], x2 = X[e + 2], x3 = X[e + 3], x4 = X[e + 4], x5 = X[e + 5], x6 = X[e + 6], x7 = X[e + 7], x8 = X[e + 8], x9 = X[e + 9], xa = X[e + 10], xb = X[e + 11], i, j, p = 0, q, a, b, c, x, y, z, sx, sy, sz, iw = 1 / w, sign = 0, l, r, u, d, ax, ay, az, bx, by, bz, a0 = nv * 3;
      if (LN.length < R.length) LN = new Float64Array(R.length); if (n * 3 > LM.length) LM = new Float64Array(n * 6); var NN = LN, M = LM;
      for (i = 0; i < n; i++) { sx = sy = sz = 0; for (j = 0; j < w; j++, p += 3) { a = R[p]; b = R[p + 1]; c = R[p + 2]; R[p] = x = x0 * a + x3 * b + x6 * c + x9; R[p + 1] = y = x1 * a + x4 * b + x7 * c + xa; R[p + 2] = z = x2 * a + x5 * b + x8 * c + xb; sx += x; sy += y; sz += z; } M[i * 3] = sx * iw; M[i * 3 + 1] = sy * iw; M[i * 3 + 2] = sz * iw; }
      for (i = 0, p = 0; i < n; i++) for (j = 0; j < w; j++, p += 3) {
        l = (i * w + (j ? j - 1 : closed ? w - 1 : 0)) * 3; r = (i * w + (j < w - 1 ? j + 1 : closed ? 0 : j)) * 3; d = i ? p - w * 3 : p; u = i < n - 1 ? p + w * 3 : p; ax = R[r] - R[l]; ay = R[r + 1] - R[l + 1]; az = R[r + 2] - R[l + 2]; bx = R[u] - R[d]; by = R[u + 1] - R[d + 1]; bz = R[u + 2] - R[d + 2];
        x = ay * bz - az * by; y = az * bx - ax * bz; z = ax * by - ay * bx; q = Math.sqrt(x * x + y * y + z * z); if (q > 1e-9) { x /= q; y /= q; z /= q; } else { x = 0; y = 1; z = 0; } NN[p] = x; NN[p + 1] = y; NN[p + 2] = z; sign += x * (R[p] - M[i * 3]) + y * (R[p + 1] - M[i * 3 + 1]) + z * (R[p + 2] - M[i * 3 + 2]);
      }
      var f = (closed ? sign < 0 : flip) ? -1 : 1, ww = w + (closed ? 1 : 0), run = 0, round, mi = use(m), gr = grid(), v = nv, from = nv, k3; if (nv + n * ww + (caps ? 2 * w + 2 : 0) > CAP) more(n * ww + 2 * w + 2); var P = VP, N = VN, T = VT, Q = VQ, L = VL, V = VM, G = VG;
      for (i = 0; i < n; i++) {
        round = 0; if (i) { x = M[i * 3] - M[i * 3 - 3]; y = M[i * 3 + 1] - M[i * 3 - 2]; z = M[i * 3 + 2] - M[i * 3 - 1]; run += Math.sqrt(x * x + y * y + z * z); }
        for (j = 0; j < ww; j++, v++) {
          p = (i * w + (j < w ? j : j - w)) * 3; if (j) { q = (i * w + j - 1) * 3; x = R[p] - R[q]; y = R[p + 1] - R[q + 1]; z = R[p + 2] - R[q + 2]; round += Math.sqrt(x * x + y * y + z * z); }
          k3 = v * 3; P[k3] = Q[k3] = R[p]; P[k3 + 1] = Q[k3 + 1] = R[p + 1]; P[k3 + 2] = Q[k3 + 2] = R[p + 2]; N[k3] = L[k3] = NN[p] * f; N[k3 + 1] = L[k3 + 1] = NN[p + 1] * f; N[k3 + 2] = L[k3 + 2] = NN[p + 2] * f; T[v * 2] = round; T[v * 2 + 1] = run; G[v] = gr; V[v] = mi;
        }
      }
      nv = v; if (ni + n * ww * 6 + 6 * w > VI.length) VI = wider(VI, ni + n * ww * 6 + 6 * w); var I = VI, t = ni; for (i = 0; i < n - 1; i++) for (j = 0; j < ww - 1; j++) { a = from + i * ww + j; b = a + 1; d = a + ww; c = d + 1; I[t] = a; I[t + 3] = a; if (f > 0) { I[t + 1] = b; I[t + 2] = c; I[t + 4] = c; I[t + 5] = d; } else { I[t + 1] = c; I[t + 2] = b; I[t + 4] = d; I[t + 5] = c; } t += 6; } ni = t;
      if (caps) for (e = 0; e < 2; e++) {
        i = e ? n - 1 : 0; j = e ? n - 2 : 1; ax = M[i * 3]; ay = M[i * 3 + 1]; az = M[i * 3 + 2]; x = ax - M[j * 3]; y = ay - M[j * 3 + 1]; z = az - M[j * 3 + 2]; q = Math.sqrt(x * x + y * y + z * z); if (q > 1e-9) { x /= q; y /= q; z /= q; } else { x = 0; y = 1; z = 0; }
        c = v; k3 = v * 3; P[k3] = Q[k3] = ax; P[k3 + 1] = Q[k3 + 1] = ay; P[k3 + 2] = Q[k3 + 2] = az; N[k3] = L[k3] = x; N[k3 + 1] = L[k3 + 1] = y; N[k3 + 2] = L[k3 + 2] = z; T[v * 2] = 0; T[v * 2 + 1] = 0; G[v] = gr; V[v] = mi; v++;
        var flat = Math.abs(y) > 0.94, tx = 1 * z - 0 * y, ty = 0 * x - 0 * z, tz = 0 * y - 1 * x; q = Math.sqrt(tx * tx + ty * ty + tz * tz); if (q > 1e-9) { tx /= q; ty /= q; tz /= q; } else { tx = 0; ty = 1; tz = 0; } sx = y * tz - z * ty; sy = z * tx - x * tz; sz = x * ty - y * tx;
        for (j = 0, sign = 0; j < w; j++, v++) {
          p = (i * w + j) * 3; r = (i * w + (j < w - 1 ? j + 1 : 0)) * 3; k3 = v * 3; a = R[p]; b = R[p + 1]; d = R[p + 2]; P[k3] = Q[k3] = a; P[k3 + 1] = Q[k3 + 1] = b; P[k3 + 2] = Q[k3 + 2] = d; N[k3] = L[k3] = x; N[k3 + 1] = L[k3 + 1] = y; N[k3 + 2] = L[k3 + 2] = z; if (flat) { T[v * 2] = a; T[v * 2 + 1] = d; } else { T[v * 2] = a * tx + b * ty + d * tz; T[v * 2 + 1] = a * sx + b * sy + d * sz; } G[v] = gr; V[v] = mi;
          a -= ax; b -= ay; d -= az; bx = R[r] - ax; by = R[r + 1] - ay; bz = R[r + 2] - az; sign += x * (b * bz - d * by) + y * (d * bx - a * bz) + z * (a * by - b * bx);
        }
        nv = v; for (j = 0; j < w; j++) { a = c + 1 + j; b = c + 1 + (j < w - 1 ? j + 1 : 0); I[ni] = c; I[ni + 1] = sign < 0 ? b : a; I[ni + 2] = sign < 0 ? a : b; ni += 3; }
      }
      if (closed) thick(a0, n, w);
    }
    function paper(n) { if (n > LP.length) LP = new Float64Array(n * 2); return LP; }
    function lofted(rows, m, o) {
      var n = rows.length, w = rows[0].length, i, j, p = 0, q, r, even = n > 1 && !(o && o.sharp), R; for (i = 1; even && i < n; i++) even = rows[i].length === w; if (!even) return loft(rows, m, o);
      R = paper(n * w * 3); for (i = 0; i < n; i++) for (r = rows[i], j = 0; j < w; j++, p += 3) { q = r[j]; R[p] = q[0]; R[p + 1] = q[1]; R[p + 2] = q[2]; } skin(n, w, !o || o.closed !== false, !!(o && o.flip), m, o && o.caps);
    }
    k.loft = lofted; function unloft(n, w) { var o = [], i, j, r, p = 0; for (i = 0; i < n; i++) { o.push(r = []); for (j = 0; j < w; j++, p += 3) r.push([LP[p], LP[p + 1], LP[p + 2]]); } return o; }
    // A straight rod from a to b, r thick, r2 at the far end. n sides. long: into what lengths it is cut, so that the light can change along it (8 feet or a cell, unless you say).
    k.rod = function (a, b, r, m, o) {
      var n = o && o.n || 6, C, R, ax = a[0], ay = a[1], az = a[2], dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, L0 = Math.sqrt(dx * dx + dy * dy + dz * dz), ex = 0, ey = 1, ez = 0, sx, sy, sz, tx, ty, tz, l, c, i, j, p = 0, q, rows, g, h, x, y, z; if (L0 > 1e-9) { ex = dx / L0; ey = dy / L0; ez = dz / L0; }
      if (Math.abs(ey) > 0.9) { sx = 0 * ez - 0 * ey; sy = 0 * ex - 1 * ez; sz = 1 * ey - 0 * ex; } else { sx = 1 * ez - 0 * ey; sy = 0 * ex - 0 * ez; sz = 0 * ey - 1 * ex; } l = Math.sqrt(sx * sx + sy * sy + sz * sz); if (l > 1e-9) { sx /= l; sy /= l; sz /= l; } else { sx = 0; sy = 1; sz = 0; } tx = ey * sz - ez * sy; ty = ez * sx - ex * sz; tz = ex * sy - ey * sx;
      c = Math.ceil(L0 / (o && o.long || Math.max(cell, 8) * 1.2537) - 1e-6); rows = c > 1 ? c + 1 : 2; C = ring(n); R = paper(rows * n * 3);
      for (i = 0; i < 2; i++) { q = i && o && o.r2 !== undefined ? o.r2 : r; p = i ? (rows - 1) * n * 3 : 0; if (i) { ax = b[0]; ay = b[1]; az = b[2]; } for (j = 0; j < n; j++, p += 3) { g = C[j * 2] * q; h = C[j * 2 + 1] * q; R[p] = ax + (sx * g + tx * h); R[p + 1] = ay + (sy * g + ty * h); R[p + 2] = az + (sz * g + tz * h); } }
      if (c > 1) for (j = 0; j < n; j++) { p = j * 3; q = p + c * n * 3; x = R[p]; y = R[p + 1]; z = R[p + 2]; dx = R[q] - x; dy = R[q + 1] - y; dz = R[q + 2] - z; for (i = 0; i <= c; i++, p += n * 3) { l = i / c; R[p] = x + dx * l; R[p + 1] = y + dy * l; R[p + 2] = z + dz * l; } }
      if (k.loft === lofted) skin(rows, n, true, false, m, o && o.caps); else k.loft(unloft(rows, n), m, { caps: o && o.caps });
    };
    // A tube along a line of points.
    k.tube = function (pts, r, m, o) {
      var n = o && o.n || 5, C = ring(n), N = pts.length, R = paper(N * n * 3), F = typeof r === "function", end = 0, carry = false, i, j, on, a, b, l, ex, ey, ez, sx = 0, sy = 0, sz = 0, tx, ty, tz, q = r, p = 0, g, h, x, y, z, W = null; if (F) { W = []; for (i = 0; i < N; i++) W.push(r(i / (N - 1))); }
      for (i = 0; i < N; i++) {
        a = pts[i ? i - 1 : 0]; b = pts[i < N - 1 ? i + 1 : i]; ex = b[0] - a[0]; ey = b[1] - a[1]; ez = b[2] - a[2]; l = Math.sqrt(ex * ex + ey * ey + ez * ez); if (l > 1e-9) { ex /= l; ey /= l; ez /= l; } else { ex = 0; ey = 1; ez = 0; } on = Math.abs(ez) > 0.9 ? 1 : 0; if (i && on !== end) carry = true; end = on;
        if (carry) { l = sx * ex + sy * ey + sz * ez; sx -= ex * l; sy -= ey * l; sz -= ez * l; l = Math.sqrt(sx * sx + sy * sy + sz * sz); } if (!carry || l < 1e-3) { if (on) { sx = 1 * ez - 0 * ey; sy = 0 * ex - 0 * ez; sz = 0 * ey - 1 * ex; } else { sx = 0 * ez - 1 * ey; sy = 1 * ex - 0 * ez; sz = 0 * ey - 0 * ex; } l = Math.sqrt(sx * sx + sy * sy + sz * sz); }
        if (l > 1e-9) { sx /= l; sy /= l; sz /= l; } else { sx = 0; sy = 1; sz = 0; } tx = ey * sz - ez * sy; ty = ez * sx - ex * sz; tz = ex * sy - ey * sx; if (F) q = W[i]; a = pts[i]; x = a[0]; y = a[1]; z = a[2];
        for (j = 0; j < n; j++, p += 3) { g = C[j * 2] * q; h = C[j * 2 + 1] * q; R[p] = x + (sx * g + tx * h); R[p + 1] = y + (sy * g + ty * h); R[p + 2] = z + (sz * g + tz * h); }
      }
      if (k.loft === lofted && N > 1) skin(N, n, true, false, m, !o || o.caps !== false); else k.loft(unloft(N, n), m, { caps: !o || o.caps !== false });
    };
    // A corner at x, y, z that faces a, b, c, still to be moved to its place; its light is looked up at qx, y, qz
    function corner(x, y, z, a, b, c, u, w, qx, qz, m) {
      if (nv === CAP) more(1); var X = XS, e = xo, i = nv++, j = i * 3, x0 = X[e], x1 = X[e + 1], x2 = X[e + 2], x3 = X[e + 3], x4 = X[e + 4], x5 = X[e + 5], x6 = X[e + 6], x7 = X[e + 7], x8 = X[e + 8], x9 = X[e + 9], xa = X[e + 10], xb = X[e + 11], n0 = x0 * a + x3 * b + x6 * c, n1 = x1 * a + x4 * b + x7 * c, n2 = x2 * a + x5 * b + x8 * c, l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2);
      if (l > 1e-9) { n0 /= l; n1 /= l; n2 /= l; } else { n0 = 0; n1 = 1; n2 = 0; } VP[j] = x0 * x + x3 * y + x6 * z + x9; VP[j + 1] = x1 * x + x4 * y + x7 * z + xa; VP[j + 2] = x2 * x + x5 * y + x8 * z + xb; VQ[j] = x0 * qx + x3 * y + x6 * qz + x9; VQ[j + 1] = x1 * qx + x4 * y + x7 * qz + xa; VQ[j + 2] = x2 * qx + x5 * y + x8 * qz + xb;
      VN[j] = VL[j] = n0; VN[j + 1] = VL[j + 1] = n1; VN[j + 2] = VL[j + 2] = n2; VT[i * 2] = u; VT[i * 2 + 1] = w; VG[i] = grid(); VM[i] = use(m);
    }
    // A turned shape about an upright through (u, o): profile is [[radius, y], ...] from the bottom up. from/to: degrees, 0 at the front.
    k.lathe = function (profile, u, o, m, q) {
      q = q || {}; var n = q.n || 14, a0 = (q.from === undefined ? 0 : q.from) * Math.PI / 180, a1 = (q.to === undefined ? 360 : q.to) * Math.PI / 180, i, j, W = new Float64Array(n * 3 + 3); for (j = 0; j <= n; j++) { i = lerp(a0, a1, j / n); W[j * 3] = i; W[j * 3 + 1] = Math.sin(i); W[j * 3 + 2] = Math.cos(i); }
      for (i = 0; i < profile.length - 1; i++) {
        var A = profile[i], B = profile[i + 1], nr = B[1] - A[1], ny = A[0] - B[0], l = Math.hypot(nr, ny); if (l < 1e-6) continue; nr /= l; ny /= l; var steps = Math.max(1, Math.ceil(l / cell - 1e-6));
        for (var s = 0, big = Math.max(A[0], B[0]), v0 = nv; s <= steps; s++) { var r = lerp(A[0], B[0], s / steps), y = lerp(A[1], B[1], s / steps); for (j = 0; j <= n; j++) { var sn = W[j * 3 + 1], cs = W[j * 3 + 2], ro = r * cs, ru = r * sn; corner(u + ru, y, o + ro, nr * sn, ny, nr * cs, W[j * 3] * big, y, u + ru + nr * sn * 0.02, o + ro + nr * cs * 0.02, m); } }
        for (s = 0; s < steps; s++) for (j = 0; j < n; j++) { var v = v0 + s * (n + 1) + j; tri(v, v + 1, v + n + 2); tri(v, v + n + 2, v + n + 1); }
      }
    };
    k.ball = function (c, r, m, o) {
      var n = o && o.n || 10, h = Math.max(3, n >> 1), i, j, C = ring(n), v = nv, a, ca, sa, d0, d2, R = typeof r === "number", r0 = R ? r : r[0], r1 = R ? r : r[1], r2 = R ? r : r[2], c0 = c[0], c1 = c[1], c2 = c[2], x, z;
      for (i = 0; i <= h; i++) { a = (i / h - 0.5) * Math.PI; ca = Math.cos(a); sa = Math.sin(a); for (j = 0; j <= n; j++) { d0 = ca * C[j * 2 + 1]; d2 = ca * C[j * 2]; x = c0 + d0 * r0; z = c2 + d2 * r2; corner(x, c1 + sa * r1, z, d0 / r0, sa / r1, d2 / r2, j / n * 6, i / h * 3, x, z, m); } }
      for (i = 0; i < h; i++) for (j = 0; j < n; j++) { a = v + i * (n + 1) + j; tri(a, a + 1, a + n + 2); tri(a, a + n + 2, a + n + 1); }
    };
    function ears(p) {                                     // cut any simple outline into triangles
      var ix = p.map(function (q, i) { return i; }), o = [], guard = 0; function ar(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
      while (ix.length > 3 && guard++ < 900) { for (var i = 0, hit = false; i < ix.length; i++) { var a = p[ix[(i + ix.length - 1) % ix.length]], b = p[ix[i]], c = p[ix[(i + 1) % ix.length]]; if (ar(a, b, c) <= 1e-9) continue; var ok = true; for (var j = 0; j < ix.length && ok; j++) { var q = p[ix[j]]; if (q === a || q === b || q === c) continue; if (ar(a, b, q) >= -1e-9 && ar(b, c, q) >= -1e-9 && ar(c, a, q) >= -1e-9) ok = false; } if (!ok) continue; o.push(ix[(i + ix.length - 1) % ix.length], ix[i], ix[(i + 1) % ix.length]); ix.splice(i, 1); hit = true; break; } if (!hit) break; }
      if (ix.length === 3) o.push(ix[0], ix[1], ix[2]); return o;
    }
    // The same outline cut up on a grid, nx by ny, so that the light can change across it. box: its extent, [[from, to], [from, to]]
    function sheet(p, nx, ny, box) {
      var pts = [], tri = [], seen = {}, n = p.length, bent = false, i, j, c;
      function at(q) { var key = Math.floor(q[0] * 512 + 0.137) + " " + Math.floor(q[1] * 512 + 0.137), v = seen[key]; if (v === undefined) { v = seen[key] = pts.length; pts.push(q); } return v; }
      function cut(q, e, x, s) { var r = []; for (var i = 0; i < q.length; i++) { var a = q[i], b = q[(i + 1) % q.length], da = (a[e] - x) * s, db = (b[e] - x) * s; if (da > -1e-7) r.push(a); if (da > 1e-7 && db < -1e-7 || da < -1e-7 && db > 1e-7) { var h = e ? [lerp(a[0], b[0], da / (da - db)), x] : [x, lerp(a[1], b[1], da / (da - db))]; r.push(h); } } return r; }      // what is left of q on one side of a line
      for (i = 0; i < n; i++) { var A = p[i], B = p[(i + 1) % n], C = p[(i + 2) % n]; if ((B[0] - A[0]) * (C[1] - B[1]) - (B[1] - A[1]) * (C[0] - B[0]) < -1e-6) bent = true; } var parts = [p]; if (bent) { var t = ears(p); parts = []; for (i = 0; i < t.length; i += 3) parts.push([p[t[i]], p[t[i + 1]], p[t[i + 2]]]); }
      parts.forEach(function (q0) { for (i = 0; i < nx; i++) { var q1 = cut(cut(q0, 0, lerp(box[0][0], box[0][1], i / nx), 1), 0, lerp(box[0][0], box[0][1], (i + 1) / nx), -1); if (q1.length > 2) for (j = 0; j < ny; j++) { var q = cut(cut(q1, 1, lerp(box[1][0], box[1][1], j / ny), 1), 1, lerp(box[1][0], box[1][1], (j + 1) / ny), -1); for (c = 1; c < q.length - 1; c++) if (Math.abs((q[c][0] - q[0][0]) * (q[c + 1][1] - q[0][1]) - (q[c][1] - q[0][1]) * (q[c + 1][0] - q[0][0])) > 1e-5) tri.push(at(q[0]), at(q[c]), at(q[c + 1])); } } });
      return [pts, tri];
    }
    // An outline pushed along an axis, from a to b. axis "o": outline is [u, y]; "u": [o, y] (a moulding's profile, say); "y": [u, o].
    // caps: false for no ends, "front" for the far one only; capm: what the ends are made of. Ends bigger than a cell are cut up as a wall is.
    k.extrude = function (outline, axis, a, b, m, o) {
      o = o || {}; var p = outline.map(function (q) { return axis === "o" ? [q[0], q[1]] : axis === "u" ? [q[1], q[0]] : [q[1], q[0]]; }), area = 0, i, n = p.length; for (i = 0; i < n; i++) { var q = p[(i + 1) % n]; area += p[i][0] * q[1] - q[0] * p[i][1]; } if (area < 0) p.reverse(); if (a > b) { i = a; a = b; b = i; }
      function to(q, t) { return axis === "o" ? [q[0], q[1], t] : axis === "u" ? [t, q[0], q[1]] : [q[1], t, q[0]]; }
      for (i = 0; i < n; i++) { if (o.open === true ? i === n - 1 : o.open && o.open.indexOf(i) >= 0) continue; var c = p[i], d = p[(i + 1) % n]; k.face(to(c, a), to(d, a), to(d, b), to(c, b), m, o); }
      if (o.caps !== false) {
        var g = o.cell || cell, ax = dr(axis === "o" ? [0, 0, 1] : axis === "u" ? [1, 0, 0] : [0, 1, 0]), box = [0, 1].map(function (e) { var v = p.map(function (q) { return q[e]; }); return [Math.min.apply(null, v), Math.max.apply(null, v)]; }), q0 = pt(to([box[0][0], box[1][0]], a)), nx = clamp(Math.ceil(len(sub(pt(to([box[0][1], box[1][0]], a)), q0)) / g - 1e-6), 1, 16), ny = clamp(Math.ceil(len(sub(pt(to([box[0][0], box[1][1]], a)), q0)) / g - 1e-6), 1, 16), big = nx * ny > 1, cut = big ? sheet(p, nx, ny, box) : [p, ears(p)], t = cut[1], ix0 = 0.12 / nx * (box[0][1] - box[0][0]), iy0 = 0.12 / ny * (box[1][1] - box[1][0]);
        var was = wide; if (was > 1 && big) wide = 0.4; [[b, 1], [a, -1]].forEach(function (e) {      // in a group, a big end shares only with what is right beside it, as a big face does
          if (o.caps === "front" && e[1] < 0) return; var nn = mulv(ax, e[1]), ix = cut[0].map(function (q) { var w = pt(to(q, e[0])); return vert(w, nn, along(w, nn), o.capm || m, big ? pt(to([clamp(q[0], box[0][0] + ix0, box[0][1] - ix0), clamp(q[1], box[1][0] + iy0, box[1][1] - iy0)], e[0])) : null); });
          for (var j = 0; j < t.length; j += 3) if (e[1] > 0) tri(ix[t[j]], ix[t[j + 1]], ix[t[j + 2]]); else tri(ix[t[j]], ix[t[j + 2]], ix[t[j + 1]]);
        }); wide = was;
      }
    };
    // Free sculpture: the skin where f([u, y, o]) crosses zero (below zero is inside), between corners lo and hi, on a grid of step feet. m: a material, or a function ([u, y, o]) that picks one.
    k.sculpt = function (f0, lo, hi, step, m) {
      var PP = [0, 0, 0]; function f(a, b, c) { PP[0] = a; PP[1] = b; PP[2] = c; return f0(PP); }
      var nx = Math.ceil((hi[0] - lo[0]) / step - 1e-6), ny = Math.ceil((hi[1] - lo[1]) / step - 1e-6), nz = Math.ceil((hi[2] - lo[2]) / step - 1e-6), W = nx + 1, H = ny + 1, V = new Float32Array(W * H * (nz + 1)), i, j, l, id = new Int32Array(nx * ny * nz).fill(-1), B = 6;
      for (var bz = 0; bz <= nz; bz += B) for (var by = 0; by <= ny; by += B) for (var bx = 0; bx <= nx; bx += B) { var cv = f(lo[0] + (bx + B / 2) * step, lo[1] + (by + B / 2) * step, lo[2] + (bz + B / 2) * step), far = Math.abs(cv) > step * B * 1.25; for (l = bz; l < Math.min(nz + 1, bz + B); l++) for (j = by; j < Math.min(ny + 1, by + B); j++) for (i = bx; i < Math.min(nx + 1, bx + B); i++) V[(l * H + j) * W + i] = far ? cv : f(lo[0] + i * step, lo[1] + j * step, lo[2] + l * step) + 2e-6; }      // a point right on the skin counts as outside, whatever the browser makes of its last digit
      var e = step * 0.35; function at(i, j, l) { return V[(l * H + j) * W + i]; }
      for (l = 0; l < nz; l++) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
        var s = 0, c = [0, 0, 0], v = [at(i, j, l), at(i + 1, j, l), at(i, j + 1, l), at(i + 1, j + 1, l), at(i, j, l + 1), at(i + 1, j, l + 1), at(i, j + 1, l + 1), at(i + 1, j + 1, l + 1)], neg = 0; for (var q = 0; q < 8; q++) if (v[q] < 0) neg++; if (!neg || neg === 8) continue;
        for (q = 0; q < 12; q++) { var ed = EDGE[q], a = v[ed[0]], b = v[ed[1]]; if ((a < 0) === (b < 0)) continue; var t = a / (a - b); c[0] += lerp(ed[0] & 1, ed[1] & 1, t); c[1] += lerp(ed[0] >> 1 & 1, ed[1] >> 1 & 1, t); c[2] += lerp(ed[0] >> 2, ed[1] >> 2, t); s++; }
        var p = [lo[0] + (i + c[0] / s) * step, lo[1] + (j + c[1] / s) * step, lo[2] + (l + c[2] / s) * step], g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)], w = pt(p), nn = dr(g); id[(l * ny + j) * nx + i] = vert(w, nn, [p[0] + p[2] * 0.6, p[1]], typeof m === "function" ? m(p, g) : m);
      }
      function four(a, b, c, d, turn) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (turn) { tri(a, b, c); tri(a, c, d); } else { tri(a, c, b); tri(a, d, c); } }
      function cellAt(i, j, l) { return i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz ? -1 : id[(l * ny + j) * nx + i]; }
      for (l = 0; l <= nz; l++) for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) {
        var z0 = at(i, j, l) < 0;
        if (i < nx && z0 !== at(i + 1, j, l) < 0) four(cellAt(i, j - 1, l - 1), cellAt(i, j, l - 1), cellAt(i, j, l), cellAt(i, j - 1, l), z0);
        if (j < ny && z0 !== at(i, j + 1, l) < 0) four(cellAt(i - 1, j, l - 1), cellAt(i - 1, j, l), cellAt(i, j, l), cellAt(i, j, l - 1), z0);
        if (l < nz && z0 !== at(i, j, l + 1) < 0) four(cellAt(i - 1, j - 1, l), cellAt(i, j - 1, l), cellAt(i, j, l), cellAt(i - 1, j, l), z0);
      }
    };
    // Shapes to sculpt with: each gives the distance to its skin. blend(a, b, r) runs two together with a soft join.
    k.sd = {
      ball: function (p, c, r) { return hyp(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r; },
      egg: function (p, c, r) { var x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], r0 = r[0], r1 = r[1], r2 = r[2], a = hyp(x / r0, y / r1, z / r2), b = hyp(x / (r0 * r0), y / (r1 * r1), z / (r2 * r2)); return b < 1e-9 ? -Math.min(r0, r1, r2) : a * (a - 1) / b; },
      limb: function (p, a, b, ra, rb) { var x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2], u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], h = (x * u + y * v + z * w) / (u * u + v * v + w * w); h = h < 0 ? 0 : h > 1 ? 1 : h; x -= u * h; y -= v * h; z -= w * h; return Math.sqrt(x * x + y * y + z * z) - (ra + ((rb === undefined ? ra : rb) - ra) * h); },
      box: function (p, c, r, round) { round = round || 0; var x = Math.abs(p[0] - c[0]) - r[0] + round, y = Math.abs(p[1] - c[1]) - r[1] + round, z = Math.abs(p[2] - c[2]) - r[2] + round; return hyp(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - round; },
      blend: function (a, b, r) { var h = Math.max(r - Math.abs(a - b), 0) / r; return Math.min(a, b) - h * h * r * 0.25; },
      cut: function (a, b, r) { var h = Math.max(r - Math.abs(a + b), 0) / r; return Math.max(a, -b) + h * h * r * 0.25; }
    };

    // ---- the parts of a building
    // A wall with openings. {u: [from, to], y: [from, to], o, m, windows: [...], holes: [{u, y, w, h, arch, deep}]}. Windows are as for k.window; each cuts its own hole.
    k.wall = function (w) {
      var o = w.o || 0, hs = (w.holes || []).map(function (q) { return { u: q.u, y: q.y, w: q.w, h: q.h, arch: q.arch, deep: q.deep === undefined ? 0.5 : q.deep, m: q.m }; }), ys = [w.y[0], w.y[1]];
      (w.windows || []).forEach(function (q) { hs.push({ u: q.u, y: q.y, w: q.w, h: q.h, arch: q.arch, deep: q.deep === undefined ? 0.45 : q.deep, m: q.reveal }); });
      hs.forEach(function (q) { q.rise = q.arch === true ? q.w / 2 : q.arch || 0; ys.push(q.y, q.y + q.h); }); ys = ys.filter(function (y) { return y >= w.y[0] - 1e-6 && y <= w.y[1] + 1e-6; }).sort(function (a, b) { return a - b; }).filter(function (y, i, a) { return !i || y - a[i - 1] > 1e-4; });
      for (var i = 0; i < ys.length - 1; i++) { var ya = ys[i], yb = ys[i + 1], from = w.u[0]; hs.filter(function (q) { return q.y < ya + 1e-4 && q.y + q.h > yb - 1e-4; }).sort(function (a, b) { return a.u - b.u; }).forEach(function (q) { if (q.u > from + 1e-4) k.face([from, ya, o], [q.u, ya, o], [q.u, yb, o], [from, yb, o], w.m, w); from = Math.max(from, q.u + q.w); }); if (from < w.u[1] - 1e-4) k.face([from, ya, o], [w.u[1], ya, o], [w.u[1], yb, o], [from, yb, o], w.m, w); }
      hs.forEach(function (q) {
        var u0 = q.u, u1 = q.u + q.w, y0 = q.y, y1 = q.y + q.h, sp = y1 - q.rise, b = o - q.deep, m = q.m || w.reveal || w.m; if (q.deep) { k.face([u0, y0, o], [u0, y0, b], [u0, sp, b], [u0, sp, o], m); k.face([u1, y0, b], [u1, y0, o], [u1, sp, o], [u1, sp, b], m); k.face([u0, y0, o], [u1, y0, o], [u1, y0, b], [u0, y0, b], m); if (!q.rise) k.face([u0, y1, b], [u1, y1, b], [u1, y1, o], [u0, y1, o], m); }
        if (q.rise) { var a = bow(u0, u1, sp, q.rise, 10); for (var j = 0; j < a.length - 1; j++) { var A = a[j], B = a[j + 1]; k.face([A[0], A[1], o], [B[0], B[1], o], [B[0], y1, o], [A[0], y1, o], w.m, { cell: 9 }); if (q.deep) k.face([A[0], A[1], b], [B[0], B[1], b], [B[0], B[1], o], [A[0], A[1], o], m); } }
      });
      (w.windows || []).forEach(function (q) { k.window(q, o); });
    };
    function bow(u0, u1, y, rise, n) { var c = (u0 + u1) / 2, h = (u1 - u0) / 2, R = (h * h + rise * rise) / (2 * rise), yc = y + rise - R, a = Math.atan2(h, y - yc), o = []; for (var i = 0; i <= n; i++) { var g = lerp(-a, a, i / n); o.push([c + R * Math.sin(g), yc + R * Math.cos(g)]); } o[0] = [u0, y]; o[n] = [u1, y]; return o; }
    k.bow = bow;
    // A band following an arch: over a window, say. deep: how far it stands out.
    k.arch = function (u0, u1, y, rise, thick, o0, o1, m) { var a = bow(u0, u1, y, rise, 10), h = (u1 - u0) / 2, b = bow(u0 - thick, u1 + thick, y, rise + thick, 10); for (var j = 0; j < 10; j++) { k.face([a[j][0], a[j][1], o1], [a[j + 1][0], a[j + 1][1], o1], [b[j + 1][0], b[j + 1][1], o1], [b[j][0], b[j][1], o1], m); k.face([b[j][0], b[j][1], o1], [b[j + 1][0], b[j + 1][1], o1], [b[j + 1][0], b[j + 1][1], o0], [b[j][0], b[j][1], o0], m); k.face([a[j][0], a[j][1], o0], [a[j + 1][0], a[j + 1][1], o0], [a[j + 1][0], a[j + 1][1], o1], [a[j][0], a[j][1], o1], m); } };
    // One window in its opening. u, y: lower left corner; w, h: its size, h to the top of any arch. arch: true for a half circle, or the rise in feet.
    // kind: "sash" (two, sliding), "fixed", "case" (two side by side). cols/rows: panes in each sash. lit: 0 dark, 1 on, 2 bright; left out, it is by chance.
    // blind: 0 none, 1 blinds, 2 curtains, 3 a shade part way down. frame, sill, head: what they are made of (sill: false for none). headKind: "flat", "arch", "hood", "key".
    // floor: how high the floor behind it is, for people to stand on; needed only high up in a wall. Left out, it is the ground if the window is tall and starts just above it, where the window below leaves room for it, or 2.6 feet below the window.
    k.window = function (q, o) {
      o = (o || 0) - (q.deep === undefined ? 0.45 : q.deep); var u = q.u, y = q.y, w = q.w, h = q.h, rise = q.arch === true ? w / 2 : q.arch || 0, sp = y + h - rise, fm = q.frame || OF.paint("#e8e4d8"), f = q.fw || 0.2, s1 = rnd(), s2 = rnd(), s3 = rnd(), s4 = Math.floor(rnd() * 256), lit = q.lit === undefined ? s1 < (k.lit === undefined ? 0.5 : k.lit) ? 0.7 + 0.7 * s2 : 0 : q.lit, bl = q.blind === undefined ? s3 < 0.25 ? 0 : s3 < 0.55 ? 1 : s3 < 0.8 ? 2 : 3 : q.blind;
      var g = pane(w, h, s4, bl, lit, q.hue === undefined ? s2 * 0.86 : q.hue), gz = o - 0.10, kind = q.kind || "sash", cols = q.cols || 1, rows = q.rows || 1, i, j, first = nv;
      k.face([u, y, gz], [u + w, y, gz], [u + w, sp, gz], [u, sp, gz], g, { uv: [[0, 0], [w, 0], [w, h - rise], [0, h - rise]], cell: 50 });
      if (rise) { var a = bow(u, u + w, sp, rise, 10); for (j = 0; j < 10; j++) k.face([a[j][0], sp, gz], [a[j + 1][0], sp, gz], [a[j + 1][0], a[j + 1][1], gz], [a[j][0], a[j][1], gz], g, { uv: [[a[j][0] - u, h - rise], [a[j + 1][0] - u, h - rise], [a[j + 1][0] - u, a[j + 1][1] - y], [a[j][0] - u, a[j][1] - y]], cell: 50 }); }
      panes.push({ p: pt([u + w / 2, y, gz]), top: pt([u + w / 2, y + h, gz])[1], h: h, a: first, b: nv, f: q.floor === undefined ? null : pt([u + w / 2, q.floor, gz])[1] });
      k.group(function () {
        k.box(u, u + f, y, sp, gz, o + 0.12, fm, { skip: "left bottom top" }); k.box(u + w - f, u + w, y, sp, gz, o + 0.12, fm, { skip: "right bottom top" }); k.box(u + f, u + w - f, y, y + f, gz, o + 0.12, fm, { skip: "left right bottom" });
        if (!rise) k.box(u + f, u + w - f, y + h - f, y + h, gz, o + 0.12, fm, { skip: "left right top" }); else { var b = bow(u, u + w, sp, rise, 10), c = bow(u + f, u + w - f, sp, Math.max(0.05, rise - f), 10); for (j = 0; j < 10; j++) k.face([c[j][0], c[j][1], o + 0.12], [c[j + 1][0], c[j + 1][1], o + 0.12], [b[j + 1][0], b[j + 1][1], o + 0.12], [b[j][0], b[j][1], o + 0.12], fm); }
        var top = rise ? sp + rise * 0.55 : y + h - f, mid = y + h * (q.meet || 0.5); if (kind === "sash") { k.box(u + f, u + w - f, mid - 0.10, mid + 0.10, gz, o + 0.08, fm, { skip: "left right" }); } else if (kind === "case") k.box(u + w / 2 - 0.12, u + w / 2 + 0.12, y + f, top, gz, o + 0.08, fm, { skip: "top bottom" });
        for (i = 1; i < cols; i++) k.box(u + w * i / cols - 0.045, u + w * i / cols + 0.045, y + f, top, gz, gz + 0.09, fm, { skip: "top bottom" });
        var ln = []; if (kind === "sash") for (j = 1; j < rows; j++) ln.push(lerp(y + f, mid, j / rows), lerp(mid, y + h, j / rows)); else for (j = 1; j < rows; j++) ln.push(y + h * j / rows); ln.forEach(function (v) { if (v < sp + rise * 0.5) k.box(u + f, u + w - f, v - 0.045, v + 0.045, gz, gz + 0.09, fm, { skip: "left right" }); });
        var d = q.deep === undefined ? 0.45 : q.deep, F = o + d; if (q.sill !== false) k.box(u - 0.28, u + w + 0.28, y - 0.42, y, o, F + 0.26, q.sill || OF.stone("#b9b2a2", { h: 3, long: 5, relief: 0.1 }));
        if (q.head) { var hk = q.headKind || (rise ? "arch" : "flat"), hm = q.head; if (hk === "flat") k.box(u - 0.4, u + w + 0.4, y + h, y + h + 0.85, F - 0.1, F + 0.12, hm, { skip: "" }); else if (hk === "key") { k.box(u - 0.4, u + w + 0.4, y + h, y + h + 0.85, F - 0.1, F + 0.10, hm); k.extrude([[u + w / 2 - 0.30, y + h - 0.12], [u + w / 2 + 0.30, y + h - 0.12], [u + w / 2 + 0.46, y + h + 1.1], [u + w / 2 - 0.46, y + h + 1.1]], "o", F, F + 0.26, hm, { caps: "front" }); } else if (hk === "arch" || hk === "hood") { k.arch(u, u + w, sp, rise || 0.5, hk === "hood" ? 0.55 : 0.75, F - 0.05, F + (hk === "hood" ? 0.34 : 0.10), hm); if (hk === "hood") [u - 0.62, u + w + 0.02].forEach(function (g2) { k.box(g2, g2 + 0.6, sp - 0.55, sp + 0.05, F - 0.05, F + 0.34, hm); }); } }
      });
    };
    // The room behind a window is drawn with its floor 2.6 feet below the glass. Where the floor cannot be there the room is moved up or down, so that nobody stands on air: the light over a window belongs to the same room as the
    // window; between two storeys the floor lies in the strip of wall; glass that comes down to the ground has the ground for its floor.
    function rooms() {
      var near = new Map(); panes.sort(function (a, b) { return a.p[1] - b.p[1]; }); panes.forEach(function (q) {
        var y = q.p[1], big = (q.top - y) / q.h, x = Math.round(q.p[0] / 4) + 5000, z = Math.round(q.p[2] / 4) + 5000, under = null, i, j, gap, by; if (big < 0.6) return;      // a pane that leans is a skylight
        if (q.f === null) {
          for (i = -1; i < 2; i++) for (j = -1; j < 2; j++) (near.get((x + i) * 16384 + z + j) || []).forEach(function (o) { if (Math.abs(o.p[0] - q.p[0]) + Math.abs(o.p[2] - q.p[2]) < 1.5 && o.top < y + 0.3 && (!under || o.top > under.top)) under = o; });
          gap = under ? y - under.top : 99; q.f = under && gap < 1 && q.top - under.f < 13 ? under.f : gap < 3.5 ? y - clamp(gap - 0.9, 0, 2.6) : y > -0.5 && y < 2.6 && q.h > 5 ? Math.min(y, 0) : y - 2.6;
        }
        i = (x * 16384 + z); if (near.has(i)) near.get(i).push(q); else near.set(i, [q]);
        by = (y - q.f) / big - 2.6; if (Math.abs(by) > 0.05) for (i = q.a; i < q.b; i++) { VT[i * 2 + 1] += by; greens.push(i, clamp(q.h + by, 3, 63) / 64 * 255); }
      });
    }
    // Rows of windows, for the windows: list of a wall. n across, spread evenly between u[0] and u[1]; ys: the bottoms of the rows.
    k.rows = function (n, u, ys, w, h, more) { var o = []; ys.forEach(function (y) { for (var i = 0; i < n; i++) { var q = { u: lerp(u[0], u[1], n > 1 ? i / (n - 1) : 0.5) - w / 2, y: y, w: w, h: h }; for (var a in more) q[a] = more[a]; o.push(q); } }); return o; };

    // A shop's front: glass you can see in through, with doors. {u: [from, to], y: [from, to], o, frame, parts: ["glass 6", "door 3.2", "panel 1", ...] (widths are shares of the whole),
    // floor: how high the floor inside is, for people to stand on: the bottom of the front, or the ground if there is no door and the front starts on a sill just above it; bulk: height of the panel under the glass, bulkM, over: height of a band of small lights along the top, scene: what is inside (bar tavern diner kitchen cafe books grocery lobby), level: how bright, deep: the room's depth, back: how far it is set back}
    k.shop = function (q) {
      var u0 = q.u[0], u1 = q.u[1], y0 = q.y[0], y1 = q.y[1], o = (q.o || 0) - (q.back || 0), W = u1 - u0, H = y1 - y0, sill = pt([u0, y0, 0])[1], open = q.floor === undefined && !(q.bulk === undefined || q.bulk > 0.3) && (q.parts || []).join().indexOf("door") < 0, fl = q.floor !== undefined ? q.floor : !open || sill < 0.7 ? y0 : sill < 4.2 ? y0 - sill : H < 7.4 ? y0 - 2.6 : y0, fm = q.frame || OF.paint("#1d1e20", { rough: 0.5 }), gl2 = shopPane(W, y1 - fl, q.deep || 24, ROOMS[q.scene || "bar"], Math.floor(rnd() * 4096), q.level === undefined ? 1.2 : q.level), bulk = q.bulk === undefined ? 1.6 : q.bulk, over = q.over || 0, f = q.fw || 0.17, gz = o - 0.12, at = u0, parts = (q.parts || ["glass 1"]).map(function (s) { var a = s.split(" "); return { k: a[0], w: +a[1] }; }), sum = parts.reduce(function (a, p) { return a + p.w; }, 0);
      function glass(a, b, c, d) { k.face([a, c, gz], [b, c, gz], [b, d, gz], [a, d, gz], gl2, { uv: [[a - u0, c - fl], [b - u0, c - fl], [b - u0, d - fl], [a - u0, d - fl]], cell: 50 }); }
      function bar(a, b, c, d, z) { k.box(a, b, c, d, gz - 0.05, o + (z || 0.08), fm); }
      k.group(function () {
        bar(u0, u1, y1 - f, y1, 0.12); if (over) bar(u0, u1, y1 - over - f, y1 - over, 0.12);
        parts.forEach(function (p) {
          var w = p.w / sum * W, a = at, b = at + w, top = y1 - (over ? over : 0) - f, i; at = b; bar(a, a + f, y0, y1, 0.12); bar(b - f, b, y0, y1, 0.12); if (over) { var c = Math.max(1, Math.round(w / 2.6 + 1e-6)); glass(a + f, b - f, y1 - over, y1 - f); for (i = 1; i < c; i++) bar(a + w * i / c - 0.05, a + w * i / c + 0.05, y1 - over, y1 - f, 0.04); }
          if (p.k === "panel") k.box(a + f, b - f, y0, top, gz, o + 0.02, q.bulkM || fm);
          else if (p.k === "door") { var n = w > 4.6 ? 2 : 1, dw = (w - f * 2) / n, th = Math.min(y0 + 7.2, top); if (th < top - 0.4) { glass(a + f, b - f, th + 0.15, top); bar(a + f, b - f, th, th + 0.15, 0.10); } for (i = 0; i < n; i++) { var e = a + f + i * dw, r = 0.32; glass(e + r, e + dw - r, y0 + 0.9, th - r); bar(e, e + r, y0, th, 0.05); bar(e + dw - r, e + dw, y0, th, 0.05); bar(e + r, e + dw - r, th - r, th, 0.05); bar(e + r, e + dw - r, y0, y0 + 0.9, 0.05); var hu = n === 2 ? i ? e + r / 2 : e + dw - r / 2 : e + dw - r / 2; k.rod([hu, y0 + 2.9, o + 0.24], [hu, y0 + 4.3, o + 0.24], 0.05, OF.bronze("#b9b4a8", { rough: 0.3 })); } }
          else { if (bulk) k.box(a + f, b - f, y0, y0 + bulk, gz, o + 0.05, q.bulkM || fm); glass(a + f, b - f, y0 + bulk, top); bar(a + f, b - f, y0 + bulk, y0 + bulk + 0.14, 0.10); if (p.w && q.bars) for (i = 1; i < Math.round(w / q.bars + 1e-6); i++) bar(a + w * i / Math.round(w / q.bars + 1e-6) - 0.05, a + w * i / Math.round(w / q.bars + 1e-6) + 0.05, y0 + bulk, top, 0.04); if (q.rungs) for (i = 1; i < q.rungs; i++) bar(a + f, b - f, lerp(y0 + bulk, top, i / q.rungs) - 0.05, lerp(y0 + bulk, top, i / q.rungs) + 0.05, 0.03); }
        });
      });
    };
    // A solid door. panes: how much of it is glass, 0 to 1. flip: true hangs it the other way round, with its knob on the left
    k.door = function (q) {
      var m = q.m || OF.paint("#3a2418"), o = q.o || 0, u = q.u, y = q.y || 0, w = q.w || 3, h = q.h || 7, f = q.frame || OF.paint("#e2ddcf"), low = q.panes ? Math.max(h * (1 - q.panes), 0.45) : h, sill = pt([u + w / 2, y, o]);      // low: where the glass begins
      panes.push({ p: sill, top: pt([u + w / 2, y + h, o])[1], h: h, a: 0, b: 0, f: sill[1] }); k.group(function () {
        k.box(u - 0.35, u, y, y + h + 0.35, o - 0.1, o + 0.16, f); k.box(u + w, u + w + 0.35, y, y + h + 0.35, o - 0.1, o + 0.16, f); k.box(u, u + w, y + h, y + h + 0.35, o - 0.1, o + 0.16, f); k.box(u, u + w, y, y + h, o - 0.3, o - 0.06, m);
        if (q.panes) k.face([u + 0.5, y + low, o - 0.05], [u + w - 0.5, y + low, o - 0.05], [u + w - 0.5, y + h - 0.5, o - 0.05], [u + 0.5, y + h - 0.5, o - 0.05], pane(w, Math.max(3, h - 2.6), Math.floor(rnd() * 256), 0, q.lit === undefined ? 1 : q.lit, 0.3), { uv: [[0.5, low - 2.6], [w - 0.5, low - 2.6], [w - 0.5, h - 3.1], [0.5, h - 3.1]], cell: 50 });
        [0.14, 0.56].forEach(function (v, i) { if (q.panes && i) return; var top = Math.min(h * (v + 0.34), q.panes ? low - 0.3 : h); if (top - h * v < 0.6) return; [0.14, 0.54].forEach(function (t) { k.box(u + w * t, u + w * (t + 0.32), y + h * v, y + top, o - 0.1, o - 0.01, m); }); });      // the panels keep clear of the glass; under a tall pane there is no room for any
        k.ball([q.flip ? u + 0.35 : u + w - 0.35, y + 3.1, o + 0.06], 0.11, OF.bronze("#c9a24a", { rough: 0.25 }), { n: 6 });
      });
    };
    // An awning. {u: [from, to], y: its top, drop, out, m, valance: height of the front edge, kind: "shed" or "round", stripe: {m, w}, text: a sign for the valance or slope}
    k.awning = function (q) {
      var u0 = q.u[0], u1 = q.u[1], o = q.o || 0, y = q.y, dy = q.drop || 3, out2 = q.out || 3.5, v = q.valance === undefined ? 0.8 : q.valance, m = q.m, pr = [[0, 0]], i, st = q.stripe, n = st ? Math.max(1, Math.round((u1 - u0) / st.w + 1e-6)) : 1; if (q.kind === "round") for (i = 1; i <= 7; i++) pr.push([out2 * Math.sin(i / 7 * 1.5708), dy * (1 - Math.cos(i / 7 * 1.5708))]); else pr.push([out2, dy]);
      for (var s = 0; s < n; s++) { var a = lerp(u0, u1, s / n), b = lerp(u0, u1, (s + 1) / n), mm = st && s % 2 ? st.m : m; for (i = 0; i < pr.length - 1; i++) { var A = pr[i], B = pr[i + 1]; k.face([a, y - B[1], o + B[0]], [b, y - B[1], o + B[0]], [b, y - A[1], o + A[0]], [a, y - A[1], o + A[0]], mm); k.face([b, y - B[1] - 0.04, o + B[0] - 0.03], [a, y - B[1] - 0.04, o + B[0] - 0.03], [a, y - A[1] - 0.04, o + A[0] + 0.02], [b, y - A[1] - 0.04, o + A[0] + 0.02], mm); }
        if (v) { k.face([a, y - dy - v, o + out2], [b, y - dy - v, o + out2], [b, y - dy, o + out2], [a, y - dy, o + out2], mm); k.face([b, y - dy - v, o + out2 - 0.03], [a, y - dy - v, o + out2 - 0.03], [a, y - dy, o + out2 - 0.03], [b, y - dy, o + out2 - 0.03], mm); } }
      if (q.ends !== false) [[u0, -1], [u1, 1]].forEach(function (e) { for (i = 0; i < pr.length - 1; i++) { var A = pr[i], B = pr[i + 1], c = [[e[0], y - dy - v, o + A[0]], [e[0], y - dy - v, o + B[0]], [e[0], y - B[1], o + B[0]], [e[0], y - A[1], o + A[0]]]; if (e[1] > 0) c = [c[1], c[0], c[3], c[2]]; k.face(c[0], c[1], c[2], c[3], m); } });
      if (q.text) { var t = q.text, g = {}; for (var x in t) g[x] = t[x]; g.cut = true; if (t.on === "slope") { var sl = Math.hypot(dy, out2); g.plane = function (a, b) { var f = 1 - b / sl; return [u0 + a, y - dy * f + out2 / sl * 0.05, o + out2 * f + dy / sl * 0.05]; }; g.u = t.u === undefined ? (u1 - u0 - t.w) / 2 : t.u; g.y = t.y === undefined ? (sl - t.h) / 2 : t.y; } else { g.o = o + out2 + 0.04; g.u = t.u === undefined ? (u0 + u1 - t.w) / 2 : t.u; g.y = y - dy - v + (v - t.h) / 2; } k.sign(g); }
    };
    // A cornice or band along the top of a wall. {u: [from, to], y, h, out, m, o, kind: "classic" "simple" "flat", brackets: {gap, w, h, out}, dentils: {gap, w, h, out}, ends: false to leave the two ends open}
    k.cornice = function (q) {
      var o = q.o || 0, h = q.h || 1.6, t = q.out || 1.2, y = q.y, u0 = q.u[0], u1 = q.u[1], i, n, e = q.ends === false ? 0 : 1, kd = q.kind || "classic", p = kd === "flat" ? [[0, 0], [t, 0], [t, h], [0, h]] : kd === "simple" ? [[0, 0], [t * 0.35, 0], [t * 0.4, h * 0.35], [t, h * 0.55], [t, h], [0, h]] : [[0, 0], [t * 0.16, 0], [t * 0.20, h * 0.20], [t * 0.34, h * 0.26], [t * 0.38, h * 0.48], [t * 0.80, h * 0.62], [t * 0.86, h * 0.70], [t, h * 0.74], [t, h * 0.94], [t * 0.94, h], [0, h]];
      k.extrude(p.map(function (a) { return [o + a[0], y + a[1]]; }), "u", u0 - (e ? 0 : 0), u1, q.m, { open: undefined });
      if (q.brackets) { var b = q.brackets; n = Math.max(1, Math.round((u1 - u0 - b.w) / b.gap + 1e-6)); k.group(function () { for (i = 0; i <= n; i++) { var c = lerp(u0 + b.w / 2, u1 - b.w / 2, i / n), bo = b.out || t * 0.8, bh = b.h || h; k.extrude([[o, y - bh * 0.55], [o + bo * 0.22, y - bh * 0.5], [o + bo * 0.34, y - bh * 0.18], [o + bo * 0.8, y + bh * 0.12], [o + bo, y + h * 0.34], [o + bo, y + h * 0.6], [o, y + h * 0.6]], "u", c - b.w / 2, c + b.w / 2, b.m || q.m); } }); }
      if (q.dentils) { var d = q.dentils; n = Math.round((u1 - u0) / d.gap + 1e-6); k.group(function () { for (i = 0; i < n; i++) k.box(u0 + (i + 0.5) * d.gap - d.w / 2, u0 + (i + 0.5) * d.gap + d.w / 2, y - d.h + h * 0.22, y + h * 0.22, o, o + (d.out || 0.3), d.m || q.m); }); }
    };
    // The bulk of a building behind its front: the two sides and a flat roof with a low wall round it. m: side walls; roof: roofing; left, right: windows on those sides (false for no wall there)
    // u: [from, to] and o: [back, front] set it in from the edges of the plot; without them it fills the plot. back: [windows], or true for a plain one, gives it a back wall as well.
    k.body = function (q) {
      q = q || {}; var U = q.u ? q.u[0] : 0, W = q.u ? q.u[1] : k.w, B = q.o ? q.o[0] : -k.d, F = q.o ? q.o[1] : 0, H = q.h || k.h, m = q.m || OF.brick("#6f4a3a"), p = q.parapet === undefined ? 1.6 : q.parapet, cap = q.cap || OF.stone("#a8a294", { h: 3, long: 4, relief: 0.05 }), r = q.roof || OF.paint("#2a2a2c", { rough: 0.95 });
      function wall(at, turn, L, w) { k.at({ at: at, turn: turn }, function () { k.wall({ u: [0, L], y: [0, H], m: m, windows: w || [], cell: 4 }); }); }
      if (q.left !== false) wall([U, 0, B], -90, F - B, q.left); if (q.right !== false) wall([W, 0, F], 90, F - B, q.right);
      k.face([U, H - p, F], [W, H - p, F], [W, H - p, B], [U, H - p, B], r, { cell: 5 }); k.face([W, H - p, F - 0.9], [U, H - p, F - 0.9], [U, H, F - 0.9], [W, H, F - 0.9], m, { cell: 6 }); k.box(U - 0.12, U + 0.9, H, H + 0.28, B, F + 0.16, cap); k.box(W - 0.9, W + 0.12, H, H + 0.28, B, F + 0.16, cap); if (q.front !== false) k.box(U - 0.12, W + 0.12, H, H + 0.28, F - 0.95, F + 0.18, cap);
      if (q.back) { wall([W, 0, B], 180, W - U, q.back === true ? null : q.back); k.face([U, H - p, B + 0.9], [W, H - p, B + 0.9], [W, H, B + 0.9], [U, H, B + 0.9], m, { cell: 6 }); k.box(U - 0.12, W + 0.12, H + 0.01, H + 0.28, B - 0.12, B + 0.95, cap, { all: true }); }
      var cr = F - (q.core || 6); k.face([U + 0.3, 0, cr], [W - 0.3, 0, cr], [W - 0.3, H - p, cr], [U + 0.3, H - p, cr], OF.paint("#0a0a0b"), { cell: 60 });      // nothing to be seen through a crack: put it behind the deepest doorway
    };
    // A pitched roof over a rectangle. {u: [from, to], o: [back, front], y: eaves, rise, over: overhang, thick: how deep its edges are, m, trim: its edges and underside, cell, gable: what the triangle walls are made of, ridge: "u" (along the street) or "o"}
    k.gable = function (q) {
      var u0 = q.u[0], u1 = q.u[1], a = q.o[0], b = q.o[1], y = q.y, r = q.rise, v = Math.max(0.04, q.over === undefined ? 1 : q.over), th = q.thick || 0.35, m = q.m, tr = q.trim || m, big = q.cell ? { cell: q.cell } : null;
      function plane(f) { if (q.ridge === "o") f(function (s, t, z) { return [lerp(u0, u1, s), z, lerp(a, b, t)]; }, u1 - u0, b - a); else f(function (s, t, z) { return [lerp(u0, u1, t), z, lerp(b, a, s)]; }, b - a, u1 - u0); }      // s runs across the roof, t along the ridge
      plane(function (at, span, run) {
        var es = v / span, et = v / run, dy = r * es * 2, i;
        [[-es, 0.5, 1], [1 + es, 0.5, -1]].forEach(function (e) {
          var A = at(e[0], -et, y - dy), B = at(e[0], 1 + et, y - dy), C = at(0.5, 1 + et, y + r), E = at(0.5, -et, y + r), up = function (p) { return [p[0], p[1] + th, p[2]]; }, f = e[2] > 0;
          if (f) { k.face(up(A), up(B), up(C), up(E), m, big); k.face(B, A, E, C, tr, big); k.face(A, B, up(B), up(A), tr, big); }      // the skin, its underside and the board along the eaves
          else { k.face(up(B), up(A), up(E), up(C), m, big); k.face(A, B, C, E, tr, big); k.face(B, A, up(A), up(B), tr, big); }
          [[E, A], [B, C]].forEach(function (g) { var l = g[f ? 0 : 1], h = g[f ? 1 : 0]; k.face(l, h, up(h), up(l), tr, big); });      // and the two boards that climb to the ridge, each to be seen from outside only
        });
        if (q.gable) [0, 1].forEach(function (t) { var A = at(0, t, y), B = at(1, t, y), C = at(0.5, t, y + r); if (t === 0) { i = A; A = B; B = i; } k.face(A, B, C, C, q.gable, { cell: q.gcell || 4 }); });
      });
    };
    // A roof that slopes in on all four sides to a ridge (or a point). {u: [from, to], o: [back, front], y: eaves, rise, over: overhang, m, trim: the edge and underside of the eaves, thick: how deep that edge is (0.3 at most, unless you say), cell,
    // inset: how far in the flat top begins, counted from the edge of the eaves (from: "wall" counts from the wall); leave it out, or make it half the depth or more, for a full hip. top: what the flat part is made of}
    k.hip = function (q) {
      var v = q.over || 0, u0 = q.u[0] - v, u1 = q.u[1] + v, a = q.o[0] - v, b = q.o[1] + v, y = q.y, r = q.rise, half = Math.min(u1 - u0, b - a) / 2, i = q.inset === undefined ? half : Math.min(half, q.inset + (q.from === "wall" ? v : 0)), w0 = u0 + i, w1 = u1 - i, c0 = a + i, c1 = b - i, t = y + r, th = q.thick === undefined ? Math.min(0.3, v * 0.5, r * 0.25) : q.thick, e = y + th, tr = q.trim || q.m, big = q.cell ? { cell: q.cell } : null;
      if (w0 > w1) w0 = w1 = (u0 + u1) / 2; if (c0 > c1) c0 = c1 = (a + b) / 2;
      k.face([u0, e, b], [u1, e, b], [w1, t, c1], [w0, t, c1], q.m, big); k.face([u1, e, a], [u0, e, a], [w0, t, c0], [w1, t, c0], q.m, big); k.face([u0, e, a], [u0, e, b], [w0, t, c1], [w0, t, c0], q.m, big); k.face([u1, e, b], [u1, e, a], [w1, t, c0], [w1, t, c1], q.m, big); if (q.inset !== undefined) k.face([w0, t, c1], [w1, t, c1], [w1, t, c0], [w0, t, c0], q.top || q.m, big);
      if (th) { k.face([u0, y, b], [u1, y, b], [u1, e, b], [u0, e, b], tr, big); k.face([u1, y, a], [u0, y, a], [u0, e, a], [u1, e, a], tr, big); k.face([u0, y, a], [u0, y, b], [u0, e, b], [u0, e, a], tr, big); k.face([u1, y, b], [u1, y, a], [u1, e, a], [u1, e, b], tr, big); }      // the board along the edge
      if (v) { var g = q.u, h = q.o, s = Math.max(g[1] - g[0], h[1] - h[0]) > 16 ? { cell: 1e4 } : big; k.face([u0, y, h[1]], [u1, y, h[1]], [u1, y, b], [u0, y, b], tr, big); k.face([u0, y, a], [u1, y, a], [u1, y, h[0]], [u0, y, h[0]], tr, big); k.face([u0, y, h[0]], [g[0], y, h[0]], [g[0], y, h[1]], [u0, y, h[1]], tr, big); k.face([g[1], y, h[0]], [u1, y, h[0]], [u1, y, h[1]], [g[1], y, h[1]], tr, big); k.face([g[0], y, h[0]], [g[1], y, h[0]], [g[1], y, h[1]], [g[0], y, h[1]], tr, s); }      // the underside: four strips you can see, and what the walls hide
    };
    // Steps up to a door: from o = out down to o = 0 at the top. {u: [from, to], y: height, out, n, m}
    k.steps = function (q) { var n = q.n || Math.max(1, Math.round(q.y / 0.55 + 1e-6)); for (var i = 0; i < n; i++) k.box(q.u[0], q.u[1], q.y * i / n, q.y * (i + 1) / n, (q.o || 0) - 0.1, (q.o || 0) + q.out * (1 - i / n), q.m); };
    // A railing between two spots on the ground. {from: [u, o], to: [u, o], y, y2, h, m, gap}
    k.rail = function (q) { var a = [q.from[0], q.y || 0, q.from[1]], b = [q.to[0], q.y2 === undefined ? q.y || 0 : q.y2, q.to[1]], h = q.h || 3.2, m = q.m || OF.paint("#17181a", { rough: 0.5 }), L0 = len(sub(b, a)), n = Math.max(1, Math.round(L0 / (q.gap || 0.5) + 1e-6)), i; k.group(function () { k.rod(add(a, [0, h, 0]), add(b, [0, h, 0]), 0.07, m); k.rod(add(a, [0, 0.35, 0]), add(b, [0, 0.35, 0]), 0.045, m, { n: 4 }); for (i = 0; i <= n; i++) { var p = mix3(a, b, i / n), post = i % Math.max(1, Math.round(6 / (q.gap || 0.5) + 1e-6)) === 0 || i === n; k.rod(post ? p : add(p, [0, 0.35, 0]), add(p, [0, h, 0]), post ? 0.075 : 0.035, m, { n: 4 }); } }); };

    // ---- signs and light
    // A painted or lit sign. {text (or lines: [...]), u, y (lower left), w, h, o, font, weight, italic, color, back (its board; leave out with cut: true for letters alone), edge: color of a border,
    // power: how brightly it glows (0: a painted board), blade: true to hang it out from the wall, both faces, draw: function (c, w, h) to paint it yourself, res: dots per foot (16 to 30 unless you say; a very big sign
    // gets as many as 220,000 dots allow). Without text it is a plain board}
    k.sign = function (q) {
      if (!(q.w > 0 && q.h > 0)) return;                    // a strip that came out with no height, between two windows say: nothing to paint
      var ppf = Math.min(q.res || clamp(64 / q.h, 16, 30), clamp(110 / q.h, 16, 36), Math.sqrt(220000 / (q.w * q.h))), pw = Math.max(4, Math.min(1024, Math.round(q.w * ppf))), ph = Math.max(4, Math.min(768, Math.round(q.h * ppf))), r = room4(pw, ph) || room4(pw >> 1, ph >> 1) || room4(pw >> 2, ph >> 2) || { x: 2, y: 2, w: 1, h: 1 }, o = q.o || 0, u = q.u, y = q.y, back = q.back ? hex(q.back) : null, avg = mix3(back || [0, 0, 0], hex(q.color || "#ffffff"), 0.30), pow = q.power || 0;
      SHEET.jobs.push({ r: r, q: q, m: name }); var m = { id: q.cut ? 11 : 10, c: [1, 1, 1], a: q.blink || 0, b: 0, d: 0, e: pow, alb: avg, emit: pow ? mulv(avg, pow) : null, thin: q.cut };
      var uv = [[r.x / SHEET.w, (r.y + r.h) / SHEET.h], [(r.x + r.w) / SHEET.w, (r.y + r.h) / SHEET.h], [(r.x + r.w) / SHEET.w, r.y / SHEET.h], [r.x / SHEET.w, r.y / SHEET.h]], opt = { uv: uv, blend: q.cut, cell: q.cell || (q.cut ? 4 : 5) };
      if (q.plane) k.face(q.plane(u, y), q.plane(u + q.w, y), q.plane(u + q.w, y + q.h), q.plane(u, y + q.h), m, opt);
      else if (q.blade) { var t = q.thick || 0.5, e = q.rim || OF.paint(q.back || "#222222", { rough: 0.5 }); k.box(u - t / 2, u + t / 2, y, y + q.h, o, o + q.w, e, { skip: "left right" }); k.face([u - t / 2, y, o], [u - t / 2, y, o + q.w], [u - t / 2, y + q.h, o + q.w], [u - t / 2, y + q.h, o], m, opt); k.face([u + t / 2, y, o + q.w], [u + t / 2, y, o], [u + t / 2, y + q.h, o], [u + t / 2, y + q.h, o + q.w], m, opt); }
      else { var th = q.thick === undefined ? 0.35 : q.thick; if (!q.cut && th) k.box(u, u + q.w, y, y + q.h, o, o + th, q.rim || OF.paint(q.back || "#222222", { rough: 0.5 }), { skip: "front" }); var z = q.cut ? o + (q.lift || 0.05) : o + th; k.face([u, y, z], [u + q.w, y, z], [u + q.w, y + q.h, z], [u, y + q.h, z], m, opt); }
      if (pow && q.halo !== 0) glare(q.w, q.h, 0.8, q.glow || q.color || "#ffffff", 0.10 * pow, q.blink, function (a, b, out) { return q.blade ? [u, y + b, o + a] : [u + a, y + b, o + Math.max(1, out)]; });
    };
    // The glare of a sign w wide and h high. A wide or tall one gets a row of small glares: the wall behind cuts a big one in half. at(a, b, out): the spot that far along it, up it and out from it
    function glare(w, h, r, c, a, blink, at) {
      var L = Math.max(w, h), B = Math.min(w, h), n = L > B * 1.7 && L > 6 ? Math.min(14, Math.ceil(L / (B * 0.7) - 1e-6)) : 1, R = n > 1 ? Math.max(B * 1.4, L / n / 0.55) : L * r, i, t, p, all = 1; for (i = 1; i < n && i * L / n < R; i++) all += 2 * Math.pow(1 - i * L / n / R, 2);
      for (i = 0; i < n; i++) { t = (i + 0.5) / n * L; p = w > h ? at(t, h / 2, R * 0.3) : at(w / 2, t, R * 0.3); k.halo(p[0], p[1], p[2], R, c, a / all, blink); }
    }
    // Glass tubes. {text or paths: [[[u, y], ...], ...], u, y, h: letter height, o, color, power, slant, gap, wide, r}. Gives its width back.
    k.neon = function (q) {
      var h = q.h || 2, w = h * (q.wide || 0.62), g = q.gap === undefined ? h * 0.26 : q.gap, x = q.u, o = (q.o || 0) + 0.22, m = OF.light(q.color || "#ff2a18", q.power === undefined ? 5 : q.power, { blink: q.blink }), r = q.r || 0.075, lines = [], c = hex(q.color || "#ff2a18");
      if (q.paths) q.paths.forEach(function (p) { lines.push(p.map(function (a) { return [q.u + a[0], q.y + a[1]]; })); }); else q.text.toUpperCase().split("").forEach(function (ch) { if (ch === " ") { x += w * 0.7; return; } var t = TUBE[ch]; if (!t) return; var nw = ch === "I" || ch === "'" || ch === "." || ch === "!" ? 0.25 : 1; t.split("|").forEach(function (s) { var bend = s.charAt(0) === "~", p = (bend ? s.slice(1) : s).split(" ").map(function (a) { var px = +a.charAt(0), py = +a.charAt(1); return [x + (nw < 1 ? (px - 4) / 8 * w + w * 0.12 : px / 8 * w) + (q.slant || 0) * py / 9 * h, q.y + py / 9 * h]; }); lines.push(bend ? curve(p, 3) : p); }); x += w * nw + g; });
      var glass = lines; if (q.twin) { glass = []; lines.forEach(function (p) { [-1, 1].forEach(function (s) { glass.push(p.map(function (a, i) { var b = p[Math.max(0, i - 1)], c2 = p[Math.min(p.length - 1, i + 1)], e = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, f = Math.hypot(c2[0] - a[0], c2[1] - a[1]) || 1, n1 = [-(a[1] - b[1]) / e, (a[0] - b[0]) / e], n2 = [-(c2[1] - a[1]) / f, (c2[0] - a[0]) / f]; if (!i) n1 = n2; if (i === p.length - 1) n2 = n1; var d = [n1[0] + n2[0], n1[1] + n2[1]], l = Math.hypot(d[0], d[1]) || 1, cs = Math.max(0.45, (d[0] * n1[0] + d[1] * n1[1]) / l); return [a[0] + d[0] / l * s * q.twin / 2 / cs, a[1] + d[1] / l * s * q.twin / 2 / cs]; })); }); }); }      // twin: letters outlined by two tubes this far apart
      k.group(function () { glass.forEach(function (p) { k.tube(p.map(function (a) { return [a[0], a[1], o]; }), r, m, { n: 5 }); }); });
      var end = q.paths ? Math.max.apply(null, lines.map(function (p) { return Math.max.apply(null, p.map(function (a) { return a[0]; })); })) : x - g, W = end - q.u, cast = q.cast === undefined ? 1 : q.cast, step = Math.max(0.6, h * 0.42);
      if (cast > 0) lines.forEach(function (p) { var i, d = 0, next = step / 2, all = 0; for (i = 1; i < p.length; i++) all += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); var n = Math.max(1, Math.round(all / step + 1e-6)), each = all / n; next = each / 2; for (i = 1; i < p.length; i++) { var l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); while (next <= d + l + 1e-6 && l > 0) { var t = (next - d) / l; k.light(lerp(p[i - 1][0], p[i][0], t), lerp(p[i - 1][1], p[i][1], t), o + 0.12, c, cast * 0.030 * each, { r: each * 0.5 }); next += each; } d += l; } });
      glare(W, h, W > h ? 0.6 : 1, q.color || "#ff2a18", 0.05 * Math.min(1, cast), q.blink, function (a, b, out) { return [q.u + a, q.y + b, o + Math.max(0.6, out)]; }); return W;
    };
    // A lamp, for the light worked out ahead of time. power: how bright the ground is ten feet away. r: its size. down: true if it is shaded and throws its light down; up: true if it stands at the foot of a wall, a column or a flag
    // and throws it up, in a soft cone. (k.lamp is the same thing.)
    k.light = k.lamp = function (u, y, o, c, power, q) { q = q || {}; var l = { p: pt([u, y, o]), c: mulv(hex(c), power === undefined ? 1 : power), r: q.r || 0.25, down: q.down && !q.up ? 1 : 0 }; if (q.up) l.up = 1; lights.push(l); };
    // The glare round something bright, drawn as you look at it.
    k.halo = function (u, y, o, r, c, a, blink) { halos.push({ p: pt([u, y, o]), r: r, c: hex(c), a: a === undefined ? 0.3 : a, b: blink || 0 }); };
    k.smoke = function (u, y, o, size2) { smokes.push({ p: pt([u, y, o]), s: size2 || 1 }); };
    // Someone, or something, to be put here when it is drawn: k.spot("person", u, o, {y, turn, pose}), "tree" {kind, h}, "car" {kind, color, turn}
    k.spot = function (what, u, o, q) { q = q || {}; var p = pt([u, q.y || 0, o]), f = dr([Math.sin((q.turn || 0) * Math.PI / 180), 0, Math.cos((q.turn || 0) * Math.PI / 180)]); spots.push({ what: what, p: p, turn: Math.atan2(f[0], f[2]) * 180 / Math.PI, q: q, h: rnd() }); };
    k.goose = function (u, y, o, q) { q = q || {}; var m = q.m || OF.paint("#141416", { rough: 0.4 }), z = q.out || 1.9; k.group(function () { k.tube(curve([[u, y, o], [u, y + 0.7, o + z * 0.35], [u, y + 0.75, o + z * 0.8], [u, y + 0.2, o + z]], 3), 0.05, m, { n: 4 }); k.lathe([[0.42, y - 0.22], [0.36, y - 0.05], [0.14, y + 0.18], [0.02, y + 0.26]], u, o + z, m, { n: 8 }); k.ball([u, y - 0.12, o + z], 0.16, OF.light(q.color || "#ffd7a0", 7), { n: 6 }); }); k.light(u, y - 0.25, o + z, q.color || "#ffd7a0", q.power === undefined ? 0.55 : q.power, { down: true }); k.halo(u, y - 0.2, o + z + 0.1, 1.5, q.color || "#ffd7a0", 0.25); };
    k.lantern = function (u, y, o, q) { q = q || {}; var m = q.m || OF.paint("#141416", { rough: 0.4 }), s = q.size || 1; k.group(function () { k.box(u - 0.10 * s, u + 0.10 * s, y - 0.1, y + 0.5 * s, o, o + 0.3 * s, m); k.box(u - 0.26 * s, u + 0.26 * s, y, y + 0.8 * s, o + 0.2 * s, o + 0.72 * s, OF.light(q.color || "#ffcf90", 4.5)); k.box(u - 0.32 * s, u + 0.32 * s, y + 0.8 * s, y + 0.95 * s, o + 0.14 * s, o + 0.78 * s, m); k.box(u - 0.32 * s, u + 0.32 * s, y - 0.1 * s, y, o + 0.14 * s, o + 0.78 * s, m); }); k.light(u, y + 0.4 * s, o + 0.9 * s, q.color || "#ffcf90", q.power === undefined ? 0.45 : q.power); k.halo(u, y + 0.4 * s, o + 0.9, 1.7 * s, q.color || "#ffcf90", 0.28); };
    // A line of small bulbs between two points.
    k.strings = function (a, b, q) { q = q || {}; var n = Math.max(2, Math.round(len(sub(b, a)) / (q.gap || 1.6) + 1e-6)), sag = q.sag === undefined ? 1.2 : q.sag, p = [], i, m = OF.light(q.color || "#ffc67a", q.power || 5); for (i = 0; i <= n; i++) { var t = i / n, c = mix3(a, b, t); c[1] -= sag * 4 * t * (1 - t); p.push(c); } k.group(function () { k.tube(p, 0.025, OF.paint("#0c0c0d"), { n: 3 }); p.forEach(function (c, i) { if (i && i < n) k.ball([c[0], c[1] - 0.16, c[2]], 0.12, m, { n: 4 }); }); }); for (i = 1; i < 4; i++) { var c2 = p[Math.round(n * i / 4)]; k.light(c2[0], c2[1] - 0.4, c2[2], q.color || "#ffc67a", (q.cast || 0.22)); } };

    // ---- things that stand about
    k.leaves = function (q) {                              // a bush, a vine, the crown of a tree: leaves scattered through a rounded space. {at: [u, y, o], r: [u, y, o], n, size, m: [materials], shell: 0 through and through, 1 on the skin only, keep: function (p) true to keep}
      var r = typeof q.r === "number" ? [q.r, q.r, q.r] : q.r, ms = [].concat(q.m || OF.leaf("#3f4f22")), n = q.n === undefined ? 200 : q.n, i, s = q.size || 0.4, sh = q.shell === undefined ? 0.6 : q.shell, was = wide; wide = Math.max(was, (q.share || Math.min(r[0], r[1], r[2]) * 0.5) / 1.25);
      var X = XS, w = xo, x0 = X[w], x1 = X[w + 1], x2 = X[w + 2], x3 = X[w + 3], x4 = X[w + 4], x5 = X[w + 5], x6 = X[w + 6], x7 = X[w + 7], x8 = X[w + 8], x9 = X[w + 9], xa = X[w + 10], xb = X[w + 11], c0 = q.at[0], c1 = q.at[1], c2 = q.at[2], r0 = r[0], r1 = r[1], r2 = r[2], keep = q.keep, gr = grid();
      for (i = 0; i < n; i++) {
        var y = rnd() * 2 - 1, a = rnd() * 6.2832, h = Math.sqrt(1 - y * y), d0 = h * Math.sin(a), d2 = h * Math.cos(a), t = rnd(), p0, p1, p2, e0, e1, e2, l, n0, n1, n2, g0, g1, g2, f0, f1, f2, u, v, j, b, c, mi; t = Math.pow(t + (1 - t) * sh, 0.4); p0 = c0 + d0 * r0 * t; p1 = c1 + y * r1 * t; p2 = c2 + d2 * r2 * t; if (keep && !q.keep([p0, p1, p2])) { rnd(); rnd(); rnd(); rnd(); continue; }
        e0 = rnd() - 0.5; e1 = rnd() - 0.5; e2 = rnd() - 0.5; l = Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2); if (l > 1e-9) { e0 /= l; e1 /= l; e2 /= l; } else { e0 = 0; e1 = 1; e2 = 0; } n0 = d0 + e0 * 0.85; n1 = y + e1 * 0.85; n2 = d2 + e2 * 0.85; l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2); if (l > 1e-9) { n0 /= l; n1 /= l; n2 /= l; } else { n0 = 0; n1 = 1; n2 = 0; }      // how the leaf hangs, and its two edges g and f
        e0 = e0 + 0.01; e1 = e1 + 0.4; e2 = e2 + 0.02; l = Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2); if (l > 1e-9) { e0 /= l; e1 /= l; e2 /= l; } else { e0 = 0; e1 = 1; e2 = 0; } g0 = n1 * e2 - n2 * e1; g1 = n2 * e0 - n0 * e2; g2 = n0 * e1 - n1 * e0; l = Math.sqrt(g0 * g0 + g1 * g1 + g2 * g2); if (l > 1e-9) { g0 /= l; g1 /= l; g2 /= l; } else { g0 = 0; g1 = 1; g2 = 0; }
        f0 = n1 * g2 - n2 * g1; f1 = n2 * g0 - n0 * g2; f2 = n0 * g1 - n1 * g0; l = Math.sqrt(f0 * f0 + f1 * f1 + f2 * f2); if (l > 1e-9) { f0 /= l; f1 /= l; f2 /= l; } else { f0 = 0; f1 = 1; f2 = 0; } h = s * (0.75 + 0.5 * rnd()); mi = use(ms[Math.floor(rnd() * ms.length)]);
        a = d0 + n0 * 0.6; b = y + n1 * 0.6; c = d2 + n2 * 0.6; l = Math.sqrt(a * a + b * b + c * c); if (l > 1e-9) { a /= l; b /= l; c /= l; } else { a = 0; b = 1; c = 0; } n0 = x0 * a + x3 * b + x6 * c; n1 = x1 * a + x4 * b + x7 * c; n2 = x2 * a + x5 * b + x8 * c; l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2); if (l > 1e-9) { n0 /= l; n1 /= l; n2 /= l; } else { n0 = 0; n1 = 1; n2 = 0; }      // how it is shaded: as the round of the whole
        a = x0 * d0 + x3 * y + x6 * d2; b = x1 * d0 + x4 * y + x7 * d2; c = x2 * d0 + x5 * y + x8 * d2; l = Math.sqrt(a * a + b * b + c * c); if (l > 1e-9) { a /= l; b /= l; c /= l; } else { a = 0; b = 1; c = 0; } u = Math.abs(a); v = Math.abs(b); l = Math.abs(c); if (v >= u && v >= l) { a = 0; b = b > 0 ? 1 : -1; c = 0; } else if (u > l) { a = a > 0 ? 1 : -1; b = 0; c = 0; } else { a = 0; b = 0; c = c > 0 ? 1 : -1; }      // as main(dr(d))
        e0 = x0 * p0 + x3 * p1 + x6 * p2 + x9; e1 = x1 * p0 + x4 * p1 + x7 * p2 + xa; e2 = x2 * p0 + x5 * p1 + x8 * p2 + xb; if (nv + 4 > CAP) more(4); var P = VP, N = VN, T = VT, Q = VQ, L = VL, G = VG, V = VM, at = nv;
        for (j = 0; j < 4; j++) {
          l = j === 1 || j === 2 ? 1 : -1; t = j > 1 ? 1 : -1; u = h * l; v = h * t; d0 = p0 + (g0 * u + f0 * v); y = p1 + (g1 * u + f1 * v); d2 = p2 + (g2 * u + f2 * v); w = (at + j) * 3; P[w] = x0 * d0 + x3 * y + x6 * d2 + x9; P[w + 1] = x1 * d0 + x4 * y + x7 * d2 + xa; P[w + 2] = x2 * d0 + x5 * y + x8 * d2 + xb;
          N[w] = n0; N[w + 1] = n1; N[w + 2] = n2; Q[w] = e0; Q[w + 1] = e1; Q[w + 2] = e2; L[w] = a; L[w + 1] = b; L[w + 2] = c; G[at + j] = gr; V[at + j] = mi; w = (at + j) * 2; T[w] = l > 0 ? 1 : 0; T[w + 1] = t > 0 ? 1 : 0;
        }
        nv = at + 4; tri(at, at + 1, at + 2); tri(at, at + 2, at + 3);
      }
      wide = was;
    };
    // A tree, grown branch by branch. {u, o, h: its height, kind: "maple" "oak" "elm" "locust" "pear" "spruce" "cedar" "bare", color: the leaves' main colors, spread: 1, full: how thick the leaves are, 1, y}
    k.tree = function (q) {
      var D = { maple: { b: 0.26, w: 0.40, up: 0.62, n: 7, leaf: ["#a8431a", "#c4681f", "#8c2f16", "#cf8a2a"], cl: 0.20 }, oak: { b: 0.24, w: 0.52, up: 0.38, n: 8, leaf: ["#7a4320", "#8e5526", "#5f3a1c", "#6d5a26"], cl: 0.19 }, elm: { b: 0.34, w: 0.50, up: 0.72, n: 7, leaf: ["#b58a2a", "#98772a", "#c9a03a", "#6f6a28"], cl: 0.19 }, locust: { b: 0.36, w: 0.42, up: 0.6, n: 7, leaf: ["#b8932e", "#9a8a30", "#caa640", "#7f7a2c"], cl: 0.17 }, pear: { b: 0.22, w: 0.26, up: 0.95, n: 8, leaf: ["#7d2418", "#9c3a1a", "#64201a", "#a85a22"], cl: 0.16 }, bare: { b: 0.28, w: 0.46, up: 0.62, n: 8, leaf: null, cl: 0.18 } }, kd = q.kind || "maple", h = q.h || 30, y0 = q.y || 0, U = q.u || 0, O = q.o || 0, full = q.full === undefined ? 1 : q.full, i, j;
      if (kd === "spruce" || kd === "cedar") {             // evergreens: tier on tier of drooping boughs
        var ced = kd === "cedar", rad = h * (ced ? 0.16 : 0.24) * (q.spread || 1), green = (q.color || (ced ? ["#26341c", "#2f3f22", "#1d2a18"] : ["#1f2f24", "#293b2c", "#18261e"])).map(function (c) { return OF.leaf(c, { sway: 0.12, vary: 0.35, kind: "needle" }); }), was0 = wide; k.tube([[U, y0, O], [U, y0 + h * 0.96, O]], function (t) { return Math.max(0.05, h * 0.013 * (1 - t)); }, OF.boards("#3a2c20", { up: true, h: 0.5, wear: 0.9 }), { n: 6 }); wide = Math.max(was0, rad * 0.22);
        var tiers = Math.round(h * (ced ? 1.4 : 0.86)); for (i = 0; i < tiers; i++) { var t = i / tiers, yy = y0 + h * lerp(ced ? 0.03 : 0.07, 0.985, t), rr = rad * Math.pow(1 - t, ced ? 0.55 : 0.88) * (0.74 + 0.46 * rnd()) + 0.2, nb = Math.max(5, Math.round((ced ? 9 : 8) + rr * 2.1)); for (j = 0; j < nb; j++) { var a = (j + rnd() * 0.7) / nb * 6.2832 + i * 2.4, L1 = rr * (0.62 + 0.50 * rnd()), dn = ced ? -0.9 : 0.22 + 0.30 * rnd(), ca = Math.cos(a), sa = Math.sin(a), m1 = green[Math.floor(rnd() * green.length)], hw = L1 * (ced ? 0.42 : 0.44) + 0.22, tip = [U + sa * L1, yy - L1 * dn * (ced ? 0.5 : 1), O + ca * L1], mid = [U + sa * L1 * 0.5, yy - L1 * dn * 0.32, O + ca * L1 * 0.5], base = [U + sa * L1 * 0.08, yy, O + ca * L1 * 0.08], nn = unit([sa * 0.75, 0.55, ca * 0.75]), P4 = [base, add(mid, [ca * hw, -0.12 * hw, -sa * hw]), tip, add(mid, [-ca * hw, -0.12 * hw, sa * hw])].map(pt), nw = dr(nn), px = pt(add(mid, [sa * L1 * 0.3, 0, ca * L1 * 0.3])), nl = main(dr([sa, 0.4, ca])), ix = P4.map(function (w, e) { return vert(w, nw, [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]][e], m1, px, nl); }); tri(ix[0], ix[1], ix[2]); tri(ix[0], ix[2], ix[3]); } }
        wide = was0; return;
      }
      var S1 = D[kd] || D.maple, bark = OF.boards(kd === "pear" ? "#4a4038" : "#4b4036", { up: true, h: 0.42, wear: 1 }), R0 = h * 0.021 + 0.12, tips = [], sp = h * S1.w * (q.spread || 1), top = y0 + h * (S1.b + 0.10), lean = [(rnd() - 0.5) * 0.05 * h, (rnd() - 0.5) * 0.05 * h];
      function limb(a, dir, L, r, deep) {                  // a branch bends up toward the light, then forks
        var p = [a], c = a, d = dir, i, n = deep ? 3 : 4; for (i = 0; i < n; i++) { d = unit([d[0] + (rnd() - 0.5) * 0.34, d[1] + 0.11 + (rnd() - 0.5) * 0.18, d[2] + (rnd() - 0.5) * 0.34]); c = add(c, mulv(d, L / n)); p.push(c); }
        k.tube(p, function (t) { return Math.max(0.035, r * (1 - 0.62 * t)); }, bark, { n: deep > 1 ? 3 : deep ? 4 : 6, caps: false }); if (deep < (S1.leaf && full > 0 ? 2 : 3)) { var nf = deep ? 2 : 3; for (i = 0; i < nf; i++) { var s = p[Math.min(p.length - 1, 1 + Math.floor((i + 1) / nf * (p.length - 1)))], e = unit([d[0] + (rnd() - 0.5) * 1.7, d[1] * 0.7 + rnd() * 0.45, d[2] + (rnd() - 0.5) * 1.7]); limb(s, e, L * (0.52 + 0.16 * rnd()), r * 0.45, deep + 1); } } tips.push([c, deep]); }
      k.group(function () {
        wide = 5; k.tube([[U, y0 - 0.3, O], [U + lean[0] * 0.1, y0 + 0.5, O + lean[1] * 0.1], [U + lean[0] * 0.4, y0 + (top - y0) * 0.5, O + lean[1] * 0.4], [U + lean[0], top, O + lean[1]]], function (t) { return R0 * (t < 0.12 ? 1.45 : 1.05 - 0.35 * t); }, bark, { n: 8, caps: false });
        for (i = 0; i < S1.n; i++) { var a = (i + 0.6 * rnd()) / S1.n * 6.2832, up = S1.up * (i % 3 === 0 ? 1.7 : 1) * (0.8 + 0.4 * rnd()), d = unit([Math.sin(a), up, Math.cos(a)]), y = lerp(y0 + h * S1.b, top, i / (S1.n - 1)), f = (y - y0) / (top - y0); limb([U + lean[0] * f, y, O + lean[1] * f], d, Math.min(sp / Math.max(0.35, Math.hypot(d[0], d[2])) * 0.74, h * 0.52), R0 * 0.52, 0); }
      });
      if (!S1.leaf || !full) return; var cols = (q.color || S1.leaf).map(function (c) { return OF.leaf(c, { sway: 0.55, vary: 0.45, kind: kd === "locust" || kd === "elm" ? "small" : "broad" }); }), cr = h * S1.cl;
      tips.forEach(function (e, i) { var p = e[0], r = cr * (e[1] ? 0.82 : 1.05) * (0.78 + 0.44 * rnd()), two = [cols[i % cols.length], cols[(i * 3 + 1) % cols.length], cols[i % cols.length]]; k.leaves({ at: [p[0], Math.max(y0 + h * S1.b * 0.85 + r * 0.5, p[1] - r * 0.1), p[2]], r: [r, r * 0.72, r], n: Math.round(full * (e[1] ? 20 : 30)), size: h * 0.030 + 0.42, m: two, shell: 0.55, share: r * 0.55 }); });
    };
    k.bush = function (u, o, r, q) { q = q || {}; k.leaves({ at: [u, (q.y || 0) + r * 0.8, o], r: [r, r * (q.tall || 0.9), r], n: q.n === undefined ? Math.round(46 * r * r) : q.n, size: q.size || 0.42, m: q.m || [OF.leaf("#2f3f1c"), OF.leaf("#3c4d22"), OF.leaf("#26341a")], shell: 0.8 }); };
    k.planter = function (u, o, q) { q = q || {}; var w = q.w || 3, h = q.h || 1.7, d = q.d || w, m = q.m || OF.paint("#5d5a54", { rough: 0.9 }); k.group(function () { k.box(u - w / 2, u + w / 2, 0, h, o - d / 2, o + d / 2, m); k.box(u - w / 2 - 0.1, u + w / 2 + 0.1, h, h + 0.18, o - d / 2 - 0.1, o + d / 2 + 0.1, m); }); k.leaves({ at: [u, h + 0.5, o], r: [w * 0.46, 1, d * 0.46], n: Math.round(38 * w), size: 0.38, m: q.leaf || [OF.leaf("#4a4f22"), OF.leaf("#7a4a1c"), OF.leaf("#5f3a5a"), OF.leaf("#333f1e")], shell: 0.5 }); };
    k.table = function (u, o, q) {                         // a round cafe table, chairs, and an umbrella if q.shade names a cloth
      q = q || {}; var m = q.m || OF.metal("#1b1c1e", { rough: 0.5 }), y = q.y || 0, n = q.chairs === undefined ? 3 : q.chairs, r = q.r || 1.25, s = rnd() * 6; k.group(function () { k.lathe([[0.03, y], [0.6, y + 0.02], [0.08, y + 0.12], [0.07, y + 2.35], [r, y + 2.38], [r, y + 2.48], [0, y + 2.48]], u, o, m, { n: 10 });
        for (var i = 0; i < n; i++) { var a = s + i / n * 6.2832; k.at({ at: [u + Math.sin(a) * (r + 0.75), y, o + Math.cos(a) * (r + 0.75)], turn: a * 57.2958 + 180 }, function () { chair(m); if (q.people && rnd() < q.people) k.spot("person", 0, 0.05, { y: 0, turn: 0, pose: "sit" }); }); } });
      if (q.shade) { var c = q.shade, c2 = q.shade2 || c, R0 = q.span || 3.9, top = y + (q.high || 8.5), ribs = q.ribs || 8, wood = q.pole || m, e; k.rod([u, y, o], [u, top + 0.25, o], 0.07, wood); k.ball([u, top + 0.3, o], 0.13, wood, { n: 6 });
        for (var i = 0; i < ribs; i++) { var a0 = i / ribs * 6.2832, a1 = (i + 1) / ribs * 6.2832, rows = [], drop = [], cc = i % 2 ? c2 : c; for (var f = 0; f <= 4; f++) { var row = []; for (e = 0; e <= 4; e++) { var t = f / 4, g = lerp(a0, a1, e / 4), sl = Math.sin(e / 4 * Math.PI), rr = R0 * t * (1 - 0.075 * sl); row.push([u + Math.sin(g) * rr, top - 1.75 * Math.pow(t, 1.18) - 0.10 * sl * t * t, o + Math.cos(g) * rr]); } rows.push(row); } k.loft(rows, cc, { closed: false, flip: true }); k.loft(rows.map(function (r) { return r.map(function (p) { return [p[0], p[1] - 0.03, p[2]]; }); }), cc, { closed: false });
          drop = [rows[4], rows[4].map(function (p, j) { return [p[0], p[1] - 0.30 - 0.07 * Math.sin(j / 4 * Math.PI), p[2]]; })]; k.loft(drop, cc, { closed: false, flip: true }); k.rod(rows[1][0], rows[4][0], 0.025, wood, { n: 3 }); } }
    };
    function chair(m) { k.box(-0.72, 0.72, 1.42, 1.52, -0.7, 0.7, m, { all: true }); [[-0.66, -0.62], [0.66, -0.62], [-0.66, 0.62], [0.66, 0.62]].forEach(function (p) { k.rod([p[0], 0, p[1]], [p[0], p[1] < 0 ? 2.95 : 1.45, p[1]], 0.045, m, { n: 4 }); }); [1.95, 2.4, 2.85].forEach(function (y) { k.box(-0.66, 0.66, y - 0.09, y + 0.09, -0.68, -0.60, m, { all: true }); }); }
    k.chair = function (u, o, turn, m, y) { k.group(function () { k.at({ at: [u, y || 0, o], turn: turn || 0 }, function () { chair(m || OF.metal("#1b1c1e")); }); }); };
    k.bench = function (u, o, turn, q) { q = q || {}; var w = OF.boards(q.wood || "#6b4a2c", { h: 0.3 }), m = OF.paint("#17181a", { rough: 0.5 }), L0 = (q.w || 6) / 2; k.group(function () { k.at({ at: [u, 0, o], turn: turn || 0 }, function () { for (var i = 0; i < 4; i++) k.box(-L0, L0, 1.42, 1.54, -0.75 + i * 0.4, -0.42 + i * 0.4, w, { all: true }); for (i = 0; i < 3; i++) k.box(-L0, L0, 1.85 + i * 0.42, 2.17 + i * 0.42, -0.98 - i * 0.06, -0.88 - i * 0.06, w, { all: true }); [-L0 + 0.5, 0, L0 - 0.5].forEach(function (g) { k.box(g - 0.08, g + 0.08, 0, 1.42, -0.8, 0.8, m, { all: true }); k.box(g - 0.08, g + 0.08, 1.42, 3.0, -1.08, -0.94, m, { all: true }); }); }); }); };
    k.board = function (u, o, turn, q) {                   // the chalkboard on the sidewalk
      q = q || {}; var m = OF.paint("#2a1c12", { rough: 0.7 }); k.at({ at: [u, 0, o], turn: turn || 0 }, function () { [-1, 1].forEach(function (s) { k.at({ at: [0, 0, 0.72 * s], turn: s > 0 ? 0 : 180, lean: -11 }, function () { k.group(function () { k.box(-1, 1, 0, 3.4, -0.06, 0.06, m); }); if (s > 0) k.sign({ u: -0.85, y: 0.35, w: 1.7, h: 2.85, o: 0.06, thick: 0.01, back: "#121512", res: 34, draw: q.draw || function (c, w, h) { c.fillStyle = "#121512"; c.fillRect(0, 0, w, h); c.fillStyle = "#e9e4cf"; c.textAlign = "center"; c.font = "700 " + h * 0.13 + "px " + FACE.script; (q.lines || ["Tonight", "2 for 1", "wings"]).forEach(function (t, i) { c.fillText(t, w / 2, h * (0.24 + i * 0.2), w * 0.9); }); } }); }); }); });
    };
    k.unit = unit; k.vent = function (u, o, y, s) { s = s || 1; var m = OF.metal("#7c7f82", { rough: 0.6 }); k.group(function () { k.box(u - 2 * s, u + 2 * s, y, y + 2.6 * s, o - 1.6 * s, o + 1.6 * s, m); k.box(u - 1.8 * s, u + 1.8 * s, y + 0.4 * s, y + 2.1 * s, o + 1.6 * s, o + 1.64 * s, OF.metal("#3a3c3e", { rib: 0.25, across: true })); k.lathe([[0.9 * s, y + 2.6 * s], [0.9 * s, y + 3 * s], [0.1, y + 3 * s]], u - 0.7 * s, o, m, { n: 10 }); }); };
    k.chimney = function (u, o, y0, y1, q) { q = q || {}; var w = q.w || 2, m = q.m || OF.brick("#6b3f30"); k.box(u - w / 2, u + w / 2, y0, y1, o - w / 2, o + w / 2, m, { all: true }); k.box(u - w / 2 - 0.2, u + w / 2 + 0.2, y1 - 0.8, y1 - 0.4, o - w / 2 - 0.2, o + w / 2 + 0.2, m, { all: true }); k.box(u - w / 2 - 0.12, u + w / 2 + 0.12, y1, y1 + 0.25, o - w / 2 - 0.12, o + w / 2 + 0.12, OF.stone("#8f897c", { h: 2 }), { all: true }); if (q.smoke) k.smoke(u, y1 + 0.4, o, w); };

    // What was built. k.done writes it out as ordinary lists, for the tracer and for the models that go over it once more; pack reads the rows as they stand (k.swift).
    k.swift = function () { rooms(); gather(); mats.forEach(function (m) { delete m.ix; }); return { name: name, w: k.w, h: k.h, d: k.d, plot: k.plot === false ? [0, 0, 0, 0] : k.plot || [-24, k.w + 24, 0, 64], mats: mats, lights: lights, halos: halos, spots: spots, smokes: smokes, tones: tones, thin: thins, greens: greens }; };
    k.done = plain; function plain() {
      var b = k.swift(), n = nv, lent = LEND, C = null, Q, L = lent ? new Int32Array(n * 2) : [], S0 = [], i, j, c, P = own(VP, n * 3), out; if (thins.length) P.thin = thins; function own(a, m) { a = a.subarray(0, m); return lent ? a : Array.from(a); }
      function hues() { var i, c; if (!C) { C = []; Q = []; for (i = 0; i < n; i++) { c = tones[VM[i]]; C.push(c[0], c[1], c[2], c[3]); Q.push(c[4], c[5], c[6], c[7]); } for (i = 0; i < greens.length; i += 2) C[greens[i] * 4 + 1] = greens[i + 1]; } return [C, Q]; }
      for (i = 0; i < n; i++) { L[i * 2] = VS[i]; L[i * 2 + 1] = VM[i]; } for (i = 0; i < nS; i++) { S0.push(c = []); for (j = 0; j < 7; j++) c.push(SS[i * 7 + j]); }
      out = { name: name, w: b.w, h: b.h, d: b.d, plot: b.plot, P: P, N: own(VN, n * 3), T: own(VT, n * 2), C: null, Q: null, L: L, I: own(VI, ni), J: own(VJ, nj), S: S0, mats: mats, lights: lights, halos: halos, spots: spots, smokes: smokes };
      if (lent) { out.tones = tones; out.greens = greens; out.hued = function () { return !!C; }; ["C", "Q"].forEach(function (x, i) { Object.defineProperty(out, x, { get: function () { return hues()[i]; } }); }); } else { C = hues(); out.C = C[0]; out.Q = C[1]; } return out;      // lent to a model that goes over them on their way to pack: the rows themselves, and the colors only if it asks for them
    }
    k.plain = plain;
    return k;
  }
  // A material as every corner made of it says it: its color, how brightly it shines, its number and three settings
  function tone(m) { var c = m.raw || m.c; return m.raw ? [c[0] * 255, c[1] * 255, c[2] * 255, 0, m.id, m.a, m.b, m.d] : [Math.sqrt(clamp(c[0], 0, 1)) * 255, Math.sqrt(clamp(c[1], 0, 1)) * 255, Math.sqrt(clamp(c[2], 0, 1)) * 255, Math.sqrt(clamp(m.e / 12, 0, 1)) * 255, m.id, m.a, m.b, m.d]; }
  var EDGE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

  // ---------- the models, by name
  var MODELS = {}, FACE = { sport: "'Antonio','Arial Narrow',sans-serif", plain: "'Roboto','Helvetica Neue',Arial,sans-serif", narrow: "'Roboto Condensed','Arial Narrow',sans-serif", serif: "Georgia,'Times New Roman','Noto Serif',serif", slab: "Rockwell,'Roboto Slab','Courier New',Georgia,serif", script: "'Snell Roundhand','Segoe Script','Dancing Script','Brush Script MT',cursive", fat: "Impact,'Arial Black','Roboto Condensed',sans-serif", old: "'Old English Text MT','UnifrakturCook',Luminari,Papyrus,Georgia,serif" };
  function model(name, size, fn) { MODELS[name] = { size: size, fn: fn }; }
  function make(name) { var m = MODELS[name]; if (!m) throw new Error("no such model: " + name); var k = Kit(name, m.size); m.fn(k); return k; }
  function build(name) { SKY = [[0, 0, SHEET.w]]; return make(name).done(); }
  function check(b) { var h = b.S.length; b.S.forEach(function (s) { h = Math.imul(h ^ Math.floor(s[0] * 4 + 0.13) + 31 * Math.floor(s[1] * 4 + 0.13) + 977 * Math.floor(s[2] * 4 + 0.13), 16777619); }); return h >>> 0; }

  // The four parts of pack that go through every corner or every point: each a function of its own, which runs many times faster than the same loop inside pack
  function checkup() { var h = nS, i; for (i = 0; i < nS; i += 256) h = checked(h, i * 7, Math.min(nS, i + 256) * 7); return h >>> 0; }      // as check
  function checked(h, i, e) { for (var S = SS; i < e; i += 7) h = Math.imul(h ^ Math.floor(S[i] * 4 + 0.13) + 31 * Math.floor(S[i + 1] * 4 + 0.13) + 977 * Math.floor(S[i + 2] * 4 + 0.13), 16777619); return h; }
  var B64 = new Uint8Array(256); "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".split("").forEach(function (c, i) { B64[c.charCodeAt(0)] = i; });
  function bytes(s) {                                      // what a base64 text says
    var T = B64, n = s.length, i, j, a, m, o; while (n && s.charCodeAt(n - 1) === 61) n--; o = new Uint8Array(n * 3 >> 2); m = n - n % 4; for (i = 0; i < m; i += 1024) spell(s, o, i, Math.min(m, i + 1024)); j = m / 4 * 3;
    if (n - m > 1) { a = T[s.charCodeAt(m)] << 18 | T[s.charCodeAt(m + 1)] << 12 | (n - m > 2 ? T[s.charCodeAt(m + 2)] << 6 : 0); o[j] = a >> 16; if (n - m > 2) o[j + 1] = a >> 8; } return o;
  }
  function spell(s, o, i, m) { var T = B64, j = i / 4 * 3, a; for (; i < m; i += 4, j += 3) { a = T[s.charCodeAt(i)] << 18 | T[s.charCodeAt(i + 1)] << 12 | T[s.charCodeAt(i + 2)] << 6 | T[s.charCodeAt(i + 3)]; o[j] = a >> 16; o[j + 1] = a >> 8; o[j + 2] = a; } }
  function samples(raw) {                                  // the light at every point, four bytes each
    var n = nS, sam = new Uint8Array(n * 4), S = SS, i, y, g, r = Math.sqrt; if (raw) { sam.set(raw.subarray(0, n * 4)); return sam; }
    for (i = 0; i < n; i++) { y = Math.max(0, Math.min(1, S[i * 7 + 1] / 16)); g = Math.max(0, Math.min(1, S[i * 7 + 5])) * 0.34 * (1 - 0.75 * y) + 0.02; sam[i * 4] = r(g / MOST) * 255; sam[i * 4 + 1] = r(g * 0.72 / MOST) * 255; sam[i * 4 + 2] = r(g * 0.46 / MOST) * 255; sam[i * 4 + 3] = Math.max(0.05, Math.min(1, 0.5 + 0.4 * S[i * 7 + 4])) * 255; }      // a guess, until it has been through the tracer
    return sam;
  }
  function corners(buf, n, b, sam) {                       // forty bytes a corner: where (3 numbers), which way (3 bytes and one for how thin), where on its material (2 numbers), what color (4 bytes), what it is made of (4 bytes), its light (4 bytes)
    var F = new Float32Array(buf), I8 = new Int8Array(buf), B = new Uint8Array(buf), U = new Uint32Array(buf), tones = b.tones || [], by = new Uint8Array(tones.length * 8), W = new Uint32Array(by.buffer), light = new Uint32Array(sam.buffer), i, j, m, c, t = b.thin, a, e;
    for (m = 0; m < tones.length; m++) { c = tones[m]; for (j = 0; j < 4; j++) { by[m * 8 + j] = Math.max(0, Math.min(255, Math.round(c[j]))); by[m * 8 + 4 + j] = c[j + 4]; } }
    for (i = 0; i < n; i += 256) few(F, I8, U, W, light, i, Math.min(n, i + 256));
    if (b.hued && b.hued()) for (i = 0, c = b.C, m = b.Q; i < n; i++) for (j = 0; j < 4; j++) { B[i * 40 + 24 + j] = Math.max(0, Math.min(255, Math.round(c[i * 4 + j]))); B[i * 40 + 28 + j] = m[i * 4 + j]; }
    else for (i = 0; i < b.greens.length; i += 2) B[b.greens[i] * 40 + 25] = Math.max(0, Math.min(255, Math.round(b.greens[i + 1])));
    for (i = 0; i < t.length; i += 3) { c = t[i + 2] < 0 ? Math.min(-1, Math.round(t[i + 2] * 800)) : Math.max(1, Math.round(t[i + 2] * 800)); for (a = t[i], e = a + t[i + 1]; a < e; a++) I8[a * 40 + 15] = c; }      // the byte left over beside each normal: how thick a rod is, in 800ths of a foot
  }
  function few(F, I8, U, W, light, i, n) {
    var P = VP, N = VN, T = VT, M = VM, V = VS, j = i * 3, o = i * 10, q = i * 40 + 12, m; for (; i < n; i++, j += 3, o += 10, q += 40) { F[o] = P[j]; F[o + 1] = P[j + 1]; F[o + 2] = P[j + 2]; I8[q] = N[j] * 127; I8[q + 1] = N[j + 1] * 127; I8[q + 2] = N[j + 2] * 127; F[o + 4] = T[i * 2]; F[o + 5] = T[i * 2 + 1]; m = M[i] * 2; U[o + 6] = W[m]; U[o + 7] = W[m + 1]; U[o + 8] = light[V[i]]; }
  }
  var LEND = false; function again(b) {                    // a model that went over its own lists (k.done): what it has changed goes back into the rows
    var i, n = b.P.length / 3; if (n > CAP) more(n); nv = n; if (b.P.buffer !== VP.buffer) VP.set(b.P); if (b.N.buffer !== VN.buffer) VN.set(b.N); if (b.T.buffer !== VT.buffer) VT.set(b.T); for (i = 0; i < n; i++) { VS[i] = b.L[i * 2]; VM[i] = b.L[i * 2 + 1]; }
    nS = b.S.length; if (nS * 7 > SS.length) SS = new Float64Array(nS * 7); for (i = 0; i < nS; i++) SS.set(b.S[i], i * 7); if (b.I.buffer !== VI.buffer) { ni = b.I.length; if (ni > VI.length) VI = new Uint32Array(ni); VI.set(b.I); } if (b.J.buffer !== VJ.buffer) { nj = b.J.length; if (nj > VJ.length) VJ = new Uint32Array(nj); VJ.set(b.J); } b.thin = b.P.thin || []; return b;
  }

  // A model made ready for the graphics card: every corner of it in one buffer, with its traced light beside it. l is what
  // tools/bake_town.js wrote for it: [check, points, across, deep, base64 of the points and then of the ground in front].
  var MOST = 10;                                             // the brightest light that can be stored; street.js and the tracer use the same
  function pack(name, l) {
    var j0 = SHEET.jobs.length, k, b, jobs, sheet; SKY = [[0, 0, SHEET.w]]; LEND = true; try { k = make(name); b = k.done === k.plain ? k.swift() : again(k.done()); } finally { LEND = false; } jobs = SHEET.jobs.splice(j0); sheet = tight(jobs, b);
    var n = nv, good = !!l && l[0] === checkup(), raw = l && (good || l[1] === nS) ? bytes(l[4]) : null, buf = new ArrayBuffer(n * 40), ix = new Uint32Array(ni + nj), px = null, i, any = false;
    corners(buf, n, b, samples(raw)); ix.set(VI.subarray(0, ni)); ix.set(VJ.subarray(0, nj), ni); if (raw) { px = new Uint8Array(l[2] * l[3] * 4); px.set(raw.subarray(nS * 4, nS * 4 + px.length)); for (i = 0; i < px.length && !any; i += 4) any = px[i] > 3 || px[i + 1] > 3 || px[i + 2] > 3; if (!any) px = null; }
    return { name: name, w: b.w, h: b.h, d: b.d, plot: b.plot, buf: buf, ix: ix, n: ni, nb: nj, spots: b.spots, halos: b.halos, smokes: b.smokes, lights: b.lights, baked: !!raw, old: !!l && !good, px: px, pw: l ? l[2] : 0, ph: l ? l[3] : 0, jobs: jobs, sheet: sheet };
  }
  function sizes() { var o = {}; for (var k in MODELS) o[k] = [MODELS[k].size.w, MODELS[k].size.h, MODELS[k].size.d]; return o; }

  // ---------- painting the signs
  function paint(c, j) {
    var q = j.q, r = j.r, w = r.w, h = r.h; c.save(); c.beginPath(); c.rect(r.x, r.y, w, h); c.clip(); c.clearRect(r.x, r.y, w, h); c.translate(r.x, r.y); c.textBaseline = "middle"; c.textAlign = "center"; c.lineJoin = "round";
    if (q.draw) q.draw(c, w, h, FACE);
    else {
      if (q.back && !q.cut) { c.fillStyle = q.back; c.fillRect(0, 0, w, h); } if (q.edge) { c.strokeStyle = q.edge; c.lineWidth = Math.max(2, h * (q.edgeWide || 0.05)); c.strokeRect(c.lineWidth, c.lineWidth, w - c.lineWidth * 2, h - c.lineWidth * 2); }
      var L = q.lines || (q.text === undefined ? [] : [q.text]), n = L.length, fit = q.fit || 0.86; L.forEach(function (t, i) {
        var o = t && typeof t === "object" ? t : { t: t }; if (o.t === undefined || o.t === null || o.t === "") return; var bh = h / n * (o.size || 1), size = bh * (q.tall || 0.74), f = (o.italic || q.italic ? "italic " : "") + (o.weight || q.weight || 700) + " ", face = FACE[o.font || q.font || "sport"] || o.font || q.font; c.font = f + size + "px " + face; if (c.letterSpacing !== undefined) c.letterSpacing = size * (o.space || q.space || 0) + "px"; var tw = c.measureText(o.t).width; if (tw > w * fit) { size *= w * fit / tw; c.font = f + size + "px " + face; if (c.letterSpacing !== undefined) c.letterSpacing = size * (o.space || q.space || 0) + "px"; }
        var x = w / 2, y = h * (o.y === undefined ? (i + 0.5) / n : o.y) + size * 0.045; if (o.line || q.line) { c.strokeStyle = o.line || q.line; c.lineWidth = size * (q.lineWide || 0.14); c.strokeText(o.t, x, y); } c.fillStyle = o.color || q.color || "#ffffff"; c.fillText(o.t, x, y);
      });
    }
    c.restore();
  }

  ROOT.RCTown = { model: model, build: build, check: check, pack: pack, sizes: sizes, models: MODELS, of: OF, face: FACE, hex: hex, rooms: ROOMS, roomlight: ROOMLIGHT, sheet: SHEET, paint: paint, random: random, word: word };
})();
