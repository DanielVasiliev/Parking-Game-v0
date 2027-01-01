// Horns and shouts: when drivers lose their patience, and what happens when the player sounds the
// horn. Sounds go on traffic.events; the game plays them.

import { hearHorn } from '../people/making-room.js';

const BELLS = { tap: 1, double: 2, long: 4 }; // what the tram does instead of each kind of horn

/** Everything said a little later: "traffic.later" holds { time, ... }, this sends what is due. */
function sendWhatIsDue(traffic) {
  traffic.later = traffic.later.filter((entry) => {
    if (entry.time > traffic.time) {
      return true;
    }

    if (entry.rider) {
      if (!entry.rider.gone) {
        soundHorn(traffic, entry.rider, entry.style);
      }

      return false;
    }

    const isPerson = traffic.people.includes(entry.at);
    traffic.events.push({
      type: 'yell',
      soft: entry.soft || 1,
      on: entry.voices || (isPerson ? 'people' : 'drivers'),
      x: entry.at.x,
      z: entry.at.z,
      look: entry.look,
      mood: entry.mood,
    });
    return false;
  });
}

function soundHorn(traffic, rider, style) {
  const { x, z } = rider.obstacle;
  if (rider.onRails) {
    traffic.events.push({ type: 'trambell', x, z, times: BELLS[style] });
    return;
  }

  traffic.events.push({ type: 'horn', x, z, kind: rider.type, style });
}

/**
 * A driver who can't go on, or is cut off by the player. "blocker" is what stands in the way, "gap"
 * how far off it is. "annoyed" fills up while they wait.
 */
function loseTemper(traffic, rider, dt, { player, run, blocker, gap }) {
  const { obstacle } = rider;
  const chance = traffic.diceFor(rider);
  rider.quietFor = Math.max(0, (rider.quietFor || 0) - dt);
  const apart = Math.hypot(player.position[0] - obstacle.x, player.position[2] - obstacle.z);
  if (apart > 26 || !run.go) {
    rider.annoyed = 0;
    return;
  }

  const isCutOff = blocker === player && rider.pace > 2.2 && gap < rider.pace * 0.75;
  if (isCutOff && !rider.quietFor) {
    rider.quietFor = 4;
    soundHorn(traffic, rider, 'long');
    if (chance() < 0.35) {
      traffic.yell(obstacle, rider.driver, 'angry', 0.5);
    }

    return;
  }

  const standsStill = Math.abs(rider.pace) < 0.4;
  if (!standsStill || !blocker || (rider.held && !traffic.isGreen(rider))) {
    rider.annoyed = Math.max(0, (rider.annoyed || 0) - dt * 2);
    return;
  }

  const isPlayersFault = blocker === player && Math.abs(player.speed) < 1.2;
  rider.annoyed = (rider.annoyed || 0) + dt * (isPlayersFault ? 1 : 0.45);
  rider.hornAt ??= 2.2 + chance();
  if (rider.annoyed < 1) {
    rider.hornAt = 2.2 + chance();
  }

  if (rider.annoyed < rider.hornAt || rider.quietFor) {
    return;
  }

  const { annoyed } = rider;
  rider.hornAt = annoyed + 2 + chance() * 2.5;
  rider.quietFor = 1.5;
  soundHorn(traffic, rider, hornStyle(annoyed, chance));
  if (annoyed > 6 && chance() < 0.6) {
    traffic.yell(obstacle, rider.driver, 'angry', 0.7);
  }
}

function hornStyle(annoyed, random) {
  if (annoyed < 4.5) {
    return 'tap';
  }

  return annoyed < 9 || random() >= 0.5 ? 'double' : 'long';
}

/**
 * The player's horn, once for every second it is held. Everybody near looks up and makes
 * room, see people/making-room.js. Whoever walks in front of the car hurries, and the nearest few stop to say what they think of it. Drivers answer in
 * their own language: with the horn.
 */
