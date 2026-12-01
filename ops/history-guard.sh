#!/bin/sh
# Fail if HEAD descends from a commit that carried private-eval measurements (DECISIONS V-11).
# Usage: ops/history-guard.sh [rev]. Needs full history (CI checks out with fetch-depth 0).
set -eu
REV=${1:-HEAD}
LIST="$(dirname "$0")/forbidden-history.txt"
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
  echo "history-guard: shallow clone; fetch full history first" >&2
  exit 2
fi
status=0
for sha in $(grep -v '^#' "$LIST" | awk 'NF { print $1 }'); do
  git cat-file -e "$sha^{commit}" 2>/dev/null || continue
  if git merge-base --is-ancestor "$sha" "$REV"; then
    echo "history-guard: $REV contains forbidden commit $sha" >&2
    status=1
  fi
done
exit $status
