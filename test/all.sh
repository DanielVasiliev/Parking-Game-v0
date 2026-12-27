#!/bin/sh
# Runs every test side by side and says which ones failed.
cd "$(dirname "$0")/.." || exit 1
<<<<<<< HEAD
out=$(mktemp -d); list="drive crash jolt traffic people:1 people:2 town bests horn signals"; ids=""
=======
out=$(mktemp -d); list="drive crash jolt traffic people:1 people:2 town bests horn"; ids=""
>>>>>>> origin/main
for t in $list; do name=${t%%:*}; part=""; [ "$t" = "$name" ] || part=${t##*:}; (node "test/$name.js" $part > "$out/$t" 2>&1; echo $? > "$out/$t.code") & ids="$ids $!"; done
wait $ids; bad=0
for t in $list; do if [ "$(cat "$out/$t.code")" = 0 ]; then echo "ok      $t"; else bad=1; echo "FAILED  $t"; tail -5 "$out/$t"; fi; done
rm -r "$out"; exit $bad
