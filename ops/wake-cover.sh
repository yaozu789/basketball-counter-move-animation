#!/bin/sh
# Claude Code StopFailure hook: a turn just died on a rate limit or outage,
# so wake the Cover bot by messaging it.
REPO=/Users/yaozuli/dev/basketball-counter-move-animation

# Cover or Cover 2 is already in charge (the prefix matches both).
grep -q '^active: cover' "$REPO/.coordinator" 2>/dev/null && exit 0

ORCA=$(command -v orca || echo /Applications/Orca.app/Contents/Resources/bin/orca)
echo "$(date '+%F %T') waking Cover" >> "$REPO/.cover-wake.log"
"$ORCA" orchestration send --to bot:Cover --type handoff --subject "Claude is down: take over" \
  --body "A Claude turn just failed on an API error. Follow your Cover instructions." \
  >> "$REPO/.cover-wake.log" 2>&1
