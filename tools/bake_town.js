#!/usr/bin/env node
// Works out the light on every building in public/town*.js: from spots all over each wall it looks in hundreds of directions, and
// follows the light on through a few bounces, so signs glow on brick, windows spill onto the sidewalk and awnings cast soft
// shadows. Each light point then gets the value that comes nearest to what was seen at the spots round it: fit() says how. The
// answers go in public/town-light.js. Run it again whenever a model changes.
//
//   node tools/bake_town.js                      every model, into public/town-light.js
//   node tools/bake_town.js airliner englert     only these (the rest of the file is kept)
//   --rays 96     how many directions to look in for each light point (1024 when left out; 128 is a fast draft)
//   --only name   load only public/town-<name>.js, and bake every model in it unless some are named
//   --to FILE     write to this file instead (for trying things out)
//   --jobs 4      how many at once       --list   what each model holds
//   --index       only write public/town-index.js: which model is in which file, and how big (street-work.js reads it)
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os"), { Worker, isMainThread, workerData, parentPort } = require("worker_threads");
const PUB = process.env.TOWN_PUB || path.join(__dirname, "..", "public"), MAX = 10, GRID = 4;

function load() {
  const w = {}; w.window = w; const box = vm.createContext(w); w.Math = Math; w.console = console;
  const files = fs.readdirSync(PUB).filter(f => /^town.*\.js$/.test(f) && f !== "town-light.js" && f !== "town-index.js").sort((a, b) => (a === "town.js" ? -1 : b === "town.js" ? 1 : a < b ? -1 : 1));
  const only = (/--only[ =](\S+)/.exec(process.argv.slice(2).join(" ")) || [])[1] || (workerData && workerData.only);
  files.filter(f => f === "town.js" || !only || only.split(",").some(o => (files.indexOf("town-" + o + ".js") >= 0 ? f === "town-" + o + ".js" : f.indexOf(o) >= 0))).forEach(f => { try { vm.runInContext(fs.readFileSync(f === "town.js" && process.env.TOWN_KIT || path.join(PUB, f), "utf8"), box, { filename: f }); } catch (e) { if (f === "town.js" || only) throw e; if (isMainThread) console.error("skipped " + f + ": " + e.message); } }); return w.RCTown;
}

// Several of these may be started at once. They take turns, five at a time, so the computer stays usable: whoever holds a place
// touches its file every second or so, and a place whose file has gone cold is free again.
async function turn() {
  const dir = path.join(os.tmpdir(), "rollcorn-bake"), PLACES = +(process.env.BAKE_AT_ONCE || 5); try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { return; }
  for (;;) {
    for (let i = 0; i < PLACES; i++) {
      const f = path.join(dir, "place-" + i); try { if (Date.now() - fs.statSync(f).mtimeMs > 60000) fs.unlinkSync(f); } catch (e) { /* nobody there */ }
      try { fs.writeFileSync(f, String(process.pid), { flag: "wx" }); } catch (e) { continue; }
      const beat = setInterval(() => { try { const n = new Date(); fs.utimesSync(f, n, n); } catch (e) { /* taken away: carry on */ } }, 1500); beat.unref();
      const leave = () => { try { if (fs.readFileSync(f, "utf8") === String(process.pid)) fs.unlinkSync(f); } catch (e) { /* gone already */ } }; process.on("exit", leave); ["SIGINT", "SIGTERM", "SIGHUP"].forEach(s => process.on(s, () => process.exit(1))); return;
    }
    await new Promise(r => setTimeout(r, 300 + 200 * Math.random()));
  }
}

