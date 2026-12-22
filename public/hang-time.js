// Hang Time: keep the punt in the air.
// Tap to punt, then keep tapping to stay up. Clear the camera towers and the returners who jump for the ball,
// pick up corn, build momentum for double points, and dive into the gold before a goal line to pin them deep.
// Hang time is the heart of the score. One touch and the punt is down; one tap and the next one is in the air.
(function () {
  var canvas = document.getElementById("cc-field");
  if (!canvas || !canvas.getContext) return;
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
  // The score. Hang time is the heart of it; everything else is a way to add to it.
  var POINTS = { second: 10, kernel: 5, bigKernel: 25, uprights: 30, close: 10, perfect: 50, good: 15, pin: 100, pinYard: 6 };
  // What the game says when a punt comes down. It is always on the player's side.
  var KIND = ["Good try. You have another one in you.", "Nice effort. Shake it off.", "That is how you learn the wind.",
              "Every punt teaches you something.", "You are getting the feel of it.", "Good swing. Go again."];
  var BALLS = [
    { id: "football", name: "Game ball", perk: "flies true", need: 0 },        // the ids are what saves hold, so they stay as they were
    { id: "popcorn", name: "Whiteout", perk: "floats longer", need: 30 },
    { id: "cob", name: "Black and gold", perk: "easier drop kicks", need: 100 },
    { id: "gold", name: "Gold ball", perk: "pulls corn in", need: 250 },
    { id: "pig", name: "Blackout", perk: "hits harder", need: 500 },
    { id: "dog", name: "Night light", perk: "momentum lasts longer", need: 1000 }
  ];

  // Everything is drawn on a field 480 units tall; the width follows the screen.
  var VH = 480, GY = 408, TURF_H = 62, R = 10, YARD = 12;
  // GY is only the top edge of the grass in the picture. Everyone stands half way down it, at FEET, and
  // that is the ground for the ball as well: FLOOR is the ball's centre when it lies there. Whatever
  // stands on the field measures its height up from BASE, so a thing is as tall as it is drawn.
  var FEET = GY + TURF_H * 0.5, FLOOR = FEET - R, BASE = FLOOR + 6;
  // The picture of the field is in true perspective. Everything in play stands on the line FEET, where one unit is one
  // unit; the grass runs back from there to TOP and forward past the bottom edge, and HORIZON is where its lines would meet.
  var TOP = 372, HORIZON = 300, LENS = 330;            // LENS: how far the camera stands back, in the same units
  function depth(y) { return (y - HORIZON) / (FEET - HORIZON); }                          // how large things are at height y on the grass
  function lay(x, y) { return VW / 2 + (x - VW / 2) * depth(y); }                         // where screen point x on the line FEET falls at y
  var MAN = 60;                                        // how tall a standing player is drawn, feet to helmet
  var GRAV = 1350, TAP = -430, PUNT = -640;
  var SPIN = 1.5;                                      // seconds each spin of the slots takes
  var W = 960, H = 480, U = 1, DPR = 1, VW = 960, BX = 270;

  function load(key) { try { var v = Number(localStorage.getItem(key)); return isFinite(v) && v > 0 ? v : 0; } catch (e) { return 0; } }
  function loadText(key) { try { return localStorage.getItem(key) || ""; } catch (e) { return ""; } }
  function save(key, v) { try { localStorage.setItem(key, String(v)); } catch (e) {} }
  var best = load("rollcorn-hang-best");               // longest hang time, in seconds
  var bestDist = load("rollcorn-hang-bestdist") || distAt(best);   // how far down the field it came down (a save from before this was kept: as at normal speed)
  var bestPts = load("rollcorn-hang-bestscore");       // best score, in points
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
    if (!owed && cob < COB) return;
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
        var name = localStorage.key(i), m = /^rollcorn-hang-(?:day|goal|mandala)-(\d+)-(\d+)-(\d+)$/.exec(name || "");
        if (m && new Date(+m[1], +m[2] - 1, +m[3]).getTime() < cutoff) old.push(name);
      }
      old.forEach(function (name) { localStorage.removeItem(name); });
    } catch (e) {}
  })();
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
  var typeWait = 0;                                    // punts in a row that have read as a different type
  var ptype = loadText("rollcorn-hang-type");          // the punter's type, once ten punts are in
  var nem = loadText("rollcorn-hang-nem");             // their nemesis: what downs them most
  var nemFree = load("rollcorn-hang-nemfree");         // punts in a row not lost to it
  var CAUSES = {
    "Hit the camera tower": { code: "C", name: "the camera tower", color: "#8E959C" },
    "Picked off by the returner": { code: "R", name: "the returner", color: "#8A1F1F" },
    "Flag on the play": { code: "W", name: "the flags", color: "#FFD400" },
    "Hit by their punt": { code: "K", name: "their punts", color: "#8B4A1E" },
    "Hit the sky cam": { code: "M", name: "the sky cam", color: "#2B2F36" },
    "Landed on the bench": { code: "H", name: "the bench", color: "#3D6FB5" },
    "Doinked off the upright": { code: "P", name: "the uprights", color: "#D9A300" },
    "Downed": { code: "G", name: "the ground", color: "#1F6B34" },
    "Touchback": { code: "G", name: "the ground", color: "#1F6B34" }
  };
  if (nem && !{ C: 1, R: 1, W: 1, K: 1, M: 1, H: 1, P: 1, G: 1 }[nem]) { nem = ""; nemFree = 0; }   // an obstacle that no longer exists
  function causeOf(code) { for (var k in CAUSES) if (CAUSES[k].code === code) return CAUSES[k]; return null; }
  hist.forEach(function (h) { if (h.c !== "-" && !causeOf(h.c)) h.c = "-"; });   // a cause that no longer exists (the old storm, "S") can never be the nemesis
  var TYPES = {
    gambler: ["The Gambler", "You go for the big ears."],
    steady: ["The Steady Hand", "Your taps keep an even beat."],
    storm: ["The High Flyer", "You like it up where the air is thin."],
    low: ["The Low Flyer", "You skim the helmets."],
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
      storm: (215 - y / last.length) / 30,
      low: (y / last.length - 240) / 30,
      collector: (kern / Math.max(secs, 1) - 1.1) / 0.3
    };
    var pick = "natural", top = 0.5;
    for (var k in scores) if (scores[k] > top) { top = scores[k]; pick = k; }
    return pick;
  }
  var punts = 0;                                       // punts this visit
  var lastPts = 0;                                     // what the punt before this one scored, this visit
  var held = false;                                    // finger, mouse button or key is down
  var superNext = false;                               // won on the slots: the next punt is a super punt
  var SUPER = { speed: 380, smash: 20 };
  var doubleNext = load("rollcorn-hang-next2x") === 1; // won on the slots: the next punt scores double

  var COARSE = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);              // a finger, not a mouse
  var CALM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);  // the player asked for less motion
  var S = null;                                        // the current punt
  var now = 0, shake = 0, tod = 0, flash = 0, zoom = 0, cheerAt = -9, sparkAt = -9;
  var particles = [], stars = [];
  (function () {
    for (var st = 0; st < 90; st++) stars.push({ x: Math.random(), y: Math.random() * 0.4, r: 0.6 + Math.random() * 1.2, p: Math.random() * 6 });
  })();

  function reset() {
    S = { phase: "intro", t: 0, y: FLOOR - 24, vy: 0, dist: 0, speed: 0, spin: 0,
          obs: [], kernels: [], helmets: [], crows: [], refs: [], trail: [], nextX: 0, lastC: 300, count: 0, highT: 0, puntAt: 16,
          got: 0, gates: 0, wait: 0, freeze: 0, crowAt: 20, shield: false, safe: 0,
          pts: 0, mult: 1, superT: 0, smashed: 0, bestPtsWas: bestPts, kick: "", closes: 0, bigs: 0,
          bestWas: best, passedBest: false, passedLong: false, newBest: false, unlocked: "", cause: "", kind: "",
          taps: [], ySum: 0, bigSeen: 0, bigTaken: 0, typeLine: "", beat: false, dreamNem: "",
          rw: 1, rewindFrom: 0, dreamAt: 0, dreaming: 0, kwave: 0,
          floatLeft: 0, floating: false, closeRun: 0,
          combo: 0, slowT: 0, sq: 0, mo: 0, hotT: 0, pin: -1, laid: -1, pins: 0, run: [], lastK: null, todayBest: dayStats(0).best,
          newSpins: 0, br: {}, q: 0, beatT: 0, beatN: 0,
          hot: 0, heat: 0, hotMax: 1, fire: false, fired: false, fires: 0, rush: 0, flow: 0, ang: -0.6, av: 0,
          tape: [], back: null, home: null, wave: null, slowmo: 0, lock: 0, vortex: 0, burn: 0, pace: 1, used: 0,
          skid: 0, skidAt: 0, skidV: 0, drops: 0, dropRun: 0, dominoes: 0, bodies: [], gusts: [], inGust: false, trailT: 0, trucks: 0, chain: 0, chainMax: 0, chainAt: -99, diveAt: -9, perfect: 0, ptsAt: -9, ptsWas: 0 };
  }

  // ---------- sound: a few synthesized blips, no files ----------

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
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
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
    src.buffer = thudBuf; src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
  }
  function roar(vol) {                                 // the crowd: the same noise, slowed right down
    var ac = audio(); if (!ready(ac)) return;
    if (!thudBuf) thud(0.05);
    var src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 850;
    if (src.playbackRate) src.playbackRate.value = 0.1;
    g.gain.value = vol || 0.5;
    src.buffer = thudBuf; src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
  }
  function snare(vol, at, bright) {                    // the same noise again, cut short and thin
    var ac = audio(); if (!ready(ac)) return;
    if (!thudBuf) thud(0.05);
    var t = ac.currentTime + (at || 0), src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = bright ? 5200 : 1500;
    if (src.playbackRate) src.playbackRate.value = bright ? 3.2 : 1.9;
    g.gain.value = vol;
    src.buffer = thudBuf; src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t);
  }
  // The drumline. It starts as a bass drum and a rim; the snares join in as the meter fills or the quarters pass, and with
  // momentum up the whole line plays, a low brass figure under it. `len` is one beat, cut into four.
  var CADENCE = ["x..xx.x.", "x.xxx..x", "x..xx.xx", "xxx.x.xx"], BRASS = [98, 98, 117, 131, 98, 98, 87, 73];
  function drumline(n, len, hot, level) {
    var six = len / 4, i, c = CADENCE[(n >> 2) % 4], off = n % 2 ? 4 : 0;
    if (n % 2 === 1) tone(68, 0.13, "sine", hot ? 0.16 : 0.09, 36); else { snare(0.035 + 0.012 * hot, 0, true); if (hot) tone(68, 0.1, "sine", 0.1, 40, six * 2); }
    if (level > 0 || hot) for (i = 0; i < 4; i++) { var hit = c.charAt(off + i) === "x"; if (hit || hot > 2) snare((hit ? 0.075 : 0.028) + 0.012 * hot, i * six); }
    if (hot) { tone(BRASS[n % 8], len * 0.5, "sawtooth", 0.028 + 0.006 * hot, 0, 0); if (hot > 2) tone(BRASS[n % 8] * 2, len * 0.25, "sawtooth", 0.02, 0, six * 3); }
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
    gate: function () { cheerAt = now; roar(0.5); [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.2, "triangle", 0.16, 0, i * 0.07); }); buzz(40); },
    truck: function (n) { thud(0.75); roar(0.25 + 0.05 * n); tone(110, 0.22, "square", 0.12, 42); tone(NOTES[Math.min(n, 9)], 0.2, "triangle", 0.13, NOTES[Math.min(n, 9)] * 1.5, 0.03); buzz(35); },
    drill: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.16, "triangle", 0.12, 0, i * 0.06); }); buzz([20, 40, 20]); },
    mark: function () { tone(523, 0.12, "triangle", 0.14); tone(784, 0.18, "triangle", 0.14, 0, 0.1); },
    hit: function () { tone(220, 0.3, "sine", 0.12, 110); thud(0.3); buzz(40); },
    over: function () { [392, 330, 262].forEach(function (f, i) { tone(f, 0.26, "triangle", 0.12, 0, i * 0.15); }); }
  };

  // the machine's own voice: a lever, ticking reels, a bell for each stop, coins for a win
  var slotSfx = {
    lever: function (dragged) { thud(0.22); tone(150, 0.2, "sawtooth", 0.045, 70); if (!dragged) for (var i = 0; i < 5; i++) tone(1500 - i * 90, 0.014, "square", 0.03, 0, 0.04 + i * 0.03); buzz(12); },
    tick: function (n, rising) { tone(rising ? 520 + rising * 620 : 700 + (n % 3) * 55, 0.022, "triangle", rising ? 0.05 : 0.028); },
    stop: function (i) { var f = [392, 494, 587][i] || 587; tone(f, 0.18, "triangle", 0.13); tone(f * 2, 0.1, "sine", 0.05); thud(0.18); buzz(10); },
    coins: function (n, from) { for (var i = 0; i < n; i++) tone((i % 2 ? 1568 : 1319) * (1 + (i % 5) * 0.03), 0.08, "triangle", 0.07, 0, (from || 0) + i * 0.065); },
    small: function (at) { tone(659, 0.1, "triangle", 0.08, 0, at); tone(784, 0.14, "triangle", 0.08, 0, at + 0.06); },
    win: function (big, at) { [523, 659, 784].forEach(function (f, i) { tone(f, 0.14, "triangle", 0.12, 0, at + i * 0.06); }); if (big) tone(1047, 0.3, "triangle", 0.12, 0, at + 0.2); },
    coin: function (k) { tone((k % 2 ? 1568 : 1319) * (1 + (k % 5) * 0.03), 0.08, "triangle", 0.07); },
    boost: function (at, quiet) { at = at || 0; tone(330, 0.32, "square", 0.05, 1320, at); [659, 831, 988, 1319].forEach(function (f, i) { tone(f, 0.16, "triangle", 0.11, 0, at + 0.26 + i * 0.07); }); tone(1319, 0.5, "sine", 0.06, 0, at + 0.56); if (!quiet) buzz(40); },
    jackpot: function (at) { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.2, "triangle", 0.15, 0, at + i * 0.09); }); },
    bell: function () { tone(1047, 0.9, "sine", 0.08); },
    token: function () { tone(1319, 0.07, "triangle", 0.1); tone(1976, 0.18, "triangle", 0.1, 0, 0.07); buzz(15); },
    land: function (n, climb) { tone(climb ? 1400 + 30 * n : 1400 + (n % 6) * 90, 0.035, "triangle", 0.045); },
    keep: function () { tone(1568, 0.06, "square", 0.045); tone(2093, 0.3, "triangle", 0.09, 0, 0.07); slotSfx.coins(3, 0.12); },
    doubled: function (n, at) { var k = Math.pow(2, n / 6); [523, 659, 784, 1047].forEach(function (f, i) { tone(f * k, 0.16, "triangle", 0.13, 0, at + i * 0.06); }); }
  };

  // ---------- layout ----------

  var sized = "";
  function resize() {
    var w = canvas.clientWidth || 960;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Half as tall as it is wide, and never under 400 tall unless the window is too short to show the
    // Punt button under it (312 is the room the stylesheet allows for everything else: style.css, .cc-field).
    var floor = Math.min(400, Math.max(320, window.innerHeight - 312));
    var h = Math.round(w < 620 ? Math.min(w * 1.15, 560) : Math.max(floor, w * 0.5));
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
    BX = Math.max(96, VW * 0.26);   // on a narrow screen the ball sits farther left, to see more of what is coming
    ctx.setTransform(dpr * U, 0, 0, dpr * U, 0, 0);
  }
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
  // where the field has scrolled to after t seconds in the air
  function distAt(t) {
    var cap = 150 / 3.2;
    return t <= cap ? 210 * t + 1.6 * t * t : 210 * cap + 1.6 * cap * cap + 360 * (t - cap);
  }

  // ---------- the punt ----------

  // The kicking gauge runs whenever the ball is on the punter's foot. It sweeps up and back about
  // once a second; the gold band near the top is the sweet spot.
  var SWEET = 0.86;
  // A soft start for new players, the same idea as the lucky start on the slots: the first punts are
  // kinder (a wider sweet spot, a slower ball, more room, a helmet), easing to the normal game by punt twelve.
  var ROOKIE = { until: 12, helmets: 3 };
  var played = Math.max(load("rollcorn-hang-played"), hist.length);
  function rookieAt(n) { return clamp(1 - n / ROOKIE.until, 0, 1); }
  function sweetHalf() { return 0.07 + 0.08 * rookieAt(played); }
  function gaugeNow() { return 0.5 - 0.5 * Math.cos(now * 5.4); }
  // every point is filed under where it came from, so the final score can be shown as a sum
  function times() { return (S.mult || 1) * (S.hotT > 0 ? S.hot || 2 : 1); }      // what a point is worth right now
  function addPts(n, why) {
    n *= times(); S.pts += n; S.br[why || "bonus"] = (S.br[why || "bonus"] || 0) + n;
    if (why === "air" || why === "kernels") return;
    S.gain = now - (S.gainAt || -9) < 0.9 ? S.gain + n : n; S.gainAt = now;                 // shown beside the score, never on the field
  }
  // Nothing is written on the field while the ball is up. The few things worth words take the clock's place on the
  // scoreboard for a moment; everything else is told by light and sound.
  function call(text) { S.call = text; S.callAt = now; }

  // Momentum: tackles, close calls, kicks through the uprights, corn and pins fill the meter. Full, it is double points for
  // as long as it lasts. Doing more of the same keeps it going, and filling it again while it lasts makes it 3X, 4X, 5X.
  var MO = { secs: 8, close: 0.2, kick: 0.34, corn: 0.035, big: 0.1, pin: 0.5, perfect: 0.25, truck: 0.24, top: 5 };
  function hotSecs() { return MO.secs * (ballId === "dog" ? 1.3 : 1); }
  var FIRE = 5;                                        // seconds on fire at 5X: straight through everything, once each time it is reached
  function heatNeed() { return 1 + 0.35 * (S.hot - 2); }     // each step up takes more than the last
  function momentum(n) {
    if (S.phase !== "play") return;
    if (S.hotT > 0) {
      S.hotT = Math.min(hotSecs(), S.hotT + n * MO.secs * 0.4);
      if (S.hot >= MO.top) return;
      S.heat += n;
      if (S.heat < heatNeed()) return;
      S.heat = 0; S.hot += 1; S.hotT = hotSecs();
    } else {
      S.mo += n;
      if (S.mo < 1) return;
      S.mo = 0; S.heat = 0; S.hot = 2; S.hotT = hotSecs();
    }
    S.hotAt = now; cheerAt = now; S.hotMax = Math.max(S.hotMax, S.hot);
    roar(0.8); tone(330, 0.3, "sawtooth", 0.05, 990); shake = Math.max(shake, 6); cam.kick = 0.06; buzz(40);
    if (S.hot === MO.top && !S.fired) {
      S.fired = S.fire = true; S.fires += 1; S.superT = Math.max(S.superT, FIRE); S.safe = Math.max(S.safe, FIRE + 1.2); S.skid = 0;
      [392, 523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.3, "sawtooth", 0.05, f * 1.5, i * 0.06); }); buzz([40, 40, 80]);
    }
  }

  // The bounce. Whatever the ball lands on gives back some of the speed it came down with: the harder the landing, the
  // higher it comes off, and the faster it goes forward for a while (S.rush). Speed is worth points, and it fades.
  var RUSH = { top: 150, take: 0.085, fade: 0.55 }, SPRING = 0.24, FASTEST = 980;
  function spring(least) {
    var hit = clamp(S.vy, 0, FASTEST);
    S.vy = -(least + SPRING * hit) * (1 - 0.08 * wx.rain);                                  // a wet ball comes off a little lower
    S.rush = Math.min(RUSH.top, S.rush + hit * RUSH.take);
    S.av -= 9 + hit * 0.014; S.floatLeft = floatFor(); S.sq = 1; S.skid = 0; diving = false; S.diveAt = -9;
    return hit;
  }
  function floatFor() { return ballId === "popcorn" ? 1.3 : 0.9; }


  // The drop kick: tap just as the ball meets the grass and it is booted back up. There is a moment before the landing and
  // a moment after it; each one in a row, with nothing cleared in between, leaves less time than the last.
  var DROP = { early: 0.05, late: 0.085, perfect: 0.03, pay: 15, best: 40 };
  var dropsEver = load("rollcorn-hang-drops");
  function dropEase() { return (ballId === "cob" ? 1.4 : 1) * (1 + 0.5 * (S.rookie || 0)) / (1 + 0.45 * S.dropRun); }
  function dropKick(v, off) {
    var clean = off <= DROP.perfect, pay = clean ? DROP.best : DROP.pay;
    S.vy = v; spring(clean ? 590 : 500);
    S.y = Math.min(S.y, FLOOR); S.safe = Math.max(S.safe, 0.25); S.drops += 1; S.dropRun += 1; S.perfectDrops = (S.perfectDrops || 0) + (clean ? 1 : 0);
    dropsEver += 1; save("rollcorn-hang-drops", dropsEver);
    if (now - S.chainAt < TRUCK.secs) S.chainAt = now;                                      // it keeps a run of tackles alive
    addPts(pay, "drops");
    sfx.kick(); if (clean) { tone(784, 0.1, "triangle", 0.12); tone(1175, 0.18, "triangle", 0.12, 0, 0.07); S.freeze = 0.045; cam.kick = 0.05; }
    divot(BX, FEET, clean ? 20 : 12); dust(BX, FEET, 9); shake = Math.max(shake, clean ? 8 : 4); S.ringAt = now; S.ringY = FEET;
    momentum(clean ? 0.2 : 0.08);
  }

  // Whoever is hit flies. A hit square on top sends him a long way, and he takes the next one down with him.
  var FLESH = { g: 1150, square: 10 };
  function fling(o, hit, far) {
    S.bodies.push({ x: o.x + o.w / 2, y: Math.min(FEET - 24, crestOf(o) + 24), vx: S.speed + (far ? 210 + hit * 0.12 : 30), vy: far ? -300 - hit * 0.08 : -190, rot: 0, av: far ? 8 : 5, look: o.kind, far: far, t: 0, hits: 0 });
    if (o.kind === "jump" || o.kind === "cam") o.gone = true;
  }
  function domino(o, b) {
    S.chain += 1; S.chainAt = now; S.chainMax = Math.max(S.chainMax, S.chain); S.dominoes += 1; S.trucks += 1; b.hits += 1; b.vx *= 0.72; b.vy = Math.min(b.vy, -170);
    var pay = TRUCK.pay * Math.min(TRUCK.top, S.chain), x = o.x + o.w / 2 - S.dist;
    o.down = true; o.downAt = now; o.passed = true;
    fling(o, 0, false); addPts(pay, "trucks");
    burst(x, b.y, 16); dust(x, FEET, 10); shake = Math.max(shake, 10); S.slowT = CALM ? 0 : 0.12; cheerAt = now; sfx.truck(Math.min(9, S.chain + 1));
    momentum(MO.truck);
  }
  function flesh(dt) {
    for (var i = S.bodies.length - 1; i >= 0; i--) {
      var b = S.bodies[i], j, k, o, bs;
      b.t += dt; b.vy += FLESH.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.av * dt;
      if (b.y > FEET - 9 && b.vy > 0) {
        b.y = FEET - 9; if (b.vy > 90) { dust(b.x - S.dist, FEET, 5); divot(b.x - S.dist, FEET, 5); thud(0.14); }
        b.vy *= -0.4; b.vx *= 0.68; b.av *= 0.6; if (Math.abs(b.vy) < 50) { b.vy = 0; b.vx *= Math.max(0, 1 - dt * 7); b.av *= Math.max(0, 1 - dt * 12); }
      }
      if (b.x - S.dist < -90 || b.t > 6) { S.bodies.splice(i, 1); continue; }
      if (!b.far || b.vx < 120) continue;
      for (j = 0; j < S.obs.length; j++) {
        o = S.obs[j]; if (o.down || o.passed || o.kind === "gate" || o.dream) continue;
        for (bs = boxes(o), k = 0; k < bs.length; k++) if (hitRect(b.x, b.y, 17, bs[k][0], bs[k][1], bs[k][2], bs[k][3])) { domino(o, b); break; }
      }
    }
  }

  // The tackle: dive onto a player, a cameraman or the sky cam from above and he goes down, and the ball bounces back up.
  // Each one inside CHAIN.secs of the last is worth more than the one before it. Miss, and there is only grass.
  var TRUCK = { pay: 15, top: 8, secs: 6, grace: 0.12 };
  function canTruck(o, by, crest, dt) { return o.kind !== "gate" && now - S.diveAt < TRUCK.grace && S.vy > 120 && by - S.vy * dt < crest + 10; }
  function truck(o) {
    S.chain = now - S.chainAt < TRUCK.secs ? S.chain + 1 : 1; S.chainAt = now; S.chainMax = Math.max(S.chainMax, S.chain); S.trucks += 1;
    var n = Math.min(TRUCK.top, S.chain), pay = TRUCK.pay * n, x = o.x + o.w / 2 - S.dist;
    var hit = spring(540), square = Math.abs(x - BX) < FLESH.square * (ballId === "pig" ? 1.7 : 1);
    o.down = true; o.downAt = now; o.passed = true; fling(o, hit, square);
    S.dropRun = 0; S.home = null; S.safe = Math.max(S.safe, 0.45); S.freeze = 0.035 + 0.035 * hit / FASTEST + (square ? 0.02 : 0);
    addPts(pay, "trucks");
    shake = Math.max(shake, 6 + n + 6 * hit / FASTEST); cam.kick = 0.04 + 0.01 * n + (square ? 0.03 : 0); cheerAt = now; S.bamAt = now; S.bamY = S.y; S.ringAt = now; S.ringY = S.y;
    sfx.truck(n); burst(x, S.y, 12 + n * 4); dust(x, S.y, 8);
    momentum(MO.truck);
  }

  // The coffin corner. Fields are 100 yards, with an end zone at each end of every one, so a goal line comes by every
  // 1,440 units. Land inside the 10, in the gold in front of the line, and the punt is pinned: points by how close,
  // and the ball kicks back up and flies on. In front of every other line, beginning with the first, the way is clear.
  var PIN = { field: 1200, cycle: 1440, strip: 120, clear: 270 };
  function goalX(n) { return BX - 40 + PIN.field + n * PIN.cycle; }                      // where goal line n stands on the field
  function goalAhead(x) { return Math.max(0, Math.ceil((x - goalX(0)) / PIN.cycle)); }   // the next one, from x
  function openGoal(x) { var n = goalAhead(x); return n + n % 2; }                       // the next one with a clear way in
  function pinned(bx) {                                // the ball has just touched the grass: was it in the gold?
    var n = goalAhead(bx), left = goalX(n) - bx;
    if (left <= 0 || left > PIN.strip || S.pin === n) return false;
    var yard = Math.max(1, Math.ceil(left / YARD)), pay = POINTS.pin - (yard - 1) * POINTS.pinYard;
    S.pin = n; S.pins += 1; S.pinAt = now; pinsEver += 1; save("rollcorn-hang-pins", pinsEver);
    addPts(pay, "pins");
    S.y = FLOOR; spring(540); S.dropRun = 0; S.safe = Math.max(S.safe, 1.1); S.ringAt = now; S.ringY = FEET;
    sfx.gate(); thud(0.5); divot(BX, FEET, 16); burst(BX, FEET - 10, 14); shake = Math.max(shake, 8);
    momentum(MO.pin);
    return true;
  }
  var pinsEver = load("rollcorn-hang-pins");

  // Lives: a game is three punts. The score carries from one to the next, and the game ends with the third.
  var BLOCK = { knock: 15, swat: 10 };
  // Quarters: a punt is played in fifteen-second quarters. Each one ends with a bonus and a moment of open field,
  // and the day moves on: dusk by halftime, night by the final whistle. After four it is overtime.
  var QUARTER = { secs: 15, bonus: [50, 75, 100, 200], overtime: 100 };
  function quarterName(q) { return q < 4 ? "Q" + (q + 1) : "OT"; }
  function endQuarter(q) {
    var pay = q <= 4 ? QUARTER.bonus[q - 1] : QUARTER.overtime;
    addPts(pay);
    S.nextX = Math.max(S.nextX, S.dist + VW + 720);        // a breather before the next one starts, with a river of corn through it
    for (var rk = 0; rk < 16; rk++) S.kernels.push({ x: S.dist + VW + 60 + rk * 36, y: 215 + 78 * Math.sin(rk * 0.42 + q), got: false, ph: rk * 0.3, free: true });
    var gold = q === 2 || q === 4;                         // halftime and the final whistle each pay a golden spin
    if (gold) goldSpin();
    call(q === 1 ? "2ND QUARTER" : q === 2 ? "HALFTIME" : q === 3 ? "4TH QUARTER" : q === 4 ? "FINAL WHISTLE" : "OVERTIME");
    sfx.gate(); burst(BX, S.y, 24); shake = Math.max(shake, 5);
  }
  // Spins are earned inside one punt, and each costs more than the last, so the third is a real punt's work.
  var SPIN_AT = [150, 400, 800];
  function spinsFor(pts) { var n = 0; while (n < SPIN_AT.length && pts >= SPIN_AT[n]) n++; return n; }
  var spinsBanked = 0;
  var xp = load("rollcorn-hang-xp");
  function levelNeed(n) { return 300 * n * (n + 1) / 2; }                 // total points to finish level n: 300, 900, 1800, 3000 ...
  function levelOf(v) { var n = 1; while (v >= levelNeed(n)) n++; return n; }
  // The nearest thing this punt just missed, if it was close: that is the reason to go again.
  function nearMiss() {
    var got = S.pts - S.base, n = spinsFor(got), near = null, rel, d;
    if (n < SPIN_AT.length) {
      d = SPIN_AT[n] - got; rel = d / (SPIN_AT[n] - (n ? SPIN_AT[n - 1] : 0));
      if (rel < 0.3) near = { rel: rel, text: "Just " + Math.ceil(d) + " points from " + (n ? "another" : "a") + " spin" };
    }
    d = QUARTER.secs - S.t % QUARTER.secs; rel = d / QUARTER.secs;
    if (rel < 0.25 && (!near || rel < near.rel)) near = { rel: rel, text: d.toFixed(1) + " seconds from " + (S.q === 1 ? "halftime" : S.q >= 3 ? "the whistle" : "the end of the quarter") };
    d = levelNeed(levelOf(xp)) - xp; rel = d / (300 * levelOf(xp));
    if (rel < 0.2 && (!near || rel < near.rel)) near = { rel: rel, text: "Only " + Math.ceil(d) + " points from level " + (levelOf(xp) + 1) };
    return near ? near.text : "";
  }
  // A life won at game over and not yet used when the page was left is saved. It joins the first game of
  // the next visit, where it is drawn with the others, and is struck from the record when that game starts.
  var LIVES = 3, savedLife = Math.min(2, load("rollcorn-hang-extra")), lives = LIVES + savedLife, carry = 0, extraLives = 0, gameLives = lives, gamePunts = [];
  var gameFeed = 0, gameSpins = 0, gameGolds = 0;      // what this game has put into the machine: corn in the jackpot, spins, golden spins
  // One power-up in the hand at a time. A slot win or a catch on the field puts it in the pocket; the space bar
  // (or a tap on its badge) uses it, whenever the player chooses, while the ball is up. A good run on the
  // machine is never wasted: up to two more wait on the sideline, and the next steps up once the hand is free.
  var diving = false;                                  // down arrow, or a drag downward: the ball drops fast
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
  // The six. Each one changes how the ball is flown for a few seconds, and they can run together.
  //   T slow motion: the field slows to a crawl and the ball does not lose its touch
  //   S afterburner: hold to climb, let go to sink, and go through whatever is in the way; each hit pays more
  //   B shockwave: a ring that flattens everyone it passes
  //   U lock-on: a dive flies itself to the nearest target and hits it square
  //   P vortex: corn from all over spirals in
  //   H rewind: not pressed. The hit that would have ended the punt is taken back
  // Two alike in a row go together as one charged one.
  var POWERS = { H: "REWIND", S: "AFTERBURNER", B: "SHOCKWAVE", P: "VORTEX", U: "LOCK-ON", T: "SLOW MOTION" };
  var TINT = { H: "#B7A4FF", S: "#FF8A2B", B: "#F3F6FA", P: "#FFCD00", U: "#FF5A48", T: "#74D4FF" };
  var PW = { slow: 5, pace: 0.42, burn: 4.2, lock: 8, reach: 560, vortex: 8, pull: 330, wave: 640, waveV: 1250, charged: 1.6, tape: 1.7 };
  var usedEver = load("rollcorn-hang-used");
  function arrange() { if (pocket === "H" || !pocket) for (var i = 0; i < rack.length; i++) if (rack[i] !== "H") { var h = pocket; pocket = rack[i]; if (h) rack[i] = h; else rack.splice(i, 1); break; } }   // a rewind waits behind: the hand holds one that can be pressed
  function hasRewind() { return S.shield || pocket === "H" || rack.indexOf("H") >= 0; }
  function usePower() {
    if (S.phase !== "play" || !pocket || pocket === "H" || paused || S.back) return;
    var code = pocket, two = rack[0] === code, k = two ? PW.charged : 1; pocket = ""; if (two) rack.shift();
    stepUp(); arrange(); S.steppedAt = now; kitSave();
    usedEver += 1; save("rollcorn-hang-used", usedEver); S.used = (S.used || 0) + 1;
    S.powAt = now; S.powC = TINT[code];
    if (code === "T") { S.slowmo = S.slowFull = PW.slow * k; tone(620, 0.7, "sine", 0.12, 90); tone(310, 0.9, "triangle", 0.06, 60); }
    else if (code === "S") {
      S.burn = S.superT = S.burnFull = PW.burn * k; S.kick = "super"; S.smashRun = 0; S.vy = Math.min(S.vy, -120); S.safe = Math.max(S.safe, S.burn + 1.2); S.skid = 0;
      shake = Math.max(shake, 9); cam.kick = 0.07; tone(70, 0.9, "sawtooth", 0.13, 320); thud(0.7); roar(0.4);
    } else if (code === "B") {
      S.wave = { x: S.dist + BX, y: S.y, r: 10, max: PW.wave * k, n: 0 }; S.vy = Math.min(S.vy, -430); S.safe = Math.max(S.safe, 0.7); S.skid = 0; diving = false; S.freeze = 0.05;
      shake = Math.max(shake, 12); cam.kick = 0.08; thud(0.9); tone(150, 0.6, "sine", 0.3, 32);
    } else if (code === "U") { S.lock = S.lockFull = PW.lock * k; tone(880, 0.06, "square", 0.05); tone(1320, 0.12, "square", 0.05, 0, 0.08); }
    else if (code === "P") {
      S.vortex = S.vortexFull = PW.vortex * k; tone(180, 0.8, "sine", 0.12, 720);
      for (var i = 0; i < 14 * k; i++) S.kernels.push({ x: S.dist + BX + 260 + i * 46, y: 210 + 120 * Math.sin(i * 0.9), got: false, ph: i, free: true });
    }
    buzz(30);
  }
  // Rewind. The last moments of flight are always on tape; a hit that would end the punt runs them backwards instead.
  function rewind() {
    if (S.shield) S.shield = false; else { if (pocket === "H") { pocket = ""; stepUp(); } else rack.splice(rack.indexOf("H"), 1); arrange(); kitSave(); }
    S.back = { t: 0, secs: 0.75, tape: S.tape }; S.tape = []; S.rewinds = (S.rewinds || 0) + 1;
    S.crows.length = 0; S.skid = 0; S.home = null; S.freeze = 0.09; diving = false; S.powAt = now; S.powC = TINT.H;
    tone(140, 0.8, "sawtooth", 0.05, 900); tone(90, 0.8, "sine", 0.16, 520); buzz([20, 30, 20]);
  }
  function rewindTick(dt) {
    var b = S.back, e, at;
    b.t = Math.min(b.secs, b.t + dt); e = b.t / b.secs; e = e * e * (3 - 2 * e);
    at = b.tape[Math.round((b.tape.length - 1) * (1 - e))];
    if (at) { S.dist = at.d; S.y = at.y; S.ang = at.a; }
    if (b.t < b.secs) return;
    S.back = null; S.trail.length = 0; S.vy = TAP * 0.75; S.av = 0; S.rush = 0; S.safe = 1.5; S.floatLeft = floatFor();
    S.obs.forEach(function (o) { if (o.kind === "jump" && !o.down && o.x > S.dist + BX) { o.jy = 0; o.jv = 0; o.st = 0; o.crouchAt = 0; } });
  }
  // Lock-on. The nearest one that can be reached, and the dive that takes the ball to him.
  function lockOn() {
    for (var i = 0, best = null; i < S.obs.length; i++) {
      var o = S.obs[i], gap = o.x + o.w / 2 - S.dist - BX;
      if (o.kind === "gate" || o.down || o.passed || o.dream || gap < 6 || gap > PW.reach || crestOf(o) - R - S.y < 24) continue;
      if (!best || o.x < best.x) best = o;
    }
    return best;
  }
  function homeIn(dt) {
    var o = S.home, gap = o.x + o.w / 2 - S.dist - BX, drop = crestOf(o) - R - S.y, left = Math.max(gap / 1500, drop / 900);
    S.diveAt = now; S.vy = 900; S.safe = Math.max(S.safe, 0.2);
    if (left > dt) { S.dist += gap * dt / left; S.y += drop * dt / left; return; }
    S.dist += gap; S.y += drop; truck(o);
  }
  // Shockwave: it opens out from the ball, and whoever it reaches goes down.
  function waveTick(dt) {
    var w = S.wave, i, o, gap;
    w.r += PW.waveV * dt; w.x = Math.max(w.x, S.dist + BX);
    for (i = 0; i < S.obs.length; i++) {
      o = S.obs[i]; gap = Math.abs(o.x + o.w / 2 - w.x);
      if (o.down || o.kind === "gate" || o.passed || gap > w.r) continue;
      o.down = true; o.downAt = now; o.passed = true; w.n += 1; S.knocked = (S.knocked || 0) + 1;
      fling(o, 500, false); S.bodies[S.bodies.length - 1].vx = S.speed + 160; addPts(BLOCK.knock * Math.min(5, w.n), "trucks");
      dust(o.x + o.w / 2 - S.dist, FEET, 10); burst(o.x + o.w / 2 - S.dist, crestOf(o), 10); thud(0.4); shake = Math.max(shake, 6); momentum(0.1);
    }
    for (i = S.crows.length - 1; i >= 0; i--) if (Math.abs(S.crows[i].x - w.x) < w.r) { burst(S.crows[i].x - S.dist, S.crows[i].y, 6); S.crows.splice(i, 1); addPts(BLOCK.swat, "trucks"); }
    S.refs.forEach(function (rf) { if (Math.abs(rf.x - w.x) < w.r) rf.st = 2; });
    if (w.r > w.max) S.wave = null;
  }
  function start() {
    slotWrapUp(); pourDone(); flights.length = 0;          // a jackpot still pouring is finished: its corn is in the pile, and the chip goes on counting
    reset();
    if (savedLife) { savedLife = 0; save("rollcorn-hang-extra", 0); }
    if (lives <= 0 && extraLives > 0 && carry > 0) {       // a life won on the machine: the same game goes on
      lives = extraLives; gameLives += extraLives; extraLives = 0; S.cont = true; save("rollcorn-hang-extra", 0);
      gameFeed = 0; gameSpins = 0; gameGolds = 0;
    } else if (lives <= 0) {                               // a new game
      lives = LIVES + extraLives; gameLives = lives; extraLives = 0; carry = 0; save("rollcorn-hang-extra", 0);
      gameFeed = 0; gameSpins = 0; gameGolds = 0;
      if (played > 0 && games.length) sceneBase = (sceneBase + 1) % SCENES.length;
    }
    stepUp(); arrange();
    S.base = carry; S.pts = carry;
    punts += 1;
    S.rookie = rookieAt(played);
    if (mercyNext || shortRun()) { S.rookie = Math.max(S.rookie, 0.6); S.mercy = true; mercyNext = false; }   // a kinder punt after a rough patch
    if (played < ROOKIE.helmets) S.shield = true;          // the first few punts carry a rewind
    S.puntAt = QUARTER.secs * 3 + 1;                       // the other team only punts back in the fourth quarter
    played += 1; save("rollcorn-hang-played", played);
    // A dream punt: rare and never announced. For ten seconds everything gets out of the way.
    if (punts > 3 && Math.random() < 0.04) S.dreamAt = 3 + Math.random() * 4;
    particles.length = 0;
    S.phase = "play";
    // the kick: how well the tap was timed against the gauge
    var g = gaugeNow();
    if (Math.abs(g - SWEET) <= 0.07 + 0.08 * S.rookie) {
      S.kick = "perfect"; S.perfect = 1; S.vy = PUNT * 1.14; S.safe = 1.6; S.pts += POINTS.perfect * (doubleNext ? 2 : 1); S.br.bonus = POINTS.perfect * (doubleNext ? 2 : 1);
      burst(BX, FEET - 34, 26); shake = 7; cheerAt = now; S.mo = MO.perfect; roar(0.4);
      tone(660, 0.12, "triangle", 0.12); tone(990, 0.2, "triangle", 0.12, 0, 0.09);
    } else if (g >= 0.5) {
      S.kick = "good"; S.vy = PUNT * (0.9 + 0.2 * (g - 0.5)); S.pts += POINTS.good * (doubleNext ? 2 : 1); S.br.bonus = POINTS.good * (doubleNext ? 2 : 1);
    } else {
      S.kick = "soft"; S.vy = PUNT * (0.62 + 0.5 * g);          // a soft one: it comes off low, and there is work to do
    }
    if (doubleNext) { S.mult = 2; doubleNext = false; save("rollcorn-hang-next2x", 0); }    // won on the slots: this punt scores double
    if (lives === 1 && carry > 0) {                        // the last life: everything on it counts double
      S.mult += 1; S.lastLife = true;
    }
    S.speed = S.flow = 210 - 30 * S.rookie; S.floatLeft = floatFor(); S.av = -16;
    S.nextX = BX + 520 + 160 * S.rookie;
    shareBtn.hidden = true;
    sfx.kick();
    dust(BX - 4, FEET - 2, 8); divot(BX - 2, FEET, 6);
    label("Tap!");
    say("The punt is up. Keep tapping to keep it in the air.");
    board();
  }

  var paused = false;
  function pause() { if (S.phase === "play" && !paused) { paused = true; held = false; diving = false; label("Resume"); say("Paused. Tap to keep going."); } }
  function resume() {                                      // back in, with the ball given a lift and a moment's grace
    paused = false;
    S.vy = Math.min(S.vy, TAP * 0.7); S.safe = Math.max(S.safe, 0.9); S.floatLeft = floatFor(); S.skid = 0;
    label("Tap!"); say("The punt is up. Keep tapping to keep it in the air.");
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  document.addEventListener("keydown", function (e) {
    if (e.repeat) return;                                  // a held key is one press
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "p" || e.key === "P" || e.key === "Escape") { if (paused) resume(); else pause(); }
  });
  function tap() {
    wake();
    if (paused) { resume(); return; }
    lastInput = now;
    if (S.phase === "intro" || (S.phase === "over" && S.wait > 0.25)) {
      if (slotVisible()) {                                 // first the machine steps aside, then the punter gets the tap
        if (S.phase === "over" && S.wait < 0.8) return;    // but not to a tap left over from the punt: the machine has only just come up
        putAway(); return;
      }
      if (now - awayAt < 0.35) return;
      if (S.phase === "over" && S.rw < 1) return;          // the ball is still on its way back, and the gauge is not showing yet
      start(); return;
    }
    if (S.phase !== "play" || S.back) return;
    if (S.skid) { dropKick(S.skidV, now - S.skidAt); S.taps.push(S.t); return; }                       // it has just landed: is the boot there in time?
    var soon = S.vy > 260 ? (FLOOR - S.y) / S.vy : 9;
    if (soon < DROP.early * dropEase()) { dropKick(S.vy, soon); S.taps.push(S.t); return; }            // it is just about to
    S.av -= 2.5; S.rush *= 0.95;                           // a tap costs a little of the speed
    S.vy = S.burn > 0 ? Math.min(S.vy, -200) : TAP; diving = false; S.home = null;                            // a tap always pulls out of a dive
    S.floatLeft = floatFor();
    S.sq = 1;
    S.taps.push(S.t);
    buzz(6);
  }

  // Obstacles come in short runs, each with a shape to fly: how tall each one stands, 0 low and 1 high.
  var RUNS = [[0.15, 0.5, 0.8], [0.8, 0.3, 0.7], [0.3, 0.3, 0.85], [0.85, 0.55, 0.25], [0.15, 0.75, 0.2, 0.7], [0.5, 0.55, 0.1]];
  function spawn() {
    var og = goalX(openGoal(S.nextX - PIN.clear));
    if (S.nextX + 130 > og - PIN.clear) S.nextX = Math.max(S.nextX, og + PIN.clear);     // nothing stands in front of an open goal line
    var t = S.t, n = ++S.count, x = S.nextX;
    var step = S.flow * BEAT * (t < 12 ? 5 : t < 35 ? 4 : 3);   // five, then four, then three half-beats apart
    var rk = S.rookie || 0;
    step *= 1 + 0.35 * rk;                                       // more room between them for a new player
    var q = Math.min(3, Math.floor(t / QUARTER.secs));           // 1st: walls and benches. 2nd: returners and flags. 3rd: the sky cam. 4th: everything, and blitzes
    var beat = n > 8 && rk < 0.5 && q >= 3 ? (n - 9) % 9 : -1, blitz = beat >= 5 && beat <= 7, breather = beat === 8;
    if (blitz) step = S.flow * BEAT * 2.6;
    if (breather) {                                              // open field after a blitz, with a line of kernels to take
      step *= 2;
      for (var kb = 1; kb <= 4; kb++) S.kernels.push({ x: x + 40 + step * kb / 5, y: 230 + Math.sin(kb * 1.3) * 50, got: false, ph: kb });
    }
    var roll = Math.random();
    var kind = n % 6 === 0 ? "gate" : q >= 2 && roll < (q === 2 ? 0.3 : 0.18) ? "cam" : q >= 1 && n > 2 && roll < 0.55 ? "jump" : n > 2 && roll < 0.75 ? "bench" : "wall";
    if (!S.run.length) S.run = RUNS[Math.floor(Math.random() * RUNS.length)].slice();
    var tall = clamp(S.run.shift() + (Math.random() - 0.5) * 0.12, 0, 1);
    // `reach` is how high this one stands; each is within a tap or two of the last
    var reach = clamp(clamp(lerp(BASE - 80, 120, tall), S.lastC - 160, S.lastC + 160), 120, BASE - 80), o, ky;
    if (n <= 2) reach = Math.max(reach, BASE - 150);             // the first two are easy
    reach += (Math.max(reach, BASE - 170) - reach) * rk;         // and a new player meets shorter ones
    if (kind === "gate") {
      reach = clamp(reach, 180, BASE - 110);
      o = { kind: kind, x: x, w: 34, bot: reach, tip: reach - 105 };   // crossbar at `bot`, uprights up to `tip`
      ky = reach - 52;
    } else if (kind === "jump") {
      o = { kind: kind, x: x, w: 48, bot: BASE, apex: 88 + tall * 140, jy: 0, jv: 0, st: 0 };   // a returner who leaps as the ball arrives; apex is how far his feet leave the grass
      reach = FEET - MAN - o.apex; ky = reach - 34;
    } else if (kind === "cam") {
      o = { kind: kind, x: x, w: 44, bot: BASE, hi: 110 + tall * 110, sp: 2.2 + Math.random() * 0.6, ph: Math.random() * 6, jy: 0 };   // on its cables, up and down
      reach = CAM.low - CAM.h / 2 - o.hi; ky = reach - 30;
    } else if (kind === "bench") {
      reach = BASE - 62;
      o = { kind: kind, x: x, w: 120, bot: reach };
      ky = reach - 34;
      S.kernels.push({ x: x + 30, y: ky, got: false, ph: Math.random() * 6 });
    } else {
      reach = Math.min(reach, FEET - 104);                         // room for the platform and somebody on it
      o = { kind: kind, x: x, w: 48, bot: reach };
      ky = reach - 36;
    }
    // a kernel sits just over the top of each one; some are big, and closer still
    if (kind !== "gate" && Math.random() < 0.3 + 0.3 * rk) S.kernels.push({ x: x + o.w / 2, y: ky + 14, got: false, big: true, ph: Math.random() * 6 });
    else S.kernels.push({ x: x + (kind === "bench" ? 90 : o.w / 2), y: ky, got: false, ph: Math.random() * 6 });
    // corn between two of them marks the good line from one to the next; missing it does not break a run of corn
    var kx = x + o.w / 2;
    if (S.lastK && kx - S.lastK.x > 220 && kx - S.lastK.x < 700) S.kernels.push({ x: (kx + S.lastK.x) / 2, y: clamp((ky + S.lastK.y) / 2 + 26, 70, BASE - 70), got: false, ph: n, free: true });
    S.lastK = { x: kx, y: ky };
    if (S.mercy && n === 2) S.kernels.push({ x: x - step * 0.45, y: clamp(S.lastC - 80, 90, BASE - 120), got: false, ph: 0, spin: true });   // and a golden ear early on
    if (n > 3 && Math.random() < 0.045) S.kernels.push({ x: x - step * 0.45, y: clamp(S.lastC - 90 + (Math.random() - 0.5) * 120, 70, BASE - 110), got: false, ph: Math.random() * 6, spin: true });
    if (n % 8 === 5) {                                           // two power-ups, one high and one low: taking one lets the other go
      var pool = "TTTBBBUUUPPPHHS", k1 = pool.charAt(Math.floor(Math.random() * pool.length)), k2 = k1, my = clamp((S.lastC + reach) / 2 - 60, 160, BASE - 170);
      while (k2 === k1) k2 = pool.charAt(Math.floor(Math.random() * pool.length));
      S.helmets.push({ x: x - step / 2, y: my - 78, ph: n, kind: k1, pair: n }, { x: x - step / 2, y: my + 78, ph: n + 2, kind: k2, pair: n });
    }
    // an updraft between two of them, with corn up the middle of it
    var gust = q >= 1 && n % 5 === 3 && n % 8 !== 5 && !blitz && S.dreaming <= 0 && x - og !== PIN.clear && step > 230;
    if (gust) {
      S.gusts.push({ x: x - step / 2 - 60, w: 120 });
      for (var gk = 0; gk < 4; gk++) S.kernels.push({ x: x - step / 2 - 24 + gk * 16, y: 300 - gk * 48, got: false, big: gk === 3, ph: gk, free: true });
    }
    if (!gust && n > 4 && n % 8 !== 5 && S.dreaming <= 0 && q >= 1 && x - og !== PIN.clear && Math.random() < 0.28 * (1 - rk)) S.refs.push({ x: x - step / 2, st: 0, wind: 0 });
    if (beat === 5) o.blitz = true;                              // first of the three: blow the whistle when it gets close
    if (S.dreaming > 0) o.dream = true;
    S.obs.push(o);
    S.lastC = reach;
    S.nextX += step + (kind === "bench" ? 70 : 0);
  }

  // every kernel goes into the ear in the corner; a full ear pops and pays, then starts again
  function fillCob(n) {
    cob += n;
    while (cob >= COB) {                                   // a big keep can fill it more than once: every full ear pays
      cob -= COB;
      if (S.phase === "play") {                            // mid-punt it counts with the punt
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
    if (S.phase === "play") return;                      // not across the player's view
    var colors = [GOLD, "#FFFFFF", "#FFE88A"];
    for (var f = 0; f < 3; f++) {
      var fx = VW * (0.3 + f * 0.2), fy = 110 + Math.random() * 70, col = colors[f % colors.length];
      for (var i = 0; i < 26; i++) {
        var a = Math.PI * 2 * i / 26, v = 90 + Math.random() * 70;
        particles.push({ kind: "fw", x: fx, y: fy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: -f * 0.22, max: 1.1, size: 2.6, col: col });
      }
    }
  }

  var CAM = { w: 42, h: 30, low: BASE - 80 };           // the sky cam: its size, and the bottom of its travel
  function hitRect(cx, cy, r, x, y, w, h) {
    var nx = clamp(cx, x, x + w), ny = clamp(cy, y, y + h);
    return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < r * r;
  }

  // What can be hit, as rectangles on the field: the same shapes each thing is drawn to, so nothing
  // stops the ball where nothing is drawn. The collision and the test overlay both read this.
  function boxes(o) {
    var mid = o.x + o.w / 2, y;
    if (o.kind === "jump") { y = FEET - o.jy; return [[mid - 11, y - 40, 22, 40], [mid - 14, y - MAN, 28, 24]]; }          // body, helmet
    if (o.kind === "cam") return [[mid - CAM.w / 2, CAM.low - o.jy - CAM.h / 2, CAM.w, CAM.h]];
    if (o.kind === "gate") return [[o.x, o.bot - 3, o.w, 6], [mid - 4, o.bot, 8, BASE - o.bot + 40]];                  // crossbar, post
    if (o.kind === "bench") return [[o.x, o.bot, 92, BASE - o.bot + 40], [o.x + 94, o.bot + 22, o.w - 94, BASE - o.bot + 18]];   // the players, and the lower cooler
    return [[mid - 15, o.bot, 30, 44], [o.x, o.bot + 42, o.w, BASE - o.bot - 2]];                                      // whoever is on the platform, and the tower under them
  }
  function touches(o, bx, by) {
    var b = boxes(o);
    for (var i = 0; i < b.length; i++) if (hitRect(bx, by, R - 2, b[i][0], b[i][1], b[i][2], b[i][3])) return true;
    return false;
  }
  var debugBoxes = false;                              // the test hook can outline them

  function die(cause) {
    S.phase = "dead";
    S.cause = cause;
    S.wait = 0;
    S.freeze = 0.13;
    S.diedAt = now; S.downDist = S.dist;
    if (causeOf("G") === CAUSES[cause] || cause === "Touchback") { thud(0.3); dust(BX, FEET, 10); divot(BX, FEET, 14); }     // it comes down on the grass
    else { S.bamAt = now; S.bamY = S.y; }
    if (S.vy < 0) S.vy = 0;
    shake = 6; flash = 0.25;
    sfx.hit();
    burst(BX, S.y, 6);
    label("Down", true);
  }

  // ---------- Kernel slots, built around a set return to player (RTP)
  //
  // Spins are earned on the field (150, 400 and 800 points in a punt), never bought, so there is no real
  // stake. To give RTP a meaning, every spin is treated as being worth STAKE kernels, and the machine is
  // set so that over the long run it pays back RTP of that.
  //
  // Three things tie the machine to the field, and all three sit outside those sums, as extras the player
  // earns by playing: a golden spin (a spin that cannot miss) for a golden ear, halftime, the final whistle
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
    lifeValue: 35,         // an extra life
    doubleValue: 25        // 2X points won while 2X is already waiting for the next punt: paid in corn instead
  };
  var REEL = "KFPHCSBLUTG";   // kernel, football, popcorn, helmet, the Roll Corn mark (jackpot), super punt
  var WINS = [
    { syms: "PPP", pay: 0, magnet: true, weight: 6, text: "VORTEX READY" },
    { syms: "UUU", pay: 0, wide: true, weight: 6, text: "LOCK-ON READY" },
    { syms: "TTT", pay: 0, wind: true, weight: 6, text: "SLOW MOTION READY" },
    { syms: "HHH", pay: 0, helmet: true, weight: 6, text: "REWIND READY" },
    { syms: "FFF", pay: 25, weight: 10, text: "+25 CORN, 2X POINTS NEXT PUNT" },
    { syms: "KKK", pay: 15, weight: 12, text: "+15 CORN" },
    { syms: "SSS", pay: 0, superPunt: true, weight: 5, text: "AFTERBURNER READY" },
    { syms: "BBB", pay: 0, blockers: true, weight: 8, text: "SHOCKWAVE READY" },
    { syms: "LLL", pay: 0, life: true, weight: 4, text: "EXTRA LIFE" },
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
  var spun = load("rollcorn-hang-spun");               // spins this player has ever pulled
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
  var SHOWN = { lights: [0, 0, 1.5, 3, 5], popcorn: [0, 0, 8, 24, 80], popSecs: [0, 0, 0.6, 1.0, 2.4], coins: [0, 3, 9, 18, 0],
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
    ui.state = "picked"; ui.pickI = i; ui.pickAt = now; ui.td -= 1; spins += ui.picks[i];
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
    var t = Date.now();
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
  var PRIZE = { B: "SHOCKWAVE", S: "AFTERBURNER", L: "EXTRA LIFE", P: "VORTEX", T: "SLOW MOTION", U: "LOCK-ON", H: "REWIND", G: "BONUS KICK", F: "+25 CORN AND 2X POINTS", K: "+15 CORN" };
  var streak = load("rollcorn-hang-streak"), spinDay = "";
  // Daily spins: three, and one more for each day in a row, up to seven. (site.js tells the front page the
  // same thing from the same two keys; if this rule changes, change it there too.)
  function dailySpins() {
    var back = welcome;                                    // the welcome-back spins are added into the message once, on the load they were given
    welcome = 0;
    spinDay = dayKey(0);
    if (loadText("rollcorn-hang-spinday") === spinDay) return;
    streak = loadText("rollcorn-hang-spinday") === dayKey(1) ? Math.min(99, streak + 1) : 1;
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
  function bringOut() { away = false; lastInput = now; slotSfx.token(); board(); }
  function putAway() {
    slotWrapUp();
    away = true; awayAt = now; ui.auto = false;
    tone(300, 0.14, "sine", 0.06, 160);
    label("Punt");
    say("Back to the field. Tap when the arrow is on the gold to punt." + (spins > 0 ? " Your " + spins + (spins === 1 ? " spin is" : " spins are") + " saved." : ""));
    board();
  }
  function slotTime() { return S.phase === "intro" || (S.phase === "over" && lives <= 0); }   // never between lives: the next punt is one tap away
  function slotVisible() { return !away && slotTime() && (spins > 0 || ui.state !== "idle" || ui.sp); }
  // This runs every frame, as does the score: the page's text and buttons are written only when what they say changes.
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function setHidden(el, hide) { if (el.hidden !== hide) el.hidden = hide; }
  function slotDom() {
    var show = !away && slotTime();
    var turning = ui.state === "spinning" || ui.state === "respin" || ui.state === "flip", choosing = ui.state === "double" || ui.state === "pair";
    var at = document.activeElement, was = keyed && (at === spinBtn || at === keepBtn || at === doubleBtn) ? at : null;
    var waiting = away && S.phase === "intro" && spins > 0;
    setHidden(spinBtn, !waiting && !(show && (turning || ui.state === "kick" || ui.state === "pick" || (ui.state === "idle" && spins > 0))));
    setText(spinBtn, waiting ? "Slots (" + spins + (spins === 1 ? " spin)" : " spins)") : ui.state === "kick" ? "Kick!" : ui.state === "pick" ? "Pick the middle ball" : turning ? "Stop the reel" : (golds > 0 ? "Golden spin" : "Spin" + (stakeNow() > 1 ? " x" + stakeNow() : "")) + " (" + spins + " left)");
    setHidden(keepBtn, !(show && choosing)); setHidden(doubleBtn, !(show && choosing));
    setText(keepBtn, "Keep " + ui.pend + " corn");
    setText(doubleBtn, ui.state === "pair" ? "Try for three of a kind" : "Double or nothing");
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
    away = false;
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
    ui.stopAt = ui.auto ? [0.3, 0.5, 0.7 + (tease ? 0.6 : 0)] : [0.7, 1.15, 1.6 + (tease ? 0.8 : 0)];
    if (fresh) { var showing = SHOW.charAt(Math.floor(now / 1.7) % SHOW.length); for (var fi = 0; fi < 3; fi++) reel[fi].map = wrap11(REEL.indexOf(showing) - Math.round(reel[fi].q)); }   // the first pull starts from the prize list on show
    for (var rg = 0; rg < 3; rg++) reelGo(rg, ui.auto ? 0 : rg * RL.stagger, ui.stopAt[rg], tease && rg === 2 ? "tease" : ui.auto ? "quick" : "brake", ui.sp.syms.charAt(rg), !!ui.auto);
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
    if (sp.life && (lives > 0 ? lives >= 5 : extraLives >= 2)) {   // no room for another life: it is paid in corn instead
      sp.pay += boostValue(sp); sp.life = false;
      sp.text = "LIVES FULL  +" + sp.pay + " CORN";
    }
    var twice = sp.syms === "FFF" && doubleNext;           // 2X points are already waiting for the next punt: this 2X is paid in corn
    if (twice) { sp.pay += SLOTS.doubleValue; sp.text = "2X ALREADY ON  +" + sp.pay + " CORN"; }
    if (sp.life && lives <= 0) sp.text = "EXTRA LIFE: YOUR GAME GOES ON";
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
    if (sp.life) {
      if (lives > 0) { if (lives < 5) { lives += 1; gameLives += 1; savedLife = Math.min(2, savedLife + 1); save("rollcorn-hang-extra", savedLife); flyWin("L", "lives"); } }   // before the first punt: kept if the page is left
      else { if (extraLives < 2) flyWin("L", "lives"); extraLives = Math.min(2, extraLives + 1); save("rollcorn-hang-extra", extraLives); label("Keep going"); }      // at game over: the same game goes on
    }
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
    say("Corn slots: " + sp.text.toLowerCase().replace(/\s+/g, " ") + "." + (ui.state === "double" ? " Keep it, or double or nothing?" : ui.state === "pair" ? " Keep it, or give it up to respin the odd reel?" : ""));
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
    say(ui.msg.charAt(0) + ui.msg.slice(1).toLowerCase() + ": " + pay + " corn. Keep it, or double or nothing?");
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
    else if (ui.state === "pair") { if (side === "right") respin(); else keep(); }
    else if (ui.state === "double") { if (side === "right") doubleUp(); else keep(); }
    else pull();
  }
  function slotTick(dt) {
    if (ui.auto) {
      if (!slotVisible() || (ui.state === "idle" && spins <= 0)) ui.auto = false;
      else if (ui.state === "idle") { ui.autoT = (ui.autoT || 0) + dt; if (ui.autoT > 0.6) { ui.autoT = 0; pull(); } }
      else if (ui.state === "pair" || ui.state === "double") { ui.autoT = (ui.autoT || 0) + dt; if (ui.autoT > 1.0 && !counting()) { ui.autoT = 0; keep(); } }
    }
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
  spinBtn.addEventListener("click", function () { if (away && S.phase === "intro") { bringOut(); return; } if (kickPressed || Date.now() - kickUpAt < 700) return; slotTap("main"); });
  // The press that stopped the last reel must not also answer the question that reel raised.
  keepBtn.addEventListener("click", function () { if (now - Math.max(ui.winNow || -9, ui.quietAt || -9) > 0.4) keep(); });
  doubleBtn.addEventListener("click", function () { if (ui.state === "pair") respin(); else doubleUp(); });

  function finish() {
    S.phase = "over";
    away = false;
    lives -= 1; carry = Math.floor(S.pts);
    if (lives <= 0) ui.tally = 0;                          // a fresh round on the machine
    if (lives <= 0) {                                      // three games in a row, each worse than the last: lean their way
      if (S.cont && games.length) games[games.length - 1] = Math.floor(S.pts); else games.push(Math.floor(S.pts));
      var g3 = games.slice(-3);
      if (g3.length === 3 && g3[0] > g3[1] && g3[1] > g3[2]) { hotLeft = Math.max(hotLeft, 4); mercyNext = true; }
    }
    if (!gamePunts.length || S.base === 0) gamePunts = [];
    gamePunts.push(Math.floor(S.pts) - S.base);
    S.wait = 0;
    S.rw = 0; S.rewindFrom = S.dist;
    tone(240, 0.55, "sine", 0.045, 520);
    var before = earned;
    bank += S.got; earned += S.got;
    var feed = Math.max(0, S.got);                         // every ear caught on the field also goes into the jackpot
    pot += feed; gameFeed += feed;
    S.pts = Math.floor(S.pts);
    var longest = S.t > best;
    if (longest) { best = S.t; save("rollcorn-hang-best", best.toFixed(2)); bestDist = Math.round(S.downDist || S.dist); save("rollcorn-hang-bestdist", bestDist); }
    if (S.pts > bestPts) { bestPts = S.pts; S.newBest = true; save("rollcorn-hang-bestscore", bestPts); }
    var today = dayStats(0), bestToday = S.t > today.best && today.count > 0;
    save(dayKey(0), [(today.sum + S.t).toFixed(2), today.count + 1, Math.max(today.best, S.t).toFixed(2)].join(","));
    if (S.bestGold) { spins += 1; golds += 1; S.golds = (S.golds || 0) + 1; save("rollcorn-hang-golds", golds); }   // the golden spin for passing the best, banked along with the best
    var spinsWas = spins;
    S.newSpins = spinsFor(S.pts - S.base);
    var lvWas = levelOf(xp);
    xp += Math.max(0, Math.floor(S.pts) - S.base); save("rollcorn-hang-xp", xp);
    if (levelOf(xp) > lvWas) { S.levelUp = levelOf(xp); spins += 2 * (S.levelUp - lvWas); }
    S.near = nearMiss();          // a spin for every 150 points, three at most; the player pulls them
    if (spun === 0 && spins === 0 && S.newSpins === 0) S.newSpins = 1;   // a first spin on the house, however short the first punt
    spins += S.newSpins;
    save("rollcorn-hang-spins", spins);
    S.goalDone = goalCount(); drillEnd();
    trucksEver += S.trucks; save("rollcorn-hang-trucks", trucksEver);
    gameSpins += spins - spinsWas + (S.golds || 0); gameGolds += S.golds || 0;
    if (lives <= 0 && (gameSpins || gameFeed)) {             // the machine opens by saying what this game put into it
      ui.msg = (gameSpins ? "YOUR GAME EARNED " + gameSpins + (gameSpins === 1 ? " SPIN" : " SPINS") + (gameGolds ? " (" + gameGolds + " GOLDEN)" : "") : "") +
               (gameSpins && gameFeed ? "  \u00B7  JACKPOT +" + gameFeed : gameFeed ? "YOUR CORN FED THE JACKPOT:  +" + gameFeed : "");
      ui.daily = true;
    } else if (lives <= 0 && /^(YOUR |EXTRA LIFE:)/.test(ui.msg)) { ui.msg = "MATCH 3 TO WIN"; ui.daily = false; }     // nothing to report: the last game's line comes down
    if (lives <= 0) {
      shownBank = bank - feed; bankAt = now + 0.5;           // the pile on show counts this punt's corn in
      if (gameFeed > 0 && slotVisible()) {                   // and the game's corn is seen going into the jackpot
        shownPot = pot - gameFeed; potAt = now + 1.0 + FLY;
        flyCorn(clamp(Math.round(gameFeed / 5), 3, 12), 26, 25, "pot", 1.0);
      }
    }
    stepUp();
    save("rollcorn-hang-kernels", bank); save("rollcorn-hang-earned", earned); save("rollcorn-hang-pot", pot);
    S.kind = S.newBest ? "Your best score ever. Enjoy that one." :
             longest ? "Your longest hang ever." :
             bestToday ? "Your longest hang today." :
             lastPts > 0 && S.pts > lastPts ? "Up from " + lastPts.toLocaleString("en-US") + " last time. Nice." :
             bestPts > 0 && S.pts >= bestPts * 0.8 ? "So close to your best: just " + (bestPts - S.pts).toLocaleString("en-US") + " short." :
             KIND[Math.floor(Math.random() * KIND.length)];
    var personal = S.newBest || longest || bestToday || (lastPts > 0 && S.pts > lastPts);   // a line about this punt already said it
    lastPts = S.pts;

    // remember how this one was played
    var gaps = [], mean = 0, dev = 0, i;
    for (i = 1; i < S.taps.length; i++) gaps.push(S.taps[i] - S.taps[i - 1]);
    gaps.forEach(function (g) { mean += g / gaps.length; });
    gaps.forEach(function (g) { dev += (g - mean) * (g - mean) / gaps.length; });
    var code = (CAUSES[S.cause] || { code: "-" }).code;
    hist.push({ t: Math.round(S.t * 100) / 100, c: code, bs: S.bigSeen, bt: S.bigTaken, y: Math.round(S.ySum / Math.max(S.t, 0.1)),
                cv: gaps.length >= 5 ? Math.round(Math.sqrt(dev) / mean * 100) / 100 : -1, k: Math.max(0, S.got) });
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
        bank += 50; earned += 50;
        hist.forEach(function (h) { if (h.c === nem) h.c = "-"; });
        nem = ""; nemFree = 0;
      }
    }
    if (!nem && last10.length >= 6) {
      var tally = {}, worst = "", most = 3;
      last10.forEach(function (h) { if (h.c !== "-") { tally[h.c] = (tally[h.c] || 0) + 1; if (tally[h.c] > most) { most = tally[h.c]; worst = h.c; } } });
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

    if (S.newBest || S.unlocked || S.beat) { sfx.gate(); burst(VW / 2, GY - 30, 50); if (S.beat) fireworks(); } else sfx.over();
    label(lives > 0 ? "Next punt" : "New game");
    if (lives > 0 && S.newSpins) spinsBanked += S.newSpins;
    shareBtn.hidden = false;
    say((lives > 0 ? lives + (lives === 1 ? " life" : " lives") + " left; your score carries on. " : "That was your last life. Game over. ") + S.cause + ". Score " + S.pts.toLocaleString("en-US") + ". " + scoreSum() + " " + S.kind +
        (S.unlocked ? " New ball: " + S.unlocked + "." : "") + (S.goalDone ? " Daily goal done: 2 spins." : "") + (S.levelUp ? " Level " + S.levelUp + ": 2 spins." : "") +
        (S.newSpins + (S.golds || 0) ? " You earned " + (S.newSpins + (S.golds || 0)) + (S.newSpins + (S.golds || 0) === 1 ? " spin" : " spins") + " on the corn slots" + (S.golds ? ", " + S.golds + " of them golden" : "") + "." : "") +
        (feed ? " Your " + feed + " corn also went into the jackpot." : "") +
        (spins ? " " + spins + (spins === 1 ? " spin" : " spins") + (lives > 0 ? " saved for the end of the game." : " waiting: tap the machine.") : ""));
    board();
    buildBalls(); buildShow();
  }

  // ---------- page controls ----------

  // where this punt's points came from, as a sum; it is read out under the game, not on the field
  function scoreSum() {
    var br = S.br, got = S.pts - S.base, air = Math.floor(br.air || 0), kn = Math.round(br.kernels || 0), kk = Math.round(br.kicks || 0), cl = Math.round(br.close || 0), pn = Math.round(br.pins || 0), tk = Math.round(br.trucks || 0), dk = Math.round(br.drops || 0);
    var bonus = Math.max(0, got - air - kn - kk - cl - pn - tk - dk), parts = [S.t.toFixed(1) + " seconds in the air, " + air];
    if (kn) parts.push("corn " + kn);
    if (kk) parts.push("kicks good " + kk);
    if (cl) parts.push("close calls " + cl);
    if (pn) parts.push("pins " + pn);
    if (tk) parts.push("tackles " + tk);
    if (dk) parts.push("drop kicks " + dk);
    if (bonus) parts.push("bonuses " + bonus);
    return "This punt: " + parts.join(" + ") + " = " + got.toLocaleString("en-US") + ".";
  }
  // One goal a day, picked by the date. Finishing it pays two spins.
  var GOALS = [
    { id: "gates", n: 3, text: "Kick 3 through the uprights", short: "Uprights" },
    { id: "close", n: 5, text: "Make 5 close calls", short: "Close calls" },
    { id: "air", n: 60, text: "Spend 60 seconds in the air", short: "Seconds up" },
    { id: "kern", n: 40, text: "Collect 40 corn", short: "Corn" },
    { id: "quarters", n: 4, text: "Finish 4 quarters", short: "Quarters" },
    { id: "pins", n: 2, text: "Pin 2 inside the 10", short: "Pins" },
    { id: "caught", n: 3, text: "Catch 3 power-ups mid-punt", short: "Power-ups caught" }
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
    goalEl.textContent = goalDone ? "Done" : Math.floor(goalN) + " / " + goal.n; goalEl.title = goal.text;
    var gl = document.getElementById("cc-goal-label"); if (gl) gl.textContent = "Goal: " + goal.short.toLowerCase();
  }
  function goalCount() {                                   // after each punt
    if (goalDone) return false;
    goalN += { gates: S.gates, close: S.closes, air: S.t, kern: Math.max(0, S.got), quarters: S.q, pins: S.pins, caught: S.caught || 0 }[goal.id] || 0;
    if (goalN >= goal.n) { goalDone = true; goalN = goal.n; spins += 2; save("rollcorn-hang-spins", spins); save(goalKey, goal.id + "|done"); goalShow(); return true; }
    save(goalKey, goal.id + "|" + goalN.toFixed(1)); goalShow();
    return false;
  }
  // Drills: three on the go at all times, each replaced as it is done. Three done is a step up the depth chart, and the
  // drills get longer as the rank gets higher. "one" counts a single punt; the rest add up from punt to punt.
  var DRILLS = {
    truck: { n: [3, 6, 10, 16], text: "Dive on # players", got: function () { return S.trucks; } },
    corn: { n: [12, 25, 40, 60], one: true, text: "Catch # corn in one punt", got: function () { return Math.max(0, S.got - (S.drillPay || 0)); } },
    perfect: { n: [1, 3, 5, 8], text: "Hit # perfect punt@", got: function () { return S.perfect; } },
    pins: { n: [1, 3, 5, 8], text: "Pin # punt@", got: function () { return S.pins; } },
    close: { n: [3, 8, 14, 22], text: "Make # close calls", got: function () { return S.closes; } },
    chain: { n: [2, 3, 4, 6], one: true, text: "Dive on # in a row", got: function () { return S.chainMax; } },
    heat: { n: [2, 3, 4, 5], one: true, text: "Reach #X points", got: function () { return S.hotMax > 1 ? S.hotMax : 0; } },
    gates: { n: [2, 4, 8, 12], text: "Kick # through the uprights", got: function () { return S.gates; } },
    score: { n: [250, 500, 900, 1600], one: true, text: "Score # on one punt", got: function () { return Math.max(0, Math.floor(S.pts - S.base)); } },
    air: { n: [20, 30, 45, 60], one: true, text: "Stay up # seconds", got: function () { return Math.floor(S.t); } },
    caught: { n: [1, 3, 5, 8], text: "Catch # power-up@", got: function () { return S.caught || 0; } },
    drops: { n: [2, 4, 7, 12], text: "Make # drop kicks", got: function () { return S.drops; } },
    domino: { n: [1, 2, 4, 7], text: "Knock # over with a flying tackle", got: function () { return S.dominoes; } },
    clean: { n: [1, 2, 4, 6], text: "Make # perfect drop kick@", got: function () { return S.perfectDrops || 0; } },
    fires: { n: [1, 1, 2, 3], text: "Catch fire # time@", got: function () { return S.fires; } }
  };
  var DRILL_ORDER = ["truck", "corn", "perfect", "drops", "pins", "close", "domino", "chain", "air", "gates", "heat", "clean", "score", "caught", "fires"];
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
      drill.rank = Math.max(0, Math.floor(Number(d.rank)) || 0); drill.stars = clamp(Math.floor(Number(d.stars)) || 0, 0, 2); drill.next = Math.max(0, Math.floor(Number(d.next)) || 0);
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
      sfx.drill();
      if (drill.stars >= 3) {
        drill.stars = 0; drill.rank += 1; S.rankUp = rankName(drill.rank); spins += 2; save("rollcorn-hang-spins", spins);
        call(S.rankUp.toUpperCase()); roar(0.9);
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
  // the card: rank, how far to the next one, and the three drills with how far along each is
  function drillCard(top, age) {
    var list = S.phase === "over" && S.drillCard ? S.drillCard : drill.on.map(function (d) { return { text: drillText(d), at: drillAt(d), need: d.need, done: d.done }; });
    var w = Math.min(VW - 24, 320), x = VW / 2 - w / 2, h = 98, e = clamp((age === undefined ? 1 : age - 0.12) / 0.25, 0, 1), i;
    if (e <= 0) return;
    ctx.save(); ctx.globalAlpha = e; ctx.translate(0, (1 - e) * 14);
    panel(x, top, w, h);
    ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.font = "700 15px " + DISPLAY; ctx.fillStyle = "#fff"; ctx.fillText(rankName(drill.rank), x + 12, top + 15);
    for (i = 0; i < 3; i++) { ctx.fillStyle = i < drill.stars ? GOLD : "#3A3E46"; ctx.beginPath(); ctx.ellipse(x + w - 18 - (2 - i) * 20, top + 15, 8, 4.6, -0.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.textAlign = "right"; ctx.font = "700 11px " + LABEL; ctx.fillStyle = "#AEB4BE"; ctx.fillText(3 - drill.stars + " to " + rankName(drill.rank + 1), x + w - 76, top + 16);
    list.forEach(function (d, k) {
      var y = top + 38 + k * 21, part = clamp(d.at / d.need, 0, 1) * clamp(e * 1.4, 0, 1);
      ctx.fillStyle = "#2B2E35"; ctx.fillRect(x + 12, y + 8.5, w - 24, 2.5); ctx.fillStyle = GOLD; ctx.fillRect(x + 12, y + 8.5, (w - 24) * part, 2.5);
      ctx.textAlign = "left"; ctx.font = "700 13px " + LABEL; ctx.fillStyle = d.done ? GOLD : "#E9ECF0"; ctx.fillText(d.text, x + 12, y);
      ctx.textAlign = "right"; ctx.fillText(d.done ? "Done" : d.at.toLocaleString("en-US") + " / " + d.need.toLocaleString("en-US"), x + w - 12, y);
    });
    ctx.restore();
  }
  // A challenge: a shared link carries the score to beat.
  var rival = 0;
  try { rival = Math.min(999999, Math.max(0, parseInt((/[?&]beat=(\d{1,6})/.exec(location.search) || [])[1], 10) || 0)); } catch (e) { rival = 0; }
  // The walkthrough: only on a first-ever punt, one short prompt at a time.
  var tutor = played === 0, tutorStep = 0;
  var trucksEver = load("rollcorn-hang-trucks");
  function tutorText() {
    if (!tutor || S.phase !== "play") return "";
    var touch = COARSE;
    if (tutorStep === 0) { if (S.taps.length >= 3) tutorStep = 1; return touch ? "TAP TO RISE" : "CLICK TO RISE"; }
    if (tutorStep === 1) { if (S.floating) S.floated = (S.floated || 0) + 1; if ((S.floated || 0) > 25 || S.t > 9) { tutorStep = 2; if (!pocket) { pocket = "B"; kitSave(); } } return "HOLD AFTER A " + (touch ? "TAP" : "CLICK") + " TO FLOAT"; }
    if (tutorStep === 2) { if (!pocket) tutorStep = 3; return (touch ? "TAP THE RING TOP RIGHT" : "PRESS SPACE") ; }
    if (tutorStep === 3) { if (S.dove || S.t > (S.tutorAt = S.tutorAt || S.t) + 5) { tutor = false; } return touch ? "DRAG DOWN TO DIVE" : "DOWN ARROW TO DIVE"; }
    return "";
  }
  // Between punts, one thing worth trying that has not been done much yet.
  function tip() {
    var down = COARSE ? "Drag down" : "Down arrow";
    return played < 1 ? "" : trucksEver < 3 ? down + " over a player to flatten him" : pinsEver < 2 ? down + " into the gold strip to pin the punt" :
      dropsEver < 3 ? "Tap just as the ball lands to kick it back up" : usedEver < 3 ? (COARSE ? "Tap the power-up to use it" : "Press space to use a power-up") : "";
  }
  // Five things to build, three levels each. Each build costs corn and pays a spin; finishing the lot pays ten and starts a bigger stadium.
  var BUILD = [["Bleachers", 150], ["Scoreboard", 250], ["Press box", 400], ["Lights", 600], ["Tunnel", 900]];
  var bd = loadText("rollcorn-hang-build").split("|"), stadium = parseInt(bd[0], 10) || 1, built = (bd[1] || "0,0,0,0,0").split(",").map(function (v) { return clamp(parseInt(v, 10) || 0, 0, 3); });
  while (built.length < BUILD.length) built.push(0);
  var buildEl = document.getElementById("cc-build"), buildNote = document.getElementById("cc-build-note");
  function buildCost(i) { return Math.round(BUILD[i][1] * (built[i] + 1) * (1 + 0.5 * (stadium - 1)) / 10) * 10; }
  function buildShow() {
    if (!buildEl) return;
    var done = built.reduce(function (a, b) { return a + b; }, 0), had = [].indexOf.call(buildEl.children, document.activeElement);
    buildEl.textContent = "";
    BUILD.forEach(function (it, i) {
      var b = document.createElement("button"), full = built[i] >= 3, cost = buildCost(i);
      b.type = "button"; b.className = "cc-mini cc-ball";
      b.textContent = full ? it[0] + " \u00B7 built" : it[0] + " " + built[i] + "/3 \u00B7 " + cost.toLocaleString("en-US") + " corn";
      // greyed, not disabled: a disabled button drops the keyboard's focus, and a press on this one does nothing anyway
      b.setAttribute("aria-disabled", full || bank < cost ? "true" : "false");
      b.addEventListener("click", function () {
        if (built[i] >= 3 || bank < buildCost(i)) { if (!keyed) b.blur(); return; }
        bank -= buildCost(i); built[i] += 1; spins += 1;
        var all = built.every(function (v) { return v >= 3; });
        if (all) { spins += 10; stadium += 1; built = [0, 0, 0, 0, 0]; sfx.gate(); fireworks(); }
        else slotSfx.boost();
        save("rollcorn-hang-build", stadium + "|" + built.join(",")); save("rollcorn-hang-kernels", bank); save("rollcorn-hang-spins", spins);
        say(all ? "Stadium finished! 10 spins, and a bigger one to build." : it[0] + " built. 1 spin.");
        board(); buildShow();
      });
      buildEl.appendChild(b);
    });
    if (keyed && had >= 0 && buildEl.children[had]) buildEl.children[had].focus({ preventScroll: true });   // the keyboard stays where it was
    if (buildNote) buildNote.textContent = "Stadium " + stadium + ": " + done + " of 15 built. Each build pays a spin; finish all 15 for 10 more.";
  }
  // "off" greys the button without disabling it: a disabled button drops the keyboard's focus, and a press there does nothing anyway
  function label(text, off) { btn.textContent = text; btn.setAttribute("aria-disabled", off ? "true" : "false"); }
  function say(text) { statusEl.textContent = text; }
  function board() {
    slotDom();
    setText(scoreEl, Math.floor(S.pts).toLocaleString("en-US"));
    bestEl.textContent = bestPts.toLocaleString("en-US");
    kernEl.textContent = (bank + (S.phase === "over" ? 0 : S.got)).toLocaleString("en-US");
    potEl.textContent = Math.floor(pot).toLocaleString("en-US");
    earEl.textContent = cob + " / " + COB;
    typeEl.textContent = ptype ? TYPES[ptype][0] : hist.length >= 10 ? TYPES.natural[0] : "In " + (10 - hist.length) + " punts";
    nemEl.textContent = nem ? causeOf(nem).name.replace(/^the /, "The ") + " \u00B7 " + nemFree + "/10" : "None yet";
  }

  // ---------- the mandala: one petal for every punt today, as long as the punt hung,
  //            coloured by what brought it down
  function mandalaKey() { return dayKey(0).replace("-day-", "-mandala-"); }
  function todayPetals() {
    var p = [];
    try { p = JSON.parse(loadText(mandalaKey()) || "[]"); } catch (e) {}
    return Array.isArray(p) ? p.filter(function (pt) { return Array.isArray(pt); }) : [];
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
    downY = e.clientY; pressed = true;
    if (paused) { resume(); return; }
    var box = canvas.getBoundingClientRect(), px = (e.clientX - box.left) / U, py = (e.clientY - box.top) / U;
    if (slotVisible() && px > VW / 2 - PANEL.w / 2 && px < VW / 2 + PANEL.w / 2 + 34 && py > PANEL.y && py < PANEL.y + PANEL.h) { ui.tapX = px;
      if (S.phase === "over" && S.wait < 0.8) return;        // the machine has only just come up under the player's thumb
      if (ui.auto) {                                       // any tap ends an auto run; one on a bonus kick still kicks
        ui.auto = false; tone(300, 0.08, "sine", 0.06); board();
        if (ui.state !== "kick") return;
      }
      var asking = (ui.state === "pair" || ui.state === "double") && now - Math.max(ui.winNow || -9, ui.quietAt || -9) > 0.4;
      if (((ui.state === "idle" && spins > 0) || asking) && px > VW / 2 + PANEL.w / 2 - 6 && py > PANEL.y + 40 && py < PANEL.y + 150) {
        leverGrab(py);                                     // a hand on the lever
        return;
      }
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
        if (py > PANEL.y + 147 && py < PANEL.y + 185 && now - Math.max(ui.winNow || -9, ui.quietAt || -9) > 0.4) slotTap(px > VW / 2 ? "right" : "left");
      } else slotTap(px > VW / 2 ? "right" : "left");
      return;
    }
    var pa = pocketAt();
    if (pocket && S.phase === "play" && (px - pa.x) * (px - pa.x) + (py - pa.y) * (py - pa.y) < 34 * 34) { usePower(); return; }
    held = true;
    tap();
  });
  // Punt answers the press itself, so a held press can float the ball. The click that follows when the press
  // ends, however long it was, is that same press; only a click with no press behind it (a key) taps.
  var pressedAt = -1e9, onBtn = false;
  btn.addEventListener("pointerdown", function (e) { if (e.button) return; pressedAt = Date.now(); onBtn = true; held = true; tap(); });
  window.addEventListener("pointerup", function () { if (onBtn) { onBtn = false; pressedAt = Date.now(); } });
  window.addEventListener("pointercancel", function () { onBtn = false; });
  btn.addEventListener("click", function () { if (!onBtn && Date.now() - pressedAt > 700) tap(); });
  var downY = 0, pressed = false;
  window.addEventListener("pointerup", function () {
    held = false; diving = false; pressed = false;
    if (ui.grab) leverRelease();                          // let go: far enough down pulls, a tap pulls, a half-hearted tug springs back
  });
  window.addEventListener("pointercancel", function () { held = false; diving = false; pressed = false; ui.grab = false; ui.lever = 0; });
  canvas.addEventListener("pointermove", function (e) {                 // press and drag down to dive
    if (pressed && S.phase === "play" && e.clientY - downY > 34) { diving = true; held = false; }
    if (ui.grab) { var bx2 = canvas.getBoundingClientRect(); leverTo(((e.clientY - bx2.top) / U - ui.grabY) / 50); }
  });
  window.addEventListener("blur", function () { held = false; ui.grab = false; ui.lever = 0; });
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
    var got = Math.max(0, S.got), gain = Math.max(0, Math.floor(S.pts) - S.base);
    var more = spinsFor(S.pts - S.base) + (S.bestGold ? 1 : 0) + 2 * (levelOf(xp + gain) - levelOf(xp));
    save("rollcorn-hang-kernels", bank + got); save("rollcorn-hang-earned", earned + got); save("rollcorn-hang-pot", pot + got);
    save("rollcorn-hang-spins", spins + more); save("rollcorn-hang-xp", xp + gain);
    if (S.bestGold) save("rollcorn-hang-golds", golds + 1);
  }
  window.addEventListener("pagehide", function () { slotWrapUp(); bankPunt(); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) {
      if (!wrote) return;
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
    if (ui.state === "spinning") { reelsLand(); ui.stopped = 3; settle(); }
    if (ui.state === "respin") landRespin();
    if (ui.state === "flip") landFlip();
    var owed = ui.state === "kick" ? KICK.good * (ui.betNow || 1) : ui.state === "double" || ui.state === "pair" ? ui.pend : 0;
    if (owed > 0) { note(owed); wrote = owed; }
  });
  // With the game open in two tabs, what one saves the other takes up at once, so neither spends its own stale copy
  // of the spins and corn or writes it back over the other's.
  window.addEventListener("storage", function (e) {
    var k = e.key, t;
    if (k === "rollcorn-hang-spins") spins = load(k);
    else if (k === "rollcorn-hang-golds") golds = load(k);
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
    if (e.key === " " || e.key === "Enter" || e.key === "ArrowUp") held = false;
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") diving = false;
  });
  document.addEventListener("keydown", function (e) {
    if ((e.key === "ArrowDown" || e.key === "s" || e.key === "S") && S.phase === "play" && !paused) { e.preventDefault(); if (!e.repeat) { diving = true; held = false; } }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== " " && e.key !== "Enter" && e.key !== "ArrowUp") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName, playing = S.phase === "play" && !paused;
    if (t === "A" || t === "INPUT" || t === "TEXTAREA" || t === "SUMMARY") return;
    // Space on Punt or on Kick! is timed against a gauge, so it acts as the key goes down (a button's own Space acts as it
    // comes up, later than the player pressed). The key coming up is then the game's, and presses nothing.
    if (e.key === " " && !playing && (e.target === btn || (e.target === spinBtn && ui.state === "kick"))) {
      e.preventDefault(); spaceTaken = true;
      if (e.repeat) return;
      if (e.target === btn) { held = true; tap(); } else slotTap("main");
      return;
    }
    // In the air these keys are the game's, whichever of its buttons was clicked last. Otherwise a button keeps its own keys.
    if (t === "BUTTON" && !(playing && ownButton(e.target))) {
      if (e.repeat && e.key === "Enter" && ownButton(e.target)) e.preventDefault();   // a held Enter is one press, not a run of them
      return;
    }
    if (!playing) {
      if (e.key === "ArrowUp") return;                     // the page's own key until a punt is up
      var box = canvas.getBoundingClientRect();
      if (box.bottom < 80 || box.top > window.innerHeight - 80) return;     // the field is off screen: the key belongs to the page
    }
    e.preventDefault();
    if (e.key === " " && t === "BUTTON") spaceTaken = true;
    if (e.key === " " && S.phase === "play" && !paused) { if (!e.repeat) usePower(); return; }   // in the air, space is the power-up
    held = true;
    if (!e.repeat) tap();
  });
  function soundLabel() {
    soundBtn.textContent = muted ? "Sound off" : "Sound on";
  }
  soundBtn.addEventListener("click", function () {
    muted = !muted;
    save("rollcorn-coffin-muted", muted ? 1 : 0);
    soundLabel();
    if (!muted) { wake(); sfx.kernel(0); }
  });
  shareBtn.addEventListener("click", function () {
    var url = "https://rollcorn.com/hang-time.html?beat=" + Math.max(1, Math.floor(S.pts));
    var text = "I scored " + S.pts.toLocaleString("en-US") + " on Hang Time, with " + S.t.toFixed(2) + " seconds in the air" + (ptype ? ". They call me " + TYPES[ptype][0] : "") + ". Beat it:";
    function copied() { shareBtn.textContent = "Copied"; setTimeout(function () { shareBtn.textContent = "Share score"; }, 1600); }
    if (navigator.share) navigator.share({ text: text, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + " " + url).then(copied, function () {});
  });

  // ---------- particles ----------

  function burst(x, y, n) {            // confetti, thrown up
    if (S.phase === "play") {                             // in the air it is sparks: quick, bright and gone
      for (var k = 0; k < Math.min(18, n); k++) {
        var sa = Math.random() * Math.PI * 2, sv = 160 + Math.random() * 420;
        particles.push({ kind: "spark", x: x, y: y, vx: Math.cos(sa) * sv + 90, vy: Math.sin(sa) * sv - 60, life: 0, max: 0.18 + Math.random() * 0.3, size: 1 + Math.random() * 1.6 });
      }
      return;
    }
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 120 + Math.random() * 260;
      particles.push({ kind: "kernel", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                       life: 0, max: 0.9 + Math.random() * 0.7, pop: 0.2 + Math.random() * 0.35,
                       rot: Math.random() * 6, size: 3 + Math.random() * 2.5 });
    }
  }
  function dust(x, y, n) {
    for (var i = 0; i < n; i++) {
      particles.push({ kind: "dust", x: x, y: y, vx: (Math.random() - 0.5) * 140, vy: -Math.random() * 80,
                       life: 0, max: 0.4 + Math.random() * 0.4, size: 2 + Math.random() * 4 });
    }
  }

  function divot(x, y, n) {            // blades of grass, kicked up where something lands
    for (var i = 0; i < n; i++) {
      particles.push({ kind: "grass", x: x + (Math.random() - 0.5) * 14, y: y, vx: (Math.random() - 0.5) * 190, vy: -80 - Math.random() * 170,
                       life: 0, max: 0.45 + Math.random() * 0.35, rot: Math.random() * 6, size: 3 + Math.random() * 3.5 });
    }
  }


  // ---------- the clock ----------

  function update(dt) {
    now += dt;
    shake = Math.max(0, shake - dt * 24);
    flash = Math.max(0, flash - dt * 5);
    weather(dt); camera(dt);
    popTick(dt); flyTick(dt);
    if (!idleGift && S.phase === "over" && lives <= 0 && ui.state === "idle" && now - lastInput > CARE.idleSecs && S.wait > CARE.idleSecs) {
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
      p.x += (p.vx - S.speed * 0.5) * dt; p.y += p.vy * dt;
      if (p.kind === "kernel" && p.y > FEET && p.vy > 0) { p.y = FEET; p.vy *= -0.35; p.vx *= 0.6; }
      if (p.life > p.max) particles.splice(j, 1);
    }
    slotTick(dt);
    slotDom();
    if (S.freeze > 0) { S.freeze -= dt; return; }       // a beat of stillness on impact
    if (S.phase === "intro") return;
    if (S.phase === "over") {
      S.wait += dt;
      if (S.rw < 1) {
        S.rw = Math.min(1, S.rw + dt / 0.6);
        var back = 1 - Math.pow(1 - S.rw, 3);
        S.dist = S.rewindFrom * (1 - back);
        S.y = lerp(FLOOR, FEET - 9, back) - Math.sin(Math.PI * back) * 130;
        S.spin -= dt * 12;
        if (S.rw >= 1) { S.spin = -0.5; S.sq = 1; tone(330, 0.08, "sine", 0.06); }
      }
      S.sq = Math.max(0, S.sq - dt * 6);
      return;
    }
    if (S.phase === "dead") {
      S.wait += dt;
      S.speed *= Math.max(0, 1 - dt * 5);
      S.dist += S.speed * dt;
      if (S.y < FLOOR) {
        S.vy = Math.min(S.vy + GRAV * dt, 700); S.y += S.vy * dt; S.ang += S.av * dt;
        if (S.y >= FLOOR) {
          if (!S.landed) { S.landed = now; thud(0.3); dust(BX, FEET, 10); divot(BX, FEET, 12); }
          S.y = FLOOR;
          if (S.vy > 130) { S.vy *= -(0.28 + Math.random() * 0.24); S.av = (Math.random() - 0.35) * 22; S.y -= 0.5; dust(BX, FEET, 3); }      // it never comes up the way you expect
          else S.vy = 0;
        }
      } else if (!S.landed) S.landed = now;
      if (S.landed && (now - S.landed > 0.6 || (S.vy === 0 && now - S.landed > 0.3))) { S.spin = S.ang; finish(); return; }
      flesh(dt);
      return;
    }

    // in the air
    if (S.back) { rewindTick(dt); return; }
    var raw = dt;
    S.pace = lerp(S.pace || 1, S.slowmo > 0.25 ? PW.pace : 1, Math.min(1, raw * 9));
    if (S.slowmo > 0) S.slowmo -= raw;
    if (S.slowT > 0) { S.slowT -= dt; dt *= 0.45; } else dt *= S.pace;     // time stretches on a big hit, and in slow motion
    S.t += dt;
    S.sq = Math.max(0, S.sq - raw * 6);
    S.safe = Math.max(0, S.safe - dt);
    S.ySum += S.y * dt;
    if (S.dreamAt && S.dreaming <= 0 && S.t >= S.dreamAt) {
      S.dreamAt = 0;
      S.dreaming = 10;
      S.dreamNem = nem;
      if (nem !== "W") S.crows = [];
      S.refs = [];
      for (var d = 0; d < S.obs.length; d++) S.obs[d].dream = true;
      [262, 330, 392, 523].forEach(function (f, n) { tone(f, 2.4, "sine", 0.035, 0, n * 0.12); });   // a soft chord, and nothing said
    }
    if (S.dreaming > 0) {
      S.dreaming -= raw;
      S.safe = Math.max(S.safe, S.dreaming > 0 ? 0.3 : 1.2);   // nothing can touch the ball, and a moment of grace after
      S.crowAt = Math.max(S.crowAt, S.t + 3);
      if (S.dreamNem === "W" && S.dreaming > 1 && Math.random() < raw * 1.3) S.crows.push({ x: S.dist + VW + 60, y: 70 + Math.random() * (GY - 200), vx: -140, vy: 0, g: 0 });
      S.kwave -= S.speed * dt;
      if (S.kwave <= 0) { S.kwave = 70; S.kernels.push({ x: S.dist + VW + 30, y: 210 + Math.sin(S.t * 1.6) * 70, got: false, ph: 0 }); }
    }
    S.flow = 210 - 30 * (S.rookie || 0) + Math.min(150, S.t * 3.2);
    S.rush *= Math.exp(-RUSH.fade * dt); S.speed = S.flow + S.rush;
    if (S.lock > 0) S.lock -= raw;
    if (S.vortex > 0) S.vortex -= raw;
    if (S.burn > 0) S.burn -= raw;
    if (S.wave) waveTick(dt);
    S.beatT -= dt;                                        // a drumline that quickens with the ball
    if (S.beatT <= 0) {
      S.beatT += BEAT * 2 * 210 / Math.max(210, S.speed - (S.superT > 0 ? SUPER.speed : 0));
      S.beatN += 1;
      drumline(S.beatN, BEAT * 2 * 210 / Math.max(210, S.speed), S.hotT > 0 ? S.hot : 0, S.q > 0 || S.mo > 0.45 ? 1 : 0);
    }
    if (Math.floor(S.t / QUARTER.secs) > S.q) { S.q += 1; endQuarter(S.q); }
    if (rival && !S.beatRival && S.base <= rival && S.pts > rival) {          // past the score on the challenge link, on the punt that passes it
      S.beatRival = true;
      call("CHALLENGE BEATEN");
      sfx.gate(); fireworks(); burst(BX, S.y, 30);
    }
    if (S.superT > 0) {
      S.superT -= raw; if (S.superT <= 0) S.fire = false;
      S.speed += SUPER.speed * clamp(S.superT / 1.2, 0, 1);       // full tilt, easing off over the last second
      S.safe = Math.max(S.safe, 1.2);
      shake = Math.max(shake, 2.2);
    }
    var dive = (diving || !!S.home) && S.dreaming <= 0;
    if (dive) { S.dove = true; S.diveAt = now; if (S.lock > 0 && !S.home) S.home = lockOn(); }
    if (S.home && (S.home.down || S.obs.indexOf(S.home) < 0)) S.home = null;
    if (!S.home) S.dist += S.speed * dt;
    S.floating = held && !dive && S.vy > 0 && S.floatLeft > 0;   // holding after a tap: the ball hangs, for a moment
    if (S.floating) S.floatLeft -= dt;
    var air = 1 + 0.06 * wx.rain - 0.1 * wx.snow;                  // a wet ball is heavy, and cold air holds one up
    var weight = S.dreaming > 0 ? 0.45 : dive ? 3 : S.floating ? 0.22 : air;
    if (dive && S.vy < 0) S.vy = 0;                              // a dive cuts the climb short, there and then, so it can be timed
    if (S.burn > 0 && !dive) S.vy = lerp(S.vy, held ? -330 : 210, Math.min(1, dt * 7));       // the afterburner flies: hold to climb, let go to sink
    else S.vy = Math.min(S.vy + GRAV * weight * dt, S.dreaming > 0 ? 300 : dive ? 980 : S.floating ? 110 : 640);
    S.inGust = false;
    for (var gi = S.gusts.length - 1; gi >= 0; gi--) {             // an updraft carries it, unless it is diving through
      var gu = S.gusts[gi], gin = S.dist + BX - gu.x;
      if (gin > gu.w + BX + 200) { S.gusts.splice(gi, 1); continue; }
      if (gin > 0 && gin < gu.w && !dive) { S.inGust = true; S.vy = Math.max(-300, S.vy - 3300 * Math.sin(Math.PI * gin / gu.w) * dt); S.floatLeft = floatFor(); if (!gu.on) { gu.on = true; tone(300, 0.5, "sine", 0.05, 900); } }
    }
    if (S.home) homeIn(dt); else S.y += S.vy * dt;
    if (S.burn > 0 && S.y > FLOOR - 16) { S.y = FLOOR - 16; S.vy = Math.min(S.vy, 0); }
    S.tapeT = (S.tapeT || 0) + dt;
    if (S.tapeT >= 1 / 60) { S.tapeT = 0; S.tape.push({ d: S.dist, y: S.y, a: S.ang }); if (S.tape.length > PW.tape * 60) S.tape.shift(); }
    // The ball points where it is going, like a spiral, and a knock sets it tumbling until the air brings it round again.
    var nose = Math.atan2(S.vy, S.speed * 1.7), off = nose - S.ang; off -= Math.PI * Math.round(off / Math.PI);        // either end will do
    S.av += (off * 90 - S.av * 6) * dt; S.ang += S.av * dt;
    if (S.y < R + 2) { S.y = R + 2; S.vy = Math.max(S.vy, 0); }
    S.trailT += raw;
    if (S.trailT >= 1 / 61) { S.trailT = 0; S.trail.push({ x: S.dist, y: S.y }); if (S.trail.length > 16) S.trail.shift(); }
    if (S.hotT > 0 && !CALM && Math.random() < raw * 22 * S.hot) particles.push({ kind: "ember", x: BX - 4, y: S.y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 70, life: 0, max: 0.35 + Math.random() * 0.45, size: 1.4 + Math.random() * 2.2 });
    addPts(POINTS.second * (S.slowmo > 0 ? raw : dt) * (1 + S.rush / RUSH.top), "air");          // up to double at full speed
    var sn = spinsFor(S.pts - S.base);
    if (sn > (S.spinN || 0)) {                             // a segment of the meter just filled: a spin for the machine
      S.spinN = sn; S.spinAt = now;
    }
    setText(scoreEl, Math.floor(S.pts).toLocaleString("en-US"));

    if (S.nextX - S.dist < VW + 120) spawn();
    flesh(dt);
    var bx = S.dist + BX, by = S.y, hit = "", killer = null, i;

    for (i = S.obs.length - 1; i >= 0; i--) {
      var o = S.obs[i], mid = o.x + o.w / 2, crest, hitWas = hit;
      if (o.blitz && !o.called && o.x - bx < 520 && S.dreaming <= 0) {
        o.called = true;
        tone(1900, 0.09, "square", 0.05); tone(1900, 0.2, "square", 0.05, 0, 0.13);
      }
      if (o.x + o.w - S.dist < -640) { S.obs.splice(i, 1); continue; }
      if (o.down) continue;                             // flattened: nothing left to hit
      if (o.dream && S.dreamNem !== { wall: "C", jump: "R", cam: "M", bench: "H", gate: "P" }[o.kind]) {
        // in a dream everything sinks out of the way, except the nemesis, which stays as a ghost
        if (o.kind === "jump") o.st = 2;
        else if (o.kind === "cam") o.hi *= Math.max(0, 1 - raw * 2.6);
        else { o.bot += (BASE + 20 - o.bot) * Math.min(1, raw * 2.6); if (o.tip !== undefined) o.tip += (BASE + 20 - o.tip) * Math.min(1, raw * 2.6); }
      }
      if (o.kind === "jump") {
        // he crouches as the ball comes, then leaves his feet so that the top of the jump meets it
        var rise = Math.sqrt(2 * o.apex / 1500);
        if (o.st === 0 && !o.crouchAt && mid - bx < S.speed * (rise + 0.2) + 12) o.crouchAt = now;
        if (o.st === 0 && mid - bx < S.speed * rise + 12) { o.st = 1; o.jv = Math.sqrt(2 * 1500 * o.apex); }
        if (o.st === 1) { o.jy += o.jv * dt; o.jv -= 1500 * dt; if (o.jy <= 0) { o.jy = 0; o.st = 2; dust(mid - S.dist, FEET, 5); } }
        crest = FEET - o.jy - MAN;
        if (touches(o, bx, by)) hit = "Picked off by the returner";
      } else if (o.kind === "cam") {
        o.jy = o.hi * (0.5 - 0.5 * Math.cos(now * o.sp + o.ph));
        crest = CAM.low - o.jy - CAM.h / 2;
        if (touches(o, bx, by)) hit = "Hit the sky cam";
      } else if (o.kind === "gate") {
        crest = o.bot - 3;
        if (touches(o, bx, by)) hit = "Doinked off the upright";
        if (!o.judged && bx > mid) { o.judged = true; o.good = by > o.tip && by < o.bot; }   // between the uprights, over the bar
      } else {
        crest = o.bot;
        if (touches(o, bx, by)) hit = o.kind === "bench" ? "Landed on the bench" : "Hit the camera tower";
      }
      if (S.superT > 0 && hit !== hitWas) {             // a super punt goes straight through whatever it meets
        hit = hitWas;
        S.smashed += 1; S.smashRun = (S.smashRun || 0) + 1;
        addPts(SUPER.smash + 10 * Math.min(4, S.smashRun - 1), "trucks");
        burst(o.x + o.w / 2 - S.dist, Math.min(by, BASE - 20), 16);
        dust(o.x + o.w / 2 - S.dist, by, 8);
        shake = Math.max(shake, 8); cam.kick = Math.max(cam.kick, 0.03);
        thud(0.5); tone(NOTES[Math.min(S.smashRun, 9)], 0.16, "triangle", 0.1);
        if (o.kind === "gate") S.obs.splice(i, 1);
        else { o.down = true; o.downAt = now; o.passed = true; fling(o, 700, false); S.bodies[S.bodies.length - 1].vx = S.speed + 120; }
        continue;
      }
      if (hit !== hitWas && canTruck(o, by, crest, dt)) { hit = hitWas; truck(o); by = S.y; continue; }
      if (hit !== hitWas) killer = o;                    // remembered, so whoever stopped the punt can enjoy it
      if (bx > o.x - R && bx < o.x + o.w + R) {
        var room = crest - by - R;
        if (room > 0 && room < 13 && (o.slow || 0) < 0.3) { o.slow = (o.slow || 0) + raw; }
      }
      if (!o.passed && bx > o.x + o.w + R) {
        o.passed = true; S.dropRun = 0;
        if (o.slow) {
          S.closeRun += 1;
          var pay = Math.min(6, 1 + S.closeRun);
          addPts(POINTS.close * Math.min(5, S.closeRun), "close"); S.closes += 1; momentum(MO.close);
          S.got += pay;
          fillCob(pay);
          sfx.note(Math.min(10, 4 + S.closeRun));
          kernEl.textContent = (bank + S.got).toLocaleString("en-US");
        } else S.closeRun = 0;
        if (o.kind === "gate" && o.good) {
          S.got += 5; S.gates += 1;
          addPts(POINTS.uprights, "kicks");
          sfx.gate(); shake = 6; momentum(MO.kick);
          burst(BX, S.y, 24);
          fillCob(5);
          kernEl.textContent = (bank + S.got).toLocaleString("en-US");
        }
      }
    }
    for (i = S.kernels.length - 1; i >= 0; i--) {
      var kn = S.kernels[i];
      if (kn.x - S.dist < -40) { if (!kn.got && !kn.spin && !kn.free) { S.combo = 0; if (kn.big) S.bigSeen += 1; } S.kernels.splice(i, 1); continue; }
      if (S.vortex > 0 && !kn.got) {                    // the vortex: corn swings round the ball as it is drawn in
        var mdx = bx - kn.x, mdy = by - kn.y, md = Math.sqrt(mdx * mdx + mdy * mdy);
        if (md < PW.pull) { var mp = Math.min(1, dt * (2.5 + 900 / (md + 60))), turn = 260 * dt * (1 - md / PW.pull); kn.x += mdx * mp - mdy / (md + 1) * turn; kn.y += mdy * mp + mdx / (md + 1) * turn; }
      }
      if (!kn.got && (kn.x - bx) * (kn.x - bx) + (kn.y - by) * (kn.y - by) < (ballId === "gold" ? 1764 : 576)) {
        if (kn.spin) {                                  // a golden ear: a spin, there and then
          kn.got = true; goldSpin(); S.goldEars = (S.goldEars || 0) + 1;
          call("GOLDEN SPIN");
          sfx.gate(); burst(BX, kn.y, 18); buzz(30);
          continue;
        }
        kn.got = true; S.got += kn.big ? 5 : 1;
        addPts(kn.big ? POINTS.bigKernel : POINTS.kernel, "kernels"); if (kn.big) S.bigs += 1;
        momentum(kn.big ? MO.big : MO.corn);
        if (kn.big) { S.bigSeen += 1; S.bigTaken += 1; }
        S.combo += 1;
        sfx.note(S.combo);
        buzz(8);
        if (kn.big) burst(BX, kn.y, 6);
        fillCob(kn.big ? 5 : 1);
        kernEl.textContent = (bank + S.got).toLocaleString("en-US");
      }
    }
    for (i = S.helmets.length - 1; i >= 0; i--) {
      var hm = S.helmets[i];
      if (hm.x - S.dist < -40) { S.helmets.splice(i, 1); continue; }
      if (!hm.gone && (hm.x - bx) * (hm.x - bx) + (hm.y - by) * (hm.y - by) < 34 * 34) {
        S.helmets.forEach(function (h2) { if (h2.pair === hm.pair) h2.gone = now; });
        S.powAt = now; S.powC = TINT[hm.kind]; S.caught = (S.caught || 0) + 1;
        if (gain(hm.kind)) S.steppedAt = now; else addPts(25);                      // no room: points instead
        burst(BX, S.y, 10); sfx.power();
      }
    }
    S.highT = S.y < 150 ? S.highT + raw : Math.max(0, S.highT - raw * 2);
    if (S.dreaming <= 0 && S.highT > 1.6) {
      S.highT = -1.5;
      S.crows.push({ x: S.dist + VW + 260, y: clamp(S.y + (Math.random() - 0.5) * 30, 30, 170), vx: -250, vy: 0, g: 0, punt: true });
    }
    if (S.dreaming <= 0 && S.t > S.puntAt) {
      S.puntAt = S.t + 6 + Math.random() * 4;
      var apex = 80 + Math.random() * 190, up = Math.sqrt(2 * 420 * (BASE - 60 - apex));
      S.crows.push({ x: S.dist + VW + 200, y: BASE - 60, vx: -150 - Math.random() * 60, vy: -up, g: 420, punt: true });
    }
    // referees: each one winds up as the ball comes near and throws his flag up at it
    for (i = S.refs.length - 1; i >= 0; i--) {
      var rf = S.refs[i], gap = rf.x - bx;
      if (gap < -200) { S.refs.splice(i, 1); continue; }
      if (rf.st === 0 && gap < 330 && S.dreaming <= 0) rf.st = 1;
      if (rf.st === 1) {
        rf.wind += dt;
        if (rf.wind >= 0.28) {
          rf.st = 2;
          var peak = 110 + Math.random() * 190, lift = Math.sqrt(2 * 900 * (BASE - 44 - peak)), air = lift / 900;
          S.crows.push({ x: rf.x - 8, y: BASE - 44, vx: clamp(-(gap - S.speed * air) / air, -280, -30), vy: -lift, g: 900 });
          tone(620, 0.07, "square", 0.04);
        }
      }
    }
    for (i = S.crows.length - 1; i >= 0; i--) {
      var cr = S.crows[i];
      cr.vy += cr.g * dt;
      cr.x += cr.vx * dt; cr.y += cr.vy * dt;
      if (cr.y > FEET + 4) { dust(cr.x - S.dist, FEET, 3); S.crows.splice(i, 1); continue; }     // it lands on the grass
      if (cr.x - S.dist < -60) { S.crows.splice(i, 1); continue; }
      if ((cr.x - bx) * (cr.x - bx) + (cr.y - by) * (cr.y - by) < 20 * 20) { hit = cr.punt ? "Hit by their punt" : "Flag on the play"; killer = null; }
    }
    if (!S.passedLong && S.bestWas > 2 && S.dist > bestDist) S.passedLong = true;   // past the longest-hang line
    if (!S.passedBest && S.bestPtsWas > 0 && S.pts > S.bestPtsWas) {
      S.passedBest = true;
      sfx.gate(); burst(BX, S.y, 30); shake = 6;
      fireworks();
      S.bestGold = S.base < S.bestPtsWas;                  // only the punt that began below the old best earns the golden spin; it is banked when the punt lands
      call("NEW BEST");
    }
    if (S.hotT > 0 && !S.fire) { S.hotT -= raw; if (S.hotT <= 0) { S.hot = 0; S.heat = 0; S.fired = false; } }
    drillTick();
    var lay = openGoal(bx);                              // corn leads down into the gold as an open goal line comes up
    if (S.laid < lay && goalX(lay) - S.dist < VW + 260) {
      S.laid = lay;
      for (i = 0; i < 6; i++) S.kernels.push({ x: goalX(lay) - 215 + i * 28, y: lerp(210, FLOOR - 16, i * i / 25), got: false, ph: i, free: true });
    }
    if (S.y > FLOOR) {
      S.y = FLOOR;
      if (pinned(bx)) hit = "";
      else if (S.skid && now < S.skid) S.vy = 0;                                            // on the grass, with a moment left to kick it
      else if (!S.skid && !hit && S.safe <= 0 && !(goalAhead(bx) > 0 && bx - goalX(goalAhead(bx) - 1) < PIN.cycle - PIN.field)) {
        S.skidAt = now; S.skid = now + DROP.late * dropEase(); S.skidV = S.vy; S.vy = 0; S.sq = 1; dust(BX, FEET, 5); divot(BX, FEET, 5); thud(0.2);
      } else { hit = "Downed"; killer = null; }
    }
    if (hit && S.safe > 0) {                            // just saved: nothing can touch it for a moment
      if (hit === "Downed") { S.vy = TAP; S.skid = 0; }
    } else if (hit && hasRewind()) {                    // taken back
      rewind();
    } else if (hit) {
      var behind = bx - goalX(goalAhead(bx) - 1);        // past a goal line, and still in the end zones
      S.killer = killer; die(hit === "Downed" && goalAhead(bx) > 0 && behind < PIN.cycle - PIN.field ? "Touchback" : hit);
    }
  }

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
  function fillAt(dx, dy) { ctx.save(); ctx.translate(dx, dy); ctx.fill(); ctx.restore(); }

  // ---- people. Built from a few joints, lit from above: no outlines. The ground is at 0, a standing man is 60 tall
  // (MAN), and he faces right; `dir` -1 turns him round.
  function limb(ax, ay, bx, by, cx, cy, w, col, lit) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.stroke();
    if (!lit) return;
    ctx.strokeStyle = lit; ctx.lineWidth = w * 0.3;
    ctx.beginPath(); ctx.moveTo(ax + w * 0.22, ay); ctx.lineTo(bx + w * 0.22, by); ctx.lineTo(cx + w * 0.18, cy); ctx.stroke();
  }
  var POSE = {                                         // hip, neck, then knee and foot, elbow and hand: near side first
    stand: { hip: [0, -28], neck: [2, -46], nk: [3, -15], nf: [2, -1], fk: [-3, -15], ff: [-6, -1], ne: [4, -36], nh: [9, -28], fe: [-4, -36], fh: [-1, -27] },
    ready: { hip: [-3, -24], neck: [4, -42], nk: [6, -15], nf: [3, -1], fk: [-6, -13], ff: [-10, -1], ne: [10, -34], nh: [17, -40], fe: [6, -32], fh: [14, -36] },
    leap: { hip: [0, -28], neck: [1, -46], nk: [5, -17], nf: [-2, -7], fk: [-3, -15], ff: [-10, -5], ne: [6, -57], nh: [6, -70], fe: [-4, -57], fh: [-2, -70] },
    kick: { hip: [0, -30], neck: [-5, -47], nk: [13, -36], nf: [25, -47], fk: [-1, -15], ff: [-2, -1], ne: [-13, -40], nh: [-20, -46], fe: [5, -42], fh: [14, -40] }
  };
  function runPose(ph) {
    var a = Math.sin(ph), b = Math.cos(ph);
    return { hip: [0, -28], neck: [6, -45], nk: [6 * a + 4, -16 - 3 * b], nf: [11 * a - 3, -3 - Math.max(0, b) * 10], fk: [-6 * a + 4, -16 + 3 * b], ff: [-11 * a - 3, -3 - Math.max(0, -b) * 10],
             ne: [1 - 6 * a, -36], nh: [7 - 9 * a, -31], fe: [3 + 6 * a, -36], fh: [9 + 9 * a, -31] };
  }
  function athlete(p, k, num) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    limb(p.neck[0] - 1, p.neck[1] + 5, p.fe[0], p.fe[1], p.fh[0], p.fh[1], 5, k.shade);                  // the far side, in shadow
    limb(p.hip[0] - 1, p.hip[1], p.fk[0], p.fk[1], p.ff[0], p.ff[1], 6.4, k.pantShade);
    ctx.strokeStyle = "#0A0A0A"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(p.ff[0] - 1, p.ff[1] - 0.6); ctx.lineTo(p.ff[0] + 4, p.ff[1] - 0.4); ctx.stroke();
    limb(p.hip[0] + 1, p.hip[1], p.nk[0], p.nk[1], p.nf[0], p.nf[1], 7, k.pants, k.pantLit);             // the near leg: pants, sock, shoe
    ctx.strokeStyle = k.sock; ctx.lineWidth = 5.4;
    ctx.beginPath(); ctx.moveTo(lerp(p.nk[0], p.nf[0], 0.45), lerp(p.nk[1], p.nf[1], 0.45)); ctx.lineTo(p.nf[0], p.nf[1] - 1); ctx.stroke();
    ctx.strokeStyle = "#0A0A0A"; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(p.nf[0] - 1, p.nf[1] - 0.6); ctx.lineTo(p.nf[0] + 4.5, p.nf[1] - 0.4); ctx.stroke();
    var a = Math.atan2(p.neck[0] - p.hip[0], p.hip[1] - p.neck[1]);
    ctx.save(); ctx.translate(p.hip[0], p.hip[1]); ctx.rotate(a);                                        // the trunk: narrow waist, wide pads
    ctx.fillStyle = k.jersey;
    ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(-6, -9); ctx.quadraticCurveTo(-10.5, -13, -9, -18); ctx.quadraticCurveTo(-4, -22, 3, -21);
    ctx.quadraticCurveTo(10, -20, 9.5, -14.5); ctx.quadraticCurveTo(6.5, -11, 5.8, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = k.jerseyLit;
    ctx.beginPath(); ctx.moveTo(-8, -18.4); ctx.quadraticCurveTo(-3, -22, 3, -21); ctx.quadraticCurveTo(9, -20, 9.6, -15.5); ctx.quadraticCurveTo(1, -19.6, -8, -18.4); ctx.fill();
    ctx.fillStyle = k.belt; ctx.fillRect(-5.2, 0.2, 11, 2);
    ctx.save(); ctx.scale(k.dir, 1); ctx.fillStyle = k.number; ctx.font = "700 10px " + DISPLAY; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(num, 0, -9.5); ctx.restore();
    ctx.restore();
    var hx = p.neck[0] + 1.5, hy = p.neck[1] - 7;                                                        // the helmet: shell, stripe, dark opening, cage
    ctx.fillStyle = "#0C0C0E"; ctx.beginPath(); ctx.ellipse(hx + 3, hy + 1.5, 5, 5.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.helmet;
    ctx.beginPath(); ctx.moveTo(hx + 7.4, hy - 1.4); ctx.quadraticCurveTo(hx + 6.4, hy - 8, hx - 0.4, hy - 8); ctx.quadraticCurveTo(hx - 8.2, hy - 7.6, hx - 8, hy + 0.6);
    ctx.quadraticCurveTo(hx - 7.6, hy + 5.6, hx - 3, hy + 6.4); ctx.lineTo(hx + 0.6, hy + 5.6); ctx.quadraticCurveTo(hx + 1.4, hy - 0.6, hx + 7.4, hy - 1.4); ctx.fill();
    ctx.strokeStyle = k.stripe; ctx.lineWidth = 1.9; ctx.beginPath(); ctx.arc(hx - 0.4, hy, 7, -Math.PI * 0.92, -Math.PI * 0.16); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(hx - 0.6, hy - 0.2, 5.2, -Math.PI * 0.72, -Math.PI * 0.4); ctx.stroke();
    ctx.strokeStyle = k.mask; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(hx + 7, hy - 0.8); ctx.quadraticCurveTo(hx + 9.8, hy + 2.4, hx + 7.4, hy + 6.4); ctx.lineTo(hx + 1.4, hy + 5.4); ctx.moveTo(hx + 8.6, hy + 2.8); ctx.lineTo(hx + 1.8, hy + 2.4); ctx.stroke();
    limb(p.neck[0] + 1, p.neck[1] + 5, p.ne[0], p.ne[1], p.nh[0], p.nh[1], 5.6, k.jersey, k.jerseyLit);   // the near arm, over everything
    ctx.fillStyle = k.glove; ctx.beginPath(); ctx.arc(p.nh[0], p.nh[1], 2.7, 0, Math.PI * 2); ctx.arc(p.fh[0], p.fh[1], 2.4, 0, Math.PI * 2); ctx.fill();
  }
  function footShadow(x, w) {                          // four banks of lights: one dark shadow under him, and two long faint ones
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x - w * 1.5, FEET - 3, w * 1.7, 2.4, 0.13, 0, Math.PI * 2); ctx.ellipse(x + w * 1.5, FEET - 3, w * 1.7, 2.4, -0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.ellipse(x, FEET + 1, w, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  function player(x, y, k, pose, num) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k.dir, 1);
    athlete(pose || POSE.stand, k, num || "4");
    ctx.restore();
  }
  var HOME = { dir: 1, jersey: "#26262B", jerseyLit: "#85858F", shade: "#131316", pants: GOLD, pantLit: "#FFE88A", pantShade: "#A88400", sock: "#17171A", belt: "#17171A",
               number: GOLD, helmet: GOLD, stripe: "#17171A", mask: "#E4E7EB", glove: GOLD };
  var AWAY = { dir: -1, jersey: "#E4E7EB", jerseyLit: "#FFFFFF", shade: "#9BA3AD", pants: "#C9CED5", pantLit: "#F4F6F8", pantShade: "#8E97A2", sock: "#8A1F1F", belt: "#8A1F1F",
               number: "#8A1F1F", helmet: "#9E2424", stripe: "#FFFFFF", mask: "#DADDE2", glove: "#8A1F1F" };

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
    ear(1.09); c.fillStyle = "#1A1200"; c.fill();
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
      g = c.createLinearGradient(0, 4, 0, 25); g.addColorStop(0, h[1]); g.addColorStop(1, h[2]); c.fillStyle = g; c.strokeStyle = "#1A1200"; c.lineWidth = 1;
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

  // The night. Each quarter brings the next one, and each game starts one further on: a sunset, a clear night, rain, snow.
  // Overtime is a blackout, with the crowd's phones lit. `wx` holds how much of each there is, so one runs into the next.
  var SCENES = ["sunset", "clear", "rain", "snow"], wx = { rain: 0, snow: 0, black: 0 }, sceneBase = 0, drops = [];
  (function () { for (var i = 0; i < 150; i++) drops.push({ x: Math.random(), y: Math.random(), z: 0.4 + 0.6 * Math.random(), p: Math.random() * 6 }); })();
  function sceneNow() { return SCENES[(sceneBase + (S.q || 0)) % SCENES.length]; }
  function weather(dt) {
    var sc = sceneNow(), ot = S.phase === "play" && S.q >= 4, k = Math.min(1, dt * 0.9);
    wx.rain = lerp(wx.rain, sc === "rain" ? 1 : 0, k); wx.snow = lerp(wx.snow, sc === "snow" ? 1 : 0, k); wx.black = lerp(wx.black, ot ? 1 : 0, k);
    tod = lerp(tod, sc === "sunset" ? clamp(S.t / QUARTER.secs, 0, 1) * 1.1 : 2, k);
  }
  function sky() {
    var t = Math.round(clamp(tod / 2, 0, 1) * 30) / 30, key = "sky" + t, g = grads[key], i;
    if (!g) {
      g = gradKeep(key, ctx.createLinearGradient(0, 0, 0, 230));
      g.addColorStop(0, mix("#1A1F4A", "#03050B", t)); g.addColorStop(0.4, mix("#5B3466", "#081024", t)); g.addColorStop(0.75, mix("#E0683C", "#13213F", t)); g.addColorStop(1, mix("#FFB347", "#24365A", t));
    }
    ctx.fillStyle = g; ctx.fillRect(-20, -20, VW + 40, VH + 40);
    var clouds = Math.max(wx.rain, wx.snow);
    if (clouds < 0.95) {
      ctx.fillStyle = "#fff";
      for (i = 0; i < stars.length; i++) {
        ctx.globalAlpha = (0.08 + 0.75 * t) * (0.55 + 0.45 * Math.sin(now * 1.4 + stars[i].p)) * (1 - clouds);
        ctx.fillRect(((stars[i].x * VW * 1.2 - S.dist * 0.01) % (VW * 1.2) + VW * 1.2) % (VW * 1.2), stars[i].y * 420, stars[i].r, stars[i].r);
      }
      ctx.globalAlpha = 1;
    }
    if (clouds > 0.02) {                               // low cloud, lit from below by the stadium
      var cg = grads.cloud;
      if (!cg) { cg = gradKeep("cloud", ctx.createLinearGradient(0, 0, 0, 230)); cg.addColorStop(0, "rgba(30,36,50,.9)"); cg.addColorStop(1, "rgba(120,132,158,.75)"); }
      ctx.globalAlpha = clouds; ctx.fillStyle = cg; ctx.fillRect(-20, -20, VW + 40, 270); ctx.globalAlpha = 1;
    }
  }
  // what falls between the camera and the play
  function falling() {
    var i, d, x, y;
    if (wx.rain > 0.03) {
      ctx.strokeStyle = "rgba(205,220,255," + (0.34 * wx.rain).toFixed(2) + ")"; ctx.lineWidth = 1.1; ctx.beginPath();
      for (i = 0; i < drops.length; i++) {
        d = drops[i]; y = ((d.y + now * 1.9 * d.z) % 1) * (VH + 40) - 20; x = ((d.x * VW * 1.4 - y * 0.24 - S.dist * d.z * 0.5) % (VW * 1.4) + VW * 1.4) % (VW * 1.4) - VW * 0.1;
        ctx.moveTo(x, y); ctx.lineTo(x + 5 * d.z, y - 24 * d.z);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(220,232,255," + (0.4 * wx.rain).toFixed(2) + ")"; ctx.beginPath();                  // and where it lands
      for (i = 0; i < 34; i++) { var b = Math.floor(now * 7 + i * 0.29), sx = dice(b * 1.7 + i * 11) * VW, sy = lerp(TOP + 8, VH, dice(b * 2.3 + i * 5)), sr = 5 * depth(sy); ctx.moveTo(sx + sr, sy); ctx.ellipse(sx, sy, sr, sr * 0.34, 0, 0, Math.PI * 2); }
      ctx.stroke();
    }
    if (wx.snow > 0.03) {
      ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.85 * wx.snow; ctx.beginPath();
      for (i = 0; i < drops.length; i++) {
        d = drops[i]; y = ((d.y + now * 0.13 * d.z) % 1) * (VH + 20) - 10; x = ((d.x * VW * 1.2 + Math.sin(now * 0.9 + d.p) * 16 - S.dist * d.z * 0.4) % (VW * 1.2) + VW * 1.2) % (VW * 1.2) - VW * 0.1;
        ctx.moveTo(x + 2.3 * d.z, y); ctx.arc(x, y, 2.3 * d.z, 0, Math.PI * 2);
      }
      ctx.fill(); ctx.globalAlpha = 1;
    }
  }

  // The stands, full and striped black and gold section by section. A stretch of them is painted once onto a canvas of its
  // own and slid past, and painted again only when something is built. What "Build your stadium" buys is part of it:
  // more rows in the upper deck, a press box, more lights, and pennants on a finished stadium.
  var STAND = { w: 960, wall: 15, low: 17, canvas: null, key: "" };
  function dice(n) { var v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }
  function crowdRows(c, from, rows, h0, h1, seed, dim) {        // rows of people from the bottom up; returns the top
    var y = from;
    for (var r = 0; r < rows; r++) {
      var h = lerp(h0, h1, r / Math.max(1, rows - 1)), step = h * 0.86, n = Math.floor(STAND.w / step), light = (0.62 + 0.38 * r / rows) * dim;
      step = STAND.w / n;
      y -= h;
      c.fillStyle = "#08090B"; c.fillRect(0, y, STAND.w, h + 0.5);
      for (var i = 0; i < n; i++) {
        var x = i * step, sec = Math.floor(x / 60), into = x - sec * 60, d = dice(i * 3.1 + r * 57.3 + seed);
        if (into < 3.6) { if (r % 2) { c.fillStyle = "rgba(150,155,165," + (0.32 * light).toFixed(2) + ")"; c.fillRect(x, y + h * 0.5, step, h * 0.35); } continue; }     // the aisles
        if (d < 0.035) continue;
        var gold = sec % 2 === 0, odd = dice(i * 7.7 + r * 13.9 + seed), v = light * (0.68 + 0.5 * d), a, b, e;
        if (odd > 0.965) { a = b = e = 205; } else if (gold) { a = 250; b = 196; e = 18; } else { a = 46; b = 47; e = 54; }
        c.fillStyle = "rgb(" + Math.min(255, a * v | 0) + "," + Math.min(255, b * v | 0) + "," + Math.min(255, e * v | 0) + ")";
        var jx = (dice(i * 5.9 + r * 3.3 + seed) - 0.5) * step * 0.34, jy = (dice(i * 2.3 + r * 9.1 + seed) - 0.5) * h * 0.4; x += jx; y += jy;
        c.beginPath(); c.ellipse(x + step * 0.5, y + h * 0.78, step * 0.47, h * 0.46, 0, 0, Math.PI * 2); c.fill();
        if (d > 0.86) { c.fillRect(x + step * 0.02, y - h * 0.12, step * 0.16, h * 0.7); c.fillRect(x + step * 0.82, y - h * 0.12, step * 0.16, h * 0.7); }      // arms up
        var s = light * (90 + 100 * dice(i + r * 31 + seed));
        c.fillStyle = "rgb(" + (s | 0) + "," + (s * 0.76 | 0) + "," + (s * 0.6 | 0) + ")";
        c.beginPath(); c.arc(x + step * 0.5, y + h * 0.24, step * 0.25, 0, Math.PI * 2); c.fill();
        y -= jy;
      }
    }
    return y;
  }
  function paintStands(lv) {
    var k = canvas.height / VH, el = STAND.canvas || (STAND.canvas = document.createElement("canvas")), c, g, i, j;
    el.width = Math.ceil(STAND.w * k); el.height = Math.ceil(TOP * k);
    c = el.getContext("2d");
    c.setTransform(el.width / STAND.w, 0, 0, k, 0, 0); c.clearRect(0, 0, STAND.w, TOP);
    var top = crowdRows(c, TOP - STAND.wall, STAND.low, 7.4, 5.8, 1, 0.95);
    c.fillStyle = "#050506"; c.fillRect(0, top - 11, STAND.w, 11);                                    // the front of the upper deck, a line of gold light along it
    c.fillStyle = GOLD; c.fillRect(0, top - 7, STAND.w, 2.6);
    g = c.createLinearGradient(0, top - 26, 0, top + 14); g.addColorStop(0, "rgba(255,205,0,0)"); g.addColorStop(0.5, "rgba(255,205,0,.26)"); g.addColorStop(1, "rgba(255,205,0,0)");
    var deck = top - 11;
    top = crowdRows(c, deck, 11 + lv[0] * 3, 5.6, 4.4, 400, 0.85);
    c.fillStyle = g; c.fillRect(0, deck - 15, STAND.w, 40);
    c.fillStyle = "#0B0C0F"; c.fillRect(0, top - 5, STAND.w, 5);                                      // the rim
    c.fillStyle = "#3A3E46"; c.fillRect(0, top - 5, STAND.w, 1);
    if (lv[2]) {                                                                                      // the press box, along the rim
      var pw = 150 + lv[2] * 40, ph = 14 + lv[2] * 4, px = 330 - pw / 2, py = top - 5 - ph;
      c.fillStyle = "#101216"; c.fillRect(px, py, pw, ph);
      c.fillStyle = "#FFE9A8"; for (i = 0; i * 12 + 14 < pw; i++) c.fillRect(px + 6 + i * 12, py + 4, 9, ph - 9);
      c.fillStyle = GOLD; c.fillRect(px, py - 2, pw, 2);
    }
    if (stadium > 1) {                                                                                // a pennant for each thing built in the new stadium
      var n = Math.min(14, built.reduce(function (a, b) { return a + b; }, 0) + (stadium - 2) * 3);
      for (i = 0; i < n; i++) {
        var fx = 40 + i * 66;
        c.fillStyle = "#6B7078"; c.fillRect(fx, top - 24, 1.2, 20);
        c.fillStyle = i % 2 ? GOLD : "#E9EBEE"; c.beginPath(); c.moveTo(fx + 1, top - 24); c.lineTo(fx + 15, top - 20.5); c.lineTo(fx + 1, top - 17); c.closePath(); c.fill();
      }
    }
    g = c.createLinearGradient(0, top, 0, TOP); g.addColorStop(0, "rgba(6,9,18,.45)"); g.addColorStop(0.55, "rgba(6,9,18,.25)"); g.addColorStop(1, "rgba(6,9,18,.42)");      // held back a little, so what is in play stands out
    c.fillStyle = g; c.fillRect(0, top - 5, STAND.w, TOP - top + 5);
    for (i = 0; i < 2; i++) {                                                                         // the lights: more lamps and a taller tower for each level
      var lx = 120 + i * 480, ly = Math.max(34, top - 40 - lv[3] * 9), rows = 2 + lv[3], cols = 6;
      c.fillStyle = "#23262C"; c.fillRect(lx - 2, ly, 4, top - ly); c.fillRect(lx - 24, ly - rows * 6 - 2, 48, rows * 6 + 4);
      c.globalCompositeOperation = "lighter";
      g = c.createRadialGradient(lx, ly - rows * 3, 4, lx, ly - rows * 3, 105 + lv[3] * 15); g.addColorStop(0, "rgba(225,235,255,.75)"); g.addColorStop(0.16, "rgba(190,210,255,.26)"); g.addColorStop(1, "rgba(150,180,255,0)");
      c.fillStyle = g; c.fillRect(lx - 160, ly - 160, 320, 320);
      c.globalCompositeOperation = "source-over";
      c.fillStyle = "#FFFFFF";
      for (j = 0; j < rows * cols; j++) { c.beginPath(); c.arc(lx - 20 + (j % cols) * 8, ly - 3 - Math.floor(j / cols) * 6, 2.3, 0, Math.PI * 2); c.fill(); }
    }
    c.save(); c.globalCompositeOperation = "lighter";                                                 // their beams, fanning down onto the field
    for (i = 0; i < 2; i++) {
      var bx = 120 + i * 480, byy = Math.max(34, top - 40 - lv[3] * 9) - 8;
      for (j = -2; j <= 2; j++) {
        g = c.createLinearGradient(0, byy, 0, TOP); g.addColorStop(0, "rgba(190,212,255,.15)"); g.addColorStop(0.5, "rgba(180,205,255,.05)"); g.addColorStop(1, "rgba(170,200,255,0)");
        c.fillStyle = g; c.beginPath(); c.moveTo(bx - 9 + j * 5, byy); c.lineTo(bx + 9 + j * 5, byy); c.lineTo(bx + 58 + j * 88, TOP); c.lineTo(bx - 58 + j * 88, TOP); c.closePath(); c.fill();
      }
    }
    c.restore();
    c.fillStyle = "#0A0A0C"; c.fillRect(0, TOP - STAND.wall, STAND.w, STAND.wall);                     // the wall round the field
    c.fillStyle = GOLD; c.fillRect(0, TOP - STAND.wall, STAND.w, 1.6);
    STAND.top = top;
  }
  var stadiumLv = [0, 0, 0, 0, 0];                     // what is built, as drawn
  function stadiumBack() {
    if (typeof built === "undefined") return;
    for (var li = 0; li < built.length; li++) stadiumLv[li] = stadium > 1 ? 3 : built[li];
    var lv = stadiumLv, key = lv.join("") + stadium + built.join("") + canvas.height + sized, i;
    if (key !== STAND.key) { STAND.key = key; paintStands(lv); }
    var off = (S.dist * 0.5) % STAND.w, x;
    var joy = Math.max(clamp(1 - (now - cheerAt) / 1.7, 0, 1), S.hotT > 0 ? 0.45 : 0), spark = Math.max(clamp(1 - (now - sparkAt) / 1.6, 0, 1), joy);
    for (x = -off; x < VW; x += STAND.w) ctx.drawImage(STAND.canvas, x, 0, STAND.w, TOP);
    if (joy > 0 && !CALM) {                            // on their feet: the crowd brightens and sways
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.3 * joy;
      for (x = -off; x < VW; x += STAND.w) ctx.drawImage(STAND.canvas, x, -2 - 2 * Math.abs(Math.sin(now * 11)), STAND.w, TOP);
      ctx.restore();
    }
    if (wx.black > 0.02) {                             // the blackout: the stands go dark and the phones come out
      ctx.fillStyle = "rgba(2,3,8," + (0.78 * wx.black).toFixed(2) + ")"; ctx.fillRect(-20, STAND.top - 6, VW + 40, TOP - STAND.top + 6 - STAND.wall);
      ctx.fillStyle = "#FFF6D8";
      for (i = 0; i < 170; i++) {
        var phx = ((dice(i * 3.7) * 1100 - S.dist * 0.5) % 1100 + 1100) % 1100 - 40, phy = lerp(STAND.top + 6, TOP - STAND.wall - 6, dice(i * 9.1));
        if (phx > VW + 10) continue;
        ctx.globalAlpha = wx.black * (0.45 + 0.5 * Math.sin(now * 2 + i)); ctx.fillRect(phx + Math.sin(now * 1.8 + i) * 2.5, phy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#fff";                            // cameras going off in the stands
    for (i = 0; i < (CALM ? 0 : 1 + Math.round(spark * 16)); i++) {
      var beat = Math.floor(now * 9 + i * 0.37), a = dice(beat * 3.3 + i * 17), b = dice(beat * 7.1 + i * 5);
      var cx = a * VW, cy = lerp(STAND.top + 8, TOP - STAND.wall - 8, b), r = 1 + 1.4 * dice(beat + i);
      if (dice(beat + i * 29) < 0.35 + 0.65 * spark) { ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.arc(cx, cy, r * 3.4, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (lv[1]) {                                       // the video board, and it keeps the real score
      var bw = 116 + lv[1] * 18, bh = 44 + lv[1] * 7;
      for (x = 470 - off; x < VW + 40; x += STAND.w) {
        if (x < -bw) continue;
        var by = Math.max(STAND.top - bh - 6, 40);
        ctx.fillStyle = "#15171B"; ctx.fillRect(x + 14, by + bh, 5, STAND.top - by - bh); ctx.fillRect(x + bw - 19, by + bh, 5, STAND.top - by - bh);
        ctx.fillStyle = "#050506"; rr(x, by, bw, bh, 2); ctx.fill(); ctx.fillStyle = GOLD; ctx.fillRect(x, by, bw, 2.4);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "#B9BEC6"; ctx.font = "700 9px " + LABEL; ctx.fillText("ROLL CORN   " + quarterName(S.q || 0), x + bw / 2, by + 12, bw - 8);
        ctx.fillStyle = GOLD; ctx.font = "700 " + (22 + lv[1] * 3) + "px " + DISPLAY; ctx.fillText(Math.floor(S.pts || 0).toLocaleString("en-US"), x + bw / 2, by + bh / 2 + 9, bw - 10);
      }
    }
    if (lv[4]) {                                       // the tunnel the team runs out of, right behind the punter
      var th = 44 + lv[4] * 8, tw = 70 + lv[4] * 8, tx = BX - 74 - S.dist - tw / 2;
      if (tx > -tw - 20) {
        ctx.fillStyle = "#1B1D22"; ctx.beginPath(); ctx.ellipse(tx + tw / 2, TOP + 1, tw / 2, th, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(tx + tw / 2, TOP + 1, tw / 2 - 7, th - 8, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#020203"; ctx.beginPath(); ctx.ellipse(tx + tw / 2, TOP + 1, tw / 2 - 11, th - 13, 0, Math.PI, 0); ctx.fill();
      }
    }
  }

  // The field: 100 yards, an end zone, the next field's end zone, and on. Goal line n is goalX(n). One length of it is
  // painted flat, seen from straight above, and then laid down in perspective a row of the screen at a time.
  var GRASS = { w: 1440, far: 312, near: -95, kx: 2, ky: 1.5, canvas: null, key: "" };
  function paintGrass() {
    var el = GRASS.canvas || (GRASS.canvas = document.createElement("canvas")), c, i, x, five = YARD * 5, deep = GRASS.far - GRASS.near;
    el.width = GRASS.w * GRASS.kx; el.height = Math.round(deep * GRASS.ky);
    c = el.getContext("2d"); c.setTransform(GRASS.kx, 0, 0, GRASS.ky, 0, 0);
    function at(z) { return GRASS.far - z; }           // z: how far behind the line of play
    for (i = 0; i < 20; i++) { c.fillStyle = i % 2 ? "#2C8443" : "#216C35"; c.fillRect(i * five, 0, five, deep); }
    for (i = 0; i < 9; i++) { c.fillStyle = "rgba(0,0,0," + (i % 2 ? 0.07 : 0) + ")"; c.fillRect(0, i * 48, PIN.field, 48); }      // mown both ways
    for (i = 0; i < 16000; i++) {                      // blades, wear and light in the grass
      var r = dice(i * 1.31), q = dice(i * 2.77 + 5), l = dice(i * 0.73 + 9);
      c.fillStyle = l > 0.5 ? "rgba(150,220,120," + (0.05 + 0.13 * l).toFixed(2) + ")" : "rgba(0,22,8," + (0.08 + 0.3 * l).toFixed(2) + ")";
      c.fillRect(r * PIN.field, q * deep, 0.8 + l, 3 + 6 * l);
    }
    c.fillStyle = "#0B0B0E"; c.fillRect(PIN.field, 0, PIN.strip * 2, deep);                                            // the end zones, back to back
    c.save(); c.beginPath(); c.rect(PIN.field, 0, PIN.strip * 2, deep); c.clip();
    c.strokeStyle = "rgba(255,205,0,.10)"; c.lineWidth = 9; c.beginPath();
    for (i = -14; i < 14; i++) { c.moveTo(PIN.field + i * 26, deep); c.lineTo(PIN.field + i * 26 + 330, 0); }
    c.stroke(); c.restore();
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = GOLD; c.font = "700 100px " + DISPLAY;
    ["ROLL", "CORN"].forEach(function (w, k) { c.save(); c.translate(PIN.field + PIN.strip, at(k ? 18 : 186)); c.scale(1.1, k ? 1.05 : 1.75); c.fillText(w, 0, 4, 200); c.restore(); });
    if (markImg.complete && markImg.naturalWidth) { c.globalAlpha = 0.92; c.drawImage(markImg, 600 - 190, at(262) + 125 - 330, 380, 660); c.globalAlpha = 1; }          // midfield
    c.fillStyle = "rgba(255,255,255,.9)";
    for (i = 0; i <= 20; i++) { x = i * five; if (i === 10) { c.fillRect(x - 1.7, 0, 3.4, at(266)); c.fillRect(x - 1.7, at(8), 3.4, deep); } else c.fillRect(x - 1.7, 0, 3.4, deep); }
    for (i = 1; i < 100; i++) if (i % 5) [282, 190, 76, -70].forEach(function (z) { c.fillRect(i * YARD - 0.8, at(z), 1.6, 11); });
    c.fillRect(-4, 0, 8, deep); c.fillRect(GRASS.w - 4, 0, 8, deep); c.fillRect(PIN.field - 4, 0, 8, deep);           // the goal lines
    c.font = "700 46px " + DISPLAY;
    for (i = 2; i <= 18; i += 2) {
      var num = String(i <= 10 ? i * 5 : 100 - i * 5);
      [[-36, 1.05, 1], [236, 1.3, 1]].forEach(function (z) {
        for (var d = 0; d < 2; d++) { c.save(); c.translate(i * five + (d ? 19 : -19), at(z[0])); c.scale(1.15, z[1]); c.fillText(num.charAt(d), 0, 3); c.restore(); }
      });
    }
    c.fillStyle = "#F4F6F4"; c.fillRect(0, 0, GRASS.w, 15); c.fillRect(0, at(-88), GRASS.w, 30);                       // the sidelines
  }
  function field() {
    stadiumBack();
    var key = (markImg.complete && markImg.naturalWidth ? 1 : 0) + "|" + (document.fonts && document.fonts.status === "loaded" ? 1 : 0), i, x, y;
    if (key !== GRASS.key) { GRASS.key = key; paintGrass(); }
    sideline();
    var home = BX - 40, step = Math.max(1 / (U * DPR), VH / 700) * (fxLevel ? 1 : 2), m = 26;
    ctx.fillStyle = "#1F6A35"; ctx.fillRect(-m, TOP, VW + m * 2, VH - TOP + 20);
    for (y = TOP; y < VH + 12; y += step) {
      var k = depth(y + step / 2), z = LENS * (1 / k - 1), v = (GRASS.far - z) * GRASS.ky, from = S.dist - home + VW / 2 - (VW / 2 + m) / k, left = (VW + m * 2) / k;
      if (v < 0) v = 0;
      if (v > GRASS.canvas.height - 1) v = GRASS.canvas.height - 1;
      from = ((from % GRASS.w) + GRASS.w) % GRASS.w; x = -m;
      while (left > 0.01) {
        var run = Math.min(left, GRASS.w - from);
        ctx.drawImage(GRASS.canvas, from * GRASS.kx, v, run * GRASS.kx, 1, x, y, run * k + 0.4, step + 0.35);
        x += run * k; left -= run; from = 0;
      }
    }
    if (wx.snow > 0.02) {                              // snow settles, deepest away from the play
      var sg = grads.snow;
      if (!sg) { sg = gradKeep("snow", ctx.createLinearGradient(0, TOP, 0, VH)); sg.addColorStop(0, "rgba(226,234,248,.62)"); sg.addColorStop(0.6, "rgba(226,234,248,.24)"); sg.addColorStop(1, "rgba(226,234,248,.45)"); }
      ctx.globalAlpha = wx.snow; ctx.fillStyle = sg; ctx.fillRect(-m, TOP, VW + m * 2, VH - TOP + 20); ctx.globalAlpha = 1;
    }
    if (wx.rain > 0.02 && fxLevel) {                   // wet grass: the stands and their lights, upside down in it
      ctx.save(); ctx.beginPath(); ctx.rect(-m, TOP, VW + m * 2, VH - TOP + 20); ctx.clip();
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.34 * wx.rain; ctx.translate(0, TOP * 2); ctx.scale(1, -1);
      for (x = -((S.dist * 0.5) % STAND.w); x < VW; x += STAND.w) ctx.drawImage(STAND.canvas, x, TOP - TOP * 0.62, STAND.w, TOP * 0.62);
      ctx.restore();
    }
    var shade = grads.shade;
    if (!shade) {                                      // the lights on the grass: brightest where the play is
      shade = gradKeep("shade", ctx.createLinearGradient(0, TOP, 0, VH));
      shade.addColorStop(0, "rgba(0,4,12,.5)"); shade.addColorStop(0.45, "rgba(225,240,255,.10)"); shade.addColorStop(0.66, "rgba(225,240,255,.13)"); shade.addColorStop(1, "rgba(0,4,12,.42)");
    }
    ctx.fillStyle = shade; ctx.fillRect(-m, TOP, VW + m * 2, VH - TOP + 20);
    if (wx.black > 0.02) { ctx.fillStyle = "rgba(2,3,8," + (0.42 * wx.black).toFixed(2) + ")"; ctx.fillRect(-m, TOP, VW + m * 2, VH - TOP + 20); }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (var n = Math.max(-1, Math.floor((S.dist + BX - goalX(0)) / PIN.cycle) - 1); goalX(n) - S.dist < VW * 1.6 + 260; n++) {
      x = goalX(n) - S.dist;
      if (x < -VW * 0.6 - 260) continue;
      if (n >= 0 && S.phase === "play" && S.pin !== n) goldStrip(x, n);
      for (i = 0; i < 2; i++) {                        // pylons, at both ends of both goal lines
        var gx = x + i * PIN.strip * 2;
        ctx.fillStyle = "#FF6A13"; ctx.fillRect(lay(gx, TOP + 6) - 1.6, TOP - 3, 3.2, 9); ctx.fillRect(lay(gx, VH - 6) - 3.6, VH - 26, 7.2, 21);
      }
    }
  }
  // a patch of grass from x0 to x1 on the line of play, seen in perspective
  function patch(x0, x1) { ctx.beginPath(); ctx.moveTo(lay(x0, TOP), TOP); ctx.lineTo(lay(x1, TOP), TOP); ctx.lineTo(lay(x1, VH + 8), VH + 8); ctx.lineTo(lay(x0, VH + 8), VH + 8); ctx.closePath(); }
  // Inside the 10, in front of a goal line: the place to land. In front of an open one it is lit from above as well.
  function goldStrip(x, n) {
    var w = PIN.strip, open = n % 2 === 0, pulse = 0.5 + 0.5 * Math.sin(now * 6), beam = grads.beam;
    ctx.fillStyle = "rgba(255,205,0," + (open ? 0.4 + 0.22 * pulse : 0.16).toFixed(2) + ")"; patch(x - w, x - 2); ctx.fill();
    if (!open) return;
    ctx.strokeStyle = "rgba(255,232,140,.9)"; ctx.lineWidth = 2; ctx.stroke();
    if (!beam) { beam = gradKeep("beam", ctx.createLinearGradient(0, FEET - 230, 0, FEET)); beam.addColorStop(0, "rgba(255,205,0,0)"); beam.addColorStop(1, "rgba(255,214,60,.42)"); }
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = beam; ctx.fillRect(x - w, FEET - 230, w - 2, 230); ctx.restore();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.8; ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (var i = 0; i < 1; i++) { var ay = FEET - 94 + i * 10 + pulse * 6; ctx.beginPath(); ctx.moveTo(x - w / 2 - 9, ay); ctx.lineTo(x - w / 2, ay + 8); ctx.lineTo(x - w / 2 + 9, ay); ctx.stroke(); }
  }
  // The far sideline: both teams, half as tall as the men in play because they are twice as far off. Painted once and slid past.
  var SIDE = { w: 1100, h: 44, k: 0.54, canvas: null };
  function sideline() {
    if (!SIDE.canvas) {
      var el = SIDE.canvas = document.createElement("canvas"), was = ctx, i;
      el.width = SIDE.w * 2.5; el.height = SIDE.h * 2.5;
      ctx = el.getContext("2d"); ctx.setTransform(2.5, 0, 0, 2.5, 0, 0);
      for (i = 0; i < 40; i++) {
        var gap = dice(i * 5.3); if (gap < 0.24) continue;
        var team = i < 21 ? HOME : AWAY, x = 20 + i * 27 + gap * 9;
        ctx.save(); ctx.translate(x, SIDE.h - 4); ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.ellipse(0, 1, 8, 1.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.scale(SIDE.k * (dice(i) > 0.5 ? 1 : -1), SIDE.k); athlete(gap > 0.8 ? POSE.ready : POSE.stand, team, String(10 + i * 2)); ctx.restore();
      }
      ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = "rgba(6,9,18,.38)"; ctx.fillRect(0, 0, SIDE.w, SIDE.h);     // farther off, so dimmer
      ctx = was;
    }
    for (var o = -((S.dist * SIDE.k) % SIDE.w); o < VW + 20; o += SIDE.w) ctx.drawImage(SIDE.canvas, o, TOP + 4 - SIDE.h + 3, SIDE.w, SIDE.h);
  }

  // Light. The finished picture is shrunk, its darks crushed, and laid back over itself: whatever is bright glows.
  // It costs a little, so a device that cannot keep up loses it first (fxLevel).
  var fxLevel = 2, slow = 0, BL = { a: null, b: null, key: "" };
  function bloom() {
    if (fxLevel < 2) return;
    var key = canvas.width + "x" + canvas.height, w = Math.max(8, Math.round(canvas.width / (4 * DPR))), h = Math.max(8, Math.round(canvas.height / (4 * DPR)));
    if (key !== BL.key) {
      BL.key = key; BL.a = BL.a || document.createElement("canvas"); BL.b = BL.b || document.createElement("canvas");
      BL.a.width = w; BL.a.height = h; BL.b.width = Math.round(w / 4); BL.b.height = Math.round(h / 4);
      BL.ca = BL.a.getContext("2d"); BL.cb = BL.b.getContext("2d");
    }
    BL.ca.globalCompositeOperation = "copy"; BL.ca.drawImage(canvas, 0, 0, w, h);
    BL.ca.globalCompositeOperation = "multiply"; BL.ca.drawImage(BL.a, 0, 0); BL.ca.drawImage(BL.a, 0, 0);
    BL.cb.globalCompositeOperation = "copy"; BL.cb.drawImage(BL.a, 0, 0, BL.b.width, BL.b.height);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.34; ctx.drawImage(BL.a, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 0.5; ctx.drawImage(BL.b, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  function pace(ms) {                                    // called with each real frame's length
    if (ms > 60 || document.hidden) return;              // a hitch, or a page that was away: not the picture's doing
    slow = clamp(slow + (ms > 21 ? 1 : -0.5), 0, 100);
    if (slow >= 100 && fxLevel > 0) { fxLevel -= 1; slow = 0; }
  }
  // The camera leans in a little when things heat up, and kicks on a big hit.
  var cam = { z: 1, kick: 0 };
  function camera(dt) {
    var want = S.phase === "play" && !CALM ? 1 + (S.hotT > 0 ? 0.025 * (S.hot || 2) : 0) + (S.superT > 0 ? 0.04 : 0) + (diving ? 0.03 : 0) : 1;
    cam.z = lerp(cam.z, want, Math.min(1, dt * 5)); cam.kick = Math.max(0, cam.kick - dt * 0.5);
  }
  // Spotlights sweep the field while momentum is up: gold, and more of them the hotter it gets.
  function spots() {
    var on = S.phase === "play" ? clamp(S.hotT / 1.2, 0, 1) : 0, g = grads.spot, i;
    if (on <= 0 || CALM) return;
    if (!g) { g = gradKeep("spot", ctx.createLinearGradient(0, -20, 0, FEET)); g.addColorStop(0, "rgba(255,214,70,.34)"); g.addColorStop(1, "rgba(255,205,0,.05)"); }
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = on; ctx.fillStyle = g;
    for (i = 0; i < (S.hot || 2) + 1; i++) {
      var sx = VW * (i + 0.5) / ((S.hot || 2) + 1), tx = sx + Math.sin(now * 1.3 + i * 2.1) * 210;
      ctx.beginPath(); ctx.moveTo(sx - 4, -20); ctx.lineTo(sx + 4, -20); ctx.lineTo(tx + 46, FEET); ctx.lineTo(tx - 46, FEET); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(tx, FEET, 46, 11, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // The camera tower: a scaffold with a platform, and somebody on it filming.
  function tower(x, w, bot) {
    var deck = bot + 44, cx = x + w / 2, y, i, up = true;
    footShadow(cx + 3, w * 0.62);
    ctx.lineCap = "butt";
    ctx.strokeStyle = "#5C636C"; ctx.lineWidth = 2;                                                                    // the bracing
    ctx.beginPath();
    for (y = deck + 4; y < FEET - 30; y += 34) { var y2 = Math.min(y + 34, FEET - 26); ctx.moveTo(x + 4, up ? y : y2); ctx.lineTo(x + w - 4, up ? y2 : y); ctx.moveTo(x + 4, y2); ctx.lineTo(x + w - 4, y2); up = !up; }
    ctx.stroke();
    ctx.fillStyle = "#AEB5BE"; ctx.fillRect(x + 1, deck, 4, FEET - deck); ctx.fillStyle = "#7F8791"; ctx.fillRect(x + w - 5, deck, 4, FEET - deck);
    var pad = Math.max(deck + 6, FEET - 30);                                                                           // the pad round the foot of it
    ctx.fillStyle = "#101013"; rr(x - 1, pad, w + 2, FEET - pad + 1, 3); ctx.fill(); ctx.fillStyle = GOLD; ctx.fillRect(x - 1, pad + 5, w + 2, 3);
    ctx.fillStyle = "#D9DEE4"; ctx.fillRect(x - 2, deck - 3, w + 4, 5); ctx.fillStyle = "#3A3F47"; ctx.fillRect(x - 2, deck + 2, w + 4, 3);
    ctx.strokeStyle = "#8D959F"; ctx.lineWidth = 1.6; ctx.beginPath();                                                  // the rail
    ctx.moveTo(x, deck - 3); ctx.lineTo(x, deck - 19); ctx.lineTo(x + w, deck - 19); ctx.lineTo(x + w, deck - 3); ctx.stroke();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    limb(cx + 6, deck - 18, cx + 7, deck - 10, cx + 6, deck - 4, 6, "#2A2D33");                                         // whoever is filming: dark jacket, headset
    ctx.fillStyle = "#3C414A"; rr(cx, deck - 34, 13, 19, 5); ctx.fill(); ctx.fillStyle = "#6E7682"; ctx.fillRect(cx + 2, deck - 34, 9, 1.6);
    ctx.fillStyle = "#C99A78"; ctx.beginPath(); ctx.arc(cx + 5, deck - 38, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#15161A"; ctx.beginPath(); ctx.arc(cx + 5.4, deck - 39, 5.4, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - 3, deck - 40, 5, 1.8);
    ctx.fillStyle = "#17191D"; rr(cx - 14, deck - 36, 16, 10, 2); ctx.fill(); ctx.fillStyle = "#8D959F"; ctx.fillRect(cx - 14, deck - 36, 16, 1.4);   // the camera, on the ball
    ctx.fillStyle = "#2C3036"; rr(cx - 19, deck - 34.5, 6, 7, 1.5); ctx.fill(); ctx.strokeStyle = "#5C636C"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 7, deck - 26); ctx.lineTo(cx - 7, deck - 4); ctx.stroke();
    if (Math.sin(now * 5) > -0.3) { ctx.fillStyle = "#FF3B30"; ctx.beginPath(); ctx.arc(cx - 2, deck - 38, 1.9, 0, Math.PI * 2); ctx.fill(); }
  }

  // The uprights: put the ball between them and over the bar.
  function gate(o, x) {
    var cx = x + o.w / 2, l = x + 1, r = x + o.w - 1, wv = Math.sin(now * 7 + o.x * 0.05);
    footShadow(cx + 3, 13);
    ctx.fillStyle = "rgba(255,221,80," + (0.2 + 0.08 * Math.sin(now * 4)).toFixed(2) + ")"; ctx.fillRect(l, o.tip, r - l, o.bot - o.tip);    // the way through, lit
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(cx, FEET); ctx.lineTo(cx, o.bot); ctx.moveTo(l, o.tip); ctx.lineTo(l, o.bot); ctx.lineTo(r, o.bot); ctx.lineTo(r, o.tip);
    ctx.strokeStyle = "#C99700"; ctx.lineWidth = 5.4; ctx.stroke(); ctx.strokeStyle = "#FFDF52"; ctx.lineWidth = 2.6; ctx.stroke();
    if (o.bot < FEET - 36) { ctx.fillStyle = "#101013"; rr(cx - 7, FEET - 30, 14, 31, 3); ctx.fill(); ctx.fillStyle = GOLD; ctx.fillRect(cx - 7, FEET - 22, 14, 3); }
    ctx.fillStyle = "#FF6A13";
    for (var side = 0; side < 2; side++) { var ux = side ? r : l; ctx.beginPath(); ctx.moveTo(ux, o.tip - 1); ctx.lineTo(ux + 11 + wv, o.tip + 1.5 + wv * 1.5); ctx.lineTo(ux, o.tip + 4); ctx.closePath(); ctx.fill(); }
  }

  // The other team's bench: three of them sitting it out, and the drinks cooler at the end of it.
  function bench(x, o) {
    var top = o.bot, seat = top + 43, k = AWAY, i;
    ctx.fillStyle = "rgba(0,0,0,.42)"; ctx.beginPath(); ctx.ellipse(x + o.w / 2 + 4, FEET + 2, o.w * 0.55, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6A727C"; ctx.fillRect(x + 7, seat, 3.4, FEET - seat); ctx.fillRect(x + 81, seat, 3.4, FEET - seat);
    ctx.fillStyle = "#C9CFD6"; rr(x, seat - 1, 92, 5, 1.5); ctx.fill();
    for (i = 0; i < 3; i++) {
      ctx.save(); ctx.translate(x + 26 + i * 28, seat + 16 + Math.sin(now * 1.6 + i * 2 + o.x) * 0.5); ctx.scale(-1, 1);
      athlete({ hip: [0, -19], neck: [4, -36], nk: [13, -18], nf: [12, FEET - seat - 17], fk: [11, -17], ff: [9, FEET - seat - 17], ne: [6, -26], nh: [13, -21], fe: [3, -26], fh: [11, -20] }, k, String(52 + i * 13));
      ctx.restore();
    }
    ctx.fillStyle = "#59616B"; ctx.fillRect(x + 95, seat + 1, 23, 3); ctx.fillRect(x + 98, seat + 4, 2.6, FEET - seat - 4); ctx.fillRect(x + 112, seat + 4, 2.6, FEET - seat - 4);
    ctx.fillStyle = "#E8651A"; rr(x + 97, seat - 20, 19, 21, 3); ctx.fill(); ctx.fillStyle = "#FF9A57"; ctx.fillRect(x + 99, seat - 18, 3, 17); ctx.fillStyle = "#F2F4F6"; rr(x + 96, seat - 23, 21, 5, 2); ctx.fill();
  }

  // The sky cam: a camera riding its cables up and down over the field.
  function skyCam(cx, o, loose) {
    var y = CAM.low - o.jy, w = CAM.w / 2;
    if (!loose) footShadow(cx, 12);
    ctx.strokeStyle = loose ? "rgba(0,0,0,0)" : "rgba(205,214,228,.5)"; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(cx - 420, -30); ctx.lineTo(cx - 9, y - 13); ctx.moveTo(cx + 420, -30); ctx.lineTo(cx + 9, y - 13); ctx.moveTo(cx - 190, -30); ctx.lineTo(cx - 5, y - 13); ctx.moveTo(cx + 190, -30); ctx.lineTo(cx + 5, y - 13); ctx.stroke();
    ctx.fillStyle = "#AEB5BE"; rr(cx - 11, y - 15, 22, 5, 2); ctx.fill();
    ctx.fillStyle = "#24272D"; rr(cx - w, y - 11, w * 2, 15, 5); ctx.fill(); ctx.fillStyle = "#7C8590"; rr(cx - w + 2, y - 11, w * 2 - 4, 2, 1); ctx.fill();
    ctx.fillStyle = GOLD; ctx.fillRect(cx - w, y - 4, w * 2, 2.4);
    ctx.fillStyle = "#121418"; ctx.beginPath(); ctx.arc(cx, y + 5, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3D5C86"; ctx.beginPath(); ctx.arc(cx - 3, y + 6, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#CFE1FF"; ctx.beginPath(); ctx.arc(cx - 5, y + 4, 1.7, 0, Math.PI * 2); ctx.fill();
    if (Math.sin(now * 8) > 0) { ctx.fillStyle = "#FF3B30"; ctx.beginPath(); ctx.arc(cx + w - 5, y - 7.4, 2, 0, Math.PI * 2); ctx.fill(); }
  }

  // The returner: he waits, crouches as the ball comes, and goes up with both hands.
  function returner(cx, o) {
    var squat = o.st === 0 && o.crouchAt ? clamp((now - o.crouchAt) / 0.16, 0, 1) : 0;
    if (!o.down) footShadow(cx, lerp(13, 7, clamp(o.jy / 200, 0, 1)));
    ctx.save(); ctx.translate(cx, FEET - o.jy); ctx.scale(1 + squat * 0.08, 1 - squat * 0.16);
    player(0, 0, AWAY, o.st === 1 ? POSE.leap : POSE.ready, "21");
    ctx.restore();
  }

  // An official: stripes, white cap, and an arm that comes up as he throws.
  function referee(x, rf) {
    var up = rf.st === 1 ? Math.min(1, rf.wind / 0.28) : rf.st === 2 ? 1 : 0, i, hy = lerp(-30, -62, up);
    footShadow(x, 11);
    ctx.save(); ctx.translate(x, FEET); ctx.scale(-1, 1); ctx.lineCap = "round"; ctx.lineJoin = "round";
    limb(-1, -28, -4, -15, -6, -1, 6, "#0B0B0D"); limb(1, -28, 4, -15, 3, -1, 6.4, "#18181B", "#44444A");
    ctx.save(); rr(-7, -47, 14, 21, 5); ctx.fillStyle = "#F2F4F6"; ctx.fill(); ctx.clip(); ctx.fillStyle = "#111113"; for (i = -6; i < 8; i += 4.6) ctx.fillRect(i, -48, 2.3, 23); ctx.restore();
    ctx.fillStyle = "#C99A78"; ctx.beginPath(); ctx.arc(1, -52, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#F7F8FA"; ctx.beginPath(); ctx.arc(1, -53, 5.4, Math.PI, 0); ctx.fill(); ctx.fillRect(1, -53.6, 9, 1.8);
    limb(2, -43, lerp(6, 9, up), lerp(-35, -52, up), lerp(11, 14, up), hy, 4.8, "#D5D9DE", "#FFFFFF");
    if (rf.st < 2) { ctx.fillStyle = "#FFD400"; ctx.beginPath(); ctx.arc(lerp(11, 14, up), hy, 3.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  // a penalty flag, thrown hard, weighted end first
  function flag(x, y) {
    var wv = Math.sin(now * 14 + x * 0.02);
    ctx.fillStyle = "#FFDB1A"; ctx.beginPath(); ctx.moveTo(x - 12, y - 2);
    ctx.bezierCurveTo(x - 2, y - 13 - wv * 3, x + 8, y - 2 + wv * 5, x + 22, y - 8 + wv * 4); ctx.quadraticCurveTo(x + 18, y + 1, x + 21, y + 8 - wv * 3); ctx.bezierCurveTo(x + 8, y + 12, x, y + 3 - wv * 4, x - 12, y + 3); ctx.fill();
    ctx.strokeStyle = "rgba(150,110,0,.6)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.quadraticCurveTo(x + 6, y - 2 + wv * 4, x + 18, y + wv * 3); ctx.stroke();
    ctx.fillStyle = "#D9AE00"; ctx.beginPath(); ctx.arc(x - 12, y, 4.4, 0, Math.PI * 2); ctx.fill();
  }

  function drawSym(ch, x, y) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineJoin = "round";
    if (ch === "K") {
      ctx.save(); ctx.translate(x, y); kernel(1.3); ctx.restore();
    } else if (ch === "F") {
      ctx.fillStyle = "#8B4A1E";
      ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.quadraticCurveTo(x, y - 13, x + 15, y); ctx.quadraticCurveTo(x, y + 13, x - 15, y); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 6, y - 1.5); ctx.lineTo(x + 6, y - 1.5);
      for (var l = -4.5; l <= 4.5; l += 3) { ctx.moveTo(x + l, y - 4); ctx.lineTo(x + l, y + 1); }
      ctx.stroke();
    } else if (TINT[ch]) {
      ctx.save(); ctx.translate(x, y); badge(ch, 16); ctx.restore();
    } else if (ch === "L") {                             // an extra life: a ball with a plus
      ctx.fillStyle = "#8A4B1F";
      ctx.beginPath(); ctx.ellipse(x - 3, y + 2, 12, 8, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 7, y + 4.5); ctx.lineTo(x + 1, y - 0.5); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x + 9, y - 8, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 5.5, y - 8); ctx.lineTo(x + 12.5, y - 8); ctx.moveTo(x + 9, y - 11.5); ctx.lineTo(x + 9, y - 4.5); ctx.stroke();
    } else if (ch === "G") {                             // the bonus kick: a ball stood on a tee
      ctx.fillStyle = "#8B4A1E";
      ctx.beginPath(); ctx.ellipse(x, y - 3, 7.5, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 2); ctx.moveTo(x - 2.5, y - 6); ctx.lineTo(x + 2.5, y - 6); ctx.moveTo(x - 2.5, y - 2); ctx.lineTo(x + 2.5, y - 2); ctx.stroke();
      ctx.fillStyle = "#F26A1B"; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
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
    for (var i = 0; i < n; i++) {
      var d = Math.pow(Math.random(), 0.8) * secs + (at || 0), a = Math.random();
      pops.push({ x: VW / 2 + (Math.random() - 0.5) * (PANEL.w - 50), y: PANEL.y + 10, vx: (Math.random() - 0.5) * 300, vy: -(280 + Math.random() * 300),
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
    if (st === "pair") return "PAIR: KEEP " + ui.pend + " CORN, OR TRY FOR 3 OF A KIND";
    if (st === "double") return (ui.msg === "DOUBLED" ? "NOW " : ui.msg.indexOf("SIDELINE") === 0 ? "SIDELINE FULL, SO " : ui.msg.indexOf("LIVES FULL") === 0 ? "LIVES FULL, SO " : ui.msg.indexOf("2X ALREADY") === 0 ? "2X ALREADY ON, SO " : "YOU WON ") + ui.pend + " CORN: KEEP, OR FLIP FOR " + ui.pend * 2;
    if (ui.daily && ui.msg) return ui.msg;
    if (sp && (spins > 0 || now - (ui.quietAt || -9) < 3.2)) return ui.msg;
    if (spins <= 0) {                                      // out of spins: what the round came to, and how the field earns more
      var tips = [];
      if (ui.tally) tips.push("THIS ROUND:  +" + ui.tally + " CORN");
      tips.push(SPIN_AT[0] + " POINTS IN A PUNT EARNS A SPIN", "REACH HALFTIME FOR A GOLDEN SPIN", "EVERY EAR YOU CATCH FEEDS THE JACKPOT");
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
  function fly(sym, x0, y0, to, delay) { flights.push({ sym: sym, x0: x0, y0: y0, to: to, t: -(delay || 0) }); }
  function flyWin(sym, to) { for (var i = 0; i < 3; i++) fly(sym, reelX(i), PANEL.y + 99, to, i * 0.07); }
  function flyCorn(n, x0, y0, to, delay) {
    for (var i = 0; i < n; i++) fly("K", x0 + (Math.random() - 0.5) * 34, y0 + (Math.random() - 0.5) * 12, to, (delay || 0) + i * 0.05);
  }
  function pending(to) { for (var i = 0; i < flights.length; i++) if (flights[i].to === to) return true; return false; }
  function bump(key) { var a = now - (bumps[key] || -9); return a < 0.3 ? 1 + 0.32 * Math.sin(Math.PI * a / 0.3) : 1; }
  function spot(to) {
    if (to === "kit1") return pocketAt();
    if (to === "kit2" || to === "kit3") return rackAt(to === "kit2" ? 0 : 1);
    if (to === "lives") {
      var live = Math.max(1, lives > 0 ? lives : extraLives), lw = 9 + Math.max(LIVES, live) * 25;
      return { x: VW - 8 - lw + 17 + (live - 1) * 25, y: 25 };
    }
    if (to === "pot") return { x: VW / 2 + PANEL.w / 2 - 42, y: PANEL.y + 22 };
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
      if (f.sym === "K") { ctx.rotate(e * 5); kernel(1.2); }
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
  function pocketAt() { return { x: VW - 34, y: 80 }; }
  function rackAt(i) { return { x: VW - 75 - i * 31, y: 86 }; }
  // A power-up's sign: one white shape on dark glass, with its own color round the rim.
  function glyph(code) {
    var i, a;
    ctx.beginPath();
    if (code === "T") { ctx.moveTo(-6, -9); ctx.lineTo(6, -9); ctx.lineTo(-6, 9); ctx.lineTo(6, 9); ctx.closePath(); }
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
    var pulse = bump("kit1") * (live && fresh < 0.25 ? 1 + 0.25 * Math.sin(Math.PI * fresh / 0.25) : 1);
    ctx.save(); ctx.translate(at.x, at.y); ctx.scale(pulse, pulse); badge(pocket, 23);
    if (two) { ctx.strokeStyle = TINT[pocket]; ctx.lineWidth = 2; ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now * 6); ctx.beginPath(); ctx.arc(0, 0, 27.5, 0, Math.PI * 2); ctx.stroke(); }   // charged
    ctx.restore();
    if (!live || usedEver >= 3 || pocket === "H") return;   // how to use it, until it has been done a few times
    ctx.font = "700 10px " + LABEL; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#C6CBD3"; ctx.fillText(COARSE ? "TAP" : "SPACE", at.x, at.y + 36);
  }
  function loaded() {
    pocketDraw();
    popDraw();
    if (doubleNext) {
      var text = "NEXT PUNT:  2X POINTS";
      ctx.font = "700 12px " + LABEL; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      var tw = Math.min(VW - 16, ctx.measureText(text).width + 18), plain = S.phase === "intro" && !slotVisible();
      var bx0 = plain ? VW / 2 - tw / 2 : 8, by0 = plain ? 10 : S.phase !== "intro" && VW < 560 ? 90 : 48, tb = bump("next");
      tagAt = { x: bx0 + tw / 2, y: by0 + 11 };
      ctx.save(); ctx.translate(tagAt.x, tagAt.y); ctx.scale(tb, tb);
      ctx.fillStyle = GOLD; rr(-tw / 2, -11, tw, 22, 2); ctx.fill();
      ctx.fillStyle = INK; ctx.fillText(text, -tw / 2 + 9, 0.5, tw - 16);
      ctx.restore();
    } else tagAt = null;
    flyDraw();
  }

  function handOff(title) {
    var e = clamp((now - awayAt) / 0.3, 0, 1);
    if (e < 1) {                                           // the machine drops off the bottom of the field
      ctx.save(); ctx.globalAlpha = 1 - e * 0.6; ctx.translate(0, e * e * (VH - PANEL.y + 20));
      slotPanel();
      ctx.restore();
    }
    var lines = [title, "Tap when the arrow is on the gold"];
    var t0 = tip();
    if (t0) lines.push(t0);
    else if (spins > 0) lines.push(spins + (spins === 1 ? " spin saved" : " spins saved") + " for after this punt");
    sign(lines, 128, "gold", now - awayAt);
    drillCard(196, now - awayAt);
  }

  // the machine, under the sign: the jackpot in lights, the reels, then what to do next
  function slotPanel() {
    var w = PANEL.w, h = PANEL.h, x = VW / 2 - w / 2, y = PANEL.y, sp = ui.sp, i, g;
    var won = ui.state === "double" || ui.state === "pair" || ui.state === "kick" || (ui.state === "idle" && sp && (sp.big || boostValue(sp) || ui.msg.indexOf("KEPT") === 0 || ui.msg === "DOUBLED"));
    var celebrating = won && now - (ui.winNow || -9) < SHOWN.lights[ui.size || 0];
    var golden = ui.state === "idle" ? golds > 0 && spins > 0 : !!ui.gold;          // a golden spin is next, or is on the reels now
    // the cabinet
    ctx.fillStyle = "rgba(0,0,0,.34)"; rr(x + 5, y + 7, w, h, 14); ctx.fill();
    g = grads.cabinet;
    if (!g) { g = gradKeep("cabinet", ctx.createLinearGradient(0, y, 0, y + h)); g.addColorStop(0, "#23272F"); g.addColorStop(0.5, "#0E1015"); g.addColorStop(1, "#050608"); }
    ctx.fillStyle = g; ctx.strokeStyle = celebrating && !CALM && Math.sin(now * 14) > 0 ? "#fff" : GOLD; ctx.lineWidth = 2.5;
    rr(x, y, w, h, 14); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.10)"; ctx.lineWidth = 1.5; rr(x + 5.5, y + 5.5, w - 11, h - 11, 9); ctx.stroke();
    // the plate across the top: the name, and the jackpot in lights
    g = grads.plate;
    if (!g) { g = gradKeep("plate", ctx.createLinearGradient(0, y + 7, 0, y + 37)); g.addColorStop(0, "#FFE873"); g.addColorStop(1, "#E2AC00"); }
    ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 2;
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
    if (ui.state === "double" || ui.state === "flip") ladder(x, y);
    else {
      ctx.fillText(slotLine(), VW / 2 - 14, y + 47, w - 58);
      for (var lamp = 0; lamp < 3; lamp++) {                                        // wins in a row: the third gives a spin back
        var on = lamp < (ui.streak || 0) || now - (ui.threeAt || -9) < 1.6;
        ctx.fillStyle = on ? GOLD : "#2F343D"; ctx.beginPath(); ctx.arc(x + w - 36 + lamp * 11, y + 47, on ? 4 : 3.2, 0, Math.PI * 2); ctx.fill();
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
      ctx.fillStyle = golden ? "#FFE58A" : "#E9ECF1"; ctx.strokeStyle = waiting ? GOLD : INK; ctx.lineWidth = waiting ? 4 : 2.5;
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
      } else drawSym(SHOW.charAt(Math.floor(now / 1.7) % SHOW.length), cx, mid);        // the prize list, turning over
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
    if (ui.count && now >= ui.count.t0 && rise < 1.3 && (ui.state === "double" || ui.state === "pair" || jp)) {      // the prize counts in on the payline, then lifts off
      var nTxt = "+" + countShown().toLocaleString("en-US"), ny = mid - 18 - Math.max(0, rise) * 34;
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
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hx + 4, hy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = "#BDBDBD"; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = RED; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(kx, ky, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.arc(kx - 2.5, ky - 3, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var by = y + 151, bh = 30;
    function pill(px0, pw0, top, bot, edge) {                  // a button, with a little shine along the top of it
      var pg = grads["pill" + top + bot];
      if (!pg) { pg = gradKeep("pill" + top + bot, ctx.createLinearGradient(0, by, 0, by + bh)); pg.addColorStop(0, top); pg.addColorStop(1, bot); }
      ctx.fillStyle = pg; ctx.strokeStyle = edge || INK; ctx.lineWidth = 2.5; rr(px0, by, pw0, bh, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.26)"; rr(px0 + 3, by + 3, pw0 - 6, 9, 4.5); ctx.fill();
    }
    if (ui.state === "double" || ui.state === "pair") {                          // two buttons: keep it, or take the chance
      pill(x + 10, w / 2 - 15, "#FFFFFF", "#D9D5C6");
      pill(VW / 2 + 5, w / 2 - 15, "#FFE873", "#E2AC00");
      ctx.fillStyle = INK; ctx.font = "700 15px " + LABEL;
      ctx.fillText("KEEP  +" + ui.pend + " CORN", x + 10 + (w / 2 - 15) / 2, by + bh / 2 + 1, w / 2 - 24);
      ctx.fillText(ui.state === "pair" ? "TRY FOR 3" : "DOUBLE OR NOTHING", VW / 2 + 5 + (w / 2 - 15) / 2, by + bh / 2 + 1, w / 2 - 24);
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
      var sw2 = spins > 1 ? w - 76 - 56 : w - 76;                                  // room for the AUTO chip when there are spins to run through
      pill(x + 66, sw2, golden ? "#FFF8D0" : mix("#FFE873", "#FFF3A8", pulse), golden ? "#F2B600" : mix("#D9A600", "#F0C21C", pulse));
      if (golden) {                                                               // a golden spin: light runs across the button
        ctx.save(); rr(x + 66, by, sw2, bh, 8); ctx.clip();
        var gs = x + 66 - 30 + ((now * 0.8) % 1) * (sw2 + 60);
        ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.moveTo(gs, by); ctx.lineTo(gs + 14, by); ctx.lineTo(gs + 2, by + bh); ctx.lineTo(gs - 12, by + bh); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = INK; ctx.font = "700 15px " + LABEL;
      ctx.fillText(ui.auto ? "AUTO  (" + spins + ")" : (golds > 0 ? "GOLDEN SPIN" : "SPIN") + "  (" + spins + " LEFT)", x + 66 + sw2 / 2, by + bh / 2 + 1, sw2 - 12);
      if (spins > 1) {
        if (ui.auto) pill(x + w - 60, 50, "#FFFFFF", "#D9D5C6"); else pill(x + w - 60, 50, "#3A3A3A", "#1E1E1E", GOLD);
        ctx.fillStyle = ui.auto ? INK : GOLD; ctx.font = "700 14px " + DISPLAY;
        ctx.fillText(ui.auto ? "STOP" : "AUTO", x + w - 35, by + bh / 2 + 1);
      }
      var bet = stakeNow();                                                        // the stake chip: tap it to play two or three spins at once
      if (bet > 1) pill(x + 10, 50, "#FFFFFF", "#D9D5C6"); else pill(x + 10, 50, "#3A3A3A", "#1E1E1E", GOLD);
      ctx.fillStyle = bet > 1 ? INK : GOLD; ctx.font = "700 8px " + LABEL;
      ctx.fillText("BET", x + 35, by + 8);
      ctx.font = "700 15px " + DISPLAY;
      ctx.fillText(bet + (bet === 1 ? " SPIN" : " SPINS"), x + 35, by + 20.5, 44);
    } else {                                                                     // out of spins: one way on, and it is back to the field
      var gp = 0.5 + 0.5 * Math.sin(now * 4), kitN = (pocket ? 1 : 0) + rack.length;
      pill(x + 10, w - 20, mix("#62C972", "#7BDD8A", gp), mix("#2F8F41", "#3BA650", gp));
      var go = extraLives ? "KEEP YOUR GAME GOING" : kitN > 1 ? "PUNT WITH YOUR " + kitN + " POWER-UPS" : kitN ? "PUNT WITH YOUR " + POWERS[pocket] : S.phase === "intro" ? "PUNT" : "PUNT AGAIN";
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
    ctx.textAlign = "center";
  }

  // Every step of double or nothing, in corn: where this win stands, and what it could still become.
  function ladder(x, y) {
    var base = ui.pend / Math.pow(2, ui.doubles), i, wide = 51;
    for (i = 0; i < 5; i++) {
      var lx = x + 13 + i * wide, at = i === ui.doubles, next = i === ui.doubles + 1 && ui.state === "flip" && Math.sin(now * 20) > 0;
      ctx.fillStyle = at ? GOLD : next ? "#FFF3A8" : i < ui.doubles ? "#6B5A10" : "#262A32"; rr(lx, y + 40, wide - 4, 14, 4); ctx.fill();
      ctx.fillStyle = at || next ? INK : i < ui.doubles ? GOLD : "#8D95A3"; ctx.font = "700 11px " + LABEL; ctx.textAlign = "center";
      ctx.fillText(Math.round(base * Math.pow(2, i)).toLocaleString("en-US"), lx + (wide - 4) / 2, y + 47.5, wide - 8);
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
    var step = (w - 24) / SHOW.length;
    for (var i = 0; i < SHOW.length; i++) {
      var ch = SHOW.charAt(i), have = card.indexOf(ch) >= 0, cx = x + 12 + step * (i + 0.5), fresh = ch === ui.stampC ? now - (ui.stampAt || -9) : 9, k = 0.46 * (fresh < 0.5 ? 1 + 0.9 * (1 - fresh / 0.5) : 1);
      ctx.fillStyle = have ? "#E9ECF1" : "#171A20"; rr(cx - step / 2 + 1.5, y + 204, step - 3, 19, 4); ctx.fill();
      if (fresh < 1.2) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.save(); ctx.globalAlpha = have ? 1 : 0.26; ctx.translate(cx, y + 213.5); ctx.scale(k, k); drawSym(ch, 0, 0); ctx.restore();
    }
  }

  // The lives and the corn, in the top corners. In the air the corn is what this punt has caught; while the
  // machine is open it is the whole pile, counting up as prizes land in it.
  function panel(x, y, w, h) { ctx.fillStyle = "rgba(8,9,12,.86)"; rr(x, y, w, h, 3); ctx.fill(); }
  function chips(pile) {
    var live = lives > 0 ? lives : extraLives, ln = Math.max(LIVES, live), lw = 10 + ln * 24, lit = live - (pending("lives") ? 1 : 0), lb = bump("lives");
    panel(VW - 8 - lw, 8, lw, 32);
    for (var lf = 0; lf < ln; lf++) {
      var on = lf < lit, sc = on && lf === lit - 1 ? lb : 1;
      ctx.save(); ctx.translate(VW - 8 - lw + 17 + lf * 24, 24); ctx.rotate(-0.5); ctx.scale(sc, sc);
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(0, -11, 10, 0); ctx.quadraticCurveTo(0, 11, -10, 0);
      if (on) { ctx.fillStyle = "#B06A36"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-3.5, 0); ctx.lineTo(3.5, 0); ctx.stroke(); }
      else { ctx.strokeStyle = "#5A5F68"; ctx.lineWidth = 1.2; ctx.stroke(); }
      ctx.restore();
    }
    var text = (pile ? Math.round(shownBank < 0 ? bank : shownBank) : S.got).toLocaleString("en-US"), cb = bump("corn");
    ctx.font = "700 20px " + DISPLAY; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    var cw2 = Math.max(66, ctx.measureText(text).width + 44);
    panel(8, 8, cw2, 32);
    ctx.save(); ctx.translate(22, 24); ctx.scale(cb, cb); kernel(0.85); ctx.restore();
    ctx.fillStyle = cb > 1 ? GOLD : "#fff"; ctx.fillText(text, 38, 25);
  }

  // The score bug: the score, the quarter and the clock, momentum along the bottom, and the spins it has earned.
  function hud() {
    var cw = Math.min(216, VW * 0.4), cx = VW / 2 - cw / 2, best1 = S.passedBest || S.newBest, hot = S.hotT > 0, x2 = times();
    panel(cx, 8, cw, 70); ctx.fillStyle = GOLD; ctx.fillRect(cx, 8, cw, 2.4);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = best1 || hot ? GOLD : "#fff"; ctx.font = "700 38px " + DISPLAY;
    ctx.fillText(Math.floor(S.pts).toLocaleString("en-US"), VW / 2, 33, cw - 70);
    if (x2 > 1 && S.phase !== "over") { ctx.fillStyle = GOLD; var xb = 1 + 0.5 * clamp(1 - (now - (S.hotAt || -9)) / 0.3, 0, 1); ctx.save(); ctx.translate(cx + cw - 24, 31); ctx.scale(xb, xb); rr(-17, -13, 34, 26, 3); ctx.fill(); ctx.fillStyle = "#000"; ctx.font = "700 20px " + DISPLAY; ctx.fillText(x2 + "X", 0, 1); ctx.restore(); }
    var since = now - (S.gainAt || -9), said = S.phase === "play" ? tutorText() || (now - (S.callAt || -9) < 1.6 ? S.call : "") : "";
    if (since < 1.1 && S.phase === "play") { ctx.globalAlpha = clamp((1.1 - since) / 0.35, 0, 1); ctx.fillStyle = GOLD; ctx.font = "700 15px " + DISPLAY; ctx.textAlign = "left"; ctx.fillText("+" + Math.round(S.gain).toLocaleString("en-US"), cx + 9, 32, 46); ctx.globalAlpha = 1; ctx.textAlign = "center"; }
    ctx.fillStyle = said ? GOLD : "#C6CBD3"; ctx.font = "700 12px " + LABEL;
    ctx.fillText(said || quarterName(S.q) + "   " + S.t.toFixed(1), VW / 2, 60, cw - 12);
    if (S.phase !== "over") {
      ctx.fillStyle = "#2B2E35"; ctx.fillRect(cx, 73, cw, 5);                                         // momentum: fills with good things, drains while it pays
      ctx.fillStyle = GOLD; ctx.fillRect(cx, 73, cw * clamp(hot ? S.hotT / hotSecs() : S.mo, 0, 1), 5);
      if (hot && S.hot < MO.top) { ctx.fillStyle = "#fff"; ctx.fillRect(cx, 71, cw * clamp(S.heat / heatNeed(), 0, 1), 2); }                      // and, over it, how far to the next step up
    }
    chips(S.phase === "over" && lives <= 0);
  }

  // ---------- what the physics leaves in the picture ----------
  var CREW = { dir: -1, jersey: "#3C414A", jerseyLit: "#6E7682", shade: "#24272D", pants: "#2A2D33", pantLit: "#565D68", pantShade: "#17191D", sock: "#17191D", belt: "#17191D",
               number: "#3C414A", helmet: "#15161A", stripe: "#2C3036", mask: "#5C636C", glove: "#C99A78" };
  function flail(b) {
    var a = Math.sin(b.t * 17), c = Math.cos(b.t * 14), k = clamp(1 - b.t * 0.35, 0.35, 1);
    return { hip: [0, -28], neck: [2, -46], nk: [9 * k, -19 + 3 * a], nf: [15 * k, -8 + 6 * a], fk: [-7 * k, -17 + 3 * c], ff: [-15 * k, -8 - 5 * c], ne: [11 * k, -46 + 5 * c], nh: [20 * k, -52 + 9 * c], fe: [-9 * k, -46 - 4 * a], fh: [-18 * k, -53 - 8 * a] };
  }
  function bodies() {
    for (var i = 0; i < S.bodies.length; i++) {
      var b = S.bodies[i], x = b.x - S.dist, up = clamp((FEET - b.y) / 260, 0, 1);
      if (x > VW + 80) continue;
      ctx.fillStyle = "rgba(0,0,0," + (0.42 - 0.25 * up).toFixed(2) + ")"; ctx.beginPath(); ctx.ellipse(x, FEET + 1, 20 - 9 * up, 4 - 1.6 * up, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(x, b.y); ctx.rotate(b.rot);
      if (b.look === "cam") { ctx.translate(0, -CAM.low); skyCam(0, { jy: 0 }, true); }
      else { ctx.translate(0, 30); player(0, 0, b.look === "wall" ? CREW : AWAY, flail(b), b.look === "wall" ? "" : b.look === "bench" ? "65" : "21"); }
      ctx.restore();
    }
  }
  function gustsDraw() {                                 // rising air: streaks climbing out of a pool of light on the grass
    for (var i = 0; i < S.gusts.length; i++) {
      var g = S.gusts[i], x = g.x - S.dist, k, g1 = grads.gust;
      if (x > VW + 20 || x < -g.w - 20) continue;
      if (!g1) { g1 = gradKeep("gust", ctx.createLinearGradient(0, 70, 0, FEET)); g1.addColorStop(0, "rgba(170,215,255,0)"); g1.addColorStop(0.45, "rgba(170,215,255,.10)"); g1.addColorStop(1, "rgba(190,225,255,.26)"); }
      ctx.save(); ctx.fillStyle = g1; ctx.beginPath(); ctx.moveTo(x + 14, 70); ctx.lineTo(x + g.w - 14, 70); ctx.lineTo(x + g.w, FEET); ctx.lineTo(x, FEET); ctx.closePath(); ctx.fill();
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#E4F1FF";
      for (k = 0; k < 24; k++) {                          // fine streaks, quick ones and slow ones
        var f = (now * (0.7 + 0.13 * (k % 5)) + k * 0.371) % 1, y = lerp(FEET - 4, 70, f), sx = x + g.w * (0.08 + 0.84 * ((k * 0.618) % 1));
        ctx.globalAlpha = 0.5 * Math.sin(Math.PI * f); ctx.lineWidth = 1 + (k % 3) * 0.6; ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, y + 22 + 9 * (k % 4)); ctx.stroke();
      }
      ctx.restore();
    }
  }
  function rushDraw() {                                  // speed: streaks past the ball, and a ring where it last landed hard
    var on = S.phase === "play" ? clamp((S.rush - 25) / 90 + (S.superT > 0 ? 0.8 : 0), 0, 1) : 0, k, age = now - (S.ringAt || -9);
    if (on > 0 && !CALM) {
      ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = S.fire ? "#FFC24A" : "#fff";
      for (k = 0; k < 14; k++) {
        var f = (now * (1.5 + 0.12 * (k % 5)) + k * 0.271) % 1, x = lerp(VW + 90, -120, f), y = 96 + ((k * 0.618) % 1) * (FEET - 130);
        if (Math.abs(y - S.y) < 26) continue;
        ctx.globalAlpha = 0.34 * on * Math.sin(Math.PI * f); ctx.lineWidth = 1 + (k % 3) * 0.7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 70 + 60 * on, y); ctx.stroke();
      }
      ctx.restore();
    }
    if (age < 0.35 && S.phase === "play") {
      var e = 1 - Math.pow(1 - age / 0.35, 2); ctx.save(); ctx.globalAlpha = 1 - e; ctx.strokeStyle = "#fff"; ctx.lineWidth = 5 * (1 - e) + 0.5;
      ctx.beginPath(); ctx.ellipse(BX - S.speed * age * 0.6, S.ringY, 14 + 74 * e, 4 + 17 * e, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (S.skid && S.phase === "play") { ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(BX, S.y, 17 + 22 * clamp((S.skid - now) / 0.12, 0, 1), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }

  // The trail: a ribbon of light, wide at the ball and thin where it began.
  function trailDraw() {
    var hot = S.superT > 0, warm = S.floating || S.hotT > 0, w = hot ? 13 : S.hotT > 0 ? 9 : 5.5, col = S.burn > 0 || S.fire ? [255, 132, 30] : S.slowmo > 0 ? [116, 212, 255] : warm ? [255, 205, 0] : [235, 243, 255], pass, i, n = S.trail.length;
    if (n < 3 || CALM && hot) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (pass = 0; pass < 2; pass++) {
      var x0 = S.trail[0].x - S.dist + BX, k = pass ? 0.4 : 1, g = ctx.createLinearGradient(x0, 0, BX, 0), c = pass && (hot || warm) ? "255,244,205" : col.join(",");
      g.addColorStop(0, "rgba(" + c + ",0)"); g.addColorStop(1, "rgba(" + c + "," + (pass ? 0.85 : 0.5) + ")"); ctx.fillStyle = g; ctx.beginPath();
      for (i = 0; i < n; i++) ctx.lineTo(S.trail[i].x - S.dist + BX, S.trail[i].y - w * k * i / n);
      ctx.lineTo(BX, S.y - w * k); ctx.lineTo(BX, S.y + w * k);
      for (i = n - 1; i >= 0; i--) ctx.lineTo(S.trail[i].x - S.dist + BX, S.trail[i].y + w * k * i / n);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function powersDraw() {
    var on = [["T", S.slowmo, S.slowFull], ["S", S.burn, S.burnFull], ["U", S.lock, S.lockFull], ["P", S.vortex, S.vortexFull]], r = 25, i, k, o = S.lock > 0 ? S.home || lockOn() : null;
    ctx.save(); ctx.lineCap = "round";
    if (S.vortex > 0) {                                  // arms of light, winding in
      ctx.save(); ctx.translate(BX, S.y); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = TINT.P;
      for (i = 0; i < 5; i++) {
        ctx.beginPath(); for (k = 0; k <= 14; k++) { var va = i * 1.257 + now * 4 + k * 0.16, vr = 34 + k * 8; ctx.lineTo(Math.cos(va) * vr, Math.sin(va) * vr * 0.8); }
        ctx.lineWidth = 2; ctx.globalAlpha = 0.3 * clamp(S.vortex, 0, 1); ctx.stroke();
      }
      ctx.restore();
    }
    if (o) {                                             // the sight, on whoever a dive would take
      var ox = o.x + o.w / 2 - S.dist, oy = crestOf(o) + 14, s = 25 + 3 * Math.sin(now * 9);
      ctx.strokeStyle = TINT.U; ctx.lineWidth = 2.6;
      for (i = 0; i < 4; i++) { var hx = i % 2 ? 1 : -1, hy = i > 1 ? 1 : -1; ctx.beginPath(); ctx.moveTo(ox + hx * s, oy + hy * (s - 10)); ctx.lineTo(ox + hx * s, oy + hy * s); ctx.lineTo(ox + hx * (s - 10), oy + hy * s); ctx.stroke(); }
      ctx.globalAlpha = 0.4; ctx.lineWidth = 1.4; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.moveTo(BX + 18, S.y); ctx.lineTo(ox, oy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    for (i = 0; i < on.length; i++) {                    // how long each has left: a ring that closes round the ball
      if (!(on[i][1] > 0)) continue;
      ctx.strokeStyle = "rgba(5,8,14,.4)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(BX, S.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = TINT[on[i][0]]; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(BX, S.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(on[i][1] / on[i][2], 0, 1)); ctx.stroke();
      r += 5.5;
    }
    if (S.shield) { ctx.strokeStyle = TINT.H; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.6; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(BX, S.y, 20, now, now + Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    var age = now - (S.powAt || -9);
    if (age < 0.45) { var e = 1 - Math.pow(1 - age / 0.45, 3); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - e; ctx.strokeStyle = S.powC; ctx.lineWidth = 7 * (1 - e) + 0.5; ctx.beginPath(); ctx.arc(BX, S.y, 16 + 80 * e, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  // Over the whole picture: the shockwave bends what is behind it, slow motion cools it, a rewind runs it back.
  function lens() {
    if (S.phase !== "play") return;
    var w = S.wave, sl = clamp((1 - (S.pace || 1)) / (1 - PW.pace), 0, 1), i;
    if (w) {
      var wx0 = w.x - S.dist, fade = clamp(1 - w.r / w.max, 0, 1), wide = 34 + w.r * 0.08;
      if (fxLevel && !CALM) {
        ctx.save(); ctx.beginPath(); ctx.arc(wx0, w.y, w.r, 0, Math.PI * 2); ctx.arc(wx0, w.y, Math.max(1, w.r - wide), 0, Math.PI * 2, true); ctx.clip();
        var z = 1 + 0.07 * (0.4 + fade); ctx.translate(wx0, w.y); ctx.scale(z, z); ctx.translate(-wx0, -w.y); ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, VW, VH); ctx.restore();
      }
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.25 + 0.6 * fade; ctx.strokeStyle = "#EAF4FF"; ctx.lineWidth = 2 + 7 * fade; ctx.beginPath(); ctx.arc(wx0, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.3 * fade; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(wx0, w.y, Math.max(1, w.r - 16), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (sl > 0.02 || S.back) {
      var g = grads["cool" + VW + !!S.back], c = S.back ? "92,70,190" : "20,86,150";
      if (!g) { g = gradKeep("cool" + VW + !!S.back, ctx.createRadialGradient(BX + 80, VH * 0.45, 60, VW / 2, VH * 0.5, Math.max(VW, VH) * 0.7)); g.addColorStop(0, "rgba(" + c + ",.05)"); g.addColorStop(1, "rgba(" + c + ",.55)"); }
      ctx.save(); ctx.globalAlpha = S.back ? 1 : sl; ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      if (S.back && !CALM) { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "#CFC4FF"; for (i = 0; i < 16; i++) { ctx.globalAlpha = 0.05 + 0.1 * Math.random(); ctx.fillRect(0, Math.random() * VH, VW, 1 + Math.random() * 2); } }
      ctx.restore();
    }
  }

  // Over anyone the ball could come down on: a ring that closes as the moment to dive comes, and fills when it is now.
  function crestOf(o) { return o.kind === "jump" ? FEET - o.jy - MAN : o.kind === "cam" ? CAM.low - o.jy - CAM.h / 2 : o.bot; }
  function fallTime(d) {                                 // how long a dive begun now takes to drop d
    var g = 3 * GRAV, v = Math.max(0, S.vy), full = (980 * 980 - v * v) / (2 * g);
    return d < full ? (Math.sqrt(v * v + 2 * g * d) - v) / g : (980 - v) / g + (d - full) / 980;
  }
  function targets() {
    for (var i = 0; i < S.obs.length; i++) {
      var o = S.obs[i], top = crestOf(o), drop = top - R - S.y, gap = o.x + o.w / 2 - S.dist - BX;
      if (o.kind === "gate" || o.down || o.passed || drop < 34 || gap < -10) continue;
      var early = (gap - S.speed * fallTime(drop)) / S.speed, on = Math.abs(early) * S.speed < o.w / 2 + 4;
      if (early > 0.75 || early < -0.2) continue;
      var x = o.x + o.w / 2 - S.dist, y = top - 16, r = 12 + 34 * clamp(early / 0.75, 0, 1);
      ctx.globalAlpha = on ? 1 : clamp(1.2 - early, 0.25, 0.85);
      ctx.strokeStyle = on ? GOLD : "#fff"; ctx.lineWidth = on ? 4 : 2; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = on ? GOLD : "#fff"; ctx.beginPath(); ctx.moveTo(x - 6, y - 4); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x, y + 5); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      return;                                            // the nearest one only
    }
  }
  function vignette() {                                  // darker corners
    var vig = grads["vig" + VW];
    if (!vig) { vig = gradKeep("vig" + VW, ctx.createRadialGradient(VW / 2, VH * 0.48, VH * 0.5, VW / 2, VH * 0.48, Math.max(VW, VH) * 0.78)); vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,.55)"); }
    ctx.fillStyle = vig; ctx.fillRect(0, 0, VW, VH);
  }
  function draw() {
    ctx.save();
    if (shake > 0.2 && !CALM) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    var zm = cam.z + (CALM ? 0 : cam.kick);
    if (zm > 1.001) { ctx.translate(BX, S.y); ctx.scale(zm, zm); ctx.translate(-BX, -S.y); }
    sky();
    field();
    spots(); gustsDraw();
    var i, x;

    if (S.phase === "play" && S.bestWas > 2 && !S.passedLong) {      // where the longest hang came down
      var bxLine = bestDist + BX - S.dist;                      // where it came down, whatever the speed of either punt
      if (bxLine < VW + 60) {
        ctx.strokeStyle = "rgba(255,205,0,.75)"; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(bxLine, 96); ctx.lineTo(bxLine, FEET); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    for (i = 0; i < S.obs.length; i++) {
      var o = S.obs[i];
      x = o.x - S.dist;
      if (o.gone) continue;                                       // he is in the air: see bodies()
      if (o.down) {                                               // knocked flat: it swings over from the foot, and settles with a bounce
        var ft = now - o.downAt, fe = ft < 0.42 ? 1.5 * (ft / 0.42) * (ft / 0.42) : 1.5 - 0.16 * Math.abs(Math.sin((ft - 0.42) * 11)) * Math.exp(-(ft - 0.42) * 6);
        ctx.save(); ctx.translate(x + o.w / 2, FEET); ctx.rotate(fe); ctx.translate(-(x + o.w / 2), -FEET);
      }
      if (o.dream && S.dreaming > 0) ctx.globalAlpha = 0.38;       // in a dream the nemesis is pale and harmless
      // whoever stopped the punt has a little jump about it
      var glee = o === S.killer && S.phase !== "play" && o.kind === "jump" ? Math.abs(Math.sin(now * 13)) * 6 * clamp(1.5 - (now - (S.diedAt || 0)), 0, 1) : 0;
      if (glee) { ctx.save(); ctx.translate(0, -glee); }
      if (o.kind === "gate") { if (o.bot < BASE - 20) gate(o, x); }
      else if (o.kind === "wall") { if (o.bot < FEET - 10) tower(x, o.w, o.bot); }
      else if (o.kind === "bench") { if (o.bot < BASE - 20) bench(x, o); }
      else if (o.kind === "cam") skyCam(x + o.w / 2, o, o.down);
      else returner(x + o.w / 2, o);
      if (glee) ctx.restore();
      if (debugBoxes) { ctx.strokeStyle = "#FF00FF"; ctx.lineWidth = 1.5; boxes(o).forEach(function (b) { ctx.strokeRect(b[0] - S.dist, b[1], b[2], b[3]); }); }
      ctx.globalAlpha = 1;
      if (o.down) ctx.restore();
    }
    for (i = 0; i < S.kernels.length; i++) {
      var kn = S.kernels[i];
      if (kn.got) continue;
      var kx = kn.x - S.dist, ky = kn.y + Math.sin(now * 3 + kn.ph) * 3;
      ctx.save(); ctx.translate(kx, ky); ctx.rotate(Math.sin(now * 2 + kn.ph) * 0.3);
      var kh = grads.corn;                                // a glow, so it reads against the crowd
      if (!kh) { kh = gradKeep("corn", ctx.createRadialGradient(0, 0, 2, 0, 0, 21)); kh.addColorStop(0, "rgba(255,221,80,.6)"); kh.addColorStop(1, "rgba(255,221,80,0)"); }
      if (kn.big) ctx.scale(1.7, 1.7); else if (kn.free) ctx.scale(0.82, 0.82);
      ctx.fillStyle = kh; ctx.fillRect(-21, -21, 42, 42);
      if (kn.spin) {                                      // it glows, and it is bigger
        var gl = 0.5 + 0.5 * Math.sin(now * 8 + kn.ph);
        ctx.fillStyle = "rgba(255,236,120," + (0.35 + gl * 0.35).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(0, 0, 21 + gl * 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
        ctx.scale(1.5, 1.5);
      }
      kernel(1.05);
      ctx.restore();
    }
    for (i = 0; i < S.helmets.length; i++) {
      var hm = S.helmets[i], qx = hm.x - S.dist, qy = hm.y + Math.sin(now * 3 + hm.ph) * 4;
      var qf = hm.gone ? clamp(1 - (now - hm.gone) / 0.25, 0, 1) : 1, qg = grads["orb" + hm.kind];
      if (qf <= 0) continue;
      if (!qg) { qg = gradKeep("orb" + hm.kind, ctx.createRadialGradient(0, 0, 14, 0, 0, 52)); qg.addColorStop(0, TINT[hm.kind] + "88"); qg.addColorStop(1, TINT[hm.kind] + "00"); }
      ctx.save(); ctx.globalAlpha = qf; ctx.translate(qx, qy); ctx.scale(2 - qf, 2 - qf);
      ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = qg; ctx.fillRect(-52, -52, 104, 104);
      ctx.strokeStyle = TINT[hm.kind]; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, 31, 9, now * 0.9 + hm.ph, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, 31, 9, -now * 0.7 + hm.ph, 0, Math.PI * 2); ctx.stroke();
      ctx.globalCompositeOperation = "source-over"; badge(hm.kind, 20); ctx.restore();
    }
    bodies();
    if (S.phase === "play" && S.dreaming <= 0 && S.superT <= 0 && !(S.lock > 0)) targets();
    for (i = 0; i < S.crows.length; i++) {
      var cr = S.crows[i];
      x = cr.x - S.dist;
      if (x > VW + 10) {                                // warn before it shows up
        ctx.fillStyle = "#FF3B30";
        ctx.beginPath(); ctx.moveTo(VW - 8, cr.y); ctx.lineTo(VW - 26, cr.y - 12); ctx.lineTo(VW - 26, cr.y + 12); ctx.closePath();
        if (S.phase === "play" && Math.sin(now * 14) > 0) ctx.fill();
      } else {
        ctx.strokeStyle = "rgba(255,255,255,.38)"; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x + 8, cr.y); ctx.lineTo(x + 8 - (cr.vx - S.speed) * 0.045, cr.y - cr.vy * 0.045); ctx.stroke();
        if (S.dreaming > 0) ctx.globalAlpha = 0.38;
        if (cr.punt) { ctx.save(); ctx.translate(x, cr.y); ctx.rotate(-now * 9); drawSym("F", 0, 0); ctx.restore(); }
        else flag(x, cr.y);
        ctx.globalAlpha = 1;
      }
    }

    for (i = 0; i < S.refs.length; i++) referee(S.refs[i].x - S.dist, S.refs[i]);

    // the punter, left behind once the ball is away
    var feet = GY + TURF_H * 0.5, px = BX - 16 - S.dist;
    if (px > -40) { footShadow(px, 14); player(px, feet, HOME, S.phase !== "intro" && S.t < 0.6 ? POSE.kick : POSE.stand); }
    // the ball, its trail and its shadow
    if (S.phase === "play" && S.trail.length > 1) {
      trailDraw();
    }
    // the ball's shadow on the grass: smaller and fainter the higher it flies, and flashing red when the ground is close
    var up = clamp((FLOOR - S.y) / (FLOOR - 30), 0, 1), low = S.phase === "play" && S.y > FLOOR - 72 && S.vy > 40 && S.safe <= 0;
    ctx.fillStyle = low ? "rgba(215,38,30," + (0.55 + 0.3 * Math.sin(now * 22)).toFixed(2) + ")" : "rgba(0,0,0," + (0.46 - 0.2 * up).toFixed(2) + ")";
    ctx.beginPath(); ctx.ellipse(BX + up * 6, feet + 3, 14 - 7 * up, 4.4 - 2 * up, 0, 0, Math.PI * 2); ctx.fill();
    if (S.phase === "intro" || (S.phase === "over" && S.rw >= 1)) {
      var gx = BX + 30, gTop = feet - 128, gH = 112, gW = 22, gv = gaugeNow();
      panel(gx, gTop, gW, gH);
      ctx.fillStyle = "#3A3E46"; ctx.fillRect(gx + 4, gTop + 4, gW - 8, gH - 8);
      var half = sweetHalf(), zoneTop = gTop + 4 + (gH - 8) * (1 - Math.min(1, SWEET + half)), zoneH = (gH - 8) * (Math.min(1, SWEET + half) - (SWEET - half));
      var my = gTop + 4 + (gH - 8) * (1 - gv), on = Math.abs(gv - SWEET) <= half;
      ctx.fillStyle = GOLD; ctx.fillRect(gx + 4, zoneTop, gW - 8, zoneH);   // the sweet spot
      ctx.fillStyle = "#fff"; ctx.fillRect(gx + 1, my - 1.3, gW - 2, 2.6);
      ctx.fillStyle = on ? GOLD : "#fff";
      ctx.beginPath(); ctx.moveTo(gx + gW + 13, my - 7); ctx.lineTo(gx + gW + 2, my); ctx.lineTo(gx + gW + 13, my + 7); ctx.closePath(); ctx.fill();
    }
    if (S.phase === "intro") drawBall(BX, feet - 9, -0.5);
    else {
      ctx.globalAlpha = S.phase === "play" && S.safe > 0.45 && !(S.superT > 0 || S.home || S.wave) ? 0.72 + 0.28 * Math.sin(now * 18) : 1;      // just saved: it pulses, and never leaves the picture
      var fall = S.phase === "play" ? clamp(S.vy / 640, 0, 1) * 0.14 : 0;   // flat on the tap, long on the way down
      ctx.save();
      ctx.translate(BX, S.y); ctx.scale(1 + S.sq * 0.28 - fall * 0.5, 1 - S.sq * 0.24 + fall);
      drawBall(0, 0, S.phase === "over" ? S.spin : S.ang, S.phase === "over" ? 0 : S.phase === "dead" ? now * 4 : now * 13); ctx.globalAlpha = 1;
      ctx.restore();
    }
    if (S.phase === "dead" && now - (S.bamAt || -9) < 0.3) {       // a burst of lines where it was stopped
      var bt = (now - S.bamAt) / 0.3;
      ctx.save(); ctx.translate(BX + 6, S.bamY); ctx.rotate(0.35);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 4 * (1 - bt) + 0.5; ctx.lineCap = "round";
      for (var ray = 0; ray < 8; ray++) {
        var ra = ray * Math.PI / 4, r0 = 10 + bt * 12, r1 = 18 + bt * 26;
        ctx.beginPath(); ctx.moveTo(Math.cos(ra) * r0, Math.sin(ra) * r0); ctx.lineTo(Math.cos(ra) * r1, Math.sin(ra) * r1); ctx.stroke();
      }
      ctx.restore();
    }
    if (S.phase === "play") powersDraw();

    // confetti and dust
    for (i = 0; i < particles.length; i++) {
      var pt = particles[i], fade = 1 - pt.life / pt.max;
      if (pt.life < 0) continue;
      // while the ball is up, anything near it goes faint, so the ball is never lost in the popcorn
      var clear = S.phase === "play" ? clamp((Math.sqrt((pt.x - BX) * (pt.x - BX) + (pt.y - S.y) * (pt.y - S.y)) - 40) / 90, 0.12, 1) : 1;
      if (pt.kind === "fw") {
        ctx.fillStyle = pt.col; ctx.globalAlpha = clamp(fade * 1.6, 0, 1) * clear;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(0.1, pt.size * (0.6 + fade * 0.6)), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (pt.kind === "dust" || pt.kind === "puff") {
        ctx.fillStyle = "rgba(235,240,230," + (fade * 0.45 * clear).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1.4 - fade * 0.4), 0, Math.PI * 2); ctx.fill();
      } else if (pt.kind === "ember") {
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fade; ctx.fillStyle = fade > 0.6 ? "#FFF1B0" : fade > 0.3 ? "#FFB21A" : "#D4480A";
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (0.4 + fade), 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else if (pt.kind === "spark") {
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fade; ctx.strokeStyle = fade > 0.55 ? "#FFF6D0" : "#FFB63A"; ctx.lineWidth = pt.size; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x - pt.vx * 0.035, pt.y - pt.vy * 0.035); ctx.stroke(); ctx.restore();
      } else if (pt.kind === "grass") {
        ctx.save(); ctx.globalAlpha = clamp(fade * 2.4, 0, 1) * clear; ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot + pt.life * 9);
        ctx.fillStyle = "#2F8A48"; ctx.fillRect(-pt.size * 0.5, -0.9, pt.size, 1.8);
        ctx.restore();
      } else {                                          // confetti, black and gold and white
        ctx.save(); ctx.globalAlpha = clamp(fade * 3, 0, 1) * clear; ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot + pt.life * 5);
        ctx.fillStyle = pt.pop < 0.35 ? GOLD : pt.pop < 0.46 ? "#fff" : "#1B1B1F";
        ctx.fillRect(-pt.size * 0.8, -pt.size * 0.4 * Math.cos(pt.life * 14 + pt.rot), pt.size * 1.6, Math.max(0.8, pt.size * 0.8 * Math.abs(Math.cos(pt.life * 14 + pt.rot))));
        ctx.restore();
      }
    }
    rushDraw(); falling();
    ctx.restore();
    lens();
    vignette();
    bloom();
    if (S.dreaming > 0 && S.phase === "play") {          // a soft glow while it lasts
      var dg = clamp(Math.min(10 - S.dreaming, S.dreaming) / 1.2, 0, 1) * 0.16;
      var dkey = "dream" + VW + "|" + dg.toFixed(3) + "|" + (dg * 0.8).toFixed(3), glow = grads[dkey];
      if (!glow) { glow = gradKeep(dkey, ctx.createRadialGradient(VW / 2, VH * 0.4, 20, VW / 2, VH * 0.4, Math.max(VW, VH) * 0.7)); glow.addColorStop(0, "rgba(255,244,214," + dg.toFixed(3) + ")"); glow.addColorStop(1, "rgba(255,205,0," + (dg * 0.8).toFixed(3) + ")"); }
      ctx.fillStyle = glow; ctx.fillRect(0, 0, VW, VH);
    }
    if (flash > 0.01 && !CALM) { ctx.fillStyle = "rgba(255,255,255," + (flash * 0.6).toFixed(2) + ")"; ctx.fillRect(0, 0, VW, VH); }

    if (S.phase === "intro") {
      if (away) { handOff("Hang Time"); loaded(); return; }
      sign(["Hang Time", rival ? "A friend scored " + rival.toLocaleString("en-US") + ". Beat it." : goalDone ? (streak > 1 ? "Day " + streak + " in a row. Tomorrow: " + Math.min(7, 3 + streak) + " spins." : "Today's goal is done. Nice.") : "Today: " + goal.text.toLowerCase() + " for 2 spins", "Tap on the gold to punt"], 190, "gold");
      if (slotVisible()) { chips(true); slotPanel(); }
      loaded();
      return;
    }
    hud();
    if (S.phase !== "over") { pocketDraw(); }
    if (S.phase === "over") {
      if (away) { handOff(lives > 0 ? "Life " + (gameLives - lives + 1) + " of " + gameLives : extraLives ? "Extra life" : "New game"); loaded(); return; }
      // three short lines: the score, where the game stands, and the one thing worth knowing
      var lines = [(S.newBest ? "New best: " : lives > 0 || extraLives ? "Score " : "Final score ") + S.pts.toLocaleString("en-US"),
                   lives > 0 ? lives + (lives === 1 ? " life left" : " lives left") : extraLives ? "Extra life won: this game goes on" : "Game over  \u00B7  Level " + levelOf(xp),
                   S.rankUp ? "Promoted to " + S.rankUp + "!  +2 spins" :
                   S.levelUp ? "Level " + S.levelUp + "!  +2 spins" :
                   S.goalDone ? "Daily goal done: +2 spins" :
                   S.unlocked ? "New ball: " + S.unlocked :
                   lives <= 0 && !S.newBest && bestPts - S.pts > 0 && bestPts - S.pts <= Math.max(60, bestPts * 0.25) ? "Only " + (bestPts - S.pts).toLocaleString("en-US") + " short of your best. Go again." :
                   lives <= 0 && gamePunts.length > 1 ? "Your punts: " + gamePunts.map(function (g) { return g.toLocaleString("en-US"); }).join(" + ") :
                   S.near ? S.near + ". Go again." :
                   lives > 0 && bestPts > S.pts ? (bestPts - S.pts).toLocaleString("en-US") + " to beat your best" + (lives === 1 ? "  \u00B7  last life scores double" : "") :
                   lives > 0 ? (lives === 1 ? "Last life scores double. Push the record." : "Ahead of your best. Keep going.") :
                   S.kind];
      sign(lines, slotVisible() ? (VW < 560 ? 176 : 158) : 146, S.newBest ? "gold" : "dark", S.wait);
      if (slotVisible()) slotPanel(); else drillCard(208, S.wait);
      loaded();
    }
  }

  var last = 0, STEP = 1 / 120, owing = 0, stepS = null, stepY = 0, stepX = 0;
  // While the field is scrolled out of view the game goes on but nothing is drawn. (No IntersectionObserver: always drawn.)
  var inView = true;
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver(function (seen) { inView = seen[seen.length - 1].isIntersecting; }).observe(canvas);
  }
  function frame(ts) {
    var dt = Math.min(0.034, (ts - last) / 1000 || 0);
    var was = last; last = ts;
    requestAnimationFrame(frame);                         // asked for first, so one bad frame can never stop the game
    // The physics runs in steps of its own, 120 a second on any screen, so the ball flies the same on all of them.
    // The picture is drawn at the ball's place between the last two steps.
    if (!paused) for (owing = Math.min(owing + dt, 0.05); owing >= STEP; owing -= STEP) { stepS = S; stepY = S.y; stepX = S.dist; update(STEP); }
    if (!inView) return;
    pace(ts - was);
    var y1 = S.y, x1 = S.dist, part = owing / STEP, between = stepS === S && S.phase === "play" && !paused;
    if (between) { S.y = lerp(stepY, y1, part); S.dist = lerp(stepX, x1, part); }
    draw();
    if (between) { S.y = y1; S.dist = x1; }
    if (paused) {
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, 0, VW, VH);
      sign(["Paused", "Tap to keep going"], 220, "gold");
    }
  }

  // For testing only: open the page with #cctest to let a script read the game and tap.
  if (/cctest/.test(location.hash) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__cc = { scene: function (n, amount) { sceneBase = n; for (var k in wx) wx[k] = 0; if (n === 2) wx.rain = 1; if (n === 3) wx.snow = 1; if (n === 4) wx.black = 1; tod = n ? 2 : 0; }, level: function (n) { if (n !== undefined) fxLevel = n; return fxLevel; }, state: function () { return S; }, tap: tap, ballX: function () { return BX; },
                    step: function (dt, quiet) { update(dt || 1 / 60); if (!quiet) draw(); }, boxes: function (on) { debugBoxes = !!on; },
                    hits: function (o, y) { return touches(o, S.dist + BX, y); },
                    geo: function () { return { FEET: FEET, FLOOR: FLOOR, BASE: BASE, GY: GY, VW: VW }; },
                    goals: { x: goalX, open: openGoal, ahead: goalAhead }, dive: function (on) { diving = on; }, momentum: momentum, domino: function (x) { fling(x, 900, true); }, ball: function (id) { ballId = id; }, drills: function () { return drill; }, crest: function (o) { return crestOf(o); }, fall: fallTime,
                    dream: function () { S.dreamAt = S.t + 0.3; }, hold: function (on) { held = on; },
                    rtp: measureRtp, start: measureStart, rtpAt: rtpAt, gauge: gaugeNow, superPunt: function () { pocket = "S"; }, care: function (d, hot) { if (d !== undefined && d !== null) dry = d; if (hot !== undefined) hotLeft = hot; return { dry: dry, hotLeft: hotLeft, mercyNext: mercyNext, idleGift: idleGift, math: careMath() }; }, popcorn: popcorn, use: usePower, pocket: function (c) { if (c !== undefined) pocket = c; return pocket; }, played: function (n) { if (n !== undefined) played = n; return played; }, blockers: function () { pocket = "B"; }, lives: function (n) { if (n !== undefined) lives = n; return lives; },
                    force: function (syms) { forced = syms; }, golds: function (n) { if (n !== undefined) golds = n; return golds; },
                    kit: function (k) { if (k !== undefined) { pocket = k.charAt(0); rack = k.slice(1).split(""); kitSave(); } return pocket + rack.join(""); },
                    extra: function () { return extraLives; }, fx: function () { return { flights: flights.length, shownBank: shownBank, shownPot: shownPot, bank: bank }; }, pot: function (n) { if (n !== undefined) pot = n; return pot; }, pull: pull, keepIt: keep, pick: function (i) { pickNow(i); }, touchdown: function () { ui.td = 1; }, card: function (c) { if (c !== undefined) card = c; return card; }, stamp: stamp, tapSlot: slotTap, finishNow: function () { die("Downed"); },
                    spins: function (n) { spins += n || 0; board(); return spins; }, slot: function () { return ui; },
                    spin: function () { return spinOnce(MATH, 9999); },                     // one raw result at the normal odds (it feeds the pot)
                    settleNow: function () { if (ui.state === "spinning") { reelsLand(); ui.stopped = 3; settle(); } },   // the reels land at once and the pull is settled
                    slots: function () { return { SLOTS: SLOTS, BOOSTS: BOOSTS, KICK: KICK, MATH: MATH, lent: lent }; },
                    reels: function () { return reel.map(function (r, i) { var j = Math.round(r.q); return { q: r.q, v: r.v, moving: r.moving, armed: !!r.armed, J: r.J, seam: r.seam, kind: r.kind, line: symAt(i, j), above: symAt(i, j - 1), below: symAt(i, j + 1) }; }); },
                    symAt: symAt, missSyms: missSyms, flashes: flashes,
                    cob: function (n) { if (n !== undefined) cob = n; return cob; },
                    lever: { grab: leverGrab, to: leverTo, release: leverRelease } };
  }

  window.addEventListener("resize", resize);
  reset();
  resize();
  soundLabel();
  board();
  goalShow();
  buildShow();
  setInterval(function () {
    var was = spins;
    refill();
    if (dayKey(0) !== spinDay && S.phase !== "play") { dailySpins(); goalToday(); goalShow(); drawMandala(); }   // midnight came with the page open
    if (spins !== was) board();
  }, 5000);
  buildBalls();
  drawMandala();
  requestAnimationFrame(frame);
})();
