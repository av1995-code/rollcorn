// Hang Time's flight: the ball, the field ahead of it, and everything on it. No drawing here (flight-view.js does that) and
// no scoring (hang-time.js does that, from the events this sends), so a test can fly it with no screen.
//
// Lengths are yards. x is across the field (right is +), y is up, z is downfield. The ball flies along z on its own; the
// player leans it left, right, up and down. It has weight: gravity always pulls it down, holding it up spends "hang", and
// hang comes back from hits, corn, pins and a kick timed to the bounce. A ball that comes to rest on the grass is down.
(function () {
  "use strict";
  var LIM = { x: 13, lo: 0.42, hi: 12.5 };             // how far the ball can be steered
  var AIR = { g: 17, lift: 54, soft: 2.1, drag: 4.6, dive: 30, cost: 1.0, corn: 0.05, big: 0.15, hit: 0.42, boot: 0.34, perfect: 0.55 };
  var BOOT = { early: 0.21, sharp: 0.085, least: 0.11, up: 16, wait: 0.3 };         // a kick as it lands: how soon before, how close is perfect
  var CORNER = { from: 15, to: 25.6, deep: 10, open: 62 };                          // the coffin corner: across, how deep, and how far out the field opens to it
  var BALL = 0.42;                                     // its radius, for hits
  var FIELD = 120, GAP = 22, TUNNEL = 96;              // a field with its end zones, the room between two, and a tunnel in that room
  var DASH = { secs: 0.36, wait: 0.62, grace: 0.1, speed: 30, reach: 30, wide: 4.2 };
  var MAN = 2.6;                                       // helmet height
  var TOWER = 1.15, G = 26;
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function Flight(send, random) {
    this.send = send || function () {};
    this.rnd = random || Math.random;
    this.reset();
  }
  var F = Flight.prototype;
  F.reset = function () {
    this.x = 0; this.y = 1.1; this.z = 0; this.vx = 0; this.vy = 0; this.speed = 0; this.t = 0;
    this.tx = 0; this.ty = 1.1; this.roll = 0; this.rush = 0;
    this.dash = 0; this.wait = 0; this.dashAt = -9; this.aim = null; this.pop = 0;
    this.obs = []; this.corn = []; this.orbs = []; this.air = []; this.bodies = [];
    this.pairs = []; this.count = 0; this.fields = [{ z: -40, gap: GAP, laid: true, plain: true }]; this.addField(); this.addField();
    this.next = 62; this.n = 0; this.last = ""; this.rookie = 0; this.lift = 0; this.highT = 0; this.puntAt = 40;
    this.tape = []; this.tapeT = 0; this.wave = null; this.free = false; this.square = 0.45; this.agile = 1; this.long = 1; this.flying = false; this.pinned = -1; this.tunnelDue = false; this.inTunnel = false; this.low = 0;
    this.hang = 1; this.sail = false; this.wasTy = 99; this.soft = false; this.bootAt = -9; this.touches = 0; this.rolling = 0; this.landed = -9; this.wideX = LIM.x; this.lines = {}; this.line = 0;
  };
  F.addField = function () {
    var a = this.fields[this.fields.length - 1], z = a.z + FIELD + a.gap, tun = this.tunnelDue;
    this.tunnelDue = false;
    this.count = (this.count || 0) + 1; var plain = !tun && this.count % 2 === 0;    // every other field ends in a showdown; the rest are open play from end to end
    this.fields.push({ z: z, gap: tun ? TUNNEL : GAP, tunnel: tun, plain: plain, laid: plain });
    for (var i = 0; i < 6; i++) { var sd = i % 2 ? 1 : -1, gx = sd * (16.5 + this.rnd() * 6), gz = z + 12 + (i >> 1) * 13 + this.rnd() * 6; this.pairs.push({ x: gx, z: gz, end: z + 52 + (i >> 1) * 5, ph: this.rnd() * 6, look: this.rnd(), v: 0, team: "home" }, { x: gx + sd * 1.7, z: gz - 1.2, end: z + 52 + (i >> 1) * 5, ph: this.rnd() * 6, look: this.rnd(), v: 0, team: "away" }); }
  };
  function endZ(f) { return f.z + FIELD + 5; }          // the middle of the room between two fields; with a tunnel there, just in front of its mouth
  function goalZ(f) { return f.z + 110; }
  F.launch = function (power, rookie) {                // power: 0 to 1, how well it was struck
    this.flying = true; this.rookie = rookie || 0; this.lift = 0.40 + 0.2 * power; this.liftV = 11 + 6 * power; this.hang = 0.55 + 0.45 * power;
    this.tx = 0; this.ty = 4 + 3 * power; this.speed = this.cruise();
  };
  F.cruise = function () { return 34 - 6 * this.rookie + Math.min(24, this.t * 0.55) + clamp((this.t - 44) * 0.42, 0, 26); };
  F.level = function () { return clamp((this.t - 4) / 48, 0, 1) * (1 - 0.6 * this.rookie); };

  // ---------- the player
  F.steer = function (dx, dy) { var w = this.wideX; this.soft = true; this.tx = clamp(this.tx + dx * w / LIM.x, -w, w); this.ty = clamp(Math.min(this.ty + dy, Math.max(this.ty, this.y + 3.5)), LIM.lo, LIM.hi); };
  F.point = function (x, y) { this.soft = false; this.px = clamp(x / LIM.x, -1, 1); this.tx = this.px * this.wideX; this.ty = clamp(y, LIM.lo, LIM.hi); };
  // Seconds until it lands if nothing holds it up.
  F.toGrass = function () { var h = Math.max(0, this.y - LIM.lo), v = this.vy; return (v + Math.sqrt(v * v + 2 * AIR.g * h)) / AIR.g; };
  F.bootRoom = function () { return Math.max(BOOT.least, BOOT.early * Math.pow(0.86, this.touches)); };       // each kick in a row gives less time
  // The hit: a burst of speed that goes through whoever is in front. It bends to a player near its line, and one that
  // lands is ready to go again at once, so a row of them can be run down one after another.
  F.hit = function (far) {
    if (!this.flying) return false;
    var man = this.find(far), tg = this.toGrass(), low = this.rolling > 0 || (this.vy <= 0 && tg < 0.42) || this.t - this.landed < 0.1;
    if (low && !(man && this.wait <= 0 && (man.z - this.z < 17 || far))) {            // no one to hit and the grass is coming: this is a kick
      if (this.t - this.bootAt < BOOT.wait) return false;
      this.bootAt = this.t; if (this.rolling > 0 || this.t - this.landed < 0.1) this.boot(this.rolling > 0 ? 0.7 : 0.9); return "boot";
    }
    if (this.wait > 0) return false;
    this.dash = DASH.secs; this.wait = DASH.secs + DASH.wait; this.dashAt = this.t; this.aim = man; if (!man) this.hang = Math.max(0, this.hang - 0.1);
    if (this.aim) this.dash = Math.max(this.dash, (this.aim.z - this.z) / (this.speed + DASH.speed) + 0.12);
    this.send("dash", this.aim);
    return true;
  };
  F.find = function (far) {
    var best = null, top = 1e9, i, o, dz, off;
    for (i = 0; i < this.obs.length; i++) {
      o = this.obs[i]; dz = o.z - this.z;
      if (o.kind !== "man" || o.down || dz < 1.5 || dz > (far ? 62 : DASH.reach * this.long)) continue;
      off = Math.abs(o.x - this.x) + 0.5 * Math.max(0, this.y - MAN - 2);
      if (off > (far ? 30 : DASH.wide * this.long)) continue;
      if (dz + off * 2.5 < top && !this.blocked(o)) { top = dz + off * 2.5; best = o; }
    }
    return best;
  };
  F.blocked = function (m) {                           // something solid stands between the ball and him
    for (var i = 0; i < this.obs.length; i++) {
      var o = this.obs[i]; if (o.kind !== "tower" || o.down || o.z < this.z || o.z > m.z) continue;
      var k = (o.z - this.z) / (m.z - this.z);
      if (Math.abs(this.x + (m.x - this.x) * Math.min(1, k * 1.6) - o.x) < TOWER + 0.7) return true;
    }
    return false;
  };
  F.boot = function (k) {                              // off the grass and up again. k: how clean
    var up = BOOT.up * k * Math.pow(0.95, this.touches), sharp = k >= 1.1;
    this.vy = up; this.y = Math.max(this.y, LIM.lo + 0.05); this.hang = Math.min(1, this.hang + (sharp ? AIR.perfect : AIR.boot) * Math.pow(0.88, this.touches)); this.rush += sharp ? 7 : 3;
    this.touches += 1; this.rolling = 0; this.landed = -9; this.wait = 0; this.send("boot", { sharp: sharp, n: this.touches });
  };
  F.land = function () {
    var ago = this.t - this.bootAt, hard = -this.vy;
    if (ago < this.bootRoom()) { this.boot(ago < BOOT.sharp ? 1.12 : 1); return; }
    this.landed = this.t; this.vy = hard * 0.52; this.vx += (this.rnd() - 0.5) * 9; this.rush = Math.max(-9, this.rush - 5);       // an odd-shaped ball takes an odd bounce
    this.send("bounce", hard); if (this.vy < 3.4) { this.vy = 0; this.rolling = Math.max(this.rolling, 0.001); }
  };
  F.dashing = function () { return this.dash > 0 || (this.t - this.dashAt < DASH.secs + DASH.grace && this.wait > 0); };

  // ---------- what is ahead. Each play is laid out with a line of corn that shows a way through it.
  F.man = function (x, z, how, team) { var o = { kind: "man", x: clamp(x, -LIM.x, LIM.x), z: z, jy: 0, jv: 0, st: 0, how: how || "stand", ph: this.rnd() * 6, dir: this.rnd() < 0.5 ? -1 : 1, look: this.rnd(), team: team || "away" }; this.obs.push(o); return o; };
  F.tower = function (x, z, h) { this.obs.push({ kind: "tower", x: x, z: z, h: h }); };
  F.ear = function (x, y, z, big, wide) { var w = wide ? CORNER.to : LIM.x, L = this.lines[this.line]; if (L) L.need += 1; this.corn.push({ x: clamp(x, -w, w), y: clamp(y, 0.6, LIM.hi), z: z, big: !!big, ph: z * 0.3, line: this.line }); };
  F.star = function (z) { var o = this.man(0, z, "star"); o.star = true; return o; };
  F.trail = function (z0, z1, fx, fy, step) { for (var z = z0; z <= z1; z += step || 5) { var k = (z - z0) / (z1 - z0 || 1); this.ear(fx(k, z), fy(k, z), z); } };
  var PLAYS = {
    slalom: function (f, z, L) {
      var gap = 25 - 5 * L, side = f.rnd() < 0.5 ? -1 : 1, n = 3 + Math.round(L * 2), i, off = 3.4;
      for (i = 0; i < n; i++) { f.tower(side * (i % 2 ? -1 : 1) * off, z + i * gap, 9 + f.rnd() * 5); if (L > 0.3) f.tower(side * (i % 2 ? -1 : 1) * (off + 5.5), z + i * gap + 2, 8 + f.rnd() * 5); }
      f.trail(z - 8, z + (n - 1) * gap + 6, function (k, q) { return -side * Math.cos((q - z) / gap * Math.PI) * 3.6; }, function (k) { return 4 + Math.sin(k * 7) * 1.2; }, 6);
      return (n - 1) * gap;
    },
    wall: function (f, z, L) {                         // a line of men with one gap in it
      var n = 7, hole = Math.floor(f.rnd() * n), i;
      for (i = 0; i < n; i++) if (i !== hole) f.man((i - 3) * 3.3, z + Math.abs(i - 3) * 0.5, f.rnd() < 0.25 + L * 0.6 ? "jump" : "stand");
      f.trail(z - 16, z + 8, function (k) { return (hole - 3) * 3.3 * clamp(k * 1.6, 0, 1); }, function (k) { return 3.6 - 2.2 * clamp(k * 1.6, 0, 1); });
      f.ear((hole - 3) * 3.3, 1.4, z + 3, true);
      return 8;
    },
    row: function (f, z, L) {                          // one behind another: made to be run down
      var n = 3 + Math.round(f.rnd() + L * 2), x = (f.rnd() - 0.5) * 10, i, step = 15 + 3 * L;
      for (i = 0; i < n; i++) { f.man(x, z + i * step, i && f.rnd() < L * 0.5 ? "jump" : "stand"); if (i < n - 1) { f.ear(x, 2.2, z + i * step + 5); f.ear(x, 2.4, z + i * step + 9); } x = clamp(x + (f.rnd() - 0.5) * 7, -9, 9); }
      f.ear(x, 2.6, z + (n - 1) * step + 5, true);
      return (n - 1) * step;
    },
    truss: function (f, z, L) {                        // beams of lights across the whole field: under them, or up and over
      var n = 1 + Math.round(L * 2), step = 27 - 3 * L, i, hs = [];
      for (i = 0; i < n; i++) { hs.push(5.2 + f.rnd() * 1.2); f.obs.push({ kind: "truss", x: 0, z: z + i * step, y: hs[i] });}
      f.trail(z - 9, z + (n - 1) * step + 6, function (k) { return Math.sin(k * 5) * 3; }, function (k, q) { var j = clamp(Math.round((q - z) / step), 0, n - 1); return hs[j] - 3; }, 6);
      return (n - 1) * step;
    },
    cams: function (f, z, L) {
      var n = 2 + Math.round(L), i;
      for (i = 0; i < n; i++) f.obs.push({ kind: "cam", x: 0, y: 4.5 + f.rnd() * 3, z: z + i * 21, sp: 0.9 + 0.7 * L + f.rnd() * 0.3, ph: f.rnd() * 6, wide: 9 });
      f.trail(z - 8, z + (n - 1) * 21 + 8, function (k) { return Math.sin(k * 9) * 5; }, function (k) { return 5.5 + Math.cos(k * 6) * 1.5; }, 6);
      return (n - 1) * 21;
    },
    wedge: function (f, z, L) {                        // a flying V: round it, or through the point man
      var n = 2 + Math.round(L), side = f.rnd() < 0.5 ? -1 : 1, i;
      f.man(0, z, "stand"); for (i = 1; i <= n; i++) { f.man(-i * 2.3, z + i * 3.4, f.rnd() < L * 0.6 ? "jump" : "stand"); f.man(i * 2.3, z + i * 3.4, f.rnd() < L * 0.6 ? "jump" : "stand"); }
      f.trail(z - 14, z + n * 3.4 + 8, function (k) { return side * (3 + 7.5 * Math.sin(Math.min(1, k * 1.5) * 1.57)); }, function (k) { return 2.6 + Math.sin(k * 3.14) * 1.6; }, 4.5);
      return n * 3.4 + 4;
    },
    gauntlet: function (f, z, L) {                     // two ranks of men, and the lane between them wanders
      var n = 4 + Math.round(L * 3), step = 12, a = f.rnd() * 6, i, w = 4.1 - 0.7 * L, c = function (q) { return Math.sin(a + (q - z) * 0.055) * 5; };
      for (i = 0; i < n; i++) { var q = z + i * step; f.man(c(q) - w, q, f.rnd() < L * 0.5 ? "jump" : "stand"); f.man(c(q) + w, q, f.rnd() < L * 0.5 ? "jump" : "stand"); }
      f.trail(z - 6, z + (n - 1) * step + 4, function (k, q) { return c(q); }, function (k) { return 2.8 + Math.sin(k * 9) * 1.2; }, 5.5);
      return (n - 1) * step;
    },
    limbo: function (f, z, L) {                        // a low beam with a man just past it: under it and into him
      var n = 2 + Math.round(L), step = 34 - 4 * L, i, x = (f.rnd() - 0.5) * 8;
      for (i = 0; i < n; i++) { f.obs.push({ kind: "truss", x: 0, z: z + i * step, y: 5.4 }); f.man(x, z + i * step + 11, "stand"); f.ear(x, 3, z + i * step - 5); f.ear(x, 2.3, z + i * step); f.ear(x, 2, z + i * step + 5); x = clamp(x + (f.rnd() - 0.5) * 9, -7, 7); }
      return (n - 1) * step + 11;
    },
    flags: function (f, z, L) {                        // officials on both sides throw as the ball comes
      var n = 3 + Math.round(L * 3), i;
      for (i = 0; i < n; i++) f.obs.push({ kind: "ref", x: (i % 2 ? 1 : -1) * (11 + f.rnd() * 2), z: z + i * 11, st: 0 });
      f.trail(z - 6, z + n * 11, function (k) { return Math.sin(k * 8) * 4; }, function (k) { return 3.5 + Math.sin(k * 5) * 1.6; }, 6);
      return n * 11;
    },
    rush: function (f, z, L) {                         // they come across the field, and at the ball
      var n = 4 + Math.round(L * 3), i;
      for (i = 0; i < n; i++) f.man((i % 2 ? 1 : -1) * (3 + f.rnd() * 9), z + i * 9, "run");
      f.trail(z - 6, z + n * 9, function (k) { return Math.cos(k * 5) * 3; }, function () { return 3.4; }, 6);
      return n * 9;
    },
    helix: function (f, z) {                           // no danger at all: two strands of corn, and a big ear at the end
      var a = f.rnd() * 6; for (var i = 0; i < 18; i++) { var q = a + i * 0.6; f.ear(Math.cos(q) * 3.4, 5.2 + Math.sin(q) * 2.6, z + i * 3); if (i % 2) f.ear(-Math.cos(q) * 3.4, 5.2 - Math.sin(q) * 2.6, z + i * 3); }
      f.ear(0, 5.2, z + 57, true); return 56;
    },
    crossing: function (f, z, L) {                     // towers with men between them: round, or through
      var side = f.rnd() < 0.5 ? -1 : 1;
      for (var i = 0; i < 3; i++) { f.tower(-7.5, z + i * 24, 12); f.tower(7.5, z + i * 24, 12); f.tower(side * (i % 2 ? -2.6 : 2.6), z + i * 24, 6 + 6 * L); f.man(side * (i % 2 ? 2.8 : -2.8), z + i * 24 + 1, L > 0.4 ? "jump" : "stand"); }
      f.trail(z - 6, z + 54, function (k, q) { return (Math.round((q - z) / 24) % 2 ? 1 : -1) * side * 2.8; }, function () { return 2.2; }, 6);
      return 48;
    }
  };
  var ORDER = [["row", "wall", "slalom", "wedge"], ["row", "wedge", "slalom", "gauntlet", "limbo", "cams", "helix"], ["row", "wall", "wedge", "slalom", "truss", "cams", "gauntlet", "limbo", "flags", "rush", "crossing", "helix"]];
  F.lay = function () {
    var L = this.level(), pool = ORDER[this.n < 3 ? 0 : this.n < 7 ? 1 : 2], id, len, i, z = this.next;
    // the last stretch of a field belongs to the returner and the two corners
    var f = this.fields.filter(function (q) { return !q.laid && q.gap && goalZ(q) > z; })[0];
    if (!f) { this.addField(); return; }
    var stop = goalZ(f) - CORNER.open - 12, end = f.tunnel ? endZ(f) + 10 + TUNNEL : f.z + FIELD + 4;
    if (z > stop - 14) { this.goal(f); this.next = end + 24; return; }
    do id = pool[Math.floor(this.rnd() * pool.length)]; while (id === this.last);
    if (this.free) id = "helix";
    var need = { slalom: 50 + 25 * L, wall: 12, row: 45 + 30 * L, truss: 54 * L, cams: 42 + 20 * L, wedge: 14, gauntlet: 36 + 36 * L, limbo: 45 + 30 * L, flags: 33 + 33 * L, rush: 36 + 27 * L, helix: 58, crossing: 50 }[id];
    if (z + need > stop) id = z + 14 > stop ? "" : this.last === "wall" ? "wedge" : "wall";
    if (!id) { this.goal(f); this.next = end + 24; return; }
    this.last = id; this.n += 1;
    this.line = id === "helix" ? 0 : this.n; if (this.line) this.lines[this.line] = { need: 0, got: 0, id: this.n };
    len = PLAYS[id](this, z, L); this.line = 0;
    if (this.n % 3 === 2) {                            // two power-ups side by side: one or the other
      var a = "TTTBBBUUUPPPHHS", k1 = a.charAt(Math.floor(this.rnd() * a.length)), k2 = k1, y = 3 + this.rnd() * 4;
      while (k2 === k1) k2 = a.charAt(Math.floor(this.rnd() * a.length));
      this.orbs.push({ x: -3.4, y: y, z: z + len + 15, kind: k1, pair: this.n }, { x: 3.4, y: y, z: z + len + 15, kind: k2, pair: this.n });
      len += 14;
    }
    if (this.n % 11 === 9) this.corn.push({ x: (this.rnd() < 0.5 ? -1 : 1) * 9, y: 9, z: z + len + 8, spin: true, ph: 0 });
    this.next = z + len + 30 - 8 * L + 12 * this.rookie + 0.12 * Math.max(0, this.speed - 50);
  };
  // The end of a field, the way a punt really ends: one returner waits deep, and behind him are the two corners, in gold.
  // Fake him one way and go the other, or run him over; then drop the ball in a corner, as near the line as you dare.
  F.goal = function (f) {
    if (f.laid) return; f.laid = true;
    var g = goalZ(f), i, k, side = this.rnd() < 0.5 ? -1 : 1, pz = endZ(f);
    if (f.z > 40 || this.t > 3) this.star(g - 58);
    for (i = 0; i < 9; i++) { k = i / 8; this.ear(side * 20.5 * k * k * (3 - 2 * k), 4.6 - 3.9 * k * k, g - 44 + i * 4.9, i === 8, true); }
    for (i = 1; i < 4; i++) this.ear(side * (20 - i * 4.5), 1 + i * 1.9, g + 2 + i * 5, false, true);
    if (f.tunnel) for (i = 0; i < 14; i++) { var q = i * 0.7; this.ear(Math.cos(q) * 3, 5 + Math.sin(q) * 2.6, pz + 14 + i * 5); }
  };
  F.tunnelNext = function () {                         // the quarter is over: the next room between fields that is not laid yet is a tunnel
    for (var i = 0; i < this.fields.length; i++) if ((!this.fields[i].laid || this.fields[i].plain) && this.fields[i].z > this.z + 240) { this.fields.length = i; break; }
    this.tunnelDue = true; this.addField(); this.addField();
  };

  // ---------- one step. dt is the field's time; raw is the player's, which slow motion does not touch
  F.step = function (dt, raw, opt) {
    var i, o, self = this; opt = opt || {}; raw = raw || dt;
    if (!this.flying) return;
    this.t += dt;
    var burning = opt.burn > 0, pz = this.z, px = this.x;
    this.rush *= Math.exp(-0.7 * dt);
    this.speed = this.cruise() + this.rush + (burning ? 34 : 0);
    if (this.dash > 0) { this.dash -= dt; this.speed += DASH.speed; }
    if (this.wait > 0) this.wait -= raw;
    if (this.aim && (this.aim.down || this.aim.z < this.z || this.dash <= 0)) this.aim = null;
    var lx = LIM.x, ly = LIM.hi, held = burning || opt.free, mid = (raw + dt) / 2;
    for (i = 0; i < this.fields.length; i++) {         // the field opens out to the corners at its end; the way narrows into a tunnel
      var fo = this.fields[i], ga = goalZ(fo) - this.z; if (!fo.plain && ga < CORNER.open && ga > -34) lx = lerp(LIM.x, CORNER.to, ga > 0 ? clamp((CORNER.open - ga) / 24, 0, 1) : clamp(1 + ga / 34, 0, 1));
      if (fo.tunnel) { var ta = fo.z + FIELD + 11 - this.z, tk = ta > 0 ? clamp(1 - ta / 24, 0, 1) : ta > -(TUNNEL - 12) ? 1 : 0; lx = lerp(lx, 11.8, tk); ly = lerp(ly, 9, tk); }
    }
    this.wideX = lx; if (!this.soft && this.px !== undefined && !this.aim) this.tx = this.px * lx;
    if (held) this.hang = 1;
    if (this.lift > 0) {                               // off the foot
      this.lift -= dt; this.vy = this.liftV; this.y += this.vy * dt; this.ty = Math.max(this.ty, Math.min(this.y, 8));
    } else {
      var k = 125 * this.agile, c = 20 * Math.sqrt(this.agile);
      if (this.aim) {                                  // into the man
        this.vx += ((this.aim.x - this.x) * 320 - this.vx * 30) * raw; this.vy += ((this.aim.jy + 1.8 - this.y) * 320 - this.vy * 30) * raw;
      } else {
        this.vx += ((this.tx - this.x) * k - this.vx * c) * raw;
        // up and down it has weight: it is always climbing or falling. Leaning up drives it until it has the speed to reach that height, which
        // spends hang; then it goes over the top and drops on its own. Leaning down drives it at the grass.
        var up = clamp((this.ty - this.y) / AIR.soft, -1, 1), a = 0, room = this.ty - this.y, raised = this.ty > this.wasTy + 0.02; this.wasTy = this.ty;
        if (!this.sail && this.hang > 0.03 && ((raised && room > 0.5) || (!this.soft && room > 1))) this.sail = true;
        if (this.sail && (this.hang <= 0 || room <= 0 || this.vy > 0 && this.vy * this.vy / (2 * AIR.g) >= room)) { this.sail = false; if (this.soft) this.ty = this.y; }
        if (!held) { if (up > 0) { up = this.sail ? 1 : 0; if (this.sail) this.hang = Math.max(0, this.hang - AIR.cost * mid); a = up * AIR.lift * Math.min(1, 0.35 + this.hang * 2.6); if (this.vy > 0) a = Math.max(0, a - this.vy * AIR.drag); } else a = up * AIR.dive; }
        else if (up > 0 && this.hang > 0) { a = up * AIR.lift * Math.min(1, this.hang * 5); if (this.vy > 0) a = Math.max(0, a - this.vy * AIR.drag); }
        else if (up < 0) a = up * AIR.dive;
        this.vy += (a - AIR.g * (this.dash > 0 ? 0.25 : 1)) * mid; if (held && this.vy < 0 && up > 0) this.vy *= 1 - 3 * mid;
        if (this.vy < -14) this.rush = Math.min(16, this.rush + 9 * dt);
        if (this.soft && !this.sail) this.ty = Math.min(this.ty, this.y);
      }
      this.vx = clamp(this.vx, -52, 52); this.vy = clamp(this.vy, -34, 34);
      this.x += this.vx * raw; this.y += this.vy * (this.aim ? raw : mid);
      if (this.aim) { this.tx = this.x; this.ty = Math.max(2.4, this.y); }
    }
    this.tx = clamp(this.tx, -lx, lx); this.ty = Math.min(this.ty, ly); if (this.y > ly) { this.y = ly; this.vy = Math.min(0, this.vy); }
    this.x = clamp(this.x, -lx, lx);
    this.z += this.speed * dt; this.roll += dt * (16 + this.speed * 0.25);
    this.tapeT += raw; if (this.tapeT >= 1 / 60) { this.tapeT = 0; this.tape.push([this.x, this.y, this.z]); if (this.tape.length > 95) this.tape.shift(); }

    while (this.next < this.z + 230) { var was = this.next, m = this.fields.length; this.lay(); if (this.next === was && this.fields.length === m) break; }
    if (this.fields[this.fields.length - 1].z < this.z + 420) this.addField();
    while (this.fields.length > 2 && this.fields[1].z + FIELD + this.fields[1].gap < this.z - 110) this.fields.shift();

    var tun = false;
    for (i = 0; i < this.fields.length; i++) { var fd = this.fields[i], tz = fd.z + FIELD + 10; if (fd.tunnel && this.z > tz && this.z < tz + TUNNEL - 12) tun = true; }
    if (tun !== this.inTunnel) { this.inTunnel = tun; this.send(tun ? "tunnel" : "out"); }

    // the grass: the gold in the corners pins it; anywhere else it bounces, and in the end it rolls dead
    if (this.y < 0.95 && Math.abs(this.x) > CORNER.from) for (i = 0; i < this.fields.length; i++) {
      var goal = goalZ(this.fields[i]), left = goal - this.z;
      if (!this.fields[i].plain && left > 0 && left <= CORNER.deep && this.pinned !== goal) {
        this.pinned = goal; this.vy = 19; this.y = 0.7; this.vx = -20 * (this.x < 0 ? -1 : 1); this.ty = 6; this.rush += 9; this.wait = 0; this.hang = 1; this.touches = 0; this.rolling = 0; this.send("pin", Math.max(1, Math.ceil(left)));
      }
    }
    if (this.y <= LIM.lo) {
      this.y = LIM.lo;
      if (held) this.vy = Math.max(0, this.vy);
      else if (this.vy < -3) this.land();
      else if (this.vy <= 0) {
        this.vy = 0; this.rolling += dt; this.rush = Math.max(-16, this.rush - 16 * dt); this.low += dt; if (this.low > 0.08) { this.low = 0; this.send("skim"); }
        if (this.rolling > 0.75) { this.send("struck", { o: null, cause: "Downed on the grass" }); }
      }
    } else if (this.y > 0.8) this.rolling = 0;

    if (this.wave) this.waveStep(dt);
    this.bodyStep(dt);
    var struck = null, cause = "";
    for (i = this.obs.length - 1; i >= 0; i--) {
      o = this.obs[i];
      if (o.z < this.z - 105) { this.obs.splice(i, 1); continue; }
      if (o.down) { o.downT = (o.downT || 0) + dt; continue; }
      if (o.kind === "man") this.manStep(o, dt);
      else if (o.kind === "cam") { o.x = Math.sin(this.t * o.sp + o.ph) * o.wide; }
      else if (o.kind === "ref") { this.refStep(o, dt); continue; }
      var room = this.gapTo(o, px, pz);
      if (room !== null) {
        if (room <= 0) {
          if (o.kind === "man" && this.dashing()) { this.tackle(o); continue; }
          if (burning) { this.knock(o, 1); this.send("smash", o); continue; }
          struck = o; cause = { man: "Picked off by the returner", tower: "Hit the camera tower", cam: "Hit the sky cam", truss: "Hit the light rig" }[o.kind];
        } else if (room < 0.95) o.near = Math.min(o.near === undefined ? 9 : o.near, room);
      }
      if (!o.passed && this.z > o.z + 0.9) {
        o.passed = true;
        if (o.star && this.y < 5.2 && Math.abs(this.x - o.x) < 9) { o.beat = this.t; this.hang = Math.min(1, this.hang + 0.3); this.touches = 0; this.send("juke", o); }
        else if (o.near !== undefined && struck !== o) this.send("close", o);
        else this.send("past", o);
      }
    }
    for (i = this.air.length - 1; i >= 0; i--) {
      var a = this.air[i]; a.t += dt; a.vy -= a.g * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      if (a.y < 0.1 || a.z < this.z - 12) { this.air.splice(i, 1); continue; }
      var ax = a.x - this.x, ay = a.y - this.y, az = a.z - this.z, near = ax * ax + ay * ay + az * az;
      if (near < 0.85 * 0.85) { if (burning || this.dashing()) { this.air.splice(i, 1); this.send("swat", a); continue; } struck = a; cause = a.punt ? "Hit by their punt" : "Flag on the play"; }
      else if (near < 4 && !a.near) { a.near = true; this.send("close", a); }
    }
    for (i = this.pairs.length - 1; i >= 0; i--) {
      var g = this.pairs[i]; if (g.z < this.z - 12) { this.pairs.splice(i, 1); continue; }
      g.v = lerp(g.v, g.z - this.z < 62 && g.z < g.end ? this.speed * 0.36 : 0, Math.min(1, dt * 3)); g.z += g.v * dt; g.ph += g.v * dt * 0.95;
    }
    this.pickUp(dt, opt);
    this.lingers(dt);
    if (struck) this.send("struck", { o: struck, cause: cause });
  };
  // How much room there is between the ball and this thing as the ball goes by it, or null if it is not alongside.
  F.gapTo = function (o, px, pz) {
    var dz = o.z - this.z, half = o.kind === "man" ? 0.55 : o.kind === "tower" ? TOWER : o.kind === "cam" ? 0.6 : 0.5, r = BALL, x = this.x, y = this.y, a, b;
    if (o.z + half + r < pz || dz > half + r) return null;
    if (o.kind === "man") {
      a = Math.abs(x - o.x) - 0.58; b = Math.max(o.jy - y, y - (o.jy + MAN)); var body = Math.max(a, b);
      if (o.st) body = Math.min(body, Math.max(Math.abs(x - o.x) - 0.4, y - (o.jy + 3.4), o.jy + 1.8 - y));      // his arms, up
      return body - r;
    }
    if (o.kind === "tower") return Math.max(Math.abs(x - o.x) - TOWER, y - o.h - 1.5) - r;
    if (o.kind === "cam") return Math.max(Math.abs(x - o.x) - 0.9, Math.abs(y - o.y) - 0.55) - r;
    return Math.abs(y - o.y) - 0.5 - r;                // a beam, right across
  };
  F.manStep = function (o, dt) {
    var dz = o.z - this.z, eta = dz / Math.max(20, this.speed), dx = this.x - o.x;
    if (o.star) {                                      // he backs up in front of the ball and mirrors it, always a step late
      if (o.beat !== undefined) { o.fallT = (o.fallT || 0) + dt; return; }
      if (dz < 64 && dz > 0) {
        var want = clamp(dx * 3.2, -1, 1) * (8.5 + 4 * this.level()); o.vx = lerp(o.vx || 0, want, Math.min(1, dt * 3.4)); o.x = clamp(o.x + o.vx * dt, -17, 17);
        if (eta > 0.5) { var bv = this.speed * 0.42; o.z += bv * dt; o.run = (o.run || 0) + dt * 13; o.back = true; } else o.run = 0;
        if (!o.st && dz / this.speed < 0.3 && Math.abs(dx) < 3.4 && this.y > 2.6) { o.st = 1; o.jv = Math.sqrt(2 * G * clamp(this.y - 2.5, 0.3, 2)); o.lean = clamp(dx, -2, 2) / 0.45; this.send("leap", o); }
        else if (dz / this.speed < 0.3 && !o.st) o.st = 2;
      }
      if (o.st === 1) { o.x += (o.lean || 0) * 0.6 * dt; o.jy += o.jv * dt; o.jv -= G * dt; if (o.jy <= 0) { o.jy = 0; o.st = 3; } }
      return;
    }
    if (o.how === "run") { if (dz < 75 && dz > 0) { o.x += clamp(dx, -1, 1) * (3 + 2.4 * this.level()) * dt; o.z -= 3.5 * dt; o.run = (o.run || 0) + dt * 13; } }
    else if (o.how === "jump" && dz > 0) {
      if (!o.st && eta < 0.62 && Math.abs(dx) < 4.5) { o.crouch = Math.min(1, (o.crouch || 0) + dt * 5); }
      if (!o.st && eta < 0.42 && Math.abs(dx) < 4.5) { var ap = clamp(this.y - 2.5, 0.3, 1.5 + 1.6 * this.level()); o.st = 1; o.jv = Math.sqrt(2 * G * ap); o.crouch = 0; o.lean = clamp(dx, -2, 2) / 0.45; this.send("leap", o); }
    } else if (dz > 0 && eta < 0.3 && Math.abs(dx) < 2.2) o.st = 2;       // arms up, feet on the ground
    if (o.st === 1) { o.x += (o.lean || 0) * 0.6 * dt; o.jy += o.jv * dt; o.jv -= G * dt; if (o.jy <= 0) { o.jy = 0; o.st = 3; } }
  };
  F.refStep = function (o, dt) {
    var dz = o.z - this.z; if (o.st || dz > 44 || dz < 6) return;
    o.wind = (o.wind || 0) + dt; if (o.wind < 0.22) return;
    o.st = 1; var secs = dz / this.speed + 0.05, aimX = clamp(this.x * 0.7 + (this.rnd() - 0.5) * 6, -9, 9), aimY = clamp(this.y + (this.rnd() - 0.5) * 3, 1, 9);
    this.air.push({ x: o.x, y: 1.9, z: o.z, vx: (aimX - o.x) / secs, vy: (aimY - 1.9) / secs + 0.5 * 16 * secs, vz: 0, g: 16, t: 0 }); this.send("throw", o);
  };
  F.lingers = function (dt) {                          // up high there is little to hit, so the other team punts at whoever stays there
    this.highT = this.y > 8.6 && !this.inTunnel ? this.highT + dt : Math.max(0, this.highT - dt * 2);
    if (this.highT > 1.8 || (this.t > this.puntAt && !this.inTunnel)) {
      if (this.highT > 1.8) this.highT = 0; else this.puntAt = this.t + 7 + this.rnd() * 4;
      var d = 120, vz = -24, secs = d / (this.speed - vz), y1 = clamp(this.y, 1.5, 11), x1 = this.x;
      this.air.push({ x: x1 + (this.rnd() - 0.5) * 8, y: 1.2, z: this.z + d, vx: 0, vy: (y1 - 1.2) / secs + 0.5 * 9 * secs, vz: vz, g: 9, t: 0, punt: true });
      var p = this.air[this.air.length - 1]; p.vx = (x1 - p.x) / secs; this.send("punt", p);
    }
  };
  F.pickUp = function (dt, opt) {
    var reach = opt.reach || 1.35, i, c, dx, dy, dz, d, L;
    for (i = this.corn.length - 1; i >= 0; i--) {
      c = this.corn[i]; dx = this.x - c.x; dy = this.y - c.y; dz = this.z - c.z;
      if (dz > 3) { if (this.lines[c.line]) { delete this.lines[c.line]; this.send("broke", c); } this.send("missed", c); this.corn.splice(i, 1); continue; }
      if (dz < -46) continue;
      if (opt.vortex > 0) { d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 44) { var p = Math.min(1, dt * (3 + 60 / (d + 2))), tw = dt * 9 * (1 - d / 44); c.x += dx * p - dy * tw; c.y += dy * p + dx * tw; c.z += dz * p * 0.5; } }
      if (Math.abs(dz) < 1.6 && dx * dx + dy * dy < reach * reach * (c.big || c.spin ? 1.5 : 1)) {
        this.corn.splice(i, 1); this.hang = Math.min(1, this.hang + (c.big || c.spin ? AIR.big : AIR.corn)); this.send("corn", c);
        L = this.lines[c.line]; if (L && ++L.got === L.need) { delete this.lines[c.line]; this.send("line", c); }
      }
    }
    for (i = this.orbs.length - 1; i >= 0; i--) {
      c = this.orbs[i]; dz = this.z - c.z;
      if (c.gone) { c.gone += dt; if (c.gone > 0.4) this.orbs.splice(i, 1); continue; }
      if (dz > 4) { this.orbs.splice(i, 1); continue; }
      dx = this.x - c.x; dy = this.y - c.y;
      if (Math.abs(dz) < 1.4 && dx * dx + dy * dy < 4) { this.orbs.forEach(function (q) { if (q.pair === c.pair) q.gone = q.gone || 0.001; }); this.send("orb", c); }
    }
  };

  // ---------- hits
  F.fling = function (o, hard, up) {
    this.bodies.push({ x: o.x, y: o.jy + 1.3, z: o.z, vx: clamp((o.x - this.x) * 5, -7, 7) + (this.rnd() - 0.5) * 4, vy: up, vz: this.speed * 0.55 + hard, rot: 0, av: 7 + this.rnd() * 5, tilt: (this.rnd() - 0.5) * 2, t: 0, look: o.look, team: o.team, far: hard > 8, hits: 0 });
  };
  F.knock = function (o, hard) {
    o.down = true; o.passed = true; o.downT = 0; o.fall = o.x >= this.x ? 1 : -1;
    if (o.kind === "man") { this.fling(o, 6 * hard, 7); o.gone = true; }
  };
  F.tackle = function (o) {
    var square = Math.abs(o.x - this.x) < this.square;
    o.down = true; o.gone = true; o.passed = true; this.fling(o, square ? 22 : 9, square ? 9 : 7);
    this.dash = Math.min(this.dash, 0.06); this.wait = 0; this.aim = null; this.rush = Math.min(24, this.rush + 5); this.vy = square ? 16.5 : 14; this.hang = Math.min(1, this.hang + AIR.hit); this.touches = 0; this.rolling = 0; if (this.soft) this.ty = clamp(this.y + 3, 3, LIM.hi);
    this.send("tackle", { o: o, square: square });
  };
  F.bodyStep = function (dt) {
    for (var i = this.bodies.length - 1; i >= 0; i--) {
      var b = this.bodies[i], j, o;
      b.t += dt; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rot += b.av * dt;
      if (b.y < 0.45) { b.y = 0.45; if (b.vy < -4) this.send("thump", b); b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; b.av *= 0.5; if (Math.abs(b.vy) < 1.5) { b.vy = 0; b.vz *= Math.max(0, 1 - dt * 8); b.vx *= Math.max(0, 1 - dt * 8); b.av *= Math.max(0, 1 - dt * 14); } }
      if (b.z < this.z - 105 || b.t > 9) { this.bodies.splice(i, 1); continue; }
      if (!b.far || b.vz < 14) continue;
      for (j = 0; j < this.obs.length; j++) {
        o = this.obs[j]; if (o.kind !== "man" || o.down || Math.abs(o.z - b.z) > 1.4 || Math.abs(o.x - b.x) > 1.7 || b.y > 3) continue;
        o.down = true; o.gone = true; o.passed = true; b.hits += 1; b.vz *= 0.8; b.vy = 5; this.fling(o, 4, 7); this.send("domino", { o: o, b: b }); break;
      }
    }
  };
  F.shock = function (k) { this.wave = { x: this.x, y: this.y, z: this.z, r: 2, max: 95 * k, n: 0 }; };
  F.waveStep = function (dt) {
    var w = this.wave, i, o; w.r += 150 * dt; w.z = Math.max(w.z, this.z);
    for (i = 0; i < this.obs.length; i++) { o = this.obs[i]; if (o.down || o.kind === "ref" || o.z < this.z - 4 || o.z - w.z > w.r) continue; w.n += 1; this.knock(o, 1.6); this.send("blast", { o: o, n: w.n }); }
    for (i = this.air.length - 1; i >= 0; i--) if (Math.abs(this.air[i].z - w.z) < w.r) this.air.splice(i, 1);
    if (w.r > w.max) this.wave = null;
  };
  // Back along its own path. What stopped it, and whatever stands in the first stretch from there, is gone when it sets off again.
  F.back = function (tape, k) {
    var p = tape[clamp(Math.round((tape.length - 1) * (1 - k)), 0, tape.length - 1)]; if (!p) return;
    this.x = p[0]; this.y = p[1]; this.z = p[2];
  };
  F.resume = function (upTo) {
    var z = this.z; this.vx = this.rush = 0; this.vy = 6; this.hang = 1; this.touches = 0; this.rolling = 0; this.y = Math.max(this.y, 2); this.tx = this.x; this.ty = clamp(this.y, 3, 9); this.dash = 0; this.wait = 0; this.aim = null; this.air.length = 0; this.tape = [];
    this.obs = this.obs.filter(function (o) { return o.z < z || o.z > Math.max(z + 26, (upTo || 0) + 3); });
  };

  var api = { Flight: Flight, LIM: LIM, FIELD: FIELD, GAP: GAP, TUNNEL: TUNNEL, AIR: AIR, BOOT: BOOT, CORNER: CORNER, TOWER: TOWER, MAN: MAN, DASH: DASH, PLAYS: PLAYS, endZ: endZ, goalZ: goalZ };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.RCFlight = api;
})();
