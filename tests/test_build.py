"""Tests for build.py. Run from the repo root: python3 -m unittest tests.test_build -v"""
import datetime as dt
import io
import json
import pathlib
import re
import tempfile
import time
import unittest
import urllib.error
from datetime import timedelta
from unittest import mock

import build


def item(title, link, source, hours_ago, direct, feed, sport="football"):
    return {"title": title, "link": link, "source": source, "date": build.NOW - timedelta(hours=hours_ago),
            "sport": sport, "direct": direct, "ours": False, "feed": feed, "seen": int(build.NOW.timestamp())}


class SearchFormSubmits(unittest.TestCase):
    def test_box_is_named_q_so_enter_without_scripts_sends_q(self):
        self.assertIn('id="q" name="q"', build.SEARCH)
        self.assertIn('action="./"', build.SEARCH)


class HeadlinesFiledRight(unittest.TestCase):
    def test_strict_search_drops_story_naming_no_sport(self):
        feed = {"google_news": '"Iowa Hawkeyes" volleyball', "sport": "volleyball", "strict": True}
        self.assertFalse(build.strict_ok(feed, "5 Thoughts From Purdue's Heartbreaking 67-66 Loss to Iowa", ""))
        self.assertTrue(build.strict_ok(feed, "Iowa volleyball sweeps Purdue", ""))
        loose = {"google_news": '"Iowa Hawkeyes" volleyball', "sport": "volleyball"}
        self.assertTrue(build.strict_ok(loose, "5 Thoughts From Purdue's Heartbreaking 67-66 Loss to Iowa", ""))

    def test_google_copy_of_direct_story_dropped(self):
        direct = item("Iowa Signing Day Spotlight: Linebacker", "https://on3.com/a", "On3", 5, True, "On3")
        copy = item("Iowa Hawkeyes Signing Day Spotlight: Linebacker Recruiting", "https://news.google.com/x", "On3", 5, False,
                    'search: "Iowa Hawkeyes" football')
        out = build.merge_copies([direct, copy])
        self.assertEqual([it["link"] for it in out], ["https://on3.com/a"])

    def test_google_copy_with_word_inserted_mid_headline_dropped(self):
        direct = item("Iowa Signing Day Spotlight: Linebacker", "https://on3.com/a", "On3", 5, True, "On3")
        copy = item("Iowa Signing Day Spotlight: Top Linebacker", "https://news.google.com/x", "On3", 5, False,
                    'search: "Iowa Hawkeyes" football')
        self.assertEqual([it["link"] for it in build.merge_copies([direct, copy])], ["https://on3.com/a"])

    def test_different_stories_same_outlet_kept(self):
        a = item("Iowa Signing Day Spotlight: Linebacker", "https://on3.com/a", "On3", 5, True, "On3")
        b = item("Iowa Signing Day Spotlight: Defensive Line", "https://news.google.com/y", "On3", 5, False,
                 'search: "Iowa Hawkeyes" football')
        self.assertEqual(len(build.merge_copies([a, b])), 2)

    def test_held_pair_merges(self):
        title = "Iowa football beats Nebraska in the Heroes Game"
        direct = item(title, "https://www.blackheartgoldpants.com/p/1", "Black Heart Gold Pants", 3, True, "Black Heart Gold Pants")
        copy = item(title, "https://news.google.com/z", "Black Heart Gold Pants", 3, False, 'search: "Iowa Hawkeyes" football')
        out = build.remember([], build.memory_rows([direct, copy]), "ok")
        self.assertEqual([it["link"] for it in out], ["https://www.blackheartgoldpants.com/p/1"])

    def test_headline_hint_beats_category(self):
        self.assertEqual(build.pick_sport("Ben McCollum Previews UMBC", ["Football"], None, ""), "mens-basketball")

    def test_dual_meet_swimming_not_wrestling(self):
        self.assertNotEqual(build.pick_sport("Iowa swimming and diving wins dual meet", ["Swimming"], None, ""), "wrestling")

    def test_wrestling_on_track_stays_wrestling(self):
        self.assertEqual(build.pick_sport("Iowa wrestling stays on track for Big Ten dual", [], None, ""), "wrestling")

    def test_playoff_story_from_the_wrestling_search_is_football(self):
        self.assertEqual(build.pick_sport("Iowa Stuns Tennessee in CFP: The Numbers", [], "wrestling", ""), "football")
        self.assertEqual(build.pick_sport("Hawkeyes dominate Panthers at the Dome", [], "wrestling", ""), "wrestling")

    def test_held_search_story_is_filed_again(self):
        old = item("Iowa vs. Tennessee CFP Preview", "https://news.google.com/q", "SI", 5, False, 'search: "Iowa Hawkeyes" wrestling', sport="wrestling")
        self.assertEqual([it["sport"] for it in build.remember([], build.memory_rows([old]), "ok")], ["football"])

    def test_upper_iowa_is_another_school(self):
        self.assertTrue(build.about_another_school("Upper Iowa men\u2019s wrestling announces cancellation of Hawkeye CC dual"))

    def test_identical_previews_two_games_stay_apart(self):
        title = "How to watch Iowa vs Iowa State"
        a = item(title, "https://a.com/1", "A", 0, True, "A")
        far = item(title, "https://a.com/2", "A", 23, True, "A")
        near = item(title, "https://a.com/3", "A", 10, True, "A")
        self.assertFalse(build.same_story(a, far))
        self.assertTrue(build.same_story(a, near))

    def test_home_cards_skip_latest_shown(self):
        sports = build.site_sports()
        items, n = [], 0
        for s in sports:
            for _ in range(10):
                n += 1
                it = item("Iowa %s story number %d about topic%d" % (s["name"], n, n), "https://pub%d.com/story-%d" % (n % 4, n),
                          "Pub%d" % (n % 4), n * 0.5, True, "Pub", sport=s["id"])
                it["ours"] = True
                items.append(it)
        items.sort(key=lambda it: it["date"], reverse=True)
        with mock.patch.object(build, "load_odds", return_value=([], None, True)), \
                mock.patch.object(build, "load_schedules", return_value={}):
            pages, _ = build.render(items, sports)
        page = pages["index.html"]
        briefs = page.split('class="brief"')[1:7]
        shown = {b.split('href="')[1].split('"')[0] for b in briefs}
        field = page.split('class="field"')[1]
        self.assertEqual(len(shown), 6)
        for link in shown:
            self.assertNotIn('href="%s"' % link, field)


