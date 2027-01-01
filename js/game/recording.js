// A drive on record: small enough to send, and exact enough to drive it again. No graphics in
// here, so it also runs in Node for tests.
//
// It holds what the driver did with pedals and wheel, and the seed of the dice that the traffic and
// the people used. With both the same, everything in town happens exactly as it did. Because other
// browsers round a little differently, and the town may have changed since, it also holds where the
// car was fifteen times a second, and Playback brings a car that strays back to that line.

const STEPS_PER_SAMPLE = 20; // of the 300 steps in a second
const STEPS_PER_CONTROL = 5; // pedals and wheel hold still that long, a sixtieth of a second
// Raise the format when people, drivers or the grip of the roads change, so that older drives are replayed with
// the town of their time. Each number is the first format with that change.
const SHOPS_SHUT_AT_NIGHT = 2;
const PEOPLE_HANG_ON = 3; // to window bars
const PEOPLE_MIND_CRASHES = 4;
const PEOPLE_KEEP_ASIDE = 5; // people walk at the sides of the streets
const TOWN_LIGHTS = 6; // at more crossings than the one at the start
const DELIVERIES = 7; // trucks beside shops
const STREET_SERVICES = 8; // hydrants, mailboxes and phone booths
const BARBERS = 9; // in place of some windows with bars
const MAIL_VANS = 11;
const FIRMER_RAIN = 12; // tyres hold better on wet roads
// The gas station with its workers on a plot of its own. With formats 10 to 13 it stood on two squares.
const STATION_PLOT = 14;
const TRAM_LOOP = 15; // the tram between the station and the market
const NEW_SHOPS = 16; // in place of many windows with bars
const COMMUTERS = 17; // at sunrise and sunset
const TRAM_HALFWAY = 18; // the stop of that tram halfway up the street
const MORE_CARS = 19; // one in every street at the start
const ROUNDS = 20; // everybody in the streets has a day of five minutes
const COMINGS_BY_CAR = 21; // cars that park and drive off again, and more parked cars
const CLEAR_KERBS = 22; // the traffic keeps off the kerbs, round the island at the market too
const TOWN_TRAM = 23; // a tram along the whole main street, through the road works
const FORMAT = TOWN_TRAM;
const LONGEST_TEXT = 100000; // characters; the score service refuses more

// What can happen between two samples, with the numbers they are saved as.
const EVENTS = { start: 1, drive: 2, reverse: 3, horn: 4, quiet: 5, gesture: 6, hit: 7 };

// What is saved, and in how many units: metres, radians, and pedals and wheel from 0 or -1 to 1.
const PLACE = [
  ['x', 200],
  ['z', 200],
  ['heading', 2000],
];
const CONTROLS = [
  ['steer', 500],
  ['throttle', 100],
  ['brake', 100],
];

const FULL_CIRCLE = 2 * Math.PI;
const nearestTurn = (angle) => angle - FULL_CIRCLE * Math.round(angle / FULL_CIRCLE);

/** Writes a drive down while it lasts. */
class Recording {
  /** "seed" starts the dice of the traffic, "green" is when the light changes, in seconds. */
  constructor({ seed, green }) {
    Object.assign(this, { seed, green, steps: 0, events: [], samples: [], controls: [] });
    this.isStanding = true;
    this.direction = 1;
  }

  note(kind) {
    this.events.push([this.steps, EVENTS[kind]]);
  }

  /** Before each physics step, when the controls are set. Rounds them to what can be saved. */
  before(car) {
    if (!this.samples.length) {
      this.addSample(car);
    }

    if (this.steps % STEPS_PER_CONTROL === 0) {
      this.controls.push(CONTROLS.map(([name, units]) => Math.round(car[name] * units)));
    }

    setControls(car, this.controls.at(-1));

    if (this.isStanding && !car.hold) {
      this.isStanding = false;
      this.note('start');
    }

    if (car.direction !== this.direction) {
      this.direction = car.direction;
      this.note(car.direction < 0 ? 'reverse' : 'drive');
    }
  }

  /** And after it. */
  after(car) {
    this.steps++;
    if (this.steps % STEPS_PER_SAMPLE === 0) {
      this.addSample(car);
    }
  }

  addSample(car) {
    const last = this.samples.at(-1)?.heading ?? 0;
    this.samples.push({
      x: car.position[0],
      z: car.position[2],
      heading: last + nearestTurn(car.heading - last), // goes on past a full circle
    });
  }

  /** The end of the drive. The last sample is where the car came to stand. */
  finish(car) {
    this.addSample(car);
  }
}

function setControls(car, values) {
  CONTROLS.forEach(([name, units], i) => {
    car[name] = values[i] / units;
  });
}

