// When the lights change at the crossings away from the start. They follow the clock alone, whoever
// is there, so both phones of an online match show the same.

const MAIN_GREEN = 13; // seconds
const SIDE_GREEN = 10;
const CLEARING = 3.5; // both see red, while the last ones get across
const YELLOW = 3; // beside green, before it ends
const ROUND = MAIN_GREEN + SIDE_GREEN + 2 * CLEARING;

function lightAfter(time, green) {
  if (time < 0 || time >= green) {
    return 'red';
  }

  return time < green - YELLOW ? 'green' : 'yellow';
}

/** What the side street ("own") and the main street ("cross") see: "red", "green" or "yellow". */
function lightsAt({ headStart }, seconds) {
  const time = (seconds + headStart) % ROUND;
  return {
    own: lightAfter(time - MAIN_GREEN - CLEARING, SIDE_GREEN),
    cross: lightAfter(time, MAIN_GREEN),
  };
}

export { lightsAt };
