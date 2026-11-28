#!/bin/sh
# Tests ops/resume-watch.sh with fake claude, codex and orca binaries. Run: sh ops/resume-watch.test.sh
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/repo" "$T/bin"

cat > "$T/bin/claude" <<'EOF'
#!/bin/sh
[ -f "$FAKE/claude_up" ] && echo OK
exit 0
EOF
cat > "$T/bin/codex" <<'EOF'
#!/bin/sh
out=""
while [ $# -gt 0 ]; do [ "$1" = "-o" ] && out=$2; shift; done
[ -f "$FAKE/codex_up" ] && [ -n "$out" ] && echo OK > "$out"
exit 0
EOF
cat > "$T/bin/orca" <<'EOF'
#!/bin/sh
target=$4
[ -f "$FAKE/fail_$(echo "$target" | tr ':' '_')" ] && exit 1
echo "$target" >> "$FAKE/sends"
echo "$*" >> "$FAKE/bodies"
EOF
chmod +x "$T/bin/"*

export FAKE="$T" REPO="$T/repo" CLAUDE="$T/bin/claude" CODEX="$T/bin/codex" ORCA="$T/bin/orca"
fails=0
run() { sh "$HERE/resume-watch.sh"; }
reset() { rm -f "$T/repo/.both-out" "$T/repo/.resume-watch.sent" "$T/sends" "$T/bodies" "$T"/claude_up "$T"/codex_up "$T"/fail_*; }
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; fails=$((fails + 1)); fi; }
sends() { cat "$T/sends" 2>/dev/null | tr '\n' ' '; }

printf 'active: coach\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; run
check "coach active: nothing happens" '[ ! -f "$T/repo/.both-out" ] && [ -z "$(sends)" ]'

printf 'active: cover\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; run
check "codex out twice: both-out flag set" '[ -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; touch "$T/codex_up"; run
check "codex back: wakes Cover and Ref, clears flag" '[ "$(sends)" = "bot:Cover bot:Ref " ] && [ ! -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; touch "$T/codex_up" "$T/fail_bot_Ref"; run
check "Ref send fails: flag kept, Cover marked sent" '[ -f "$T/repo/.both-out" ] && grep -q "^bot:Cover@" "$T/repo/.resume-watch.sent" && [ "$(sends)" = "bot:Cover " ]'
rm -f "$T/fail_bot_Ref" "$T/sends"; run
check "retry: only Ref is sent, then flag cleared" '[ "$(sends)" = "bot:Ref " ] && [ ! -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; touch "$T/claude_up" "$T/fail_orca_session_id_lead"; run
check "Claude back, lead send fails: flag kept" '[ -f "$T/repo/.both-out" ] && [ -z "$(sends)" ]'
rm -f "$T/fail_orca_session_id_lead"; run
check "retry: lead woken, flag cleared" '[ "$(sends)" = "orca_session_id:lead " ] && [ ! -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; run
check "both still out: Cover 2 woken, flag kept" '[ "$(sends)" = "bot:Cover2 " ] && [ -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; touch "$T/claude_up" "$T/codex_up"; run
check "both back: Cover keeps control, lead not woken" '[ "$(sends)" = "bot:Cover bot:Ref " ]'

reset; date > "$T/repo/.both-out"; touch "$T/codex_up" "$T/fail_bot_Ref"; run
printf 'active: coach\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"; rm -f "$T/fail_bot_Ref" "$T/sends"; run
check "pending Ref retried after Coach takes over" '[ "$(sends)" = "bot:Ref " ] && [ ! -f "$T/repo/.both-out" ]'

printf 'active: cover\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; touch "$T/fail_bot_Cover2"; run
check "both out, Cover 2 send fails: flag kept" '[ -f "$T/repo/.both-out" ] && [ -z "$(sends)" ]'
rm -f "$T/fail_bot_Cover2"; run; run
check "retry: Cover 2 woken once" '[ "$(sends)" = "bot:Cover2 " ] && [ -f "$T/repo/.both-out" ]'
touch "$T/codex_up"; run
check "Cover 2 never took over, Codex back: Cover and Ref woken" '[ "$(sends)" = "bot:Cover2 bot:Cover bot:Ref " ] && [ ! -f "$T/repo/.both-out" ]'

printf 'active: cover2\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; touch "$T/claude_up" "$T/codex_up"; run
check "Cover 2 coordinating: watcher leaves it to hand back" '[ -z "$(sends)" ]'

# In-flight handoff: Cover 2 claims control while the Codex probe runs.
cat > "$T/bin/codex_claims" <<'EOS'
#!/bin/sh
out=""
while [ $# -gt 0 ]; do [ "$1" = "-o" ] && out=$2; shift; done
sh "$HERE_OPS/claim.sh" cover cover2 bot:Cover2 >/dev/null 2>&1
echo OK > "$out"
EOS
chmod +x "$T/bin/codex_claims"
printf 'active: cover\nsession: bot:Cover\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; (HERE_OPS="$HERE" CODEX="$T/bin/codex_claims" run)
check "Cover 2 claims during the Codex probe: Cover not woken" '[ -z "$(sends)" ] && grep -qx "active: cover2" "$T/repo/.coordinator"'

# Delayed Cover 2 claim after Codex recovery: the epoch has moved on, so it is refused.
printf 'active: cover\nsession: bot:Cover\nepoch: 3\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; run
check "Cover 2 wake names the current epoch" 'grep -q "claim.sh cover@3 cover2" "$T/bodies"'
touch "$T/codex_up"; run
check "Codex back: Cover woken, epoch moved on" 'grep -q bot:Cover "$T/sends" && grep -qx "epoch: 4" "$T/repo/.coordinator"'
REPO="$T/repo" sh "$HERE/claim.sh" cover@3 cover2 bot:Cover2 2>/dev/null; rc=$?
check "delayed Cover 2 claim refused" '[ "$rc" = 1 ] && grep -qx "active: cover" "$T/repo/.coordinator"'

# Transient Codex recovery whose Cover wake fails, then both out again: a fresh Cover 2 wake at the new epoch.
printf 'active: cover\nsession: bot:Cover\nepoch: 3\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; run
touch "$T/codex_up" "$T/fail_bot_Cover"; run
rm -f "$T/codex_up" "$T/fail_bot_Cover"; run
check "Cover 2 re-woken at the new epoch after a failed Cover wake" '[ "$(sends)" = "bot:Cover2 bot:Ref bot:Cover2 " ] && grep -q "claim.sh cover@4 cover2" "$T/bodies"'
REPO="$T/repo" sh "$HERE/claim.sh" cover@4 cover2 bot:Cover2 >/dev/null 2>&1; rc=$?
check "the new Cover 2 wake can claim" '[ "$rc" = 0 ] && grep -qx "active: cover2" "$T/repo/.coordinator"'

# A watcher that died holding the lock doesn't block recovery.
sh -c 'exit 0' & dead=$!; wait "$dead"
printf 'active: cover\nsession: bot:Cover\nepoch: 9\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; mkdir "$T/repo/.coordinator.lock"; echo "$dead" > "$T/repo/.coordinator.lock/pid"
touch "$T/codex_up"; run
check "stale lock from a dead watcher: Cover and Ref still woken" '[ "$(sends)" = "bot:Cover bot:Ref " ] && [ ! -d "$T/repo/.coordinator.lock" ]'

[ "$fails" -eq 0 ] && echo "all resume-watch tests passed" || { echo "$fails failed"; exit 1; }
