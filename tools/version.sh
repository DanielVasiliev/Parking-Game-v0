#!/bin/sh
# Writes js/version.js, the number on the start screen: how many commits the game has had.
#
#     sh tools/version.sh next    before a commit: counts the one you are about to make
#     sh tools/version.sh         right after: counts what is there (GitHub Pages does this by itself)
set -e
cd "$(dirname "$0")/.."
[ "$(git rev-parse --is-shallow-repository)" = false ] || { echo 'Only part of the history is here. Run: git fetch --unshallow' >&2; exit 1; }
n=$(git rev-list --count HEAD)
[ "$1" = next ] && n=$((n+1))
echo "window.VERSION = $n; // written by tools/version.sh" > js/version.js
echo "Version $n"
