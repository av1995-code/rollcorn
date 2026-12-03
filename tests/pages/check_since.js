// Task 7 checks: "Since you were here" leads with results. Run with the Playwright MCP `browser_run_code_unsafe` tool
// against a scratch build served on http://localhost:8923 (python3 tests/offline_build.py first). Async function taking `page`.
// Set NO_IMPL below to true to serve a site.js with the results switched off (the failing-first run).
async (page) => {
  const NO_IMPL = false;
  const B = "http://localhost:8923/", results = [], H = 36e5;
  const stamp = () => "t=" + Date.now() + Math.floor(Math.random() * 1000);
  const url = (path) => B + (path || "") + "?" + stamp();
  const check = async (name, fn) => {
    try { const r = await fn(); results.push({ name, ok: r === undefined || r === true, detail: r === true || r === undefined ? "" : String(r) }); }
    catch (e) { results.push({ name, ok: false, detail: String(e.message || e).slice(0, 300) }); }
  };
  const wipe = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("rollcorn-") === 0).forEach((k) => localStorage.removeItem(k)));
  const gamesAt = (n) => [
    { id: 1, sport: "Men's basketball", opp: "Purdue", where: "away", r: "W", s: [67, 66], at: Math.floor((n - 20 * H) / 1000) },
    { id: 2, sport: "Women's basketball", opp: "Drake", where: "home", r: "W", s: [94, 59], at: Math.floor((n - 30 * H) / 1000) },
    { id: 3, sport: "Men's basketball", opp: "Ohio State", where: "away", r: "L", s: [60, 70], at: Math.floor((n - 60 * H) / 1000) },
  ];
  // Serve the home page with these games in its rc-data block (and optionally an old site.js).
  const serve = async (p, games, mutate) => {
    await p.unroute("**/*"); 
    await p.route(/localhost:8923\/(\?|$)/, async (route) => {
      const res = await route.fetch(); let html = await res.text();
      html = html.replace(/(<script[^>]*id="rc-data"[^>]*>)([\s\S]*?)(<\/script>)/, (m, a, json, c) => { const d = JSON.parse(json); d.games = games; if (mutate) mutate(d); return a + JSON.stringify(d) + c; });
      await route.fulfill({ response: res, body: html });
    });
    await p.route(/site\.js/, async (route) => {                     // always routed, so a cached copy from another run is never used
      const res = await route.fetch(); let js = await res.text();
      if (NO_IMPL) js = js.replace("sinceResults(data.games, here || since, Date.now())", "[]").replace("sinceResults: sinceResults, ", "");
      await route.fulfill({ response: res, body: js, headers: Object.assign({}, res.headers(), { "cache-control": "no-store" }) });
    });
  };
  // Open as a returning reader: the last activity was `agoMs` ago, the line was set 20 days before that, so there are new stories.
  const returning = async (p, games, agoMs, seenAt, mutate) => {
    await serve(p, games, mutate);
    await p.goto(B + "?" + stamp() + "&pre=1"); await wipe(p);
    await p.evaluate(([a, seenAt]) => {
      const n = Date.now();
      localStorage.setItem("rollcorn-visit-at", String(n - a)); localStorage.setItem("rollcorn-visit-start", String(n - a - 6e4));
      localStorage.setItem("rollcorn-seen-at", String(seenAt || n - a - 20 * 864e5)); localStorage.setItem("rollcorn-since", String(seenAt || n - a - 20 * 864e5));
    }, [agoMs, seenAt || 0]);
    await p.goto(url(""));
  };
  const lineInfo = (p) => p.evaluate(() => {
    const l = document.getElementById("since");
    const seen = (el) => { const c = el.cloneNode(true); c.querySelectorAll(".visually-hidden").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
    return { hidden: l.hidden, text: seen(l), caught: l.querySelector(".since-caught") && !l.querySelector(".since-caught").hidden,
      res: Array.from(l.querySelectorAll(".since-res")).map((a) => ({ t: seen(a), mark: a.querySelector("b") && a.querySelector("b").className, href: a.getAttribute("href"), sport: a.querySelector(".since-sport") && a.querySelector(".since-sport").textContent })),
      tag: l.querySelector(".since-tag") && l.querySelector(".since-tag").textContent, say: l.querySelector(".since-say") && l.querySelector(".since-say").textContent };
  });
  // The page's clock is not always this process's clock, so every time below is taken from the page.
  const bnow = () => page.evaluate(() => Date.now());
  await page.goto(B + "?" + stamp());
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));

  await check("last here 40 h ago: two results in order, then N new stories; Ohio State absent", async () => {
    await returning(page, gamesAt(await bnow()), 40 * H);
    const i = await lineInfo(page);
    const ok = !i.hidden && i.res.length === 2 && i.res[0].t.indexOf("W Iowa 67, Purdue 66") === 0 && i.res[1].t.indexOf("W Iowa 94, Drake 59") === 0
      && /^\d+ new stories$/.test(i.tag || "") && !/Ohio State/.test(i.text) && /^Since .+:$/.test(i.say || "")
      && i.text.indexOf("Purdue") < i.text.indexOf("Drake") && i.text.indexOf("Drake") < i.text.indexOf("new stories");
    return ok || JSON.stringify(i);
  });
  await check("results link to the sport page, carry the sport name, W is marked res-w, Iowa is plain text", async () => {
    const i = await lineInfo(page);
    const gold = await page.evaluate(() => { const a = document.querySelector(".since-res"); return a ? getComputedStyle(a).textTransform : "none"; });
    return (i.res.length === 2 && i.res[0].href === "mens-basketball.html" && i.res[0].sport === "Men's basketball" && i.res[1].href === "womens-basketball.html"
      && i.res[0].mark === "res-w" && gold === "none") || JSON.stringify({ i, gold });
  });
  await check("last here 1 h ago: no results, the line is today's", async () => {
    await returning(page, gamesAt(await bnow()), 1 * H + 40 * 6e4);   // more than half an hour, so a new visit with the same finals behind it
    const i = await lineInfo(page);
    return (i.res.length === 0 && !/Purdue|Drake|Ohio/.test(i.text) && (i.hidden || /new|caught up/.test(i.text)) && !(i.tag || "").includes("stories")) || JSON.stringify(i);
  });
  await check("a game that was not yet over when the reader left still counts (started 2 h before)", async () => {
    const n = await bnow(), g = [{ id: 9, sport: "Football", opp: "Nebraska", where: "home", r: "L", s: [10, 20], at: Math.floor((n - 5 * H) / 1000) }];
    await returning(page, g, 3 * H);                                   // left 3 h ago: the game started 2 h before that, so it was not over
    const i = await lineInfo(page);
    return (i.res.length === 1 && i.res[0].mark === "res-l" && i.res[0].t.indexOf("L Iowa 10, Nebraska 20") === 0) || JSON.stringify(i);
  });
  await check("no more than three results", async () => {
    const n = await bnow(), g = [1, 2, 3, 4, 5].map((k) => ({ id: k, sport: "Football", opp: "Team " + k, where: "home", r: "W", s: [k, 0], at: Math.floor((n - k * H) / 1000) }));
    await returning(page, g, 40 * H);
    const i = await lineInfo(page);
    return (i.res.length === 3 && /Team 1/.test(i.res[0].t) && /Team 3/.test(i.res[2].t)) || JSON.stringify(i);
  });
  await check("a malformed game row is dropped, the good one shows, no page error", async () => {
    const n = await bnow(), at = Math.floor((n - 20 * H) / 1000), before = errors.length;
    const g = [
      { id: 1, sport: "Football", opp: "Bad Score", where: "home", r: "W", s: [70], at },
      { id: 2, sport: "Football", opp: "", where: "home", r: "W", s: [1, 2], at },
      { id: 3, sport: "Football", where: "home", r: "W", s: [1, 2], at },
      { id: 4, sport: "Football", opp: "Odd R", where: "home", r: "X", s: [1, 2], at },
      { id: 5, sport: "Football", opp: "No Score", where: "home", r: "W", at },
      { id: 6, sport: "Football", opp: "Good", where: "home", r: "W", s: [30, 10], at },
    ];
    await returning(page, g, 40 * H);
    const i = await lineInfo(page);
    const live = await page.evaluate(() => !!document.querySelector(".updated") || !!window.__rc);   // the rest of site.js still ran
    return (!i.hidden && i.res.length === 1 && i.res[0].t.indexOf("W Iowa 30, Good 10") === 0 && errors.length === before && live) || JSON.stringify({ i, live, errs: errors.slice(before) });
  });
  await check("exactly one new story reads \"1 new story\"", async () => {
    const n = await bnow();
    await serve(page, []);
    await page.goto(B + "?" + stamp() + "&pre=1"); await wipe(page);
    const dat = await page.evaluate(() => JSON.parse(document.getElementById("rc-data").textContent).at);
    const seenAt = (dat - 3600) * 1000;                              // only a story under an hour old is newer than this
    const one = (d) => { d.sports.forEach((sp, k) => { sp.ages = k === 0 ? [60, 99999] : [99999]; }); };   // exactly one story is new
    const g = [{ id: 7, sport: "Football", opp: "Nebraska", where: "home", r: "W", s: [31, 7], at: Math.floor((n - 5 * H) / 1000) }];
    await returning(page, g, 40 * H, seenAt, one);
    const i = await lineInfo(page);
    return (i.res.length === 1 && i.tag === "1 new story") || JSON.stringify(i);
  });
  await check("sinceResults filters, sorts and caps (via __rc)", async () => {
    const r = await page.evaluate(() => { const n = Date.now(), H = 36e5, g = (id, ago) => ({ id, opp: "X", r: "W", s: [1, 0], at: Math.floor((n - ago * H) / 1000) });
      const out = window.__rc.sinceResults([g(1, 60), g(2, 20), g(3, 30), g(4, -2)], n - 40 * H, n); return out.map((x) => x.id); });
    return JSON.stringify(r) === "[2,3]" || JSON.stringify(r);
  });
  await check("a final with a result and no score is left off the line (via __rc)", async () => {
    const r = await page.evaluate(() => { const n = Date.now(), H = 36e5, g = (id, s, ago) => ({ id, opp: "X", r: "W", s, at: Math.floor((n - ago * H) / 1000) });
      return window.__rc.sinceResults([g(1, [], 2), g(2, [3, 1], 3)], n - 40 * H, n).map((x) => x.id); });
    return JSON.stringify(r) === "[2]" || JSON.stringify(r);
  });
  await check("a result links by its own page: women's wrestling to wrestling.html; a page that is not a plain .html name falls back to the sport's", async () => {
    const n = await bnow(), at = Math.floor((n - 20 * H) / 1000);
    const g = [{ id: 31, sport: "Women's wrestling", page: "wrestling.html", opp: "Lindenwood", where: "home", r: "W", s: [30, 10], at },
      { id: 32, sport: "Men's basketball", page: "javascript:alert(1)", opp: "Drake", where: "home", r: "W", s: [80, 70], at: at - 3600 }];
    await returning(page, g, 40 * H);
    const i = await lineInfo(page);
    return (i.res.length === 2 && i.res[0].href === "wrestling.html" && i.res[0].sport === "Women's wrestling" && i.res[1].href === "mens-basketball.html") || JSON.stringify(i);
  });
  await check("a screen reader hears Win / Loss for the W / L mark; the eye still sees W / L", async () => {
    await returning(page, gamesAt(await bnow()), 70 * H);              // all three finals, Ohio State's loss last
    const win = await page.getByRole("link", { name: /^Win Iowa 67, Purdue 66/ }).count();
    const loss = await page.getByRole("link", { name: /^Loss Iowa 60, Ohio State 70/ }).count();
    const i = await lineInfo(page);
    return (win === 1 && loss === 1 && i.res.map((r) => r.t.charAt(0)).join() === "W,W,L" && i.res[2].t.indexOf("L Iowa 60, Ohio State 70") === 0) || JSON.stringify({ win, loss, i });
  });
  await check("offer pill on a line with results and nothing new: 'You are caught up.' goes, the results stay", async () => {
    const q = await page.context().newPage(), n = (await bnow()) + H;
    q.on("pageerror", (e) => errors.push(String(e.message)));
    let built = 0;
    await q.addInitScript(() => { const R = Date.now; Date.now = () => R() + 36e5; });   // an hour on: the page is stale enough to ask
    await returning(q, gamesAt(n), 40 * H, 0, (d) => { built = d.at; d.sports.forEach((sp) => { sp.ages = []; }); });   // no new stories
    await q.route(/latest\.json/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ at: built + 3600, games: [], sports: [{ name: "Football", page: "football.html", ages: [10] }] }) }));
    const before = await lineInfo(q);
    await q.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await q.waitForSelector(".refresh", { timeout: 5000 });
    const after = await lineInfo(q);
    await q.close();
    return (!before.hidden && before.caught && before.res.length === 2 && !after.hidden && !after.caught && after.res.length === 2) || JSON.stringify({ before, after });
  });
  await check("first visit (no keys): the line stays hidden", async () => {
    await serve(page, gamesAt(await bnow()));
    await page.goto(B + "?" + stamp() + "&pre=1"); await wipe(page);
    await page.goto(url(""));
    const i = await lineInfo(page);
    return (i.hidden && !i.res.length) || JSON.stringify(i);
  });
  await check("storage throwing on every call: no error, line hidden", async () => {
    const ctx = page.context(), p = await ctx.newPage(), errs = [];
    p.on("pageerror", (e) => errs.push(String(e.message)));
    await p.addInitScript(() => { ["getItem", "setItem", "removeItem", "clear", "key"].forEach((m) => { Storage.prototype[m] = function () { throw new Error("blocked"); }; }); });
    await serve(p, gamesAt(await bnow()));
    await p.goto(url(""));
    const hidden = await p.evaluate(() => document.getElementById("since").hidden);
    await p.close();
    return (hidden && !errs.length) || JSON.stringify({ hidden, errs });
  });
  await check("no page errors during the checks", async () => errors.length === 0 || errors.join(" | "));

  await page.unroute("**/*");
  await page.goto(url("")); await wipe(page);
  const failed = results.filter((r) => !r.ok);
  return { passed: results.length - failed.length, failed: failed.length, results };
}
