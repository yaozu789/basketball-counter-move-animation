#!/bin/sh
# Run every 30 minutes by launchd (ops/com.bce.resume-watch.plist).
# If Claude and Codex have both run out, wake Cover 2 (Cursor), then whichever
# of Codex or Claude comes back first.
REPO=${REPO:-/Users/yaozuli/dev/basketball-counter-move-animation}
CLAUDE=${CLAUDE:-/Users/yaozuli/.local/bin/claude}
CODEX=${CODEX:-/Users/yaozuli/.local/bin/codex}
ORCA=${ORCA:-/Applications/Orca.app/Contents/Resources/bin/orca}
LOCK="$REPO/.coordinator"
FLAG="$REPO/.both-out"
SENT="$REPO/.resume-watch.sent"
LOG="$REPO/.resume-watch.log"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

claude_ok() {
  perl -e 'alarm shift; exec @ARGV or die' 60 "$CLAUDE" -p "Reply with exactly: OK" --model opus </dev/null 2>/dev/null | grep -qx OK
}
codex_ok() {
  rm -f "$TMP/out"
  perl -e 'alarm shift; exec @ARGV or die' 90 "$CODEX" exec -m gpt-6-sol --skip-git-repo-check -s read-only -o "$TMP/out" "Reply with exactly: OK" </dev/null >/dev/null 2>&1
  grep -qx OK "$TMP/out" 2>/dev/null
}
say() { echo "$(date '+%F %T') $*" >> "$LOG"; }
send() { "$ORCA" orchestration send --to "$1" --type handoff --subject "$2" --body "$3" >> "$LOG" 2>&1; }

# Send once per target; a target is marked only after Orca accepts it, so a failed send retries next run.
send_once() {
  grep -qx "$1" "$SENT" 2>/dev/null && return 0
  if send "$1" "$2" "$3"; then
    echo "$1" >> "$SENT"
    return 0
  fi
  say "send to $1 failed; will retry"
  return 1
}
done_waking() { rm -f "$FLAG" "$SENT"; }

# A Ref wake still pending from the last recovery is retried whoever coordinates now.
if [ -f "$FLAG" ] && grep -qx bot:Cover "$SENT" 2>/dev/null && ! grep -qx bot:Ref "$SENT"; then
  send_once bot:Ref "Codex is back: re-check open PRs" \
    "Reviews paused while Codex was out. Review any open PR waiting on you." && done_waking
  exit 0
fi

# Claude is only out while Cover coordinates. While Cover 2 coordinates, it hands back itself.
grep -qx 'active: cover' "$LOCK" 2>/dev/null || exit 0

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
  ok=0
  send_once bot:Cover "Codex is back: continue" \
    "Claude and Codex both ran out. Codex is back. Continue as Cover from HANDOFF.md and git log." || ok=1
  send_once bot:Ref "Codex is back: re-check open PRs" \
    "Reviews paused while Codex was out. Review any open PR waiting on you." || ok=1
  [ "$ok" -eq 0 ] && done_waking
  exit 0
fi

# Codex is still out, so Cover can't coordinate. Only then does Claude take over.
LEAD=$(sed -n 's/^lead: *//p' "$LOCK")
if [ -n "$LEAD" ] && claude_ok; then
  say "Claude back, Codex still out: waking the lead ($LEAD)"
  send_once "$LEAD" "Claude is back; Codex is still out: take over" \
    "Cover stopped when Codex ran out and Codex is still out. Take over: set .coordinator to active: coach with your session line, log it in HANDOFF.md, read HANDOFF.md, git log and open PRs, then continue." \
    && done_waking
  exit 0
fi

# Both still out: Cover 2 (Cursor) takes over until one of them is back.
send_once bot:Cover2 "Claude and Codex are both out: take over" \
  "Cover stopped when Codex ran out, and Claude is out too. Take over as Cover 2 by your instructions."

