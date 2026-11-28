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
if [ "$1" = terminal ] && [ "$2" = create ]; then
  echo create >> "$FAKE/lifecycle"
  printf '{"result":{"terminal":{"handle":"watcher-term"}}}\n'
  exit 0
fi
if [ "$1" = terminal ] && [ "$2" = close ]; then
  echo "close $4" >> "$FAKE/lifecycle"
  exit 0
fi
args=$*
target=""
while [ $# -gt 0 ]; do [ "$1" = --to ] && target=$2; shift; done
[ -f "$FAKE/fail_$(echo "$target" | tr ':' '_')" ] && exit 1
echo "$target" >> "$FAKE/sends"
echo "$args" >> "$FAKE/bodies"
EOF
chmod +x "$T/bin/"*

export FAKE="$T" REPO="$T/repo" CLAUDE="$T/bin/claude" CODEX="$T/bin/codex" ORCA="$T/bin/orca"
fails=0
run() { sh "$HERE/resume-watch.sh"; }
reset() { rm -f "$T/repo/.both-out" "$T/repo/.resume-watch.sent" "$T/sends" "$T/bodies" "$T/lifecycle" "$T"/claude_up "$T"/codex_up "$T"/fail_*; }
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; fails=$((fails + 1)); fi; }
sends() { cat "$T/sends" 2>/dev/null | tr '\n' ' '; }

printf 'active: coach\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; run
check "coach active: nothing happens" '[ ! -f "$T/repo/.both-out" ] && [ -z "$(sends)" ] && [ ! -f "$T/lifecycle" ]'

printf 'active: cover\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; run
check "codex out twice: both-out flag set" '[ -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; touch "$T/codex_up"; run
check "codex back: wakes Cover and Ref, clears flag" '[ "$(sends)" = "bot:Cover bot:Ref " ] && [ ! -f "$T/repo/.both-out" ] && [ "$(cat "$T/lifecycle" | tr "\\n" " ")" = "create close watcher-term " ] && grep -q -- "--from watcher-term --chat new --to bot:Cover" "$T/bodies" && grep -q -- "--from watcher-term --chat new --to bot:Ref" "$T/bodies"'

reset; date > "$T/repo/.both-out"; touch "$T/codex_up" "$T/fail_bot_Ref"; run
check "Ref send fails: flag kept, Cover marked sent" '[ -f "$T/repo/.both-out" ] && grep -q "^bot:Cover@" "$T/repo/.resume-watch.sent" && [ "$(sends)" = "bot:Cover " ]'
rm -f "$T/fail_bot_Ref" "$T/sends"; run
check "retry: only Ref is sent, then flag cleared" '[ "$(sends)" = "bot:Ref " ] && [ ! -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; touch "$T/claude_up" "$T/fail_orca_session_id_lead"; run
check "Claude back, lead send fails: flag kept" '[ -f "$T/repo/.both-out" ] && [ -z "$(sends)" ] && { [ ! -f "$T/repo/.resume-watch.sent" ] || ! grep -q "^orca_session_id:lead@" "$T/repo/.resume-watch.sent"; } && grep -qx create "$T/lifecycle" && grep -qx "close watcher-term" "$T/lifecycle"'
rm -f "$T/fail_orca_session_id_lead"; run
check "retry: lead woken, flag kept until it claims" '[ "$(sends)" = "orca_session_id:lead " ] && [ -f "$T/repo/.both-out" ] && grep -q -- "--from watcher-term --to orca_session_id:lead" "$T/bodies" && ! grep -q -- "--chat new" "$T/bodies"'
run
check "lead not woken twice while its claim is pending" '[ "$(sends)" = "orca_session_id:lead " ]'
REPO="$T/repo" sh "$HERE/claim.sh" cover coach orca_session_id:lead >/dev/null 2>&1; run
check "lead claimed: recovery state cleared" '[ ! -f "$T/repo/.both-out" ] && [ ! -f "$T/repo/.resume-watch.sent" ]'
printf 'active: cover\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"

reset; date > "$T/repo/.both-out"; run
check "both still out: nothing sent, flag kept" '[ -z "$(sends)" ] && [ -f "$T/repo/.both-out" ]'

