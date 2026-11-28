#!/bin/sh
# Hand control to a new coordinator, only if control is still where the caller expects.
# Usage: ops/claim.sh <expected-active> <new-active> <new-session>
#   e.g. ops/claim.sh coach cover bot:Cover
# Exit 0: claimed. Exit 1: control is elsewhere (a stale message: ignore it). Exit 2: lock busy.
REPO=${REPO:-/Users/yaozuli/dev/basketball-counter-move-animation}
LOCK="$REPO/.coordinator"
GUARD="$REPO/.coordinator.lock"

# One claim at a time. A guard older than 5 minutes is left over from a killed run.
[ -d "$GUARD" ] && [ -n "$(find "$GUARD" -maxdepth 0 -mmin +5)" ] && rmdir "$GUARD"
i=0
until mkdir "$GUARD" 2>/dev/null; do
  i=$((i + 1))
  [ "$i" -ge 30 ] && { echo "claim: .coordinator is busy" >&2; exit 2; }
  sleep 1
done
trap 'rmdir "$GUARD"' EXIT

current=$(sed -n 's/^active: *//p' "$LOCK" 2>/dev/null)
if [ "$current" != "$1" ]; then
  echo "claim: control is with '${current:-nobody}', not '$1'; not taking it" >&2
  exit 1
fi
lead=$(sed -n 's/^lead: *//p' "$LOCK")
[ "$2" = coach ] && lead=$3
{
  echo "active: $2"
  echo "session: $3"
  [ -n "$lead" ] && echo "lead: $lead"
} > "$LOCK.tmp" && mv "$LOCK.tmp" "$LOCK"
echo "claim: $1 -> $2 ($3)"
