// The scoreboard, the strip at the tee, the way to the machine, and the page round the game. node test_play_screen.js
var assert = require("assert"), fs = require("fs"), path = require("path"), harness = require("./harness.js"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-used": "9" };
function game(more, opts) { return harness(Object.assign({}, BASE, more || {}), opts); }
function tee(cc) { for (var i = 0; i < 4000 && !cc.teeing(); i++) { if (i % 40 === 39) cc.tap(); cc.step(DT, true); } assert(cc.teeing(), "never came back to the tee"); }
function kick(cc, a) { tee(cc); if (a) cc.aim(a); for (var i = 0; i < 3000 && Math.abs(cc.gauge() - 0.9) > 0.02; i++) cc.step(DT, true); cc.tap(); for (i = 0; i < 100 && cc.state().swing > 0; i++) cc.step(DT, true); return cc.state(); }
function bare(cc) { var S = kick(cc, 45), f = cc.fly(); f.obs.length = 0; f.next = 1e9; f.stand = 0; f.line = 1e9; f.lay = function () {}; return { S: S, f: f }; }
function texts(H) { return H.log.filter(function (e) { return e[0] === "fillText"; }).map(function (e) { return String(e[1][0]); }); }
var UNIT = Math.round(960 * 0.54) / 480;
function press(H, x, y) { H.fire("cc-field", "pointerdown", { button: 0, pointerType: "touch", pointerId: 1, clientX: x * UNIT, clientY: y * UNIT, preventDefault: function () {} }); H.fire("window", "pointerup", { pointerId: 1, pointerType: "touch" }); }

test("passing a line, the best or a friend's punt writes nothing: only the lessons have words", function () {
  var H = game({ "rollcorn-hang-struck": "9", "rollcorn-hang-bestyards2": "90" }, { record: true }), cc = H.cc, g = bare(cc), f = g.f, S = g.S; f.every = 40; f.line = 40; f.dives = 0; f.boots = 0; H.log.length = 0;
  for (var i = 0; i < 1600 && S.phase === "play"; i++) { f.vz = Math.max(f.vz, 30); cc.step(DT, i % 4 > 0); }
  assert(S.gains >= 3 && S.passedBest, "it never got that far: " + S.gains); var w = texts(H).filter(function (t) { return /DOWN|GOLDEN|NEW BEST|BEATEN|CHALLENGE/i.test(t); }); assert.strictEqual(w.length, 0, "said: " + w[0]);
});
test("the numerals stand in cells of one width, and nothing about the score is squeezed", function () {
  var H = game({ "rollcorn-hang-struck": "9" }, { record: true }), cc = H.cc, g = bare(cc); g.f.z = g.S.pts = 1111; H.log.length = 0; cc.step(DT); var t = H.log.filter(function (e) { return e[0] === "fillText" && /^[0-9,]$/.test(e[1][0]) && e[1][2] === 2; }).map(function (e) { return e[1]; });
  assert.strictEqual(t.map(function (e) { return e[0]; }).join(""), "1,111"); assert(Math.abs((t[3][1] - t[2][1]) - (t[4][1] - t[3][1])) < 1e-9, "the steps between the numerals differ");
});
test("the dots stand where the lines do, also when the gaps between them grow", function () {
  function dots(H) { return H.log.filter(function (e) { return e[0] === "arc" && (Math.abs(e[1][2] - 3.4) < 1e-9 || Math.abs(e[1][2] - 5.4) < 1e-9); }).map(function (e) { return e[1][0]; }); }
  var H = game({ "rollcorn-hang-struck": "9" }, { record: true }), cc = H.cc, g = bare(cc), d; g.f.lineAt = function (n) { return [0, 100, 200, 300, 435, 617, 863][n] || 863 + 300 * (n - 6); }; g.f.z = g.S.pts = 320; H.log.length = 0; cc.step(DT); d = dots(H);
  assert(d.length >= 4, d.length + " dots"); assert(Math.abs((d[1] - d[0]) - (d[2] - d[1])) < 1e-6, "the first three are not even"); assert(Math.abs((d[3] - d[2]) / (d[2] - d[1]) - 1.35) < 1e-6, "the fourth is not where its line is");
  function end(at) { g.f.z = g.S.pts = at; H.log.length = 0; cc.step(1e-6); var e = dots(H); return e[1] - e[0]; } assert(Math.abs(end(434.99) / end(435.01) - 1) < 0.01, "the scale jumps as a line is passed");
});
test("nothing on the scoreboard counts dives or last kicks", function () {
  var H = game({ "rollcorn-hang-struck": "9", "rollcorn-hang-saved": "5" }, { record: true }), cc = H.cc, g = bare(cc), a; function shot(n) { g.f.z = 60; g.f.y = 20; g.f.vy = 0; g.f.vz = 30; g.S.pts = 60; g.f.dives = n; g.f.boots = n ? 1 : 0; H.log.length = 0; cc.step(1e-6); return H.log.filter(function (e) { return e[0] === "lineTo"; }).length; } a = shot(3); assert.strictEqual(shot(0), a); assert(!/openAt|function boot\(/.test(fs.readFileSync(path.join(__dirname, "../../public/hang-time.js"), "utf8")));
});
test("the strip says how far it reaches", function () { var H = game({}, { record: true }); tee(H.cc); H.cc.aim(20); H.log.length = 0; H.cc.step(DT); var t = texts(H); ["50", "100", "150"].forEach(function (n) { assert(t.indexOf(n) >= 0 || n === "50", "no " + n); }); });
test("the button says what it does: Hold to dive from the very first punt on, and Kick while a teammate is on his way", function () {
  var H = game({ "rollcorn-hang-held": "0", "rollcorn-hang-saved": "0", "rollcorn-hang-dived": "0", "rollcorn-hang-played": "0" }), cc = H.cc, g = bare(cc), f = g.f, i; function says() { return H.els["cc-go"].textContent; } function line() { return H.els["cc-status"].textContent; }
  assert.strictEqual(says(), "Hold to dive"); assert(/hold.* to dive, and let go as it hits/i.test(line()), "the line under the field: " + line()); f.y = 0.42; f.vy = 0; f.vz = 4; f.rolling = true; for (i = 0; i < 400 && !f.last; i++) cc.step(DT, true); cc.step(DT, true);
  assert(f.last, "nobody came"); assert.strictEqual(says(), "Kick"); assert(/last kick/i.test(line()), line()); while (f.last.t < f.last.T - 0.02) cc.step(DT, true); cc.tap(); for (i = 0; i < 60 && f.last; i++) cc.step(DT, true); cc.step(DT, true); assert.strictEqual(g.S.saves, 1); assert.strictEqual(says(), "Hold to dive"); assert(/up again/.test(line()), line());
});
test("Slots at the top right of the field: at the tee and with spins only, and a tap on it opens the machine", function () {
  var H = game({ "rollcorn-hang-spins": "45" }, { record: true }), cc = H.cc, VW = 960 / UNIT; tee(cc); cc.step(DT); assert(texts(H).indexOf("Slots 45") >= 0, "it is not there");
  press(H, VW - 24, 20); cc.step(DT, true); assert(/^(Spin|Golden)/.test(H.els["cc-spin"].textContent), "it did not open: " + H.els["cc-spin"].textContent); assert.strictEqual(cc.state().phase, "intro", "the tap kicked");
  H = game({ "rollcorn-hang-spins": "0" }, { record: true }); cc = H.cc; if (cc.spins() === 0) { tee(cc); cc.step(DT); assert(!texts(H).some(function (t) { return /^Slots/.test(t); }), "it stands there with no spins"); }
  H = game({ "rollcorn-hang-spins": "45" }, { record: true }); kick(H.cc, 45); H.log.length = 0; for (var i = 0; i < 60; i++) H.cc.step(DT); assert(!texts(H).some(function (t) { return /^Slots/.test(t); }), "it is there in the air");
});
test("no button comes or goes when a punt starts or ends, and the sentence keeps to two lines", function () {
  var H = game({ "rollcorn-hang-spins": "5", "rollcorn-hang-struck": "9" }), cc = H.cc, S; cc.step(DT, true); assert.strictEqual(H.els["cc-spin"].hidden, false);
  for (var n = 0; n < 6; n++) { S = kick(cc, 40 + n); cc.step(DT, true); assert.strictEqual(H.els["cc-spin"].hidden, false, "the Slots button left with the ball"); H.fire("cc-spin", "click"); assert.strictEqual(cc.state().phase, "play"); for (var i = 0; i < 20000 && S.phase !== "over"; i++) cc.step(DT, true); assert.strictEqual(S.phase, "over"); var t = H.els["cc-status"].textContent; assert(/yards/.test(t) && t.length <= 125, t.length + " letters: " + t); }
});
test("the first kick ever is a high one, wherever the mouse is; after that he aims where he likes", function () {
  function low(H) { tee(H.cc); H.cc.aim(45); H.fire("cc-field", "pointermove", { pointerType: "mouse", clientX: 900, clientY: 412, preventDefault: function () {} }); return H.cc.aim(); }
  assert(low(game({ "rollcorn-hang-played": "0" })) >= 35, "the first kick can be a flat one"); assert(low(game()) < 30, "somebody who has played cannot aim low");
});
test("the page: Punt, then the small buttons, then the sentence; five rules open and the rest behind More", function () {
  var dir = path.join(__dirname, "../../public"), p = fs.readFileSync(path.join(dir, "hang-time.html"), "utf8"), at = ["cc-field", "cc-go", "cc-spin", "cc-sound", "cc-full", "cc-share", "cc-status"].map(function (id) { return p.indexOf('id="' + id + '"'); });
  assert(at.every(function (v, i) { return v > 0 && (!i || v > at[i - 1]); }), "out of order: " + at); var open = p.slice(p.indexOf('class="cc-rules"'), p.indexOf('class="cc-more"')); assert.strictEqual(open.split("<dt>").length - 1, 5); assert(p.indexOf("<summary>More</summary>") > 0);
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
