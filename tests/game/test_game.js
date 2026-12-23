// Headless tests for Hang Time (public/hang-time.js), run with: node tests/game/test_game.js
// Each test loads the game afresh in the harness, with the saved storage it needs, and drives it through the #cctest hook.
// The clock is Central time, so the daylight-saving tests mean what they say on any machine.
process.env.TZ = "America/Chicago";
var assert = require("assert"), path = require("path"), fs = require("fs"), vm = require("vm"), cp = require("child_process");
var harness = require("./harness");

var tests = [];
function test(name, fn) { tests.push([name, fn]); }

function steps(cc, sec) { for (var t = 0; t < sec - 1e-9; t += 1 / 60) cc.step(1 / 60, true); }
function dayKey(d) { return "rollcorn-hang-day-" + d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
var today = dayKey(new Date());
// tap, and wait, until a punt is up (the machine may have to be put away first)
function toPlay(cc) {
  for (var k = 0; k < 40 && cc.state().phase !== "play"; k++) { cc.tap(); if (cc.state().phase !== "play") steps(cc, 0.5); }
  assert.strictEqual(cc.state().phase, "play", "could not get a punt up");
}
// bring the punt down and wait until it has landed and been scored
function land(cc) {
  cc.finishNow();
  for (var k = 0; k < 900 && cc.state().phase !== "over"; k++) cc.step(1 / 60, true);
  assert.strictEqual(cc.state().phase, "over", "the punt never finished");
}
function keepUp(cc, frames, quiet) {
  var S = cc.state();
  for (var f = 0; f < frames; f++) { S.safe = 9; cc.fly().point(0, 11); cc.step(1 / 60, quiet !== false); }
}
// a fake clock: new Date() and Date.now() say `ms`; dates built from parts are real
function clock(ms) {
  return class extends Date {
    constructor() { if (arguments.length) super(...arguments); else super(ms); }
    static now() { return ms; }
  };
}
// counts writes to one property of a stub element
function writes(el, prop) {
  var v = el[prop], n = 0;
  Object.defineProperty(el, prop, { get: function () { return v; }, set: function (x) { v = x; n++; }, configurable: true });
  return function () { return n; };
}
function gradients(H) { return (H.calls.createLinearGradient || 0) + (H.calls.createRadialGradient || 0); }

// ---------- item 1: the field's rhythm
test("beat: obstacles spawn at the field's rhythm, and no top-level name is declared twice", function () {
  var H = harness({}), cc = H.cc;
  toPlay(cc);
  var S = cc.state(), f = cc.fly(), seen = [], zs = [];
  S.dreamAt = 0;
  for (var n = 0; n < 60 * 30; n++) { S.safe = 1e9; f.hang = 1; f.point(0, 5); cc.step(1 / 60, true); f.obs.forEach(function (o) { if (seen.indexOf(o) < 0) { seen.push(o); zs.push(o.z); } }); }
  assert.strictEqual(S.phase, "play");
  zs.sort(function (a, b) { return a - b; });
  assert(seen.length > 25, "only " + seen.length + " things in 30 s");
  assert(zs[0] >= 55, "something stands " + zs[0].toFixed(0) + " yards from the kick");
  var r = cp.spawnSync(process.execPath, [path.join(__dirname, "names.js")], { encoding: "utf8" });
  assert.strictEqual(r.status, 0, "names.js: " + (r.stdout + r.stderr).trim());
});

// ---------- the coffin corner and momentum
function fresh() { return harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today }); }
// ---------- the physics: bounces, drop kicks, flying tackles, updrafts, fixed steps
test("drills: three at a time; one done pays and is replaced, three make a rank with two spins, and it is all saved", function () {
  var H = fresh(), cc = H.cc; toPlay(cc);
  assert.deepStrictEqual(Array.from(cc.drills().on, function (d) { return d.id; }), ["truck", "corn", "boot"]);
  var S = cc.state(), spins = cc.spins(0);
  S.trucks = 3; S.bootMax = 2; S.got = 0; keepUp(cc, 2);
  assert(cc.drills().stars === 2 && S.got >= 30, "two drills done, " + cc.drills().stars + " counted");
  S.got = 60; keepUp(cc, 2);
  assert(cc.drills().rank === 1 && cc.drills().stars === 0 && cc.spins(0) >= spins + 2, "no promotion");
  land(cc);
  var on = cc.drills().on, ids = Array.from(on, function (d) { return d.id; });
  assert(on.length === 3 && !on.some(function (d) { return d.done; }) && ids.indexOf("truck") < 0, "not replaced: " + ids);
  var again = harness(H.store).cc.drills();
  assert.deepStrictEqual(JSON.stringify(again), JSON.stringify(cc.drills()));
  ["{", "[]", '{"on":[{"id":"constructor","need":3}]}', '{"on":null,"rank":"x"}'].forEach(function (bad) { assert.strictEqual(harness({ "rollcorn-hang-drills": bad }).cc.drills().on.length, 3); });
});
test("start: the page opens ready to punt, with the machine one button away", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "3" });
  steps(H.cc, 0.5);
  assert.strictEqual(H.els["cc-spin"].hidden, false);
  assert.strictEqual(H.els["cc-spin"].textContent, "Slots (3 spins)");
  H.fire("cc-spin", "click"); steps(H.cc, 0.1);
  assert.strictEqual(H.els["cc-spin"].textContent, "Spin (3 left)");
  assert.strictEqual(harness(H.store).cc.state().phase, "intro");
  H = harness(H.store); steps(H.cc, 0.5); H.cc.tap();
  assert.strictEqual(H.cc.state().phase, "play", "the first tap did not punt");
});

// ---------- item 2: an old cause code
test("old cause code: five saved storms ({c:'S'}), then ten punts, no exception, history saved", function () {
  var hist = [];
  for (var i = 0; i < 5; i++) hist.push({ c: "S" });
  var H = harness({ "rollcorn-hang-hist": JSON.stringify(hist) }), cc = H.cc;
  for (var p = 0; p < 10; p++) { toPlay(cc); land(cc); }
  var saved = JSON.parse(H.store["rollcorn-hang-hist"]);
  assert.strictEqual(saved.length, 15, "history holds " + saved.length + " punts");
  assert(saved.every(function (h) { return h.c !== "S"; }), "an S is still in the history");
  assert.notStrictEqual(H.store["rollcorn-hang-nem"], "S");
});

