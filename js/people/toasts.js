// Tables with a bottle of Prosecco: now and then somebody says the word, all glasses go up and
// touch, and everyone drinks. A party is { x, z, table, people, time }; "time" is below 0 until the
// next toast begins. sitting.js moves the arms.

const TOAST = 5.4; // seconds, from lifting the glass to putting it down

/** Finds the people who sit together: each has "toast", the spot of their table. */
function makeParties(people, city) {
  const parties = [];
  if (['Rain', 'Snow'].includes(city.weather)) {
    return parties;
  }

  for (const person of people) {
    if (!person.toast) {
      continue;
    }

    const [x, z] = person.toast;
    let party = parties.find((other) => other.x === x && other.z === z);
    if (!party) {
      const isTable = (obstacle) =>
        obstacle.kind === 'table' && obstacle.x === x && obstacle.z === z;
      party = {
        x,
        z,
        time: -4 - parties.length * 5,
        people: [],
        table: city.obstacles.find(isTable),
      };
      parties.push(party);
    }

    party.people.push(person);
    person.party = party;
  }

  return parties;
}

/** How much later than the first one somebody lifts the glass, in seconds. */
const lateFor = (party, person) => party.people.indexOf(person) * 0.13;

function stepParties(traffic, dt) {
  for (const party of traffic.parties) {
    if (isBrokenUp(party)) {
      for (const person of party.people) {
        person.party = null;
      }

      party.people = [];
      continue;
    }

    stepParty(traffic, party, dt);
  }

  traffic.parties = traffic.parties.filter((party) => party.people.length);
}

function isBrokenUp({ people, table }) {
  return (
    people.some((person) => person.doll || person.state !== 'stay') ||
    table?.gone ||
    table?.moved ||
    table?.body?.awake
  );
}

function stepParty(traffic, party, dt) {
  const { people, x, z, time: before } = party;
  const isUpset = people.some((person) => person.angryFor > 0 || person.anger);
  if (isUpset && before < 0) {
    party.time = Math.min(before, -2);
    return;
  }

  party.time += dt;
  const isNow = (time) => before < time && party.time >= time;
  if (isNow(0.25)) {
    const person = people[Math.floor(traffic.chance() * people.length)];
    const { look } = person;
    traffic.later.push({ time: traffic.time, at: person, look, mood: 'toast', soft: 1.5 });
  }

  if (isNow(1.05)) {
    traffic.events.push({ type: 'clink', x, z, many: people.length });
  }

  if (isNow(1.55)) {
    const last = people.at(-1);
    traffic.yell(last, last.look, 'merry');
  }

  if (party.time > TOAST + 0.6) {
    party.time = -9 - traffic.chance() * 12;
  }
}

export { TOAST, makeParties, lateFor, stepParties };