// ---------- finding what a ray hits: the triangles sorted into a tree of boxes
function chance(seed) { let s = seed | 0; const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.seed = v => { s = v | 0; }; return f; }
function scene(b) {
  const V = b.P, L = b.L, all = b.I, keep = []; for (let i = 0; i < all.length; i += 3) { const m = b.mats[L[all[i] * 2 + 1]]; if (m.id !== 11) keep.push(i); }
  const n = keep.length, v0 = new Float64Array(n * 3), e1 = new Float64Array(n * 3), e2 = new Float64Array(n * 3), nn = new Float64Array(n * 3), mt = new Int32Array(n), leaf = new Uint8Array(n), coin = chance(1), lo = new Float64Array(n * 3), hi = new Float64Array(n * 3), ce = new Float64Array(n * 3);
  keep.forEach((i, t) => {
    const a = all[i] * 3, c = all[i + 1] * 3, d = all[i + 2] * 3; mt[t] = L[all[i] * 2 + 1]; leaf[t] = b.mats[mt[t]].id === 12 ? 1 : 0;
    for (let k = 0; k < 3; k++) { v0[t * 3 + k] = V[a + k]; e1[t * 3 + k] = V[c + k] - V[a + k]; e2[t * 3 + k] = V[d + k] - V[a + k]; lo[t * 3 + k] = Math.min(V[a + k], V[c + k], V[d + k]); hi[t * 3 + k] = Math.max(V[a + k], V[c + k], V[d + k]); ce[t * 3 + k] = (lo[t * 3 + k] + hi[t * 3 + k]) / 2; }
    const x = e1[t * 3 + 1] * e2[t * 3 + 2] - e1[t * 3 + 2] * e2[t * 3 + 1], y = e1[t * 3 + 2] * e2[t * 3] - e1[t * 3] * e2[t * 3 + 2], z = e1[t * 3] * e2[t * 3 + 1] - e1[t * 3 + 1] * e2[t * 3], N = b.N, back = x * (N[a] + N[c] + N[d]) + y * (N[a + 1] + N[c + 1] + N[d + 1]) + z * (N[a + 2] + N[c + 2] + N[d + 2]) < 0, l = (Math.hypot(x, y, z) || 1) * (back ? -1 : 1); nn[t * 3] = x / l; nn[t * 3 + 1] = y / l; nn[t * 3 + 2] = z / l;      // a face looks where its corners say it does, even if they go round it the wrong way
  });
  const ix = new Int32Array(n).map((_, i) => i), box = [], kid = [];
  (function split(a, z) {
    const me = kid.length; kid.push([0, 0]); const l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9]; for (let i = a; i < z; i++) for (let k = 0; k < 3; k++) { const t = ix[i] * 3 + k; if (lo[t] < l[k]) l[k] = lo[t]; if (hi[t] > h[k]) h[k] = hi[t]; if (ce[t] < cl[k]) cl[k] = ce[t]; if (ce[t] > ch[k]) ch[k] = ce[t]; }
    box[me] = [l, h]; if (z - a <= 4) { kid[me] = [-1 - a, z - a]; return me; }
    let best = 1e30, ax = 0, at = 0; for (let k = 0; k < 3; k++) { const w = ch[k] - cl[k]; if (w < 1e-6) continue; const B = 12, cnt = new Array(B).fill(0), bl = [], bh = []; for (let i = 0; i < B; i++) { bl.push([1e9, 1e9, 1e9]); bh.push([-1e9, -1e9, -1e9]); } for (let i = a; i < z; i++) { const t = ix[i], q = Math.min(B - 1, Math.floor((ce[t * 3 + k] - cl[k]) / w * B)); cnt[q]++; for (let j = 0; j < 3; j++) { bl[q][j] = Math.min(bl[q][j], lo[t * 3 + j]); bh[q][j] = Math.max(bh[q][j], hi[t * 3 + j]); } }
      const area = (l, h) => { const x = Math.max(0, h[0] - l[0]), y = Math.max(0, h[1] - l[1]), zz = Math.max(0, h[2] - l[2]); return x * y + y * zz + zz * x; }, R = []; let rl = [1e9, 1e9, 1e9], rh = [-1e9, -1e9, -1e9], rc = 0; for (let i = B - 1; i > 0; i--) { for (let j = 0; j < 3; j++) { rl[j] = Math.min(rl[j], bl[i][j]); rh[j] = Math.max(rh[j], bh[i][j]); } rc += cnt[i]; R[i] = area(rl, rh) * rc; } rl = [1e9, 1e9, 1e9]; rh = [-1e9, -1e9, -1e9]; rc = 0; for (let i = 0; i < B - 1; i++) { for (let j = 0; j < 3; j++) { rl[j] = Math.min(rl[j], bl[i][j]); rh[j] = Math.max(rh[j], bh[i][j]); } rc += cnt[i]; if (!rc || rc === z - a) continue; const c = area(rl, rh) * rc + R[i + 1]; if (c < best) { best = c; ax = k; at = cl[k] + w * (i + 1) / B; } } }
    let m = a; if (best < 1e30) { let j = z - 1; while (m <= j) { if (ce[ix[m] * 3 + ax] < at) m++; else { const t = ix[m]; ix[m] = ix[j]; ix[j] = t; j--; } } } if (m <= a || m >= z) m = (a + z) >> 1; const L2 = split(a, m), R2 = split(m, z); kid[me] = [L2, R2]; return me;
  })(0, n);
  const N = kid.length, bx = new Float64Array(N * 6), kd = new Int32Array(N * 2); for (let i = 0; i < N; i++) { bx.set(box[i][0], i * 6); bx.set(box[i][1], i * 6 + 3); kd[i * 2] = kid[i][0]; kd[i * 2 + 1] = kid[i][1]; }
  const st = new Int32Array(128), H = { t: 0, i: -1 };
  H.cast = function (ox, oy, oz, dx, dy, dz, far, any) {
    const ix0 = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let sp = 0, best = far, hit = -1; st[sp++] = 0;
    while (sp) {
      const q = st[--sp], o = q * 6; let a = (bx[o] - ox) * ix0, b = (bx[o + 3] - ox) * ix0, t0 = a < b ? a : b, t1 = a < b ? b : a; a = (bx[o + 1] - oy) * iy; b = (bx[o + 4] - oy) * iy; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; a = (bx[o + 2] - oz) * iz; b = (bx[o + 5] - oz) * iz; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t1 < 0 || t0 > t1 || t0 > best) continue;
      if (kd[q * 2] >= 0) { st[sp++] = kd[q * 2]; st[sp++] = kd[q * 2 + 1]; continue; }
      const s = -1 - kd[q * 2], e = s + kd[q * 2 + 1]; for (let i = s; i < e; i++) {
        const t = ix[i] * 3, ax = e1[t], ay = e1[t + 1], az = e1[t + 2], cx = e2[t], cy = e2[t + 1], cz = e2[t + 2], px = dy * cz - dz * cy, py = dz * cx - dx * cz, pz = dx * cy - dy * cx, det = ax * px + ay * py + az * pz; if (det > -1e-10 && det < 1e-10) continue; const f = 1 / det, sx = ox - v0[t], sy = oy - v0[t + 1], sz = oz - v0[t + 2], u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (dx * qx + dy * qy + dz * qz) * f; if (v < 0 || u + v > 1) continue; const d = (cx * qx + cy * qy + cz * qz) * f; if (d > 1e-4 && d < best) { if (leaf[ix[i]] && coin() < 0.5) continue; best = d; hit = ix[i]; if (any) { H.t = d; H.i = hit; return true; } }
      }
    }
    H.t = best; H.i = hit; return hit >= 0;
  };
  H.nn = nn; H.mt = mt; H.mats = b.mats; H.tris = n; H.seed = coin.seed; return H;      // a card of leaves is mostly holes: every other ray goes through it
}

