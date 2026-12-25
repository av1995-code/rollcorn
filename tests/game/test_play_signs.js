// The signs that say what to do with the button: the mark on the grass, and the lesson on the scoreboard. node test_play_signs.js
var assert = require("assert"), harness = require("./harness.js"), F = require("../../public/flight.js"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-spinday": DAY };
function up(more) {                                        // a punt, in the air over an empty field
  var H = harness(Object.assign({}, BASE, more || {})), cc = H.cc, i; for (i = 0; i < 4000 && !cc.teeing(); i++) { if (i % 40 === 39) cc.tap(); cc.step(DT, true); } cc.aim(45);
  for (i = 0; i < 3000 && Math.abs(cc.gauge() - 0.9) > 0.02; i++) cc.step(DT, true); cc.tap(); for (i = 0; i < 100 && cc.state().swing > 0; i++) cc.step(DT, true);
  var f = cc.fly(), ev = [], was = f.send; f.obs.length = 0; f.next = 1e9; f.stand = 0; f.line = 1e9; f.lay = function () {}; f.send = function (k, d) { ev.push([k, d]); was(k, d); };
  return { cc: cc, f: f, S: cc.state(), ev: ev, H: H, go: function (until, most) { for (var i = 0; i < (most || 4000) && !until(); i++) cc.step(DT, true); assert(until(), "it never came to that"); }, wait: function (s) { for (var i = 0; i < s / DT; i++) cc.step(DT, true); }, strikes: function () { return ev.filter(function (e) { return e[0] === "strike"; }); } };
}
var OLD = { "rollcorn-hang-held": "9", "rollcorn-hang-saved": "9" }, NEW = { "rollcorn-hang-held": "0", "rollcorn-hang-saved": "0", "rollcorn-hang-dived": "0" };

test("a dive can begin a moment after the kick, on the way up as well, and a moment after every landing", function () {
  var g = up(OLD), t; assert(!g.f.canDive(), "straight off the foot"); g.go(function () { return g.f.canDive(); }); assert(g.f.vy > 0 && Math.abs(g.f.t - F.DV.first) < 2 * DT, "first at " + g.f.t); g.cc.down(); g.wait(DT); assert(g.f.diving, "no dive on the way up"); g.cc.up();
  g.go(function () { return g.f.landings > 0; }); t = g.f.t; assert(!g.f.canDive(), "in the instant it lands"); g.go(function () { return g.f.canDive(); }); assert(Math.abs(g.f.t - t - F.DV.rest) < 2 * DT, "again after " + (g.f.t - t));
});
test("the mark on the grass is there whenever a dive can begin, lies where the dive goes, and stays there while it dives", function () {
  [0.35, 0.8, 1.4].forEach(function (s) { var g = up(OLD), a, last; g.go(function () { assert(!g.S.aim === !g.f.canDive() || g.f.diving, "a mark with no dive, or a dive with no mark, at " + g.f.t); return g.f.t >= s; }); a = g.S.aim; g.cc.down(); last = a.t + DT; g.go(function () { if (g.f.landings) return true; assert(g.S.aim && Math.abs(g.S.aim.z - a.z) < 0.7, "it wandered to " + (g.S.aim && g.S.aim.z) + " from " + a.z); assert(g.S.aim.t < last + 0.005, "its time ran backward"); last = g.S.aim.t; return false; }); assert(g.f.diving === null && Math.abs(g.f.z - a.z) < 0.7, "it said " + a.z + " and the ball came down at " + g.f.z); });
});
test("the lesson is one line, there while something gold is below or the ball dives, and nothing waits for it", function () {
  var g = up(NEW), f = g.f, said = {}, i, t, down = false, dv = -9; g.wait(0.4);
  for (i = 0; i < 360 && f.flying && !f.last; i++) { if (i % 60 === 20) { g.cc.down(); down = true; } if (i % 60 === 40 && down) { g.cc.up(); down = false; } if (f.y < 8 && !f.diving) { f.y = 14; f.vy = 0; } t = f.t; var stop = g.S.freeze > 0; g.cc.step(DT, true); assert(stop || Math.abs(f.t - t - DT) < 1e-9, "it was slowed at " + f.t); if (f.diving) dv = f.t; if (!f.landings && !stop) { if (f.diving) assert.strictEqual(g.S.teach, "hold"); else if (f.t - dv > 0.4) assert.strictEqual(g.S.teach, ""); said[g.S.teach] = 1; } }
  assert(said.hold, "never said"); g = up(OLD); g.go(function () { assert(!g.S.teach, "a lesson for someone who knows"); return g.f.landings; });
});
test("in the first last kicks a press far too soon only clicks, and he keeps his swing; after that he has the one", function () {
  function drummed(saved) { var g = up(Object.assign({}, OLD, { "rollcorn-hang-saved": saved })), t = 0; g.f.y = 0.42; g.f.vy = 0; g.f.vz = 6; g.f.rolling = true; g.f.boots = 1; g.go(function () { return g.f.last; }); for (var i = 0; i < 60 && g.f.last; i++) { g.wait(0.05); t += 0.05; if (g.f.last) g.cc.tap(); } assert(t < F.LAST.secs + 0.2, "he took " + t + " s to get there"); return g.S.saves; }
  assert.strictEqual(drummed("0"), 1, "in the lesson, tapping until he gets there did not get it away"); assert.strictEqual(drummed("9"), 0, "somebody who has learnt it can tap until it works");
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
