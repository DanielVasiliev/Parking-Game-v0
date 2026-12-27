#!/bin/sh
# Makes a GitHub release for every section of CHANGELOG.md that has none yet. Runs by itself when main changes (.github/workflows/release.yml).
#
#     sh tools/release.sh next     before a commit: names the version you are about to make at the top of the README (needs its notes)
#     sh tools/release.sh          on main: makes the releases that are missing (needs gh, signed in)
set -e
cd "$(dirname "$0")/.."
notes() { awk -v n="$1" '/^## /{ on = ($2 == n); next } on' CHANGELOG.md | sed '/./,$!d'; }
title() { awk -v n="$1" '/^## / && $2 == n{ sub(/^## [0-9]+ · /, ""); print; exit }' CHANGELOG.md; }
if [ "$1" = next ]; then
  n=$(sed 's/[^0-9]*\([0-9]*\).*/\1/' js/version.js)
  [ -n "$(notes "$n")" ] || { echo "CHANGELOG.md has no notes for version $n" >&2; exit 1; }
  line="**Latest version:** [$n · $(title "$n")](https://github.com/DanielVasiliev/Parking-Game-v0/releases/tag/v$n), $(date +%F) ([all versions](CHANGELOG.md))"
  awk -v line="$line" '/^\*\*Latest version:\*\*/{ print line; next } 1' README.md > README.tmp && mv README.tmp README.md
  echo "Version $n: $(title "$n")"; exit 0
fi
count=$(git rev-list --count HEAD); made=$(gh api "repos/$GITHUB_REPOSITORY/releases?per_page=100" --jq '.[].tag_name')
for n in $(awk '/^## [0-9]/{ print $2 }' CHANGELOG.md | sort -n); do
  [ "$n" -le "$count" ] || continue; echo "$made" | grep -qx "v$n" && continue
  latest=false; [ "$n" = "$count" ] && latest=true
  notes "$n" > /tmp/notes.md; gh release create "v$n" --title "Version $n: $(title "$n")" --notes-file /tmp/notes.md --target "$(git rev-list --reverse HEAD | sed -n "${n}p")" --latest=$latest
done