// ---------- item 3: the ear fills as many times as it is owed
test("full ears: keeping 400 corn with 10 in the ear pays 10 ears (+500), cob < 40, reload keeps the total", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-cob": "10" }), cc = H.cc, ui = cc.slot();
  ui.state = "double"; ui.pend = 400; ui.sp = { syms: "FFF", pay: 400 };
  var bank0 = cc.fx().bank;
  cc.keepIt();
  assert.strictEqual(cc.fx().bank - bank0, 900, "bank gained " + (cc.fx().bank - bank0));
  assert.strictEqual(cc.cob(), 10);
  var H2 = harness(H.store);
  assert.strictEqual(H2.cc.fx().bank, cc.fx().bank, "reload changed the bank");
  assert.strictEqual(H2.cc.cob(), cc.cob(), "reload changed the ear");
});
test("old save: an ear saved over full (cob 95) pays its two ears when the game loads", function () {
  var H = harness({ "rollcorn-hang-cob": "95", "rollcorn-hang-kernels": "10", "rollcorn-hang-earned": "10" });
  assert.strictEqual(H.cc.cob(), 15);
  assert.strictEqual(H.cc.fx().bank, 110, "bank " + H.cc.fx().bank);
  assert.strictEqual(H.store["rollcorn-hang-cob"], "15");
});

// ---------- item 5: a stray tap at game over
test("stray tap at game over: a tap 0.3 s after the last ball lands leaves the machine up", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": "x" }), cc = H.cc;
  for (var life = 0; life < 3; life++) { toPlay(cc); land(cc); }
  assert.strictEqual(cc.lives(), 0);
  steps(cc, 0.3);
  cc.tap(); cc.step(1 / 60, true);
  assert.strictEqual(H.els["cc-spin"].hidden, false, "the stray tap put the machine away");
  steps(cc, 1);
  cc.tap(); cc.step(1 / 60, true);
  assert.strictEqual(H.els["cc-spin"].hidden, true, "a tap a second later should put it away");
});

// ---------- item 10: punting during a jackpot pour
test("pour then punt: after a forced jackpot, a punt within 1 s leaves the corn chip on the real total", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spins": "4", "rollcorn-hang-pot": "500" }), cc = H.cc, ui = cc.slot();
  cc.force("CCC"); cc.pull(); steps(cc, 3.2);
  assert(ui.pour, "the jackpot should still be pouring");
  cc.tap(); steps(cc, 0.4); cc.tap();
  assert.strictEqual(cc.state().phase, "play");
  cc.state().got = 120;
  land(cc); steps(cc, 6);
  assert.strictEqual(Math.round(cc.fx().shownBank), cc.fx().bank, "chip shows " + Math.round(cc.fx().shownBank) + ", bank is " + cc.fx().bank);
});

// ---------- item 11: leaving the page mid-punt
test("pagehide banks corn: corn and spins earned mid-punt are in storage after pagehide, and paid once", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-kernels": "100", "rollcorn-hang-earned": "100" }), cc = H.cc;
  toPlay(cc);
  var S = cc.state();
  S.got = 37; S.pts = S.base + 160;                  // 160 points: one spin's worth
  H.fire("window", "pagehide", { persisted: false });
  assert.strictEqual(H.store["rollcorn-hang-kernels"], "137", "kernels saved " + H.store["rollcorn-hang-kernels"]);
  assert.strictEqual(H.store["rollcorn-hang-spins"], "1", "spins saved " + H.store["rollcorn-hang-spins"]);
  land(cc);                                          // the page stayed: the landing pays it, once
  assert.strictEqual(H.store["rollcorn-hang-kernels"], "137");
  assert.strictEqual(H.store["rollcorn-hang-spins"], "1");
});

// ---------- item 12: daylight saving
function streakAt(ms, lastDay) {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": lastDay, "rollcorn-hang-streak": "4" }, { Date: clock(ms) });
  return H.store["rollcorn-hang-streak"];
}
test("dst streak: the clock is Central time", function () {
  assert.strictEqual(new Date(2027, 2, 13, 12).getTimezoneOffset(), 360);
  assert.strictEqual(new Date(2027, 2, 15, 12).getTimezoneOffset(), 300);
});
test("dst streak: 2027-03-14 00:30 Central, last play 2027-03-13: the streak continues", function () {
  assert.strictEqual(streakAt(Date.UTC(2027, 2, 14, 6, 30), "rollcorn-hang-day-2027-3-13"), "5");
});
test("dst streak: 2027-03-15 00:30 Central (the first night after the clocks go forward), last play 03-14", function () {
  assert.strictEqual(streakAt(Date.UTC(2027, 2, 15, 5, 30), "rollcorn-hang-day-2027-3-14"), "5");
});
test("dst streak: 2027-11-07 23:30 Central (the day the clocks go back), last play 11-06", function () {
  assert.strictEqual(streakAt(Date.UTC(2027, 10, 8, 5, 30), "rollcorn-hang-day-2027-11-6"), "5");
});
test("dst streak: site.js's copy of dayKey steps the calendar too", function () {
  var site = fs.readFileSync(path.join(__dirname, "../../public/site.js"), "utf8");
  var m = /var dayKey = function \(back\) \{[\s\S]*?\n    \};/.exec(site);
  assert(m, "dayKey not found in site.js");
  function key(ms, back) { return vm.runInNewContext("(" + m[0].replace(/^var dayKey = /, "").replace(/;$/, "") + ")(" + back + ")", { Date: clock(ms) }); }
  assert.strictEqual(key(Date.UTC(2027, 2, 15, 5, 30), 1), "rollcorn-hang-day-2027-3-14");
  assert.strictEqual(key(Date.UTC(2027, 10, 8, 5, 30), 1), "rollcorn-hang-day-2027-11-6");
  assert.strictEqual(key(Date.UTC(2027, 2, 15, 5, 30), 0), "rollcorn-hang-day-2027-3-15");
});

