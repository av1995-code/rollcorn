// Faults that were found and mended: each of these once went wrong. Checked on the real shell and rules. node test_play_sturdy.js
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), harness = require("./harness.js"), F = require("../../public/flight.js"), PUB = path.join(__dirname, "../../public"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-goal": "x", "rollcorn-hang-used": "9" };
var BEST = /BEST_KEY = "([^"]+)"/.exec(fs.readFileSync(path.join(PUB, "hang-time.js"), "utf8"))[1];
function game(more, opts) { return harness(Object.assign({}, BASE, more || {}), opts); }
function best(n) { var o = {}; o[BEST] = String(n); return o; }
function tee(cc) { for (var i = 0; i < 9000 && !cc.teeing(); i++) { if (i % 40 === 39) cc.tap(); cc.step(DT, true); } assert(cc.teeing(), "never came back to the tee"); }
function kick(cc, a) { tee(cc); if (a) cc.aim(a); for (var i = 0; i < 3000 && Math.abs(cc.gauge() - 0.9) > 0.02; i++) cc.step(DT, true); cc.tap(); for (i = 0; i < 100 && cc.state().swing > 0; i++) cc.step(DT, true); return cc.state(); }
function bare(cc, a) { var S = kick(cc, a || 45), f = cc.fly(); f.obs.length = 0; f.next = 1e9; f.stand = 0; f.line = 1e9; f.lay = function () {}; return { S: S, f: f }; }
function go(cc, until, most) { for (var i = 0; i < (most || 3000) && !until(); i++) cc.step(DT, true); assert(until(), "it never came to that"); }
function run(cc, secs) { for (var i = 0; i < secs / DT; i++) cc.step(DT, true); }
function put(f, kind, z) { var o = { kind: kind, z: z, x: 0, y: 0, jy: 0, t: 0, done: false, look: 0.4, ph: 0 }; f.obs.push(o); return o; }
function land(cc) { for (var i = 0; i < 60000 && cc.state().phase !== "over"; i++) cc.step(DT, true); assert.strictEqual(cc.state().phase, "over"); }

