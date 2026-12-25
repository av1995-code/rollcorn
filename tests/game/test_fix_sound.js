// The sounds, checked on the real shell and the real rules with a sound card that writes down every voice, every level and every time. node test_fix_sound.js
var assert = require("assert"), harness = require("./harness.js"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-struck": "40", "rollcorn-hang-saved": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-goal": "x", "rollcorn-hang-used": "9", "rollcorn-hang-spins": "20" };
function game(more, asleep) {
  var H = harness(Object.assign({}, BASE, more || {})), W = 0, G = { H: H, cc: H.cc, voices: [], bufs: [], cards: 0, out: null };
  function param(v) { var p = { value: v, peak: null, setValueAtTime: function (x) { p.peak = Math.max(p.peak || 0, x); }, exponentialRampToValueAtTime: function (x) { p.peak = Math.max(p.peak || 0, x); }, setTargetAtTime: function (x) { p.value = x; } }; return p; }
  H.sandbox.window.AudioContext = function () {
    var ac = this; G.card = ac; G.cards += 1; ac.state = asleep ? "suspended" : "running"; ac.sampleRate = 8000; ac.destination = { end: true }; ac.resume = function () { ac.state = "running"; }; Object.defineProperty(ac, "currentTime", { get: function () { return W; } });
    function node(kind) { return { kind: kind, type: "", frequency: param(440), gain: param(1), Q: param(1), playbackRate: param(1), connect: function (to) { this.to = to; if (to.kind === "comp" || to.end && !G.out) G.out = this; }, start: function (t) { var f = this.to, g = f.kind === "gain" ? f : f.to; var v = { n: this, kind: kind, type: f.type || this.type, f: this.kind === "osc" ? this.frequency.peak : f.frequency.peak === null ? f.frequency.value : f.frequency.peak, vol: g.gain.peak === null ? g.gain.value : g.gain.peak, t: t === undefined ? W : t, at: W }; G.voices.push(v); }, stop: function () { this.ends = true; } }; }
    ["Oscillator:osc", "Gain:gain", "BiquadFilter:filter", "BufferSource:src", "DynamicsCompressor:comp", "WaveShaper:shaper"].forEach(function (q) { q = q.split(":"); ac["create" + q[0]] = function () { var n = node(q[1]); if (q[1] === "comp") ["threshold", "knee", "ratio", "attack", "release"].forEach(function (k) { n[k] = param(0); }); return n; }; });
    ac.createBuffer = function (c, len) { var d = new Float32Array(len); G.bufs.push(d); return { getChannelData: function () { return d; } }; };
  };
  G.step = function (n) { for (var i = 0; i < (n || 1); i++) { H.cc.step(DT, true); W += DT; } }; G.press = function () { H.fire("window", "pointerup"); H.cc.tap(); };
  G.go = function (until, most) { for (var i = 0; i < (most || 6000) && !until(); i++) G.step(); assert(until(), "it never came to that"); };
  G.up = function () { for (var i = 0; i < 4000 && !G.cc.teeing(); i++) { if (i % 40 === 39) G.press(); G.step(); } G.go(function () { return Math.abs(G.cc.gauge() - 0.86) < 0.02; }); G.press(); G.go(function () { return !(G.cc.state().swing > 0); }); G.step(60); return G; };
  G.from = function (n) { return G.voices.slice(n); }; G.loops = function () { return G.voices.filter(function (v) { return v.n.loop && !v.n.ends; }).length; }; return G;
}
function same(l, vol, f) { return l.filter(function (v) { return v.f === f && v.vol >= vol; }); }

