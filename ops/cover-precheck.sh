#!/bin/sh
# Orca precheck for the Cover bot's schedule. No Claude is called here:
# takeover happens through ops/wake-cover.sh, a Claude Code StopFailure hook.
# This schedule only keeps Cover going while it is in charge.
# Exit 0 wakes Cover; any other exit skips this run.
REPO=/Users/yaozuli/dev/basketball-counter-move-animation
BUSY="$REPO/.cover-busy"

# A Cover run is still working (marker younger than 2 hours): don't start a second one.
if [ -f "$BUSY" ] && [ -n "$(find "$BUSY" -mmin -120)" ]; then exit 1; fi

grep -q '^active: cover' "$REPO/.coordinator" 2>/dev/null