// ---------- as text
// All numbers are whole. Of the car's place the change of the change is saved, which is nearly
// always small enough for one byte. Of the controls the change is saved, and a 0 is followed by how
// many times in a row nothing changed.
function toText(recording) {
  const { seed, green, steps, events, samples, controls } = recording;
  const bytes = [];
  const add = (number) => {
    let rest = number < 0 ? -2 * number - 1 : 2 * number;
    while (rest > 127) {
      bytes.push((rest % 128) + 128);
      rest = Math.floor(rest / 128);
    }

    bytes.push(rest);
  };

  [FORMAT, seed, Math.round(green * 1000), steps, events.length, samples.length].forEach(add);
  let lastStep = 0;
  for (const [step, kind] of events) {
    add(step - lastStep);
    add(kind);
    lastStep = step;
  }

  for (const [name, units] of PLACE) {
    let last = 0;
    let lastChange = 0;
    for (const sample of samples) {
      const value = Math.round(sample[name] * units);
      const change = value - last;
      add(change - lastChange);
      last = value;
      lastChange = change;
    }
  }

  CONTROLS.forEach((_, i) => {
    let last = 0;
    let still = 0;
    const addStill = () => {
      if (still) {
        add(0);
        add(still);
        still = 0;
      }
    };

    for (const values of controls) {
      const change = values[i] - last;
      last = values[i];
      if (change) {
        addStill();
        add(change);
      } else {
        still++;
      }
    }

    addStill();
  });

  let text = '';
  for (const byte of bytes) {
    text += String.fromCharCode(byte);
  }

  return btoa(text);
}

/** Text from the internet may hold anything, so this throws unless everything in it makes sense. */
function fromText(text) {
  const insist = (isTrue) => {
    if (!isTrue) {
      throw new Error('This is not a recorded drive');
    }
  };

  insist(typeof text === 'string' && text.length <= LONGEST_TEXT);
  const bytes = atob(text);
  let place = 0;
  const next = () => {
    let number = 0;
    let factor = 1;
    let byte;
    do {
      insist(place < bytes.length && factor < 2 ** 42);
      byte = bytes.charCodeAt(place++);
      number += (byte % 128) * factor;
      factor *= 128;
    } while (byte > 127);

    return number % 2 ? -(number + 1) / 2 : number / 2;
  };

  const format = next();
  insist(Number.isInteger(format) && format >= 1 && format <= FORMAT);
  const [seed, green, steps, eventCount, sampleCount] = [next(), next(), next(), next(), next()];
  insist(seed > 0 && green >= 0 && steps > 0 && eventCount >= 0);
  insist(sampleCount === Math.floor(steps / STEPS_PER_SAMPLE) + 2);
  insist(eventCount + sampleCount <= bytes.length);

  const events = [];
  let step = 0;
  for (let i = 0; i < eventCount; i++) {
    const wait = next();
    insist(wait >= 0);
    step += wait;
    events.push([step, next()]);
  }

  const samples = Array.from({ length: sampleCount }, () => ({}));
  for (const [name, units] of PLACE) {
    let value = 0;
    let change = 0;
    for (const sample of samples) {
      change += next();
      value += change;
      sample[name] = value / units;
    }
  }

  const controlCount = Math.ceil(steps / STEPS_PER_CONTROL);
  const controls = Array.from({ length: controlCount }, () => []);
  for (const [, units] of CONTROLS) {
    let value = 0;
    let still = 0;
    for (const values of controls) {
      if (still) {
        still--;
      } else {
        const change = next();
        value += change;
        still = change ? 0 : next() - 1;
        insist(still >= 0 && Math.abs(value) <= units);
      }

      values.push(value);
    }

    insist(!still);
  }

  insist(place === bytes.length);
  insist(samples.every(({ x, z }) => Math.abs(x) < 10000 && Math.abs(z) < 10000));
  const town = {
    shopsShutAtNight: format >= SHOPS_SHUT_AT_NIGHT,
    canHangOn: format >= PEOPLE_HANG_ON,
    areCrashesMinded: format >= PEOPLE_MIND_CRASHES,
    peopleKeepAside: format >= PEOPLE_KEEP_ASIDE,
    hasTownLights: format >= TOWN_LIGHTS,
    hasDeliveries: format >= DELIVERIES,
    hasStreetServices: format >= STREET_SERVICES,
    hasBarbers: format >= BARBERS,
    hasStationPlot: format >= STATION_PLOT,
    hasNewShops: format >= NEW_SHOPS,
    hasCommuters: format >= COMMUTERS,
    hasRounds: format >= ROUNDS,
    hasMail: format >= MAIL_VANS,
    hasTramLoop: format >= TRAM_LOOP,
    hasTramHalfway: format >= TRAM_HALFWAY,
    hasMoreCars: format >= MORE_CARS,
    hasComings: format >= COMINGS_BY_CAR,
    hasClearKerbs: format >= CLEAR_KERBS,
    hasTownTram: format >= TOWN_TRAM,
    hasFirmerRain: format >= FIRMER_RAIN,
  };
  return { seed, green: green / 1000, steps, events, samples, controls, ...town };
}

