// Task 8 checks: "Your call" W/L picks on the strip. Run with the Playwright MCP `browser_run_code_unsafe` tool
// against a scratch build served on http://localhost:8923 (python3 tests/offline_build.py first). Async function taking `page`.
// Returns {pass, fail, results, errors}. Clears rollcorn-* storage before and after.
async (page) => {
  const B = "http://localhost:8923/", results = [], H = 36e5, D = 864e5;
  const stamp = () => "t=" + Date.now() + Math.floor(Math.random() * 1000);
  const check = async (name, fn) => {
    try { const r = await fn(); results.push({ name, ok: r === undefined || r === true, detail: r === true || r === undefined ? "" : String(r) }); }
    catch (e) { results.push({ name, ok: false, detail: String(e.message || e).slice(0, 300) }); }
  };
  const wipe = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("rollcorn-") === 0).forEach((k) => localStorage.removeItem(k)));
  const bnow = () => page.evaluate(() => Date.now());
  const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");
  const tile = (id, startMs, opts) => '<div class="score"' + (id ? ' data-game="' + id + '"' : "") + ((opts && opts.nopick) ? "" : " data-pick") + ' data-start="' + iso(startMs) + '"><a class="score-link" href="mens-basketball.html"><span class="score-top"><b>Men&#x27;s basketball</b><span>x</span></span><span class="score-teams"><span class="is-iowa">Iowa</span> <i>at</i> <span>Test' + id + '</span></span><span class="score-foot"><span>x</span></span></a><div class="call"></div></div>';
  const finalTile = (id) => '<div class="score is-final" data-game="' + id + '"><a class="score-link" href="mens-basketball.html"><span class="score-top"><b>Men&#x27;s basketball</b><span>Final</span></span><span class="score-teams"><span class="is-iowa">Iowa</span> <i>at</i> <span>Test' + id + '</span></span><span class="score-foot"><span class="score-res">x</span><span>Tue</span></span></a><div class="call"></div></div>';
  // Serve the home page with extra tiles put first in the strip, optional games, and no cached site.js.
  const serve = async (p, o) => {
    o = o || {};
    await p.unroute("**/*");
    await p.route(/localhost:8923\/(\?|$)/, async (route) => {
      const res = await route.fetch(); let html = await res.text();
      if (o.dropTiles) html = html.replace(/<div class="score[ "][\s\S]*?<\/a><div class="call"><\/div><\/div>/g, "");
      if (o.tiles) html = html.replace('<div class="scores-row">', '<div class="scores-row">' + o.tiles);
      if (o.games || o.at) html = html.replace(/(<script[^>]*id="rc-data"[^>]*>)([\s\S]*?)(<\/script>)/, (m, a, json, c) => { const d = JSON.parse(json); if (o.games) d.games = o.games; if (o.at) d.at = o.at; return a + JSON.stringify(d) + c; });
      await route.fulfill({ response: res, body: html });
    });
    await p.route(/localhost:8923\/hang-time\.html/, async (route) => {          // as built, never a cached copy
      const res = await route.fetch();
      await route.fulfill({ response: res, headers: Object.assign({}, res.headers(), { "cache-control": "no-store" }) });
    });
    await p.route(/site\.js/, async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, body: (o.prefix || "") + await res.text(), headers: Object.assign({}, res.headers(), { "cache-control": "no-store" }) });
    });
  };
  const open = async (p, o, store, query) => {
    await serve(p, o);
    await p.goto(B + "?" + stamp() + "&pre=1"); await wipe(p);
    if (store) await p.evaluate((s) => localStorage.setItem("rollcorn-picks", JSON.stringify(s)), store);
    await p.goto(B + "?" + stamp() + (query || ""));
  };
  const picks = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem("rollcorn-picks") || "{}"); } catch (e) { return "bad"; } });
  const callOf = (id) => page.evaluate((id) => { const t = document.querySelector('.score[data-game="' + id + '"]'); if (!t) return null; const c = t.querySelector(".call");
    return { text: c.textContent.replace(/\s+/g, " ").trim(), role: c.getAttribute("role"), label: c.getAttribute("aria-label"), buttons: Array.from(c.querySelectorAll("button")).map((b) => ({ t: b.textContent, pressed: b.getAttribute("aria-pressed") })), inLink: !!t.querySelector(".score-link .call"), hidden: getComputedStyle(c).display === "none" }; }, id);
  const tagText = () => page.evaluate(() => { const t = document.querySelector(".scores-tag"); const s = t.querySelector("small"); return { all: t.textContent.replace(/\s+/g, " ").trim(), small: s ? s.textContent : null }; });
  await page.goto(B + "?" + stamp());
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const has = () => page.evaluate(() => !!(window.__rc && window.__rc.grade));
  const g = (id, r, s, atMs) => ({ id, sport: "Men's basketball", opp: "O" + id, where: "home", r, s: s || (r === "W" ? [70, 60] : r === "L" ? [60, 70] : [60, 60]), at: Math.floor(atMs / 1000) });

  await check("grade: W hit, L miss, W hit, W hit -> streak 2, won 3, lost 1", async () => {
    if (!(await has())) return "window.__rc.grade missing";
    const n = await bnow();
    const r = await page.evaluate((n) => {
      const day = 864e5, at = (k) => n - (10 - k) * day;
      const p = { 1: { p: "W", at: at(1) }, 2: { p: "L", at: at(2) }, 3: { p: "W", at: at(3) }, 4: { p: "W", at: at(4) } };
      const gm = (id, r, k) => ({ id, sport: "x", opp: "o", where: "home", r, s: [1, 0], at: Math.floor(at(k) / 1000) });
      return window.__rc.grade(p, [gm(1, "W", 1), gm(2, "W", 2), gm(3, "W", 3), gm(4, "W", 4)], n, n);
    }, n);
    return (r.streak === 2 && r.won === 3 && r.lost === 1 && r.by[1] === "hit" && r.by[2] === "miss") || JSON.stringify(r);
  });
  await check("grade: a T result is void and not counted; 4 days past start with no final is void; 1 day with no final is not graded", async () => {
    if (!(await has())) return "window.__rc.grade missing";
    const n = await bnow();
    const r = await page.evaluate((n) => {
      const day = 864e5;
      const p = { 1: { p: "W", at: n - 8 * day }, 2: { p: "W", at: n - 7 * day }, 3: { p: "L", at: n - 4 * day }, 4: { p: "W", at: n - day } };
      const gm = (id, r, k) => ({ id, sport: "x", opp: "o", where: "home", r, s: [1, 0], at: Math.floor((n - k * day) / 1000) });
      return window.__rc.grade(p, [gm(1, "T", 8), gm(2, "W", 7)], n, n);
    }, n);
    return (r.by[1] === "void" && r.by[2] === "hit" && r.by[3] === "void" && r.by[4] === undefined && r.won === 1 && r.lost === 0 && r.streak === 1) || JSON.stringify(r);
  });
  await check("grade: a stored outcome stands when the game is gone from data.games; a stored hit is never re-graded", async () => {
    if (!(await has())) return "window.__rc.grade missing";
    const n = await bnow();
    const r = await page.evaluate((n) => {
      const day = 864e5;
      const p = { 1: { p: "W", at: n - 20 * day, r: "hit" }, 2: { p: "W", at: n - 18 * day, r: "miss" }, 3: { p: "W", at: n - 2 * day } };
      const gm = (id, rr, k) => ({ id, sport: "x", opp: "o", where: "home", r: rr, s: [1, 0], at: Math.floor((n - k * day) / 1000) });
      return window.__rc.grade(p, [gm(1, "L", 20), gm(3, "W", 2)], n, n);    // game 1 is in the data as a loss, but the stored hit stands
    }, n);
    return (r.by[1] === "hit" && r.by[2] === "miss" && r.by[3] === "hit" && r.won === 2 && r.lost === 1 && r.streak === 1) || JSON.stringify(r);
  });
  await check("grade: no time-based void without fresh finals: none given, stale (start + 2 d), or past the 14-day window; fresh voids", async () => {
    if (!(await has())) return "window.__rc.grade missing";
    const n = await bnow();
    const r = await page.evaluate((n) => {
      const day = 864e5, e = { 1: { p: "W", at: n - 5 * day } }, old = { 1: { p: "W", at: n - 20 * day } }, gr = window.__rc.grade;
      return [gr(e, [], n).by[1], gr(e, [], n, 0).by[1], gr(e, [], n, n - 3 * day).by[1], gr(old, [], n, n).by[1], gr(e, [], n, n).by[1], gr(e, [], n, n).won];
    }, n);
    return JSON.stringify(r) === JSON.stringify([null, null, null, null, "void", 0]) || JSON.stringify(r);
  });

  const start1 = () => bnow().then((n) => n + 3 * H);
  await check("upcoming pickable tile: 'Your call' with W and L, outside the link; tapping W stores it and presses W; L changes it", async () => {
    const s = await start1();
    await open(page, { tiles: tile(900001, s) });
    let c = await callOf(900001);
    if (!c || !/^Your call/.test(c.text) || c.buttons.map((b) => b.t).join() !== "W,L" || c.inLink) return "initial " + JSON.stringify(c);
    if (c.buttons.some((b) => b.pressed !== "false")) return "not unpressed " + JSON.stringify(c);
    await page.click('.score[data-game="900001"] .call button:nth-of-type(1)');
    let p = await picks(), c2 = await callOf(900001);
    if (!p[900001] || p[900001].p !== "W" || c2.buttons[0].pressed !== "true" || c2.buttons[1].pressed !== "false") return "after W " + JSON.stringify({ p, c2 });
    if (Math.abs(p[900001].at - s) > 1000) return "at " + p[900001].at + " vs " + s;
    await page.click('.score[data-game="900001"] .call button:nth-of-type(2)');
    p = await picks(); c2 = await callOf(900001);
    return (p[900001].p === "L" && c2.buttons[1].pressed === "true" && c2.buttons[0].pressed === "false") || JSON.stringify({ p, c2 });
  });
  await check("after the start (?now= past data-start): no buttons, 'Your call: W', storage unchanged by clicks", async () => {
    const s = await start1();
    await open(page, { tiles: tile(900002, s) }, { 900002: { p: "W", at: s } }, "&now=" + (s + 60000));
    const c = await callOf(900002);
    await page.click('.score[data-game="900002"] .call', { force: true }).catch(() => {});
    const p = await picks();
    return (c && c.buttons.length === 0 && c.text === "Your call: W" && p[900002].p === "W") || JSON.stringify({ c, p });
  });
  await check("locks by the clock with no ?now=: a tile whose start has passed shows no buttons", async () => {
    const n = await bnow();
    await open(page, { tiles: tile(900003, n - 60000) });
    const c = await callOf(900003);
    return (c && c.buttons.length === 0 && c.text === "") || JSON.stringify(c);
  });
  await check("a game under way (data-start past, no ?now=): 'Your call: W', no buttons, no group, entry unchanged; with no pick, nothing", async () => {
    const n = await bnow(), s = n - H;
    await open(page, { tiles: tile(900012, s) + tile(900013, s) }, { 900012: { p: "W", at: s } });
    const a = await callOf(900012), b = await callOf(900013), p = await picks();
    return (a && a.text === "Your call: W" && a.buttons.length === 0 && a.role === null && b && b.text === "" && b.buttons.length === 0
      && JSON.stringify(p[900012]) === JSON.stringify({ p: "W", at: s }) && !p[900013]) || JSON.stringify({ a, b, p });
  });
  await check("W and L name the opponent for a screen reader; the call area is a group labelled 'Your call'", async () => {
    const s = await start1();
    await open(page, { tiles: tile(900014, s) });
    const c = await callOf(900014);
    const labels = await page.$$eval('.score[data-game="900014"] .call button', (bs) => bs.map((b) => [b.textContent, b.getAttribute("aria-label")]));
    const named = await page.getByRole("group", { name: "Your call" }).getByRole("button", { name: "Call an Iowa win against Test900014" }).count();
    return (c.role === "group" && c.label === "Your call" && named === 1
      && JSON.stringify(labels) === JSON.stringify([["W", "Call an Iowa win against Test900014"], ["L", "Call an Iowa loss against Test900014"]])) || JSON.stringify({ c, labels, named });
  });
  await check("retimed game: stored pick keeps its id, buttons stay active, stored at moves to the new start", async () => {
    const s = await start1(), later = s + 2 * D;
    await open(page, { tiles: tile(9, later) }, { 9: { p: "L", at: s } });
    const c = await callOf(9), p = await picks();
    return (c && c.buttons.length === 2 && c.buttons[1].pressed === "true" && p[9].p === "L" && Math.abs(p[9].at - later) < 1000) || JSON.stringify({ c, p });
  });
  await check("final tile of a picked game: 'Called it' for a hit, 'Missed' for a miss, nothing for a game not picked", async () => {
    const n = await bnow();
    const games = [g(800001, "W", null, n - 20 * H), g(800002, "W", null, n - 22 * H), g(800003, "W", null, n - 24 * H)];
    await open(page, { dropTiles: true, tiles: finalTile(800001) + finalTile(800002) + finalTile(800003), games },
      { 800001: { p: "W", at: n - 22 * H }, 800002: { p: "L", at: n - 24 * H } });
    const a = await callOf(800001), b = await callOf(800002), c = await callOf(800003);
    return (a.text === "Called it" && b.text === "Missed" && c.text === "") || JSON.stringify({ a, b, c });
  });
  await check("since line: a result the reader called shows 'Called it' / 'Missed'", async () => {
    const n = await bnow();
    const games = [g(800011, "W", null, n - 20 * H), g(800012, "W", null, n - 22 * H)];
    await serve(page, { games });
    await page.goto(B + "?" + stamp() + "&pre=1"); await wipe(page);
    await page.evaluate(([n]) => {
      localStorage.setItem("rollcorn-visit-at", String(n - 40 * 36e5)); localStorage.setItem("rollcorn-visit-start", String(n - 40 * 36e5 - 6e4));
      localStorage.setItem("rollcorn-seen-at", String(n - 60 * 36e5)); localStorage.setItem("rollcorn-since", String(n - 60 * 36e5));
      localStorage.setItem("rollcorn-picks", JSON.stringify({ 800011: { p: "W", at: n - 22 * 36e5 }, 800012: { p: "L", at: n - 24 * 36e5 } }));
    }, [n]);
    await page.goto(B + "?" + stamp());
    const t = await page.evaluate(() => Array.from(document.querySelectorAll("#since .since-res")).map((a) => a.textContent.replace(/\s+/g, " ").trim()));
    return (t.length === 2 && /Called it/.test(t[0]) && /Missed/.test(t[1])) || JSON.stringify(t);
  });
  await check("strip label: streak 2 -> '2 straight'; record 'Calls 3-1' when streak < 2; no small without picks", async () => {
    const n = await bnow();
    const games = [1, 2, 3, 4].map((k) => g(700000 + k, k === 3 ? "L" : "W", null, n - (k + 1) * D));
    let at = (k) => n - (k + 1) * D - H;
    await open(page, { dropTiles: true, games }, { 700001: { p: "W", at: at(1) }, 700002: { p: "W", at: at(2) }, 700003: { p: "W", at: at(3) }, 700004: { p: "W", at: at(4) } });
    // newest = 700001 (k=1 is newest): hits at 1,2 then miss at 3 then hit at 4 -> streak 2, record 3-1
    let t = await tagText();
    if (t.small !== "2 straight") return "streak " + JSON.stringify(t);
    const games2 = [1, 2, 3, 4].map((k) => g(700000 + k, k === 1 ? "L" : "W", null, n - (k + 1) * D));
    await open(page, { dropTiles: true, games: games2 }, { 700001: { p: "W", at: at(1) }, 700002: { p: "W", at: at(2) }, 700003: { p: "W", at: at(3) }, 700004: { p: "W", at: at(4) } });
    t = await tagText();
    if (t.small !== "Calls 3-1") return "record " + JSON.stringify(t);
    await open(page, { dropTiles: true, games: [] });
    t = await tagText();
    return (t.small === null && /^Games|^Game day/.test(t.all)) || JSON.stringify(t);
  });
  await check("a tile without data-pick (TBA, meet) shows no buttons and the call area is empty", async () => {
    const s = await start1();
    await open(page, { tiles: tile(900004, s, { nopick: true }) });
    const c = await callOf(900004);
    return (c && c.buttons.length === 0 && c.text === "") || JSON.stringify(c);
  });
  await check("storage throwing: no buttons, no error", async () => {
    const s = await start1(), before = errors.length;
    await serve(page, { tiles: tile(900005, s), prefix: "(function(){var b=function(){throw new Error('blocked')};Storage.prototype.getItem=b;Storage.prototype.setItem=b;Storage.prototype.removeItem=b;})();\n" });
    await page.goto(B + "?" + stamp());
    const c = await callOf(900005), tg = await tagText();
    return (c && c.buttons.length === 0 && c.text === "" && tg.small === null && errors.length === before) || JSON.stringify({ c, tg, errors: errors.slice(before) });
  });
  await check("keyboard: Tab reaches W and L in order; the tile link still opens the sport page", async () => {
    const s = await start1();
    await open(page, { tiles: tile(900006, s) });
    await page.focus('.score[data-game="900006"] .score-link');
    await page.keyboard.press("Tab");
    const w = await page.evaluate(() => document.activeElement.textContent);
    await page.keyboard.press("Tab");
    const l = await page.evaluate(() => document.activeElement.textContent);
    await page.keyboard.press("Enter");                                 // L is pressed from the keyboard
    const p = await picks();
    const href = await page.evaluate(() => document.querySelector('.score[data-game="900006"] .score-link').getAttribute("href"));
    return (w === "W" && l === "L" && p[900006] && p[900006].p === "L" && href === "mens-basketball.html") || JSON.stringify({ w, l, p, href });
  });
  await check("old picks (over 30 days) are dropped on load", async () => {
    const n = await bnow();
    await open(page, { dropTiles: true, games: [] }, { 1: { p: "W", at: n - 31 * D, r: "hit" }, 2: { p: "W", at: n - 5 * D, r: "hit" } });
    const p = await picks();
    return (!p[1] && !!p[2]) || JSON.stringify(p);
  });
  await check("hang time page (no rc-data) leaves an old pick alone; the home page then grades it a hit", async () => {
    const n = await bnow(), at = n - 5 * D;
    await serve(page, {});
    await page.goto(B + "?" + stamp() + "&pre=1"); await wipe(page);
    await page.evaluate((s) => localStorage.setItem("rollcorn-picks", JSON.stringify(s)), { 600001: { p: "W", at } });
    await page.goto(B + "hang-time.html?" + stamp());
    const onGame = await page.evaluate(() => !!document.querySelector('script[src^="site.js"]') && !document.getElementById("rc-data"));
    const p1 = await picks();
    await serve(page, { games: [g(600001, "W", null, at)] });
    await page.goto(B + "?" + stamp());
    const p2 = await picks();
    return (onGame && p1[600001] && p1[600001].r === undefined && p2[600001] && p2[600001].r === "hit") || JSON.stringify({ onGame, p1, p2 });
  });
  await check("stale rc-data (built a day after the start) does not void a 4-day-old pick", async () => {
    const n = await bnow(), at = n - 4 * D;
    await open(page, { games: [], at: Math.floor((at + D) / 1000) }, { 600002: { p: "W", at } });
    const p = await picks();
    return (p[600002] && p[600002].r === undefined && p[600002].at === at) || JSON.stringify(p);
  });
  await check("fresh rc-data (built 3.5 days after the start, no final) still voids it", async () => {
    const n = await bnow(), at = n - 4 * D;
    await open(page, { games: [], at: Math.floor((at + 3.5 * D) / 1000) }, { 600003: { p: "W", at } });
    const p = await picks();
    return (p[600003] && p[600003].r === "void") || JSON.stringify(p);
  });
  await check("a final aged out of the 14-day window is not voided (still stored); a pick past 30 days is purged", async () => {
    const n = await bnow();
    await open(page, { games: [], at: Math.floor(n / 1000) }, { 600004: { p: "W", at: n - 20 * D }, 600005: { p: "L", at: n - 31 * D } });
    const p = await picks();
    return (p[600004] && p[600004].r === undefined && p[600004].at === n - 20 * D && !p[600005]) || JSON.stringify(p);
  });
  await check("a bad ?now= falls back to the clock", async () => {
    const s = await start1();
    await open(page, { tiles: tile(900007, s) }, null, "&now=abc");
    const c = await callOf(900007);
    return (c && c.buttons.length === 2) || JSON.stringify(c);
  });

  await check("a pick voided while its game had no time comes back when the tile has a future start: pick pressed, at moved, r cleared, not counted", async () => {
    const s = await start1(), old = s - 6 * D;
    await open(page, { tiles: tile(900008, s) }, { 900008: { p: "W", at: old, r: "void" } });
    const c = await callOf(900008), p = await picks();
    const gr = await page.evaluate((e) => window.__rc.grade({ 1: e }, [], Date.now() + 1000), p[900008] || {});
    return (c && c.buttons.length === 2 && c.buttons[0].pressed === "true" && p[900008] && p[900008].r === undefined && Math.abs(p[900008].at - s) < 1000 && gr.won === 0 && gr.lost === 0 && gr.streak === 0) || JSON.stringify({ c, p, gr });
  });
  await check("a pick over 3 days old with no outcome is not voided while a postponed (no data-pick, not final) tile is on the page", async () => {
    const s = await start1(), old = s - 6 * D;
    await open(page, { tiles: tile(900009, s, { nopick: true }) }, { 900009: { p: "W", at: old } });
    const p = await picks();
    return (p[900009] && p[900009].r === undefined && p[900009].at === old) || JSON.stringify(p);
  });
  await check("a stored hit is not touched by a retimed tile", async () => {
    const s = await start1(), old = s - 6 * D;
    await open(page, { tiles: tile(900010, s) }, { 900010: { p: "W", at: old, r: "hit" } });
    const p = await picks();
    return (p[900010] && p[900010].r === "hit" && p[900010].at === old) || JSON.stringify(p);
  });

  await page.unroute("**/*");
  await page.goto(B + "?" + stamp()); await wipe(page);
  const pass = results.filter((r) => r.ok).length, fail = results.filter((r) => !r.ok);
  return { pass, fail: fail.length, failures: fail, errors, total: results.length };
}
