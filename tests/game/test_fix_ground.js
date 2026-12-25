// The light on the ground: the blur of what the pavement mirrors has no gaps in it, and no patch of baked light ends in a straight bright line. node test_fix_ground.js
var assert = require("assert"), fs = require("fs"), path = require("path"), S = fs.readFileSync(path.join(__dirname, "../../public/street.js"), "utf8"), ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
function part(a, b) { var i = S.indexOf(a), j = S.indexOf(b, i); assert(i >= 0 && j > i, "street.js no longer holds: " + a); return S.slice(i, j); }

test("a lamp in the pavement is one streak: neither eight bars side by side nor a ladder of blocks", function () {
  var taps = new Float32Array(72), smear = new Function("taps", "softW", "softH", part("function smear(", "onto(P.smear") + " return i; } return smear;")(taps, 1, 1), lists = new Function("var " + part("DRY = [", ";") + "; return { DRY: DRY, SIDE: SIDE, WET: WET, RIVER: RIVER };")(), calls = S.match(/smear\(\d, \d, [A-Z]+, -?[\d.]+, [\d.]+, \d/g);
  assert.strictEqual(calls.length, 4); calls.forEach(function (c) {
    var q = /, ([A-Z]+), (-?[\d.]+), ([\d.]+), (\d)/.exec(c), n = smear(0, 1, lists[q[1]], +q[2], +q[3], +q[4], 0), side = +q[4] ? 0 : 1, v = [], y, i, x, top, m; assert(n > (q[1] === "SIDE" ? 2 : 8) && n <= 24, q[1] + ": " + n + " looks, and uTap holds 24");
    for (y = -34; y <= 34; y++) { m = 0; for (i = 0; i < n; i++) { x = Math.abs(y + taps[i * 3 + side]); m += taps[i * 3 + 2] * Math.max(0, 1 - x); } v.push(m); }      // one bright point, seen from every point near it
    top = v.indexOf(Math.max.apply(null, v)); for (i = 1; i < v.length; i++) assert(i <= top ? v[i] >= v[i - 1] - 0.03 * v[top] : v[i] <= v[i - 1] + 0.03 * v[top], q[1] + " goes up and down: " + v.map(function (a) { return a.toFixed(2); }).join(" "));
  });
});
test("a patch of light dies away before it ends, and the foot of a front stays lit", function () {
  var eased = new Function("GRID", "clamp", part("function eased(d)", "P.soft = h.prog") + " return eased;")(4, function (v, a, b) { return Math.max(a, Math.min(b, v)); });
  function flat(w, h) { return new Uint8Array(w * h * 4).fill(200); } function at(px, w, i, j) { return px[(j * w + i) * 4]; }
  var lamp = eased({ pw: 18, ph: 17, px: flat(18, 17), plot: [-34, 34, -20, 44], w: 1, d: 1 }), shop = flat(28, 17), i; assert(at(lamp, 18, 9, 8) > 195); for (i = 0; i < 18; i++) assert(at(lamp, 18, i, 0) < 12 && at(lamp, 18, i, 16) < 12); for (i = 0; i < 17; i++) assert(at(lamp, 18, 0, i) < 12 && at(lamp, 18, 17, i) < 12);
  for (i = 0; i < 28; i++) shop[i * 4 + 3] = 120; shop = eased({ pw: 28, ph: 17, px: shop, plot: [-24, 84, 0, 64], w: 60, d: 60 }); assert.strictEqual(at(shop, 28, 14, 0), 200); assert.strictEqual(at(shop, 28, 14, 8), 200); for (i = 0; i < 28; i++) assert.strictEqual(at(shop, 28, i, 16), 0); for (i = 0; i < 17; i++) { assert.strictEqual(at(shop, 28, 0, i), 0); assert.strictEqual(at(shop, 28, 27, i), 0); }
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
