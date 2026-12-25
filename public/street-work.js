// Hang Time: the workshop. It builds the town's models on a thread of its own, so that a new street never makes the ball stutter.
// street.js starts it, says which files the models are in, and then asks for them by name, nearest first. Each part of town is a
// file of its own, fetched when the ball is on its way there.
(function () {
  "use strict";
  var me = self, lights = {}, from = {}, later = {}, lit = {}, given = {}, wants = [], busy = false, sizes = {}, ruler = null, hold = false, line = { n: 0, ms: 0, to: 0 }, slow = false, turn = typeof MessageChannel === "function" ? new MessageChannel() : null; if (turn) turn.port1.onmessage = function () { next(); };
  me.window = me;                                            // the model files hang everything on window
  if (!me.document) me.document = { createElement: sheet };  // and some keep a drawing they use over and over, a tuft of grass say, on a canvas of its own
  function sheet() { var o = new OffscreenCanvas(300, 150), g = o.getContext; o.getContext = function (k) { return g.call(o, k, { willReadFrequently: true }); }; return o; }

  // A shape kept to be filled over and over (Path2D) cannot be sent to the page. One that remembers how it was drawn can be written down like everything else.
  if (typeof me.Path2D === "function") me.Path2D = (function (P) {
    return function (d) {
      var s = d === undefined ? new P() : new P(d); s.said = d === undefined ? [] : d.said ? d.said.slice() : null;
      "arc arcTo bezierCurveTo closePath ellipse lineTo moveTo quadraticCurveTo rect roundRect".split(" ").forEach(function (k) { var f = s[k]; if (f) s[k] = function () { if (s.said) s.said.push([k, Array.prototype.slice.call(arguments)]); return f.apply(s, arguments); }; });
      s.addPath = function (o, m) { if (s.said && o.said && !m) s.said = s.said.concat(o.said); else s.said = null; P.prototype.addPath.apply(s, arguments); }; return s;
    };
  })(me.Path2D);

  // A sign that is drawn rather than lettered comes with a function, and functions cannot be sent. So it is run here on a canvas
  // that only writes down what it was told, and the page plays that back on a real one. A long drawing without lettering (a bed of
  // grass can take a hundred thousand strokes) is painted here instead, and the page is told to put up the finished picture. It is
  // painted by the processor (willReadFrequently), because that many strokes in one go can choke a graphics chip.
  var LONG = {}, MANY = 700;
  function picture(draw, w, h) {
    var late = false, x, o; if (typeof OffscreenCanvas !== "function") return null;
    try { o = sheet(); o.width = w; o.height = h; x = o.getContext("2d"); x.textBaseline = "middle"; x.textAlign = "center"; x.lineJoin = "round"; ["fillText", "strokeText"].forEach(function (k) { x[k] = function () { late = true; }; }); draw(x, w, h, me.RCTown.face); return late ? null : o.transferToImageBitmap(); } catch (e) { return null; }
  }
  function drawn(draw, w, h, send) {
    var p; if (typeof OffscreenCanvas === "function") try { return tape(draw, w, h, MANY, send); } catch (e) { if (e !== LONG) throw e; p = picture(draw, w, h); }
    if (!p) return tape(draw, w, h, 0, send); send.push(p); return [["drawImage", [p, 0, 0, w, h]]];
  }
  function tape(draw, w, h, most, send) {
    var copies = new Map(), told = {}, log = [], words = false, made = 0, kept = {}, known = "arc arcTo beginPath bezierCurveTo clearRect clip closePath ellipse fill fillRect fillText lineTo moveTo quadraticCurveTo rect restore rotate roundRect save scale setLineDash setTransform stroke strokeRect strokeText transform translate".split(" "), c = { canvas: { width: w, height: h } };
    function plain(v) { return v && v.ink ? { ink: v.ink } : v; }
    function put(e) { log.push(e); if (most && !words && log.length > most) throw LONG; }
    known.forEach(function (k) { c[k] = function () { put([k, Array.prototype.map.call(arguments, plain)]); }; });
    ["fill", "stroke", "clip"].forEach(function (k) { var f = c[k]; c[k] = function (p) {
      if (!(p && typeof p === "object")) return f.apply(c, arguments); if (!p.said) { if (most && !words) throw LONG; throw new Error("a shape made from a string or moved about cannot be sent: draw it with lines"); }
      put(["beginPath", []]); p.said.forEach(put); f.apply(c, Array.prototype.slice.call(arguments, 1)); }; });
    // Another canvas put down on this one cannot be written down, so the whole drawing is painted here; and if it has words in it too, a copy of that canvas goes with the notes.
    c.drawImage = function (img) { if (most && !words) throw LONG; var a = Array.prototype.slice.call(arguments), p = copies.get(img), o; if (!p) { o = sheet(); o.width = img.width; o.height = img.height; o.getContext("2d").drawImage(img, 0, 0); p = o.transferToImageBitmap(); copies.set(img, p); if (send) send.push(p); } a[0] = p; log.push(["drawImage", a]); };
    // Dots set one by one are the same: a picture of their own
    c.createImageData = function (a, b) { return typeof a === "object" ? new ImageData(a.width, a.height) : new ImageData(a, b); };
    c.putImageData = function (d, x, y) { if (most && !words) throw LONG; var o = sheet(), p; o.width = d.width; o.height = d.height; o.getContext("2d").putImageData(d, 0, 0); p = o.transferToImageBitmap(); if (send) send.push(p); log.push(["drawImage", [p, x, y]]); };
    ["createLinearGradient", "createRadialGradient"].forEach(function (k) { c[k] = function () { var id = ++made; log.push(["+" + k, Array.prototype.slice.call(arguments), id]); return { ink: id, addColorStop: function (a, b) { log.push(["+stop", [a, b], id]); } }; }; });
    c.measureText = function (t) { words = true; var m = measure(String(t), kept.font || "10px sans-serif", parseFloat(kept.letterSpacing) || 0); told[kept.font + "|" + t] = m.width; return m; };
    // Whatever was said about a word's width is held to: drawn no wider than that, it can never run off the end of its sign.
    ["fillText", "strokeText"].forEach(function (k) { c[k] = function (t, x, y, wide) { words = true; var a = [String(t), x, y], said = told[kept.font + "|" + t]; if (wide === undefined) wide = said; if (wide !== undefined) a.push(wide); log.push([k, a]); }; });
    "fillStyle strokeStyle lineWidth lineCap lineJoin miterLimit font textAlign textBaseline globalAlpha globalCompositeOperation shadowColor shadowBlur shadowOffsetX shadowOffsetY letterSpacing lineDashOffset filter".split(" ").forEach(function (k) { Object.defineProperty(c, k, { get: function () { return kept[k]; }, set: function (v) { kept[k] = v; put(["=" + k, plain(v)]); } }); });
    draw(c, w, h, me.RCTown.face); return log;
  }

  // This thread has none of the page's fonts, so the page sends a ruler: for each face the width of every letter at 100 px, and how far
  // its ink goes left, right, up and down. {set: the letters, faces: {"i700'Roboto',...": [[width, left, right, up, down], ...]}}
  function measure(t, font, space) {
    var m = /^\s*(italic\s+)?(\d+|bold|normal)?\s*([\d.]+)px\s+(.*)$/.exec(font) || [0, "", "400", 10, ""], z = +m[3] / 100, g = m[2] === "bold" ? 700 : +m[2] || 400, f = ruler && ruler.faces[(m[1] ? "i" : "") + (g < 600 ? 400 : g < 900 ? 700 : 900) + m[4].trim()], w = 0, l = 0, r = 0, up = 0, dn = 0;
    if (!f) return { width: t.length * (52 * z + space) };
    for (var i = 0; i < t.length; i++) { var q = f[ruler.set.indexOf(t.charAt(i))] || f[ruler.set.indexOf("n")] || [52, 0, 52, 72, 1]; if (!i) l = q[1]; r = w + q[2]; up = Math.max(up, q[3]); dn = Math.max(dn, q[4]); w += q[0] + space / z; }
    return { width: w * z, actualBoundingBoxLeft: l * z, actualBoundingBoxRight: r * z, actualBoundingBoxAscent: up * z, actualBoundingBoxDescent: dn * z };
  }

  // On a slow line the workshop used to stand idle for every file. Now the next two parts of town that will be wanted are on their way while it builds from those that are here.
  // got: the text of a file and of its light once they have come; 0 when they would not (then it is fetched in the ordinary way, when its turn comes)
  var AHEAD = 2, got = {}, under = 0, bare = {};
  function now() { return me.performance && performance.now ? performance.now() : Date.now(); }
  // When files were asked for, when they were here and how many bytes were sent for them, by the browser's own book. (This thread's clock is no good for it: it only looks at it again when it has finished what it
  // is building, and then a good line seems a poor one.) Nothing, if they had been here before
  function took(us, t0, long) {
    var e = [], n = 0; try { us.forEach(function (u) { var q = u && performance.getEntriesByName(new URL(u, me.location.href).href).pop(); if (q && q.responseEnd > 0) e.push(q); }); } catch (x) { e = []; }
    e.forEach(function (q) { n += q.transferSize || 0; }); if (e.length && e[0].transferSize !== undefined && n < 3000) return null; if (!e.length) return { from: t0, to: now(), n: long / 2.4 };
    return { from: Math.min.apply(null, e.map(function (q) { return q.startTime; })), to: Math.max.apply(null, e.map(function (q) { return q.responseEnd; })), n: n || long / 2.4 };
  }
  function ahead() {
    if (typeof fetch === "function") for (var i = 0; i < wants.length && under < AHEAD; i++) { var a = from[wants[i]]; if (a && later[a] && !given[wants[i]] && got[a] === undefined) bring(a); }
  }
  function bring(a) {
    got[a] = null; under += 1; var held = true, t0 = now(), l = slow ? "" : lights[a]; if (!l && lights[a]) lit[a] = "no time";      // on a poor line only the models: their traced light is two thirds of what there is to send, and without it a model guesses its own
    function free() { if (held) { held = false; under -= 1; } }
    setTimeout(function () { if (held) { free(); ahead(); } }, 20000);      // a line that has gone dead says nothing for minutes: the other files do not wait for it
    Promise.all([a, l].map(function (u) { return u ? fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }) : ""; })).catch(function () { return 0; }).then(function (t) { got[a] = t; if (t && (t0 = took([a, l], t0, t[0].length + t[1].length))) { line.n += t0.n; line.ms += Math.max(1, Math.min(3000, t0.to - Math.max(t0.from, line.to))); line.to = Math.max(line.to, t0.to); t0 = line.n / line.ms; me.postMessage({ line: t0 }); slow = t0 < (slow ? 330 : 220); AHEAD = slow ? 1 : 2; } free(); if (!busy) next(); else ahead(); });
  }
  function here(n) { var a = from[n]; return !a || !later[a] || typeof fetch !== "function" || got[a] === 0 || !!got[a]; }
  function run(u, text) {
    if (text) try { var b = URL.createObjectURL(new Blob([text], { type: "text/javascript" })); try { importScripts(b); return; } finally { URL.revokeObjectURL(b); } } catch (e) { /* not allowed to run it from memory: from the address, then */ }
    importScripts(u);
  }

  // How far a model really goes, from the middle of its plot. Some have a hill, a slope or a canopy that goes a long way past it
  function span(d) { var F = new Float32Array(d.buf), r = 0, i, x, z; for (i = 0; i < F.length; i += 10) { x = F[i] - d.w / 2; z = F[i + 2] + d.d / 2; r = Math.max(r, x * x + z * z); } return Math.sqrt(r); }

  // From afar the smallest parts of a model are less than a point of the picture. A second list of its triangles, behind the others, goes without them: a fiftieth of its surface at most, and none larger than half a point
  // from d.fd yards on (in a picture 1,300 points high). d.nf: how many corners are in that list
  function coarse(d) {
    var F = new Float32Array(d.buf), ix = d.ix, n = d.n / 3, A = new Float32Array(n), all = 0, gone = 0, most = 0, kept = 0, t, i, o, S; if (n < 300) return;
    for (t = 0; t < n; t++) { var a = ix[t * 3] * 10, b = ix[t * 3 + 1] * 10, c = ix[t * 3 + 2] * 10, ux = F[b] - F[a], uy = F[b + 1] - F[a + 1], uz = F[b + 2] - F[a + 2], vx = F[c] - F[a], vy = F[c + 1] - F[a + 1], vz = F[c + 2] - F[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; all += A[t] = Math.sqrt(x * x + y * y + z * z) / 2; }
    S = A.slice().sort(); for (i = 0; i < n && S[i] < 1.3 && (gone += S[i]) < all * 0.02; i++) most = S[i]; for (t = 0; t < n; t++) if (A[t] > most) kept += 1; if (kept > n * 0.88) return;
    o = ix.length; d.ix = new Uint32Array(o + kept * 3); d.ix.set(ix); for (t = 0; t < n; t++) if (A[t] > most) { d.ix[o++] = ix[t * 3]; d.ix[o++] = ix[t * 3 + 1]; d.ix[o++] = ix[t * 3 + 2]; } d.nf = kept * 3; d.fd = 652 * Math.sqrt(most);
  }

  function next() {
    var name, i = 0, a, d, send = []; wants = wants.filter(function (n) { return !given[n]; }); ahead(); while (i < wants.length && (!here(wants[i]) || (hold && !bare[wants[i]]))) i += 1;      // the first of the list whose file has come (and, until the page has measured its letters, that has nothing written on it)
    name = wants.splice(i, 1)[0]; if (!name) { busy = false; return; } busy = true; given[name] = true;
    try {
      a = from[name]; if (a && later[a]) { run(a, got[a] && got[a][0]); delete later[a]; }      // the first model wanted from this part of town: fetch the file it is in
      if (a && lights[a] && !lit[a]) { lit[a] = true; try { run(lights[a], got[a] && got[a][1]); } catch (e) { /* no traced light: the model guesses its own */ } }
      if (a && got[a]) got[a] = 1;
      d = me.RCTown.pack(name, (me.RCTownLight || {})[name]); d.jobs = d.jobs.map(function (j) { var q = {}, k; for (k in j.q) if (typeof j.q[k] !== "function") q[k] = j.q[k]; if (j.q.draw) try { q.tape = drawn(j.q.draw, j.r.w, j.r.h, send); } catch (x) { q.tape = []; if (me.console) console.warn("a drawing on " + name + ": " + (x && x.message || x)); } return { r: j.r, q: q }; });
      d.spots = d.spots.map(function (s) { return { what: s.what, p: s.p, turn: s.turn, h: s.h, q: { pose: s.q.pose, kind: s.q.kind } }; });
      d.out = span(d); coarse(d); send.push(d.buf, d.ix.buffer); if (d.px) send.push(d.px.buffer); me.postMessage({ made: d }, send);
    } catch (e) { me.postMessage({ failed: name, why: String(e && e.message || e) }); if (a && later[a]) { delete given[name]; delete got[a]; wants = wants.filter(function (n) { return from[n] !== a; }); } }      // no connection just then: it may be asked for again
    if (turn) turn.port2.postMessage(0); else setTimeout(next, 0);      // lets a newer list of wants in between two models. (A timer would do, but a browser makes it wait: up to a fifth of a second in a tab that is not in front)
  }

  me.onmessage = function (e) {
    var d = e.data;
    if (d.letters === "wait") hold = true;                  // the page is not ready to say when: it will send "soon"
    else if (d.letters === "soon") { hold = true; setTimeout(function () { hold = false; if (!busy) next(); }, 3000); }       // the page is still fetching its fonts. Not for ever, though
    else if (d.letters) { ruler = d.letters; hold = false; if (!busy) next(); }
    if (d.slow) { slow = true; AHEAD = 1; }
    if (d.files) {
      // town-index.js lists what is in each file and how big it is, so a file waits until something in it is wanted
      d.files.forEach(function (f) {
        var plain = f.at.split("/").pop().split("?")[0], list = me.RCTownIndex && me.RCTownIndex[plain], had = me.RCTown ? me.RCTown.sizes() : {}, now, k; if (f.light) lights[f.at] = f.light;
        if (list) { later[f.at] = true; for (k in list) { from[k] = f.at; sizes[k] = list[k]; } return; }
        var x = null, i; for (i = 0; i < 3; i++) try { importScripts(f.at); x = null; break; } catch (e) { x = e; }      // without the kit or the index there would be no town at all: tried three times
        if (x) { me.postMessage({ missing: f.at, why: String(x && x.message || x) }); return; }
        if (me.RCTown) { now = me.RCTown.sizes(); for (k in now) if (!had[k]) { from[k] = f.at; sizes[k] = now[k]; } }
      });
      me.postMessage({ sizes: sizes, from: from });
    }
    if (d.want) { (d.lost || []).forEach(function (n) { delete given[n]; }); wants = d.want.slice(); if (d.bare) { wants = []; d.want.forEach(function (n) { var all = (me.RCTownIndex || {})[n]; wants = wants.concat(all ? Object.keys(all) : n); }); wants.forEach(function (n) { bare[n] = true; }); } if (!busy) next(); else ahead(); }
  };
})();