def iso_z(d):
    return d.strftime("%Y-%m-%dT%H:%M:%SZ")


def sgame(team="mbball", hours=24, **kw):
    """A saved game starting `hours` from now (negative: ago)."""
    g = {"team": team, "when": iso_z(build.NOW + timedelta(hours=hours)), "until": None, "status": "as_scheduled", "tba": None,
         "tba_text": "", "all_day": False, "where": "home", "location": "", "opponent": "Drake", "rank": None, "tv": [],
         "link": "", "id": 11, "exh": False, "h2h": True}
    g.update(kw)
    return g


class BigGame(unittest.TestCase):
    def test_unplayed_game_loses_a_score_it_cannot_have(self):
        g = build.unplayed(sgame(team="football", hours=240, result="W", score=[25, 24], opponent="Notre Dame"))
        self.assertNotIn("result", g)
        self.assertTrue(build.on_strip(g))
        done = sgame(hours=-24, status="completed", result="W", score=[70, 60])
        self.assertEqual(build.unplayed(done), done)

    def test_football_leads_even_when_another_game_is_sooner(self):
        teams = {"football": [sgame(team="football", hours=240, opponent="Notre Dame", id=1, h2h=False)], "mbball": [sgame(hours=5, id=2)]}
        self.assertEqual(build.big_game(teams)[2]["id"], 1)
        page, g = build.hero(teams, [])
        self.assertIn("Notre Dame", page)
        self.assertIn('data-game="1" data-pick', page)
        self.assertNotIn('data-game="1"', build.scoreboard(teams, [], skip=g))

    def test_out_of_season_the_soonest_other_game_leads(self):
        teams = {"football": [sgame(team="football", hours=24 * 60, id=1)], "mbball": [sgame(hours=50, id=2)], "wbball": [sgame(team="wbball", hours=20, id=3)]}
        self.assertEqual(build.big_game(teams)[2]["id"], 3)
        self.assertIsNone(build.big_game({}))
        self.assertEqual(build.hero({}, []), ("", None))

    def test_season_chart_counts_games_and_skips_exhibitions(self):
        games = [sgame(hours=-99, status="completed", result="W", score=[80, 50], exh=True), sgame(hours=-72, status="completed", result="W", score=[80, 60]),
                 sgame(hours=-48, status="completed", result="L", score=[60, 70])]
        chart = build.season_chart(games, sgame(hours=30))
        self.assertEqual((chart.count('<li class="w"'), chart.count('<li class="l"'), chart.count('<li class="n"')), (1, 1, 1))
        self.assertIn('<i style="--r:4"></i>', chart)          # 20 points: four full rows of five
        self.assertEqual(build.kernels(7, 5).count("<i"), 2)              # seven: a row, and a tip of two
        self.assertEqual(build.season_chart([], sgame()), "")


