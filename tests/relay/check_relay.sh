#!/usr/bin/env bash
# Checks .github/relay.sh against a stub `gh` (and a stub `sleep`) put first on PATH. Nothing here reaches GitHub.
# Usage: bash tests/relay/check_relay.sh [path/to/relay.sh]     (default: .github/relay.sh)
# Prints one line per case and a summary; exits 1 if any case fails.
set -uo pipefail

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
RELAY=${1:-$ROOT/.github/relay.sh}
WORK=$(mktemp -d "${TMPDIR:-/tmp}/relay-check.XXXXXX")
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/bin"

# The stub gh: answers from STUB_* variables, logs every call, and fails the first N calls where asked.
cat > "$WORK/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "gh $*" >> "$STUB_DIR/calls"
bump() { local f="$STUB_DIR/$1.count" n; n=$(cat "$f" 2>/dev/null || echo 0); n=$((n + 1)); echo "$n" > "$f"; echo "$n"; }
case "$1 $2" in
  "run view")
    n=$(bump view)
    [ "$n" -le "${STUB_VIEW_FAILS:-0}" ] && { echo "HTTP 502: Bad Gateway" >&2; exit 1; }
    fields=""; prev=""
    for a in "$@"; do [ "$prev" = "--json" ] && fields=$a; prev=$a; done
    case ",$fields," in *,startedAt,*) [ "${STUB_NO_STARTED:-0}" = 1 ] && { echo 'Unknown JSON field: "startedAt"' >&2; exit 1; } ;; esac
    out="{\"createdAt\": \"$STUB_CREATED\""
    case ",$fields," in *,startedAt,*) out="$out, \"startedAt\": \"${STUB_STARTED-}\"" ;; esac
    echo "$out}"
    ;;
  "run list")
    n=$(bump list)
    [ "$n" -le "${STUB_LIST_FAILS:-0}" ] && { echo "HTTP 503: Service Unavailable" >&2; exit 1; }
    echo "$STUB_RUNS"
    ;;
  "workflow run")
    n=$(bump dispatch)
    [ "$n" -le "${STUB_DISPATCH_FAILS:-0}" ] && { echo "HTTP 500: Internal Server Error" >&2; exit 1; }
    echo "Created workflow_dispatch event for update.yml at main"
    ;;
  *)
    echo "stub gh: unexpected call: $*" >&2; exit 1
    ;;
esac
GH
printf '#!/usr/bin/env bash\necho "sleep $*" >> "$STUB_DIR/calls"\n' > "$WORK/bin/sleep"
chmod +x "$WORK/bin/gh" "$WORK/bin/sleep"

