// Faults found by pressing, hiding, leaving and damaging everything at the wrong moment. Each of these once went wrong. node test_fix_breaker.js
var assert = require("assert"), fs = require("fs"), path = require("path"), cp = require("child_process"), harness = require("./harness.js"), GAME = path.join(__dirname, "../../public/hang-time.js"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).replace(/\s+/g, " ").slice(0, 160)); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate();
var BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-used": "9", "rollcorn-hang-spins": "9", "rollcorn-hang-kernels": "500", "rollcorn-hang-earned": "900", "rollcorn-hang-harvest": "0|0", "rollcorn-hang-xp": "50", "rollcorn-hang-pot": "80" };
function game(more, first) {                               // first: a line that runs before the game does, to spoil the storage
  var o = Object.assign({}, BASE, more || {}); if (!first) return harness(o); var tmp = path.join(require("os").tmpdir(), "brk-" + process.pid + ".js"); fs.writeFileSync(tmp, first + fs.readFileSync(GAME, "utf8")); try { return harness(o, { game: tmp }); } finally { fs.unlinkSync(tmp); }
}
function run(cc, secs) { for (var i = 0; i < secs / DT; i++) cc.step(DT, true); }
function kick(cc) { for (var i = 0; i < 40 && cc.state().phase !== "play"; i++) { run(cc, 0.6); cc.tap(); } assert.strictEqual(cc.state().phase, "play"); run(cc, 0.4); return cc.state(); }
function land(cc) { for (var i = 0; i < 60000 && cc.state().phase !== "over"; i++) cc.step(DT, true); assert.strictEqual(cc.state().phase, "over"); return cc.state(); }
function hide(H) { H.document.hidden = true; H.fire("document", "visibilitychange"); }
function show(H) { H.document.hidden = false; H.fire("document", "visibilitychange"); }
function key(H, k) { H.fire("document", "keydown", { key: k, target: {}, preventDefault: function () {} }); }
function twin(A, B) { [[A, B], [B, A]].forEach(function (q) { var set = q[0].sandbox.localStorage.setItem; q[0].sandbox.localStorage.setItem = function (k, v) { var was = q[0].store[k]; set(k, v); if (was !== String(v)) { q[1].store[k] = String(v); q[1].fire("window", "storage", { key: k }); } }; }); }      // two tabs on one storage
var FULL = "localStorage.setItem = function () { throw new Error('QuotaExceededError'); };\n", NONE = "Object.defineProperty(this, 'localStorage', { get: function () { throw new Error('SecurityError'); } });\n";
function sums(H) { return ["kernels", "earned", "spins", "golds", "xp", "pot"].map(function (k) { return Number(H.store["rollcorn-hang-" + k]) || 0; }); }

