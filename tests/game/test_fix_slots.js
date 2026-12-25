// The slot machine on a short field (a phone held sideways): it is drawn larger, and a tap, the stake and the lever must land where it is drawn.
var assert = require("assert"), harness = require("./harness"), d = new Date(), passed = 0, failed = 0;
var today = "rollcorn-hang-day-" + d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
function test(name, fn) { try { fn(); passed++; console.log("ok   " + name); } catch (e) { failed++; console.log("FAIL " + name + "\n   " + e.message); } }
function steps(cc, sec) { for (var t = 0; t < sec - 1e-9; t += 1 / 60) cc.step(1 / 60, true); }
function open(tall, more) {
  var H = harness(Object.assign({ "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-spinday": today, "rollcorn-hang-spins": "9" }, more));
  H.sandbox.window.innerHeight = tall; H.fire("window", "resize"); steps(H.cc, 0.5); H.fire("cc-spin", "click"); steps(H.cc, 0.6);
  var h = parseFloat(H.els["cc-field"].style.height), U = h / 480, VW = 960 / U, k = Math.max(1, Math.min(1.35, 430 / h));
  H.at = function (dx, y) { return { button: 0, pointerType: "touch", isPrimary: true, pointerId: 1, preventDefault: function () {}, clientX: (VW / 2 + dx * k) * U, clientY: (480 + (y - 480) * k) * U }; };      // dx from the middle of the machine, y on it as it is laid out at its usual size
  H.k = k; return H;
}
[[390, "sideways"], [900, "usual"]].forEach(function (c) {
  test("the machine answers where it is drawn, " + c[1], function () {
    var H = open(c[0]), cc = H.cc, ui = cc.slot(); assert(c[0] > 500 ? H.k === 1 : H.k > 1.3, "size " + H.k);
    H.fire("cc-field", "pointerdown", H.at(-115, 415)); assert.strictEqual(ui.bet, 2, "the stake chip"); ui.bet = 1;
    cc.force("KHF"); H.fire("cc-field", "pointerdown", H.at(0, 415)); assert.strictEqual(ui.state, "spinning", "SPIN"); assert.strictEqual(cc.spins(), 8); steps(cc, 2);
    cc.force("KHF"); H.fire("cc-field", "pointerdown", H.at(160, 330)); assert(ui.grab, "the lever"); H.fire("window", "pointermove", H.at(160, 380)); H.fire("cc-field", "pointermove", H.at(160, 380));
    if (ui.state !== "spinning") { H.fire("window", "pointerup", H.at(160, 380)); }
    assert.strictEqual(ui.state, "spinning", "the lever pulled all the way"); assert.strictEqual(cc.spins(), 7);
  });
});
test("golden spins: the button counts the golden ones, then the rest", function () {
  var H = open(900, { "rollcorn-hang-golds": "2" }); steps(H.cc, 3); assert.strictEqual(H.els["cc-spin"].textContent, "Golden spin (2 left)");
  H.cc.golds(0); steps(H.cc, 0.1); assert.strictEqual(H.els["cc-spin"].textContent, "Spin (9 left)");
});
console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
