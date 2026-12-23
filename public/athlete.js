// The football player: one body, modeled as rounded shapes melted into each other and turned into a skin of small faces when the
// page opens. Each piece of the uniform is a skin of its own, so a hem is a real edge. flight-view.js bends it at the joints.
// Yards, standing at the origin and facing +z, arms a little out from the sides. x is his own right.
(function () {
  "use strict";
  var MAT = { jersey: 0, pants: 1, arm: 2, glove: 3, leg: 4, shoe: 5, face: 6, helmet: 7, cage: 8, strap: 9 };
  var BONES = 15;                                          // pelvis, chest, head; then for each side: upper arm, forearm, hand, thigh, shin, foot
  function L(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
  function unit(v) { var l = L(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function on(a, d, t) { return [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function step(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }

  var AD = unit([0.62, -0.785, 0]), UPPER = 0.32, FORE = 0.31;
  var J = { hip: [0, 1.08, 0], neck: [0, 1.66, 0], shoulder: [0.235, 1.535, 0], thigh: [0.100, 1.03, 0], knee: [0.113, 0.55, 0], ankle: [0.120, 0.08, -0.005] };
  J.elbow = on(J.shoulder, AD, UPPER); J.wrist = on(J.shoulder, AD, UPPER + FORE);

  // ---------- distances
  function ell(x, y, z, cx, cy, cz, a, b, c) {
    x -= cx; y -= cy; z -= cz; var u = x / a, v = y / b, w = z / c, k0 = Math.sqrt(u * u + v * v + w * w); u /= a; v /= b; w /= c; var k1 = Math.sqrt(u * u + v * v + w * w);
    return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
  }
  function cone(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
    x -= ax; y -= ay; z -= az; bx -= ax; by -= ay; bz -= az; var t = (x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t; x -= bx * t; y -= by * t; z -= bz * t;
    return Math.sqrt(x * x + y * y + z * z) - ra - (rb - ra) * t;
  }
  function slab(x, y, z, cx, cy, cz, a, b, c, r) { x = Math.abs(x - cx) - a; y = Math.abs(y - cy) - b; z = Math.abs(z - cz) - c; var u = x > 0 ? x : 0, v = y > 0 ? y : 0, w = z > 0 ? z : 0; return Math.sqrt(u * u + v * v + w * w) + Math.min(Math.max(x, y, z), 0) - r; }
  function join(a, b, k) { var h = k - Math.abs(a - b); return h <= 0 ? Math.min(a, b) : Math.min(a, b) - h * h * 0.25 / k; }
  function cut(a, b, k) { return -join(-a, -b, k); }

  var SX = J.shoulder[0], SY = J.shoulder[1], SLEEVE = 0.17;
  function along(x, y) { return (x - SX) * AD[0] + (y - SY) * AD[1]; }                // down the arm
  function across(x, y) { return (x - SX) * -AD[1] + (y - SY) * AD[0]; }              // out from it, away from the body
  var PART = {
    jersey: function (x, y, z) {                           // cloth over shoulder pads
      x = Math.abs(x);
      var d = ell(x, y, z, 0, 1.195, 0.012, 0.166, 0.20, 0.116), t = along(x, y), q = across(x, y);
      d = join(d, ell(x, y, z, 0, 1.40, 0, 0.196, 0.20, 0.130), 0.10);
      d = join(d, ell(x, y, z, 0.078, 1.485, 0.078, 0.118, 0.112, 0.072), 0.045);
      d = join(d, ell(x, y, z, 0.085, 1.50, -0.080, 0.130, 0.120, 0.066), 0.045);
      d = join(d, cone(x, y, z, 0.060, 1.612, -0.008, 0.225, 1.590, 0, 0.066, 0.078), 0.055);
      d = join(d, ell(x, y, z, 0.272, 1.568, 0, 0.100, 0.066, 0.112), 0.030);
      d = join(d, cut(cone(t, q, z, 0.02, 0, 0, SLEEVE + 0.05, 0, 0, 0.086, 0.079), t - SLEEVE, 0.014), 0.035);
      return cut(d, -cone(x, y, z, 0, 1.56, -0.012, 0, 1.80, 0.010, 0.080, 0.092), 0.022);
    },
    pants: function (x, y, z) {
      x = Math.abs(x);
      var d = ell(x, y, z, 0, 1.055, 0.004, 0.168, 0.115, 0.118);
      d = join(d, ell(x, y, z, 0.074, 1.005, -0.060, 0.094, 0.104, 0.086), 0.045);
      d = join(d, cone(x, y, z, 0.098, 0.99, 0.002, 0.113, 0.56, 0.002, 0.094, 0.058), 0.05);
      d = join(d, ell(x, y, z, 0.108, 0.81, 0.024, 0.086, 0.18, 0.086), 0.04);
      d = join(d, ell(x, y, z, 0.102, 0.78, -0.034, 0.074, 0.17, 0.068), 0.04);
      d = join(d, ell(x, y, z, 0.112, 0.815, 0.086, 0.050, 0.092, 0.030), 0.012);
      d = join(d, ell(x, y, z, 0.113, 0.555, 0.036, 0.050, 0.070, 0.036), 0.016);
      d = join(d, cone(x, y, z, 0.113, 0.56, -0.002, 0.115, 0.45, -0.008, 0.059, 0.057), 0.02);
      return cut(cut(d, 0.462 - y, 0.012), y - 1.128, 0.012);
    },
    arm: function (x, y, z) {
      var t = along(x, y), q = across(x, y), d = cone(t, q, z, 0, 0, 0, UPPER, 0, 0, 0.052, 0.040);
      d = join(d, ell(t, q, z, 0.185, 0, 0.016, 0.105, 0.044, 0.042), 0.03);
      d = join(d, ell(t, q, z, 0.16, 0, -0.018, 0.120, 0.042, 0.040), 0.03);
      d = join(d, cone(t, q, z, UPPER, 0, -0.004, UPPER + FORE, 0, 0, 0.038, 0.027), 0.03);
      d = join(d, ell(t, q, z, UPPER + 0.085, 0.004, 0.006, 0.115, 0.043, 0.046), 0.03);
      return cut(d, t - (UPPER + FORE + 0.01), 0.01);
    },
    glove: function (x, y, z) {                            // palm toward the body, thumb to the front, fingers a little curled
      var t = along(x, y) - UPPER - FORE, q = across(x, y), i, d = cut(cone(t, q, z, -0.03, 0, 0, 0.03, 0, 0, 0.035, 0.032), -0.038 - t, 0.006), k, a, b;
      d = join(d, slab(t, q, z, 0.058, 0, 0, 0.034, 0.006, 0.030, 0.012), 0.020);
      for (i = 0; i < 4; i++) {
        k = -0.034 + 0.0225 * i; a = 0.043 - 0.006 * Math.abs(i - 2.2); b = 0.030;
        d = join(d, cone(t, q, z, 0.095, 0, k, 0.095 + a, -0.012, k * 0.94, 0.0118, 0.0110), 0.007);
        d = join(d, cone(t, q, z, 0.095 + a, -0.012, k * 0.94, 0.100 + a + b * 0.55, -0.040, k * 0.88, 0.0110, 0.0095), 0.004);
      }
      d = join(d, cone(t, q, z, 0.024, -0.004, 0.030, 0.068, -0.016, 0.058, 0.0150, 0.0125), 0.014);
      return join(d, cone(t, q, z, 0.068, -0.016, 0.058, 0.100, -0.032, 0.054, 0.0125, 0.0105), 0.005);
    },
    leg: function (x, y, z) {                              // the calf, and the sock on it
      var d = cone(x, y, z, 0.113, 0.56, 0, 0.120, 0.07, -0.004, 0.050, 0.032);
      d = join(d, ell(x, y, z, 0.117, 0.385, -0.026, 0.049, 0.125, 0.048), 0.035);
      d = join(d, ell(x, y, z, 0.120, 0.090, -0.004, 0.038, 0.026, 0.034), 0.02);
      return d - 0.0045 * step(0.315, 0.300, y);
    },
    shoe: function (x, y, z) {
      var d = ell(x, y, z, 0.120, 0.050, -0.036, 0.040, 0.052, 0.050);
      d = join(d, cone(x, y, z, 0.120, 0.060, 0.000, 0.124, 0.036, 0.150, 0.043, 0.036), 0.03);
      d = join(d, ell(x, y, z, 0.125, 0.030, 0.170, 0.046, 0.034, 0.068), 0.03);
      d = join(d, cut(cone(x, y, z, 0.120, 0.050, -0.012, 0.120, 0.150, -0.014, 0.043, 0.041), y - 0.128, 0.008), 0.02);
      return cut(d, 0.010 - y, 0.008);
    },
    face: function (x, y, z) {
      x = Math.abs(x);
      var d = ell(x, y, z, 0, 1.850, 0.036, 0.086, 0.112, 0.104);
      d = join(d, ell(x, y, z, 0, 1.772, 0.070, 0.060, 0.056, 0.066), 0.04);
      d = join(d, ell(x, y, z, 0, 1.738, 0.112, 0.026, 0.021, 0.024), 0.022);
      d = join(d, ell(x, y, z, 0.043, 1.802, 0.112, 0.028, 0.026, 0.028), 0.022);
      d = join(d, ell(x, y, z, 0.033, 1.866, 0.128, 0.036, 0.012, 0.018), 0.018);
      d = cut(d, -ell(x, y, z, 0.034, 1.840, 0.154, 0.021, 0.013, 0.020), 0.014);
      d = join(d, cone(x, y, z, 0, 1.846, 0.136, 0, 1.804, 0.158, 0.008, 0.015), 0.014);
      d = join(d, ell(x, y, z, 0, 1.770, 0.134, 0.025, 0.011, 0.012), 0.010);
      return join(d, cone(x, y, z, 0, 1.55, -0.016, 0, 1.78, 0.012, 0.070, 0.060), 0.03);
    },
    helmet: function (x, y, z) {
      x = Math.abs(x);
      var d = join(ell(x, y, z, 0, 1.868, 0.026, 0.137, 0.140, 0.166), ell(x, y, z, 0, 1.800, 0.040, 0.130, 0.108, 0.132), 0.05), hole;
      d = cut(d, 1.762 - 0.30 * z - y, 0.014);
      hole = join(ell(x, y, z, 0, 1.850, 0.038, 0.111, 0.122, 0.126), ell(x, y, z, 0, 1.822, 0.180, 0.112, 0.080, 0.116), 0.02);
      return cut(d, -join(hole, cone(x, y, z, 0, 1.55, -0.01, 0, 1.84, 0.02, 0.10, 0.10), 0.02), 0.012);
    }
  };
  // Which bones move a point, and how much. s: 0 his left, 1 his right.
  function bone(s, k) { return 3 + s * 6 + k; }
  var HOLD = {
    jersey: function (x, y, z) {
      var s = x > 0 ? 1 : 0, a = Math.abs(x), t = along(a, y), q = across(a, y), arm = step(-0.085, 0.075, t) * step(-0.150, -0.072, q) * step(0.10, 0.20, a), c = step(1.10, 1.36, y);
      return [[1, (1 - arm) * c], [0, (1 - arm) * (1 - c)], [bone(s, 0), arm]];
    },
    pants: function (x, y) {
      var r = step(-0.030, 0.030, x), th = step(1.075, 0.930, y), sh = step(0.625, 0.475, y), s = x > 0 ? 1 : 0;
      return sh > 0 ? [[bone(s, 3), 1 - sh], [bone(s, 4), sh]] : [[0, 1 - th], [bone(1, 3), th * r], [bone(0, 3), th * (1 - r)]];
    },
    arm: function (x, y, z, s) { var k = step(UPPER - 0.055, UPPER + 0.055, along(Math.abs(x), y)); return [[bone(s, 0), 1 - k], [bone(s, 1), k]]; },
    glove: function (x, y, z, s) { var k = step(UPPER + FORE - 0.03, UPPER + FORE + 0.02, along(Math.abs(x), y)); return [[bone(s, 1), 1 - k], [bone(s, 2), k]]; },
    leg: function (x, y, z, s) { var k = step(0.625, 0.475, y), f = step(0.125, 0.070, y); return [[bone(s, 3), 1 - k], [bone(s, 4), k * (1 - f)], [bone(s, 5), k * f]]; },
    shoe: function (x, y, z, s) { var f = step(0.135, 0.085, y); return [[bone(s, 4), 1 - f], [bone(s, 5), f]]; },
    face: function (x, y) { var k = step(1.63, 1.75, y); return [[1, 1 - k], [2, k]]; },
    helmet: function () { return [[2, 1]]; }
  };
  // name, where it can be, how fine, and whether it is made once and mirrored
  var LIST = [
    ["jersey", [-0.47, 1.00, -0.20], [0.47, 1.70, 0.20], 0.0160], ["pants", [-0.24, 0.42, -0.18], [0.24, 1.18, 0.17], 0.0155],
    ["arm", [0.16, 0.98, -0.08], [0.70, 1.62, 0.08], 0.0125, 1], ["glove", [0.54, 0.80, -0.06], [0.80, 1.10, 0.09], 0.0080, 1],
    ["leg", [0.04, 0.02, -0.10], [0.19, 0.64, 0.07], 0.0130, 1], ["shoe", [0.06, -0.01, -0.11], [0.19, 0.15, 0.26], 0.0105, 1],
    ["face", [-0.12, 1.52, -0.11], [0.12, 1.99, 0.20], 0.0105], ["helmet", [-0.17, 1.68, -0.17], [0.17, 2.04, 0.22], 0.0110]
  ];

  // every piece at once, for how much sky a point can see
  function all(x, y, z) {
    var a = Math.abs(x), d = 1;
    if (y > 1.45) d = Math.min(PART.helmet(x, y, z), PART.face(x, y, z));
    if (y > 0.95) d = Math.min(d, PART.jersey(x, y, z), PART.arm(a, y, z));
    if (y < 1.35) d = Math.min(d, PART.pants(x, y, z));
    if (y < 0.75) d = Math.min(d, PART.leg(a, y, z), PART.shoe(a, y, z));
    return d;
  }

  // One piece as faces: a point in every cell the surface passes through, pulled onto it, and a square across every edge it cuts.
  function skin(out, name, lo, hi, h, twice) {
    var f = PART[name], nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, v = new Float32Array(nx * ny * nz), at = new Int32Array(nx * ny * nz).fill(-1), i, j, k, o = 0, first = out.v.length / 16, sy = nx, sz = nx * ny, pts = [], quads = [];
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) v[o++] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    var C = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = h * 0.35;
    function grad(x, y, z) { return unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]); }
    for (k = 0; k < nz - 1; k++) for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
      o = i + j * sy + k * sz; var m = 0, q, n = 0, px = 0, py = 0, pz = 0; for (q = 0; q < 8; q++) if (v[o + C[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
      for (q = 0; q < 12; q++) { var a = E[q][0], b = E[q][1]; if ((m >> a & 1) === (m >> b & 1)) continue; var va = v[o + C[a]], t = va / (va - v[o + C[b]]); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      px = lo[0] + (i + px / n) * h; py = lo[1] + (j + py / n) * h; pz = lo[2] + (k + pz / n) * h;
      for (q = 0; q < 2; q++) { var g = grad(px, py, pz), d = clamp(f(px, py, pz), -h * 0.5, h * 0.5); px -= g[0] * d; py -= g[1] * d; pz -= g[2] * d; }
      at[o] = pts.length; pts.push([px, py, pz, grad(px, py, pz)]);
    }
    for (k = 1; k < nz - 1; k++) for (j = 1; j < ny - 1; j++) for (i = 1; i < nx - 1; i++) {
      o = i + j * sy + k * sz; var s0 = v[o] < 0;
      if (s0 !== v[o + 1] < 0) quads.push(at[o], at[o - sy], at[o - sy - sz], at[o - sz]);
      if (s0 !== v[o + sy] < 0) quads.push(at[o], at[o - 1], at[o - 1 - sz], at[o - sz]);
      if (s0 !== v[o + sz] < 0) quads.push(at[o], at[o - 1], at[o - 1 - sy], at[o - sy]);
    }
    for (var side = twice ? 0 : 1; side < 2; side++) {
      first = out.v.length / 16;
      pts.forEach(function (p) {
        var x = side ? p[0] : -p[0], nn = p[3], see = 0, w = 1, r;
        if (p[4] === undefined) { for (r = 0; r < 4; r++) { var far = [0.02, 0.05, 0.11, 0.22][r]; see += clamp((far - all(p[0] + nn[0] * far, p[1] + nn[1] * far, p[2] + nn[2] * far)) / far, 0, 1) * [0.30, 0.30, 0.24, 0.16][r]; } p[4] = clamp(1 - 0.92 * see, 0.06, 1); }
        vertex(out, [x, p[1], p[2]], [side ? nn[0] : -nn[0], nn[1], nn[2]], p[4], MAT[name], HOLD[name](x, p[1], p[2], side));
      });
      for (i = 0; i < quads.length; i += 4) if (quads[i] >= 0 && quads[i + 1] >= 0 && quads[i + 2] >= 0 && quads[i + 3] >= 0) { out.i.push(first + quads[i], first + quads[i + 1], first + quads[i + 2], first + quads[i], first + quads[i + 2], first + quads[i + 3]); }
    }
  }
  // place, normal, light it can see, material, four bones, four weights
  function vertex(out, p, n, see, mat, hold) {
    hold = hold.filter(function (h) { return h[1] > 0.002; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4); var t = 0; hold.forEach(function (h) { t += h[1]; }); while (hold.length < 4) hold.push([0, 0]);
    out.v.push(p[0], p[1], p[2], n[0], n[1], n[2], see, mat, hold[0][0], hold[1][0], hold[2][0], hold[3][0], hold[0][1] / t, hold[1][1] / t, hold[2][1] / t, hold[3][1] / t);
  }
  function tube(out, path, r, sides, mat, see) {
    var base = out.v.length / 16, i, j;
    path.forEach(function (p, k) {
      var d = unit(sub(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)])), a = unit(Math.abs(d[1]) > 0.8 ? [0, -d[2], d[1]] : [d[2], 0, -d[0]]), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
      for (j = 0; j < sides; j++) { var t = j / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; vertex(out, on(p, n, r), n, see, mat, [[2, 1]]); }
    });
    for (i = 0; i < path.length - 1; i++) for (j = 0; j < sides; j++) { var p0 = base + i * sides + j, p1 = base + i * sides + (j + 1) % sides; out.i.push(p0, p0 + sides, p1, p1, p0 + sides, p1 + sides); }
  }
  function cage(out, n, sides) {
    function bar(y, dip, rx, rz, a) { var p = [], i; for (i = 0; i <= n; i++) { var u = (i / n * 2 - 1) * a, s = Math.sin(u), c = Math.cos(u); p.push([s * rx, y + dip * (1 - c), 0.030 + c * rz]); } return p; }
    var top = bar(1.834, 0.030, 0.131, 0.190, 1.16), mid = bar(1.790, 0.020, 0.131, 0.196, 1.12), low = bar(1.744, 0.050, 0.124, 0.186, 1.16);
    [top, mid, low].forEach(function (p) { tube(out, p, 0.0062, sides, MAT.cage, 0.95); });
    [-1, 1].forEach(function (s) {
      tube(out, [[s * 0.030, 1.838, 0.219], [s * 0.031, 1.790, 0.224], [s * 0.029, 1.748, 0.212]], 0.0058, sides, MAT.cage, 0.95);
      tube(out, [[s * 0.084, 1.845, 0.177], [s * 0.088, 1.792, 0.178], [s * 0.078, 1.757, 0.174]], 0.0058, sides, MAT.cage, 0.95);
      tube(out, [[s * 0.124, 1.786, 0.075], [s * 0.088, 1.752, 0.118], [s * 0.030, 1.735, 0.140], [0, 1.733, 0.143]], 0.0075, sides, MAT.strap, 0.6);
    });
  }
  // How fine: 1 for one near enough to see the stitching, 2 for one across the field, 3 for his shadow and for one far away.
  function build(coarse) {
    var out = { v: [], i: [] };
    LIST.forEach(function (q) { var h = Math.min(q[3] * coarse, q[0] === "helmet" ? 0.019 : q[0] === "glove" ? 0.017 : 1); skin(out, q[0], q[1].map(function (a) { return a - h * 1.5; }), q[2].map(function (a) { return a + h * 1.5; }), h, q[4]); });
    cage(out, coarse > 1 ? 8 : 16, coarse > 1 ? 3 : 6);
    return { v: new Float32Array(out.v), i: new Uint16Array(out.i), n: out.i.length, verts: out.v.length / 16 };
  }
  var API = { build: build, J: J, AD: AD, UPPER: UPPER, FORE: FORE, BONES: BONES, THIGH: L(sub(J.thigh, J.knee)), SHIN: L(sub(J.knee, J.ankle)) };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else window.RCAthlete = API;
})();
