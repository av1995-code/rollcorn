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
  var AHEAD = 260;                                     // one field, that never ends: it is laid this far ahead of the ball
  // What it can meet. half: how long it is, downfield; high: how tall. A boost sends the ball up at `up` and on at `on` more.
  // air: it hangs in the sky, and high is how far it reaches up and down. grip: it takes hold of the ball before it lets it go.
  // flat: part of the ground. men: how many players it is made of. lead, tail: room to leave before it and after it.
  var THINGS = {
    tramp: { half: 3.3, high: 0.95, boost: true, up: 30, on: 3 },                                  // up
    punter: { half: 1.7, high: 3.3, boost: true, up: 21, on: 13 },                                 // on
    machine: { half: 1.8, high: 3.5, boost: true, grip: true, up: 14, on: 23 },                    // two spinning wheels: low, and very fast
    runner: { half: 2.0, high: 3.3, boost: true, grip: true, up: 20, on: 11, tail: 27 },           // a teammate who runs with it, then kicks it
    drums: { half: 6.4, high: 1.7, boost: true, grip: true, up: 14, on: 0, lead: 5, tail: 6 },     // four of them: it skips from one to the next
    cart: { half: 2.2, high: 3.9, boost: true, up: 32, on: 22 },                                   // blows up, and takes what is near with it
    mortars: { half: 2.3, high: 2.3, boost: true, up: 23, on: 7 },                                 // fireworks: three shells go off under it on the way up
    blimp: { half: 6.8, high: 2.5, boost: true, air: true, up: 21, on: 9 },
    returner: { half: 1.1, high: 3.3, men: 1 },                                                    // catches it
    wall: { half: 1.9, high: 5.1, men: 3 },                                                        // bats it down
    sled: { half: 1.4, high: 2.4 },                                                                // takes its speed
    mud: { half: 4.8, high: 0, flat: true, lead: 3, tail: 3 },                                     // swallows the bounce
    camera: { half: 1.5, high: 1.7, air: true }                                                    // the camera on its wires: knocks it down
  };
  var DRUM = { n: 4, gap: 3.4, top: 1.45, hop: 0.15 }, HOLD = 0.24, CARRY = 29;                     // the drums; how long the wheels hold it, seconds; how far he runs with it
  // The field is laid in stretches, each 70 to 160 yards with a character of its own: what there is more of, what there is less of,
  // and how close together. Which ones, in what order and how long is drawn afresh for every punt, so it is never the same twice.
  var STRETCH = [
    { more: {}, gap: 1 },                                                                                                  // a bit of everything
    { more: { tramp: 3.4, blimp: 1.8, machine: 0.6, sled: 0.5, punter: 0.4 }, gap: 0.92, twice: "tramp" },                 // a trampoline run
    { more: { cart: 6, mortars: 1.6, sled: 0.7, tramp: 0.6 }, gap: 1.12, twice: "cart" },                                  // popcorn row
    { more: { punter: 2.8, runner: 2.4, returner: 1.5, wall: 1.6, tramp: 0.4, drums: 0.3 }, gap: 0.95, twice: "punter" },  // special teams
    { more: { drums: 4, mortars: 3.4, cart: 1.4, machine: 0.5, mud: 0.4 }, gap: 1.0, twice: "drums" },                     // halftime
    { more: { machine: 4, sled: 2.0, tramp: 1.3, returner: 0.5, drums: 0.4 }, gap: 0.95, twice: "machine" },               // the practice field
    { more: { blimp: 4, camera: 3, mortars: 1.8, sled: 0.5 }, gap: 0.86, twice: "blimp" },                                 // things in the sky
    { more: { mud: 4.5, returner: 1.2, runner: 1.6 }, gap: 0.9, twice: "mud" },                                            // a wet end of the field
    { more: { blimp: 1.5, returner: 0.7 }, gap: 1.5 },                                                                     // open field
    { more: { returner: 2.0, wall: 2.4, sled: 1.8, cart: 1.8, machine: 1.5 }, gap: 0.86, far: 190 }                        // the gauntlet
  ];
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function Flight(send, random) { this.send = send || function () {}; this.rnd = random || Math.random; this.reset(); }
  var F = Flight.prototype;
  F.reset = function () {
    this.x = 0; this.y = 1.1; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; this.speed = 0; this.t = 0; this.roll = 0; this.turn = 0; this.over = 0;
    this.flying = false; this.rolling = false; this.diving = null; this.grip = null; this.shells = null; this.chain = 0; this.boosts = 0; this.free = false; this.rookie = 0; this.top = 0;
    this.obs = []; this.corn = []; this.bodies = []; this.pairs = []; this.wave = null; this.tape = []; this.tapeT = 0;
    this.squad = 100 + this.rnd() * 30;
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
    if (!this.flying || this.grip) return false;
    for (i = 0; i < this.obs.length; i++) { o = this.obs[i]; if (o.done || !THINGS[o.kind].boost || THINGS[o.kind].air || o.z < this.z + 7 || o.z > this.z + 130) continue; if (!best || o.z < best.z) best = o; }
    if (!best) return false;
    keep = Math.max(this.vz, 26); this.y = Math.max(this.y, 1.4); this.rolling = false;
    var to = best.z - (best.kind === "drums" ? DRUM.gap * (DRUM.n - 1) / 2 : 0) - this.z; if (to < 5) to = best.z - this.z;      // the first of the drums, if there is still room to get down to it
    T = Math.max((this.y - LO) / DIVE, to / 95); this.diving = { vz: keep, home: best }; this.vz = to / T; this.vy = -(this.y - LO) / T; this.send("lock", best);
    return true;
  };

  // ---------- one step. opt: fire (goes through what would stop it), burn (the rocket is lit), wind (blowing from behind), reach, vortex
  F.step = function (dt, opt) {
    var pz = this.z, py = this.y, i, o; opt = opt || {};
    if (!this.flying) return;
    this.t += dt;
    this.taping(dt);
    if (this.grip) { this.gripStep(dt); if (this.wave) this.waveStep(dt); this.bodyStep(dt); this.pickUp(dt, opt); this.jog(dt); this.tidy(); this.lay(); return; }
    var burn = opt.burn > 0, tough = burn || opt.fire || this.free;
    if (burn) { this.diving = null; this.rolling = false; this.vz = Math.min(88, this.vz + 46 * dt); this.vy = lerp(this.vy, clamp((9 - this.y) * 1.6, -9, 13), Math.min(1, dt * 5)); }
    else if (this.rolling) {
      this.vz -= AIR.roll * this.slick * (1 - 0.3 * this.up.turf) * (1 - 0.35 * this.wet + 0.4 * this.snow) * (opt.wind > 0 ? 0.15 : 1) * dt;
    } else if (!this.diving) { this.vy -= G * dt; this.vz *= Math.exp(-AIR.drag * dt); }
    if (opt.wind > 0 && !this.diving) this.vz = Math.min(AIR.topZ, this.vz + 9 * dt);
    this.z += this.vz * dt; this.y = this.rolling ? LO : this.y + this.vy * dt; this.speed = this.vz; this.top = Math.max(this.top, this.y);
    this.roll += dt * 16; this.over += this.turn * dt; if (this.rolling) this.turn = this.vz / 0.6;
    var grass = !this.rolling && this.y <= LO; this.chase(dt); if (this.shells) this.shellStep(dt);
    for (i = 0; i < this.obs.length; i++) {
      o = this.obs[i]; if (o.leap !== undefined) o.leap += dt; if (o.done) { o.t += dt; continue; }
      if (o.z > this.z + 16) break;
      if (this.meets(o, pz, py, grass)) { if (this.meet(o, tough)) return; grass = false; }
      else if (THINGS[o.kind].men && pz < o.z && this.z >= o.z && this.y < THINGS[o.kind].high + 2.4 && !burn) { o.leap = 0; this.send("close", o); }      // over their fingertips
    }
    if (grass) this.land();
    if (this.rolling && this.vz < 1) { this.vz = this.speed = 0; this.flying = false; this.send("down", null); return; }
    if (this.wave) this.waveStep(dt);
    this.bodyStep(dt); this.pickUp(dt, opt); this.jog(dt); this.tidy(); this.lay();
  };
  F.meets = function (o, pz, py, grass) {
    var T = THINGS[o.kind], r = this.reachOf(o);
    if (this.z < o.z - r || pz > o.z + r) return false;
    if (o.kind === "blimp") { var a = (this.z - o.z) / r, b = (this.y - o.y) / (T.high + 0.35); return this.vy < 6 && a * a + b * b < 1; }      // on its way up the ball goes by in front of it
    if (T.air) return Math.abs(this.y - o.y) < T.high;
    if (o.kind === "tramp" || T.flat) return grass || this.rolling;
    return Math.min(this.y, py) < T.high;
  };
  // Where a perfect kick at this angle would first come down, on an empty field: what the marker on the tee's strip shows.
  F.firstDown = function (angle, power, leg) {
    var v = (LEG.least + LEG.more * power) * (leg || 1) * (1 + 0.24 * this.up.leg), a = angle * Math.PI / 180, y = 1.1, z = 0, vy = Math.sin(a) * v, vz = Math.max(4, Math.cos(a) * v), dt = 1 / 60;
    for (var i = 0; i < 900 && (y > LO || vy > 0); i++) { vy -= G * dt; vz *= Math.exp(-AIR.drag * dt); y += vy * dt; z += vz * dt; }
    return z;
  };
  F.lift = function () { return 1 + 0.10 * this.up.hop + 0.035 * Math.min(6, this.chain); };      // boosts one after another, with no grass between, do more
  // Returns true when the punt is over.
  F.meet = function (o, tough) {
    var T = THINGS[o.kind], d = this.diving, was = d ? d.vz : this.vz, k, i;
    if (T.boost) {
      o.done = true; o.t = 0; this.diving = null; this.rolling = false; this.boosts += 1; this.chain += 1; this.shells = null;
      k = this.lift(); this.turn = o.kind === "tramp" || o.kind === "blimp" ? 9 : 0; this.over = 0;
      if (T.grip) {
        i = o.kind === "drums" ? clamp(Math.round((this.z - o.z) / DRUM.gap + (DRUM.n - 1) / 2), 0, DRUM.n - 1) : 0;
        this.grip = { o: o, t: 0, was: Math.max(was, 13), i: i, n: 0, from: o.z, v: clamp(was * 0.7, 9, 19), z: this.z, y: this.y }; if (o.kind === "drums") o.hit = [];
        this.send("boost", { o: o, chain: this.chain }); if (o.kind === "drums") this.drum(); return false;
      }
      this.vy = Math.min(AIR.topY, T.up * k * (0.72 + 0.012 * Math.min(36, Math.abs(this.vy)))); this.vz = Math.min(AIR.topZ, Math.max(was * 1.03, 13) + T.on * k);      // the harder it comes down, the higher it goes, and it keeps the speed it came with
      this.y = Math.max(this.y, T.air ? o.y : LO + 0.05); this.speed = this.vz;
      if (o.kind === "cart" && !this.wave) this.wave = { x: 0, z: o.z, r: 2, max: 21, n: 0, quiet: true };
      if (o.kind === "mortars") this.shells = { n: 3, t: 0.40, k: k };
      this.send("boost", { o: o, chain: this.chain }); return false;
    }
    if (T.flat) {                                        // mud. Low and fast, it skims off; anything else goes in up to the laces
      o.done = true; o.t = 0; o.at = this.z; this.diving = null; k = Math.abs(this.vy); this.y = LO;
      if (tough || (was > 33 && k < was * 0.52)) { this.rolling = false; this.vz = was * 0.95; this.vy = Math.max(8, k * 0.62); this.speed = this.vz; this.send("skim", o); return false; }
      this.vz = was * 0.56; this.vy = Math.max(this.rolling ? 0 : 7, k * 0.40); this.chain = 0; this.speed = this.vz; this.send("plug", { o: o, hard: k }); return false;
    }
    if (tough) { o.done = true; o.t = 0; if (T.men) this.fling(o); if (d) this.diving = null; this.vz = Math.min(AIR.topZ, was + 3); if (!T.air) this.vy = Math.max(this.vy, 15); this.y = Math.max(this.y, LO + 0.05); this.send("smash", o); return false; }
    if (T.air) { o.done = true; o.t = 0; this.diving = null; this.vz = was * 0.58; this.vy = Math.min(this.vy, 0) * 0.4 - 5; this.speed = this.vz; this.chain = 0; this.shells = null; this.turn = -9; this.send("clank", o); return false; }
    if (o.kind === "sled") {
      o.done = true; o.t = 0; this.diving = null; this.vz = was * 0.54; this.speed = this.vz; if (!this.rolling) this.vy = Math.max(9, Math.abs(this.vy) * 0.4); this.y = Math.max(this.y, LO + 0.05); this.chain = 0; this.turn = -7;
      this.send("thud", o); return false;
    }
    if (was > HOT) {                                     // too hot to handle: they go down with it, and it goes on, slower
      o.done = true; o.t = 0; this.fling(o); this.diving = null; this.rolling = false; this.vz = was * (T.men > 1 ? 0.78 : 0.7); this.speed = this.vz; this.vy = Math.max(11, Math.abs(this.vy) * 0.55); this.y = Math.max(this.y, LO + 0.05); this.chain = 0;
      this.send("truck", o); return false;
    }
    if (T.men > 1) {                                     // six hands go up, and it comes straight down
      o.done = true; o.t = 0; o.swat = true; this.diving = null; this.shells = null; this.vz = was * 0.48; this.vy = this.rolling ? 0 : -14; this.speed = this.vz; this.chain = 0; this.turn = -8; this.send("blocked", o); return false;
    }
    this.diving = null; this.shells = null; this.z = o.z - 0.55; this.y = clamp(this.y, 1, 2.3); this.chain = 0; o.caught = true; this.send("caught", o); return true;
  };
  // While something has hold of the ball: the wheels, the drums, or a teammate on the run.
  F.gripStep = function (dt) {
    var g = this.grip, o = g.o, i, q, u; g.t += dt; o.t += dt; this.roll += dt * 8;
    if (o.hit) for (i = 0; i < DRUM.n; i++) if (o.hit[i] !== undefined) o.hit[i] += dt;
    if (o.kind === "machine") {
      u = Math.min(1, g.t / 0.07); this.z = lerp(g.z, o.z, u); this.y = lerp(g.y, 1.86, u); this.vz = this.vy = 0; this.speed = g.was;
      if (g.t >= HOLD) { this.y = 2.0; this.off(0, 0); }
    } else if (o.kind === "drums") {
      u = Math.min(1, g.t / g.T); this.z = lerp(g.z, g.to, u); this.y = DRUM.top + LO + 5.2 * u * (1 - u); this.vz = (g.to - g.z) / g.T; this.vy = 0; this.speed = this.vz;
      if (u >= 1) { g.i += 1; this.drum(); }
    } else {
      g.v = Math.min(22, g.v + 11 * dt); u = Math.min(1, g.t / 0.16); this.z += g.v * dt; o.z = this.z - 0.25; o.ph += g.v * dt * 0.62; this.y = lerp(g.y, 1.62, u); this.vz = g.v; this.vy = 0; this.speed = g.v;
      for (i = 0; i < (o.foes || []).length; i++) { q = o.foes[i]; if (q.t) q.t += dt; else if (this.z > q.z - 3.4) { q.t = 0.001; this.send("dive", q); } }
      if (this.z > g.from + CARRY) { this.y = 1.0; this.off(0, 0); }
    }
    this.top = Math.max(this.top, this.y);
  };
  F.drum = function () {                                 // on the skin of one: on to the next, or off the last
    var g = this.grip, o = g.o, mid = (DRUM.n - 1) / 2; g.n += 1; o.hit[g.i] = 0; this.y = DRUM.top + LO; this.z = o.z + (g.i - mid) * DRUM.gap; this.send("drum", { o: o, i: g.i, n: g.n });
    if (g.i >= DRUM.n - 1) { this.off(4.6 * (g.n - 1), 3.2 * g.n); return; }
    g.t = 0; g.z = this.z; g.to = this.z + DRUM.gap; g.T = DRUM.gap / clamp(g.was, 20, 32);
  };
  F.off = function (up, on) {                            // and away
    var g = this.grip, T = THINGS[g.o.kind], k = this.lift(); this.grip = null; this.vy = Math.min(AIR.topY, (T.up + up) * k); this.vz = Math.min(AIR.topZ, g.was * 1.03 + (T.on + on) * k); this.speed = this.vz;
    this.send("off", { o: g.o, n: g.n });
  };
  F.shellStep = function (dt) {                          // the fireworks go off under it, one after another
    var s = this.shells; if (this.rolling) { this.shells = null; return; }
    s.t -= dt; if (s.t > 0) return;
    s.t = 0.36; s.n -= 1; this.vy = Math.min(AIR.topY, Math.max(this.vy, 3) + 7.5 * s.k); this.vz = Math.min(AIR.topZ, this.vz + 5 * s.k); this.send("shell", { n: 3 - s.n }); if (s.n <= 0) this.shells = null;
  };
  // A returner reads the ball in the air and runs to get under it: a few yards either way, no more.
  F.chase = function (dt) {
    var far = 5.5 * (1 - 0.7 * this.rookie), to = this.z + this.vz * this.toGrass(), i, o, v;
    for (i = 0; i < this.obs.length; i++) {
      o = this.obs[i]; if (o.kind !== "returner" || o.done || o.z < this.z) continue; if (o.z > this.z + 60) break;
      if (o.home === undefined) { o.home = o.z; o.v = 0; }
      v = this.vy < 6 && !this.rolling && !this.diving && Math.abs(to - o.home) < 24 ? clamp((clamp(to, o.home - far, o.home + far) - o.z) * 3, -7, 7) : 0;
      o.v = lerp(o.v, v, Math.min(1, dt * 7)); o.z += o.v * dt; o.ph += Math.abs(o.v) * dt * 0.95;
    }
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
    while (this.squad < this.z + AHEAD + 60) this.addSquad();
    while (this.next < this.z + AHEAD) {
      var L = clamp((this.next - 120) / 1300, 0, 1), kind = this.pick(L), T = THINGS[kind], z = this.next + (T.lead || 0), o = { kind: kind, z: z, x: 0, y: 0, jy: 0, t: 0, done: false, look: this.rnd(), ph: this.rnd() * 6 };
      this.last = kind; this.laidN += 1; this.dry = T.boost && !T.air ? 0 : this.dry + 1;
      if (kind === "blimp") o.y = 13 + this.rnd() * 9;
      if (kind === "camera") o.y = 9 + this.rnd() * 9;
      if (kind === "runner") o.foes = [{ z: z + 10 + this.rnd() * 3, x: -1.5, look: this.rnd() }, { z: z + 20 + this.rnd() * 3, x: 1.6, look: this.rnd() }];      // two who will miss him
      this.obs.push(o);
      this.next = z + (T.tail || 0) + Math.max(11, (12 + 12 * this.rnd() + 4 * L) * this.part.gap);
    }
  };
  F.pick = function (L) {
    var z = this.next, shy = 1 - 0.4 * this.rookie, k, sum = 0, r;
    var W = {                                            // the first yards are the simple things; the rest come in as it goes
      tramp: 2.0 - 0.8 * L, punter: 1.6 - 0.6 * L + 0.7 * this.up.punter, machine: 1.25, drums: 0.95, runner: z < 70 ? 0 : 0.8 + 0.5 * this.up.punter, cart: 0.85 - 0.25 * L + 0.5 * this.up.cart, mortars: z < 140 ? 0 : 0.6 + 0.4 * this.up.cart, blimp: z < 60 ? 0 : 1.0,
      sled: 0.75 + 0.45 * L, mud: z < 60 ? 0 : 0.7 + 0.3 * L, camera: z < 90 ? 0 : 0.5 + 0.4 * L, returner: z < 100 ? 0 : (1.0 + 2.2 * L) * shy, wall: z < 150 ? 0 : (0.5 + 1.3 * L) * shy
    };
    if (this.free || this.dry >= 3) for (k in W) if (!THINGS[k].boost || (this.dry >= 3 && THINGS[k].air)) W[k] = 0;
    if (!this.part || this.next >= this.partEnd) {
      do r = STRETCH[Math.floor(this.rnd() * STRETCH.length)]; while (r === this.part || (r.far || 0) > this.next); this.part = r; this.partEnd = this.next + 70 + this.rnd() * 90;
    }
    if (this.last) W[this.last] *= this.last === this.part.twice ? 0.5 : 0;
    for (k in W) { W[k] *= (this.part.more[k] || 1) * (THINGS[k].men ? Math.sqrt(this.taste[k]) : this.taste[k] || 1); sum += W[k]; }
    r = this.rnd() * sum; for (k in W) { r -= W[k]; if (r <= 0 && W[k] > 0) return k; }
    return "tramp";
  };
  F.addSquad = function () {                           // the coverage team and the men blocking them, on the far side of the field
    var z = this.squad, i, x; this.squad += 120 + this.rnd() * 50;
    for (i = 0; i < 6; i++) { x = -9 - this.rnd() * 13; this.pairs.push({ x: x, z: z + 14 + i * 14, end: z + 70 + i * 6, ph: this.rnd() * 6, look: this.rnd(), v: 0, team: "home" }, { x: x - 1.7, z: z + 12.8 + i * 14, end: z + 70 + i * 6, ph: this.rnd() * 6, look: this.rnd(), v: 0, team: "away" }); }
  };
  F.jog = function (dt) { for (var i = 0; i < this.pairs.length; i++) { var g = this.pairs[i]; g.v = lerp(g.v, g.z - this.z < 70 && g.z < g.end ? Math.min(9, this.vz * 0.4) : 0, Math.min(1, dt * 3)); g.z += g.v * dt; g.ph += g.v * dt * 0.95; } };
  F.tidy = function () {
    var b = this.z - 34;
    while (this.obs.length && this.obs[0].z < b) this.obs.shift();
    while (this.corn.length && this.corn[0].z < b) this.corn.shift();
    if (this.pairs.length && this.pairs[0].z < b - 40) this.pairs.shift();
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
  F.fling = function (o) {
    for (var i = 0, n = THINGS[o.kind].men || 1; i < n; i++) { var q = n > 1 ? i - 1 : 0; this.bodies.push({ x: q * -0.8, y: 1.3, z: o.z + q * 1.15, vx: (n > 1 ? (q || (this.rnd() < 0.5 ? -0.3 : 0.3)) * -1 : this.rnd() < 0.5 ? -1 : 1) * (3 + this.rnd() * 4), vy: 8 + this.rnd() * 3, vz: this.vz * (0.36 + 0.10 * i) + 6, rot: 0, av: 7 + this.rnd() * 5, tilt: (this.rnd() - 0.5) * 2, t: 0, look: (o.look + i * 0.29) % 1, team: "star" }); }
  };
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
    for (i = 0; i < this.obs.length; i++) { o = this.obs[i]; if (o.done || THINGS[o.kind].boost || THINGS[o.kind].flat || THINGS[o.kind].air || o.z < this.z || o.z - w.z > w.r) continue; o.done = true; o.t = 0; w.n += 1; if (THINGS[o.kind].men) this.fling(o); this.send("blast", { o: o, n: w.n }); }
    if (w.r > w.max) this.wave = null;
  };
  // The last second is always on tape, so a catch can be taken back.
  F.taping = function (dt) { this.tapeT += dt; if (this.tapeT < 1 / 60) return; this.tapeT = 0; this.tape.push([this.y, this.z, this.vz]); if (this.tape.length > 60) this.tape.shift(); };
  F.back = function (tape, k) { var p = tape[clamp(Math.round((tape.length - 1) * (1 - k)), 0, tape.length - 1)]; if (p) { this.y = p[0]; this.z = p[1]; } };
  F.resume = function (o) {
    if (o) { o.done = true; o.t = 9; o.gone = true; }
    this.vy = 17; this.vz = Math.max(30, this.tape.length ? this.tape[0][2] : 30); this.y = Math.max(this.y, 1.5); this.diving = this.grip = this.shells = null; this.rolling = false; this.tape = []; this.flying = true;
  };

  // One more kick from where it lies: a punter steps up to the ball, and sends it on when it is time.
  F.stepUp = function () {
    var o = { kind: "punter", z: this.z + 0.9, x: 0, y: 0, jy: 0, t: 0, done: false, look: this.rnd(), ph: 0, spare: true }, i = 0;
    this.y = Math.min(this.y, 1.1); this.vz = this.vy = this.speed = 0; this.rolling = this.flying = false; this.diving = this.grip = this.shells = null;
    while (i < this.obs.length && this.obs[i].z < o.z) i++;
    this.obs.splice(i, 0, o); return o;
  };
  F.kickOn = function (o) { this.flying = true; this.vz = 26; this.meet(o, false); this.vy *= 1.2; };

  var api = { Flight: Flight, G: G, LO: LO, THINGS: THINGS, DRUM: DRUM, HOLD: HOLD, AIR: AIR, HOT: HOT, LEG: LEG };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.RCFlight = api;
})();