test("the picture: a browser that holds 30 frames a second gets everything back, a slow machine is asked for less, a busy start is forgiven", function () {
  function sync(cost) { return Math.ceil(cost / 16.67 - 0.01) * 1000 / 60; }
  function play(kind, secs) { var H = game(), cc = H.cc, ts = 1000, t = 0, low = 0; while (t < secs) { var ms = kind(cc.level(), t); ts += ms; t += ms / 1000; H.frame(ts); if (cc.level() < 1) low += ms / 1000; } return { level: cc.level(), low: low }; }
  assert.strictEqual(play(function () { return 1000 / 60; }, 30).level, 3); var held = play(function () { return 1000 / 30; }, 40); assert(held.level === 3 && held.low < 3, "held at 30 it stands at " + held.level + ", " + held.low.toFixed(1) + " s at the poorest");
  assert(play(function (l) { return sync([12, 17, 20, 30][l]); }, 60).low > 40, "a slow phone was not helped"); assert(play(function (l, t) { return t < 8 ? 1000 / 30 : 1000 / 60; }, 60).level >= 2, "a busy start was held against it");
});
test("paused, or out of sight, the crowd and the wind are silent, and they come back", function () {
  var gains = [], node = function () { var g = { value: 0, setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {}, setTargetAtTime: function () {}, linearRampToValueAtTime: function () {}, cancelScheduledValues: function () {} }; gains.push(g); return { connect: function () {}, start: function () {}, stop: function () {}, frequency: g, gain: { value: 0, setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {}, linearRampToValueAtTime: function () {}, setTargetAtTime: function () {}, cancelScheduledValues: function () {} } }; };
  var H = game({}, { audio: true }), cc = H.cc, was = H.sandbox.window.AudioContext, made = []; H.sandbox.window.AudioContext = function () { was.call(this); var mk = this.createGain; this.createGain = function () { var n = mk(); made.push(n); return n; }; };
  bare(cc); run(cc, 1.5); var were = made.map(function (n) { return n.gain.value; }); run(cc, 0.1); var loud = made.filter(function (n, i) { return i < were.length && n.gain.value !== were[i] && n.gain.value > 0.02; }); assert.strictEqual(loud.length, 2, "the crowd and the wind are not both heard");
  H.fire("document", "keydown", { key: "p", target: {}, preventDefault: function () {} }); loud.forEach(function (n) { assert.strictEqual(n.gain.value, 0, "it goes on while paused"); });
  cc.tap(); run(cc, 1.5); assert(loud.some(function (n) { return n.gain.value > 0.02; }), "it did not come back"); H.document.hidden = true; H.fire("document", "visibilitychange"); loud.forEach(function (n) { assert.strictEqual(n.gain.value, 0, "it goes on in a tab that is out of sight"); });
});
test("a best is never lost: not to another tab, and not with a page closed in the air, which pays its golden spin once", function () {
  var H = game(best(100)), cc = H.cc; bare(cc); H.store[BEST] = "5000"; cc.fly().z = 400; land(cc); assert.strictEqual(H.store[BEST], "5000", "a second tab wrote its older best over it");
  H = game(best(100)); H.store[BEST] = "700"; H.fire("window", "storage", { key: BEST }); H.store[BEST] = "50"; H.fire("window", "storage", { key: BEST }); bare(H.cc); H.cc.fly().z = 500; land(H.cc); assert(!H.cc.state().newBest, "the other tab's best was not taken up");
  var store = Object.assign({}, BASE, best(300)); for (var n = 0; n < 3; n++) { H = harness(store); bare(H.cc); run(H.cc, 0.4); H.cc.fly().z = 393 - 5 * n; run(H.cc, 0.1); H.fire("window", "pagehide"); store = H.store; } assert(+store[BEST] >= 393, "closed in the air, the best was not kept"); assert.strictEqual(+store["rollcorn-hang-golds"], 1, store["rollcorn-hang-golds"] + " golden spins for one best");
  H = game(best(300)); cc = H.cc; bare(cc); cc.fly().z = 393; run(cc, 0.1); H.document.hidden = true; H.fire("document", "visibilitychange"); H.fire("window", "pagehide"); H.document.hidden = false; cc.tap(); land(cc); assert(cc.state().newBest && +H.store[BEST] === cc.state().pts, "the page came back, and its own note was taken for another tab's best");
});
test("another tab's season card, touchdowns and last punts are taken up", function () {
  var H = game(), cc = H.cc; H.store["rollcorn-hang-td"] = "2"; H.fire("window", "storage", { key: "rollcorn-hang-td" }); assert.strictEqual(cc.slot().td, 2); H.store["rollcorn-hang-hist"] = "{broken"; H.fire("window", "storage", { key: "rollcorn-hang-hist" }); H.store["rollcorn-hang-hist"] = JSON.stringify([{ d: 90, t: 9 }, { d: 90, t: 9 }]); H.fire("window", "storage", { key: "rollcorn-hang-hist" }); bare(cc); land(cc); assert.strictEqual(JSON.parse(H.store["rollcorn-hang-hist"]).length, 3);
});
test("coming back there is a moment's grace, and the last kicker runs in again", function () {
  function left(pause) { var H = game(), cc = H.cc, g = bare(cc), n = 0, hit = false, was = g.f.send; g.f.send = function (k, d) { if (k === "land" || k === "strike") hit = true; was(k, d); }; go(cc, function () { return g.f.vy < 0 && g.f.due() < 0.13; }); if (pause) { H.fire("document", "keydown", { key: "p", target: {}, preventDefault: function () {} }); cc.tap(); } var vy = g.f.vy; while (g.f.vy <= 0 && g.f.vy <= vy + 1 && !hit && n < 400) { cc.step(DT, true); n++; } return n * DT; }
  var quick = left(false), slow = left(true); assert(slow > quick + 0.2, "it landed " + slow.toFixed(2) + " s after coming back, " + quick.toFixed(2) + " without the pause");
  var H = game(), cc = H.cc, g = bare(cc), f = g.f; f.y = 0.5; f.vy = 0; f.rolling = true; f.vz = 3; go(cc, function () { return f.last && f.last.t > f.last.T - 0.15; }); H.fire("document", "keydown", { key: "p", target: {}, preventDefault: function () {} }); cc.tap(); assert(f.last.t < 0.05, "he did not run in again");
});
test("every stretch of road there is can be laid out", function () {
  var w = { console: console }, box, sizes = {}, n; w.window = w; box = vm.createContext(w); ["flight.js", "town-index.js", "route.js"].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(PUB, f), "utf8"), box, { filename: f }); });
  Object.keys(w.RCTownIndex).forEach(function (f) { for (n in w.RCTownIndex[f]) sizes[n] = w.RCTownIndex[f][n]; }); var LONG = w.RCFlight.LONG, wrong = [], ks = Object.keys(w.RCRoute.places); assert(ks.length > 60, "only " + ks.length + " places");
  ks.forEach(function (k) { [137, 211, 5].forEach(function (s) { try { var p = w.RCRoute.plan({ k: k, a: 170, b: 170 + (LONG[k] || 250), s: s }, sizes); if (!LONG[k]) throw new Error("has no length in flight.js"); if (!p.things.length || !p.ground.length) throw new Error("is empty"); p.things.forEach(function (t) { if (!isFinite(t.x) || !isFinite(t.z) || !isFinite(t.cx) || !isFinite(t.cz)) throw new Error(t.n + " stands nowhere"); }); w.RCRoute.near(k, 40, { a: 170, plan: p }); } catch (e) { if (wrong.join().indexOf(k + ":") < 0) wrong.push(k + ": " + e.message); } }); });
  Object.keys(LONG).forEach(function (k) { if (k !== "bowl" && !w.RCRoute.places[k]) wrong.push(k + ": no plan"); }); assert(!wrong.length, wrong.join("; "));
});
test("one street that cannot be laid out is laid out as another, and the picture goes on", function () {
  var w = { console: { warn: function () {} } }, box; w.window = w; box = vm.createContext(w); ["flight.js", "route.js"].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(PUB, f), "utf8"), box, { filename: f }); }); w.RCRoute.places.linn = function () { throw new Error("w is not defined"); };
  var e = { k: "linn", a: 400, b: 650, s: 3 }; try { w.RCRoute.draw({ oz: 0, see: { }, f: { road: [e] }, s: {}, street: { ready: true, sizes: {}, has: function () { return false; } }, t: 0, tick: 1, level: 3, put: function () {}, M: {}, fx: function () {} }); } catch (err) { assert(e.plan, "it threw " + err.message); } assert(e.plan && e.plan.ground.length, "no plan");
});
test("the afterburner: tapping while it burns costs no dive, and no light runs ahead of the ball", function () {
  function go1(taps) { var H = game(), cc = H.cc, g = bare(cc), n = 0; cc.kit("S"); go(cc, function () { return g.f.vy < 0; }); var d = g.f.dives; cc.use(); cc.step(DT, true); while (g.S.burn > 0 && n < 2000) { if (taps && n % 15 === 0) cc.tap(); cc.step(DT, true); assert(!(g.S.burn > 0) || !g.S.light, "a light on the grass while it burns"); n++; } return [d, g.f.dives, g.f.z]; }
  var a = go1(false), b = go1(true); assert.strictEqual(b[1], b[0], b[0] - b[1] + " dives gone"); assert(Math.abs(a[2] - b[2]) < 3);
});
test("a rewind after a missed last kick winds something back", function () {
  function back(boots) { var cc = game().cc, g = bare(cc), f = g.f, at; f.boots = boots; cc.kit("H"); go(cc, function () { return f.y < 6 && f.vy < 0; }); put(f, "returner", f.z + f.vz * f.toGrass()); go(cc, function () { return f.last || g.S.back; }); at = f.z; go(cc, function () { return g.S.back; }); go(cc, function () { return !g.S.back; }); return at - f.z; }
  var none = back(0), one = back(1); assert(one > 3, "caught, missed, and wound back " + one.toFixed(2) + " yards"); assert(Math.abs(one - none) < 3, one + " and " + none);
});
test("a power-up waits while a runner has the ball, and with a tailwind the light stands where it will land", function () {
  var cc = game().cc, g = bare(cc), f = g.f; go(cc, function () { return f.vy < 0; }); f.grip = null; g.S.wind = 2; cc.step(DT, true); var a = g.S.wind; f.last = { o: { z: f.z, kind: "returner" }, t: 0, T: 9, near: 0.2 }; run(cc, 0.3); assert(Math.abs(g.S.wind - a) < 0.02, "it burnt away in his arms: " + (a - g.S.wind).toFixed(2));
  var f2 = new F.Flight(); f2.obs.length = 0; f2.next = 1e9; f2.stand = 0; f2.lay = function () {}; f2.launch(45, 0.9, 0); while (f2.vy > 0 || f2.toGrass() > 1.1) f2.step(DT, { wind: 9 }); var at = f2.path(false).z, z; while (f2.vy < 0) { z = f2.z; f2.step(DT, { wind: 9 }); } assert(Math.abs(at - z) < 1.2, "off by " + (at - z).toFixed(1) + " yards");
});
test("lock-on during the fireworks brings the ball down: it never climbs away for good", function () {
  [0.05, 0.2, 0.4, 0.6, 0.9, 1.1, 1.3].forEach(function (wait) {
    var shot = 0, landed = false, f = new F.Flight(function (k) { if (k === "shell") shot++; }), top = 0, i, y;
    f.obs.length = 0; f.next = 1e9; f.stand = 0; f.lay = function () {}; f.launch(45, 0.9, 0); for (i = 0; i < 2000 && f.vy > -8; i++) f.step(DT);
    put(f, "mortars", f.z + 1); f.y = 1.2; for (i = 0; i < 200 && !f.shells; i++) f.step(DT); assert(f.shells, "the fireworks never went off");
    for (i = 0; i < wait / DT; i++) f.step(DT); var before = shot; put(f, "tramp", f.z + 60); y = f.y; assert(f.home(), "nothing to lock on to"); assert(!f.shells, wait + " s: the shells go on");
    for (i = 0; i < 6 / DT && f.diving; i++) { f.step(DT); top = Math.max(top, f.y); }
    assert(top <= y + 1 && !f.diving, wait + " s: it climbed from " + y.toFixed(0) + " to " + top.toFixed(0)); assert.strictEqual(shot, before);
  });
});
test("no punt ends with a last kick still in hand", function () { var left = 0; for (var n = 0; n < 300; n++) { var f = new F.Flight(function () {}); f.launch(30 + 25 * Math.random(), 0.4 + 0.6 * Math.random(), 0); for (var i = 0; i < 60 * 90 && f.flying; i++) { if (Math.random() < 0.03) f.press(); f.step(1 / 60); } if (!f.flying && f.boots > 0 && !f.gone) left++; } assert.strictEqual(left, 0, left + " of 300"); });
test("small ones: a damaged drills save, the same yard is no best, aiming is playing, a second thumb does not aim, Sound gives the space bar back", function () {
  [1e17, 1e308, "x", -4].forEach(function (n) { assert(game({ "rollcorn-hang-drills": JSON.stringify({ rank: n, stars: n, next: n, on: [] }) }).cc.drills().on.length === 3); });
  var H = game(best(120)), cc = H.cc, g = bare(cc); g.f.z = 120.25; g.f.vz = 0.5; g.f.boots = 0; g.f.y = 0.4; g.f.vy = 0; g.f.rolling = true; land(cc); if (cc.state().pts === 120) assert(!cc.state().bestGold && !cc.state().newBest, "a golden spin for the same yard");
  H = game(); cc = H.cc; tee(cc); run(cc, 0.5); function at(id, y) { return { pointerId: id, pointerType: "touch", clientX: 300, clientY: y, button: 0, preventDefault: function () {} }; } H.fire("cc-field", "pointerdown", at(1, 300)); H.fire("cc-field", "pointermove", at(1, 260)); var a = cc.aim(); H.fire("cc-field", "pointerdown", at(2, 100)); H.fire("cc-field", "pointermove", at(2, 90)); assert.strictEqual(cc.aim(), a, "the second thumb moved the aim"); H.fire("window", "pointerup", at(2, 90)); assert.strictEqual(cc.state().phase, "intro", "the second thumb kicked");
});
test("with reduced motion the picture between two punts fades through black, and nothing sweeps across", function () {
  function blacks(calm) {
    var tmp = path.join(require("os").tmpdir(), "calm-" + process.pid + ".js"), src = fs.readFileSync(path.join(PUB, "hang-time.js"), "utf8"); if (calm) { assert(/var CALM = !!\(/.test(src)); src = src.replace("var CALM = !!(", "var CALM = true || !!("); }
    fs.writeFileSync(tmp, src); var H, cc, n = 0, i; try { H = game({}, { record: true, game: tmp }); } finally { fs.unlinkSync(tmp); } cc = H.cc; bare(cc); cc.fly().z = 90; cc.fly().boots = 0; land(cc);
    for (i = 0; i < 400 && !cc.teeing(); i++) { if (i % 40 === 39) cc.tap(); H.log.length = 0; cc.step(1 / 60); if (H.log.some(function (e) { return e[0] === "moveTo" && e[1][0] < -250; })) n++; } return n;
  }
  assert(blacks(false) > 3, "the wipe is not seen by this test"); assert.strictEqual(blacks(true), 0, "the wipe still sweeps");
});
test("a finger whose lifting was never told does not lock the field: the next first finger aims and kicks", function () {
  var H = game(), cc = H.cc; tee(cc); run(cc, 0.5); function at(id, y) { return { pointerId: id, isPrimary: true, pointerType: "touch", clientX: 300, clientY: y, button: 0, preventDefault: function () {} }; }
  H.fire("cc-field", "pointerdown", at(1, 300)); H.fire("cc-field", "pointermove", at(1, 280)); H.fire("cc-field", "pointerdown", at(2, 300)); H.fire("window", "pointerup", at(2, 300)); assert.notStrictEqual(cc.state().phase, "intro", "the tap was not taken");
});

// ---------- the machine
function machine(more, opts) { var H = game(Object.assign({ "rollcorn-hang-spins": "9", "rollcorn-hang-harvest": "0|0", "rollcorn-hang-earned": "900000", "rollcorn-hang-kernels": "500" }, more || {}), opts), cc = H.cc; for (var i = 0; i < 30; i++) cc.step(DT, true); H.fire("cc-spin", "click", {}); H.ui = cc.slot(); return H; }
function tapAt(H, x) { H.fire("cc-field", "pointerdown", { pointerType: "mouse", pointerId: 1, button: 0, clientX: x, clientY: 0, preventDefault: function () {} }); }
function state(cc, name, secs) { var t = 0; while (cc.slot().state !== name && t < (secs || 6)) { cc.step(DT, true); t += DT; } assert.strictEqual(cc.slot().state, name); return t; }
test("the reels stop at 0.45, 0.80 and 1.15 seconds, and six tenths later when three are coming", function () {
  [["CLP", 1.15], ["LLL", 1.75]].forEach(function (q) { var H = machine(), cc = H.cc, t = 0, ends = []; cc.force(q[0]); cc.pull(); while (cc.slot().state === "spinning" && t < 5) { cc.step(DT, true); t += DT; while (ends.length < cc.slot().stopped) ends.push(t); } assert.deepStrictEqual(cc.slot().sp.syms, q[0]); [0.45, 0.8, q[1]].forEach(function (w, i) { assert(Math.abs(ends[i] - w) < 0.03, q[0] + ": reel " + (i + 1) + " at " + ends[i]); }); });
});
function small(H, pend) { var cc = H.cc, u = H.ui; for (var i = 0; i < 400; i++) { cc.spins(9 - cc.spins()); cc.pull(); cc.settleNow(); if (u.state === "pair") return; if (u.state === "kick") cc.tapSlot("main"); if (u.state !== "idle") cc.keepIt(); u.rewardQ = []; u.td = 0; } throw new Error("no pair in 400 pulls"); }
test("a win of 25 corn or less keeps itself, a bigger one asks, and the big button keeps it and pulls again", function () {
  var H = machine(), cc = H.cc, u = H.ui, bank; small(H); u.td = 0; assert(u.pend <= 25); bank = cc.fx().bank; var had = u.pend, t = state(cc, "idle", 2); assert(t > 0.4 && t < 0.8, "kept after " + t); assert(cc.fx().bank >= bank + had);
  u.state = "double"; u.pend = 60; u.doubles = 0; u.winNow = -9; u.sp = { syms: "LLL", pay: 60 }; run(cc, 3); assert.strictEqual(u.state, "double", "sixty corn kept itself"); bank = cc.fx().bank; var n = cc.spins(); cc.tapSlot("main"); assert.strictEqual(u.state, "spinning"); assert.strictEqual(cc.spins(), n - 1); assert(cc.fx().bank >= bank + 60);
});
test("after a small win has kept itself it can still be put back on the machine, for exactly what it was", function () {
  for (var n = 0; n < 12; n++) { var H = machine(), cc = H.cc, u = H.ui; small(H); u.td = 0; var bank = cc.fx().bank, p = u.pend; state(cc, "idle", 2); if (!u.back) continue; var after = cc.fx().bank; cc.putBack(); assert.strictEqual(u.state, "respin"); assert.strictEqual(cc.fx().bank, after - p); assert.strictEqual(+H.store["rollcorn-hang-kernels"], after - p); assert(!u.back); cc.putBack(); assert.strictEqual(cc.fx().bank, after - p, "taken twice"); return; } throw new Error("never offered");
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