// Follows the light. The answer is look(p, n, rays, few, out): what reaches a spot p that faces along n. out: [0-2] straight from the lamps,
// [3-5] from things that glow and from every surface the light has bounced off, [6] how much open sky it sees, [7] how much of its
// view is the inside of something solid, [8] how far [4] may be off, squared.
const EARTH = [0.115, 0.108, 0.10];
function tracer(b) {
  const H = scene(b), M = b.mats, LT = b.lights, n = LT.length, G = new Float64Array(n * 10), W = new Float64Array(n), rnd = chance(1), d = [0, 0, 0], sum = [0, 0, 0], part = new Float64Array(4), OUT = 0.02;
  LT.forEach((l, i) => G.set([l.p[0], l.p[1], l.p[2], l.c[0], l.c[1], l.c[2], l.r, l.up ? -1 : l.down ? 1 : 0, Math.max(l.c[0], l.c[1], l.c[2]), l.r * l.r + 0.5], i * 10));
  function shade(up, r) { const g = Math.max(0, Math.min(1, (up / r + 0.05) / 0.55)); return g * g * (3 - 2 * g); }      // a lamp in a shade throws its light down, or up
  function weigh(x, y, z, nx, ny, nz) {                    // how much each lamp would give here if nothing stood between
    let all = 0; for (let i = 0, g = 0; i < n; i++, g += 10) {
      const lx = G[g] - x, ly = G[g + 1] - y, lz = G[g + 2] - z, c = lx * nx + ly * ny + lz * nz; if (c <= -G[g + 6]) { W[i] = 0; continue; }
      const r2 = lx * lx + ly * ly + lz * lz, r = Math.sqrt(r2) || 1e-6; let k = Math.max(c / r, 0.1) * G[g + 8] / (r2 + G[g + 9]); if (G[g + 7]) k *= Math.max(0.02, shade(ly * G[g + 7], r)); W[i] = k; all += k;
    } return all;
  }
  function lamp(i, x, y, z, nx, ny, nz, s) {               // one lamp's light with its shadow, from a spot somewhere on the lamp, added to sum
    const g = i * 10, j = G[g + 6] * 1.2, lx = G[g] + (rnd() - 0.5) * j - x, ly = G[g + 1] + (rnd() - 0.5) * j - y, lz = G[g + 2] + (rnd() - 0.5) * j - z, r2 = lx * lx + ly * ly + lz * lz, r = Math.sqrt(r2) || 1e-6, c = (lx * nx + ly * ny + lz * nz) / r; if (c <= 0) return; let k = s * c * 100 / (r2 + G[g + 9]); if (G[g + 7]) k *= shade(ly * G[g + 7], r);
    if (k <= 0 || r > 0.45 && H.cast(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02, lx / r, ly / r, lz / r, r - Math.min(0.6, G[g + 6] + 0.12), true)) return; sum[0] += k * G[g + 3]; sum[1] += k * G[g + 4]; sum[2] += k * G[g + 5];
  }
  // After a bounce only one lamp is asked, the likelier the more it gives there: on average that comes to the same, and leaves time for three times as many rays
  function one(x, y, z, nx, ny, nz) { sum[0] = sum[1] = sum[2] = 0; const all = weigh(x, y, z, nx, ny, nz); if (!all) return; let u = rnd() * all, i = 0; for (; i < n - 1; i++) { u -= W[i]; if (u <= 0) break; } while (i > 0 && !W[i]) i--; if (W[i]) lamp(i, x, y, z, nx, ny, nz, all / W[i]); }
  function lamps(x, y, z, nx, ny, nz, few) {               // at the spot itself every lamp that counts is asked, and a few of the faint ones for all of them
    sum[0] = sum[1] = sum[2] = 0; const all = weigh(x, y, z, nx, ny, nz), low = all * 0.01; let rest = 0; if (!all) return; for (let i = 0; i < n; i++) if (W[i] > low) for (let k = 0; k < few; k++) lamp(i, x, y, z, nx, ny, nz, 1 / few); else rest += W[i];
    if (rest) { const c = Math.min(12, 2 + Math.ceil(rest / all * 12)); for (let k = 0; k < c; k++) { let u = rnd() * rest, i = -1; for (let j = 0; j < n && u > 0; j++) if (W[j] && W[j] <= low) { u -= W[j]; i = j; } if (i >= 0) lamp(i, x, y, z, nx, ny, nz, rest / W[i] / c); } }
  }
  function around(nx, ny, nz, u, v) { const r = Math.sqrt(u), f = v * 6.283185307, sx = Math.abs(nx) > 0.7 ? 0 : 1, sy = sx ? 0 : 1; let tx = sy * nz, ty = -sx * nz, tz = sx * ny - sy * nx; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, a = r * Math.cos(f), c = r * Math.sin(f), h = Math.sqrt(Math.max(0, 1 - u)); d[0] = tx * a + bx * c + nx * h; d[1] = ty * a + by * c + ny * h; d[2] = tz * a + bz * c + nz * h; }
  return function look(px, py, pz, nx, ny, nz, rays, few, out) {
    const at = Math.imul(Math.floor(px * 256 + 0.5) ^ 0x9E3779B9, 73856093) ^ Math.imul(Math.floor(py * 256 + 0.5), 19349663) ^ Math.imul(Math.floor(pz * 256 + 0.5), 83492791); rnd.seed(at); H.seed(at ^ 0x5bd1e995); const r1 = rnd(), r2 = rnd(); px += nx * OUT; py = Math.max(0.02, py + ny * OUT); pz += nz * OUT; let back = 0, sky = 0, R = 0, V = 0, B = 0; part.fill(0);
    for (let i = 0; i < rays; i++) {
      around(nx, ny, nz, (i * 0.7548776662466927 + r1) % 1, (i * 0.5698402909980532 + r2) % 1); let x = px, y = py, z = pz, dx = d[0], dy = d[1], dz = d[2], wr = 1, wg = 1, wb = 1, r = 0, g = 0, bl = 0;
      for (let k = 0; k < 3; k++) {
        const hit = H.cast(x, y, z, dx, dy, dz, 400, false), tg = dy < -1e-6 ? -y / dy : 1e9; let mx, my, mz, al, em = null, ax, ay, az;
        if (tg < (hit ? H.t : 400)) { ax = x + dx * tg; ay = 0; az = z + dz * tg; mx = 0; my = 1; mz = 0; al = EARTH; if (Math.abs(ax) > 700 || Math.abs(az) > 700) break; }
        else if (hit) { const t = H.i, m = M[H.mt[t]], fc = dx * H.nn[t * 3] + dy * H.nn[t * 3 + 1] + dz * H.nn[t * 3 + 2]; if (fc > 0 && !m.two) { if (!k && H.t < 6) back++; break; } const s = fc > 0 ? -1 : 1; mx = H.nn[t * 3] * s; my = H.nn[t * 3 + 1] * s; mz = H.nn[t * 3 + 2] * s; ax = x + dx * H.t; ay = y + dy * H.t; az = z + dz * H.t; al = m.alb; em = m.emit; }
        else { if (!k && dy > 0) sky++; break; }
        if (em) { r += wr * em[0]; g += wg * em[1]; bl += wb * em[2]; }
        wr *= al[0]; wg *= al[1]; wb *= al[2]; if (Math.max(wr, wg, wb) < 0.004) break;
        if (n) { one(ax, ay, az, mx, my, mz); r += wr * sum[0]; g += wg * sum[1]; bl += wb * sum[2]; } around(mx, my, mz, rnd(), rnd()); x = ax + mx * 0.01; y = ay + my * 0.01; z = az + mz * 0.01; dx = d[0]; dy = d[1]; dz = d[2];
      }
      R += r; V += g; B += bl; part[i & 3] += r + g + bl;
    }
    const mean = (part[0] + part[1] + part[2] + part[3]) / 4, off = part.reduce((a, v) => a + (v - mean) * (v - mean), 0) * 16 / 12 / rays / rays / 9; lamps(px, py, pz, nx, ny, nz, few); out[0] = sum[0]; out[1] = sum[1]; out[2] = sum[2]; out[3] = R / rays; out[4] = V / rays; out[5] = B / rays; out[6] = sky / rays; out[7] = back / rays; out[8] = off; return out;
  };
}

