// The town along the field is never seen to spring up: what must stay true for that. node test_fix_smooth.js
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), PUB = path.join(__dirname, "../../public"), ok = 0, bad = 0, line = Promise.resolve();
function test(name, fn) { var t0; line = line.then(function () { t0 = Date.now(); return fn(); }).then(function () { ok++; console.log("ok    " + name + "  " + (Date.now() - t0) + " ms"); }, function (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e && e.message).split("\n")[0]); }); }
function turns(n) { return new Promise(function (r) { (function go(i) { if (i) setImmediate(function () { go(i - 1); }); else r(); })(n); }); }
function text(f) { return fs.readFileSync(path.join(PUB, f), "utf8"); }
function dice(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function none() {}
function piece(f, a, b) { var t = text(f), i = t.indexOf(a), j = t.indexOf(b, i); assert(i >= 0 && j > i, f + " no longer holds: " + a); return t.slice(i, j); }
var A = require(path.join(PUB, "flight.js"));

// ---------- the page without a graphics chip: street.js and route.js as they are, building threads that only write down what they are told, a clock that is set by hand
function page(o) {
  o = o || {}; var P = { t: 0, crew: [], timers: [] }, pen = new Proxy({ canvas: {}, getTransform: function () { return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }; }, measureText: function () { return { width: 10, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 10 }; }, createLinearGradient: function () { return { addColorStop: none }; }, createRadialGradient: function () { return { addColorStop: none }; }, getImageData: function (x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; }, createImageData: function (w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; } }, { get: function (t, k) { return k in t ? t[k] : none; }, set: function (t, k, v) { t[k] = v; return true; } });
  var gl = new Proxy({}, { get: function (t, k) { if (k === "getExtension") return function () { return null; }; if (/^[A-Z0-9_]+$/.test(String(k))) return k; return function () { return /^create/.test(k) ? {} : undefined; }; } });
  var w = { console: { warn: none, log: none }, performance: { now: function () { return P.t; }, getEntriesByType: function () { return o.line || []; } }, navigator: o.cores === undefined ? {} : { hardwareConcurrency: o.cores }, OffscreenCanvas: function () {}, setTimeout: function (f, ms) { P.timers.push(f); return P.timers.length; }, clearTimeout: none, Math: Math,
    document: { createElement: function () { return { width: 1, height: 1, getContext: function () { return pen; } }; }, getElementById: function () { return null; }, head: { appendChild: none } }, Worker: function (at) { var me = this; me.at = at; me.said = []; me.postMessage = function (d) { me.said.push(JSON.parse(JSON.stringify(d))); }; me.terminate = none; P.crew.push(me); } };
  w.window = w; vm.createContext(w); ["town.js", "street.js", "route.js"].forEach(function (f) { vm.runInContext(text(f), w, { filename: f }); }); P.w = w;
  P.S = w.RCStreet.make({ gl: gl, prog: function () { return { p: {}, u: {} }; }, set: none, bindTex: none, upload: none, head: "", light: "", hdr: true, small: false, work: { at: "street-work.js", files: [{ at: "town.js", light: "" }] } });
  // what a thread sends when it has read the list of files: 8 files of 5 models each
  P.sizes = {}; P.from = {}; for (var i = 0; i < 40; i++) { P.sizes["m" + i] = [30, 20, 30]; P.from["m" + i] = "town-" + (i / 5 | 0) + ".js"; }
  P.end = function () { var S = P.S; S.seen = Object.keys(S.items).map(function (n) { return S.items[n]; }); S.end(); };
  P.ready = function () { P.crew.forEach(function (c) { c.onmessage({ data: { sizes: P.sizes, from: P.from } }); }); };
  P.wants = function () { return P.crew.map(function (c) { var l = c.said.filter(function (d) { return d.want; }); return l.length ? l[l.length - 1].want : []; }); };
  P.model = function (n) { return { made: { name: n, w: 30, h: 8, d: 30, plot: [0, 30, 0, 30], n: 3, nb: 0, buf: new ArrayBuffer(120), ix: new Uint32Array([0, 1, 2]), spots: [], halos: [], smokes: [], lights: [], baked: false, px: null, jobs: [], gave: [], ink: 0 } }; };
  return P;
}
// how much of a model shows where it was put down last, as the shader reads it: the fraction of the twelfth number
function shows(m) { var k = m.data[(m.count - 1) * 16 + 11]; return 1 - (k - Math.floor(k)) * 2.5; }

// ---------- 1. the way
test("the streets are laid more than 1,200 yards ahead of the ball, all the way", function () {
  for (var s = 1; s <= 12; s++) { var f = new A.Flight(none, dice(s * 71)), z; for (z = 0; z < 6000; z += 40) { f.z = z; f.lay(); f.obs.length = f.corn.length = 0; var e = f.road[f.road.length - 1]; assert(e.b >= z + 1200, "only " + Math.round(e.b - z) + " yards at yard " + z); for (var i = 2; i < f.road.length; i++) assert.strictEqual(f.road[i].a, f.road[i - 1].b, "a gap between two streets"); } }
});

