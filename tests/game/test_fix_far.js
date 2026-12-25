// The way through the city as a player meets it, punt after punt: the places everybody looks for come early, and what he has just seen does not come straight back.
const assert = require("assert"), A = require("../../public/flight.js");
const PLACE = { airliner: { "clinton-1": 139 }, marcos: { "linn-w0": 124, "melrose-n": 76 }, hospital: { "hawkins-e": 106 }, angel: { angel: 56 }, phi: { psi: 77 }, alpha: { "college-e": 45 }, landing: { "landing-9n": 60, "landing-9s": 285, "landing-2w": 76, "landing-2e": 128 }, dorms: { "dorms-1": 157, "dorms-2": 60, "grand-1": 80, mayflower: 40 }, melrose: { "melrose-s": 30, "melrose-n": 30 } };
function dice(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function punt(f, far) { const road = []; for (let z = 0; ; z = Math.min(far, z + 60)) { f.z = z; f.lay(); f.road.forEach(e => { if (!road.some(o => o.a === e.a)) road.push(e); }); f.obs.length = f.corn.length = 0; if (z >= far) return road.filter(e => e.a < far && e.k !== "bowl"); } }
let good = 0, bad = 0; function test(name, fn) { try { fn(); good++; } catch (e) { bad++; console.log("FAIL " + name + "\n   " + e.message); } }
test("an ordinary player has seen every place people look for within eight punts", function () {
  for (let p = 0; p < 200; p++) { const r = dice(p * 977 + 5), f = new A.Flight(() => {}, r), left = new Set(Object.keys(PLACE)); for (let n = 0; n < 8; n++) { if (n) f.reset(); const far = 1300 + 1200 * r(); punt(f, far).forEach(e => { for (const k of [...left]) if (PLACE[k][e.k] && e.a + PLACE[k][e.k] < far) left.delete(k); }); } assert.strictEqual(left.size, 0, "player " + p + " never saw " + [...left]); }
});
test("a punt that ends in the middle of a long stretch still counts, and the next one goes another way", function () {
  for (let p = 0; p < 60; p++) { const r = dice(p + 31), f = new A.Flight(() => {}, r); let was = ""; for (let n = 0; n < 6; n++) { if (n) f.reset(); const now = punt(f, 900 + 1500 * r()).slice(0, 2).map(e => e.k).join(); assert(now !== was, "the same way twice: " + now); was = now; } }
});
test("what a player saw on one punt is not among the first six places of the next", function () {
  for (let p = 0; p < 60; p++) { const r = dice(p + 77), f = new A.Flight(() => {}, r); let last = []; for (let n = 0; n < 5; n++) { if (n) f.reset(); const far = 1300 + 1200 * r(), road = punt(f, far); road.slice(1, 7).forEach(e => assert(last.indexOf(e.k) < 0, e.k + " again at once")); last = road.slice(1).filter(e => far > e.a + 0.5 * (e.b - e.a)).map(e => e.k); } }
});
console.log(good + " passed, " + bad + " failed");
