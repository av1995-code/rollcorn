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
  var S = cc.state(); for (k = 0; k < 60 && (S.swing > 0 || S.freeze > 0); k++) cc.step(1 / 60, true); S.slo = null;      // the wind-up, and the beat as the foot meets the ball
}
// bring the punt down and wait until it has landed and been scored
function land(cc) {
  cc.finishNow();
  for (var k = 0; k < 900 && cc.state().phase !== "over"; k++) cc.step(1 / 60, true);
  assert.strictEqual(cc.state().phase, "over", "the punt never finished");
}
function keepUp(cc, frames, quiet) {
  var S = cc.state();
  for (var n = 0, f = cc.fly(); n < frames; n++) { if (f.y < 3) { f.y = 3; f.vy = 8; f.rolling = false; f.diving = null; } f.vz = Math.max(f.vz, 25); cc.step(1 / 60, quiet !== false); }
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
test("the field: always something ahead, none of it at the kicker's feet, never four things in a row with nothing to land on, and no name declared twice", function () {
  var F = require("../../public/flight.js");
  var seen = {};
  for (var n = 0; n < 40; n++) {
    var f = new F.Flight(), all = f.obs.slice(), dry = 0;
    assert(Math.min.apply(null, all.map(function (o) { return o.z; })) >= 35, "something at the kicker's feet"); assert(!f.obs.some(function (o) { return F.THINGS[o.kind].men && o.z < 100; }), "a returner too near");
    f.obs.forEach(function (o, i) { var p = f.obs[i - 1]; if (p) assert(o.z - F.THINGS[o.kind].half > p.z + F.THINGS[p.kind].half, p.kind + " and " + o.kind + " overlap at " + o.z); });
    f.flying = true; f.y = 30;
    for (var k = 0; k < 3000; k++) { f.z += 1; f.lay(); f.tidy(); assert(f.obs.length && f.obs[f.obs.length - 1].z > f.z + 100, "nothing ahead at " + f.z); f.obs.forEach(function (o) { seen[o.kind] = 1; }); }
    assert(f.dry <= 4);
  }
  assert.strictEqual(Object.keys(seen).length, Object.keys(F.THINGS).length, "only " + Object.keys(seen));
  var r = cp.spawnSync(process.execPath, [path.join(__dirname, "names.js")], { encoding: "utf8" });
  assert.strictEqual(r.status, 0, "names.js: " + (r.stdout + r.stderr).trim());
});

test("a new field every punt: the first thing, the order, the mix and the night all change", function () {
  var F = require("../../public/flight.js"), f = new F.Flight(), firsts = {}, orders = {}, starts = [], share = [];
  for (var n = 0; n < 40; n++) {
    f.reset(); f.flying = true; var all = [], z; for (z = 0; z < 500; z += 5) { f.z = z; f.lay(); f.obs.forEach(function (o) { if (all.indexOf(o) < 0) all.push(o); }); }
    firsts[all[0].kind] = 1; starts.push(all[0].z); orders[all.slice(0, 6).map(function (o) { return o.kind; }).join()] = 1; share.push(all.filter(function (o) { return o.kind === "tramp"; }).length / all.length);
  }
  assert(Object.keys(firsts).length >= 3, "it always opens with " + Object.keys(firsts)); assert(Object.keys(orders).length >= 34, "only " + Object.keys(orders).length + " openings in 40"); assert(Math.max.apply(null, starts) - Math.min.apply(null, starts) > 14, "the first thing is always in the same place");
  assert(Math.max.apply(null, share) > 2 * Math.min.apply(null, share) + 0.05, "the mix is always the same");
  var cc = fresh().cc, was = ""; for (n = 0; n < 5; n++) { toPlay(cc); land(cc); steps(cc, 4); var now = cc.fly().obs.map(function (o) { return o.kind + (o.z | 0); }).join(); assert(now !== was, "the same field twice"); was = now; }
});

// ---------- the distance game
function fresh() { return harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today }); }
test("drills: three at a time; one done pays and is replaced, three make a rank with two spins, and it is all saved", function () {
  var H = fresh(), cc = H.cc; toPlay(cc);
  assert.deepStrictEqual(Array.from(cc.drills().on, function (d) { return d.id; }), ["far", "tramp", "cart"]);
  var S = cc.state(), spins = cc.spins(0);
  S.tramps = 2; S.pts = 260; S.got = 0; keepUp(cc, 2);
  assert(cc.drills().stars === 2 && S.got >= 30, "two drills done, " + cc.drills().stars + " counted");
  S.carts = 1; keepUp(cc, 2);
  assert(cc.drills().rank === 1 && cc.drills().stars === 0 && cc.spins(0) >= spins + 2, "no promotion");
  land(cc);
  var on = cc.drills().on, ids = Array.from(on, function (d) { return d.id; });
  assert(on.length === 3 && !on.some(function (d) { return d.done; }) && ids.indexOf("far") < 0, "not replaced: " + ids);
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
  assert.strictEqual(H.cc.state().phase, "play", "one tap did not punt");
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
test("stray tap: a tap just after the machine comes up, or just after the ball lands, does not put it away or start a punt", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": "x" }), cc = H.cc;
  toPlay(cc); land(cc); steps(cc, 0.1); cc.tap(); cc.step(1 / 60, true); assert.strictEqual(cc.state().phase, "over", "a stray tap started a punt");
  steps(cc, 1); H.fire("cc-spin", "click"); steps(cc, 0.1); assert(/^(Golden spin|Spin)/.test(H.els["cc-spin"].textContent), "the machine did not come up: " + H.els["cc-spin"].textContent);
  cc.tap(); cc.step(1 / 60, true); assert(/^Slots \(/.test(H.els["cc-spin"].textContent), "a tap did not put it away");
});

// ---------- item 10: punting during a jackpot pour
test("pour then punt: after a forced jackpot, a punt within 1 s leaves the corn chip on the real total", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spins": "4", "rollcorn-hang-pot": "500" }), cc = H.cc, ui = cc.slot();
  cc.force("CCC"); cc.pull(); steps(cc, 3.2);
  assert(ui.pour, "the jackpot should still be pouring");
  cc.tap(); steps(cc, 0.4); cc.tap(); steps(cc, 0.2); cc.tap();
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
  S.got = 37; S.pts = 160;                           // 160 yards: one spin's worth, and ten corn
  H.fire("window", "pagehide", { persisted: false });
  assert.strictEqual(H.store["rollcorn-hang-kernels"], "147", "kernels saved " + H.store["rollcorn-hang-kernels"]);
  assert.strictEqual(H.store["rollcorn-hang-spins"], "1", "spins saved " + H.store["rollcorn-hang-spins"]);
  land(cc);                                          // the page stayed: the landing pays it, once
  assert.strictEqual(H.store["rollcorn-hang-kernels"], "147");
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
test("space on keydown: Space on the Punt button kicks at key-down; the key coming up does nothing", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today }), cc = H.cc;
  var go = H.els["cc-go"]; go.tagName = "BUTTON";
  steps(cc, 0.5);
  assert.strictEqual(cc.state().phase, "intro");
  cc.kit("T"); press(H, "keydown", go);
  assert.strictEqual(cc.state().phase, "play", "no punt at key-down");
  press(H, "keydown", go, { repeat: true });
  var up = press(H, "keyup", go);
  if (!up.prevented) H.fire("cc-go", "click");       // what a browser does when Space comes up on a button
  steps(cc, 1); assert(cc.state().phase === "play" && cc.state().used === 0, "the key coming up (or held) tapped again");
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
                    "rollcorn-hang-earned": "990", "rollcorn-hang-nem": "R", "rollcorn-hang-nemfree": "9" }), cc = H.cc;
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
  toPlay(cc); land(cc);
  steps(cc, 1);
  cc.spins(40); H.fire("cc-spin", "click");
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
    if (i % 40 === 0) cc.tap();
    keepUp(cc, 1, false);
  }
  var low = H.log.filter(function (c) { return (c[0] === "fillText" || c[0] === "strokeText") && c[1][2] > 78 && c[1][2] < 400 && /[A-Z]{3}/.test(c[1][0]); });
  assert(!low.length, "written on the field: " + low.slice(0, 3).map(function (c) { return c[1][0]; }).join(", "));
});
test("best distance saved: the longest punt is kept in yards, and a best in points from the earlier games is not taken for one", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-bestscore": "9000" }), cc = H.cc;
  toPlay(cc); keepUp(cc, 90); var d = Math.floor(cc.state().pts); land(cc);
  assert(d > 20 && cc.state().newBest); assert.strictEqual(H.store["rollcorn-hang-bestyards"], String(d)); assert.strictEqual(H.store["rollcorn-hang-bestscore"], "9000");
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
  var from = cc.state().pts; keepUp(cc, 60);
  assert(score() <= cc.state().pts - from + 2, "score written " + score() + " times in " + (cc.state().pts - from) + " yards");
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
  assert(H.audio.buffers <= 2, H.audio.buffers + " noise buffers made");      // one for thuds, one loop for the crowd and the wind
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

// spec item 4: a second kick with no room for it is paid in corn
function spinOut(cc, ui) { for (var k = 0; k < 600 && ui.state === "spinning"; k++) cc.step(1 / 60, true); }
test("second kick: at most two wait; a third is paid in corn, KICKS FULL", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": "x" }), cc = H.cc, ui = cc.slot();
  steps(cc, 1); cc.spins(6);
  for (var n = 0; n < 2; n++) { cc.force("LLL"); cc.pull(); spinOut(cc, ui); }
  assert.strictEqual(cc.extra(), 2); assert.strictEqual(H.store["rollcorn-hang-extra"], "2");
  cc.force("LLL"); cc.pull(); spinOut(cc, ui);
  assert.strictEqual(ui.msg, "KICKS FULL  +35 CORN"); assert.strictEqual(ui.state, "double");
  cc.cob(0); var bank0 = cc.fx().bank; cc.keepIt(); assert.strictEqual(cc.fx().bank - bank0, 35); assert.strictEqual(cc.extra(), 2);
  ui.bet = 2; cc.force("LLL"); cc.pull(); spinOut(cc, ui);          // two spins on it: two kicks' worth
  assert.strictEqual(ui.msg, "KICKS FULL  +70 CORN");
});
test("second kick: when the ball stops, a punter sends it on from where it lies, once for each, and it survives a reload", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-extra": "1" }), cc = H.cc, S, f, at;
  assert.strictEqual(cc.extra(), 1); S = open(cc, 3); f = cc.fly(); f.vz = 6; f.vy = 0;
  for (var i = 0; i < 900 && !(S.again > 0) && S.phase === "play"; i++) cc.step(1 / 60, true);
  assert(S.again > 0 && S.phase === "play", "nobody stepped up"); assert.strictEqual(cc.extra(), 0); assert.strictEqual(H.store["rollcorn-hang-extra"], "0"); at = f.z;
  steps(cc, 1); assert(f.flying && f.z > at + 5 && S.kicks === 1, "it was not kicked on");
  f.vz = 3; f.y = 0.42; f.vy = 0; f.rolling = true; f.obs.length = 0; steps(cc, 1); assert.strictEqual(S.phase, "dead", "a second one came from nowhere");
  assert.strictEqual(harness({ "rollcorn-hang-extra": "9" }).cc.extra(), 2);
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
var FL = require("../../public/flight.js");
// a punt in the air at `y`, over an empty field, with nothing about to happen
function open(cc, y) {
  toPlay(cc); var S = cc.state(), f = cc.fly(); S.dreamAt = 0; f.next = 1e9; f.obs.length = f.corn.length = 0; f.y = y || 12; f.vy = 0; f.vz = 30; f.rolling = false; f.diving = null; S.mo = 0; cc.kit("");
  return S;
}
function put(cc, kind, dz, y) { var f = cc.fly(), o = { kind: kind, z: f.z + dz, x: 0, y: y || 0, t: 0, done: false, look: 0.4, ph: 0 }; if (kind === "runner") o.foes = [{ z: o.z + 11, x: -1.5, look: 0.2 }, { z: o.z + 21, x: 1.6, look: 0.7 }]; f.obs.push(o); f.obs.sort(function (a, b) { return a.z - b.z; }); return o; }
// bring the ball down onto something, at a downfield speed, and wait until they meet
function onto(cc, kind, vz, off) { var f = cc.fly(), S = cc.state(), o; f.y = 6; f.vy = -18; f.vz = vz || 28; f.rolling = false; o = put(cc, kind, f.vz * f.toGrass() - (off || 0)); for (var i = 0; i < 90 && !o.done && S.phase === "play"; i++) cc.step(1 / 60, true); return o; }
test("the kick: one tap, at the angle it was aimed at; the power is where the arrow was; and the aim is remembered", function () {
  var H = fresh(), cc = H.cc, S; steps(cc, 0.5); cc.aim(33); steps(cc, 0.6); assert.strictEqual(cc.aim(), 33, "the angle moved by itself"); cc.tap(); S = cc.state(); assert.strictEqual(S.phase, "play");
  var f = cc.fly(); assert(S.swing > 0 && f.z === 0, "no wind-up"); for (var n = 0; n < 60 && (S.swing > 0 || S.freeze > 0); n++) cc.step(1 / 60, true); S.slo = null; cc.step(1 / 60, true); assert(Math.abs(Math.atan2(f.vy, f.vz) * 180 / Math.PI - 33) < 2, "left at another angle"); assert.strictEqual(Math.round(harness(H.store).cc.aim()), 33);
  cc = fresh().cc; steps(cc, 0.5); cc.aim(400); assert.strictEqual(cc.aim(), 78); cc.aim(-9); assert.strictEqual(cc.aim(), 12);
  var no = function () {}, at = function (y, type) { return { button: 0, pointerType: type, pointerId: 4, clientX: 300, clientY: y, preventDefault: no }; };
  H = fresh(); steps(H.cc, 0.5); H.cc.aim(45); H.fire("cc-field", "pointerdown", at(300, "touch")); H.fire("cc-field", "pointermove", at(250, "touch")); assert(H.cc.aim() > 50, "a finger dragged up did not aim up"); H.fire("window", "pointerup", at(250, "touch")); assert.strictEqual(H.cc.state().phase, "intro", "a drag kicked");
  H.fire("cc-field", "pointerdown", at(250, "touch")); H.fire("window", "pointerup", at(250, "touch")); assert.strictEqual(H.cc.state().phase, "play", "a tap did not kick");
  H = fresh(); steps(H.cc, 0.5); H.cc.aim(50); steps(H.cc, 0.3); H.fire("cc-field", "pointermove", at(5000, "mouse")); H.fire("cc-field", "pointerleave", at(5000, "mouse")); assert.strictEqual(H.cc.aim(), 50, "going down to the button moved the aim");
  H = fresh(); steps(H.cc, 0.5); H.cc.aim(45); H.fire("document", "keydown", { key: "ArrowUp", target: {}, preventDefault: no }); assert.strictEqual(H.cc.aim(), 47);
  function far(angle, power, leg) { var f = new FL.Flight(); f.next = 1e9; f.obs.length = f.corn.length = 0; f.launch(angle, power, 0, leg); for (var i = 0; i < 9000 && f.flying; i++) f.step(1 / 120); assert(!f.flying, "never stopped"); return f.z; }
  assert(far(45, 1) > far(45, 0.5) + 25, "power did little"); assert(far(45, 1) > far(20, 1) && far(45, 1) > far(72, 1), "45 degrees is not the best of these"); assert(far(45, 1, 1.22) > far(45, 1) * 1.2, "a big leg is no bigger");
});
test("weight: left alone the ball falls, bounces lower each time, rolls dead, and never hangs", function () {
  var cc = fresh().cc, S = open(cc, 14), f = cc.fly(), tops = [], up = false, last = f.y, still = 0, worst = 0;
  for (var i = 0; i < 60 * 30 && S.phase === "play"; i++) { cc.step(1 / 60, true); if (f.y > last) up = true; else if (up) { tops.push(last); up = false; } still = !f.rolling && Math.abs(f.vy) < 0.8 ? still + 1 : 0; worst = Math.max(worst, still); last = f.y; }
  assert.strictEqual(S.cause, "Rolled dead"); assert(tops.length >= 2, tops.length + " bounces"); for (i = 1; i < tops.length; i++) assert(tops[i] < tops[i - 1], "bounced higher: " + tops); assert(worst < 9, "hung for " + worst + " frames");
});
test("fixed steps: the ball flies the same at 60, 90 and 144 frames a second", function () {
  var zs = [60, 90, 144].map(function (fps) { var H = fresh(), cc = H.cc; open(cc, 25); var f = cc.fly(), t = 1000; H.frame(t); var z = f.z; for (var i = 1; i <= fps / 2; i++) H.frame(t + i * 1000 / fps); return f.z - z; });
  zs.forEach(function (q) { assert(q > 8 && Math.abs(q - zs[0]) < 0.7, JSON.stringify(zs)); });
});
test("controls: nobody steers a punt; a tap, Space or E in the air uses the power-up in the hand, and does nothing without one", function () {
  var no = function () {}; ["mouse", "touch", " ", "e"].forEach(function (how) {
    ["", "T"].forEach(function (kit) {
      var H = fresh(), cc = H.cc, S = open(cc, 60), f = cc.fly(), v; steps(cc, 0.6); cc.kit(kit); v = [f.vy, f.vz].join();
      if (how.length > 4) H.fire("cc-field", "pointerdown", { button: 0, pointerType: how, pointerId: 4, clientX: 300, clientY: 300, preventDefault: no }); else H.fire("document", "keydown", { key: how, target: {}, preventDefault: no });
      assert.strictEqual([f.vy, f.vz].join(), v, how + " moved the ball"); assert.strictEqual(S.wind > 0, kit === "T", how + " with '" + kit + "' in the hand"); });
  });
  var cc = fresh().cc; toPlay(cc); cc.kit("T"); cc.tap(); assert.strictEqual(cc.kit(), "T", "the kick's own double tap spent it");
});
test("boosts: each sends the ball up and on, the harder it comes down the higher it goes, and it keeps the speed it came with", function () {
  ["tramp", "punter", "cart"].forEach(function (k) {
    function go(vy, vz) { var cc = fresh().cc, S = open(cc, 8), f = cc.fly(), o; f.vy = vy; f.vz = vz; o = put(cc, k, vz * f.toGrass()); for (var i = 0; i < 60 && !o.done; i++) cc.step(1 / 60, true); assert(o.done && S.boosts === 1 && f.vy > 11 && f.vz > vz, k + ": vy " + f.vy + ", vz " + f.vz); return f; }
    var soft = go(-4, 20), hard = go(-30, 20), quick = go(-4, 45); assert(hard.vy > soft.vy + 2, k + " gave a hard landing no more"); assert(quick.vz > soft.vz + 18, k + " lost the speed");
  });
});
test("the passing machine: it takes hold of the ball, then fires it low and very fast", function () {
  var cc = fresh().cc, S = open(cc, 8), f = cc.fly(); onto(cc, "machine", 20); assert(f.grip && S.fired === 1 && S.boosts === 1, "not held"); for (var i = 0; i < 40 && f.grip; i++) cc.step(1 / 60, true);
  assert(!f.grip && f.vz > FL.HOT && f.vz > f.vy * 2, "vy " + f.vy + ", vz " + f.vz);
});
test("the drumline: the ball skips from drum to drum, and the more of them it hits the harder it leaves", function () {
  function go(off) { var cc = fresh().cc, S = open(cc, 8), f = cc.fly(), o = onto(cc, "drums", 22, off), n = 0; assert(S.drums === 1, "missed the drums"); for (var i = 0; i < 200 && f.grip; i++) cc.step(1 / 60, true); o.hit.forEach(function () { n += 1; }); assert(!f.grip && f.vy > 8, "still on the drums"); return { n: n, vy: f.vy, vz: f.vz }; }
  var all = go(-FL.DRUM.gap * 1.5), last = go(FL.DRUM.gap * 1.5); assert.strictEqual(all.n, FL.DRUM.n); assert(last.n < 3 && all.vy > last.vy + 4 && all.vz > last.vz, JSON.stringify([all, last]));
});
test("the runner: he picks up even a ball that is nearly dead, runs with it past two tacklers, and kicks it on", function () {
  var cc = fresh().cc, S = open(cc, 0.42), f = cc.fly(); f.rolling = true; f.vz = 9; var o = put(cc, "runner", 3), z, i; for (i = 0; i < 60 && !f.grip; i++) cc.step(1 / 60, true); assert(f.grip && S.rides === 1, "not picked up"); z = f.z;
  for (i = 0; i < 200 && f.grip; i++) cc.step(1 / 60, true); assert(!f.grip && f.z > z + 26 && f.z < z + 34, "ran " + (f.z - z)); assert(o.foes.every(function (q) { return q.t > 0; }), "nobody dived"); assert(f.vy > 14 && f.vz > 15 && S.phase === "play");
});
test("the fireworks: a launch, then three shells that each lift the ball", function () {
  var cc = fresh().cc, S = open(cc, 8), f = cc.fly(); onto(cc, "mortars", 20); assert(f.shells && f.shells.n === 3 && S.shows === 1); var ups = 0, v = f.vy; for (var i = 0; i < 120 && f.shells; i++) { cc.step(1 / 60, true); if (f.vy > v + 3) ups += 1; v = f.vy; } assert.strictEqual(ups, 3); assert(f.y > 15, "only " + f.y);
});
test("the blimp: a falling ball bounces off the top of it, and a rising one goes by", function () {
  var cc = fresh().cc, S = open(cc, 19), f = cc.fly(); f.vy = -12; f.vz = 20; put(cc, "blimp", 6, 15); steps(cc, 0.5); assert(S.blimps === 1 && f.vy > 8, "no bounce");
  cc = fresh().cc; S = open(cc, 10); f = cc.fly(); f.vy = 28; f.vz = 20; put(cc, "blimp", 5, 15); steps(cc, 0.35); assert.strictEqual(S.blimps, 0);
});
test("the camera on its wires knocks the ball down; the mud swallows a high bounce, and a low fast ball skims off it", function () {
  var cc = fresh().cc, S = open(cc, 14), f = cc.fly(); f.vz = 30; put(cc, "camera", 6, 13.6); steps(cc, 0.35); assert(f.vz < 20 && f.vy < -3 && S.phase === "play", "vz " + f.vz);
  cc = fresh().cc; S = open(cc, 8); f = cc.fly(); onto(cc, "mud", 26); assert(f.vz < 17 && f.vy < 10 && S.phase === "play", "not slowed: " + f.vz);
  cc = fresh().cc; S = open(cc, 8); f = cc.fly(); f.y = 2; f.vy = -8; f.vz = 50; put(cc, "mud", 50 * f.toGrass()); steps(cc, 0.3); assert(f.vz > 44 && f.vy > 0, "did not skim: " + f.vz);
});
test("the wall: three men bat a slow ball down, and a fast one bowls all three over", function () {
  var cc = fresh().cc, S = open(cc, 4), f = cc.fly(); f.vy = 0; f.vz = 26; put(cc, "wall", 6); steps(cc, 0.3); assert(S.phase === "play" && f.vz < 15 && S.trucks === 0, "not blocked: " + f.vz);
  cc = fresh().cc; S = open(cc, 4); f = cc.fly(); f.vy = 0; f.vz = FL.HOT + 12; put(cc, "wall", 6); steps(cc, 0.3); assert(S.phase === "play" && S.trucks === 3 && f.bodies.length === 3 && f.vz > 30, "not bowled over");
});
test("a returner runs to get under the ball, but only a few yards", function () {
  function ran(dz) { var cc = fresh().cc, f = (open(cc, 20), cc.fly()), o; f.vy = 0; f.vz = 26; o = put(cc, "returner", 26 * f.toGrass() + dz); var z = o.z; for (var i = 0; i < 200 && !o.done && f.y > 6; i++) cc.step(1 / 60, true); return o.z - z; }
  assert(ran(4) < -2 && ran(-4) > 2, "stood still"); assert(Math.abs(ran(15)) <= 5.6 && Math.abs(ran(40)) < 0.01, "ran too far");
});
test("a popcorn cart's blast clears the red things close by, and nothing farther off", function () {
  var cc = fresh().cc, S = open(cc, 8), f = cc.fly(), o = onto(cc, "cart", 20), a = put(cc, "returner", o.z + 11 - f.z), b = put(cc, "sled", o.z + 60 - f.z); steps(cc, 0.7); assert(a.done && !b.done, "blast: " + [a.done, b.done]);
});
test("the returner ends a slow punt and is run over by a fast one, the sled takes most of its speed, and neither can be got over by rolling", function () {
  var cc = fresh().cc, S = open(cc, 10), HOT = FL.HOT; onto(cc, "returner", HOT - 6); assert.strictEqual(S.cause, "Caught by the returner");
  cc = fresh().cc; S = open(cc, 10); onto(cc, "returner", HOT + 8); assert(S.phase === "play" && S.trucks === 1 && cc.fly().vz < HOT + 2 && cc.fly().bodies.length === 1, "not run over");
  cc = fresh().cc; S = open(cc, 10); onto(cc, "sled"); assert(S.phase === "play" && cc.fly().vz < 17, "sled left " + cc.fly().vz);
  cc = fresh().cc; S = open(cc, 9); put(cc, "returner", 6); steps(cc, 0.4); assert.strictEqual(S.phase, "play", "caught nine yards up");
  cc = fresh().cc; S = open(cc, 0.42); cc.fly().rolling = true; put(cc, "returner", 6); steps(cc, 0.6); assert.strictEqual(S.cause, "Caught by the returner");
});
test("close calls: just over the returner's hands fills the fire bar; well over them does not", function () {
  function over(y) { var cc = fresh().cc, S = open(cc, y), f = cc.fly(); f.vy = 0; put(cc, "returner", 4); steps(cc, 0.6); assert.strictEqual(S.phase, "play", "caught at " + y); return S.closes || 0; }
  var F = require("../../public/flight.js"), high = F.THINGS.returner.high; assert.strictEqual(over(high + 1.6), 1); assert.strictEqual(over(high + 8), 0);
});
test("upgrades: they cost corn, pay a spin, are saved, and send the same punt farther", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-kernels": "1000" }), cc = H.cc, spins = cc.spins(0); steps(cc, 0.5);
  assert(cc.buy(0)); assert.strictEqual(H.store["rollcorn-hang-kernels"], "850"); assert.strictEqual(cc.spins(0), spins + 1); assert.strictEqual(H.store["rollcorn-hang-build"], "1|1,0,0,0,0"); assert(!cc.buy(4), "bought without the corn"); assert(harness(H.store).cc.perks()[0] > 0.15);
  function far(up) { var f = new FL.Flight(); f.next = 1e9; f.obs.length = f.corn.length = 0; f.up = { leg: up, hop: 0, cart: 0, punter: 0, turf: up }; f.launch(45, 1, 0, 1); for (var i = 0; i < 9000 && f.flying; i++) f.step(1 / 120); return f.z; }
  assert(far(0.5) > far(0) * 1.12 && far(1) > far(0.5) * 1.08, [far(0), far(0.5), far(1)].join());
});
test("on fire: enough boosts fill the bar, then the ball goes through a returner, and it burns out", function () {
  var cc = fresh().cc, S = open(cc); cc.momentum(0.6); assert(!S.fire); cc.momentum(0.6); assert(S.fire && S.fires === 1); onto(cc, "returner"); assert(S.phase === "play" && S.fire, "stopped while on fire"); keepUp(cc, 330); assert(!S.fire, "still on fire");
});
test("distance: the score is yards downfield, never goes back, 150, 350 and 700 earn a spin each, and 500 and 1,000 a golden one", function () {
  var cc = fresh().cc, S = open(cc), f = cc.fly(), golds = cc.golds(); f.z = 499; keepUp(cc, 10); assert(S.pts >= 500 && S.q === 1 && cc.golds() === golds + 1, "no golden spin at 500"); f.z = 999; keepUp(cc, 10); assert.strictEqual(cc.golds(), golds + 2); f.z = 1499; keepUp(cc, 10); assert(S.q === 3 && cc.golds() === golds + 2, "a golden spin at 1,500");
  var was = S.pts; f.z -= 20; cc.step(1 / 60, true); assert.strictEqual(S.pts, was); S.pts = 720; f.z = 10; var spins = cc.spins(); land(cc); assert(S.newSpins === 3 && cc.spins() >= spins + 3, "spins " + S.newSpins);
});
test("one punt after another: each starts from nothing one tap after the last, there is no limit, and the longest is kept", function () {
  var H = fresh(), cc = H.cc; [300, 90, 200, 120, 80].forEach(function (d) { toPlay(cc); assert(cc.state().pts < 5, "it began at " + cc.state().pts); cc.fly().z = d; cc.step(1 / 60, true); land(cc); assert(cc.state().earn >= Math.floor(d / 15), "paid " + cc.state().earn); steps(cc, 1.6); cc.tap(); assert.strictEqual(cc.state().phase, "play", "it took more than one tap to go again"); });
  assert(+H.store["rollcorn-hang-bestyards"] >= 300, "the longest was not kept");
});
test("nearly there: rolling up to the best yet goes slowly, and only then", function () {
  var H = harness({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-bestyards": "300" }), cc = H.cc, S = open(cc, 0.42), f = cc.fly();
  f.z = 200; f.rolling = true; f.vz = 12; steps(cc, 0.4); assert(S.pace > 0.98); f.z = 293; f.vz = 9; steps(cc, 0.5); assert(S.pace < 0.6, "not slowed: " + S.pace);
});

// ---------- the power-ups
test("tailwind: the ball goes farther", function () { var a = fresh().cc, b = fresh().cc; open(a, 30); open(b, 30); var za = a.fly().z, zb = b.fly().z; b.kit("T"); b.use(); steps(a, 1); steps(b, 1); assert(b.fly().z - zb > a.fly().z - za + 3); });
test("afterburner: faster, off the grass, and through a returner", function () { var cc = fresh().cc, S = open(cc, 3), v = cc.fly().vz; cc.kit("S"); cc.use(); var o = put(cc, "returner", 40); o.high = 1; cc.fly().y = 2; steps(cc, 1.4); assert(S.phase === "play" && cc.fly().vz > v + 25 && cc.fly().y > 2, "vz " + cc.fly().vz); });
test("shockwave: the returners and sleds ahead go down, and the boosts stay", function () { var cc = fresh().cc, S = open(cc, 30), a = put(cc, "returner", 30), b = put(cc, "sled", 60), c = put(cc, "tramp", 80); cc.kit("B"); cc.use(); steps(cc, 0.6); assert(a.done && b.done && !c.done); });
test("lock-on: the ball dives onto the next boost anywhere in sight; with none there it is not spent", function () {
  [[20, "tramp"], [60, "cart"], [115, "punter"]].forEach(function (q) { var cc = fresh().cc, S = open(cc, 12), o = put(cc, q[1], q[0]); cc.kit("U"); cc.use(); steps(cc, 1.4); assert(o.done && S.boosts === 1, "missed " + q); });
  var cc = fresh().cc; open(cc); cc.kit("U"); cc.use(); assert.strictEqual(cc.kit(), "U");
});
test("vortex: corn a long way off the path is drawn in and caught", function () { var cc = fresh().cc, S = open(cc, 25); cc.kit("P"); cc.use(); steps(cc, 2); assert(S.got >= 8, "caught " + S.got); });
test("rewind: a catch is run back, the distance kept, and it is spent; it does not save a ball that rolled dead", function () {
  var cc = fresh().cc, S = open(cc, 20), f = cc.fly(); steps(cc, 0.5); f.y = 8; f.vy = 0; cc.kit("H"); f.vz = 28; put(cc, "returner", 28 * f.toGrass()); for (var i = 0; i < 60 && !S.back; i++) cc.step(1 / 60, true); assert(S.back, "not taken back"); assert.strictEqual(cc.kit(), "");
  steps(cc, 0.9); assert(S.phase === "play" && !S.back && f.flying && f.vz >= 25, "not flying again"); steps(cc, 1); assert.strictEqual(S.phase, "play", "the same returner got it");
  cc = fresh().cc; S = open(cc, 0.42); cc.kit("H"); cc.fly().rolling = true; cc.fly().vz = 3; steps(cc, 1); assert.strictEqual(S.cause, "Rolled dead"); assert.strictEqual(cc.kit(), "H");
});
test("two alike in a row go as one charged one; a rewind in the hand steps behind one that can be pressed", function () {
  var cc = fresh().cc, S = open(cc); cc.kit("TT"); cc.use(); assert.strictEqual(cc.kit(), ""); assert(S.wind > 7.5, "not charged");
  cc = fresh().cc; S = open(cc); cc.kit("TH"); cc.use(); assert.strictEqual(cc.kit(), "H"); cc.use(); assert.strictEqual(cc.kit(), "H", "a rewind was pressed");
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
