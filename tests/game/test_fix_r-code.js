// What a bad line, or a browser that keeps quiet, must not do. node test_fix_r-code.js
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), harness = require("./harness.js"), PUB = path.join(__dirname, "../../public"), ok = 0, bad = 0, line = Promise.resolve();
function test(name, fn) { line = line.then(fn).then(function () { ok++; console.log("ok    " + name); }, function (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e && e.message).split("\n")[0]); }); }
function turns(n) { return new Promise(function (r) { (function go(i) { if (i) setImmediate(function () { go(i - 1); }); else r(); })(n); }); }
// The workshop on its own thread, with a net that does as it is told. net[file]: "ok", "fails", "hangs"
function shop(net) {
  var told = [], timers = [], asked = [], me = { console: console, Promise: Promise, OffscreenCanvas: function () { this.getContext = function () { return {}; }; } };
  var INDEX = { "town-a.js": { a1: [1, 1, 1], a2: [1, 1, 1] }, "town-b.js": { b1: [1, 1, 1] }, "town-c.js": { c1: [1, 1, 1] } }, made = {};
  function load(u) {
    if (net[u] === "fails") throw new Error("no line"); if (net[u] === "once") { net[u] = "ok"; throw new Error("no line"); }
    if (u === "town.js") me.RCTown = { sizes: function () { return {}; }, face: {}, release: function () {}, pack: function (n) { if (!made[n]) throw new Error("no such model"); return { name: n, jobs: [], spots: [], buf: 0, ix: { buffer: 0 } }; } };
    if (u === "town-index.js") me.RCTownIndex = INDEX; for (var n in INDEX[u]) made[n] = true;
  }
  me.self = me; me.importScripts = load; me.postMessage = function (d) { told.push(d); }; me.setTimeout = function (f, ms) { if (ms) timers.push(f); else setImmediate(f); };
  me.fetch = function (u) { asked.push(u); return net[u] === "hangs" ? new Promise(function () {}) : net[u] === "fails" ? Promise.reject(new Error("no line")) : Promise.resolve({ ok: true, text: function () { return u; } }); };
  me.Blob = function () { throw new Error("not here"); }; vm.runInContext(fs.readFileSync(path.join(PUB, "street-work.js"), "utf8"), vm.createContext(me));
  me.onmessage({ data: { files: ["town.js", "town-index.js", "town-a.js", "town-b.js", "town-c.js"].map(function (f) { return { at: f, light: "" }; }) } });
  return { told: told, asked: asked, net: net, late: function () { timers.splice(0).forEach(function (f) { f(); }); }, want: function (l) { me.onmessage({ data: { want: l } }); }, made: function () { return told.filter(function (d) { return d.made; }).map(function (d) { return d.made.name; }).sort().join(); }, failed: function () { return told.filter(function (d) { return d.failed; }).length; } };
}
test("two downloads that never answer do not keep the rest of town away", async function () {
  var s = shop({ "town-a.js": "hangs", "town-b.js": "hangs" }); s.want(["a1", "b1", "c1"]); await turns(30); assert.strictEqual(s.made(), ""); s.late(); await turns(30); assert.strictEqual(s.made(), "c1");
});
test("a part of town that would not come is tried once a round, and is there when the line is back", async function () {
  var s = shop({ "town-a.js": "fails" }); s.want(["a1", "a2", "b1"]); await turns(40); assert.strictEqual(s.made(), "b1"); assert.strictEqual(s.failed(), 1, s.failed() + " complaints for one file");
  s.net["town-a.js"] = "ok"; s.want(["a1", "a2"]); await turns(40); assert.strictEqual(s.made(), "a1,a2,b1"); assert.strictEqual(s.asked.filter(function (u) { return u === "town-a.js"; }).length, 2);
});
test("one lost connection at the start does not leave the town out", async function () {
  var s = shop({ "town.js": "once", "town-index.js": "once" }); s.want(["a1"]); await turns(40); assert.strictEqual(s.made(), "a1"); assert(!s.told.some(function (d) { return d.missing; }), "it gave up");
});
test("a browser that never says the 3D picture is ready: after a while the game asks for it, and the ball can be kicked", function () {
  var clock = Date.now(), Clock = function (a) { return a === undefined ? new Date(clock) : new Date(a); }; Clock.now = function () { return clock; }; Clock.UTC = Date.UTC; Clock.prototype = Date.prototype;
  var H = harness({ "rollcorn-hang-played": "40" }, { Date: Clock }), cc = H.cc, v = { ok: true, live: false, canvas: {}, up: function (now) { if (now) v.live = true; return v.live; }, where: function () { return [0.3, 0.8]; } }, i;
  ["draw", "quality", "resize", "cut", "art"].forEach(function (k) { v[k] = function () {}; }); H.sandbox.window.RCView = { make: function () { return v; } };
  for (i = 0; i < 5 * 30; i++) { clock += 1000 / 30; cc.step(1 / 30); } assert(!v.live, "it did not wait at all"); for (i = 0; i < 20 * 30; i++) { clock += 1000 / 30; cc.step(1 / 30); } assert(v.live, "still waiting after 25 s");
});
line.then(function () { console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0); });
