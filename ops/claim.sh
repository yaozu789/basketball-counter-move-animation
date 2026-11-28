#!/bin/sh
# Hand control to a new coordinator, only if control is still where the caller expects.
# Usage: ops/claim.sh <expected-active>[@<epoch>] <new-active> <new-session>
#   e.g. ops/claim.sh coach cover bot:Cover, or ops/claim.sh cover@7 cover2 bot:Cover2
# Every claim bumps the epoch, so a wake that names an epoch fails once control has moved on.
# Exit 0: claimed. Exit 1: control is elsewhere (a stale message: ignore it). Exit 2: lock busy. Exit 3: write failed.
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

expected=${1%@*}
want_epoch=""
case "$1" in *@*) want_epoch=${1#*@} ;; esac
current=$(sed -n 's/^active: *//p' "$LOCK" 2>/dev/null)
epoch=$(sed -n 's/^epoch: *//p' "$LOCK" 2>/dev/null)
epoch=${epoch:-0}
if [ "$current" != "$expected" ]; then
  echo "claim: control is with '${current:-nobody}', not '$expected'; not taking it" >&2
  exit 1
fi
if [ -n "$want_epoch" ] && [ "$want_epoch" != "$epoch" ]; then
  echo "claim: control changed since this wake (epoch $epoch, not $want_epoch); not taking it" >&2
  exit 1
fi
lead=$(sed -n 's/^lead: *//p' "$LOCK")
[ "$2" = coach ] && lead=$3
if ! {
  echo "active: $2"
  echo "session: $3"
  echo "epoch: $((epoch + 1))"
  if [ -n "$lead" ]; then echo "lead: $lead"; fi
} > "$LOCK.tmp" 2>/dev/null || ! mv "$LOCK.tmp" "$LOCK" 2>/dev/null; then
  echo "claim: could not write .coordinator; control unchanged" >&2
  exit 3
fi
echo "claim: $1 -> $2 ($3), epoch $((epoch + 1))"
