#!/bin/sh
# Writes js/version.js, the number on the start screen: how many commits the game has had. Draws the README badge, docs/version.svg, too,
# and puts the titles of the five latest versions from CHANGELOG.md in the README.
#
#     sh tools/version.sh next    before a commit: counts the one you are about to make
#     sh tools/version.sh         right after: counts what is there (GitHub Pages does this by itself)
set -e
cd "$(dirname "$0")/.."
[ "$(git rev-parse --is-shallow-repository)" = false ] || { echo 'Only part of the history is here. Run: git fetch --unshallow' >&2; exit 1; }
n=$(git rev-list --count HEAD)
[ "$1" = next ] && n=$((n+1))
cat > js/version.js <<END
window.VERSION = $n; // written by tools/version.sh
window.fresh = (url) => url; // on GitHub Pages tools/stamp.py puts another one here
END
awk 'NR == FNR { if (/^## [0-9]/ && k < 5) { sub(/^## [0-9]+ · /, ""); list[++k] = $0 } next } /^<!-- latest:/ { print; print ""; for (i = 1; i <= k; i++) print "- " list[i]; print ""; skip = 1; next } /^<!-- \/latest/ { skip = 0 } !skip' CHANGELOG.md README.md > README.new && mv README.new README.md
w=$((13+${#n}*8)); all=$((52+w)); mid=$((52+w/2))
cat > docs/version.svg <<END
<svg xmlns="http://www.w3.org/2000/svg" width="$all" height="20" role="img" aria-label="version: v$n"><title>version: v$n</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient><clipPath id="r"><rect width="$all" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="52" height="20" fill="#555"/><rect x="52" width="$w" height="20" fill="#c8923a"/><rect width="$all" height="20" fill="url(#s)"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="26" y="15" fill="#010101" fill-opacity=".3">version</text><text x="26" y="14">version</text><text x="$mid" y="15" fill="#010101" fill-opacity=".3">v$n</text><text x="$mid" y="14">v$n</text></g></svg>
END
echo "Version $n"
