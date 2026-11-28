#!/bin/sh
# Claude Code StopFailure hook: a turn just died on a rate limit or outage,
# so wake the Cover bot now instead of waiting for its schedule.
REPO=/Users/yaozuli/dev/basketball-counter-move-animation
BUSY="$REPO/.cover-busy"
LOG="$REPO/.cover-wake.log"

# Cover is already working or already in charge: its schedule keeps it going.
if [ -f "$BUSY" ] && [ -n "$(find "$BUSY" -mmin -120)" ]; then exit 0; fi
grep -q '^active: cover' "$REPO/.coordinator" 2>/dev/null && exit 0

ORCA=$(command -v orca || echo /Applications/Orca.app/Contents/Resources/bin/orca)
ID=$("$ORCA" automations list --json 2>/dev/null | /usr/bin/python3 -c '
import json, sys
for a in json.load(sys.stdin)["result"]["automations"]:
    if a.get("name") == "Cover watch":
        print(a["id"])
        break
')
if [ -z "$ID" ]; then
  echo "$(date '+%F %T') no 'Cover watch' automation found" >> "$LOG"
  exit 0
fi
echo "$(date '+%F %T') waking Cover ($ID)" >> "$LOG"
"$ORCA" automations run "$ID" >> "$LOG" 2>&1