// ---------- 2. how much of a thing shows. Every place there is, one yard at a time, with a camera as wide as the game's
var W0 = page(), R = W0.w.RCRoute, SIZES = (function () { var w = { console: console }; w.window = w; vm.createContext(w); w.RCTown = {}; vm.runInContext(text("town-index.js"), w); var o = {}, f, n; for (f in w.RCTownIndex) for (n in w.RCTownIndex[f]) o[n] = w.RCTownIndex[f][n]; return o; })();
var PLACES = (function () { var all = {}; for (var s = 1; s < 40; s++) { var f = new A.Flight(none, dice(s)); for (var z = 0; z < 5000; z += 200) { f.z = z; f.lay(); f.obs.length = f.corn.length = 0; f.road.forEach(function (e) { if (e.k !== "bowl" && !all[e.k]) all[e.k] = { k: e.k, was: e.was, into: e.into, len: e.b - e.a, s: e.s, first: e.first }; }); } } return Object.keys(all).sort().map(function (k) { return all[k]; }); })();
// the game's own rule for what is in the picture, with the camera of a laptop (1280 x 494) and of a phone (390 x 448)
var SEE = new Function("cam", "cx", "sx", "oz", "tall", piece("flight-view.js", "var see = (function (E, x0, wide)", "\n      V.soft") + "\nreturn see;");
function look(tall) { var yaw = tall ? 0.861 : 0.605, cx = tall ? 16.7 : 23.1, sx = 0.47 * (tall ? 390 / 448 : 1280 / 494), E = yaw; return { cx: cx, tall: tall, side: function (x) { return (cx - x) * Math.tan(Math.min(1.46, yaw + Math.atan(sx * 1.04))); }, see: function (oz) { return SEE({ yaw: yaw }, cx, sx, oz, tall); },
  at: function (x, z, oz) { var dx = cx - x, dz = z - oz, on = dx * Math.cos(E) + dz * Math.sin(E); return on < 3 ? 9 : (dz * Math.cos(E) - dx * Math.sin(E)) / on / sx; } }; }      // where a point is across the picture: -1 is the left edge, 1 the right
// one picture: what is put down, by name and place, and how much of it shows
function picture(road, oz, soft, cam, tick, sky) {
  var got = new Map(), items = {}, S = { ready: 1, sizes: SIZES, shot: 7, items: items, line: undefined, ask: none, has: function (n) { return !!SIZES[n]; }, add: function (n, x, z, q) { q = q || {}; var f = q.f === undefined ? 1 : q.f; if (f <= 0) return null; got.set(n + "|" + x.toFixed(1) + "|" + z.toFixed(1), { n: n, x: x, z: z, f: f, k: q.k, h: (SIZES[n] || [0, 6])[1] * 1.4 / 3 }); return { halos: [], smokes: [], spots: [], up: 1 }; }, earth: none, lamp: none, spark: none, beams: none, shine: none, world: function (p, x, z) { return [x, 0, z]; } };
  R.draw({ see: cam.see(oz), soft: soft, cx: cam.cx, tall: cam.tall, side: cam.side, tick: tick, street: S, f: { road: road, vz: 60, speed: 60 }, s: sky || { rain: 0, snow: 0, black: 0, sun: 0, dusk: 1, cheer: 0 }, t: 5, oz: oz, M: {}, put: none, fx: none, box: none, rod: none, post: none, disc: none, level: Math.round(soft) }); return got;
}
function longest(a, b, inside, most, what) { // the largest change in share of anything that is in the picture both times
  a.forEach(function (o, key) { var p = b.get(key), g = p ? p.f : 0; if (Math.abs(o.f - g) > most && inside(o)) throw new Error(what() + ": " + o.n + " goes from " + o.f.toFixed(2) + " to " + g.toFixed(2) + ", " + Math.round(Math.hypot(o.x, o.z - what.oz)) + " yards off"); });
  b.forEach(function (o, key) { if (!a.has(key) && o.f > most && inside(o)) throw new Error(what() + ": " + o.n + " is there at once, " + o.f.toFixed(2) + " of it, " + Math.round(Math.hypot(o.x, o.z - what.oz)) + " yards off"); });
}
function moving(o) { return /^(walk|jog|cyclist|dog|stroll|pair|fan-|car|van|bus|taxi|turbine)/.test(o.n); }
[[false, "a laptop"], [true, "a phone"]].forEach(function (v) {
  test("each thing in each of the " + PLACES.length + " places comes and goes by two or three hundredths a yard at the most, on " + v[1], function () {
    var cam = look(v[0]); PLACES.forEach(function (p, n) { var q = n % 4, a = 1100, road = [{ k: "bowl", a: -300, b: 0, s: 0 }, { k: p.k, was: p.was, into: p.into, a: a, b: a + p.len, s: p.s, first: p.first }], was = null, oz;      // every fourth place in each quality
      function what() { return p.k + ", quality " + q + ", yard " + oz; } function well(o) { return !moving(o) && Math.abs(o.x) > 40 && Math.abs(cam.at(o.x, o.z, oz)) < 0.8 && Math.abs(cam.at(o.x, o.z, oz - 8)) < 0.8; }
      for (oz = a - (v[0] ? 700 : [1000, 840, 680, 560][q]); oz < a + p.len + 120; oz += 8) { what.oz = oz; var now = picture(road, oz, q, cam, oz * 12 + 1); if (was) longest(was, now, well, 0.2, what); was = now; } });
  });
});
test("a change of picture quality takes away or gives back only a little in every picture", function () {
  var cam = look(false); PLACES.forEach(function (p, n) { [n % 2 ? 1 : -1].forEach(function (way) { var road = [{ k: "bowl", a: -300, b: 0, s: 0 }, { k: p.k, was: p.was, into: p.into, a: 200, b: 200 + p.len, s: p.s }], was = null, i, oz = 200, soft; function what() { return p.k + ", quality " + soft.toFixed(2); } what.oz = oz; for (i = 0; i <= 48; i += 1) { soft = way > 0 ? i / 16 : 3 - i / 16; var now = picture(road, oz, soft, cam, i * 12 + 1); if (was) longest(was, now, function (o) { return !moving(o) && Math.abs(o.x) > 40; }, 0.3, what); was = now; } }); });
});
function listed(tall) { var cam = look(tall); PLACES.forEach(function (p) { var e = { k: p.k, was: p.was, into: p.into, a: 0, b: p.len, s: p.s }, plan = R.plan(e, SIZES), f = new A.Flight(none, dice(3)), z, gone = null; f.road = [{ k: "bowl", a: -300, b: 0, s: 0 }, e, { k: "corn", a: p.len, b: 9000, s: 1 }]; f.way = []; for (z = p.len; z < p.len + 900 && gone === null; z += 5) { f.z = z; f.next = f.squad = 1e9; f.lay(); if (f.road.indexOf(e) < 0) gone = z; }
  assert(gone !== null, p.k + " stays on the list for ever"); var see = cam.see(gone); plan.things.forEach(function (q) { assert(!see(q.cx, q.cz, q.r, 1300), q.n + " of " + p.k + " is still in the picture when its street is taken off the list"); }); }); }
