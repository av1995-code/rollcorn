#!/usr/bin/env bash
# Starts the next run of update.yml after this one, so the site rebuilds about every half hour.
# GitHub's own schedule runs only every few hours; this job is the dependable timer. It runs after the
# build, inside the "rebuild-timer" environment, whose wait timer (28 minutes) holds the job without a
# runner until it is time. Each guard below stops the chain for a reason; a stopped chain is not a
# problem, because the schedule and any push start a new one.
set -euo pipefail

: "${GITHUB_RUN_ID:?}" "${GH_TOKEN:?}"
PAGES_RESULT="${PAGES_RESULT:-unknown}"

# Reads the JSON on stdin and prints one value; python3 is on the runner and on this Mac.
py() { python3 -c "$1"; }

# Runs gh, and twice more, 10 seconds apart, if it fails: a passing error at GitHub (a 502, a timeout) must not
# end the chain, or be taken for a disabled workflow. Only the output of the try that worked is passed on.
gh_retry() {
  local i out
  for i in 1 2 3; do
    if out=$(gh "$@"); then
      [ -z "$out" ] || printf '%s\n' "$out"
      return 0
    fi
    [ "$i" -eq 3 ] || sleep 10
  done
  return 1
}

# 1. The wait timer must have happened. If someone removed the environment, or its timer is zero, this job
#    would start the next run at once and the runs would loop with no pause, burning minutes. A run that
#    has lived under 25 minutes did not wait. Its age counts from when it started, which Re-run sets afresh,
#    so a re-run of an old run is not mistaken for one that waited; if gh cannot say when the run started,
#    the time it was created stands in.
view=$(gh_retry run view "$GITHUB_RUN_ID" --json startedAt,createdAt) || view=$(gh_retry run view "$GITHUB_RUN_ID" --json createdAt)
minutes=$(printf '%s' "$view" | py '
import datetime, json, sys
run = json.load(sys.stdin)
def when(text):
    try:
        t = datetime.datetime.fromisoformat(str(text or "").strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.year >= 2000 else None          # a run not started is given as the year 1
t = when(run.get("startedAt")) or when(run["createdAt"])
print(int((datetime.datetime.now(datetime.timezone.utc) - t).total_seconds() // 60))')
if [ "$minutes" -lt 25 ]; then
  echo "Relay stops: this run is only $minutes minutes old, so the wait timer is missing or too short."
  exit 0
fi

runs=$(gh_retry run list --workflow update.yml --limit 20 --json databaseId,createdAt,status,conclusion)

# 2. Only one chain at a time. A push, the schedule or a manual start makes a new run while this one
#    waits; if that run exists it will start the next one itself, and a second relay would double the chain.
#    A newer run that was cancelled has no relay (the relay job does not run after a cancel), so the chain
#    ends there: that is the pause a cancel asks for. This run missing from the 20 newest is read the safe
#    way, as newer runs existing, and stops the relay too.
newer=$(printf '%s' "$runs" | GITHUB_RUN_ID="$GITHUB_RUN_ID" py '
import json, os, sys
runs = json.load(sys.stdin)
me = int(os.environ["GITHUB_RUN_ID"])
mine = next((r["createdAt"] for r in runs if r["databaseId"] == me), None)
print(1 if mine is None else sum(1 for r in runs if r["createdAt"] > mine))')
if [ "$newer" -gt 0 ]; then
  echo "Relay stops: a newer run exists, or this run is not in the recent list."
  exit 0
fi

# 3. A build that keeps failing (a broken change, a feed outage) must not retry forever every half hour.
#    One failure is retried; the second in a row stops, and the schedule picks it up later.
if [ "$PAGES_RESULT" != "success" ]; then
  prev=$(printf '%s' "$runs" | GITHUB_RUN_ID="$GITHUB_RUN_ID" py '
import json, os, sys
runs = json.load(sys.stdin)
me = int(os.environ["GITHUB_RUN_ID"])
mine = next((r["createdAt"] for r in runs if r["databaseId"] == me), None)
done = [r for r in runs if mine and r["createdAt"] < mine and r.get("status") == "completed"]
done.sort(key=lambda r: r["createdAt"], reverse=True)
print(done[0].get("conclusion", "") if done else "")')
  if [ "$prev" = "failure" ]; then
    echo "Relay stops: two failures in a row; the schedule will retry."
    exit 0
  fi
fi

# 4. Start the next run, with three tries (gh_retry). If the workflow has been disabled (GitHub does this
#    after 60 days without a commit, or Adam pauses the site) every try fails; say so and end quietly. This
#    script never turns a workflow back on: that is Adam's choice (README.md, "Keeping it fresh").
if gh_retry workflow run update.yml --ref main; then
  echo "Relay: started the next run."
else
  echo "Relay notice: could not start the next run (the workflow may be disabled). Not turning it on."
fi
exit 0
