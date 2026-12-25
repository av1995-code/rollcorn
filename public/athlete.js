// The football player: one body, modeled as rounded shapes melted into each other and turned into a skin of small faces when the
// page opens. Each piece of the uniform is a skin of its own, so a hem is a real edge. flight-view.js bends it at the joints.
// Yards, standing at the origin and facing +z, arms a little out from the sides. x is his own right.
(function () {
  "use strict";
  var MAT = { jersey: 0, pants: 1, arm: 2, glove: 3, leg: 4, shoe: 5, face: 6, helmet: 7, cage: 8, strap: 9, visor: 10, towel: 11, hair: 12, stud: 13 };
  // Bones: pelvis, chest, head; then for each side: upper arm, forearm, hand, thigh, shin, foot; then the small ones that keep a bent body from
  // looking like a bent pipe: the waist, the towel, and for each side the shoulder pad, elbow, knee, toes, fingers, fingertips and thumb.
  // Last, for each side, two that only the sleeve follows: one that swings half as far as the arm does, and one that swings with it but hardly twists.
  var BONES = 35, WAIST = 15, TOWEL = 16, CUFF = 31;
  function L(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
  function unit(v) { var l = L(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function on(a, d, t) { return [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function step(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }

  var AD = unit([0.62, -0.785, 0]), UPPER = 0.32, FORE = 0.31, SLEEVE = 0.185;
  var J = { hip: [0, 1.08, 0], neck: [0, 1.66, 0], shoulder: [0.235, 1.535, 0], thigh: [0.100, 1.03, 0], knee: [0.113, 0.55, 0], ankle: [0.120, 0.08, -0.005], waist: [0, 1.20, 0], pad: [0.075, 1.600, 0], ball: [0.124, 0.030, 0.118], towel: [0.055, 1.090, 0.122] };
  J.elbow = on(J.shoulder, AD, UPPER); J.wrist = on(J.shoulder, AD, UPPER + FORE);
  function hand(t, q, z) { return [J.wrist[0] + AD[0] * t - AD[1] * q, J.wrist[1] + AD[1] * t + AD[0] * q, z]; }      // a place in the hand: along it, out from the palm, toward the thumb
  J.knuckle = hand(0.096, 0, 0); J.tip = hand(0.138, -0.008, 0); J.thumb = hand(0.022, -0.006, 0.030);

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
  function flat2(x, y, cx, cy, a, b, r) { x = Math.abs(x - cx) - a; y = Math.abs(y - cy) - b; var u = x > 0 ? x : 0, v = y > 0 ? y : 0; return Math.sqrt(u * u + v * v) + Math.min(Math.max(x, y), 0) - r; }
  // a flat piece with corners rounded by c seen from above, and its edge rounded by r
  function plate(x, y, z, cx, cy, cz, a, b, c, h, r) { var p = flat2(x, z, cx, cz, a - c, b - c, c) + r, q = Math.abs(y - cy) - h, u = p > 0 ? p : 0, v = q > 0 ? q : 0; return Math.sqrt(u * u + v * v) + Math.min(Math.max(p, q), 0) - r; }
  function join(a, b, k) { var h = k - Math.abs(a - b); return h <= 0 ? Math.min(a, b) : Math.min(a, b) - h * h * 0.25 / k; }
  function cut(a, b, k) { return -join(-a, -b, k); }

  var SX = J.shoulder[0], SY = J.shoulder[1];
  function along(x, y) { return (x - SX) * AD[0] + (y - SY) * AD[1]; }                // down the arm
  function across(x, y) { return (x - SX) * -AD[1] + (y - SY) * AD[0]; }              // out from it, away from the body
  // fingers: where each starts (along, toward the thumb), how long its two parts are, which way it fans; from the little finger to the first
  var FING = [[0.089, -0.0345, 0.034, 0.033, -0.22], [0.096, -0.0118, 0.043, 0.044, -0.07], [0.098, 0.0112, 0.046, 0.048, 0.05], [0.094, 0.0340, 0.042, 0.042, 0.18]].map(function (g) {
    var c = Math.cos(g[4]), s = Math.sin(g[4]), a = [g[0], 0, g[1]], b = [a[0] + g[2] * 0.984 * c, -g[2] * 0.179, a[2] + g[2] * s]; return [a, b, [b[0] + g[3] * 0.853 * c, b[1] - g[3] * 0.523, b[2] + g[3] * s]];
  }), THUMB = [[0.020, -0.006, 0.026], [0.058, -0.017, 0.057], [0.090, -0.027, 0.068]];
  function fingers(t, q, z) { var d = 1, i, g; for (i = 0; i < 4; i++) { g = FING[i]; d = Math.min(d, join(cone(t, q, z, g[0][0], g[0][1], g[0][2], g[1][0], g[1][1], g[1][2], 0.0104, 0.0098), cone(t, q, z, g[1][0], g[1][1], g[1][2], g[2][0], g[2][1], g[2][2], 0.0098, 0.0082), 0.003)); } return d; }
  function thumb(t, q, z) { return join(cone(t, q, z, THUMB[0][0], THUMB[0][1], THUMB[0][2], THUMB[1][0], THUMB[1][1], THUMB[1][2], 0.0155, 0.0122), cone(t, q, z, THUMB[1][0], THUMB[1][1], THUMB[1][2], THUMB[2][0], THUMB[2][1], THUMB[2][2], 0.0120, 0.0096), 0.005); }

  var PART = {
    jersey: function (x, y, z) {                           // cloth pulled over shoulder pads: a flat shelf, a cap with an edge over each arm, then a straight drop; broad plates front and back whose lower edge just shows
      x = Math.abs(x);
      var t = along(x, y), q = across(x, y), d, p, e, w;
      d = ell(x, y, z, 0, 1.170, 0.012, 0.158, 0.215, 0.112);
      d = join(d, ell(x, y, z, 0, 1.385, 0.002, 0.196, 0.190, 0.124), 0.10); d = join(d, ell(x, y, z, 0, 1.150, 0.010, 0.166, 0.036, 0.120), 0.030);      // full over the belt
      w = 0.95 * x * x; p = 0.005 * Math.exp(-x * x * 7000);                                              // they wrap round him, laced together down the middle, and come in toward the belly
      p += z > 0 ? slab(x, y, z + w + 0.16 * Math.max(0, 1.47 - y), 0, 1.490, 0.048, 0.126, 0.100, 0.050, 0.050) : slab(x, y, z - w * 0.8 - 0.14 * Math.max(0, 1.47 - y), 0, 1.485, -0.050, 0.136, 0.118, 0.050, 0.052);
      e = z > 0 ? 1.372 + 0.9 * Math.max(0, x - 0.09) * Math.max(0, x - 0.09) : 1.352 + 0.45 * x * x;      // the lower edge of the plates
      d = join(d, cut(p, e - y, 0.016), 0.034);
      e = y + 0.11 * (x - 0.10);                             // the shelf falls away a little toward the edge
      d = join(d, plate(x, e, z, 0.140, 1.588, -0.002, 0.135, 0.112, 0.060, 0.012, 0.032), 0.040);
      e = y + 0.29 * (x - 0.26);
      d = join(d, plate(x, e, z, 0.262, 1.563, 0, 0.097, 0.104, 0.068, 0.012, 0.028), 0.016);      // the cap over the shoulder
      d = join(d, cut(cone(t, q, z, 0.03, 0, 0, SLEEVE + 0.05, 0, 0, 0.0850, 0.0705), t - SLEEVE, 0.006), 0.034);
      return join(d, cut(cone(x, y, z, 0, 1.57, -0.012, 0, 1.71, 0.000, 0.110, 0.098), y - 1.682 + 0.42 * Math.max(0, z + 0.02), 0.006), 0.018);      // the collar, lower in front
    },
    pants: function (x, y, z) {
      x = Math.abs(x);
      var d = ell(x, y, z, 0, 1.055, 0.004, 0.167, 0.120, 0.117);
      d = join(d, ell(x, y, z, 0.072, 0.996, -0.054, 0.100, 0.112, 0.090), 0.07);
      d = join(d, cone(x, y, z, 0.100, 0.985, 0.002, 0.113, 0.57, 0.004, 0.100, 0.061), 0.05);
      d = join(d, ell(x, y, z, 0.114, 0.800, 0.026, 0.086, 0.190, 0.084), 0.04);
      d = join(d, ell(x, y, z, 0.098, 0.690, 0.040, 0.050, 0.090, 0.046), 0.03);
      d = join(d, ell(x, y, z, 0.103, 0.780, -0.036, 0.075, 0.180, 0.066), 0.04);
      d = join(d, cone(x, y, z, 0.113, 0.56, -0.002, 0.116, 0.40, -0.012, 0.0600, 0.0605), 0.02);
      var a = (z - 0.100) + 0.12 * (y - 0.80), r = flat2(x + 0.10 * (y - 0.80), y, 0.112, 0.812, 0.030, 0.062, 0.022);      // the thigh pad and the knee pad, under the cloth
      d = join(d, cut(cut(d - 0.0105, r, 0.012), -a - 0.045, 0.004), 0.004);
      d = join(d, cut(cut(ell(x, y, z, 0.113, 0.560, 0.004, 0.071, 0.110, 0.074), flat2(x, y, 0.113, 0.562, 0.022, 0.034, 0.026), 0.012), 0.012 - z, 0.004), 0.005);
      return cut(cut(d, 0.415 - y, 0.008), y - 1.128, 0.010);
    },
    arm: function (x, y, z) {                              // the biceps in front, the triceps behind, the point of the elbow, and the two bellies of the forearm with the groove between them
      var t = along(x, y), q = across(x, y), d = cone(t, q, z, 0, 0, 0, UPPER, 0, 0, 0.052, 0.036);
      d = join(d, ell(t, q, z, 0.196, -0.004, 0.023, 0.082, 0.040, 0.038), 0.016);
      d = join(d, ell(t, q, z, 0.170, 0.004, -0.024, 0.105, 0.042, 0.038), 0.016);
      d = join(d, ell(t, q, z, UPPER - 0.006, 0.004, -0.025, 0.026, 0.017, 0.018), 0.012);
      d = join(d, cone(t, q, z, UPPER, 0, -0.004, UPPER + FORE, 0, 0, 0.036, 0.0245), 0.020);
      d = join(d, ell(t, q, z, UPPER + 0.066, 0.015, 0.014, 0.098, 0.031, 0.032), 0.014);
      d = join(d, ell(t, q, z, UPPER + 0.078, -0.014, -0.006, 0.092, 0.030, 0.034), 0.014);
      d = join(d, cone(t, q, z, UPPER + 0.03, 0.006, -0.026, UPPER + FORE - 0.02, 0.008, -0.014, 0.012, 0.012), 0.012);
      return cut(cut(d, t - (UPPER + FORE + 0.012), 0.008), 0.146 - t, 0.004);      // it starts just inside the sleeve
    },
    glove: function (x, y, z) {                            // palm toward the body, thumb to the front, fingers a little spread and a little bent
      var t = along(x, y) - UPPER - FORE, q = across(x, y), d = cut(cone(t, q * 1.12, z, -0.045, 0, 0, 0.03, 0, 0, 0.0335, 0.0310), -0.042 - t, 0.004);
      d = join(d, slab(t, q, z, 0.054, 0, -0.001, 0.032, 0.0045, 0.0275, 0.0125), 0.016);
      d = join(d, ell(t, q, z, 0.036, -0.010, 0.020, 0.032, 0.0155, 0.020), 0.012);
      d = join(d, ell(t, q, z, 0.040, -0.008, -0.022, 0.034, 0.0140, 0.016), 0.012);
      d = join(d, fingers(t, q, z), 0.006);
      return join(d, thumb(t, q, z), 0.009);
    },
    leg: function (x, y, z) {                              // knee, shin and calf: the kneecap and the cord under it, a hard edge down the shin, two heads to the calf, the heel cord, the ankle bones. The sock and the tape are drawn on it
      var d = cone(x, y, z, 0.112, 0.70, 0.004, 0.113, 0.52, 0.000, 0.060, 0.045);
      d = join(d, cone(x, y, z, 0.113, 0.55, -0.002, 0.120, 0.07, -0.006, 0.045, 0.0285), 0.024);
      d = join(d, ell(x, y, z, 0.113, 0.562, 0.036, 0.027, 0.031, 0.021), 0.010);
      d = join(d, ell(x, y, z, 0.113, 0.502, 0.034, 0.015, 0.024, 0.014), 0.012);
      d = join(d, cone(x, y, z, 0.110, 0.475, 0.030, 0.118, 0.160, 0.013, 0.013, 0.011), 0.012);
      d = join(d, join(ell(x, y, z, 0.097, 0.380, -0.028, 0.033, 0.124, 0.041), ell(x, y, z, 0.134, 0.396, -0.025, 0.032, 0.114, 0.039), 0.030), 0.022);
      d = join(d, cone(x, y, z, 0.119, 0.26, -0.036, 0.120, 0.10, -0.042, 0.011, 0.0095), 0.014);
      return join(d, ell(x, y, z, 0.120, 0.120, -0.004, 0.0385, 0.018, 0.022), 0.012);
    },
    shoe: function (x, y, z) {                             // low cut and slim: a narrow heel, a waist, the ball of the foot, a collar that dips at the ankle, a tongue
      var cx = 0.120 + 0.03 * Math.max(0, z), d = ell(x, y, z, 0.120, 0.054, -0.040, 0.0335, 0.047, 0.041), s;
      d = join(d, cone(x, y, z, 0.120, 0.066, -0.004, 0.124, 0.040, 0.140, 0.0355, 0.0315), 0.024);
      d = join(d, ell(x, y, z, 0.126, 0.036, 0.160, 0.0415, 0.0285, 0.064), 0.022);
      d = join(d, cut(cone(x, y, z, 0.120, 0.060, -0.012, 0.120, 0.130, -0.014, 0.0360, 0.0365), y - 0.106 + 0.34 * Math.abs(z + 0.012) * (z < -0.012 ? -0.55 : 0.10), 0.005), 0.012);
      d = join(d, cut(cone(x, y, z, 0.120, 0.085, 0.030, 0.120, 0.128, 0.034, 0.0185, 0.0165), y - 0.128, 0.006), 0.008);      // the tongue
      d = cut(d, 0.018 - y, 0.004);
      s = Math.sqrt(x > cx ? (x - cx) * (x - cx) : (x - cx) * (x - cx) * 1.15);
      s = z < -0.034 ? Math.sqrt(s * s + (z + 0.034) * (z + 0.034)) - 0.0350 : z > 0.140 ? Math.sqrt(s * s + (z - 0.140) * (z - 0.140) * 0.36) - 0.0455 : s - 0.0350 - 0.0105 * step(0.02, 0.13, z) + 0.004 * step(0.05, 0.0, Math.abs(z - 0.045));
      return Math.min(d, cut(cut(s, y - 0.027 - 0.05 * Math.max(0, z - 0.17), 0.003), 0.012 - y, 0.003));      // the sole plate stands out all round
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
      d = join(d, cone(x, y, z, 0, 1.55, -0.016, 0, 1.78, 0.010, 0.080, 0.069), 0.03);
      return join(d, cone(x, y, z, 0.030, 1.700, -0.040, 0.120, 1.600, -0.030, 0.045, 0.040), 0.04);      // the slope from neck to shoulder
    },
    helmet: function (x, y, z, extra) {                    // a hollow shell: brow, temple, and a flap that comes forward along the jaw; extra: how much thicker, for the coarsest one
      x = Math.abs(x);
      var d = join(ell(x, y, z, 0, 1.868, 0.024, 0.136, 0.141, 0.166), ell(x, y, z, 0, 1.798, 0.022, 0.129, 0.110, 0.140), 0.05), hole, o;
      d = join(d, cut(ell(x, y, z, 0, 1.900, 0.030, 0.128, 0.075, 0.170), flat2(x, y + 0.35 * x * x, 0, 1.922, 0.050, 0.010, 0.010), 0.010), 0.004);      // the bumper over the brow
      o = join(flat2(z, y + 0.40 * x * x, 0.250, 1.848, 0.128, 0.030, 0.028), flat2(z, y, 0.280, 1.745, 0.128, 0.080, 0.026), 0.030);
      d = cut(d, -o, 0.006);
      d = cut(d, 1.742 - 0.05 * z + 0.030 * step(-0.02, -0.12, z) + 0.6 * Math.max(0, 0.04 - z) * Math.max(0, 0.04 - z) - y, 0.008);
      hole = join(ell(x, y, z, 0, 1.852, 0.034, 0.112, 0.122, 0.134), ell(x, y, z, 0, 1.790, 0.040, 0.112, 0.100, 0.125), 0.03);
      return cut(d, -join(hole, cone(x, y, z, 0, 1.55, -0.01, 0, 1.84, 0.02, 0.102, 0.102), 0.02) - (extra || 0), 0.008);
    },
    hair: function (x, y, z) {                             // worn only by those with no helmet on: short hair, or a cap
      var d = ell(x, y, z, 0, 1.862, 0.014, 0.106, 0.118, 0.122);
      return cut(cut(d, 1.800 + 0.55 * Math.max(0, z + 0.02) - y, 0.012), 0.5 * (z - 0.10) - (y - 1.905), 0.02);
    }
  };
  // Which bones move a point, and how much. s: 0 his left, 1 his right.
  function bone(s, k) { return 3 + s * 6 + k; }
  function more(s, k) { return 17 + s * 7 + k; }           // pad, elbow, knee, toes, fingers, fingertips, thumb
  function three(a, b, c, k) { return [[a, (1 - k) * (1 - k)], [b, 2 * k * (1 - k)], [c, k * k]]; }      // round a joint: one bone, the joint's own, the next
  var HOLD = {
    jersey: function (x, y, z) {
      var s = x > 0 ? 1 : 0, a = Math.abs(x), t = along(a, y), q = across(a, y), far = step(0.075, 0.170, t) * step(-0.135, -0.065, q) * step(0.13, 0.22, a), mid = (1 - far) * step(0.005, 0.090, t) * step(-0.130, -0.072, q) * step(0.10, 0.20, a), pad = (1 - far - mid) * step(0.05, 0.19, a) * step(1.42, 1.55, y), r = 1 - far - mid - pad, c = step(1.17, 1.38, y), p = 1 - step(1.04, 1.17, y);
      return [[1, r * c], [WAIST, r * (1 - c) * (1 - p)], [0, r * (1 - c) * p], [more(s, 0), pad], [CUFF + s * 2, mid], [CUFF + s * 2 + 1, far]];
    },
    pants: function (x, y) {
      var r = step(-0.030, 0.030, x), th = step(1.075, 0.920, y), k = clamp((0.665 - y) / 0.22, 0, 1), s = x > 0 ? 1 : 0;
      return k > 0 ? three(bone(s, 3), more(s, 2), bone(s, 4), k) : [[0, 1 - th], [bone(1, 3), th * r], [bone(0, 3), th * (1 - r)]];
    },
    arm: function (x, y, z, s) { return three(bone(s, 0), more(s, 1), bone(s, 1), clamp((along(Math.abs(x), y) - UPPER + 0.075) / 0.15, 0, 1)); },
    glove: function (x, y, z, s) {
      var a = along(Math.abs(x), y) - UPPER - FORE, q = across(Math.abs(x), y), k = step(-0.035, 0.018, a), th = step(0.004, -0.004, thumb(a, q, z) - Math.min(fingers(a, q, z), slab(a, q, z, 0.054, 0, -0.001, 0.032, 0.0045, 0.0275, 0.0125))) * step(0.012, 0.040, a), f = (1 - th) * step(0.082, 0.108, a), g = step(0.127, 0.148, a);
      return [[bone(s, 1), 1 - k], [bone(s, 2), k * (1 - th - f)], [more(s, 6), k * th], [more(s, 4), k * f * (1 - g)], [more(s, 5), k * f * g]];
    },
    leg: function (x, y, z, s) { var k = clamp((0.665 - y) / 0.22, 0, 1), f = step(0.130, 0.075, y); return k < 1 ? three(bone(s, 3), more(s, 2), bone(s, 4), k) : [[bone(s, 4), 1 - f], [bone(s, 5), f]]; },
    shoe: function (x, y, z, s) { var f = step(0.135, 0.085, y), t = step(0.095, 0.142, z); return [[bone(s, 4), 1 - f], [bone(s, 5), f * (1 - t)], [more(s, 3), f * t]]; },
    face: function (x, y) { var k = step(1.60, 1.75, y); return [[1, 1 - k], [2, k]]; },
    helmet: function () { return [[2, 1]]; }, hair: function () { return [[2, 1]]; }
  };
  // name, where it can be, how fine (near, across the field, far away and in his shadow), and whether it is made once and mirrored
  var LIST = [
    ["jersey", [-0.42, 1.00, -0.18], [0.42, 1.70, 0.18], [0.0132, 0.0270, 0.050]], ["pants", [-0.23, 0.40, -0.17], [0.23, 1.14, 0.16], [0.0132, 0.0255, 0.048]],
    ["arm", [0.17, 1.00, -0.08], [0.69, 1.60, 0.08], [0.0110, 0.0230, 0.040], 1], ["glove", [0.57, 0.80, -0.06], [0.82, 1.10, 0.09], [0.0058, 0.0135, 0.030], 1],
    ["leg", [0.03, 0.04, -0.09], [0.20, 0.72, 0.08], [0.0112, 0.0230, 0.042], 1], ["shoe", [0.06, 0.00, -0.10], [0.19, 0.16, 0.24], [0.0072, 0.0165, 0.032], 1],
    ["face", [-0.18, 1.54, -0.11], [0.18, 1.98, 0.19], [0.0105, 0.0190, 0.045]], ["helmet", [-0.15, 1.68, -0.16], [0.15, 2.02, 0.21], [0.0095, 0.0175, 0.028]], ["hair", [-0.12, 1.76, -0.13], [0.12, 2.00, 0.15], [0.0150, 0.0220, 0.040]]
  ];

  // Every piece at once, for how much sky a point can see; only the pieces within `far` of it matter.
  var SEEN = LIST.filter(function (q) { return q[0] !== "hair"; }).map(function (q) { return { f: PART[q[0]], a: q[1], b: q[2], m: q[4] }; });
  function all(x, y, z, far) {
    var d = 1, i, q, ax = Math.abs(x), u; for (i = 0; i < SEEN.length; i++) { q = SEEN[i]; u = q.m ? ax : x; if (u < q.a[0] - far || u > q.b[0] + far || y < q.a[1] - far || y > q.b[1] + far || z < q.a[2] - far || z > q.b[2] + far) continue; u = q.f(u, y, z); if (u < d) d = u; }
    return d;
  }

  // One piece as faces: a point in every cell the surface passes through, pulled onto it, and a square across every edge it cuts.
  // Whole blocks of cells that are clearly inside or outside are passed over, which is most of them.
  function skin(out, name, lo, hi, h, twice) {
    var f = name === "helmet" && h > 0.02 ? function (x, y, z) { return PART.helmet(x, y, z, 0.015); } : PART[name], nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, v = new Float32Array(nx * ny * nz), at = new Int32Array(nx * ny * nz).fill(-1), i, j, k, o = 0, first, sy = nx, sz = nx * ny, pts = [], quads = [], B = 4, R = B * h * 1.5, close = [];
    for (var k0 = 0; k0 < nz; k0 += B) for (var j0 = 0; j0 < ny; j0 += B) for (var i0 = 0; i0 < nx; i0 += B) {
      var i1 = Math.min(nx, i0 + B), j1 = Math.min(ny, j0 + B), k1 = Math.min(nz, k0 + B), c0 = f(lo[0] + (i0 + 1.5) * h, lo[1] + (j0 + 1.5) * h, lo[2] + (k0 + 1.5) * h), far = c0 > R || c0 < -R; if (!far) close.push(i0, j0, k0);
      for (k = k0; k < k1; k++) for (j = j0; j < j1; j++) for (i = i0, o = i0 + j * sy + k * sz; i < i1; i++, o++) v[o] = far ? c0 : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    }
    var C = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = Math.min(h * 0.35, 0.006), gx = 0, gy = 0, gz = 0, cells = [];
    function grad(x, y, z) { var a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), l; gx = a - b - c + d; gy = c + d - a - b; gz = b + d - a - c; l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1); gx *= l; gy *= l; gz *= l; }
    for (var c1 = 0; c1 < close.length; c1 += 3) for (k = close[c1 + 2]; k < Math.min(nz - 1, close[c1 + 2] + B); k++) for (j = close[c1 + 1]; j < Math.min(ny - 1, close[c1 + 1] + B); j++) for (i = close[c1]; i < Math.min(nx - 1, close[c1] + B); i++) {
      o = i + j * sy + k * sz; var m = 0, q, n = 0, px = 0, py = 0, pz = 0, d; for (q = 0; q < 8; q++) if (v[o + C[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
      for (q = 0; q < 12; q++) { var a = E[q][0], b = E[q][1]; if ((m >> a & 1) === (m >> b & 1)) continue; var va = v[o + C[a]], t = va / (va - v[o + C[b]]); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      px = lo[0] + (i + px / n) * h; py = lo[1] + (j + py / n) * h; pz = lo[2] + (k + pz / n) * h; grad(px, py, pz);
      for (q = 0; q < 2; q++) { d = clamp(f(px, py, pz), -h * 0.5, h * 0.5); px -= gx * d; py -= gy * d; pz -= gz * d; }
      grad(px, py, pz); at[o] = pts.length; pts.push([px, py, pz, [gx, gy, gz]]); if (i && j && k) cells.push(o);
    }
    for (c1 = 0; c1 < cells.length; c1++) {
      o = cells[c1]; var s0 = v[o] < 0;
      if (s0 !== v[o + 1] < 0) quads.push(at[o], at[o - sy], at[o - sy - sz], at[o - sz]);
      if (s0 !== v[o + sy] < 0) quads.push(at[o], at[o - 1], at[o - 1 - sz], at[o - sz]);
      if (s0 !== v[o + sz] < 0) quads.push(at[o], at[o - 1], at[o - 1 - sy], at[o - sy]);
    }
    for (var side = twice ? 0 : 1; side < 2; side++) {
      first = out.v.length / 16;
      pts.forEach(function (p) {
        var x = side ? p[0] : -p[0], nn = p[3], see = 0, r;
        if (p[4] === undefined) { for (r = 0; r < 4; r++) { var far = [0.02, 0.05, 0.11, 0.22][r]; see += clamp((far - all(p[0] + nn[0] * far, p[1] + nn[1] * far, p[2] + nn[2] * far, far)) / far, 0, 1) * [0.30, 0.30, 0.24, 0.16][r]; } p[4] = clamp(1 - 0.92 * see, 0.06, 1); }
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
  function tube(out, path, r, sides, mat, see, wide, hold) {      // wide: how many times wider than thick, for a strap
    var base = out.v.length / 16, i, j; wide = wide || 1; hold = hold || [[2, 1]];
    path.forEach(function (p, k) {
      var d = unit(sub(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)])), a = unit(Math.abs(d[1]) > 0.8 ? [0, -d[2], d[1]] : [d[2], 0, -d[0]]), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
      for (j = 0; j < sides; j++) { var t = j / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); vertex(out, [p[0] + a[0] * c * r + b[0] * s * r * wide, p[1] + a[1] * c * r + b[1] * s * r * wide, p[2] + a[2] * c * r + b[2] * s * r * wide], unit([a[0] * c * wide + b[0] * s, a[1] * c * wide + b[1] * s, a[2] * c * wide + b[2] * s]), see, mat, hold); }
    });
    for (i = 0; i < path.length - 1; i++) for (j = 0; j < sides; j++) { var p0 = base + i * sides + j, p1 = base + i * sides + (j + 1) % sides; out.i.push(p0, p0 + sides, p1, p1, p0 + sides, p1 + sides); }
  }
  function sheet(out, nu, nv, at, mat, hold, see) {        // a thin curved piece: a visor, a towel
    var base = out.v.length / 16, i, j; for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) { var u = i / nu, w = j / nv, p = at(u, w), a = sub(at(u + 0.01, w), at(u - 0.01, w)), b = sub(at(u, w + 0.01), at(u, w - 0.01)); vertex(out, p, unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]), see, mat, hold(u, w)); }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var k = base + j * (nu + 1) + i; out.i.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
  }
  function cage(out, n, sides, fine) {                     // the bars, half an inch thick, that stand out from the face and run back to the shell; the cup under the chin and its straps
    function bar(y, dip, rx, rz, a, back) { var p = [], i; for (i = 0; i <= n; i++) { var u = (i / n * 2 - 1) * a, s = Math.sin(u), c = Math.cos(u), e = Math.abs(i / n * 2 - 1); p.push([s * rx, y + dip * (1 - c) + (back || 0) * e * e * e * e, 0.030 + c * rz]); } return p; }
    var r = 0.0074; [bar(1.822, 0.020, 0.136, 0.192, 1.42, 0.010), bar(1.786, 0.012, 0.137, 0.197, 1.30), bar(1.742, 0.030, 0.133, 0.186, 1.26, 0.006)].forEach(function (p) { tube(out, p, r, sides, MAT.cage, 0.95); });
    [-1, 1].forEach(function (s) {
      tube(out, [[s * 0.030, 1.824, 0.219], [s * 0.031, 1.786, 0.224], [s * 0.029, 1.744, 0.213]], r * 0.94, sides, MAT.cage, 0.95);
      tube(out, [[s * 0.1365, 1.826, 0.052], [s * 0.1330, 1.850, 0.084], [s * 0.1190, 1.878, 0.120], [s * 0.0920, 1.898, 0.153], [s * 0.0560, 1.907, 0.180], [0, 1.910, 0.1935]], r, sides, MAT.cage, 0.95);      // over the brow, close to the shell
      tube(out, [[s * 0.076, 1.826, 0.194], [s * 0.078, 1.866, 0.186], [s * 0.072, 1.903, 0.170]], r * 0.94, sides, MAT.cage, 0.95);
      tube(out, [[s * 0.088, 1.826, 0.180], [s * 0.090, 1.788, 0.180], [s * 0.084, 1.748, 0.172]], r * 0.94, sides, MAT.cage, 0.95);
      tube(out, [[s * 0.026, 1.726, 0.146], [s * 0.070, 1.748, 0.128], [s * 0.118, 1.790, 0.092], [s * 0.137, 1.822, 0.052]], 0.0026, sides > 4 ? 6 : 4, MAT.strap, 0.7, 3.4);
      tube(out, [[s * 0.026, 1.720, 0.140], [s * 0.076, 1.732, 0.112], [s * 0.121, 1.756, 0.066], [s * 0.132, 1.770, 0.030]], 0.0026, sides > 4 ? 6 : 4, MAT.strap, 0.7, 3.4);
      if (fine) { tube(out, [[s * 0.034, 1.897, 0.193], [s * 0.034, 1.912, 0.198], [s * 0.034, 1.930, 0.190], [s * 0.034, 1.940, 0.180]], 0.0042, 6, MAT.cage, 0.9, 2.3); [[1.826, 0.040], [1.776, 0.022]].forEach(function (c) { tube(out, [[s * 0.1420, c[0], c[1] + 0.020], [s * 0.1425, c[0], c[1] + 0.004], [s * 0.1400, c[0], c[1] - 0.012]], 0.0040, 6, MAT.cage, 0.9, 2.2); }); }      // the clips
    });
    sheet(out, fine ? 12 : 6, fine ? 7 : 3, function (u, w) { var a = (u - 0.5) * 3.1, b = (0.5 - w) * 2.9, c = Math.cos(b); return [Math.sin(a) * c * 0.037, 1.731 + Math.sin(b) * 0.024, 0.108 + Math.cos(a) * c * 0.043]; }, MAT.strap, function () { return [[2, 1]]; }, 0.75);
  }
  // How fine: 0 for one near enough to see the stitching, 1 for one across the field, 2 for his shadow and for one far away.
  function build(level) {
    var out = { v: [], i: [] }, fine = !level;
    LIST.forEach(function (q) { var h = q[3][level]; skin(out, q[0], q[1].map(function (a) { return a - h * 1.5; }), q[2].map(function (a) { return a + h * 1.5; }), h, q[4]); });
    cage(out, [18, 10, 6][level], [8, 5, 3][level], fine);
    sheet(out, level > 1 ? 4 : 14, level > 1 ? 1 : 5, function (u, w) { var a = (u * 2 - 1) * 0.98; return [Math.sin(a) * 0.127, 1.830 + 0.082 * w - 0.20 * Math.pow(Math.sin(a) * 0.127, 2) * w, 0.030 + Math.cos(a) * (0.180 - 0.016 * w)]; }, MAT.visor, function () { return [[2, 1]]; }, 1);
    sheet(out, level > 1 ? 1 : 4, level > 1 ? 1 : 9, function (u, w) { return [J.towel[0] + (u - 0.5) * (0.070 + 0.012 * w), J.towel[1] + 0.012 - 0.300 * w, J.towel[2] + 0.010 + 0.004 * Math.sin(u * 9 + w * 3) * w]; }, MAT.towel, function (u, w) { var k = step(0, 0.30, w); return [[0, 1 - k], [TOWEL, k]]; }, 0.8);
    if (fine) [-1, 1].forEach(function (s) { [[0.098, -0.052], [0.142, -0.052], [0.090, 0.000], [0.150, 0.000], [0.088, 0.110], [0.165, 0.110], [0.096, 0.158], [0.160, 0.158], [0.128, 0.196]].forEach(function (c) { tube(out, [[s * c[0], 0.016, c[1]], [s * c[0], -0.001, c[1]], [s * c[0], -0.0015, c[1]]], 0.0058, 6, MAT.stud, 0.5, 1, [[c[1] > 0.1 ? more(s > 0 ? 1 : 0, 3) : bone(s > 0 ? 1 : 0, 5), 1]]); }); });
    // every face the same way round, seen from outside, so that those at the back of him need not be drawn; thin pieces have both sides
    var v = out.v, ix = [], q, r, k; for (q = 0; q < out.i.length; q += 3) {
      var A = out.i[q] * 16, B = out.i[q + 1] * 16, C = out.i[q + 2] * 16, x1 = v[B] - v[A], y1 = v[B + 1] - v[A + 1], z1 = v[B + 2] - v[A + 2], x2 = v[C] - v[A], y2 = v[C + 1] - v[A + 1], z2 = v[C + 2] - v[A + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
      if (nx * nx + ny * ny + nz * nz < 1e-18) continue; r = nx * (v[A + 3] + v[B + 3] + v[C + 3]) + ny * (v[A + 4] + v[B + 4] + v[C + 4]) + nz * (v[A + 5] + v[B + 5] + v[C + 5]) > 0; k = v[A + 7];
      ix.push(A / 16, (r ? B : C) / 16, (r ? C : B) / 16); if (k === MAT.visor || k === MAT.towel || (k === MAT.strap && fine)) ix.push(A / 16, (r ? C : B) / 16, (r ? B : C) / 16);
    }
    return { v: new Float32Array(v), i: new Uint16Array(ix), n: ix.length, verts: v.length / 16 };
  }
  var API = { build: build, J: J, AD: AD, UPPER: UPPER, FORE: FORE, BONES: BONES, WAIST: WAIST, TOWEL: TOWEL, CUFF: CUFF, THIGH: L(sub(J.thigh, J.knee)), SHIN: L(sub(J.knee, J.ankle)) };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else if (typeof window !== "undefined") { if (typeof document !== "undefined" && document.currentScript) API.from = document.currentScript.src; window.RCAthlete = API; }
  else self.onmessage = function (e) { var m = API.build(e.data); self.postMessage({ k: e.data, v: m.v, i: m.i, n: m.n }, [m.v.buffer, m.i.buffer]); };      // the same file on a thread of its own (see squad in flight-view.js)
})();