test("on a phone a street stays on the list as long as anything of it can be in the picture", function () { listed(true); });

// ---------- 3. the store and the threads
test("two threads share the files where there are processors to spare, and each file stays with the one that began it", function () {
  var P = page({ cores: 8 }), i, whose = {}; assert.strictEqual(P.crew.length, 2, P.crew.length + " threads"); P.ready(); assert.strictEqual(P.S.ready, 1);
  function check() { P.wants().forEach(function (l, k) { l.forEach(function (n) { var f = P.from[n]; if (whose[f] === undefined) whose[f] = k; assert.strictEqual(whose[f], k, f + " was given to both"); }); }); }
  var all = Object.keys(P.sizes); P.S.ask(all.slice(0, 25)); check(); var w = P.wants(); assert(w[0].length >= 5 && w[1].length >= 5, "shared as " + w.map(function (l) { return l.length; })); assert.strictEqual(w[0].length + w[1].length, 25); P.S.ask(all.slice(10).reverse()); check(); P.S.ask(all.slice(3, 38)); check(); assert(all.slice(3, 38).every(function (n) { return P.wants()[whose[P.from[n]]].indexOf(n) >= 0; }), "something is asked of nobody");
});
test("with one or two processors, or where the browser does not say, one thread does all of it", function () {
  [1, 2, undefined].forEach(function (c) { var P = page({ cores: c }), all = Object.keys(P.sizes); P.ready(); P.S.ask(all); assert.strictEqual(P.crew.length, 1); assert.strictEqual(P.wants()[0].join(), all.join()); });
  var one = page({ cores: 2 }).crew.length, two = page({ cores: 4 }).crew.length; assert(one === 1 && two === 2, one + " thread with two processors, " + two + " with four");
});
test("a model that comes late begins at nothing and takes half a second or more to be whole", function () {
  var P = page({ cores: 8 }), S = P.S, was = 0, first = null, i, m; P.ready(); S.ask(["m1"]); for (i = 0; i < 12; i++) { P.t += 16; S.work(3); S.clear(); assert.strictEqual(S.add("m1", -60, 100, {}), null); P.end(); } P.crew[0].onmessage({ data: P.model("m1") });
  for (i = 0; i < 400; i++) { P.t += 16; S.work(3); S.clear(); m = S.add("m1", -60, 100, {}); if (!m) continue; var f = shows(m); if (first === null) { first = P.t; assert(f < 0.05, "it is there at once, " + f.toFixed(2) + " of it"); } assert(f >= was - 1e-6 && f - was < 0.05, "from " + was.toFixed(2) + " to " + f.toFixed(2) + " in one picture"); was = f; P.end(); if (f > 0.999) break; }
  assert(first !== null, "it never came"); assert(P.t - first >= 500, "whole after " + (P.t - first) + " ms");
});
test("what is asked for goes on when it is out of the store, and nothing in the picture is ever let go", function () {
  var P = page({ cores: 8 }), S = P.S, i; P.ready(); S.ask(["m1", "m2"]); P.crew[0].onmessage({ data: P.model("m1") }); P.crew[0].onmessage({ data: P.model("m2") }); for (i = 0; i < 5; i++) { P.t += 16; S.work(3); S.clear(); } S.room = 1; for (i = 0; i < 300; i++) { P.t += 16; S.work(3); S.clear(); assert(S.add("m1", -60, 100, {}), "gone from the picture"); P.end(); S.ask(["m30"]); } assert(!S.has("m2"), "what nobody needs stays for ever"); S.ask(["m2", "m30"]); assert(P.wants().some(function (l) { return l.indexOf("m2") >= 0; }), "it is not asked for again"); assert(P.crew.some(function (c) { return c.said.some(function (d) { return (d.lost || []).indexOf("m2") >= 0; }); }), "the thread is not told that it was let go");
});