// ---------- playing it back
/** Where the car was at a time in seconds, between the samples on a smooth curve. */
function momentAt({ samples }, seconds) {
  const exact = Math.min(samples.length - 1.001, Math.max(0, (seconds * 300) / STEPS_PER_SAMPLE));
  const i = Math.floor(exact);
  const part = exact - i;
  const from = samples[i];
  const to = samples[i + 1];
  const before = samples[i - 1] ?? from;
  const after = samples[i + 2] ?? to;
  const curve = (name) => {
    const startSlope = (to[name] - before[name]) / 2;
    const endSlope = (after[name] - from[name]) / 2;
    const gap = to[name] - from[name];
    return (
      from[name] +
      part *
        (startSlope +
          part * (3 * gap - 2 * startSlope - endSlope + part * (startSlope + endSlope - 2 * gap)))
    );
  };

  return { x: curve('x'), z: curve('z'), heading: curve('heading') };
}

const STRAYED = { metres: 0.02, angle: 0.01 }; // more than comes from rounding
const PULL = 0.05; // how much of the way back to the recorded line the car goes in each step
const LOST = 1.5; // metres: this far off it is put back at once

/** Drives a car like the recording. "handlers" may have a function for each kind of event. */
class Playback {
  constructor(recording, handlers = {}) {
    Object.assign(this, { recording, handlers, step: 0, nextEvent: 0, isAstray: false });
  }

  get seconds() {
    return this.step / 300;
  }

  get isOver() {
    return this.step >= this.recording.steps;
  }

  /** Before each physics step: the controls. */
  before(car) {
    const { events } = this.recording;
    while (events[this.nextEvent]?.[0] <= this.step) {
      this.play(events[this.nextEvent++][1], car);
    }

    if (this.isOver) {
      Object.assign(car, { throttle: 0, brake: 1 });
      return;
    }

    setControls(car, this.recording.controls[Math.floor(this.step / STEPS_PER_CONTROL)]);
  }

  play(kind, car) {
    if (kind === EVENTS.start) {
      car.hold = false;
    } else if (kind === EVENTS.drive || kind === EVENTS.reverse) {
      const direction = kind === EVENTS.drive ? 1 : -1;
      if (!car.select(direction)) {
        car.direction = direction; // a little too fast here, but the recording says it went in
        car.gear = 0;
      }
    } else {
      const name = Object.keys(EVENTS).find((key) => EVENTS[key] === kind);
      this.handlers[name]?.();
    }
  }

  /** After it: looks whether the car is where it was, and pulls it there if not. */
  after(car) {
    if (this.isOver) {
      return;
    }

    this.step++;
    const { x, z, heading } = momentAt(this.recording, this.seconds);
    const offX = x - car.position[0];
    const offZ = z - car.position[2];
    const offAngle = nearestTurn(heading - car.heading);
    if (this.step % STEPS_PER_SAMPLE === 0) {
      this.isAstray = Math.hypot(offX, offZ) > STRAYED.metres || Math.abs(offAngle) > STRAYED.angle;
    }

    if (!this.isAstray) {
      return;
    }

    const isLost = Math.hypot(offX, offZ) > LOST;
    const pull = isLost ? 1 : PULL;
    if (isLost) {
      car.position[1] +=
        car.world.smooth(x, z) - car.world.smooth(car.position[0], car.position[2]);
    }

    car.position[0] += offX * pull;
    car.position[2] += offZ * pull;
    turn(car, offAngle * pull);
    const last = momentAt(this.recording, this.seconds - 1 / 300);
    const share = isLost ? 1 : 0.1;
    car.velocity[0] += ((x - last.x) * 300 - car.velocity[0]) * share;
    car.velocity[2] += ((z - last.z) * 300 - car.velocity[2]) * share;
  }
}

/** Turns the car around the vertical, clockwise seen from above. */
function turn(car, angle) {
  const s = Math.sin(-angle / 2);
  const c = Math.cos(-angle / 2);
  const [x, y, z, w] = car.rotation;
  car.rotation = [c * x + s * z, c * y + s * w, c * z - s * x, c * w - s * y];
}

export { EVENTS, LONGEST_TEXT, Playback, Recording, fromText, momentAt, toText };
