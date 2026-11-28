#!/bin/sh
# Focused contention and process-death recovery checks for ops/lock.sh.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$HERE/lock.sh"
LOCK="$T/guard"

lock_run "$LOCK" sh -c 'echo entered >> "$1"; sleep 3' sh "$T/entered" &
first=$!
while [ ! -f "$T/entered" ]; do sleep 0.02; done
if LOCK_WAIT=0.2 lock_run "$LOCK" sh -c 'echo entered >> "$1"' sh "$T/entered"; then
  echo "FAIL concurrent contender entered"
  exit 1
else
  rc=$?
  [ "$rc" -eq 75 ] || { echo "FAIL unexpected lock timeout: $rc"; exit 1; }
fi
wait "$first"
[ "$(wc -l < "$T/entered" | tr -d ' ')" = 1 ] || { echo "FAIL contention was not exclusive"; exit 1; }
echo "ok   contention is mutually exclusive"

lock_run "$LOCK" sh -c 'kill -KILL "$$"' & dead=$!
wait "$dead" 2>/dev/null || true
lock_run "$LOCK" sh -c 'echo recovered > "$1"' sh "$T/recovered"
[ -f "$T/recovered" ] || { echo "FAIL lock did not recover after process death"; exit 1; }
echo "ok   process death releases the OS lock"
