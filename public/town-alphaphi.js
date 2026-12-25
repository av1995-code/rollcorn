// The Alpha Phi house on East College Street: the Thomas C. Carson House of 1875, blue-gray clapboard and cream trim under a slate mansard,
// with an iron-crested cap over the middle. Sizes and colors are taken from photographs. Of lettering there is only
// the pair over the porch, and the same pair, small and silver, in the glass over the front door.
(function () {
  "use strict";
  var T = window.RCTown, M = T.of, WHOLE = { cell: 60 };

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix(a, b, t) { return a + (b - a) * t; }
  // The kit shares one light point between corners that lie near each other and face the same way. evenly() keeps the size of those patches the same all through the
  // model, and k.zone(n, fn, size) sets apart what lies close but is lit differently: the inside of the porch, the wall over it, the roof.
  function evenly(c, fn) {
    return function (k) {
      var F = k.fine, W = k.face, sub = c; k.fine = function (n, f) { var was = sub; sub = n; f(k); sub = was; }; k.zone = function (n, f, size) { F((size || c) + n * 0.002, function () { f(k); }); };
      k.face = function (a, b, d, e, m, o) { var q = { cell: sub }, i; for (i in o) if (o[i] !== undefined) q[i] = o[i]; W(a, b, d, e, m, q); }; F(c, function () { fn(k); }); k.fine = F; k.face = W;
    };
  }
  // The glass of a window with a room behind it. r: { lit, blind, hue }
  function pane(w, h, r, seed) { return { id: 6, raw: [w / 64, h / 64, r.hue], a: seed & 255, b: r.blind, d: clamp(Math.round(r.lit * 85), 0, 255), e: 0, alb: [0.02, 0.02, 0.02], emit: r.lit > 0 ? (r.hue < 0.72 ? [1, 0.62, 0.32] : [0.8, 0.9, 1]).map(function (v) { return v * r.lit * 0.34; }) : null }; }

  // ---------- painted surfaces: clapboard, slates, lattice, dentils
  // Painted once and laid over many faces. draw(c, W, H, f) paints w by h feet, f dots to the foot, from the top; back is its color as the light sees it. edge: feet round
  // the outside that are painted but not shown, so that nothing bleeds in from the next sign on the sheet. up: painted on its side, which gives tall ones finer dots. glow: how brightly it shines
  function tile(k, w, h, res, back, edge, up, draw, glow) {
    var F = k.face, got; k.face = function (a, b, c, d, m, o) { got = { m: m, uv: o.uv }; };
    k.sign({ u: 0, y: 0, w: up ? h : w, h: up ? w : h, thick: 0, res: res, back: back, color: back, power: glow || 0, halo: 0, draw: function (c, W, H) { if (up) { c.transform(0, 1, -1, 0, W, 0); draw(c, H, W, W / h); } else draw(c, W, H, W / w); } }); k.face = F;
    var U = got.uv[0][0], V = got.uv[0][1], a = got.uv[1][0] - U, b = got.uv[3][1] - V, ex = edge[0] / w, ey = edge[1] / h;
    return { m: got.m, at: function (s, t) { s = mix(ex, 1 - ex, s); t = mix(ey, 1 - ey, t); return up ? [U + a * t, V + b * (1 - s)] : [U + a * s, V + b * t]; } };
  }
  // One strip of wall or lawn, parts wide, that takes its light at the corners themselves, so that it runs on smoothly into the next strip: k.face takes it from the middle of a face in one piece
  function smooth(k, n, m, a, b, c, d, parts, uv) {
    var v = [], i, X = [0, 1, 2]; for (i = 0; i <= parts; i++) { var f = i / parts; [[a, b, 0, 1], [d, c, 3, 2]].forEach(function (e) { v.push(k.vert(X.map(function (j) { return mix(e[0][j], e[1][j], f); }), n, m, uv && [mix(uv[e[2]][0], uv[e[3]][0], f), mix(uv[e[2]][1], uv[e[3]][1], f)])); }); }
    for (i = 0; i < parts * 2; i += 2) { k.tri(v[i], v[i + 2], v[i + 3]); k.tri(v[i], v[i + 3], v[i + 1]); }
  }
  function lay(k, t, a, b, c, d, s0, t0, s1, t1, cell) { k.face(a, b, c, d, t.m, { uv: [t.at(s0, t0), t.at(s1, t0), t.at(s1, t1), t.at(s0, t1)], cell: cell || 60 }); }      // corners as for k.face; s and t say which part of the tile
  function planks(c, W, H, f) {                             // clapboard, half a foot to the course, in long clean boards: each shades the head of the one under it
    var r = T.random(3), i, x, h = 0.5 * f; for (i = 0; i < 8; i++) {
      var y = H - (i * 0.5 - 0.25) * f; x = -r() * 14 * f; while (x < W) { var L = (14 + 6 * r()) * f, a = 1 + (r() - 0.5) * 0.03; c.fillStyle = "rgb(" + [124, 136, 150].map(function (v) { return Math.round(v * a); }) + ")"; c.fillRect(x, y - h, L + 1, h + 1); c.fillStyle = "rgba(30,36,44,.10)"; c.fillRect(x, y - h, Math.max(1, f * 0.03), h); x += L; }
      var g = c.createLinearGradient(0, y - h, 0, y); [[0, "rgba(18,24,34,.70)"], [0.11, "rgba(18,24,34,.60)"], [0.20, "rgba(18,24,34,.20)"], [0.55, "rgba(18,24,34,0)"], [0.88, "rgba(255,255,255,.05)"], [1, "rgba(255,255,255,.14)"]].forEach(function (e) { g.addColorStop(e[0], e[1]); }); c.fillStyle = g; c.fillRect(0, y - h, W, h + 0.5);
    }
  }
  // Slates in bands: rows of diamonds between plain courses. bands: from the top down, "d" diamonds or "p" plain, and how many feet; fringe: cream scallops hanging over the top
  function slates(bands, seed, fringe) {
    return function (c, W, H, f) {
      var r = T.random(seed), i, j, b, y = 0, w = 0.625 * f, x, o = 0.2 * f; function shade(a) { return "rgb(" + [110, 117, 122].map(function (z) { return Math.round(z * a); }) + ")"; } function tone(l) { var v = r(); return shade(l * (0.90 + 0.20 * r()) * (v < 0.07 ? 0.84 : v > 0.95 ? 1.14 : 1)); }
      c.fillStyle = "#565f66"; c.fillRect(0, 0, W, H);
      for (b = 0; b < bands.length; b++) {
        var h = bands[b][1] * f, d = bands[b][0] === "d", n = Math.max(1, Math.round(bands[b][1] / (d ? 0.31 : 0.40))), t = h / n;
        if (!d) for (i = 0; i < n; i++) { x = -w * 1.3 * r(); while (x < W) { c.fillStyle = tone(1.04); c.fillRect(x, y + i * t, w * 1.05, t); c.fillStyle = "rgba(16,19,27,.40)"; c.fillRect(x, y + i * t, Math.max(1, f * 0.035), t); x += w * 1.05; } c.fillStyle = "rgba(14,17,25,.46)"; c.fillRect(0, y + (i + 1) * t - f * 0.07, W, f * 0.07); }
        else {                                           // one ground, the slates that differ from it in four tints, each tint in one go, and the joints as long slanting lines: few strokes for many slates
          var tint = [[], [], [], []], v, s, q; c.save(); c.beginPath(); c.rect(0, y, W, h); c.clip(); c.fillStyle = shade(0.95); c.fillRect(0, y, W, h);
          for (i = 0; i <= n; i++) for (j = 0; j < 8; j++) { v = r(); if (v > 0.62) continue; s = tint[v < 0.07 ? 0 : v < 0.32 ? 1 : v < 0.55 ? 2 : 3]; x = o + (j + (i % 2) / 2) * w; q = y + i * t; s.push([x, q]); if (j > 6) s.push([x - 8 * w, q]); if (j < 1) s.push([x + 8 * w, q]); }
          tint.forEach(function (p, e) { c.fillStyle = shade(0.95 * [0.72, 0.89, 1.12, 1.27][e]); c.beginPath(); p.forEach(function (a) { c.moveTo(a[0] - w / 2, a[1]); c.lineTo(a[0], a[1] - t); c.lineTo(a[0] + w / 2, a[1]); c.lineTo(a[0], a[1] + t); }); c.fill(); });
          c.strokeStyle = "rgba(14,17,25,.54)"; c.lineWidth = Math.max(1, f * 0.065); c.beginPath(); for (j = -Math.ceil(n / 2); j <= 9 + Math.ceil(n / 2); j++) { x = o + (j - 0.5) * w; c.moveTo(x, y); c.lineTo(x + n * w / 2, y + h); c.moveTo(x, y); c.lineTo(x - n * w / 2, y + h); } c.stroke();
          c.restore(); c.fillStyle = "rgba(14,17,25,.50)"; c.fillRect(0, y + h - f * 0.07, W, f * 0.07); }
        y += h;
      }
      for (i = 0; i < 22; i++) { x = r() * W; var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(205,208,205," + 0.09 * r() + ")"); g.addColorStop(1, "rgba(20,24,20," + 0.12 * r() + ")"); c.fillStyle = g; c.fillRect(x, 0, w * (0.2 + 0.9 * r()), H); }
      if (fringe) { var s = (W - 2 * o) / 7; c.fillStyle = "rgba(14,17,25,.42)"; c.fillRect(0, 0, W, f * 0.70); c.fillStyle = "#cbc7ba"; c.fillRect(0, 0, W, f * 0.29); c.beginPath(); for (i = 0; i < 8; i++) { c.moveTo(o + i * s + 0.31 * f, f * 0.28); c.arc(o + i * s, f * 0.28, 0.31 * f, 0, Math.PI); } c.fill(); }
    };
  }
  function fret(rows, across, hole, ground, dark) { return function (c, W, H, f) { var i, j, w = (W - 0.2 * f) / across, h = H / rows; c.fillStyle = ground; c.fillRect(0, 0, W, H); c.fillStyle = dark || "#24272b"; c.beginPath(); for (j = 0; j <= rows * 2; j++) for (i = -1; i <= across + 1; i++) { var x = 0.1 * f + (i + (j % 2 ? 0 : 0.5)) * w, y = j * h / 2, a = w * hole / 2, b = h * hole / 2; if (y < b * 0.9 || y > H - b * 0.9) continue; c.moveTo(x - a, y); c.lineTo(x, y - b); c.lineTo(x + a, y); c.lineTo(x, y + b); } c.fill(); }; }      // boards with small diamonds sawn out, or a lattice

  function slabs(c, W, H, f) {                              // two slabs of an old concrete walk: broomed across, worn, darker where the soil touches it
    var r = T.random(17), i, x, y, q; c.fillStyle = "#a9a59b"; c.fillRect(0, 0, W, H); c.fillStyle = "rgba(70,60,46,.12)"; c.fillRect(0, 0, W, H / 2);
    for (i = 0; i < 80; i++) { x = r() * W; y = r() * H; q = (0.10 + 0.95 * r() * r()) * f; c.fillStyle = r() < 0.55 ? "rgba(66,57,44," + (0.02 + 0.045 * r()) + ")" : "rgba(255,250,236," + (0.02 + 0.04 * r()) + ")"; c.beginPath(); c.ellipse(x, y, q * 1.7, q, r() * 3, 0, 6.3); c.fill(); }
    for (i = 0; i < H; i += 4) { c.fillStyle = "rgba(50,43,34," + 0.08 * r() + ")"; c.fillRect(0, i, W, 1.5); }
    [0, 1].forEach(function (s) { var g = c.createLinearGradient(s ? W : 0, 0, s ? W - 0.6 * f : 0.6 * f, 0); g.addColorStop(0, "rgba(44,34,25,.55)"); g.addColorStop(0.3, "rgba(44,34,25,.20)"); g.addColorStop(1, "rgba(44,34,25,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    [0, 0.5, 1].forEach(function (t) { y = t * H; c.fillStyle = "rgba(255,250,236,.16)"; c.fillRect(0, y - 0.17 * f, W, 0.34 * f); c.fillStyle = "rgba(34,28,21,.78)"; c.fillRect(0, y - 0.06 * f, W, 0.12 * f); });
  }
  // What is seen through the lit windows of the first floor: the stair hall, 4.4 ft wide, and beside it the sitting room, 9 ft of it. Measured in feet from the lower left corner
  function indoors(c, W, H, f) {
    var r = T.random(31), i, j; function box(x0, x1, y0, y1, col) { c.fillStyle = col; c.fillRect(x0 * f, H - y1 * f, (x1 - x0) * f, (y1 - y0) * f); }
    function glow(x, y, q, a) { var g = c.createRadialGradient(x * f, H - y * f, 0, x * f, H - y * f, q * f); g.addColorStop(0, "rgba(255,238,204," + a + ")"); g.addColorStop(0.35, "rgba(255,226,178," + a * 0.42 + ")"); g.addColorStop(1, "rgba(255,216,160,0)"); c.fillStyle = g; c.fillRect((x - q) * f, H - (y + q) * f, 2 * q * f, 2 * q * f); }
    function down(x0, x1, y0, y1, a, b) { var g = c.createLinearGradient(0, H - y1 * f, 0, H - y0 * f); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x0 * f, H - y1 * f, (x1 - x0) * f, (y1 - y0) * f); }
    // the hall: a wall, the stair going up at the left behind its rail, and a cased opening to a darker passage
    down(0, 4.4, 0, H / f, "#b9976a", "#856844"); box(2.75, 4.4, 0, 6.75, "#e0be8a"); box(2.98, 4.4, 0, 6.52, "#5c462f"); box(3.5, 4.4, 0, 5.4, "#836743"); c.fillStyle = "#4a3521"; c.beginPath(); [[0, 3.0], [2.1, 6.1], [2.1, 5.5], [0, 2.4]].forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](p[0] * f, H - p[1] * f); }); c.fill(); c.strokeStyle = "#c9ab7c"; c.lineWidth = 0.07 * f; c.beginPath(); for (i = 0; i < 6; i++) { c.moveTo((0.18 + i * 0.36) * f, H - (3.1 + i * 0.53) * f); c.lineTo((0.18 + i * 0.36) * f, H - (4.9 + i * 0.53) * f); } c.stroke(); c.strokeStyle = "#3a2716"; c.lineWidth = 0.15 * f; c.beginPath(); c.moveTo(0, H - 4.65 * f); c.lineTo(2.3 * f, H - 8.0 * f); c.stroke(); glow(2.3, 8.3, 3.4, 0.55);
    // the sitting room: a papered wall under a picture rail, a floor lamp, an opal globe on a chain, a door, a case of books, and the backs of two chairs
    down(4.4, W / f, 0, H / f, "#8a7a5b", "#6d5c41"); box(4.4, W / f, 6.55, 6.72, "#b5a27c"); down(4.4, W / f, 6.72, H / f, "#aa9a78", "#988764"); box(6.55, 8.35, 0, 5.0, "#a8946c"); box(6.75, 8.15, 0, 4.78, "#6f583a"); box(6.92, 7.98, 2.6, 4.5, "#5f4a30"); box(11.2, W / f, 0, 5.5, "#4a3420"); for (j = 0; j < 4; j++) { box(11.32, W / f, 0.15 + j * 1.32, 1.36 + j * 1.32, "#2e2013"); for (i = 0; i < 13; i++) { var x = 11.36 + i * 0.165; if (r() < 0.86) box(x, x + 0.13, 0.17 + j * 1.32, 0.90 + 0.36 * r() + j * 1.32, ["#7d5a3a", "#58402f", "#6e6244", "#83694a", "#4f4b3c", "#6b4334"][Math.floor(r() * 6)]); } }
    glow(5.35, 3.1, 3.2, 0.62); box(5.31, 5.39, 0, 2.4, "#3a2a19"); c.fillStyle = "#fbe6bd"; c.beginPath(); [[4.95, 2.35], [5.75, 2.35], [5.58, 3.15], [5.12, 3.15]].forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](p[0] * f, H - p[1] * f); }); c.fill();
    glow(8.91, 5.75, 3.0, 0.66); c.strokeStyle = "#4b371f"; c.lineWidth = 0.05 * f; c.beginPath(); c.moveTo(8.91 * f, 0); c.lineTo(8.91 * f, H - 6.1 * f); c.stroke(); box(8.79, 9.03, 6.08, 6.22, "#4b371f"); c.fillStyle = "#fff2d6"; c.beginPath(); c.arc(8.91 * f, H - 5.72 * f, 0.38 * f, 0, 6.3); c.fill();
    c.fillStyle = "#3b2a1a"; [[4.4, 6.0, 0.75], [8.5, 10.1, 0.9]].forEach(function (q) { c.beginPath(); c.moveTo(q[0] * f, H); c.lineTo(q[0] * f, H - q[2] * f); c.quadraticCurveTo((q[0] + q[1]) / 2 * f, H - (q[2] + 0.45) * f, q[1] * f, H - q[2] * f); c.lineTo(q[1] * f, H); c.fill(); });
    // thin curtains at the sides of each of the three windows
    [4.4, 7.70, 10.98].forEach(function (a) { [a + 0.1, a + 1.72].forEach(function (x) { for (i = 0; i < 4; i++) { var y = x + i * 0.15, g = c.createLinearGradient(y * f, 0, (y + 0.15) * f, 0); g.addColorStop(0, "rgba(196,170,124,.80)"); g.addColorStop(0.5, "rgba(243,222,180,.90)"); g.addColorStop(1, "rgba(176,148,104,.80)"); c.fillStyle = g; c.fillRect(y * f, 0, 0.15 * f + 1, H); } }); });
  }
  function lipped(c, W, H) {                                // the fine lips of a crown, seen from the front: light fillets with a dark line under each, and the shaded hollow at the foot
    var g = c.createLinearGradient(0, 0, 0, H); [[0, "#e0dcce"], [0.055, "#e0dcce"], [0.06, "#928e85"], [0.09, "#928e85"], [0.10, "#dad6c8"], [0.24, "#c8c4b7"], [0.265, "#8a867e"], [0.295, "#8a867e"], [0.305, "#dcd8ca"], [0.40, "#d3cfc1"], [0.405, "#8f8b82"], [0.435, "#8f8b82"], [0.445, "#cdc9bc"], [0.58, "#bfbbaf"], [0.59, "#7f7b74"], [0.62, "#7f7b74"], [0.63, "#bbb7ab"], [0.9, "#a5a197"], [1, "#969289"]].forEach(function (e) { g.addColorStop(e[0], e[1]); }); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function sunroom(c, W, H, f) {                            // the sunroom from outside: a quiet lamp far back, a sofa's back and a tall plant, and before them the fine grid of the windows
    var g = c.createLinearGradient(0, 0, 0, H), i, j; g.addColorStop(0, "#8f7c58"); g.addColorStop(0.6, "#77643f"); g.addColorStop(1, "#4a3c28"); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = "#5f4f36"; c.fillRect(6.3 * f, H - 6.4 * f, 2.5 * f, 6.4 * f); c.fillStyle = "#8a7650"; c.fillRect(6.5 * f, H - 6.2 * f, 2.1 * f, 6.2 * f);
    g = c.createRadialGradient(4.6 * f, H - 4.1 * f, 0, 4.6 * f, H - 4.1 * f, 3.6 * f); g.addColorStop(0, "rgba(255,232,190,.95)"); g.addColorStop(0.2, "rgba(255,222,170,.45)"); g.addColorStop(1, "rgba(255,214,156,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = "#33291c"; c.fillRect(2.6 * f, H - 1.7 * f, 5.0 * f, 1.7 * f); c.fillStyle = "#2c3420"; c.beginPath(); for (i = 0; i < 9; i++) { var a = -1.2 + i * 0.3, x = 9.4 * f, y = H - 2.0 * f; c.moveTo(x, y); c.quadraticCurveTo(x + Math.sin(a) * 0.9 * f - 0.25 * f, y - 1.6 * f, x + Math.sin(a) * 1.7 * f, y - Math.cos(a) * (2.6 + (i % 3) * 0.5) * f); c.quadraticCurveTo(x + Math.sin(a) * 0.9 * f + 0.25 * f, y - 1.3 * f, x, y); } c.fill(); c.fillRect(9.0 * f, H - 2.0 * f, 0.8 * f, 2.0 * f);
    c.fillStyle = "#191a1b"; for (j = 0; j < 3; j++) for (i = 1; i < 5; i++) c.fillRect((j * W / 3) + i * W / 15 - 0.035 * f, 0, 0.07 * f, H); for (i = 1; i < 7; i++) c.fillRect(0, i * H / 7 - 0.035 * f, W, 0.07 * f);
  }
  // The skin of a low spruce, 2.06 by 1.57 feet: short shoots, each with its needles, in tiers: the dark ones in the hollow under a tier first, the pale tips on its edge last
  function shoots(c, W, H) {
    var r = T.random(91), f = W / 2.06, N = 9, B = [], i, j; c.fillStyle = "#26342b"; c.fillRect(0, 0, W, H); if (typeof Path2D === "undefined") return; c.lineCap = "round"; for (i = 0; i <= N; i++) B.push([new Path2D(), new Path2D()]);
    function high(x, y) { var a = y / 0.5 + 0.32 * Math.sin(x * 3.1 + 1) + 0.18 * Math.sin(x * 7.3 + y * 2), k = Math.floor(a), u = a - k, m = 0.5 + 0.5 * Math.sin(x * 5.3 + k * 2.4 + 0.8 * Math.sin(x * 2.1)); return (u < 0.78 ? 0.26 + 0.66 * u : 0.77 - 3.2 * (u - 0.78)) + 0.44 * (m - 0.5); }
    for (i = 0; i < 300; i++) {
      var x = r() * W, y = r() * H, a = 1.57 + (r() - 0.5) * 4.2, l = (0.13 + 0.13 * r()) * f, X = Math.cos(a), Y = Math.sin(a) * 0.85, k = clamp(Math.floor((high(x / f, y / f) + (r() - 0.5) * 0.34) * N), 0, N - 1); B[k][0].moveTo(x, y); B[k][0].lineTo(x + X * l, y + Y * l);
      for (j = 0; j < 7; j++) { var t = (j + 0.6) / 7, g = a + (j % 2 ? 1 : -1) * (0.45 + 0.45 * r()), z = 0.08 * f * (0.75 + 0.5 * r()), b = B[k + (r() < 0.5 ? 1 : 0)][1]; b.moveTo(x + X * l * t, y + Y * l * t); b.lineTo(x + X * l * t + Math.cos(g) * z, y + Y * l * t + Math.sin(g) * z * 0.85); }
    }
    B.forEach(function (b, k) {
      var t = (k + 0.4) / N; function col(m, o, q) { return "rgba(" + [27 + 118 * t, 38 + 127 * t, 30 + 104 * t].map(function (e, i) { return Math.round(Math.min(255, e * m * (1 + (i - 1) * q))); }) + "," + o + ")"; }
      c.strokeStyle = col(0.80, 0.60, k % 2 ? 0.05 : -0.03); c.lineWidth = 0.075 * f; c.stroke(b[0]); c.strokeStyle = col(1.12, 0.72, k % 2 ? 0.04 : -0.04); c.lineWidth = 0.022 * f; c.stroke(b[1]);
    });
  }
  function shade(c, W, H, f) {                              // a roller shade with the light on behind it: a little brighter to one side, a hem, and the rail in the hem
    var g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, "#c2a16d"); g.addColorStop(0.62, "#dfc492"); g.addColorStop(1, "#c9aa76"); c.fillStyle = g; c.fillRect(0, 0, W, H); g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(92,62,30,.34)"); g.addColorStop(0.7, "rgba(92,62,30,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(92,62,30,.10)"; [0.21, 0.48, 0.77].forEach(function (t) { c.fillRect(t * W, 0, 0.05 * f, H); }); c.fillStyle = "rgba(80,52,24,.42)"; c.fillRect(0, H - 0.24 * f, W, 0.05 * f); c.fillStyle = "rgba(80,52,24,.22)"; c.fillRect(0, H - 0.19 * f, W, 0.19 * f);
  }
  function dusky(c, W, H, f) {                              // a window with no light on: curtains drawn behind the glass, and the evening sky lying across it
    var r = T.random(31), x = 0, w, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#666d72"); g.addColorStop(1, "#8b9397"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    while (x < W) { w = (0.38 + 0.20 * r()) * f; g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "rgba(26,30,34,.42)"); g.addColorStop(0.45, "rgba(26,30,34,.04)"); g.addColorStop(1, "rgba(26,30,34,.24)"); c.fillStyle = g; c.fillRect(x, 0, w + 1, H); x += w; }
    c.fillStyle = "rgba(206,216,222,.15)"; c.beginPath(); c.moveTo(0, 0.80 * H); c.lineTo(W, 0.30 * H); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  }
  function flashed(c, W, H) { lipped(c, W, H); c.fillStyle = "#53585a"; c.fillRect(0, 0, W, 0.24 * H); }      // the same lips under a strip of dark sheet metal
  function sheer(c, W, H, f) {                              // white sheers hanging straight, with a lamp somewhere behind them
    var r = T.random(23), i, x = 0, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#c3b08a"); g.addColorStop(0.40, "#dfcfa9"); g.addColorStop(1, "#b39b71"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(0.70 * W, 0.56 * H, 0, 0.70 * W, 0.56 * H, 3.0 * f); g.addColorStop(0, "rgba(255,247,222,.95)"); g.addColorStop(0.22, "rgba(255,240,204,.55)"); g.addColorStop(1, "rgba(255,232,186,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = "rgba(74,52,30,.30)"; c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.80); c.quadraticCurveTo(W * 0.3, H * 0.76, W * 0.52, H * 0.81); c.lineTo(W * 0.56, H); c.fill();
    while (x < W) { var w = (0.28 + 0.14 * r()) * f; g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "rgba(96,76,48,.40)"); g.addColorStop(0.35, "rgba(96,76,48,.05)"); g.addColorStop(0.65, "rgba(255,248,228,.26)"); g.addColorStop(1, "rgba(96,76,48,.24)"); c.fillStyle = g; c.fillRect(x, 0, w + 1, H); x += w; }
    c.fillStyle = "rgba(80,62,38,.30)"; c.fillRect(0, 0, W, 0.22 * f);
  }

  // ---------- mouldings
  function normals(p, limit) {                             // the outward normal at each corner of a line, long enough to keep the moulding's width round the bend
    var n = [], o = [], i, e = p.length - 1, ring = p[0][0] === p[e][0] && p[0][1] === p[e][1]; for (i = 0; i < e; i++) { var x = p[i + 1][0] - p[i][0], y = p[i + 1][1] - p[i][1], l = Math.hypot(x, y); n.push([-y / l, x / l]); } for (i = 0; i <= e; i++) { var a = n[i ? i - 1 : ring ? e - 1 : 0], b = n[i < e ? i : ring ? 0 : e - 1], d = Math.max(limit || 0.1, 1 + a[0] * b[0] + a[1] * b[1]); o.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d]); } return o;
  }
  // A moulding run along the ground plan. path: [u, o] corners, left to right as you face it; prof: [[out, y], ...] from underneath, up and over; m: a material, or one for each step (0: leave it out)
  function sweep(k, path, prof, m, q) {
    q = q || {}; var off = normals(path), i, j; function at(i, c) { return [path[i][0] + off[i][0] * c[0], c[1], path[i][1] + off[i][1] * c[0]]; }
    for (j = 0; j < prof.length - 1; j++) { var mm = m.length ? m[j] : m; if (mm) for (i = 0; i < path.length - 1; i++) if (!q.skip || q.skip.indexOf(i) < 0) k.face(at(i, prof[j]), at(i + 1, prof[j]), at(i + 1, prof[j + 1]), at(i, prof[j + 1]), mm, { cell: q.cell }); }
  }
  // A crown bent along a line on the wall: smooth along its length, but sharp where the line turns by more than 30 degrees. pts: [u, y] left to right along its lower edge; prof: [[up, out, t], ...] from underneath, up the face
  // and back over the top. Between two that have a t the painted lips of the tile l are laid, from t to t. ret: how much wider its ends spread for every foot it stands out; ends: 1 closes the left one, 2 both
  function crown(k, l, pts, prof, m, ends, ret) {
    var off = normals(pts, 0.6), n = pts.length, i, j, S = []; for (i = 0; i < n - 1; i++) { var x = pts[i + 1][0] - pts[i][0], y = pts[i + 1][1] - pts[i][1], h = Math.hypot(x, y); S.push([-y / h, x / h]); }
    function dir(i, s) { var a = S[s], b = S[i === s ? s - 1 : s + 1], h; if (!b || a[0] * b[0] + a[1] * b[1] < 0.86) return a; h = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / h, (a[1] + b[1]) / h]; }
    function at(i, c) { return [pts[i][0] + off[i][0] * c[0] + (i ? i === n - 1 ? 1 : 0 : -1) * (ret || 0) * Math.max(0, c[1] - prof[0][1]), pts[i][1] + off[i][1] * c[0], c[1]]; }
    for (j = 0; j < prof.length - 1; j++) { var a = prof[j], b = prof[j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = (a[1] - b[1]) / len, no = (b[0] - a[0]) / len, p = a[2] !== undefined && b[2] !== undefined;
      for (i = 0; i < n - 1; i++) { var v = [[i, a, dir(i, i)], [i + 1, a, dir(i + 1, i)], [i + 1, b, dir(i + 1, i)], [i, b, dir(i, i)]].map(function (q) { return k.vert(at(q[0], q[1]), [q[2][0] * nu, q[2][1] * nu, no], p ? l.m : m, p ? l.at(0.5, q[1][2]) : undefined); }); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); } }
    [0, 1].forEach(function (e) { if (!(ends > e)) return; var q = (prof.end || prof).map(function (c) { return at(e ? n - 1 : 0, c); }); q.unshift(q.pop()); if (e) q.reverse(); poly(k, q, [e ? 1 : -1, 0, 0], m); });
  }
  function both(p) { var o = p.slice(), i, z = p[p.length - 1][0] === 0; for (i = p.length - (z ? 2 : 1); i >= 0; i--) o.push([-p[i][0], p[i][1]]); return o; }      // the left half of an outline, and its mirror
  function shift(p, x, y) { return p.map(function (c) { return [c[0] + x, c[1] + (y || 0)]; }); }
  // The edge of an opening w to each side of the middle, from its lower left corner up, over and down. r: how round its upper corners are, [across, up]; n: steps round each
  function open(w, y0, y1, r, n) { var p = [[-w, y0]], i, a; for (i = 0; i <= n; i++) { a = i / n * Math.PI / 2; p.push([i === n && r[0] >= w ? 0 : -w + r[0] * (1 - Math.cos(a)), y1 - r[1] * (1 - Math.sin(a))]); } return both(p); }
  // A board cut to a shape round an opening. a: the opening's edge; b: the board's outer edge, one point for each of a. It stands from o0 out to o1, and the opening goes back to os. all: with its right-hand edges; t: a painted relief for its face, measured from y
  function plate(k, a, b, o0, o1, os, m, q) {
    q = q || {}; var v = [a, b].map(function (p) { return p.map(function (c) { return k.vert([c[0], c[1], o1], [0, 0, 1], q.t ? q.t.m : m, q.t && q.t.at([c[0], c[1] - (q.y || 0)])); }); }); for (var i = 0; i < a.length - 1; i++) {
      var A = a[i], B = a[i + 1], C = b[i], D = b[i + 1], in2 = Math.hypot(A[0] - B[0], A[1] - B[1]) > 0.01, out2 = Math.hypot(C[0] - D[0], C[1] - D[1]) > 0.01; if (in2) k.tri(v[1][i], v[0][i], v[0][i + 1]); if (out2) k.tri(v[1][i], v[0][i + 1], v[1][i + 1]);
      if (!q.flat && Math.hypot(C[0] - D[0], C[1] - D[1]) > 0.02 && (q.all || D[1] > C[1] - 0.05)) k.face([C[0], C[1], o0], [C[0], C[1], o1], [D[0], D[1], o1], [D[0], D[1], o0], m, WHOLE);
      if (os < o1 && Math.hypot(A[0] - B[0], A[1] - B[1]) > 0.02 && (q.all || B[1] < A[1] + 0.05)) k.face([A[0], A[1], o1], [A[0], A[1], os], [B[0], B[1], os], [B[0], B[1], o1], m, WHOLE);
    }
  }
  // The modelling on a flat cream face, painted: its left half, w feet wide and h high from y0 up; the right half mirrors it. fn draws with line(points, width, tone) and area(points, tone); a point with more than two numbers
  // is an arc: middle, radius, from, to. A tone above 0 is light on an edge, below 0 a shadow
  function relief(k, w, y0, h, fn) {
    var t = tile(k, w, h, 36, "#c6c2b5", [0, 0], h > w, function (c, W, H, f) {
      function path(p) { c.beginPath(); p.forEach(function (q, i) { var x = (q[0] + w) * f, y = H - (q[1] - y0) * f; if (q.length > 2) c.arc(x, y, q[2] * f, q[3], q[4]); else c[i ? "lineTo" : "moveTo"](x, y); }); } function tone(a) { return a > 0 ? "rgba(255,252,240," + a + ")" : a < 0 ? "rgba(46,42,32," + -a + ")" : "#cfcbbe"; }
      c.fillStyle = "#cbc7ba"; c.fillRect(0, 0, W, H); c.lineJoin = "round"; fn(function (p, q, a) { path(p); c.strokeStyle = tone(a); c.lineWidth = q * f; c.stroke(); }, function (p, a) { path(p); c.fillStyle = tone(a); c.fill(); });
    });
    return { m: t.m, at: function (p) { return t.at(clamp(1 - Math.abs(p[0]) / w, 0.012, 0.985), clamp((p[1] - y0) / h, 0.004, 0.996)); } };
  }
  function soft(line, p, w, a) { for (var i = 0; i < 7; i++) line(p, w * Math.pow(1 - i / 7.5, 1.3), -a * 0.62); }      // the shade under something that hangs over, darkest close to it
  // The outline of a plain board, w to each side and up to y1, round an opening: one point for each of its points
  function around(a, w, y1, ys) {
    var best = 9, at = -1, half = (a.length - 1) / 2, o = a.map(function (p, i) { if (p[1] <= ys + 1e-6) return [p[0] < 0 ? -w : w, p[1]]; var t = Math.min(Math.abs(p[0]) > 1e-6 ? w / Math.abs(p[0]) : 1e9, (y1 - ys) / (p[1] - ys)), e = Math.abs(Math.atan2(p[1] - ys, Math.abs(p[0])) - Math.atan2(y1 - ys, w)); if (e < best - 1e-9 && i <= half) { best = e; at = i; } return [p[0] * t, ys + (p[1] - ys) * t]; });
    if (at >= 0) { o[at] = [-w, y1]; o[a.length - 1 - at] = [w, y1]; } return o;
  }
  // The sash and glass in an opening. {x, y0, y1, w: half its width, r, n, o: where the glass stands, f: the frame's width, m, bar: an upright in the middle, or half the width of it, meet: height of the meeting rail, room, seed: which room it is, glass: {m, x, y} to share one pane with other sashes, scene: [tile, s0, t0, s1, t1] a painted room, cloth: [[y0, y1, material or tile, from, to], ...] what hangs before the glass}
  function sash(k, q) { k.zone(15, function () { k.group(function () { sash2(k, q); }); }); }      // black and glass: they share their light with each other, not with the cream around them
  function sash2(k, q) {
    var f = q.f || 0.2, x = q.x || 0, n = q.n || 5, o = q.o, m = q.m, a = open(q.w, q.y0, q.y1, q.r, n), b = open(q.w - f, q.y0 + f, q.y1 - f, [Math.max(0.03, q.r[0] - f), Math.max(0.03, q.r[1] - f)], n), N = b.length, i, s = Math.floor(k.rnd() * 256), G = q.glass, S = q.scene, g = S ? S[0].m : G ? G.m : pane(q.w * 2, q.y1 - q.y0, q.room, q.seed === undefined ? s : q.seed), z = o + 0.10;
    function P(p, d) { return [p[0] + x, p[1], d]; } function U(p) { return S ? S[0].at(mix(S[1], S[3], (p[0] + q.w) / q.w / 2), mix(S[2], S[4], (p[1] - q.y0) / (q.y1 - q.y0))) : G ? [p[0] + x - G.x, p[1] - G.y] : [p[0] + q.w, p[1] - q.y0]; }
    for (i = 0; i < (N - 1) / 2; i++) { var A = b[i], B = b[N - 1 - i], C = b[N - 2 - i], D = b[i + 1]; if (n < 2 ? i : i >= N - 2 - i && Math.abs(A[1] - D[1]) < 1e-6) break; k.face(P(A, o), P(B, o), P(C, o), P(D, o), g, { uv: [U(A), U(B), U(C), U(D)], cell: 60 }); }
    for (i = 0; i < N - 1; i++) if (Math.hypot(a[i][0] - a[i + 1][0], a[i][1] - a[i + 1][1]) > 0.01) k.face(P(a[i], z), P(b[i], z), P(b[i + 1], z), P(a[i + 1], z), m, WHOLE);
    k.face(P(a[0], z), P(a[N - 1], z), P(b[N - 1], z), P(b[0], z), m, WHOLE);
    (q.cloth || []).forEach(function (c) { var l = x - q.w + 0.85 * f, e = x + q.w - 0.85 * f, h = e - l, t = c[2]; e = l + h * (c[4] === undefined ? 1 : c[4]); l += h * (c[3] || 0); if (t.at) lay(k, t, [l, c[0], o + 0.03], [e, c[0], o + 0.03], [e, c[1], o + 0.03], [l, c[1], o + 0.03], c[5] || 0, c[6] || 0, c[7] || 1, c[8] || 1); else k.face([l, c[0], o + 0.03], [e, c[0], o + 0.03], [e, c[1], o + 0.03], [l, c[1], o + 0.03], t, WHOLE); });
    if (q.meet) k.face([x - q.w + f, q.meet - 0.09, z - 0.02], [x + q.w - f, q.meet - 0.09, z - 0.02], [x + q.w - f, q.meet + 0.09, z - 0.02], [x - q.w + f, q.meet + 0.09, z - 0.02], m, WHOLE);
    if (q.bar) { var h = q.bar === true ? 0.05 : q.bar; k.face([x - h, q.y0 + f, z - 0.05], [x + h, q.y0 + f, z - 0.05], [x + h, q.y1 - f, z - 0.05], [x - h, q.y1 - f, z - 0.05], m, WHOLE); }
  }
  // The edges of a carved piece as seen from the front: strips between neighboring points of p, from a to b, their light taken from nearly straight ahead so that the piece reads as one. to: puts a point [x, y] at depth t into place, out: the way the edge between two points faces
  function carved(k, p, a, b, m, to, out, lean) { for (var i = 0; i < p.length - 1; i++) { var c = p[i], d = p[i + 1], n = out(d[0] - c[0], d[1] - c[1]), l = Math.hypot(n[0], n[1], n[2]) || 1, v; n = n.map(function (x, j) { return x / l * (1 - lean) + (j === 2 ? lean : 0); }); l = Math.hypot(n[0], n[1], n[2]); n = n.map(function (x) { return x / l; }); v = [to(c, a), to(d, a), to(d, b), to(c, b)].map(function (q) { return k.vert(q, n, m); }); k.tri(v[0], v[1], v[2]); k.tri(v[0], v[2], v[3]); } }
  function arch(w, y, h, n) { var p = [], i; for (i = 0; i <= n; i++) p.push([-w * Math.cos(i / n * Math.PI), y + h * Math.sin(i / n * Math.PI)]); return p; }      // half an oval, w to each side and h high, from left to right
  function all(p) { return p.map(function (c, i) { return i; }); }
  // The carved crest over a hood, leaves fanned out under a knob. w: half its width, h: its height, drop: how far its feet follow the arch down
  function crest(k, x, y, o0, o1, w, h, drop, m, low) {
    var p = (low ? [[1, -drop], [0.95, 0.02], [0.78, 0.10], [0.72, 0.22], [0.54, 0.24], [0.46, 0.38], [0.30, 0.38], [0.20, 0.52], [0.09, 0.54], [0.05, 0.66], [0.075, 0.84], [0.025, 1]] : [[1, -drop], [0.94, 0.18], [0.74, 0.30], [0.68, 0.50], [0.46, 0.54], [0.32, 0.70], [0.15, 0.66], [0.07, 0.76], [0.10, 0.89], [0.03, 1]]).map(function (c, i) { return [x - c[0] * w, y + (i ? c[1] * h : c[1])]; }); p = p.concat(p.slice().reverse().map(function (c) { return [2 * x - c[0], c[1]]; }), [[x, y - 0.06]]);
    k.zone(21, function () { k.group(function () { k.extrude(p, "o", o0, o1, m, { caps: "front", open: all(p) }); carved(k, p.slice(0, -1).reverse(), o0, o1, m, function (c, t) { return [c[0], c[1], t]; }, function (x, y) { return [y, -x, 0]; }, 0.75); }); }, 4);
  }
  // A square post: prof [[half width, y], ...]
  function post(k, u, o, prof, m, back) { for (var i = 0; i < prof.length - 1; i++) { var r = prof[i][0], y = prof[i][1], s = prof[i + 1][0], z = prof[i + 1][1]; k.face([u - r, y, o + r], [u + r, y, o + r], [u + s, z, o + s], [u - s, z, o + s], m, WHOLE); k.face([u - r, y, o - r], [u - r, y, o + r], [u - s, z, o + s], [u - s, z, o - s], m, WHOLE); k.face([u + r, y, o + r], [u + r, y, o - r], [u + s, z, o - s], [u + s, z, o + s], m, WHOLE); if (back) k.face([u + r, y, o - r], [u - r, y, o - r], [u - s, z, o - s], [u + s, z, o - s], m, WHOLE); } }
  function poly(k, p, n, m) { var i, v = p.map(function (c) { return k.vert(c, n, m); }); for (i = 1; i < v.length - 1; i++) k.tri(v[0], v[i], v[i + 1]); }      // a flat shape that bulges everywhere, anticlockwise from outside
  function thin(k, a, b, r, m, x, z) { k.face([a[0] - x * r, a[1], a[2] - z * r], [a[0] + x * r, a[1], a[2] + z * r], [b[0] + x * r, b[1], b[2] + z * r], [b[0] - x * r, b[1], b[2] - z * r], m, WHOLE); }      // an iron bar as one flat strip, turned along (x, z)

  // ---------- planting
  // Which way a point on a plant is lit from: a few directions only, none of them down, so that a shrub needs few light points
  function facing(n) { var x = Math.abs(n[0]), z = Math.abs(n[2]), h = Math.hypot(x, z) || 1e-6, y = n[1] / (Math.hypot(h, n[1]) || 1), u = y > 0.80 ? 1 : y > 0.30 ? 0.66 : 0; if (u === 1) return [0, 0.86, 0.51]; var q = Math.sqrt(1 - u * u), a = x > z ? [n[0] > 0 ? 1 : -1, 0] : [0, n[2] > 0 ? 1 : -1]; return [a[0] * q, u, a[1] * q]; }
  // The shape of a shrub: a heap about c, r: [across, up, deep]. sq: how nearly a box seen from the side (2 is round); tp: how much narrower it is at the foot. Gives the point of its skin in the direction d
  function form(c, r, sq, tp) { return function (d, s) { var h = Math.hypot(d[0], d[2]), e = (s || 1) * Math.pow(Math.pow(h, sq) + Math.pow(Math.abs(d[1]), sq), -1 / sq), y = d[1] * e, w = e * (1 - (tp || 0) * Math.pow(clamp(0.5 - 0.5 * y, 0, 1), 1.4)); return [c[0] + d[0] * r[0] * w, c[1] + y * r[1], c[2] + d[2] * r[2] * w]; }; }
  // The body of a shrub: a dark heap, and over it a skin of leaves. n: how many sides, rings: the height of each ring as an angle, bump: how uneven, ft: how many feet one picture of leaves is spread over, 0 for no skin
  function heap(k, heart, ms, at, q) {
    var n = q.n, h = q.rings.length - 1, i, j, P = [], Q = [], N = [], X = [0, 1, 2], TR = [];
    for (i = 0; i <= h; i++) for (j = 0; j < n; j++) { var a = q.rings[i], g = (j + (i % 2) * 0.5) / n * 6.2832, d = [Math.cos(a) * Math.sin(g), Math.sin(a), Math.cos(a) * Math.cos(g)], b = i === h ? 1 : 1 + q.bump * (k.rnd() * 2 - 1); P.push(at(d, b * 0.94)); Q.push(at(d, b)); N.push(facing([d[0], d[1] + 0.1, d[2]])); }
    for (i = 0; i < h; i++) for (j = 0; j < n; j++) { var A = i * n + j, B = i * n + (j + 1) % n, C = A + n, D = B + n; if (i % 2) { TR.push([A, B, D]); if (i < h - 1) TR.push([A, D, C]); } else { TR.push([A, B, C]); if (i < h - 1) TR.push([B, D, C]); } }
    // painted: every triangle shows a piece of the picture, its top turned up the slope
    if (q.painted) { TR.forEach(function (t) {
      var U = t.map(function (v) { return Q[v]; }), e = X.map(function (i) { return U[1][i] - U[0][i]; }), g = X.map(function (i) { return U[2][i] - U[0][i]; }), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(function (v) { return v / l; });
      var up = [-n[0] * n[1], 1 - n[1] * n[1], -n[2] * n[1]]; l = Math.hypot(up[0], up[1], up[2]); up = l > 0.3 ? up.map(function (v) { return v / l; }) : [0, 0, -1]; var sd = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]], p = q.painted, m = k.rnd() < 0.5 ? -1 : 1, dx = 0.5 + (k.rnd() - 0.5) * 0.2, dy = 0.5 + (k.rnd() - 0.5) * 0.2;
      k.tri.apply(k, t.map(function (v, j) { var a = 0, b = 0; X.forEach(function (i) { var w = U[j][i] - (U[0][i] + U[1][i] + U[2][i]) / 3; a += w * sd[i]; b += w * up[i]; }); return k.vert(U[j], N[v], p.m, p.at(clamp(dx + m * a / p.w, 0, 1), clamp(dy + b / p.h, 0, 1))); }));
    }); return; }
    TR.forEach(function (t) {
      k.tri.apply(k, t.map(function (v) { return k.vert(P[v], N[v], heart, [P[v][0] + P[v][2] * 0.7, P[v][1]]); })); if (!q.ft) return;
      var U = t.map(function (v) { return Q[v]; }), e = X.map(function (i) { return U[1][i] - U[0][i]; }), l = Math.hypot(e[0], e[1], e[2]) || 1e-6, f = X.map(function (i) { return U[2][i] - U[0][i]; }), p = (e[0] * f[0] + e[1] * f[1] + e[2] * f[2]) / l, w = Math.sqrt(Math.max(0, f[0] * f[0] + f[1] * f[1] + f[2] * f[2] - p * p)), g = k.rnd() * 6.283, c = Math.cos(g) / q.ft, z = Math.sin(g) / q.ft, x0 = 0.44 + 0.12 * k.rnd(), y0 = 0.44 + 0.12 * k.rnd(), m = ms[Math.floor(k.rnd() * ms.length)];
      k.tri.apply(k, [[0, 0], [l, 0], [p, w]].map(function (v, i) { var x = v[0] - (l + p) / 3, y = v[1] - w / 3; return k.vert(U[i], N[t[i]], m, [x0 + x * c - y * z, y0 + x * z + y * c]); }));
    });
  }
  // Sprays standing off it, one triangle each round a whole spray. n, size, lo: how far down the heap they grow, deep: how far in they are rooted, flat: a low plant, lit from above
  // lift: how far they stand off the skin, dir: 1 up it, -1 down it, 0 any way; or tilt: how steeply they rise as they grow outward, rows: in how many tiers; cut: only the middle of the spray, that much of it to each side, for a single twig
  function sprays(k, at, c, ms, q) {
    var i, X = [0, 1, 2]; for (i = 0; i < q.n; i++) {
      var y = q.lo + (1 - q.lo) * (q.tilt === undefined ? (i + k.rnd()) / q.n : Math.pow((i + 0.5) / q.n, 0.9)); if (q.rows) y = Math.min(0.99, Math.round(y * q.rows) / q.rows + (k.rnd() - 0.5) * 0.12);
      var a = i * 2.39996 + k.rnd() * 0.9, h = Math.sqrt(Math.max(0, 1 - y * y)), d = [h * Math.sin(a), y, h * Math.cos(a)], s = q.size * (0.7 + 0.6 * k.rnd()), p = at(d, q.deep || 0.97), roll = (k.rnd() - 0.5) * 0.9, v, u, m = ms[Math.floor(k.rnd() * ms.length)];
      if (q.tilt === undefined) {
        var e = [Math.cos(a), 0, -Math.sin(a)], up = [-y * Math.sin(a), h, -y * Math.cos(a)], g = q.dir ? (q.dir > 0 ? 0 : Math.PI) + (k.rnd() - 0.5) * 1.6 : k.rnd() * 6.283, L = q.lift + (k.rnd() - 0.5) * 0.6, t = X.map(function (j) { return e[j] * Math.sin(g) + up[j] * Math.cos(g); }), n = X.map(function (j) { return d[j] * Math.cos(L) - t[j] * Math.sin(L); });
        v = X.map(function (j) { return t[j] * Math.cos(L) + d[j] * Math.sin(L); }); u = [v[1] * n[2] - v[2] * n[1], v[2] * n[0] - v[0] * n[2], v[0] * n[1] - v[1] * n[0]];
      } else { var T1 = q.tilt + (k.rnd() - 0.5) * 0.5 + (q.top || 0.6) * Math.max(0, y) * Math.max(0, y), b = a + (k.rnd() - 0.5) * 0.6, sn = Math.sin(b), cs = Math.cos(b); v = [sn * Math.cos(T1), Math.sin(T1), cs * Math.cos(T1)]; u = [cs * Math.cos(roll), Math.sin(roll), -sn * Math.cos(roll)]; }
      var fan = q.fan, g0 = fan ? k.rnd() : 0, sd = fan && k.rnd() < 0.5 ? -1 : 1, hw = fan === "needle" ? 0.30 : 0.66;      // fan: only a few shoots of the picture, rooted together and pointing outward
      k.tri.apply(k, (fan ? [[0, -0.12], [-1, 1], [1, 1]] : [[-1, 0], [1, 0], [0, 1]]).map(function (z) { var P = X.map(function (j) { return p[j] + u[j] * z[0] * s * (fan ? hw : 0.6) * (q.wide || 1) + v[j] * (fan ? z[1] : z[1] - 0.34) * s; }), w = g0 * 6.283 + z[0] * 0.58; return k.vert(P, q.flat ? [0, 0.86, 0.51] : facing([P[0] - c[0], P[1] - c[1] + 0.3, P[2] - c[2]]), m, fan === "needle" ? [0.5 + sd * (z[0] ? 0.47 : 0.02), 0.16 + 0.44 * g0 + (z[0] ? 0.19 + z[0] * 0.15 : 0)] : fan ? [0.5 + (z[0] ? 0.55 * Math.sin(w) : 0), 0.5 + (z[0] ? 0.55 * Math.cos(w) : 0)] : [0.5 + z[0] * 0.8, z[1] * 1.3]); }));
    }
  }
  // What is made inside takes its light every ft feet only: for limbs and twigs
  function sparse(k, ft, fn) { k.leaves({ at: [0, 0, 0], r: 1, n: 1, share: ft, keep: function () { fn(); return false; } }); }
  // The great oak: trunk and limbs as they stand in the photographs, boughs and twigs grown on them, a few brown leaves still on. limbs: [[[u, y, o, radius], ...], ...], the trunk first
  function oak(k, limbs, bark, twig, leaf) {
    var r = T.random(23), X = [0, 1, 2], tips = [], arms = [];
    function on(l, t) { var f = Math.min(l.length - 1.0001, t * (l.length - 1)), i = Math.floor(f); return l[i].map(function (v, j) { return mix(v, l[i + 1][j], f - i); }); }
    function sliver(a, d, len, w) { var l = Math.hypot(d[0], d[1]) || 1, x = -d[1] / l * w, y = d[0] / l * w; k.tri(k.vert([a[0] - x, a[1] - y, a[2]], [0, 0.3, 1], twig, [0, 0]), k.vert([a[0] + x, a[1] + y, a[2]], [0, 0.3, 1], twig, [0.2, 0]), k.vert(X.map(function (j) { return a[j] + d[j] * len; }), [0, 0.3, 1], twig, [0.1, len])); }
    function way(l, t, side, out) { var a = on(l, t), b = on(l, Math.min(1, t + 0.05)), d = X.map(function (j) { return b[j] - a[j]; }), n = Math.hypot(d[0], d[1], d[2]) || 1, g = r() * 6.28, s = [Math.cos(g) * 0.5 + side, 0.25 + 0.5 * r(), Math.sin(g) * 0.8]; d = X.map(function (j) { return d[j] / n * (1 - out) + s[j] * out; }); n = Math.hypot(d[0], d[1], d[2]); return d.map(function (v) { return v / n; }); }
    sparse(k, 9, function () { limbs.forEach(function (l, i) { k.tube(l, function (t) { return on(l, t)[3]; }, bark, { n: i ? 6 : 10, caps: false }); }); });
    function len3(v) { return Math.hypot(v[0], v[1], v[2]) || 1e-6; } function one(v) { var n = len3(v); return v.map(function (q) { return q / n; }); }
    // a bough: only the two sides of it that can be seen from the street. p: its points, r0 to r1: how thick
    function bough(p, r0, r1) {
      var c = p.length - 1, L = null, w = 0; p.forEach(function (q, z) {
        var e = one(X.map(function (v) { return p[Math.min(c, z + 1)][v] - p[Math.max(0, z - 1)][v]; })), s = one([e[1], -e[0], 0]), f = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], R = mix(r0, r1, z / c); if (f[2] < 0) f = f.map(function (v) { return -v; }); if (z) w += len3(X.map(function (v) { return q[v] - p[z - 1][v]; }));
        function V(a, b, x) { return k.vert(X.map(function (v) { return q[v] + (s[v] * a + f[v] * b) * R; }), one(X.map(function (v) { return s[v] * x + f[v]; })), bark, [a * R + (b ? 0.3 : 0), w]); } var M = [V(-1, 0, -0.8), V(0, 1, -0.8), V(0, 1, 0.8), V(1, 0, 0.8)];
        if (L) [[0, 1], [2, 3]].forEach(function (g) { k.tri(L[g[0]], L[g[1]], M[g[1]]); k.tri(L[g[0]], M[g[1]], M[g[0]]); }); L = M;
      });
    }
    function leafy(c, d) { var S = 0.8 + 0.55 * r(), m = leaf[Math.floor(r() * leaf.length)], y = [0.3, 1.35, 2.4, 3.45, 4.5, 5.55][Math.floor(r() * 6)], sy = Math.sin(y), cy = Math.cos(y), v = one([d[0] * 0.5 + (r() - 0.5) * 1.1, -0.45 + 0.8 * r(), (r() - 0.5) * 0.9]), e = X.map(function (q) { return c[q] + v[q] * S; }), x = -v[1] * S * 0.5, z = v[0] * S * 0.5, N = [0, 0.6, 0.8]; k.tri(k.vert(c, N, m, [0.5, 0.5]), k.vert([e[0] - x, e[1] - z, e[2]], N, m, [0.5 + sy * 0.47 - cy * 0.24, 0.5 + cy * 0.47 + sy * 0.24]), k.vert([e[0] + x, e[1] + z, e[2]], N, m, [0.5 + sy * 0.47 + cy * 0.24, 0.5 + cy * 0.47 - sy * 0.24])); }
    sparse(k, 22, function () {
      limbs.slice(1).forEach(function (l) { for (var j = 0; j < 7; j++) {
        var t = 0.24 + 0.72 * (j + 0.6 * r()) / 7, a = on(l, t), e = way(l, t, j % 2 ? 0.9 : -0.9, 0.62), len = (15 - 8 * t) * (0.75 + 0.5 * r()), q = a, p = [a.slice(0, 3)], R = Math.min(0.32, a[3] * 0.62), m; for (m = 0; m < 3; m++) { e = one([e[0] + (r() - 0.5) * 0.8, e[1] + (r() - 0.35) * 0.6, e[2] + (r() - 0.5) * 0.7]); q = X.map(function (z) { return q[z] + e[z] * len / 3; }); p.push(q); }
        bough(p, R, 0.07); arms.push(p.map(function (v, z) { return v.concat(mix(R, 0.07, z / 3)); }));
      } tips.push(l); });
      arms.concat(tips).forEach(function (l) { for (var j = 0; j < 5; j++) {
        var t = 0.22 + 0.78 * (j + r()) / 5, a = on(l, t), d = way(l, t, j % 2 ? 0.8 : -0.8, 0.55), len = 3.4 + 3.8 * r(), z; sliver(a, d, len, 0.12);
        for (z = 0; z < 2; z++) { var f = 0.25 + 0.55 * r(), b = X.map(function (v) { return a[v] + d[v] * len * f; }), g = r() * 6.28, h = one([d[0] + Math.cos(g) * 0.9, d[1] + 0.2 + Math.sin(g) * 0.5, d[2] + (r() - 0.5)]), n = 1.7 + 1.8 * r(); sliver(b, h, n, 0.085); if (r() < 0.36) leafy(X.map(function (v) { return b[v] + h[v] * n * (0.35 + 0.55 * r()); }), h); }
      } });
    });
  }
  function leaves(cols, kind, vary) { return cols.map(function (x) { return M.leaf(x, { kind: kind || "dense", sway: 0.04, vary: vary || 0.4 }); }); }

  // ---------- The Alpha Phi house. Inside, u runs from the middle of the house (left below 0) and o from its main front wall.
  T.model("alpha-phi", { w: 96, h: 51.5, d: 136 }, evenly(5.46, function (k) {
    var HU = 50, HO = -65.5, W = 22, D = 44.5, PW = 6.8, PO = 1.37, FL = 3.0, i, j; k.plot = [0, 0, 900, 900];

    var trim = M.paint("#d3cfc1", { rough: 0.7, grime: 0.20 }), dim = M.paint("#b3afa4", { rough: 0.8, grime: 0.25 }), sashm = M.paint("#191a1d", { rough: 0.45, grime: 0.15 }), iron = M.paint("#141517", { rough: 0.5, grime: 0.25 }), tar = M.paint("#9d9e99", { rough: 0.95, grime: 0.6 }), roofing = M.paint("#6a6d6b", { rough: 0.95, grime: 0.7 }), tin = M.paint("#6f746f", { rough: 0.8, grime: 0.6 }), deck = M.boards("#76818b", { h: 0.42, wear: 0.3, up: true }), stepm = M.paint("#727d88", { rough: 0.8, grime: 0.6 }), ceil = M.paint("#cfcbbe", { rough: 0.75, grime: 0.12 }), brick = M.brick("#8d4c38", { h: 0.23, vary: 0.55, mortar: 0.45 }), found = M.stone("#8d8c86", { h: 0.7, long: 2.2, relief: 0.4 }), plainb = M.boards("#7c8896", { h: 0.5, wear: 0.10 }), slateb = M.shingle("#6a757d", { h: 0.42, vary: 0.4 });
    var RS = 9.55, RC = 13.95;
    var clap = tile(k, 12.5, 3.5, 24, "#7a8693", [0.25, 0.25], false, planks), roofS = tile(k, 5.4, RS, 22, "#66717a", [0.2, 0], true, slates([["d", 1.40], ["p", 1.20], ["d", 1.86], ["p", 0.80], ["d", 1.86], ["p", 2.43]], 11)), roofC = tile(k, 5.4, RC, 22, "#66717a", [0.2, 0], true, slates([["d", 1.55], ["p", 2.80], ["d", 1.55], ["p", 1.60], ["d", 1.86], ["p", 0.80], ["d", 1.55], ["p", 2.24]], 29, true));
    var band = tile(k, 4.4, 1.02, 36, "#b9b6aa", [0.1, 0], false, fret(2, 12, 0.56, "#d3cfc1", "#474a48")), skirt = tile(k, 4.4, 1.50, 32, "#a5a397", [0.1, 0], false, fret(4, 12, 0.66, "#d3cfc1"));      // repeated tiles are painted a little past both ends, so that no line shows where they meet
    var teeth = tile(k, 4.2, 0.80, 30, "#b5b1a6", [0.1, 0], false, function (c, w, h, f) { var i, n = 10, p = 0.4 * f, e = 0.1 * f; c.fillStyle = "#cbc7ba"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(38,36,30,.40)"; c.fillRect(0, h * 0.16, w, h * 0.06); c.fillStyle = "rgba(38,36,30,.50)"; for (i = -1; i <= n; i++) c.fillRect(e + (i + 0.3) * p, h * 0.24, p * 0.40, h * 0.40); c.fillStyle = "rgba(38,36,30,.50)"; c.fillRect(0, h * 0.64, w, h * 0.08); c.fillStyle = "rgba(38,36,30,.20)"; c.fillRect(0, h * 0.92, w, h * 0.08); });
    var fringe = tile(k, 4.2, 0.62, 32, "#c2beb2", [0.1, 0], false, function (c, w, h, f) { var i, n = 16, p = 0.25 * f, e = 0.1 * f; c.fillStyle = "#cdc9bc"; c.fillRect(0, 0, w, h); c.fillStyle = "#59616a"; c.fillRect(0, h * 0.74, w, h * 0.26); c.fillStyle = "#cdc9bc"; for (i = -1; i <= n; i++) { c.beginPath(); c.arc(e + (i + 0.5) * p, h * 0.74, p * 0.40, 0, Math.PI); c.fill(); } c.fillStyle = "rgba(38,36,30,.28)"; c.fillRect(0, h * 0.66, w, h * 0.07); });
    var blocks = tile(k, 5.8, 0.92, 32, "#bdb9ad", [0.1, 0], false, function (c, w, h, f) { var i, n = 4, u = 1.4 * f, e = 0.1 * f; c.fillStyle = "#cdc9bc"; c.fillRect(0, 0, w, h); var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(38,36,30,.46)"); g.addColorStop(0.5, "rgba(38,36,30,.17)"); g.addColorStop(1, "rgba(38,36,30,.03)"); c.fillStyle = g; c.fillRect(0, 0, w, h); for (i = 0; i < n; i++) { var x = e + (i + 0.5) * u - 0.17 * f; c.fillStyle = "rgba(38,36,30,.34)"; c.fillRect(x + 0.05 * f, 0, 0.35 * f, h * 0.66); c.fillStyle = "#d9d5c7"; c.fillRect(x, 0, 0.33 * f, h * 0.56); c.fillStyle = "#a39f95"; c.fillRect(x, h * 0.50, 0.33 * f, h * 0.06); } c.fillStyle = "rgba(38,36,30,.34)"; c.fillRect(0, h * 0.78, w, h * 0.05); c.fillStyle = "rgba(38,36,30,.40)"; for (i = -1; i <= 24; i++) c.fillRect(e + (i + 0.3) * u / 6, h * 0.84, u / 6 * 0.44, h * 0.12); });
    var slots = tile(k, 12.4, 1.23, 24, "#b7b3a8", [0, 0], false, function (c, w, h) { var i, n = 41; c.fillStyle = "#d3cfc1"; c.fillRect(0, 0, w, h); for (i = 1; i < n; i++) { var t = i / n, mid = t > 0.35 && t < 0.635; if (!mid && t > 0.275 && t < 0.70) continue; c.fillStyle = mid ? "#4d504e" : "#858c91"; c.fillRect(t * w - w / n * 0.19, h * 0.16, w / n * 0.38, h * 0.66); } c.fillStyle = "rgba(60,56,44,.22)"; c.fillRect(0, 0, w, h * 0.09); });
    var folds = tile(k, 3.34, 9.35, 18, "#cdb88f", [0, 0], true, sheer, 0.50), rooms = tile(k, 13.4, 8.3, 22, "#94774d", [0, 0], false, indoors, 0.50), blind = tile(k, 3.1, 4.0, 14, "#cbad7a", [0, 0], false, shade, 0.42), shade1 = M.paint("#a9aca6", { rough: 0.4, grime: 0.05 }), shade2 = M.paint("#7d8488", { rough: 0.4, grime: 0.05 }), shade3 = M.paint("#666c70", { rough: 0.4, grime: 0.05 });
    var needles = tile(k, 4, 3.05, 36, "#5a6d5e", [0, 0], false, shoots); needles.w = 2.06; needles.h = 1.57;
    var sunny = tile(k, 10.8, 7.9, 20, "#6f5e40", [0, 0], false, sunroom, 0.34);
    var fan = tile(k, 1.75, 1.43, 60, "#b4b0a5", [0, 0], false, function (c, w, h, f) {      // the face of a sawn bracket: grooves that fan out from the post, and a bead along its edge. The post stands at the left
      function line(p, a, t) { c.strokeStyle = a; c.lineWidth = t * f; c.beginPath(); c.moveTo(p[0] * f, h - p[1] * f); c.quadraticCurveTo(p[2] * f, h - p[3] * f, p[4] * f, h - p[5] * f); c.stroke(); }
      c.fillStyle = "#d3cfc1"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(52,48,38,.30)"; c.fillRect(0, 0, w, 0.09 * f); [[0.07, 0.02, 0.10, 0.70, 0.34, 1.32], [0.14, 0.02, 0.22, 0.66, 0.70, 1.30], [0.21, 0.03, 0.36, 0.62, 1.06, 1.28], [0.27, 0.05, 0.54, 0.66, 1.46, 1.27]].forEach(function (p) { line(p, "rgba(52,48,38,.34)", 0.055); line(p.map(function (v, i) { return i % 2 ? v - 0.03 : v + 0.04; }), "rgba(250,247,236,.40)", 0.03); });
      c.strokeStyle = "rgba(250,247,236,.50)"; c.lineWidth = 0.09 * f; c.beginPath(); [[0.30, 0], [0.50, 0.37], [0.86, 0.57], [1.02, 0.85], [1.36, 1.03], [1.75, 1.21]].forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](p[0] * f, h - p[1] * f); }); c.stroke(); });
    var PI = Math.PI, twin = relief(k, 3.7, 33.2, 6.6, function (line, area) {      // half a paired dormer: a moulded arch round each sash, scrolls at the shoulders, leaves beside the boss
      function round(r, w, a) { line([[-1.3 - r, 33.9], [-1.3, 37.54, r, PI, 2 * PI], [-1.3 + r, 33.9]], w, a); } var top = [[-4.0, 37.84], [-3.1, 37.9], [-2.90, 38.3], [-2.5, 38.72], [-1.98, 39.04], [-1.44, 39.24], [-1.0, 39.42], [-0.5, 39.54], [0, 39.6]];
      area([[-3.7, 36.6], [-2.6, 36.6], [-2.6, 37.4], [0, 37.4], [0, 39.8], [-3.7, 39.8]], -0.15); soft(line, top, 1.5, 0.10); round(1.10, 0.40, 0); round(1.31, 0.085, -0.46); round(1.215, 0.05, 0.5); round(0.92, 0.05, -0.30); round(1.02, 0.04, 0.35);
      [[-0.03, -0.42], [0.03, 0.40]].forEach(function (e) { var d = e[0], a = e[1]; line([[-3.52 + d, 37.86], [-3.34 + d, 37.50], [-2.92 + d, 36.92], [-2.75 + d, 36.3], [-2.67 + d, 34.0]], 0.055, a); line([[-0.55, 38.92 - d], [-0.86, 39.06 - d], [-1.12, 39.0 - d], [-1.18, 38.86 - d], [-1.05, 38.78 - d]], 0.05, a * 0.8); line([[-0.36, 38.56 - d], [-0.62, 38.66 - d], [-0.80, 38.62 - d]], 0.05, a * 0.8); });
      var boss = [[0, 39.20], [-0.17, 39.14], [-0.33, 38.98], [-0.40, 38.78], [-0.34, 38.58], [-0.20, 38.38], [0, 38.08]]; area(boss, 0); line(boss, 0.075, -0.46); line([[0, 39.10], [-0.14, 39.05], [-0.26, 38.92], [-0.31, 38.78]], 0.05, 0.6); line([[0, 38.98], [0, 38.24]], 0.07, -0.30); line([[-0.03, 38.42], [-0.22, 38.66]], 0.04, -0.28); line([[-0.03, 38.66], [-0.20, 38.88]], 0.04, -0.28);
      line([[-3.7, 33.93], [0, 33.93]], 0.07, -0.42); line([[-3.7, 33.86], [0, 33.86]], 0.05, 0.4); }),
      round = relief(k, 3.0, 33.95, 7.0, function (line, area) {      // half the middle dormer: sunk panels in the pilasters, a moulded arch with its keystone
      function arc(r, w, a) { line([[-r, 37.9], [0, 37.74, r, PI, 1.5 * PI]], w, a); } area([[-3.0, 38.0], [0, 38.0], [0, 41], [-3.0, 41]], -0.13); soft(line, [[-3.4, 39.0], [-2.44, 39.04], [-2.18, 39.62], [-1.68, 40.17], [-0.91, 40.54], [0, 40.68]], 1.5, 0.10); arc(1.86, 0.46, 0); arc(2.10, 0.085, -0.46); arc(2.0, 0.05, 0.5); arc(1.64, 0.05, -0.30); arc(1.76, 0.04, 0.3);
      area([[-0.26, 39.34], [-0.36, 40.3], [0, 40.4], [0, 39.34]], 0); line([[-0.27, 39.34], [-0.37, 40.3]], 0.07, -0.42); line([[-0.21, 39.36], [-0.30, 40.2]], 0.04, 0.45); line([[-0.27, 39.33], [0, 39.33]], 0.06, -0.38);
      area([[-2.62, 34.72], [-2.62, 36.66], [-2.32, 36.66, 0.30, PI, 2 * PI], [-2.02, 34.72]], -0.16); line([[-2.62, 34.72], [-2.62, 36.66], [-2.32, 36.66, 0.30, PI, 2 * PI]], 0.08, -0.44); line([[-2.02, 36.66], [-2.02, 34.72], [-2.62, 34.72]], 0.05, 0.5); line([[-2.32, 34.86], [-2.32, 36.6]], 0.10, 0.22); line([[-2.40, 34.86], [-2.40, 36.5]], 0.04, -0.28);
      [[-2.88, -0.34], [-1.78, -0.30]].forEach(function (e) { line([[e[0], 34.45], [e[0], 37.5]], 0.07, e[1]); line([[e[0] + 0.06, 34.45], [e[0] + 0.06, 37.5]], 0.04, 0.4); }); [-2.60, -2.04].forEach(function (x) { line([[x, 37.28, 0.12, 0, 6.2]], 0.05, -0.42); }); line([[-2.95, 37.48], [-1.62, 37.48]], 0.10, -0.42); line([[-2.86, 37.06], [-1.80, 37.06]], 0.05, -0.32); line([[-2.86, 37.11], [-1.80, 37.11]], 0.04, 0.4); }),
      casing = relief(k, 3.1, -0.75, 8.85, function (line, area) {      // half a round-headed window's casing, up from its sill
      function round(r, w, a) { line([[-r, -0.4], [-r, 5.77], [0, 5.77, r, PI, 1.5 * PI]], w, a); } soft(line, [[-3.3, 6.3], [-2.98, 6.36], [-2.70, 6.56], [-2.28, 6.91], [-1.72, 7.34], [-1.08, 7.68], [-0.5, 7.85], [0, 7.9]], 1.7, 0.095); round(1.79, 0.05, -0.32); round(1.88, 0.045, 0.4); round(2.12, 0.05, -0.26); round(2.07, 0.035, 0.34);
      line([[-2.31, 0.98], [-2.31, 4.9]], 0.06, -0.24); line([[-3.1, 0.90], [-1.8, 0.90]], 0.06, -0.36); line([[-3.1, 0.84], [-1.8, 0.84]], 0.04, 0.4); line([[-3.1, 0.02], [0, 0.02]], 0.06, -0.34); }),
      doorway = relief(k, 3.5, 19.7, 7.9, function (line, area) {      // half the casing of the middle window over the porch
      function round(d, w, a) { line([[-1.7 - d, 19.7], [-1.08, 26.23, 0.62 + d, PI, 1.5 * PI], [0, 26.85 + d]], w, a); } soft(line, [[-3.5, 27.5], [0, 27.5]], 1.5, 0.10); soft(line, [[-3.0, 24.2], [-3.0, 27.4]], 0.5, 0.07); round(0.06, 0.05, -0.32); round(0.15, 0.045, 0.4); round(0.44, 0.06, -0.30); round(0.38, 0.04, 0.38); }),
      frame = relief(k, 2.9, -1.0, 11.55, function (line, area) {      // half the casing of a tall window on the first floor
      function round(d, w, a) { line([[-1.85 - d, 0], [-1.13, 8.98, 0.72 + d, PI, 1.5 * PI], [0, 9.7 + d]], w, a); } soft(line, [[-2.9, 10.55], [0, 10.55]], 1.1, 0.10); round(0.06, 0.05, -0.32); round(0.15, 0.045, 0.4); round(0.40, 0.05, -0.26); round(0.35, 0.035, 0.34); [10.28, 10.44].forEach(function (y) { line([[-2.36, y], [0, y]], 0.05, -0.34); line([[-2.36, y - 0.06], [0, y - 0.06]], 0.035, 0.4); });
      line([[-2.9, 0.92], [-1.9, 0.92]], 0.06, -0.34); line([[-2.9, 0.86], [-1.9, 0.86]], 0.04, 0.4); }),
      portal = relief(k, 4.0, 3.0, 12.4, function (line, area) {      // half the frame of the front door
      var a = arch(3.55, 11.33, 3.07, 16).slice(3, 7), p = [[-3.0, 13.04]].concat(a.slice(1), [[-1.32, 14.44], [-3.0, 14.44]]); soft(line, [[-4, 14.72], [0, 14.72]], 0.8, 0.10); line(arch(3.40, 11.33, 2.94, 16).slice(0, 9), 0.14, -0.26); area(p, -0.17); line([[-3.0, 13.0], [-3.0, 14.44], [-1.32, 14.44]], 0.07, -0.42); line([[-3.0, 13.04]].concat(a.slice(1), [[-1.32, 14.44]]), 0.055, 0.5);
      [[-3.13, 12.5, 14.7, -0.26], [-3.75, 12.5, 14.7, -0.26], [-3.04, 4.2, 9.6, -0.20], [-3.80, 4.2, 9.6, -0.20]].forEach(function (e) { line([[e[0], e[1]], [e[0], e[2]]], 0.11, e[3]); }); [[12.42, 0.16], [9.78, 0.14], [10.26, 0.08], [9.68, 0.06]].forEach(function (e) { line([[-3.98, e[0]], [-2.92, e[0]]], e[1], -0.24); }); }),
      bow = relief(k, 1.95, 3.0, 11.75, function (line, area) {      // half of one face of the bay
      function round(d, w, a) { line([[-1.21 - d, 6.0], [-0.66, 13.59, 0.57 + d, PI, 1.5 * PI], [0, 14.21 + d]], w, a); } soft(line, [[-2, 14.75], [0, 14.75]], 0.9, 0.10); round(0.05, 0.05, -0.32); round(0.13, 0.045, 0.4); round(0.30, 0.05, -0.24); round(0.26, 0.03, 0.32); });
    var lips = tile(k, 0.4, 1.25, 36, "#c6c2b5", [0.1, 0], false, lipped), leaded = tile(k, 0.4, 1.25, 36, "#c6c2b5", [0.1, 0], false, flashed), lead = M.paint("#53585a", { rough: 0.8, grime: 0.4 }), calm = tile(k, 2.1, 5.7, 18, "#757c80", [0, 0], true, dusky), recess = M.paint("#c4bfb3", { rough: 0.8, grime: 0.2 });
    function strip(t, a, b, y0, y1, o, len) { var n = Math.max(1, Math.round((b - a) / len)), i; for (i = 0; i < n; i++) { var c = mix(a, b, i / n), d = mix(a, b, (i + 1) / n); smooth(k, [0, 0, 1], t.m, [c, y0, o], [d, y0, o], [d, y1, o], [c, y1, o], 1, [t.at(0, 0), t.at(1, 0), t.at(1, 1), t.at(0, 1)]); } }      // a painted band along a wall that faces you
    function siding(u0, u1, y0, y1, o, cell, wide) {        // clapboard over a wall that faces you, its courses counted from the porch floor. wide: how much of the wall one tile may cover, 12 ft if not given
      var n = Math.ceil((u1 - u0) / (wide || 12) - 1e-6), w = (u1 - u0) / n, f = Math.min(1, w / 12), r, i; for (r = Math.floor((y0 - FL) / 3 + 1e-6); FL + r * 3 < y1 - 1e-6; r++) for (i = 0; i < n; i++) { var a = u0 + i * w, b = a + w, g = FL + r * 3, c = Math.max(y0, g), d = Math.min(y1, g + 3), s = ((r * 7 + i * 3) % 5 + 5) % 5 / 4 * (1 - f), z = (r + i) & 1, s0 = 0.04 + 0.92 * (z ? s + f : s), s1 = 0.04 + 0.92 * (z ? s : s + f), t0 = (c - g) / 3, t1 = (d - g) / 3; smooth(k, [0, 0, 1], clap.m, [a, c, o], [b, c, o], [b, d, o], [a, d, o], Math.max(1, Math.round(w / cell)), [clap.at(s0, t0), clap.at(s1, t0), clap.at(s1, t1), clap.at(s0, t1)]); }
    }

    // the rooms: about half of them dark. blind: 1 blinds, 2 curtains, 3 a shade
    var R = { half: { lit: 0, blind: 0, hue: 0.3, hang: function (a, b) { return [[a + 4.66, b, shade2], [a + 3.72, a + 4.66, shade1]]; } }, lamp: { lit: 0.62, blind: 0, hue: 0.40, scene: [6.30, 0.4, 8.62, 7.9], hang: function (a, b) { return [[a + 4.5, b, blind], [a + 0.06, a + 4.5, folds, 0, 0.20, 0.02, 0.45, 0.16, 0.98], [a + 0.06, a + 4.5, folds, 0.80, 1, 0.84, 0.45, 0.98, 0.98]]; } }, parlor: { lit: 0.88, blind: 0, hue: 0.24 }, off: { lit: 0, blind: 0, hue: 0.3 }, bed: { lit: 0.55, blind: 0, hue: 0.40, hang: function (a, b) { return [[a + 2.8, b, blind]]; } }, low: { lit: 0.30, blind: 2, hue: 0.30 }, dine: { lit: 0.72, blind: 1, hue: 0.46 } };

    // ---------- windows
    function keystone(x, y0, y1, r, s, o0, o1) { [[[x - r, y0, o1], [x + r, y0, o1], [x + s, y1, o1], [x - s, y1, o1]], [[x - r, y0, o0], [x - r, y0, o1], [x - s, y1, o1], [x - s, y1, o0]], [[x + r, y0, o1], [x + r, y0, o0], [x + s, y1, o0], [x + s, y1, o1]]].forEach(function (f) { k.face(f[0], f[1], f[2], f[3], trim, WHOLE); }); }
    // second floor: a round-headed sash in a cream frame with spreading feet and a heavy hood on corbels. fine: the ones on the front
    function hooded(x, o, y, room, fine, bare) {
      var n = fine ? 6 : 3, a = open(1.73, y, y + 7.5, [1.73, 1.73], n), b; a = [[-1.73, y - 0.75], [-1.73, y + 0.3], [-1.73, y + 0.95], [-1.73, y + 5.2]].concat(a.slice(1, -1), [[1.73, y + 5.2], [1.73, y + 0.95], [1.73, y + 0.3], [1.73, y - 0.75]]);
      b = both([[-2.70, y - 0.75], [-2.62, y + 0.3], [-2.35, y + 0.95], [-2.35, y + 5.2], [-2.56, y + 6.0], [-3.02, y + 6.5]].concat(fine ? [[-2.5, y + 6.92], [-1.95, y + 7.34], [-1.3, y + 7.72], [-0.65, y + 7.95]] : [[-1.7, y + 7.5]], [[0, y + 8.05]]));
      k.at({ at: [x, 0, o] }, function () {
        k.group(function () {
          plate(k, a, b, 0, 0.40, 0.06, trim, { t: casing, y: y }); k.box(-1.73, 1.73, y - 0.75, y, 0, 0.46, trim, { skip: "left right bottom" });
          crown(k, lips, both(fine ? [[-3.30, y + 6.36], [-2.98, y + 6.38], [-2.70, y + 6.58], [-2.28, y + 6.93], [-1.72, y + 7.36], [-1.08, y + 7.70], [-0.5, y + 7.87], [0, y + 7.92]] : [[-3.30, y + 6.36], [-2.98, y + 6.40], [-2.1, y + 7.12], [-1.05, y + 7.71], [0, y + 7.92]]), fine ? [[0, 0.36], [0.34, 0.98, 0.40], [0.46, 1.04, 0.62], [0.84, 1.24, 1], [0.88, 0]] : [[0, 0.36], [0.38, 1.0, 0.40], [0.84, 1.24, 1], [0.88, 0]], trim, 2, 0.5);
          if (!bare) [-1, 1].forEach(function (s) { var p = [[-2.96, 6.42], [-2.90, 6.12], [-2.72, 5.98], [-2.79, 5.70], [-2.60, 5.48], [-2.53, 5.16], [-2.33, 4.90], [-2.08, 4.98], [-2.08, 6.42]].map(function (c) { return [-s * c[0], y + c[1]]; }); k.extrude(s < 0 ? p : p.reverse(), "o", 0.1, 0.70, trim, { caps: "front", open: s < 0 ? [8] : [8], cell: 60 }); });
          if (!bare) crest(k, 0, y + 8.74, 0.62, 0.94, 1.04, 1.18, 0.18, trim);
        });
        if (fine) keystone(0, y + 7.48, y + 8.0, 0.24, 0.31, 0.40, 0.60);
        sash(k, { y0: y, y1: y + 7.5, w: 1.73, r: [1.73, 1.73], n: n, o: 0.06, f: 0.21, m: sashm, bar: fine ? 0.018 : 0, meet: y + 3.72, room: room, scene: room.scene && [rooms, room.scene[0] / 13.4, room.scene[1] / 8.3, room.scene[2] / 13.4, room.scene[3] / 8.3], cloth: room.hang && room.hang(y, y + 7.35) });
      });
    }
    // first floor: a tall sash with rounded corners in a frame with ears, under a flat shelf
    function tall(x, o, y, room, top) {
      var r = [0.72, 0.72], a = open(1.85, y, y + 9.7, r, 3), n = a.length, b; a = [[-1.85, y - 1.0], [-1.85, y + 0.9], [-1.85, y + 8.1]].concat(a.slice(1, n - 1), [[1.85, y + 8.1], [1.85, y + 0.9], [1.85, y - 1.0]]); b = [[-2.86, y - 1.0], [-2.47, y + 0.9], [-2.47, y + 8.1], [-2.74, y + 8.5], [-2.74, y + 10.55], [-2.0, y + 10.55], [-1.1, y + 10.55]]; b = b.concat(b.slice().reverse().map(function (p) { return [-p[0], p[1]]; }));
      k.at({ at: [x, 0, o] }, function () {
        k.group(function () { plate(k, a, b, 0, 0.36, 0.06, trim, { t: frame, y: y }); k.box(-1.85, 1.85, y - 1.0, y, 0, 0.42, trim, { skip: "left right bottom" }); [-2.76, 2.34].forEach(function (u) { k.extrude([[0, y + 8.9], [0.42, y + 9.0], [0.60, y + 10.55], [0, y + 10.55]], "u", u, u + 0.42, trim, { open: [0, 3] }); }); });
        sweep(k, [[-2.88, 0], [-2.88, 0.36], [2.88, 0.36], [2.88, 0]], [[0, y + 10.52], [0.62, y + 10.86], [0.62, y + 11.2], [-0.36, y + 11.26]], [trim, trim, top ? 0 : tin], { cell: 60 });
        sash(k, { y0: y, y1: y + 9.7, w: 1.85, r: r, n: 3, o: 0.06, f: 0.20, m: sashm, bar: false, meet: y + 4.75, room: room }); if (top) lay(k, folds, [-1.67, y + 0.18, 0.09], [1.67, y + 0.18, 0.09], [1.67, y + 9.53, 0.09], [-1.67, y + 9.53, 0.09], 0, 0, 1, 1);
      });
    }
    // three narrow windows with rounded corners in a bay with slanting sides. c: its middle, hw: half its width at the wall, fw: half its front, p: how far it stands out
    function bay(c, hw, fw, p, y0, y1, gy, gh, ww, o, n) {
      var P = [[c - hw, o], [c - fw, o + p], [c + fw, o + p], [c + hw, o]]; for (var i = 0; i < 3; i++) (function (A, B, i) {
        var L = Math.hypot(B[0] - A[0], B[1] - A[1]) / 2, s = open(ww, gy, gy + gh, [0.55, 0.64], n), b; s.unshift([-ww, y0]); s.push([ww, y0]); b = around(s, L, y1, gy + gh - 0.64);
        k.at({ at: [(A[0] + B[0]) / 2, 0, (A[1] + B[1]) / 2], turn: -Math.atan2(B[1] - A[1], B[0] - A[0]) * 57.29578 }, function () {
          k.group(function () { plate(k, s, b, 0, 0, -0.32, trim, { flat: true, t: bow }); k.box(-ww, ww, y0, gy, -0.3, 0.06, trim, { skip: "left right bottom" }); k.box(-L + 0.25, L - 0.25, y0 + 0.35, gy - 0.35, 0, 0.09, trim, { skip: "bottom right" }); });
          sash(k, { y0: gy, y1: gy + gh, w: ww, r: [0.55, 0.64], n: n, o: -0.34, f: 0.17, m: sashm, bar: false, meet: gy + gh * 0.515, scene: [rooms, (4.4 + i * 3.29) / 13.4, 0, (6.82 + i * 3.29) / 13.4, 1] });
        });
      })(P[i], P[i + 1], i); return P;
    }
    // the left wall: u runs from the back corner, 0, to the front corner, D
    function west(fn) { k.at({ at: [-W, 0, -D], turn: -90 }, fn); } function east(fn) { k.at({ at: [W, 0, 0], turn: 90 }, fn); }

    k.at({ at: [HU, 0, HO] }, function () {
      // ---------- the walls over the porch
      k.zone(3, function () {
        siding(-W, -PW, 18, 29.8, 0, 6.2); siding(PW, W, 18, 29.8, 0, 6.2); siding(-PW, PW, 18, 29.8, PO, 6.2);
        k.face([-PW, 17.6, 0], [-PW, 17.6, PO], [-PW, 29.8, PO], [-PW, 29.8, 0], trim, { cell: 13 }); k.face([PW, 17.6, PO], [PW, 17.6, 0], [PW, 29.8, 0], [PW, 29.8, PO], trim, { cell: 13 });
        [[-PW, -PW + 0.62, PO], [PW - 0.62, PW, PO], [-W - 0.09, -W + 0.66, 0], [W - 0.66, W + 0.09, 0]].forEach(function (c) { k.box(c[0], c[1], 17.6, 29.8, c[2] - 0.7, c[2] + 0.09, trim, { skip: "top bottom", cell: 7 }); });
        hooded(-13.0, 0, 19.3, R.half, true); hooded(13.0, 0, 19.3, R.lamp, true);
        // the middle one opens onto the porch roof: rounded corners, a pediment on ribbed consoles
        k.at({ at: [0, 0, PO] }, function () {
          var w = 1.7, y0 = 17.9, y1 = 26.85, a = open(w, y0, y1, [0.62, 0.62], 3), b; a.splice(1, 0, [-w, 23.25], [-w, 24.1]); a.splice(a.length - 1, 0, [w, 24.1], [w, 23.25]); b = both([[-2.36, y0], [-2.36, 23.25], [-3.02, 24.1], [-3.5, 24.24], [-3.5, 27.6], [-2.4, 27.6], [-1.1, 27.6]]); while (b.length < a.length) b.splice(b.length >> 1, 0, [0, 27.6]);
          k.group(function () {
            plate(k, a, b, 0, 0.36, 0.05, trim, { t: doorway }); [-1, 1].forEach(function (s) { var p = [[0.3, 24.40], [0.58, 24.46], [0.72, 24.72], [0.60, 25.14], [0.80, 25.26], [0.92, 25.56], [0.78, 25.98], [0.98, 26.10], [1.08, 26.42], [0.94, 26.84], [1.12, 26.96], [1.16, 27.42], [0.3, 27.42]]; k.extrude(p, "u", s * 3.3 - 0.32, s * 3.3 + 0.32, trim, { open: all(p) }); carved(k, p.slice(0, 12), s * 3.3 + 0.32, s * 3.3 - 0.32, trim, function (c, t) { return [t, c[1], c[0]]; }, function (x, y) { return [0, -x, y]; }, 0.38); });
            sweep(k, [[-3.62, 0], [-3.62, 1.12], [3.62, 1.12], [3.62, 0]], [[0.02, 27.40], [0.06, 27.72], [0.20, 27.80], [0.50, 28.22], [0.56, 28.52], [-1.12, 28.62]], [trim, dim, trim, trim, tin], { cell: 60 }); k.zone(20, function () { k.face([-3.6, 27.40, 0.3], [3.6, 27.40, 0.3], [3.6, 27.40, 1.14], [-3.6, 27.40, 1.14], recess, WHOLE); }, 8);
            [-1, 1].forEach(function (s) { k.extrude([[-4.12, 28.54], [-4.05, 28.72], [-3.45, 28.96], [-2.9, 29.12], [-2.42, 29.18], [-2.42, 28.54]].map(function (c) { return [c[0] * s, c[1]]; }), "o", 0.3, 1.22, trim, { caps: "front", open: s < 0 ? [4, 5] : [0, 1] }); });
            k.extrude(both([[-2.34, 28.52], [-2.34, 29.0], [-1.62, 29.47], [-0.85, 29.73], [0, 29.82]]), "o", 0.2, 1.36, trim, { caps: "front", open: [1, 2, 3, 4, 5, 6, 8] }); crown(k, leaded, both([[-2.34, 29.0], [-1.98, 29.27], [-1.55, 29.50], [-1.08, 29.67], [-0.55, 29.78], [0, 29.82]]), [[0, 1.30], [0.04, 1.50, 0.40], [0.25, 1.60, 1], [0.28, 0]], trim, 2, 0.4);
            crest(k, 0, 30.02, 1.0, 1.3, 1.66, 1.28, 0.36, trim, true); [[-4.19, -2.30], [2.30, 4.19]].forEach(function (e) { k.face([e[0], 28.49, 1.695], [e[1], 28.49, 1.695], [e[1], 28.60, 1.695], [e[0], 28.60, 1.695], lead, WHOLE); });
          });
          sash(k, { y0: y0, y1: y1, w: w, r: [0.62, 0.62], n: 3, o: 0.05, f: 0.64, m: sashm, room: R.off, cloth: [[25.34, 26.2, shade3], [24.94, 25.34, sashm], [19.25, 24.94, calm]] }); lay(k, fringe, [-2.95, 26.90, 0.37], [2.95, 26.90, 0.37], [2.95, 27.39, 0.37], [-2.95, 27.39, 0.37], 0, 0, 1, 1);
        });
        k.group(function () {      // a square downspout, bent in under the cornice, its light even across each side
          var r = 0.14, x = PW - 0.28, z = PO + 0.26; [[PW + 0.1, 31.5, PO + 1.15], [PW + 0.05, 30.7, PO + 0.5], [x, 30.0, z]].forEach(function (p, i, all) { if (!i) return; var t = all[i - 1]; function c(q, e, g) { return [q[0] + e * r, q[1], q[2] + g * r]; }
            [[-1, 1, 1, 1], [-1, -1, -1, 1], [1, 1, 1, -1]].forEach(function (e) { k.face(c(p, e[0], e[1]), c(p, e[2], e[3]), c(t, e[2], e[3]), c(t, e[0], e[1]), trim, WHOLE); }); });
          [[0, 1, 1, 1, -1, 1], [-1, 0, -1, 1, -1, -1], [1, 0, 1, -1, 1, 1]].forEach(function (e) { smooth(k, [e[0], 0, e[1]], trim, [x + e[2] * r, 17.7, z + e[3] * r], [x + e[2] * r, 30, z + e[3] * r], [x + e[4] * r, 30, z + e[5] * r], [x + e[4] * r, 17.7, z + e[5] * r], 2); });
        });
      });

      // ---------- the great cornice: a cream band with a fringe, brackets, and a crown that breaks forward round the middle
      k.zone(4, function () {
        var run = [[-W, -D], [-W, 0], [-PW, 0], [-PW, PO], [PW, PO], [PW, 0], [W, 0], [W, -D]];
        [[15, [6]], [60, [0, 1, 2, 3, 4, 5]]].forEach(function (e) { sweep(k, run, [[0, 29.62], [0.13, 29.62], [0.13, 30.26], [0.26, 30.40], [0.08, 31.62], [1.34, 31.62], [1.40, 31.86], [1.71, 32.14], [1.71, 32.55], [0, 32.70]], [0, 0, trim, recess, recess, trim, trim, trim, tin], { cell: e[0], skip: e[1] }); });      // the right side, which is seldom seen, in long pieces
        strip(fringe, -W - 0.13, -PW - 0.13, 29.62, 30.26, 0.13, 4); strip(fringe, -PW - 0.13, PW + 0.13, 29.62, 30.26, PO + 0.13, 4); strip(fringe, PW + 0.13, W + 0.13, 29.62, 30.26, 0.13, 4); west(function () { strip(fringe, 0, D + 0.13, 29.62, 30.26, 0.13, 8); }); east(function () { k.face([-0.13, 29.62, 0.13], [D, 29.62, 0.13], [D, 30.26, 0.13], [-0.13, 30.26, 0.13], trim, WHOLE); k.zone(22, function () { strip(blocks, 6.375, 41.375, 30.44, 31.6, 0.27, 7); }, 60); });
        [-1, 1].forEach(function (s) { var x = s * (PW + 0.13), a = [x, 29.62, 0.13], b = [x, 29.62, PO + 0.13], c = [x, 30.26, PO + 0.13], d = [x, 30.26, 0.13]; if (s < 0) k.face(a, b, c, d, trim); else k.face(b, a, d, c, trim); });
        // a bracket is open at its right side, where nobody looks in
        function corbels(a, b, n, plain) { var p = plain ? [[0.08, 30.46], [0.50, 30.72], [1.16, 31.22], [1.18, 31.62]] : [[0.08, 30.46], [0.34, 30.52], [0.46, 30.76], [0.50, 30.98], [0.86, 31.08], [1.14, 31.30], [1.18, 31.62]]; for (var i = 0; i < n; i++) { var c = mix(a, b, i / (n - 1)), u = c - 0.18, v = c + 0.18, j; poly(k, [[u, 31.62, 0.08]].concat(p.map(function (q) { return [u, q[1], q[0]]; })), [-1, 0, 0], trim); for (j = 0; j < p.length - 1; j++) k.face([u, p[j][1], p[j][0]], [v, p[j][1], p[j][0]], [v, p[j + 1][1], p[j + 1][0]], [u, p[j + 1][1], p[j + 1][0]], trim, WHOLE); } }
        k.group(function () { corbels(-W + 0.22, -PW - 1.3, 9); corbels(PW + 1.3, W - 0.22, 9); k.at({ at: [0, 0, PO] }, function () { corbels(-PW + 0.22, PW - 0.22, 9); }); west(function () { corbels(0.4, D - 0.22, 26, true); }); east(function () { corbels(0.25, 5.5, 4, true); }); });
      });

      // ---------- the mansard. S: how far its face stands out from the wall line, by height, flaring at the foot
      var S = [[1.05, 32.55], [0.52, 33.15], [0.10, 33.9], [-0.28, 34.95], [-0.68, 36.6], [-1.10, 38.9], [-1.48, 41.65]], C = [[0, 32.55], [-0.05, 34.3], [-0.14, 36.0], [-0.32, 37.7], [-0.56, 39.4], [-1.02, 42.1], [-1.50, 44.3], [-2.02, 46.15]], CD = 14, CW = 6.86;
      function lengths(P) { var l = [0], i; for (i = 1; i < P.length; i++) l.push(l[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return l; }
      // slates on a slope that faces you, from u = a to b; where u0 or u1 is given that end follows the hip
      function slope(t, H, P, u0, u1, a, b, o, cut) {      // cut: half the width of what stands before the middle of the slope: the slates beside it take their own light
        var L = lengths(P), w = 5, c, j, i, e; function X(x, d) { return clamp(x, u0 === null ? a : u0 - d, u1 === null ? b : u1 + d); }
        for (j = 0; j < P.length - 1; j++) for (c = Math.floor((a - 1.2) / w); c * w < b + 1.2; c++) for (e = cut && j && j < 5 && (c === 0 || c === -1) ? [c * w, c ? -cut : cut, c * w + w] : [c * w, c * w + w], i = 0; i < e.length - 1; i++) {
          var p0 = X(e[i], P[j][0]), p1 = X(e[i + 1], P[j][0]), q0 = X(e[i], P[j + 1][0]), q1 = X(e[i + 1], P[j + 1][0]); if (p1 - p0 < 0.01 && q1 - q0 < 0.01) continue; var t0 = L[j] / H, t1 = L[j + 1] / H, s = function (x) { x = x / w - c; return c & 1 ? 1 - x : x; };      // every other tile is turned over, so the courses meet
          k.face([p0, P[j][1], o + P[j][0]], [p1, P[j][1], o + P[j][0]], [q1, P[j + 1][1], o + P[j + 1][0]], [q0, P[j + 1][1], o + P[j + 1][0]], t.m, { uv: [t.at(s(p0), t0), t.at(s(p1), t0), t.at(s(q1), t1), t.at(s(q0), t1)], cell: 60 });
        }
      }
      function hips(P, x, o, w, m) { for (var j = 0; j < P.length - 1; j++) { var a = P[j], b = P[j + 1], s = x < 0 ? -1 : 1, e = 0.09, A = [x + s * (a[0] + e), a[1], o + a[0] + e], B = [x + s * (b[0] + e), b[1], o + b[0] + e], C = [A[0] - s * w, a[1], A[2]], E = [B[0] - s * w, b[1], B[2]], F = [A[0], a[1], A[2] - w], G = [B[0], b[1], B[2] - w]; if (s < 0) { k.face(A, C, E, B, m, WHOLE); k.face(F, A, B, G, m, WHOLE); } else { k.face(C, A, B, E, m, WHOLE); k.face(A, F, G, B, m, WHOLE); } } }      // cream boards down a corner
      k.zone(5, function () {
        slope(roofS, RS, S, -W, null, -W - 1, -5.6, 0); slope(roofS, RS, S, null, W, 5.6, W + 1, 0); west(function () { slope(roofS, RS, S, 0, D, -1, D + 1, 0); });
        east(function () { var P = [S[0], S[1], S[2], S[4], S[6]]; for (j = 0; j < 4; j++) k.face([-P[j][0], P[j][1], P[j][0]], [D, P[j][1], P[j][0]], [D, P[j + 1][1], P[j + 1][0]], [-P[j + 1][0], P[j + 1][1], P[j + 1][0]], slateb, { cell: 15 }); });
        k.group(function () { hips(S, -W, 0, 0.52, trim); hips(S, W, 0, 0.52, trim); });
        // the curb along its top, with a row of dentils
        sweep(k, [[-W, -D], [-W, 0], [W, 0], [W, -D]], [[-1.70, 41.45], [-1.32, 41.45], [-1.32, 42.02], [-1.12, 42.10], [-0.62, 42.54], [-0.62, 42.92], [-2.2, 42.92], [-2.2, 42.56]], [dim, 0, dim, trim, trim, tin, tin], { cell: 15, skip: [2] }); east(function () { sweep(k, [[0.62, 0], [D, 0]], [[-1.32, 42.02], [-0.62, 42.54], [-0.62, 42.92], [-2.2, 42.92]], [trim, trim, tin], { cell: 15 }); });
        strip(teeth, -W + 1.32, -4.9, 41.45, 42.02, -1.32, 4); strip(teeth, 4.9, W - 1.32, 41.45, 42.02, -1.32, 4); west(function () { strip(teeth, 1.4, D - 1.32, 41.45, 42.02, -1.32, 4.6); }); east(function () { k.face([1.32, 41.45, -1.32], [D, 41.45, -1.32], [D, 42.02, -1.32], [1.32, 42.02, -1.32], trim, { cell: 20 }); });
        k.face([-W + 2.2, 42.56, -2.2], [W - 2.2, 42.56, -2.2], [W - 2.2, 42.56, -D + 1], [-W + 2.2, 42.56, -D + 1], tar, { cell: 14 });
      });
      // ---------- the cap over the middle: taller and steeper, like a square tower's roof, with iron cresting round its flat top
      k.zone(6, function () {
        slope(roofC, RC, C, -CW, CW, -CW, CW, PO, 3.3); k.at({ at: [-CW, 0, PO - CD], turn: -90 }, function () { slope(roofC, RC, C, 0, CD, 0, CD, 0); }); k.at({ at: [CW, 0, PO], turn: 90 }, function () { slope(roofC, RC, C, 0, CD, 0, CD, 0); }); k.face([CW - 1, 42, PO - CD + 1], [-CW + 1, 42, PO - CD + 1], [-CW + 2, 46.2, PO - CD + 2], [CW - 2, 46.2, PO - CD + 2], slateb, { cell: 20 });
        k.group(function () { hips(C, -CW, PO, 0.62, trim); hips(C, CW, PO, 0.62, trim); });
        sweep(k, [[-CW, PO - CD], [-CW, PO], [CW, PO], [CW, PO - CD], [-CW, PO - CD]], [[-2.15, 45.95], [-1.80, 45.95], [-1.80, 47.0], [-1.60, 47.12], [-1.26, 47.70], [-1.26, 48.10], [-2.1, 48.18]], [dim, 0, dim, trim, trim, tin], { cell: 16 });
        strip(teeth, -CW + 1.80, CW - 1.80, 46.05, 47.0, PO - 1.80, 3.4); k.at({ at: [-CW, 0, PO - CD], turn: -90 }, function () { strip(teeth, 1.8, CD - 1.8, 46.05, 47.0, -1.80, 3.4); }); k.at({ at: [CW, 0, PO], turn: 90 }, function () { strip(teeth, 1.8, CD - 1.8, 46.05, 47.0, -1.80, 3.4); });
        k.face([-CW + 2.1, 48.17, PO - 2.1], [CW - 2.1, 48.17, PO - 2.1], [CW - 2.1, 48.17, PO - CD + 2.1], [-CW + 2.1, 48.17, PO - CD + 2.1], tin, { cell: 14 });
        k.group(function () {
          var x = CW - 1.55, z0 = PO - 1.55, z1 = PO - CD + 1.55, y = 48.1, N = 14; [[[-x, z0], [x, z0], 0], [[-x, z1], [-x, z0], -90], [[x, z0], [x, z1], 90], [[x, z1], [-x, z1], 180]].forEach(function (s, e) { var L = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]); k.at({ at: [s[0][0], y, s[0][1]], turn: s[2] }, function () {
            [[0.06, 0.18, 0.05], [0.84, 0.93, 0.03], [1.12, 1.21, 0.03], [1.86, 1.98, 0.05]].forEach(function (r) { k.face([0, r[0], r[2]], [L, r[0], r[2]], [L, r[1], r[2]], [0, r[1], r[2]], iron, WHOLE); if (e < 2 && r[2] > 0.04) k.face([0, r[1], r[2]], [L, r[1], r[2]], [L, r[1], -r[2]], [0, r[1], -r[2]], iron, WHOLE); });
            for (var i = 0; i < N; i++) {
              var u = i / N * L, v = u + L / N, t = i ? 0.045 : 0.10, top = i ? 2.30 : 2.62; k.face([u - t, 0, 0], [u + t, 0, 0], [u + t, top, 0], [u - t, top, 0], iron, WHOLE); if (e < 2 || !i) k.face([u, 0, t], [u, 0, -t], [u, top, -t], [u, top, t], iron, WHOLE); poly(k, [[u - t * 1.9, top - 0.04, 0], [u + t * 1.9, top - 0.04, 0], [u, top + (i ? 0.30 : 0.50), 0]], [0, 0, 1], iron); if (e > 1) continue;
              [[0.18, 0.84], [1.21, 1.86]].forEach(function (r) { var g = 0.23; [[u, r[0], 1, 1], [v, r[0], -1, 1], [v, r[1], -1, -1], [u, r[1], 1, -1]].forEach(function (c) { var p = [[c[0], c[1], 0.012], [c[0] + c[2] * g, c[1], 0.012], [c[0], c[1] + c[3] * g, 0.012]]; poly(k, c[2] * c[3] > 0 ? p : [p[0], p[2], p[1]], [0, 0, 1], iron); }); }); thin(k, [u + 0.05, 0.93, 0.012], [v - 0.05, 1.12, 0.012], 0.05, iron, 1, 0); thin(k, [v - 0.05, 0.93, 0.012], [u + 0.05, 1.12, 0.012], 0.05, iron, 1, 0);
            }
          }); });
        });
      });

      // ---------- the dormers
      function pair(x, o, room, deep, plain) { var wide = { m: pane(15, 5.1, room, 33), x: -6, y: 33.3 }; k.at({ at: [x, -0.32, o] }, function () {
        var y0 = 33.3, y1 = 38.4, w = 0.86, c = 1.30, n = plain ? 3 : 5, a = open(w, y0, y1, [w, w], n), out = plain ? [[-2.88, 32.95], [-3.06, 36.3], [-3.14, 36.95], [-3.7, 37.9], [-2.4, 38.84], [-1.2, 39.34], [0, 39.48], [0, 37.6], [0, 37.0], [0, 36.6], [0, 32.95]] : [[-2.78, 32.95], [-2.86, 36.3], [-3.02, 36.95], [-3.62, 37.9], [-3.05, 38.20], [-2.60, 38.76], [-2.02, 39.12], [-1.5, 39.32], [-1.5, 39.5], [-0.8, 39.6], [0, 39.7], [0, 38.6], [0, 37.6], [0, 36.6], [0, 32.95]]; a[0] = [-w, 32.95]; a[a.length - 1] = [w, 32.95]; a.splice(1, 0, [-w, 36.6]); a.splice(a.length - 1, 0, [w, 36.6]);
        k.group(function () {
          [-1, 1].forEach(function (s) { var A = shift(a, -c), B = out; if (s > 0) { A = A.map(function (p) { return [-p[0], p[1]]; }).reverse(); B = B.map(function (p) { return [-p[0], p[1]]; }).reverse(); } plate(k, A, B, -deep, 0, -0.16, trim, { flat: true, t: twin }); B.forEach(function (p, i) { var q = B[i + 1]; if (!q || Math.abs(p[0]) < 2.4 || Math.abs(q[0]) < 2.4 || Math.max(p[1], q[1]) > 37.95) return; k.face([p[0], p[1], -deep], [p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], -deep], trim, WHOLE); }); });
          k.box(-3.05, 3.05, 32.85, 33.28, -0.3, plain ? 0.16 : 0.44, trim, { skip: "bottom" });
          var face = [[0, 0], [0, 0.30], [0.26, 0.62, 0.42], [0.50, 0.76, 1], [0.56, -deep]]; face.end = [[0, -deep]].concat(face.slice(1)); [-1, 1].forEach(function (s) { k.face([s * 3.78 - 0.28, 37.88, -deep], [s * 3.78 + 0.28, 37.88, -deep], [s * 3.78 + 0.28, 37.88, 0], [s * 3.78 - 0.28, 37.88, 0], dim, WHOLE); }); if (plain) crown(k, lips, both([[-4.05, 37.88], [-3.1, 37.92], [-2.45, 38.72], [-1.3, 39.24], [0, 39.42]]), face, trim, 2);
          else {      // two quarter arches with ears, and between them a flatter arch that stands higher
            var arm = [[-4.05, 37.88], [-3.12, 37.90], [-2.92, 38.30], [-2.52, 38.70], [-1.98, 39.02], [-1.42, 39.22]]; crown(k, lips, arm, face, trim, 1); crown(k, lips, arm.map(function (p) { return [-p[0], p[1]]; }).reverse(), face, trim, 2); crown(k, lips, both([[-1.46, 39.26], [-1.0, 39.42], [-0.5, 39.54], [0, 39.58]]), [[0, 0], [0, 0.36], [0.30, 0.68, 0.42], [0.70, 0.84, 1], [0.76, -deep]], trim, 2);
          }
          crest(k, 0, plain ? 39.98 : 40.32, 0.45, 0.74, plain ? 0.7 : 1.48, plain ? 0.8 : 0.98, plain ? 0.14 : 0.42, trim, !plain);
        });
        [-c, c].forEach(function (x, i) { sash(k, { x: x, y0: y0, y1: y1, w: w, r: [w, w], n: n, o: -0.16, f: 0.15, m: sashm, meet: 35.85, glass: wide, scene: room.scenes && [rooms, room.scenes[i] / 13.4, 1.2 / 8.3, (room.scenes[i] + 1.72) / 13.4, 6.3 / 8.3], cloth: room.shades && room.shades[i].map(function (e) { return [e[0], e[1], e[2]]; }) }); });
      }); }
      k.zone(7, function () {
        pair(-12.9, 0.86, { lit: 0.60, blind: 0, hue: 0.50, scenes: [4.42, 6.05], shades: [[[36.7, 38.3, blind]], [[35.9, 38.3, blind]]] }, 2.7); pair(12.9, 0.86, { lit: 0, blind: 0, hue: 0.3, shades: [[[36.6, 38.3, shade2], [36.2, 36.6, shade1]], [[35.9, 38.3, shade1]]] }, 2.7); west(function () { pair(D - 31, 0.86, R.low, 2.7, true); });
        // the middle one: a wide round-headed window between paneled pilasters under a round hood
        k.at({ at: [0, 0, 2.2] }, function () {
          var w = 1.56, y0 = 34.0, y1 = 39.3, a = open(w, y0, y1, [w, w], 6), b = [[-3.0, 34.0], [-3.0, 37.7], [-3.0, 38.6], [-3.0, 39.3], [-2.45, 39.9], [-1.75, 40.45], [-0.9, 40.8], [0, 40.9]]; a.splice(1, 0, [-w, 36.5]); a.splice(a.length - 1, 0, [w, 36.5]); b.splice(1, 0, [-3.0, 36.5]); b = both(b);
          k.group(function () {
            plate(k, a, b, -2.4, 0, -0.36, trim, { all: true, t: round }); k.box(-3.25, 3.25, 33.6, 34.0, -1.6, 0.28, trim); k.box(-3.05, 3.05, 32.75, 33.6, -1.6, 0.1, trim, { skip: "bottom" });
            [-1, 1].forEach(function (s) { k.box(s * 2.32 - 0.80, s * 2.32 + 0.80, 37.55, 37.95, -1.0, 0.24, trim); k.box(s * 2.32 - 0.74, s * 2.32 + 0.74, 34.0, 34.4, -1.0, 0.2, trim, { skip: "bottom" }); });
            var arc = [[-3.40, 39.03], [-2.46, 39.06]]; for (var i = 1; i <= 7; i++) { var g = mix(-80, 0, i / 7) * Math.PI / 180; arc.push([i === 7 ? 0 : 2.34 * Math.sin(g), 39.02 + 1.65 * Math.cos(g)]); } crown(k, lips, both(arc), [[0, -2.4], [0, 0.36], [0.26, 0.70, 0.42], [0.56, 0.84, 1], [0.62, -2.4]], trim, 2);
            crest(k, 0, 41.30, 0.5, 0.8, 0.98, 1.05, 0.34, trim);
          });
          sash(k, { x: 0, y0: y0, y1: y1, w: w, r: [w, w], n: 6, o: -0.36, f: 0.17, m: sashm, bar: 0.018, meet: 36.65, room: R.off, cloth: [[37.3, 39.15, shade2], [36.85, 37.3, shade1], [34.1, 36.6, shade3]] });
        });
      });

      // ---------- the left wall
      k.zone(8, function () { west(function () {
        siding(0, D, 3.1, 29.8, 0, 11.2); k.box(0, D, 0, 2.3, -0.4, -0.15, found, { skip: "left right top bottom", cell: 15 }); k.box(0, D, 2.3, 3.1, -0.2, 0.12, trim, { skip: "left right", cell: 15 }); k.box(D - 0.66, D, 3.1, 29.8, 0, 0.09, trim, { skip: "top bottom right", cell: 7 }); k.box(0, 0.66, 3.1, 29.8, 0, 0.09, trim, { skip: "top bottom", cell: 14 });
        // the bay, with a flat roof level with the porch's
        var P = bay(D - 8.6, 5.1, 2.1, 3.0, 3.1, 15.2, 5.6, 8.6, 1.32, 0, 3); k.group(function () { sweep(k, P, [[-0.1, 0], [0, 0], [0, 2.3], [0.14, 2.3], [0.14, 3.1], [0, 3.14]], [0, found, trim, trim, trim], { cell: 20 }); sweep(k, P, [[0, 15.2], [0.16, 15.2], [0.16, 15.75], [0.30, 15.9], [0.70, 16.38], [0.70, 16.75], [-0.4, 16.95]], [dim, trim, trim, trim, trim, tar], { cell: 20 }); poly(k, [[P[1][0] + 0.1, 16.93, P[1][1] - 0.2], [P[2][0] - 0.1, 16.93, P[2][1] - 0.2], [P[3][0], 16.93, 0], [P[0][0], 16.93, 0]], [0, 1, 0], tar); });
        hooded(D - 8.7, 0, 19.3, R.bed); tall(D - 21, 0, 4.6, R.off); hooded(D - 32.8, 0, 19.3, R.off, false, true); hooded(D - 41, 0, 19.3, R.low, false, true);
        // the door to the fire escape
        k.group(function () { k.box(D - 22.9, D - 19.1, 18.9, 27.2, 0, 0.28, trim, { skip: "bottom" }); k.box(D - 23.2, D - 18.8, 27.2, 27.7, 0, 0.7, trim); }); sash(k, { x: D - 21, y0: 18.9, y1: 26.6, w: 1.5, r: [0.005, 0.005], n: 1, o: 0.3, f: 0.34, m: sashm, bar: false, meet: 21.9, room: R.low });
        // the box round the third-floor door on the roof
        var c = D - 8.6; k.box(c - 2.4, c + 2.4, 32.7, 38.7, -3.5, 0.55, plainb, { skip: "top bottom", cell: 7 }); k.box(c - 2.65, c + 2.65, 38.7, 39.0, -3.5, 0.85, trim, {}); k.group(function () { [c - 2.4, c + 2.0].forEach(function (u) { k.box(u, u + 0.4, 32.7, 38.7, 0.5, 0.64, trim, { skip: "top bottom" }); }); k.box(c - 1.75, c + 1.75, 32.9, 38.1, 0.5, 0.66, trim, { skip: "bottom" }); k.box(c - 1.4, c + 1.4, 32.95, 37.8, 0.6, 0.72, sashm, { skip: "bottom" }); });
      }); }, 8.4);
      // ---------- the iron stair down the left side
      k.zone(9, function () { west(function () { k.group(function () {
        var g = M.metal("#1b1d20", { rib: 0.25, rough: 0.7 }), c = D - 8.6, dg = 0.7071;
        function landing(u0, u1, o0, o1, y) { k.box(u0, u1, y - 0.12, y, o0, o1, g, { all: true, cell: 60 }); k.box(u0, u1, y - 0.44, y - 0.12, o1 - 0.08, o1, iron, { cell: 60, skip: "top" }); }
        function rail(a, b, gap) { var L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / gap)), i; k.rod([a[0], a[1] + 3.4, a[2]], [b[0], b[1] + 3.4, b[2]], 0.065, iron, { n: 4 }); k.face([a[0], a[1] + 1.74, a[2]], [b[0], b[1] + 1.74, b[2]], [b[0], b[1] + 1.86, b[2]], [a[0], a[1] + 1.86, a[2]], iron, WHOLE); for (i = 0; i <= n; i++) { var t = i / n, p = [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; thin(k, p, [p[0], p[1] + 3.4, p[2]], i % 4 && i < n ? 0.045 : 0.075, iron, dg, -dg); } }
        function stair(u0, y0, u1, y1, o0, o1, n) {
          var i, s = u1 > u0; [o0, o1].forEach(function (o) { k.face(s ? [u0, y0 - 0.55, o] : [u1, y1 - 0.55, o], s ? [u1, y1 - 0.55, o] : [u0, y0 - 0.55, o], s ? [u1, y1 + 0.15, o] : [u0, y0 + 0.15, o], s ? [u0, y0 + 0.15, o] : [u1, y1 + 0.15, o], iron, WHOLE); });
          for (i = 1; i < n; i++) { var u = mix(u0, u1, i / n), y = mix(y0, y1, i / n); k.face([u - 0.40, y, o1], [u + 0.40, y, o1], [u + 0.40, y, o0], [u - 0.40, y, o0], g, WHOLE); k.face([u + 0.40, y - 0.12, o1], [u + 0.40, y - 0.12, o0], [u + 0.40, y, o0], [u + 0.40, y, o1], iron, WHOLE); } rail([u0, y0, o0], [u1, y1, o0], 3.4); rail([u0, y0, o1], [u1, y1, o1], 1.0);
        }
        landing(c - 4.0, c + 4.6, 0.6, 5.0, 32.9); rail([c - 1.2, 32.9, 5.0], [c + 4.6, 32.9, 5.0], 0.72); rail([c + 4.6, 32.9, 5.0], [c + 4.6, 32.9, 1.8], 0.8);
        stair(c - 3.2, 32.9, D - 20.8, 18.8, 1.95, 4.2, 19); landing(D - 27.5, D - 18.6, 0.1, 6.5, 18.8); rail([D - 27.5, 18.8, 6.5], [D - 20.2, 18.8, 6.5], 0.72); rail([D - 27.5, 18.8, 0.2], [D - 27.5, 18.8, 6.5], 0.9); rail([D - 18.6, 18.8, 4.2], [D - 18.6, 18.8, 0.3], 0.8); stair(D - 19.6, 18.8, D - 1.6, 0.4, 4.25, 6.45, 23);
        [[D - 27.2, 18.4, 6.3, 13.5], [D - 18.9, 18.4, 6.3, 13.5], [c - 3.6, 32.5, 4.8, 27.5], [c + 4.2, 32.5, 4.8, 27.5]].forEach(function (p) { k.rod([p[0], p[3], 0.1], [p[0], p[1], p[2]], 0.09, iron, { n: 4 }); });
      }); }); });
      k.zone(8, function () { east(function () { siding(0, 16, 0, 29.8, 0, 16, 16); k.face([16, 0, 0], [D, 0, 0], [D, 29.8, 0], [16, 29.8, 0], plainb, { cell: 15 }); }); }, 7.6);      // painted boards by the corner, plain ones behind the sunroom

      // ---------- the porch, inside
      var PX = 20.0, PZ = 10.0, BX = 20.45, BZ = 10.45;
      k.zone(1, function () {
        siding(-W, -PW, FL, 15.47, 0, 3.9); siding(PW, W, FL, 15.47, 0, 3.9); siding(-PW, PW, FL, 15.47, PO, 3.4);
        k.face([-PW, FL, 0], [-PW, FL, PO], [-PW, 15.6, PO], [-PW, 15.6, 0], trim, { cell: 5 }); k.face([PW, FL, PO], [PW, FL, 0], [PW, 15.6, 0], [PW, 15.6, PO], trim, { cell: 5 });
        [[-PW, -PW + 0.62, PO], [PW - 0.62, PW, PO], [-W - 0.09, -W + 0.66, 0], [W - 0.66, W + 0.09, 0]].forEach(function (c) { k.box(c[0], c[1], FL, 17.6, c[2] - 0.7, c[2] + 0.09, trim, { skip: "top bottom", cell: 5 }); });
        [[10.8, 5.6], [5.6, 0]].forEach(function (z) { smooth(k, [0, 1, 0], deck, [-20.8, FL, z[0]], [20.8, FL, z[0]], [20.8, FL, z[1]], [-20.8, FL, z[1]], 8); }); [[0, 5.4], [5.4, BZ]].forEach(function (z) { smooth(k, [0, -1, 0], ceil, [-BX, 15.5, z[0]], [BX, 15.5, z[0]], [BX, 15.5, z[1]], [-BX, 15.5, z[1]], 8); });
        k.face([BX, 15.38, BZ - 0.45], [-BX, 15.38, BZ - 0.45], [-BX, 15.5, BZ - 0.45], [BX, 15.5, BZ - 0.45], trim, { cell: 20 });
        tall(-13.1, 0, 4.3, R.parlor, true);
        var B = bay(13.12, 4.75, 1.76, 2.50, FL, 14.72, 5.97, 8.26, 1.21, 0, 4); k.group(function () { sweep(k, B, [[0, 14.72], [0.36, 14.72], [0.42, 14.94], [0.10, 15.0], [0.10, 15.28], [0.26, 15.5]], [dim, trim, trim, trim, trim], { cell: 60 }); });
        // the arched double door in its deep cream frame
        k.at({ at: [0, 0, PO] }, function () {
          var w = 2.88, y0 = 3.45, y1 = 13.75, a = open(w, y0, y1, [2.88, 2.42], 14), b, i; a[0] = [-w, FL]; a[a.length - 1] = [w, FL]; b = around(a, 3.95, 15.4, y1 - 2.42);
          k.group(function () {
            plate(k, a, b, 0, 0.42, 0.05, trim, { all: true, t: portal }); [-1, 1].forEach(function (s) { [[0.36, 4.2, 9.6, 0.50], [0.50, FL, 3.95, 0.56], [0.50, 9.85, 10.2, 0.60]].forEach(function (c) { k.box(s * 3.42 - c[0], s * 3.42 + c[0], c[1], c[2], 0.4, c[3], trim, { skip: "bottom" }); }); var p = [[0.42, 12.5], [0.52, 12.56], [0.58, 12.84], [0.49, 13.12], [0.59, 13.26], [0.66, 13.58], [0.57, 13.90], [0.67, 14.06], [0.71, 14.40], [0.71, 14.7], [0.42, 14.7]]; k.extrude(p, "u", s * 3.44 - 0.27, s * 3.44 + 0.27, trim, { open: all(p) }); carved(k, p.slice(0, 10), s * 3.44 + 0.27, s * 3.44 - 0.27, trim, function (c, t) { return [t, c[1], c[0]]; }, function (x, y) { return [0, -x, y]; }, 0.72); });
            crown(k, lips, arch(w + 0.06, y1 - 2.42, 2.48, 16), [[0, 0.4], [0.02, 0.55, 0.42], [0.36, 0.64, 1], [0.42, 0.4]], trim); k.box(-4.1, 4.1, 14.7, 15.4, 0, 0.72, trim, { skip: "top" }); k.box(-3.2, 3.2, FL, y0, 0, 0.95, stepm);
          });
          keystone(0, y1 - 0.1, y1 + 0.95, 0.28, 0.40, 0.4, 0.80);
          // black leaves, solid below, with a pane crossed by one bar in the upper half of each, and one dark pane in the fan over them
          k.group(function () { k.face([-w, y0, 0.06], [w, y0, 0.06], [w, 11.5, 0.06], [-w, 11.5, 0.06], sashm, WHOLE); k.box(-w, w, 11.05, 11.45, 0.05, 0.26, sashm, { skip: "left right" }); k.box(-0.10, 0.10, y0, 11.05, 0.05, 0.22, sashm, { skip: "top bottom" }); [-1, 1].forEach(function (s) { k.box(s * 1.43 - 0.90, s * 1.43 + 0.90, 3.95, 4.95, 0.05, 0.13, sashm, { skip: "bottom" }); k.box(s * 1.43 - 0.90, s * 1.43 + 0.90, 5.2, 6.7, 0.05, 0.13, sashm, { skip: "bottom" }); k.box(s * 1.43 - 0.78, s * 1.43 + 0.78, 7.94, 8.06, 0.10, 0.20, sashm, { skip: "left right" }); }); });
          var night = pane(5.4, 3, { lit: 0, blind: 0, hue: 0.30 }, 12), silver = M.paint("#c9ccd0", { rough: 0.35, grime: 0.05 }), N = 14, f = arch(w - 0.2, 11.45, 2.1, N), f2 = arch(w + 0.15, 11.33, 2.57, N), f3 = arch(w - 0.08, 11.45, 2.22, N);
          [-1, 1].forEach(function (s) { sash(k, { x: s * 1.43, y0: 7.1, y1: 10.85, w: 0.78, r: [0.005, 0.005], n: 1, o: 0.10, f: 0.09, m: sashm, scene: [rooms, (s * 1.43 + 1.42) / 13.4, 0.44, (s * 1.43 + 2.98) / 13.4, 0.892] }); });
          for (i = 0; i < N; i++) { k.face([f3[i][0], 11.45, 0.08], [f3[i + 1][0], 11.45, 0.08], [f3[i + 1][0], f3[i + 1][1], 0.08], [f3[i][0], f3[i][1], 0.08], night, { uv: [[f[i][0] + 2.7, 0.2], [f[i + 1][0] + 2.7, 0.2], [f[i + 1][0] + 2.7, f[i + 1][1] - 11.25], [f[i][0] + 2.7, f[i][1] - 11.25]], cell: 60 }); k.face([f[i][0], f[i][1], 0.16], [f[i + 1][0], f[i + 1][1], 0.16], [f2[i + 1][0], f2[i + 1][1], 0.16], [f2[i][0], f2[i][1], 0.16], sashm, WHOLE); }
          // the two letters again, small and silver, in the fan, and the slim silver pulls
          k.group(function () {
            function bar(p, q, t) { var dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), x = -dy / l * t / 2, y = dx / l * t / 2; k.face([p[0] - x, p[1] - y, 0.14], [q[0] - x, q[1] - y, 0.14], [q[0] + x, q[1] + y, 0.14], [p[0] + x, p[1] + y, 0.14], silver, WHOLE); }
            bar([-1.02, 11.84], [-0.24, 12.70], 0.085); bar([-0.18, 11.84], [-0.24, 12.72], 0.095); bar([-0.76, 12.10], [-0.20, 12.10], 0.07); bar([0.58, 11.76], [0.58, 12.78], 0.095); for (i = 0; i < 16; i++) { var g = i / 16 * 6.2832, h = (i + 1.15) / 16 * 6.2832; bar([0.58 + 0.44 * Math.cos(g), 12.27 + 0.27 * Math.sin(g)], [0.58 + 0.44 * Math.cos(h), 12.27 + 0.27 * Math.sin(h)], 0.085); }
            [-1, 1].forEach(function (s) { k.box(s * 0.30 - 0.03, s * 0.30 + 0.03, 5.8, 6.9, 0.2, 0.3, silver, WHOLE); });
          });
        });
        k.group(function () { k.extrude([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (e) { var g = e / 10 * 6.2832; return [-7.42 + 0.33 * Math.cos(g), 6.55 + 0.62 * Math.sin(g)]; }), "o", 0.05, 0.34, iron, { cell: 60, caps: "front", open: [9] }); k.box(3.42, 3.54, 6.92, 7.16, PO + 0.50, PO + 0.55, iron, { cell: 60 }); });
        k.group(function () { [-PX, PX].forEach(function (x) { post(k, x, 0.1, [[0.49, FL], [0.49, 5.0], [0.31, 5.85], [0.29, 12.9], [0.42, 13.05], [0.34, 13.7], [0.46, 15.38]], trim); }); });
      });
      // ---------- the porch, outside: the beam and its crown, posts, sawn brackets, railing, lattice and steps
      k.zone(2, function () {
        [[11.3, 7.6], [7.6, 3.8], [3.8, 0]].forEach(function (z) { var a = 18.06 - z[0] * 0.0442, b = 18.06 - z[1] * 0.0442; smooth(k, [0, 1, 0], roofing, [-21.3, a, z[0]], [21.3, a, z[0]], [21.3, b, z[1]], [-21.3, b, z[1]], 8); }); [-1, 1].forEach(function (s) { poly(k, [[s * 21.28, 17.5, -s * 5.65 + 5.65], [s * 21.28, 17.5, s * 5.65 + 5.65], [s * 21.28, 18.06, 0]], [s, 0, 0], trim); });
        sweep(k, [[-BX, 0], [-BX, BZ], [BX, BZ], [BX, 0]], [[-0.5, 15.38], [0.02, 15.38], [0.02, 15.98], [0.12, 15.72], [0.12, 16.64], [0.72, 16.64], [0.74, 16.97], [0.89, 17.36], [1.03, 17.42], [1.04, 17.53], [0.8, 17.58]], [trim, trim, 0, 0, dim, trim, trim, trim, trim, trim], { cell: 8 });
        strip(blocks, -BX - 0.12, BX + 0.12, 15.72, 16.64, BZ + 0.12, 5.86); k.at({ at: [-BX - 0.12, 0, 0], turn: -90 }, function () { strip(blocks, 0, BZ + 0.12, 15.72, 16.64, 0, 5.3); }); k.face([BX + 0.12, 15.72, BZ + 0.12], [BX + 0.12, 15.72, 0], [BX + 0.12, 16.64, 0], [BX + 0.12, 16.64, BZ + 0.12], trim, { cell: 12 });
var shaft = [[0.60, FL], [0.56, 3.40], [0.49, 3.5], [0.49, 4.80], [0.60, 4.90], [0.60, 5.12], [0.40, 5.42], [0.31, 5.85], [0.29, 12.9], [0.42, 13.05], [0.31, 13.32], [0.44, 13.90], [0.35, 14.2], [0.46, 15.38]];
        k.group(function () { [-PX, -5.15, 5.15, PX].forEach(function (x) { post(k, x, PZ, shaft, trim); }); });
        function spread(s, back) {
          var p = [[0, 15.38], [0, 13.95], [0.30, 13.95], [0.50, 14.32], [0.86, 14.52], [1.02, 14.80], [1.36, 14.98], [1.75, 15.16], [1.75, 15.38]], q = p.map(function (c) { return [c[0] * s, c[1]]; }), i; k.extrude(q, "o", -0.15, 0.15, trim, { cell: 60, caps: false, open: s > 0 ? [0, 8] : [7, 8] });
          (back ? [1, -1] : [1]).forEach(function (z) { var v = p.map(function (c, i) { return k.vert([q[i][0], c[1], 0.15 * z], [0, 0, z], fan.m, fan.at(c[0] / 1.75, (c[1] - 13.95) / 1.43)); }); for (i = 1; i < 8; i++) if (s * z > 0) k.tri(v[0], v[i], v[i + 1]); else k.tri(v[0], v[i + 1], v[i]); });
        }
        k.group(function () { [[-PX, 1], [-5.15, -1], [-5.15, 1], [5.15, -1], [5.15, 1], [PX, -1]].forEach(function (b) { k.at({ at: [b[0], 0, PZ] }, function () { spread(b[1]); }); }); k.at({ at: [-PX, 0, PZ], turn: -90 }, function () { spread(-1, true); }); k.at({ at: [-PX, 0, 0.1], turn: -90 }, function () { spread(1, true); }); });
        function parapet(a, b) { var n = Math.max(1, Math.round((b - a) / 4.2)); smooth(k, [0, 0, 1], trim, [a, FL, 0.06], [b, FL, 0.06], [b, 3.98, 0.06], [a, 3.98, 0.06], n); strip(band, a, b, 3.98, 5.0, 0.03, 4.2); k.box(a, b, 5.0, 5.23, -0.24, 0.24, trim, { all: true, cell: 9, skip: "left right" }); }
        k.group(function () { k.at({ at: [0, 0, PZ + 0.18] }, function () { parapet(-PX + 0.5, -5.65); parapet(5.65, PX - 0.5); }); k.at({ at: [-PX - 0.18, 0, 0], turn: -90 }, function () { parapet(0.4, PZ - 0.5); }); k.at({ at: [PX + 0.18, 0, PZ], turn: 90 }, function () { parapet(0.5, PZ - 0.4); }); });
        // a lattice screen at the right end
        for (i = 0; i < 6; i++) { var ly = 5.2 + i * 1.21; for (j = 0; j < 2; j++) { var lz = 0.5 + j * 4.5; lay(k, skirt, [PX + 0.1, ly, lz], [PX + 0.1, ly, lz + 4.5], [PX + 0.1, ly + 1.21, lz + 4.5], [PX + 0.1, ly + 1.21, lz], 0, 0.125, 1, 0.875); } }
        k.face([PX + 0.06, 12.44, 0.4], [PX + 0.06, 12.44, 9.6], [PX + 0.06, 12.72, 9.6], [PX + 0.06, 12.72, 0.4], trim, WHOLE);
        // the skirt under the floor: a step of mouldings, then lattice between plain posts
        [[[-20.8, 0], [-20.8, 10.8], [-4.3, 10.8]], [[4.3, 10.8], [20.8, 10.8], [20.8, 0]]].forEach(function (p) { sweep(k, p, [[-0.02, 1.70], [0.10, 1.70], [0.10, 2.52], [0.30, 2.62], [0.34, 2.92], [0.05, 3.02]], [dim, trim, trim, trim, trim], { cell: 9 }); });
        function lattice(a, b) { strip(skirt, a, b, 0.12, 1.7, 0, 4.2); k.box(a, b, 0, 0.16, -0.05, 0.08, trim, { cell: 18, skip: "left right bottom" }); [a, b].forEach(function (x) { k.box(x - 0.42, x + 0.42, 0, 1.7, -0.05, 0.10, trim, { skip: "top bottom" }); }); }
        k.at({ at: [0, 0, 10.72] }, function () { lattice(-20.4, -4.7); lattice(4.7, 20.4); }); k.at({ at: [-20.72, 0, 0], turn: -90 }, function () { lattice(0.4, 10.4); }); k.at({ at: [20.72, 0, 10.8], turn: 90 }, function () { lattice(0.4, 10.4); });
        for (i = 0; i < 5; i++) { var sy = FL * (i + 1) / 5, sz = 10.8 + (4 - i) * 1.02; k.face([-4.1, FL * i / 5, sz], [4.1, FL * i / 5, sz], [4.1, sy, sz], [-4.1, sy, sz], stepm, { cell: 4.2 }); k.face([-4.1, sy, sz + 0.08], [4.1, sy, sz + 0.08], [4.1, sy, sz - 1.0], [-4.1, sy, sz - 1.0], stepm, { cell: 4.2 }); k.face([-4.1, 0, sz - 1.02], [-4.1, 0, sz], [-4.1, sy, sz], [-4.1, sy, sz - 1.02], trim, WHOLE); k.face([4.1, 0, sz], [4.1, 0, sz - 1.02], [4.1, sy, sz - 1.02], [4.1, sy, sz], trim, WHOLE); }
        // iron handrails that end in a scroll
        k.group(function () { [-1, 1].forEach(function (s) { var x = s * 3.85; k.tube([[x, 6.0, 10.7], [x, 5.6, 11.6], [x, 4.35, 13.7], [x + s * 0.15, 3.55, 15.1], [x + s * 0.8, 3.15, 15.9], [x + s * 1.6, 2.98, 16.1], [x + s * 2.05, 2.86, 15.6], [x + s * 1.7, 2.78, 15.2]], 0.07, iron, { n: 3 }); [[10.7, FL, 6.0], [13.0, 1.4, 4.78], [15.05, 0, 3.6]].forEach(function (p) { k.rod([x, p[1], p[0]], [x, p[2], p[0]], 0.055, iron, { n: 3 }); }); }); });
      }, 7);

      // ---------- the balcony on the porch roof, and the two letters standing before it
      k.zone(10, function () {
        var Z = 8.8; k.group(function () {
          lay(k, slots, [-6.0, 18.45, Z + 0.10], [6.4, 18.45, Z + 0.10], [6.4, 19.68, Z + 0.10], [-6.0, 19.68, Z + 0.10], 0, 0, 1, 1, 6.6); k.box(-6.1, 6.5, 17.55, 18.45, Z - 0.12, Z + 0.16, trim, { all: true, cell: 14, skip: "bottom" }); k.box(-6.2, 6.6, 19.68, 19.90, Z - 0.20, Z + 0.24, trim, { all: true, cell: 14 }); k.face([6.4, 18.45, Z - 0.1], [-6.0, 18.45, Z - 0.1], [-6.0, 19.68, Z - 0.1], [6.4, 19.68, Z - 0.1], trim, WHOLE);
          [-5.98, 6.38].forEach(function (x) { post(k, x, Z, [[0.42, 17.5], [0.42, 17.95], [0.325, 18.05], [0.325, 19.5], [0.50, 19.72], [0.57, 19.74], [0.57, 19.98], [0, 20.10]], trim); });
          // its two sides, back to the wall
          k.at({ at: [-6.0, 0, PO], turn: -90 }, function () { k.box(0, Z - PO, 17.6, 18.45, -0.1, 0.1, trim, { skip: "left right top bottom back", cell: 60 }); lay(k, slots, [0.1, 18.45, 0.08], [Z - PO - 0.4, 18.45, 0.08], [Z - PO - 0.4, 19.68, 0.08], [0.1, 19.68, 0.08], 0.24, 0, 0.76, 1); k.box(0, Z - PO, 19.68, 19.90, -0.2, 0.22, trim, { all: true, skip: "left right", cell: 60 }); }); k.at({ at: [6.4, 0, Z], turn: 90 }, function () { k.box(0, Z - PO, 17.6, 18.45, -0.1, 0.1, trim, { skip: "left right top bottom back", cell: 60 }); lay(k, slots, [0.4, 18.45, 0.08], [Z - PO, 18.45, 0.08], [Z - PO, 19.68, 0.08], [0.4, 19.68, 0.08], 0.24, 0, 0.76, 1); k.box(0, Z - PO, 19.68, 19.90, -0.2, 0.22, trim, { all: true, skip: "left right", cell: 60 }); });
          k.box(-3.4, 2.6, 18.24, 18.33, 9.5, 9.7, iron, { cell: 60 }); [-3.3, 2.5].forEach(function (x) { k.box(x - 0.04, x + 0.04, 17.6, 18.24, 9.56, 9.64, iron, { cell: 60, skip: "top bottom" }); });
        });
        // alpha and phi, black metal, 3.35 ft tall: thin and thick strokes, small feet
        k.zone(16, function () { k.group(function () { k.at({ at: [-3.3, 18.32, 9.6], scale: [3.35, 3.35, 1] }, function () {
          var z0 = -0.13, z1 = 0.13, c = 1.49; function cut(p, open) { k.extrude(p, "o", z0, z1, iron, { cell: 60, open: open, caps: "front" }); }
          cut([[0, 0], [0.27, 0], [0.27, 0.05], [0, 0.05]]); cut([[0.54, 0], [0.92, 0], [0.92, 0.05], [0.54, 0.05]]); cut([[0.10, 0.05], [0.17, 0.05], [0.42, 0.76], [0.405, 0.80], [0.43, 1]], [0, 2, 3]); cut([[0.62, 0.05], [0.81, 0.05], [0.535, 1], [0.43, 1], [0.405, 0.80]], [0, 3]); cut([[0.25, 0.29], [0.55, 0.29], [0.54, 0.34], [0.268, 0.34]], [1, 3]);
          cut([[c - 0.09, 0.05], [c + 0.09, 0.05], [c + 0.09, 0.95], [c - 0.09, 0.95]], [0, 2]); cut([[c - 0.22, 0], [c + 0.22, 0], [c + 0.22, 0.05], [c - 0.22, 0.05]]); cut([[c - 0.22, 0.95], [c + 0.22, 0.95], [c + 0.22, 1], [c - 0.22, 1]]);
          [-1, 1].forEach(function (e) { for (var i = 0; i < 9; i++) { var a = mix(-1.42, 1.42, i / 9), b = mix(-1.42, 1.42, (i + 1) / 9); cut([[0.50, 0.375, a], [0.50, 0.375, b], [0.345, 0.315, b], [0.345, 0.315, a]].map(function (q) { return [c + e * q[0] * Math.cos(q[2]), 0.5 + q[1] * Math.sin(q[2])]; }), [1, 3]); } });
        }); }); });
k.light(0.2, 20.6, 22.0, "#fff1e2", 0.130, { r: 0.2 }); [-2.7, 3.1].forEach(function (x) { k.light(x, 19.1, 5.5, "#ffeedc", 0.048, { r: 0.2 }); }); [-14.2, 14.2].forEach(function (x) { k.light(x, 35.0, 32.0, "#fff3e6", 1.0, { r: 0.3 }); });      // the soft light of the street on the upper walls, which no lamp here is seen to give
      });

      // ---------- chimneys, the low wing at the left, the two-story sunroom at the right, the plain part behind
      k.zone(11, function () {
        k.group(function () { k.box(-7.6, -4.6, 42.5, 43.6, -33.4, -30.4, tin, { all: true, skip: "bottom" }); });
        function stack(x, o, w, d, y1, n, along) { k.box(x - w / 2, x + w / 2, 42.5, y1, o - d / 2, o + d / 2, brick, { all: true, skip: "bottom", cell: 9 }); k.group(function () { k.box(x - w / 2 - 0.15, x + w / 2 + 0.15, y1 - 0.95, y1 - 0.45, o - d / 2 - 0.15, o + d / 2 + 0.15, brick, { skip: "bottom", cell: 60 }); for (var i = 0; i < n; i++) { var t = (i + 0.5) / n - 0.5, a = x + (along ? 0 : t * w), b = o + (along ? t * d : 0); k.box(a - 0.36, a + 0.36, y1, y1 + 0.62, b - 0.36, b + 0.36, tin, { skip: "top bottom" }); k.box(a - 0.66, a + 0.66, y1 + 0.78, y1 + 0.90, b - 0.66, b + 0.66, iron, { skip: "bottom right" }); } }); }
        stack(13.8, -20, 5.1, 2.3, 50.6, 3); stack(-14.6, -28, 2.3, 4.6, 48.9, 0, true);
        function boxwing(x0, x1, z0, z1, y0, y1, right) {
          k.at({ at: [0, 0, z1] }, function () { siding(x0, x1, y0, y1, 0, 60); }); if (right) k.face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], plainb, { cell: 12 }); else k.at({ at: [x0, 0, z0], turn: -90 }, function () { siding(0, z1 - z0, y0, y1, 0, 60); });
          k.box(x0 - 0.35, x1 + 0.35, y1, y1 + 1.05, z0 - 0.3, z1 + 0.35, trim, { skip: "bottom top", cell: 15 }); k.box(x0 - 0.7, x1 + 0.7, y1 + 1.05, y1 + 1.5, z0 - 0.3, z1 + 0.7, trim, { skip: "top", cell: 15 }); k.face([x0 - 0.7, y1 + 1.5, z1 + 0.7], [x1 + 0.7, y1 + 1.5, z1 + 0.7], [x1 + 0.7, y1 + 1.5, z0], [x0 - 0.7, y1 + 1.5, z0], tar, { cell: 15 });
          if (right) k.box(x1 - 0.7, x1 + 0.09, y0, y1, z1 - 0.7, z1 + 0.09, trim, { skip: "top bottom left", cell: 14 }); else k.box(x0 - 0.09, x0 + 0.62, y0, y1, z1 - 0.62, z1 + 0.09, trim, { skip: "top bottom", cell: 14 });
        }
        function plain(x, o, w, y, h, room, cols, scene) { var i, n = cols || 1; k.at({ at: [x, 0, o] }, function () { k.group(function () { k.box(-w / 2 - 0.4, w / 2 + 0.4, y - 0.4, y + h + 0.45, -0.1, 0.16, trim, { skip: "bottom right" }); k.box(-w / 2 - 0.55, w / 2 + 0.55, y - 0.62, y - 0.3, -0.1, 0.34, trim, { skip: "bottom right" }); }); sash(k, { y0: y, y1: y + h, w: w / 2, r: [0.005, 0.005], n: 1, o: 0.18, f: 0.17, m: sashm, meet: scene ? 0 : y + h * 0.5, room: room, scene: scene && [scene, 0, 0, 1, 1] }); for (i = 1; i < n; i++) { var c = i * w / n - w / 2; k.face([c - 0.26, y, 0.30], [c + 0.26, y, 0.30], [c + 0.26, y + h, 0.30], [c - 0.26, y + h, 0.30], n > 2 && !scene ? sashm : trim, WHOLE); } }); }
        boxwing(-37, -W, -70, -28, 3.1, 12.6); k.box(-37.1, -W, 2.2, 3.1, -70, -27.88, trim, { skip: "top right bottom", cell: 15 }); k.box(-36.9, -W, 0, 2.2, -70, -28.1, found, { skip: "top right bottom", cell: 15 }); plain(-30.6, -28, 2.6, 5.0, 5.6, R.low); k.at({ at: [-37, 0, -70], turn: -90 }, function () { plain(34.2, 0, 7.8, 4.9, 5.2, R.dine, 2); plain(20.5, 0, 7.8, 4.9, 5.2, R.dine, 2); });
        boxwing(W, 33.9, -36, -16, 0, 25.2, true); k.box(W, 34.0, 13.1, 14.1, -36, -15.9, trim, { skip: "left", cell: 15 }); k.box(W, 34.0, 1.8, 2.9, -36, -15.9, trim, { skip: "left", cell: 15 }); plain(27.8, -16, 10.8, 19.0, 5.8, R.off, 3); plain(27.8, -16, 10.8, 4.6, 7.9, R.low, 3, sunny);
        k.box(-17, 18, 0, 25.5, -68, -D, plainb, { skip: "bottom top back", cell: 26, all: true }); k.box(-17.7, 18.7, 25.5, 26.6, -68.7, -D, trim, { skip: "bottom back", all: true, cell: 26 }); k.face([W, 0, -D], [-W, 0, -D], [-W, 32.6, -D], [W, 32.6, -D], plainb, { cell: 24 }); k.face([W + 1, 32.6, -D - 1], [-W - 1, 32.6, -D - 1], [-W + 1.5, 42.9, -D + 1.5], [W - 1.5, 42.9, -D + 1.5], slateb, { cell: 24 });
      }, 8.4);

      // ---------- lamps
      var warm = "#fff0dc", bulb = M.light("#ffe9cc", 3.0), opal = M.light("#ffe6c8", 1.9); bulb.emit = opal.emit = null;
      k.zone(12, function () {
        [-12.6, 0.1, 12.4].forEach(function (x) { k.group(function () { k.lathe([[0.06, 15.08], [0.40, 15.17], [0.56, 15.42]], x, 7.42, opal, { n: 8 }); }); k.light(x, 14.74, 7.42, warm, 0.12, { r: 0.3 }); k.halo(x, 15.2, 7.5, 1.5, warm, 0.14); });
        [-4.72, 4.72].forEach(function (x) { var o = PO, y = 9.7; k.group(function () { k.box(x - 0.11, x + 0.11, y + 0.1, y + 0.9, o, o + 0.12, iron, { cell: 60 }); k.rod([x, y + 0.8, o + 0.08], [x, y + 1.2, o + 0.5], 0.04, iron, { n: 3 }); k.lathe([[0.30, y + 0.74], [0.27, y + 0.82], [0.05, y + 1.18]], x, o + 0.54, iron, { n: 5 }); k.lathe([[0.06, y - 0.12], [0.17, y + 0.04]], x, o + 0.54, iron, { n: 5 }); k.lathe([[0.15, y + 0.04], [0.23, y + 0.74]], x, o + 0.54, bulb, { n: 5 }); }); k.light(x, y + 0.4, o + 0.54, "#ffe0b8", 0.013, { r: 0.2 }); k.halo(x, y + 0.42, o + 0.9, 1.1, "#ffdcb0", 0.20); });
        // the lamp post right of the walk
        k.at({ at: [7.8, 0, 35.5] }, function () { k.group(function () { k.rod([0, 0, 0], [0, 6.95, 0], 0.13, iron, { n: 6 }); k.lathe([[0.25, 0], [0.25, 0.45], [0.13, 0.75]], 0, 0, iron, { n: 6 }); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { k.rod([c[0] * 0.16, 7.08, c[1] * 0.16], [c[0] * 0.285, 8.00, c[1] * 0.285], 0.028, iron, { n: 3 }); }); k.lathe([[0.09, 6.84], [0.28, 7.00], [0.24, 7.10]], 0, 0, iron, { n: 4, from: 45, to: 405 }); k.lathe([[0.51, 7.96], [0.47, 8.05], [0.14, 8.38], [0.07, 8.44], [0.09, 8.54], [0.02, 8.72]], 0, 0, iron, { n: 4, from: 45, to: 405 }); k.lathe([[0.19, 7.10], [0.355, 7.98]], 0, 0, bulb, { n: 4, from: 45, to: 405 }); }); k.light(0, 7.56, 0, "#ffe2bc", 0.20, { r: 0.2 }); k.halo(0, 7.56, 0.4, 1.4, "#ffdfb6", 0.22); });
      });
    });

    // ---------- the lot: lawn, a dark bed on each side of the long walk, one round the oak and along the porch, each behind a low concrete curb, and a path to the right
    k.zone(13, function () {
      var grass = M.grass("#48592a", { leaves: 0.05 }), mulch = M.pave("#33241b", { kind: "asphalt" }), conc = tile(k, 4.8, 10, 18, "#a19d94", [0, 0], true, slabs), stone = M.stone("#8f8c84", { h: 0.6, long: 3.0, relief: 0.35 }), Y = 0.03, WK = 2.4, UP = [0, 1, 0], BLADES = [0, 0.90, 0.44];      // blades of grass stand up, so from the street a lawn shows their sides, and does not shine like a floor in the rain
      function flat(m, a, b, c, d, z0, z1, n) { smooth(k, m === grass ? BLADES : UP, m, [a, Y, z0], [b, Y, z0], [d, Y, z1], [c, Y, z1], n); }
      function curb(a, z0, b, z1) { var x = b - a, z = z1 - z0, l = Math.hypot(x, z), u = 0.13 * -z / l, o = 0.13 * x / l; k.face([a - u, Y + 0.12, z0 - o], [b - u, Y + 0.12, z1 - o], [b + u, Y + 0.12, z1 + o], [a + u, Y + 0.12, z0 + o], stone, WHOLE); }
      // left of the walk: [o, where the oak's bed begins and ends, where the bed along the walk begins]
      var L = [[0, 0, 0, 40.4], [-10, 0, 0, 40.4], [-24, 0, 0, 41.0], [-35, 0, 0, 39.9], [-42.4, 16.4, 16.6, 39.5], [-43.6, 13.4, 19.9, 39.6], [-45.6, 11.9, 21.5, 39.6], [-47.6, 11.4, 22.7, 39.5], [-49.3, 11.8, 24.6, 38.9], [-50.6, 12.9, 27.5, 37.6], [-51.5, 14.4, 33.0, 34.6], [-54.8, 21.8, 0, 0]], R = [[0, 60.2], [-10, 60.0], [-24, 59.5], [-35, 60.1], [-47.2, 60.6]], W0 = HU - WK, W1 = HU + WK;
      for (i = 0; i < L.length - 1; i++) {
        var p = L[i], q = L[i + 1], a = p[0], b = q[0]; if (i < 4) { flat(grass, 0, p[3], 0, q[3], a, b, 3); flat(mulch, p[3], W0, q[3], W0, a, b, 1); if (i) curb(p[3], a, q[3], b); else curb(p[3], a, q[3], b); continue; }
        flat(grass, 0, p[1], 0, q[1], a, b, 1); if (i === 10) { flat(mulch, p[1], W0, q[1], W0, a, b, 3); continue; }
        flat(mulch, p[1], p[2], q[1], q[2], a, b, 2); flat(grass, p[2], p[3], q[2], q[3], a, b, 2); flat(mulch, p[3], W0, q[3], W0, a, b, 1);
        k.group(function () { curb(q[1], b, p[1], a); curb(p[2], a, q[2], b); curb(p[3], a, q[3], b); if (i === 9) curb(q[2], b, q[3], b); });
      }
      for (i = 0; i < R.length - 1; i++) { p = R[i]; q = R[i + 1]; flat(mulch, W1, p[1], W1, q[1], p[0], q[0], 1); flat(grass, p[1], 96, q[1], 96, p[0], q[0], 3); curb(q[1], q[0], p[1], p[0]); }
      flat(mulch, W1, 75.6, W1, 77.4, -50.2, -54.8, 3); flat(grass, 75.6, 96, 77.4, 96, -50.2, -54.8, 2); flat(grass, 90, 96, 90, 96, -47.2, -50.2, 1);
      function slab(a, b, c, d, t) { smooth(k, UP, conc.m, a, b, c, d, 2, t); }
      for (i = 0; i < 5; i++) { var w0 = i * -9.84, w1 = w0 - 9.84, sx = i & 1; slab([W0, Y + 0.03, w0], [W1, Y + 0.03, w0], [W1, Y + 0.03, w1], [W0, Y + 0.03, w1], [conc.at(sx, 0), conc.at(1 - sx, 0), conc.at(1 - sx, 1), conc.at(sx, 1)]); }
      slab([HU - 4.1, Y + 0.03, -49.2], [HU + 4.1, Y + 0.03, -49.2], [HU + 4.1, Y + 0.03, -50.7], [HU - 4.1, Y + 0.03, -50.7], [conc.at(0.1, 0.04), conc.at(0.9, 0.04), conc.at(0.9, 0.20), conc.at(0.1, 0.20)]);
      for (i = 0; i < 4; i++) { var x0 = mix(W1, 90, i / 4), x1 = mix(W1, 90, (i + 1) / 4), sy = i & 1; slab([x0, Y + 0.02, -47.2], [x1, Y + 0.02, -47.2], [x1, Y + 0.02, -50.2], [x0, Y + 0.02, -50.2], [conc.at(0, sy), conc.at(0, 1 - sy), conc.at(1, 1 - sy), conc.at(1, sy)]); }
      [[0, 22.6, -54.8, -93.5, grass], [22.6, 28, -54.8, -93.5, mulch], [0, 10.4, -93.5, -136, grass], [10.4, 13.1, -93.5, -136, mulch], [77.4, 96, -54.8, -81, grass], [72, 77.4, -54.8, -81, mulch], [84, 96, -81, -136, grass], [28, 29.7, -54.8, -65.5, mulch], [70.3, 72, -54.8, -65.5, mulch]].forEach(function (g) { if (g[4] === grass) flat(grass, g[0], g[1], g[0], g[1], g[2], g[3], 1); else k.face([g[0], Y, g[2]], [g[1], Y, g[2]], [g[1], Y, g[3]], [g[0], Y, g[3]], mulch, { cell: 9 }); });
    }, 6.6);

    // planting: low gray-green spruces along the walk; by the steps two tall clipped shrubs and two loose feathery ones; boxwood along the skirt, red barberry, mums, periwinkle
    k.zone(14, function () { k.group(function () {
      var ROUND = [-0.45, 0.15, 0.7, 1.57], CLIP = [-0.95, -0.42, 0.08, 0.62, 0.86, 1.2, 1.57], GREEN = ["#4a6430", "#587538", "#3e5626", "#688148"], DARK = ["#36491f", "#415728", "#2c3e1a"], KIND = {
        // body: its dark inside; skin: the leaves on it, ft: how large; c: the height of its middle, sq, tp, n, rings, bump: its shape; tuft: the sprays standing off it
        tall: { body: "#2a3c1a", skin: GREEN, ft: 2.6, c: 0.57, sq: 3.8, tp: 0.26, n: 12, rings: CLIP, bump: 0.035, tuft: GREEN, size: 1.55, lift: 0.30, lo: -0.8 },
        box: { body: "#1e2c13", skin: DARK, ft: 1.8, c: 0.5, sq: 2.7, tp: 0.10, n: 7, rings: [-0.8, 0.05, 0.72, 1.57], bump: 0.04, tuft: DARK, size: 0.95, lift: 0.20, lo: -0.5 },
        blue: { painted: needles, c: 0.28, sq: 2.2, tp: 0, n: 10, rings: [-0.45, 0.1, 0.6, 1.05, 1.57], bump: 0.19, core: 0.94, tuft: ["#7d9076", "#6e8169", "#8b9d82", "#60735b"], kind: "small", fan: "small", size: 0.50, wide: 1.0, lift: 0.75, dir: 0, lo: -0.30, deep: 0.95 },
        white: { body: "#2f3d1b", skin: ["#596b30", "#4d5e2a", "#63753a"], under: "small", ft: 2.4, c: 0.40, sq: 2.1, tp: 0, n: 9, rings: ROUND, bump: 0.16, core: 0.80, tuft: ["#6d7f3d", "#5d7034", "#84935a", "#4f612c"], kind: "small", fan: "small", size: 1.5, wide: 0.75, lift: 0.62, dir: 1, lo: -0.5, deep: 0.84 },
        yew: { body: "#2c3f1b", skin: ["#4d6a2c", "#5b7834", "#42592a"], ft: 2.4, c: 0.42, sq: 2.3, tp: 0, n: 10, rings: ROUND, bump: 0.08, tuft: ["#5b7834", "#6a8640", "#4d6a2c"], size: 1.5, lift: 0.28, lo: -0.3 },
        far: { body: "#22301a", skin: ["#364a26", "#40552c"], ft: 3.0, c: 0.42, sq: 2.4, tp: 0, n: 7, rings: ROUND, bump: 0.09, tuft: ["#40552c", "#364a26"], size: 2.0, lift: 0.20, lo: 0.05 },
        red: { c: 0.06, sq: 2, tuft: ["#6a2a2c", "#7a3431", "#552025"], kind: "small", fan: "small", size: 1.75, wide: 0.6, tilt: 0.62, top: 0.75, lo: 0.02, deep: 0.10 },
        mum: { body: "#2b3c1b", c: 0.40, sq: 2.2, tp: 0, n: 6, rings: [-0.3, 0.6, 1.57], bump: 0.08, skin: ["#435a2a"], ft: 1.2, tuft: ["#8d4a5e", "#7a4252", "#4a6230"], size: 0.62, lift: 0.2, lo: -0.1 },
        vinca: { c: 0.10, sq: 2, tuft: ["#3f5729", "#4b6632", "#354a22"], size: 1.05, lift: 0.22, lo: 0.30, deep: 0.85, flat: true }
      };
      function shrub(what, u, o, r, h, n, y, deep) {
        var t = KIND[what], c = [u, (y || 0) + h * t.c, o], R = [r, h * (1 - t.c), r * (deep || 1)], f = t.core || 1, q = {}, i, low = t.rings ? form(c, [r * f, R[1] * f, r * f], t.sq, t.tp)([Math.cos(t.rings[0]), Math.sin(t.rings[0]), 0])[1] : 0, down = Math.max(1, (h * t.c + 0.08) / (c[1] - low));
        // the shape of it, drawn out below its middle so far that its lowest ring stands on the ground
        function shape(f) { var g = form(c, [R[0] * f, R[1] * f, R[2] * f], t.sq, t.tp); return function (d, s) { var p = g(d, s); if (p[1] < c[1]) p[1] = c[1] - (c[1] - p[1]) * down; return p; }; } var at = shape(1); for (i in t) q[i] = t[i]; q.n = t.n;
        if (t.body || t.painted) heap(k, t.body && M.grass(t.body, { leaves: 0 }), t.skin ? leaves(t.skin, t.under) : [], f === 1 ? at : shape(f), { n: t.n, rings: t.rings, bump: t.bump, ft: t.skin ? t.ft : 0, painted: t.painted });
        q.n = n; q.size = t.size * Math.min(1, 0.55 + r * 0.2); sprays(k, at, c, leaves(t.tuft, t.kind), q);
      }
      shrub("blue", 43.4, -15.2, 2.75, 2.3, 236); shrub("blue", 57.0, -16.6, 2.85, 2.4, 236); shrub("blue", 43.8, -32.2, 1.95, 1.7, 166); shrub("blue", 56.6, -34.0, 2.0, 1.8, 166);
      shrub("tall", 40.9, -52.1, 2.8, 7.3, 72, 0, 0.88); shrub("tall", 59.1, -52.4, 2.9, 7.5, 72, 0, 0.80); shrub("white", 42.9, -45.0, 2.7, 3.7, 70); shrub("white", 56.0, -44.3, 3.2, 5.0, 84);
      [31.4, 34.5, 37.4, 63.9, 66.9].forEach(function (u, i) { shrub("box", u, -52.8 + (i % 2) * 0.25, 1.15, 1.9, 16); });
      shrub("yew", 24.7, -57.8, 3.1, 5.2, 32, 0, 0.9);
      shrub("red", 43.9, -22.4, 1.3, 1.6, 34); shrub("red", 57.8, -24.4, 1.2, 1.5, 34); shrub("mum", 44.9, -20.6, 0.9, 1.0, 16); shrub("mum", 55.2, -22.4, 0.9, 1.0, 16);
      [[41.6, -37.6, 1.5, 24], [44.9, -26.6, 1.1, 14], [58.4, -39.4, 1.5, 24]].forEach(function (e) { shrub("vinca", e[0], e[1], e[2], 0.5, e[3]); });
      k.zone(17, function () { shrub("far", 11.4, -55.6, 2.9, 3.9, 14); shrub("far", 24.8, -67.4, 1.9, 2.9, 12); shrub("far", 24.8, -86, 2.2, 3.4, 10); shrub("far", 75.0, -60, 2.8, 4.4, 20); shrub("far", 9.0, -99.5, 3.3, 6.0, 12, 0, 1.4); shrub("far", 9.2, -113.4, 3.1, 4.5, 8, 0, 1.9); shrub("far", 9.3, -127.6, 3.1, 4.8, 6, 0, 1.9); }, 17);      // those at the back share their light more widely
      var slat = tile(k, 3, 2.6, 26, "#83877f", [0, 0], false, function (c, w, h, f) { c.fillStyle = "#969a93"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(20,22,20,.62)"; for (var i = 0; i < 17; i++) c.fillRect(0.12 * f, (0.24 + i * 0.13) * f, w - 0.24 * f, 0.055 * f); }), gray = M.paint("#969a93", { rough: 0.7 });
      k.box(23.5, 26.3, 0, 0.22, -91.5, -88.9, iron, { skip: "bottom top", cell: 60 }); [[[23.4, -88.8], [26.4, -88.8]], [[23.4, -91.6], [23.4, -88.8]], [[26.4, -88.8], [26.4, -91.6]]].forEach(function (e) { var a = e[0], b = e[1]; lay(k, slat, [a[0], 0.2, a[1]], [b[0], 0.2, b[1]], [b[0], 2.8, b[1]], [a[0], 2.8, a[1]], 0, 0, 1, 1); }); k.face([23.4, 2.8, -88.8], [26.4, 2.8, -88.8], [26.4, 2.8, -91.6], [23.4, 2.8, -91.6], gray, WHOLE);
      poly(k, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (e) { var g = e / 10 * 6.2832; return [24.9 + 1.12 * Math.cos(g), 2.82, -90.2 - 1.12 * Math.sin(g)]; }), [0, 1, 0], iron); k.box(24.6, 25.2, 2.82, 2.90, -90.5, -89.9, gray, { cell: 60, skip: "bottom" });      // the cooling unit
    }); });

    // the great oak at the corner, its right limb leaning over the porch
    k.zone(19, function () { k.at({ at: [HU, 0, HO] }, function () {
      oak(k, [[[-29.7, -0.3, 18, 2.85], [-29.6, 0.45, 18, 2.36], [-29.4, 1.6, 18, 1.98], [-28.9, 6, 18, 1.62], [-28.2, 14, 18.1, 1.46], [-27.7, 23, 18, 1.36], [-27.3, 31, 18.1, 1.42], [-26.7, 35.2, 18.3, 1.10]], [[-27.0, 32, 18.2, 1.12], [-25.9, 36.8, 18.6, 1.00], [-23.2, 40.8, 19, 0.88], [-20.2, 47.2, 19.8, 0.68], [-14.6, 51.6, 20.6, 0.48], [-9.2, 57.6, 21.5, 0.28], [-2.2, 59.6, 22, 0.08]], [[-27.5, 31, 18, 1.0], [-28.2, 38, 17.6, 0.86], [-30.2, 44.5, 17, 0.68], [-29.6, 51, 16.4, 0.48], [-32.4, 57, 16, 0.28], [-31.2, 63.5, 15.8, 0.08]], [[-28.2, 34, 18, 0.62], [-32.6, 39, 19, 0.50], [-36.2, 45.6, 20, 0.38], [-43.4, 48.2, 21, 0.23], [-48, 53, 21.5, 0.06]], [[-26.2, 35.5, 18.5, 0.56], [-26.5, 41.5, 22, 0.44], [-25.5, 47, 25.5, 0.32], [-24, 52, 29, 0.20], [-23, 56, 32, 0.07]], [[-28.4, 39, 17.5, 0.50], [-27, 45, 13.5, 0.40], [-25.5, 51, 9.5, 0.26], [-25, 56, 6, 0.08]]],
        M.boards("#565249", { up: true, h: 0.42, wear: 1 }), M.paint("#3a352c", { rough: 0.9 }), leaves(["#5f4532", "#75563c", "#4b3728"], "broad", 0.5));
    }); }, 2.6);
    k.spot("tree", 88.5, -61, { y: 0, kind: "elm", h: 64 });
    [[48.4, -48.4, 0.08, 141, "talk"], [51.2, -52.1, 1.22, 321, "talk"], [47.2, -56.4, 3.02, 40, "stand"], [50.8, -29, 0.08, 180, "walk"]].forEach(function (e) { k.spot("person", e[0], e[1], { y: e[2], turn: e[3], pose: e[4] }); });
  }));
})();
