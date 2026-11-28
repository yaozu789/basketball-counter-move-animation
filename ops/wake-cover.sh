#!/bin/sh
# Claude Code StopFailure hook: a turn just died on a rate limit or outage,
# so wake the Cover bot by messaging it.
REPO=/Users/yaozuli/dev/basketball-counter-move-animation

# Cover or Cover 2 is already in charge (the prefix matches both).
grep -q '^active: cover' "$REPO/.coordinator" 2>/dev/null && exit 0

ORCA=$(command -v orca || echo /Applications/Orca.app/Contents/Resources/bin/orca)
EPOCH=$(sed -n 's/^epoch: *//p' "$REPO/.coordinator" 2>/dev/null)
echo "$(date '+%F %T') waking Cover" >> "$REPO/.cover-wake.log"
"$ORCA" orchestration send --to bot:Cover --type handoff --subject "Claude is down: take over" \
  --body "A Claude turn just failed on an API error. Take over with ops/claim.sh coach@${EPOCH:-0} cover bot:Cover; if it refuses, control moved and you ignore this." \
  >> "$REPO/.cover-wake.log" 2>&1
