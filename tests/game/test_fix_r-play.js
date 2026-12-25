// Trying to trick the game: the clock, reloading, tapping without looking. node test_fix_r-play.js
var assert = require("assert"), fs = require("fs"), path = require("path"), harness = require("./harness.js"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).replace(/\s+/g, " ").slice(0, 200)); } }
function clock(days, hours) {                              // a Date whose now is some days (and hours) from a fixed noon
  var at = new Date(2026, 9, 14 + days, 12 + (hours || 0)).getTime();
  function D(a, b, c, d, e, f) { return arguments.length > 1 ? new Date(a, b, c || 1, d || 0, e || 0, f || 0) : new Date(arguments.length ? a : at); }
  D.now = function () { return at; }; D.set = function (v, h) { at = new Date(2026, 9, 14 + v, 12 + (h || 0)).getTime(); }; return D;
}
function key(days) { var d = new Date(2026, 9, 14 + days); return "rollcorn-hang-day-" + d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function visit(store, days) { return harness(store, { Date: clock(days) }); }
function had(H) { return [+H.store["rollcorn-hang-spins"], +H.store["rollcorn-hang-streak"], H.store["rollcorn-hang-spinday"]]; }
var FIVE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spins": "9", "rollcorn-hang-streak": "5", "rollcorn-hang-spinday": key(0), "rollcorn-hang-kernels": "500", "rollcorn-hang-earned": "900" };

test("a clock set back a day, or a flight west over midnight, neither breaks the run of days nor pays the daily spins again", function () {
  var H = visit(FIVE, 0); assert.deepStrictEqual(had(H), [9, 5, key(0)], "the same day");
  H = visit(H.store, -1); assert.deepStrictEqual(had(H), [9, 5, key(0)], "a day back: " + had(H));
  H = visit(H.store, 0); assert.deepStrictEqual(had(H), [9, 5, key(0)], "and forward again: " + had(H));
  for (var i = 0; i < 6; i++) H = visit(H.store, i % 2 - 1); assert.deepStrictEqual(had(H), [9, 5, key(0)], "to and fro: " + had(H));
  H = visit(H.store, 1); assert.deepStrictEqual(had(H), [16, 6, key(1)], "the next day pays its seven, day six of the run: " + had(H));
});
test("the same with the page left open", function () {
  var D = clock(0), H = harness(FIVE, { Date: D }); D.set(-1); H.interval(); assert.deepStrictEqual(had(H), [9, 5, key(0)], "a day back: " + had(H)); D.set(0); H.interval(); assert.deepStrictEqual(had(H), [9, 5, key(0)], "and forward: " + had(H));
  D.set(1); H.interval(); assert.deepStrictEqual(had(H), [16, 6, key(1)], "midnight: " + had(H)); H.interval(); assert.deepStrictEqual(had(H), [16, 6, key(1)]);
});
test("a clock that was once far ahead does not shut off the daily spins until that day, and a missed day starts the run again", function () {
  var H = visit(Object.assign({}, FIVE, { "rollcorn-hang-spinday": key(400) }), 0); assert.deepStrictEqual(had(H), [12, 1, key(0)], "" + had(H));
  H = visit(FIVE, 2); assert.deepStrictEqual(had(H), [12, 1, key(2)], "" + had(H)); H = visit(Object.assign({}, FIVE, { "rollcorn-hang-spinday": "" }), 0); assert.deepStrictEqual(had(H), [12, 1, key(0)], "" + had(H));
});
// two tabs on one storage: what one saves the other is told of, as a browser does it
function twin(A, B) { [[A, B], [B, A]].forEach(function (q) { var set = q[0].sandbox.localStorage.setItem; q[0].sandbox.localStorage.setItem = function (k, v) { var was = q[0].store[k]; set(k, v); if (was !== String(v)) { q[1].store[k] = String(v); q[1].fire("window", "storage", { key: k }); } }; }); }
test("with the game in two tabs the run of days goes on, whichever tab has the next day first", function () {
  var DA = clock(0), DB = clock(0), A = harness(FIVE, { Date: DA }), B = harness(FIVE, { Date: DB }); twin(A, B);
  DA.set(1); DB.set(1); A.interval(); B.interval(); assert.deepStrictEqual(had(B), [16, 6, key(1)], "day six: " + had(B)); DA.set(2); DB.set(2); B.interval(); A.interval(); assert.deepStrictEqual(had(A), [23, 7, key(2)], "day seven, first seen by the other tab: " + had(A));
});
test("the goal of the day is paid once, not once in every tab that is open", function () {
  function reach(H) {                                      // a punt that does the goal, whichever it is today
    var cc = H.cc, i, S; for (i = 0; i < 4000 && cc.state().phase !== "play"; i++) { cc.step(DT, true); if (i % 80 === 79) cc.tap(); } S = cc.state(); assert.strictEqual(S.phase, "play");
    cc.fly().z = 9000; S.boosts = S.tramps = S.carts = S.kicks = S.trucks = 99; S.got = 900; cc.step(DT, true); cc.finishNow(); for (i = 0; i < 4000 && cc.state().phase !== "over"; i++) cc.step(DT, true); return cc.state().goalDone;
  }
  var A = visit(FIVE, 0), B = visit(FIVE, 0); twin(A, B); assert.strictEqual(reach(A), true, "the first tab does it"); assert.strictEqual(reach(B), false, "and the second is paid for it again");
  assert.strictEqual(reach(visit(FIVE, 0)), true, "a tab alone still does it");
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