// ---------- where to look
// A model keeps its light at points, each shared by the corners near it, and what is seen is drawn between those. So a point is never
// looked at by itself: the light is taken at a few real spots on the faces that use it, big faces first, and fit() then finds the
// values that come nearest to all of them. A spot that lies inside another solid, where nobody can see it, is left out.
// Each spot: [point, point, point, weight, weight, weight] and [u, y, o, facing u, y, o, rays, area, spots of this point, how much the light
// shows there]. Window glass and things that glow hardly show it, so they must not decide it for the frames that share their points; the
// open sky, which glass mirrors, counts in full there.
const faint = (b, t, tri) => { const id = b.mats[b.L[tri[t * 3] * 2 + 1]].id; return id === 6 || id === 7 || id === 8 ? 0.01 : 1; };
function plan(b, rays) {
  const [u0, u1, o0, o1] = b.plot, gw = Math.floor((u1 - u0) / GRID) + 1, gh = Math.floor((o1 - o0) / GRID) + 1, P = b.P, N = b.N, L = b.L, nS = b.S.length, tri = b.I.concat(b.J), nt = tri.length / 3, own = Array.from({ length: nS }, () => []), area = new Float64Array(nt), face = new Float64Array(nt * 3), who = [], at = [];
  for (let t = 0; t < nt; t++) {
    const a = tri[t * 3] * 3, c = tri[t * 3 + 1] * 3, d = tri[t * 3 + 2] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z);
    if (l < 1e-9) continue; area[t] = l / 2; face[t * 3] = x / l; face[t * 3 + 1] = y / l; face[t * 3 + 2] = z / l; for (let k = 0; k < 3; k++) own[L[tri[t * 3 + k] * 2]].push(t * 3 + k);
  }
  for (let i = 0; i < nS; i++) {
    const q = own[i], s = b.S[i]; if (!q.length) continue; let all = 0, j = 0; const upto = q.map(e => (all += area[e / 3 | 0])), size = all / 3, n = Math.max(4, Math.min(12, Math.round(4 + 2 * Math.log2(1 + size)))), rnd = chance(Math.imul(Math.floor(s[0] * 64 + 0.5), 73856093) ^ Math.imul(Math.floor(s[1] * 64 + 0.5), 19349663) ^ Math.imul(Math.floor(s[2] * 64 + 0.5), 83492791) ^ i), r0 = rnd(), r1 = rnd(), r2 = rnd();
    for (let k = 0; k < n; k++) {
      const want = (k + (r0 + k * 0.6180339887) % 1) / n * all; while (j < q.length - 1 && upto[j] < want) j++; const t = q[j] / 3 | 0, c = q[j] % 3, u = Math.sqrt((r1 + k * 0.7548776662466927) % 1), v = (r2 + k * 0.5698402909980532) % 1, w = [1 - u, u * (1 - v), u * v], m = w.indexOf(Math.max(w[0], w[1], w[2])), e = w[0]; w[0] = w[m]; w[m] = e;      // the third of the face that lies nearest to this corner
      const ix = [tri[t * 3 + c], tri[t * 3 + (c + 1) % 3], tri[t * 3 + (c + 2) % 3]], p = [0, 0, 0], nv = [0, 0, 0]; for (let e = 0; e < 3; e++) { const S = b.S[L[ix[e] * 2]], o = ix[e] * 3, bump = N[o] * S[3] + N[o + 1] * S[4] + N[o + 2] * S[5] < 0.8; for (let h = 0; h < 3; h++) { p[h] += w[e] * P[o + h]; nv[h] += w[e] * (bump ? S[3 + h] : N[o + h]); } }      // a corner tilted only for show, to make a bump, is lit as the surface it belongs to
      let g = [face[t * 3], face[t * 3 + 1], face[t * 3 + 2]]; const leaf = b.mats[L[ix[0] * 2 + 1]].id === 12; if (leaf) { nv[0] = s[3]; nv[1] = s[4]; nv[2] = s[5]; } const l = Math.hypot(nv[0], nv[1], nv[2]) || 1, same = (nv[0] * g[0] + nv[1] * g[1] + nv[2] * g[2]) / l; if (!leaf && same < 0) g = g.map(x => -x); if (!leaf && Math.abs(same) < 0.35) { nv[0] = g[0]; nv[1] = g[1]; nv[2] = g[2]; } else for (let h = 0; h < 3; h++) nv[h] /= l;
      const A = L[ix[0] * 2], B = L[ix[1] * 2], C = L[ix[2] * 2]; if (B === A) { w[0] += w[1]; w[1] = 0; } if (C === A) { w[0] += w[2]; w[2] = 0; } else if (C === B) { w[1] += w[2]; w[2] = 0; } who.push([A, B, C, w[0], w[1], w[2]]); at.push([p[0], p[1], p[2], nv[0], nv[1], nv[2], Math.max(16, Math.round(rays / n)), size / n * (p[1] < -0.01 ? 0.02 : 1), n, faint(b, t, tri)]);
    }
  }
  const spots = at.length; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) for (const q of ROUND) at.push([u0 + i * GRID + q[0], 0.05, o0 + j * GRID + q[1], 0, 1, 0, Math.ceil(rays / ROUND.length), 1, ROUND.length]); return { gw, gh, who, at, spots, tri, area };
}
// The ground in front is a grid. Its first row lies right under the wall, so the light there is taken a step to each side: what is under the
// building does not count, and a point with nothing but building round it does as its neighbors do.
const ROUND = [[0, 0.9], [0.9, 0], [0, -0.9], [-0.9, 0]];
function ground(pl, R) {
  const C = 9, n = pl.gw * pl.gh, k = ROUND.length, Q = new Float64Array(n * 4), good = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let w = 0; for (let q = 0; q < k; q++) { const j = (pl.spots + i * k + q) * C; if (R[j + 7] > 0.45) continue; w++; for (let e = 0; e < 3; e++) Q[i * 4 + e] += R[j + e] + R[j + 3 + e]; Q[i * 4 + 3] += R[j + 6]; } if (w) { good[i] = 1; for (let e = 0; e < 4; e++) Q[i * 4 + e] /= w; } }
  for (let y = 0; y < pl.gh; y++) for (let x = 0; x < pl.gw; x++) { const i = y * pl.gw + x; if (good[i]) continue; let w = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = x + u, c = y + v, j = c * pl.gw + a; if (a < 0 || c < 0 || a >= pl.gw || c >= pl.gh || !good[j]) continue; const g = u && v ? 0.5 : 1; w += g; for (let e = 0; e < 4; e++) Q[i * 4 + e] += g * Q[j * 4 + e]; } if (w) for (let e = 0; e < 4; e++) Q[i * 4 + e] /= w; }
  return Q;
}