// ---------- item 9: timed presses act as the key or button goes down
function press(H, type, target, extra) {
  var ev = { key: " ", target: target, repeat: false, button: 0, prevented: false, preventDefault: function () { this.prevented = true; } };
  for (var k in extra || {}) ev[k] = extra[k];
  if (typeof target === "string") { H.fire(target, type, ev); return ev; }
  H.fire("window", type, ev); H.fire("document", type, ev);
  return ev;
}
test("space on keydown: Space on the Punt button punts at key-down; the key coming up does nothing", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today }), cc = H.cc;
  var go = H.els["cc-go"]; go.tagName = "BUTTON";
  steps(cc, 0.5);
  assert.strictEqual(cc.state().phase, "intro");
  press(H, "keydown", go);
  assert.strictEqual(cc.state().phase, "play", "no punt at key-down");
  press(H, "keydown", go, { repeat: true });
  var up = press(H, "keyup", go);
  if (!up.prevented) H.fire("cc-go", "click");       // what a browser does when Space comes up on a button
  assert.strictEqual(cc.state().taps.length, 0, "the key coming up (or held) tapped again");
});
test("kick on press: the bonus kick is judged as the button or Space goes down, and its click keeps nothing", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "6" }), cc = H.cc, ui = cc.slot();
  var spin = H.els["cc-spin"]; spin.tagName = "BUTTON";
  cc.force("GGG"); cc.pull();
  for (var k = 0; k < 600 && ui.state !== "kick"; k++) cc.step(1 / 60, true);
  assert.strictEqual(ui.state, "kick");
  press(H, "pointerdown", "cc-spin");
  assert.strictEqual(ui.state, "double", "a press on Kick! did not kick");
  H.fire("window", "pointerup", {}); H.fire("cc-spin", "click", {});
  assert.strictEqual(ui.state, "double", "the click that ended the press also answered Keep");
  ui.state = "idle"; ui.pend = 0;
  cc.force("GGG"); cc.pull();
  for (k = 0; k < 600 && ui.state !== "kick"; k++) cc.step(1 / 60, true);
  press(H, "keydown", spin);
  assert.strictEqual(ui.state, "double", "Space on Kick! did not kick at key-down");
});

// ---------- item 8: two tabs
test("two tabs: a storage event with new spins and corn updates this page's own", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "2", "rollcorn-hang-kernels": "40" }), cc = H.cc;
  H.store["rollcorn-hang-spins"] = "9"; H.store["rollcorn-hang-kernels"] = "777";
  H.fire("window", "storage", { key: "rollcorn-hang-spins", newValue: "9" });
  H.fire("window", "storage", { key: "rollcorn-hang-kernels", newValue: "777" });
  assert.strictEqual(cc.spins(), 9);
  assert.strictEqual(cc.fx().bank, 777);
});

// ---------- items 15 to 18
test("nemesis unlock announced: the ball the nemesis bonus unlocks is named", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-kernels": "990",
                    "rollcorn-hang-earned": "990", "rollcorn-hang-nem": "C", "rollcorn-hang-nemfree": "9" }), cc = H.cc;
  toPlay(cc); land(cc);
  assert.strictEqual(cc.state().unlocked, "Night light");
});
test("second 2x paid as corn: three footballs with 2X already waiting pay 25 more corn", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "3", "rollcorn-hang-next2x": "1" }), cc = H.cc, ui = cc.slot();
  cc.force("FFF"); cc.pull();
  for (var k = 0; k < 600 && ui.state === "spinning"; k++) cc.step(1 / 60, true);
  assert.strictEqual(ui.pend, 50);
});
test("auto is not idle: twenty-five seconds of auto pulls at game over is not a long pause", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": "x" }), cc = H.cc, ui = cc.slot();
  for (var life = 0; life < 3; life++) { toPlay(cc); land(cc); }
  steps(cc, 1);
  cc.spins(40);
  ui.auto = true; ui.autoT = 0;
  for (var f = 0; f < 60 * 25 && !cc.care().idleGift; f++) { if (ui.state === "idle") cc.force("KFP"); cc.step(1 / 60, true); }
  assert.strictEqual(cc.care().idleGift, false);
});
test("no words on the field: while the ball is up, all the writing is on the scoreboard, the corners and the painted grass", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-used": "9", "rollcorn-hang-spinday": today, "rollcorn-hang-best": "1" }, { record: true }), cc = H.cc;
  toPlay(cc); keepUp(cc, 30);
  var S = cc.state(), codes = "TBPUS";
  cc.step(1 / 60, false); H.log.length = 0;
  for (var i = 0; i < 300 && S.phase === "play"; i++) {
    if (i % 60 === 0) { cc.kit(codes.charAt(i / 60)); cc.use(); cc.momentum(0.7); }
    S.safe = 9; if (i % 40 === 0) cc.tap();
    cc.step(1 / 60, false);
  }
  var low = H.log.filter(function (c) { return (c[0] === "fillText" || c[0] === "strokeText") && c[1][2] > 78 && c[1][2] < 400 && /[A-Z]{3}/.test(c[1][0]); });
  assert(!low.length, "written on the field: " + low.slice(0, 3).map(function (c) { return c[1][0]; }).join(", "));
});
test("best distance saved: a new longest punt saves the distance it came down at", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today }), cc = H.cc;
  toPlay(cc); keepUp(cc, 90);
  var d = cc.state().dist;
  land(cc);
  assert.strictEqual(H.store["rollcorn-hang-bestdist"], String(Math.round(d)));
});

// ---------- items 13 and 14: work the frame no longer does
test("write on change: steady frames write no button text, and the score only when it changes", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": "x" }), cc = H.cc;
  steps(cc, 0.5);
  var n = ["cc-spin", "cc-keep", "cc-double"].map(function (id) { return [writes(H.els[id], "textContent"), writes(H.els[id], "hidden")]; });
  steps(cc, 1);
  var total = n.reduce(function (a, p) { return a + p[0]() + p[1](); }, 0);
  assert.strictEqual(total, 0, total + " writes to the machine's buttons in a second of nothing happening");
  toPlay(cc);
  var score = writes(H.els["cc-score"], "textContent");
  keepUp(cc, 60);
  assert(score() <= 15, "score written " + score() + " times in 60 frames");
});
test("gradients cached: a steady frame with the machine up makes (almost) no gradients", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": "x" }), cc = H.cc;
  steps(cc, 0.1); H.fire("cc-spin", "click");         // the machine waits out of sight until it is asked for
  // ten seconds first: the SPIN button's pulse is cached by its exact colours, a few dozen of them, so the first few
  // seconds fill the cache (before the fix, 18 gradients were made every frame, about 1,080 a second, for good)
  for (var f = 0; f < 600; f++) cc.step(1 / 60, false);
  var was = gradients(H);
  for (f = 0; f < 60; f++) cc.step(1 / 60, false);
  assert(gradients(H) - was <= 5, (gradients(H) - was) + " gradients made in 60 frames");
});
test("off-screen: nothing is drawn while the field is out of view", function () {
  var H = harness({}, { io: true });
  assert(H.observers.length, "the game does not watch for the field leaving the screen");
  H.frame(1000);
  H.io(false);
  var was = H.calls.fillRect || 0;
  H.frame(1016); H.frame(1033);
  assert.strictEqual((H.calls.fillRect || 0) - was, 0, "drew while out of view");
  H.io(true); H.frame(1050);
  assert((H.calls.fillRect || 0) > was, "did not draw once back in view");
});
test("one noise buffer: every thud plays the same buffer", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today }, { audio: true }), cc = H.cc;
  for (var p = 0; p < 2; p++) { toPlay(cc); land(cc); }
  assert(H.audio.sources >= 3, "only " + H.audio.sources + " thuds played");
  assert.strictEqual(H.audio.buffers, 1, H.audio.buffers + " noise buffers made");
});

