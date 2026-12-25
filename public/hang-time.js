// Hang Time: how far can you punt it?
// Point to aim, tap to kick. In the air there is one button: hold it and the ball dives, let go as it hits. It bounces, it is blown up, bounced and kicked on,
// until it rolls dead or somebody catches it. This file is the game round the flight: the kick, the score, power-ups, drills,
// upgrades, sound, the slots and the saves. The flight itself is flight.js, and the 3D picture of it is flight-view.js.
(function () {
  var canvas = document.getElementById("cc-field");
  if (!canvas || !canvas.getContext || !window.RCFlight) return;
  if (window.RCStreet && window.RCStreet.soon) window.RCStreet.soon(["town-gear.js", "crowd", "light-tower", "childrens-hospital"]);      // what stands on every field and the people round it: on their way while this file sets the game up
  var ctx = canvas.getContext("2d");
  var btn = document.getElementById("cc-go");
  var statusEl = document.getElementById("cc-status");
  var scoreEl = document.getElementById("cc-score");
  var bestEl = document.getElementById("cc-best");
  var kernEl = document.getElementById("cc-kernels");
  var potEl = document.getElementById("cc-pot");
  var ballsEl = document.getElementById("cc-balls");
  var soundBtn = document.getElementById("cc-sound");
  var shareBtn = document.getElementById("cc-share");
  var spinBtn = document.getElementById("cc-spin");
  var keepBtn = document.getElementById("cc-keep");
  var doubleBtn = document.getElementById("cc-double");
  var typeEl = document.getElementById("cc-type");
  var goalEl = document.getElementById("cc-goal"), earEl = {};   // the cob still fills; it is just no longer on the board
  var nemEl = document.getElementById("cc-nemesis");
  var mandala = document.getElementById("cc-mandala");
  var mandalaNote = document.getElementById("cc-mandala-note");
  var saveBtn = document.getElementById("cc-save");
  // Whether the player's last move was on the keyboard. A list of buttons that is rebuilt gives focus back
  // only then: after a mouse click it would drag the page down to the list, and hand the next press of
  // Space to a button the player is no longer looking at.
  var keyed = false;
  window.addEventListener("keydown", function (e) { if (e.key === "Tab" || e.key === "Enter" || e.key === " ") keyed = true; }, true);
  window.addEventListener("pointerdown", function () { keyed = false; }, true);

  var GOLD = "#FFCD00", INK = "#000", TURF = "#3FA34D", RED = "#D7261E";
  var DISPLAY = '"Antonio", "Roboto Condensed", "Arial Narrow", sans-serif';
  var LABEL = '"Roboto Condensed", "Arial Narrow", sans-serif';
  // What the game says when a punt comes down. It is always on the player's side.
  var KIND = ["Good try. You have another one in you.", "Nice effort. Shake it off.", "That is how you learn the angle.",
              "Every punt teaches you something.", "You are getting the feel of it.", "Good kick. Go again."];
  var BALLS = [
    { id: "football", name: "Game ball", perk: "flies true", need: 0 },        // the ids are what saves hold, so they stay as they were
    { id: "popcorn", name: "Whiteout", perk: "bounces higher", need: 30 },
    { id: "cob", name: "Black and gold", perk: "finds boosts easier", need: 100 },
    { id: "gold", name: "Gold ball", perk: "earns more corn", need: 250 },
    { id: "pig", name: "Blackout", perk: "rolls farther", need: 500 },
    { id: "dog", name: "Night light", perk: "stays on fire longer", need: 1000 }
  ];

  // Everything is drawn on a field 480 units tall; the width follows the screen.
  var VH = 480;
  var SPIN = 1.5;                                      // seconds each spin of the slots takes
  var W = 960, H = 480, U = 1, DPR = 1, VW = 960;

  function load(key) { try { var v = Number(localStorage.getItem(key)); return isFinite(v) && v > 0 ? v : 0; } catch (e) { return 0; } }
  function loadText(key) { try { return localStorage.getItem(key) || ""; } catch (e) { return ""; } }
  function save(key, v) { try { localStorage.setItem(key, String(v)); } catch (e) {} }
  var best = load("rollcorn-hang-best");               // longest hang time, in seconds
  var BEST_KEY = "rollcorn-hang-bestyards2";           // where the longest punt under these rules is kept: named here and nowhere else
  var bestPts = load(BEST_KEY);       // the longest punt under these rules, in yards
  var bestOld = load("rollcorn-hang-bestyards");       // the record from before the new rules: shown beside it, never changed (the points of the earlier games stay in their own save, unread)
  var bank = load("rollcorn-hang-kernels");            // kernels picked up so far
  var earned = load("rollcorn-hang-earned") || bank;   // the count that unlocks balls
  var pot = load("rollcorn-hang-pot") || 75;           // the slots jackpot (it starts at SLOTS.jackpotSeed): a share of every spin goes into it
  var ballId = loadText("rollcorn-hang-ball") || "football";
  var muted = load("rollcorn-coffin-muted") === 1;
  var COB = 40;                                        // kernels it takes to fill the ear in the corner
  var cob = load("rollcorn-hang-cob");                 // over COB only in a save from before every full ear was paid: the block below pays them
  // A win left waiting when the page was put out of sight is noted under the page's own name, in case
  // the browser drops the page before the player is back: then the next page to load pays it, as Keep
  // would. Each page writes and clears only its own entry, so two tabs never erase each other's win.
  var PAGE = Math.random().toString(36).slice(2, 10);
  function notes() {
    var t = loadText("rollcorn-hang-owed"), n = {};
    try { n = JSON.parse(t || "{}"); } catch (e) { n = {}; }
    if (typeof n === "number") n = { old: n };            // the shape an earlier version wrote: one number
    return n && typeof n === "object" && !Array.isArray(n) ? n : {};
  }
  function note(amount) {                                // this page's entry: set it, or clear it with 0
    var n = notes();
    if (amount > 0) n[PAGE] = amount; else delete n[PAGE];
    try { localStorage.setItem("rollcorn-hang-owed", JSON.stringify(n)); } catch (e) {}
  }
  function noted() { return Number(notes()[PAGE]) || 0; }
  (function () {                                       // the wins of pages the browser dropped: paid as Keep pays them
    var n = notes(), owed = 0;
    for (var k in n) { var v = Number(n[k]); if (isFinite(v) && v > 0) owed += Math.floor(v); }
    if (!(owed < 1e6)) owed = 0; if (!(cob < 1e6)) cob = 0; if (!owed && cob < COB) return;      // a damaged save is not counted out ear by ear: the page would stand still for ever
    bank += owed; earned += owed; cob += owed;
    while (cob >= COB) { cob -= COB; bank += 50; earned += 50; }      // the ear fills as it would have
    save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned); save("rollcorn-hang-cob", cob); if (owed) save("rollcorn-hang-owed", "{}");
  })();
  var BEAT = 0.3185;                                   // half the time between taps when the ball is held level
  var NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];   // a scale to climb, one kernel at a time
  function dayKey(back) {                              // `back` calendar days ago: a day is not always 24 hours (daylight saving)
    var d = new Date(); d.setDate(d.getDate() - (back || 0));
    return "rollcorn-hang-day-" + d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  (function () {                                       // keys with a date in their name: two months are kept, older ones swept out
    try {
      var old = [], cutoff = Date.now() - 60 * 864e5;
      for (var i = 0; i < localStorage.length; i++) {
        var name = localStorage.key(i), m = /^rollcorn-hang-(?:day|goal|mandala|topday)-(\d+)-(\d+)-(\d+)$/.exec(name || "");
        if (m && new Date(+m[1], +m[2] - 1, +m[3]).getTime() < cutoff) old.push(name);
      }
      old.forEach(function (name) { localStorage.removeItem(name); });
    } catch (e) {}
  })();
  function topKey() { return dayKey(0).replace("-day-", "-topday-"); }
  var topDay = load(topKey());                         // the longest punt of the day. It pays nothing: it is only there to be beaten
  function dayStats(back) {                            // total seconds, punts and best for a day
    var parts = loadText(dayKey(back)).split(",");
    return { sum: Number(parts[0]) || 0, count: Number(parts[1]) || 0, best: Number(parts[2]) || 0 };
  }
  // How each of the last twenty punts was played: enough to say what kind of punter this is,
  // and what keeps bringing them down.
  var hist = [];
  try { hist = JSON.parse(loadText("rollcorn-hang-hist") || "[]"); } catch (e) { hist = []; }
  if (!Array.isArray(hist)) hist = [];
  hist = hist.filter(function (h) { return h && typeof h === "object"; });
  var LEARN = 3, heldEver = load("rollcorn-hang-held"), savedEver = load("rollcorn-hang-saved");      // dives let go of as they hit and last kicks made, ever; how many of each are taught. (A punt with the lesson up counts as half a dive, so the words do not stay for good.)
  // The lines to gain: one at every third of what this player usually punts (the median of the last seven), so the third is a good punt for him, whoever he is.
  // A run of dead punts does not pull them in: never under 0.4 of the best punt by these rules (a record from before them does not count).
  function bestNow() { return load("rollcorn-hang-bestyards2"); }
  function lineEvery() {
    var d = hist.slice(-7).map(function (q) { return q.d; }).filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    return !d.length ? 200 : clamp(Math.round(Math.max(d[Math.floor(d.length / 2)], 0.4 * bestNow()) / 30) * 10, 110, 1200);
  }
  var typeWait = 0;                                    // punts in a row that have read as a different type
  var ptype = loadText("rollcorn-hang-type");          // the punter's type, once ten punts are in
  var nem = loadText("rollcorn-hang-nem");             // their nemesis: what downs them most
  var nemFree = load("rollcorn-hang-nemfree");         // punts in a row not lost to it
  var CAUSES = {
    "Caught by the returner": { code: "R", name: "the returner", color: "#8A1F1F" },
    "Rolled dead": { code: "G", name: "the grass", color: "#1F6B34" },
    "Hit the camera tower": { code: "C", name: "the camera tower", color: "#8E959C" },      // the rest are from earlier versions: today's picture may still hold one
    "Flag on the play": { code: "W", name: "the flags", color: "#FFD400" },
    "Hit by their punt": { code: "K", name: "their punts", color: "#8B4A1E" },
    "Hit the sky cam": { code: "M", name: "the sky cam", color: "#2B2F36" },
    "Landed on the bench": { code: "H", name: "the bench", color: "#3D6FB5" }
  };
  if (nem && nem !== "R") { nem = ""; nemFree = 0; }   // an obstacle that no longer exists
  function causeOf(code) { for (var k in CAUSES) if (CAUSES[k].code === code) return CAUSES[k]; return null; }
  hist.forEach(function (h) { if (h.c !== "-" && !causeOf(h.c)) h.c = "-"; });   // a cause that no longer exists (the old storm, "S") can never be the nemesis
  var TYPES = {
    gambler: ["The Gambler", "You find the popcorn carts."],
    steady: ["The Steady Hand", "You pick your moments."],
    storm: ["The High Flyer", "You like it up where the air is thin."],
    low: ["The Low Flyer", "You skim the grass."],
    collector: ["The Collector", "You do not leave corn behind."],
    natural: ["The Natural", "You play it as it comes."]
  };
  if (!Object.prototype.hasOwnProperty.call(TYPES, ptype)) ptype = "";   // a type this build does not know
  // read the last ten punts and pick the trait that stands out most
  function readType() {
    var last = hist.slice(-10);
    if (last.length < 10) return "";
    var seen = 0, taken = 0, y = 0, cv = 0, cvN = 0, kern = 0, secs = 0;
    last.forEach(function (h) { seen += h.bs; taken += h.bt; y += h.y; kern += h.k; secs += h.t; if (h.cv >= 0) { cv += h.cv; cvN++; } });
    var scores = {
      gambler: seen >= 4 ? (taken / seen - 0.4) / 0.3 : -1,
      steady: cvN >= 4 ? (0.34 - cv / cvN) / 0.1 : -1,
      storm: (256 - y / last.length) / 8,
      low: (y / last.length - 268) / 8,
      collector: -1
    };
    var pick = "natural", top = 0.5;
    for (var k in scores) if (scores[k] > top) { top = scores[k]; pick = k; }
    return pick;
  }
  var punts = 0;                                       // punts this visit
  var lastPts = 0;                                     // what the punt before this one scored, this visit
  var doubleNext = load("rollcorn-hang-next2x") === 1; // won on the slots: the next punt is kicked with a bigger leg

  var COARSE = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);              // a finger, not a mouse
  var CALM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);  // the player asked for less motion
  var S = null;                                        // the current punt
  var now = 0, shake = 0, flash = 0, cheerAt = -9, cheerK = 1;
  function cheer(k) { if (k >= cheerK * clamp(1 - (now - cheerAt) / 2.2, 0, 1)) { cheerK = k; cheerAt = now; } }      // how big the moment was, 0 to 1: a small one never talks over a big one
  var particles = [], stars = [];
  (function () {
    for (var st = 0; st < 90; st++) stars.push({ x: Math.random(), y: Math.random() * 0.4, r: 0.6 + Math.random() * 1.2, p: Math.random() * 6 });
  })();

  // The flight (flight.js): where the ball is and what is ahead of it. It reports what happens to happened().
  var fly = new window.RCFlight.Flight(function (what, d) { happened(what, d); }, function () { return Math.random(); });

  // A new field, dealt once: what shows at the tee is what is punted into. What has been built decides what is on it, so that is set first.
  function deal() {
    fly.up = { leg: perk(0), hop: perk(1), cart: perk(2), punter: perk(3), turf: perk(4) }; fly.every = lineEvery(); fly.flat = hist.length ? undefined : 0; fly.ember = ballId === "dog" ? 3 : 0;
    fly.ease = ROOKIE ? (mercyNext || shortRun() ? Math.max(rookieAt(played), 0.6) : rookieAt(played)) : 0; fly.reset();
  }
  function reset(keep) {
    S = { phase: "intro", t: 0, dist: 0, speed: 0, got: 0, wait: 0, freeze: 0, shield: false, safe: 0, pts: 0, superT: 0, bestPtsWas: bestPts, kick: "",
          passedBest: false, newBest: false, unlocked: "", cause: "", kind: "", ySum: 0, typeLine: "", beat: false, rw: 1, dreamAt: 0, dreaming: 0,
          combo: 0, sq: 0, mo: 0, hotT: 0, hot: 0, newSpins: 0, q: 0, sceneQ: 0, beatT: 0, beatN: 0, fire: false, fires: 0, back: null, wind: 0, vortex: 0, burn: 0, locks: 0, used: 0,
          boosts: 0, kicks: 0, carts: 0, tramps: 0, blimps: 0, fired: 0, rides: 0, drums: 0, shows: 0, dived: 0, sweets: 0, places: 0, bars: 0, place: "bowl", aim: null, teach: false, trucks: 0, closes: 0, chainMax: 0, perfect: 0, earn: 0, again: 0,
          landings: 0, struck: 0, dead: 0, hitAt: -9, light: null, gains: 0, lineAt: -9, lastWas: hist.length ? hist[hist.length - 1].d || 0 : 0, saves: 0, hurry: false, no: -9 };
    if (!keep || fly.t > 0 || fly.flying) deal();
  }

  // ---------- sound: a few synthesized blips, no files ----------

  var QUIET = false;                                   // only the tests set this: millions of pulls, with no confetti or scoreboard to draw
  var AC = null, wokeAt = -1e9;
  function audio() {
    if (muted) return null;
    if (!AC) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try { AC = new Ctor(); } catch (e) { return null; }
    }
    return AC;
  }
  // A browser only lets sound start from a real press. A phone counts the finger lifting, not landing, so
  // this is asked on every kind of press; until it takes, sounds are dropped, not saved up to play at once.
  function wake() {
    var ac = audio();
    if (ac && ac.state !== "running") { wokeAt = Date.now(); try { ac.resume(); } catch (e) {} }
  }
  ["pointerup", "touchend", "click", "keydown"].forEach(function (type) { window.addEventListener(type, wake, { passive: true }); });
  function ready(ac) { return !!ac && (ac.state === "running" || Date.now() - wokeAt < 400); }   // a press just asked: the sound is a moment away
  function tone(freq, dur, type, vol, slide, delay) {
    var ac = audio(); if (!ready(ac)) return;
    var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master(ac));
    o.start(t); o.stop(t + dur + 0.02);
  }
  // Everything heard goes out one way, through a limiter: however much lands at once, it never breaks up.
  var out = null;
  function master(ac) {
    if (out) return out;
    out = ac.createGain(); out.gain.value = 0.8; if (!ac.createDynamicsCompressor) { out.connect(ac.destination); return out; }
    var c = ac.createDynamicsCompressor(), trim = ac.createGain(), soft = ac.createWaveShaper(), curve = new Float32Array(1025), i;
    c.threshold.value = -12; c.knee.value = 6; c.ratio.value = 12; c.attack.value = 0.002; c.release.value = 0.12;
    for (i = 0; i < 1025; i++) curve[i] = Math.tanh(3 * (i / 512 - 1));      // what still gets past it is rounded off, never cut
    soft.curve = curve; trim.gain.value = 0.5 / 3;         // a browser's compressor turns everything up by about 6 dB: this turns it back down
    out.connect(c); c.connect(trim); trim.connect(soft); soft.connect(ac.destination); return out;
  }
  // The way out is shut while the sound is off, the game is paused or the tab is out of sight: what was still ringing stops with it.
  var shut = false;
  function door() {
    var v = !!(muted || paused || document.hidden); if (!out || v === shut) return; shut = v;
    if (out.gain.setTargetAtTime) out.gain.setTargetAtTime(v ? 0 : 0.8, AC.currentTime, 0.012); else out.gain.value = v ? 0 : 0.8;
  }
  // A level on its way to v, most of the way there in `secs`: one that jumps is a click.
  function glide(p, v, secs, at) { if (p.setTargetAtTime) p.setTargetAtTime(v, at || AC.currentTime, secs); else p.value = v; }
  // Everybody in the stands is heard through one gate. A blow pushes it to for a tenth of a second, so that it is heard over them, and they come in after it.
  var stands = null, ducked = { k: 0, at: -9 };
  function seats(ac) { if (!stands) { stands = ac.createGain(); stands.connect(master(ac)); } return stands; }
  function duck(k) {
    var p = stands && stands.gain; if (!p || !p.setTargetAtTime || k <= ducked.k * clamp(1 - (now - ducked.at) / 0.25, 0, 1)) return;
    ducked = { k: k, at: now }; if (p.cancelScheduledValues) p.cancelScheduledValues(AC.currentTime); glide(p, 1 - 0.75 * k, 0.005); glide(p, 1, 0.14, AC.currentTime + 0.10);
  }
  // The same sound asked for twice in one instant is heard once, as loud as the louder of the two. secs: one that goes on sounding for a while is only topped up, by as much as has died away.
  var lately = {};
  function once(k, vol, secs) { var q = lately[k], ago = q ? now - q.at : 9, had = !q ? 0 : ago < 0.05 ? q.vol : secs ? q.vol * clamp(1 - ago / secs, 0, 1) : 0; if (vol <= had) return 0; lately[k] = { at: now, vol: vol }; return vol - had; }
  // Noise through a filter that slides from f0 to f1: air, turf, skin, a scrape. With `swell` it grows to the end and stops there, as something coming does: from nothing, or from that share of its volume.
  var hiss = null;
  function white(ac) { if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = hiss.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return hiss; }
  function noise(type, f0, f1, q, vol, dur, delay, swell) {
    var ac = audio(); if (!ready(ac)) return; white(ac);
    var t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = hiss; s.loop = true; f.type = type; if (f.Q) f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(swell ? (swell === true ? 0.001 : swell * vol) : vol, t); g.gain.exponentialRampToValueAtTime(swell ? vol : 0.001, t + dur); if (swell) g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.018);
    s.connect(f); f.connect(g); g.connect(master(ac)); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02);
  }
  // A blow, by how hard it was (0 to 1) and what it was on: a click, the leather, some weight under it, and then the thing itself.
  function impact(e, on) {
    var r = 0.94 + 0.12 * Math.random(), boot = on === "boot" || on === "leg"; duck(e); if (on === "leg") e *= 0.64;      // the brightness is a boot's, and a strike's (strikeNote): a landing nobody struck is a plain thump
    noise("highpass", 2200 * r, 0, 0.7, boot ? 0.05 + 0.95 * e : 0.02 + 0.16 * e, 0.014 + 0.026 * e);
    if (boot) tone(lerp(210, 150, e) * r, lerp(0.07, 0.17, e), "sine", 0.05 + 0.55 * e, 62 * r); else tone(lerp(400, 320, e) * r, lerp(0.06, 0.12, e), "sine", 0.03 + 0.26 * e, 90 * r);
    if (e > 0.35) tone(62 * r, boot ? 0.16 + 0.24 * e : 0.20, "sine", (boot ? 0.60 : 0.30) * e * e, 34);
    if (on === "grass") { noise("lowpass", 1300, 300, 0.7, 0.06 + 0.32 * e, 0.09 + 0.08 * e); noise("bandpass", 2600, 1400, 0.8, 0.02 + 0.08 * e, 0.10 + 0.10 * e, 0.012); }
    else if (on === "tramp") { tone(210 * r, 0.20, "sine", 0.08 + 0.16 * e, 92); noise("bandpass", 950, 420, 0.8, 0.08 + 0.30 * e, 0.09); [0.035, 0.080, 0.135].forEach(function (d, i) { noise("bandpass", 3400 - 500 * i, 0, 5, (0.08 + 0.16 * e) * (1 - 0.3 * i), 0.030, d); }); }      // the canvas, and then its springs
    else if (on === "skin") { tone(150 * r, 0.30, "sine", 0.10 + 0.18 * e, 84); noise("lowpass", 760, 190, 1.4, 0.12 + 0.34 * e, 0.20); }
    else if (on === "metal") { [1240, 1873, 2710].forEach(function (f, i) { tone(f * r, 0.26 - 0.06 * i, "sine", 0.03 + 0.09 * e); }); noise("bandpass", 1500, 500, 1.2, 0.12 + 0.26 * e, 0.10); }
    else if (on === "body") { noise("lowpass", 900, 220, 0.8, 0.14 + 0.38 * e, 0.12 + 0.05 * e); noise("bandpass", 1600, 0, 2.5, 0.08 + 0.18 * e, 0.030); }
    else if (boot) { noise("bandpass", 1150, 420, 1.4, 0.22 + 0.75 * e, 0.045 + 0.03 * e); tone(128 * r, 0.13, "sine", 0.35 * e, 52); }
    else if (on === "mud") { noise("lowpass", 640, 110, 1.6, 0.35 + 0.50 * e, 0.20 + 0.08 * e); tone(92 * r, 0.24, "sine", 0.30, 34); }
  }
  var thudBuf = null;                                  // the burst of noise every thud plays, made once
  function thud(vol) {
    var ac = audio(); if (!ready(ac)) return;
    if (!thudBuf) {
      var len = Math.floor(ac.sampleRate * 0.18), d;
      thudBuf = ac.createBuffer(1, len, ac.sampleRate); d = thudBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    var src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 500;
    g.gain.value = vol || 0.4;
    src.buffer = thudBuf; src.connect(f); f.connect(g); g.connect(master(ac)); src.start();
  }
  function roar(vol) {                                 // the crowd: the same noise, slowed right down
    var ac = audio(); if (!ready(ac)) return;
    var up = S.phase === "play" && S.t > 0; vol = vol || 0.5; if (up && vol < 0.85) { mood.stir = Math.max(mood.stir, vol); return; }      // in the run of play the crowd that is always there swells (bedTick): on their feet they are only for a line, a last kick, a fire, the big one
    if (!thudBuf) thud(0.05); if (!(vol = once("roar", up ? 0.5 * vol : vol, up ? 1.6 : 0))) return;
    var src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 850;
    if (src.playbackRate) src.playbackRate.value = 0.1; var t = ac.currentTime + 0.13;      // first the blow, and then the people who saw it
    g.gain.setValueAtTime(0.08 * (vol || 0.5), t); g.gain.exponentialRampToValueAtTime(0.75 * (vol || 0.5), t + 0.16);
    src.buffer = thudBuf; src.connect(f); f.connect(g); g.connect(seats(ac)); src.start(t);
  }
  // A blast: a low drop, and the same noise slowed until it rumbles. In the run of play it is bright only as it goes off, and then a rumble well under the notes and the air of the next dive; the bigger it is, the longer. What still rumbles is not added to: with a landing a second, blasts as long and as bright as the kick's were one endless thunder. whole: the kick's own, all of it.
  function boom(vol, whole) {
    var ac = audio(), k = whole ? 1 : clamp((vol - 0.15) / 0.85, 0, 1), t; if (!ready(ac)) return;
    if (!thudBuf) thud(0.05); if (!(vol = once("boom", vol, 0.7))) return; duck(k); t = ac.currentTime;
    tone(96, lerp(0.22, 0.75, k), "sine", 0.34 * vol, 26); tone(160, 0.16, "triangle", 0.2 * vol, 50);
    var src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 900; if (!whole) { f.frequency.setValueAtTime(lerp(500, 1700, k), t); f.frequency.exponentialRampToValueAtTime(lerp(170, 210, k), t + lerp(0.10, 0.26, k)); } if (src.playbackRate) src.playbackRate.value = lerp(0.70, 0.16, k);
    g.gain.value = 0.9 * vol; src.buffer = thudBuf; src.connect(f); f.connect(g); g.connect(master(ac)); src.start();
  }
  // Under a punt there is always the crowd, which swells when something happens, and the air going past the ball.
  var bed = null;
  function bedMake(ac) {
    var len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), i, low = 0, m, out = {};
    for (i = 0; i < len + 4000; i++) { low = low * 0.92 + (Math.random() * 2 - 1) * 0.08; if (i < len) d[i] = low * 3; else { m = (i - len) / 4000; d[i - len] = d[i - len] * Math.sqrt(m) + low * 3 * Math.sqrt(1 - m); } }      // what follows the end runs into the beginning, so the crowd never catches its breath as the loop comes round
    [["crowd", 700], ["air", 260]].forEach(function (q) { var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = buf; src.loop = true; f.type = "bandpass"; f.frequency.value = q[1]; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(q[0] === "crowd" ? seats(ac) : master(ac)); src.start(); out[q[0]] = { g: g.gain, f: f.frequency, v: 0 }; });
    return out;
  }
  // The air of a dive. It is there the instant the ball is driven down and climbs as it gathers speed, always to the same height as it gets there, so that the moment to let go can be heard coming. It lasts exactly as long as the dive: let go, or land, and it is shut.
  var rush = null;
  function air() {
    var ac = AC, u, t; if (!fly.diving || paused || S.phase !== "play") { if (rush) { glide(rush.g.gain, 0, 0.006); rush.s.stop(ac.currentTime + 0.08); rush = null; } return; }
    if (!rush) {
      if (!ready(ac = audio())) return; t = ac.currentTime; rush = { s: ac.createBufferSource(), f: ac.createBiquadFilter(), g: ac.createGain(), at: now, T: Math.max(0.05, fly.path(false).t) };
      rush.s.buffer = white(ac); rush.s.loop = true; rush.f.type = "bandpass"; if (rush.f.Q) rush.f.Q.value = 1; rush.f.frequency.setValueAtTime(RUSH.f0, t); rush.g.gain.setValueAtTime(0, t); rush.s.connect(rush.f); rush.f.connect(rush.g); rush.g.connect(master(ac)); rush.s.start(t, Math.random() * 0.8);
    }
    u = clamp((now - rush.at) / rush.T, 0, 1); glide(rush.f.frequency, RUSH.f0 * Math.pow(RUSH.f1 / RUSH.f0, u), 0.012); glide(rush.g.gain, lerp(RUSH.v0, RUSH.v1, u * u), 0.008);
  }
  var RUSH = { f0: 460, f1: 2600, v0: 0.38, v1: 0.30 };    // from the pitch and the level it starts at to where it is as the ball hits
  // At the tee they rise and fall with the power meter, as they do before a kickoff, and hush when nobody has played for a while. While the ball dives they hold their breath.
  // Every strike in a row lifts them a little, and higher in the voice; when one is missed they settle again in their own time. stir: what has just happened, 0 to 1, for as long as they talk about it; run: how worked up the run of play has them.
  var mood = { stir: 0, run: 0 };
  function bedOff() { air(); if (bed) bed.crowd.g.value = bed.air.g.value = bed.crowd.v = bed.air.v = 0; }
  function bedTick(dt) {
    door(); air(); var heat = S.phase === "play" ? fly.hot ? 1 : fly.run / 6 : 0; mood.stir = Math.max(0, mood.stir - dt * 0.7); mood.run = lerp(mood.run, heat, Math.min(1, dt * (heat > mood.run ? 3 : 0.9)));
    var live = S.phase === "play" || S.phase === "dead", ac = AC;
    if (muted || !ac || ac.state !== "running") { if (bed) bed.crowd.g.value = bed.air.g.value = bed.crowd.v = bed.air.v = 0; return; }
    if (!bed) { if (!live) return; try { bed = bedMake(ac); } catch (e) { bed = { crowd: { g: {}, f: {}, v: 0 }, air: { g: {}, f: {}, v: 0 } }; } }
    var home = S.phase !== "play" || fly.at(fly.z) === "bowl" ? 1 : loudAt(fly.at(fly.z)), hush = S.phase === "play" ? fly.last ? 0.25 : clamp((Math.abs(fly.vz) + Math.abs(fly.vy)) / 4, 0.35, 1) : 1, c = live && !paused ? 0.035 * home * hush + (0.4 + 0.6 * home) * Math.min(0.20, 0.13 * mood.run + 0.07 * mood.stir + 0.13 * cheerK * clamp(1 - (now - cheerAt) / 2.2, 0, 1)) : ac && inView && teeing() ? (0.05 + 0.16 * Math.pow(gaugeNow(), 3)) * clamp(1 - (now - Math.max(lastInput, teeAt) - 12) / 4, 0, 1) : 0, a = S.phase === "play" && !paused ? 0.11 * clamp((Math.abs(fly.vz) + Math.abs(fly.vy) * 0.3 - 12) / 38, 0, 1) : 0;
    var near = S.phase === "play" && fly.diving ? 0.45 : 1; bed.crowd.v = lerp(bed.crowd.v, c * near, Math.min(1, dt * (near < 1 ? 14 : live ? 4 : 10))); bed.air.v = lerp(bed.air.v, a, Math.min(1, dt * 14));
    bed.crowd.g.value = bed.crowd.v; bed.air.g.value = bed.air.v; bed.air.f.value = 260 + 30 * Math.hypot(fly.vz, fly.vy); if (live) bed.crowd.f.value = 700 + 300 * mood.run;
  }
  function snare(vol, at, bright) {                    // the same noise again, cut short and thin
    var ac = audio(); if (!ready(ac)) return;
    if (!thudBuf) thud(0.05);
    var t = ac.currentTime + (at || 0), src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = bright ? 5200 : 1500;
    if (src.playbackRate) src.playbackRate.value = bright ? 3.2 : 1.9;
    g.gain.value = vol;
    src.buffer = thudBuf; src.connect(f); f.connect(g); g.connect(master(ac)); src.start(t);
  }
  // The drumline. It starts as a bass drum and a rim; the snares join in as the meter fills or the quarters pass, and with
  // momentum up the whole line plays, a low brass figure under it. `len` is one beat, cut into four.
  var CADENCE = ["x..xx.x.", "x.xxx..x", "x..xx.xx", "xxx.x.xx"], BRASS = [98, 98, 123, 147, 98, 98, 82, 73];
  function drumline(n, len, hot, level) {
    var six = len / 4, i, c = CADENCE[(n >> 2) % 4], off = n % 2 ? 4 : 0;
    if (n % 2 === 1) tone(68, 0.13, "sine", hot ? 0.16 : 0.09, 36); else { snare(0.035 + 0.012 * hot, 0, true); if (hot) tone(68, 0.1, "sine", 0.1, 40, six * 2); }
    if (level > 0 || hot) for (i = 0; i < 4; i++) { var hit = c.charAt(off + i) === "x"; if (hit || hot > 2) snare((hit ? 0.075 : 0.028) + 0.012 * hot, i * six); }
    if (hot) { tone(BRASS[n % 8], len * 0.5, "triangle", 0.050 + 0.010 * hot, 0, 0); if (hot > 2) tone(BRASS[n % 8] * 2, len * 0.25, "triangle", 0.035, 0, six * 3); }
  }
  function buzz(ms) {
    // the browser only allows a buzz once the player has really touched the page
    try { if (!muted && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); } catch (e) {}
  }
  var sfx = {
    kick: function () { tone(170, 0.22, "sine", 0.35, 45); thud(0.35); buzz(20); },
    kernel: function (n) { tone(900 + 70 * Math.min(n || 0, 12), 0.09, "triangle", 0.05); },
    note: function (n) { tone(NOTES[Math.min(n, NOTES.length) - 1] || NOTES[0], 0.14, "triangle", 0.07); },
    power: function () { tone(587, 0.12, "triangle", 0.12, 880); tone(1175, 0.35, "sine", 0.08, 0, 0.09); },
    saved: function () { tone(220, 0.25, "square", 0.1, 660); thud(0.4); buzz(60); },
    gate: function () { cheer(1); if (!once("gate", 1)) return; roar(1); [196, 294, 392, 494].forEach(function (f, i) { tone(f, 0.7, "triangle", 0.09, 0, i * 0.03); }); buzz(40); },      // the band, all at once
    truck: function (n) { thud(0.75); roar(0.25 + 0.05 * n); tone(110, 0.22, "square", 0.12, 42); tone(NOTES[Math.min(n, 9)], 0.2, "triangle", 0.13, NOTES[Math.min(n, 9)] * 1.5, 0.03); buzz(35); },
    drill: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.16, "triangle", 0.12, 0, i * 0.06); }); buzz([20, 40, 20]); },
    mark: function () { tone(523, 0.12, "triangle", 0.14); tone(784, 0.18, "triangle", 0.14, 0, 0.1); },
    hit: function () { impact(0.55, "body"); buzz(40); },
    over: function () { [392, 330, 262].forEach(function (f, i) { tone(f, 0.26, "triangle", 0.12, 0, i * 0.15); }); }
  };

  // the machine's own voice: a lever, ticking reels, a bell for each stop, coins for a win
  var slotSfx = {
    lever: function (dragged) { thud(0.22); tone(150, 0.2, "sawtooth", 0.045, 70); if (!dragged) for (var i = 0; i < 5; i++) tone(1500 - i * 90, 0.014, "square", 0.03, 0, 0.04 + i * 0.03); buzz(12); },
    tick: function (n, rising) { tone(rising ? 520 + rising * 620 : 700 + (n % 3) * 55, 0.022, "triangle", rising ? 0.05 : 0.028); },
    stop: function (i) { var f = [392, 494, 587][i] || 587; tone(f, 0.18, "triangle", 0.13); tone(f * 2, 0.1, "sine", 0.05); thud(0.18); buzz(10); },
    coins: function (n, from) { for (var i = 0; i < n; i++) tone((i % 2 ? 1568 : 1319) * (1 + (i % 5) * 0.03), 0.08, "triangle", 0.07, 0, (from || 0) + i * 0.065); },
    small: function (at) { tone(659, 0.1, "triangle", 0.08, 0, at); tone(784, 0.14, "triangle", 0.08, 0, at + 0.06); },
    win: function (big, at) { if (big) roar(0.3); [523, 659, 784].forEach(function (f, i) { tone(f, 0.14, "triangle", 0.12, 0, at + i * 0.06); }); if (big) tone(1047, 0.3, "triangle", 0.12, 0, at + 0.2); },
    coin: function (k) { tone((k % 2 ? 1568 : 1319) * (1 + (k % 5) * 0.03), 0.08, "triangle", 0.07); },
    boost: function (at, quiet) { at = at || 0; tone(330, 0.32, "square", 0.05, 1320, at); [659, 831, 988, 1319].forEach(function (f, i) { tone(f, 0.16, "triangle", 0.11, 0, at + 0.26 + i * 0.07); }); tone(1319, 0.5, "sine", 0.06, 0, at + 0.56); if (!quiet) buzz(40); },
    jackpot: function (at) { roar(0.5); [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.2, "triangle", 0.15, 0, at + i * 0.09); }); },
    bell: function () { tone(1047, 0.9, "sine", 0.08); },
    token: function () { tone(1319, 0.07, "triangle", 0.1); tone(1976, 0.18, "triangle", 0.1, 0, 0.07); buzz(15); },
    land: function (n, climb) { tone(climb ? 1400 + 30 * n : 1400 + (n % 6) * 90, 0.035, "triangle", 0.045); },
    keep: function () { tone(1568, 0.06, "square", 0.045); tone(2093, 0.3, "triangle", 0.09, 0, 0.07); slotSfx.coins(3, 0.12); },
    doubled: function (n, at) { var k = Math.pow(2, n / 6); [523, 659, 784, 1047].forEach(function (f, i) { tone(f * k, 0.16, "triangle", 0.13, 0, at + i * 0.06); }); }
  };

  // ---------- layout ----------

  var sized = "", SHAPE = 0.54;                                 // how tall the field is for its width
  var stage = document.getElementById("cc-stage"), bar = document.getElementById("cc-controls"), leftAt = -1e9, fullBtn = document.getElementById("cc-full"), full = false;
  function resize() {
    var w = canvas.clientWidth || 960;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Never under 400 tall unless the window is too short to show the Punt button under it
    // (226 is the room the stylesheet allows for everything else: style.css, .cc-field).
    var floor = Math.min(400, Math.max(320, window.innerHeight - 226));
    var h = Math.round(w < 620 ? Math.min(w * 1.15, 560) : Math.max(floor, Math.min(w * SHAPE, window.innerHeight - 226)));
    if (full) h = Math.max(200, window.innerHeight - (bar.offsetHeight || 0));      // the whole window, less the buttons under it
    else
    // a phone on its side, or a short window: the whole field has to fit. (Upright, a phone's toolbar comes and goes; that is no reason to resize.)
    if (window.innerWidth > window.innerHeight) h = Math.min(h, Math.max(280, window.innerHeight - 70));
    if (sized === w + "x" + h + "x" + dpr) return;               // a phone's address bar sliding away is no reason to start over
    if (sized && S && S.phase === "play") pause();               // the ball's place on the field moves with the width: give the player a beat
    sized = w + "x" + h + "x" + dpr;
    W = w; H = h; DPR = dpr;
    canvas.style.height = H + "px";
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    U = H / VH;
    VW = W / U;
    ctx.setTransform(dpr * U, 0, 0, dpr * U, 0, 0);
    if (view) view.resize(canvas.width, canvas.height);     // the 3D picture is as sharp as the screen it is on
  }
  // Full screen: the stage covers the window at once, and the browser gives it the whole display where it can (an iPhone cannot).
  function setFull(on) {
    if (full === on) return; if (!on) leftAt = Date.now();
    full = on; stage.classList.toggle("is-full", on); document.documentElement.classList.toggle("has-full", on);
    fullBtn.textContent = on ? (window.innerWidth < 620 ? "Exit" : "Exit full screen") : "Full screen"; if (on) fullBtn.setAttribute("aria-label", "Exit full screen"); else if (fullBtn.removeAttribute) fullBtn.removeAttribute("aria-label");
    if (on && stage.requestFullscreen) { var p = stage.requestFullscreen(); if (p && p.catch) p.catch(function () {}); }
    else if (!on && document.fullscreenElement) document.exitFullscreen();
    resize();
  }
  fullBtn.addEventListener("click", function () { setFull(!full); fullBtn.blur(); });
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement) setFull(false); else resize(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && full) setFull(false); });
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) {
    var out = "#";
    for (var i = 1; i < 7; i += 2) {
      var v = Math.round(lerp(parseInt(a.substr(i, 2), 16), parseInt(b.substr(i, 2), 16), clamp(t, 0, 1)));
      out += (v < 16 ? "0" : "") + v.toString(16);
    }
    return out;
  }

  // ---------- the punt ----------

  // The kick: point to aim, and one tap kicks it. The angle stays where it was put; the power sweeps up and back about once a
  // second and a half, with a gold band near the top for a perfect one.
  var ANGLE = { least: 12, most: 78 }, aimDeg = clamp(load("rollcorn-hang-angle") || 45, ANGLE.least, ANGLE.most), teeAt = 0, SWING = 0.13, wt = 5.1;      // SWING: from the tap to the foot meeting the ball. wt: the world's own clock, which stands still for an instant when something is hit. It starts at the moment the still pictures were taken at (SHOTS), one at which the man at the tee and the camera are all but at rest
  function angleNow() { return aimDeg; }
  function aimAt(deg) { lastInput = now; aimDeg = clamp(deg, ANGLE.least, ANGLE.most); }
  function teeing() { return !paused && (S.phase === "intro" || (S.phase === "over" && S.rw >= 1)) && !slotVisible(); }
  var SWEET = 0.86;
  // A soft start for new players, the same idea as the lucky start on the slots: the first punts are
  // kinder (a wider sweet spot, a slower ball, more room, a helmet), easing to the normal game by punt twelve.
  var ROOKIE = { until: 30, helmets: 3 };
  var played = Math.max(load("rollcorn-hang-played"), hist.length);
  function rookieAt(n) { return clamp(1 - n / ROOKIE.until, 0, 1); }
  function sweetHalf() { return 0.07 + 0.08 * rookieAt(played); }
  var press = null, TAP = 0.4;                           // a finger on the glass at the tee, and when it landed. The power stands still under it for as long as it can still be a tap, and then goes on from there: from then on it is the lifting that kicks, with the power it shows
  function gaugeNow() { return 0.5 - 0.5 * Math.cos((now - teeAt - (press ? Math.min(TAP, now - press.at) : 0)) * 3.4); }
  function goOn() { if (press) teeAt += Math.min(TAP, now - press.at); press = null; }
  var BLOW = { least: 10, most: 95 };
  // Everything the ball hits answers in the same way, in proportion to how hard it was. dv: how much the blow changed its speed, yards a
  // second; ny, nz: the way out of what it hit, up and downfield; sink: how far that gives, in yards. The picture stands still for an instant, two frames or three: a hit is felt, not watched.
  function blow(dv, ny, nz, sink, most, on) {
    var e = clamp((dv - BLOW.least) / (BLOW.most - BLOW.least), 0, 1); S.sq = Math.max(S.sq, 0.25 + 0.75 * e); S.sqn = [0, ny, nz]; if (on) impact(e, on); if (e <= 0 || CALM) return e;
    S.freeze = S.stop = Math.max(S.freeze > 0 ? S.freeze : 0, 0.008 + ((most || 0.034) - 0.008) * e); if (S.freeze < 0.020) S.freeze = S.stop = 0; S.sink = sink || 0;
    shake = Math.max(shake, 2 + 10 * e); punch(0.15 + 0.85 * e); if (view && view.knock) view.knock(ny, nz, 0.022 * e); return e;
  }
  function force() { return 1.55 * Math.hypot(fly.vy - fly.wasY, fly.vz - fly.wasZ); }
  function punch(k, roll, lead) { if (view && !CALM) view.kick(k, roll || 0, lead || 0); }      // lead: how many yards the ball leaps ahead of the camera
  // Nothing is written on the field while the ball is up. Only the first lessons have words, in their one place on the
  // scoreboard; everything else is told by light and sound.

  var MARK = 500;                                        // every so many yards the sky moves on. Nothing is paid for it
  // Past a line to gain. It pays a spin, banked when the punt is over; every third line pays a golden one, there and then.
  function gained(d) {
    var gold = d.n % 3 === 0; S.gains = d.n; S.lineAt = now; cheer(gold ? 1 : 0.75); if (gold) goldSpin();
    tone(196, 0.5, "triangle", 0.09); tone(294, 0.6, "triangle", 0.09, 0, 0.05); if (gold) tone(392, 0.9, "triangle", 0.09, 0, 0.10); roar(gold ? 1 : 0.9); buzz(gold ? [30, 30, 60] : 25); flyLabel(); volley(gold ? 3 : 1, gold); punch(gold ? 0.7 : 0.4); shake = Math.max(shake, gold ? 7 : 3);
  }
  // Shells over the town for a line, more of them and gold for a golden one and for a new best.
  var volleys = [];
  function volley(n, gold) { for (var i = 0; i < n; i++) volleys.push({ t: 0.05 + i * 0.16, gold: gold }); }
  function volleyTick(dt) {
    for (var i = volleys.length - 1; i >= 0; i--) { var q = volleys[i]; q.t -= dt; if (q.t > 0) continue; volleys.splice(i, 1); if (S.phase !== "play") continue; if (view) view.burst(0, 0, fly.z, CALM ? 0.35 : 0.5, q.gold ? [2.4, 1.35, 0.22] : [1.9, 1.22, 0.48], fly.vz); boom(q.gold ? 0.35 : 0.2); noise("highpass", 3200, 0, 0.7, 0.10, 0.35, 0.06); }
  }
  // Corn is paid by the yard, when the ball comes to rest. Spins are too, inside one punt, and each takes more than the last.
  function cornFor(pts) { return Math.floor(pts / 15 * (ballId === "gold" ? 1.4 : 1)); }
  function spinsFor(lines) { return lines - Math.floor(lines / 3); }
  var xp = load("rollcorn-hang-xp");
  function levelNeed(n) { return 300 * n * (n + 1) / 2; }                 // total yards to finish level n: 300, 900, 1800, 3000 ...
  function levelOf(v) { var n = Math.max(1, Math.floor(Math.sqrt((v > 0 ? v : 0) / 150 + 0.25) - 1.5)); if (n < 1e7) while (v >= levelNeed(n)) n++; return n; }
  // The nearest thing this punt just missed, if it was close: that is the reason to go again.
  function linesOf(far) { for (var a = [0], n = 1; a[Math.max(0, n - 2)] < far; n++) a.push(fly.lineAt ? fly.lineAt(n) : n * fly.every); return a; }      // where the lines of this punt stood, for the board: the next field has others
  function nearMiss() {
    var near = null, d = Math.ceil(fly.line - S.pts);
    if (d > 0 && d < Math.min(60, fly.gap(S.gains) * 0.12)) near = { text: d + (d === 1 ? " yard" : " yards") + " short of " + ((S.gains + 1) % 3 ? "the next line" : "a golden spin") };      // only when it is so: the line was there, and that is how far off it was
    return near ? near.text : "";
  }
  // Every punt stands on its own: no lives, no games, straight on to the next. A second kick, won on the slots, waits here, two at
  // most: when the ball stops, a punter steps up to it and sends it on from where it lies.
  var spare = Math.min(2, load("rollcorn-hang-extra")), trio = [];
  var gameFeed = 0, gameSpins = 0, gameGolds = 0;      // what the punts since the machine was last open have put into it: corn in the jackpot, spins, golden spins
  function again(e) {
    spare -= 1; save("rollcorn-hang-extra", spare); if (e.o) { e.o.done = true; e.o.t = 9; fly.fling(e.o); }
    S.again = S.againFull = 0.62; S.againO = fly.stepUp(); S.sq = 0.4; roar(0.6); buzz([20, 30, 20]);
  }
  // One power-up in the hand at a time. A slot win puts it in the pocket; a tap
  // uses it, whenever the player chooses, while the ball is up. A good run on the
  // machine is never wasted: up to two more wait on the sideline, and the next steps up once the hand is free.
  var KIT = 3;
  var kit0 = loadText("rollcorn-hang-kit").replace(/[^HSBPUT]/g, "").slice(0, KIT);
  var pocket = kit0.charAt(0), rack = kit0.slice(1).split("");
  function kitSave() { save("rollcorn-hang-kit", pocket + rack.join("")); }
  function gain(code) {                                // where it went: 1 the hand, 2 or 3 the sideline, 0 no room
    var at = 0;
    if (!pocket) { pocket = code; at = 1; }
    else if (rack.length < KIT - 1) { rack.push(code); at = rack.length + 1; }
    if (at) { arrange(); kitSave(); }
    return at;
  }
  function stepUp() { if (!pocket && rack.length) { pocket = rack.shift(); kitSave(); return true; } return false; }
  // The six. Each one is a single press while the ball is up.
  //   T tailwind: a few seconds of wind behind the ball, in the air and along the grass
  //   S afterburner: a rocket: straight on, fast, through whatever is in the way
  //   B shockwave: a ring that flattens every returner and sled ahead
  //   U lock-on: the ball dives straight onto the next thing that will send it on
  //   P vortex: corn from all over spirals in
  //   H rewind: not pressed. The catch that would have ended the punt is taken back
  // Two alike in a row go together as one charged one.
  var POWERS = { H: "REWIND", S: "AFTERBURNER", B: "SHOCKWAVE", P: "VORTEX", U: "LOCK-ON", T: "TAILWIND" };
  var TINT = { H: "#B7A4FF", S: "#FF8A2B", B: "#F3F6FA", P: "#FFCD00", U: "#FF5A48", T: "#74D4FF" };
  var PW = { wind: 7, burn: 3.3, vortex: 11, charged: 1.6 };
  var usedEver = load("rollcorn-hang-used"), divedEver = load("rollcorn-hang-dived");       // power-ups used, and dives landed, ever
  function arrange() { if (pocket === "H" || !pocket) for (var i = 0; i < rack.length; i++) if (rack[i] !== "H") { var h = pocket; pocket = rack[i]; if (h) rack[i] = h; else rack.splice(i, 1); break; } }   // a rewind waits behind: the hand holds one that can be pressed
  function hasRewind() { return S.shield || pocket === "H" || rack.indexOf("H") >= 0; }
  function usePower() {
    if (S.phase !== "play" || !pocket || pocket === "H" || paused || S.back || S.swing > 0 || fly.touch || fly.last && fly.last.o) return;
    if (pocket === "U" && !fly.home()) return;            // nothing in sight to lock on to: it is not spent
    var code = pocket, two = rack[0] === code, k = two ? PW.charged : 1, i; pocket = ""; if (two) rack.shift();
    stepUp(); arrange(); S.steppedAt = now; kitSave();
    usedEver += 1; save("rollcorn-hang-used", usedEver); S.used = (S.used || 0) + 1;
    S.powAt = now; S.powC = TINT[code];
    if (code === "T") { S.wind = S.windFull = PW.wind * k; tone(210, 1.1, "sine", 0.10, 520); tone(330, 1.3, "triangle", 0.05, 700); }
    else if (code === "S") {
      S.burn = S.burnFull = PW.burn * k;
      shake = Math.max(shake, 12); punch(0.7); boom(0.6); noise("lowpass", 1800, 260, 0.7, 0.50, 1.1); thud(0.5); roar(0.4);
    } else if (code === "B") {
      fly.shock(k); S.freeze = 0.035; shake = Math.max(shake, 16); punch(0.8); boom(0.9); thud(0.7); tone(150, 0.6, "sine", 0.3, 32);
    } else if (code === "U") { if (two) S.locks = 1; noise("bandpass", 900, 2200, 2, 0.12, 0.20); }
    else if (code === "P") {
      S.vortex = S.vortexFull = PW.vortex * k; tone(180, 0.8, "sine", 0.12, 720);
      for (i = 0; i < 20 * k; i++) fly.corn.push({ x: 0, y: 5.5 + Math.sin(i * 0.8) * 4, z: fly.z + 26 + i * 6, ph: i, free: true });
      fly.corn.sort(function (a, b) { return a.z - b.z; });
    }
    buzz(30); flyLabel();
  }
  // Rewind. The last moments of flight are always on tape; a hit that would end the punt runs them backwards instead.
  function rewind(o) {
    if (S.shield) { S.shield = false; S.gift = now; S.teach = ""; } else { if (pocket === "H") { pocket = ""; stepUp(); } else rack.splice(rack.indexOf("H"), 1); arrange(); kitSave(); }
    S.back = { t: 0, secs: 0.75, tape: fly.tape, o: o }; S.rewinds = (S.rewinds || 0) + 1;
    S.freeze = 0.045; S.powAt = now; S.powC = TINT.H;
    noise("bandpass", 400, 2600, 1.4, 0.14, 0.75, 0, true); buzz([20, 30, 20]);
  }
  function rewindTick(dt) {
    var b = S.back, e; b.t = Math.min(b.secs, b.t + dt); e = b.t / b.secs; fly.back(b.tape, e * e * (3 - 2 * e));
    if (b.t < b.secs) return;
    S.back = null; fly.resume(b.o); if (view) view.cut(); punch(0.5);
  }
  function start() {
    slotWrapUp(); pourDone(); flights.length = 0;          // a jackpot still pouring is finished: its corn is in the pile, and the chip goes on counting
    reset(true);
    stepUp(); arrange();
    punts += 1; topDay = load(topKey());
    S.rookie = rookieAt(played);
    if (mercyNext || shortRun()) { S.rookie = Math.max(S.rookie, 0.6); S.mercy = true; mercyNext = false; }   // a kinder punt after a rough patch
    if (played < ROOKIE.helmets) S.shield = true;          // the first few punts carry a rewind
    played += 1; save("rollcorn-hang-played", played);
    particles.length = 0;
    S.phase = "play"; away = true; inWindow();
    // the kick: how well the tap was timed against the gauge
    var g = gaugeNow(), angle = angleNow(), leg = doubleNext ? 1.22 : 1, half = 0.07 + 0.08 * S.rookie, sure = Math.abs(g - SWEET) <= half;
    if (doubleNext) { doubleNext = false; save("rollcorn-hang-next2x", 0); }       // won on the slots: this one is kicked with a bigger leg
    S.angle = angle; save("rollcorn-hang-angle", angle.toFixed(1)); S.swing = Math.max(0.06, SWING - (press ? now - press.at : 0));
    if (sure) { S.kick = "perfect"; S.perfect = 1; } else S.kick = g >= 0.5 ? "good" : "soft";
    fly.up = { leg: perk(0), hop: perk(1), cart: perk(2), punter: perk(3), turf: perk(4) };
    fly.launch(angle, sure ? 1.08 : g < SWEET ? g / SWEET : 1 - (g - SWEET), S.rookie, leg);
    shareBtn.hidden = true; noise("bandpass", 420, 1100, 1.2, 0.90, 0.13, 0, true);
    if (heldEver < LEARN) { heldEver += 0.5; save("rollcorn-hang-held", heldEver); S.learn = true; }
    flyLabel(); say("The punt is up. " + HOLD);
    board();
  }

  var HOW = COARSE ? "Drag to aim, tap to kick." : "Point, then click to kick.", HOLD = (COARSE ? "Hold" : "Hold the mouse button, or space,") + " to dive, and let go as it hits.";
  // The whole field in the window as the ball goes up. On a phone held sideways that means its top at the top.
  function inWindow() {
    if (full || !canvas.scrollIntoView) return; var b = canvas.getBoundingClientRect(), h = window.innerHeight; if (b.bottom < 80 || b.top > h - 80) return;      // out of sight: he is reading, not playing
    if (b.top < -1 || b.bottom > h + 1) canvas.scrollIntoView({ block: h < 500 ? "start" : "nearest" });
  }
  function flyLabel() { label(fly.last ? "Kick" : fly.gone ? "Down" : "Hold to dive", !fly.last && fly.gone); }      // gone: the last kick has missed it, and there is nothing left to press for
  function contact() {                                     // the foot meets the ball
    var sure = S.kick === "perfect", an = angleNow() * Math.PI / 180; cheer(sure ? 0.9 : 0.5); blow(sure ? 90 : S.kick === "good" ? 52 : 28, Math.sin(an), Math.cos(an), 0, 0, "boot");
    buzz(20); if (S.kick !== "soft") crack(sure ? 2 : 1, sure ? 1 : 0.84); roar(sure ? 0.9 : 0.4); spray("turf", 22, 0.15); spray("dust", 8, 0.2);
    if (sure) { boom(0.55, true); if (!CALM) S.freeze = S.stop = Math.max(S.freeze || 0, 0.055); punch(1, 0, 3); noise("highpass", 2600, 0, 0.7, 0.9, 0.05); }
  }

  var paused = false, GRACE = 0.8;
  function pause() { if (S.phase === "play" && !paused) { paused = true; hand = ""; fly.drop(); fly.pressed = -9; bedOff(); door(); label("Resume"); say("Paused. Tap to keep going."); } }
  function resume() {                                      // back in, with a moment's grace
    takeBack(); paused = false; S.grace = GRACE; if (fly.last && fly.last.tap === undefined) fly.last.t = 0;
    flyLabel(); say("Back in the air.");
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) { pause(); bedOff(); } door(); });
  window.addEventListener("blur", pause);
  document.addEventListener("keydown", function (e) {
    if (e.repeat) return;                                  // a held key is one press
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "p" || e.key === "P" || e.key === "Escape") { if (paused && Date.now() - leftAt > 400) resume(); else pause(); }      // the Escape that left full screen paused it already
  });
  function tap() {
    wake();
    if (paused) { resume(); return; }
    lastInput = now; var since = now - tapAt; tapAt = now;
    if (S.phase === "intro" || (S.phase === "over" && S.wait > 0.12)) {
      if (slotVisible()) {                                 // first the machine steps aside, then the punter gets the tap
        if (S.phase === "over" && S.wait < 0.8) return;    // but not to a tap left over from the punt: the machine has only just come up
        putAway(); return;
      }
      if (now - awayAt < 0.35) return; if (view && view.ok && view.up && !view.live) { toldWait = true; say("One moment. The stadium is still loading."); return; }      // the stadium is a second away: no kick before it can be seen
      if (S.phase === "over" && S.rw < 1) { S.skip = true; return; }                       // straight on to the next one, as soon as the number has been seen (update)
      if (now - teeAt < 0.42 || (now - cutAt < 2.5 && since < 0.45)) return;               // a tap left over from the last punt, or somebody still tapping away
      start(); return;
    }
    if (S.phase === "dead" && S.wait > 0.25) { S.wait = 9; return; }
    if (inAir()) act();
  }
  function inAir() { return S.phase === "play" && !paused && !S.back && !(S.swing > 0) && !(S.again > 0); }

  var tapAt = -9;                                          // the last tap, whatever it did

  // The one button, once the ball is up. Held, it drives the ball down; let go as the ball hits, it is a strike; and when a teammate is on his way to a dying ball a press is his kick.
  // What each does is for the flight to say (fly.press, fly.letGo). hand: what is holding it down, so that only the finger, the button or the key that pressed it can let it go.
  var LAG = COARSE ? 0.03 : 0.015, hand = "";              // LAG: about how late a press gets here after the picture he pressed at
  function act() {
    var L = fly.last, did;
    if (L && savedEver < LEARN && L.tap === undefined && L.t < L.T - L.near) { S.no = now; tone(160, 0.05, "sine", 0.05, 120); return; }      // the first three last kicks: too soon only clicks, and he keeps his swing
    did = fly.press(now - S.hitAt - LAG, LAG);
    if (did === "strike" && fly.hold) fly.hold.spent = "late";         // it struck, and that is all a tap does: only if it stays down is it a dive as well (update)
    if (!did && !L && fly.burning) { fly.hold = { t: fly.t }; return; }      // the rocket has the ball: if it is still down when that has burned out, down it goes
    if (did === "strike" || did === "last") noise("bandpass", 1500, 520, 1.6, 0.80, 0.07);      // the swing, heard at once; meeting the ball is another sound
    if (!did) { S.no = now; tone(160, 0.05, "sine", 0.05, 120); noise("bandpass", 900, 500, 1.4, 0.36, 0.045); }
  }
  // Whatever went down first has it. A second thumb, or a key besides the mouse, changes nothing, until the first is up or a landing has used it up: so two thumbs at once are one tap, and one that only rests on the glass is in nobody's way.
  // first: the first finger on the glass. If another one still has it, that one lifted and nobody was told.
  function isHeld() { return !!hand && !!fly.hold && fly.hold.spent !== true; }
  function pushed(by, first) { var up = inAir(); if (up && isHeld() && hand !== by && !(first && hand.charAt(0) === "f")) return; tap(); hand = up ? by : ""; }
  function letGo(by) { if (!hand || by && hand !== by) return; hand = ""; if (!inAir() || fly.letGo(now - S.hitAt - LAG, LAG) === "drum") fly.drop(); }      // drumming on it strikes nothing, but it is up all the same: nothing dives that nobody holds
  function lost(by) { if (hand && hand === by) { hand = ""; fly.drop(); } }      // taken from him, not let go: nothing is struck
  // What the lesson says, in the one place for it, for the first three times each is done: what to do with the button now.
  var R0 = 1.25, RSEC = 0.60;                              // the ring that closes on the ball for a last kick: how wide it ends, and how long it takes
  function ring(t) { return Math.max(0.40, R0 + 4.3 * t / RSEC); }
  function lessonWords() { return S.teach === "last" ? (COARSE ? "TAP" : "CLICK") + (fly.last && fly.last.o ? " AS HE HITS HIM" : " AS HE KICKS IT") : "HOLD ON GOLD, LET GO AS IT HITS"; }

  // every kernel goes into the ear in the corner; a full ear pops and pays, then starts again
  function fillCob(n) {
    cob += n;
    while (cob >= COB) {                                   // a big keep can fill it more than once: every full ear pays
      cob -= COB;
      if (S.phase === "play" || S.phase === "dead") {      // mid-punt it counts with the punt
        S.got += 50; sfx.gate(); burst(VW / 2, 120, 40);
      } else {                                             // on the machine it is banked at once, and the rewards row says so
        bank += 50; earned += 50; save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned);
        reward("FULL EAR:  +50 CORN", function () { flyCorn(8, VW / 2, PANEL.y + 193, "corn"); bankAt = now + FLY; slotSfx.boost(); });
      }
    }
    save("rollcorn-hang-cob", cob);
    earEl.textContent = cob + " / " + COB;
  }

  function fireworks() {
    if (QUIET || S.phase === "play") return;                      // not across the player's view
    var colors = [GOLD, "#FFFFFF", "#FFE88A"];
    for (var f = 0; f < 3; f++) {
      var fx = VW * (0.3 + f * 0.2), fy = 110 + Math.random() * 70, col = colors[f % colors.length];
      for (var i = 0; i < 26; i++) {
        var a = Math.PI * 2 * i / 26, v = 90 + Math.random() * 70;
        particles.push({ kind: "fw", x: fx, y: fy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: -f * 0.22, max: 1.1, size: 2.6, col: col });
      }
    }
  }

  function groan(v) { noise("bandpass", 560, 660, 1.1, v, 0.20, 0.05, true); noise("bandpass", 660, 290, 1.1, v, 1.5, 0.25); noise("bandpass", 1180, 600, 3, 0.4 * v, 1.2, 0.25); }      // seventy thousand of them, as it stops
  function planted() { S.planted = true; thud(0.7); tone(130, 0.16, "sine", 0.40, 50); noise("bandpass", 1500, 700, 1.2, 1.3, 0.07); shake = Math.max(shake, 4); }      // the marker goes into the ground where it lies
  function die(cause) {
    S.phase = "dead"; say("The ball is down."); S.cause = cause; S.wait = 0; S.freeze = 0; S.diedAt = now; S.downDist = S.dist;
    S.fall = { spin: 0.6 }; label("Down", true); S.planted = false; groan(fly.gone ? 0.90 : cause === "Rolled dead" ? 0.45 : 0.60);
    if (cause !== "Rolled dead") { S.freeze = S.stop = CALM ? 0 : 0.05; shake = 14; S.red = 0.15; punch(0.8, 0.03); sfx.hit(); boom(0.5); buzz([40, 30, 60]); spray("dust", 12); }
  }

  // ---------- Kernel slots, built around a set return to player (RTP)
  //
  // Spins are earned on the field, by the yard (SPIN_AT), never bought, so there is no real
  // stake. To give RTP a meaning, every spin is treated as being worth STAKE kernels, and the machine is
  // set so that over the long run it pays back RTP of that.
  //
  // Three things tie the machine to the field, and all three sit outside those sums, as extras the player
  // earns by playing: a golden spin (a spin that cannot miss) for a golden ear, 500 yards, 1,000 yards
  // or a new best; every ear caught on the field added to the jackpot as well as to the player's pile; and
  // power-ups won here carried onto the field, three at most, one in the hand at a time. The full ear in the
  // corner, which corn kept from the machine fills, and the harvest row are announced bonuses on top as well.
  //
  // Where the return comes from:
  //   1. the jackpot: its seed, times the chance of hitting it, plus the share of every spin's
  //      stake that is fed into the pot (all of which is paid out eventually)
  //   2. the ordinary wins in WINS, in the proportions given by their weights, each at its worth (winWorth)
  //   3. what comes with them: a spin back for three wins in a row, and help after a dry run (slotMath)
  // The paytable and the jackpot numbers are fixed. The one thing solved for is `hit`, the chance
  // that a spin which is not the jackpot lands an ordinary win. slotMath() works that out from RTP.
  // A hot machine's extra is lent and paid back (careMath), so it is inside the 95% too.
  var SLOTS = {
    stake: 15,             // what one spin is counted as being worth, in kernels
    rtp: 0.95,             // the target: 95 kernels back for every 100 kernels of spins, over the long run
    jackpotChance: 0.04,   // one spin in twenty-five
    jackpotSeed: 75,       // what the pot goes back to after it is won
    jackpotFeed: 0.15,     // the share of each spin's stake added to the pot
    helmetValue: 20,       // what a free helmet is counted as being worth
    superValue: 40,        // what a super punt is counted as being worth
    blockValue: 35,        // blockers for the next punt
    lifeValue: 35,         // a second kick from where the ball stops
    doubleValue: 25        // 2X points won while 2X is already waiting for the next punt: paid in corn instead
  };
  var REEL = "KFPHCSBLUTG";   // kernel, football, popcorn, helmet, the Roll Corn mark (jackpot), super punt
  var WINS = [
    { syms: "PPP", pay: 0, magnet: true, weight: 6, text: "VORTEX READY" },
    { syms: "UUU", pay: 0, wide: true, weight: 6, text: "LOCK-ON READY" },
    { syms: "TTT", pay: 0, wind: true, weight: 6, text: "TAILWIND READY" },
    { syms: "HHH", pay: 0, helmet: true, weight: 6, text: "REWIND READY" },
    { syms: "FFF", pay: 25, weight: 10, text: "+25 CORN, BIG LEG NEXT PUNT" },
    { syms: "KKK", pay: 15, weight: 12, text: "+15 CORN" },
    { syms: "SSS", pay: 0, superPunt: true, weight: 5, text: "AFTERBURNER READY" },
    { syms: "BBB", pay: 0, blockers: true, weight: 8, text: "SHOCKWAVE READY" },
    { syms: "LLL", pay: 0, life: true, weight: 4, text: "SECOND KICK READY" },
    { syms: "GGG", pay: 0, bonus: true, weight: 9, text: "BONUS KICK" },
    { pair: true, pay: 5, weight: 30, text: "PAIR  +5 CORN" }
  ];
  // The bonus kick pays by its gauge (kickGauge, kickNow): within `band` of `sweet` a perfect kick, from half way a good
  // one, short below that. The gauge is 0.5 - 0.5 cos(rate t), which spends acos(1 - 2g) / pi of its swing below g, so a
  // tap at a random moment is perfect about 13 times in 100, good 37 and short 50, about 12 corn (KICK.mean). That
  // average tapper is what the return sums count; a player who times it does better, as a game of skill should.
  var KICK = { perfect: 30, good: 15, short: 5, sweet: 0.8, band: 0.08, rate: 4.6 };
  function gaugeBelow(g) { return Math.acos(clamp(1 - 2 * g, -1, 1)) / Math.PI; }     // the share of the gauge's swing spent below g
  KICK.mean = (function (top, low) { return KICK.perfect * top + KICK.good * (1 - top - low) + KICK.short * low; })(
    gaugeBelow(KICK.sweet + KICK.band) - gaugeBelow(KICK.sweet - KICK.band), gaugeBelow(0.5));
  // what a prize that is not kernels is counted as being worth, for the return sums
  var BOOSTS = { helmet: SLOTS.helmetValue, superPunt: SLOTS.superValue, blockers: SLOTS.blockValue, life: SLOTS.lifeValue, magnet: 30, wide: 25, wind: 25, bonus: KICK.mean };
  function boostValue(o) { for (var k in BOOSTS) if (o[k]) return BOOSTS[k]; return 0; }
  // What a win is worth in the return sums: its corn, a power-up's or a life's worth, and the 2X points three footballs
  // bring, worth SLOTS.doubleValue (paid as that much corn when 2X is already waiting for the next punt).
  function winWorth(w) { return w.pay + boostValue(w) + (w.syms === "FFF" ? SLOTS.doubleValue : 0); }
  function takeWin(sp, win) { sp.pay = win.pay; sp.text = win.text; for (var k in BOOSTS) sp[k] = !!win[k]; }
  var RESPIN = 0.17;      // the chance a respun reel completes the three: worth about 4.9 corn against the pair's 5
  var forced = "";        // testing only
  // Symbols that pay nothing are only there for show, so they are picked to show nothing more. As each reel
  // lands (left to right) it must not carry across the payline, in its last few rows, a symbol already on an
  // earlier reel's line, and no reel may show another reel's symbol one row off the line at rest. This changes
  // which non-paying symbols are drawn, never an outcome.
  var KC = { brake: 3, tease: 5 };                      // rows checked before the stop: a normal stop, and the slow last reel
  function wrap11(n) { return ((n % 11) + 11) % 11; }
  function clash(x, y, n) { var d = wrap11(y - x); return d === 10 || (d >= 1 && d <= n); }   // REEL indices: x lands beside y
  function flashes(s, tease) {                          // s: three REEL indices, landing left to right
    for (var i = 1; i < 3; i++) for (var k = 0; k < i; k++) if (s[i] !== s[k] && clash(s[i], s[k], i === 2 && tease ? KC.tease : KC.brake)) return true;
    return false;
  }
  function missSyms() {                                 // three different symbols that show nothing
    var s;
    do { s = [0, 1, 2].map(function () { return Math.floor(Math.random() * REEL.length); }); } while (s[0] === s[1] || s[0] === s[2] || s[1] === s[2] || flashes(s, false));
    return REEL.charAt(s[0]) + REEL.charAt(s[1]) + REEL.charAt(s[2]);
  }
  // Help after a dry run (careMath): from the fourth miss in a row each miss adds `step` to the chance of a win, and
  // the seventh in a row cannot miss.
  var HELP = { from: 4, sure: 7, step: 0.15 };
  function dryHit(h, d) { return d >= HELP.sure ? 1 : d >= HELP.from ? Math.min(1, h + HELP.step * (d - HELP.from + 1)) : h; }
  // More comes back on a pull than the reels show: three wins in a row give a spin back for every spin staked (settle),
  // each worth what a spin returns, rtp x stake, and after a dry run the odds go up (HELP). Both are inside the target,
  // not on top of it. Both follow from the pulls before, so the sums follow that history: a pull comes after 0, 1 or 2
  // wins in a row, or after 1 to 7 misses in a row, and in the long run each has a share of the pulls that the odds
  // fix. slotMath finds the `hit` whose long-run return, all of it counted, is rtp. Every part of a pull is in
  // proportion to the stake, so the return is the same at one, two or three spins a pull.
  var mathMemo = {};
  function slotMath(rtp) {
    if (mathMemo[rtp]) return mathMemo[rtp];
    var weights = 0, value = 0, jc = SLOTS.jackpotChance;
    WINS.forEach(function (w) { weights += w.weight; value += w.weight * winWorth(w); });
    var avgWin = value / weights;                                               // what an ordinary win is worth on average
    var fromJackpot = SLOTS.jackpotSeed * jc + SLOTS.stake * SLOTS.jackpotFeed;
    function back(h) {                                                          // corn back per spin in the long run, at chance h
      var p = jc + (1 - jc) * h, reach = 1, misses = 0, helped = 0;
      for (var d = 1; d <= HELP.sure; d++) {                                    // d misses in a row: how often, against one
        misses += reach; helped += reach * dryHit(h, d);
        reach *= (1 - jc) * (1 - dryHit(h, d));
      }
      var after = 1 / (1 + (1 - p) * misses);                                   // the share of pulls that come after a win
      var hits = after * h + after * (1 - p) * helped;                          // the chance of an ordinary win, on average
      var streaks = after * p * p / (1 + p + p * p);                            // the share of pulls that make three in a row
      return fromJackpot + (1 - jc) * hits * avgWin + streaks * SLOTS.rtp * SLOTS.stake;
    }
    var lo = 0, hi = 1;
    for (var i = 0; i < 50; i++) { var mid = (lo + hi) / 2; if (back(mid) < rtp * SLOTS.stake) lo = mid; else hi = mid; }
    var hit = (lo + hi) / 2;                                                    // chance of a win on a spin that is not the jackpot
    return (mathMemo[rtp] = { hit: hit, weights: weights, rtp: back(hit) / SLOTS.stake, hitRate: jc + (1 - jc) * hit, avgWin: avgWin });
  }
  var MATH = slotMath(SLOTS.rtp);

  // A lucky start, in three parts, so a new player wins early and is never dropped off a cliff:
  //   spins 1 to 3   are set: three footballs (25 corn), three corn (15), then a corn magnet.
  //                  That is 40 corn, enough to unlock the first new ball on the spot. They go one spin at a time.
  //   spins 4 to 10  run at a 130% return, which pays about 63 times in 100 (measureStart).
  //   spins 11 to 25 ease down, a little each spin, from 130% to the normal rate.
  // Nothing on the page mentions this, and nothing on the page states a return rate either. It comes once, it is the
  // same corn at any stake (boosted), and it is the one return over the 95% that is not paid back.
  var WELCOME = { script: ["FFF", "KKK", "PPP"], hot: 10, rtp: 1.3, until: 25 };
  var spun = Math.floor(load("rollcorn-hang-spun"));               // spins this player has ever pulled
  function rtpAt(n) {                                  // the return the machine is set to on a player's nth spin (counting from 0)
    if (n < WELCOME.hot) return WELCOME.rtp;
    if (n >= WELCOME.until) return SLOTS.rtp;
    return WELCOME.rtp - (WELCOME.rtp - SLOTS.rtp) * (n - WELCOME.hot) / (WELCOME.until - WELCOME.hot);
  }
  // The welcome is a return over the normal rate, and it is that much corn over it on a pull of two or three spins as
  // on a pull of one: staking more does not multiply it. (A hot pull's corn is not multiplied either: careMath.)
  function boosted(rtp) { return slotMath(SLOTS.rtp + (rtp - SLOTS.rtp) / (ui.betNow || 1)); }
  function spinOnce(m, nth) {
    nth = nth === undefined ? spun : nth;
    m = m || (nth < WELCOME.until ? boosted(rtpAt(nth)) : MATH);
    var all = REEL, sp = { pay: 0 };
    pot += SLOTS.stake * SLOTS.jackpotFeed;
    if (forced) {                                                               // testing only: set through the hook at the foot of the file
      var fs = forced, fw; forced = "";
      for (fw = 0; fw < WINS.length; fw++) if (WINS[fw].syms === fs) { sp.syms = fs; takeWin(sp, WINS[fw]); return sp; }
      if (fs === "CCC") { sp.syms = fs; sp.pay = Math.floor(pot); sp.big = true; sp.text = "JACKPOT  +" + sp.pay.toLocaleString("en-US"); pot = pot - sp.pay + SLOTS.jackpotSeed; return sp; }
      sp.syms = fs;
      if (fs.charAt(0) === fs.charAt(1) || fs.charAt(1) === fs.charAt(2) || fs.charAt(0) === fs.charAt(2)) {
        takeWin(sp, WINS[WINS.length - 1]); sp.pair = true;
        sp.odd = fs.charAt(0) === fs.charAt(1) ? 2 : fs.charAt(0) === fs.charAt(2) ? 1 : 0; sp.pairSym = fs.charAt(sp.odd === 0 ? 1 : 0);
      } else sp.text = "NO MATCH";
      return sp;
    }
    if (nth < WELCOME.script.length) {                                          // one of the three set spins
      for (var w = 0; w < WINS.length; w++) if (WINS[w].syms === WELCOME.script[nth]) { sp.syms = WINS[w].syms; takeWin(sp, WINS[w]); }
      return sp;
    }
    if (Math.random() < SLOTS.jackpotChance) {
      sp.syms = "CCC"; sp.pay = Math.floor(pot); sp.big = true; sp.text = "JACKPOT  +" + sp.pay.toLocaleString("en-US");
      pot = pot - sp.pay + SLOTS.jackpotSeed;
      return sp;
    }
    var a = Math.floor(Math.random() * REEL.length), b = (a + 1 + Math.floor(Math.random() * (REEL.length - 1))) % REEL.length, order;
    if (Math.random() < m.hit) {
      var pick = Math.random() * m.weights, win = WINS[WINS.length - 1];
      for (var i = 0; i < WINS.length; i++) { pick -= WINS[i].weight; if (pick < 0) { win = WINS[i]; break; } }
      takeWin(sp, win);
      if (win.pair) {                                                           // two the same and one odd, never three ears
        var oi = Math.floor(Math.random() * 3);
        if (all.charAt(a) === "C" && oi === 0) oi = 1 + Math.floor(Math.random() * 2);
        order = [[a, a, b], [a, b, a], [b, a, a]][oi];
        while (flashes(order, false)) { b = (a + 1 + Math.floor(Math.random() * (REEL.length - 1))) % REEL.length; order = [[a, a, b], [a, b, a], [b, a, a]][oi]; }
        sp.pair = true; sp.pairSym = all.charAt(a); sp.odd = 2 - oi;
        sp.syms = all.charAt(order[0]) + all.charAt(order[1]) + all.charAt(order[2]);
      } else sp.syms = win.syms;
    } else {                                                                    // a miss: three different symbols that show nothing (missSyms)
      sp.syms = missSyms();
      sp.text = "NO MATCH";
    }
    return sp;
  }
  // for checking the maths: spin n times with a pot of its own and report what actually came back
  function tripleValue(sym) {
    for (var i = 0; i < WINS.length; i++) if (WINS[i].syms === sym + sym + sym) return winWorth(WINS[i]);
    return 0;
  }
  function measureRtp(n, rtp, respin) {
    var m = rtp ? slotMath(rtp) : MATH;
    var keep = pot, paid = 0, wins = 0, d = 0, run = 0;
    pot = SLOTS.jackpotSeed;
    for (var i = 0; i < n; i++) {
      var sp = spinOnce(d >= HELP.from ? { hit: dryHit(m.hit, d), weights: m.weights } : m, 9999), got = winWorth(sp);
      paid += got;
      if (got) { wins++; d = 0; if (++run === 3) { run = 0; paid += SLOTS.rtp * SLOTS.stake; } }      // three in a row: a spin back
      else { d++; run = 0; }
      if (respin && sp.pair && sp.pairSym !== "C") {                            // give up the pair, take the RESPIN shot
        paid -= sp.pay;
        if (Math.random() < RESPIN) paid += tripleValue(sp.pairSym);
      }
    }
    paid += pot - SLOTS.jackpotSeed;                                            // what is still sitting in the pot is owed to players
    pot = keep;
    return { spins: n, rtp: paid / (n * SLOTS.stake), hitRate: wins / n, designed: m.rtp, designedHitRate: m.hitRate };
  }
  // what a new player's first `count` spins come to, averaged over many new players
  function measureStart(players, count) {
    var keep = pot, perSpin = [], wins = [], i, n;
    for (n = 0; n < count; n++) { perSpin[n] = 0; wins[n] = 0; }
    for (i = 0; i < players; i++) {
      pot = SLOTS.jackpotSeed;
      for (n = 0; n < count; n++) {
        var sp = spinOnce(null, n), got = winWorth(sp);
        perSpin[n] += got; if (got) wins[n]++;
      }
    }
    pot = keep;
    return { players: players, avgPay: perSpin.map(function (v) { return Math.round(v / players * 10) / 10; }),
             winRate: wins.map(function (v) { return Math.round(v / players * 100); }) };
  }

  // ---------- playing the slots
  // Spins are banked and wait for the player. A pull decides the result there and then (that is
  // what keeps the RTP honest); tapping again stops the reels sooner but cannot change what they
  // land on. A win can be kept or put on a fair coin flip, double or nothing, up to four times.
  // The flip is even money, so it leaves the return to player where it was.
  var spins = load("rollcorn-hang-spins");
  // A golden spin cannot miss. They are won on the field, not bought and not handed out by the clock:
  // a golden ear caught, halftime reached, the final whistle, a new best score.
  var golds = Math.min(load("rollcorn-hang-golds"), spins);
  function goldSpin() {
    spins += 1; golds += 1;
    if (S && S.phase === "play") S.golds = (S.golds || 0) + 1;
    save("rollcorn-hang-spins", spins); save("rollcorn-hang-golds", golds);
  }
  var ui = { state: "idle", sp: null, t: 0, stopAt: [0, 0, 0], stopped: 3, pend: 0, doubles: 0, msg: "" };
  var PANEL = { w: 280, h: 228, y: 249 };
  // On a short field (a phone held sideways) the machine is drawn up to 1.35 times as large, standing on the foot of the field, or its
  // small words could not be read. PANEL stays as it is; slotX and slotY say where a point of it comes out on the field.
  function slotK() { return VW < 560 ? Math.min(1.35, (VW / 2 - 4) / 174) : Math.min(clamp(430 / H, 1, 1.35), Math.max(1, (VW / 2 - 4) / 174)); }
  function slotX(x) { return VW / 2 + (x - VW / 2) * slotK(); }
  function slotY(y) { return VH + (y - VH) * slotK(); }
  // The stake: one, two or three spins on a pull. Corn prizes are multiplied to match and pull() feeds the pot for every
  // spin staked, so the return by the sums stays 95%. A power-up cannot be multiplied, so the rest of its worth comes as corn;
  // so does the rest of 2X points. Three in a row gives a spin back for each spin staked. A boost is not multiplied (boosted),
  // and golden spins and the three set spins a new player starts with go one at a time (stakeNow).
  ui.bet = 1;
  function stakeNow() { return golds > 0 || spun < WELCOME.script.length ? 1 : Math.max(1, Math.min(ui.bet, spins)); }
  function betScale(sp) {
    var b = ui.betNow || 1;
    if (b <= 1) return;
    if (sp.big) sp.pay += (b - 1) * SLOTS.jackpotSeed;
    else if (sp.pay > 0) sp.pay = sp.pay * b + (sp.syms === "FFF" ? SLOTS.doubleValue * (b - 1) : 0);
    else if (boostValue(sp) && !sp.bonus) sp.pay = boostValue(sp) * (b - 1);      // a power-up cannot be doubled, so the rest comes as corn
    if (sp.pay > 0 && sp.text) sp.text = /\+[\d,]+/.test(sp.text) ? sp.text.replace(/\+[\d,]+/, "+" + sp.pay.toLocaleString("en-US")) : sp.text + "  +" + sp.pay + " CORN";
  }
  // How big a win is, by its worth against one spin (SLOTS.stake): 0 nothing, 1 under one spin's worth (a pair, a short
  // kick), 2 one spin's worth or more, 3 two or more, 4 the jackpot. The show is sized to match, and nothing else.
  var SHOWN = { lights: [0, 0, 1.5, 2.1, 3.8], popcorn: [0, 0, 8, 24, 80], popSecs: [0, 0, 0.6, 1.0, 2.4], coins: [0, 3, 9, 18, 0],
                buzz: [[], [20], [30, 40, 30], [40, 40, 60], [60, 40, 60, 40, 90]] };
  var SLOT_BEAT = 0.12, COIN = 0.065;                    // the pause after the last stop; one coin of a count (the field's BEAT is its own)
  function sizeOf(v) { return v === Infinity ? 4 : v >= 2 * SLOTS.stake ? 3 : v >= SLOTS.stake ? 2 : v > 0 ? 1 : 0; }
  function worth(sp) { return sp.big ? Infinity : sp.bonus ? KICK.good : (sp.pay + boostValue(sp)) / (ui.betNow || 1); }   // three tees show as a good kick
  function countIn(from, to, size) { ui.count = { from: from, to: to, n: SHOWN.coins[size], t0: now + SLOT_BEAT, k: 0, step: COIN }; }
  function counting() { return !!ui.count && ui.count.k < ui.count.n; }
  function countEnd() { return ui.count ? ui.count.t0 + ui.count.n * ui.count.step : -9; }
  function countShown() { var c = ui.count; return c ? Math.round(c.from + (c.to - c.from) * (c.n ? c.k / c.n : 1)) : 0; }
  function countDone() { var c = ui.count; if (c && c.k < c.n) { c.k = c.n; c.t0 = now - c.n * c.step; } }
  function pourJackpot(pay) {                            // the lights pour into the corn pile, one piece at a time
    var dur = clamp(1.6 + pay / 1000, 2.0, 3.2), at = spot("pot");
    ui.pour = { t0: now + SLOT_BEAT, dur: dur, pot0: shownPot < 0 ? pot + pay : shownPot, bank0: bank - pay, pay: pay };
    for (var i = 0; i < 24; i++) flights.push({ sym: "K", x0: at.x + (Math.random() - 0.5) * 30, y0: at.y, to: "corn", t: -(SLOT_BEAT + i * dur / 24), pour: i });
    ui.count = { from: 0, to: pay, n: 24, t0: now + SLOT_BEAT, k: 0, step: dur / 24, silent: true };
  }
  function pourDone() {
    if (!ui.pour) return;
    ui.pour = null; countDone();
    for (var i = flights.length - 1; i >= 0; i--) if (flights[i].pour !== undefined) flights.splice(i, 1);
  }
  function reward(text, fx) { (ui.rewardQ = ui.rewardQ || []).push({ text: text, fx: fx }); }
  function payNext() {                                   // the rewards row: one at a time, and never on top of a result
    if (!ui.rewardQ || !ui.rewardQ.length || now < (ui.rewardAt || 0) || !slotVisible() || ui.state === "spinning" || ui.state === "respin" || ui.state === "flip" || ui.state === "kick" || ui.state === "pick") return;
    var r = ui.rewardQ.shift();
    ui.reward = r.text; ui.rewardNow = now; ui.rewardAt = now + 1.4;
    if (r.fx) r.fx();
  }
  function harvestFx(gift, hold, corn) {
    return function () {
      if (hold) hold.t = 0;
      if (corn) { flyCorn(8, VW / 2, PANEL.y + 193, "corn"); bankAt = now + FLY; }
      slotSfx.boost(); popcorn(14, 0.7);
    };
  }
  // The drive: every pull and every win moves the ball up a field with five rewards along it. The last is a touchdown, and a pick
  // of three balls (see pickStart). Then a new drive starts, a little longer.
  var HARVEST = [{ at: 100, spins: 2, text: "2 SPINS" }, { at: 250, corn: 50, text: "50 CORN" }, { at: 450, gold: true, text: "GOLDEN SPIN" },
                 { at: 700, boost: true, text: "POWER-UP" }, { at: 1000, td: true, text: "TOUCHDOWN" }];
  var hv = loadText("rollcorn-hang-harvest").split("|"), hvLevel = parseInt(hv[0], 10) || 0, hvPts = parseFloat(hv[1]) || 0;
  function hvAt(i) { return Math.round(HARVEST[i].at * (1 + 0.25 * hvLevel)); }
  function hvNext() { for (var i = 0; i < HARVEST.length; i++) if (hvPts < hvAt(i)) return i; return HARVEST.length - 1; }
  function harvestAdd(n) {
    var before = hvPts, i, r;
    hvPts += n;
    for (i = 0; i < HARVEST.length; i++) {
      if (before < hvAt(i) && hvPts >= hvAt(i)) {
        r = HARVEST[i];
        if (r.spins) spins += r.spins;
        if (r.td) { ui.td = (ui.td || 0) + 1; save("rollcorn-hang-td", ui.td); }
        if (r.corn) { bank += r.corn; earned += r.corn; ui.tally = (ui.tally || 0) + r.corn; }
        if (r.gold) { spins += 1; golds += 1; }
        var gift = r.boost ? "BSPTUH".charAt(Math.floor(Math.random() * 6)) : "", giftAt = gift ? gain(gift) : 0;
        if (gift && !giftAt) { gift = ""; spins += 2; }                    // no room on the sideline: two spins instead
        var hold = gift ? { sym: gift, x0: VW / 2, y0: PANEL.y + 193, to: "kit" + giftAt, t: -Infinity } : null;   // waits, out of sight, for its line
        if (hold) flights.push(hold);
        reward(r.td ? "TOUCHDOWN" : "REWARD:  " + (gift ? POWERS[gift] : r.boost ? "2 SPINS" : r.text), harvestFx(gift, hold, r.corn));
        if (i === HARVEST.length - 1) { hvLevel += 1; hvPts = 0; }
      }
    }
    save("rollcorn-hang-harvest", hvLevel + "|" + hvPts.toFixed(0)); save("rollcorn-hang-spins", spins); save("rollcorn-hang-golds", golds);
    save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned);
  }
  // A touchdown: three balls, holding 3, 5 and 7 spins in an order drawn at random before the player picks. It is a straight
  // one in three, 5 on average; what the other two held is shown afterwards, and is what they really held.
  var PICK = [3, 5, 7];
  ui.td = load("rollcorn-hang-td");
  function pickStart() {
    ui.picks = PICK.slice();
    for (var i = 2; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = ui.picks[i]; ui.picks[i] = ui.picks[j]; ui.picks[j] = t; }
    ui.state = "pick"; ui.pickAt = now; ui.auto = false; ui.count = null; roar(0.6); slotSfx.boost();
    say("Touchdown! Pick one of three balls for 3, 5 or 7 spins."); board();
  }
  function pickNow(i) {
    if (ui.state !== "pick") return;
    ui.state = "picked"; ui.pickI = i; ui.pickAt = now; ui.td = Math.max(0, ui.td - 1); spins += ui.picks[i];
    save("rollcorn-hang-td", ui.td); save("rollcorn-hang-spins", spins);
    ui.msg = "+" + ui.picks[i] + " SPINS"; ui.quietAt = now; ui.winNow = now; ui.size = ui.picks[i] > 5 ? 3 : 2; cheerAt = now;
    sfx.kick(); slotSfx.win(ui.picks[i] > 5, SLOT_BEAT); popcorn(ui.picks[i] * 4, 1); buzz([20, 60, 40]);
    say(ui.picks[i] + " spins."); board();
  }
  // The season card: a square for every symbol. Three of a kind stamps its square; a full card pays, and a new one starts.
  var CARD = { corn: 150, golds: 3 };
  var card = loadText("rollcorn-hang-card"), cards = load("rollcorn-hang-cards");
  function stamp(ch) {
    if (card.indexOf(ch) >= 0) return;
    card += ch; ui.stampAt = now; ui.stampC = ch;
    if (card.length >= SHOW.length) {
      card = ""; cards += 1; bank += CARD.corn; earned += CARD.corn; ui.tally = (ui.tally || 0) + CARD.corn;
      for (var i = 0; i < CARD.golds; i++) goldSpin();
      save("rollcorn-hang-cards", cards); save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned);
      reward("CARD FULL:  +" + CARD.corn + " CORN, " + CARD.golds + " GOLDEN SPINS", function () { flyCorn(10, VW / 2, PANEL.y + 214, "corn"); bankAt = now + FLY; sfx.gate(); popcorn(50, 1.6); });
    }
    save("rollcorn-hang-card", card);
  }
  // Spins come back on their own: one every ten minutes, while there are fewer than five.
  var REFILL = { ms: 600000, cap: 5 };
  var refillAt = load("rollcorn-hang-refill") || Date.now();
  function refill() {
    var t = Date.now(); if (refillAt > t) refillAt = t;      // the clock was ahead once: the free spin does not wait for that day
    if (spins >= REFILL.cap) { refillAt = t; return; }
    while (t - refillAt >= REFILL.ms && spins < REFILL.cap) { spins += 1; refillAt += REFILL.ms; save("rollcorn-hang-spins", spins); }
    save("rollcorn-hang-refill", refillAt);
  }
  function refillText() {
    if (spins >= REFILL.cap) return "";
    var left = Math.max(0, REFILL.ms - (Date.now() - refillAt)), m = Math.floor(left / 60000), sec = Math.floor(left / 1000) % 60;
    return "FREE SPIN IN " + m + ":" + (sec < 10 ? "0" : "") + sec;
  }
  // Keeping a player who is drifting. The game cannot read minds; it can see five things, and it leans their way on each:
  //   a dry run on the machine, a run of short punts, games getting worse through a session, a long pause at
  //   game over, and coming back after days away. None of it is announced.
  var CARE = { hotRtp: 1.3, payBack: 0.05, lendMax: 60, shortSecs: 6, idleSecs: 20, awayDays: 3 };
  var dry = 0, hotLeft = 0, mercyNext = false, idleGift = false, lastInput = 0, games = [];
  // A hot pull carries (hotRtp - rtp) x stake corn more than the pull would (5.25, the same at any stake). That corn is
  // lent, not given: it is kept in `lent`, and once the welcome is over, later pulls carry up to payBack x stake a spin
  // less until it is back. With lendMax already out, none is hot. The corn is counted with what a win leads to (GAIN),
  // so what is lent is what the player is given, and hot pulls come out of the 95% however often play brings them on.
  var lent = load("rollcorn-hang-lent");
  // What a win is worth on a pull, by where the pull comes: after 0, 1 or 2 wins in a row (0 to 2), or after 1 to 7
  // misses in a row (3 to 9). Its corn (avgWin), a spin back if it makes three in a row, and how much better the pulls
  // after a win go than those after a miss (nearer three in a row, against more help), at the normal rate, worked out
  // by sweeping the same history the sums follow (slotMath) until it settles.
  var GAIN = (function () {
    var jc = SLOTS.jackpotChance, spin = SLOTS.rtp * SLOTS.stake, n = 3 + HELP.sure, v = [], k;
    function hitAt(x) { return dryHit(MATH.hit, x < 3 ? 0 : x - 2); }
    function onWin(x) { return x === 2 ? 0 : x < 2 ? x + 1 : 1; }                  // one more in a row (three: back to none)
    function onMiss(x) { return x < 3 ? 3 : Math.min(n - 1, x + 1); }               // one more miss in a row
    for (k = 0; k < n; k++) v.push(0);
    for (k = 0; k < 400; k++) {
      var next = v.map(function (_, x) { var h = hitAt(x), q = jc + (1 - jc) * h; return (1 - jc) * h * MATH.avgWin + (x === 2 ? q * spin : 0) + q * v[onWin(x)] + (1 - q) * v[onMiss(x)]; });
      v = next.map(function (y) { return y - next[0]; });
    }
    return v.map(function (_, x) { return MATH.avgWin + (x === 2 ? spin : 0) + v[onWin(x)] - v[onMiss(x)]; });
  })();
  function normalMath() { return spun < WELCOME.until ? boosted(rtpAt(spun)) : MATH; }   // what the next pull runs at with no help: the welcome, then the normal rate
  function careMath() {                                    // the odds for the next pull, or nothing if no help is due
    var normal = normalMath(), b = ui.betNow || 1, h = dryHit(normal.hit, dry);       // with any help after a dry run
    var want = hotLeft > 0 && lent < CARE.lendMax && spun >= WELCOME.script.length ? (CARE.hotRtp - SLOTS.rtp) * SLOTS.stake :   // corn to lend (a set spin is set)
               lent > 0 && spun >= WELCOME.until ? -Math.min(CARE.payBack * SLOTS.stake * b, lent) : 0;    // or to pay back
    if (!want || dry >= HELP.sure) return dry >= HELP.from ? { hit: h, weights: normal.weights, lend: 0 } : null;   // the seventh miss stays a sure win
    var per = (1 - SLOTS.jackpotChance) * GAIN[dry ? 2 + dry : ui.streak || 0] * b, hit = clamp(h + want / per, 0, 1);   // per: corn for all of a win's chance
    return { hit: hit, weights: normal.weights, lend: (hit - h) * per };
  }
  function shortRun() {                                    // the last three punts all came down early
    var last = hist.slice(-3);
    return last.length === 3 && last.every(function (h) { return h.t < CARE.shortSecs; });
  }
  var seen = load("rollcorn-hang-seen"), welcome = 0;
  if (seen && Date.now() - seen >= CARE.awayDays * 864e5) {              // back after a few days: extra spins, and a warm machine
    spins += 3; hotLeft = 10; save("rollcorn-hang-spins", spins);
    ui.msg = "WELCOME BACK:  3 SPINS"; ui.daily = true; welcome = 3;
  }
  save("rollcorn-hang-seen", Date.now());
  var SHOW = "CBSLPTUHGFK";                             // the order the prize list turns over in
  var PRIZE = { B: "SHOCKWAVE", S: "AFTERBURNER", L: "SECOND KICK", P: "VORTEX", T: "TAILWIND", U: "LOCK-ON", H: "REWIND", G: "BONUS KICK", F: "+25 CORN AND A BIG LEG", K: "+15 CORN" };
  var streak = load("rollcorn-hang-streak"), spinDay = "";
  // Daily spins: three, and one more for each day in a row, up to seven. (site.js tells the front page the
  // same thing from the same two keys; if this rule changes, change it there too.)
  function dailySpins() {
    var back = welcome;                                    // the welcome-back spins are added into the message once, on the load they were given
    welcome = 0;
    spinDay = dayKey(0);
    var had = loadText("rollcorn-hang-spinday"); if (had === spinDay || had === dayKey(-1)) return;      // had for tomorrow already: the clock was set back, or he flew west over midnight. Neither paid again, nor is the run of days broken
    streak = loadText("rollcorn-hang-spinday") === dayKey(1) ? Math.min(99, (Math.floor(load("rollcorn-hang-streak")) || streak) + 1) : 1;
    var daily = Math.min(7, 2 + streak);
    spins += daily;
    save("rollcorn-hang-spinday", spinDay); save("rollcorn-hang-spins", spins); save("rollcorn-hang-streak", streak);
    if (ui.state !== "idle") return;                       // a result is on the machine: leave it there
    ui.msg = back ? "WELCOME BACK:  " + (daily + back) + " SPINS" : streak > 1 ? "DAY " + streak + ":  " + daily + " SPINS" : daily + " DAILY SPINS";
    ui.daily = true;
  }
  dailySpins();
  refill();
  var markImg = new Image(), lineImg = new Image();    // the Roll Corn logo, as the jackpot symbol; and in black, for the machine's sign
  markImg.src = "mark-512.png"; lineImg.src = "logo-black.svg";
  function mark(cx, cy, size) {
    if (markImg.complete && markImg.naturalWidth) ctx.drawImage(markImg, cx - size / 2, cy - size / 2, size, size);
    else cornEar(cx, cy + size * 0.45, size * 0.9);      // until the picture has loaded
  }

  // Leaving the machine: it settles whatever is on the reels, slides off, and the field is the punter's again.
  // It also waits out of sight when the page opens, so the first thing to do is punt; the Slots button brings it up.
  var away = true, awayAt = -9;
  function bringOut() {
    away = false; lastInput = now; slotSfx.token();
    if (gameSpins || gameFeed) {                           // the machine opens by saying what the punts since last time put into it
      ui.msg = (gameSpins ? "YOUR PUNTS EARNED " + gameSpins + (gameSpins === 1 ? " SPIN" : " SPINS") + (gameGolds ? " (" + gameGolds + " GOLDEN)" : "") : "") +
               (gameSpins && gameFeed ? "  \u00B7  JACKPOT +" + gameFeed : gameFeed ? "YOUR CORN FED THE JACKPOT:  +" + gameFeed : "");
      ui.daily = true; ui.tally = 0;
      if (gameFeed > 0) { shownPot = pot - gameFeed; potAt = now + 0.4 + FLY; flyCorn(clamp(Math.round(gameFeed / 5), 3, 12), 26, 25, "pot", 0.4); }      // and their corn is seen going into the jackpot
      gameSpins = gameFeed = gameGolds = 0;
    } else if (/^YOUR /.test(ui.msg)) { ui.msg = "MATCH 3 TO WIN"; ui.daily = false; }
    board();
  }
  function putAway() {
    slotWrapUp();
    away = true; awayAt = now; ui.auto = false;
    tone(300, 0.14, "sine", 0.06, 160);
    label("Punt");
    teeAt = now; say("Back to the field. " + HOW + (spins > 0 ? " Your " + spins + (spins === 1 ? " spin is" : " spins are") + " saved." : ""));
    board();
  }
  function slotTime() { return S.phase === "intro" || S.phase === "over"; }
  function slotVisible() { return !away && slotTime() && (spins > 0 || ui.state !== "idle" || ui.sp); }
  // This runs every frame, as does the score: the page's text and buttons are written only when what they say changes.
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function setHidden(el, hide) { if (el.hidden !== hide) el.hidden = hide; }
  function slotDom() {
    var show = !away && slotTime();
    var turning = ui.state === "spinning" || ui.state === "respin" || ui.state === "flip", small = smallWin(), choosing = asking() && !small;      // a small win keeps itself, so nothing changes places for it
    var at = document.activeElement, was = keyed && (at === spinBtn || at === keepBtn || at === doubleBtn) ? at : null;
    var waiting = away;                                    // through the punt too, and with no spins, greyed, so that the buttons beside it stay where they are
    if (waiting) { var idle = !slotTime() || spins <= 0; if (idle !== spinBtn.idle) { spinBtn.idle = idle; spinBtn.setAttribute("aria-disabled", idle ? "true" : "false"); } } else if (spinBtn.idle) { spinBtn.idle = false; spinBtn.setAttribute("aria-disabled", "false"); }
    setHidden(spinBtn, !waiting && !(show && (turning || ui.state === "kick" || ui.state === "pick" || ((ui.state === "idle" || small) && spins > 0))));
    setText(spinBtn, waiting ? (spins > 0 ? "Slots " + spins : "Slots") : ui.state === "kick" ? "Kick!" : ui.state === "pick" ? "Pick the middle ball" : turning ? "Stop the reel" : (golds > 0 ? "Golden spin (" + golds : "Spin" + (stakeNow() > 1 ? " x" + stakeNow() : "") + " (" + spins) + " left)");
    setHidden(keepBtn, !(show && choosing)); setHidden(doubleBtn, !(show && choosing));
    var slim = window.innerWidth < 620;                    // an upright phone: one row, and the machine above says the rest
    setText(keepBtn, slim ? "Keep " + ui.pend : spins > 0 ? "Keep and spin (" + spins + " left)" : "Keep " + ui.pend + " corn");
    setText(doubleBtn, slim ? (ui.state === "pair" ? "Try for 3" : "Double") : ui.state === "pair" ? "Try for three of a kind" : "Double or nothing");
    if (was && was.hidden) {                               // the keyboard goes to the button that took its place: Keep, never the gamble
      var next = !keepBtn.hidden ? keepBtn : !spinBtn.hidden ? spinBtn : null;
      if (next) next.focus({ preventScroll: true });
    }
  }
  // ---------- the reels: a strip each, and a plan made at the pull
  // A reel is the eleven symbols in REEL order. Row j is drawn at mid + (j - q) * 38, so as q falls the strip
  // runs down the window. A pull lifts each reel a hair, spins it up and runs it; then it brakes, carrying the
  // decided symbol down onto the payline. When the brake starts it picks the row it stops on and writes the
  // symbol there; every row it writes is two rows or more above the window, so nothing in view changes. Where
  // a reel is, is a function of time, so it lands exactly on time at any frame rate.
  var RL = { lift: 0.15, kick: 0.07, spinUp: 0.13, speed: 20, brake: 0.4, quick: 0.25, tease: 0.7, hurry: 0.15,
             gap: 0.14, stagger: 0.06, flipGap: 0.12 };
  var LAND = { brake: 6.6, quick: 6.6, tease: 3 };     // rows a second as the symbol reaches the line; it carries on into a small overshoot
  var ROWS = { brake: 5, quick: 4, tease: 7 };          // the least a brake travels, so what it writes is out of sight
  var reel = [0, 1, 2].map(function (i) { return { q: 0, v: 0, base: 4 * i, map: 4 * i, seam: -1e9, moving: false, T: 0 }; });
  function symAt(i, j) { var r = reel[i]; return REEL.charAt(wrap11(j + (j <= r.seam ? r.map : r.base))); }
  function reelGo(i, t0, T, kind, sym, fast) {          // kind: "brake", "quick" or "tease"; fast: auto, no lift
    var r = reel[i];
    r.base = r.map; r.seam = -1e9;
    r.q0 = r.q; r.t0 = t0; r.T = T; r.kind = kind; r.sym = sym; r.go = r.q;
    r.tb = T - RL[kind]; r.armed = false; r.tapped = false; r.moving = true; r.row = Math.floor(r.q);
    r.lift = fast || CALM ? 0 : RL.kick; r.up = fast ? 0.06 : RL.spinUp;
  }
  function cruise(r, t) {
    var s = t - r.t0, V = RL.speed;
    if (s <= 0) return { q: r.q0, v: 0 };
    if (s < r.lift) return { q: r.q0 + RL.lift * Math.sin(Math.PI * s / r.lift), v: 0 };
    s -= r.lift;
    if (s < r.up) return { q: r.q0 - V * s * s / (2 * r.up), v: V * s / r.up };
    return { q: r.q0 - V * r.up / 2 - V * (s - r.up), v: V };
  }
  function reelAt(i, t) {
    var r = reel[i];
    if (!r.moving) return;
    if (t < r.tb) { var c = cruise(r, t); r.q = c.q; r.v = c.v; return; }
    if (!r.armed) {
      var b = cruise(r, r.tb), Td = Math.max(0.05, r.T - r.tb);
      r.armed = true; r.qb = b.q; r.vb = b.v; r.Td = Td; r.lv = LAND[r.kind];
      r.J = Math.floor(b.q - Math.max((b.v + r.lv) * Td / 2, ROWS[r.kind]));
      r.D = r.qb - r.J;
      r.seam = r.J + Math.floor(r.D) - 2;
      r.map = wrap11(REEL.indexOf(r.sym) - r.J);
    }
    var u = clamp((t - r.tb) / r.Td, 0, 1), a = r.vb * r.Td, e = r.lv * r.Td;
    r.q = r.qb - (a * (u * u * u - 2 * u * u + u) + r.D * (3 * u * u - 2 * u * u * u) + e * (u * u * u - u * u));
    r.v = (a * (3 * u * u - 4 * u + 1) + r.D * (6 * u - 6 * u * u) + e * (3 * u * u - 2 * u)) / r.Td;
    if (u >= 1) { r.q = r.J; r.v = 0; r.moving = false; }
  }
  function reelBrake(i, tb) {
    var r = reel[i];
    if (!r.moving || r.tapped) return r.T;
    r.tapped = true;
    if (r.armed) {
      if (r.T - ui.t <= RL.hurry) return r.T;
      r.qb = r.q; r.vb = r.v; r.tb = ui.t; r.Td = RL.hurry; r.T = ui.t + RL.hurry; r.D = r.qb - r.J;
      return r.T;
    }
    tb = Math.max(tb, r.t0 + r.lift + r.up);              // a reel brakes from full speed, never from its start
    if (tb + RL.quick >= r.T) return r.T;
    r.tb = tb; r.T = tb + RL.quick; r.kind = "quick";
    return r.T;
  }
  function reelsLand() { for (var i = 0; i < 3; i++) if (reel[i].moving) { if (!reel[i].armed) reel[i].tb = Math.min(reel[i].tb, ui.t); reelAt(i, 1e9); } }
  function pull() {
    away = false; ui.back = null;
    pickNow(1); if (ui.state === "picked") ui.state = "idle";
    if (spins <= 0) return;
    lastInput = now;                                       // a pull is the player at the machine, auto pulls included: not a pause
    countDone(); pourDone();
    var fresh = !ui.sp;
    golds = Math.min(golds, spins);
    ui.gold = golds > 0;                                   // golden spins go first, and one at a time
    ui.betNow = stakeNow();
    spins -= ui.betNow;
    if (ui.gold) { golds -= 1; save("rollcorn-hang-golds", golds); }
    var care = careMath();
    ui.sp = ui.gold ? spinOnce({ hit: 1, weights: MATH.weights }) : care ? spinOnce(care) : spinOnce();
    if (!ui.gold && care && care.lend) {                   // a hot pull lends its corn; a pull under the normal rate pays it back
      lent = Math.max(0, lent + care.lend);
      if (lent < 0.01) lent = 0;
      save("rollcorn-hang-lent", lent.toFixed(2));
    }
    if (hotLeft > 0) hotLeft -= 1;
    pot += SLOTS.stake * SLOTS.jackpotFeed * (ui.betNow - 1);
    betScale(ui.sp);
    ui.pullPts = 10 * ui.betNow;                           // added to the rewards bar with the result, once
    spun += 1; save("rollcorn-hang-spun", spun);
    ui.daily = false;
    var syms = ui.sp.syms, tease = syms.charAt(0) === syms.charAt(1) && syms.charAt(1) === syms.charAt(2);   // three of a kind, a win: the last reel takes its time (never for a pair: a near miss)
    ui.t = 0; ui.stopped = 0; ui.state = "spinning"; ui.tease = tease;
    ui.pullNow = now; ui.stopNow = [0, 0, 0];
    ui.stopAt = ui.auto ? [0.3, 0.5, 0.7 + (tease ? 0.6 : 0)] : [0.45, 0.8, 1.15 + (tease ? 0.6 : 0)];
    if (fresh) { var showing = SHOW.charAt(Math.floor(now / 1.7) % SHOW.length); for (var fi = 0; fi < 3; fi++) reel[fi].map = wrap11(REEL.indexOf(showing) - Math.round(reel[fi].q)); }   // the first pull starts from the prize list on show
    for (var rg = 0; rg < 3; rg++) reelGo(rg, ui.auto ? 0 : rg * RL.stagger, ui.stopAt[rg], tease && rg === 2 ? "tease" : ui.auto || rg === 0 ? "quick" : "brake", ui.sp.syms.charAt(rg), !!ui.auto);
    save("rollcorn-hang-spins", spins); save("rollcorn-hang-pot", pot);
    slotSfx.lever(ui.dragged);
    say("The reels are spinning. Tap the machine to stop them.");
    board();
  }
  function stopReel() {                                              // sooner, not different
    for (var i = ui.stopped; i < 3; i++) { if (!reel[i].moving || reel[i].tapped) continue; ui.stopAt[i] = reelBrake(i, Math.max(ui.t, i > 0 ? reel[i - 1].T + RL.gap - RL.quick : 0)); return; }
  }
  function settle() {
    var sp = ui.sp;
    var won = sp.helmet ? "H" : sp.superPunt ? "S" : sp.blockers ? "B" : sp.magnet ? "P" : sp.wide ? "U" : sp.wind ? "T" : "", wonAt = won ? gain(won) : 0;
    if (won && !wonAt) {                                   // no room on the sideline: it is paid in corn instead
      sp.pay += boostValue(sp); for (var bk in BOOSTS) sp[bk] = false;
      sp.text = "SIDELINE FULL  +" + sp.pay + " CORN"; won = "";
    }
    if (sp.life && spare >= 2) {                           // two are waiting already: it is paid in corn instead
      sp.pay += boostValue(sp); sp.life = false;
      sp.text = "KICKS FULL  +" + sp.pay + " CORN";
    }
    var twice = sp.syms === "FFF" && doubleNext;           // 2X points are already waiting for the next punt: this 2X is paid in corn
    if (twice) { sp.pay += SLOTS.doubleValue; sp.text = "BIG LEG ALREADY SET  +" + sp.pay + " CORN"; }
    if (sp.syms.charAt(0) === sp.syms.charAt(1) && sp.syms.charAt(1) === sp.syms.charAt(2)) stamp(sp.syms.charAt(0));
    ui.msg = sp.text; ui.quietAt = now; ui.count = null;
    var size = ui.size = sizeOf(worth(sp) + (sp.syms === "FFF" && !twice ? SLOTS.doubleValue : 0));      // 2X points count in the show as in the sums
    ui.rewardAt = Math.max(ui.rewardAt || 0, now + SLOT_BEAT + 0.3);
    harvestAdd((ui.pullPts || 0) + (sp.big ? SLOTS.jackpotSeed : sp.pay + boostValue(sp)) * (sp.pay > 0 || sp.big ? 1 : ui.betNow || 1)); ui.pullPts = 0;
    dry = sp.big || sp.pay > 0 || boostValue(sp) ? 0 : dry + 1;
    ui.streak = dry ? 0 : (ui.streak || 0) + 1;
    ui.runBet = ui.streak === 1 ? ui.betNow || 1 : Math.min(ui.runBet || 1, ui.betNow || 1);   // the run's smallest stake
    if (ui.streak === 2) reward("2 WINS IN A ROW");
    if (ui.streak >= 3) {                                  // a spin back for every spin of the run's smallest stake, so raising it on the cue gains nothing
      ui.streak = 0; ui.threeAt = now; spins += ui.runBet; save("rollcorn-hang-spins", spins);
      reward("3 IN A ROW:  +" + ui.runBet + (ui.runBet > 1 ? " SPINS" : " SPIN"), function () { slotSfx.token(); popcorn(12, 0.6); });
    }
    if (SHOWN.popcorn[size]) popcorn(SHOWN.popcorn[size], SHOWN.popSecs[size], SLOT_BEAT);
    if (won) flyWin(won, "kit" + wonAt);                   // the prize is seen going to the sideline
    if (size >= 2) { cheerAt = now; if (size >= 3) sparkAt = now; }     // and the crowd saw it too
    if (size >= 3 && !sp.big) { burst(VW / 2, PANEL.y + 70, 30); shake = Math.max(shake, 5); }
    if (size) buzz([10, 110].concat(SHOWN.buzz[size]));    // the last stop's tick, the beat, then one pattern sized to the win
    if (sp.bonus) {                                        // three tees: the prize is whatever the player kicks
      ui.state = "kick"; ui.kickAt = now; ui.winNow = now;
      slotSfx.boost(SLOT_BEAT, true);
      say("Bonus kick! Tap when the arrow is on the gold.");
      board();
      return;
    }
    if (sp.life) { spare += 1; save("rollcorn-hang-extra", spare); flyWin("L", "lives"); }
    if (sp.syms === "FFF" && !twice) { doubleNext = true; save("rollcorn-hang-next2x", 1); flyWin("F", "next"); }
    ui.winNow = size ? now : -9;
    if (sp.big) {
      bank += sp.pay; earned += sp.pay;
      ui.tally = (ui.tally || 0) + sp.pay;
      pourJackpot(sp.pay);
      slotSfx.jackpot(SLOT_BEAT); burst(VW / 2, PANEL.y + 70, 90); shake = 14; flash = 1; fireworks();
      ui.rewardAt = Math.max(ui.rewardAt, ui.pour.t0 + ui.pour.dur + 0.3);
      ui.state = "idle";
    } else if (sp.pay > 0) {
      ui.pend = sp.pay; ui.doubles = 0;
      ui.state = sp.pair && sp.pairSym !== "C" ? "pair" : "double";       // a pair can be respun; three of a kind can be doubled
      if (size === 1) slotSfx.small(SLOT_BEAT); else slotSfx.win(size >= 3, SLOT_BEAT);
      countIn(0, sp.pay, size);
      ui.rewardAt = Math.max(ui.rewardAt, countEnd() + 0.3);
    } else {
      ui.state = "idle";
      if (boostValue(sp)) slotSfx.boost(SLOT_BEAT, true);
      if (sp.superPunt) { burst(VW / 2, PANEL.y + 70, 60); shake = 10; fireworks(); }
    }
    save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned); save("rollcorn-hang-pot", pot);
    say("Corn slots: " + sp.text.toLowerCase().replace(/\s+/g, " ") + "." + (smallWin() ? "" : ui.state === "double" ? " Keep it, or double or nothing?" : ui.state === "pair" ? " Keep it, or give it up to respin the odd reel?" : ""));
    board(); buildBalls(); buildShow();
  }
  // Give up the pair for one more turn of the odd reel. The chance of completing the three is RESPIN (0.17), and the
  // average three is worth about 28.7, so a try is worth about 4.9 corn against the pair's 5: close to an even trade.
  function respin() {
    if (ui.state !== "pair") return;
    countDone();
    note(0);
    var sp = ui.sp, other;
    ui.pend = 0; sp.pay = 0;
    if (Math.random() < RESPIN) ui.landing = sp.pairSym;
    else { do { other = REEL.charAt(Math.floor(Math.random() * REEL.length)); } while (other === sp.pairSym || clash(REEL.indexOf(other), REEL.indexOf(sp.pairSym), KC.brake)); ui.landing = other; }
    ui.state = "respin"; ui.t = 0; ui.until = 1.3;
    reelGo(sp.odd, 0, ui.until, "brake", ui.landing, false);
    ui.pullNow = now;
    slotSfx.lever();
    say("The odd reel is spinning again.");
    board();
  }
  function landRespin() {
    var sp = ui.sp, i;
    reelsLand();
    sp.syms = sp.syms.substr(0, sp.odd) + ui.landing + sp.syms.substr(sp.odd + 1);
    ui.stopNow[sp.odd] = now;
    slotSfx.stop(2);
    sp.pair = false;
    if (ui.landing === sp.pairSym) {
      for (i = 0; i < WINS.length; i++) if (WINS[i].syms === sp.syms) takeWin(sp, WINS[i]);
      betScale(sp);
      settle();
    } else {
      sp.text = "NO MATCH"; ui.msg = sp.text; ui.winNow = -9; ui.quietAt = now; ui.size = 0; ui.count = null; ui.rewardAt = Math.max(ui.rewardAt || 0, now + 0.42);
      ui.state = "idle";
      say("No match this time.");
      board();
    }
  }
  function kickGauge() { return 0.5 - 0.5 * Math.cos((now - ui.kickAt) * KICK.rate); }
  function kickNow(unseen) {                               // unseen: the game is taking the kick for a player who is not there to time it
    if (ui.state !== "kick") return;
    var g = kickGauge(), base = unseen === true ? KICK.good : Math.abs(g - KICK.sweet) <= KICK.band ? KICK.perfect : g >= 0.5 ? KICK.good : KICK.short, pay = base * (ui.betNow || 1);
    note(0);
    var size = ui.size = sizeOf(base);
    ui.pend = pay; ui.doubles = 0; ui.state = "double"; ui.winNow = now;
    ui.msg = base === KICK.perfect ? "PERFECT KICK" : base === KICK.good ? "GOOD KICK" : "SHORT KICK";
    sfx.kick(); if (size === 1) slotSfx.small(SLOT_BEAT); else slotSfx.win(size >= 3, SLOT_BEAT);
    countIn(0, pay, size); ui.rewardAt = Math.max(ui.rewardAt || 0, countEnd() + 0.3);
    if (size >= 2) cheerAt = now;
    if (size >= 3) { sparkAt = now; burst(VW / 2, PANEL.y + 70, 40); shake = 6; }
    buzz([20, 100].concat(SHOWN.buzz[size]));
    say(ui.msg.charAt(0) + ui.msg.slice(1).toLowerCase() + ": " + pay + " corn." + (smallWin() ? "" : " Keep it, or double or nothing?"));
    board();
  }
  function keep() {
    if (ui.state !== "double" && ui.state !== "pair") return;
    countDone();
    var was = earned, fresh = "";
    bank += ui.pend; earned += ui.pend;
    ui.tally = (ui.tally || 0) + ui.pend;
    if (ui.pend > 0) { flyCorn(clamp(Math.round(ui.pend / 5), 2, 10), VW / 2 - 68, PANEL.y + 166, "corn"); bankAt = now + FLY; }
    ui.quietAt = now;
    fillCob(ui.pend);
    BALLS.forEach(function (b) { if (was < b.need && earned >= b.need) fresh = b.name; });
    ui.msg = fresh ? "NEW BALL: " + fresh.toUpperCase() : "KEPT  +" + ui.pend;
    if (fresh) { sfx.gate(); burst(VW / 2, PANEL.y + 70, 40); }
    ui.state = "idle";
    save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned); note(0);
    slotSfx.keep();
    say("Kept " + ui.pend + " corn." + (fresh ? " New ball: " + fresh + ". Pick it under the game." : ""));
    board(); buildBalls(); buildShow();
  }
  // A small win keeps itself: no question for a handful of corn. For a moment after it the small button beside SPIN still
  // offers what the question did (the odd reel again, or double or nothing), and taking it puts the corn back on the machine.
  var SMALL = { corn: 25, wait: 0.5, offer: 2.5 };
  function asking() { return ui.state === "pair" || ui.state === "double"; }
  function smallWin() { return asking() && ui.pend <= SMALL.corn && !ui.doubles; }
  function keepSmall() {
    var was = { state: ui.state, pend: ui.pend, cob: cob, at: now };
    keep(); ui.back = cob === was.cob + was.pend && ui.msg.indexOf("KEPT") === 0 ? was : null;      // not once it has filled an ear or won a ball: that corn is spoken for
  }
  function backOn() { var b = ui.back; return b && ui.state === "idle" && !ui.auto && now - b.at < SMALL.offer && bank >= b.pend && !(ui.td > 0) ? b : null; }
  function putBack() {
    var b = backOn(); if (!b) return;
    ui.back = null; bank -= b.pend; earned -= b.pend; cob = Math.max(0, cob - b.pend); ui.tally = Math.max(0, (ui.tally || 0) - b.pend);
    save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned); save("rollcorn-hang-cob", cob); earEl.textContent = cob + " / " + COB;
    ui.state = b.state; ui.pend = b.pend; ui.doubles = 0;
    if (b.state === "pair") respin(); else doubleUp();
  }
  function keepOn() {                                      // the big button while a win waits: keep it, and on with the next pull
    keep();
    if (ui.state === "idle" && spins > 0 && ui.msg.indexOf("NEW BALL") !== 0) pull();
  }
  // Double or nothing is an even coin flip, decided the moment it is taken. The reels spin to show it:
  // the same three come back for double, or they come up mixed and the win is gone.
  function doubleUp() {
    if (ui.state !== "double") return;
    countDone();
    note(0);
    ui.flipWin = Math.random() < 0.5;
    ui.flipSyms = ui.flipWin ? ui.sp.syms : missSyms();
    ui.state = "flip"; ui.t = 0; ui.until = 1.2;
    for (var fr = 0; fr < 3; fr++) reelGo(fr, fr * RL.stagger, ui.until - (2 - fr) * RL.flipGap, "brake", ui.flipSyms.charAt(fr), false);
    ui.pullNow = now;
    slotSfx.lever();
    say("Double or nothing: the reels are spinning.");
    board();
  }
  function landFlip() {
    reelsLand();
    ui.state = "double";
    if (ui.flipWin) {
      var was = ui.pend, size; ui.pend *= 2; ui.doubles += 1;
      size = ui.size = sizeOf(ui.pend / (ui.betNow || 1));
      ui.msg = "DOUBLED"; ui.winNow = now; cheerAt = now; if (size >= 3) sparkAt = now;
      slotSfx.doubled(ui.doubles, SLOT_BEAT); burst(VW / 2, PANEL.y + 70, 20);
      countIn(was, ui.pend, size); buzz(SHOWN.buzz[size]); ui.rewardAt = Math.max(ui.rewardAt || 0, countEnd() + 0.3);
      say("Doubled to " + ui.pend + " corn.");
      if (ui.doubles >= 4) keep();
    } else {
      ui.sp.syms = ui.flipSyms;                                       // three different symbols that show nothing
      ui.msg = "NO MATCH"; ui.quietAt = now; ui.size = 0; ui.count = null; ui.rewardAt = Math.max(ui.rewardAt || 0, now + 0.42);
      ui.pend = 0; ui.state = "idle";
      say("No match this time.");
    }
    board();
  }
  // anything left hanging when the next punt goes up is settled the safe way
  function slotWrapUp() {
    if (ui.state === "spinning") { reelsLand(); ui.stopped = 3; settle(); }
    if (ui.state === "respin") landRespin();
    if (ui.state === "flip") landFlip();
    if (ui.state === "kick") kickNow(true);
    pickNow(1); if (ui.state === "picked") ui.state = "idle";
    if (ui.state === "double" || ui.state === "pair") keep();
    ui.rewardQ = []; flights.forEach(function (f) { if (f.t === -Infinity) f.t = 0; });   // lines still waiting are dropped; their prizes are already given
  }
  // a tap on the machine: which part was it
  function slotTap(side) {
    wake();
    lastInput = now;
    if (ui.state === "spinning") stopReel();
    else if (ui.state === "pick") { if (now - ui.pickAt > 0.4) pickNow(side === "main" || ui.tapX === undefined ? 1 : ui.tapX < VW / 2 - 38 ? 0 : ui.tapX > VW / 2 + 38 ? 2 : 1); }
    else if (ui.state === "picked") { if (now - ui.pickAt > 0.8) ui.state = "idle"; }
    else if (ui.state === "kick") kickNow();
    else if (ui.state === "respin" || ui.state === "flip") { for (var bi = 0; bi < 3; bi++) reelBrake(bi, ui.t); ui.until = Math.max(ui.t, reel[0].moving ? reel[0].T : 0, reel[1].moving ? reel[1].T : 0, reel[2].moving ? reel[2].T : 0); }
    else if (ui.state === "pair") { if (side === "right") respin(); else if (side === "main") keepOn(); else keep(); }
    else if (ui.state === "double") { if (side === "right") doubleUp(); else if (side === "main") keepOn(); else keep(); }
    else pull();
  }
  function slotTick(dt) {
    if (ui.auto) {
      if (!slotVisible() || (ui.state === "idle" && spins <= 0)) ui.auto = false;
      else if (ui.state === "idle") { ui.autoT = (ui.autoT || 0) + dt; if (ui.autoT > 0.6) { ui.autoT = 0; pull(); } }
      else if (ui.state === "pair" || ui.state === "double") { ui.autoT = (ui.autoT || 0) + dt; if (ui.autoT > 1.0 && !counting()) { ui.autoT = 0; keep(); } }
    }
    if (!ui.auto && smallWin() && now - ui.winNow > SMALL.wait && !counting()) keepSmall();
    if (counting()) {                                      // the prize counts in, one coin a step
      var ck = clamp(Math.floor((now - ui.count.t0) / ui.count.step) + 1, 0, ui.count.n);
      while (ui.count.k < ck) { ui.count.k += 1; if (!ui.count.silent) slotSfx.coin(ui.count.k); }
    }
    payNext();
    if (ui.state === "picked" && now - ui.pickAt > 2.4) { ui.state = "idle"; board(); }
    if (ui.td > 0 && ui.state === "idle" && slotVisible() && !counting() && !ui.pour && !(ui.rewardQ && ui.rewardQ.length) && now - (ui.rewardNow || -9) > 1.1 && now >= (ui.rewardAt || 0)) pickStart();
    if (ui.state === "respin" || ui.state === "flip" || ui.state === "spinning") {
      var lead = -1, was = [reel[0].moving, reel[1].moving, reel[2].moving];
      for (var ri = 0; ri < 3; ri++) if (reel[ri].moving) { reelAt(ri, ui.t + dt); lead = ri; }
      if (ui.state === "flip") for (ri = 0; ri < 3; ri++) if (was[ri] && !reel[ri].moving) { ui.stopNow[ri] = now; slotSfx.stop(ri); }
      var waitFor = ui.state === "spinning" && ui.tease && ui.stopped === 2;      // three of a kind coming: the ticks slow and climb
      if (lead >= 0 && Math.floor(reel[lead].q) !== reel[lead].row) {
        reel[lead].row = Math.floor(reel[lead].q);
        if (now - (ui.tickAt || -9) > 0.045) { ui.tickAt = now; ui.tk = (ui.tk || 0) + 1; slotSfx.tick(ui.tk, waitFor ? clamp((ui.t - ui.stopAt[1]) / Math.max(0.2, ui.stopAt[2] - ui.stopAt[1]), 0.05, 1) : 0); }
      }
    }
    if (ui.state === "respin") { ui.t += dt; if (ui.t >= ui.until) landRespin(); return; }
    if (ui.state === "flip") { ui.t += dt; if (ui.t >= ui.until) landFlip(); return; }
    if (ui.state !== "spinning") return;
    ui.t += dt;
    while (ui.stopped < 3 && ui.t >= ui.stopAt[ui.stopped]) {
      ui.stopNow[ui.stopped] = now;
      ui.stopped += 1;
      slotSfx.stop(ui.stopped - 1);
      if (ui.stopped < 3) { var nr = reel[ui.stopped], want = Math.max(ui.stopAt[ui.stopped], ui.t + RL.gap); if (!nr.armed && want > nr.T) { nr.tb += want - nr.T; nr.T = want; } ui.stopAt[ui.stopped] = nr.T; }   // never two reels on the same beat
    }
    if (ui.stopped >= 3) settle();
  }
  // The lever: drag it down and it catches at the bottom, and that is a pull. A win waiting on Keep is kept first,
  // the same as pressing Keep; the gamble always takes its own press. A tap on it pulls as before.
  function leverGrab(py) { ui.grab = true; ui.grabY = py; ui.lever = 0; ui.clicks = 0; lastInput = now; }
  function leverTo(v) {
    if (!ui.grab) return;
    ui.lever = clamp(v, 0, 1);
    while (ui.clicks < 3 && ui.lever >= 0.25 * (ui.clicks + 1)) { tone(1500 - 90 * ui.clicks, 0.014, "square", 0.03); ui.clicks += 1; }
    if (ui.lever >= 0.9) leverGo(true);
  }
  function leverGo(dragged) {
    ui.grab = false;
    if (dragged) { ui.springFrom = ui.lever; ui.springAt = now; }
    if (ui.state === "pair" || ui.state === "double") keep();
    if (ui.state === "idle" && spins > 0 && ui.msg.indexOf("NEW BALL") !== 0) { ui.dragged = dragged; pull(); ui.dragged = false; }
    ui.lever = 0;
  }
  function leverRelease() {
    if (!ui.grab) return;
    if (ui.lever >= 0.55) leverGo(true);
    else if (ui.lever < 0.08) leverGo(false);
    else { ui.grab = false; tone(240, 0.08, "sine", 0.05); ui.springFrom = ui.lever; ui.springAt = now; ui.lever = 0; }
  }
  // The bonus kick is timed against its gauge, so a press on Kick! kicks as it goes down. The click that ends that press is
  // the same press and does nothing more: by then the button would be answering the Keep question the kick raised.
  var kickPressed = false, kickUpAt = -1e9;
  spinBtn.addEventListener("pointerdown", function (e) { if (e.button || ui.state !== "kick") return; kickPressed = true; slotTap("main"); });
  window.addEventListener("pointerup", function () { if (kickPressed) { kickPressed = false; kickUpAt = Date.now(); } });
  window.addEventListener("pointercancel", function () { kickPressed = false; });
  spinBtn.addEventListener("click", function () { if (away) { if (slotTime() && spins > 0) bringOut(); return; } if (kickPressed || Date.now() - kickUpAt < 700 || smallWin() && now - (ui.winNow || -9) < 0.4) return; slotTap("main"); });
  // The press that stopped the last reel must not also answer the question that reel raised.
  keepBtn.addEventListener("click", function () { if (now - Math.max(ui.winNow || -9, ui.quietAt || -9) > 0.4) keepOn(); });
  doubleBtn.addEventListener("click", function () { if (ui.state === "pair") respin(); else doubleUp(); });

  function finish() {
    S.pts = Math.floor(S.pts); S.earn = cornFor(S.pts); S.got += S.earn; fillCob(S.earn);       // paid by the yard
    S.phase = "over";
    trio.push(S.pts);
    if (trio.length === 3) {                               // three rounds of three punts, each worse than the last: lean their way
      games.push(Math.max.apply(null, trio)); trio = [];
      var g3 = games.slice(-3);
      if (g3.length === 3 && g3[0] > g3[1] && g3[1] > g3[2]) { hotLeft = Math.max(hotLeft, 4); mercyNext = true; }
    }
    S.wait = 0;
    S.rw = 0; S.rewindFrom = S.dist;
    tone(240, 0.55, "sine", 0.045, 520);
    var before = earned;
    bank += S.got; earned += S.got;
    var feed = Math.max(0, S.got);                         // every ear caught on the field also goes into the jackpot
    pot += feed; gameFeed += feed;
    best = Math.max(best, load("rollcorn-hang-best")); if (S.t > best) { best = S.t; save("rollcorn-hang-best", best.toFixed(2)); }
    var kept = load(BEST_KEY); if (kept > bestPts && kept !== S.banked) bestPts = kept;
    if (S.pts > bestPts) { bestPts = S.pts; S.newBest = true; save(BEST_KEY, bestPts); }
    S.every = fly.every; S.lines = linesOf(S.pts + 8 * fly.every); S.topWas = load(topKey()); topDay = Math.max(S.topWas, S.pts); if (S.pts > S.topWas) save(topKey(), S.pts);
    if (rival && !rivalBeat && S.pts > rival) S.beatFriend = rivalBeat = true;
    var today = dayStats(0);
    save(dayKey(0), [(today.sum + S.t).toFixed(2), today.count + 1, Math.max(today.best, S.t).toFixed(2)].join(","));
    if (S.bestGold) { spins += 1; golds += 1; S.golds = (S.golds || 0) + 1; save("rollcorn-hang-golds", golds); }   // the golden spin for passing the best, banked along with the best
    var spinsWas = spins;
    S.newSpins = spinsFor(S.gains);
    var lvWas = levelOf(xp);
    xp += S.pts; save("rollcorn-hang-xp", xp);
    if (levelOf(xp) > lvWas) { S.levelUp = levelOf(xp); spins += 2 * (S.levelUp - lvWas); }
    S.near = nearMiss();
    if (spun === 0 && spins === 0 && S.newSpins === 0) S.newSpins = 1;   // a first spin on the house, however short the first punt
    spins += S.newSpins;
    save("rollcorn-hang-spins", spins);
    S.goalDone = goalCount(); drillEnd();
    S.paid = (S.paid || 0) + spins - spinsWas + (S.golds || 0); gameSpins += S.paid; gameGolds += (S.golds || 0) + (S.goalDone ? 2 : 0);      // every spin this punt paid, whatever it was for: the board and the machine both say this number
    shownBank = bank - feed; bankAt = now + 0.5;           // the pile on show counts this punt's corn in
    stepUp();
    save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned); save("rollcorn-hang-pot", pot);
    S.spot = landedAt();
    S.kind = S.newBest ? "Your longest punt ever. Enjoy that one." :
             lastPts > 0 && S.pts > lastPts ? "Up from " + lastPts.toLocaleString("en-US") + " yards last time. Nice." :
             KIND[Math.floor(Math.random() * KIND.length)];
    var personal = S.newBest || (lastPts > 0 && S.pts > lastPts);   // a line about this punt already said it
    lastPts = S.pts;

    // remember how this one was played
    var code = (CAUSES[S.cause] || { code: "-" }).code;
    hist.push({ d: S.pts, t: Math.round(S.t * 100) / 100, c: code, bs: S.boosts, bt: S.carts, y: Math.round(S.ySum / Math.max(S.t, 0.1)),
                cv: -1, k: Math.max(0, S.got - S.earn) });
    if (hist.length > 20) hist.shift();

    // the nemesis: face it ten punts running and it is beaten
    var last10 = hist.slice(-10);
    if (nem) {
      if (code === nem) {
        nemFree = 0;
        var times = last10.filter(function (h) { return h.c === nem; }).length, nm = causeOf(nem).name;
        if (!personal) S.kind = nm.charAt(0).toUpperCase() + nm.slice(1) + " again: " + times + " of your last " + last10.length + ". You will get it.";
      } else if (++nemFree >= 10) {
        S.kind = "Ten punts and " + causeOf(nem).name + " never got you. Beaten.";
        S.beat = true;
        bank += 50; earned += 50; S.got += 50;
        hist.forEach(function (h) { if (h.c === nem) h.c = "-"; });
        nem = ""; nemFree = 0;
      }
    }
    if (!nem && last10.length >= 6) {
      var tally = {}, worst = "", most = 3;
      last10.forEach(function (h) { if (h.c === "R") { tally[h.c] = (tally[h.c] || 0) + 1; if (tally[h.c] > most) { most = tally[h.c]; worst = h.c; } } });
      if (worst) { nem = worst; nemFree = 0; }
    }
    BALLS.forEach(function (b) { if (before < b.need && earned >= b.need) S.unlocked = b.name; });   // after the nemesis bonus, so a ball it unlocks is named
    // the type: say so when it changes
    var nowType = readType();
    if (nowType && nowType === ptype) typeWait = 0;
    else if (nowType && (!ptype || ++typeWait >= 4)) {      // a new type has to show up four punts running before it sticks
      S.typeLine = (ptype ? "You have become " : "You are ") + TYPES[nowType][0] + ". " + TYPES[nowType][1];
      ptype = nowType; typeWait = 0;
    }
    save("rollcorn-hang-hist", JSON.stringify(hist)); save("rollcorn-hang-type", ptype);
    save("rollcorn-hang-nem", nem); save("rollcorn-hang-nemfree", nemFree); save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned);

    // today's mandala gets a petal
    var petals = todayPetals();
    petals.push([Math.round(S.t * 10) / 10, code]);
    if (petals.length > 72) petals.shift();
    save(mandalaKey(), JSON.stringify(petals));
    drawMandala();

    if (S.newBest || S.unlocked || S.beat) { sfx.gate(); burst(VW / 2, 300, 50); if (S.beat) fireworks(); } else if (S.drills) sfx.drill(); else roar(0.25);
    S.news = newsLine(); S.why = reason(); S.stand = VW > 700 ? 0.72 : S.near || S.news || S.beatFriend || (S.newBest && played > 2) ? 1.7 : 1.2;
    label("Punt again");
    shareBtn.hidden = false; shareBtn.textContent = S.beatFriend ? "Send it back" : "Share";
    say(S.cause + ". " + S.pts.toLocaleString("en-US") + " yards" + (S.newBest ? ", your longest" : "") + "." + (S.unlocked ? " New ball: " + S.unlocked + "." : "") + (S.goalDone ? " Today's goal is done." : "") +
        (S.paid ? " " + S.paid + (S.paid === 1 ? " spin" : " spins") + " won" + (S.golds || S.goalDone ? ", " + ((S.golds || 0) + (S.goalDone ? 2 : 0)) + " golden" : "") + ", " + spins + " waiting." : spins ? " " + spins + (spins === 1 ? " spin" : " spins") + " waiting." : ""));
    board();
    buildBalls(); buildShow();
  }

  // The two lines of the board that are about this punt. The white one is the one true reason to go again, the nearest thing first. What was won
  // goes on the gold one under it, so the one never takes the other's place.
  function yds(n) { return n.toLocaleString("en-US") + (n === 1 ? " yard" : " yards"); }
  function almost() {                                    // the drill that is nearly done
    var best = null;
    drill.on.forEach(function (d) { var p = d.had / d.need; if (!d.done && !DRILLS[d.id].one && p >= 0.6 && (!best || p > best.p)) best = { p: p, d: d }; });
    return best && drillText(best.d) + ": " + Math.floor(best.d.had).toLocaleString("en-US") + " of " + best.d.need.toLocaleString("en-US");
  }
  function reason() {
    var short = bestPts - S.pts, gap = rival - S.pts;
    return S.beatFriend ? "You beat your friend by " + yds(S.pts - rival) :
           rival && !rivalBeat && gap > 0 && gap <= rival * 0.4 ? yds(gap) + " short of your friend" :
           S.near ? S.near :
           S.newBest && S.bestPtsWas ? "New best by " + yds(S.pts - S.bestPtsWas) :
           !S.newBest && short > 0 && short <= bestPts * 0.05 ? yds(short) + " short of your best" :
           !S.newBest && S.topWas && S.pts > S.topWas ? "Best of the day, by " + yds(S.pts - S.topWas) :
           (played > 3 && almost()) || (S.landings > 2 && S.struck ? "Clean on " + S.struck + " of " + S.landings + " landings, " + S.dead + " dead on" : S.cause || S.kind);
  }
  function newsLine() {
    var n = (S.rankUp ? 1 : 0) + (S.goalDone ? 1 : 0) + (S.unlocked ? 1 : 0), one = n < 2;
    return [S.rankUp ? (one ? "Promoted to " : "") + S.rankUp : "", S.goalDone ? "Goal done" + (one ? ", tomorrow " + tomorrow() + " spins" : "") : "", S.unlocked ? "New ball" + (one ? ": " + S.unlocked : "") : "", !n && S.levelUp && played > 2 ? "Level " + S.levelUp : ""].filter(Boolean).join("  \u00B7  ");
  }
  function tomorrow() { return Math.min(7, 3 + streak); }

  // ---------- page controls ----------

  // One goal a day, picked by the date, about seven punts long. Finishing it pays two golden spins.
  var GOALS = [
    { id: "yards", n: 12000, text: "Punt for 12,000 yards in all", short: "Yards" },
    { id: "boosts", n: 120, text: "Hit 120 boosts", short: "Boosts" },
    { id: "tramps", n: 25, text: "Bounce off 25 trampolines", short: "Trampolines" },
    { id: "kern", n: 1500, text: "Earn 1,500 corn", short: "Corn" },
    { id: "carts", n: 25, text: "Blow up 25 popcorn carts", short: "Popcorn carts" },
    { id: "kicks", n: 18, text: "Get kicked on by 18 punters", short: "Punters" },
    { id: "trucks", n: 50, text: "Knock down 50 players", short: "Players down" }
  ];
  var goalKey, goal, goalDone, goalN;
  function goalToday() {                                   // the goal goes by the player's own date, as its saved count does
    goalKey = dayKey(0).replace("-day-", "-goal-");
    goal = GOALS[Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5) % GOALS.length];
    var had = loadText(goalKey).split("|");                // "which goal | how far": a count is never read against another goal
    goalDone = had[had.length - 1] === "done";
    goalN = goalDone ? goal.n : had[0] === goal.id ? Math.min(goal.n, parseFloat(had[1]) || 0) : 0;
  }
  goalToday();
  function goalShow() {
    goalEl.textContent = goalDone ? "Done" : Math.floor(goalN).toLocaleString("en-US") + " / " + goal.n.toLocaleString("en-US"); goalEl.title = goal.text;
    var gl = document.getElementById("cc-goal-label"); if (gl) gl.textContent = "Goal: " + goal.short.toLowerCase();
  }
  function goalLine(brief) { return goalDone ? "Today's goal is done, tomorrow " + tomorrow() + " spins" : "Today: " + (brief ? goal.n.toLocaleString("en-US") + " " + goal.short.toLowerCase() : goal.text.charAt(0).toLowerCase() + goal.text.slice(1)) + " for 2 golden spins"; }
  function goalCount() {                                   // after each punt
    if (goalDone) return false;
    var kept = loadText(goalKey).split("|"); if (kept[kept.length - 1] === "done") { goalDone = true; goalN = goal.n; goalShow(); return false; }      // done and paid in another tab
    if (kept[0] === goal.id) goalN = Math.max(goalN, parseFloat(kept[1]) || 0);
    var was = goalN; goalN += { yards: S.pts, boosts: S.boosts, tramps: S.tramps, kern: Math.max(0, S.got), carts: S.carts, kicks: S.kicks, trucks: S.trucks }[goal.id] || 0;
    if (goalN >= goal.n) { goalDone = true; goalN = goal.n; spins += 2; golds += 2; save("rollcorn-hang-spins", spins); save("rollcorn-hang-golds", golds); save(goalKey, goal.id + "|done"); goalShow(); return true; }
    S.goalMoved = Math.floor(goalN) > Math.floor(was);
    save(goalKey, goal.id + "|" + goalN.toFixed(1)); goalShow();
    return false;
  }
  // Drills: three on the go at all times, each replaced as it is done. Three done is a step up the depth chart, and the
  // drills get longer as the rank gets higher. "one" counts a single punt; the rest add up from punt to punt.
  // The places past the stadium: how loud the crowd is there (the stadium is 1), and what the results say of a punt that ends there
  var LOUD = { melrose: 0.85, clinton: 0.62, dubuque: 0.60, pedmall: 0.55, linn: 0.45, market: 0.42, campus: 0.36, dorms: 0.50, river: 0.30, landing: 0.45, greek: 0.62, angel: 0.16, corn: 0.30, wind: 0.22 };
  var STREET = { clinton: 0.62, dubuque: 0.60, college: 0.55, washington: 0.50, iowa: 0.58, linn: 0.45, market: 0.42, bloomington: 0.36, gilbert: 0.36, melrose: 0.85, "south": 0.40, "southbridge": 0.30, "southgilbert": 0.42, "southgrove": 0.50, "park": 0.25, "heights": 0.20, "green": 0.45, "greendodge": 0.25, "greenjohnson": 0.60, "goose": 0.20, "goosebrown": 0.20, "west": 0.60, "strip": 0.40, "strip2": 0.40, "strip3": 0.40, "summit": 0.20, "summitsouth": 0.30, "summitcottages": 0.20, "summitwest": 0.35, "arts": 0.45, "arts2": 0.40, "arts3": 0.30, "arts4": 0.40 };
  function loudAt(k) { return LOUD[k] || STREET[k] || STREET[String(k).split("-")[0]] || 0.3; }
  var LANDED = {
    melrose: "It came down on Melrose Avenue.", clinton: "It came down on Clinton Street.", dubuque: "It came down on Dubuque Street.", pedmall: "It made it to the Ped Mall.", linn: "It made it to the Northside, on Linn Street.", market: "It made it to the Northside, on Market Street.",
    campus: "It came down by the old campus.", dorms: "It came down by the dorms.", river: "It made it to the river.", landing: "It made it out to Iowa River Landing.", greek: "It came down on fraternity row.", angel: "It came down near the Black Angel.", corn: "All the way out to the corn.", wind: "It made it out to the wind farm."
  };
  function landedAt() {                                  // what it came down beside, once it is out of the stadium
    if (S.place === "bowl") return "";
    var on = fly.road.filter(function (e) { return fly.z >= e.a && fly.z < e.b; })[0], spot = on && window.RCRoute && window.RCRoute.near ? window.RCRoute.near(on.k, fly.z - on.a, on) : null;
    if (fly.road.some(function (e) { return e.bar && Math.abs(fly.z - e.bar) < 11; })) return "It came down right in front of The Airliner.";
    if (spot && spot.say) return spot.say;
    if (spot) return spot.name ? "It came down in front of " + spot.name + ", on " + spot.on + "." : "It came down on " + spot.on + ".";
    return LANDED[S.place] || "";
  }
  var DRILLS = {
    perfect: { n: [1, 2, 4, 6], text: "Hit # perfect punt@", got: function () { return S.perfect; } },
    far: { n: [250, 1000, 2000, 3000], one: true, text: "Go # yards in one punt", got: function () { return Math.floor(S.pts); } },
    total: { n: [600, 4000, 8000, 13000], text: "Punt for # yards in all", got: function () { return Math.floor(S.pts); } },
    dive: { n: [2, 30, 60, 100], text: "Dive onto # boosts", got: function () { return S.dived; } },
    out: { n: [1, 2, 3, 4], text: "Punt it out of the stadium # time@", got: function () { return S.places > 0 ? 1 : 0; } },
    bar: { n: [1, 1, 2, 2], text: "Fly past The Airliner # time@", got: function () { return S.bars; } },
    places: { n: [3, 6, 9, 12], one: true, text: "Reach # places past the stadium", got: function () { return S.places; } },
    sweet: { n: [1, 6, 15, 25], text: "Let go dead on # time@", got: function () { return S.sweets; } },
    boost: { n: [4, 45, 90, 150], text: "Hit # boosts", got: function () { return S.boosts; } },
    truck: { n: [1, 15, 35, 60], text: "Knock down # player@", got: function () { return S.trucks; } },
    close: { n: [1, 12, 28, 45], text: "Clear # returner@ by inches", got: function () { return S.closes; } },
    run: { n: [2, 5, 8, 10], one: true, text: "Hit # boosts without touching grass", got: function () { return S.chainMax; } },
    cart: { n: [1, 10, 20, 35], text: "Blow up # popcorn cart@", got: function () { return S.carts; } },
    kicks: { n: [1, 6, 12, 20], text: "Get kicked on # time@", got: function () { return S.kicks; } },
    tramp: { n: [2, 9, 18, 30], text: "Bounce off # trampolines", got: function () { return S.tramps; } },
    ball: { n: [1, 2, 3, 5], text: "Bounce off # blimp@", got: function () { return S.blimps; } },
    fired: { n: [2, 6, 12, 20], text: "Get fired # times by a passing machine", got: function () { return S.fired; } },
    drums: { n: [1, 3, 5, 8], text: "Skip across # drumline@", got: function () { return S.drums; } },
    rides: { n: [1, 3, 5, 8], text: "Get carried # time@", got: function () { return S.rides; } },
    shows: { n: [1, 5, 10, 15], text: "Set off fireworks # time@", got: function () { return S.shows; } },
    fires: { n: [1, 3, 8, 12], text: "Catch fire # time@", got: function () { return S.fires; } }
  };
  var DRILL_ORDER = ["far", "dive", "tramp", "out", "sweet", "bar", "cart", "perfect", "total", "truck", "places", "kicks", "boost", "ball", "run", "close", "fires", "fired", "drums", "rides", "shows"];
  var RANKS = ["Walk-on", "Redshirt", "Special teams", "Second string", "Starter", "Captain", "All-Conference", "All-American", "Legend"];
  var drill = { rank: 0, stars: 0, next: 3, on: [] };
  function rankName(r) { return r < RANKS.length ? RANKS[r] : "Legend " + (r - RANKS.length + 2); }
  function drillLevel() { return Math.min(3, Math.floor(drill.rank / 2)); }
  function drillNew(id) { return { id: id, need: DRILLS[id].n[drillLevel()], had: 0, done: false }; }
  function drillSave() { save("rollcorn-hang-drills", JSON.stringify(drill)); }
  function drillLoad() {
    var d = null;
    try { d = JSON.parse(loadText("rollcorn-hang-drills") || "null"); } catch (e) { d = null; }
    if (d && Array.isArray(d.on)) {
      drill.rank = clamp(Math.floor(Number(d.rank)) || 0, 0, 1e6); drill.stars = clamp(Math.floor(Number(d.stars)) || 0, 0, 2); drill.next = clamp(Math.floor(Number(d.next)) || 0, 0, 1e6);
      drill.on = d.on.filter(function (x) { return x && Object.prototype.hasOwnProperty.call(DRILLS, x.id) && Number(x.need) > 0; }).slice(0, 3).map(function (x) { return { id: x.id, need: Number(x.need), had: Number(x.had) || 0, done: !!x.done }; });
    }
    drillFill();
  }
  drillLoad();
  function drillFill() {                                 // done ones go, new ones come up
    drill.on = drill.on.map(function (d) { return d.done ? null : d; });
    while (drill.on.length < 3) drill.on.push(null);
    for (var i = 0; i < 3; i++) while (!drill.on[i]) {
      var id = DRILL_ORDER[drill.next++ % DRILL_ORDER.length];
      if (drill.next === 4 && !drill.rank && !drill.stars) { drill.next = 3; id = DRILL_ORDER[i]; }                    // a new player starts with the first three
      if (!drill.on.some(function (d) { return d && d.id === id; })) drill.on[i] = drillNew(id);
    }
  }
  function drillAt(d) { return d.done ? d.need : Math.min(d.need, d.had + (S && (S.phase === "play" || S.phase === "dead") ? DRILLS[d.id].got() : 0)); }
  function drillText(d) { return DRILLS[d.id].text.replace("#", d.need.toLocaleString("en-US")).replace("@", d.need === 1 ? "" : "s"); }
  function drillTick() {                                 // in the air: has one just been done?
    for (var i = 0; i < 3; i++) {
      var d = drill.on[i];
      if (d.done || drillAt(d) < d.need) continue;
      d.done = true; d.doneAt = now; drill.stars += 1; S.drills = (S.drills || 0) + 1;
      var pay = 15 * (drillLevel() + 1); S.got += pay; S.drillPay = (S.drillPay || 0) + pay;       // what a drill pays does not count as corn caught
      if (drill.stars >= 3) {
        drill.stars = 0; drill.rank += 1; S.rankUp = rankName(drill.rank); spins += 2; S.paid = (S.paid || 0) + 2; save("rollcorn-hang-spins", spins);
        roar(0.9);                                         // the new rank is on the results; nothing is said in the air
      }
      drillSave();
    }
  }
  function drillEnd() {                                  // the punt is down: what adds up is kept
    drill.on.forEach(function (d) { if (!d.done && !DRILLS[d.id].one) d.had = Math.min(d.need, d.had + DRILLS[d.id].got()); });
    S.drillCard = drill.on.map(function (d) { return { text: drillText(d), at: d.done ? d.need : DRILLS[d.id].one ? Math.min(d.need, DRILLS[d.id].got()) : d.had, need: d.need, done: d.done }; });
    S.rankShown = rankName(drill.rank); S.starsShown = drill.stars;
    drillFill(); drillSave();
  }
  // A challenge: a shared link carries the yards to beat. (Links from before were in points, under another name.)
  var rival = 0, rivalBeat = false;                      // rivalBeat: passed on this visit, so it no longer stands
  try { rival = Math.min(999999, Math.max(0, parseInt((/[?&]yards=(\d{1,6})/.exec(location.search) || [])[1], 10) || 0)); } catch (e) { rival = 0; }
  // Between punts, one thing worth trying that has not been done much yet.
  function tip() {
    return usedEver < 3 && pocket && pocket !== "H" ? (COARSE ? "Tap the badge in the corner" : "Press E in the air") + " to use your " + POWERS[pocket].toLowerCase() : "";
  }
  // Five upgrades, three levels each, and every level makes the next punt go farther. Each costs corn and pays a spin; finishing
  // the lot pays ten and opens a bigger stadium, with fifteen more on top. (The saves hold only the levels, in this order.)
  var BUILD = [["Weight room", 150, "stronger leg"], ["Trampolines", 250, "bigger boosts"], ["Popcorn stand", 400, "more explosions"], ["Special teams", 600, "more teammates"], ["Turf crew", 900, "longer bounces"]];
  var bd = loadText("rollcorn-hang-build").split("|"), stadium = parseInt(bd[0], 10) || 1, built = (bd[1] || "0,0,0,0,0").split(",").map(function (v) { return clamp(parseInt(v, 10) || 0, 0, 3); });
  while (built.length < BUILD.length) built.push(0);
  var buildEl = document.getElementById("cc-build"), buildNote = document.getElementById("cc-build-note");
  function pc(v) { return Math.round(100 * v) + "%"; }
  function lasts(u) { return window.RCFlight.Flight.prototype.most.call({ up: { punter: u } }); }      // how many last kicks he starts with, with Special teams built that far
  var DOES = [function (u) { return "punts leave the foot " + pc(0.30 * u) + " faster, and the ball can fly " + pc(window.RCFlight.RAMP.top * u) + " faster before the air slows it down"; },
              function (u) { return "trampolines, drums and blimps throw it " + pc(0.40 * u) + " harder"; },
              function (u) { return "carts and fireworks throw it " + pc(0.35 * u) + " harder and clear " + Math.round(21 + 60 * u) + " yards"; },
              function (u) { return pc(0.5 * u) + " more punters and runners, " + (lasts(u) > 1 ? "two last kicks instead of one, " : "") + "and " + pc(0.4 * u) + " more time for a last kick"; },
              function (u) { return "it rolls " + pc(1 / (1 - 0.30 * u) - 1) + " farther and holds its speed as it bounces"; }];      // u: how far it is built, as perk() has it
  function partsAt(n) { return n < 8 ? Math.max(1 - Math.exp(-n / 5), 0.13 * n) : Math.min(1.5, 1 + 0.03 * (n - 8)); }      // n levels built, in this stadium and the ones before: 0 to 1 over the first eight, and a little more with each one after them
  function perk(i) { return partsAt((stadium - 1) * 3 + built[i]); }
  function offer() { var i, at = -1; for (i = 0; i < BUILD.length; i++) if (built[i] < 3 && bank >= buildCost(i) && (at < 0 || buildCost(i) < buildCost(at))) at = i; return at; }      // the cheapest one there is corn for
  function nextUp() { var i, at = -1; for (i = 0; i < BUILD.length; i++) if (built[i] < 3 && (at < 0 || buildCost(i) < buildCost(at))) at = i; return at; }      // the cheapest there is, whether or not there is corn for it
  var GIVES = [function (u) { return pc(0.30 * u) + " faster off the foot"; }, function (u) { return "trampolines throw it " + pc(0.40 * u) + " harder"; }, function (u) { return "carts and fireworks throw it " + pc(0.35 * u) + " harder"; },
               function (u) { return lasts(u) > 1 ? "two last kicks, " + pc(0.5 * u) + " more punters" : pc(0.5 * u) + " more punters, " + pc(0.4 * u) + " more time to kick"; }, function (u) { return "rolls " + pc(1 / (1 - 0.30 * u) - 1) + " farther"; }];      // the same measures as DOES, in the few words the bar on the board has room for
  function perkNext(i) { var n = (stadium - 1) * 3 + built[i] + 1; return typeof partsAt === "function" ? partsAt(n) : 1 - Math.exp(-n / 5); }
  function capital(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function buy(i) {
    if (built[i] >= 3 || bank < buildCost(i)) return false;
    boughtSay = "Bought: " + GIVES[i](perkNext(i)); markWas = i === 0 && teeing() ? fly.firstDown(angleNow(), 1.08, doubleNext ? 1.22 : 1) : 0;
    bank -= buildCost(i); built[i] += 1; spins += 1;
    var all = built.every(function (v) { return v >= 3; });
    if (all) { boughtSay = "Stadium finished: 10 spins"; spins += 10; stadium += 1; built = [0, 0, 0, 0, 0]; sfx.gate(); fireworks(); } else slotSfx.boost();
    if (S.phase === "intro" || S.phase === "over") { fly.up = { leg: perk(0), hop: perk(1), cart: perk(2), punter: perk(3), turf: perk(4) }; fly.boots = fly.most(); }      // it is his from the next kick on, and the field in front of him stays the one he was looking at
    save("rollcorn-hang-build", stadium + "|" + built.join(",")); save("rollcorn-hang-kernels", bank); save("rollcorn-hang-spins", spins);
    say(all ? "Stadium finished! 10 spins, and a bigger one to build." : BUILD[i][0] + " upgraded: " + BUILD[i][2] + ". 1 spin."); boughtAt = now;
    board(); buildShow(); return true;
  }
  var boughtAt = -9, boughtSay = "", markWas = 0, offerAt = null;      // markWas: where a perfect kick came down before the leg got stronger (scout)
  function buildCost(i) { return Math.round(BUILD[i][1] * (built[i] + 1) * (1 + 0.5 * (stadium - 1)) / 10) * 10; }
  function buildShow() {
    if (QUIET || !buildEl) return;
    var done = built.reduce(function (a, b) { return a + b; }, 0), had = [].indexOf.call(buildEl.children, document.activeElement);
    buildEl.textContent = "";
    BUILD.forEach(function (it, i) {
      var b = document.createElement("button"), full = built[i] >= 3, cost = buildCost(i);
      b.type = "button"; b.className = "cc-mini cc-ball";
      b.textContent = it[0] + " " + built[i] + "/3: " + DOES[i](partsAt((stadium - 1) * 3 + Math.min(3, built[i] + 1))) + (full ? " \u00B7 done" : " \u00B7\u00A0" + cost.toLocaleString("en-US") + "\u00A0corn");
      // greyed, not disabled: a disabled button drops the keyboard's focus, and a press on this one does nothing anyway
      b.setAttribute("aria-disabled", full || bank < cost ? "true" : "false");
      b.addEventListener("click", function () {
        if (!buy(i) && !keyed) b.blur();
      });
      buildEl.appendChild(b);
    });
    if (keyed && had >= 0 && buildEl.children[had]) buildEl.children[had].focus({ preventScroll: true });   // the keyboard stays where it was
    if (buildNote) buildNote.textContent = "Stadium " + stadium + ": " + done + " of 15 done. Every upgrade makes your punts go farther and pays a spin. Finish all 15 for 10 more.";
  }
  // "off" greys the button without disabling it: a disabled button drops the keyboard's focus, and a press there does nothing anyway
  function label(text, off) { btn.textContent = text; btn.setAttribute("aria-disabled", off ? "true" : "false"); }
  function say(text) { statusEl.textContent = text; }
  var oldEl = document.getElementById("cc-old"), oldCell = document.getElementById("cc-old-cell");      // the record from before the new rules
  function board() {
    if (QUIET) return;
    slotDom();
    setText(scoreEl, Math.floor(S.pts).toLocaleString("en-US"));
    bestEl.textContent = bestPts.toLocaleString("en-US");
    if (oldEl) { oldEl.textContent = bestOld.toLocaleString("en-US"); if (oldCell) oldCell.hidden = !bestOld; }
    kernEl.textContent = (bank + (S.phase === "over" ? 0 : S.got)).toLocaleString("en-US");
    potEl.textContent = Math.floor(pot).toLocaleString("en-US");
    earEl.textContent = cob + " / " + COB;
    typeEl.textContent = ptype ? TYPES[ptype][0] : hist.length >= 10 ? TYPES.natural[0] : "Known after " + (10 - hist.length) + " more punt" + (hist.length === 9 ? "" : "s");
    nemEl.textContent = nem ? causeOf(nem).name.replace(/^the /, "The ") + " \u00B7 " + nemFree + "/10" : "None yet";
  }

  // ---------- the mandala: one petal for every punt today, as long as the punt hung,
  //            coloured by what brought it down
  function mandalaKey() { return dayKey(0).replace("-day-", "-mandala-"); }
  function todayPetals() {
    var p = [];
    try { p = JSON.parse(loadText(mandalaKey()) || "[]"); } catch (e) {}
    return Array.isArray(p) ? p.filter(function (pt) { return Array.isArray(pt) && pt[0] >= 0; }) : [];
  }
  function drawMandala() {
    var m = mandala.getContext("2d"), petals = todayPetals(), n = Math.max(petals.length, 12), size = mandala.width, c = size / 2;
    var bestT = 0, i;
    petals.forEach(function (pt) { bestT = Math.max(bestT, pt[0]); });
    m.clearRect(0, 0, size, size);
    m.fillStyle = "#FBF8EC"; m.beginPath(); m.arc(c, c, c - 4, 0, Math.PI * 2); m.fill();
    m.strokeStyle = "#E3E0D0"; m.lineWidth = 2;
    [0.36, 0.62, 0.9].forEach(function (r) { m.beginPath(); m.arc(c, c, (c - 8) * r, 0, Math.PI * 2); m.stroke(); });
    for (i = 0; i < petals.length; i++) {
      var a = -Math.PI / 2 + i / n * Math.PI * 2, t = petals[i][0], cause = causeOf(petals[i][1]);
      var len = (c - 12) * (0.28 + 0.7 * Math.min(1, Math.sqrt(t / Math.max(bestT, 8)))),   // measured against today's longest
          wide = Math.max(7, Math.min(22, Math.PI * len / n * 1.5));
      m.save();
      m.translate(c, c); m.rotate(a);
      m.fillStyle = cause ? cause.color : "#9A9685"; m.strokeStyle = "#000"; m.lineWidth = t === bestT ? 3 : 1.4; m.lineJoin = "round";
      m.globalAlpha = 0.9;
      m.beginPath();
      m.moveTo(14, 0);
      m.quadraticCurveTo(len * 0.55, -wide, len, 0);
      m.quadraticCurveTo(len * 0.55, wide, 14, 0);
      m.fill(); m.stroke();
      if (t === bestT) { m.fillStyle = "#FFCD00"; m.globalAlpha = 1; m.beginPath(); m.arc(len, 0, 4.5, 0, Math.PI * 2); m.fill(); m.stroke(); }
      m.restore();
    }
    m.fillStyle = "#FFCD00"; m.strokeStyle = "#000"; m.lineWidth = 2.5;
    m.beginPath(); m.arc(c, c, 13, 0, Math.PI * 2); m.fill(); m.stroke();
    var day = dayStats(0), all = Math.max(petals.length, day.count), longest = Math.max(bestT, day.best);     // the picture keeps 72 petals; the day keeps count of them all
    mandalaNote.textContent = petals.length ? all + (all === 1 ? " punt" : " punts") + " today. Longest " + longest.toFixed(1) + " seconds." : "Your first punt today starts it.";
    saveBtn.hidden = !petals.length;
  }
  saveBtn.addEventListener("click", function () {
    var a = document.createElement("a");
    a.download = "hang-time-" + dayKey(0).replace("rollcorn-hang-day-", "") + ".png";
    a.href = mandala.toDataURL("image/png");
    a.click();
  });
  function buildBalls() {
    if (QUIET) return;
    var had = [].indexOf.call(ballsEl.children, document.activeElement);
    ballsEl.textContent = "";
    BALLS.forEach(function (it) {
      var b = document.createElement("button"), open = earned >= it.need;
      b.type = "button";
      b.className = "cc-mini cc-ball";
      b.disabled = !open;
      b.textContent = open ? it.name + ": " + it.perk : it.name + " (" + it.perk + "): earn " + it.need.toLocaleString("en-US") + " corn";
      b.setAttribute("aria-pressed", ballId === it.id ? "true" : "false");
      b.addEventListener("click", function () { ballId = it.id; save("rollcorn-hang-ball", it.id); buildBalls(); });
      ballsEl.appendChild(b);
    });
    if (keyed && had >= 0 && ballsEl.children[had] && !ballsEl.children[had].disabled) ballsEl.children[had].focus({ preventScroll: true });
  }

  canvas.addEventListener("pointerdown", function (e) {
    if (e.button) return;                                  // only the main button, or a finger, plays
    e.preventDefault();
    if (paused) { resume(); return; }
    var box = canvas.getBoundingClientRect(), px = (e.clientX - box.left) / U, py = (e.clientY - box.top) / U;
    var fx = px, fy = py; if (slotVisible()) { px = VW / 2 + (px - VW / 2) / slotK(); py = VH + (py - VH) / slotK(); if (COARSE && py > PANEL.y + 143 && py < PANEL.y + 190) py = clamp(py, PANEL.y + 148, PANEL.y + 184); }      // where on the machine; its buttons reach a little farther for a finger
    if (slotVisible() && px > VW / 2 - PANEL.w / 2 && px < VW / 2 + PANEL.w / 2 + 34 && py > PANEL.y && py < PANEL.y + PANEL.h) { ui.tapX = px;
      if (S.phase === "over" && S.wait < 0.8) return;        // the machine has only just come up under the player's thumb
      if (ui.auto) {                                       // any tap ends an auto run; one on a bonus kick still kicks
        ui.auto = false; tone(300, 0.08, "sine", 0.06); board();
        if (ui.state !== "kick") return;
      }
      var ripe = asking() && now - Math.max(ui.winNow || -9, ui.quietAt || -9) > 0.4;
      if (((ui.state === "idle" && spins > 0) || ripe) && px > VW / 2 + PANEL.w / 2 - 6 && py > PANEL.y + 40 && py < PANEL.y + 150) {
        leverGrab(py);                                     // a hand on the lever
        return;
      }
      if (backOn() && px > VW / 2 + PANEL.w / 2 - 62 && px < VW / 2 + PANEL.w / 2 - 6 && py > PANEL.y + 147 && py < PANEL.y + 185) { putBack(); return; }
      if (ui.state === "idle" && spins > 1 && px > VW / 2 + PANEL.w / 2 - 62 && px < VW / 2 + PANEL.w / 2 - 6 && py > PANEL.y + 147 && py < PANEL.y + 185) {
        ui.auto = true; ui.autoT = 0.4; lastInput = now;
        tone(700, 0.07, "triangle", 0.08); tone(1050, 0.1, "triangle", 0.08, 0, 0.07);
        return;
      }
      if (ui.state === "idle" && spins > 1 && px < VW / 2 - PANEL.w / 2 + 64 && py > PANEL.y + 147 && py < PANEL.y + 185) {
        if (golds > 0 || spun < WELCOME.script.length) tone(240, 0.08, "sine", 0.05);   // a golden spin, or a set one, is always pulled on its own
        else { ui.bet = ui.bet % Math.min(3, spins) + 1; tone(500 + ui.bet * 140, 0.06, "triangle", 0.08); }   // one, two, three, and round again
        board();
      } else if (ui.state === "idle" && spins <= 0) tap();
      else if (ui.state === "pair" || ui.state === "double") {
        if (py > PANEL.y + 147 && py < PANEL.y + 185 && ripe) slotTap(px > VW / 2 + PANEL.w / 2 - 62 ? "right" : "main");
      } else slotTap(px > VW / 2 ? "right" : "left");
      return;
    }
    var pa = pocketAt();
    px = fx; py = fy;
    if (onSpinChip(px, py)) { bringOut(); return; }
    if (offerAt && (S.phase === "intro" || S.phase === "over") && px > offerAt.x && px < offerAt.x + offerAt.w && py > offerAt.y - 4 && py < offerAt.y + offerAt.h + 4) { if (now - boughtAt > 1.2 && offer() >= 0) { lastInput = now; buy(offer()); } return; }      // from the moment it is seen; and while it answers it takes no tap
    if (teeing()) {
      if (e.pointerType === "touch") { if (drag && !e.isPrimary) return; drag = { id: e.pointerId, x: px, y: py, deg: aimDeg, moved: false }; goOn(); press = { at: now }; return; }        // a finger aims by dragging, and kicks with a tap
      aimTo(px, py);
    }
    if (pocket && pocket !== "H" && S.phase === "play" && (px - pa.x) * (px - pa.x) + (py - pa.y) * (py - pa.y) < 34 * 34) { usePower(); return; }      // a rewind works by itself: there the field is as good as anywhere
    pointed(e);
  });
  function who(e) { return (e.pointerType === "touch" ? "f" : "p") + e.pointerId; }
  function pointed(e) { pushed(who(e), e.pointerType === "touch" && e.isPrimary); }
  window.addEventListener("pointerup", function (e) { letGo(who(e)); });
  window.addEventListener("pointercancel", function (e) { lost(who(e)); });
  // Of two buttons of a mouse the first one up is told only as a move, and one that comes up where no page can see it is not told at all: it is up as soon as a move says so.
  window.addEventListener("pointermove", function (e) { if (!hand || hand !== who(e) || e.pointerType === "touch" || e.buttons & 1) return; if (e.button) lost(hand); else letGo(hand); });
  // Aiming: a mouse points where the kick will go. A finger drags up or down anywhere on the field; lifted without a drag, it kicks.
  var drag = null;
  // On its way down to the Punt button a mouse crosses the whole arc, so the aim goes back to where it last rested once the pointer
  // is under the ball, behind him or off the field.
  var restDeg = aimDeg, movedAt = -9;
  function firstAim(deg) { return played < 1 ? clamp(deg, 35, 55) : deg; }      // the first kick ever is a high one: time to see the ball fly before it lands
  function aimTo(px, py) {
    var b = ballAt(), dx = px - b.x, dy = b.y - py; if (now - movedAt > 0.13) restDeg = aimDeg; movedAt = now;
    if (dy < -12 || dx <= 0) { aimAt(restDeg); return; }
    if (dx * dx + dy * dy > 900) aimAt(firstAim(Math.atan2(dy, dx) * 180 / Math.PI));
  }
  canvas.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch" && teeing()) { if (now - movedAt > 0.13) restDeg = aimDeg; aimAt(restDeg); } });
  canvas.addEventListener("pointermove", function (e) {
    if (!teeing() || drag && drag.id !== e.pointerId) return;
    var box = canvas.getBoundingClientRect(), px = (e.clientX - box.left) / U, py = (e.clientY - box.top) / U;
    if (drag) { if (Math.abs(py - drag.y) + Math.abs(px - drag.x) > 9) { drag.moved = true; goOn(); } if (drag.moved) aimAt(firstAim(drag.deg + (drag.y - py) * 0.42 - (px - drag.x) * 0.10)); }
    else if (e.pointerType !== "touch") aimTo(px, py);
  });
  window.addEventListener("pointerup", function (e) { if (drag && e && e.pointerId !== undefined && drag.id !== e.pointerId) return; var d = drag; drag = null; if (d && !d.moved && teeing()) { if (press && now - press.at > TAP) goOn(); tap(); } goOn(); });
  window.addEventListener("pointercancel", function () { drag = null; goOn(); });
  // Punt answers the press itself, and in the air it is the hit. The click that follows when the press
  // ends, however long it was, is that same press; only a click with no press behind it (a key) taps.
  var pressedAt = -1e9, onBtn = false;
  btn.addEventListener("pointerdown", function (e) { if (e.button) return; pressedAt = Date.now(); onBtn = true; pointed(e); });
  window.addEventListener("pointerup", function () { onBtn = false; pressedAt = Date.now(); });      // also of a press the game was stopped under: its click is no press of its own either
  window.addEventListener("pointercancel", function () { onBtn = false; });
  // What clicks without a press (a voice, a switch, a screen reader) cannot hold anything: in the air one click holds and the next lets go.
  btn.addEventListener("click", function (e) { if (!(e && e.detail === 0) && (onBtn || Date.now() - pressedAt <= 700)) return; if (hand === "click" && isHeld()) letGo(hand); else pushed("click"); });
  // A long press is the game's own, on the field and on the button: under it a phone starts nothing of its own (a magnifier, a menu, a buzz, a scroll), and nor does the other button of a mouse. All that is played is played by the pointer events.
  [canvas, btn].forEach(function (el) {
    el.addEventListener("touchstart", function (e) { if (e.cancelable !== false) e.preventDefault(); }, { passive: false });
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  });
  window.addEventListener("pointerup", function (e) {
    if (ui.grab) leverRelease();                          // let go: far enough down pulls, a tap pulls, a half-hearted tug springs back
  });
  window.addEventListener("pointercancel", function (e) { ui.grab = false; ui.lever = 0; });
  window.addEventListener("pointermove", function (e) {   // the lever, dragged
    if (ui.grab) { var bx2 = canvas.getBoundingClientRect(); leverTo((VH + ((e.clientY - bx2.top) / U - VH) / slotK() - ui.grabY) / 50); }
  });
  window.addEventListener("blur", function () { ui.grab = false; ui.lever = 0; drag = press = null; onBtn = kickPressed = false; });
  // A win is never lost with the page. When the page is left for good, whatever is on the machine is settled
  // the safe way. When it is only put aside (another tab, another app), reels still turning are brought to
  // the stop they were always going to make, and a choice or a bonus kick is left for the player to come
  // back to, with its worth noted in case the browser drops the page before they do.
  // With the game in two tabs, the other tab may pay the note while this one is out of sight: then the win
  // is closed here as kept, not offered again. Back in sight with the note still there, this page holds the
  // choice again and takes the note back, so nothing else can pay it as well.
  var wrote = 0;
  // A punt still up when the page goes is saved as if it had landed then: its corn (and the jackpot's share of it),
  // its spins, the golden spin for a new best, and the points toward the next level with that level's spins. Only
  // what is saved changes, worked out afresh each time from the page's own counts, so if the browser keeps the page
  // and the punt goes on, its landing saves the same things once.
  function bankPunt() {
    if (!S || (S.phase !== "play" && S.phase !== "dead")) return;
    var got = Math.max(0, S.got) + cornFor(S.pts), gain = Math.max(0, Math.floor(S.pts));
    var more = spinsFor(S.gains) + (S.bestGold ? 1 : 0) + 2 * (levelOf(xp + gain) - levelOf(xp));
    save("rollcorn-hang-kernels", bank + got); save("rollcorn-hang-earned", earned + got); save("rollcorn-hang-pot", pot + got);
    save("rollcorn-hang-spins", spins + more); save("rollcorn-hang-xp", xp + gain);
    if (S.bestGold) save("rollcorn-hang-golds", golds + 1);
    if (gain > Math.max(bestPts, load(BEST_KEY))) { S.banked = gain; save(BEST_KEY, gain); }      // the best too, or the golden spin for it would be paid again next time
    if (S.t > Math.max(best, load("rollcorn-hang-best"))) save("rollcorn-hang-best", S.t.toFixed(2));
  }
  // A phone may drop a page that was only put aside, without a word. So the punt is saved as landed then too; and if the player does come back
  // to it, that is taken off again before it goes on (less whatever another tab has done with the pile meanwhile), so it is never paid twice.
  var aside = null, SUMS = ["kernels", "earned", "pot", "spins", "golds", "xp"].map(function (k) { return "rollcorn-hang-" + k; });
  function putAside() {
    if (aside && aside.S === S || !S || (S.phase !== "play" && S.phase !== "dead")) return;
    var own = [bank, earned, pot, spins, golds, xp]; bankPunt(); aside = { S: S, was: own, put: SUMS.map(load) };
  }
  function takeBack() {
    var a = aside, v; aside = null; if (!a || a.S !== S || S.phase !== "play" && S.phase !== "dead") return;
    v = SUMS.map(function (k, i) { var is = load(k), n = is === a.put[i] ? a.was[i] : Math.max(0, is - (a.put[i] - a.was[i])); save(k, n); return n; });
    bank = v[0]; earned = v[1]; pot = v[2]; spins = v[3]; golds = v[4]; xp = v[5]; board();
  }
  window.addEventListener("pagehide", function () { slotWrapUp(); putAside(); }); window.addEventListener("pageshow", takeBack);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) {
      takeBack(); if (!wrote) return;
      var still = noted() === wrote, paid = wrote;
      wrote = 0;
      if (still) { note(0); return; }
      if (ui.state === "double" || ui.state === "pair" || ui.state === "kick") {           // paid by the other tab
        bank = load("rollcorn-hang-kernels"); earned = load("rollcorn-hang-earned") || bank; cob = load("rollcorn-hang-cob") % COB;
        countDone(); ui.state = "idle"; ui.pend = 0; ui.msg = "KEPT  +" + paid; ui.quietAt = now;
        say("Kept " + paid + " corn."); board(); buildBalls(); buildShow();
      }
      return;
    }
    putAside(); if (ui.state === "spinning") { reelsLand(); ui.stopped = 3; settle(); }
    if (ui.state === "respin") landRespin();
    if (ui.state === "flip") landFlip();
    var owed = ui.state === "kick" ? KICK.good * (ui.betNow || 1) : ui.state === "double" || ui.state === "pair" ? ui.pend : 0;
    if (owed > 0) { note(owed); if (noted() === owed) wrote = owed; }      // with the storage full or closed nothing is noted, and the win waits here as it is
  });
  // With the game open in two tabs, what one saves the other takes up at once, so neither spends its own stale copy
  // of the spins and corn or writes it back over the other's.
  window.addEventListener("storage", function (e) {
    var k = e.key, t;
    if (k === "rollcorn-hang-spins") spins = load(k);
    else if (k === "rollcorn-hang-extra") spare = Math.min(2, load(k));
    else if (k === "rollcorn-hang-golds") golds = load(k);
    else if (k === BEST_KEY) bestPts = Math.max(bestPts, load(k));
    else if (k === "rollcorn-hang-best") best = Math.max(best, load(k));
    else if (k === "rollcorn-hang-hist") { try { t = JSON.parse(loadText(k) || "[]"); } catch (err) { t = null; } if (Array.isArray(t)) hist = t.filter(function (h) { return h && typeof h === "object"; }); }
    else if (k === "rollcorn-hang-td") ui.td = load(k);
    else if (k === "rollcorn-hang-card") card = loadText(k);
    else if (k === "rollcorn-hang-cards") cards = Math.max(cards, load(k));
    else if (k === "rollcorn-hang-kernels") bank = load(k);
    else if (k === "rollcorn-hang-earned") earned = load(k) || bank;
    else if (k === "rollcorn-hang-pot") pot = load(k) || pot;
    else if (k === "rollcorn-hang-cob") cob = load(k) % COB;
    else if (k === "rollcorn-hang-xp") xp = load(k);
    else if (k === "rollcorn-hang-drills") drillLoad();
    else if (k === "rollcorn-hang-spun") spun = load(k);
    else if (k === "rollcorn-hang-refill") refillAt = load(k) || refillAt;
    else if (k === "rollcorn-hang-next2x") doubleNext = load(k) === 1;
    else if (k === "rollcorn-hang-lent") lent = load(k);
    else if (k === "rollcorn-hang-harvest") { t = loadText(k).split("|"); hvLevel = parseInt(t[0], 10) || 0; hvPts = parseFloat(t[1]) || 0; }
    else if (k === "rollcorn-hang-kit") { t = loadText(k).replace(/[^HSBPUT]/g, "").slice(0, KIT); pocket = t.charAt(0); rack = t.slice(1).split(""); }
    else if (k === "rollcorn-hang-build") { t = loadText(k).split("|"); stadium = parseInt(t[0], 10) || 1; built = (t[1] || "0,0,0,0,0").split(",").map(function (v) { return clamp(parseInt(v, 10) || 0, 0, 3); }); while (built.length < BUILD.length) built.push(0); }
    else return;
    board();
    if (k === "rollcorn-hang-kernels" || k === "rollcorn-hang-build") buildShow();
    if (k === "rollcorn-hang-earned") buildBalls();
  });
  function ownButton(el) { return !!(el && el.tagName === "BUTTON" && el.closest && el.closest("#game")); }
  var spaceTaken = false;
  document.addEventListener("keyup", function (e) {
    if (e.key === " " && spaceTaken) { spaceTaken = false; e.preventDefault(); }   // the press was the game's; the button under it is not pressed
    if (e.key === "Meta" && hand.charAt(0) === "k") lost(hand); else letGo("k" + (e.code || e.key));      // by where it is on the keyboard: with Option down it has another name. And of a key that comes up while Cmd is down a Mac says nothing
  });
  document.addEventListener("keydown", function (e) {      // on the tee: up and down aim, U takes the upgrade on offer
    if (!teeing() || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName, box = canvas.getBoundingClientRect(); if (t === "INPUT" || t === "TEXTAREA" || box.bottom < 80 || box.top > window.innerHeight - 80) return;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); aimAt(firstAim(aimDeg + (e.key === "ArrowUp" ? 2 : -2))); }
    else if ((e.key === "u" || e.key === "U") && !e.repeat && offer() >= 0 && now - boughtAt > 1.2) buy(offer());
  });
  document.addEventListener("keydown", function (e) {
    if (S.phase !== "play" || paused || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName;
    if (t === "INPUT" || t === "TEXTAREA") return;
    if ((e.key === "e" || e.key === "E" || e.key === "Shift") && !e.repeat) usePower();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== " " && e.key !== "Enter") return;
    if (e.key === " " && !e.repeat) spaceTaken = false; else if (e.key === " " && spaceTaken) { e.preventDefault(); return; }      // held on, it is still the one press that was the game's, whatever is on the screen or in focus by now
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName, playing = S.phase === "play" && !paused;
    if (t === "A" || t === "INPUT" || t === "TEXTAREA" || t === "SUMMARY") return;
    // Space on Punt or on Kick! is timed against a gauge, so it acts as the key goes down (a button's own Space acts as it
    // comes up, later than the player pressed). The key coming up is then the game's, and presses nothing.
    if (e.key === " " && !playing && (e.target === btn || (e.target === spinBtn && ui.state === "kick"))) {
      e.preventDefault(); spaceTaken = true;
      if (e.repeat) return;
      if (e.target === btn) tap(); else slotTap("main");
      return;
    }
    // In the air these keys are the game's, whichever of its buttons was clicked last. Otherwise a button keeps its own keys.
    if (t === "BUTTON" && !(playing && ownButton(e.target))) {
      if (e.repeat && e.key === "Enter" && ownButton(e.target)) e.preventDefault();   // a held Enter is one press, not a run of them
      return;
    }
    if (!playing) {
      var box = canvas.getBoundingClientRect();
      if (box.bottom < 80 || box.top > window.innerHeight - 80) return;     // the field is off screen: the key belongs to the page
    }
    e.preventDefault();
    if (e.key === " ") spaceTaken = true;
    if (!e.repeat) pushed("k" + (e.code || e.key));
  });
  function soundLabel() {
    soundBtn.textContent = muted ? "Sound off" : "Sound on";
  }
  soundBtn.addEventListener("click", function (e) {
    if (e && e.detail && soundBtn.blur) soundBtn.blur();      // pressed with a mouse or a finger: the space bar goes on being the game's
    muted = !muted;
    save("rollcorn-coffin-muted", muted ? 1 : 0);
    soundLabel(); door();
    if (!muted) { wake(); sfx.kernel(0); }
  });
  shareBtn.addEventListener("click", function (e) {
    if (e && e.detail && shareBtn.blur) shareBtn.blur();
    var url = "https://rollcorn.com/hang-time.html?yards=" + Math.max(1, Math.floor(S.pts));
    var text = "I punted it " + S.pts.toLocaleString("en-US") + " yards on Hang Time" + (ptype ? ". They call me " + TYPES[ptype][0] : "") + ". Beat it:";
    function copied() { var was = S.beatFriend ? "Send it back" : "Share"; shareBtn.textContent = "Copied"; setTimeout(function () { shareBtn.textContent = was; }, 1600); }
    if (navigator.share) navigator.share({ text: text, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + " " + url).then(copied, function () {});
  });

  // ---------- particles ----------

  function burst(x, y, n) {            // confetti over the scoreboard, between punts
    if (QUIET) return;
    if (S.phase === "play") return;
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 120 + Math.random() * 260;
      particles.push({ kind: "kernel", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                       life: 0, max: 0.9 + Math.random() * 0.7, pop: 0.2 + Math.random() * 0.35,
                       rot: Math.random() * 6, size: 3 + Math.random() * 2.5 });
    }
  }
  function spray(kind, n, y) { if (view && !(CALM && n > 12)) view.spray(kind, fly.x, y === undefined ? fly.y : y, fly.z + 0.5, n, fly.speed * (kind === "spark" ? 0.9 : 0.6)); }



  // ---------- the clock ----------

  function update(dt) {
    now += dt;
    shake *= Math.exp(-7 * dt); if (shake < 0.1) shake = 0;
    flash = Math.max(0, flash - dt * 5);
    weather(dt);
    popTick(dt); flyTick(dt);
    if (!idleGift && S.phase === "over" && ui.state === "idle" && now - lastInput > CARE.idleSecs && S.wait > CARE.idleSecs) {
      idleGift = true;                                     // a long pause at game over, once a visit: one on the house, and it cannot miss
      spins += 1; golds += 1; save("rollcorn-hang-golds", golds); away = false;
      ui.msg = "ONE ON THE HOUSE"; ui.daily = true;
      save("rollcorn-hang-spins", spins);
      slotSfx.boost(); board();
    }
    for (var j = particles.length - 1; j >= 0; j--) {
      var p = particles[j];
      p.life += dt;
      if (p.life < 0) continue;                           // fireworks go up one after another
      p.vy += (p.kind === "kernel" ? 520 : p.kind === "grass" ? 640 : p.kind === "spark" ? 700 : p.kind === "dust" ? 120 : p.kind === "fw" ? 70 : 0) * dt;
      if (p.kind === "fw") {
        p.vx *= 1 - dt * 1.6; p.vy *= 1 - dt * 1.6; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life > p.max) particles.splice(j, 1);
        continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === "kernel" && p.y > 440 && p.vy > 0) { p.y = 440; p.vy *= -0.35; p.vx *= 0.6; }
      if (p.life > p.max) particles.splice(j, 1);
    }
    slotTick(dt);
    slotDom();
    bedTick(dt); volleyTick(dt);
    if (S.freeze > 0) { S.freeze -= dt; return; }          // an instant of stillness on impact
    if (S.phase !== "play" && S.phase !== "dead" && (view && view.ok ? !view.hush : viewTried)) wt += dt;      // behind the still picture the world waits, and goes on from the very moment the picture shows
    if (S.phase === "intro") return;
    if (S.phase === "over") {
      S.wait += dt;
      if (S.rw < 1) {
        if (S.skip && S.wait > 0.6) S.rw = Math.max(S.rw, 0.8);
        if (S.rw >= 0.8 || now - boughtAt > 1) S.rw = Math.min(1, S.rw + dt / (S.rw < 0.8 ? S.stand / 0.8 : 0.9));      // the board stands, long enough to be read, and then the sweep
        if (S.rw >= 1) { deal(); newNight(); if (view) view.cut(true); teeAt = cutAt = now; }
      }
      return;
    }
    S.red = Math.max(0, (S.red || 0) - dt * 0.7);
    if (S.phase === "dead") {
      S.wait += dt; if (!S.planted && S.wait > 0.27) planted(); if (fly.settle && S.cause === "Rolled dead") { fly.settle(dt); fly.over += fly.turn * dt; } wt += dt; fly.bodyStep(dt);
      if (S.wait > (S.passedBest ? 1.8 : 1.0)) { finish(); }
      return;
    }

    // in the air
    if (S.back) { wt += dt; rewindTick(dt); return; }
    if (S.swing > 0) { S.swing -= dt; wt += dt; if (S.swing <= 0) { S.swing = 0; contact(); } return; }
    if (S.again > 0) {                                    // the second kick: he steps up, and sends it on
      S.again -= dt; wt += dt; fly.bodyStep(dt); fly.y = 0.42 + 1.1 * Math.sin(Math.PI * 0.85 * clamp(1 - S.again / S.againFull, 0, 1)); if (S.again <= 0) { S.again = 0; fly.kickOn(S.againO); }
      return;
    }
    var raw = dt, shy = S.bestPtsWas - fly.z, inch = fly.rolling && S.bestPtsWas > 60 && shy > 0 && shy < 10 && fly.vz < 10.5;
    if (inch && now - (S.beatAt || -9) > 0.55) { S.beatAt = now; tone(62, 0.16, "sine", 0.32, 44); tone(58, 0.16, "sine", 0.24, 42, 0.17); roar(0.25); }      // rolling the last few yards to the best yet: will it get there?
    if (S.grace > 0) { S.grace = Math.max(0, S.grace - raw); dt *= lerp(1, 0.1, S.grace / GRACE); }
    wt += dt;                                             // whatever happens, the punt goes by at its own speed
    S.t += dt; S.sq = Math.max(0, S.sq - raw * 6); S.ySum += (330 - 9 * fly.y) * dt;
    if (!fly.grip && !fly.touch && !(fly.last && fly.last.o)) ["wind", "vortex", "burn"].forEach(function (k) { if (S[k] > 0) S[k] -= raw; });
    S.beatT -= dt;                                        // a drumline that quickens with the ball
    if (S.beatT <= 0) {
      var len = BEAT * 2 * 20 / clamp(fly.vz, 15, 38); S.beatT += len; S.beatN += 1;
      drumline(S.beatN, len, S.fire ? 4 : fly.run > 2 ? 2 : 0, S.q > 0 || fly.run > 0 ? 1 : 0);
    }
    if (rival && !rivalBeat && !S.beatRival && S.pts > rival) {          // past the score on the challenge link, on the punt that passes it
      S.beatRival = true; sfx.gate();
    }
    S.fire = fly.hot; if (S.fire) shake = Math.max(shake, 1.2);
    fly.springy = ballId === "popcorn" ? 0.06 : 0; fly.wide = ballId === "cob" ? 0.6 : 0; fly.slick = ballId === "pig" ? 0.55 : 1; fly.wet = wx.rain; fly.snow = wx.snow;
    ended = null; if (fly.hold && fly.hold.spent === "late" && now - tapAt > window.RCFlight.ST.tap) fly.hold.spent = false;      // longer than any tap
    fly.step(dt, { burn: S.burn, wind: S.wind, vortex: S.vortex, reach: 1.5 });
    S.pts = Math.max(S.pts, fly.z); S.dist = S.pts; S.speed = fly.vz;
    var feet = fly.last ? (fly.last.t - fly.last.T + 0.0575) / 0.278 : 0; if (fly.last && fly.last.t < fly.last.T && Math.floor(feet) !== Math.floor(feet - dt / 0.278)) impact(0.10 + 0.25 * fly.last.t / fly.last.T, "grass");      // his feet, one stride at a time, as the picture has them
    if (!fly.last || fly.last.T - fly.last.t >= 0.45) S.cueLast = false; else if (!S.cueLast && fly.last.tap === undefined && fly.last.t < fly.last.T) { S.cueLast = true; noise("bandpass", 700, 3000, 2.2, 0.40, 0.45, 0, 0.60); }      // and the same rising air as he gets to it: the press is on its last instant
    S.light = fly.flying && !fly.grip && !fly.rolling && !fly.last && !fly.burning ? fly.path(false) : null;      // where it is coming down, on what, and how soon
    S.aim = fly.diving ? S.light : fly.canDive() ? fly.aim() : null;             // the mark on the grass: what it would come down on if it were sent down now, and once it is on its way what it is coming down on
    var kick = fly.last ? 1 : fly.gone ? 2 : 0;            // somebody is on his way to it, he missed it, or neither
    if (kick !== (S.saidLast || 0)) { S.saidLast = kick; flyLabel(); if (kick < 2) say(!fly.last ? "The punt is up again. " + HOLD : "The last kick. " + (COARSE ? "Tap" : "Click, or press space,") + (fly.last.o ? " as he hits him." : " as he kicks it.")); }      // the line under the field keeps up with the game
    var gd = S.aim && S.aim.o && window.RCFlight.THINGS[S.aim.o.kind]; if (fly.diving || gd && (gd.boost || gd.men === 1)) S.goldAt = S.t;
    S.teach = fly.last ? (savedEver < LEARN && fly.last.t > 0.15 && fly.last.tap === undefined ? "last" : "") : !S.learn || S.t < 0.25 || fly.grip || fly.rolling || fly.touch || !(S.t - S.goldAt < 0.35) ? "" : "hold";      // one thing at a time, and only until it has been done three times
    if (Math.floor(S.pts / MARK) > S.q) { S.q += 1; S.sceneQ = S.q; }
    if (S.locks && !fly.diving && fly.vy < 2.6 && fly.home()) S.locks = 0;      // the second of a charged pair
    setText(scoreEl, Math.floor(S.pts).toLocaleString("en-US"));
    var here = fly.at(fly.z); if (here !== S.place) { S.place = here; S.places += 1; }
    fly.road.forEach(function (e) { if (e.bar && !e.past && fly.z > e.bar) { e.past = true; S.bars += 1; } });
    if (!S.passedBest && S.bestPtsWas > 0 && Math.floor(S.pts) > S.bestPtsWas) {
      S.passedBest = true; S.topAt = now; sfx.gate(); volley(5, true); punch(0.8); shake = Math.max(shake, 6);
      S.bestGold = true;                                   // banked when the punt lands
    }
    drillTick();
    if (ended) { if (ended.o && hasRewind()) rewind(ended.o); else if (spare > 0) again(ended); else die(ended.cause); }
  }

  // What the flight says happened (flight.js), and what it is worth.
  // The sound of a strike, which nothing else has: a crack with a note in it, and the note climbs with every one in a row, until the ball is alight.
  function crack(g, up) { tone(330 * up, g > 1 ? 0.20 : 0.14, "triangle", g > 1 ? 0.60 : 0.44, 300 * up); noise("bandpass", 1500 * up, 800, 0.8, g > 1 ? 2.2 : 1.6, 0.09); }      // the kick
  // In the air: n is how many in a row (fly.run; a dead-on one counts two), and the notes are five that go together whichever follows which. A clean one is a tick, a slap and a short note. Dead on it is brighter, and it rings, with the octave and the fifth above that coming in over it.
  var LADDER = [392, 440, 494, 587, 659, 784], ALIGHT = [784, 880, 784, 988], lit = 0;      // ALIGHT: once it burns, round and round at the top of it; as it catches, the chord under that is with it (happened, "fire")
  function strikeNote(g, n) {
    var d = g > 1, top = n > 5, f = top ? ALIGHT[lit % 4] : LADDER[Math.max(0, n - 1)], ring = d || top && !lit; lit = top ? lit + 1 : 0; duck(d ? 1 : 0.7);
    noise("highpass", d ? 2600 : 3200, 0, 0.7, d ? 0.50 : 0.26, d ? 0.045 : 0.014); noise("bandpass", d ? 1800 : 1500, 900, 0.9, d ? 0.90 : 0.65, d ? 0.065 : 0.045);
    tone(f * 2, 0.045, "sine", d ? 0.28 : 0.20, f); tone(f, ring ? 0.85 : 0.42, "triangle", ring ? 0.40 : 0.28); tone(f * 2, d ? 0.65 : 0.22, "sine", d ? 0.16 : 0.05, 0, d ? 0.03 : 0); if (d) tone(f * 3, 0.50, "sine", 0.09, 0, 0.07);
  }
  // How a landing was struck: 2 dead on, 1 near enough, 0 not at all.
  function struck(d) {
    if (!d.late) { S.landings += 1; S.beatT = BEAT * 40 / clamp(fly.vz, 15, 38); S.beatN += (9 - S.beatN % 8) % 8;      // the landing is the first beat of the bar, and the drumline goes on from it
      S.hitAt = now; S.gold = 0; }
    if (!d.g) return;
    var left = d.late ? 0.055 - (now - S.hitAt) : 1; if (left < 0.02) left = 0;      // one stop to a hit: what is left of it
    S.struck += 1; S.sq = 1; if (heldEver < LEARN) { heldEver += 1; save("rollcorn-hang-held", heldEver); } if (heldEver >= LEARN) S.learn = false; cheer(d.g > 1 ? 0.4 : 0.15);
    S.gold = d.g; strikeNote(d.g, fly.run);
    if (d.g > 1) {
      S.dead += 1; S.sweets += 1; if (!CALM) S.freeze = S.stop = Math.max(S.freeze || 0, Math.min(0.045, left)); shake = Math.max(shake, 11); punch(1, 0.02, 4.5); boom(0.35); buzz([15, 20, 40]);
      if (view) { if (d.what !== "grass") view.spray("spark", 0, Math.max(0.2, fly.y - 0.2), fly.z, CALM ? 6 : 14, fly.speed * 0.35); view.flare(0, 0.6, fly.z, 0.9); if (d.what === "grass") view.spray("turf", 0, 0.1, fly.z, 14, fly.speed * 0.5, 2); }
    } else { if (!CALM) S.freeze = S.stop = Math.max(S.freeze || 0, Math.min(0.026, left)); shake = Math.max(shake, 6); punch(0.6, 0, 2.2); buzz(20); if (view && d.what === "grass") view.spray("turf", 0, 0.1, fly.z, 9, fly.speed * 0.5, 1); }
  }
  var ended = null;
  function happened(what, d) {
    var o = d && d.o;
    if (what === "strike") { struck(d); return; }
    if (what === "got") { blow(0.5 * (S.gripV || 40), 0, -1); impact(0.5, "body"); return; }      // it is in the wheels, or in his arms: now, and not before
    if (what === "line") { gained(d); return; }
    if (what === "last") { S.hitAt = -9; hand = ""; if (d.o) blow(60, 0, -1, 0.3, 0, "body"); return; }      // he has it, or it has all but stopped: a teammate is on his way
    if (what === "saved") { S.saves += 1; savedEver += 1; save("rollcorn-hang-saved", savedEver); cheer(1); blow(d.dead ? 95 : 70, 0.5, 0.87, 0, 0, "leg"); buzz(20); boom(d.dead ? 0.5 : 0.25); roar(1); strikeNote(d.dead ? 2 : 1, fly.run); S.gold = d.dead ? 2 : 1; if (d.dead) { if (view) { view.flare(0, 0.8, fly.z, 0.9); view.spray("spark", 0, 0.9, fly.z + 0.5, CALM ? 5 : 12, fly.speed * 0.5); } } spray("turf", 22, 0.15); spray("dust", 8, 0.2); flyLabel(); return; }
    if (what === "fire") { S.fires += 1; cheer(0.8); roar(0.9); boom(0.5); tone(60, 0.7, "sine", 0.2, 120); noise("bandpass", 380, 1700, 0.8, 0.40, 0.42); tone(392, 0.9, "triangle", 0.07); tone(587, 0.9, "triangle", 0.06, 0, 0.05); buzz([40, 40, 80]); S.fire = true; if (!CALM) S.freeze = S.stop = Math.max(S.freeze || 0, 0.045); punch(0.9); shake = Math.max(shake, 9); if (view) { view.spray("ember", 0, 0.8, fly.z, CALM ? 16 : 46, fly.speed * 0.5); view.flare(0, 1, fly.z, 0.7); view.spray("spark", 0, 0.4, fly.z, CALM ? 5 : 16, fly.speed * 0.4); } return; }      // it catches, there and then
    if (what === "cool" || what === "spent") { noise("highpass", 3000, 900, 0.7, 0.13, 0.45, 0.04); if (view) view.puff(0, 0.6, fly.z, 5, fly.speed * 0.3, 0.5); return; }
    if (what === "caught") ended = { o: d, cause: "Caught by the returner" };
    else if (what === "down") ended = { cause: "Rolled dead" };
    else if (what === "close") {                           // over the returner's fingertips
      S.closes = (S.closes || 0) + 1; cheer(0.25); roar(0.25); noise("bandpass", 700, 1500, 1.4, 0.10, 0.22);
    } else if (what === "boost") {                             // something sent it on
      S.boosts += 1; var T0 = window.RCFlight.THINGS[o.kind], hold = fly.grip && o.kind !== "drums" ? 0 : fly.grip ? 0.78 * Math.hypot(fly.wasY, fly.wasZ) : force(); if (fly.grip) S.gripV = Math.hypot(fly.wasY, fly.wasZ); blow(hold, 1, 0, { tramp: 0.75, blimp: 0.9, cart: 0.35, drums: 0.12 }[o.kind] || 0.08, o.kind === "tramp" || o.kind === "blimp" ? 0.055 : 0.040, { tramp: "tramp", blimp: "skin", punter: "leg", cart: "metal", mortars: "metal" }[o.kind]); punch(0, 0, clamp((Math.hypot(fly.vz, fly.vy) - 22) * 0.11, 0, 3.4)); S.chainMax = Math.max(S.chainMax, d.chain); cheer({ cart: 0.9, mortars: 0.7, runner: 0.5, blimp: 0.4, punter: 0.35 }[o.kind] || 0.1); buzz(25);
      if (o.dive) {
        S.dived += 1; divedEver += 1; save("rollcorn-hang-dived", divedEver); 
      }
      flyLabel();
      switch (o.kind) {
        case "tramp": S.tramps += 1; if (view) view.spray("mat", 0, 1.06, o.z, CALM ? 10 : 34, 0); break;
        case "punter": S.kicks += 1; boom(0.2); roar(0.4); spray("turf", 22, 0.2); spray("dust", 6, 0.3); break;
        case "machine": S.fired += 1; noise("bandpass", 320, 1900, 3, 0.16, 0.26, 0, true); tone(85, 0.26, "triangle", 0.06, 260); if (view) view.puff(0, 1.9, o.z + 0.4, 5, 0, 0.30, [0.10, 0.10, 0.11]); break;      // the wheels have it
        case "drums": S.drums += 1; break;
        case "runner": S.rides += 1; roar(0.7); break;
        case "mortars": S.shows += 1; boom(0.8); thud(0.5); noise("bandpass", 600, 2400, 4, 0.07, 0.6, 0.05); roar(0.6); if (view && view.rack) view.rack(o.z); break;
        case "blimp": S.blimps += 1; roar(0.6); break;
        default: S.carts += 1; blow(95, 1, 0, 0.35, 0.055); boom(1); thud(0.6); roar(0.8); if (view) { view.boom(0, 1.4, o.z, 1.3 * (1 + 0.5 * fly.up.cart), fly.vz, !CALM); view.spray("conf", 0, 1.8, o.z, CALM ? 40 : 170, fly.vz * 0.32); }
      }
    } else if (what === "drum") {                          // boom, boom, boom, and each one higher than the last
      tone(70 + 14 * d.n, 0.26, "sine", 0.30, 44 + 6 * d.n); tone(196 + 38 * d.n, 0.11, "sine", 0.26, 110 + 20 * d.n); noise("bandpass", 1900, 0, 1.5, 0.36, 0.022); thud(0.24 + 0.05 * d.n); blow(24 + 9 * d.n, 1, 0, 0.12, 0.030); buzz(18); if (view) view.spray("mat", 0, 1.45, fly.z, CALM ? 4 : 12, 0, 1.1);
    } else if (what === "off") {                           // and let go of it
      cheer(o.kind === "machine" ? 0.6 : 0.5); blow(o.kind === "drums" ? 24 + 9 * d.n : 1.55 * Math.hypot(fly.vy, fly.vz), 0.3, 0.95, 0, 0, o.kind === "runner" ? "boot" : "");
      if (o.kind === "machine") { boom(0.45); thud(0.4); noise("bandpass", 1800, 300, 1.6, 0.50, 0.24); roar(0.5); buzz([20, 10, 30]); if (view) view.puff(0, 1.9, o.z + 0.6, 14, fly.vz * 0.35, 0.42, [0.10, 0.10, 0.11]); }
      else if (o.kind === "drums") { boom(0.5); roar(0.7); }
      else { buzz(20); boom(0.2); roar(0.8); spray("turf", 22, 0.2); spray("dust", 6, 0.3); }
    } else if (what === "shell") {                         // one more shell goes off, right under it
      var cols = [[2.4, 1.35, 0.22], [1.7, 1.55, 1.2], [2.5, 0.9, 0.12]]; S.sq = 0.7; shake = Math.max(shake, 7); punch(0.35); boom(0.55); thud(0.4); noise("highpass", 3200, 0, 0.7, 0.08, 0.35, 0.10); cheer(0.7); if (view) view.burst(-1.5, fly.y - 1.6, fly.z + 2.5, CALM ? 0.5 : 0.75 + 0.12 * d.n, cols[(d.n - 1) % 3], fly.vz);
    } else if (what === "dive") { thud(0.25); roar(0.45); spray("turf", 8, 0.3); }
    else if (what === "plug") {                            // into the mud
      blow(force() + 26, 1, 0, 0.3, 0.045, "mud"); noise("bandpass", 1000, 240, 1.6, 1.2, 0.16); buzz(35); if (view) view.spray("mud", 0, 0.1, fly.z, CALM ? 14 : 70, fly.vz);
    } else if (what === "skim") { blow(force(), 1, 0, 0.1, 0, "grass"); noise("highpass", 1500, 3600, 0.7, 0.20, 0.20); roar(0.3); if (view) view.spray("mud", 0, 0.1, fly.z, CALM ? 8 : 30, fly.vz * 1.3); }
    else if (what === "blocked") { blow(force() + 44, 0.3, -0.95, 0.2, 0.050, "body"); boom(0.45); noise("bandpass", 1100, 420, 1.2, 1.1, 0.10); spray("dust", 6); buzz([40, 20, 40]); }
    else if (what === "clank") { blow(force() + 30, 0.3, -0.95, 0.1, 0, "metal"); noise("highpass", 4200, 0, 0.7, 0.16, 0.20, 0.02); buzz(40); }
    else if (what === "plunge") { S.sq = 0.6; air(); punch(0.2); }      // the air, rising to the moment it hits
    else if (what === "lock") { S.sq = 0.5; noise("bandpass", 900, 2200, 2, 0.10, 0.25); }
    else if (what === "bounce") {
      if (d.dive) { boom(0.45); if (view) { view.spray("turf", 0, 0.1, fly.z, 34, fly.speed, 2); view.spray("dust", 0, 0.2, fly.z, 10, fly.speed); } }
      blow(force(), 1, 0, 0.10, 0.018, "grass"); spray("turf", clamp(d.hard * 1.1, 5, 30), 0.1); spray("dust", clamp(d.hard / 4, 1, 7), 0.15); if (view) view.mark(fly.z, clamp(d.hard / 17, 0.35, 1.1), 0.5);
    } else if (what === "thud") { blow(force() + 40, 0.3, -0.95, 0.35, 0.045, "body"); boom(0.4); noise("bandpass", 700, 260, 1.2, 1.0, 0.14); spray("dust", 12, 0.8); buzz(40); }
    else if (what === "corn") {
      S.combo += 1; noise("bandpass", 2300 + 60 * Math.min(S.combo, 12), 0, 3, 0.10, 0.035); buzz(8);
      caught(1);
    }
    else if (what === "truck") {                          // going too fast for him to hold: he goes down
      var men = window.RCFlight.THINGS[d.kind].men || 1; S.trucks += men; blow(force() + 25, 0.3, -0.95, 0.5, 0, "body"); boom(0.5); roar(0.8); spray("turf", 20, 0.3); spray("dust", 12, 1); buzz([30, 20, 50]);
    } else if (what === "smash") {
      S.trucks += window.RCFlight.THINGS[d.kind].men || 0;
      blow(force() + 20, 0.3, -0.95, 0.4, 0, "metal"); spray("dust", 8); boom(0.4); roar(0.4);
    } else if (what === "blast") { thud(0.4); shake = Math.max(shake, 6); }
    else if (what === "thump") { if (d.z - fly.z < 60) thud(0.12); if (view && d.z > fly.z) view.spray("turf", d.x, 0.2, d.z, 6, 6); }
  }
  function caught(n) { S.got += n; fillCob(n); kernEl.textContent = (bank + S.got).toLocaleString("en-US"); }

  // ---------- drawing ----------

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }
  // Gradients are made once and kept, under a key that names everything they depend on, so a frame that looks like the
  // last one makes none. Something that moves has its gradient
  // made where it would stand at the origin, and is filled with the transform moved onto it (fillAt): the outline, traced
  // already, stays put and only the gradient moves with it, so it looks exactly as it did.
  var grads = {}, gradN = 0;
  function gradKeep(key, g) { if (++gradN > 400) { grads = {}; gradN = 1; } return (grads[key] = g); }

  // The ball. The finishes differ only in color: the same ball, laces and light on all of them.
  var SKINS = { football: ["#C67A42", "#8A4A20", "#4A230C", "#F4F1E8", "#FFFFFF"], popcorn: ["#FFFFFF", "#DADEE3", "#8F98A3", "#17171A", "#17171A"], cob: ["#FFE071", GOLD, "#A87F00", "#0D0D0F", "#0D0D0F"],
                gold: ["#FFF3BE", "#F0BE1E", "#8C6400", "#FFF9DE", "#6B4C00"], pig: ["#54545C", "#1B1B1F", "#050506", GOLD, GOLD], dog: ["#2A2D35", "#0E1014", "#000000", "#FFE55C", "#FFE55C"] };
  // It turns over and rolls as it flies, but the light on it stays where the lights are.
  function drawBall(x, y, spin, roll) {
    var c = SKINS[ballId] || SKINS.football, key = "ball" + ballId, lit = grads[key], halo = grads.ballhalo, dark = grads.balldark, rim = grads.ballrim, i;
    if (!lit) { lit = gradKeep(key, ctx.createRadialGradient(-5, -8, 0.5, -1, -2, 17)); lit.addColorStop(0, c[0]); lit.addColorStop(0.5, c[1]); lit.addColorStop(1, c[2]); }
    if (!halo) { halo = gradKeep("ballhalo", ctx.createRadialGradient(0, 0, 4, 0, 0, 34)); halo.addColorStop(0, "rgba(255,255,255,.38)"); halo.addColorStop(1, "rgba(255,255,255,0)"); }
    if (!dark) { dark = gradKeep("balldark", ctx.createLinearGradient(0, -12, 0, 14)); dark.addColorStop(0, "rgba(255,255,255,.30)"); dark.addColorStop(0.32, "rgba(255,255,255,0)"); dark.addColorStop(0.55, "rgba(0,0,0,0)"); dark.addColorStop(1, "rgba(0,0,0,.62)"); }
    if (!rim) { rim = gradKeep("ballrim", ctx.createRadialGradient(-3, -4, 11, -3, -4, 20)); rim.addColorStop(0, "rgba(160,200,255,0)"); rim.addColorStop(1, "rgba(170,205,255,.7)"); }
    roll = roll || 0;
    ctx.save(); ctx.translate(x, y); ctx.scale(1.14, 1.14);
    ctx.fillStyle = halo; ctx.fillRect(-34, -34, 68, 68);                                                // a little light round it, so it is never lost against the crowd
    ctx.save(); ctx.rotate(spin);
    ctx.beginPath(); ctx.moveTo(-14.4, 0); ctx.bezierCurveTo(-9.5, -6.4, -4.4, -8.7, 0, -8.7); ctx.bezierCurveTo(4.4, -8.7, 9.5, -6.4, 14.4, 0); ctx.bezierCurveTo(9.5, 6.4, 4.4, 8.7, 0, 8.7); ctx.bezierCurveTo(-4.4, 8.7, -9.5, 6.4, -14.4, 0); ctx.closePath();
    ctx.clip();
    ctx.rotate(-spin); ctx.fillStyle = lit; ctx.fillRect(-16, -16, 32, 32); ctx.rotate(spin);             // leather, lit from above whichever way it points
    ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 0.7; ctx.beginPath();                            // the seams, coming round as it rolls
    for (i = 0; i < 4; i++) { var sa = roll + i * Math.PI / 2; if (Math.cos(sa) > 0) { var sy = Math.sin(sa) * 11; ctx.moveTo(-14.4, 0); ctx.quadraticCurveTo(0, sy * 1.55, 14.4, 0); } }
    ctx.stroke();
    ctx.strokeStyle = c[3]; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(-8.6, -9); ctx.quadraticCurveTo(-6.6, 0, -8.6, 9); ctx.moveTo(8.6, -9); ctx.quadraticCurveTo(6.6, 0, 8.6, 9); ctx.stroke();
    var face = Math.cos(roll), ly = Math.sin(roll) * 7.6 - 2.4 * face;
    if (face > 0.05) {                                                                                    // the laces, when they face us
      ctx.strokeStyle = c[4]; ctx.lineWidth = 1.35; ctx.lineCap = "round"; ctx.globalAlpha = Math.min(1, face * 2);
      ctx.beginPath(); ctx.moveTo(-5, ly); ctx.quadraticCurveTo(0, ly * 1.15, 5, ly);
      for (i = -3.8; i <= 3.9; i += 1.9) { ctx.moveTo(i, ly - 2.1 * face); ctx.lineTo(i, ly + 2.1 * face); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.rotate(-spin); ctx.fillStyle = dark; ctx.fillRect(-16, -16, 32, 32); ctx.fillStyle = rim; ctx.fillRect(-16, -16, 32, 32);
    ctx.restore();
    if (ballId === "dog") { ctx.rotate(spin); ctx.strokeStyle = "#FFE55C"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, 14.2, 8.5, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }

  // An ear of corn, drawn around the current origin. It is painted once, lit like everything else, and stamped from then on.
  var EAR = { canvas: null, w: 40, h: 56, q: 4 };
  function paintEar() {
    var el = EAR.canvas = document.createElement("canvas"), c, g, r, i;
    el.width = EAR.w * EAR.q; el.height = EAR.h * EAR.q; c = el.getContext("2d"); c.setTransform(EAR.q, 0, 0, EAR.q, EAR.w * EAR.q / 2, EAR.h * EAR.q / 2);
    function ear(k) { c.beginPath(); c.moveTo(0, -24 * k); c.bezierCurveTo(7 * k, -23 * k, 10.5 * k, -11 * k, 10.5 * k, 2); c.bezierCurveTo(10.5 * k, 15 * k, 6 * k, 20 * k, 0, 20 * k); c.bezierCurveTo(-6 * k, 20 * k, -10.5 * k, 15 * k, -10.5 * k, 2); c.bezierCurveTo(-10.5 * k, -11 * k, -7 * k, -23 * k, 0, -24 * k); c.closePath(); }
    ear(1.03); c.fillStyle = "rgba(40,26,4,.75)"; c.fill();
    c.save(); ear(1); c.clip(); c.fillStyle = "#8A5A00"; c.fillRect(-20, -30, 40, 60);
    for (r = 0; r < 12; r++) for (i = -3; i <= 2; i++) {
      var turn = (i + 0.5 + (r % 2 ? 0.25 : -0.25)) / 3, x = Math.sin(turn * 1.35) * 11, w = 4.1 * Math.cos(turn * 1.2), y = -22 + r * 3.75;
      c.fillStyle = i < -1 ? "#FFE27A" : i < 1 ? "#FFD021" : "#E0A100"; c.beginPath();
      if (c.roundRect) c.roundRect(x - w / 2, y, w, 3.3, 1.3); else c.rect(x - w / 2, y, w, 3.3);
      c.fill(); c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(x - w * 0.28, y + 0.5, w * 0.36, 0.9);
    }
    g = c.createLinearGradient(-11, 0, 11, 0); g.addColorStop(0, "rgba(255,255,255,.18)"); g.addColorStop(0.35, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(70,30,0,.55)"); c.fillStyle = g; c.fillRect(-20, -30, 40, 60);
    c.restore();
    [[-1, "#F4F1DF", "#B9B48F"], [1, "#D9D6BC", "#8D8968"]].forEach(function (h) {                      // the husk, peeled back at the foot of it
      g = c.createLinearGradient(0, 4, 0, 25); g.addColorStop(0, h[1]); g.addColorStop(1, h[2]); c.fillStyle = g; c.strokeStyle = "rgba(60,48,20,.5)"; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(0, 25); c.bezierCurveTo(h[0] * 10, 23, h[0] * 13, 12, h[0] * 15, -1); c.bezierCurveTo(h[0] * 10, 8, h[0] * 5, 12, 0, 14); c.closePath(); c.fill(); c.stroke();
    });
  }
  function kernel(k) {
    if (!EAR.canvas) paintEar();
    ctx.save(); ctx.rotate(Math.PI / 6); ctx.scale(k * 0.72, k * 0.72);
    ctx.drawImage(EAR.canvas, -EAR.w / 2, -EAR.h / 2, EAR.w, EAR.h);
    ctx.restore();
  }

  function cornEar(x, y, h) {
    ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.55, h * 0.24, h * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = TURF;
    ctx.beginPath();
    ctx.moveTo(x - h * 0.32, y - h * 0.55);
    ctx.quadraticCurveTo(x - h * 0.3, y, x, y);
    ctx.quadraticCurveTo(x + h * 0.3, y, x + h * 0.32, y - h * 0.55);
    ctx.quadraticCurveTo(x, y - h * 0.12, x - h * 0.32, y - h * 0.55);
    ctx.fill(); ctx.stroke();
  }

  // The night. Every punt is a new one, drawn at random: a sunset, a clear night, rain, snow. A long punt flies on into the next.
  // Overtime is a blackout, with the crowd's phones lit. `wx` holds how much of each there is, so one runs into the next.
  var SCENES = ["sunset", "clear", "rain", "snow"], wx = { rain: 0, snow: 0, black: 0, sun: 1, dusk: 1 }, sceneBase = 0;      // dusk: how light a clear evening still is, 1 just after sunset to 0, full night
  function sceneNow() { return SCENES[(sceneBase + (S.sceneQ || 0)) % SCENES.length]; }
  function newNight() {
    sceneBase = (sceneBase + 1 + Math.floor(Math.random() * (SCENES.length - 1))) % SCENES.length; S.sceneQ = 0; var sc = sceneNow();
    wx.sun = sc === "sunset" ? 1 : 0; wx.rain = sc === "rain" ? 1 : 0; wx.snow = sc === "snow" ? 1 : 0; wx.black = 0; wx.dusk = 0.5 + 0.5 * Math.random();
  }
  function weather(dt) {
    var sc = sceneNow(), ot = S.phase === "play" && (S.sceneQ || 0) >= 4, k = Math.min(1, dt * (S.phase === "play" ? 0.7 : 3));
    wx.rain = lerp(wx.rain, sc === "rain" && !ot ? 1 : 0, k); wx.snow = lerp(wx.snow, sc === "snow" && !ot ? 1 : 0, k); wx.black = lerp(wx.black, ot ? 1 : 0, k); wx.sun = lerp(wx.sun, sc === "sunset" && !ot ? 1 : 0, k);
  }

  // How much the 3D picture is asked to do: 3 is everything, and a device that cannot keep up is asked for less.
  var fxLevel = 3, slow = 0, good = 0, usual = 16.7, best3 = 0, capped = false, need = 600, rise = 0;
  function pace(ms, busy) {                                    // called with each real frame's length
    if (rise && S.phase !== "play") { fxLevel = Math.min(3, fxLevel + rise); rise = 0; if (view) view.quality(3 - fxLevel); }      // what the picture gets back it gets between two punts: in flight all of it would turn sharp at a stroke
    if (ms > 90 || busy || document.hidden) return;              // a hitch, or a page that was away: not the picture's doing
    usual += (ms - usual) * 0.05; slow = clamp(slow + (ms > 21 ? 1 : -0.5), 0, 70); good = ms < 18 ? good + 1 : 0;
    if (capped && slow >= 70 && usual > best3 * 1.4) capped = false;      // held at a rate, and now slower than that rate: a warm phone after all
    if (slow >= 70 && !capped) {
      slow = 0; if (fxLevel === 3) best3 = usual;        // how long a frame took with everything on
      if (fxLevel > 0) { fxLevel -= 1; rise = 0; } else { if (usual > best3 * 0.9) { rise = 3; capped = true; } return; }      // the poorest picture is no quicker: it is the browser that holds the rate (Low Power Mode, Energy Saver), so the picture is given back
      if (view) view.quality(3 - fxLevel);
    } else if (good >= need && fxLevel < 3 && !rise) { rise = 1; good = 0; need *= 3; }      // it was only busy for a while
  }

  function symBall(x, y, k, a) { var was = ballId; ballId = "football"; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); drawBall(0, 0, a, 0); ctx.restore(); ballId = was; }
  function drawSym(ch, x, y) {
    ctx.strokeStyle = "rgba(24,16,8,.55)"; ctx.lineWidth = 1; ctx.lineJoin = "round";
    if (ch === "K") {
      ctx.save(); ctx.translate(x, y); kernel(1.3); ctx.restore();
    } else if (ch === "F") {
      symBall(x, y, 1.2, 0);
    } else if (TINT[ch]) {
      ctx.save(); ctx.translate(x, y); badge(ch, 16); ctx.restore();
    } else if (ch === "L") {                             // an extra life: a ball with a plus
      symBall(x - 3, y + 2, 1, -0.5);
      ctx.fillStyle = GOLD; ctx.strokeStyle = "rgba(24,16,8,.55)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x + 9, y - 8, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 5.5, y - 8); ctx.lineTo(x + 12.5, y - 8); ctx.moveTo(x + 9, y - 11.5); ctx.lineTo(x + 9, y - 4.5); ctx.stroke();
    } else if (ch === "G") {                             // the bonus kick: a ball stood on a tee
      symBall(x, y - 3, 0.92, -Math.PI / 2);
      ctx.fillStyle = "#B9551F"; ctx.strokeStyle = "rgba(24,16,8,.55)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 10, y + 15); ctx.lineTo(x - 5, y + 8); ctx.lineTo(x + 5, y + 8); ctx.lineTo(x + 10, y + 15); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else mark(x, y, 36);                              // the jackpot symbol is the Roll Corn mark
  }

  function sign(lines, cy, style, age) {
    var big = Math.min(42, VW * 0.085), sub = Math.min(17, VW * 0.04);
    ctx.font = "700 " + big + "px " + DISPLAY;
    var w = ctx.measureText(lines[0]).width;
    ctx.font = "700 " + sub + "px " + LABEL;
    for (var i = 1; i < lines.length; i++) w = Math.max(w, ctx.measureText(lines[i]).width);
    w = Math.min(VW - 20, w + 48);
    var h = big + 26 + (lines.length - 1) * (sub + 8);
    var t = clamp((age === undefined ? 1 : age) / 0.28, 0, 1), pop = 1 + 0.35 * Math.sin(t * Math.PI) * (1 - t) + (t - 1) * 0.3;
    ctx.save();
    ctx.translate(VW / 2, cy); ctx.scale(pop, pop);
    ctx.fillStyle = "rgba(8,9,12,.92)"; rr(-w / 2, -h / 2, w, h, 4); ctx.fill();
    ctx.fillStyle = GOLD; ctx.fillRect(-w / 2, -h / 2, w, style === "dark" ? 3 : 6);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.font = "700 " + big + "px " + DISPLAY;
    ctx.fillText(lines[0], 0, -h / 2 + 12, w - 16);
    ctx.fillStyle = "#D3D7DD";
    ctx.font = "700 " + sub + "px " + LABEL;
    for (var j = 1; j < lines.length; j++) ctx.fillText(lines[j], 0, -h / 2 + 14 + big + 5 + (j - 1) * (sub + 8), w - 16);
    ctx.restore();
  }

  // Gold tokens out of the top of the machine, for three of a kind and the jackpot. Each piece pops with
  // its own soft, falling chirp, so a win sounds like a pan of popcorn going off.
  var pops = [];
  function popcorn(n, secs, at) {
    if (QUIET) return;
    for (var i = 0; i < n; i++) {
      var d = Math.pow(Math.random(), 0.8) * secs + (at || 0), a = Math.random();
      pops.push({ x: VW / 2 + (Math.random() - 0.5) * (PANEL.w - 50), y: slotY(PANEL.y + 10), vx: (Math.random() - 0.5) * 300, vy: -(280 + Math.random() * 300),
                  r: 4.5 + Math.random() * 3.5, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 10, life: -d });
      if (i < 46) {                                     // the pop itself: a quick chirp down, a little thump under it
        var f = 520 + a * 760;
        tone(f, 0.045, "triangle", 0.055 + a * 0.03, f * 0.45, d);
        if (i % 3 === 0) tone(150 + a * 60, 0.05, "sine", 0.05, 90, d);
      }
    }
  }
  function popTick(dt) {
    for (var i = pops.length - 1; i >= 0; i--) {
      var q = pops[i];
      q.life += dt;
      if (q.life < 0) continue;
      q.vy += 760 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.spin * dt;
      if (q.y > VH + 30 || q.life > 4) pops.splice(i, 1);
    }
  }
  function popDraw() {
    for (var i = 0; i < pops.length; i++) {
      var q = pops[i];
      if (q.life < 0) continue;
      var face = Math.cos(q.rot * 1.6), edge = Math.abs(face) * 0.92 + 0.08;      // a gold token, turning over as it falls
      ctx.save(); ctx.translate(q.x, q.y); ctx.scale(edge, 1); ctx.globalAlpha = Math.min(1, q.life / 0.05);
      ctx.fillStyle = "#8A6700"; ctx.beginPath(); ctx.arc(0, 0.8, q.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = face > 0.75 ? "#FFF3B0" : face > 0 ? GOLD : "#D9A300"; ctx.beginPath(); ctx.arc(0, 0, q.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(120,86,0,.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, q.r * 0.66, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function slotLine() {
    var sp = ui.sp, st = ui.state;
    if (st === "spinning") return ui.gold ? "GOLDEN SPIN: IT CANNOT MISS" : "MATCH 3 TO WIN";
    if (st === "respin") return "ONE REEL SPINS: MATCH IT FOR 3 OF A KIND";
    if (st === "pick") return "TOUCHDOWN: PICK A BALL FOR 3, 5 OR 7 SPINS";
    if (st === "picked") return ui.msg;
    if (st === "flip") return "DOUBLE, OR NOTHING...";
    if (st === "kick") return "BONUS KICK: UP TO " + KICK.perfect * (ui.betNow || 1) + " CORN";
    if (smallWin()) return st === "pair" ? "PAIR:  +" + ui.pend + " CORN" : ui.msg.indexOf("KICK") > 0 ? ui.msg + ":  +" + ui.pend + " CORN" : "YOU WON  +" + ui.pend + " CORN";
    if (st === "pair") return "PAIR: KEEP " + ui.pend + " CORN, OR TRY FOR 3 OF A KIND";
    if (st === "double") return (ui.msg === "DOUBLED" ? "NOW " : ui.msg.indexOf("SIDELINE") === 0 ? "SIDELINE FULL, SO " : ui.msg.indexOf("KICKS FULL") === 0 ? "KICKS FULL, SO " : ui.msg.indexOf("BIG LEG") === 0 ? "BIG LEG SET, SO " : "YOU WON ") + ui.pend + " CORN: KEEP, OR FLIP FOR " + ui.pend * 2;
    if (ui.daily && ui.msg) return ui.msg;
    if (golds > 0 && spins > 0 && !(sp && now - (ui.quietAt || -9) < 2.4)) return "GOLDEN SPIN: IT CANNOT MISS";
    if (sp && (spins > 0 || now - (ui.quietAt || -9) < 3.2)) return ui.msg;
    if (spins <= 0) {                                      // out of spins: what the round came to, and how the field earns more
      var tips = [];
      if (ui.tally) tips.push("THIS ROUND:  +" + ui.tally + " CORN");
      tips.push("EVERY LINE YOU PASS EARNS A SPIN", "EVERY THIRD LINE EARNS A GOLDEN ONE", "EVERY EAR YOU CATCH FEEDS THE JACKPOT");
      if (refillText()) tips.push(refillText());
      return tips[Math.floor(now / 3.2) % tips.length];
    }
    var show = SHOW.charAt(Math.floor(now / 1.7) % SHOW.length);                  // nothing spun yet: the prize list
    return show === "C" ? "3 OF THESE:  THE JACKPOT" : "3 OF THESE:  " + PRIZE[show];
  }

  // Prizes leave the machine and go where they belong: a power-up to the sideline, corn to the pile, a life to the
  // row of balls, a game's corn to the jackpot. The prize is the player's the moment it is won; the flight only
  // shows where it went, so nothing is lost if the next punt goes up before it lands.
  var FLY = 0.55, flights = [], bumps = {}, landed = 0, tagAt = null;
  var shownBank = -1, shownPot = -1, bankAt = 0, potAt = 0;     // the numbers on show count up to the real ones
  function reelX(i) { return VW / 2 + (i - 1) * 76; }
  function flySym(sym, x0, y0, to, delay) { if (y0 > PANEL.y) { x0 = slotX(x0); y0 = slotY(y0); } flights.push({ sym: sym, x0: x0, y0: y0, to: to, t: -(delay || 0) }); }
  function flyWin(sym, to) { for (var i = 0; i < 3; i++) flySym(sym, reelX(i), PANEL.y + 99, to, i * 0.07); }
  function flyCorn(n, x0, y0, to, delay) {
    for (var i = 0; i < n; i++) flySym("K", x0 + (Math.random() - 0.5) * 34, y0 + (Math.random() - 0.5) * 12, to, (delay || 0) + i * 0.05);
  }
  function pending(to) { for (var i = 0; i < flights.length; i++) if (flights[i].to === to) return true; return false; }
  function bump(key) { var a = now - (bumps[key] || -9); return a < 0.3 ? 1 + 0.32 * Math.sin(Math.PI * a / 0.3) : 1; }
  function spot(to) {
    if (to === "kit1") return pocketAt();
    if (to === "kit2" || to === "kit3") return rackAt(to === "kit2" ? 0 : 1);
    if (to === "lives") return { x: VW - 24 - (Math.max(1, spare) - 1) * 26, y: 24 };
    if (to === "pot") return { x: slotX(VW / 2 + PANEL.w / 2 - 42), y: slotY(PANEL.y + 22) };
    if (to === "next") return tagAt || { x: 70, y: 59 };
    return { x: 22, y: 25 };                               // the corn pile
  }
  function flyTick(dt) {
    for (var i = flights.length - 1; i >= 0; i--) {
      var f = flights[i];
      f.t += dt;
      if (f.t >= FLY) {
        flights.splice(i, 1); bumps[f.to] = now;
        if (f.pour === undefined) slotSfx.land(landed++);
        else { slotSfx.land(f.pour, true); if (f.pour === 23) { slotSfx.bell(); ui.pour = null; } }
      }
    }
    if (shownBank < 0) shownBank = bank;
    if (shownPot < 0) shownPot = pot;
    if (ui.pour) {                                         // the jackpot pours: the lights go down as the pile goes up
      var pe = clamp((now - ui.pour.t0) / ui.pour.dur, 0, 1), be = clamp((now - ui.pour.t0 - FLY) / ui.pour.dur, 0, 1);
      shownPot = ui.pour.pot0 + (pot - ui.pour.pot0) * pe; shownBank = ui.pour.bank0 + ui.pour.pay * be;
      return;
    }
    if (bank < shownBank) shownBank = bank;
    else if (now >= bankAt && shownBank < bank) shownBank = Math.min(bank, shownBank + Math.max(1, (bank - shownBank) * 7) * dt);
    var holding = ui.state === "spinning" && ui.sp && ui.sp.big;         // the pot is paid at the pull; the lights wait for the reels
    if (now >= potAt && !holding) shownPot = Math.abs(pot - shownPot) < 0.6 ? pot : shownPot + (pot - shownPot) * Math.min(1, dt * 7);
  }
  function flyDraw() {
    for (var i = 0; i < flights.length; i++) {
      var f = flights[i];
      if (f.t < 0) continue;
      var e = f.t / FLY, k = e * e * (3 - 2 * e), at = spot(f.to), sc = 0.75 + 0.55 * Math.sin(Math.PI * k);
      ctx.save();
      ctx.translate(lerp(f.x0, at.x, k), lerp(f.y0, at.y, k) - Math.sin(Math.PI * k) * 44); ctx.scale(sc, sc);
      if (f.sym === "K") { ctx.globalAlpha = clamp((1 - e) * 5, 0, 1) * clamp(e * 8, 0, 1); ctx.rotate(e * 2.4); kernel(0.62); }
      else {
        ctx.fillStyle = "#fff"; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 15.5, 0, Math.PI * 2); ctx.stroke();
        ctx.scale(0.8, 0.8); drawSym(f.sym, 0, 0);
      }
      ctx.restore();
    }
  }

  // the kit: the power-up in the hand, big, and the ones waiting on the sideline beside it
  // While the card is up it waits in the bottom corner, clear of the words.
  function kitLow() { return S.phase !== "play" && S.phase !== "dead" && !slotVisible(); }
  function kitUp() { return VW <= 430 && rack.length ? 46 : 0; }      // on a narrow field a full kit stands above the strip, so the strip keeps its length
  function pocketAt() { return { x: VW - 34, y: kitLow() ? VH - 38 - kitUp() : slotVisible() && VW < 560 ? 60 : 90 }; }
  function rackAt(i) { return { x: VW - 75 - i * 31, y: kitLow() ? VH - 34 - kitUp() : slotVisible() && VW < 560 ? 64 : 96 }; }
  // A power-up's sign: one white shape on dark glass, with its own color round the rim.
  function glyph(code) {
    var i, a;
    ctx.beginPath();
    if (code === "T") { ctx.moveTo(-10, -3.5); ctx.lineTo(3, -3.5); ctx.arc(3, -6.5, 3, Math.PI / 2, -Math.PI * 0.9, true); ctx.moveTo(-8, 0.8); ctx.lineTo(9, 0.8); ctx.moveTo(-10, 5); ctx.lineTo(4, 5); ctx.arc(4, 8, 3, -Math.PI / 2, Math.PI * 0.9); }
    else if (code === "S") for (i = 0; i < 2; i++) { ctx.moveTo(-8 + i * 8, -8); ctx.lineTo(i * 8, 0); ctx.lineTo(-8 + i * 8, 8); }
    else if (code === "B") for (i = 0; i < 2; i++) { ctx.moveTo(5 + i * 5, 0); ctx.arc(0, 0, 5 + i * 5, 0, Math.PI * 2); }
    else if (code === "U") { ctx.arc(0, 0, 6.5, 0, Math.PI * 2); for (i = 0; i < 4; i++) { a = i * Math.PI / 2; ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); } }
    else if (code === "P") for (i = 0; i <= 40; i++) { a = i * 0.31; ctx.lineTo(Math.cos(a) * i * 0.26, Math.sin(a) * i * 0.26); }
    else if (code === "H") { ctx.arc(0, 0, 8, -Math.PI * 0.75, Math.PI * 0.8); ctx.moveTo(-10.5, -9.5); ctx.lineTo(-5.4, -6); ctx.lineTo(-10.5, -1.5); }
    ctx.stroke();
  }
  function badge(code, r, plain) {
    var g = grads["pw" + code], c = TINT[code];
    ctx.save(); ctx.scale(r / 24, r / 24);
    if (!g) { g = gradKeep("pw" + code, ctx.createRadialGradient(-6, -9, 2, 0, 0, 25)); g.addColorStop(0, "#3C434F"); g.addColorStop(0.55, "#141821"); g.addColorStop(1, "#05070B"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = plain ? "rgba(255,255,255,.22)" : c; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 19.5, -Math.PI * 0.85, -Math.PI * 0.35); ctx.stroke();
    ctx.scale(1.12, 1.12); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.globalAlpha *= 0.28; glyph(code); ctx.globalAlpha /= 0.28;
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; glyph(code);
    ctx.restore();
  }
  function pocketDraw() {
    var at = pocketAt(), live = S.phase === "play", i, two = pocket && pocket !== "H" && rack[0] === pocket, fresh = now - (S.steppedAt || -9);
    for (i = 0; i < rack.length; i++) {
      if (pending("kit" + (i + 2))) continue;
      var ra = rackAt(i), rb = bump("kit" + (i + 2));
      ctx.save(); ctx.translate(ra.x, ra.y); ctx.scale(rb, rb); badge(rack[i], 13); ctx.restore();
    }
    if (!pocket || pending("kit1")) return;
    var pulse = bump("kit1") * (live && fresh < 0.25 ? 1 + 0.25 * Math.sin(Math.PI * fresh / 0.25) : 1) * (live && usedEver < 3 && pocket !== "H" && S.t > 0.4 && S.t < 1.4 ? 1 + 0.12 * Math.abs(Math.sin(Math.PI * (S.t - 0.4) / 0.5)) : 1);      // it swells twice when it can first be used
    ctx.save(); ctx.translate(at.x, at.y); ctx.scale(pulse, pulse); badge(pocket, 23);
    if (two) { ctx.strokeStyle = TINT[pocket]; ctx.lineWidth = 2; ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now * 6); ctx.beginPath(); ctx.arc(0, 0, 27.5, 0, Math.PI * 2); ctx.stroke(); }   // charged
    ctx.restore();
    if (COARSE || !live || usedEver >= 3 || pocket === "H") return;   // the key for it (a finger needs no telling), until it has been done a few times
    ctx.font = "700 10px " + LABEL; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#C6CBD3"; ctx.fillText("E", at.x, at.y + 36);
  }
  function loaded() {
    pocketDraw();
    popDraw();
    if (doubleNext) {
      var text = "NEXT PUNT:  BIG LEG";
      ctx.font = "700 12px " + LABEL; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      var tw = Math.min(VW - 16, ctx.measureText(text).width + 18), plain = S.phase === "intro" && !slotVisible();
      var sch = plain && spinChip(), bx0 = plain ? Math.min(VW / 2 - tw / 2, sch ? sch.x - tw - 8 : VW) : 24, by0 = plain ? 10 : S.phase !== "intro" && VW < 560 ? (slotVisible() && VW > 340 ? 56 : 90) : 48, tb = bump("next");
      tagAt = { x: bx0 + tw / 2, y: by0 + 11 };
      ctx.save(); ctx.translate(tagAt.x, tagAt.y); ctx.scale(tb, tb);
      ctx.fillStyle = GOLD; rr(-tw / 2, -11, tw, 22, 2); ctx.fill();
      ctx.fillStyle = INK; ctx.fillText(text, -tw / 2 + 9, 0.5, tw - 16);
      ctx.restore();
    } else tagAt = null;
    flyDraw();
  }

  function slideAway() {                                   // the machine drops off the bottom of the field
    var e = clamp((now - awayAt) / 0.3, 0, 1); if (e >= 1) return;
    ctx.save(); ctx.globalAlpha = 1 - e * 0.6; ctx.translate(0, e * e * (VH - PANEL.y + 20)); slotPanel(); ctx.restore();
  }
  function handOff(title) {
    slideAway();
    // Before anything has been punted there is one thing to know, and it is all the card says. Somebody who comes back is told what day it is, what today holds, and what waits.
    var back = played > 0 && !punts, wait = [bestPts > 0 ? "Best " + yds(bestPts) : "", spins ? spins + (spins === 1 ? " spin" : " spins") + " waiting" : ""].filter(Boolean).join("  \u00B7  ");
    slate({ title: !back ? title : streak > 1 ? "Day " + streak : "Welcome back", line: rival && !rivalBeat ? "A friend punted it " + yds(rival) + ". Beat it." : played > 1 ? goalLine(VW <= 700) : "", spot: back ? wait : "",
            old: back && bestOld > bestPts, how: played < 6 }, now - awayAt);
  }
  // The card beside the punter: what the last punt did or what this is, one line worth knowing, the three drills, and an upgrade
  // when there is corn for one. It keeps to the stands, so the field ahead can be seen and aimed at.
  function cardAt() { var k = cardScale(), w = Math.min(VW / k - 20, VW > 700 ? 336 : 360); return { x: VW > 700 ? (VW - 20) / k - w : (VW / k - w) / 2, y: (VW > 700 ? 50 : 42) / k, w: w }; }
  function cardScale() { return VW > 700 ? clamp(430 / H, 1, 1.35) : Math.min(1, VW / 380); }      // on a phone held sideways the field is small, and the card is not
  // A new player meets the parts of it one by one: the goal of the day and what the corn is for with the third punt, the drills with the fourth, an upgrade as soon as he can pay for one.
  function slate(o, age) {
    var at = cardAt(), x = at.x, y = at.y, w = at.w, e = clamp(age / 0.3, 0, 1), ph = VW <= 700, tee = S.phase === "intro" || S.rw >= 1, nth = played + (S.phase === "intro" ? 1 : 0), dist = o.dist !== undefined,
        up = o.quiet ? -1 : offer(), bought = now - boughtAt < 1.2, bar = !o.quiet && (bought || up >= 0), want = o.quiet || bar || nth < 3 ? -1 : nextUp(), row = ph ? 22 : 19, fL = "700 " + (ph ? 17 : 14.5) + "px " + LABEL, fS = "700 " + (ph ? 15 : 12.5) + "px " + LABEL,
        list = nth < 4 ? [] : S.phase === "over" && S.drillCard ? S.drillCard : drill.on.map(function (d) { return { text: drillText(d), at: drillAt(d), need: d.need, done: d.done }; }), spot = o.spot || "", news = o.news || o.hint || "", h, ty, i, n, tw, k;
    if (S.goalMoved && nth > 2) list = [{ text: "Today's goal: " + Math.floor(goalN).toLocaleString("en-US") + " of " + goal.n.toLocaleString("en-US") + " " + goal.short.toLowerCase(), at: goalN, need: goal.n }].concat(ph ? list.slice(0, 2) : list);
    if (ph && tee) { list = []; if (dist) { spot = ""; news = !bar && o.hint || ""; } }      // on a phone the tee needs the room: what happened was on the board, and the reason to go again stays
    if (ph) spot = capital(spot.replace(/^It (?:came down|made it) /, "").replace(/^(?:right )?(?:in front of|on|by|to|near|out to) /, "").replace(/, on /, ", ").replace(/\.$/, ""));
    if (ph && tee && bar && dist) o = Object.assign({}, o, { line: "", how: 0 });
    e = 1 - Math.pow(1 - e, 3); offerAt = null; if (e <= 0) return;
    h = (dist ? 82 : 52) + (o.line ? row + 1 : 0) + (news ? row : 0) + (spot ? row : 0) + (o.old ? row : 0) + (o.how ? row + 6 : 0) + (list.length ? 17 + list.length * row : 0) + (bar ? 56 : want >= 0 ? row + 3 : 0) + 11;
    while (ph && dist && !tee && list.length && h > 250) { for (i = list.length - 1; i > 0 && list[i].done; i--); list = list.filter(function (d, j) { return j !== i; }); h -= row + (list.length ? 0 : 17); }      // on a phone the board ends above the sign on the field; what is done stays longest
    ctx.save(); ctx.globalAlpha = e; ctx.translate((1 - e) * (VW > 700 ? 40 : 0), (1 - e) * (VW > 700 ? 0 : 20)); ctx.scale(cardScale(), cardScale());
    ctx.fillStyle = "rgba(6,7,10,.92)"; ctx.beginPath(); ctx.moveTo(x + 10, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 10, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(x + 10, y); ctx.lineTo(x + 14.5, y); ctx.lineTo(x + 4.5, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; x += 22; w -= 38; ty = y + 48;
    if (dist) {                                            // the distance, counted up; beside it what it paid, the best, and one more to measure it by
      k = 1 - Math.pow(1 - clamp((age - 0.05) / 0.40, 0, 1), 3); n = Math.round(o.dist * k).toLocaleString("en-US");
      ctx.font = "700 46px " + DISPLAY; ctx.fillStyle = o.best ? GOLD : "#fff"; ctx.fillText(n, x, ty); tw = ctx.measureText(n).width;
      ctx.font = "700 17px " + LABEL; ctx.fillStyle = "#C6CBD3"; ctx.fillText("yards", x + tw + 7, ty); tw = w - tw - 58;
      var third = rival && !rivalBeat ? ["Friend " + rival.toLocaleString("en-US"), FRIEND] : !o.best && S.topWas > S.pts && S.topWas < bestPts ? ["Today " + S.topWas.toLocaleString("en-US"), "#C6CBD3"] : bestOld > bestPts ? ["Before the new rules: " + bestOld.toLocaleString("en-US"), "#A9B0BA"] : null, gap = third ? 17 : 19, r0 = y + (third ? 20 : 27);
      ctx.textAlign = "right"; ctx.font = fL; ctx.fillStyle = o.best ? GOLD : "#fff"; ctx.fillText(o.best ? "New best" : bestPts > 0 ? "Best " + bestPts.toLocaleString("en-US") : "", x + w, r0 + gap, tw); ctx.fillStyle = "#E9ECF0"; ctx.fillText(o.title, x + w, r0, tw);
      if (third) { ctx.font = "700 " + (ph ? 14 : 12.5) + "px " + LABEL; ctx.fillStyle = third[1]; ctx.fillText(third[0], x + w, r0 + 2 * gap - 0.5, tw); }
      track(x, y + 73, w, o.dist * k); ty = y + 82; if (bar) ty = barDraw(x, ty + 3, w, up, bought);
    } else { ctx.font = "700 36px " + DISPLAY; ctx.fillStyle = "#fff"; ctx.fillText(o.title, x, y + 43, w); ty = y + 52; }
    ctx.textAlign = "left";
    if (o.line) { ty += row + 1; ctx.font = fL; ctx.fillStyle = "#fff"; ctx.fillText(o.line, x, ty, w); }
    if (news) { ty += row; ctx.font = fS; ctx.fillStyle = GOLD; ctx.fillText(news, x, ty, w); }
    if (spot) { ty += row; ctx.font = fS; ctx.fillStyle = "#C6CBD3"; ctx.fillText(spot, x, ty, w); }
    if (o.old) { ty += row; ctx.font = fS; ctx.fillStyle = "#A9B0BA"; ctx.fillText("Before the new rules: " + yds(bestOld), x, ty, w); }
    if (o.how) { ty += row + 6; ctx.font = "700 20px " + LABEL; ctx.fillStyle = GOLD; ctx.fillText(COARSE ? "Drag to aim, tap to kick" : "Point to aim, click to kick", x, ty, w); }
    if (list.length) { ty += 14; ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(x, ty, w, 1); ty += 3; }
    for (i = 0; i < list.length; i++) {
      var d = list[i], part = clamp(d.at / d.need, 0, 1) * e; ty += row; ctx.textAlign = "left"; ctx.font = fS; ctx.fillStyle = d.done ? GOLD : "#D3D7DD"; ctx.fillText(d.text, x, ty, w - 74);
      ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fillRect(x + w - 62, ty - 7, 62, 4); ctx.fillStyle = GOLD; ctx.fillRect(x + w - 62, ty - 7, 62 * part, 4);
    }
    if (want >= 0) { ty += row + 3; ctx.textAlign = "left"; ctx.font = fS; ctx.fillStyle = "#C6CBD3"; ctx.fillText("Next: " + BUILD[want][0] + ", " + (buildCost(want) - bank).toLocaleString("en-US") + " corn to go", x, ty, w); }
    if (bar && !dist) barDraw(x, ty + 9, w, up, bought);
    k = cardScale(); if (offerAt && k !== 1) offerAt = { x: offerAt.x * k, y: offerAt.y * k, w: offerAt.w * k, h: offerAt.h * k };
    ctx.restore();
  }
  // The upgrade there is corn for: a bar as high as a thumb, straight under the track on the board and at the tee, so it never moves from under the
  // finger. It says what it does. Bought, it turns white and says so for a moment, and takes no tap in that time.
  function barDraw(x, ty, w, up, bought) {
    offerAt = { x: x - 2, y: ty, w: w + 4, h: 44 }; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = bought ? "#fff" : GOLD; ctx.beginPath(); ctx.moveTo(x + 6, ty); ctx.lineTo(x + w + 2, ty); ctx.lineTo(x + w - 6, ty + 44); ctx.lineTo(x - 2, ty + 44); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#000";
    if (bought) { ctx.font = "700 17px " + LABEL; ctx.fillText(boughtSay, x + 14, ty + 28, w - 28); }
    else {
      var cost = buildCost(up).toLocaleString("en-US") + " corn", cw; ctx.font = "700 17px " + LABEL; cw = ctx.measureText(cost).width; ctx.textAlign = "right"; ctx.fillText(cost, x + w - 12, ty + 28); ctx.textAlign = "left";
      ctx.fillText(BUILD[up][0] + ", " + (built[up] + 1) + " of 3", x + 14, ty + 19, w - cw - 40); ctx.font = "700 14px " + LABEL; ctx.fillText(capital(GIVES[up](perkNext(up))), x + 11, ty + 36, w - cw - 36);
    }
    return ty + 46;
  }
  // How far along it is: the spins to be won as dots, the best yet as a flag, the best of the day as a hollow one, and a friend's distance in his own color.
  // On the board and at the tee after it, it keeps the lines of the punt just played, whatever the next field has.
  var FRIEND = "#8EC5FF";
  function lineZ(n) { return fly.lineAt ? fly.lineAt(n) : n * fly.every; }      // where the nth line to gain stands
  function lineTo(n) { return S.phase === "over" && S.lines && S.lines[n] || lineZ(n); }      // the same, on the board: in the punt just played
  function track(x, y, w, at) {
    var over = S.phase === "over", mine = Math.max(S.bestPtsWas || 0, over ? bestPts : 0), nxt = 1, top, ev, i, z;
    while (nxt < 90 && lineTo(nxt) <= at) nxt++;
    // the lines to come, and the best yet once it is near enough to run for; the gaps grow, and the scale widens with them little by little
    z = nxt > 1 ? lineTo(nxt - 1) : 0; ev = lineTo(nxt) - z; ev += (lineTo(nxt + 1) - lineTo(nxt) - ev) * clamp((at - z) / ev, 0, 1); top = Math.max(at + ev * 1.25, lineTo(3) * 1.13);
    [mine, rival && !rivalBeat ? rival : 0].forEach(function (v) { var p = clamp((at + ev * 8 - v) / (ev * 3), 0, 1); top = Math.max(top, lerp(top, v * 1.06, p * p * (3 - 2 * p))); });      // a far one draws the scale out bit by bit, and comes in from the right: the ball never leaps back
    function X(v) { return x + w * clamp(v / top, 0, 1); }
    function dot(n, r, rim) { var z = lineTo(n), swell = n === S.gains && S.phase === "play" ? 1 + (n % 3 ? 2 : 1.2) * Math.sin(Math.PI * clamp((now - S.lineAt) / 0.5, 0, 1)) : 1; ctx.beginPath(); ctx.arc(X(z), y, r * swell, 0, Math.PI * 2); ctx.fillStyle = at >= z ? GOLD : "#14171D"; ctx.fill(); ctx.strokeStyle = rim || (at >= z ? "#000" : n % 3 ? "#C6CBD3" : GOLD); ctx.lineWidth = 1.4; ctx.stroke(); }      // the one just passed swells for a moment
    function flag(v, col, hollow) { if (!(v > 0 && v < top)) return; ctx.fillStyle = ctx.strokeStyle = col; ctx.fillRect(X(v) - 1, y - 12, hollow ? 1.2 : 2, 15); ctx.beginPath(); ctx.moveTo(X(v) + 1, y - 12); ctx.lineTo(X(v) + (hollow ? 8 : 10), y - 9); ctx.lineTo(X(v) + 1, y - 6); ctx.closePath(); if (hollow) { ctx.lineWidth = 1.1; ctx.stroke(); } else ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.24)"; ctx.fillRect(x, y - 1.5, w, 3); ctx.fillStyle = GOLD; ctx.fillRect(x, y - 1.5, X(at) - x, 3);
    for (i = 1; i < 90 && lineTo(i) < top; i++) if (!(i % 3 && lineTo(i + 1) <= at && X(lineTo(i + 1)) - X(lineTo(i)) < 11)) dot(i, i % 3 ? 3.4 : 5.4);      // far out, of the lines behind him only the golden ones are left
    i = over ? S.topWas : topDay; if (i > at && i < mine) flag(i, "rgba(255,255,255,.8)", true); if (rival && !rivalBeat) flag(rival, FRIEND); flag(mine, "#fff");
    ctx.save(); ctx.translate(X(at), y); ctx.rotate(-0.35); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, -8.5, 8, 0); ctx.quadraticCurveTo(0, 8.5, -8, 0); ctx.fillStyle = "#A35A2A"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.3; ctx.stroke(); ctx.restore();
    if (over && lineTo(nxt) - at < ev * 0.12) dot(nxt, 5.4, "#fff");      // the one just missed is not hidden by the ball
  }

  // the machine, under the sign: the jackpot in lights, the reels, then what to do next
  function slotPanel() {
    var w = PANEL.w, h = PANEL.h, x = VW / 2 - w / 2, y = PANEL.y, sp = ui.sp, i, g, big = slotK();
    ctx.save(); ctx.translate(VW / 2, VH); ctx.scale(big, big); ctx.translate(-VW / 2, -VH);
    var won = ui.state === "double" || ui.state === "pair" || ui.state === "kick" || (ui.state === "idle" && sp && (sp.big || boostValue(sp) || ui.msg.indexOf("KEPT") === 0 || ui.msg === "DOUBLED"));
    var celebrating = won && now - (ui.winNow || -9) < SHOWN.lights[ui.size || 0];
    var golden = ui.state === "idle" ? golds > 0 && spins > 0 : !!ui.gold;          // a golden spin is next, or is on the reels now
    // the cabinet
    ctx.fillStyle = "rgba(0,0,0,.34)"; rr(x + 5, y + 7, w, h, 14); ctx.fill();
    g = grads.cabinet;
    if (!g) { g = gradKeep("cabinet", ctx.createLinearGradient(0, y, 0, y + h)); g.addColorStop(0, "#343A44"); g.addColorStop(0.10, "#1D2128"); g.addColorStop(0.5, "#11141A"); g.addColorStop(1, "#07080B"); }
    ctx.fillStyle = g; ctx.strokeStyle = celebrating && !CALM && Math.sin(now * 14) > 0 ? "#fff" : "#B8912A"; ctx.lineWidth = 1.6;
    rr(x, y, w, h, 14); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.10)"; ctx.lineWidth = 1.5; rr(x + 5.5, y + 5.5, w - 11, h - 11, 9); ctx.stroke();
    // the plate across the top: the name, and the jackpot in lights
    g = grads.plate;
    if (!g) { g = gradKeep("plate", ctx.createLinearGradient(0, y + 7, 0, y + 37)); g.addColorStop(0, "#F6DE8A"); g.addColorStop(0.45, "#DDB13A"); g.addColorStop(0.55, "#C99A22"); g.addColorStop(1, "#A67A12"); }
    ctx.fillStyle = g; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = 1;
    rr(x + 8, y + 7, w - 16, 30, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = "700 20px " + DISPLAY; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    if (lineImg.complete && lineImg.naturalWidth) ctx.drawImage(lineImg, x + 18, y + 8.5, 27 * lineImg.naturalWidth / lineImg.naturalHeight, 27);
    else ctx.fillText("ROLL CORN", x + 18, y + 23.5);        // until the picture has loaded
    var lx0 = x + w - 130, lw0 = 118, fed = now - (bumps.pot || -9) < 0.35;
    ctx.fillStyle = "#1B0606"; ctx.strokeStyle = INK; ctx.lineWidth = 2; rr(lx0, y + 10, lw0, 24, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FF9C7A"; ctx.font = "700 9px " + LABEL; ctx.fillText("JACKPOT", lx0 + 7, y + 22.5);
    ctx.fillStyle = fed ? "#fff" : "#FFD84A"; ctx.font = "700 18px " + DISPLAY; ctx.textAlign = "right";
    ctx.fillText(Math.round(shownPot < 0 ? pot : shownPot).toLocaleString("en-US"), lx0 + lw0 - 7, y + 23, lw0 - 56);
    ctx.textAlign = "center";
    ctx.fillStyle = golden ? "#FFE873" : GOLD; ctx.font = "700 12px " + LABEL;
    if (ui.state === "double" && !smallWin() || ui.state === "flip") ladder(x, y);
    else {
      ctx.fillText(slotLine(), VW / 2 - 14, y + 44.5, w - 58);
      for (var lamp = 0; lamp < 3; lamp++) {                                        // wins in a row: the third gives a spin back
        var on = lamp < (ui.streak || 0) || now - (ui.threeAt || -9) < 1.6;
        ctx.fillStyle = on ? GOLD : "#2F343D"; ctx.beginPath(); ctx.arc(x + w - 36 + lamp * 11, y + 44.5, on ? 4 : 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    var winTop = y + 56, winH = 86, mid = winTop + winH / 2, strip = REEL, row = 38;   // the rows above and below peek in
    g = grads.chrome;
    if (!g) { g = gradKeep("chrome", ctx.createLinearGradient(0, winTop - 5, 0, winTop + winH + 5)); g.addColorStop(0, "#5B616C"); g.addColorStop(0.5, "#1B1E25"); g.addColorStop(1, "#4A505B"); }
    ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 2;                         // the chrome the reels sit in
    rr(VW / 2 - 115, winTop - 5, 230, winH + 10, 10); ctx.fill(); ctx.stroke();
    var sy = sp ? sp.syms : "", three = !!sp && sy.charAt(0) === sy.charAt(1) && sy.charAt(1) === sy.charAt(2);
    var showWin = !!sp && (ui.state === "double" || ui.state === "pair" || ui.state === "kick" || now - (ui.winNow || -9) < 2.2) && ui.msg.indexOf("NO MATCH") < 0;
    for (i = 0; i < 3; i++) {
      var cx = reelX(i), rl = reel[i], spinning = rl.moving;
      var waiting = spinning && i === 2 && ui.tease && ui.stopped === 2;          // three of a kind coming: all eyes on the last reel
      var inWin = !spinning && showWin && (three || (sp.pair && i !== sp.odd));
      ctx.fillStyle = golden ? "#F1DFA6" : "#E6E4DC"; ctx.strokeStyle = waiting ? GOLD : INK; ctx.lineWidth = waiting ? 4 : 1.2;
      rr(cx - 33, winTop, 66, winH, 7); ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.rect(cx - 31, winTop + 2, 62, winH - 4); ctx.clip();
      if (inWin) {                                             // rays turn behind a winning symbol
        ctx.save(); ctx.translate(cx, mid); ctx.rotate(now * 1.5 + i);
        ctx.fillStyle = "rgba(255,196,0,.45)";
        for (var ry = 0; ry < 8; ry++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -64); ctx.lineTo(8, -64); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
      if (spinning) {                                         // the strip, row by row; a fast reel smears into a blur
        var blur = clamp((rl.v - 8) / 12, 0, 1), top = Math.floor(rl.q);
        for (var rj = top - 2; rj <= top + 3; rj++) {
          var ry = mid + (rj - rl.q) * row, ch = symAt(i, rj);
          for (var gh = blur > 0 ? 2 : 0; gh >= 0; gh--) {     // two fainter copies trail above each symbol
            ctx.save(); ctx.translate(cx, ry - gh * 0.25 * row * blur); ctx.scale(1, 1 + 0.3 * blur);
            ctx.globalAlpha = gh ? 0.3 * blur : 1 - 0.55 * blur;
            drawSym(ch, 0, 0); ctx.restore();
          }
        }
      } else if (sp) {
        var j0 = Math.round(rl.q), since = now - ((ui.stopNow && ui.stopNow[i]) || -9), amp = CALM ? 0 : (rl.lv || LAND.brake) * row / 28;
        var bounce = since < 0.4 ? amp * Math.exp(-since * 12) * Math.sin(since * 28) : 0;     // it carries on a little past the line, and settles
        drawSym(symAt(i, j0 - 1), cx, mid - row + bounce);
        if (inWin) {
          var pu = 1 + 0.16 * Math.abs(Math.sin((now - (ui.winNow || 0)) * 6));
          ctx.save(); ctx.translate(cx, mid + bounce); ctx.scale(pu, pu); drawSym(symAt(i, j0), 0, 0); ctx.restore();
        } else drawSym(symAt(i, j0), cx, mid + bounce);
        drawSym(symAt(i, j0 + 1), cx, mid + row + bounce);
      } else { var sh0 = REEL.indexOf(SHOW.charAt(Math.floor(now / 1.7) % SHOW.length)); for (var sj = -1; sj < 2; sj++) drawSym(REEL.charAt(wrap11(sh0 + sj)), cx, mid + sj * row); }        // the prize list, turning over, with its neighbors on the reel above and below, as the first pull will find them
      g = grads.drum;                                                                   // the reel is a drum: it falls into shadow above and below the line
      if (!g) { g = gradKeep("drum", ctx.createLinearGradient(0, winTop, 0, winTop + winH)); g.addColorStop(0, "rgba(0,0,0,.66)"); g.addColorStop(0.32, "rgba(0,0,0,0)"); g.addColorStop(0.68, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.66)"); }
      ctx.fillStyle = g; ctx.fillRect(cx - 31, winTop + 2, 62, winH - 4);
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(cx - 31, winTop + 2, 62, 2.5);   // a line of light on the glass
      ctx.restore();
    }
    ctx.strokeStyle = won ? GOLD : "#7D8593"; ctx.lineWidth = 2; ctx.setLineDash([]); ctx.lineCap = "butt";       // the payline
    ctx.beginPath(); ctx.moveTo(x + 18, mid); ctx.lineTo(VW / 2 - 76 - 33, mid); ctx.moveTo(VW / 2 + 76 + 33, mid); ctx.lineTo(x + w - 18, mid); ctx.stroke();
    ctx.fillStyle = won ? GOLD : "#7D8593";
    ctx.beginPath(); ctx.moveTo(x + 14, mid - 6); ctx.lineTo(x + 23, mid); ctx.lineTo(x + 14, mid + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + w - 14, mid - 6); ctx.lineTo(x + w - 23, mid); ctx.lineTo(x + w - 14, mid + 6); ctx.closePath(); ctx.fill();
    if (ui.state === "pick" || ui.state === "picked") pickDraw(winTop, winH);
    var rise = now - countEnd(), jp = ui.state === "idle" && sp && sp.big;
    if (ui.count && now >= ui.count.t0 && rise < 1.3 && (asking() || jp || ui.state === "idle" && ui.msg.indexOf("KEPT") === 0)) {      // the prize counts in on the payline, then lifts off
      var nTxt = "+" + countShown().toLocaleString("en-US"), ny = mid - 18 - 14 * clamp(rise, 0, 1);      // it stays on the glass: higher, it would cover the line above
      ctx.globalAlpha = rise < 0 ? 1 : clamp(1.6 - rise * 1.3, 0, 1);
      ctx.font = "700 " + (jp ? 30 : 24) + "px " + DISPLAY; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineJoin = "round";
      ctx.strokeText(nTxt, VW / 2, ny); ctx.fillStyle = GOLD; ctx.fillText(nTxt, VW / 2, ny);
      ctx.globalAlpha = 1;
    }
    for (var bl = 0; bl < 8; bl++) {                                                  // bulbs down each side
      var lx = bl < 4 ? x + 8 : x + w - 8, ly = winTop + 12 + (bl % 4) * 21;
      if (bl % 4 === 1 || bl % 4 === 2) ly += bl % 4 === 1 ? -4 : 4;                  // leave room for the payline arrows
      var lit = celebrating ? CALM || (Math.floor(now * 10) + bl) % 2 === 0 :
                ui.state === "spinning" ? (Math.floor(now * 14) + bl) % 3 === 0 :
                golden ? (Math.floor(now * 7) + bl) % 2 === 0 :
                spins > 0 ? (Math.floor(now * 3) + bl) % 4 === 0 : false;
      if (lit) { ctx.fillStyle = "rgba(255,243,160,.28)"; ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = lit ? "#FFF3A0" : "#5A4B00"; ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(lx, ly, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // the lever: it comes down on a pull and springs back
    var pulled = clamp((now - (ui.pullNow || -9)) / 0.45, 0, 1), sprung = now - (ui.springAt || -9);
    var down = ui.grab ? ui.lever : sprung < 0.5 ? ui.springFrom * Math.exp(-sprung / 0.09) * Math.cos(26 * sprung) : Math.sin(Math.PI * pulled);   // a dragged lever springs back from where it is
    var hx = x + w + 3, hy = mid + 22, kx = hx + 18, ky = mid - 34 + down * 50;
    ctx.fillStyle = "#333"; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    rr(x + w - 2, hy - 9, 12, 18, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#3C4048"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hx + 4, hy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = "#BDBDBD"; ctx.lineWidth = 2; ctx.stroke();
    g = grads.knob; if (!g) { g = gradKeep("knob", ctx.createRadialGradient(-3, -3.5, 0.5, 0, 0, 9)); g.addColorStop(0, "#FFF3CF"); g.addColorStop(0.28, "#D9A92F"); g.addColorStop(1, "#4E3404"); }
    ctx.save(); ctx.translate(kx, ky); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var by = y + 151, bh = 30;
    function pill(px0, pw0, top, bot, edge) {                  // a button, with a little shine along the top of it
      var pg = grads["pill" + top + bot];
      if (!pg) { pg = gradKeep("pill" + top + bot, ctx.createLinearGradient(0, by, 0, by + bh)); pg.addColorStop(0, top); pg.addColorStop(1, bot); }
      ctx.fillStyle = pg; ctx.strokeStyle = edge || INK; ctx.lineWidth = 2.5; rr(px0, by, pw0, bh, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.26)"; rr(px0 + 3, by + 3, pw0 - 6, 9, 4.5); ctx.fill();
    }
    function betChip() {
      var bet = stakeNow();                                                        // the stake chip: tap it to play two or three spins at once
      if (bet > 1) pill(x + 10, 50, "#FFFFFF", "#D9D5C6"); else pill(x + 10, 50, "#3A3A3A", "#1E1E1E", GOLD);
      ctx.fillStyle = bet > 1 ? INK : GOLD; ctx.font = "700 8px " + LABEL;
      ctx.fillText("BET", x + 35, by + 8);
      ctx.font = "700 15px " + DISPLAY;
      ctx.fillText(bet + (bet === 1 ? " SPIN" : " SPINS"), x + 35, by + 20.5, 44);
    }
    function chance(st, dim) {                                 // the small button on the right: take the chance instead
      pill(x + w - 60, 50, "#3A3A3A", "#1E1E1E", dim ? "#6B6B6B" : GOLD); ctx.fillStyle = dim ? "#8A8A8A" : GOLD;
      if (st === "pair") { ctx.font = "700 8px " + LABEL; ctx.fillText("TRY FOR", x + w - 35, by + 8); ctx.font = "700 15px " + DISPLAY; ctx.fillText("3", x + w - 35, by + 20.5); }
      else { ctx.font = "700 14px " + DISPLAY; ctx.fillText("DOUBLE", x + w - 35, by + 11, 44); ctx.font = "700 8px " + LABEL; ctx.fillText("OR NOTHING", x + w - 35, by + 23, 44); }
    }
    if (asking()) {                                            // a win waits: the big button is where SPIN was, and keeps it on the way to the next pull
      var kx1 = spins > 0 ? x + 66 : x + 10, kw1 = x + w - 66 - kx1;
      pill(kx1, kw1, "#FFE873", "#E2AC00"); ctx.fillStyle = INK; ctx.font = "700 15px " + LABEL;
      ctx.fillText(spins <= 0 ? "KEEP  +" + ui.pend + " CORN" : smallWin() ? (golds > 0 ? "GOLDEN SPIN  (" + golds : "SPIN  (" + spins) + " LEFT)" : "KEEP AND SPIN  (" + spins + " LEFT)", kx1 + kw1 / 2, by + bh / 2 + 1, kw1 - 12);
      chance(ui.state, smallWin()); if (spins > 0) betChip();
    } else if (ui.state === "kick") {                                          // the bonus kick: a gauge to time
      var kg = kickGauge(), kx0 = x + 14, kw = w - 28;
      ctx.fillStyle = "#3A3A3A"; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; rr(kx0, by + 4, kw, bh - 12, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#6B6B6B"; ctx.fillRect(kx0 + kw * 0.5, by + 6, kw * 0.5 - 3, bh - 16);
      ctx.fillStyle = GOLD; ctx.fillRect(kx0 + kw * 0.72, by + 6, kw * 0.16, bh - 16);
      ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.font = "700 11px " + LABEL; ctx.textAlign = "left";
      ctx.fillText("BONUS KICK: TAP ON THE GOLD", kx0 + 8, by + bh / 2 - 1.5, kw * 0.6);
      ctx.textAlign = "center";
      var kmx = kx0 + kw * kg, kon = Math.abs(kg - 0.8) <= 0.08;
      ctx.fillStyle = kon ? GOLD : "#fff"; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(kmx - 8, by + bh + 3); ctx.lineTo(kmx, by + bh - 11); ctx.lineTo(kmx + 8, by + bh + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (ui.state === "pick" || ui.state === "picked") {
      ctx.fillStyle = "#B9B5A5"; ctx.font = "700 15px " + LABEL; ctx.fillText(ui.state === "pick" ? "TAP A BALL" : spins + " SPINS TO PLAY", VW / 2, by + bh / 2);
    } else if (ui.state === "spinning" || ui.state === "respin" || ui.state === "flip") {
      ctx.fillStyle = "#B9B5A5"; ctx.font = "700 15px " + LABEL;
      ctx.fillText(ui.auto ? "AUTO  \u00B7  TAP TO STOP IT" : "TAP TO STOP", VW / 2, by + bh / 2);
    } else if (spins > 0) {
      var pulse = 0.5 + 0.5 * Math.sin(now * 5);
      var sw2 = spins > 1 || backOn() ? w - 76 - 56 : w - 76;                                  // room for the AUTO chip when there are spins to run through
      pill(x + 66, sw2, golden ? "#FFF8D0" : mix("#FFE873", "#FFF3A8", pulse), golden ? "#F2B600" : mix("#D9A600", "#F0C21C", pulse));
      if (golden) {                                                               // a golden spin: light runs across the button
        ctx.save(); rr(x + 66, by, sw2, bh, 8); ctx.clip();
        var gs = x + 66 - 30 + ((now * 0.8) % 1) * (sw2 + 60);
        ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.moveTo(gs, by); ctx.lineTo(gs + 14, by); ctx.lineTo(gs + 2, by + bh); ctx.lineTo(gs - 12, by + bh); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = INK; ctx.font = "700 15px " + LABEL;
      ctx.fillText(ui.auto ? "AUTO  (" + spins + ")" : (golds > 0 ? "GOLDEN SPIN  (" + golds : "SPIN  (" + spins) + " LEFT)", x + 66 + sw2 / 2, by + bh / 2 + 1, sw2 - 12);
      if (backOn()) chance(ui.back.state);
      else if (spins > 1) {
        if (ui.auto) pill(x + w - 60, 50, "#FFFFFF", "#D9D5C6"); else pill(x + w - 60, 50, "#3A3A3A", "#1E1E1E", GOLD);
        ctx.fillStyle = ui.auto ? INK : GOLD; ctx.font = "700 14px " + DISPLAY;
        ctx.fillText(ui.auto ? "STOP" : "AUTO", x + w - 35, by + bh / 2 + 1);
      }
      betChip();
    } else {                                                                     // out of spins: one way on, and it is back to the field
      var gp = 0.5 + 0.5 * Math.sin(now * 4), kitN = (pocket ? 1 : 0) + rack.length;
      pill(x + 10, w - 20, mix("#62C972", "#7BDD8A", gp), mix("#2F8F41", "#3BA650", gp));
      var go = kitN > 1 ? "PUNT WITH YOUR " + kitN + " POWER-UPS" : kitN ? "PUNT WITH YOUR " + POWERS[pocket] : S.phase === "intro" ? "PUNT" : "PUNT AGAIN";
      ctx.font = "700 16px " + LABEL; ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = 3; ctx.strokeText(go, VW / 2, by + bh / 2 + 1, w - 40);
      ctx.fillStyle = "#fff"; ctx.fillText(go, VW / 2, by + bh / 2 + 1, w - 40);
    }
    // the harvest track along the foot: five rewards, and the next one named
    var hn = hvNext(), top = hvAt(HARVEST.length - 1), hx2 = x + 66, hw = w - 76 - 78, fresh = now - (ui.rewardNow || -9) < 2.6;
    if (fresh) {                                           // a reward just landed: the row says so, and nothing else
      ctx.font = "700 12px " + LABEL; ctx.textBaseline = "middle"; ctx.textAlign = "center";
      ctx.fillStyle = GOLD; ctx.fillText(ui.reward, VW / 2, y + 193, w - 24);
    } else {
      hx2 = x + 14; hw = w - 28 - 84;
      ctx.fillStyle = "#1D5B31"; rr(hx2, y + 187, hw, 12, 3); ctx.fill();                              // the drive: a field, with the ball where it has got to
      ctx.fillStyle = "#2E7D46"; ctx.fillRect(hx2, y + 187, hw * clamp(hvPts / top, 0, 1), 12);
      ctx.fillStyle = GOLD; ctx.fillRect(hx2 + hw - 9, y + 187, 9, 12);
      ctx.fillStyle = "rgba(255,255,255,.5)"; for (var yd = 1; yd < 10; yd++) ctx.fillRect(hx2 + (hw - 9) * yd / 10, y + 187, 1, yd === 5 ? 12 : 4);
      for (var hm2 = 0; hm2 < HARVEST.length - 1; hm2++) {
        ctx.fillStyle = hvPts >= hvAt(hm2) ? "rgba(255,255,255,.35)" : GOLD;
        ctx.beginPath(); ctx.arc(hx2 + hw * hvAt(hm2) / top, y + 193, 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.save(); ctx.translate(hx2 + clamp(hw * hvPts / top, 5, hw - 5), y + 193); ctx.scale(0.42, 0.42); drawBall(0, 0, 0, 0); ctx.restore();
      ctx.font = "700 10px " + LABEL; ctx.textBaseline = "middle"; ctx.textAlign = "right"; ctx.fillStyle = GOLD;
      ctx.fillText(HARVEST[hn].text + " NEXT", x + w - 13, y + 193.5, 78);
    }
    cardDraw(x, y, w);
    ctx.restore(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  }

  // Every step of double or nothing, in corn: where this win stands, and what it could still become.
  function ladder(x, y) {
    var base = ui.pend / Math.pow(2, ui.doubles), i, wide = 51;
    for (i = 0; i < 5; i++) {
      var lx = x + 13 + i * wide, at = i === ui.doubles, next = i === ui.doubles + 1 && ui.state === "flip" && Math.sin(now * 20) > 0;
      ctx.fillStyle = at ? GOLD : next ? "#FFF3A8" : i < ui.doubles ? "#6B5A10" : "#262A32"; rr(lx, y + 38.5, wide - 4, 11.5, 3.5); ctx.fill();
      ctx.fillStyle = at || next ? INK : i < ui.doubles ? GOLD : "#8D95A3"; ctx.font = "700 11px " + LABEL; ctx.textAlign = "center";
      ctx.fillText(Math.round(base * Math.pow(2, i)).toLocaleString("en-US"), lx + (wide - 4) / 2, y + 44.8, wide - 8);
    }
  }
  function pickDraw(top, high) {
    ctx.fillStyle = "rgba(7,9,14,.95)"; rr(VW / 2 - 112, top - 2, 224, high + 4, 8); ctx.fill();
    for (var i = 0; i < 3; i++) {
      var cx = reelX(i), cy = top + high / 2, shown = ui.state === "picked", mine = shown && ui.pickI === i, t = now - ui.pickAt;
      ctx.save(); ctx.translate(cx, cy);
      if (!shown) { var k = CALM ? 1 : 1 + 0.05 * Math.sin(now * 5 + i * 1.4); ctx.translate(0, CALM ? 0 : -4 * Math.abs(Math.sin(now * 3 + i * 0.8))); ctx.scale(1.75 * k, 1.75 * k); drawBall(0, 0, -0.35, 0); }
      else {
        var open = mine ? clamp(t / 0.18, 0, 1) : clamp((t - 0.55) / 0.25, 0, 1);
        if (open < 1) { ctx.globalAlpha = (1 - open) * (mine ? 1 : 0.6); ctx.scale(1.75 + open, 1.75 + open); drawBall(0, 0, -0.35, 0); ctx.scale(1 / (1.75 + open), 1 / (1.75 + open)); }
        ctx.globalAlpha = open * (mine ? 1 : 0.38);
        if (mine) { ctx.strokeStyle = GOLD; ctx.lineWidth = 3; rr(-31, -37, 62, 74, 8); ctx.stroke(); }
        ctx.fillStyle = mine ? GOLD : "#C6CBD3"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 34px " + DISPLAY; ctx.fillText(String(ui.picks[i]), 0, -5);
        ctx.font = "700 11px " + LABEL; ctx.fillText("SPINS", 0, 21);
      }
      ctx.restore();
    }
  }
  function cardDraw(x, y, w) {
    if (!card.length) return;      // nothing won yet: a row of dark little pictures says nothing to anybody
    var step = (w - 24) / SHOW.length;
    for (var i = 0; i < SHOW.length; i++) {
      var ch = SHOW.charAt(i), have = card.indexOf(ch) >= 0, cx = x + 12 + step * (i + 0.5), fresh = ch === ui.stampC ? now - (ui.stampAt || -9) : 9, k = 0.46 * (fresh < 0.5 ? 1 + 0.9 * (1 - fresh / 0.5) : 1);
      ctx.fillStyle = have ? "#E9ECF1" : "#171A20"; rr(cx - step / 2 + 1.5, y + 204, step - 3, 19, 4); ctx.fill();
      if (fresh < 1.2) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.save(); ctx.globalAlpha = have ? 1 : 0.26; ctx.translate(cx, y + 213.5); ctx.scale(k, k); drawSym(ch, 0, 0); ctx.restore();
    }
  }

  // The second kicks and the corn, in the top corners. In the air the corn is what this punt has caught; while the
  // machine is open it is the whole pile, counting up as prizes land in it.
  function panel(x, y, w, h) { ctx.fillStyle = "rgba(8,9,12,.86)"; rr(x, y, w, h, 3); ctx.fill(); }
  function chips(pile) {
    var lit = spare - (pending("lives") ? 1 : 0), lb = bump("lives");       // the second kicks waiting, as balls in the other corner
    for (var lf = 0; lf < lit; lf++) {
      var sc = lf === lit - 1 ? lb : 1;
      ctx.save(); ctx.translate(VW - 24 - lf * 26, 24); ctx.scale(sc, sc); ctx.save(); ctx.scale(0.68, 0.68); drawBall(0, 0, -0.5, 0); ctx.restore();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(7, -13); ctx.lineTo(7, -5); ctx.moveTo(3, -9); ctx.lineTo(11, -9); ctx.stroke(); ctx.restore();
    }
    var text = (pile ? Math.round(shownBank < 0 ? bank : shownBank) : S.got).toLocaleString("en-US"), cb = bump("corn");
    ctx.font = "700 20px " + DISPLAY; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    var ex = VW < 560 || H < 430 ? 32 : 22;                 // on a phone it stands clear of the edge of the screen
    ctx.save(); ctx.translate(ex, 24); ctx.scale(cb, cb); kernel(0.85); ctx.restore();
    ctx.fillStyle = cb > 1 ? GOLD : "#fff"; ctx.fillText(text, ex + 16, 25);
  }

  // The way to the machine, at the tee and only with spins waiting: it is the page's Slots button, on the field.
  function spinChip() { if (!teeing() || spins <= 0 || played < 1 || (played < 4 && offer() >= 0 && !built.some(Boolean))) return null; ctx.font = "700 15px " + LABEL; var t = "Slots " + spins, w = ctx.measureText(t).width + 22; return { x: VW - w - 10 - 26 * spare, y: 7, w: w, h: 29, t: t }; }
  function spinChipDraw() {
    var c = spinChip(), a = now - cutAt, k; if (!c) return; k = S.phase === "over" && S.newSpins + (S.golds || 0) > 0 && a < 0.3 && !CALM ? 1 + 0.25 * Math.sin(Math.PI * a / 0.3) : 1;      // one beat when there are more than before
    ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.scale(k, k); ctx.fillStyle = "rgba(6,7,10,.80)"; rr(-c.w / 2, -c.h / 2, c.w, c.h, 5); ctx.fill(); ctx.strokeStyle = "rgba(255,205,0,.75)"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = GOLD; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 15px " + LABEL; ctx.fillText(c.t, 0, 1); ctx.restore();
  }
  function onSpinChip(px, py) { var c = spinChip(), mx, my; if (!c) return false; mx = Math.max(6, (96 / U - c.w) / 2); my = Math.max(4, 44 / U - c.h - c.y); return px > c.x - mx && px < c.x + c.w + mx && py < c.y + c.h + my; }      // 96 by 44 points for a finger

  // The score: how far, the fire meter beside it, and how that measures up to the best yet.
  // It sits straight on the picture, over a little shade.
  function shade() {
    var g = grads.shade; if (!g) { g = gradKeep("shade", ctx.createLinearGradient(0, 0, 0, 112)); g.addColorStop(0, "rgba(3,5,10,.78)"); g.addColorStop(1, "rgba(3,5,10,0)"); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, 112);
  }
  // Numerals in cells as wide as the 0, so that nothing beside them moves while they run. A comma has 0.45 of a cell.
  function tab(t, x, y, cell) { ctx.textAlign = "center"; for (var i = 0; i < t.length; i++) { var cw = t[i] === "," ? cell * 0.45 : cell; ctx.fillText(t[i], x + cw / 2, y); x += cw; } }
  function tabW(t, cell) { var x = 0; for (var i = 0; i < t.length; i++) x += t[i] === "," ? cell * 0.45 : cell; return x; }
  // It is laid out on a field at least 418 units wide and drawn to fit: smaller on a tall narrow screen, larger on a phone held sideways.
  // While the machine is out the stadium behind it goes dim, as a room does round a lit screen.
  var veilK = 0, veilAt = 0;
  function veil() {
    var on = (S.phase === "intro" || S.phase === "over") && slotVisible(); veilK = clamp(veilK + (on ? 1 : -1) * clamp(now - veilAt, 0, 0.1) * 4, 0, 1); veilAt = now;
    if (veilK > 0) { ctx.fillStyle = "rgba(4,6,10," + (0.58 * veilK).toFixed(3) + ")"; ctx.fillRect(0, 0, VW, VH); }
  }
  function hudScale() { return VW < 418 ? VW / 418 : Math.min(VW / 418, clamp(430 / H, 1, 1.35)); }
  function hud() {
    shade(); if (S.phase === "over") { chips(true); return; }
    var k = hudScale(), was = VW; ctx.save(); ctx.scale(k, k); VW = was / k; score(); chips(false); VW = was; ctx.restore();
  }
  function score() {
    var n = Math.floor(S.pts).toLocaleString("en-US"), ph = VW <= 700 || H < 430, w, c = VW / 2, ahead = S.passedBest, tw = Math.min(330, VW - 190), beat = S.fire ? 1 + 0.03 * Math.sin(now * 18) : 1;
    var said = S.phase !== "play" ? "" : S.teach ? lessonWords() : now - (S.gift || -9) < 1.8 ? "ONE FREE REPLAY" : "", cell, small, gx;
    ctx.save(); ctx.translate(c - (ph ? 34 : 30), 32); ctx.transform(1, 0, -0.10, 1, 0, 0); ctx.scale(beat, beat); ctx.textBaseline = "middle"; ctx.font = "700 46px " + DISPLAY; cell = ctx.measureText("0").width; w = tabW(n, cell);
    var hot = S.phase === "play" ? Math.min(1, fly.run / window.RCFlight.FIRE.at) : 0; S.warm = hot > (S.warm || 0) ? hot : Math.max(hot, (S.warm || 0) - 0.03);      // clean hits in a row: the number warms up until it catches fire, and cools again
    ctx.fillStyle = S.fire ? "#FF8A2B" : "rgb(255," + Math.round((ahead ? 205 : 255) - (ahead ? 45 : 85) * S.warm) + "," + Math.round((ahead ? 0 : 255) + (ahead ? 20 : -225) * S.warm) + ")"; tab(n, -10 - w / 2, 2, cell); ctx.textAlign = "left"; ctx.font = "700 " + (ph ? 18 : 15) + "px " + LABEL; ctx.fillStyle = "#D3D7DD"; ctx.fillText("YD", w / 2 - 3, ph ? 11 : 12);
    gx = w / 2 + (ph ? 32 : 34); ctx.font = "700 " + (ph ? 28 : 26) + "px " + DISPLAY; small = ctx.measureText("0").width; ctx.fillStyle = (S.gains + 1) % 3 ? "#fff" : GOLD; tab(Math.max(0, Math.ceil(fly.line - S.pts)).toLocaleString("en-US"), gx, ph ? -6 : -4, small);
    ctx.textAlign = "left"; ctx.font = "700 " + (ph ? 14 : 10) + "px " + LABEL; ctx.fillStyle = "#C6CBD3"; ctx.fillText("TO GAIN", gx, ph ? 15 : 14);      // how far to the next line; gold when it is a golden one
    ctx.restore();
    if (!said) track(c - tw / 2, ph ? 73 : 70, tw, S.pts);
    else { ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 " + (ph ? 23 : 17) + "px " + LABEL; ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,.8)"; ctx.shadowBlur = 6; ctx.fillText(said, c, ph ? 76 : 71); ctx.shadowBlur = 0; }
  }

  // ---------- what the physics leaves in the picture ----------


  // The models of the town are built on a thread of their own (street-work.js). The page says which files they are in, each with the
  // light traced for it: "street-work.js|town.js|town-clinton.js light-clinton.js|..."
  function townFiles() {
    var el = document.getElementById("game"), list = el && el.getAttribute && el.getAttribute("data-town"); if (!list) return null; list = list.split("|");
    return { at: list[0], files: list.slice(1).map(function (f) { f = f.split(" "); return { at: f[0], light: f[1] || "" }; }), letters: letters };
  }
  // That thread has none of the page's fonts, but it lays out the signs. So every letter is measured here, once the fonts are in, and the list sent over.
  function letters(faces, give) {
    function measure() {
      var c = document.createElement("canvas").getContext("2d"), out = { set: "", faces: {} }, i; for (i = 32; i < 127; i++) out.set += String.fromCharCode(i); out.set += "\u2019\u2018\u201c\u201d\u2022\u2013\u2014\u00b7\u00e9"; c.textAlign = "left"; c.textBaseline = "alphabetic";
      Object.keys(faces).forEach(function (k) { ["", "i"].forEach(function (it) { [400, 700, 900].forEach(function (g) {
        c.font = (it ? "italic " : "") + g + " 100px " + faces[k]; out.faces[it + g + faces[k]] = out.set.split("").map(function (t) { var m = c.measureText(t), w = m.width; return [w, m.actualBoundingBoxLeft || 0, m.actualBoundingBoxRight === undefined ? w : m.actualBoundingBoxRight, m.actualBoundingBoxAscent === undefined ? 72 : m.actualBoundingBoxAscent, m.actualBoundingBoxDescent || 0]; });
      }); }); });
      give(out);
    }
    var f = document.fonts; if (!f || !f.load) return measure(); Promise.all(["Antonio", "Roboto", "Roboto Condensed"].map(function (n) { return f.load("700 40px '" + n + "'"); })).then(measure, measure);
  }

  // The picture is made in 3D by flight-view.js, on a canvas of its own, and laid down here as the background.
  var view = null, viewTried = false, lastDraw = 0, lastWorld = 0, cutAt = -9;
  function scene() {
    if (!viewTried) {
      viewTried = true;
      if (window.RCView) view = window.RCView.make({ font: DISPLAY, logo: "logo.svg", town: townFiles(), small: !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches), glyph: function (c, code) { var was = ctx; ctx = c; c.lineWidth = 2.6; c.lineCap = c.lineJoin = "round"; glyph(code); ctx = was; } });
      if (view) { view.hush = true; view.quality(3 - fxLevel); view.resize(canvas.width, canvas.height); }
    }
    var at = now + lead, aw = wt + leadW, dt = clamp(at - lastDraw, 0, 0.05), wdt = clamp(aw - lastWorld, 0, 0.05); lastDraw = at; lastWorld = aw;      // the camera moves by the time of the picture, as the ball does, not from step to step
    if (!view || !view.ok) { if (view && view.lost) { view.lost = false; pause(); } plainField(); return; }
    if (view.up && !view.up() && view.ok) { if (!tooLate()) { still(1); upK = 1; return; } if (!view.ok) { plainField(); return; } }
    if (toldWait) { toldWait = false; if (S.phase === "intro") say(HOW); }
    var mode = S.phase === "play" ? "fly" : S.phase === "dead" || (S.phase === "over" && S.rw < 1) ? "down" : "tee";
    view.draw({
      f: fly, mode: mode, slots: mode === "tee" && slotVisible(), t: wt, age: S.phase === "over" ? 1.5 + S.wait : S.wait || 0, sun: wx.sun, dusk: wx.dusk, rain: wx.rain, snow: wx.snow, black: wx.black, fire: S.fire, best: S.bestPtsWas, friend: rival && !rivalBeat ? rival : 0, angle: angleNow(), swing: S.swing > 0 ? S.swing / SWING : 0, again: S.again > 0 ? S.again / S.againFull : 0, aim: S.phase === "play" ? S.aim : null, light: S.phase === "play" ? S.light : null, soon: RSEC, R0: R0, ring1: ring(RSEC), lineAt: now - S.lineAt, topAt: S.topAt === undefined ? 9 : now - S.topAt, gold: S.gold || 0, stop: S.phase === "play" && !paused && S.freeze > 0, lastAt: S.lastWas || 0, sqn: S.sqn, sink: S.freeze > 0 && S.stop > 0 && S.sink ? S.sink * Math.sin(Math.PI * clamp(1 - S.freeze / S.stop, 0, 1)) : 0, burn: S.burn > 0, vortex: S.vortex, shield: S.shield,
      ball: ballId, squash: S.sq, spin: S.fall ? S.fall.spin : 0.6, cheer: cheerK * clamp(1 - (now - cheerAt) / 2.4, 0, 1), shake: CALM ? 0 : shake, flash: CALM ? 0 : flash, red: S.back ? 0 : S.red || 0, slow: S.back ? 1 : 0, flag: mode === "down" ? Math.floor(S.pts) : undefined, calm: CALM
    }, dt, wdt);
    ctx.drawImage(view.canvas, 0, 0, VW, VH);
    if (upFrom === null) upFrom = Date.now();      // the still picture stays until what can be seen of the town from here is standing behind it: two and a half seconds at most, and a kick ends it
    if (view.hush) { if (mode === "tee" && !(S.swing > 0) && Date.now() - upFrom < (shown() ? 2500 : 300) && view.lacks && view.lacks()) upK = 1; else view.hush = false; }
    if (upK > 0 && !view.hush) upK = mode === "tee" ? Math.max(0, upK - dt / 0.6) : 0;      // after a kick it is gone at once: the man in it stands still
    if (upK > 0) still(upK);
  }
  // Some browsers never say that the 3D picture is ready. After 20 seconds of waiting (with the page in sight) it is started without their word; if that fails too, the punt is drawn simply.
  var waited = 0, waitSeen = 0, toldWait = false, toldPlain = false;
  function tooLate() {
    var d = Date.now(); if (waitSeen) waited += Math.min(500, d - waitSeen); waitSeen = d; if (waited < 20000) return false;
    if (!view.up(true)) view.ok = false; return true;
  }
  // A picture of the stadium, for the moment the 3D needs to get ready; then it fades into the real one. There are three of the very view the game opens
  // with, because its camera has three places to look from (flight-view.js, teeCam), one for each kind of window. Each is of the most extreme shape of its kind, and any other window of that kind shows the middle of it,
  // at the size at which the real one is drawn: so nothing moves, the picture only comes to life. Before this script is there, style.css (.cc-field) shows the same.
  var upK = 0, upFrom = null, pic = null;      // upK: how much of the picture still lies over the real thing
  var SHOTS = [["hang-time-still-tall.jpg", 0.8705, 0.384, 0.729], ["hang-time-still-square.jpg", 0.9104, 0.403, 0.615], ["hang-time-still.jpg", 3.359, 0.407, 0.583]];      // upright, nearly square, wide; how wide each is for its height, and how far across and down the ball is in it
  function shot() { var a = VW / VH; return SHOTS[a < 0.91 ? 0 : a < 4 / 3 ? 1 : 2]; }
  function picture() { var s = shot(); if (!(pic && pic.shot === s) && typeof Image === "function") { pic = new Image(); pic.shot = s; pic.src = s[0]; } }
  function shown() { return !!(pic && pic.complete && pic.naturalWidth); }
  function still(a) {
    picture(); if (!shown()) { if (a >= 1) ctx.clearRect(0, 0, VW, VH); return; }      // not here yet: the canvas is left clear, and the page behind it shows the same picture as soon as it has it
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
    var w = pic.naturalWidth, h = pic.naturalHeight, k = Math.max(VW / w, VH / h); ctx.drawImage(pic, (VW - w * k) / 2, (VH - h * k) / 2, w * k, h * k);
    ctx.restore();
  }
  // With no 3D graphics on the device, the same punt drawn simply, from the side.
  function plainField() {
    if (!toldPlain && S.phase === "intro") { toldPlain = true; say("This browser cannot show the 3D stadium, so the game is drawn simply. " + HOW); }
    var k = 11 / (1 + fly.y * 0.03), gy = VH - 70, x0 = VW * 0.28, i, o, x, y, good = window.RCFlight.THINGS;
    function X(z) { return x0 + (z - fly.z) * k; }
    ctx.fillStyle = "#0B1220"; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = "#1E2430"; ctx.fillRect(0, gy - 120, VW, 120); ctx.fillStyle = wx.snow > 0.5 ? "#C9D2DC" : "#1F5A30"; ctx.fillRect(0, gy, VW, VH - gy);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 13px " + DISPLAY;
    for (i = Math.max(0, Math.floor((fly.z - x0 / k) / 10)); X(i * 10) < VW + 20; i++) { ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillRect(X(i * 10), gy, 2, VH - gy); if (i && i % 5 === 0) { ctx.fillStyle = "#fff"; ctx.fillText(String(i * 10), X(i * 10) + 1, gy - 12); } }
    if (bestPts > 0) { ctx.fillStyle = GOLD; ctx.fillRect(X(bestPts) - 2, gy - 60, 4, 60 + VH - gy); }
    for (i = 0; i < fly.obs.length; i++) {
      o = fly.obs[i]; if (o.done) continue; x = X(o.z); y = gy - o.y * k;
      ctx.fillStyle = good[o.kind].boost ? GOLD : "#C6262E";
      if (good[o.kind].air) { ctx.beginPath(); ctx.ellipse(x, y, good[o.kind].half * k, good[o.kind].high * k * 0.8, 0, 0, 7); ctx.fill(); } else if (good[o.kind].flat) { ctx.fillStyle = "#3A2614"; ctx.fillRect(x - good[o.kind].half * k, gy, good[o.kind].half * 2 * k, 9); } else { var w = good[o.kind].half * k, h = good[o.kind].high * k * 0.8; ctx.fillRect(x - w * 0.7, gy - h, w * 1.4, h); }
    }
    fly.corn.forEach(function (q) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(X(q.z), gy - q.y * k, 3.5, 0, 7); ctx.fill(); });
    ctx.save(); ctx.translate(x0, gy - fly.y * k); drawBall(0, 0, -Math.atan2(fly.vy, Math.max(8, fly.vz)) + (fly.over || 0), fly.roll); ctx.restore();
  }
  // Where the ball is in the picture while it waits to be kicked: in the still one, as long as there is no other, so that the arrow does not jump when the real one takes over.
  function ballAt() {
    var p = view && view.ok && view.where(0, 1.5, 0.78), s, w; if (p) return { x: p[0] * VW, y: p[1] * VH }; if (!view || !view.ok) return { x: VW * 0.28, y: VH - 82 };
    s = shot(); w = Math.max(VW, VH * s[1]); return { x: VW / 2 + (s[2] - 0.5) * w, y: VH / 2 + (s[3] - 0.5) * w / s[1] };
  }
  // One arrow for the whole kick: it points where the ball will go, and the power runs along it. Stop it on the gold.
  function gaugeDraw() {
    scout();
    var b = ballAt(), a = angleNow() * Math.PI / 180, L = VW > 700 ? 128 : 96, gv = gaugeNow(), half = sweetHalf(), lo = SWEET - half, hi = Math.min(1, SWEET + half), on = gv >= lo && gv <= hi, r0 = 24;
    var i, n = 26, k, up, hot, lit, rr0 = r0 + L + 12, D = Math.PI / 180;
    ctx.save(); ctx.translate(b.x, b.y); ctx.lineCap = "butt";
    // the arc it swings on, with a tick every five degrees, brighter up to where it points
    ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, rr0, -ANGLE.most * D, -ANGLE.least * D); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, rr0, -a, -ANGLE.least * D); ctx.stroke();
    for (i = 15; i <= 75; i += 5) { k = i % 15 ? 5 : 9; ctx.strokeStyle = "rgba(255,255,255," + (i <= angleNow() ? ".8" : ".28") + ")"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(Math.cos(i * D) * rr0, -Math.sin(i * D) * rr0); ctx.lineTo(Math.cos(i * D) * (rr0 + k), -Math.sin(i * D) * (rr0 + k)); ctx.stroke(); }
    // the power: a run of thin bars that light up along the line of the kick; the gold ones are the perfect punt
    ctx.save(); ctx.rotate(-a); ctx.fillStyle = "rgba(4,6,10,.66)"; ctx.beginPath(); ctx.moveTo(r0 - 6, -8); ctx.lineTo(r0 + L + 7, -18); ctx.lineTo(r0 + L + 3, 18); ctx.lineTo(r0 - 9, 8); ctx.closePath(); ctx.fill(); ctx.shadowColor = "rgba(0,0,0,.75)"; ctx.shadowBlur = 4;
    for (i = 0; i < n; i++) {
      k = (i + 0.5) / n; up = 3.5 + 8.5 * k * k + 1.5 * k; hot = k >= lo && k <= hi; lit = k <= gv; ctx.fillStyle = hot ? (lit ? (on ? "#FFE37A" : GOLD) : "rgba(255,205,0,.50)") : lit ? "rgba(255,255,255,.95)" : "rgba(255,255,255,.20)";
      ctx.beginPath(); ctx.moveTo(r0 + L * i / n + 1.6, -up); ctx.lineTo(r0 + L * (i + 0.66) / n + 1.6, -up); ctx.lineTo(r0 + L * (i + 0.66) / n - 1.6, up); ctx.lineTo(r0 + L * i / n - 1.6, up); ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 0; if (on) { var gl0 = ctx.createRadialGradient(r0 + L * gv, 0, 0, r0 + L * gv, 0, 34); gl0.addColorStop(0, "rgba(255,205,0,.55)"); gl0.addColorStop(1, "rgba(255,205,0,0)"); ctx.fillStyle = gl0; ctx.fillRect(r0 + L * gv - 34, -34, 68, 68); }
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(rr0 + 11, 0); ctx.lineTo(rr0 - 1, -6); ctx.lineTo(rr0 + 2.5, 0); ctx.lineTo(rr0 - 1, 6); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.font = "700 17px " + DISPLAY; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,.9)"; ctx.shadowBlur = 5; ctx.fillText(Math.round(angleNow()) + "\u00B0", VW <= 700 ? rr0 + 6 : Math.cos(a) * (r0 + L + 41), VW <= 700 ? 0 : -Math.sin(a) * (r0 + L + 41)); ctx.shadowBlur = 0;
    ctx.restore();
  }
  // What is waiting down this field, along the foot of the picture: gold sends the ball on, red does not, and a hollow ring is up in the air. The ball is where a
  // perfect kick first comes down at the angle now set, so a kick can be aimed at something.
  var SCOUT = 170;
  function scout() {
    var x = 26, w = Math.min(620, kitUp() ? VW - 52 : VW - 128 - 34 * rack.length), y = VH - 22, i, fs = Math.max(11, 9.5 / U); fly.up.leg = perk(0);
    function X(z) { return x + w * z / SCOUT; }
    ctx.save(); ctx.fillStyle = "rgba(4,6,10,.62)"; rr(x - 12, y - 17, w + 24, 34, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.26)"; ctx.fillRect(x, y + 4, w, 2); ctx.font = "600 11px " + LABEL; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    for (i = 0; i <= SCOUT; i += 10) { ctx.fillStyle = "rgba(255,255,255," + (i % 50 ? ".26" : ".7") + ")"; ctx.fillRect(X(i) - 0.5, y + (i % 50 ? 2 : -1), 1, i % 50 ? 6 : 12); }
    fly.obs.forEach(function (o) {
      var T = window.RCFlight.THINGS[o.kind]; if (o.z > SCOUT) return; if (T.air) { ctx.strokeStyle = T.boost ? GOLD : "#FF4A36"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X(o.z), y - 8, 3.6, 0, Math.PI * 2); ctx.stroke(); return; } var bad = !T.boost, r = Math.max(4.5, w / SCOUT * fly.near(o)); ctx.fillStyle = bad ? "#FF4A36" : GOLD; ctx.strokeStyle = "rgba(0,0,0,.65)"; ctx.lineWidth = 1.5;
      if (T.flat) rr(X(o.z) - r, y + 1, 2 * r, 7, 3); else if (bad) { ctx.beginPath(); ctx.moveTo(X(o.z) - 5.5, y - 1); ctx.lineTo(X(o.z), y + 11); ctx.lineTo(X(o.z) + 5.5, y - 1); ctx.closePath(); } else rr(X(o.z) - r, y - 1, 2 * r, 11, 3); ctx.fill(); ctx.stroke();
    });
    var at = Math.min(SCOUT, fly.firstDown(angleNow(), 1.08, doubleNext ? 1.22 : 1)), up = now - boughtAt;
    ctx.font = "600 " + fs + "px " + LABEL; ctx.fillStyle = "rgba(255,255,255,.72)"; for (i = 50; i < SCOUT; i += 50) if (Math.abs(X(i) - X(at)) > 20) ctx.fillText(i, X(i), y - 4);
    function mark(z, old) { ctx.save(); ctx.fillStyle = "#fff"; if (!old) ctx.fillRect(X(z) - 0.75, y - 5, 1.5, 16); ctx.translate(X(z), y - 9); ctx.rotate(-0.35); ctx.beginPath(); ctx.moveTo(-9, 0); ctx.quadraticCurveTo(0, -9.5, 9, 0); ctx.quadraticCurveTo(0, 9.5, -9, 0); ctx.fillStyle = "#A35A2A"; if (!old) ctx.fill(); ctx.strokeStyle = old ? "rgba(255,255,255,.7)" : "#fff"; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore(); }
    if (markWas && up < 2) { mark(Math.min(SCOUT, markWas), true); up = 1 - Math.pow(1 - clamp(up / 0.5, 0, 1), 3); at = lerp(Math.min(SCOUT, markWas), at, up); }      // a stronger leg: the ball slides on, and for a moment shows where it stood
    mark(at);
    ctx.restore();
  }
  // From the end of one punt to the start of the next: a black and gold sweep across the picture, with the cut under it.
  function wipe() {
    var p = S.phase === "over" && S.rw < 1 ? (S.rw - 0.8) / 0.2 * 0.5 : 0.5 + (now - cutAt) / 0.26 * 0.5; if (p <= 0 || p >= 1) return;
    if (CALM) { ctx.globalAlpha = 1 - Math.abs(p - 0.5) * 2; ctx.fillStyle = "#07080B"; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; return; }
    var B = VW * 1.5, x = lerp(-B - 170, VW + 170, p), k = 110;
    function slab(a, b, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a + k, 0); ctx.lineTo(b + k, 0); ctx.lineTo(b - k, VH); ctx.lineTo(a - k, VH); ctx.closePath(); ctx.fill(); }
    slab(x - 60, x + B + 60, GOLD); slab(x - 34, x + B + 34, "#fff"); slab(x - 26, x + B + 26, "#07080B"); mark(x + B / 2, VH / 2, 150);
  }
  // The power-ups at work: each one's sign, with a ring that runs down.
  function running() {
    var on = [["T", S.wind, S.windFull], ["S", S.burn, S.burnFull], ["P", S.vortex, S.vortexFull]], n = 0, i;
    for (i = 0; i < on.length; i++) {
      if (!(on[i][1] > 0)) continue;
      ctx.save(); ctx.translate(30 + n * 46, VH - 32); badge(on[i][0], 15, true);
      ctx.strokeStyle = TINT[on[i][0]]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 18.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(on[i][1] / on[i][2], 0, 1)); ctx.stroke(); ctx.restore(); n += 1;
    }
  }
  function draw() {
    ctx.save();
    scene();
    for (var i = 0; i < particles.length; i++) {           // confetti and fireworks, between punts
      var pt = particles[i], fade = 1 - pt.life / pt.max;
      if (pt.life < 0) continue;
      ctx.save(); ctx.globalAlpha = clamp(fade * 3, 0, 1); ctx.translate(pt.x, pt.y);
      if (pt.kind === "fw") { ctx.fillStyle = pt.col; ctx.beginPath(); ctx.arc(0, 0, Math.max(0.1, pt.size * (0.6 + fade * 0.6)), 0, Math.PI * 2); ctx.fill(); }
      else { ctx.rotate(pt.rot + pt.life * 5); ctx.fillStyle = pt.pop < 0.35 ? GOLD : pt.pop < 0.46 ? "#fff" : "#1B1B1F"; ctx.fillRect(-pt.size * 0.8, -pt.size * 0.4, pt.size * 1.6, Math.max(0.8, pt.size * 0.8 * Math.abs(Math.cos(pt.life * 14 + pt.rot)))); }
      ctx.restore();
    }
    ctx.restore();
    offerAt = null; if (S.phase === "intro" || S.phase === "over") shade(); veil();

    if (S.phase === "play") running();

    if (S.phase === "intro") {
      if (away) { chips(true); handOff("Hang Time"); gaugeDraw(); spinChipDraw(); loaded(); return; }
      if (slotVisible()) { sign(["Hang Time", rival && !rivalBeat ? "A friend punted it " + rival.toLocaleString("en-US") + " yards. Beat it." : goalLine()], 170 - 231 * (slotK() - 1), "gold"); chips(true); slotPanel(); }
      else { chips(true); handOff("Hang Time"); }
      if (!slotVisible()) { gaugeDraw(); spinChipDraw(); }
      loaded();
      return;
    }
    hud();
    if (S.phase !== "over") { pocketDraw(); }
    if (S.phase === "over") {
      // the machine, if it is out; otherwise the board: how far, the best yet, what it earned and the one thing worth knowing
      var yd = S.pts.toLocaleString("en-US") + " yards", won = S.paid || 0, hint = S.rw >= 1 && played > 2 ? tip() : "";
      if (slotVisible()) { sign([S.newBest ? "New best: " + yd : yd, (S.newBest ? "" : "Best " + bestPts.toLocaleString("en-US") + "  \u00B7  ") + "Level " + levelOf(xp) + (S.newBest && S.news ? "  \u00B7  " + S.news : "")].concat(S.newBest && S.news ? [] : [S.near || S.beatFriend ? S.why : S.news || S.why]), (VW < 560 ? 176 : 158) - 231 * (slotK() - 1), S.newBest ? "gold" : "dark", S.wait); slotPanel(); }
      else { slideAway(); slate({ title: "+" + S.got + " corn" + (won ? ", +" + won + (won === 1 ? " spin" : " spins") : ""), dist: S.pts, best: S.newBest, line: S.why, news: S.news, hint: hint, spot: S.spot, how: S.rw >= 1 && played < 3 }, S.wait); }
      if (S.rw >= 1 && !slotVisible()) { gaugeDraw(); spinChipDraw(); }
      loaded(); wipe();
    }
  }

  var last = 0, STEP = 1 / 120, owing = 0, was3 = null, lead = 0, leadW = 0;
  // While the field is scrolled out of view the game goes on but nothing is drawn. (No IntersectionObserver: always drawn.)
  var inView = true;
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver(function (seen) { inView = seen[seen.length - 1].isIntersecting; }).observe(canvas);
  }
  function frame(ts) {
    var dt = Math.min(0.067, (ts - last) / 1000 || 0);
    var was = last; last = ts;
    requestAnimationFrame(frame);                         // asked for first, so one bad frame can never stop the game
    // The physics runs in steps of its own, 120 a second on any screen, so the ball flies the same on all of them.
    // The picture is drawn at the ball's place between the last two steps.
    if (!paused) for (owing = Math.min(owing + dt, 0.075); owing >= STEP; owing -= STEP) { was3 = [S, fly.x, fly.y, fly.z, wt]; update(STEP); }
    if (!inView) return;
    pace(ts - was, view && view.took > 3.6);
    var at = [fly.x, fly.y, fly.z], part = owing / STEP, between = was3 && was3[0] === S && !paused && Math.abs(at[2] - was3[3]) < 3;
    if (between) { lead = (part - 1) * STEP; leadW = (part - 1) * (wt - was3[4]); fly.x = lerp(was3[1], at[0], part); fly.y = lerp(was3[2], at[1], part); fly.z = lerp(was3[3], at[2], part); }
    try { draw(); } finally { if (between) { fly.x = at[0]; fly.y = at[1]; fly.z = at[2]; } lead = leadW = 0; }
    if (paused) {
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, 0, VW, VH);
      sign(["Paused", "Tap to keep going"], 220, "gold");
    }
  }

  // For testing only: open the page with #cctest to let a script read the game and tap.
  if (/cctest/.test(location.hash) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__cc = { bed: function () { return bed; }, scene: function (n, amount) { sceneBase = n; for (var k in wx) wx[k] = 0; if (n === 2) wx.rain = 1; if (n === 3) wx.snow = 1; if (n === 4) wx.black = 1; wx.sun = n ? 0 : 1; wx.dusk = amount === undefined ? 1 : amount; }, level: function (n) { if (n !== undefined) fxLevel = n; return fxLevel; }, state: function () { return S; }, down: function () { pushed("test"); }, up: function () { letGo("test"); }, tap: function () { this.down(); this.up(); }, fly: function () { return fly; }, view: function () { return view; }, event: happened,
                    step: function (dt, quiet) { update(dt || 1 / 60); if (!quiet) draw(); },
                    ball: function (id) { ballId = id; }, drills: function () { return drill; },
                    aim: function (d) { if (d !== undefined) aimAt(d); return angleNow(); }, buy: buy, perks: function () { return [0, 1, 2, 3, 4].map(perk); }, teeing: teeing,
                    rtp: measureRtp, start: measureStart, rtpAt: rtpAt, gauge: gaugeNow, superPunt: function () { pocket = "S"; }, care: function (d, hot) { if (d !== undefined && d !== null) dry = d; if (hot !== undefined) hotLeft = hot; return { dry: dry, hotLeft: hotLeft, mercyNext: mercyNext, idleGift: idleGift, math: careMath() }; }, popcorn: popcorn, use: usePower, pocket: function (c) { if (c !== undefined) pocket = c; return pocket; }, played: function (n) { if (n !== undefined) played = n; return played; }, blockers: function () { pocket = "B"; },
                    force: function (syms) { forced = syms; }, golds: function (n) { if (n !== undefined) golds = n; return golds; },
                    kit: function (k) { if (k !== undefined) { pocket = k.charAt(0); rack = k.slice(1).split(""); kitSave(); } return pocket + rack.join(""); },
                    extra: function () { return spare; }, fx: function () { return { flights: flights.length, shownBank: shownBank, shownPot: shownPot, bank: bank }; }, pot: function (n) { if (n !== undefined) pot = n; return pot; }, pull: pull, putBack: putBack, keepIt: keep, pick: function (i) { pickNow(i); }, touchdown: function () { ui.td = 1; }, card: function (c) { if (c !== undefined) card = c; return card; }, stamp: stamp, tapSlot: slotTap, finishNow: function () { die("Rolled dead"); },
                    spins: function (n) { spins += n || 0; board(); return spins; }, slot: function () { return ui; },
                    spin: function () { return spinOnce(MATH, 9999); },                     // one raw result at the normal odds (it feeds the pot)
                    quiet: function (on) { QUIET = on !== false; },
                    settleNow: function () { if (ui.state === "spinning") { reelsLand(); ui.stopped = 3; settle(); } },   // the reels land at once and the pull is settled
                    slots: function () { return { SLOTS: SLOTS, BOOSTS: BOOSTS, KICK: KICK, MATH: MATH, lent: lent }; },
                    reels: function () { return reel.map(function (r, i) { var j = Math.round(r.q); return { q: r.q, v: r.v, moving: r.moving, armed: !!r.armed, J: r.J, seam: r.seam, kind: r.kind, line: symAt(i, j), above: symAt(i, j - 1), below: symAt(i, j + 1) }; }); },
                    symAt: symAt, missSyms: missSyms, flashes: flashes,
                    cob: function (n) { if (n !== undefined) cob = n; return cob; },
                    lever: { grab: leverGrab, to: leverTo, release: leverRelease } };
  }

  window.addEventListener("resize", resize);
  reset();
  resize(); picture();
  soundLabel(); say(HOW + " In the air, hold to dive, and let go as it hits.");
  board();
  goalShow();
  buildShow();
  setInterval(function () {
    if (document.hidden) return; var was = spins;
    refill();
    if (dayKey(0) !== spinDay && S.phase !== "play") { dailySpins(); goalToday(); goalShow(); drawMandala(); }   // midnight came with the page open
    if (spins !== was) board();
  }, 5000);
  buildBalls();
  drawMandala();
  requestAnimationFrame(frame);
})();
