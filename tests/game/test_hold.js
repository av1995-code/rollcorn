// The heart of the game: one button, held to dive and let go as the ball hits. The rules by themselves, then the whole shell, then the words that explain them. node test_hold.js
// Every number comes from flight.js, so the tuning can move without the tests; what must stay true is here.
var assert = require("assert"), fs = require("fs"), path = require("path"), harness = require("./harness.js"), F = require("../../public/flight.js"), T = F.THINGS, ST = F.ST, DT = 1 / 120, FINE = 1 / 480, ok = 0, bad = 0;
function test(name, fn) { try { fn(); ok++; console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n        " + String(e.message).split("\n")[0]); } }
function dice(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }      // the same luck every time the tests are run
// a ball in the air over an empty field, y yards up, going on at 30 and neither up nor down; ev: everything the flight says
function air(y, rookie) { var ev = [], f = new F.Flight(function (k, d) { ev.push([k, d]); }, dice(7)); f.obs.length = f.corn.length = 0; f.next = f.squad = f.line = 1e9; f.stand = 0; f.lay = function () {}; f.launch(45, 0.9, rookie || 0); f.t = 1; f.y = y || 20; f.vy = 0; f.vz = 30; f.ev = ev; return f; }
function put(f, kind, z) { var o = { kind: kind, z: z, x: 0, y: 0, jy: 0, t: 0, done: false, look: 0.4, ph: 0 }; f.obs.push(o); return o; }
function hits(f) { return f.ev.filter(function (e) { return e[0] === "strike"; }).map(function (e) { return e[1]; }); }
function best(f) { return hits(f).reduce(function (g, d) { return Math.max(g, d.g); }, 0); }      // how well it was struck, in time or a little late
function run(f, s, dt) { for (var t = 0; t < s - 1e-9; t += dt || DT) f.step(dt || DT); }
// somebody at the button: he holds when the mark lies on something good, and lets go as it hits, off by as much as `off` seconds either way. What he does now: "down", "up" or ""
function Somebody(off, rnd) { this.off = off; this.rnd = rnd; this.held = false; this.n = 0; this.slip = 0; this.k = 0; this.L = null; }
Somebody.prototype.does = function (f) {
  var L = f.last, a; if (!f.flying) return "";
  if (L) { if (L !== this.L) { this.L = L; this.held = false; this.slip = L.T + (this.rnd() * 2 - 1) * this.off; } return L.tap === undefined && L.t >= this.slip ? "tap" : ""; }
  if (this.held) { if (f.landings > this.n ? !f.fresh || f.t - f.fresh.t >= -this.slip : f.diving ? f.path(false).t <= this.slip : !f.canDive()) { this.held = false; return "up"; } return ""; }
  if (!f.canDive() || (this.k += 1) % 4) return ""; a = f.aim(); if (!a.o || !(T[a.o.kind].boost || T[a.o.kind].men === 1)) return ""; this.held = true; this.n = f.landings; this.slip = (this.rnd() * 2 - 1) * this.off; return "down";
};

// ---------- the rules
test("held it dives, let go it flies on: at any height, however short the hold, as often as he likes", function () {
  var f = air(40), free = air(40), v, i; f.press(); run(f, 0.25); run(free, 0.25); assert(f.diving && f.diving.by, "held, it does not dive"); assert(f.vy < free.vy - 0.25 * F.DV.pull * 0.8 && f.y < free.y - 2, "it falls no faster than by itself");
  assert.strictEqual(f.letGo(), "free"); assert(!f.diving && !f.hold, "let go, it goes on diving"); v = f.vy; run(f, 0.1); assert(Math.abs(f.vy - v + F.G * 0.1) < 0.4 && Math.abs(f.vz - 30) < 1.5 && !f.landings, "let go, it does not simply fly on: " + [f.vy - v, f.vz]);
  for (i = 0; i < 8; i++) { f.y = 30; f.vy = i % 2 ? 12 : -4; run(f, ST.drum); f.press(); f.step(DT); assert(f.diving, "dive " + (i + 2)); f.letGo(); f.step(DT); assert(!f.diving && f.flying, "after dive " + (i + 2)); }
});
test("let go after a second quick tap it flies on as well", function () { var f = air(40); f.press(); run(f, 0.05); f.letGo(); run(f, 0.10); f.press(); run(f, 0.05); assert(f.diving, "the second tap did nothing"); f.letGo(); f.step(DT); assert(!f.diving, "nobody holds the button and it dives on"); });
test("letting go as it hits is dead on inside one window, clean inside a wider one and nothing outside; just after the hit counts too", function () {
  function on(kind, s) { var f = air(18), o = kind && put(f, kind, f.aim().z), t0, e; f.press(); f.step(FINE); if (s < 0) { while (!f.landings && f.path(false).t > -s) f.step(FINE); t0 = f.t; f.letGo(); while (!f.landings) f.step(FINE); e = f.t - t0; } else { while (!f.landings) f.step(FINE); while (f.t - f.fresh.t < s) f.step(FINE); e = f.t - f.fresh.t; f.letGo(); } run(f, 0.02, FINE); assert(!o || o.done, "it missed the " + kind); return { e: e, g: best(f), q: f.quick() }; }
  ["", "tramp", "punter"].forEach(function (kind) {
    var seen = [0, 0, 0], s, r, want; for (s = -0.30; s <= 0.30; s += 0.01) { r = on(kind, s); want = s < 0 ? (r.e <= ST.dead * r.q ? 2 : r.e <= ST.clean * r.q ? 1 : 0) : r.e <= ST.dead * r.q ? 2 : r.e <= ST.late * r.q ? 1 : 0; if ([ST.dead, s < 0 ? ST.clean : ST.late].some(function (w) { return Math.abs(r.e - w * r.q) < 0.004; })) continue; assert.strictEqual(r.g, want, (kind || "grass") + ", let go " + r.e.toFixed(3) + " s " + (s < 0 ? "before" : "after")); seen[want] += 1; }
    assert(seen[2] > 5 && seen[1] > 6 && seen[0] > 20, "not all three were tried: " + seen);
  });
});
test("the better the timing the farther it goes, on gold and on grass, and nothing is as good as dead on", function () {
  ["", "tramp", "punter", "cart"].forEach(function (kind) {
    var d = [-1, (ST.dead + ST.clean) / 2, ST.dead / 2].map(function (s) { var f = air(18); if (kind) put(f, kind, f.aim().z); f.press(); while (!f.landings) { if (f.diving && s > 0 && f.path(false).t <= s) f.letGo(); f.step(FINE); } f.letGo(9, 0); var z = f.z; run(f, 0.05); while (!f.rolling && f.landings < 2 && f.flying) f.step(DT); return f.z - z; });
    assert(d[0] < d[1] && d[1] < d[2], (kind || "grass") + ": held on, clean and dead on go " + d.map(Math.round));
  });
});
test("holding on through a landing earns nothing and costs nothing: it goes as far as with the button let go too soon, and the next dive needs a new press", function () {
  ["", "tramp"].forEach(function (kind) {
    var a = [false, true].map(function (held) { var f = air(18); if (kind) put(f, kind, f.aim().z); f.press(); while (!f.landings) { if (!held && f.diving && f.path(false).t < ST.clean * 1.2 + 0.01) f.letGo(); f.step(FINE); } run(f, ST.late + 0.05, FINE); return f; }), f = a[1];
    assert(best(f) === 0 && !f.struck && !f.run, "it was struck"); assert(f.vz > a[0].vz - 0.5 && f.vy > a[0].vy - 0.5, (kind || "grass") + ": let go too soon it leaves at " + [a[0].vz, a[0].vy].map(Math.round) + ", held on at " + [f.vz, f.vy].map(Math.round));
    assert(f.hold && !f.diving, "it dived again with the same press"); f.y = 12; f.vy = 0; f.rolling = false; run(f, 0.1); assert(!f.diving, "it dived again with the same press"); f.letGo(); f.press(); f.step(DT); assert(f.diving, "a new press does not dive");
  });
});
test("drumming on the button never strikes anything", function () {
  [0.08, 0.13, 0.2, 0.3].forEach(function (every) { [0, 0.25, 0.5, 0.75].forEach(function (part) { [0.03, 0.06].forEach(function (down) {
    var f = air(20), next = f.t + every * part, up = 0, n = 0; if (every >= ST.drum || down >= ST.tap) return; f.press(); f.step(DT); f.letGo(); while (f.flying && f.t < 12 && n < 400) { if (f.hold && f.t >= up) f.letGo(); else if (!f.hold && f.t >= next && !f.last) { f.press(); up = f.t + down; next += every; n += 1; } f.step(DT); }
    assert(f.landings >= 2, "it never landed"); assert(hits(f).every(function (d) { return !d.g; }), "a tap every " + every + " s struck something");
  }); }); });
});
test("a short tap as it lands is as good as a hold let go", function () { var f = air(18); while (f.path(false).t > 0.05) f.step(DT); f.press(); run(f, 0.03); f.letGo(); while (!f.landings) f.step(DT); assert.strictEqual(best(f), 2); });
test("on grass the mark is where a dive begun now comes down, and when", function () {
  var r = dice(3), n; for (n = 0; n < 60; n++) { var f = air(6 + 24 * r()), a, t; f.vy = -15 + 40 * r(); f.vz = 15 + 40 * r(); a = f.aim(); assert(!a.o && !a.help); t = f.t; f.press(); while (!f.landings) f.step(DT); assert(Math.abs(f.z - a.z) < 0.9 && Math.abs(f.t - t - a.t) < 0.03, "it said " + a.z.toFixed(1) + " in " + a.t.toFixed(2) + " s and it was " + f.z.toFixed(1) + " in " + (f.t - t).toFixed(2)); }
});
test("a dive that would just miss something good is brought onto it, the mark says so first, and one that misses it by more is not", function () {
  ["tramp", "punter", "cart", "mortars"].forEach(function (kind) { [0, 1].forEach(function (rookie) {
    var find = F.DV.find[rookie], g = air(20, rookie), o = put(g, kind, 0), z = g.aim().z, edge = g.near(o), i; function go(by) { var f = air(20, rookie), o = put(f, kind, z + edge - 0.5 + by), a = f.aim(); f.press(); while (!f.landings) f.step(DT); return { f: f, o: o, a: a }; }
    i = go(find * 0.6); assert(i.a.help && i.a.o === i.o, kind + ": no help " + (find * 0.6).toFixed(1) + " yards short of it"); assert(i.o.done, kind + ": the mark lay on it and the ball did not hit it"); assert(Math.abs(i.f.ev.filter(function (e) { return e[0] === "plunge"; })[0][1].aim.z - i.a.z) < 0.1);
    i = go(find + 1.5); assert(!i.a.o && !i.o.done, kind + ": helped " + (find + 1.5) + " yards off");
  }); });
});
test("over a whole field the ball hits what the mark lay on, whenever he dives", function () {
  var n = 0, kept = 0, k; for (k = 0; k < 120; k++) { var got = [], f = new F.Flight(function (w, d) { if (w === "caught") f.flying = false; if (d) got.push(d.o || d); }, dice(k + 9)), r = dice(k + 3), wait = F.DV.first + r(), m = 0, a, l, i; f.launch(25 + 45 * r(), 0.4 + 0.6 * r(), 0);
    while (f.flying && f.t < 40 && m < 10) { if (f.canDive() && f.t > wait) { a = f.aim(); l = f.landings; got.length = 0; f.press(); for (i = 0; i < 900 && f.flying && f.landings === l && !f.last; i++) f.step(DT); f.letGo(9, 0); m += 1; n += 1; if (a.o ? got.indexOf(a.o) >= 0 : !got.some(function (o) { return T[o.kind]; })) kept += 1; wait = f.t + 0.3 + 1.5 * r(); } f.step(DT); } }
  assert(n > 300 && kept > n * 0.93, "it kept its word " + kept + " times in " + n);
});
test("the last kick: only with one in hand, two at most, and a line to gain gives one back", function () {
  function dying(boots) { var f = air(); f.y = 0.42; f.rolling = true; f.vz = 5; f.boots = boots; for (var i = 0; i < 600 && f.flying && !f.last; i++) f.step(DT); return f; }
  assert(!dying(0).last, "he came with none in hand"); var f = dying(1); assert(f.last && f.boots === 0, "he did not come"); while (f.last.t < f.last.T - DT / 2) f.step(DT); assert.strictEqual(f.press(), "last"); f.step(DT); f.step(DT); assert(f.flying && !f.last && f.vy > 15, "on time, and it did not go"); assert.strictEqual(f.boots, 0);
  f.gain(); assert.strictEqual(f.boots, 1, "the line gave nothing back"); f.gain(); assert.strictEqual(f.boots, f.most(), "more than he can hold"); f.up = { leg: 0, hop: 0, cart: 0, punter: 1, turf: 0 }; f.gain(); f.gain(); f.gain(); assert(f.most() === 2 && f.boots === 2, "with the upgrade he can hold " + f.boots);
  f = dying(1); for (var i = 0; i < 600 && f.flying; i++) f.step(DT); assert(!f.flying && hits(f).length === 0 && !f.ev.some(function (e) { return e[0] === "saved"; }), "nobody pressed and it went on");
});

// ---------- the shell
var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-goal": "x", "rollcorn-hang-used": "9" };
function tee(more, luck) { var H = harness(Object.assign({}, BASE, more || {}), luck ? { random: dice(luck) } : {}), cc = H.cc, i; for (i = 0; i < 4000 && !cc.teeing(); i++) { if (i % 40 === 39) cc.tap(); cc.step(DT, true); } assert(cc.teeing(), "never came to the tee"); cc.aim(45); for (i = 0; i < 3000 && Math.abs(cc.gauge() - 0.9) > 0.02; i++) cc.step(DT, true); return H; }
test("the press that kicks never dives, however long it is held", function () {
  var no = function () {}, at = function (type) { return { button: 0, pointerType: type, pointerId: 4, clientX: 300, clientY: 300, preventDefault: no }; }, key = { key: " ", target: {}, preventDefault: no };
  [["the hook", function (H) { H.cc.down(); }], ["the space bar", function (H) { H.fire("document", "keydown", key); }], ["the big button", function (H) { H.fire("cc-go", "pointerdown", at("mouse")); }], ["a finger", function (H) { H.fire("cc-field", "pointerdown", at("touch")); H.fire("window", "pointerup", at("touch")); }]].forEach(function (q) {
    var H = tee(), cc = H.cc, S, f, i; q[1](H); S = cc.state(); f = cc.fly(); assert.strictEqual(S.phase, "play", q[0] + " did not kick"); for (i = 0; i < 240 && S.phase === "play"; i++) { cc.step(DT, true); assert(!f.diving && !f.dives, q[0] + ": it dived by itself " + f.t.toFixed(2) + " s after the kick"); }
    f.y = 20; f.vy = 0; f.rolling = false; H.fire("document", "keyup", key); H.fire("window", "pointerup", at("mouse")); cc.up(); cc.down(); cc.step(DT, true); assert(f.diving, q[0] + ": the next press does not dive"); cc.up(); assert(!f.diving, "and does not let go");
  });
});
test("nothing goes by slowly: through whole punts the flight keeps time with the clock on the wall, but for stops of a few hundredths", function () {
  var stops = 0, longest = 0, secs = 0, dives = 0, n; for (n = 1; n <= 8; n++) {
    var H = tee(n % 2 ? {} : { "rollcorn-hang-held": "0", "rollcorn-hang-saved": "0" }, n), cc = H.cc, S, f, who = new Somebody(0.06, dice(n + 50)), i, t, u, stop = 0; cc.kit(""); cc.tap(); S = cc.state(); f = cc.fly(); for (i = 0; i < 100 && S.swing > 0; i++) cc.step(DT, true);
    for (i = 0; i < 120 * 200 && S.phase === "play" && f.flying; i++) {
      u = who.does(f); if (u === "down" || u === "tap") cc.down(); if (u === "up" || u === "tap") cc.up(); t = f.t; var was = S.t; cc.step(DT, true); if (S.phase !== "play" || !f.flying) break;
      if (Math.abs(f.t - t - DT) < 1e-9 && Math.abs(S.t - was - DT) < 1e-9) { stop = 0; secs += DT; continue; }
      assert(f.t === t && S.t === was, "a step of " + (f.t - t) + " s where " + DT + " went by, at " + f.t.toFixed(2)); if (!stop) stops += 1; stop += DT; longest = Math.max(longest, stop); assert(stop <= 0.06 + DT, "it stood still for " + stop.toFixed(3) + " s at " + f.t.toFixed(2));
    } dives += f.dives;
  }
  assert(secs > 60 && dives > 40 && stops > 20, "not much of a punt: " + [Math.round(secs), dives, stops]); assert(longest <= 0.06 + DT / 2, "the longest stop is " + longest);
});
test("a punt always ends, whoever is at the button", function () {
  var who = { nobody: function () { return function () {}; }, "one who never lets go": function (f) { return function (i) { if (i === 60) f.press(); }; }, "one who lets go late": function (f) { return function () { if (!f.hold && f.canDive()) f.press(); else if (f.hold && f.hold.spent && f.fresh && f.t - f.fresh.t > 0.3) f.letGo(); }; }, "a drummer": function (f) { return function (i) { if (i % 18 === 0) f.press(); if (i % 18 === 8) f.letGo(); }; } };
  [0.12, 0.06, 0].forEach(function (off) { who["a player off by " + off + " s"] = function (f, n) { var w = new Somebody(off, dice(n + 77)); return function () { var u = w.does(f); if (u === "down" || u === "tap") f.press(); if (u === "up" || u === "tap") f.letGo(); }; }; });
  Object.keys(who).forEach(function (k) { for (var n = 1; n <= 25; n++) { var f = new F.Flight(function (w) { if (w === "caught") f.flying = false; }, dice(n)), act, i = 0; f.up = { leg: 0.6, hop: 0.6, cart: 0.6, punter: 0.6, turf: 0.6 }; f.launch(45, 1, 0); act = who[k](f, n); while (f.flying && f.t < 600) { act(i++); f.step(DT); } assert(!f.flying, k + " is still up after ten minutes, at " + Math.round(f.z) + " yards"); } });
});

// ---------- the words
var PUB = path.join(__dirname, "../../public"), PAGE = fs.readFileSync(path.join(PUB, "hang-time.html"), "utf8"), CARDS = PAGE.slice(PAGE.indexOf('<dl class="cc-rules">'), PAGE.indexOf('<p class="cc-free">')).split("<dt>").slice(1).map(function (c) { return { name: c.split("</dt>")[0], says: c.split("<dd>")[1].split("</dd>")[0] }; });
function card(name) { var c = CARDS.filter(function (c) { return c.name === name; })[0]; assert(c, "no card called " + name); return c.says; }
test("the page: the first two cards are enough to play by, and nothing in it is about the old way", function () {
  assert(/tap to kick/.test(CARDS[0].says), "the first card is not the kick"); assert(/hold to dive/i.test(CARDS[1].says) && /let go as it hits/.test(CARDS[1].says) && /gold/i.test(CARDS[1].says) && /red/i.test(CARDS[1].says), "the second is not the dive: " + CARDS[1].says);
  var all = CARDS.map(function (c) { return c.name + ". " + c.says; }).join("\n") + PAGE.match(/<canvas[^>]*aria-label="([^"]*)"/)[1] + PAGE.match(/id="cc-status"[^>]*>([^<]*)</)[1]; [/\bstrik(e|es|ing)\b/i, /\bstruck\b/i, /three dives/i, /one swing/i, /\bslow motion\b/i, /tap[^.]{0,40}to dive/i, /!/].forEach(function (w) { var m = w.exec(all); assert(!m, "it still says: " + (m && all.slice(Math.max(0, m.index - 40), m.index + 40))); });
  assert(/hold to dive/i.test(PAGE.match(/<canvas[^>]*aria-label="([^"]*)"/)[1]), "the field's own label does not say how to play"); assert(/hold to dive and let go as it hits/.test(PAGE.match(/id="cc-status"[^>]*>([^<]*)</)[1]), "the first line under the field");
});
test("the page says what the rules do: one last kick, given back by a line, a second one from the second level of Special teams", function () {
  assert(/one last kick/.test(card("The last kick")) && /gives you back a last kick/.test(card("The line to gain"))); var up = card("Corn and upgrades"); assert(/second level of Special teams gives you two last kicks/.test(up), up);
  [0, 1, 2, 3].forEach(function (n) { var H = tee({ "rollcorn-hang-build": "1|0,0,0," + n + ",0" }), f = H.cc.fly(), had; H.cc.tap(); had = f.boots; assert.strictEqual(had, n >= 2 ? 2 : 1, "at level " + n + " he starts with " + had); });
});
test("what an upgrade says it does is what the flight does", function () {
  var js = fs.readFileSync(path.join(PUB, "hang-time.js"), "utf8"); assert(!/0\.40 \* u\) \+ " higher"/.test(js), "the leg's own number is written in the text"); assert(/two last kicks/.test(js), "the second last kick is not said");
  var H = tee({ "rollcorn-hang-build": "1|0,0,0,1,0", "rollcorn-hang-kernels": "90000" }), said = []; H.cc.buy(3); H.els["cc-build"].children.forEach(function look(e) { said.push(e.textContent); (e.children || []).forEach(look); }); assert(/two last kicks/.test(said.join(" ")), "on the page: " + said.join(" ").slice(0, 300));
});
console.log("\n" + ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