// ---------- Task 10: the slots, honest at every stake
// spec item 6 and 7: the machine's own return, with everything it deals counted in, is 95% at every stake
function rtpRun(stakes) {                            // each test measures only its own rows, so they can run side by side
  var r = cp.spawnSync(process.execPath, [path.join(__dirname, "rtp.js"), "--stakes", stakes, "--pulls", process.env.RTP_PULLS || "2000000"], { encoding: "utf8" });
  assert(!r.error, String(r.error));
  return (r.stdout + r.stderr).trim();
}
test("rtp: the machine returns 94.5-95.5% at stakes 1, 2 and 3 (ear excluded), counting dry-run help, the streak prize, welcome and hot pulls, and a kick tapped at random", function () {
  var out = rtpRun("1,2,3"), rows = {}, m, re = /^\s+(\d)\s+([\d.]+)%\s+\+([\d.]+)%/gm;
  while ((m = re.exec(out))) rows[m[1]] = [Number(m[2]), Number(m[3])];
  [1, 2, 3].forEach(function (b) {
    assert(rows[b], "no line for stake " + b + " in:\n" + out);
    assert(rows[b][0] >= 94.5 && rows[b][0] <= 95.5, "stake " + b + ": the machine returns " + rows[b][0] + "%\n" + out);
  });
});
// fix round 1: "2 WINS IN A ROW" is a cue; staking 3 on it, and 1 otherwise, must not beat the machine
test("rtp, stake switching: a player who stakes 3 only on two wins in a row (1 otherwise) gets no more than 96% (hot pulls off)", function () {
  var out = rtpRun("1-3"), m = /^\s+1-3\s+([\d.]+)%/m.exec(out);
  assert(m, "no 1-3 line in:\n" + out);
  assert(Number(m[1]) <= 96, "the 1-3 player gets " + m[1] + "%\n" + out);
});

// spec item 19: the last reel takes its time only when the pull is three of a kind (a win), never to show a near miss
test("braking: over 100,000 forced pulls, the last reel slows only on three-of-a-kind wins", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today }), cc = H.cc, ui = cc.slot();
  var REEL = "KFPHCSBLUTG", wrong = [], threes = 0;
  cc.spins(100000);
  for (var i = 0; i < 100000; i++) {
    var s = REEL.charAt(Math.floor(Math.random() * 11)) + REEL.charAt(Math.floor(Math.random() * 11)) + REEL.charAt(Math.floor(Math.random() * 11));
    ui.auto = i % 2 === 1;
    cc.force(s); cc.pull();
    var three = s.charAt(0) === s.charAt(1) && s.charAt(1) === s.charAt(2), r = cc.reels();
    var slowed = !!ui.tease || r[2].kind === "tease" || ui.stopAt[2] - ui.stopAt[1] > (ui.auto ? 0.2 : 0.45) + 1e-9;
    if (three) threes += 1;
    if (slowed !== three && wrong.length < 5) wrong.push(s + (slowed ? " slowed" : " did not slow"));
  }
  ui.auto = false;
  assert(threes > 500, "only " + threes + " three-of-a-kinds drawn");
  assert.deepStrictEqual(wrong, []);
});

// spec item 4: an extra life with no room for it is paid in corn; one won on the start screen is kept
function spinOut(cc, ui) { for (var k = 0; k < 600 && ui.state === "spinning"; k++) cc.step(1 / 60, true); }
test("extra life at cap: at game over with two lives already won, three lives pay the life's worth in corn, LIVES FULL", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": "x" }), cc = H.cc, ui = cc.slot();
  for (var life = 0; life < 3; life++) { toPlay(cc); land(cc); }
  steps(cc, 1);
  cc.spins(6);
  for (var n = 0; n < 2; n++) { cc.force("LLL"); cc.pull(); spinOut(cc, ui); }
  assert.strictEqual(cc.extra(), 2);
  cc.force("LLL"); cc.pull(); spinOut(cc, ui);
  assert.strictEqual(ui.msg, "LIVES FULL  +35 CORN");
  assert.strictEqual(ui.state, "double");
  cc.cob(0);
  var bank0 = cc.fx().bank;
  cc.keepIt();
  assert.strictEqual(cc.fx().bank - bank0, 35);
  assert.strictEqual(cc.extra(), 2);
  ui.bet = 2; cc.force("LLL"); cc.pull(); spinOut(cc, ui);          // two spins on it: two lives' worth
  assert.strictEqual(ui.msg, "LIVES FULL  +70 CORN");
});
test("extra life at cap: on the start screen with five lives, three lives pay in corn, LIVES FULL", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today, "rollcorn-hang-extra": "2", "rollcorn-hang-spins": "3" }), cc = H.cc, ui = cc.slot();
  assert.strictEqual(cc.lives(), 5);
  cc.force("LLL"); cc.pull(); spinOut(cc, ui);
  assert.strictEqual(ui.msg, "LIVES FULL  +35 CORN");
  assert.strictEqual(ui.pend, 35);
  assert.strictEqual(cc.lives(), 5);
});
test("extra life on the start screen: a life won before the first punt survives a reload, and is used once", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "3" }), cc = H.cc, ui = cc.slot();
  assert.strictEqual(cc.lives(), 3);
  cc.force("LLL"); cc.pull(); spinOut(cc, ui);
  assert.strictEqual(cc.lives(), 4);
  var H2 = harness(H.store), cc2 = H2.cc;
  assert.strictEqual(cc2.lives(), 4, "the life was lost on reload");
  toPlay(cc2);
  assert.strictEqual(H2.store["rollcorn-hang-extra"], "0");
  assert.strictEqual(harness(H2.store).cc.lives(), 3, "the life was used twice");
});