test("with the storage full, or forbidden, a win waiting on the machine and the corn outlive a look at another tab", function () {
  [["full", FULL], ["forbidden", NONE]].forEach(function (q) {
    var H = game({}, q[1]), cc = H.cc, S, bank, u = cc.slot(); S = kick(cc); S.got = 70; land(cc); run(cc, 3); cc.spins(5); cc.slot().bet = 1; cc.golds(0); cc.pull(); cc.settleNow(); u.state = "double"; u.pend = 60; u.doubles = 0; u.sp = { syms: "LLL", pay: 60 }; bank = cc.fx().bank; assert(bank >= 70, q[0] + ": corn " + bank);
    hide(H); show(H); assert.strictEqual(cc.fx().bank, bank, q[0] + ": the corn went from " + bank + " to " + cc.fx().bank); assert.strictEqual(u.state, "double", q[0] + ": the win was called kept"); cc.keepIt(); assert(cc.fx().bank >= bank + 60, "it was not paid");
  });
});
test("a damaged save never hangs the page, and nonsense is not paid out", function () {
  if (process.argv[2]) return; var r = cp.spawnSync(process.execPath, [__filename, "damaged"], { timeout: 20000, encoding: "utf8" }); assert(!r.error, "the page hangs: " + (r.stdout || "").trim().split("\n").pop()); assert(/^all fine$/m.test(r.stdout), (r.stdout + r.stderr).trim().split("\n").pop());
});
if (process.argv[2] === "damaged") {
  [["cob", "1e300"], ["cob", "1e17"], ["owed", '{"a":1e300}'], ["owed", "1e17"], ["xp", "1e300"], ["xp", "1e17"], ["spun", "0.5"], ["mandala-" + DAY.split("day-")[1], '[["x","y"]]'], ["mandala-" + DAY.split("day-")[1], "[[]]"]].forEach(function (q) {
    var o = {}; o["rollcorn-hang-" + q[0]] = q[1]; console.log(q[0] + " = " + q[1]); var H = game(o), cc = H.cc; assert(cc.fx().bank === 500, q.join(" ") + " paid " + (cc.fx().bank - 500)); cc.pull(); cc.settleNow(); cc.step(DT); kick(cc); cc.finishNow(); run(cc, 2); cc.step(DT); assert(!/NaN/.test(H.els["cc-mandala-note"].textContent), "NaN seconds");
  }); console.log("all fine"); process.exit(0);
}
test("the level is the one it always was", function () {
  var src = fs.readFileSync(GAME, "utf8"), of = new Function("function levelNeed(n) { return 300 * n * (n + 1) / 2; } " + /function levelOf\(v\) \{.*\}/.exec(src)[0] + " return levelOf;")(), v, n; function old(v) { var n = 1; while (v >= 150 * n * (n + 1)) n++; return n; }
  [-5, -500, NaN, undefined].forEach(function (v) { assert.strictEqual(of(v), old(v), "at " + v); }); for (v = 0; v < 60000; v += 7) assert.strictEqual(of(v), old(v), "at " + v); for (n = 1; n < 400; n++) [-1, -0.5, 0, 1].forEach(function (d) { v = 150 * n * (n + 1) + d; assert.strictEqual(of(v), old(v), "at " + v); });
});
test("after the clock has been ahead once, the free spin is ten minutes away again, not years", function () {
  var H = game({ "rollcorn-hang-spins": "0", "rollcorn-hang-refill": String(Date.now() + 3e10) }); assert(+H.store["rollcorn-hang-refill"] <= Date.now() + 1000, "it waits " + ((H.store["rollcorn-hang-refill"] - Date.now()) / 864e5).toFixed(0) + " days");
});
test("Escape out of a full screen of our own leaves the punt paused, and the next one goes on with it", function () {
  var was = Date.now, at = was(), H, cc; Date.now = function () { return at; }; try {
    H = game(); cc = H.cc; H.document.exitFullscreen = function () {}; run(cc, 0.5); H.fire("cc-full", "click", {}); kick(cc); at += 2000; H.els["cc-field"].clientWidth = 900; key(H, "Escape"); assert.strictEqual(H.els["cc-go"].textContent, "Resume", "it was set going again by the same key"); at += 1000; key(H, "Escape"); assert.notStrictEqual(H.els["cc-go"].textContent, "Resume");
  } finally { Date.now = was; }
});
test("a finger that a call took away does not hold the power arrow still, nor the Punt and Slots buttons", function () {
  var H = game(), cc = H.cc, g; run(cc, 0.5); H.fire("cc-field", "pointerdown", { pointerType: "touch", pointerId: 1, isPrimary: true, button: 0, clientX: 300, clientY: 300, preventDefault: function () {} }); run(cc, 0.3); g = cc.gauge(); run(cc, 0.3); assert.strictEqual(cc.gauge(), g, "a finger down holds it");
  H.fire("window", "blur"); g = cc.gauge(); run(cc, 0.2); assert.notStrictEqual(cc.gauge(), g, "it stands still");
});
test("the machine does not come up on its own over the next result", function () {
  var H = game(), cc = H.cc; run(cc, 0.5); H.fire("cc-spin", "click", {}); H.store["rollcorn-hang-spins"] = "0"; H.fire("window", "storage", { key: "rollcorn-hang-spins" }); kick(cc); cc.spins(3); cc.fly().z = 300; cc.finishNow(); land(cc); for (var i = 0; i < 1200 && !cc.teeing(); i++) cc.step(DT, true); assert(cc.teeing(), "the machine stands in front of the board");
});
test("a phone that drops the page while the punt is up loses nothing of it", function () {
  var H = game({ "rollcorn-hang-bestyards2": "300" }), cc = H.cc, S = kick(cc), was = sums(H), now; cc.fly().z = 600; S.got = 30; run(cc, 0.1); hide(H);
  now = sums(H); assert(now[0] >= was[0] + 30 + 40, "the corn is lost"); assert(+H.store["rollcorn-hang-bestyards2"] >= 600, "the best is lost"); assert.strictEqual(now[3], was[3] + 1 + Math.floor(S.gains / 3), "the golden spin"); assert.strictEqual(harness(H.store).cc.fx().bank, now[0]);
});
test("and if he comes back to it, it is paid once: however often he looks away, and whatever another tab does meanwhile", function () {
  var H = game({ "rollcorn-hang-bestyards2": "300" }), cc = H.cc, S = kick(cc), bank = cc.fx().bank, before; cc.fly().z = 600; S.got = 30; run(cc, 0.1); before = sums(H);
  for (var i = 0; i < 4; i++) { hide(H); if (i % 2) H.fire("window", "pagehide"); H.interval(); show(H); assert.deepStrictEqual(sums(H), before, "the saves are not what they were"); assert.strictEqual(cc.fx().bank, bank); cc.tap(); run(cc, 0.2); before = sums(H); }
  H.fire("window", "pagehide"); hide(H); show(H); assert.strictEqual(cc.fx().bank, bank, "left and come back to, it was paid on the way"); cc.tap(); S = land(cc); assert.strictEqual(cc.fx().bank, bank + S.got, "paid " + (cc.fx().bank - bank) + " for " + S.got); assert(S.newBest, "its own note was taken for another's best"); assert.strictEqual(+H.store["rollcorn-hang-kernels"], cc.fx().bank);
  var A = game(), B = game(), got; twin(A, B); S = kick(A.cc); A.cc.fly().z = 600; S.got = 30; run(A.cc, 0.1); hide(A); assert(B.cc.fx().bank > 500, "the other tab was not told"); B.cc.buy(0); show(A); assert.strictEqual(A.cc.fx().bank, 350, "150 were spent in the other tab: " + A.cc.fx().bank); assert.strictEqual(B.cc.fx().bank, 350); A.cc.tap(); got = land(A.cc).got; assert.strictEqual(A.cc.fx().bank, 350 + got); assert.strictEqual(B.cc.fx().bank, 350 + got);
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
