// What the slot machine in public/hang-time.js gives back, measured with the game's own code: the game is loaded in
// the test harness and driven through its #cctest hook (window.__cc), one real pull at a time (pull, settle, kick,
// keep), so nothing here depends on where in the file the slot code sits.
//
// Usage: node tests/game/rtp.js [--pulls N] [--stakes 1,2,3,1-3] [--split K] [--hot play|none|heavy] [--game path]
//   --pulls   pulls at each stake (default 2,000,000)
//   --split   processes to share each stake's pulls between (default 3); their returns are averaged, so it is the same
//             number of pulls in a third of the time, with a new player starting in each
//   --hot     how often the machine runs hot, as play makes it (default play; see HOT below)
//   --game    another copy of the game to measure (default public/hang-time.js)
//   --show 1  draw the confetti and the scoreboard too, as play does (slower; the return is the same)
// Prints the return at each stake and exits 1 if the machine's return is outside 94.5-95.5% at any of them.
// It also prints a row "1-3": a player who stakes 3 only when two wins in a row are showing ("2 WINS IN A ROW") and 1
// otherwise, with hot pulls off, and exits 1 if that player's return is over 96% (the cue must not beat the machine).
//
// The player starts new (so the welcome is in the run), keeps every win (double or nothing is an even coin flip and a
// respin is the player's own choice, so neither is taken), and taps the bonus kick at a uniform random time: the gauge
// can be anywhere on its swing, which is the average tapper the machine is set for.
//
// The machine's return, per spin staked (SLOTS.stake corn a spin), counts:
//   corn kept and jackpots paid, and what is left in the jackpot at the end (owed: it all pays out in time);
//   power-ups, second kicks and the big leg at the worth the return sums give them (BOOSTS, SLOTS.doubleValue);
//   spins given back (3 in a row) at what a spin returns, SLOTS.rtp x SLOTS.stake;
//   and with it the help after a dry run, the welcome, and hot pulls, as the machine deals them.
// Not counted in it, and printed on their own for the record: the full ear (corn kept from the machine fills it, an
// announced bonus on top of the 95%) and the harvest row's rewards (spins at a spin's return, golden spins as spins).
var path = require("path"), cp = require("child_process");
var harness = require("./harness");

var args = process.argv.slice(2), opt = { pulls: 2000000, stakes: "1,2,3,1-3", split: "3", hot: "play", game: "", worker: "", show: "" };
for (var a = 0; a < args.length; a++) {
  var m = /^--(\w+)(?:=(.*))?$/.exec(args[a]);
  if (!m || !(m[1] in opt)) { console.error("unknown argument " + args[a]); process.exit(2); }
  opt[m[1]] = m[2] !== undefined ? m[2] : args[++a];
}
var PULLS = Math.round(Number(opt.pulls)), STAKES = String(opt.stakes).split(",").map(function (b) { return b === "1-3" ? b : Number(b); });
var SPLIT = Math.max(1, Math.round(Number(opt.split)));

// How play makes the machine hot. A game earns spins (about `game` of them) and ends at the machine; when the last
// three games each scored less than the one before (one time in six, for scores in no order), the next 4 pulls run
// hot. A return after days away makes the next 10 pulls hot, about once every `away` spins.
var HOT = { play: { game: 4, away: 150 }, heavy: { game: 2, away: 40 }, none: null }[opt.hot];
if (HOT === undefined) { console.error("--hot is play, heavy or none"); process.exit(2); }