// ---------- 4. a poor line. The workshop on its own, with a net as slow as one likes
function shop(o) {
  var t = 1e6, told = [], asked = [], me = { console: console, Promise: Promise, OffscreenCanvas: function () { this.getContext = function () { return {}; }; } }, made = {}, INDEX = { "town-a.js": { a1: [1, 1, 1] }, "town-b.js": { b1: [1, 1, 1] }, "town-c.js": { c1: [1, 1, 1] }, "town-d.js": { d1: [1, 1, 1] } }, ran = [];
  me.Date = { now: function () { return t; } }; me.self = me; me.setTimeout = function (f, ms) { if (!ms) setImmediate(f); }; me.postMessage = function (d) { told.push(d); }; me.Blob = function () { throw new Error("not here"); };
  me.importScripts = function (u) { ran.push(u); if (u === "town.js") me.RCTown = { sizes: function () { return {}; }, face: {}, release: none, band: none, pack: function (n, l) { if (!made[n]) throw new Error("no such model"); return { name: n, jobs: [], spots: [], buf: new ArrayBuffer(0), ix: new Uint32Array(0), n: 0, light: l }; } }; if (u === "town-index.js") me.RCTownIndex = INDEX; for (var n in INDEX[u]) made[n] = true; };
  me.fetch = function (u) { asked.push(u); return Promise.resolve({ ok: true, text: function () { t += u === o.hang ? 30000 : o.ms; return new Array(o.big + 1).join(" "); } }); }; vm.runInContext(text("street-work.js"), vm.createContext(me));
  me.onmessage({ data: { slow: o.slow, files: ["town.js", "town-index.js"].map(function (f) { return { at: f, light: "" }; }).concat("abcd".split("").map(function (c) { return { at: "town-" + c + ".js", light: "light-" + c + ".js" }; })) } });
  return { asked: asked, ran: ran, want: function (l) { me.onmessage({ data: { want: l } }); }, made: function () { return told.filter(function (d) { return d.made; }).map(function (d) { return d.made.name; }).sort().join(); }, line: function () { return told.filter(function (d) { return d.line; }).map(function (d) { return d.line; }); } };
}
test("on a poor line the models come first and their traced light is left out; on a good one it comes with them", async function () {
  var s = shop({ slow: true, ms: 1000, big: 100000 }); s.want(["a1", "b1", "c1", "d1"]); await turns(60); assert.strictEqual(s.made(), "a1,b1,c1,d1"); assert.deepStrictEqual(s.asked.filter(function (u) { return /^light/.test(u); }), []); assert(!s.ran.some(function (u) { return /^light/.test(u); }), "the light was fetched after all");
  s = shop({ slow: false, ms: 10, big: 100000 }); s.want(["a1", "b1", "c1", "d1"]); await turns(60); assert.strictEqual(s.made(), "a1,b1,c1,d1"); assert.strictEqual(s.asked.filter(function (u) { return /^light/.test(u); }).length, 4);
});
test("one file that hangs for half a minute does not make a good line a poor one", async function () {
  var s = shop({ ms: 40, big: 1000000, hang: "town-b.js" }); s.want(["a1", "b1", "c1", "d1"]); await turns(80); assert.strictEqual(s.made(), "a1,b1,c1,d1"); var l = s.line(); assert(l.length === 4 && Math.min.apply(null, l) > 220, "it says " + l); assert(s.asked.indexOf("light-d.js") >= 0, "the light was left out");
});
test("a line that turns out to be poor on the way is told to the page, and the rest comes without light", async function () {
  var s = shop({ ms: 1000, big: 100000 }); s.want(["a1", "b1", "c1", "d1"]); await turns(80); assert.strictEqual(s.made(), "a1,b1,c1,d1"); var l = s.line(); assert(l.length && l[l.length - 1] < 600, "it says " + l); assert(s.asked.indexOf("light-d.js") < 0, "light-d.js was fetched");
});