class Voice(unittest.TestCase):
    def test_quips_fit_the_score_and_the_sport(self):
        g = lambda r, a, b: {"result": r, "score": [a, b]}
        self.assertEqual(build.quip("football", g("W", 25, 24)), "Won it by a kernel.")
        self.assertEqual(build.quip("mens-basketball", g("W", 91, 47)), "Shucked ’em.")
        self.assertEqual(build.quip("football", g("L", 14, 31)), "Tough row to hoe.")
        self.assertEqual(build.quip("volleyball", g("L", 1, 3)), "")          # sets are not points
        self.assertEqual(build.quip("football", {}), "")


class Schedules(unittest.TestCase):
    def test_record_skips_exhibition(self):
        games = [{"result": "W", "score": [80, 50], "exh": True}, {"result": "W", "score": [70, 60], "exh": False},
                 {"result": "L", "score": [60, 70], "exh": False}]
        self.assertEqual(build.record(games), "1-1")

    def test_sched_game_keeps_id_exh_h2h(self):
        e = {"id": 9, "datetime": "2026-12-08T00:00:00.000000Z", "status": "as_scheduled", "venue_type": "home",
             "opponent_name": "Drake", "is_exhibition": False}
        g = build.sched_game(e, "mbball")
        self.assertEqual(g["id"], 9)
        self.assertIs(g["exh"], False)
        self.assertIs(g["h2h"], True)
        self.assertIs(build.sched_game(dict(e, tournament_id=4), "mbball")["h2h"], False)
        self.assertIs(build.sched_game(dict(e, second_opponent_name="Utah"), "mbball")["h2h"], False)
        self.assertIs(build.sched_game(dict(e, is_exhibition=True), "mbball")["exh"], True)

    def test_strip_shows_tba_game_without_clock(self):
        g = sgame(hours=30, tba="time_tba", opponent="Wartburg")
        html = build.scoreboard({"mbball": [g]}, [])
        self.assertIn("Wartburg", html)
        self.assertNotIn("data-count", html)
        self.assertNotIn("data-pick", html)
        self.assertIn('data-game="11"', html)

    def test_strip_drops_event_four_hours_after_start(self):
        old = sgame("wrestling", hours=-26, until=iso_z(build.NOW + timedelta(hours=20)), opponent="Duals Event", id=1, h2h=False)
        nxt = sgame("wrestling", hours=48, opponent="Minnesota", id=2)
        html = build.scoreboard({"wrestling": [old, nxt]}, [])
        self.assertNotIn("Duals Event", html)
        self.assertIn("Minnesota", html)

    def test_strip_tile_markup_and_pick_attrs(self):
        g = sgame(hours=30, opponent="Wartburg", id=77)
        html = build.scoreboard({"mbball": [g]}, [])
        self.assertIn('<div class="score" data-game="77" data-pick data-start="', html)
        self.assertIn('<a class="score-link" href="mens-basketball.html">', html)
        self.assertIn('<div class="call"></div>', html)
        self.assertNotIn("<a class=\"score\"", html)
        multi = sgame(hours=30, opponent="Utah / Ohio", id=78, h2h=False)
        self.assertNotIn("data-pick", build.scoreboard({"mbball": [multi]}, []))
        old = sgame(hours=30, opponent="Drake", id=None, h2h=False)
        self.assertNotIn("data-game", build.scoreboard({"mbball": [old]}, []))
        fin = sgame(hours=-5, status="completed", result="W", score=[70.0, 60.0], id=79)
        fhtml = build.scoreboard({"mbball": [fin]}, [])
        self.assertIn('<div class="score is-final" data-game="79">', fhtml)
        self.assertNotIn("data-pick", fhtml)

    def test_finals_in_site_data(self):
        win = sgame("volleyball" if False else "mbball", hours=-30, status="completed", result="W", score=[67.0, 66.0],
                    where="away", opponent="Purdue", id=501)
        old = sgame("mbball", hours=-15 * 24, status="completed", result="W", score=[80.0, 50.0], id=502)
        later = sgame("mbball", hours=48, id=503)
        out = build.site_data([], [], {"mbball": [old, win, later]})["games"]
        self.assertEqual(len(out), 1)
        f = out[0]
        self.assertEqual((f["id"], f["opp"], f["where"], f["r"], f["s"]), (501, "Purdue", "away", "W", [67, 66]))
        self.assertIsInstance(f["s"][0], int)
        self.assertEqual(f["sport"], build.SPORT_NAMES["mens-basketball"])
        self.assertEqual(f["at"], int(build.when_of(win).timestamp()))
        self.assertEqual(f["page"], "mens-basketball.html")

    def test_recent_finals_name_the_page_and_keep_a_final_with_no_score(self):
        ww = sgame("womens-wrestling", hours=-30, status="completed", result="W", score=[30.0, 10.0], opponent="Lindenwood", id=601)
        bare = sgame("wvball", hours=-40, status="completed", result="L", opponent="Nebraska", id=602)      # a result, no score
        out = {f["id"]: f for f in build.recent_finals({"womens-wrestling": [ww], "wvball": [bare]})}
        self.assertEqual(set(out), {601, 602})
        self.assertEqual((out[601]["sport"], out[601]["page"], out[601]["s"]), ("Women's wrestling", "wrestling.html", [30, 10]))
        self.assertEqual((out[602]["r"], out[602]["s"], out[602]["page"]), ("L", [], "volleyball.html"))

    def test_strip_underway_tile_keeps_pick_attrs(self):
        fixed = dt.datetime(2026, 12, 2, 18, 0, tzinfo=dt.timezone.utc)          # noon in Chicago: an hour back is the same day
        with mock.patch.object(build, "NOW", fixed):
            for hours in (-1, -3.9):
                html = build.scoreboard({"mbball": [sgame(hours=hours, opponent="Wartburg", id=77)]}, [])
                self.assertIn('<div class="score" data-game="77" data-pick data-start="', html, hours)
            meet = build.scoreboard({"mbball": [sgame(hours=-1, opponent="Utah / Ohio", id=78, h2h=False)]}, [])
            self.assertIn('data-game="78"', meet)
            self.assertNotIn("data-pick", meet)
            tba = build.scoreboard({"mbball": [sgame(hours=-1, tba="time_tba", opponent="Simpson", id=79)]}, [])
            self.assertIn('data-game="79"', tba)
            self.assertNotIn("data-pick", tba)
            self.assertNotIn("Luther", build.scoreboard({"mbball": [sgame(hours=-5, opponent="Luther", id=80)]}, []))

    def test_lines_fallback_strip_uses_wrapped_tile(self):
        row = lambda name, iowa: {"name": name, "iowa": iowa, "spread": None, "spread_price": None, "money": None, "total": None,
                                  "total_price": None}
        g = {"sport": "Football", "when": build.NOW + timedelta(days=2), "rows": [row("Away", False), row("Iowa", True)], "book": ""}
        _, strip = build.odds_parts([g], None)
        self.assertIn('<div class="score"><a class="score-link" href="odds.html">', strip)
        self.assertNotIn('<a class="score"', strip)
        self.assertIn('data-count="', strip)
        self.assertNotIn("data-game", strip)
        self.assertNotIn('class="call"', strip)

    def test_untimed_game_stays_until_end_of_central_day(self):
        fixed = dt.datetime(2026, 12, 2, 18, 0, tzinfo=dt.timezone.utc)          # noon in Chicago
        today = sgame(hours=0, tba="time_tba", opponent="Wartburg", id=21, when="2026-12-02T12:00:00Z")      # 6 a.m. Central, 6 h ago
        yday = sgame(hours=0, tba="time_tba", opponent="Simpson", id=22, when="2026-12-01T20:00:00Z")        # yesterday, Central
        allday = sgame(hours=0, all_day=True, opponent="Luther", id=23, when="2026-12-02T06:00:00Z")
        with mock.patch.object(build, "NOW", fixed):
            self.assertIn("Wartburg", build.scoreboard({"mbball": [today]}, []))
            self.assertIn("Luther", build.scoreboard({"mbball": [allday]}, []))
            self.assertNotIn("Simpson", build.scoreboard({"mbball": [yday]}, []))
            late = fixed + timedelta(hours=13)                                      # 7 a.m. Central the next day
        with mock.patch.object(build, "NOW", late):
            self.assertNotIn("Wartburg", build.scoreboard({"mbball": [today]}, []))

    def test_schedule_time_budget(self):
        saved = {"v": build.SCHED_VERSION, "at": build.NOW.isoformat(),
                 "teams": {t: {"id": 5, "at": build.NOW.isoformat(), "games": [sgame(t, hours=24)]} for _, t in build.SCHED_TEAMS}}
        calls = []

        def slow(path, tries=1, **query):
            calls.append(path)
            time.sleep(5)
            return {"data": [{"slug": t, "schedule_id": 5} for _, t in build.SCHED_TEAMS]}

        import tempfile, pathlib
        with tempfile.TemporaryDirectory() as tmp, \
                mock.patch.object(build, "SCHED_FILE", pathlib.Path(tmp) / "schedules.json"), \
                mock.patch.object(build, "fetch", return_value=json.dumps(saved).encode()), \
                mock.patch.object(build, "sched_get", slow), mock.patch.object(build, "SCHED_BUDGET", 3):
            started = time.monotonic()
            teams = build.load_schedules()
            took = time.monotonic() - started
        self.assertLess(took, 10)
        self.assertEqual(len(calls), 1)
        self.assertTrue(all(len(teams[t]) == 1 for _, t in build.SCHED_TEAMS))

    def test_saved_v2_block_is_a_fallback_when_api_down(self):
        g = sgame("mbball", hours=24)
        for k in ("id", "exh", "h2h"):
            del g[k]
        saved = {"v": 2, "at": build.NOW.isoformat(), "teams": {"mbball": {"id": 5, "at": build.NOW.isoformat(), "games": [g]}}}
        import tempfile, pathlib
        with tempfile.TemporaryDirectory() as tmp, \
                mock.patch.object(build, "SCHED_FILE", pathlib.Path(tmp) / "schedules.json"), \
                mock.patch.object(build, "fetch", return_value=json.dumps(saved).encode()), \
                mock.patch.object(build, "sched_get", side_effect=OSError("down")):
            teams = build.load_schedules()
        got = teams["mbball"][0]
        self.assertEqual((got["id"], got["exh"], got["h2h"]), (None, False, False))
        html = build.scoreboard(teams, [])
        self.assertIn("Drake", html)
        self.assertNotIn("data-pick", html)
        self.assertNotIn("data-game", html)


