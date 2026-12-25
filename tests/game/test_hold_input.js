// The hold: everything between a finger, the mouse or a key and the flight, checked with the events a browser sends, on the real shell and the real rules. node test_hold_input.js
// The same checks run in a real page too: opened with #cctest, load this file and call holdInput(). There the events are real ones, sent to the real field and the real button.
(function () {
  var NODE = typeof module === "object" && typeof require === "function", DT = 1 / 120, tests = [];
  function test(name, fn) { tests.push([name, fn]); }
  function assert(v, why) { if (!v) throw new Error(why || "not so"); }
  function same(a, b, why) { if (a !== b) throw new Error((why ? why + ": " : "") + JSON.stringify(a) + ", not " + JSON.stringify(b)); }

  // ---------- one player at one game. at: "field", "button", "sound", "slots" or "page"
  function Player(env) { this.env = env; this.cc = env.cc; this.awake = null; this.scrolls = 0; this.clicks = 0; }
  var P = Player.prototype;
  P.step = function (n) { for (var i = 0; i < (n || 1); i++) { this.env.wait(1000 * DT); this.cc.step(DT, true); } return this; };
  P.secs = function (s) { return this.step(Math.round(s / DT)); };
  P.go = function (until, why, most) { for (var i = 0; i < (most || 4000) && !until(); i++) this.step(); assert(until(), why || "it never came to that"); return this; };
  P.S = function () { return this.cc.state(); };
  P.tee = function () { var i; this.f = this.cc.fly(); if (this.env.words() === "Resume") this.cc.tap(); if (this.S().phase === "play") { this.cc.kit(""); this.f.boots = 0; this.cc.finishNow(); } for (i = 0; i < 6000 && !this.cc.teeing(); i++) { if (i % 60 === 59) this.cc.tap(); this.step(); } assert(this.cc.teeing(), "never came back to the tee"); this.cc.kit(""); this.cc.played(40); this.step(80); this.f = this.cc.fly(); return this; };
  // Up in the air over an empty field, a while after the kick. The kick itself is a click of the mouse, down and up.
  P.air = function (y) { this.tee(); this.mouse("field", 300, 200); this.lift(); same(this.S().phase, "play", "the kick"); this.go(function () { return !(this.S().swing > 0); }.bind(this)); this.step(12); return this.over(y); };
  P.over = function (y) { var f = this.f; f.obs.length = f.corn.length = f.pairs.length = 0; f.next = f.line = f.stand = f.squad = 1e9; f.gone = f.rolling = f.hot = false; f.run = 0; f.rookie = 0; f.boots = 0; f.last = f.grip = f.touch = f.shells = f.fresh = f.diving = f.hold = f.let = null; f.tapAt = f.pressed = -9; f.flying = true; f.t = Math.max(f.t, 2); f.z = Math.max(f.z, 60); f.y = y || 20; f.vy = 4; f.vz = 34; this.S().freeze = 0; return this; };
  P.dives = function () { return !!(this.f.diving && this.f.diving.by); };
  P.soon = function (s) { var f = this.f; return this.go(function () { return f.vy < 0 && f.path(false).t <= s; }, "it never came down"); };
  P.point = function (at, type, more) { return this.env.send(at, type, Object.assign({ pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, clientX: 300, clientY: 200 }, more)); };
  P.mouse = function (at, x, y) { this.down = at; return this.point(at, "pointerdown", { clientX: x || 300, clientY: y || 200 }); };
  P.lift = function (at) { var was = this.down, e = this.point(at || was, "pointerup", { buttons: 0 }); if ((at || was) === was && was === "button") this.env.send("button", "click", { detail: 1 }); this.down = null; return e; };      // the click comes only if it goes down and up on the same button
  // A finger: a page that takes the touch for itself gets no click after it, and the browser starts nothing of its own.
  P.finger = function (id, at, x, y, second) { var a = this.point(at, "pointerdown", { pointerId: id, pointerType: "touch", isPrimary: !second, clientX: x || 300, clientY: y || 200 }), t = this.env.send(at, "touchstart", {}); this["t" + id] = { at: at, own: t.defaultPrevented }; return a; };
  P.up = function (id, more) { var t = this["t" + id]; this.point(t.at, "pointerup", Object.assign({ pointerId: id, pointerType: "touch", buttons: 0 }, more)); this.env.send(t.at, "touchend", {}); if (t.at === "button" && !t.own) this.env.send("button", "click", { detail: 1 }); };
  // A key: what the browser would do with it if the game did not take it is done here: Enter presses a focused button as it goes down, Space as it comes up, and on the page Space scrolls.
  P.key = function (k, at, again, more) {
    var e = this.env.send(at || "page", "keydown", Object.assign({ key: k, code: k === " " ? "Space" : k, repeat: !!again }, more)), b = /button|sound|slots/.test(at || ""); if (e.defaultPrevented) return e;
    if (b && k === "Enter") { this.clicks += 1; this.env.send(at, "click", { detail: 0 }); } else if (b && k === " ") this.awake = at; else if (k === " ") this.scrolls += 1; return e;
  };
  P.off = function (k, at, more) { var e = this.env.send(at || "page", "keyup", Object.assign({ key: k, code: k === " " ? "Space" : k }, more)); if (k === " " && this.awake) { if (!e.defaultPrevented) { this.clicks += 1; this.env.send(this.awake, "click", { detail: 0 }); } this.awake = null; } return e; };
  // Every way there is to hold: how it goes down, and how it comes up.
  function ways() {
    return [
      ["the mouse on the field", function (g) { g.mouse("field"); }, function (g) { g.lift(); }], ["the mouse on the button", function (g) { g.mouse("button"); }, function (g) { g.lift(); }],
      ["a finger on the field", function (g) { g.finger(7, "field"); }, function (g) { g.up(7); }], ["a finger on the button", function (g) { g.finger(8, "button"); }, function (g) { g.up(8); }],
      ["Space", function (g) { g.key(" "); }, function (g) { g.off(" "); }], ["Enter", function (g) { g.key("Enter"); }, function (g) { g.off("Enter"); }],
      ["Space with the button in focus", function (g) { g.key(" ", "button"); }, function (g) { g.off(" ", "button"); }], ["Enter with the button in focus", function (g) { g.key("Enter", "button"); }, function (g) { g.off("Enter", "button"); }],
      ["Space with Sound in focus", function (g) { g.key(" ", "sound"); }, function (g) { g.off(" ", "sound"); }]
    ];
  }
  function every(fn) { ways().forEach(function (w) { try { fn(w[1], w[2], w[0]); } catch (e) { throw new Error(w[0] + ": " + e.message); } }); }

  // ---------- press and release
  test("a press acts as it goes down and a release as it comes up, whatever pressed it, with no waiting", function (g) {
    every(function (down, up) {
      g.air(); down(g); assert(g.f.hold, "the press did not reach the flight at once"); g.step(); assert(g.dives(), "no dive one step later"); g.step(20); assert(g.dives(), "the dive did not last"); up(g); assert(!g.f.hold && !g.f.diving, "it dives on after the release");
      g.step(3); g.over(14); down(g); g.step(); g.soon(0.02); var n = g.S().struck; up(g); g.go(function () { return g.S().landings; }); same(g.S().struck, n + 1, "let go as it hit and no strike");
    });
  });
  test("the press that kicks is never a dive, however long it is held, and nor is its release", function (g) {
    every(function (down, up, name) {
      if (/Sound/.test(name)) return; g.tee(); down(g); if (g.S().phase !== "play") { assert(/finger on the field/.test(name), "it kicked nothing"); up(g); }      // at the tee Space on Sound is Sound's own, and on the field a finger kicks as it lifts
      same(g.S().phase, "play", "the kick"); g.go(function () { return g.f.t > 0.9; }); same(g.f.dives, 0, "it became a dive"); assert(!g.f.hold); if (/Space|Enter/.test(name)) { g.key(name.split(" ")[0] === "Space" ? " " : "Enter", /button/.test(name) ? "button" : "page", true); g.step(4); same(g.f.dives, 0, "a repeat of the key became a dive"); }
      if (!/finger on the field/.test(name)) up(g); same(g.f.tapAt, -9, "its release was taken for a tap"); g.step(4); same(g.f.dives, 0); g.over(); down(g); g.step(2); assert(g.dives(), "the next press does not dive"); up(g);
    });
  });
  test("a second click hard on the kick does the punt no harm, and a press held from soon after it dives", function (g) {
    g.tee(); g.mouse("field"); g.lift(); g.step(6); g.mouse("field"); g.secs(0.08); g.lift(); g.secs(0.5); same(g.f.dives, 0, "a double click drove it down");
    g.tee(); g.mouse("field"); g.lift(); g.go(function () { return g.f.t > 0.1; }); g.mouse("field"); g.go(function () { return g.f.t > 0.45; }); assert(g.dives(), "held, and no dive"); g.lift(); assert(!g.dives());
  });
  test("a tap just after the hit is a strike and not a dive as well; held on, it is", function (g) {
    var far = [0, 1].map(function (tap) { g.air(3); g.cc.scene(1, 0); g.go(function () { return g.S().landings; }); g.go(function () { return !(g.S().freeze > 0); }); var z = g.f.z; g.step(5); if (tap) { g.mouse("field"); same(g.S().struck, 1, "0.06 s after the hit is still a strike"); } g.secs(0.15); if (tap) g.lift(); g.go(function () { return g.S().landings > 1; }); same(g.f.dives, 0, "the tap drove it straight down again"); return g.f.z - z; });
    assert(far[1] > far[0] * 1.2, "struck it went " + far[1].toFixed(1) + " yards, untouched " + far[0].toFixed(1));
    g.air(3); g.go(function () { return g.S().landings; }); g.go(function () { return !(g.S().freeze > 0); }); g.step(5); g.mouse("field"); g.f.vy = 20; g.secs(0.24); assert(g.dives(), "held on after the strike, and it does not dive"); g.lift(); assert(!g.dives());
  });
  test("somebody drumming on the button leaves no dive behind", function (g) {
    g.air(30); g.mouse("field"); g.secs(0.08); g.lift(); assert(!g.dives()); g.secs(0.08); g.mouse("field"); g.secs(0.08); assert(g.dives()); g.lift(); assert(!g.dives(), "nothing is held and it goes on diving"); g.step(10); assert(!g.dives());
  });

  // ---------- a finger that stays down
  test("a long press belongs to the game: no menu, no magnifier, no scroll, no click after it", function (g) {
    ["field", "button"].forEach(function (at) {
      g.air(); same(g.env.send(at, "contextmenu", {}).defaultPrevented, true, "a menu on the " + at); same(g.env.send(at, "touchstart", {}).defaultPrevented, true, "the browser may do as it likes with a finger on the " + at);
      same(g.env.style(at, "touch-action"), "none", "a finger that drifts on the " + at + " starts a scroll"); same(g.env.style(at, "user-select"), "none", at);
    });
    assert(!g.env.send("sound", "touchstart", {}).defaultPrevented && !g.env.send("page", "contextmenu", {}).defaultPrevented, "the rest of the page is not the game's to take");
  });
  test("a finger or the mouse may drift anywhere and lift anywhere, and the hold lasts exactly as long as it is down", function (g) {
    [["touch", 9, "field"], ["touch", 9, "button"], ["mouse", 1, "field"], ["mouse", 1, "button"]].forEach(function (q) {
      g.air(40); g.point(q[2], "pointerdown", { pointerId: q[1], pointerType: q[0] }); g.step(); [[310, 260], [40, 900], [-50, -80]].forEach(function (p) { g.point(q[0] === "touch" ? q[2] : "page", "pointermove", { pointerId: q[1], pointerType: q[0], button: -1, clientX: p[0], clientY: p[1] }); g.step(4); }); assert(g.dives(), q + ": it stopped as it drifted");
      g.env.send("window", "pointerup", { pointerId: q[1], pointerType: q[0], button: 0, buttons: 0, clientX: -50, clientY: -80 }); assert(!g.dives() && !g.f.hold, q + ": still diving after it lifted outside");
    });
  });
  test("a finger the browser takes away is not one that lets go: the ball flies on, and nothing is struck", function (g) {
    ["field", "button"].forEach(function (at) { g.air(14); g.finger(5, at); g.step(); g.soon(0.02); g.point(at, "pointercancel", { pointerId: 5, pointerType: "touch", buttons: 0 }); assert(!g.dives() && !g.f.hold, "still held"); g.go(function () { return g.S().landings; }); same(g.S().struck, 0, "struck by nobody"); g.over(); g.finger(6, at); g.step(); assert(g.dives(), "the next finger does nothing"); g.up(6); });
  });
  test("the right button is no press, and does not hide that the left one came up", function (g) {
    g.air(); g.point("field", "pointerdown", { button: 2, buttons: 2 }); g.point("button", "pointerdown", { button: 2, buttons: 2 }); g.step(2); assert(!g.f.hold, "a right click pressed"); g.point("field", "pointerup", { button: 2, buttons: 0 });
    g.over(40); g.mouse("field"); g.step(); g.point("field", "pointermove", { button: 2, buttons: 3 }); g.step(3); assert(g.dives(), "the right button let go of it"); g.point("field", "pointermove", { button: 0, buttons: 2 }); assert(!g.dives(), "the left button is up and it dives on");
    g.over(40); g.mouse("field"); g.step(); g.point("field", "pointermove", { button: -1, buttons: 0 }); assert(!g.dives(), "the button came up where nobody saw it, and it dives for ever"); same(g.f.tapAt, -9, "and that is no strike");
  });

  // ---------- more than one at a time
  test("two thumbs: the first one down holds and lets go, and a second changes nothing", function (g) {
    g.air(50); g.finger(3, "field"); g.step(); g.finger(4, "field", 500, 200, true); g.step(6); g.up(4); g.step(4); assert(g.dives(), "a second thumb that came and went let go of it"); g.up(3); assert(!g.dives());
    g.over(50); g.finger(3, "field"); g.step(); g.finger(4, "button", 500, 200, true); g.step(6); g.up(3); assert(!g.dives(), "the thumb that held it is up"); g.step(4); assert(!g.dives()); g.up(4); g.step(); assert(!g.dives());
    g.over(50); g.finger(3, "field"); g.finger(4, "field", 500, 200, true); g.step(); g.up(4); g.up(3); assert(!g.dives() && !g.f.hold);
  });
  test("both thumbs at once, as it lands, are one tap and a strike", function (g) {
    g.air(8); g.soon(0.06); g.finger(3, "field"); g.step(); g.finger(4, "field", 500, 200, true); g.step(4); g.up(3); g.up(4); g.go(function () { return g.S().landings; }); same(g.S().struck, 1);
  });
  test("a thumb resting on the glass does not take the button away from the other one", function (g) {
    g.air(14); g.finger(3, "field"); g.go(function () { return g.S().landings; }); g.f.vy = 20; g.secs(0.3); assert(!g.dives(), "held right through a landing it does not dive again by itself"); g.over(40); g.f.hold = { t: 0, spent: true };
    g.finger(4, "field", 500, 200, true); g.step(); assert(g.dives(), "the other thumb does nothing"); g.up(3); assert(g.dives(), "the thumb that only rested there let go of it"); g.up(4); assert(!g.dives());
  });
  test("a finger whose lifting was never told is forgotten as the next first finger comes down", function (g) { g.air(60); g.finger(3, "field"); g.step(); g.finger(11, "field"); g.step(); g.up(11); assert(!g.dives(), "nothing lets go of it any more"); });
  test("the mouse and the keyboard together: whichever was first", function (g) {
    g.air(50); g.mouse("field"); g.step(); g.key(" "); g.step(3); g.off(" "); g.step(); assert(g.dives(), "Space let go of the mouse's dive"); g.lift(); assert(!g.dives());
    g.over(50); g.key(" "); g.step(); g.key("Enter"); g.mouse("field"); g.step(); g.lift(); g.off("Enter"); g.step(); assert(g.dives()); g.off(" "); assert(!g.dives());
  });

  // ---------- keys
  test("a held key is one press: its repeats press nothing and scroll nothing", function (g) {
    [" ", "Enter"].forEach(function (k) { ["page", "button", "sound"].forEach(function (at) { g.air(14); var n = g.f.dives, i; g.key(k, at); for (i = 0; i < 60; i++) { g.step(4); g.key(k, at, true); } same(g.f.dives, n + 1, k + " on " + at); g.off(k, at); same(g.scrolls + g.clicks, 0, "the page scrolled, or a button was pressed"); }); });
  });
  test("a key comes up whatever it is called by then, and a Mac's Cmd does not leave it down", function (g) {
    g.air(50); g.key(" "); g.step(); g.off("\u00A0", "page", { code: "Space", altKey: true }); assert(!g.dives(), "Option was down as Space came up, and it dives on");
    g.over(50); g.key(" "); g.step(); g.off("Meta", "page", { code: "MetaLeft" }); assert(!g.dives(), "Space came up under Cmd, and nothing says so"); g.off(" ");
  });
  test("a key held as the punt ends does nothing more, and nor does its release", function (g) {
    [" ", "Enter"].forEach(function (k) { ["page", "button", "sound", "slots"].forEach(function (at) { [0, 1].forEach(function (on) {      // on: right through to the next tee
      var why = k + " on " + at, held = function (until) { g.go(function () { g.key(k, at, true); return until(); }); }; g.air(6); g.key(k, at); g.f.vz = 6; g.clicks = g.scrolls = 0; held(function () { return g.S().phase === "over"; }); held(function () { return on ? g.cc.teeing() : g.S().wait > 1; }); if (on) g.secs(0.6); g.key(k, at, true); g.off(k, at); g.step(3);
      same(g.scrolls, 0, why + " scrolled the page"); same(g.clicks, 0, why + " pressed a button"); assert(on ? g.cc.teeing() : g.S().phase === "over", why + " went on to the next punt"); assert(!g.S().skip, why + " hurried the board away"); assert(!g.cc.slot().state || g.cc.slot().state === "idle", why + " touched the machine");
    }); }); });
  });
  test("a key that was the game's is forgotten with the window: the next Space on Sound is Sound's", function (g) { g.air(); g.key(" ", "sound"); g.env.send("window", "blur", {}); g.mouse("field"); g.lift(); g.tee(); g.clicks = 0; g.key(" ", "sound"); g.off(" ", "sound"); same(g.clicks, 1, "it was swallowed"); g.key(" ", "sound"); g.off(" ", "sound");
    g.air(); g.clicks = 0; g.key(" ", "sound"); g.key("p"); g.off(" ", "sound"); same(g.clicks, 0, "stopped while it was down, and it pressed Sound as it came up"); });

  // ---------- held into something else
  test("a finger or the mouse held as the punt ends starts nothing and presses nothing as it lifts", function (g) {
    ways().slice(0, 4).forEach(function (w) {
      g.air(6); w[1](g); g.f.vz = 6; g.go(function () { return g.S().phase === "over"; }); g.secs(0.5); w[2](g); g.step(3); same(g.S().phase, "over", w[0]); assert(!g.S().skip, w[0] + " hurried the board away"); assert(!g.cc.slot().state || g.cc.slot().state === "idle", w[0] + " touched the machine");
      g.air(6); w[1](g); g.f.vz = 6; g.go(function () { return g.S().phase === "over"; }); for (var i = 0; i < 3000 && !g.cc.teeing(); i++) g.step(); g.secs(0.6); w[2](g); g.step(3); assert(g.cc.teeing(), w[0] + ", held right to the tee, kicked as it lifted");
    });
  });
  test("a press held from before is not the last kick, and the press that is the last kick is not a dive after it", function (g) {
    every(function (down, up) {
      g.air(6); down(g); g.f.boots = 1; g.f.vz = 14; g.f.vy = 0; g.go(function () { return g.f.last; }, "nobody came"); g.secs(0.4); assert(g.f.last && g.f.last.tap === undefined, "it was taken for his kick"); up(g); assert(g.f.last && g.f.last.tap === undefined, "its release was taken for his kick");
      g.go(function () { return g.f.last.t >= g.f.last.T; }); var n = g.f.dives; down(g); g.go(function () { return g.S().saves; }, "a press as he kicks it did nothing"); g.secs(0.7); same(g.f.dives, n, "it was held on, and drove the ball down"); same(g.f.tapAt, -9); up(g); same(g.f.tapAt, -9, "its release was taken for a tap"); g.step(3); g.over(); down(g); g.step(); assert(g.dives(), "the press after it does not dive"); up(g);
    });
  });
  test("the last kick is a tap on one frame or a press that is held: it is taken as it goes down", function (g) { g.air(6); g.f.boots = 1; g.f.vz = 14; g.f.rolling = true; g.f.y = 0.42; g.f.vy = 0; g.go(function () { return g.f.last && g.f.last.t >= g.f.last.T - 0.02; }); g.finger(3, "button"); assert(g.f.last.tap !== undefined, "not yet taken"); g.up(3); g.go(function () { return g.S().saves; }); });
  test("the badge takes its own press: the hold goes on, and the press on it is no dive", function (g) {
    var at = g.env.badge(); g.air(60); g.cc.kit("T"); g.finger(3, "field", at[0] - 300, at[1] + 100); g.step(); g.finger(4, "field", at[0], at[1], true); g.step(); assert(g.S().wind > 0, "the badge was not pressed"); assert(g.dives(), "the dive stopped for it"); g.up(4); g.step(); assert(g.dives(), "lifting off the badge let go"); g.up(3); assert(!g.dives());
    g.over(60); g.cc.kit("T"); g.S().wind = 0; g.finger(5, "field", at[0], at[1]); g.step(3); assert(!g.f.hold && !g.dives(), "a press on the badge dived too"); g.up(5);
    g.over(60); g.cc.kit("H"); g.finger(6, "field", at[0], at[1]); g.step(); assert(g.dives(), "a rewind is not for pressing: there it is a press on the field"); g.up(6); g.cc.kit("");
  });
  test("a press while the rocket has the ball counts from when it has burned out, if it is still there", function (g) {
    g.air(6); g.cc.kit("S"); g.key("e"); g.step(2); assert(g.S().burn > 0); g.mouse("field"); g.step(4); assert(!g.dives()); g.S().burn = 0.02; g.f.y = 30; g.secs(0.1); assert(g.dives(), "held, and it does not dive"); g.lift(); assert(!g.dives());
    g.over(6); g.S().burn = 1; g.step(2); g.mouse("field"); g.step(2); g.lift(); g.S().burn = 0.02; g.f.y = 30; g.secs(0.1); assert(!g.dives(), "it was let go long before");
  });

  // ---------- the game stops, and goes on
  function stops() { return [["full screen", function (g) { g.env.send("full", "click", { detail: 1 }); }], ["the window is left", function (g) { g.env.send("window", "blur", {}); }], ["the tab is hidden", function (g) { g.env.hide(true); }], ["P", function (g) { g.key("p"); }]]; }
  test("whatever stops the game lets go of the ball, and nothing is struck by it", function (g) {
    stops().forEach(function (q) { every(function (down, up) { g.air(14); down(g); g.step(); g.soon(0.02); var n = g.S().struck; q[1](g); assert(!g.dives() && !g.f.hold, q[0] + ": it dives on"); up(g); g.env.hide(false); assert(!g.dives() && !g.f.hold); same(g.env.words(), "Resume", q[0]); g.mouse("field"); g.lift(); g.secs(1); same(g.S().struck, n, q[0] + ": struck"); }); });
  });
  test("the press that goes on again is not a dive, and the first one after it is a press like any other", function (g) {
    every(function (down, up, name) {
      g.air(40); g.mouse("field"); g.secs(0.1); g.env.send("window", "blur", {}); if (/Sound/.test(name)) g.key("p"); else down(g); same(g.env.words(), "Hold to dive"); g.secs(0.9); assert(!g.dives() && !g.f.hold, "the press that went on again dives"); if (!/Sound/.test(name)) up(g); g.step(2); assert(!g.dives());
      g.over(5); g.f.pressed = g.f.pressed; down(g); g.step(); assert(g.dives(), "the next one does nothing"); up(g);
    });
    g.air(14); g.mouse("field"); g.secs(0.05); g.lift(); g.env.send("window", "blur", {}); g.mouse("field"); g.lift(); g.f.y = 2; g.f.vy = -20; g.S().grace = 0; g.soon(0.04); g.mouse("field"); g.step(3); g.lift(); g.go(function () { return g.S().landings; }); same(g.S().struck, 1, "a tap soon after going on was taken for drumming");
  });
  test("still held as the game goes on again by the keyboard, it is not a dive until it is pressed again", function (g) { g.air(40); g.mouse("field"); g.step(3); g.key("p"); g.step(3); g.key("p"); g.secs(1); assert(!g.dives()); g.lift(); g.step(); same(g.f.tapAt, -9); g.over(); g.mouse("field"); g.step(); assert(g.dives()); g.lift(); });
  test("a rewind takes the ball out of his hand: held through it, it is not driven down again", function (g) {
    g.air(6); g.cc.kit("H"); g.f.obs.push({ kind: "returner", z: g.f.z + 6, x: 0, y: 0, jy: 0, t: 0, done: false, look: 0.4, ph: 1 }); g.f.vz = 30; g.f.vy = -14; g.f.y = 3.4; g.go(function () { return g.S().back; }, "nobody caught it"); g.finger(3, "field"); g.go(function () { return !g.S().back; }); g.secs(0.2); assert(!g.dives()); g.up(3); g.finger(4, "field"); g.step(); assert(g.dives(), "the next press does nothing"); g.up(4);
  });

  // ---------- a click with nothing behind it (a voice, a switch, a screen reader) cannot be held, so one holds and the next lets go
  test("a click with no press behind it holds, and the next one lets go", function (g) {
    g.tee(); g.env.wait(2000); g.env.send("button", "click", { detail: 0 }); same(g.S().phase, "play"); g.go(function () { return g.f.t > 0.4; }); g.over(14); g.env.send("button", "click", { detail: 0 }); g.step(); assert(g.dives()); g.soon(0.02); g.env.send("button", "click", { detail: 0 }); g.go(function () { return g.S().landings; }); same(g.S().struck, 1);
    g.over(14); g.env.send("button", "click", { detail: 0 }); g.step(); g.go(function () { return g.S().landings > 1; }); g.over(20); g.env.send("button", "click", { detail: 0 }); g.step(); assert(g.dives(), "after one that was never let go the next click does nothing"); g.env.send("button", "click", { detail: 0 }); assert(!g.dives());
  });

  // ---------- whatever he does
  test("whatever goes down and up, in any order, nothing dives that nobody holds", function (g) {
    var seed = 7, i, j, q, on = {}, touches, keys = [" ", "Enter"], log = []; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } function any(a) { return a[Math.floor(rnd() * a.length)]; }
    function act() {
      touches = Object.keys(on).filter(function (k) { return on[k] === "finger"; }); q = any(["3", "4", "5", "mouse", " ", "Enter", " ", "3", "mouse", "3", "stop"]); log.push(q); if (log.length > 12) log.shift();
      if (q === "stop") { if (rnd() < 0.12) any(stops())[1](g); g.env.hide(false); return; }
      if (/[345]/.test(q)) { if (!on[q]) { on[q] = "finger"; g.finger(+q, any(["field", "button"]), 100 + 700 * rnd(), 100 + 200 * rnd(), touches.length > 0); } else { delete on[q]; if (rnd() < 0.15) g.point(g["t" + q].at, "pointercancel", { pointerId: +q, pointerType: "touch", buttons: 0 }); else g.up(+q); } }
      else if (q === "mouse") { if (!on.mouse) { on.mouse = 1; g.mouse(any(["field", "button"])); } else { delete on.mouse; g.lift(rnd() < 0.2 ? "page" : undefined); } }
      else if (!on[q]) { on[q] = any(["page", "button"]); g.key(q, on[q]); } else { g.off(q, on[q]); delete on[q]; }
    }
    for (i = 0; i < 6000; i++) {
      if (rnd() < 0.35) act(); for (j = Math.floor(rnd() * rnd() * 40); j >= 0; j--) g.step(); keys.forEach(function (k) { if (on[k]) g.key(k, on[k], true); }); g.f = g.cc.fly(); if (g.S().phase === "play" && !(g.S().swing > 0) && rnd() < 0.01) g.over(4 + 30 * rnd());
      if (!Object.keys(on).length && g.S().phase === "play") assert(!g.f.hold && !g.dives(), "after " + JSON.stringify(log) + " it dives by itself"); same(g.scrolls, 0, "the page scrolled after " + JSON.stringify(log));
    }
    Object.keys(on).forEach(function (k) { if (on[k] === "finger") g.up(+k); else if (k === "mouse") g.lift(); else g.off(k, on[k]); }); g.air(); g.mouse("field"); g.step(); assert(g.dives(), "after all that a press does nothing"); g.lift(); assert(!g.dives());
  });

  // ---------- the button says what it does
  test("the button's words are right from the kick to the next tee", function (g) {
    g.tee(); assert(/^Punt/.test(g.env.words()), g.env.words()); g.mouse("button"); same(g.env.words(), "Hold to dive"); g.lift(); g.go(function () { return g.f.t > 0.4; }); g.over(6); g.mouse("button"); g.step(2); same(g.env.words(), "Hold to dive", "while it is held"); g.lift();
    g.env.send("window", "blur", {}); same(g.env.words(), "Resume"); g.key(" ", "button"); same(g.env.words(), "Hold to dive"); g.off(" ", "button"); g.S().grace = 0; g.f.boots = 1; g.f.vz = 12; g.go(function () { return g.f.last; }); g.step(); same(g.env.words(), "Kick"); g.env.send("window", "blur", {}); same(g.env.words(), "Resume"); g.mouse("button"); g.lift(); same(g.env.words(), "Kick"); g.S().grace = 0;
    g.go(function () { return g.f.last.t >= g.f.last.T; }); g.finger(3, "button"); g.go(function () { return g.S().saves; }); g.step(2); same(g.env.words(), "Hold to dive", "after the last kick"); g.up(3); g.over(3); g.f.boots = 1; g.f.vz = 12; g.go(function () { return g.f.last; }); g.step();
    g.go(function () { var over = g.S().phase !== "play"; assert(over || g.env.words() === "Kick", "he missed it and it says " + g.env.words()); return over; }); same(g.env.words(), "Down"); g.go(function () { return g.S().phase === "over"; }); same(g.env.words(), "Punt again"); g.go(function () { return g.cc.teeing(); }); g.step(2); assert(/^Punt/.test(g.env.words()), g.env.words());
  });
  // At the tee a finger aims and kicks as it lifts. The power stands still under a tap; under a finger that stays down it runs on, and what is shown is what is kicked.
  test("a finger kept down at the tee kicks with the power that is shown as it lifts", function (g) {
    var shown, i, n = 0, last; g.tee(); g.finger(3, "field"); last = g.cc.gauge(); g.secs(0.2); same(g.cc.gauge(), last, "under a tap it stands still"); g.secs(0.4); for (i = 0; i < 40; i++) { g.step(); if (g.cc.gauge() !== last) n++; last = g.cc.gauge(); } assert(n > 30, "the arrow stands still under a finger that stays");
    g.go(function () { return Math.abs(g.cc.gauge() - 0.86) < 0.02; }); shown = g.cc.gauge(); g.up(3); same(g.S().kick, "perfect", "shown " + shown.toFixed(2)); g.tee(); g.finger(3, "field"); g.secs(0.6); g.go(function () { return g.cc.gauge() < 0.05; }); g.up(3); same(g.S().kick, "soft");
  });

  // ---------- running them
  function run(make, say) { var ok = 0, bad = 0; tests.forEach(function (t) { try { t[1](new Player(make())); ok++; say("ok    " + t[0]); } catch (e) { bad++; say("FAIL  " + t[0] + "\n        " + String(e.message).split("\n")[0]); } }); say("\n" + ok + " passed, " + bad + " failed"); return bad; }
  if (!NODE) { window.holdInput = run; return; }

  var fs = require("fs"), path = require("path"), harness = require("./harness.js"), CSS = fs.readFileSync(path.join(__dirname, "../../public/style.css"), "utf8");
  var d0 = new Date(), DAY = "rollcorn-hang-day-" + d0.getFullYear() + "-" + (d0.getMonth() + 1) + "-" + d0.getDate(), BASE = { "rollcorn-hang-spun": "50", "rollcorn-hang-played": "40", "rollcorn-hang-dived": "40", "rollcorn-hang-struck": "40", "rollcorn-hang-held": "9", "rollcorn-hang-saved": "40", "rollcorn-hang-spinday": DAY, "rollcorn-hang-goal": "x", "rollcorn-hang-used": "9", "rollcorn-hang-spins": "9" };
  process.exit(run(function () {
    var ms = 1.8e12, Clock = class extends Date { constructor(a) { if (arguments.length) super(...arguments); else super(); } static now() { return ms; } }, H = harness(BASE, { Date: Clock }), IDS = { field: "cc-field", button: "cc-go", sound: "cc-sound", slots: "cc-spin", full: "cc-full" }; if (!H.els["cc-go"].textContent) H.els["cc-go"].textContent = "Punt";      // as the page has it
    ["cc-go", "cc-sound", "cc-spin"].forEach(function (id) { H.els[id].tagName = "BUTTON"; H.els[id].closest = function (q) { return q === "#game" ? {} : null; }; });
    return {
      cc: H.cc, wait: function (n) { ms += n; }, words: function () { return H.els["cc-go"].textContent; }, hide: function (on) { if (H.document.hidden === on) return; H.document.hidden = on; H.fire("document", "visibilitychange", {}); }, badge: function () { return [960 - 34, 90]; },
      send: function (at, type, more) { var e = Object.assign({ type: type, target: at === "page" ? { tagName: "BODY" } : H.els[IDS[at]] || {}, defaultPrevented: false, preventDefault: function () { this.defaultPrevented = true; } }, more); if (IDS[at]) H.fire(IDS[at], type, e); if (at !== "window") H.fire("document", type, e); H.fire("window", type, e); return e; },
      style: function (at, what) { var own = new RegExp("\\n\\." + IDS[at] + " \\{([^}]*)\\}").exec(CSS)[1], m = new RegExp("(?:^|[\\s;])" + what + ":\\s*([^;]+);").exec(own); return m ? m[1] : what === "user-select" && /\n\.cc-stage \{[^}]*\suser-select: none/.test(CSS) ? "none" : ""; }
    };
  }, function (t) { console.log(t); }) ? 1 : 0);
})();
