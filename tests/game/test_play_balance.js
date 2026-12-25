// How far, how long and how hard: the rules of builder "balance". node test_play_balance.js
var assert = require("assert"), harness = require("./harness.js"), F = require("../../public/flight.js"), T = F.THINGS, DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-struck": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-goal": "x", "rollcorn-hang-used": "9" };
function game(more) { return harness(Object.assign({}, BASE, more || {})); }
function tee(cc) { for (var i = 0; i < 4000 && !cc.teeing(); i++) { if (i % 40 === 39) cc.tap(); cc.step(DT, true); } assert(cc.teeing(), "never came to the tee"); }
function hist(d) { return JSON.stringify(d.map(function (y) { return { d: y, t: 9 }; })); }
function bare(up, ease) { var ev = [], f = new F.Flight(function (k, d) { ev.push([k, d]); }); f.up = Object.assign({ leg: 0, hop: 0, cart: 0, punter: 0, turf: 0 }, up || {}); f.ease = ease || 0; f.obs.length = 0; f.next = 1e9; f.stand = 0; f.line = 1e9; f.lay = function () {}; f.ev = ev; return f; }

test("the lines to gain: four of them alike, then each gap a third longer than the one before, and a line pays where lineAt says it is", function () {
  var f = new F.Flight(), seen = [], i; f.every = 300; f.reset(); f.send = function (k, d) { if (k === "line") seen.push(d); };
  assert.deepStrictEqual([1, 2, 3].map(function (n) { return f.lineAt(n); }), [300, 600, 900]); assert(Math.abs(f.lineAt(4) - 1200) < 1e-6); assert(Math.abs(f.lineAt(5) - 1605) < 1e-6, "the fifth is at " + f.lineAt(5));
  f.launch(45, 1, 0); for (i = 1; i < 8; i++) { f.z = f.lineAt(i) + 0.01; f.gain(); } seen.forEach(function (d, k) { assert(Math.abs(d.z - f.lineAt(k + 1)) < 1e-6 && Math.abs(d.next - f.lineAt(k + 2)) < 1e-6, "line " + (k + 1)); });
});
test("the first punt has a line every 200 yards; a run of dead punts does not pull the lines in under 0.4 of the best by these rules; the record of the old rules is not used", function () {
  function every(o) { var cc = game(o).cc; tee(cc); return cc.fly().every; }
  assert.strictEqual(every({}), 200); assert.strictEqual(every({ "rollcorn-hang-bestyards": "9000" }), 200, "the old record moved the lines");
  assert.strictEqual(every({ "rollcorn-hang-hist": hist([900]) }), 300, "one punt is enough to go by"); assert.strictEqual(every({ "rollcorn-hang-bestyards": "9000", "rollcorn-hang-hist": hist([900, 900, 900]) }), 300);
  assert.strictEqual(every({ "rollcorn-hang-bestyards2": "3000", "rollcorn-hang-hist": hist([60, 60, 60, 60, 2400]) }), 400); assert.strictEqual(every({ "rollcorn-hang-hist": hist([60, 60, 60]) }), 110);
});
test("a last kick comes for as long as there is one in hand, a line to gain gives it back, and each is harder to time than the one before", function () {
  var f = bare(), near = [], i, L = F.LAST; assert.strictEqual(f.boots, 1, "it does not start with one"); f.launch(10, 0.2, 0);
  for (i = 0; i < 60000 && f.flying; i++) { if (f.last && f.last.tap === undefined && f.last.t >= f.last.T - DT / 2) { near.push(f.last.near); f.press(); } f.step(DT); if (near.length && near.length < 12 && !f.last && !f.boots) f.gain(); }
  assert(!f.flying && near.length === 12 && f.boots === 0, "with none in hand somebody still came: " + near.length); near.forEach(function (v, k) { assert(Math.abs(v - Math.max(L.least, L.near * Math.pow(L.less, k))) < 1e-9, "kick " + (k + 1) + ": " + v); }); assert(near[1] < near[0] && near[11] === L.least, near.join());
  f = bare(); f.launch(10, 0.2, 0); for (i = 0; i < 20000 && f.flying; i++) f.step(DT); assert(!f.flying && f.gone, "a kick nobody met did not end the punt");
  f = bare({ punter: 1 }); f.launch(10, 0.2, 0); while (!f.last && f.flying) f.step(DT); assert(Math.abs(f.last.near - 1.4 * L.near) < 1e-9, "special teams gives no more time"); f.reset(); assert.strictEqual(f.boots, 2, "special teams gives no second one");
});
test("a newcomer's fire takes fewer clean hits than anybody else's", function () { var n = [1, 0.5, 0].map(function (r) { var f = bare(), n = 0; f.rookie = r; while (!f.hot && n < 99) { f.heat(1); n += 1; } return n; }); assert(n[2] === F.FIRE.at && n[1] < n[2] && n[0] < n[1] && n[0] > 1, "a newcomer, halfway and later: " + n); });
test("the clock of the field waits for the opening kick", function () { var f = bare(); f.launch(72, 1, 0); while (!f.landings) { f.step(DT); assert.strictEqual(f.hard(), 0); } var up = f.t; f.t = F.RAMP.hang * up + F.RAMP.from; assert(f.hard() < 1e-9); f.t += F.RAMP.per; assert(Math.abs(f.hard() - 1 - F.RAMP.more) < 1e-9); f.t = 500; assert(f.quick() >= 0.4 && F.ST.clean * f.quick() > 0.05, "the strike closes to nothing"); });
test("a dive can be made at any height, going up or coming down, only not in the first instant after the kick or a landing", function () {
  var f = bare(), t; f.launch(45, 1, 0); f.step(DT); assert(!f.canDive(), "straight off the foot"); while (f.t < F.DV.first) f.step(DT); assert(f.vy > 0 && f.canDive(), "not on the way up"); [30, 3, 1].forEach(function (y) { [5, -5].forEach(function (v) { f.y = y; f.vy = v; assert(f.canDive(), "not at " + y + " yards"); }); });
  f.y = 12; f.vy = -9; while (!f.landings) f.step(DT); assert(!f.canDive(), "in the instant it lands"); t = f.t; while (f.t - t < F.DV.rest) f.step(DT); assert(!f.rolling && f.canDive(), "not after the landing");
});
test("a stronger leg lets it fly faster before the air holds it back, and neither the rocket nor the wind slows a ball that is already faster", function () {
  function fast(leg) { var f = bare({ leg: leg }); return f.easy ? f.easy() : f.topZ(); } assert(Math.abs(fast(1) / fast(0) - 1 - F.RAMP.top) < 1e-9 && F.RAMP.top > 0, [fast(0), fast(1)].join());
  var f = bare({ leg: 1 }); f.launch(45, 1, 0); f.y = 30; f.vy = 0; f.vz = 105; f.step(DT, { burn: 1 }); assert(f.vz >= 105, "the rocket slowed it to " + f.vz); f.step(DT, { wind: 1 }); assert(f.vz > 104, "the wind slowed it to " + f.vz);
});
test("gold after gold with no grass between throws it harder each time, five steps at most", function () {
  function up(chain) { var f = bare(); f.launch(45, 1, 0); f.chain = chain; f.vy = -20; f.vz = 30; f.meet({ kind: "punter", z: 0, x: 0, y: 0, t: 0, look: 0.5, ph: 0 }); return f.vy; }
  assert(Math.abs(up(1) / up(0) - 1.12) < 1e-6 && Math.abs(up(3) / up(0) - 1.36) < 1e-6 && Math.abs(up(9) - up(5)) < 1e-9, [up(0), up(1), up(3), up(5), up(9)].join());
});
test("a late strike after the lock-on has the ball does not send it up for ever", function () {
  for (var n = 0; n < 60; n++) { var f = new F.Flight(function (k) { if (k === "caught") f.flying = false; }), top = 0; f.launch(45, 0.9, 0); while (f.flying && !(f.landings && f.fresh && f.fresh.what === "grass" && f.t - f.fresh.t < 0.02)) f.step(DT); if (!f.flying || !f.home()) continue; f.step(DT); f.press(); for (var i = 0; i < 1200 && f.flying; i++) { f.step(DT); top = Math.max(top, f.y); } assert(top < 100, "it climbed to " + Math.round(top) + " yards"); }
});
test("every level bought makes its part stronger, and by about as much as the last", function () {
  var was = 0; [1, 2, 3].forEach(function (n) { var u = game({ "rollcorn-hang-build": "1|" + n + ",0,0,0,0" }).cc.perks()[0]; assert(u - was > 0.10, "level " + n + " adds " + (u - was)); was = u; }); [["3|2,2,2,2,2", 1], ["3|3,3,3,3,3", 1.03], ["4|3,3,3,3,3", 1.12], ["40|3,3,3,3,3", 1.5]].forEach(function (q) { assert(Math.abs(game({ "rollcorn-hang-build": q[0] }).cc.perks()[4] - q[1]) < 1e-9, q[0] + " gives " + game({ "rollcorn-hang-build": q[0] }).cc.perks()[4]); });
});
test("tapping at an even beat without looking is drumming too, however slow the beat", function () {
  function mean(beat) { var s = 0, k, n = 40; for (k = 0; k < n; k++) { var f = bare(), i, next = 0.35, held = false, struck = 0, seen = 0; f.launch(45, 0.9, 0); f.boots = 0; f.send = function (w, o) { if (w === "strike" && f.t > 0.35 + 4 * beat) { if (o.g) struck += 1; if (!o.late) seen += 1; } }; for (i = 0; i < 120 * 12 && f.flying; i++) { if (f.t >= next) { if (held) f.letGo(); else f.press(); next = f.t + (held ? beat - 0.15 : 0.15) + (k % 7) * 0.001; held = !held; } f.step(DT); } s += struck / Math.max(1, seen); } return s / n; }
  [0.45, 0.5, 0.6, 0.9].forEach(function (b) { var m = mean(b); assert(m < 0.25, "every " + b + " s struck " + Math.round(100 * m) + "% of its landings"); });
});
test("a short tap right after another is somebody drumming: it strikes nothing, just before the landing or just after it", function () {
  function two(gap, late) {
    var f = bare(), got = 0; f.send = function (k, o) { if (k === "strike") got = Math.max(got, o.g); }; f.launch(45, 0.9, 0); while (f.vy > -2) f.step(DT); f.y = 24; function tap() { f.press(); f.step(DT); f.step(DT); f.letGo(); }
    while (f.path(false).t > gap) f.step(DT); tap(); if (late) { while (!f.landings) f.step(DT); f.step(DT); f.step(DT); } else while (f.path(false).t > 0.04) f.step(DT); tap(); while (!f.landings || f.t - f.fresh.t < 0.3) f.step(DT); return got;
  }
  [false, true].forEach(function (late) { [0.6, 0.8].forEach(function (k) { assert.strictEqual(two(F.ST.drum * k, late), 0, "it was struck, " + (late ? "late, " : "") + "by a tap within " + F.ST.drum * k + " s of another"); }); assert(two(F.ST.drum * 1.8, late) > 0, "a tap a while after the last one is not drumming"); });
});
test("fair to everybody: a newcomer's first punt leaves the stadium, tapping all the time gets nowhere near playing", function () {
  function fly(tap, e, ease) { var d = [], n; for (n = 0; n < 60; n++) { var f = new F.Flight(function (k) { if (k === "caught") f.flying = false; }), next = 0.4, off = 0, boot = -1, i, a; f.every = 200; f.flat = ease ? 0 : undefined; f.ease = ease; f.reset(); f.launch(45, 0.85, ease);
    for (i = 0; f.flying && f.t < 240; i++) {      // off: he lets go that long before it hits, or if it is less than nothing that long after
      if (tap) { if (!f.hold && f.t > next) { f.press(); next = f.t + tap; } else if (f.hold && f.t > next - tap + 0.05) f.letGo(); }
      else if (f.last) { if (boot < 0) boot = f.last.T + (Math.random() - 0.5) * 2 * e; if (f.last.t >= boot) f.press(); }
      else if (f.hold) { boot = -1; if (f.diving ? f.path(false).t < off : f.hold.spent && !(f.fresh && f.t - f.fresh.t < -off)) f.letGo(); }
      else { boot = -1; if (i % 4 === 0 && f.canDive()) { a = f.aim(); if (a.o && (T[a.o.kind].boost || T[a.o.kind].men === 1)) { f.press(); off = (Math.random() - 0.5) * 2 * e; } } }
      f.step(DT);
    } d.push(f.z); } return d.sort(function (a, b) { return a - b; }); }
  var first = fly(0, 0.12, 1), drum = fly(0.15, 0, 0), good = fly(0, 0.03, 0); assert(first[6] > 104, "one in ten came down at " + Math.round(first[6])); assert(drum[30] < 0.5 * good[30], "tapping " + Math.round(drum[30]) + ", playing " + Math.round(good[30]));
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