// A wall is built of many faces, each with points of its own, and where two of them meet the light must not jump. For places along such
// a seam: [the two points on one side, the two on the other, their shares, how strongly]. Where something stands on the seam, an
// awning say, the light is free to differ above and below it.
function seams(b, pl, H) {
  const P = b.P, N = b.N, L = b.L, tri = pl.tri, once = new Map(), E = [], at = new Map(), out = [], cellOf = (x, y, z) => ((Math.floor(x / 2) + 4096) * 8192 + Math.floor(y / 2) + 4096) * 8192 + Math.floor(z / 2) + 4096;
  for (let t = 0; t < pl.area.length; t++) { if (!pl.area[t]) continue; const id = b.mats[L[tri[t * 3] * 2 + 1]].id; if (id === 11 || id === 12) continue; for (let k = 0; k < 3; k++) { const i = tri[t * 3 + k], j = tri[t * 3 + (k + 1) % 3], key = i < j ? i * 2097152 + j : j * 2097152 + i; once.set(key, once.has(key) ? -1 : t * 3 + k); } }
  once.forEach(e => {
    if (e < 0) return; const t = e / 3 | 0, k = e % 3, i = tri[e], j = tri[t * 3 + (k + 1) % 3], c = tri[t * 3 + (k + 2) % 3], d = [P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]], l = Math.hypot(d[0], d[1], d[2]); if (l < 0.08) return; for (let h = 0; h < 3; h++) d[h] /= l;
    const q = [P[c * 3] - P[i * 3], P[c * 3 + 1] - P[i * 3 + 1], P[c * 3 + 2] - P[i * 3 + 2]], s = q[0] * d[0] + q[1] * d[1] + q[2] * d[2], v = q.map((x, h) => x - s * d[h]), w = Math.hypot(v[0], v[1], v[2]); if (w < 0.02) return; for (let h = 0; h < 3; h++) v[h] /= w; let n = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]]; const a = n[0] * N[i * 3] + n[1] * N[i * 3 + 1] + n[2] * N[i * 3 + 2], z = n[0] * N[j * 3] + n[1] * N[j * 3 + 1] + n[2] * N[j * 3 + 2]; if (Math.abs(a) < 0.98 || Math.abs(z) < 0.98 || a * z < 0) return; if (a < 0) n = n.map(x => -x);
    const o = { p: [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], d, l, n, v, a: L[i * 2], b: L[j * 2] }, id = E.length; E.push(o); let was = -1; for (let c = Math.ceil(l) + 1, r = 0; r <= c; r++) { const x = cellOf(o.p[0] + d[0] * l * r / c, o.p[1] + d[1] * l * r / c, o.p[2] + d[2] * l * r / c); if (x === was) continue; was = x; const g = at.get(x); if (g) g.push(id); else at.set(x, [id]); }
  });
  E.forEach((e, me) => {
    const c = Math.max(1, Math.round(e.l / 3)); for (let r = 0; r < c; r++) {
      const s = (r + 0.5) / c, p = e.p.map((x, h) => x + e.d[h] * e.l * s), tried = new Set([me]); let best = null; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const id of at.get(cellOf(p[0] + x, p[1] + y, p[2] + z)) || []) {
        if (tried.has(id)) continue; tried.add(id); const f = E[id]; if (f.n[0] * e.n[0] + f.n[1] * e.n[1] + f.n[2] * e.n[2] < 0.985 || f.v[0] * e.v[0] + f.v[1] * e.v[1] + f.v[2] * e.v[2] > -0.9) continue;
        const q = [p[0] - f.p[0], p[1] - f.p[1], p[2] - f.p[2]], g = q[0] * f.d[0] + q[1] * f.d[1] + q[2] * f.d[2]; if (g < -0.01 || g > f.l + 0.01) continue; const off = Math.hypot(q[0] - g * f.d[0], q[1] - g * f.d[1], q[2] - g * f.d[2]); if (off > 0.04 || best && off >= best.off) continue; best = { off, f, g: Math.max(0, Math.min(1, g / f.l)) };
      }
      if (!best) continue; const f = best.f, x = p[0] + e.v[0] * 0.35 + e.n[0] * 0.12, y = p[1] + e.v[1] * 0.35 + e.n[1] * 0.12, z = p[2] + e.v[2] * 0.35 + e.n[2] * 0.12, dx = (f.v[0] - e.v[0]) * 0.35, dy = (f.v[1] - e.v[1]) * 0.35, dz = (f.v[2] - e.v[2]) * 0.35, l = Math.hypot(dx, dy, dz); if (e.a === f.a && e.b === f.b && e.a === e.b || H.cast(x, y, z, dx / l, dy / l, dz / l, l, true)) continue; out.push([e.a, e.b, f.a, f.b, 1 - s, s, best.g - 1, -best.g, e.l / c, p, e.n]);
    }
  });
  return out;
}