reset; date > "$T/repo/.both-out"; touch "$T/claude_up" "$T/codex_up"; run
check "both back: Cover keeps control, lead not woken" '[ "$(sends)" = "bot:Cover bot:Ref " ]'

reset; date > "$T/repo/.both-out"; touch "$T/codex_up" "$T/fail_bot_Ref"; run
printf 'active: coach\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"; rm -f "$T/fail_bot_Ref" "$T/sends"; run
check "pending Ref retried after Coach takes over" '[ "$(sends)" = "bot:Ref " ] && [ ! -f "$T/repo/.both-out" ]'

printf 'active: cover\nsession: bot:Cover\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"

# In-flight handoff: the lead claims control while the Codex probe runs.
cat > "$T/bin/codex_claims" <<'EOS'
#!/bin/sh
out=""
while [ $# -gt 0 ]; do [ "$1" = "-o" ] && out=$2; shift; done
sh "$HERE_OPS/claim.sh" cover coach orca_session_id:lead >/dev/null 2>&1
echo OK > "$out"
EOS
chmod +x "$T/bin/codex_claims"
reset; date > "$T/repo/.both-out"; (HERE_OPS="$HERE" CODEX="$T/bin/codex_claims" run)
check "lead claims during the Codex probe: Cover not woken" '[ -z "$(sends)" ] && grep -qx "active: coach" "$T/repo/.coordinator"'

# The lead's wake names the epoch it was sent at.
printf 'active: cover\nsession: bot:Cover\nepoch: 3\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; touch "$T/claude_up"; run
check "lead wake names the current epoch" 'grep -q "claim.sh cover@3 coach" "$T/bodies"'

# Codex recovery bumps the epoch, so a lead wake from before it is stale.
printf 'active: cover\nsession: bot:Cover\nepoch: 3\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; touch "$T/codex_up"; run
check "Codex back: Cover woken, epoch moved on" 'grep -q bot:Cover "$T/sends" && grep -qx "epoch: 4" "$T/repo/.coordinator"'
REPO="$T/repo" sh "$HERE/claim.sh" cover@3 coach orca_session_id:lead 2>/dev/null; rc=$?
check "lead claim from the older epoch refused" '[ "$rc" = 1 ] && grep -qx "active: cover" "$T/repo/.coordinator"'

# Transient Codex recovery whose Cover wake fails, then Claude back: the lead's wake uses the new epoch.
printf 'active: cover\nsession: bot:Cover\nepoch: 3\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; run
touch "$T/codex_up" "$T/fail_bot_Cover"; run
rm -f "$T/codex_up" "$T/fail_bot_Cover"; touch "$T/claude_up"; run
check "after a failed Cover wake, lead woken at the new epoch" '[ "$(sends)" = "bot:Ref orca_session_id:lead " ] && grep -q "claim.sh cover@4 coach" "$T/bodies"'
REPO="$T/repo" sh "$HERE/claim.sh" cover@4 coach orca_session_id:lead >/dev/null 2>&1; rc=$?
check "the new lead wake can claim" '[ "$rc" = 0 ] && grep -qx "active: coach" "$T/repo/.coordinator"'

# Ref's sequence: the lead's wake is accepted but it hasn't claimed when Codex recovers.
printf 'active: cover\nsession: bot:Cover\nepoch: 5\nlead: orca_session_id:lead\n' > "$T/repo/.coordinator"
reset; date > "$T/repo/.both-out"; touch "$T/claude_up"; run
rm -f "$T/claude_up"; touch "$T/codex_up"; run
check "Codex recovers before the lead claims: Cover and Ref woken, epoch bumped" '[ "$(sends)" = "orca_session_id:lead bot:Cover bot:Ref " ] && grep -qx "epoch: 6" "$T/repo/.coordinator"'
REPO="$T/repo" sh "$HERE/claim.sh" cover@5 coach orca_session_id:lead >/dev/null 2>&1; rc=$?
check "the lead's delayed claim is refused" '[ "$rc" = 1 ] && grep -qx "active: cover" "$T/repo/.coordinator"'

[ "$fails" -eq 0 ] && echo "all resume-watch tests passed" || { echo "$fails failed"; exit 1; }
