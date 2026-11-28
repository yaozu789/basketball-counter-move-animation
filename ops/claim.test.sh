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

[ "$fails" -eq 0 ] && echo "all claim tests passed" || { echo "$fails failed"; exit 1; }