// ---------- the values at the points, from what was seen at the spots
// Finds x so that u * x[a] + v * x[b] + w * x[c] comes as near as can be to val[j] at every spot j, and x[i] near x[k] along every
// link [i, k, how strongly], and the two sides of every seam near each other. This is the method of conjugate gradients.
function solve(pl, wt, val, links, ties, x) {
  const n = x.length, m = pl.spots, W = pl.who, dg = new Float64Array(n).fill(1e-12), r = new Float64Array(n), p = new Float64Array(n), q = new Float64Array(n), z = new Float64Array(n);
  function mul(v, o) { o.fill(0); for (let j = 0; j < m; j++) { const k = wt[j]; if (!k) continue; const w = W[j], t = k * (w[3] * v[w[0]] + w[4] * v[w[1]] + w[5] * v[w[2]]); o[w[0]] += t * w[3]; o[w[1]] += t * w[4]; o[w[2]] += t * w[5]; } for (const l of links) { const t = l[2] * (v[l[0]] - v[l[1]]); o[l[0]] += t; o[l[1]] -= t; } for (const l of ties) { const t = l[8] * (l[4] * v[l[0]] + l[5] * v[l[1]] + l[6] * v[l[2]] + l[7] * v[l[3]]); o[l[0]] += t * l[4]; o[l[1]] += t * l[5]; o[l[2]] += t * l[6]; o[l[3]] += t * l[7]; } }
  for (let j = 0; j < m; j++) { const k = wt[j]; if (!k) continue; const w = W[j]; for (let e = 0; e < 3; e++) { dg[w[e]] += k * w[e + 3] * w[e + 3]; r[w[e]] += k * w[e + 3] * val[j]; } } for (const l of links) { dg[l[0]] += l[2]; dg[l[1]] += l[2]; } for (const l of ties) for (let e = 0; e < 4; e++) dg[l[e]] += l[8] * l[e + 4] * l[e + 4];
  mul(x, q); let was = 0, top = 0; for (let i = 0; i < n; i++) { r[i] -= q[i]; z[i] = p[i] = r[i] / dg[i]; was += r[i] * z[i]; } top = was;
  for (let c = 0; c < 60 && was > top * 1e-7 && was > 1e-14; c++) { mul(p, q); let k = 0, now = 0; for (let i = 0; i < n; i++) k += p[i] * q[i]; if (!(k > 0)) break; k = was / k; for (let i = 0; i < n; i++) { x[i] += k * p[i]; r[i] -= k * q[i]; z[i] = r[i] / dg[i]; now += r[i] * z[i]; } k = now / was; was = now; for (let i = 0; i < n; i++) p[i] = z[i] + k * p[i]; }
  return x;
}
// Straight light from the lamps keeps its edges. What has bounced about, and the open sky, change slowly along a flat wall: there
// neighboring points are drawn together, the harder the less sure their light is. Gives [red, green, blue, open sky] for each point.
function fit(b, pl, R, ties, o) {
  o = o || {}; const S = b.S, n = S.length, m = pl.spots, W = pl.who, C = 9, Q = new Float64Array(n * 4), X = Array.from({ length: 7 }, () => new Float64Array(n)), lo = new Float64Array(n * 7).fill(1e9), hi = new Float64Array(n * 7), sure = new Float64Array(n), glow = new Float64Array(n), pairs = new Map(), near = [];
  // two sets of weights: [0] for the light, [1] for the open sky
  const wt = [0, 1].map(() => new Float64Array(m)), own = [0, 1].map(() => new Float64Array(n)); for (let j = 0; j < m; j++) { if (R[j * C + 7] > 0.45) continue; const a = pl.at[j]; wt[0][j] = a[7] * a[9]; wt[1][j] = a[7]; }
  for (let h = 0; h < 7; h++) for (let j = 0, w = wt[h < 6 ? 0 : 1], g = own[h < 6 ? 0 : 1]; j < m; j++) { if (!w[j]) continue; const v = R[j * C + h]; for (let e = 0; e < 3; e++) { const i = W[j][e], s = W[j][e + 3], k = w[j] * s; if (!k) continue; X[h][i] += k * v; if (h === 0 || h === 6) g[i] += k; if (h === 0) sure[i] += k * k * R[j * C + 8]; if (s > 0.2 && (h === 6 || pl.at[j][9] === 1)) { if (v < lo[i * 7 + h]) lo[i * 7 + h] = v; if (v > hi[i * 7 + h]) hi[i * 7 + h] = v; } } }
  for (let i = 0; i < n; i++) if (own[0][i] > 0) { sure[i] /= own[0][i] * own[0][i]; for (let h = 0; h < 7; h++) X[h][i] /= own[h < 6 ? 0 : 1][i]; }
  function pair(i, k, w, f) { if (i === k) return; const key = i < k ? i * n + k : k * n + i; let l = pairs.get(key); if (!l) { l = [i < k ? i : k, i < k ? k : i, 0, 0]; pairs.set(key, l); near.push(l); } l[2] += w * f; l[3] += w; }
  for (let t = 0; t < pl.area.length; t++) { const a = b.L[pl.tri[t * 3] * 2], c = b.L[pl.tri[t * 3 + 1] * 2], d = b.L[pl.tri[t * 3 + 2] * 2], k = pl.area[t] / 6, f = faint(b, t, pl.tri); if (k > 0) { pair(a, c, k, f); pair(c, d, k, f); pair(d, a, k, f); } }
  // a point none of whose spots can be seen: from its neighbors on the same faces, else from the nearest good one that faces the same way
  const some = new Uint8Array(n), lone = []; let hidden = 0; for (let i = 0; i < n; i++) { some[i] = own[0][i] > 0 ? 1 : 0; if (!some[i]) hidden++; } for (let c = 0; c < n; c++) { let more = 0; for (const l of near) if (some[l[0]] !== some[l[1]]) { const i = some[l[0]] ? l[1] : l[0], k = some[l[0]] ? l[0] : l[1]; some[i] = 1; for (let h = 0; h < 7; h++) X[h][i] = X[h][k]; more++; } if (!more) break; }
  for (let i = 0; i < n; i++) { if (!some[i]) lone.push(i); glow[i] = X[3][i] + X[4][i] + X[5][i]; }
  // The eye sees a glimmer in the dark as well as a lamp's pool, so an error counts for less the brighter it is there. How bright
  // it is, though, is only known afterwards: so this goes round a few times, each time weighing the spots by the answer before.
  // Small things of several kinds may share a point, one of them right beside a lamp: a spot far off from the rest pulls no harder
  // than one a little way off (odd), so that the many come out right and not all of them a little wrong.
  const calm = o.calm === undefined ? 0.05 : o.calm, soft = o.soft === undefined ? 0.15 : o.soft, tight = o.tight === undefined ? 3 : o.tight, turns = o.turns === undefined ? 3 : o.turns, floor = o.floor === undefined ? 0.1 : o.floor, mix = o.mix === undefined ? 0.9 : o.mix, odd = o.odd === undefined ? 0.1 : o.odd, val = new Float64Array(m), by = new Float64Array(m).fill(1), wn = new Float64Array(m), on = new Float64Array(n), lk = [], cnt = new Float64Array(n), seen = new Set();
  if (soft) {
    const add = (i, k) => { const key = i < k ? i * n + k : k * n + i; if (i === k || seen.has(key)) return; const s = S[i], q = S[k], c = s[3] * q[3] + s[4] * q[4] + s[5] * q[5], x = s[0] - q[0], y = s[1] - q[1], z = s[2] - q[2]; if (c < 0.97 || Math.abs(x * s[3] + y * s[4] + z * s[5]) > 0.2) return; seen.add(key); lk.push([i, k, Math.sqrt(x * x + y * y + z * z)]); cnt[i]++; cnt[k]++; };
    for (const l of near) add(l[0], l[1]); for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) { const x = S[i][0] - S[k][0]; if (x > 4 || x < -4) continue; const y = S[i][1] - S[k][1], z = S[i][2] - S[k][2]; if (x * x + y * y + z * z < 16) add(i, k); }
  }
  function round(hs, sky) {
    const w = wt[sky], ow = own[sky]; let a = 0, z = 0; for (let j = 0; j < m; j++) { a += w[j]; z += wn[j] = w[j] * by[j]; } a /= z || 1; on.fill(0); for (let j = 0; j < m; j++) { wn[j] *= a; for (let e = 0; e < 3; e++) on[W[j][e]] += wn[j] * W[j][e + 3]; }
    const g = i => ow[i] ? on[i] / ow[i] : 1, lt = ties.map(l => { const q = l.slice(0, 8); q.push(l[8] * tight * (g(l[0]) + g(l[1]) + g(l[2]) + g(l[3])) / 4); return q; }), ln = near.map(l => [l[0], l[1], l[2 + sky] * calm * (g(l[0]) + g(l[1])) / 2]), li = lk.map(l => { const i = l[0], k = l[1], r = Math.max(0.5, l[2]), q = (glow[i] + glow[k]) / 6 + 0.004, f = v => Math.min(3, v / Math.pow(soft * q * r, 2)); return [i, k, on[i] * f(sure[i]) / cnt[i] + on[k] * f(sure[k]) / cnt[k]]; }).concat(ln);
    for (const h of hs) { for (let j = 0; j < m; j++) val[j] = R[j * C + h]; solve(pl, wn, val, h < 3 ? ln : li, lt, X[h]); for (let i = 0; i < n; i++) X[h][i] = ow[i] && lo[i * 7 + h] < 1e9 ? Math.max(lo[i * 7 + h] * 0.7, Math.min(hi[i * 7 + h] * 1.3, X[h][i])) : Math.max(0, X[h][i]); }
  }
  for (let c = 0; c < turns && !o.plain; c++) {
    if (c) for (let j = 0; j < m; j++) { if (!wt[0][j]) continue; const w = W[j], r = j * C; let got = 0, saw = 0; for (let h = 0; h < 6; h++) { const v = X[h]; got += w[3] * v[w[0]] + w[4] * v[w[1]] + w[5] * v[w[2]]; saw += R[r + h]; } by[j] = 1 / (floor + mix * Math.max(0, got) / 3 + (1 - mix) * saw / 3); const d = Math.abs(Math.sqrt(Math.max(0, got) / 3) - Math.sqrt(saw / 3)); if (d > odd) by[j] *= odd / d; }
    round([0, 1, 2, 3, 4, 5], 0);
  }
  if (!o.plain) { if (!o.skyby) by.fill(1); round([6], 1); }
  for (let i = 0; i < n; i++) { for (let e = 0; e < 3; e++) Q[i * 4 + e] = X[e][i] + X[e + 3][i]; Q[i * 4 + 3] = X[6][i]; }
  for (const i of lone) { const s = S[i]; let near = 1e9, nj = -1, flat = 1e9, fj = -1; for (let j = 0; j < n; j++) { if (!own[0][j]) continue; const q = S[j], c = s[3] * q[3] + s[4] * q[4] + s[5] * q[5]; if (c < 0.5) continue; const x = s[0] - q[0], y = s[1] - q[1], z = s[2] - q[2], r2 = x * x + y * y + z * z; if (r2 < near) { near = r2; nj = j; } if (c > 0.97 && r2 < flat && Math.abs(x * s[3] + y * s[4] + z * s[5]) < 0.4) { flat = r2; fj = j; } } for (let e = 0; e < 4; e++) Q[i * 4 + e] = fj >= 0 && flat < 3600 ? Q[fj * 4 + e] * (flat < 100 ? 0.9 : 0.75) : nj >= 0 && near < 60 ? Q[nj * 4 + e] * 0.6 : 0; }
  return { Q, hidden, lone: lone.length };
}