// ---------- 5. what was wrong once
test("every sign of what is asked for on the tee finds room on the sheet of its model", function () {
  var P = page({ cores: 8 }), from = {}, w = { console: console }, f, n; w.window = w; vm.createContext(w); w.RCTown = {}; vm.runInContext(text("town-index.js"), w); for (f in w.RCTownIndex) for (n in w.RCTownIndex[f]) from[n] = f; P.sizes = SIZES; P.from = from; P.ready();
  [5].forEach(function (s) { var fl = new A.Flight(none, dice(s)), want = {}; fl.lay(); fl.road.forEach(function (e) { if (e.k !== "bowl") R.plan(e, SIZES).things.forEach(function (q) { if (SIZES[q.n]) want[q.n] = 1; }); }); P.S.sent = null; P.S.ask(Object.keys(want));
    var none = 0, all = 0; P.wants().forEach(function (l, i) { var c = { console: { log: function () {}, warn: function () {} } }, files = {}; c.window = c; vm.createContext(c); vm.runInContext(text("town.js"), c); l.forEach(function (n) { files[from[n]] = 1; }); Object.keys(files).forEach(function (f) { vm.runInContext(text(f.split("?")[0]), c); }); l.forEach(function (n) { c.RCTown.pack(n).jobs.forEach(function (j) { all++; if (j.r.w <= 1 || j.r.h <= 1) none++; }); }); });
    assert(all > 500, "only " + all + " signs"); assert.strictEqual(none, 0, none + " of " + all + " signs are blank"); });
});
test("a file that failed is asked for again while the player waits on the tee", function () {
  var P = page({ cores: 8 }), S = P.S, all = ["m1", "m6", "m11", "m16"], me, said; P.ready(); S.ask(all); me = P.crew.filter(function (c) { return c.said.some(function (d) { return (d.want || []).indexOf("m1") >= 0; }); })[0]; said = me.said.length; me.onmessage({ data: { failed: "m1", why: "no line" } }); P.timers.splice(0).forEach(function (f) { f(); }); S.ask(all); assert(me.said.length > said && me.said[me.said.length - 1].want.indexOf("m1") >= 0, "nobody asks the thread for it again");
});
test("on a laptop too a street stays on the list as long as anything of it can be in the picture", function () { listed(false); });
test("nothing goes while a strip of it is still in the picture", function () {
  [false, true].forEach(function (tall) { var cam = look(tall); PLACES.forEach(function (p) { R.plan({ k: p.k, was: p.was, into: p.into, a: 0, b: p.len, s: p.s }, SIZES).things.forEach(function (q) { var z = SIZES[q.n]; if (!z) return; var s = (q.q.s || R.scale) / 3, a = (q.q.turn || 0) * Math.PI / 180, pts = [[0, 0], [z[0], 0], [0, -(z[2] || 1)], [z[0], -(z[2] || 1)]].map(function (c) { return [q.x + s * (c[1] * Math.cos(a) - c[0] * Math.sin(a)), q.z + s * (c[1] * Math.sin(a) + c[0] * Math.cos(a))]; });
    for (var oz = q.cz - 60; oz < q.cz + 500; oz += 2) { if (cam.see(oz)(q.cx, q.cz, q.r, 1300)) continue; var most = -9; pts.forEach(function (c) { var v = cam.at(c[0], c[1], oz); if (v < 9) most = Math.max(most, v); }); assert(most < -0.98 || most > 1, q.n + " of " + p.k + " goes with " + Math.round((most + 1) * (tall ? 195 : 640)) + " points of it in the picture"); break; } }); }); });
});
test("a thread that cannot start, or falls over, leaves all its work to the other, and nothing that is there is built again", function () {
  [0, 1].forEach(function (k) {
    ["missing", "falls"].forEach(function (how) {
      var P = page({ cores: 8 }), S = P.S, all = Object.keys(P.sizes), here = how === "falls" ? 5 : 0, w, i; if (how === "falls") P.ready();      // one falls over in the middle; the other never gets the kit
      if (how === "falls") { S.ask(all); w = P.wants()[k].slice(0, here); w.forEach(function (n) { P.crew[k].onmessage({ data: P.model(n) }); }); for (i = 0; i < 40; i++) { P.t += 16; S.work(3); S.clear(); P.end(); } assert.strictEqual(w.filter(S.has).length, here); }
      var other = P.crew[1 - k]; if (how === "falls") P.crew[k].onerror({}); else { P.crew[k].onmessage({ data: { missing: "town.js", why: "no line" } }); other.onmessage({ data: { sizes: P.sizes, from: P.from } }); }
      S.ask(all); var last = other.said.filter(function (d) { return d.want; }).pop().want; assert.strictEqual(S.ready, 1); assert.deepStrictEqual(last.slice().sort(), all.filter(function (n) { return !S.has(n); }).sort(), how + " " + k + ": the other is asked for " + last.length); assert.strictEqual(last.length, 40 - here);
    });
  });
});
test("a place counts as passed 200 yards behind the ball, though its street stays on the list for longer", function () {
  var f = new A.Flight(none, dice(9)), z, e; f.lay(); e = f.road[1]; f.seen = {}; f.z = e.b + 199; f.next = f.squad = 1e9; f.lay(); assert(f.seen[e.k] === undefined && f.road[1] === e); f.z = e.b + 201; f.lay(); assert(f.seen[e.k] !== undefined, "not yet"); assert(f.road[1] === e, "off the list"); f.z = e.b + 521; f.lay(); assert(f.road.indexOf(e) < 0, "still there");
});
// the game's own watch over the time each picture takes, with a picture that only writes down which quality it is told to have
function watch() { var q = [], S = { phase: "ready" }, w = { S: S, view: { quality: function (n) { q.push(n); } }, document: { hidden: false }, clamp: function (v, a, b) { return Math.max(a, Math.min(b, v)); } }; vm.createContext(w); vm.runInContext(piece("hang-time.js", "var fxLevel = 3, slow = 0", "\n  function symBall("), w); return { q: q, S: S, run: function (n, ms) { for (var i = 0; i < n; i++) w.pace(ms, false); } }; }
test("a slow device gets a simpler picture at once, but a better one again only between two punts", function () {
  var w = watch(); w.S.phase = "play"; w.run(75, 30); assert.deepStrictEqual(w.q, [1], "first " + w.q); w.run(2000, 12); assert.deepStrictEqual(w.q, [1], "in flight " + w.q); w.S.phase = "over"; w.run(1, 12); assert.deepStrictEqual(w.q, [1, 0], "afterwards " + w.q);
  w = watch(); w.S.phase = "play"; w.run(1000, 33.3); assert.deepStrictEqual(w.q, [1, 2, 3], "a browser that holds the rate " + w.q); w.S.phase = "over"; w.run(400, 33.3); assert.deepStrictEqual(w.q, [1, 2, 3, 0], "and gets it all back " + w.q); w.S.phase = "play"; w.run(1000, 33.3); assert.strictEqual(w.q.length, 4, "and keeps it " + w.q);
});
// (Small things more than 220 yards off are left out: they fade, which takes longer than the one picture looked at here.)
test("what is in the picture when the quality changes stays there, and nothing is added to it", function () {
  var cam = look(false), n = 0; PLACES.forEach(function (p) { [[0, 2], [2, 0], [1, 2], [2, 1]].forEach(function (v) { var road = [{ k: "bowl", a: -300, b: 0, s: 0 }, { k: p.k, was: p.was, into: p.into, a: 200, b: 200 + p.len, s: p.s }], a = picture(road, 200, v[0], cam, 1), b = picture(road, 201, v[1], cam, 2); road[1].plan.things.forEach(function (q) { var key = q.n + "|" + q.x.toFixed(1) + "|" + q.z.toFixed(1), was = a.has(key), is = b.has(key), d = Math.hypot(cam.cx - q.cx, q.cz - 200); if (d > 220 && !(q.h > 25 && d < 480) || Math.abs(cam.at(q.cx, q.cz, 200)) > 0.7) return; n++; assert.strictEqual(is, was, p.k + ", quality " + v + ": " + q.n + " " + Math.round(d) + " yards off " + (was ? "went" : "came")); }); }); }); assert(n > 1500, "only " + n);
});
// ---------- 6. the first moment: a picture stands in while the 3D gets ready, and nobody may see where one ends and the other begins
test("until the script runs the field is as tall as the script will make it, in every window", function () {
  var css = text("style.css"), js = text("hang-time.js"), re = /(?:@media ([^{]+)\{ )?\.cc-field:not\(\[style\]\) \{([^}]*)\}/g, rules = [], m, SHAPE = +/SHAPE = ([\d.]+)/.exec(js)[1], n = 0;
  function when(q) { return new Function("iw", "ih", "return " + q.split(",").map(function (one) { return "(" + one.trim().replace(/\((max|min)-(width|height): (\d+)px\)/g, function (a, b, c, d) { return "(" + (c === "width" ? "iw" : "ih") + (b === "max" ? "<=" : ">=") + d + ")"; }).replace(/\(orientation: (\w+)\)/g, function (a, o) { return o === "landscape" ? "(iw>ih)" : "(ih>=iw)"; }).replace(/ and /g, "&&") + ")"; }).join("||")); }
  function size(v) { return new Function("ih", "return " + v.replace(/calc\(/g, "(").replace(/\b(min|max)\(/g, "Math.$1(").replace(/100vh/g, "ih").replace(/px/g, "")); }
  while ((m = re.exec(css))) { var set = {}; m[2].split(";").forEach(function (l) { var i = l.indexOf(":"); if (i > 0) set[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }); rules.push({ on: m[1] ? when(m[1]) : function () { return true; }, set: set, max: set["max-height"] && size(set["max-height"]), min: set["min-height"] && size(set["min-height"]), tall: set["aspect-ratio"] && 1 / eval(set["aspect-ratio"]) }); }
  assert(rules.length >= 3, "only " + rules.length + " rules"); var own = new Function("w", "SHAPE", "window", "full", "bar", piece("hang-time.js", "var floor = Math.min(400", "if (sized ===") + "\nreturn h;");
  for (var iw = 320; iw < 2600; iw += iw < 700 ? 1 : 23) for (var ih = 300; ih < 1500; ih += 19) {
    if (iw === 620) continue; var wide = iw <= 620 || ih <= 500 && iw >= 480, gutter = Math.max(20, Math.min(56, iw * 0.04)), w = wide ? iw : Math.min(iw - 2 * gutter, 1248, Math.max(640, (ih - 225.6) / 0.42)), r = {}; if (!wide && Math.abs(w - 620) < 1) continue;
    rules.forEach(function (q) { if (q.on(iw, ih)) ["max", "min", "tall"].forEach(function (k) { if (q[k]) r[k] = q[k]; }); }); var h = Math.max(r.min(ih), Math.min(r.max(ih), w * r.tall)), real = own(Math.round(w), SHAPE, { innerWidth: iw, innerHeight: ih }, false, null); n++;
    assert(Math.abs(h - real) <= 1.2, "a window of " + iw + " by " + ih + ": " + h.toFixed(1) + " and then " + real);
  }
  assert(n > 20000, n + " windows");
});
// the game's own camera at the tee, for a picture of this shape and at this time: where a point of the field is in it, as shares of the picture. Read out of flight-view.js, so it is the camera there is and not a copy of it
var TEE = (function () {
  var fv = text("flight-view.js"), parts = [/function cross\(a, b\) \{[^}]+\}/, /function unit\(a\) \{[^}]+\}/, /var teeCam = [^;]+;/, /else (\{ q\.yaw = 0\.60 \+ [^}]+\})/, /var sy = cam\.sy, sx = sy \* asp; if \(sx < [\d.]+\) \{[^}]+\}/].map(function (re) { var m = re.exec(fv); if (!m) throw new Error("flight-view.js no longer holds: " + re); return m[1] || m[0]; });
  return new Function("asp", "t", parts[0] + parts[1] + parts[2] + " var s = {}, q = { ay: 0 }, f = { z: 0 }, knock = [0, 0], w1 = 0, w2 = 0, jig = 0; " + parts[3] + " var cam = q, near = q.dd; cam.lag = 0; " + parts[4] + piece("flight-view.js", "var D = [-Math.cos(cam.yaw)", "\n      var cx = cam.x") +
    " return function (x, y, z) { var p = [x - cam.x, y - cam.y, z - cam.z], on = p[0] * D[0] + p[1] * D[1] + p[2] * D[2]; return [0.5 + (p[0] * R[0] + p[1] * R[1] + p[2] * R[2]) / on / sx / 2, 0.5 - (p[0] * U[0] + p[1] * U[1] + p[2] * U[2]) / on / sy / 2]; };");
})();
test("the still picture lies over the real one in every window, he stands well inside it, and the page and the script show the same one", function () {
  var js = text("hang-time.js"), css = text("style.css"), SHOTS = eval(/SHOTS = (\[\[.*?\]\]);/.exec(js)[1]), START = +(/SWING = 0\.13, wt = ([\d.]+);/.exec(js) || [])[1], cut = +(/SHOTS\[a < ([\d.]+) \? 0 : a < 4 \/ 3 \? 1 : 2\]/.exec(js) || [])[1], SHAPE = +/SHAPE = ([\d.]+)/.exec(js)[1], n = 0, seen = 0, most = 0;
  assert(START && cut && /ctx\.drawImage\(pic, \(VW - w \* k\) \/ 2, \(VH - h \* k\) \/ 2, w \* k, h \* k\);/.test(js), "the lines looked for are gone"); function kind(a) { return a < cut ? 0 : a < 4 / 3 ? 1 : 2; }
  var stills = SHOTS.map(function (v) { return TEE(v[1], START); }), FAR = [[0, 0, 0], [0, 2, 0], [0, 1.5, 0.78], [6, 0, 5], [-8, 0, 12], [-26, 0, 0], [-26, 0, 30], [-32, 4, 60], [-45, 18, 40], [-55, 28, 80], [-58, 30, 142], [-70, 20, 260]];
  SHOTS.forEach(function (v, i) {
    assert(css.indexOf("url(" + v[0] + ") 50% 50% / cover") > 0, v[0] + " hangs elsewhere in style.css"); var p = stills[i](0, 1.5, 0.78); assert(Math.abs(p[0] - v[2]) < 0.003 && Math.abs(p[1] - v[3]) < 0.003, v[0] + ": the ball is at " + p.map(function (q) { return q.toFixed(3); }) + " in it, not at " + v.slice(2));
    var b = fs.readFileSync(path.join(PUB, v[0])), k = 2; while (b[k] === 0xFF && !(b[k + 1] >= 0xC0 && b[k + 1] <= 0xC3)) k += 2 + b.readUInt16BE(k + 2); var w = b.readUInt16BE(k + 7), h = b.readUInt16BE(k + 5); assert(Math.abs(w / h / v[1] - 1) < 0.002 && w * h > 650000, v[0] + " is " + w + " by " + h); assert(b.length < 180000, v[0] + " has " + b.length + " bytes");
  });
  function lies(iw, ih, w, h) {      // the field is w by h in this window: whatever can be seen of the stadium is where the middle of the still picture has it
    var i = kind(w / h), v = SHOTS[i], real = TEE(w / h, START), wide = Math.max(w, h * v[1]), foot = real(0, 0, 0), top = real(0, 2.1, 0), side = real(-0.36, 1, -0.5), at = "in a window of " + iw + " by " + ih + " (" + w + " by " + h + ")"; n++;
    FAR.forEach(function (q) { var a = stills[i](q[0], q[1], q[2]), b = real(q[0], q[1], q[2]), x = b[0] * w, y = b[1] * h, off = Math.hypot(w / 2 + (a[0] - 0.5) * wide - x, h / 2 + (a[1] - 0.5) * wide / v[1] - y); if (x < 0 || y < 0 || x > w || y > h) return; seen++; most = Math.max(most, off); assert(off < 1.5, at + " the point " + q + " moves " + off.toFixed(1) + " px"); });
    assert(foot[1] < 0.93 && top[1] > 0.2 && side[0] > 0.06, at + " his feet are " + foot[1].toFixed(2) + " down, his head " + top[1].toFixed(2) + ", his back " + side[0].toFixed(2) + " across");
  }
  // an upright window: the same picture before the script as after it
  function when(q) { return new Function("iw", "ih", "return " + q.split(",").map(function (one) { return "(" + one.trim().replace(/\((max|min)-(width|height): (\d+)px\)/g, function (a, b, c, d) { return "(" + (c === "width" ? "iw" : "ih") + (b === "max" ? "<=" : ">=") + d + ")"; }).replace(/\(orientation: (\w+)\)/g, function (a, o) { return o === "landscape" ? "(iw>ih)" : "(ih>=iw)"; }).replace(/ and /g, "&&") + ")"; }).join("||")); }
  var rules = [], m, re = /@media ([^{]+)\{ \.cc-field \{ background: var\(--shade\), url\(([\w-]+\.jpg)\)/g; while ((m = re.exec(css))) rules.push([when(m[1]), m[2]]); assert.strictEqual(rules.length, 2);
  for (var iw = 320; iw < 1400; iw++) for (var ih = 480; ih < 1500; ih += 60) { if (ih < iw || iw === 620) continue; var wide = iw <= 620 || ih <= 500, w = wide ? iw : Math.min(iw * 0.92, 1248, Math.max(640, (ih - 225.6) / 0.42)), h = w < 620 ? Math.min(w * 1.15, 560) : Math.max(Math.min(400, Math.max(320, ih - 226)), Math.min(w * 0.54, ih - 226)); if (Math.abs(w - 620) < 1) continue;
    var a = Math.round(w) / Math.round(h), will = SHOTS[kind(a)][0], is = SHOTS[2][0]; rules.forEach(function (r) { if (r[0](iw, ih)) is = r[1]; }); assert.strictEqual(is, will, "a window of " + iw + " by " + ih); lies(iw, ih, Math.round(w), Math.round(h)); }
  assert(n > 8000, n + " upright windows");
  // one that is wider than tall, up to a phone on its side with its bars showing
  var own = new Function("w", "SHAPE", "window", "full", "bar", piece("hang-time.js", "var floor = Math.min(400", "if (sized ===") + "\nreturn h;");
  for (iw = 560; iw < 2600; iw += 7) for (ih = 300; ih < 1500; ih += 19) { if (ih >= iw || iw === 620) continue; w = Math.round(ih <= 500 ? iw : Math.min(iw - 2 * Math.max(20, Math.min(56, iw * 0.04)), 1248, Math.max(640, (ih - 225.6) / 0.42))); h = own(w, SHAPE, { innerWidth: iw, innerHeight: ih }, false, null); if (w / h < SHOTS[2][1]) lies(iw, ih, w, h); }
  assert(n > 18000 && seen > 5 * n, n + " windows, " + seen + " places");
});
test("behind the first picture the world stands at the moment the picture is of, and goes on from there; and the arrow starts at the ball in it", function () {
  var js = text("hang-time.js"), SHOTS = eval(/SHOTS = (\[\[.*?\]\]);/.exec(js)[1]), START = +/SWING = 0\.13, wt = ([\d.]+);/.exec(js)[1], H = require("./harness.js")({}), cc = H.cc, seen = [], lacks = 3, i;
  var v = { ok: true, live: false, canvas: {}, up: function () { return v.live; }, lacks: function () { return lacks; }, where: function () { return null; }, draw: function (s) { seen.push([v.hush, s.t]); } }; ["quality", "resize", "cut", "art"].forEach(function (k) { v[k] = none; }); H.sandbox.window.RCView = { make: function () { return v; } };
  for (i = 0; i < 90; i++) cc.step(1 / 60); assert.strictEqual(seen.length, 0); v.live = true; for (i = 0; i < 6; i++) cc.step(1 / 60); assert(seen.length > 3 && seen.every(function (q) { return q[0] && q[1] === START; }), "it is drawn behind the picture at " + seen.map(function (q) { return q[1]; }));
  lacks = 0; seen.length = 0; for (i = 0; i < 31; i++) cc.step(1 / 60); assert(!v.hush && Math.abs(seen[0][1] - START) < 1e-9 && Math.abs(seen[30][1] - START - 0.5) < 0.02, "half a second later it is at " + seen[30][1]);
  var at = new Function("VW", "VH", "view", "SHOTS", piece("hang-time.js", "function shot() {", "\n  function picture()") + piece("hang-time.js", "function ballAt() {", "\n  // One arrow") + "\nreturn ballAt();"), soon = { ok: true, where: function () { return null; } };
  [[390, 448], [360, 414], [430, 494], [520, 560], [600, 560], [707, 400], [942, 509], [1177, 494], [1248, 565], [1248, 674], [667, 305], [844, 320], [932, 320], [998, 298]].forEach(function (z) { var a = at(z[0], z[1], soon, SHOTS), b = TEE(z[0] / z[1], START)(0, 1.5, 0.78), off = Math.hypot(a.x - b[0] * z[0], a.y - b[1] * z[1]); assert(off < 2, "on a field of " + z.join(" by ") + " the arrow starts " + off.toFixed(1) + " px from the ball"); });
});
test("the field that is there when the page opens ends its stands where the still pictures of it do, and every later one where it is dealt", function () {
  for (var s = 1; s < 9; s++) { var f = new A.Flight(none, dice(s * 13)), later = {}; f.reset(); assert.strictEqual(f.road[0].b, 142.5); for (var i = 0; i < 6; i++) { f.reset(); later[f.road[0].b.toFixed(2)] = 1; assert(f.road[0].b >= 130 && f.road[0].b <= 155); } assert(Object.keys(later).length >= 5, "the later ones: " + Object.keys(later)); }
});
test("behind the first picture things simply stand there; afterwards they come in softly", function () {
  [true, false].forEach(function (hush) { var P = page({ cores: 8 }), S = P.S, i, m = null; P.ready(); S.ask(["m1"]); S.hush = hush; for (i = 0; i < 5; i++) { P.t += 16; S.work(3); S.clear(); S.add("m1", -60, 100, {}); P.end(); } P.crew[0].onmessage({ data: P.model("m1") });
    for (i = 0; i < 400 && !m; i++) { P.t += 16; S.work(3); S.clear(); m = S.add("m1", -60, 100, {}); if (!m) P.end(); } assert(m, "it never came"); assert(hush ? shows(m) > 0.99 : shows(m) < 0.05, (hush ? "behind the picture " : "in sight ") + shows(m).toFixed(2) + " of it is there"); });
});
test("the first picture waits only for what can be seen past the end of the stand", function () {
  [false, true].forEach(function (tall) { ["hawkins-e"].forEach(function (k) { var cam = look(tall), f = new A.Flight(none, dice(4)), hold = 0, seen = [], hid = 0, last, S; f.lay(); assert.strictEqual(f.road[0].k, "bowl"); var end = f.road[0].b;
    function go(hush) { hold = 0; seen = []; hid = 0; S = { ready: 1, hush: hush, sizes: SIZES, shot: 7, items: {}, line: undefined, ask: none, has: function () { return false; }, add: function (n, x, z, q) { last = { n: n, x: x, z: z }; hid++; return null; }, earth: none, lamp: none, spark: none, beams: none, shine: none, world: function (p, x, z) { return [x, 0, z]; }, get lack() { return hold; }, set lack(v) { if (v > hold) seen.push(last); hold = v; } };
      R.draw({ see: cam.see(0), soft: 0, cx: cam.cx, tall: cam.tall, side: cam.side, tick: 1, street: S, f: { road: f.road, vz: 0, speed: 0 }, s: { rain: 0, snow: 0, black: 0, sun: 1, dusk: 1, cheer: 0 }, t: 5, oz: 0, M: {}, put: none, fx: none, box: none, rod: none, post: none, disc: none, level: 0 }); }
    go(false); assert.strictEqual(hold, 0, "counted though nobody asked"); go(true); assert(hid > 40, "only " + hid + " things"); if (!tall) assert(hold > 3, "nothing counted");
    seen.forEach(function (o) { var z = SIZES[o.n], r = Math.hypot(z[0], z[2]) * R.scale / 3, x = o.x + r; if (x > -36) return; var edge = (o.z + r) * (cam.cx + 36) / (cam.cx - x); assert(edge > end - 20, o.n + " at " + Math.round(o.x) + ", " + Math.round(o.z) + " stands behind the crowd, which ends at yard " + end); }); }); });
});
line.then(function () { console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0); });