test("the crowd and the wind go round without a gap", function () {
  var G = game().up(), d = G.bufs.filter(function (b) { return b.length === 16000; })[0], i, k, at = [], mid = 0; assert(d, "no loop"); assert.strictEqual(G.loops(), 2, "not one crowd and one wind");
  function power(a, n) { for (var s = 0, j = 0; j < n; j++) { var v = d[(a + j + d.length) % d.length]; s += v * v; } return s / n; } mid = power(0, d.length); for (i = -4; i < 8; i++) at.push(power(i * 500, 500)); assert(Math.min.apply(null, at) > mid * 0.45, "it sinks to " + (10 * Math.log10(Math.min.apply(null, at) / mid)).toFixed(1) + " dB where the loop comes round");
  for (k = 0, i = 1; i < d.length; i++) k = Math.max(k, Math.abs(d[i] - d[i - 1])); assert(Math.abs(d[0] - d[d.length - 1]) <= k, "it clicks at the join");
});
test("sound off, paused or out of sight, nothing goes on sounding, and it all comes back", function () {
  var G = game().up(), H = G.H; assert(G.out && G.out.gain.value === 0.8, "the way out is not open"); H.fire("cc-sound", "click"); assert.strictEqual(G.out.gain.value, 0, "a roar goes on with the sound off"); var n = G.voices.length; G.step(60); assert.strictEqual(G.voices.length, n, "something started with the sound off"); H.fire("cc-sound", "click"); G.step(); assert.strictEqual(G.out.gain.value, 0.8, "the sound did not come back");
  H.fire("document", "keydown", { key: "p", target: {}, preventDefault: function () {} }); assert.strictEqual(G.out.gain.value, 0, "a roar goes on while paused"); G.press(); G.step(60); assert.strictEqual(G.out.gain.value, 0.8, "silent after a pause"); assert(G.cc.bed().crowd.g.value > 0.01, "the crowd did not come back"); assert.strictEqual(G.loops(), 2, "a second crowd was started");
  H.document.hidden = true; H.fire("document", "visibilitychange"); assert.strictEqual(G.out.gain.value, 0, "it goes on in a tab that is out of sight"); H.document.hidden = false; H.fire("document", "visibilitychange"); G.press(); G.step(); assert.strictEqual(G.out.gain.value, 0.8, "silent after coming back to the tab");
});
test("nothing sounds before the first touch", function () { var G = game(null, true); G.step(1200); G.H.fire("window", "pointermove"); G.step(120); assert.strictEqual(G.cards, 0); assert.strictEqual(G.voices.length, 0); });
test("no sound is started twice on one instant: one band for a long punt, one blast for a strike that sets it alight", function () {
  var G = game().up(), n = G.voices.length, l; G.cc.fly().z = 1900; G.step(); G.cc.finishNow(); G.go(function () { return G.cc.state().phase === "over"; }); l = G.from(n); [196, 294, 392, 494].forEach(function (f) { var by = {}; l.forEach(function (v) { if (v.kind === "osc" && v.f === f && v.vol === 0.09) by[v.at.toFixed(3)] = (by[v.at.toFixed(3)] || 0) + 1; }); for (var k in by) assert(by[k] === 1, "the band plays " + by[k] + " times at once"); });
  G = game().up(); n = G.voices.length; G.cc.event("fire", {}); G.cc.event("strike", { g: 2, what: "grass" }); l = G.from(n).filter(function (v) { return v.kind === "src" && v.type === "lowpass" && v.f > 500 && !v.n.loop; }); assert(l.length, "no blast"); assert(l.reduce(function (s, v) { return s + v.vol; }, 0) <= 0.9 * 0.5 + 1e-6, "two blasts on top of each other");
});
test("the stands are heard at the jackpot, and not at five corn", function () {
  function roars(syms) { var G = game().up(), n; G.cc.finishNow(); G.go(function () { return G.cc.state().phase === "over"; }); G.step(360); G.cc.force(syms); G.cc.pull(); G.go(function () { return G.cc.slot().state === "spinning"; }); n = G.voices.length; G.go(function () { return G.cc.slot().state !== "spinning"; }); return same(G.from(n), 0.3, 850).length; }
  assert.strictEqual(roars("CCC"), 1, "nobody saw the jackpot"); assert.strictEqual(roars("KKC"), 0);
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
