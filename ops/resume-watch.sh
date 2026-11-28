#!/bin/sh
# Run every 30 minutes by launchd (ops/com.bce.resume-watch.plist).
# If Claude and Codex have both run out, wake whichever comes back first.
REPO=${REPO:-/Users/yaozuli/dev/basketball-counter-move-animation}
CLAUDE=${CLAUDE:-/Users/yaozuli/.local/bin/claude}
CODEX=${CODEX:-/Users/yaozuli/.local/bin/codex}
ORCA=${ORCA:-/Applications/Orca.app/Contents/Resources/bin/orca}
LOCK="$REPO/.coordinator"
FLAG="$REPO/.both-out"
SENT="$REPO/.resume-watch.sent"
LOG="$REPO/.resume-watch.log"
. "$(dirname "$0")/lock.sh"
TMP=$(mktemp -d)
SENDER=
cleanup() {
  if [ -n "$SENDER" ]; then
    "$ORCA" terminal close --terminal "$SENDER" >> "$LOG" 2>&1 || say "could not close watcher terminal $SENDER"
  fi
  rm -rf "$TMP"
}
trap cleanup EXIT

claude_ok() {
  perl -e 'alarm shift; exec @ARGV or die' 60 "$CLAUDE" -p "Reply with exactly: OK" --model opus </dev/null 2>/dev/null | grep -qx OK
}
codex_ok() {
  rm -f "$TMP/out"
  perl -e 'alarm shift; exec @ARGV or die' 90 "$CODEX" exec -m gpt-6-sol --skip-git-repo-check -s read-only -o "$TMP/out" "Reply with exactly: OK" </dev/null >/dev/null 2>&1
  grep -qx OK "$TMP/out" 2>/dev/null
}
epoch() { e=$(sed -n 's/^epoch: *//p' "$LOCK" 2>/dev/null); echo "${e:-0}"; }
say() { echo "$(date '+%F %T') $*" >> "$LOG"; }
sender() {
  [ -n "$SENDER" ] && return 0
  json=$("$ORCA" terminal create --environment local --worktree "path:$REPO" --title "Resume watcher sender" --json 2>>"$LOG") || return 1
  SENDER=$(printf '%s' "$json" | perl -MJSON::PP -0777 -ne 'eval { $j=decode_json($_); print $j->{result}{terminal}{handle} // "" }')
  [ -n "$SENDER" ] || { say "terminal create returned no verified handle"; return 1; }
}
send() {
  sender || { say "could not create watcher terminal"; return 1; }
  if [ "$1" = bot:Cover ] || [ "$1" = bot:Ref ]; then
    "$ORCA" orchestration send --from "$SENDER" --chat new --to "$1" --type handoff --subject "$2" --body "$3" >> "$LOG" 2>&1
  else
    "$ORCA" orchestration send --from "$SENDER" --to "$1" --type handoff --subject "$2" --body "$3" >> "$LOG" 2>&1
  fi
}

# Send once per target per epoch; a target is marked only after Orca accepts it, so a
# failed send retries next run, and a wake from an older epoch never blocks a new one.
send_once() {
  grep -qx "$1@$(epoch)" "$SENT" 2>/dev/null && return 0
  if send "$1" "$2" "$3"; then
    echo "$1@$(epoch)" >> "$SENT"
    return 0
  fi
  say "send to $1 failed; will retry"
  return 1
}
done_waking() { rm -f "$FLAG" "$SENT"; }

# Run "$@" only if Cover still has control, holding the same guard as ops/claim.sh,
# so a takeover during a probe can't be undone by a late wake.
if_cover_still() {
  guard="$REPO/.coordinator.guard"
  lock_run "$guard" sh "$0" --locked "$@"
  rc=$?
  [ "$rc" -eq 75 ] && { say "coordinator busy; retrying next run"; return 1; }
  return "$rc"
}
# Called under the guard: moving the epoch on makes any wake already sent to the lead stale.
bump_epoch() {
  next=$(($(epoch) + 1))
  { grep -v '^epoch:' "$LOCK"; echo "epoch: $next"; } > "$LOCK.tmp" && mv "$LOCK.tmp" "$LOCK"
}
# These run under the guard, so the epoch in each message is the one the claim will check.
wake_lead() {
  send_once "$1" "Claude is back; Codex is still out: take over" \
    "Cover stopped when Codex ran out and Codex is still out. Take over with ops/claim.sh cover@$(epoch) coach orca_session_id:\$ORCA_AGENT_SESSION_ID; if it refuses, control moved and you ignore this. Then log it in HANDOFF.md, read HANDOFF.md, git log and open PRs, and continue."
}
wake_cover_and_ref() {
  grep -q '^bot:Cover@' "$SENT" 2>/dev/null || bump_epoch || return 1
  ok=0
  send_once bot:Cover "Codex is back: continue" \
    "Claude and Codex both ran out. Codex is back. Continue as Cover from HANDOFF.md and git log, only if .coordinator still says active: cover." || ok=1
  send_once bot:Ref "Codex is back: re-check open PRs" \
    "Reviews paused while Codex was out. Review any open PR waiting on you." || ok=1
  [ "$ok" -eq 0 ] && done_waking
  return 0
}

if [ "${1:-}" = --locked ]; then
  shift
  if grep -qx 'active: cover' "$LOCK"; then "$@"; else say "control moved during the probe; not sending"; exit 1; fi
  exit $?
fi

# A Ref wake still pending from the last recovery is retried whoever coordinates now.
if [ -f "$FLAG" ] && grep -q '^bot:Cover@' "$SENT" 2>/dev/null && ! grep -q '^bot:Ref@' "$SENT"; then
  send_once bot:Ref "Codex is back: re-check open PRs" \
    "Reviews paused while Codex was out. Review any open PR waiting on you." && done_waking
  exit 0
fi

# Claude is only out while Cover coordinates. Once someone else holds control (the lead
# claimed after its wake), the recovery is over: clear its state.
if ! grep -qx 'active: cover' "$LOCK" 2>/dev/null; then
  done_waking
  exit 0
fi

if [ ! -f "$FLAG" ]; then
  # Cover runs on Codex: two failed probes mean both are out.
  if ! codex_ok && ! codex_ok; then
    date '+%F %T' > "$FLAG"
    say "Claude and Codex both out"
  fi
  exit 0
fi

# Codex first: if Cover can run again, it keeps control (hand-back stays at a gate).
if codex_ok; then
  say "Codex back: waking Cover and Ref"
  if_cover_still wake_cover_and_ref
  exit 0
fi

# Codex is still out, so Cover can't coordinate. Only then does Claude take over.
LEAD=$(sed -n 's/^lead: *//p' "$LOCK")
if [ -n "$LEAD" ] && claude_ok; then
  say "Claude back, Codex still out: waking the lead ($LEAD)"
  # Keep .both-out until the lead actually claims: if Codex recovers first, Cover is
  # woken and the epoch bump makes the lead's pending claim stale.
  if_cover_still wake_lead "$LEAD"
  exit 0
fi