// spec item 6: the streak prize is in proportion to the stake
test("streak prize by stake: three wins in a row at three spins a pull give three spins back", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "9", "rollcorn-hang-harvest": "0|1001" }), cc = H.cc, ui = cc.slot();
  ui.bet = 3;                                        // (the harvest row is past its last reward, so it adds no spins of its own)
  for (var n = 0; n < 3; n++) { cc.force("KKK"); cc.pull(); spinOut(cc, ui); cc.keepIt(); }
  assert.strictEqual(cc.spins(), 3);
  assert(ui.rewardQ.some(function (r) { return r.text === "3 IN A ROW:  +3 SPINS"; }), JSON.stringify(ui.rewardQ.map(function (r) { return r.text; })));
});
test("streak prize by stake: the run's smallest stake counts, so three wins at 1, 1 and 3 spins give one spin back, and 3, 3, 3 give three", function () {
  [[[1, 1, 3], 1], [[3, 3, 3], 3]].forEach(function (c) {
    var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "9", "rollcorn-hang-harvest": "0|1001" }), cc = H.cc, ui = cc.slot();
    var left = 9;
    c[0].forEach(function (b) { ui.bet = b; cc.force("KKK"); cc.pull(); left -= ui.betNow; spinOut(cc, ui); cc.keepIt(); });
    var texts = ui.rewardQ.map(function (r) { return r.text; });
    assert.strictEqual(cc.spins() - left, c[1], c[0].join(", ") + ": " + JSON.stringify(texts));
    assert(texts.indexOf("3 IN A ROW:  +" + c[1] + (c[1] > 1 ? " SPINS" : " SPIN")) >= 0, JSON.stringify(texts));
  });
});

