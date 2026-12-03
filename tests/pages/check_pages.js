// Task 6 page checks. Run with the Playwright MCP `browser_run_code_unsafe` tool against a scratch build served on
// http://localhost:8923 (python3 tests/offline_build.py first). It is an async function taking `page`.
async (page) => {
  const B = "http://localhost:8923/", results = [], ctx = page.context();
  const stamp = () => "t=" + Date.now() + Math.floor(Math.random() * 1000);
  const url = (path, extra) => B + (path || "") + "?" + (extra ? extra + "&" : "") + stamp();
  const check = async (name, fn) => {
    try { const r = await fn(); results.push({ name, ok: r === undefined || r === true, detail: r === true || r === undefined ? "" : String(r) }); }
    catch (e) { results.push({ name, ok: false, detail: String(e.message || e).slice(0, 300) }); }
  };
  const wipe = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("rollcorn-") === 0).forEach((k) => localStorage.removeItem(k)));
  const open = async (p, path, extra) => { await p.goto(url(path, extra)); await wipe(p); };
  const rows = (p) => p.waitForFunction(() => document.querySelectorAll(".search-results .story").length > 0).then(() => p.$$eval(".search-results .story", (els) => els.map((e) => ({ k: e.querySelector(".kicker").textContent, t: e.querySelector("a").textContent }))));
  const extra = [];

  // 1. search words
  const p = page;
  await check("fold strips apostrophes and punctuation", async () => {
    await open(p, "");
    const v = await p.evaluate(() => [window.__rc.fold("Men’s  Basketball!"), window.__rc.fold("4.337% 04/25/33")]);
    return (v[0] === "mens basketball" && v[1] === "4 337 04 25 33") || JSON.stringify(v);
  });
  for (const term of ["mens basketball", "men's basketball"]) {
    await check('search "' + term + '" has rows and no women\'s rows', async () => {
      await open(p, ""); await p.fill("#q", term);
      const kickers = await rows(p);
      // a women's row may stay only when its own headline says "men's" as a word (a story about both teams)
      const bad = kickers.filter((r) => /women/i.test(r.k) && !/(^|[^a-z])men['\u2019]?s/i.test(r.t));
      return (kickers.length > 0 && !bad.length) || kickers.length + " rows, " + bad.length + " women's";
    });
  }
  await check("Back to the page is visible with a term and clears it", async () => {
    await open(p, ""); await p.fill("#q", "football"); await rows(p);
    const vis = await p.isVisible(".search-back");
    await p.click(".search-back");
    const st = await p.evaluate(() => ({ v: document.getElementById("q").value, panel: !!document.querySelector(".search-results"), s: document.body.classList.contains("is-searching") }));
    return (vis && st.v === "" && !st.panel && !st.s) || JSON.stringify({ vis, st });
  });
  await check("after Back, focus is in the page (not the box) and ?q= is gone from the address", async () => {
    await p.goto(url("", "q=football")); await wipe(p);
    await p.goto(url("", "q=football"));
    await rows(p);
    await p.click(".search-back");
    const s = await p.evaluate(() => ({ box: document.activeElement === document.getElementById("q"), inMain: !!document.activeElement.closest("main"), q: new URLSearchParams(location.search).has("q"), t: new URLSearchParams(location.search).has("t") }));
    return (!s.box && s.inMain && !s.q && s.t) || JSON.stringify(s);
  });
  await check("after submitting, focus is the results heading", async () => {
    await open(p, ""); await p.fill("#q", "football"); await p.press("#q", "Enter");
    await rows(p);
    const id = await p.evaluate(() => document.activeElement && document.activeElement.id);
    return id === "h-search" || "active: " + id;
  });
  await check("?q= on load fills the box and searches", async () => {
    await p.goto(url("", "q=football")); await wipe(p);
    await p.goto(url("", "q=football"));
    await rows(p);
    return (await p.inputValue("#q")) === "football" || "box: " + (await p.inputValue("#q"));
  });

  // 2. visits
  const seenOld = "1234567890000";
  await check("a visit ends 2 h after it began", async () => {
    await open(p, "");
    const t = await p.evaluate((seen) => {
      const n = Date.now();
      localStorage.setItem("rollcorn-seen-at", seen); localStorage.setItem("rollcorn-since", "111");
      localStorage.setItem("rollcorn-visit-start", String(n - 125 * 6e4)); localStorage.setItem("rollcorn-visit-at", String(n - 10 * 6e4));
      return n;
    }, seenOld);
    await p.reload();
    const s = await p.evaluate(() => ({ since: localStorage.getItem("rollcorn-since"), start: Number(localStorage.getItem("rollcorn-visit-start")), here: Number(localStorage.getItem("rollcorn-last-here")), line: window.__rc.visitLine() }));
    return (s.since === seenOld && s.line === Number(seenOld) && s.start >= t && Math.abs(s.here - (t - 10 * 6e4)) < 5000) || JSON.stringify(s);
  });
  await check("a visit within 2 h and 30 min continues", async () => {
    await open(p, "");
    await p.evaluate((seen) => {
      const n = Date.now();
      localStorage.setItem("rollcorn-seen-at", seen); localStorage.setItem("rollcorn-since", "111");
      localStorage.setItem("rollcorn-visit-start", String(n - 60 * 6e4)); localStorage.setItem("rollcorn-visit-at", String(n - 10 * 6e4));
    }, seenOld);
    await p.reload();
    return (await p.evaluate(() => localStorage.getItem("rollcorn-since"))) === "111" || "since moved";
  });
  await check("a clock that jumped back starts a new visit", async () => {
    await open(p, "");
    await p.evaluate((seen) => {
      const n = Date.now();
      localStorage.setItem("rollcorn-seen-at", seen); localStorage.setItem("rollcorn-since", "111");
      localStorage.setItem("rollcorn-visit-start", String(n - 6e4)); localStorage.setItem("rollcorn-visit-at", String(n + 60 * 6e4));
    }, seenOld);
    await p.reload();
    const s = await p.evaluate(() => ({ since: localStorage.getItem("rollcorn-since"), at: Number(localStorage.getItem("rollcorn-visit-at")), now: Date.now() }));
    return (s.since === seenOld && s.at <= s.now + 1000) || JSON.stringify(s);
  });
  await check('"since" shows last-here, not the build time', async () => {
    await open(p, "");
    const want = await p.evaluate((seen) => {
      const n = Date.now(), here = n - 3 * 864e5, d = new Date(here);
      localStorage.setItem("rollcorn-seen-at", seen); localStorage.setItem("rollcorn-since", seen);
      localStorage.setItem("rollcorn-visit-start", String(n - 6e4)); localStorage.setItem("rollcorn-visit-at", String(n - 6e4));
      localStorage.setItem("rollcorn-last-here", String(here));
      return d.toLocaleDateString("en-US", { weekday: "long" }) + " at " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    }, seenOld);
    await p.reload();
    const say = await p.textContent(".since-say");
    return say === "since " + want || say === "Since " + want + ":" || JSON.stringify({ say, want });   // "Since …:" when recent finals lead the line
  });
  await check("the new list shows more than 60 rows when more are new", async () => {
    await open(p, "");
    await p.evaluate((seen) => localStorage.setItem("rollcorn-seen-at", seen), seenOld);
    await p.reload();
    await p.click("button.since-tag");
    await p.waitForFunction(() => document.querySelectorAll(".search-results .story").length > 0);
    const n = await p.$$eval(".search-results .story", (e) => e.length);
    return (n > 60 && n <= 400) || "rows: " + n;
  });
  await check("the 5-minute check is in site.js", async () => {
    const src = await (await p.request.get(B + "site.js?" + stamp())).text();
    return /setInterval\(check, 300000\)/.test(src);
  });

  // 3. site.js blocked: Enter still searches
  await check("with site.js blocked, Enter loads ./?q=", async () => {
    const q = await ctx.newPage(); extra.push(q);
    await q.route(/site\.js/, (r) => r.abort());
    await q.goto(url("")); await q.fill("#q", "hawks"); 
    await Promise.all([q.waitForURL(/\?q=hawks/), q.press("#q", "Enter")]);
    const u = new URL(q.url());
    const box = await q.inputValue("#q");
    return (u.pathname === "/" && u.searchParams.get("q") === "hawks") || q.url();
  });

  // 4. offer pill hides the caught-up line (a clock an hour ahead makes the page stale)
  await check("with the offer pill shown, the caught-up line is hidden", async () => {
    const q = await ctx.newPage(); extra.push(q);
    await open(q, "");
    const at = await q.evaluate(() => JSON.parse(document.getElementById("rc-data").textContent).at);
    await q.addInitScript(() => { const R = Date.now; Date.now = () => R() + 36e5; });
    await q.route(/latest\.json/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ at: at + 3600, games: [], sports: [{ name: "Football", page: "football.html", ages: [10] }] }) }));
    await q.evaluate((a) => localStorage.setItem("rollcorn-seen-at", String(a * 1000)), at);
    await q.goto(url(""));
    const before = await q.evaluate(() => { const s = document.getElementById("since"); return !s.hidden && s.classList.contains("is-caught-up"); });
    await q.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await q.waitForSelector(".refresh", { timeout: 5000 });
    const after = await q.evaluate(() => document.getElementById("since").hidden);
    return (before && after) || JSON.stringify({ before, after });
  });

  // 5. phone: 44 px targets and a wrapping chip row
  await check("390 px touch: targets >= 44 px, chips wrap", async () => {
    const mctx = await ctx.browser().newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    extra.push(mctx);
    const m = await mctx.newPage();
    await m.goto(url("")); await wipe(m);
    const at = await m.evaluate(() => JSON.parse(document.getElementById("rc-data").textContent).at);
    await m.addInitScript(() => { const R = Date.now; Date.now = () => R() + 36e5; });
    await m.route(/latest\.json/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ at: at + 3600, games: [], sports: [{ name: "Football", page: "football.html", ages: [10] }] }) }));
    await m.evaluate((s) => localStorage.setItem("rollcorn-seen-at", s), seenOld);
    await m.goto(url(""));
    await m.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await m.waitForSelector(".refresh", { timeout: 5000 });
    const sel = ".chip, .jump-play, .crumb, .since-tag, .search-back, .foot-nav a, .totop, .refresh";
    const measure = (pg) => pg.evaluate((s) => [].slice.call(document.querySelectorAll(s)).map((e) => ({ c: e.className.split(" ")[0] || e.tagName, h: Math.round(e.getBoundingClientRect().height * 10) / 10 })).filter((x) => x.h > 0), sel);   // hidden ones (a search hides the page) are not measured
    const home = await measure(m);
    const info = await m.evaluate(() => {
      const chips = [].slice.call(document.querySelectorAll(".chip:not([hidden])")), tops = chips.map((c) => Math.round(c.getBoundingClientRect().top));
      const box = document.querySelector(".chips");
      return { coarse: matchMedia("(pointer: coarse)").matches, rowsOfChips: new Set(tops).size, overflow: box.scrollWidth > box.clientWidth + 1, page: document.documentElement.scrollWidth };
    });
    await m.goto(url("football.html")); const crumb = await measure(m);
    await m.goto(url("")); await m.fill("#q", "football"); await rows(m); const back = await measure(m);
    const all = home.concat(crumb, back);
    const seen = new Set(all.map((x) => x.c)), need = ["chip", "jump-play", "crumb", "since-tag", "search-back", "totop", "refresh"];
    const missing = need.filter((c) => !seen.has(c)), small = all.filter((x) => x.h < 44);
    await m.close();
    return (info.coarse && !missing.length && !small.length && info.rowsOfChips > 1 && !info.overflow && info.page <= 390) || JSON.stringify({ info, missing, small: small.slice(0, 6) });
  });

  for (const x of extra) { try { await x.close(); } catch (e) {} }
  await page.goto(url("")); await wipe(page);
  const failed = results.filter((r) => !r.ok);
  return { passed: results.length - failed.length, failed: failed.length, results };
}
