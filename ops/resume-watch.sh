#!/bin/sh
# Run every 30 minutes by launchd (ops/com.bce.resume-watch.plist).
# If Claude and Codex have both run out, wake whichever comes back first.
REPO=${REPO:-/Users/yaozuli/dev/basketball-counter-move-animation}
CLAUDE=${CLAUDE:-/Users/yaozuli/.local/bin/claude}
CODEX=${CODEX:-/Users/yaozuli/.local/bin/codex}
ORCA=${ORCA:-/Applications/Orca.app/Contents/Resources/bin/orca}
LOCK="$REPO/.coordinator"
FLAG="$REPO/.both-out"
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

# Claude is only out while Cover coordinates; otherwise there's nothing to watch.
grep -q '^active: cover' "$LOCK" 2>/dev/null || exit 0

if [ ! -f "$FLAG" ]; then
  # Cover runs on Codex: two failed probes mean both are out.
  if ! codex_ok && ! codex_ok; then
    date '+%F %T' > "$FLAG"
    say "Claude and Codex both out"
  fi
  exit 0
fi

# Codex first: Cover finishes its own step, so no mid-step handover.
# The flag goes only once the wakes are accepted; a failed send retries next run.
if codex_ok; then
  if ! grep -q '^ref-pending' "$FLAG"; then
    send bot:Cover "Codex is back: continue" \
      "Claude and Codex both ran out. Codex is back first. Continue as Cover from HANDOFF.md and git log." || { say "Cover wake failed; retrying next run"; exit 0; }
    echo ref-pending > "$FLAG"
    say "Codex back first: Cover woken"
  fi
  send bot:Ref "Codex is back: re-check open PRs" \
    "Reviews paused while Codex was out. Review any open PR waiting on you." || { say "Ref wake failed; retrying next run"; exit 0; }
  rm -f "$FLAG"
  say "Ref woken"
  exit 0
fi

# Codex is still out, so Cover can't be running: the lead takes over mid-step.
# Codex died again after Cover was woken: confirm, then treat as both out.
if grep -q '^ref-pending' "$FLAG"; then
  codex_ok && exit 0
  date '+%F %T' > "$FLAG"
fi
LEAD=$(sed -n 's/^lead: *//p' "$LOCK")
if [ -n "$LEAD" ] && claude_ok; then
  send "$LEAD" "Claude is back; Codex is still out: take over" \
    "Cover stopped mid-step when Codex ran out and Codex is still out. Take over now: set .coordinator to active: coach with your session line, read HANDOFF.md, git log and open PRs, then continue." || { say "lead wake failed; retrying next run"; exit 0; }
  rm -f "$FLAG"
  say "Claude back first: lead woken ($LEAD)"
fi