function hearPlayersHorn(traffic, player) {
  const sin = Math.sin(player.heading);
  const cos = Math.cos(player.heading);
  /** Where somebody is from the car; what is behind it, or to the side, counts as farther away. */
  const from = (x, z) => {
    const apartX = x - player.position[0];
    const apartZ = z - player.position[2];
    const ahead = apartX * sin - apartZ * cos;
    const right = apartX * cos + apartZ * sin;
    const distance = Math.hypot(apartX, apartZ);
    const counts = distance * (ahead > 0 ? 1 : 1.7) + Math.abs(right) * 0.3;
    return { ahead, right, distance, counts };
  };

  const upset = peopleLookUp(traffic, player, from);
  const { rally } = traffic;
  if (rally && upset.some((person) => person.rally) && rally.time < -1.2) {
    rally.time = -1.2; // a horn only makes them louder
  }

  const [nearest] = traffic.riders
    .filter((rider) => !rider.gone && !rider.parked && !rider.wait)
    .filter((rider) => traffic.time > (rider.repliesAfter || 0))
    .map((rider) => ({ rider, at: from(rider.obstacle.x, rider.obstacle.z) }))
    .filter(({ at }) => at.counts < 19)
    .sort((a, b) => a.at.counts - b.at.counts);
  if (nearest) {
    hornBack(traffic, nearest.rider);
  }
}

/** Gives everybody who is close enough to be upset, the nearest first. */
function peopleLookUp(traffic, player, from) {
  const reach = traffic.city.weather === 'Rain' ? 18 : 24;
  const halfWidth = player.spec.width / 2;
  const close = [];
  for (const person of traffic.people) {
    const isElsewhere = person.rail || person.floor != null || person.mount > 0 || person.away;
    if (isElsewhere || person.doll) {
      continue;
    }

    const at = from(person.x, person.z);
    if (at.distance > reach) {
      continue;
    }

    person.heardFor = 1.6 + traffic.diceFor(person, traffic.chance)();
    person.notice = Math.min(1.6, (person.notice || 0) + 1.1);
    hearHorn(person, at.distance, at.ahead);
    if (at.ahead > 0 && at.ahead < 11 && Math.abs(at.right) < halfWidth + 0.8) {
      person.hurryFor = 2.4;
    }

    if (at.counts < 17) {
      close.push({ person, counts: at.counts });
    }
  }

  close.sort((a, b) => a.counts - b.counts);
  const upset = close.map(({ person }) => person);
  upset.slice(0, 3).forEach((person, i) => {
    person.timesAnnoyed = (person.timesAnnoyed || 0) + 1;
    if (person.angryFor > 0) {
      person.angryFor = Math.max(person.angryFor, 1.6);
      return;
    }

    const chance = traffic.diceFor(person, traffic.chance);
    person.angryFor = 2.1 + chance() * 1.1;
    person.angerDelay = (person.hurryFor > 0 ? 1.2 : 0.3) + i * 0.45 + chance() * 0.25;
    person.gestureKind = Math.floor(chance() * 3);
    person.keptWalking = 0;
    person.willShout = !i || chance() < 0.4;
  });
  return upset;
}

function hornBack(traffic, rider) {
  const chance = traffic.diceFor(rider, traffic.chance);
  rider.timesAnnoyed = (rider.timesAnnoyed || 0) + 1;
  rider.repliesAfter = traffic.time + 2.5 + chance() * 2;
  if (chance() < 0.75) {
    traffic.later.push({
      time: traffic.time + 0.7 + chance() * 0.6,
      rider,
      style: ['tap', 'double', 'long'][Math.min(2, rider.timesAnnoyed - 1)],
    });
  }

  if (chance() < 0.5) {
    const look = rider.spec ? rider.driver : rider.person.look;
    traffic.yell(rider.obstacle, look, 'angry', 1.1 + chance() * 0.6);
  }
}

export { sendWhatIsDue, loseTemper, hearPlayersHorn };
