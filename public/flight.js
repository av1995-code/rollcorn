// Hang Time's flight: one punt, and how far it goes. No drawing here (flight-view.js does that) and no rewards
// (hang-time.js does that, from the events this sends), so a test can fly it with no screen.
//
// Lengths are yards, times are seconds. y is up, z is downfield from where the ball was kicked; x is across, and the ball
// keeps to x = 0. Nothing holds the ball up: it is kicked, it falls, it bounces, it rolls dead. Once it is kicked nobody steers
// it: what it happens to land on sends it off again, slows it or ends it.
(function () {
  "use strict";
  var G = 22, LO = 0.42;                               // gravity, and the height of the ball's middle when it is on the grass
  var LEG = { least: 20, more: 31 };                   // how fast it comes off the foot: with no power, and what full power adds
  var AIR = { drag: 0.045, bounce: 0.56, keep: 0.78, roll: 9, topY: 39, topZ: 78 };
  var HOT = 41;                                        // a returner cannot hold on to a ball coming in faster than this
  var DIVE = 46;                                       // how fast the lock-on power-up brings it down
  var FIELD = 120, GAP = 22, AHEAD = 260;
  // What it can meet. half: how long it is, downfield; high: how tall. A boost sends the ball up at `up` and on at `on` more.
  var THINGS = {
    tramp: { half: 3.2, high: 0.95, boost: true, up: 28, on: 3 },
    punter: { half: 1.7, high: 3.3, boost: true, up: 21, on: 13 },
    cart: { half: 2.2, high: 3.9, boost: true, up: 32, on: 22 },
    balloons: { half: 2.3, high: 0, boost: true, up: 15, on: 5 },
    returner: { half: 1.1, high: 3.3 },
    sled: { half: 1.4, high: 2.4 }
  };
  // The field is laid in stretches, each 70 to 160 yards with a character of its own: what there is more of, what there is less of,
  // and how close together. Which ones, in what order and how long is drawn afresh for every punt, so no two fields are alike.
  var STRETCH = [
    { more: {}, gap: 1 },                                                              // a bit of everything
    { more: { tramp: 3.4, balloons: 1.6, sled: 0.5, punter: 0.4 }, gap: 0.92, twice: "tramp" },       // a trampoline run
    { more: { cart: 6, sled: 0.7, tramp: 0.6 }, gap: 1.12, twice: "cart" },             // popcorn row
    { more: { punter: 3.6, returner: 1.2, tramp: 0.4 }, gap: 0.95, twice: "punter" },   // special teams
    { more: { balloons: 5, sled: 0.5, returner: 0.7 }, gap: 0.86, twice: "balloons" },  // a sky full of balloons
    { more: { balloons: 1.5, returner: 0.7 }, gap: 1.6 },                               // open field
    { more: { returner: 2.3, sled: 2.2, cart: 1.6 }, gap: 0.86, far: 190 }              // the gauntlet
  ];
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function Flight(send, random) { this.send = send || function () {}; this.rnd = random || Math.random; this.reset(); }
  var F = Flight.prototype;
  F.reset = function () {
    this.x = 0; this.y = 1.1; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; this.speed = 0; this.t = 0; this.roll = 0; this.turn = 0; this.over = 0;
    this.flying = false; this.rolling = false; this.diving = null; this.chain = 0; this.boosts = 0; this.free = false; this.rookie = 0; this.top = 0;
    this.obs = []; this.corn = []; this.bodies = []; this.pairs = []; this.wave = null; this.tape = []; this.tapeT = 0;
    this.fields = [{ z: -40, gap: GAP, plain: true }];
    this.next = 41 + this.rnd() * 24; this.last = ""; this.dry = 0; this.laidN = 0; this.part = null; this.partEnd = 0; this.taste = {};
    for (var k in THINGS) this.taste[k] = Math.pow(2.4, this.rnd() * 2 - 1);            // and each punt leans its own way: from under half as many of a thing to over twice
    this.up = this.up || { leg: 0, hop: 0, cart: 0, punter: 0, turf: 0 };              // what the player has built, 0 to 1 each: it stays from punt to punt
    this.wide = 0; this.springy = 0; this.slick = 1; this.wet = 0; this.snow = 0;       // the ball's own ways, and the weather's
    this.lay();
  };

  // ---------- the player
  F.launch = function (angle, power, rookie, leg) {    // angle in degrees; power 0 to 1; leg: more than 1 for a big one
    var v = (LEG.least + LEG.more * clamp(power, 0, 1.1)) * (leg || 1) * (1 + 0.24 * this.up.leg), a = angle * Math.PI / 180;
    this.flying = true; this.rookie = rookie || 0; this.vy = Math.sin(a) * v; this.vz = Math.max(4, Math.cos(a) * v); this.speed = this.vz; this.over = 0;
  };
  // How long until it is next on the grass.
  F.toGrass = function () { var h = Math.max(0, this.y - LO); return (this.vy + Math.sqrt(this.vy * this.vy + 2 * G * h)) / G; };
  F.reachOf = function (o) { var T = THINGS[o.kind]; return T.half + (T.boost ? 0.5 + this.wide : 0); };
  // The ball picks the next thing worth landing on and goes straight to it.
  F.home = function () {
    var i, o, best = null, T, keep;
    if (!this.flying) return false;
    for (i = 0; i < this.obs.length; i++) { o = this.obs[i]; if (o.done || !THINGS[o.kind].boost || o.kind === "balloons" || o.z < this.z + 7 || o.z > this.z + 130) continue; if (!best || o.z < best.z) best = o; }
    if (!best) return false;
    keep = Math.max(this.vz, 26); this.y = Math.max(this.y, 1.4); this.rolling = false;
    T = Math.max((this.y - LO) / DIVE, (best.z - this.z) / 95); this.diving = { vz: keep, home: best }; this.vz = (best.z - this.z) / T; this.vy = -(this.y - LO) / T; this.send("lock", best);
    return true;
  };

  // ---------- one step. opt: fire (goes through what would stop it), burn (the rocket is lit), wind (blowing from behind), reach, vortex
  F.step = function (dt, opt) {
    var pz = this.z, py = this.y, i, o; opt = opt || {};
    if (!this.flying) return;
    this.t += dt;
    this.taping(dt);
    var burn = opt.burn > 0, tough = burn || opt.fire || this.free;
    if (burn) { this.diving = null; this.rolling = false; this.vz = Math.min(88, this.vz + 46 * dt); this.vy = lerp(this.vy, clamp((9 - this.y) * 1.6, -9, 13), Math.min(1, dt * 5)); }
    else if (this.rolling) {
      this.vz -= AIR.roll * this.slick * (1 - 0.3 * this.up.turf) * (1 - 0.35 * this.wet + 0.4 * this.snow) * (opt.wind > 0 ? 0.15 : 1) * dt;
    } else if (!this.diving) { this.vy -= G * dt; this.vz *= Math.exp(-AIR.drag * dt); }
    if (opt.wind > 0 && !this.diving) this.vz = Math.min(AIR.topZ, this.vz + 9 * dt);
    this.z += this.vz * dt; this.y = this.rolling ? LO : this.y + this.vy * dt; this.speed = this.vz; this.top = Math.max(this.top, this.y);
    this.roll += dt * 16; this.over += this.turn * dt; if (this.rolling) this.turn = this.vz / 0.6;
    var grass = !this.rolling && this.y <= LO;
    for (i = 0; i < this.obs.length; i++) {
      o = this.obs[i]; if (o.leap !== undefined) o.leap += dt; if (o.done) { o.t += dt; continue; }
      if (o.z > this.z + 12) break;
      if (this.meets(o, pz, py, grass)) { if (this.meet(o, tough)) return; grass = false; }
      else if (o.kind === "returner" && pz < o.z && this.z >= o.z && this.y < THINGS.returner.high + 2.4 && !burn) { o.leap = 0; this.send("close", o); }      // over his fingertips
    }
    if (grass) this.land();
    if (this.rolling && this.vz < 1) { this.vz = this.speed = 0; this.flying = false; this.send("down", null); return; }
    if (this.wave) this.waveStep(dt);
    this.bodyStep(dt); this.pickUp(dt, opt); this.jog(dt); this.tidy(); this.lay();
  };
  F.meets = function (o, pz, py, grass) {
    var T = THINGS[o.kind], r = this.reachOf(o);
    if (this.z < o.z - r || pz > o.z + r) return false;
    if (o.kind === "balloons") return Math.abs(this.y - o.y) < 2.2;
    if (o.kind === "tramp") return grass || this.rolling;
    return Math.min(this.y, py) < T.high;
  };
  // Where a perfect kick at this angle would first come down, on an empty field: what the marker on the tee's strip shows.
  F.firstDown = function (angle, power, leg) {
    var v = (LEG.least + LEG.more * power) * (leg || 1) * (1 + 0.24 * this.up.leg), a = angle * Math.PI / 180, y = 1.1, z = 0, vy = Math.sin(a) * v, vz = Math.max(4, Math.cos(a) * v), dt = 1 / 60;
    for (var i = 0; i < 900 && (y > LO || vy > 0); i++) { vy -= G * dt; vz *= Math.exp(-AIR.drag * dt); y += vy * dt; z += vz * dt; }
    return z;
  };
  // Returns true when the punt is over.
  F.meet = function (o, tough) {
    var T = THINGS[o.kind], d = this.diving, was = d ? d.vz : this.vz, k;
    if (T.boost) {
      o.done = true; o.t = 0; this.diving = null; this.rolling = false; this.boosts += 1;
      if (o.kind !== "balloons") this.chain += 1;
      k = 1 + 0.10 * this.up.hop + 0.035 * Math.min(6, this.chain);
      this.vy = Math.min(AIR.topY, o.kind === "balloons" ? Math.max(this.vy, 0) + T.up : T.up * k * (0.72 + 0.012 * Math.min(36, Math.abs(this.vy)))); this.vz = Math.min(AIR.topZ, Math.max(was * 1.03, 13) + T.on * k);      // the harder it comes down, the higher it goes, and it keeps the speed it came with
      this.y = Math.max(this.y, LO + 0.05); this.turn = o.kind === "tramp" ? 9 : 0; this.over = 0; this.speed = this.vz;
      this.send("boost", { o: o, chain: this.chain }); return false;
    }
    if (tough) { o.done = true; o.t = 0; if (o.kind === "returner") this.fling(o); if (d) this.diving = null; this.vz = Math.min(AIR.topZ, was + 3); this.vy = Math.max(this.vy, 15); this.y = Math.max(this.y, LO + 0.05); this.send("smash", o); return false; }
    if (o.kind === "sled") {
      o.done = true; o.t = 0; this.diving = null; this.vz = was * 0.42; this.speed = this.vz; if (!this.rolling) this.vy = Math.max(6, Math.abs(this.vy) * 0.3); this.y = Math.max(this.y, LO + 0.05); this.chain = 0; this.turn = -7;
      this.send("thud", o); return false;
    }
    if (was > HOT) {                                     // too hot to handle: he goes down with it, and it goes on, slower
      o.done = true; o.t = 0; this.fling(o); this.diving = null; this.rolling = false; this.vz = was * 0.7; this.speed = this.vz; this.vy = Math.max(11, Math.abs(this.vy) * 0.55); this.y = Math.max(this.y, LO + 0.05); this.chain = 0;
      this.send("truck", o); return false;
    }
    this.diving = null; this.z = o.z - 0.55; this.y = clamp(this.y, 1, 2.3); this.chain = 0; o.caught = true; this.send("caught", o); return true;
  };
  F.land = function () {                               // plain grass
    var d = this.diving, hard = Math.abs(this.vy); this.y = LO; this.chain = 0; this.diving = null;
    if (d) { this.vy = 12; this.vz = d.vz * 0.8; }
    else { this.vy = hard * (AIR.bounce + this.springy + 0.07 * this.up.turf - 0.05 * this.wet - 0.09 * this.snow); this.vz *= AIR.keep + 0.04 * this.wet + 0.06 * this.up.turf; }
    this.turn = 6 + this.rnd() * 9;
    if (this.vy < 4.2) { this.vy = 0; this.rolling = true; }
    this.speed = this.vz; this.send("bounce", { hard: hard });
  };

  // ---------- what is ahead. It gets meaner the farther it goes, and there is always something to land on
  F.lay = function () {
    while (this.fields[this.fields.length - 1].z < this.z + AHEAD + 60) this.addField();
    while (this.next < this.z + AHEAD) {
      var L = clamp((this.next - 120) / 1300, 0, 1), kind = this.pick(L), z = this.next, o = { kind: kind, z: z, x: 0, y: 0, jy: 0, t: 0, done: false, look: this.rnd(), ph: this.rnd() * 6 };
      this.last = kind; this.laidN += 1; this.dry = THINGS[kind] && THINGS[kind].boost && kind !== "balloons" ? 0 : this.dry + 1;
      if (kind === "balloons") o.y = 8 + this.rnd() * 9;
      this.obs.push(o);
      this.next += Math.max(11, (12 + 12 * this.rnd() + 4 * L) * this.part.gap);
    }
  };
  F.pick = function (L) {
    var W = { tramp: 2.4 - L, punter: 2.2 - 0.8 * L + 0.9 * this.up.punter, cart: 0.85 - 0.25 * L + 0.5 * this.up.cart, balloons: 1.3, sled: 0.9 + 0.7 * L, returner: this.next < 100 ? 0 : (1.0 + 2.6 * L) * (1 - 0.6 * this.rookie) }, k, sum = 0, r;
    if (this.free) W.sled = W.returner = 0;
    if (this.dry >= 3) W.balloons = W.sled = W.returner = 0;
    if (!this.part || this.next >= this.partEnd) {
      do r = STRETCH[Math.floor(this.rnd() * STRETCH.length)]; while (r === this.part || (r.far || 0) > this.next); this.part = r; this.partEnd = this.next + 70 + this.rnd() * 90;
    }
    if (this.last) W[this.last] *= this.last === this.part.twice ? 0.5 : 0;
    for (k in W) { W[k] *= (this.part.more[k] || 1) * (k === "returner" ? Math.sqrt(this.taste[k]) : this.taste[k] || 1); sum += W[k]; }
    r = this.rnd() * sum; for (k in W) { r -= W[k]; if (r <= 0 && W[k] > 0) return k; }
    return "tramp";
  };
  F.addField = function () {
    var a = this.fields[this.fields.length - 1], z = a.z + FIELD + a.gap, i, x;
    this.fields.push({ z: z, gap: GAP, plain: true });
    for (i = 0; i < 6; i++) { x = -9 - this.rnd() * 13; this.pairs.push({ x: x, z: z + 14 + i * 14, end: z + 70 + i * 6, ph: this.rnd() * 6, look: this.rnd(), v: 0, team: "home" }, { x: x - 1.7, z: z + 12.8 + i * 14, end: z + 70 + i * 6, ph: this.rnd() * 6, look: this.rnd(), v: 0, team: "away" }); }
  };
  F.jog = function (dt) { for (var i = 0; i < this.pairs.length; i++) { var g = this.pairs[i]; g.v = lerp(g.v, g.z - this.z < 70 && g.z < g.end ? Math.min(9, this.vz * 0.4) : 0, Math.min(1, dt * 3)); g.z += g.v * dt; g.ph += g.v * dt * 0.95; } };
  F.tidy = function () {
    var b = this.z - 34;
    while (this.obs.length && this.obs[0].z < b) this.obs.shift();
    while (this.corn.length && this.corn[0].z < b) this.corn.shift();
    if (this.pairs.length && this.pairs[0].z < b - 40) this.pairs.shift();
    if (this.fields.length > 1 && this.fields[1].z < this.z - 60) this.fields.shift();
  };
  F.pickUp = function (dt, opt) {
    var reach = opt.reach || 1.5, i, c, dy, dz, d, p;
    for (i = this.corn.length - 1; i >= 0; i--) {
      c = this.corn[i]; dy = this.y - c.y; dz = this.z - c.z; if (dz < -60) continue;
      if (opt.vortex > 0) { d = Math.sqrt(dy * dy + dz * dz); if (d < 46) { p = Math.min(1, dt * (3 + 70 / (d + 2))); c.y += dy * p; c.z += dz * p; dy = this.y - c.y; dz = this.z - c.z; } }
      d = reach * (c.big || c.spin ? 1.4 : 1); if (dz * dz + dy * dy < d * d) { this.corn.splice(i, 1); this.send("corn", c); }
    }
  };

  // ---------- knocked over
  F.fling = function (o) { this.bodies.push({ x: 0, y: 1.3, z: o.z, vx: (this.rnd() < 0.5 ? -1 : 1) * (3 + this.rnd() * 4), vy: 9, vz: this.vz * 0.5 + 6, rot: 0, av: 7 + this.rnd() * 5, tilt: (this.rnd() - 0.5) * 2, t: 0, look: o.look, team: "star" }); };
  F.bodyStep = function (dt) {
    for (var i = this.bodies.length - 1; i >= 0; i--) {
      var b = this.bodies[i]; b.t += dt; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rot += b.av * dt;
      if (b.y < 0.45) { b.y = 0.45; if (b.vy < -4) this.send("thump", b); b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; b.av *= 0.5; if (Math.abs(b.vy) < 1.5) { b.vy = 0; b.vz *= Math.max(0, 1 - dt * 8); b.vx *= Math.max(0, 1 - dt * 8); b.av *= Math.max(0, 1 - dt * 14); } }
      if (b.t > 7) this.bodies.splice(i, 1);
    }
  };
  F.shock = function (k) { this.wave = { x: 0, z: this.z, r: 2, max: 210 * k, n: 0 }; };
  F.waveStep = function (dt) {
    var w = this.wave, i, o; w.r += 190 * dt; w.z = Math.max(w.z, this.z);
    for (i = 0; i < this.obs.length; i++) { o = this.obs[i]; if (o.done || THINGS[o.kind].boost || o.z < this.z || o.z - w.z > w.r) continue; o.done = true; o.t = 0; w.n += 1; if (o.kind === "returner") this.fling(o); this.send("blast", { o: o, n: w.n }); }
    if (w.r > w.max) this.wave = null;
  };
  // The last second is always on tape, so a catch can be taken back.
  F.taping = function (dt) { this.tapeT += dt; if (this.tapeT < 1 / 60) return; this.tapeT = 0; this.tape.push([this.y, this.z, this.vz]); if (this.tape.length > 60) this.tape.shift(); };
  F.back = function (tape, k) { var p = tape[clamp(Math.round((tape.length - 1) * (1 - k)), 0, tape.length - 1)]; if (p) { this.y = p[0]; this.z = p[1]; } };
  F.resume = function (o) {
    if (o) { o.done = true; o.t = 9; o.gone = true; }
    this.vy = 17; this.vz = Math.max(30, this.tape.length ? this.tape[0][2] : 30); this.y = Math.max(this.y, 1.5); this.diving = null; this.rolling = false; this.tape = []; this.flying = true;
  };

  // One more kick from where it lies: a punter steps up to the ball, and sends it on when it is time.
  F.stepUp = function () {
    var o = { kind: "punter", z: this.z + 0.9, x: 0, y: 0, jy: 0, t: 0, done: false, look: this.rnd(), ph: 0, spare: true }, i = 0;
    this.y = Math.min(this.y, 1.1); this.vz = this.vy = this.speed = 0; this.rolling = this.flying = false; this.diving = null;
    while (i < this.obs.length && this.obs[i].z < o.z) i++;
    this.obs.splice(i, 0, o); return o;
  };
  F.kickOn = function (o) { this.flying = true; this.vz = 26; this.meet(o, false); this.vy *= 1.2; };

  var api = { Flight: Flight, G: G, LO: LO, FIELD: FIELD, GAP: GAP, TUNNEL: 0, THINGS: THINGS, AIR: AIR, HOT: HOT, LEG: LEG };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.RCFlight = api;
})();
