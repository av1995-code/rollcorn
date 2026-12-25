// The signs that say when to tap: where the closing ring is, what the lessons wait for, and what a tap leaves behind. node test_play_signs.js
var assert = require("assert"), harness = require("./harness.js"), F = require("../../public/flight.js"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-spinday": DAY };
var R0 = 1.25, V = 4.3 / 0.60;
function up(more) {                                        // a punt, in the air over an empty field
  var H = harness(Object.assign({}, BASE, more || {})), cc = H.cc, i; for (i = 0; i < 4000 && !cc.teeing(); i++) { if (i % 40 === 39) cc.tap(); cc.step(DT, true); } cc.aim(45);
  for (i = 0; i < 3000 && Math.abs(cc.gauge() - 0.9) > 0.02; i++) cc.step(DT, true); cc.tap(); for (i = 0; i < 100 && cc.state().swing > 0; i++) cc.step(DT, true);
  var f = cc.fly(), ev = [], was = f.send; f.obs.length = 0; f.next = 1e9; f.stand = 0; f.line = 1e9; f.lay = function () {}; f.send = function (k, d) { ev.push([k, d]); was(k, d); };
  return { cc: cc, f: f, S: cc.state(), ev: ev, H: H, go: function (until, most) { for (var i = 0; i < (most || 4000) && !until(); i++) cc.step(DT, true); assert(until(), "it never came to that"); }, wait: function (s) { for (var i = 0; i < s / DT; i++) cc.step(DT, true); }, strikes: function () { return ev.filter(function (e) { return e[0] === "strike"; }); } };
}
var OLD = { "rollcorn-hang-struck": "9", "rollcorn-hang-saved": "9" }, NEW = { "rollcorn-hang-struck": "0", "rollcorn-hang-saved": "0", "rollcorn-hang-dived": "0" };

test("no dive while the kick is still on its way up; from the top on there is one, and after the first landing always", function () {
  var g = up(OLD); g.wait(0.3); assert(g.f.vy > 0 && g.f.y > 5.1, "not climbing"); var n = g.f.dives; g.cc.tap(); assert(!g.f.diving && g.f.dives === n, "it dived on the way up"); g.go(function () { return g.f.vy <= 0; }); g.cc.tap(); assert(g.f.diving, "no dive from the top");
  g = up(OLD); g.go(function () { return g.f.landings > 0 && g.f.vy > 0; }); g.f.y = 9; assert(g.f.canDive(), "no dive on the way up from a bounce");
});
test("a tap at the landing leaves its ring on the gold one; an early one outside it, a late one inside it", function () {
  [[0.012, 0, true], [0.24, 1, false]].forEach(function (q) { var g = up(OLD); g.go(function () { return g.f.vy < 0 && g.f.due() <= q[0]; }); var t = g.S.light.t; g.cc.tap(); var h = g.S.held; assert(h, "nothing left"); assert.strictEqual(h.ok, q[2]); assert(Math.abs(h.r - (R0 + V * t)) < V * 0.035, h.r + " for " + t); if (q[1]) assert(h.r > R0 + 1); });
  var g = up(OLD); g.go(function () { return g.f.landings === 1; }); var n = 0; while (!g.S.held && n++ < 3) { g.wait(0.12); g.cc.tap(); } assert(g.S.held && g.S.held.r < R0 - 0.3 && !g.S.held.ok, "a late one: " + JSON.stringify(g.S.held && { r: g.S.held.r, ok: g.S.held.ok }));
});
test("the first strikes wait for the tap: too soon only clicks, and whoever taps when told to strikes it, quick or slow", function () {
  [0.05, 0.3, 0.8, 1.5].forEach(function (s) {
    var g = up(NEW); g.go(function () { return g.S.teach === "strike"; }); for (var i = 0; i < 20 && !g.strikes().length; i++) { g.wait(s); g.cc.tap(); if (s > 1) break; } g.go(function () { return g.strikes().length; }); assert(g.strikes()[0][1].g > 0, "tapping after " + s + " s missed the first landing");
  });
  var g = up(NEW); g.go(function () { return g.S.teach === "strike"; }); g.cc.tap(); assert(!g.f.swung && g.S.teach === "strike" && !g.S.held, "a tap too soon used up the swing");
  g = up(OLD); g.go(function () { return g.f.vy < 0 && g.f.due() < 0.3; }); g.cc.tap(); assert(g.f.swung, "somebody who has learnt it has one swing at a landing, as before");
});
test("the first last kicks wait as well", function () {
  [0.05, 0.4, 1.0].forEach(function (s) { var g = up(Object.assign({}, OLD, { "rollcorn-hang-saved": "0" })); g.f.y = 0.42; g.f.vy = 0; g.f.vz = 6; g.f.rolling = true; g.f.boots = 1; g.go(function () { return g.S.teach === "last"; }); for (var i = 0; i < 40 && g.f.last; i++) { g.wait(s); if (g.f.last) g.cc.tap(); } assert(g.S.saves === 1, "tapping every " + s + " s did not get it away"); });
});
test("a last kick that must be timed closely waits long enough as well, in the lesson", function () {
  [0.3, 1.0].forEach(function (s) { var g = up(Object.assign({}, OLD, { "rollcorn-hang-saved": "0" })); g.f.y = 0.42; g.f.vy = 0; g.f.vz = 6; g.f.rolling = true; g.f.boots = 1; g.go(function () { return g.f.last; }); g.f.last.near = 0.025; g.go(function () { return g.S.teach === "last"; }); for (var i = 0; i < 60 && g.f.last; i++) { g.wait(s); if (g.f.last) g.cc.tap(); } assert(g.S.saves === 1, "tapping every " + s + " s did not get it away"); });
});
test("the ring of the last tap is gone soon after the punt is over", function () {
  var g = up(OLD); g.f.y = 0.42; g.f.vy = 0; g.f.vz = 6; g.f.rolling = true; g.f.boots = 1; g.go(function () { return g.f.last && g.f.last.t > g.f.last.T - 0.16; }); g.cc.tap(); assert(g.S.held && !g.S.held.ok && g.S.held.r > R0 + 0.8, "no ring for a kick too soon"); g.go(function () { return g.S.phase !== "play"; }); g.wait(0.45); assert(!g.S.held, "it is still there");
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