ago() { python3 -c 'import datetime, sys; print((datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=float(sys.argv[1]))).strftime("%Y-%m-%dT%H:%M:%SZ"))' "$1"; }
# run_json "id|createdAt|status|conclusion" ...  ->  the JSON `gh run list --json databaseId,createdAt,status,conclusion` prints
run_json() { python3 -c '
import json, sys
rows = [r.split("|") for r in sys.argv[1:]]
print(json.dumps([{"databaseId": int(i), "createdAt": c, "status": s, "conclusion": k} for i, c, s, k in rows]))' "$@"; }

PASS=0; FAIL=0
# case NAME EXPECT_TEXT EXPECT_EXIT EXPECT_DISPATCHES [VAR=value ...]
case_() {
  local name=$1 want=$2 want_exit=$3 want_dispatch=$4; shift 4
  local dir="$WORK/case.$((PASS + FAIL))" out code dispatched
  mkdir -p "$dir"; : > "$dir/calls"
  out=$(env -i PATH="$WORK/bin:$PATH" HOME="$HOME" STUB_DIR="$dir" GITHUB_RUN_ID=1000 GH_TOKEN=stub \
        STUB_CREATED="$(ago 30)" STUB_STARTED="$(ago 30)" STUB_RUNS="$(run_json "1000|$(ago 30)|in_progress|")" "$@" \
        bash "$RELAY" 2>&1); code=$?
  dispatched=$(grep -c '^gh workflow run' "$dir/calls")
  if [ "$code" = "$want_exit" ] && printf '%s' "$out" | grep -qF -- "$want" && [ "$dispatched" = "$want_dispatch" ] \
      && ! grep -q 'enable' "$dir/calls"; then
    PASS=$((PASS + 1)); echo "ok   $name"
  else
    FAIL=$((FAIL + 1)); echo "FAIL $name"
    echo "     want exit $want_exit, $want_dispatch dispatch(es), output containing: $want"
    echo "     got  exit $code, $dispatched dispatch(es), output:"; printf '%s\n' "$out" | sed 's/^/       /'
    echo "     calls:"; sed 's/^/       /' "$dir/calls"
  fi
}

if bash -n "$RELAY"; then PASS=$((PASS + 1)); echo "ok   bash -n $RELAY"; else FAIL=$((FAIL + 1)); echo "FAIL bash -n $RELAY"; fi

YOUNG="Relay stops: this run is only 5 minutes old"
STARTED="Relay: started the next run."
case_ "a run 5 minutes old stops (no wait timer)" "$YOUNG" 0 0 STUB_CREATED="$(ago 5)" STUB_STARTED="$(ago 5)"
case_ "a re-run (created 3 h ago, started 5 min ago) stops: age is from startedAt" "$YOUNG" 0 0 \
  STUB_CREATED="$(ago 180)" STUB_STARTED="$(ago 5)"
case_ "gh with no startedAt field: falls back to createdAt (30 min) and starts the next run" "$STARTED" 0 1 STUB_NO_STARTED=1
case_ "an empty startedAt falls back to createdAt (30 min): starts the next run" "$STARTED" 0 1 STUB_STARTED=""
case_ "an empty startedAt falls back to createdAt (5 min): stops" "$YOUNG" 0 0 STUB_STARTED="" STUB_CREATED="$(ago 5)"
case_ "a year-1 startedAt (not started) falls back to createdAt (5 min): stops" "$YOUNG" 0 0 \
  STUB_STARTED="0001-01-01T00:00:00Z" STUB_CREATED="$(ago 5)"
case_ "a newer run exists: stops" "Relay stops: a newer run exists" 0 0 \
  STUB_RUNS="$(run_json "1001|$(ago 3)|queued|" "1000|$(ago 30)|in_progress|")"
case_ "this run missing from the 20-run list: stops" "or this run is not in the recent list" 0 0 \
  STUB_RUNS="$(run_json "999|$(ago 60)|completed|success")"
case_ "this build failed and the one before failed: stops" "Relay stops: two failures in a row" 0 0 PAGES_RESULT=failure \
  STUB_RUNS="$(run_json "1000|$(ago 30)|in_progress|" "999|$(ago 60)|completed|failure")"
case_ "this build failed, the one before succeeded: one retry, starts the next run" "$STARTED" 0 1 PAGES_RESULT=failure \
  STUB_RUNS="$(run_json "1000|$(ago 30)|in_progress|" "999|$(ago 60)|completed|success")"
case_ "all clear: starts the next run" "$STARTED" 0 1 PAGES_RESULT=success
case_ "gh workflow run fails twice, then works: starts the next run" "$STARTED" 0 3 PAGES_RESULT=success STUB_DISPATCH_FAILS=2
case_ "gh workflow run fails three times: notice, exit 0, never enables" "could not start the next run" 0 3 PAGES_RESULT=success \
  STUB_DISPATCH_FAILS=3
case_ "gh run list fails once, then works: starts the next run" "$STARTED" 0 1 PAGES_RESULT=success STUB_LIST_FAILS=1
case_ "gh run view fails once, then works: starts the next run" "$STARTED" 0 1 PAGES_RESULT=success STUB_VIEW_FAILS=1
case_ "gh never answers run view: the relay ends with an error and starts nothing" "" 1 0 STUB_VIEW_FAILS=99

echo "$PASS passed, $FAIL failed"
[ "$FAIL" = 0 ]