class BuildRobustness(unittest.TestCase):
    def test_parse_date_overflow(self):
        self.assertIsNone(build.parse_date("0001-01-01T00:00:00+05:00"))
        self.assertIsNone(build.parse_date("9999-12-31T23:00:00-05:00"))

    def test_non_json_readback_stops_build(self):
        import pathlib, tempfile
        with tempfile.TemporaryDirectory() as tmp, \
                mock.patch.object(build, "MEMORY", pathlib.Path(tmp) / "headlines.json"), \
                mock.patch.object(build, "fetch", return_value=b"<html>parked</html>"):
            rows, state = build.recall()
        self.assertEqual((rows, state), ([], "unread"))

    def test_google_gate(self):
        at = lambda h: int((build.NOW - timedelta(hours=h)).timestamp())
        self.assertFalse(build.google_due({"google_at": at(5)}))
        self.assertTrue(build.google_due({"google_at": at(6)}))
        self.assertTrue(build.google_due({}))

    def test_google_not_due_is_skipped_not_missing(self):
        feed = {"google_news": '"Iowa Hawkeyes" football', "sport": "football"}
        recent = {"v": 1, "google_at": int((build.NOW - timedelta(hours=1)).timestamp())}
        with mock.patch.object(build, "fetch", side_effect=AssertionError("must not fetch")), \
                mock.patch.object(build, "read_state", return_value=recent), \
                mock.patch.object(build, "CFG", dict(build.CFG, feeds=[feed])):
            items, missing, total = build.gather()
            self.assertEqual(build.load(feed), "skipped")
        self.assertEqual((items, missing, total), ([], 0, 0))

    def test_google_all_fail_still_stamps_and_blocks_retry(self):
        feed = {"google_news": '"Iowa Hawkeyes" football', "sport": "football"}
        old = {"v": 1, "google_at": int((build.NOW - timedelta(hours=7)).timestamp())}
        asked = []

        def refuse(url, *a, **kw):
            asked.append(url)
            if "news.google.com" in url:
                raise urllib.error.HTTPError(url, 429, "x", {}, io.BytesIO(b""))
            raise OSError("the live state.json is not reachable")

        with tempfile.TemporaryDirectory() as tmp:
            public = pathlib.Path(tmp) / "public"
            state = public / "state.json"
            with mock.patch.object(build, "PUBLIC", public), mock.patch.object(build, "STATE_FILE", state), \
                    mock.patch.object(build, "CFG", dict(build.CFG, feeds=[feed])), mock.patch.object(build, "fetch", side_effect=refuse):
                with mock.patch.object(build, "read_state", return_value=old):
                    build.gather()
                self.assertTrue(any("news.google.com" in u for u in asked), asked)
                self.assertEqual(json.loads(state.read_text())["google_at"], int(build.NOW.timestamp()))
                asked.clear()
                self.assertFalse(build.google_due(build.read_state()))
                build.gather()                                       # the next run, half an hour on: Google is not asked again
                self.assertFalse(any("news.google.com" in u for u in asked), asked)
                # a build that stops after gather() (snapshot() exits) has still written the stamp
                state.unlink()
                with mock.patch.object(build, "read_state", return_value=old), \
                        mock.patch.object(build, "recall", return_value=([], "unread")), \
                        mock.patch.dict("os.environ", {"ROLLCORN_SNAPSHOT": ""}):
                    with self.assertRaises(SystemExit):
                        build.snapshot()
                self.assertEqual(json.loads(state.read_text())["google_at"], int(build.NOW.timestamp()))

    def test_rc_data_block_escapes_every_lt(self):
        data = {"at": 1, "games": [{"opp": "<!--<script>"}], "sports": []}
        page = build.render_lost(build.site_sports(), {"search": "", "data": data})
        block = re.search(r'<script type="application/json" id="rc-data">(.*?)</script>', page, re.S).group(1)
        self.assertNotIn("<!--", block)
        self.assertNotIn("<script", block)
        self.assertNotIn("<", block)
        self.assertEqual(json.loads(block), data)

    def test_odds_every_16_hours(self):
        self.assertEqual(build.ODDS_EVERY, timedelta(hours=16))

    def _odds_file(self, hours_ago):
        return json.dumps({"v": build.ODDS_VERSION, "at": (build.NOW - timedelta(hours=hours_ago)).isoformat(), "games": []}).encode()

    def test_odds_newer_copy_wins(self):
        import pathlib, tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "odds.json"
            path.write_bytes(self._odds_file(1))
            with mock.patch.object(build, "ODDS_FILE", path), \
                    mock.patch.object(build, "fetch", return_value=self._odds_file(17)), \
                    mock.patch.dict("os.environ", {"ODDS_API_KEY": "k"}), \
                    mock.patch.object(build, "odds_get") as bought:
                _, checked, _ = build.load_odds()
        bought.assert_not_called()
        self.assertEqual(checked, build.NOW - timedelta(hours=1))

    def test_placeholder_never_beats_real_copy(self):
        import pathlib, tempfile
        placeholder = json.dumps({"v": build.ODDS_VERSION, "at": (build.NOW - timedelta(hours=1)).isoformat(), "games": [],
                                  "retry": (build.NOW + timedelta(hours=2)).isoformat(), "placeholder": True}).encode()
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "odds.json"
            path.write_bytes(placeholder)
            with mock.patch.object(build, "ODDS_FILE", path), \
                    mock.patch.object(build, "fetch", return_value=self._odds_file(2)), \
                    mock.patch.dict("os.environ", {"ODDS_API_KEY": "k"}), \
                    mock.patch.object(build, "odds_get") as bought:
                _, checked, lost = build.load_odds()
            saved = json.loads(path.read_text())
        bought.assert_not_called()
        self.assertEqual(checked, build.NOW - timedelta(hours=2))
        self.assertFalse(lost)
        self.assertNotIn("placeholder", saved)

    def test_lost_read_writes_placeholder(self):
        import pathlib, tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "odds.json"
            with mock.patch.object(build, "ODDS_FILE", path), \
                    mock.patch.object(build, "fetch", side_effect=TimeoutError("slow")), \
                    mock.patch.dict("os.environ", {"ODDS_API_KEY": "k"}), \
                    mock.patch.object(build, "odds_get") as bought:
                games, _, lost = build.load_odds()
            saved = json.loads(path.read_text())
        bought.assert_not_called()
        self.assertEqual((games, lost), ([], True))
        self.assertEqual(saved["games"], [])
        self.assertEqual(dt.datetime.fromisoformat(saved["retry"]), build.NOW + timedelta(hours=3))

    def test_sitemap_dates_only_news_pages(self):
        pages = {"index.html": "", "football.html": "", "odds.html": "", "merch.html": "", "hang-time.html": ""}
        rows = build.sitemap(pages).split("<url>")[1:]
        dated = {r.split("<loc>")[1].split("</loc>")[0].rsplit("/", 1)[1] or "index.html": "<lastmod>" in r for r in rows}
        self.assertEqual(dated, {"index.html": True, "football.html": True, "odds.html": False, "merch.html": False, "hang-time.html": False})

    def test_404_og_url(self):
        with mock.patch.object(build, "shell", wraps=build.shell):
            page = build.render_lost(build.site_sports(), {"search": "", "data": None})
        self.assertNotIn("404.html", "".join(re.findall(r'<meta property="og:url"[^>]*>', page)))


if __name__ == "__main__":
    unittest.main()
