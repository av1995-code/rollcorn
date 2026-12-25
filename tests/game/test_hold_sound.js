// The sound of holding and letting go, checked on the real shell and the real rules with a sound card that keeps every voice and what every level did over time. node test_hold_sound.js
var assert = require("assert"), harness = require("./harness.js"), DT = 1 / 120, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-held": "40", "rollcorn-hang-struck": "40", "rollcorn-hang-saved": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-goal": "x", "rollcorn-hang-used": "9" };
function seeded(sd) { return function () { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; }
function game(more) {
  var H = harness(Object.assign({}, BASE, more || {})), W = 0, G = { H: H, cc: H.cc, voices: [], now: function () { return W; } };
  // a level that remembers: set, slide to by a time, or make for something from a time on
  function param(v) {
    var p = { ev: [], first: v }; function add(k, x, t, c) { var i = p.ev.length; while (i && p.ev[i - 1].t > t) i--; p.ev.splice(i, 0, { k: k, v: x, t: t, c: c }); }
    Object.defineProperty(p, "value", { get: function () { return p.at(W); }, set: function (x) { add("set", x, W); } }); p.setValueAtTime = function (x, t) { add("set", x, t); }; p.exponentialRampToValueAtTime = function (x, t) { add("ramp", x, t); }; p.setTargetAtTime = function (x, t, c) { add("to", x, t, c); }; p.cancelScheduledValues = function (t) { p.ev = p.ev.filter(function (e) { return e.t < t; }); };
    p.at = function (t) { var v = p.first, t0 = 0, to = null, i, e; function val(s) { return to ? to.v + (v - to.v) * Math.exp(-(s - t0) / to.c) : v; } for (i = 0; i < p.ev.length; i++) { e = p.ev[i]; if (e.t > t) return e.k === "ramp" ? val(t0) * Math.pow(e.v / val(t0), (t - t0) / (e.t - t0)) : val(t); if (e.k === "to") { v = val(e.t); to = e; } else { v = e.v; to = null; } t0 = e.t; } return val(t); };
    p.peak = function () { return p.ev.length ? p.ev.reduce(function (m, e) { return Math.max(m, e.v); }, 0) : p.first; }; return p;
  }
  H.sandbox.window.AudioContext = function () {
    var ac = this; ac.state = "running"; ac.sampleRate = 8000; ac.destination = { end: true }; ac.resume = function () {}; Object.defineProperty(ac, "currentTime", { get: function () { return W; } });
    function node(kind) { return { kind: kind, type: "", frequency: param(440), gain: param(1), Q: param(1), playbackRate: { value: 1 }, connect: function (to) { this.to = to; if (to.kind === "comp") G.out = this; }, start: function (t) { var n = this, q = n.to, v = { n: n, kind: kind, at: W, t: Math.max(W, t || 0), gains: [], filter: null }; for (; q && q !== G.out && q.kind !== "comp"; q = q.to) if (q.kind === "gain") v.gains.push(q.gain); else if (q.kind === "filter") v.filter = q; v.type = v.filter ? v.filter.type : n.type; v.f = (v.filter || n).frequency; v.vol = v.gains[0].peak(); G.voices.push(v); }, stop: function (t) { this.end = Math.max(W, t || 0); } }; }
    ["Oscillator:osc", "Gain:gain", "BiquadFilter:filter", "BufferSource:src", "DynamicsCompressor:comp", "WaveShaper:shaper"].forEach(function (q) { q = q.split(":"); ac["create" + q[0]] = function () { var n = node(q[1]); if (q[1] === "comp") ["threshold", "knee", "ratio", "attack", "release"].forEach(function (k) { n[k] = param(0); }); return n; }; });
    ac.createBuffer = function (c, len) { var d = new Float32Array(len); return { len: len, getChannelData: function () { return d; } }; };
  };
  // how loud one voice is at a time: its own level, and that of everything it goes through. A burst (no end of its own) dies away as it was made to.
  G.level = function (v, t) { var n = v.n, k = 1, x; if (t < v.t || n.end !== undefined && t > n.end) return 0; if (n.kind === "src" && !n.loop) { x = (t - v.t) * n.playbackRate.value * 8000 / n.buffer.len; if (x >= 1) return 0; k = Math.pow(1 - x, 3); } return v.gains.reduce(function (m, g) { return m * g.at(t); }, k); };
  G.step = function (n) { for (var i = 0; i < (n || 1); i++) { H.cc.step(DT, true); W += DT; } }; G.press = function () { H.fire("window", "pointerup"); H.cc.tap(); };
  G.go = function (until, most) { for (var i = 0; i < (most || 6000) && !until(); i++) G.step(); assert(until(), "it never came to that"); };
  G.kick = function (seed, at) { for (var i = 0; i < 4000 && !G.cc.teeing(); i++) { if (i % 40 === 39) G.press(); G.step(); } G.f = G.cc.fly(); if (seed) { G.f.rnd = seeded(seed); G.f.reset(); } G.go(function () { return Math.abs(G.cc.gauge() - (at || 0.7)) < 0.02; }); G.press(); G.go(function () { return !(G.cc.state().swing > 0); }); G.S = G.cc.state(); return G; };
  // over open grass with nothing on it, high enough up, and the roar of the kick gone
  G.up = function () { G.kick(); var f = G.f; f.lay = function () {}; f.obs.length = f.corn.length = f.pairs.length = 0; f.next = f.line = 1e9; f.stand = 0; for (var i = 0; i < 400; i++) { G.air(12); G.step(); } G.air(12); return G; };
  G.air = function (y, vy) { var f = G.f; f.y = y; f.vy = vy || 0; f.vz = 34; f.z = 60; f.rolling = false; f.grip = f.last = f.touch = f.shells = f.diving = f.fresh = f.hold = f.let = null; f.tapAt = -9; G.S.freeze = 0; };
  G.put = function (kind) { var o = { kind: kind, z: G.f.path(false).z + (kind === "drums" ? 4 : 0), x: 0, y: 0, jy: 0, t: 0, done: false, look: 0.4, ph: 1, foes: [] }; G.f.obs.push(o); return o; };
  G.down = function () { H.cc.down(); }; G.let = function () { H.cc.up(); }; G.from = function (n) { return G.voices.slice(n); };
  G.air1 = function (n) { return G.from(n).filter(function (v) { return v.n.loop && v.type === "bandpass" && v.gains.length === 1 && v.gains[0].ev.some(function (e) { return e.k === "to"; }); }); };      // the air of a dive: the one kind of voice that goes on for as long as something does
  // one landing, struck so: 2 dead on, 1 clean, 0 not at all. What it set off
  G.land = function (g, kind) { G.air(7); if (kind) { G.air(7); G.put(kind); } var n, l = G.S.landings; if (g) { G.down(); G.step(); G.go(function () { return G.f.due() <= (g > 1 ? 0.012 : 0.06 * G.f.quick()); }); G.let(); } n = G.voices.length; G.go(function () { return G.S.landings > l; }); var out = G.from(n); G.f.obs.length = 0; return out; };
  return G;
}
function notes(l) { return l.filter(function (v) { return v.kind === "osc" && v.type === "triangle" && v.f.ev.length === 1 && v.f.at(v.t) >= 390; }); }
function pitch(v) { return v.f.at(v.t); }

test("the air of a dive is there the moment the button goes down, climbs to the hit, and is gone when the ball gets there", function () {
  var G = game().up(), n = G.voices.length, l = G.S.landings, a, was = 0, lev = 0, t0, i, k = 0; G.down(); G.step(2); a = G.air1(n); assert.strictEqual(a.length, 1, a.length + " voices of air"); a = a[0]; assert(a.t - G.now() <= 0.001 && G.now() - a.t < 0.03, "it came late"); G.step(2); assert(G.level(a, G.now()) > 0.1, "it creeps in");
  G.go(function () { var f = a.f.at(G.now()), v = G.level(a, G.now()); if (G.S.landings === l) { assert(f >= was - 1, "it sank from " + was.toFixed(0) + " to " + f.toFixed(0)); was = f; lev = v; k++; } return G.S.landings > l; }); assert(k > 15 && was > 460 * 4, "it only came to " + was.toFixed(0) + " Hz"); t0 = G.now(); G.step(8); assert(G.level(a, G.now()) < 0.01 * lev, "0.06 s after the hit it still blows"); assert(a.n.end < G.now() + 0.1, "it was never stopped");
  G.step(60); assert.strictEqual(G.air1(n).length, 1, "it started again by itself");
});
test("let go in the air, it is gone in 0.06 s without a click, and nothing else is heard", function () {
  var G = game().up(), n = G.voices.length, a, m, v, t; G.down(); G.step(14); a = G.air1(n)[0]; v = G.level(a, G.now()); assert(v > 0.1); m = G.voices.length; G.let(); t = G.now(); G.step(7); assert(G.level(a, t + 0.058) < 0.01 * v, "still " + (G.level(a, t + 0.058) / v).toFixed(3) + " of it"); assert(!a.gains[0].ev.some(function (e) { return e.k === "set" && e.t > a.t; }), "a level that jumps is a click"); assert(a.n.end > t + 0.05, "cut off, not let down");
  assert(!G.from(m).some(function (q) { return q.vol > 0.13; }), "letting go of nothing made a noise");
});
test("every dive has its own air, whatever it lasts, and never two at once", function () {
  var G = game().up(), n = G.voices.length, i, l; for (i = 0; i < 6; i++) { G.air(12); G.f.t += 1; G.down(); G.step(4 + 5 * i); G.let(); G.step(12); } l = G.air1(n); assert.strictEqual(l.length, 6, l.length + " for six dives"); for (i = 1; i < 6; i++) assert(l[i - 1].n.end < l[i].t, "one on top of the other");
});
test("the air of a dive stops with the game, with the tab and with the sound, and no press is needed to be rid of it", function () {
  [["paused", function (G) { G.H.fire("document", "keydown", { key: "p", target: {}, preventDefault: function () {} }); }], ["out of sight", function (G) { G.H.document.hidden = true; G.H.fire("document", "visibilitychange"); }]].forEach(function (q) { var G = game().up(), n = G.voices.length, a; G.down(); G.step(10); a = G.air1(n)[0]; q[1](G); var t = G.now(); assert(G.level(a, t + 0.06) < 0.002 && a.n.end < t + 0.1, q[0] + ", and it blows on"); assert(G.out.gain.at(t + 0.1) < 0.001, "the way out is open"); });
  var G = game().up(), n; G.H.fire("cc-sound", "click"); n = G.voices.length; G.down(); G.step(20); G.let(); G.step(20); assert.strictEqual(G.voices.length, n, "with the sound off something was started");
});
test("every clean strike in a row is a step higher, on notes that go together, up to the one it catches fire on", function () {
  var G = game().up(), p = [], i, l; G.f.run = 0; for (i = 0; i < 6; i++) { l = notes(G.land(1)); p.push(Math.max.apply(null, l.map(pitch))); G.step(i % 2 ? 40 : 70); } assert(G.f.hot, "six in a row and not alight"); assert.strictEqual(p.map(Math.round).join(), "392,440,494,587,659,784");
  G.land(0); assert.strictEqual(G.f.run, 0); G.step(40); assert.strictEqual(Math.round(Math.max.apply(null, notes(G.land(1)).map(pitch))), 392, "after a miss it does not begin again");
});
test("dead on is better to hear than clean, and a landing nobody struck has no note and no sting", function () {
  function hear(g) { var G = game().up(), l, t, o = {}; G.f.run = 2; G.step(60); l = G.land(g); assert.strictEqual(G.S.gold, g, "it was not struck that way"); t = G.now(); o.notes = l.filter(function (v) { return v.kind === "osc" && v.f.at(v.t) >= 390 && v.vol >= 0.05; }).length; o.now = l.reduce(function (s, v) { return s + (v.type === "highpass" || v.type === "bandpass" || v.kind === "osc" && v.f.at(v.t) > 350 ? v.vol : 0); }, 0); o.rings = l.reduce(function (s, v) { return s + (v.kind === "osc" ? G.level(v, t + 0.35) : 0); }, 0); return o; }
  var a = hear(0), b = hear(1), c = hear(2); assert(b.notes >= 2 && c.notes >= 4 && !notes(game().up().land(0)).length, [a.notes, b.notes, c.notes].join()); assert(b.now > a.now * 2 && c.now > b.now * 1.4, [a.now, b.now, c.now].join()); assert(c.rings > b.rings * 5 && a.rings < 0.001, [a.rings, b.rings, c.rings].join());
});
test("each thing has a voice of its own", function () {
  function hear(kind) { var G = game().up(), n = G.voices.length, l; l = G.land(0, kind); G.step(50); return kind ? G.from(n) : l; } function has(l, kind, lo, hi, least) { return l.filter(function (v) { return v.kind === kind && v.f.peak() >= lo && v.f.peak() <= hi && v.vol >= least; }).length; }
  var q = { tramp: hear("tramp"), punter: hear("punter"), cart: hear("cart"), drums: hear("drums"), machine: hear("machine"), grass: hear("") };
  assert(has(q.tramp, "src", 2300, 3500, 0.045) >= 3, "no springs under the canvas"); assert(has(q.cart, "osc", 1100, 2900, 0.03) >= 3, "the cart does not ring"); assert(q.cart.some(function (v) { return v.kind === "src" && v.type === "lowpass" && !v.n.loop && v.n.playbackRate.value < 0.2 && v.vol > 0.8; }), "the cart does not go up"); var hits = q.drums.filter(function (v) { return v.kind === "osc" && v.vol === 0.26; }); assert(hits.length >= 3 && hits.every(function (v, i) { return !i || v.f.peak() > hits[i - 1].f.peak(); }), "the drums do not climb");
  assert(has(q.punter, "src", 1100, 1200, 0.2) && !has(q.grass, "src", 1100, 1200, 0.2), "no boot"); assert(has(q.machine, "src", 1850, 1950, 0.1), "no wheels"); ["tramp", "punter", "cart", "drums", "machine"].forEach(function (k) { assert(q[k].length, k + " is silent"); });
});
// Somebody good at it, who drives it down soon after every landing and lets go as it hits, over a real field.
function good(seed, secs) { var G = game().kick(seed, 0.86), f = G.f, held = false, i, h = []; G.off = G.now(); f.every = 140; for (i = 0; i < secs * 120 && G.S.phase === "play"; i++) { if (f.last) { if (f.last.tap === undefined && f.last.T - f.last.t < 0.02) G.press(); } else if (!held && f.canDive() && f.vy < 6) { G.down(); held = true; } else if (held && (f.due() < 0.02 || f.grip)) { G.let(); held = false; } var l = G.S.landings; G.step(); if (G.S.landings > l) h.push(G.now()); } G.hits = h; G.end = G.now(); return G; }
test("at a landing a second and more it does not pile up: what is asked of the sound card has a ceiling, and every landing stands out of what was there before it", function () {
  var over = [], many = [], rate = [], tail = []; [3, 5, 8, 13].forEach(function (seed) {
    var G = good(seed, 10), t, top = 0, most = 0, sum = function (t, not) { return G.voices.reduce(function (s, v) { return s + (v.t > t || not && not(v) ? 0 : G.level(v, t) * (v.kind === "src" ? 0.5 : 1)); }, 0); }; assert(G.hits.length >= 8, "only " + G.hits.length + " landings"); rate.push(G.hits.length / 10);
    for (t = G.off + 1; t < G.end; t += 0.02) { var s = sum(t); top = Math.max(top, s); most = Math.max(most, G.voices.filter(function (v) { return v.t <= t && G.level(v, t) > 0.01; }).length); } over.push(top); many.push(most);
    G.hits.forEach(function (t) { var a = 0, b = 0, i; for (i = 0; i < 8; i++) { a = Math.max(a, sum(t + 0.008 * i - 0.01)); b += sum(t - 0.05 - 0.01 * i) / 8; } tail.push(a / b); });
  });
  tail.sort(function (a, b) { return a - b; }); if (process.env.SAY) console.log("        landings a second " + rate + "; most asked for " + over.map(function (x) { return x.toFixed(2); }) + "; voices at once " + many + "; a landing over what was before it " + tail[Math.floor(tail.length / 2)].toFixed(2) + ", a quarter under " + tail[Math.floor(tail.length / 4)].toFixed(2));
  assert(Math.max.apply(null, over) < 3.2, "asked for: " + over); assert(Math.max.apply(null, many) <= 30, "voices at once: " + many); assert(tail[Math.floor(tail.length / 2)] > 2.5, "a landing stands " + tail[Math.floor(tail.length / 2)].toFixed(2) + " times over what was there before it");
});
test("a small blast is short, a big one is dark once it has gone off, and one is not laid on another", function () {
  function blast(what, d) { var G = game().up(), n = G.voices.length; G.cc.event(what, d); return { G: G, l: G.from(n).filter(function (v) { return v.kind === "src" && v.type === "lowpass" && !v.n.loop && v.f.ev.length > 1; }) }; }
  function secs(v) { return v.n.buffer.len / 8000 / v.n.playbackRate.value; } var s = blast("strike", { g: 2, what: "grass" }), b = blast("boost", { o: { kind: "cart", z: 60 }, chain: 1 }), t = b.G.now(); assert(s.l.length === 1 && secs(s.l[0]) < 0.45, "a strike rumbles on"); assert(b.l.length === 1 && secs(b.l[0]) > 1, "the cart does not go up"); assert(b.l[0].f.at(t) > 1200 && b.l[0].f.at(t + 0.3) < 260, "it is as bright after 0.3 s as when it went off");
  var G = b.G, n = G.voices.length; G.step(12); G.cc.event("shell", { n: 1 }); assert(!G.from(n).some(function (v) { return v.kind === "src" && v.type === "lowpass" && v.f.ev.length > 1; }), "a shell 0.1 s after the cart went up is one more thunder on top of it");
});
test("the stands make way for a blow, and come back after it", function () {
  var G = game().up(), g; g = G.voices.filter(function (v) { return v.n.loop && v.gains.length === 2; })[0].gains[1]; assert(g.at(G.now()) > 0.97, "they are held down already"); G.cc.event("strike", { g: 2, what: "grass" }); var t = G.now(); assert(g.at(t + 0.03) < 0.35, "nobody made way: " + g.at(t + 0.03)); assert(g.at(t + 0.6) > 0.9, "they never came back"); G.step(6); G.cc.event("corn", { o: {} }); assert(g.at(G.now()) < 0.4, "a grain of corn let them all back in");
});
test("the crowd goes with the run of play: it swells with every strike in a row, settles after a miss, roars at a line and at a last kick, and groans at the end", function () {
  var G = game().up(), at = {}, n; function hold(run, secs) { for (var i = 0; i < secs * 120; i++) { G.air(12); G.f.run = run; G.f.hot = run > 5; G.step(); } return G.cc.bed().crowd.v; } [0, 3, 6].forEach(function (k) { at[k] = hold(k, 2); }); assert(at[3] > at[0] * 1.6 && at[6] > at[3] * 1.3, JSON.stringify(at)); assert(hold(0, 4) < at[0] * 1.3, "it goes on over nothing");
  function roars(n) { return G.from(n).filter(function (v) { return v.type === "bandpass" && v.f.at(v.t) === 850 && v.vol >= 0.3; }).length; } [["line", { n: 1 }], ["line", { n: 3 }], ["saved", { dead: 0 }]].forEach(function (q) { hold(0, 3); n = G.voices.length; G.cc.event(q[0], q[1]); assert.strictEqual(roars(n), 1, "nobody at " + q[0]); }); hold(0, 3); n = G.voices.length; G.cc.event("boost", { o: { kind: "blimp", z: 60 }, chain: 1 }); assert.strictEqual(roars(n), 0, "they roar at everything");
  G.f.boots = 0; G.f.y = 0.5; G.f.vy = 0; G.f.rolling = true; G.f.vz = 3; n = G.voices.length; G.go(function () { return G.S.phase === "dead"; }); assert(G.from(n).some(function (v) { return v.type === "bandpass" && v.f.at(v.t) > v.f.at(v.t + 1) * 1.6 && v.n.end - v.t > 1 && v.vol >= 0.4; }), "nobody groans");
});
test("the drumline takes its beat from the landings, and plays in the key of the strikes", function () {
  var G = game().up(), n, l, t; G.f.run = 2; G.land(2); t = G.now(); l = G.S.beatT; n = G.voices.length; assert(l > 0.28 && G.S.beatN % 8 === 1, "the bar does not begin with the landing: " + l + ", beat " + G.S.beatN); G.go(function () { return G.from(n).some(function (v) { return v.type === "highpass" && v.f.peak() === 5200; }); }, 200); assert(G.now() - t > l - 0.02 && G.now() - t < l + 0.08, "the next beat " + (G.now() - t).toFixed(2) + " s after the landing, not " + l.toFixed(2));
  var src = require("fs").readFileSync(require("path").join(__dirname, "../../public/hang-time.js"), "utf8"), brass = JSON.parse(/BRASS = (\[[^\]]+\])/.exec(src)[1]); brass.forEach(function (f) { var s = ((Math.round(12 * Math.log(f / 98) / Math.LN2) % 12) + 12) % 12; assert([0, 2, 4, 7, 9].indexOf(s) >= 0, f + " Hz is not in it"); });
});
test("the kick sounds as it always did: its crack, and all of its blast", function () { var G = game().kick(0, 0.86), l = G.voices; assert(l.some(function (v) { return v.type === "triangle" && Math.abs(v.f.at(v.t) - 330) < 1 && v.vol === 0.6; }), "no crack"); assert(l.some(function (v) { return v.kind === "src" && v.type === "lowpass" && v.f.at(v.t + 0.5) === 900 && Math.abs(v.n.playbackRate.value - 0.16) < 1e-6; }), "no blast"); });
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
