#!/bin/sh
# history-guard.sh: passes a clean branch, fails one that contains a listed commit.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
cd "$T"
git init -q repo && cd repo
git -c user.name=t -c user.email=t@invalid commit -q --allow-empty -m base
bad=$(git -c user.name=t -c user.email=t@invalid commit-tree HEAD^{tree} -p HEAD -m sensitive)
mkdir ops && cp "$HERE/history-guard.sh" ops/ && echo "$bad test" > ops/forbidden-history.txt
sh ops/history-guard.sh HEAD || { echo "FAIL clean branch rejected"; exit 1; }
git -c user.name=t -c user.email=t@invalid merge -q --no-edit --allow-unrelated-histories "$bad" 2>/dev/null || git reset -q --hard "$bad"
if sh ops/history-guard.sh HEAD 2>/dev/null; then echo "FAIL forbidden ancestor accepted"; exit 1; fi
echo "all history-guard tests passed"