if (isMainThread && require.main !== module) module.exports = { scene, tracer, plan, seams, solve, fit, ground, chance };      // so that others can measure it
else if (!isMainThread) {
  const T = load(); let was = null, look = null, at = null; const got = new Float64Array(9);
  parentPort.on("message", m => {
    if (m.name !== was) { const b = T.build(m.name); look = tracer(b); at = plan(b, workerData.rays).at; was = m.name; }
    const o = new Float32Array((m.to - m.from) * 9); for (let i = m.from; i < m.to; i++) { const a = at[i]; o.set(look(a[0], a[1], a[2], a[3], a[4], a[5], a[6], Math.max(2, Math.round(24 / a[8])), got), (i - m.from) * 9); } parentPort.postMessage({ from: m.from, o }, [o.buffer]);
  });
} else if (process.argv.indexOf("--index") > 0) {
  const w = {}; w.window = w; const box = vm.createContext(w), out = {}; let had = {}, n = 0; w.console = console; vm.runInContext(fs.readFileSync(path.join(PUB, "town.js"), "utf8"), box);
  fs.readdirSync(PUB).filter(f => /^town-.*\.js$/.test(f) && f !== "town-light.js" && f !== "town-index.js").sort().forEach(f => {
    try { vm.runInContext(fs.readFileSync(path.join(PUB, f), "utf8"), box, { filename: f }); } catch (e) { console.error("left out " + f + ": " + e.message); return; }
    const now = w.RCTown.sizes(); out[f] = {}; Object.keys(now).forEach(k => { if (!had[k]) { out[f][k] = now[k].map(v => Math.round(v * 100) / 100); n++; } }); had = now;
  });
  fs.writeFileSync(path.join(PUB, "town-index.js." + process.pid), "// Which model is in which file, and its size in feet: across, up, deep. Written by tools/bake_town.js --index. Do not edit by hand.\n(typeof window !== \"undefined\" ? window : self).RCTownIndex = {\n" + Object.keys(out).map(f => JSON.stringify(f) + ": " + JSON.stringify(out[f])).join(",\n") + "\n};\n"); fs.renameSync(path.join(PUB, "town-index.js." + process.pid), path.join(PUB, "town-index.js"));
  console.log(n + " models in " + Object.keys(out).length + " files listed in public/town-index.js");
} else (async function () {
  await turn();
  const arg = process.argv.slice(2), opt = {}, names = []; for (let i = 0; i < arg.length; i++) if (/^--(rays|to|jobs|only)$/.test(arg[i])) opt[arg[i].slice(2)] = arg[++i]; else if (arg[i] === "--list") opt.list = 1; else names.push(arg[i]);
  const T = load(), todo = names.length ? names : Object.keys(T.models), rays = +(opt.rays || 1024), file = opt.to ? path.resolve(opt.to) : path.join(PUB, "town-light.js"), jobs = Math.min(+(opt.jobs || 4), 16), light = {};
  todo.forEach(n => { if (!T.models[n]) { console.error("no such model: " + n + "\nthere are: " + Object.keys(T.models).join(" ")); process.exit(1); } });
  if (opt.list) { let tot = 0; todo.forEach(n => { const t = Date.now(), b = T.build(n), p = plan(b, rays); tot += (b.S.length + p.gw * p.gh) * 4; console.log(n.padEnd(22), (b.I.length / 3 + b.J.length / 3 + " tris").padStart(12), (b.S.length + " light").padStart(12), (b.lights.length + " lamps").padStart(10), ((Date.now() - t) + " ms").padStart(8)); }); console.log("light file about " + Math.round(tot / 1024) + " KB before packing"); return; }
  if (fs.existsSync(file) && names.length) { const w = {}; w.window = w; vm.runInNewContext(fs.readFileSync(file, "utf8"), w); Object.assign(light, w.RCTownLight); }
  const pool = Array.from({ length: jobs }, () => new Worker(__filename, { workerData: { rays, only: opt.only } }));
  for (const name of todo) {
    const t0 = Date.now(), b = T.build(name), pl = plan(b, rays), n = pl.at.length, R = new Float32Array(n * 9), step = Math.max(16, Math.ceil(n / jobs / 6)); let next = 0;
    await Promise.all(pool.map(w => new Promise((ok, no) => { function give() { if (next >= n) { w.removeAllListeners("message"); return ok(); } const from = next, to = Math.min(n, from + step); next = to; w.postMessage({ name, from, to }); } w.removeAllListeners("error"); w.on("error", no); w.on("message", m => { R.set(m.o, m.from * 9); give(); }); give(); })));
    const nS = b.S.length, f = fit(b, pl, R, seams(b, pl, scene(b))), g = ground(pl, R), by = Buffer.alloc(nS * 4 + g.length); [f.Q, g].forEach((Q, k) => { for (let i = 0; i < Q.length; i += 4) { const o = i + k * nS * 4; for (let e = 0; e < 3; e++) by[o + e] = Math.max(0, Math.min(255, Math.round(Math.sqrt(Q[i + e] / MAX) * 255))); by[o + 3] = Math.max(0, Math.min(255, Math.round(Q[i + 3] * 255))); } });
    light[name] = [T.check(b), nS, pl.gw, pl.gh, by.toString("base64")]; let mean = 0; for (let i = 0; i < nS; i++) mean += f.Q[i * 4 + 1]; console.log(name.padEnd(22), (b.I.length / 3 + " tris").padStart(12), (nS + " points").padStart(13), ("mean " + (mean / nS).toFixed(3)).padStart(12), (f.hidden + " hidden").padStart(11), ((Date.now() - t0) / 1000).toFixed(1) + " s");
  }
  pool.forEach(w => w.terminate());
  const keep = {}; Object.keys(light).sort().forEach(k => { if (opt.to || T.models[k]) keep[k] = light[k]; }); if (opt.to) Object.keys(keep).forEach(k => { if (names.length && names.indexOf(k) < 0 && !fs.existsSync(file)) delete keep[k]; });
  fs.writeFileSync(file, "// The light on the buildings, worked out by tools/bake_town.js. Do not edit by hand.\n(function(w){var l=w.RCTownLight=w.RCTownLight||{},n=" + JSON.stringify(keep) + ";for(var k in n)l[k]=n[k];})(typeof window!==\"undefined\"?window:globalThis);\n");
  console.log("wrote " + path.relative(process.cwd(), file) + ", " + Math.round(fs.statSync(file).size / 1024) + " KB");
})().catch(e => { console.error(e); process.exit(1); });