function run(stake, swap) {                                 // swap: the "1-3" player, who stakes 3 only on two wins in a row
  var H = harness({}, opt.game ? { game: path.resolve(opt.game) } : {}), cc = H.cc, ui = cc.slot(), X = cc.slots();
  if (typeof cc.settleNow !== "function") throw new Error("the game has no settleNow hook");
  if (cc.quiet && !opt.show) cc.quiet();                    // no confetti, popcorn or scoreboard: they pay nothing, and are half the time a pull takes
  var SLOTS = X.SLOTS, BOOSTS = X.BOOSTS, spinWorth = SLOTS.rtp * SLOTS.stake;
  var period = 2 * Math.PI / (X.KICK.rate || 4.6);           // one swing of the bonus kick's gauge, in seconds
  var POWER = { "REWIND": "helmet", "AFTERBURNER": "superPunt", "SHOCKWAVE": "blockers", "VORTEX": "magnet", "LOCK-ON": "wide", "TAILWIND": "wind" };
  var pot0 = cc.pot(), spent = 0, back = 0, ear = 0, harvest = 0, hotPulls = 0, last = 0;
  for (var i = 0; i < PULLS; i++) {
    if (HOT && !swap) {
      var hot = cc.care().hotLeft;
      if (Math.random() < last / HOT.game && Math.random() < 1 / 6) hot = Math.max(hot, 4);
      if (Math.random() < last / HOT.away) hot = 10;
      cc.care(null, hot);
      if (hot > 0) hotPulls += 1;
    }
    if (swap) stake = ui.streak === 2 ? 3 : 1;
    ui.bet = stake; cc.golds(0); cc.spins(stake - cc.spins());          // exactly one pull's spins, and no golden ones
    var kicks = cc.extra();
    cc.pull(); cc.settleNow();
    var sp = ui.sp, got = 0;
    last = ui.betNow; spent += last * SLOTS.stake;
    if (ui.state === "kick") { ui.kickAt -= Math.random() * period; cc.tapSlot("main"); }
    if (sp.big) got += sp.pay;
    if (ui.state === "double" || ui.state === "pair") { got += ui.pend; cc.keepIt(); }
    for (var k in BOOSTS) if (k !== "bonus" && k !== "life" && sp[k]) got += BOOSTS[k];   // a power-up that went to the sideline
    if (sp.life && cc.extra() > kicks) got += BOOSTS.life;      // a second kick, if there was room for it
    if (sp.syms === "FFF" && !/^BIG LEG ALREADY/.test(sp.text)) got += SLOTS.doubleValue || 0;   // a big leg for the next punt
    (ui.rewardQ || []).forEach(function (r) {
      var n;
      if ((n = /^3 IN A ROW:\s+\+(\d+) SPIN/.exec(r.text))) got += Number(n[1]) * spinWorth;
      else if ((n = /^FULL EAR:\s+\+(\d+)/.exec(r.text))) ear += Number(n[1]);
      else if (r.text === "TOUCHDOWN") harvest += 5 * spinWorth;       // 3, 5 or 7, one in three each
      else if ((n = /^CARD FULL:\s+\+(\d+) CORN, (\d+)/.exec(r.text))) harvest += Number(n[1]) + Number(n[2]) * spinWorth;
      else if ((n = /^REWARD:\s+(.*)$/.exec(r.text))) {
        var t = n[1], s = /^(\d+) SPINS?$/.exec(t), c = /^(\d+) CORN$/.exec(t);
        harvest += s ? Number(s[1]) * spinWorth : c ? Number(c[1]) : t === "GOLDEN SPIN" ? spinWorth : POWER[t] ? BOOSTS[POWER[t]] : 0;
      }
    });
    ui.rewardQ = [];
    back += got;
    if (i % 64 === 63) cc.step(5, true);                     // let the flights, popcorn and sparks finish, so they do not pile up
  }
  back += cc.pot() - pot0;
  var lent = cc.slots().lent;
  return { stake: swap ? "1-3" : stake, machine: back / spent, ear: ear / spent, harvest: harvest / spent, hot: hotPulls / PULLS, lent: lent };
}

if (opt.worker) { process.stdout.write(JSON.stringify(run(STAKES[0], opt.worker === "swap")) + "\n"); return; }   // one stake, for the process that asked

function pct(x, sign) { return (sign && x >= 0 ? "+" : "") + (x * 100).toFixed(2) + "%"; }
function pad(s, n) { s = String(s); while (s.length < n) s += " "; return s; }
console.log("Hang Time slots: " + PULLS.toLocaleString("en-US") + " pulls at each stake; every win kept; the bonus kick tapped at a random time; hot machine: " + opt.hot +
            (opt.game ? "; game " + opt.game : ""));
console.log(pad("stake", 7) + pad("machine (ear excluded)", 24) + pad("full ear, on top", 18) + pad("harvest row, on top", 21) + pad("hot pulls", 11) + "lent at end");
// the stakes run side by side, one process each
var t0 = Date.now();
var jobs = [];
STAKES.forEach(function (b) { for (var k = 0; k < SPLIT; k++) jobs.push(b); });
Promise.all(jobs.map(function (b) {
  return new Promise(function (done, fail) {
    var c = cp.spawn(process.execPath, [__filename, "--worker", b === "1-3" ? "swap" : "1", "--stakes", b === "1-3" ? "1" : String(b), "--pulls", String(Math.ceil(PULLS / SPLIT)), "--hot", opt.hot, "--show", opt.show].concat(opt.game ? ["--game", opt.game] : [])), out = "", err = "";
    c.stdout.on("data", function (d) { out += d; }); c.stderr.on("data", function (d) { err += d; });
    c.on("close", function (code) { if (code) fail(new Error("stake " + b + ": " + (err || out).trim())); else done(JSON.parse(out)); });
  });
})).then(function (parts) {
  var bad = [], rs = STAKES.map(function (b, n) {           // the parts of one stake, put back together
    var own = parts.slice(n * SPLIT, (n + 1) * SPLIT), r = { stake: b };
    ["machine", "ear", "harvest", "hot"].forEach(function (key) { r[key] = own.reduce(function (sum, p) { return sum + p[key]; }, 0) / SPLIT; });
    if (own[0].lent !== undefined) r.lent = own.reduce(function (sum, p) { return sum + p.lent; }, 0);
    return r;
  });
  rs.forEach(function (r) {
    console.log(pad("  " + r.stake, 7) + pad(pct(r.machine), 24) + pad(pct(r.ear, true), 18) + pad(pct(r.harvest, true), 21) + pad(pct(r.hot), 11) +
                (r.lent === undefined ? "-" : Math.round(r.lent) + " corn"));
    if (r.stake === "1-3" ? r.machine > 0.96 : !(r.machine >= 0.945 && r.machine <= 0.955)) bad.push(r.stake);
  });
  console.log("(1-3: stakes 3 only when two wins in a row are showing, 1 otherwise; hot pulls off. " + ((Date.now() - t0) / 1000).toFixed(0) + " s)");
  console.log(bad.length ? "FAIL: the machine's return is outside 94.5-95.5% at stake " + bad.join(", ") + " (1-3: over 96%)" : "ok: the machine's return is within 94.5-95.5% at every stake, and the 1-3 player is not over 96%");
  process.exitCode = bad.length ? 1 : 0;
}, function (e) { console.log("FAIL: " + e.message); process.exitCode = 1; });
