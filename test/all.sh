#!/bin/sh
# Runs every test that needs only Node.js, as many at once as the computer has cores, and says which ones failed.
cd "$(dirname "$0")/.." || exit 1

# These two also measure speed, so nothing else runs meanwhile.
timed="town market"
tests="imports inside lights road-markings drive recorded-drives crash damage stats jolt traffic more-cars people:1 people:2 bests horn making-room hanging-on disbelief signals toasts rally
  recording motor station commuters town-rounds tram tram-loop tram-link town-tram bells gesture ticket officer-bonus elbow steering-grip pulled-cloth seat-look scooter signs deliveries mail-vans road-sides way-back gas-station cables lift-truck street-services trees training-ground cargo doors shop-workers night props alleys comings comings-by-car curbs sills window-women shutters voices ambience rival:calm rival:wild rival:crash rival:nonsense"
results=$(mktemp -d)
export results

# Runs one test. "people:2" is test/people.js with the argument 2.
run_test='
  name=${1%%:*}
  part=${1#"$name"}
  node "test/$name.js" ${part#:} > "$results/$1" 2>&1
  echo $? > "$results/$1.code"
'
for test in $timed; do sh -c "$run_test" test "$test"; done
printf '%s\n' $tests | xargs -P "$(getconf _NPROCESSORS_ONLN)" -I '{}' sh -c "$run_test" test '{}'

failed=0
for test in $timed $tests; do
  if [ "$(cat "$results/$test.code")" = 0 ]; then
    echo "ok      $test"
  else
    failed=1
    echo "FAILED  $test"
    grep FAIL "$results/$test"
    tail -5 "$results/$test"
  fi
done

rm -r "$results"
exit $failed
