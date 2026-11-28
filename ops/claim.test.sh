#!/bin/sh
# Tests ops/claim.sh. Run: sh ops/claim.test.sh
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export REPO="$T"
fails=0
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; fails=$((fails + 1)); fi; }
claim() { sh "$HERE/claim.sh" "$@" 2>/dev/null; }

printf 'active: coach\nsession: orca_session_id:lead\nlead: orca_session_id:lead\n' > "$T/.coordinator"
claim coach cover bot:Cover
check "coach to cover: claimed, lead kept" 'grep -qx "active: cover" "$T/.coordinator" && grep -qx "session: bot:Cover" "$T/.coordinator" && grep -qx "lead: orca_session_id:lead" "$T/.coordinator"'

claim coach cover2 bot:Cover2; rc=$?
check "stale claim refused (expects coach, control is with cover)" '[ "$rc" = 1 ] && grep -qx "active: cover" "$T/.coordinator"'

claim cover coach orca_session_id:new
check "cover to coach: new lead recorded" 'grep -qx "active: coach" "$T/.coordinator" && grep -qx "lead: orca_session_id:new" "$T/.coordinator"'

printf 'active: cover\nsession: bot:Cover\nlead: orca_session_id:lead\n' > "$T/.coordinator"
claim cover cover2 bot:Cover2 & claim cover coach orca_session_id:lead & wait
check "two claims at once: exactly one wins" 'n=$(grep -c "^active:" "$T/.coordinator"); a=$(sed -n "s/^active: //p" "$T/.coordinator"); [ "$n" = 1 ] && { [ "$a" = cover2 ] || [ "$a" = coach ]; }'

mkdir "$T/.coordinator.lock"; touch -t 202001010000 "$T/.coordinator.lock"
printf 'active: cover\nsession: bot:Cover\n' > "$T/.coordinator"
claim cover coach orca_session_id:lead
check "stale guard from a killed run is cleared" 'grep -qx "active: coach" "$T/.coordinator"'

printf 'active: cover\nsession: bot:Cover\nepoch: 7\n' > "$T/.coordinator"
claim cover@6 cover2 bot:Cover2; rc=$?
check "claim naming an old epoch refused" '[ "$rc" = 1 ] && grep -qx "active: cover" "$T/.coordinator"'
claim cover@7 cover2 bot:Cover2; rc=$?
check "claim naming the current epoch wins and bumps it" '[ "$rc" = 0 ] && grep -qx "active: cover2" "$T/.coordinator" && grep -qx "epoch: 8" "$T/.coordinator"'

printf 'active: cover\nsession: bot:Cover\n' > "$T/.coordinator"; mkdir "$T/.coordinator.tmp"
claim cover coach orca_session_id:lead; rc=$?
check "write fails: non-zero exit, control unchanged" '[ "$rc" = 3 ] && grep -qx "active: cover" "$T/.coordinator"'
rmdir "$T/.coordinator.tmp"

sh -c 'exit 0' & dead=$!; wait "$dead"
printf 'active: cover\nsession: bot:Cover\n' > "$T/.coordinator"
mkdir "$T/.coordinator.lock"; echo "$dead" > "$T/.coordinator.lock/pid"
claim cover coach orca_session_id:lead; rc=$?
check "lock left by a dead process is reclaimed" '[ "$rc" = 0 ] && grep -qx "active: coach" "$T/.coordinator"'

sleep 30 & live=$!
printf 'active: cover\nsession: bot:Cover\n' > "$T/.coordinator"
mkdir "$T/.coordinator.lock"; echo "$live" > "$T/.coordinator.lock/pid"
LOCK_WAIT=2 claim cover coach orca_session_id:lead; rc=$?
check "lock held by a live process is respected" '[ "$rc" = 2 ] && grep -qx "active: cover" "$T/.coordinator"'
kill "$live" 2>/dev/null; rm -rf "$T/.coordinator.lock"

[ "$fails" -eq 0 ] && echo "all claim tests passed" || { echo "$fails failed"; exit 1; }
