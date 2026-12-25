// Loads hang-time.js under stubbed DOM / canvas / storage so the test hook (window.__cc) can drive it.
// Usage: var H = require("./harness")(initialStorageObject, opts); H.cc is window.__cc; H.store is the storage map.
// (A copy of the 2026-12-02 audit's harness, with the game's path made relative to the repo and a few more stubs.)
//
// opts (all optional):
//   search   location.search for the page
//   Date     a Date class for the game to use (a fake clock)
//   random   a function to stand in for Math.random
//   io       true: give the page an IntersectionObserver; H.io(visible) tells it the field came into view or left
//   audio    true: give the page an AudioContext stub that counts what it is asked to make
//   game     the path of the game file to load (default public/hang-time.js), e.g. a saved copy to compare against
// Returned besides cc/store: fire(target, type, ev) dispatches to listeners added on "window", "document" or an
// element id; calls counts every canvas method called, by name; log records [method, args] when opts.record;
// frame(ts) runs the animation frame the game last asked for.
var fs = require("fs"), vm = require("vm"), path = require("path");
var GAME = path.join(__dirname, "../../public/hang-time.js");
module.exports = function (init, opts) {
  opts = opts || {};
  var store = Object.assign({ "rollcorn-hang-struck": "9", "rollcorn-hang-saved": "9" }, init || {});
  var listeners = {};
  function on(target) { return function (type, fn) { (listeners[target + ":" + type] = listeners[target + ":" + type] || []).push(fn); }; }
  function fire(target, type, ev) { (listeners[target + ":" + type] || []).forEach(function (fn) { fn(ev || { preventDefault: function () {}, target: {} }); }); }
  var noop = function () {};
  var calls = {}, log = [];
  function counted(k) {
    return function () {
      calls[k] = (calls[k] || 0) + 1;
      if (opts.record) log.push([k, Array.prototype.slice.call(arguments)]);
      if (k === "measureText") return { width: 10 };
      if (k === "createLinearGradient" || k === "createRadialGradient") return { addColorStop: noop };
    };
  }
  var ctx = new Proxy({}, {
    get: function (t, k) {
      if (k in t) return t[k];
      if (k === "roundRect") return undefined;
      return counted(k);
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
  function el(id) {
    var e = { id: id, classList: { toggle: noop, add: noop, remove: noop }, hidden: false, title: "", style: {}, children: [], disabled: false, width: 360, height: 360, clientWidth: 960,
              getContext: function () { return ctx; }, addEventListener: on(id), setAttribute: noop, focus: noop, blur: noop,
              appendChild: function (c) { this.children.push(c); }, getBoundingClientRect: function () { return { left: 0, top: 0, bottom: 480, right: 960 }; },
              toDataURL: function () { return ""; }, closest: function () { return null; }, tagName: "DIV" };
    var text = "";                                        // as in a page, setting the text takes away the children
    Object.defineProperty(e, "textContent", { get: function () { return text; }, set: function (v) { text = String(v); e.children.length = 0; }, enumerable: true, configurable: true });
    return e;
  }
  var els = {};
  var document = {
    getElementById: function (id) { return els[id] = els[id] || el(id); },
    createElement: function (t) {                         // its listeners are its own, so they go when it does
      var e = el("new-" + t), own = {};
      e.tagName = t.toUpperCase(); e.click = noop; e.listeners = own;
      e.addEventListener = function (type, fn) { (own[type] = own[type] || []).push(fn); };
      return e;
    },
    documentElement: { classList: { toggle: noop } }, addEventListener: on("document"), hidden: false, activeElement: null
  };
  var rafs = [];
  var localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; },
    key: function (i) { return Object.keys(store)[i]; }, get length() { return Object.keys(store).length; }
  };
  var win = {
    addEventListener: on("window"), matchMedia: function (q) { return { matches: !!opts.calm && /reduced-motion/.test(q) }; }, devicePixelRatio: 2, innerWidth: 1200, innerHeight: 900,
    requestAnimationFrame: function (f) { rafs.push(f); }
  };
  var audioMade = { buffers: 0, sources: 0 };
  if (opts.audio) {
    var node = function () { return { connect: noop, start: noop, stop: noop, type: "", frequency: { value: 0, setValueAtTime: noop, exponentialRampToValueAtTime: noop }, gain: { value: 0, setValueAtTime: noop, exponentialRampToValueAtTime: noop } }; };
    win.AudioContext = function () {
      this.state = "running"; this.currentTime = 0; this.sampleRate = 48000; this.destination = {};
      this.resume = noop; this.createOscillator = node; this.createGain = node; this.createBiquadFilter = node;
      this.createBufferSource = function () { audioMade.sources += 1; return node(); };
      this.createBuffer = function (ch, len) { audioMade.buffers += 1; var d = new Float32Array(len); return { getChannelData: function () { return d; } }; };
    };
  }
  var observers = [];
  var M = Math;
  if (opts.random) { M = Object.create(Math); M.random = opts.random; }
  var sandbox = {
    window: win, document: document, localStorage: localStorage, navigator: {}, location: { hash: "#cctest", hostname: "localhost", search: opts.search || "" },
    Image: function () { return {}; }, requestAnimationFrame: win.requestAnimationFrame, setInterval: function (f) { sandbox._interval = f; }, setTimeout: noop,
    console: console, Math: M, Date: opts.Date || Date, JSON: JSON
  };
  if (opts.io) {
    sandbox.IntersectionObserver = function (fn) { var o = { fn: fn, targets: [] }; observers.push(o); this.observe = function (t) { o.targets.push(t); }; this.disconnect = noop; this.unobserve = noop; };
  }

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../public/flight.js"), "utf8"), sandbox, { filename: "flight.js" });
  var code = fs.readFileSync(opts.game || GAME, "utf8");
  vm.runInContext(code, sandbox, { filename: "hang-time.js" });
  return { cc: win.__cc, store: store, fire: fire, els: els, document: document, sandbox: sandbox, interval: function () { sandbox._interval(); },
           calls: calls, log: log, audio: audioMade, observers: observers,
           io: function (visible) { observers.forEach(function (o) { o.fn(o.targets.map(function (t) { return { target: t, isIntersecting: visible }; })); }); },
           frame: function (ts) { var f = rafs[rafs.length - 1]; f(ts); } };
};
