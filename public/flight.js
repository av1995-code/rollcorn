// Hang Time's flight: one punt, and how far it goes. No drawing here (flight-view.js does that) and no rewards
// (hang-time.js does that, from the events this sends), so a test can fly it with no screen.
//
// Lengths are yards, times are seconds. y is up, z is downfield from where the ball was kicked; x is across, and the ball
// keeps to x = 0. Nothing holds the ball up: it is kicked, it falls, it bounces, it rolls dead. Once it is kicked there is one
// button, and it is held: press() and the ball is driven at the ground, letGo() and it flies on. Let go as it hits, on anything,
// and it is struck, and how near the moment that was says how much good it does. When it is all but dead a teammate gets to it,
// if he has a kick in hand, and a press as he does sends it on again. aim() says where the ball would land if it were driven down now.
(function () {
  "use strict";
  var G = 16.5, LO = 0.42;                               // gravity, and the height of the ball's middle when it is on the grass
  var LEG = { least: 21, more: 19.5 };                   // how fast it comes off the foot: with no power, and what full power adds
  var AIR = { drag: 0.085, tight: 0.04, easy: 31, bounce: 0.50, keep: 0.72, roll: 8.5, topY: 23.5, topZ: 50 };      // tight: the drag on a true spiral. easy: up to this speed it is always the same, and over it the air pushes back harder and harder, so a big hit is a burst that dies away
  var HOT = 32.5;                                        // a returner cannot hold on to a ball coming in faster than this
  // The dive, for as long as the button is held. pull: how much faster it gathers speed than it would by falling; snap: what it gets at once; most: it never goes down faster than this;
  // first, rest: nothing is driven down so soon after the kick, or after a landing (that press was meant for the landing). short, long: how far off a boost it may come down and still be on it,
  // before it and past it. find, bend: a dive that would come down this near something worth landing on is brought onto it, by going so much slower or faster and no more; for a new player, the second numbers.
  var DV = { grace: 0.20, pull: 42, snap: 3, most: 45, first: 0.40, rest: 0.15, short: 1.6, long: 0.5, find: [3.2, 5.0], bend: [0.16, 0.24] };
  // The strike: letting go as the ball lands. clean, dead: how near the moment it must be; late: how long after it still counts; tap: a press shorter than this is a tap, and its start counts as well
  // as its end; drum: taps closer together than this are somebody drumming on the button, and none of them is a strike.
  // For a miss, a clean one and a dead-on one: lift, what a boost does; push, how much harder it sends the ball on, over and above that; hop and keep, a bounce off grass; save, what a dive onto bare grass keeps;
  // hurt, how much of the harm it takes out of what is in the way; man and off, what is left of its speed, and how fast it comes up, off a man who would have had it.
  var ST = { early: 0.34, clean: 0.11, dead: 0.05, late: 0.12, tap: 0.16, drum: 0.40, even: 0.08, beats: 3, slow: 1.3, lift: [0.82, 1.08, 1.28], push: [0.8, 1.2, 1.6], hop: [0, 0.05, 0.10], keep: [0, 0.05, 0.10], save: [0.70, 0.82, 0.92], hurt: [0, 0.20, 0.45], man: [0, 0.66, 0.84], off: [0, 8.5, 11] };
  var LAW = { base: 0.45, per: 0.0205, own: [0.80, 1.15] };    // a trampoline, a drum or a blimp gives back what it is given: up x (base + per x the speed of the fall). Anything else has a push of its own: less if the ball only fell on it, more if it was driven at it
  var FIRE = { least: 3.5, at: 6, keep: 1, on: 1.25, easy: 1.20 };                       // struck landings one after another: a clean one counts one, a dead-on one two. This many and it is alight:
  // what sends it on sends it on harder (on), it keeps its speed better (easy), and it goes through the next thing in its way, which puts it out
  // The last kick. He has one in hand, two once he has been trained, and every line to gain gives one back. secs: how long he takes to get there; near: how close to the moment the press must be, a
  // little less each time and never under least; roll, hands: how it leaves, up and on, off the grass and out of a returner's arms; then the same for a dead-on one.
  var LAST = { secs: 1.05, near: 0.110, less: 0.88, least: 0.050, dead: 0.45, deaf: 0.25, roll: [[15.6, 22], [19, 28]], hands: [[13.6, 21], [16.2, 25.4]] };
  // The line to gain. every: one every so many yards, if nobody has said (the game says: a third of what the player usually punts); stand: how many are lined up
  // in front of the first, the second and so on; ramp: how far before them there is something to go up off; wide: yards from one man to the next; grow, flat: see gap().
  var LINE = { every: 140, stand: [1, 2, 2, 3, 3, 4], ramp: 25, wide: 11.5, grow: 1.35, flat: 3 };
  var RAMP = { from: 8, per: 4, more: 0.08, gap: 0.12, most: 2.5, row: 2, guard: 4, men: 5, run: 3, quick: 0.09, least: 0.50, hang: 1, top: 0.25, link: 0.12, near: 0.95 };      // the longer it is up, the more of the return team has got back. hang: so many times the opening kick's own time in the air is not counted; top: how much a full-strength leg adds to the top speed; link: what each gold thing after another adds to the throw; near: how close together things stand
  var STREETS = 1250;                                  // the town beside the field is laid out this far ahead, so that all of it has been built long before it can be seen
  var AHEAD = 260;                                     // one field, that never ends: it is laid this far ahead of the ball
  // What it can meet. half: how long it is, downfield; high: how tall. A boost sends the ball up at `up` and on at `on` more.
  // air: it hangs in the sky, and high is how far it reaches up and down. grip: it takes hold of the ball before it lets it go.
  // flat: part of the ground. men: how many players it is made of. lead, tail: room to leave before it and after it.
  var THINGS = {
    tramp: { half: 2.9, high: 1.34, boost: true, law: true, up: 11.7, on: 1.3 },                       // up. The harder it comes down, the higher it goes
    punter: { half: 1.7, high: 3.3, boost: true, up: 11, on: 4 },                                 // on
    machine: { half: 1.8, high: 3.5, boost: true, grip: true, up: 6.5, on: 15.6 },                    // two spinning wheels: low, and very fast
    runner: { half: 2.0, high: 3.3, boost: true, grip: true, up: 10.4, on: 3.3, tail: 12 },            // a teammate who runs with it, then kicks it
    drums: { half: 6.4, high: 1.7, boost: true, grip: true, law: true, up: 6.5, on: 0, lead: 5, tail: 6 },      // four of them: it skips from one to the next
    cart: { half: 2.2, high: 3.9, boost: true, up: 19.5, on: 22 },                                   // the big one: it blows up, and takes what is near with it
    mortars: { half: 2.3, high: 2.3, boost: true, up: 13.6, on: 9.8 },                                // fireworks: three shells go off under it on the way up
    blimp: { half: 6.8, high: 2.5, boost: true, air: true, law: true, up: 14.3, on: 5.8, lead: 3, tail: 4 },
    returner: { half: 1.1, high: 3.3, men: 1 },                                                    // catches it
    wall: { half: 1.9, high: 5.1, men: 3 },                                                        // bats it down
    sled: { half: 1.4, high: 2.4, face: 0.47 },                                                                // takes its speed
    mud: { half: 4.8, high: 0, flat: true, lead: 3, tail: 3 },                                     // swallows the bounce
    camera: { half: 1.5, high: 1.7, air: true, face: 1.15, body: 0.95 }                                                    // the camera on its wires: knocks it down
  };
  // Where the ball is when it touches it. at: that far past its middle; near, far: no nearer and no farther than this; y: that high; low, high: between these.
  var TOUCH = { punter: { at: 0.24, y: 0.88 }, tramp: { near: -2.3, far: 2.3, y: 1.34 }, cart: { at: -1.55, low: 0.7, high: 3.2 }, mortars: { near: -1.9, far: 1.9, y: 2.12 }, blimp: { near: -6.9, far: 6.9, low: 0, high: 3, air: true } };
  var DRUM = { n: 4, gap: 3.4, top: 1.45, hop: 0.15 }, HOLD = 0.32, CARRY = 11;                     // the drums; how long the wheels hold it, seconds; how far he runs with it
  // His pace, in yards a second, as a man can run: how he sets off, his best, how fast he gets there; and over the last few yards (last) he slows (off) to the pace he kicks at
  var PACE = { from: 7, to: 9, top: 10, up: 8, last: 3.3, off: 16, kick: 7 };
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
  // Where the field runs once it is out of the stadium, and how many yards there are of each place. route.js draws them, laid out
  // to these lengths. BAR: how far down Clinton Street the middle of The Airliner is.
  var LONG = { melrose: 120, clinton: 290, dubuque: 282, pedmall: 276, linn: 250, market: 250, campus: 266, dorms: 304, river: 336, landing: 326, greek: 322, angel: 172, corn: 220, wind: 200, "south": 356, "southbridge": 250, "southgilbert": 231, "southgrove": 208, "park": 322, "heights": 335, "green": 376, "greendodge": 285, "greenjohnson": 225, "goose": 375, "goosebrown": 375, "west": 338, "strip": 290, "strip2": 233, "strip3": 290, "summit": 307, "summitsouth": 247, "summitcottages": 200, "summitwest": 224, "arts": 370, "arts2": 373, "arts3": 322, "arts4": 205, "clinton-1": 193, "clinton-2": 185, "clinton-3": 154, "dubuque-w1": 179, "dubuque-w2": 184, "dubuque-e1": 196, "dubuque-e2": 162, "washington-n1": 188, "washington-n2": 179, "washington-n3": 185, "washington-s1": 147, "washington-s2": 151, "washington-s3": 184, "college-n1": 187, "college-n2": 179, "college-n3": 186, "college-s1": 185, "college-s2": 232, "college-s3": 274, "iowa-s1": 178, "iowa-s2": 182, "linn-w1": 197, "linn-w2": 105, "linn-e1": 119, "linn-w3": 186, "market-n1": 181, "market-n2": 178, "market-n3": 237, "market-s1": 186, "market-s2": 180, "market-s3": 158, "linn-e2": 195, "linn-e3": 195, "gilbert-w2": 86, "gilbert-e2": 94, "linn-w0": 190, "jefferson-n1": 192, "jefferson-n2": 175, "jefferson-s1": 172, "jefferson-s2": 88, "bloomington-n1": 177, "gilbert-e1": 119, "gilbert-w1": 182, "pentacrest": 348, "dorms-1": 370, "dorms-2": 306, "clinton-n": 400, "grand-1": 261, "grand-2": 140, "riverside-w": 271, "hill-1": 298, "hill-2": 192, "mayflower": 227, "courthouse": 191, "clinton-s1": 214, "clinton-s2": 213, "union": 183, "catlett": 193, "halsey": 199, "psi": 267, "college-e": 221, "clinton-g1": 197, "clinton-g2": 202, "clinton-g3": 199, "clinton-g4": 195, "washington-g1": 193, "washington-g2": 196, "washington-g3": 196, "burlington-g": 191, "ellis-1": 221, "ellis-2": 199, "melrose-s": 210, "melrose-n": 145, "hawkins-e": 264, "melrose-p": 298, "melrose-e": 307, "landing-9n": 362, "landing-9s": 399, "landing-2w": 305, "landing-2e": 291, "grand-3": 208, "byington": 171, "river-1": 196, "river-2": 252, "river-3": 224, "river-4": 280 }, BAR = { "clinton-1": 139 };
  // Downtown is the real one, block by block (route.js has what stands on each). A walk is blocks that follow one another; its name is its first.
  var WALKS = [["clinton-1", "clinton-2"], ["dubuque-w1", "dubuque-w2"], ["washington-s2", "washington-s3"], ["college-n1", "college-n2"], ["linn-e1"], ["market-n2"], ["dubuque-e1", "dubuque-e2"], ["iowa-s1", "iowa-s2"], ["washington-n1", "washington-n2"], ["market-s1", "market-s2"], ["linn-w0"], ["jefferson-n1", "jefferson-n2"], ["jefferson-s2", "jefferson-s1"], ["linn-w1", "linn-w2"], ["washington-n3"], ["college-s1", "college-s2"], ["college-s3"], ["linn-e2", "linn-e3"], ["gilbert-w1"], ["market-n3"], ["market-s3"], ["market-n1"], ["linn-w3"], ["college-n3"], ["washington-s1"], ["clinton-3"], ["bloomington-n1"]];
  var GATES = ["hawkins-e", "melrose-s", "melrose-n"];
  var SIGHTS = [["pentacrest"], ["dorms-1", "dorms-2"], ["clinton-n"], ["grand-1"], ["grand-2"], ["riverside-w"], ["hill-1", "hill-2"], ["mayflower"], ["courthouse", "clinton-s1"], ["clinton-s2"], ["union"], ["catlett"], ["halsey"], ["grand-3"], ["byington"], ["angel"], ["river-1", "river-2"], ["river-3"], ["river-4"], ["psi"], ["college-e"], ["clinton-g1", "clinton-g2"], ["clinton-g3", "clinton-g4"], ["washington-g1", "washington-g2"], ["washington-g3"], ["burlington-g"], ["ellis-1"], ["landing-9n"], ["landing-9s"], ["landing-2w"], ["landing-2e"], ["melrose-p"], ["melrose-e"], ["south"], ["southbridge"], ["southgilbert"], ["southgrove"], ["park"], ["heights"], ["green"], ["greendodge"], ["greenjohnson"], ["goose"], ["goosebrown"], ["west"], ["strip"], ["strip2"], ["strip3"], ["summit"], ["summitsouth"], ["summitcottages"], ["summitwest"], ["arts"], ["arts2"], ["arts3", "arts4"]];
  var TOWN = WALKS.map(function (w) { return w[0]; }), OUT = SIGHTS.map(function (w) { return w[0]; }), FAR = ["corn", "wind"];      // downtown, the rest of the city, and beyond it
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function Flight(send, random) { this.send = send || function () {}; this.rnd = random || Math.random; this.reset(); }
  var F = Flight.prototype;
  F.reset = function () {
    var flown = !!this.road && this.z > this.gateEnd - 30, z0 = this.z, S = this.seen = this.seen || {}, n0 = this.nth || 0;      // did the last punt get as far as downtown?
    if (this.road) this.road.forEach(function (e, i) { if (i && z0 > (e.first ? this.gateEnd - 30 : e.a + 0.5 * (e.b - e.a))) S[e.k] = n0; }, this); this.nth = n0 + 1;      // what it came past, and which punt that was
    this.x = 0; this.y = 1.1; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; this.speed = 0; this.t = 0; this.roll = 0; this.turn = 0; this.over = 0;
    this.flying = false; this.rolling = false; this.diving = null; this.grip = null; this.shells = null; this.chain = 0; this.boosts = 0; this.dives = 0; this.clean = 0; this.free = false; this.rookie = this.ease || 0; this.top = 0;
    this.gold = null; this.touch = null; this.hold = null; this.let = null; this.pressed = -9; this.beat = 9; this.beats = 0; this.tapAt = -9; this.missed = false; this.fresh = null; this.tight = false;      // the button: since when it is down, the dive just let go, when it was last pressed and let go; and the landing just made
    this.run = 0; this.hot = false; this.hung = 0; this.landings = 0; this.struck = 0; this.dead = 0;                                       // struck landings in a row, and whether it is alight
    this.last = null; this.lasts = 0; this.gone = false;
    this.obs = []; this.corn = []; this.bodies = []; this.pairs = []; this.wave = null; this.tape = []; this.tapeT = 0;
    this.squad = 100 + this.rnd() * 30;
    this.road = [{ k: "bowl", a: -300, b: 130 + 25 * [this.rnd(), 0.5][n0 < 2 ? 1 : 0], s: 0 }]; this.way = []; this.trip(!flown); this.gateEnd = 1e9;      // the stands of the field that is there when the page opens end where they do in the still pictures of it (hang-time.js, SHOTS)
    this.next = 20 + this.rnd() * 14; this.was = ""; this.dry = 0; this.edge = 0; this.play = []; this.played = ""; this.laidN = 0; this.part = null; this.partEnd = 0; this.taste = {};
    this.prize = 66 + this.rnd() * 26;                   // one big one, always, where a strong kick can reach it and a weak one cannot
    this.gains = 0; this.every = this.every || LINE.every; this.line = this.stand = this.every; this.stands = 0;
    for (var k in THINGS) this.taste[k] = Math.pow(2.4, this.rnd() * 2 - 1);            // and each punt leans its own way: from under half as many of a thing to over twice
    this.up = this.up || { leg: 0, hop: 0, cart: 0, punter: 0, turf: 0 };              // what the player has built, 0 to 1 each: it stays from punt to punt
    this.boots = this.most();                            // last kicks in hand
    this.wide = 0; this.springy = 0; this.slick = 1; this.wet = 0; this.snow = 0;       // the ball's own ways, and the weather's
    this.lay();
  };

  // ---------- the player
  F.launch = function (angle, power, rookie, leg) {    // angle in degrees; power 0 to 1; leg: more than 1 for a big one
    power = Math.max(power, 0.55 * (rookie || 0));
    var v = (LEG.least + LEG.more * clamp(power, 0, 1.1)) * (leg || 1) * (1 + 0.30 * this.up.leg), a = angle * Math.PI / 180;
    this.flying = true; this.rookie = rookie || 0; this.tight = power >= 0.97; this.run = this.tight ? 1 : 0; this.vy = Math.sin(a) * v; this.vz = Math.max(3, Math.cos(a) * v); this.speed = this.vz; this.over = 0;
  };
  // How long until it is next on the grass.
  F.toGrass = function () { var h = Math.max(0, this.y - LO); return (this.vy + Math.sqrt(this.vy * this.vy + 2 * G * h)) / G; };
  F.most = function () { return this.up.punter >= 0.3 ? 2 : 1; };      // how many last kicks he can have in hand
  // How far before the middle of a thing, and how far past it, the ball may be and still meet it. What helps is generous, on the near side above all: from there the ball runs on into it.
  F.near = function (o) { var T = THINGS[o.kind]; return (T.face || T.half) + (T.boost ? DV.short + 0.8 * this.rookie + this.wide + (o.kind === "tramp" ? 2 * this.up.hop : 0) : 0); };
  F.past = function (o) { var T = THINGS[o.kind]; return T.half + (T.boost ? DV.long + 0.5 * this.rookie + this.wide + (o.kind === "tramp" ? 2 * this.up.hop : 0) : 0); };
  // The ball picks the next thing worth landing on and goes straight to it.
  F.home = function () {
    var i, o, best = null, T, keep;
    if (!this.flying || this.grip || this.last && this.last.o) return false;
    for (i = 0; i < this.obs.length; i++) { o = this.obs[i]; if (o.done || !THINGS[o.kind].boost || THINGS[o.kind].air || o.z < this.z + 7 || o.z > this.z + 130) continue; if (!best || o.z < best.z) best = o; }
    if (!best) return false;
    keep = Math.max(this.vz, 17); this.y = Math.max(this.y, 1.4); this.rolling = false;
    var to = best.z - (best.kind === "drums" ? DRUM.gap * (DRUM.n - 1) / 2 : 0) - this.z; if (to < 5) to = best.z - this.z;      // the first of the drums, if there is still room to get down to it
    T = Math.max((this.y - LO) / 30, to / 62); this.shells = null; this.diving = { vz: keep, home: best }; this.vz = to / T; this.vy = -(this.y - LO) / T; this.send("lock", best);
    return true;
  };

  // Down, for as long as the button is held. It starts with the first press after a landing that is not still part of that landing, and what it would land on next to its way it is brought onto.
  F.canDive = function () { return this.flying && !this.burning && !this.grip && !this.touch && !this.last && !this.diving && !this.rolling && this.t >= DV.first && !(this.fresh && this.t - this.fresh.t < DV.rest); };
  F.plunge = function () {
    var a = this.aim(), g = this.gold, q, r;
    if (g && !good(a.o) && this.t >= g.t && this.t - g.t < DV.grace && !g.o.done && g.to > this.z + 1) { r = clamp((g.to - this.z) / (a.z - this.z), 0.60, 1.15); q = this.path(true, 0, this.vz * r); if (q.o === g.o) { a = q; a.v = this.vz * r; a.help = true; } }      // seen gold and pressed at once: he gets it
    this.shells = null; this.dives += 1; this.let = null; this.diving = { vz: this.vz, by: true, from: this.y, at: this.t, to: a.help ? a.o : null, z: a.z, v: a.v }; this.vy -= DV.snap; this.turn = 0; this.over = 0; this.send("plunge", { y: this.y, aim: a });
  };
  // Let go. In the air it flies on as it is; at the landing it is a strike. ago: seconds since the last landing by the clock on the wall, because the stop at a landing holds up the flight's own.
  F.letGo = function (ago, lag) {
    var h = this.hold, d = this.diving, t = this.t - (lag || 0), short, e; if (!h) return ""; this.hold = null; if (!this.flying || this.last) return "";
    if (ago === undefined) ago = this.fresh ? this.t - this.fresh.t : 9; short = t - h.t < ST.tap; if (h.drum && (short || this.beats >= ST.beats)) { if (d && d.by) { this.diving = null; this.vz = Math.min(this.vz, d.vz); } return "drum"; }
    if (this.fresh && !this.fresh.used && h.t <= this.fresh.t + 1e-6 && ago <= ST.late * this.quick()) { e = short ? Math.min(Math.max(0, ago), Math.max(0, this.fresh.t - h.t)) : Math.max(0, ago); this.late(e); return "strike"; }      // it was held as it landed
    if (d && d.by) { this.let = { d: d, t: this.t }; this.diving = null; this.vz = Math.min(this.vz, d.vz); }
    if (this.grip || this.rolling || this.burning) return ""; this.tapAt = t; return "free";
  };
  // The button is taken from him (the game is paused, the window is left): the ball flies on, and nothing is struck.
  F.drop = function () { var d = this.diving; this.hold = this.let = null; this.tapAt = -9; if (d && d.by) { this.diving = null; this.vz = Math.min(this.vz, d.vz); } };
  // The longer the ball is up, the nearer the moment a strike has to be: 1 to begin with, down to half.
  F.quick = function () { return Math.max(RAMP.least, 1 / (1 + RAMP.quick * this.hard())); };
  F.early = function () { return ST.early * Math.max(0.65, this.quick()); };
  F.easy = function () { return AIR.easy * (1 + RAMP.top * this.up.leg) * (this.hot ? FIRE.easy : 1); };      // how fast it goes without the air minding
  F.dragNow = function (v) { var u = (v === undefined ? this.vz : v) / this.easy(); return (this.tight ? AIR.tight : AIR.drag) * (u > 1 ? u * u : 1); };
  // Where it comes down: { z, y, t, o }, t seconds from now. dive: if it were driven down from now on; otherwise as it is already going. o is nothing on plain grass. v: if it were going that fast.
  F.path = function (dive, far, fast) {
    var z = this.z, y = this.y, T, d = dive || !!(this.diving && this.diving.by), home = this.diving && !this.diving.by, v = fast || this.vz, w = dive && !this.diving ? this.vy - DV.snap : this.vy, dt = 1 / 90, i, o, t = 0, n, m = Math.ceil((far || 5) / dt), pz, u;
    if (this.touch) return { z: this.touch.z1, y: this.touch.y1, t: this.touch.T - this.touch.t, o: this.touch.o };
    if (this.rolling) return { z: z, y: LO, t: 0, o: null };
    for (n = 0; n < m && (y > LO || w > 0); n++) {
      pz = z; if (!home) w = d ? Math.max(-DV.most, w - (G + DV.pull) * dt) : w - G * dt; y = Math.max(LO, y + w * dt); if (!d && !home) { v *= Math.exp(-this.dragNow(v) * dt); if (this.blown) v = Math.max(v, Math.min(this.easy() * 1.15, v + 4 * dt)); } z += v * dt; t += dt;
      for (i = 0; i < this.obs.length; i++) {
        o = this.obs[i]; if (o.z > z + 14) break; T = THINGS[o.kind]; if (o.done || z < o.z - this.near(o) || pz > o.z + this.past(o)) continue;
        if (o.kind === "blimp" ? w < 4 && Math.pow((z - o.z) / this.near(o), 2) + Math.pow((y - o.y) / (T.high + 0.35), 2) < 1 : T.air ? Math.abs(y - o.y) < T.high : T.flat ? y <= LO : o.kind === "tramp" ? w < 0 && y <= T.high : o.kind === "returner" && w > 1.3 && !d ? false : y < T.high) { u = this.reach(o, z, y, v); return { z: u.z, y: u.y, t: t + u.T, o: o }; }
      }
    }
    return { z: z, y: LO, t: t, o: null, far: n >= m };
  };
  // Where a dive begun now would land: the same, and v, how fast it would go there. help: it would just miss something worth landing on, and is brought onto it.
  function good(o) { return !!o && (THINGS[o.kind].boost || THINGS[o.kind].men === 1); }
  F.aim = function () { var a = this.look(); if (good(a.o)) this.gold = { o: a.o, to: a.z, t: this.t }; return a; };      // gold: the last good thing it would have come down on, where, and when that was
  F.look = function () {
    var p = this.path(true), find = lerp(DV.find[0], DV.find[1], this.rookie), bend = lerp(DV.bend[0], DV.bend[1], this.rookie), i, o, T, d, lo, hi, best = null, to = 0, q; p.v = this.vz; p.help = false;
    if (p.far || p.t < 0.05 || p.o && (THINGS[p.o.kind].boost || THINGS[p.o.kind].men === 1)) return p;
    for (i = 0; i < this.obs.length; i++) {
      o = this.obs[i]; T = THINGS[o.kind]; if (o.z > p.z + 16) break; if (o.done || !T.boost || T.air || o.z < this.z) continue;
      lo = o.z - this.near(o) + 0.5; hi = o.z + this.past(o) - 0.5; d = p.z < lo ? lo - p.z : p.z - hi; if (d < find) { find = Math.max(0, d); best = o; to = p.z < lo ? lo : Math.min(p.z, hi); }
    }
    if (!best || to <= this.z) return p; q = this.path(true, 0, this.vz * clamp((to - this.z) / (p.z - this.z), 1 - bend, 1 + bend)); if (q.o !== best) return p;
    q.v = this.vz * clamp((to - this.z) / (p.z - this.z), 1 - bend, 1 + bend); q.help = true; return q;
  };
  // How soon it lands, if that is soon; 9 if not.
  F.due = function () { var p; if (!this.flying || this.grip || this.rolling || this.last) return 9; p = this.path(false, ST.early + 0.05); return p.far ? 9 : p.t; };
  // The button goes down. If a teammate is on his way to a dying ball it is his kick; if the ball has only just landed it is a strike, a little late; and from then on it drives the ball down (step).
  // ago: seconds since the last landing by the clock on the wall. lag: how late a press reaches us.
  F.press = function (ago, lag) {
    var L = this.last, t = this.t - (lag || 0), drum; if (!this.flying) return "";
    if (L) { if (L.t < LAST.deaf || L.tap !== undefined) return ""; L.tap = L.t - (lag || 0); return "last"; }
    if (this.burning) return "";                            // the rocket has it: nothing to drive down
    if (ago === undefined) ago = this.fresh ? this.t - this.fresh.t : 9;
    drum = t - this.pressed; this.beats = drum < ST.slow && Math.abs(drum - this.beat) < ST.even ? this.beats + 1 : 0; this.beat = drum; drum = drum < ST.drum || this.beats >= ST.beats; this.pressed = t;      // beats: how many times running he has pressed at the same even pace, without waiting for the ball
    this.tapAt = -9; this.hold = { t: t, drum: drum };
    if (!drum && this.fresh && !this.fresh.used && ago <= ST.late * this.quick()) { this.late(Math.max(0, ago)); return "strike"; }
    return "hold";
  };
  // How good the strike at this landing was: 2 dead on, 1 clean, 0 not there. Asked once, at the landing. missed: he let go just too soon.
  F.grade = function () { var e = (this.t - this.tapAt) / this.quick(); this.tapAt = -9; this.missed = e > ST.clean && e < 0.45; return e <= ST.dead ? 2 : e <= ST.clean ? 1 : 0; };
  // The dive it has come down with, if it was driven down: it is that too if he let go only just before.
  F.dove = function () { var l = this.let; return this.diving || (l && this.t - l.t <= 0.18 ? l.d : null); };
  // A landing. If the button is still down the strike may be yet to come, so what has been struck in a row waits for it (step).
  F.landed = function (g, what, how) {
    this.landings += 1; if (this.landings === 1) this.hung = this.t; this.let = null;
    this.fresh = { t: this.t, used: g > 0 || this.missed, what: what, run: this.run, hot: this.hot, how: how || null, wait: !g && !!this.hold && !this.missed }; if (this.hold) this.hold.spent = true; this.tight = g > 1;
    if (!this.fresh.wait) this.streak(g, what); this.send("strike", { g: g, what: what, early: this.missed, held: this.fresh.wait });
  };
  // Gold keeps what has been struck in a row, however it was landed on. Anything else that is not struck ends it.
  F.streak = function (g, what) {
    if (!g) { if (what === "boost") return; this.run = 0; if (this.hot) { this.hot = false; this.send("cool", null); } return; }
    this.struck += 1; if (g > 1) this.dead += 1;
    this.heat(g);
  };
  F.heat = function (n) { this.run = Math.min(FIRE.at, this.run + n); if (this.run >= FIRE.at - Math.round(2 * this.rookie) && !this.hot) { this.hot = true; this.lit = this.t; this.send("fire", null); } };
  // A strike just after the landing, e seconds off: the ball is given what it would have been given at once.
  F.late = function (e) {
    if (this.diving && this.diving.home) return;           // the lock-on has it, and nothing pulls it down on that way: struck upward now it would climb for ever
    var q = this.fresh, g = e / this.quick() <= ST.dead ? 2 : 1, s = this.t - q.t; q.used = true; q.wait = false; this.tight = g > 1;
    if (q.what === "boost") { if (this.grip) { this.grip.k *= ST.lift[g] / ST.lift[0]; this.grip.q = g; } else if (q.how) { this.sentOn(q.how, g); this.vy -= G * s; } }
    else if (q.what === "grass") { this.skips(q.how, g); if (!this.rolling) this.vy -= G * s; }
    else if (q.what === "red") this.vz *= 1 + 0.6 * ST.hurt[g];
    this.speed = this.vz; this.streak(g, q.what); this.send("strike", { g: g, what: q.what, late: true });
  };

  // ---------- the last kick. When it has all but stopped, or a returner has it, a teammate gets there. A press as he does, and it is off again.
  F.lastOn = function (o) { var n = LAST.near * Math.pow(LAST.less, this.lasts); this.hold = this.let = null; this.last = { t: 0, T: LAST.secs, near: Math.max(LAST.least, n) * (1 + 0.5 * this.rookie + 0.4 * this.up.punter), o: o || null }; this.boots -= 1; this.lasts += 1; this.send("last", this.last); };
  F.lastStep = function (dt) {
    var L = this.last, e, w, sw, i; L.t += dt;
    if (L.tap !== undefined && L.t >= Math.max(L.T, L.tap)) {
      e = Math.abs(L.tap - L.T); if (e <= L.near) {
        sw = e <= L.near * LAST.dead; w = (L.o ? LAST.hands : LAST.roll)[sw ? 1 : 0]; this.last = null; this.rolling = false; this.diving = this.grip = this.shells = this.touch = null; this.y = Math.max(this.y, LO + 0.05);
        if (L.o) { L.o.caught = false; L.o.done = true; L.o.t = 0; this.fling(L.o); }
        i = 1 + 0.25 * this.up.leg; this.vy = w[0] * i; this.vz = Math.min(AIR.topZ, w[1] * i); this.speed = this.vz; this.chain = 0; this.tight = sw; this.hold = this.let = this.fresh = null; this.tapAt = -9; this.streak(sw ? 2 : 1); this.send("saved", { o: L.o, dead: sw }); return false;
      }
      L.off = L.tap - L.T; 
    }
    if (L.t > L.T + L.near + 0.02 || L.off !== undefined) { this.last = null; if (L.o) { this.send("caught", L.o); return true; } this.gone = true; }
    return false;
  };

  // ---------- one step. opt: fire (goes through what would stop it), burn (the rocket is lit), wind (blowing from behind), reach, vortex
  F.step = function (dt, opt) {
    var pz = this.z, py = this.y, i, o; opt = opt || {}; this.wasY = this.vy; this.wasZ = this.vz;
    if (!this.flying) return;
    this.t += dt; if (this.fresh && this.fresh.wait && this.t - this.fresh.t > ST.late) { this.fresh.wait = false; this.fresh.used = true; this.streak(0, this.fresh.what); }      // held right through the landing: no strike
    this.burning = opt.burn > 0; this.blown = opt.wind > 0; if (this.gone && !this.rolling) this.gone = false;      // sent on again after a missed last kick: a kick still in hand counts
    if (!(this.last && this.last.o)) this.taping(dt);      // while he has it the tape stands still, or a rewind has nothing to wind back
    if (this.last && this.last.o) { if (this.lastStep(dt)) return; if (this.wave) this.waveStep(dt); this.bodyStep(dt); this.jog(dt); return; }      // he has it in his arms
    if (this.touch) { this.touchStep(dt, opt); return; }
    if (this.grip) { this.gripStep(dt); if (this.z > this.line) this.gain(); if (this.wave) this.waveStep(dt); this.bodyStep(dt); this.pickUp(dt, opt); this.jog(dt); this.tidy(); this.lay(); return; }
    var burn = opt.burn > 0, tough = burn || opt.fire || this.free || this.hot; if (this.hold && !this.hold.spent && this.canDive()) this.plunge();
    if (burn) { this.diving = null; this.rolling = false; this.vz = Math.max(this.vz, Math.min(50, this.vz + 22 * dt)); this.vy = lerp(this.vy, clamp((6.5 - this.y) * 1.2, -6, 8.5), Math.min(1, dt * 3.5)); }
    else if (this.rolling) {
      i = AIR.roll * this.slick * (1 - 0.3 * this.up.turf) * (1 - 0.35 * this.wet + 0.4 * this.snow) * (opt.wind > 0 ? 0.15 : 1); this.vz = Math.max(0, this.vz - i * dt);
      if (!this.last && !this.gone && this.boots > 0 && (this.vz - 0.7) / i < LAST.secs + 0.12) this.lastOn(null);
    } else if (!this.diving) { this.vy -= G * dt; this.vz *= Math.exp(-this.dragNow() * dt); } else if (this.diving.by) { this.vy = Math.max(-DV.most, this.vy - (G + DV.pull) * dt); this.vz = lerp(this.vz, this.diving.v, Math.min(1, dt * 40)); }
    if (opt.wind > 0 && !this.diving) this.vz = Math.max(this.vz, Math.min(this.easy() * 1.15, this.vz + 4 * dt));
    this.z += this.vz * dt; this.y = this.rolling ? LO : this.y + this.vy * dt; this.speed = this.vz; this.top = Math.max(this.top, this.y);
    this.roll += dt * 16; this.over += this.turn * dt; if (this.rolling) { if (this.vz > 2.2) this.turn = this.vz / 0.55; else this.settle(dt); }
    var grass = !this.rolling && this.y <= LO; this.chase(dt); if (this.shells) this.shellStep(dt);
    for (i = 0; i < this.obs.length; i++) {
      o = this.obs[i]; if (o.leap !== undefined) o.leap += dt; if (o.done) { o.t += dt; continue; }
      if (o.z > this.z + 16) break;
      if (this.meets(o, pz, py, grass)) { this.upTo(o, pz, py); if (this.toward(o)) return; if (this.meet(o, tough)) return; grass = false; }
      else if (THINGS[o.kind].men && pz < o.z && this.z >= o.z && this.y < THINGS[o.kind].high + 2.4 && !burn) { o.leap = 0; this.send("close", o); }      // over their fingertips
    }
    if (grass) this.land();
    if (this.z > this.line) this.gain();
    if (this.last && !this.rolling && !this.last.o) { this.last = null; this.boots += 1; this.lasts -= 1; }      // something else got to it first
    if (this.last) { this.lastStep(dt); if (this.vz < 0.7) this.vz = this.speed = 0; }
    if (this.rolling && this.vz < 0.7 && !this.last && !this.gone && this.boots > 0) { this.lastOn(null); this.vz = this.speed = 0; }      // stopped dead in one step (a sled, the mud): he still comes
    if (this.rolling && this.vz < 0.7 && !this.last) { this.vz = this.speed = 0; this.flying = false; this.send("down", null); return; }
    if (this.wave) this.waveStep(dt);
    this.bodyStep(dt); this.pickUp(dt, opt); this.jog(dt); this.tidy(); this.lay();
  };
  // Too slow to go over its nose again, it falls back on its side and rocks there until it is still.
  F.settle = function (dt) { var to = Math.round(this.over / Math.PI) * Math.PI; this.turn += ((to - this.over) * 70 - this.turn * 4) * dt; };
  F.meets = function (o, pz, py, grass) {
    var T = THINGS[o.kind];
    if (this.z < o.z - this.near(o) || pz > o.z + this.past(o)) return false;
    if (o.kind === "blimp") { var a = (this.z - o.z) / this.near(o), b = (this.y - o.y) / (T.high + 0.35); return this.vy < 4 && a * a + b * b < 1; }      // on its way up the ball goes by in front of it
    if (T.air) return Math.abs(this.y - o.y) < T.high;
    if (o.kind === "tramp") return this.rolling || this.vy < 0 && Math.min(this.y, py) <= T.high;
    if (T.flat) return grass || this.rolling;
    if (o.kind === "returner" && this.vy > 1.3 && !this.rolling && !this.diving) return false;      // he can only get under one that is coming down
    return Math.min(this.y, py) < T.high;
  };
  // What stops it stops it at its front, however far one step would have carried it, and what hangs in the air at the height it hangs.
  F.upTo = function (o, pz, py) {
    var T = THINGS[o.kind], a = o.z - T.face; if (!T.face) return;
    if (pz < a && this.z > a) { this.y = Math.max(LO, lerp(py, this.y, (a - pz) / (this.z - pz))); this.z = a; }
    if (T.air) this.y = clamp(this.y, o.y - T.body, o.y + T.body);
  };
  // Where the two touch, and how long the ball takes from here to there: { z, y, T }.
  F.reach = function (o, z, y, v) {
    var A = TOUCH[o.kind], z1, y1; if (!A) return { z: z, y: y, T: 0 };
    z1 = Math.max(z, A.at !== undefined ? o.z + A.at : clamp(z, o.z + A.near, o.z + A.far)); y1 = A.y !== undefined ? A.y : A.air ? clamp(y, o.y + A.low, o.y + A.high) : clamp(y, A.low, A.high);
    return { z: z1, y: y1, T: Math.min(0.15, Math.max((z1 - z) / Math.max(v, 16), Math.abs(y1 - y) / 40)) };
  };
  // It has it: straight to where they touch, at the speed it was going, and only then does it send the ball on.
  F.toward = function (o) {
    var u = this.reach(o, this.z, this.y, this.vz); if (u.T < 1 / 240) { this.z = u.z; this.y = u.y; return false; }
    this.touch = { o: o, t: 0, T: u.T, z0: this.z, y0: this.y, z1: u.z, y1: u.y }; this.rolling = false; return true;
  };
  F.touchStep = function (dt, opt) {
    var u = this.touch, i; u.t += dt; i = Math.min(1, u.t / u.T); this.z = lerp(u.z0, u.z1, i); this.y = lerp(u.y0, u.y1, i); this.chase(dt); if (this.wave) this.waveStep(dt); this.bodyStep(dt); this.pickUp(dt, opt); this.jog(dt);
    if (u.o.kind === "punter" && !u.o.spare) u.o.z = Math.max(u.o.z, this.z - 0.24);      // he steps up to one that is going past him
    if (i >= 1) { this.touch = null; this.meet(u.o, opt.burn > 0 || opt.fire || this.free || this.hot); }
    this.tidy(); this.lay();
  };
  // Where a perfect kick at this angle would first come down, on an empty field: what the marker on the tee's strip shows.
  F.firstDown = function (angle, power, leg) {
    var v = (LEG.least + LEG.more * power) * (leg || 1) * (1 + 0.30 * this.up.leg), a = angle * Math.PI / 180, y = 1.1, z = 0, vy = Math.sin(a) * v, vz = Math.max(3, Math.cos(a) * v), dt = 1 / 60;
    for (var i = 0; i < 900 && (y > LO || vy > 0); i++) { vy -= G * dt; vz *= Math.exp(-AIR.tight * dt); y += vy * dt; z += vz * dt; }
    return z;
  };
  F.lift = function (o) { var k = o.kind; return 1 + (k === "tramp" || k === "drums" || k === "blimp" ? 0.40 * this.up.hop : k === "punter" || k === "runner" ? 0.25 * this.up.leg : k === "cart" || k === "mortars" ? 0.35 * this.up.cart : 0); };      // what has been built makes its own things stronger
  F.topZ = function () { return AIR.topZ; };
  // Returns true when the punt is over.
  F.meet = function (o, tough) {
    var T = THINGS[o.kind], d = this.dove(), was = d ? d.vz : this.vz, k, i, q;
    if (T.boost) {
      o.done = true; o.t = 0; this.diving = null; this.rolling = false; this.boosts += 1; this.chain += 1; this.shells = null;
      o.dive = 0; o.grade = q = d && d.home ? 2 : this.grade(); o.hard = Math.abs(this.vy); k = (1 + RAMP.link * Math.min(5, this.chain - 1)) * this.lift(o) * (T.law ? LAW.base + LAW.per * Math.min(DV.most, o.hard) : LAW.own[d ? 1 : 0]);
      if (d && (d.by || d.home)) { o.dive = 1; this.clean += 1; }
      this.turn = o.kind === "tramp" || o.kind === "blimp" ? 9 : 0; this.over = 0;
      if (T.grip) {
        i = o.kind === "drums" ? clamp(Math.round((this.z - o.z) / DRUM.gap + (DRUM.n - 1) / 2), 0, DRUM.n - 1) : 0;
        this.grip = { o: o, k: k * ST.lift[q], q: q, t: 0, was: Math.max(was, 8.5), i: i, n: 0, from: o.z, v: clamp(was * 0.7, PACE.from, PACE.to), z: this.z, y: this.y }; if (o.kind === "drums") o.hit = [];
        this.landed(q, "boost"); this.send("boost", { o: o, chain: this.chain, g: q }); if (o.kind === "drums") this.drum(); return false;
      }
      i = { T: T, k: k, was: was, on: T.on + (T.law ? 6.5 * this.up.hop : 0) }; this.sentOn(i, q); this.y = Math.max(this.y, T.air ? o.y : LO + 0.05);
      if (o.kind === "cart" && !this.wave) this.wave = { x: 0, z: o.z, r: 2, max: 21 + 60 * this.up.cart, n: 0, quiet: true };
      if (o.kind === "mortars") this.shells = { n: 3, t: 0.55, k: k / LAW.own[1] };
      this.landed(q, "boost", i); if (o.kind === "cart" || o.kind === "mortars") this.heat(Math.round(2 * this.up.cart)); this.send("boost", { o: o, chain: this.chain, g: q }); return false;
    }
    if (tough && this.hot && !this.free) this.spend();   // alight, it goes straight through the next thing in its way, and that puts it out
    else if (!tough) { q = this.grade(); k = ST.hurt[q]; }      // a strike takes some of the harm out of whatever it hits
    if (T.flat) {                                        // mud. Low and fast, it skims off; anything else goes in up to the laces
      o.done = true; o.t = 0; o.at = this.z; this.diving = null; i = Math.abs(this.vy); this.y = LO;
      if (tough || (was > 21.5 && i < was * 0.52)) { this.rolling = false; this.vz = was * 0.95; this.vy = Math.max(5.2, i * 0.62); this.speed = this.vz; if (!tough) this.landed(q, "skim"); this.send("skim", o); return false; }
      this.vz = was * lerp(0.56, 1, k); this.vy = Math.max(this.rolling ? 0 : 4.6, i * lerp(0.36, 0.66, k)); this.chain = 0; this.speed = this.vz; this.landed(q, "red"); this.send("plug", { o: o, hard: i }); return false;
    }
    if (tough) { o.done = true; o.t = 0; if (T.men) this.fling(o); if (d) this.diving = null; this.vz = Math.min(AIR.topZ, was + 2); if (!T.air) this.vy = Math.max(this.vy, 9.8); this.y = Math.max(this.y, LO + 0.05); this.send("smash", o); return false; }
    if (T.air) { o.done = true; o.t = 0; this.diving = null; this.landed(q, "red"); this.vz = was * lerp(0.58, 1, k); this.vy = Math.min(this.vy, 0) * 0.4 - 3.2; this.speed = this.vz; this.chain = 0; this.shells = null; this.turn = -9; this.send("clank", o); return false; }
    if (o.kind === "sled") {
      o.done = true; o.t = 0; this.diving = null; this.vz = was * lerp(0.54, 1, k); this.speed = this.vz; if (!this.rolling) this.vy = Math.max(5.8 + 4 * k, Math.abs(this.vy) * 0.4); this.landed(q, "red"); this.y = Math.max(this.y, LO + 0.05); this.chain = 0; this.turn = -7;
      this.send("thud", o); return false;
    }
    if (d && d.by && T.men === 1) {                      // dived on: he never gets his hands up
      o.done = true; o.t = 0; this.fling(o); this.diving = null; this.vz = was * 0.98; this.speed = this.vz; this.vy = 13.6; this.y = Math.max(this.y, LO + 0.05); this.clean += 1;
      this.landed(Math.max(1, q), "man"); this.send("truck", o); return false;
    }
    if (was > HOT) {                                     // too hot to handle: they go down with it, and it goes on, slower
      o.done = true; o.t = 0; this.fling(o); this.diving = null; this.rolling = false; this.vz = was * (T.men > 1 ? 0.78 : 0.7); this.speed = this.vz; this.vy = Math.max(7.2, Math.abs(this.vy) * 0.55); this.y = Math.max(this.y, LO + 0.05); this.chain = 0;
      this.landed(q, "man"); this.send("truck", o); return false;
    }
    if (q) {                                             // struck as it gets to him: it is through his hands and gone
      o.done = true; o.t = 0; this.fling(o, q > 1 || T.men > 1 ? 1 : 0.55); this.diving = null; this.rolling = false; this.vz = was * ST.man[q]; this.speed = this.vz; this.vy = ST.off[q]; this.y = Math.max(this.y, LO + 0.05); this.chain = 0;
      this.landed(q, "man"); this.send("truck", o); return false;
    }
    if (T.men > 1) {                                     // six hands go up, and it comes straight down
      o.done = true; o.t = 0; o.swat = true; this.diving = null; this.shells = null; this.vz = was * 0.48; this.vy = this.rolling ? 0 : -9; this.speed = this.vz; this.chain = 0; this.turn = -8; this.landed(0, "red"); this.send("blocked", o); return false;
    }
    this.diving = null; this.shells = null; this.z = o.z - 0.55; this.y = clamp(this.y, 1, 2.3); this.chain = 0; o.caught = true; this.streak(0); this.hold = this.let = null;
    if (this.last && !this.last.o) { this.last = null; this.boots += 1; this.lasts -= 1; }      // he was already on his way
    if (!this.gone && this.boots > 0) { this.vz = this.vy = this.speed = 0; this.lastOn(o); return true; }      // not over yet: somebody is on his way to him
    this.send("caught", o); return true;
  };
  // How it leaves what sends it on: h, what it hit and how; g, how it was struck.
  F.sentOn = function (h, g) { var k = h.k * ST.lift[g]; this.vy = Math.min(AIR.topY, h.T.up * k); this.vz = Math.min(this.topZ(), Math.max(h.was, 8.5) + h.on * k * ST.push[g] * (this.hot ? FIRE.on : 1)); this.speed = this.vz; };
  F.spend = function () { if (this.t - this.lit < FIRE.least) return; this.hot = false; this.run = this.ember || FIRE.keep; this.send("spent", null); };
  // While something has hold of the ball: the wheels, the drums, or a teammate on the run.
  F.gripStep = function (dt) {
    var g = this.grip, o = g.o, i, q, u; g.t += dt; o.t += dt; this.roll += dt * 8;
    if (o.hit) for (i = 0; i < DRUM.n; i++) if (o.hit[i] !== undefined) o.hit[i] += dt;
    if (o.kind === "machine") {
      u = Math.min(1, g.t / 0.10); this.z = lerp(g.z, o.z, u); this.y = lerp(g.y, 1.86, u); this.vz = this.vy = 0; this.speed = g.was;
      if (u >= 1 && !g.got) { g.got = true; this.send("got", { o: o }); }
      if (g.t >= HOLD) { this.y = 2.0; this.off(0, 0); }
    } else if (o.kind === "drums") {
      u = Math.min(1, g.t / g.T); this.z = lerp(g.z, g.to, u); this.y = DRUM.top + LO + 5.2 * u * (1 - u); this.vz = (g.to - g.z) / g.T; this.vy = 0; this.speed = this.vz;
      if (u >= 1) { g.i += 1; this.drum(); }
    } else {
      u = g.from + CARRY - this.z; g.v = u < PACE.last ? Math.max(PACE.kick, g.v - PACE.off * dt) : Math.min(PACE.top, g.v + PACE.up * dt); i = (g.v * g.v - PACE.kick * PACE.kick) / 2 / PACE.off; g.left = u <= i ? (g.v - Math.sqrt(Math.max(0, g.v * g.v - 2 * PACE.off * u))) / PACE.off : (g.v - PACE.kick) / PACE.off + (u - i) / PACE.kick;      // left: how long until he kicks it, once he is slowing
       u = Math.min(1, g.t / 0.16); this.z += g.v * dt; if (g.gap === undefined) g.gap = o.z - this.z + g.v * dt; o.z = g.gap > -0.25 ? Math.max(o.z, this.z - 0.25) : this.z + lerp(g.gap, -0.25, u); o.ph += g.v * dt * 0.62; this.y = lerp(g.y, 1.62, u); this.vz = g.v; this.vy = 0; this.speed = g.v;
      for (i = 0; i < (o.foes || []).length; i++) { q = o.foes[i]; if (q.t) q.t += dt; else if (this.z > q.z - 3.4) { q.t = 0.001; this.send("dive", q); } }
      if (u >= 1 && !g.got && o.z < this.z - 0.24) { g.got = true; this.send("got", { o: o }); }      // he has it when it gets to him
      if (this.z > g.from + CARRY) { this.y = 1.0; this.off(0, 0); }
    }
    this.top = Math.max(this.top, this.y);
  };
  F.drum = function () {                                 // on the skin of one: on to the next, or off the last
    var g = this.grip, o = g.o, mid = (DRUM.n - 1) / 2; g.n += 1; o.hit[g.i] = 0; this.y = DRUM.top + LO; this.z = o.z + (g.i - mid) * DRUM.gap; this.send("drum", { o: o, i: g.i, n: g.n });
    if (g.i >= DRUM.n - 1) { this.off(3 * (g.n - 1), 2.1 * g.n); return; }
    g.t = 0; g.z = this.z; g.to = this.z + DRUM.gap; g.T = DRUM.gap / clamp(g.was, 13, 21);
  };
  F.off = function (up, on) {                            // and away
    var g = this.grip, T = THINGS[g.o.kind], k = g.k; this.grip = null; this.fresh = null; this.vy = Math.min(AIR.topY, (T.up + up) * k); this.vz = Math.min(this.topZ(), g.was + (T.on + on + (T.law ? 6.5 * this.up.hop : 0)) * Math.min(k, 1.35) * ST.push[g.q || 0] * (this.hot ? FIRE.on : 1)); this.speed = this.vz;
    this.send("off", { o: g.o, n: g.n });
  };
  F.shellStep = function (dt) {                          // the fireworks go off under it, one after another
    var s = this.shells; if (this.rolling) { this.shells = null; return; }
    s.t -= dt; if (s.t > 0) return;
    s.t = 0.50; s.n -= 1; this.vy = Math.min(AIR.topY, Math.max(this.vy, 2) + 4.9 * s.k); this.vz = Math.min(AIR.topZ, this.vz + 3.3 * s.k); this.send("shell", { n: 3 - s.n }); if (s.n <= 0) this.shells = null;
  };
  // A returner reads the ball in the air and runs to get under it: a few yards either way, no more.
  F.chase = function (dt) {
    var far = (5 + RAMP.run * this.hard()) * (1 - 0.7 * this.rookie), q = this.toGrass(), k = this.dragNow(), to = this.z + this.vz * (1 - Math.exp(-k * q)) / k, i, o, v;      // he goes to where it will come down
    for (i = 0; i < this.obs.length; i++) {
      o = this.obs[i]; if (o.kind !== "returner" || o.done || o.z < this.z) continue; if (o.z > this.z + 60) break;
      if (o.home === undefined) { o.home = o.z; o.v = 0; }
      v = this.vy < 4 && !this.rolling && !this.diving && Math.abs(to - o.home) < 24 ? clamp((clamp(to, o.home - far, o.home + far) - o.z) * 2, -5, 5) : 0;
      o.v = lerp(o.v, v, Math.min(1, dt * 4.5)); o.z += o.v * dt; o.ph += Math.abs(o.v) * dt * 0.95;
    }
  };
  F.land = function () {                               // plain grass. Driven down and let go well before it lands, it bounces as if it had only fallen from where the dive began
    var d = this.dove(), l = this.let, hard = l && !d ? Math.min(Math.abs(this.vy), Math.sqrt(2 * G * Math.max(0, l.d.from - LO)) + 2) : Math.abs(this.vy), g = this.grade(), h = { by: !!(d && d.by), home: !!(d && !d.by), from: d && d.by ? d.from : 0, hard: hard, vz: d ? d.vz : this.vz }; this.y = LO; this.chain = 0; this.diving = null; this.turn = 6 + this.rnd() * 9;
    this.skips(h, g); this.landed(g, "grass", h); this.send("bounce", { hard: hard, dive: h.by, g: g });
  };
  // How it leaves plain grass. Driven into it, it loses speed, and struck well it loses little and skips on like a stone off water.
  F.skips = function (h, g) {
    var u = 0.6 * this.up.turf; this.rolling = false;
    if (h.by || h.home) { this.vy = h.by ? Math.min(9, 5.2 + h.from * 0.13) + 2.1 * g : 7.8; this.vz = h.vz * lerp(ST.save[g], ST.save[2], u); this.vy *= clamp(this.vz / 10.4, 0.3, 1); }
    else { this.vy = h.hard * (AIR.bounce + lerp(ST.hop[g], ST.hop[2], u) + this.springy - 0.05 * this.wet - 0.09 * this.snow); this.vz = h.vz * (AIR.keep + lerp(ST.keep[g], ST.keep[2], u) + 0.04 * this.wet); }
    if (this.vy < 3.3) { this.vy = 0; this.rolling = true; } this.speed = this.vz;
  };
  // Past the line to gain: a last kick back in hand, and the next line is farther on.
  F.gain = function () {
    var z = this.line; this.gains += 1; this.line += this.gap(this.gains); this.gone = false; this.boots = Math.min(this.most(), this.boots + 1); this.send("line", { n: this.gains, z: z, next: this.line });
  };

  // The way through the city. Melrose Avenue is always what is outside the stadium. Then downtown (Clinton Street on the first punt), and from there
  // by turns somewhere else in the city and another street downtown, with the open country well out. What comes first, and what second, is each time
  // a place that has not been there for a while.
  F.shuffled = function (l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(this.rnd() * (i + 1)), q = l[i]; l[i] = l[j]; l[j] = q; } return l; };
  F.next1 = function (name, all, start, stars) {         // the next of these: every one has its turn before any comes round again. On a visit start comes first, then the stars
    var D = this.decks = this.decks || {}, d = D[name], was = D[name + " was"];
    if (!d) { stars = (stars || []).filter(function (k) { return all.indexOf(k) >= 0; }); d = this.shuffled(all.filter(function (k) { return k !== start && stars.indexOf(k) < 0; })).concat(this.shuffled(stars), start ? [start] : []); }
    if (!d.length) { d = this.shuffled(all); if (d[d.length - 1] === was) d.reverse(); }
    D[name] = d; return D[name + " was"] = d.pop();
  };
  // What has not been seen on this visit comes first: the places everybody looks for before the others. Then what is longest ago. Within that it is chance.
  F.byTurn = function (all, stars) {
    var S = this.seen, w = {}, i, j, k; for (i = 0; i < all.length; i++) { k = all[i]; for (j = 0; j < stars.length && stars[j].indexOf(k) < 0; j++); w[k] = (S[k] ? 100 + S[k] : j) + 0.99 * this.rnd(); }
    return all.slice().sort(function (a, b) { return w[a] - w[b]; });
  };
  F.trip = function (same) {                             // same: the last punt never got that far, so its first place is still to come
    var town = this.byTurn(TOWN, [["clinton-1"], ["linn-w0"]]), out = this.byTurn(OUT, [["angel", "psi", "college-e", "landing-9s", "dorms-1"], ["pentacrest", "mayflower", "courthouse", "landing-2e", "hill-1"]]), far = this.byTurn(FAR, [["corn"]]), way = [this.gate = same && this.gate || this.next1("gate", GATES, GATES[0])], i;
    if (same && this.first && this.first !== town[0]) { town.splice(town.indexOf(this.first), 1); town.unshift(this.first); } this.first = town[0];
    while (town.length || out.length) { if (town.length) way.push(town.shift()); if (out.length) way.push(out.shift()); }
    for (i = 7 + 2 * Math.floor(this.rnd() * 2); far.length; i += 7 + 2 * Math.floor(this.rnd() * 2)) way.splice(i, 0, far.shift()); this.way = way;
  };

  // ---------- what is ahead. It gets meaner the farther it goes, and there is always something to land on
  F.lay = function () {
    for (var e = this.road[this.road.length - 1]; e.b < this.z + STREETS; e = this.road[this.road.length - 1]) {
      if (!this.way.length) this.trip(); var k = this.way.shift(), walk = WALKS.concat(SIGHTS).filter(function (w) { return w[0] === k; })[0]; if (walk) this.way = walk.slice(1).concat(this.way); var next = this.way[0] || "", to = { k: k, was: e.k, into: next, a: e.b, b: e.b + LONG[k], s: 1 + Math.floor(this.rnd() * 900) }; if (BAR[k]) to.bar = to.a + BAR[k]; if (this.road.length === 1) this.gateEnd = to.b; if (e.b === this.gateEnd) to.first = true; this.road.push(to);
    }
    for (e = 1; e < this.road.length && this.road[e].b < this.z - 200; e++) this.seen[this.road[e].k] = this.nth; while (this.road.length > 2 && this.road[1].b < this.z - 520) this.road.splice(1, 1);      // passed at 200 yards, but on the list until the farthest trees of it have left the picture at its edge
    while (this.squad < this.z + AHEAD + 60) this.addSquad();
    while (this.next < this.z + AHEAD) {
      if (this.stand && this.next > this.stand - LINE.ramp - 30) { this.lineUp(); continue; }
      if (this.prize && this.next > this.prize - 13) { e = this.rnd() < 0.7 ? "cart" : "mortars"; this.put(e, Math.max(this.next, this.prize, this.edge + THINGS[e].half + 3)); this.next += 14; this.prize = 0; continue; }
      if (!this.play.length) this.deal();
      var it = this.play.shift(); this.put(it.k, Math.max(this.next + it.gap, this.edge + THINGS[it.k].half + 2.5));
    }
  };
  F.put = function (kind, z) {
    var T = THINGS[kind], o = { kind: kind, z: z, x: 0, y: 0, jy: 0, t: 0, done: false, look: this.rnd(), ph: this.rnd() * 6 };
    if (kind === "blimp") o.y = 8 + this.rnd() * 4.5;
    if (kind === "camera") o.y = 6 + this.rnd() * 6;
    if (kind === "runner") o.foes = [{ z: z + 6 + this.rnd() * 1.2, x: this.rnd() < 0.5 ? -1.5 : 1.6, look: this.rnd() }];      // one who will miss him
    this.was = kind; this.laidN += 1; this.dry = T.boost ? 0 : this.dry + 1; this.obs.push(o); this.next = z + (T.tail || 0); this.edge = z + T.half + (T.tail || 0); return o;
  };
  // How hard it is by now: nothing for the first six seconds, then more and more, with no top.
  F.hard = function () { var h = Math.max(0, this.t - RAMP.hang * (this.landings ? this.hung : this.t) - RAMP.from) / RAMP.per; return h + RAMP.more * h * h; };
  // Where the lines to gain are. gap(n) is from line n to the next: as far as the first one up to line LINE.flat, and from there each LINE.grow times the one before. flat, if it is set, is this punt's own number.
  F.gap = function (n) { return this.every * Math.pow(LINE.grow, Math.max(0, n - (this.flat === undefined ? LINE.flat : this.flat))); };
  F.lineAt = function (n) { for (var z = 0, i = 0; i < n; i++) z += this.gap(i); return z; };
  // The line to gain. Something to go up off, then the return team in front of the line, one more of them every other line. Nobody stands inside the first 110 yards.
  F.lineUp = function () {
    var z = this.stand, n = LINE.stand[Math.min(this.stands, LINE.stand.length - 1)], i, k, men = [], at; if (z < 90) n = 0; if (this.rookie >= 0.99) n = Math.min(n, 1);
    for (i = 0; i < n; i++) men.push(i === n - 1 ? "returner" : i % 2 ? "sled" : this.rnd() < 0.6 ? "wall" : "returner");
    at = z - 3 - (n - 1) * LINE.wide; k = ["tramp", "cart", "tramp", "punter", "mortars"][Math.floor(this.rnd() * 5)]; if (k === this.was) k = k === "tramp" ? "punter" : "tramp"; if (this.prize && this.prize < at) { k = this.rnd() < 0.7 ? "cart" : "mortars"; this.prize = 0; }      // the big one, if it has not been put down yet
    this.put(k, Math.max(this.edge + THINGS[k].half + 3, at - LINE.ramp - 3 * this.rnd())).ramp = true;
    for (i = 0; i < n; i++) this.put(men[i], Math.max(this.edge + THINGS[men[i]].half + 4, at + i * LINE.wide)).line = true;
    this.next = Math.max(this.next, z + 2); this.stands += 1; this.stand += this.gap(this.stands); this.play = [];
  };
  // Between the lines the field is laid in plays: a few things set out so that there is something to choose between. A small boost, a big one, and what guards it.
  var SORT = { small: { tramp: 2.0, punter: 1.6, machine: 1.2, drums: 0.9, runner: 0.8 }, big: { cart: 1.6, mortars: 1.1, machine: 0.5 }, guard: { returner: 1.5, wall: 1.3, sled: 1.1 } };
  F.one = function (sort, not) {
    var W = SORT[sort], V = {}, k, sum = 0, z = this.next, r;
    for (k in W) {
      V[k] = k === not || (k === "runner" && z < 50) || (k === "wall" && z < 110) || (k === "returner" && z < 75) ? 0 : W[k] * (this.part.more[k] || 1) * (THINGS[k].men ? Math.sqrt(this.taste[k]) : this.taste[k] || 1) * (k === this.was ? 0.25 : 1);
      if (k === "cart" || k === "mortars") V[k] *= 1 + this.up.cart; if (k === "tramp") V[k] *= 1 + this.up.hop; if (k === "punter" || k === "runner") V[k] *= 1 + 0.5 * this.up.punter; sum += V[k];
    }
    r = this.rnd() * sum; for (k in V) { r -= V[k]; if (r <= 0 && V[k] > 0) return k; } return sort === "guard" ? "sled" : sort === "big" ? "cart" : "tramp";
  };
  F.deal = function () {
    var z = this.next, h = this.hard(), wide = 1 + Math.min(RAMP.most, RAMP.gap * h), r, k, sum = 0, self = this, W, P, S = "small", B = "big", R = "guard", shy = 1 - 0.4 * this.rookie;
    if (!this.part || z >= this.partEnd) { do r = STRETCH[Math.floor(this.rnd() * STRETCH.length)]; while (r === this.part || (r.far || 0) > z); this.part = r; this.partEnd = z + 70 + this.rnd() * 90; }
    W = { one: 1.2, either: 1.5, guarded: z < 95 ? 0 : (1.2 + RAMP.guard * h) * shy, pocket: z < 200 ? 0 : 0.4 + RAMP.guard * h, ladder: 0.8, men: z < 85 ? 0 : (0.7 + RAMP.men * h) * shy, sky: z < 50 ? 0 : 0.8, bog: z < 85 ? 0 : 0.5 + 0.3 * h, far: z < 260 ? 0 : 0.2 + 0.3 * h, red: z < 160 ? 0 : 0.3 + RAMP.men * h };
    if (this.free) W.guarded = W.pocket = W.men = W.bog = W.red = 0; if (this.dry >= RAMP.row) W.pocket = W.men = W.bog = W.red = 0;      // never more than four things in a row with nothing to land on
    if (this.played) W[this.played] *= 0.35;
    for (k in W) sum += W[k]; r = this.rnd() * sum; for (k in W) { r -= W[k]; if (r <= 0 && W[k] > 0) break; } this.played = k;
    function g(a, b) { return (a + self.rnd() * (b - a)) * self.part.gap * RAMP.near; }
    function some(sort, not) { return self.one(sort, not); }
    if (k === "one") P = [[some(S), g(16, 24) * wide]];
    else if (k === "either") P = [[some(S), g(16, 22) * wide], [some(B), g(17, 25)]];
    else if (k === "guarded") P = [[some(S), g(15, 21) * wide], [some(R), g(16, 22)], [some(B), 7.5 + this.rnd() * 2]];
    else if (k === "pocket") P = [[some(R), g(17, 24) * wide], [some(B), 8 + this.rnd() * 1.5], [some(R), 8 + this.rnd() * 1.5]];
    else if (k === "ladder") { r = this.rnd() < 0.6 ? "tramp" : some(S, "runner"); P = [[r, g(16, 22) * wide], [r, g(22, 28)], [this.rnd() < 0.5 ? r : some(B), g(28, 36)]]; }
    else if (k === "men") P = [["returner", g(16, 22) * wide], [some(S), g(10, 13)], ["returner", g(10, 13)]];
    else if (k === "sky") P = [["blimp", g(18, 26) * wide], [this.rnd() < 0.4 + 0.3 * h && z > 90 ? "camera" : some(S), g(17, 23)]];
    else if (k === "bog") P = [["mud", g(17, 23) * wide], [some(S, "tramp"), 10 + this.rnd() * 2], ["mud", 10 + this.rnd() * 2]];
    else if (k === "red") P = [[some(R), g(17, 24) * wide], [some(R), g(10, 14)]];
    else P = [[some(B), g(40, 52) * wide]];
    this.play = P.map(function (q) { return { k: q[0], gap: q[1] }; });
  };
  F.at = function (z) { for (var i = this.road.length - 1; i > 0; i--) if (z >= this.road[i].a) return this.road[i].k; return "bowl"; };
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
      if (opt.vortex > 0) { d = Math.sqrt(dy * dy + dz * dz); if (d < 46) { p = Math.min(1, dt * (2 + 46 / (d + 2))); c.y += dy * p; c.z += dz * p; dy = this.y - c.y; dz = this.z - c.z; } }
      d = reach * (c.big || c.spin ? 1.4 : 1); if (dz * dz + dy * dy < d * d) { this.corn.splice(i, 1); this.send("corn", c); }
    }
  };

  // ---------- knocked over
  F.fling = function (o, k) { k = k || 1;                  // k: how hard. A clean strike puts him on his back, a better one sends him flying
    for (var i = 0, n = THINGS[o.kind].men || 1; i < n; i++) { var q = n > 1 ? i - 1 : 0; this.bodies.push({ x: q * -0.8, y: 1.3, z: o.z + q * 1.15, vx: (n > 1 ? (q || (this.rnd() < 0.5 ? -0.3 : 0.3)) * -1 : this.rnd() < 0.5 ? -1 : 1) * (3 + this.rnd() * 4), vy: (5.5 + this.rnd() * 2) * k, vz: (this.vz * (0.36 + 0.10 * i) + 4) * k, rot: 0, av: 7 + this.rnd() * 5, tilt: (this.rnd() - 0.5) * 2, t: 0, look: (o.look + i * 0.29) % 1, team: "star" }); }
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
    var w = this.wave, i, o; w.r += 125 * dt; w.z = Math.max(w.z, this.z);
    for (i = 0; i < this.obs.length; i++) { o = this.obs[i]; if (o.done || THINGS[o.kind].boost || THINGS[o.kind].flat || THINGS[o.kind].air || o.z < this.z || o.z - w.z > w.r) continue; o.done = true; o.t = 0; w.n += 1; if (THINGS[o.kind].men) this.fling(o); this.send("blast", { o: o, n: w.n }); }
    if (w.r > w.max) this.wave = null;
  };
  // The last second is always on tape, so a catch can be taken back.
  F.taping = function (dt) { this.tapeT += dt; if (this.tapeT < 1 / 60) return; this.tapeT = 0; this.tape.push([this.y, this.z, this.vz]); if (this.tape.length > 60) this.tape.shift(); };
  F.back = function (tape, k) { var p = tape[clamp(Math.round((tape.length - 1) * (1 - k)), 0, tape.length - 1)]; if (p) { this.y = p[0]; this.z = p[1]; } };
  F.resume = function (o) {
    if (o) { o.done = true; o.t = 9; o.gone = true; }
    this.vy = 14.3; this.vz = Math.max(21, this.tape.length ? this.tape[0][2] : 21); this.y = Math.max(this.y, 1.5); this.diving = this.grip = this.shells = this.touch = this.last = this.fresh = this.hold = this.let = null; this.tapAt = -9; this.rolling = false; this.tape = []; this.flying = true;
  };

  // One more kick from where it lies: a punter steps up to the ball, and sends it on when it is time.
  F.stepUp = function () {
    var o = { kind: "punter", z: this.z + 0.9, x: 0, y: 0, jy: 0, t: 0, done: false, look: this.rnd(), ph: 0, spare: true }, i = 0;
    this.y = Math.min(this.y, 1.1); this.vz = this.vy = this.speed = 0; this.rolling = this.flying = false; this.diving = this.grip = this.shells = this.touch = this.last = this.fresh = this.hold = this.let = null;
    while (i < this.obs.length && this.obs[i].z < o.z) i++;
    this.obs.splice(i, 0, o); return o;
  };
  F.kickOn = function (o) { this.flying = true; this.vz = 18; this.gone = false; this.meet(o, false); this.vy *= 1.2; };

  var api = { GATES: GATES, WALKS: WALKS, SIGHTS: SIGHTS, LONG: LONG, BAR: BAR, CITY: TOWN.concat(OUT), TOWN: TOWN, FAR: FAR, Flight: Flight, G: G, LO: LO, THINGS: THINGS, DRUM: DRUM, HOLD: HOLD, CARRY: CARRY, AIR: AIR, HOT: HOT, LEG: LEG, DV: DV, ST: ST, LAW: LAW, FIRE: FIRE, LAST: LAST, LINE: LINE, RAMP: RAMP, TOUCH: TOUCH, SORT: SORT };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.RCFlight = api;
})();