// spec item 6: a boost is the same corn over the normal rate at any stake, and a hot one is paid back
test("welcome one spin at a time: a new player's three set pulls take one spin each, whatever the stake", function () {
  var H = harness({ "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "6" }), cc = H.cc, ui = cc.slot();
  ui.bet = 3;
  var got = [];
  for (var n = 0; n < 3; n++) { cc.pull(); got.push(ui.betNow + " " + ui.sp.syms + " " + ui.sp.pay); spinOut(cc, ui); if (ui.state === "double") cc.keepIt(); }
  assert.deepStrictEqual(got, ["1 FFF 25", "1 KKK 15", "1 PPP 0"]);
  cc.pull();
  assert.strictEqual(ui.betNow, 3, "the fourth pull should take the stake");
});
test("hot pulls lent: a hot pull lends the same corn at stakes 1 and 3, and later pulls pay it back a little at a time", function () {
  [1, 3].forEach(function (b) {
    var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "30" }), cc = H.cc, ui = cc.slot();
    ui.bet = b;
    cc.care(0, 1); cc.pull();
    assert.strictEqual(H.store["rollcorn-hang-lent"], "5.25", "stake " + b + ": a hot pull lent " + H.store["rollcorn-hang-lent"]);
    var seen = [];
    for (var n = 0; n < 12 && H.store["rollcorn-hang-lent"] !== "0.00"; n++) { cc.care(0, 0); cc.pull(); seen.push(H.store["rollcorn-hang-lent"]); }
    assert.strictEqual(H.store["rollcorn-hang-lent"], "0.00", "stake " + b + ": " + seen.join(" "));
    assert.strictEqual(seen[0], (5.25 - 0.05 * 15 * b).toFixed(2), "stake " + b + ": the first pull back should run 5% under");
    var H2 = harness(Object.assign({}, H.store, { "rollcorn-hang-lent": "60" })), c2 = H2.cc;
    c2.slot().bet = b; c2.care(0, 1);
    assert(c2.care().math.lend < 0, "with 60 corn out, a hot pull should pay back, not lend");
  });
});
test("hot pulls in the welcome: a hot pull lends its corn over the welcome's own odds, and it is paid back only after", function () {
  var H = harness({ "rollcorn-hang-spun": "5", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "30" }), cc = H.cc;
  var m = cc.care(0, 1).math, later = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-spinday": today }).cc.care(0, 1).math;
  assert(m.hit > later.hit + 0.1, "a hot pull in the welcome runs at " + m.hit + ", after it at " + later.hit);
  cc.pull();
  assert.strictEqual(H.store["rollcorn-hang-lent"], "5.25");
  cc.care(0, 0); cc.pull();
  assert.strictEqual(H.store["rollcorn-hang-lent"], "5.25", "paid back in the welcome");
  H = harness({ "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "30" }); cc = H.cc;
  cc.care(0, 1); cc.pull();                          // the first spin is set: a hot machine cannot add to it, so it lends nothing
  assert.strictEqual(cc.slot().sp.syms, "FFF");
  assert.strictEqual(H.store["rollcorn-hang-lent"], undefined);
});

// review focus 5: a save from 2026-11-17, before the sideline (no rollcorn-hang-kit), with an ear saved over full and
// cause codes this build does not know, loads and plays
test("old save: storage from 2026-11-17 (no kit, cob 95, old cause codes) loads, plays a pull and a punt without an exception", function () {
  var hist = [{ t: 4.1, c: "S", bs: 1, bt: 0, y: 210, cv: -1, k: 2 }, { t: 6.8, c: "W", bs: 0, bt: 0, y: 190, cv: 0.31, k: 5 },
              { t: 3.2, c: "C", bs: 2, bt: 1, y: 240, cv: -1, k: 0 }, { t: 5.5, c: "X" }, { t: 2.9, c: "S", bs: 0, bt: 0, y: 260, cv: -1, k: 1 }];
  var old = { "rollcorn-hang-ball": "popcorn", "rollcorn-hang-best": "6.80", "rollcorn-hang-bestscore": "412", "rollcorn-hang-cob": "95",
              "rollcorn-hang-earned": "180", "rollcorn-hang-kernels": "64", "rollcorn-hang-hist": JSON.stringify(hist), "rollcorn-hang-meter": "7",
              "rollcorn-hang-nem": "S", "rollcorn-hang-nemfree": "3", "rollcorn-hang-played": "5", "rollcorn-hang-pot": "150",
              "rollcorn-hang-spinday": "rollcorn-hang-day-2026-11-17", "rollcorn-hang-spins": "4", "rollcorn-hang-spun": "12", "rollcorn-hang-type": "storm",
              "rollcorn-hang-build": "1|1,0,0,0,0", "rollcorn-hang-harvest": "0|140", "rollcorn-hang-refill": String(Date.UTC(2026, 10, 17, 18)),
              "rollcorn-hang-seen": String(Date.UTC(2026, 10, 17, 18)), "rollcorn-hang-streak": "2", "rollcorn-hang-xp": "820",
              "rollcorn-hang-day-2026-11-17": "18.30,5,6.80" };
  var H = harness(old), cc = H.cc, ui = cc.slot();
  assert.strictEqual(H.store["rollcorn-hang-kit"], undefined);
  assert.strictEqual(cc.cob(), 15);
  assert(cc.spins() > 0, "no spins to pull");
  cc.pull(); spinOut(cc, ui);
  if (ui.state === "kick") cc.tapSlot("main");
  if (ui.state === "double" || ui.state === "pair") cc.keepIt();
  assert.strictEqual(ui.state, "idle");
  toPlay(cc); land(cc);
  assert.strictEqual(JSON.parse(H.store["rollcorn-hang-hist"]).length, 6);
});


// ---------- the flight
// in the air with nothing ahead, level, and nothing due to appear
function open(cc) {
  toPlay(cc); var S = cc.state(), f = cc.fly();
  S.dreamAt = 0; f.lift = 0; f.next = 1e9; f.puntAt = 1e9; f.fields.forEach(function (q) { q.laid = true; });
  f.obs.length = f.corn.length = f.orbs.length = f.air.length = 0; f.x = f.vx = f.vy = f.tx = 0; f.y = f.ty = 2; S.safe = 0; S.shield = false; S.hotT = S.mo = 0; cc.kit("");
  return S;
}
function ahead(cc, dz, x, kind) { var f = cc.fly(), o = f.man(x || 0, f.z + dz, "stand"); if (kind) { o.kind = kind; o.h = 14; o.y = 2; } return o; }
test("steering: the ball goes where it is pointed, and stays on the field", function () {
  var cc = fresh().cc, S = open(cc), f = cc.fly();
  f.y = 3; f.point(8, 5); steps(cc, 0.6); assert(Math.abs(f.x - 8) < 0.6 && f.y > 3.6, "at " + f.x + ", " + f.y);
  cc.keys(-1, 0); for (var i = 0; i < 120; i++) { S.safe = 9; f.hang = 1; cc.step(1 / 60, true); } cc.keys(0, 0); assert(f.x < -11 && f.x >= -f.wideX - 0.01, "keys took it to " + f.x);
});
test("controls: a mouse points the ball, a finger drags it, a still finger hits, and E uses the power-up", function () {
  var H = fresh(), cc = H.cc, S = open(cc), f = cc.fly(), no = function () {};
  H.fire("window", "pointermove", { pointerType: "mouse", clientX: 720, clientY: 120 }); assert(f.tx > 6 && f.ty > 8, "mouse: " + f.tx + ", " + f.ty);
  f.point(0, 5); H.fire("cc-field", "pointerdown", { button: 0, pointerType: "touch", pointerId: 4, clientX: 300, clientY: 300, preventDefault: no });
  H.fire("window", "pointermove", { pointerType: "touch", pointerId: 4, clientX: 400, clientY: 300 }); H.fire("window", "pointerup", { pointerId: 4 });
  assert(f.tx > 4 && f.ty === 5 && S.hits === 0, "drag: " + f.tx + ", " + f.ty + ", hits " + S.hits);
  H.fire("cc-field", "pointerdown", { button: 0, pointerType: "touch", pointerId: 5, clientX: 300, clientY: 300, preventDefault: no }); H.fire("window", "pointerup", { pointerId: 5 });
  assert.strictEqual(S.hits, 1);
  cc.kit("T"); H.fire("document", "keydown", { key: "e", target: {}, preventDefault: no }); assert(S.slowmo > 0, "E did nothing");
});
test("fixed steps: the ball flies the same at 60, 90 and 144 frames a second", function () {
  var zs = [60, 90, 144].map(function (fps) { var H = fresh(), cc = H.cc; open(cc); var f = cc.fly(), z = f.z, t = 1000; H.frame(t); z = f.z; f.point(8, 9); for (var i = 1; i <= fps / 2; i++) H.frame(t + i * 1000 / fps); return [f.z - z, f.x]; });
  zs.forEach(function (q) { assert(Math.abs(q[0] - zs[0][0]) < 0.7 && Math.abs(q[1] - zs[0][1]) < 0.3, JSON.stringify(zs)); });
});
test("tackle: a hit flattens the man ahead and pays; flying into him without one ends the punt", function () {
  var cc = fresh().cc, S = open(cc), o = ahead(cc, 14, 1.5), was = S.pts; cc.tap(); steps(cc, 0.6);
  assert(o.down && S.trucks === 1 && S.phase === "play" && S.pts - was > 10, "not run over");
  cc = fresh().cc; S = open(cc); ahead(cc, 14); steps(cc, 0.8);
  assert.strictEqual(S.cause, "Picked off by the returner");
});
test("tackle: hits in a row pay more each; a miss waits", function () {
  var cc = fresh().cc, S = open(cc), f = cc.fly(), pay = [];
  for (var i = 0; i < 3; i++) { ahead(cc, 14); f.y = f.ty = 2; var was = S.br.trucks || 0; cc.tap(); for (var k = 0; k < 40 && S.trucks <= i; k++) cc.step(1 / 60, true); pay.push(S.br.trucks - was); }
  assert(pay[0] < pay[1] && pay[1] < pay[2], "paid " + pay);
  steps(cc, 0.3); S.safe = 9; cc.tap(); var n = S.hits; steps(cc, 0.3); cc.tap(); assert.strictEqual(S.hits, n, "ready again at once after a miss");
  steps(cc, 1); cc.tap(); assert.strictEqual(S.hits, n + 1);
});
test("flying tackle: hit square, he flies into the next man and takes him down too", function () {
  var cc = fresh().cc, S = open(cc); ahead(cc, 12); ahead(cc, 22); cc.tap(); for (var i = 0; i < 90 && S.phase === "play"; i++) { cc.fly().point(-9, 9); cc.step(1 / 60, true); }
  assert.strictEqual(S.dominoes, 1);
});
test("a tower stands: a hit does not go through it", function () {
  var cc = fresh().cc, S = open(cc); ahead(cc, 14, 0, "tower"); cc.tap(); steps(cc, 0.8); assert.strictEqual(S.cause, "Hit the camera tower");
});
function drop(cc, y) { var f = cc.fly(); f.next = 1e9; f.obs.length = f.corn.length = f.lines.length = 0; f.y = f.ty = y; f.vy = 0; f.soft = true; return f; }
test("weight: left alone the ball falls, bounces, rolls dead, and the punt is down", function () {
  var cc = fresh().cc, S = open(cc), f = drop(cc, 6), low = 99, was = f.y, rose = false; S.safe = 0;
  for (var i = 0; i < 60 * 14 && S.phase === "play"; i++) { f.obs.length = 0; cc.step(1 / 60, true); if (f.y > was + 0.01) rose = true; was = f.y; low = Math.min(low, f.y); }
  assert(rose, "it never bounced"); assert.strictEqual(S.cause, "Downed on the grass");
});
test("weight: it is always climbing or falling, never hanging, and falls as soon as nobody steers it", function () {
  var cc = fresh().cc, S = open(cc), f = drop(cc, 4), still = 0, worst = 0, i;
  for (i = 0; i < 60 * 4; i++) { S.safe = 9; f.obs.length = f.corn.length = 0; f.hang = 1; f.point(0, 5); cc.step(1 / 60, true); still = Math.abs(f.vy) < 0.8 ? still + 1 : 0; worst = Math.max(worst, still); }
  assert(worst < 12, "it hung in the air for " + worst + " steps");
  f = drop(cc, 7); f.hang = 1; f.rolling = 0; steps(cc, 0.7); assert(f.y < 4, "it floated at " + f.y);
});
test("weight: leaning up runs the hang down, then the ball drops anyway; corn gives hang back", function () {
  var cc = fresh().cc, S = open(cc), f = drop(cc, 4), top = 0, i; f.hang = 1;
  for (i = 0; i < 60 * 6; i++) { S.safe = 9; f.obs.length = f.corn.length = 0; f.point(0, 11); cc.step(1 / 60, true); top = Math.max(top, f.y); if (f.hang < 0.02 && f.y < top - 1.5) break; }
  assert(i < 60 * 6, "it floated: y " + f.y + ", hang " + f.hang);
  f.y = 5; f.vy = 0; f.hang = 0.2; f.x = f.tx = 0; f.corn.push({ x: 0, y: 5, z: f.z + 3 }); f.ty = 5; steps(cc, 0.12); assert(f.hang > 0.2, "corn gave nothing: " + f.hang);
});
test("kick: a tap as it lands sends it back up and pays; the window shrinks with each one in a row", function () {
  var cc = fresh().cc, S = open(cc), f = drop(cc, 3), first = f.bootRoom();
  for (var i = 0; i < 200 && !(f.vy < 0 && f.toGrass() < 0.06); i++) { S.safe = 9; cc.step(1 / 60, true); }
  var was = S.pts; cc.tap(); steps(cc, 0.2);
  assert(S.boots === 1 && f.vy > 4 && S.pts > was, "boots " + S.boots + ", vy " + f.vy); assert(f.bootRoom() < first, "the window did not shrink");
});
test("returner: getting the ball past him pays once, and he can be run over", function () {
  function meet(hit) { var cc = fresh().cc, S = open(cc), f = drop(cc, 2.5), o = f.star(f.z + (hit ? 14 : 30)); o.x = 5; f.hang = 1; S.safe = 0;
    if (hit) { f.x = f.tx = 5; cc.tap(); } for (var i = 0; i < 70; i++) { f.point(hit ? 5 : -8, 3); cc.step(1 / 60, true); } return [S, o]; }
  var a = meet(false), b = meet(true); assert(a[0].jukes === 1 && a[0].phase === "play", "jukes " + a[0].jukes + ", " + a[0].cause); assert(b[1].down && b[0].trucks >= 1, "not run over");
});
test("pin: skimming the gold pays more nearer the line, once a line, and the ball climbs away", function () {
  var pay = [1.2, 5, 9].map(function (left) {
    var cc = fresh().cc, S = open(cc), f = cc.fly(), goal = f.fields.filter(function (q) { return !q.plain && q.z + 110 > f.z + 20; })[0].z + 110;
    f.z = goal - left - 0.6; f.x = f.tx = 20; f.y = f.ty = 0.5; steps(cc, 0.05); var got = S.br.pins; assert.strictEqual(S.pins, 1); steps(cc, 0.3);
    assert(S.pins === 1 && f.y > 2 && S.phase === "play", "y " + f.y); return got; });
  assert(pay[0] > pay[1] && pay[1] > pay[2] && pay[2] > 40, "paid " + pay);
});
test("quarters: the end of one opens a tunnel, and the next stadium has the next weather", function () {
  var cc = fresh().cc; toPlay(cc); var S = cc.state(), f = cc.fly(); S.dreamAt = 0;
  for (var i = 0; i < 60 * 40 && !S.tunnels; i++) { S.safe = 9; cc.step(1 / 60, true); }
  assert(S.tunnels === 1 && S.q >= 1 && S.sceneQ === S.q, "no tunnel in 40 s");
});
test("momentum: a full meter doubles points for its time, then points are worth one again", function () {
  var cc = fresh().cc, S = open(cc);
  function second() { var f = cc.fly(); f.t = 1; f.next = 1e9; f.obs.length = f.corn.length = 0; var was = S.br.air || 0; keepUp(cc, 60); return S.br.air - was; }
  var plain = second(); cc.momentum(0.6); assert(!(S.hotT > 0), "doubled on a part-full meter"); cc.momentum(0.6); assert(S.hotT > 7, "a full meter did nothing");
  assert(Math.abs(second() / plain - 2) < 0.1, "not double"); for (var i = 0; i < 9; i++) second(); assert(Math.abs(second() / plain - 1) < 0.1, "still double after its time");
});
test("momentum: filling it again while it lasts steps up to 3X, and 5X catches fire once", function () {
  var cc = fresh().cc, S = open(cc); cc.momentum(1); assert.strictEqual(S.hot, 2); cc.momentum(1.3); assert.strictEqual(S.hot, 3); cc.momentum(1.8); cc.momentum(2.3); assert(S.hot === 5 && S.fire && S.fires === 1);
  var o = ahead(cc, 14, 0, "tower"); steps(cc, 0.6); assert(o.down && S.phase === "play", "not on fire");
});

// ---------- the power-ups
test("slow motion: the field covers less than half the ground, then runs at full speed again", function () {
  var a = fresh().cc, b = fresh().cc, A = open(a), B = open(b), da = A.dist, db = B.dist; b.kit("T"); b.use(); keepUp(a, 120); keepUp(b, 120);
  var k = (b.fly().z - db / 12) / (a.fly().z - da / 12); assert(k > 0.36 && k < 0.6, "ran at " + k.toFixed(2)); keepUp(b, 300); assert(Math.abs(B.pace - 1) < 0.05, "still slow");
});
test("afterburner: faster, and through a tower", function () {
  var cc = fresh().cc, S = open(cc), v = cc.fly().speed; cc.kit("S"); cc.use(); var o = ahead(cc, 40, 0, "tower"); steps(cc, 1); assert(o.down && S.smashed === 1 && S.phase === "play" && cc.fly().speed > v + 25);
});
test("shockwave: everyone ahead in reach goes down", function () {
  var cc = fresh().cc, S = open(cc), f = cc.fly(), a = ahead(cc, 30), b = ahead(cc, 60, 5, "tower"); f.point(0, 7); cc.kit("B"); cc.use(); steps(cc, 0.7); assert(a.down && b.down);
});
test("lock-on: a hit finds a man anywhere in sight", function () {
  [[12, 9], [40, -10], [55, 4]].forEach(function (c) { var cc = fresh().cc, S = open(cc), o = ahead(cc, c[0], c[1]); cc.kit("U"); cc.use(); cc.tap(); for (var i = 0; i < 120 && !o.down; i++) cc.step(1 / 60, true); assert(o.down && S.trucks === 1 && S.phase === "play", "missed at " + c); });
});
test("vortex: corn a long way off the path is drawn in and caught", function () { var cc = fresh().cc, S = open(cc); cc.kit("P"); cc.use(); cc.fly().point(0, 5); steps(cc, 2.5); assert(S.got >= 8, "caught " + S.got); });
test("rewind: a hit that would end the punt runs it back, keeps the score, and is spent", function () {
  var cc = fresh().cc, S = open(cc), f = cc.fly(); steps(cc, 1.5); cc.kit("H"); var pts = S.pts, z = f.z; ahead(cc, 6, 0, "tower"); steps(cc, 0.3);
  assert(S.back, "it was not taken back"); assert.strictEqual(cc.kit(), ""); steps(cc, 0.75); assert(S.phase === "play" && !S.back && f.z < z && S.pts >= pts && S.safe > 0, "not run back"); steps(cc, 1.4); assert.strictEqual(S.phase, "play", "the same tower got it again");
});
test("two alike in a row go as one charged one; a rewind in the hand steps behind one that can be pressed", function () {
  var cc = fresh().cc, S = open(cc); cc.kit("TT"); cc.use(); assert.strictEqual(cc.kit(), ""); assert(S.slowmo > 7.5, "not charged");
  cc = fresh().cc; S = open(cc); cc.kit("TH"); cc.use(); assert.strictEqual(cc.kit(), "H"); cc.use(); assert.strictEqual(cc.kit(), "H", "a rewind was pressed");
});
test("a pair of power-ups: taking one lets the other go", function () {
  var cc = fresh().cc, S = open(cc), f = cc.fly(); f.orbs.push({ x: 0, y: 2, z: f.z + 10, kind: "T", pair: 5 }, { x: 0, y: 2, z: f.z + 14, kind: "B", pair: 5 }); steps(cc, 0.8); assert.strictEqual(cc.kit(), "T");
});

// ---------- the machine's drive and season card
test("touchdown: three balls hold 3, 5 and 7, the pick is paid once, and one left waiting is paid when the punt goes up", function () {
  var cc = fresh().cc, ui = cc.slot(), seen = {};
  for (var n = 0; n < 60; n++) {
    cc.spins(3); cc.pull(); cc.settleNow(); if (ui.state === "kick") cc.tapSlot("main"); cc.keepIt(); ui.rewardQ = []; cc.touchdown();
    for (var i = 0; i < 900 && ui.state !== "pick"; i++) cc.step(1 / 60, true);
    assert.strictEqual(ui.state, "pick"); assert.strictEqual(JSON.stringify(ui.picks.slice().sort()), "[3,5,7]");
    var had = cc.spins(), want = ui.picks[0]; cc.pick(0); cc.pick(0); assert.strictEqual(cc.spins(), had + want); seen[want] = 1; steps(cc, 2.6); assert.strictEqual(ui.state, "idle");
  }
  assert.strictEqual(Object.keys(seen).length, 3, "always the same ball");
  cc.touchdown(); for (i = 0; i < 600 && ui.state !== "pick"; i++) cc.step(1 / 60, true);
  had = cc.spins(); toPlay(cc); assert(cc.spins() >= had + 3, "a pick was lost");
});
test("season card: a symbol is stamped once, and a full card pays and starts again", function () {
  var H = fresh(), cc = H.cc; cc.card(""); cc.stamp("K"); cc.stamp("K"); assert.strictEqual(cc.card(), "K");
  "CBSLPTUHGF".split("").forEach(function (c, i) { if (i < 9) cc.stamp(c); }); var golds = cc.golds(); cc.stamp("F");
  assert.strictEqual(cc.card(), ""); assert.strictEqual(cc.golds(), golds + 3); assert.strictEqual(H.store["rollcorn-hang-cards"], "1");
});

// ---------- run (SHARD=1/4 runs every fourth test from the first, so the suite can be split across processes)
var failed = 0, shard = (process.env.SHARD || "1/1").split("/").map(Number);
tests = tests.filter(function (t, i) { return i % shard[1] === shard[0] - 1; });
tests.forEach(function (t) {
  try { t[1](); console.log("ok    " + t[0]); }
  catch (e) {
    failed += 1;
    var why = e && e.code === "ERR_ASSERTION" && e.generatedMessage ? "got " + JSON.stringify(e.actual) + ", want " + JSON.stringify(e.expected) : String(e && e.message || e).split("\n")[0];
    console.log("FAIL  " + t[0] + "\n        " + why);
  }
});
console.log("\n" + (tests.length - failed) + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
