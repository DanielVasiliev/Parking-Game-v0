// Sheets of newspaper that people left lying in the street. A car that goes past fast drags the air
// along: they lift, tumble after it and settle again. A slow car only makes a corner tremble. There
// are no graphics here, so this also runs in Node for tests.

import { dice } from '../numbers.js';
import { lengthOf } from '../town/curves.js';

const COUNT = 16;
const CALM = 3.8; // the speed in m/s below which nothing flies
const REACH = 2.6; // how far beside a car the air still moves, in metres
const FAR = 9;
const AROUND = [
  [0, 0],
  [0.5, 0],
  [-0.5, 0],
  [0, 0.5],
  [0, -0.5],
];

/** The place a distance along a way, and a little beside it. */
function placeAlong(way, distance, beside) {
  let left = distance;
  let next = 1;
  const stretch = (i) => Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
  while (next < way.length - 1 && left > stretch(next)) {
    left -= stretch(next);
    next++;
  }

  const [x1, z1] = way[next - 1];
  const [x2, z2] = way[next];
  const length = Math.hypot(x2 - x1, z2 - z1) || 1;
  return {
    x: x1 + ((x2 - x1) * left) / length - ((z2 - z1) / length) * beside,
    z: z1 + ((z2 - z1) * left) / length + ((x2 - x1) / length) * beside,
  };
}

class Sheets {
  /** "main" is the way to be driven, "others" are the driving lines, all as lists of [x, z]. */
  constructor(city, main, others, weather) {
    this.city = city;
    this.time = 0;
    this.isWet = weather === 'rain';
    this.list = [];
    if (weather !== 'snow') {
      this.scatter(main, others); // nobody sees them under the snow
    }
  }

  /** Every other one along the way to be driven, the rest anywhere in town. */
  scatter(main, others) {
    const random = dice(this.city.def.seed + 211);
    for (let i = 0, tries = 0; i < COUNT && tries < 900; tries++) {
      const pair = i >> 1;
      const isElsewhere = i % 2 === 1;
      const way = isElsewhere ? others[pair % others.length] : main;
      const part = isElsewhere ? random() : (pair + 0.35 + random() * 0.5) / (COUNT / 2);
      const side = random() < 0.5 ? -1 : 1;
      const beside = side * (0.3 + random() * 1.6);
      const { x, z } = placeAlong(way, lengthOf(way) * part, beside);
      if (!this.isFree(x, z)) {
        continue;
      }

      this.list.push({
        x,
        z,
        y: this.city.ground(x, z),
        vx: 0,
        vy: 0,
        vz: 0,
        turn: random() * 6.28,
        spin: 0,
        air: 0, // 0 lies on the ground, 1 flies
        stir: 0, // how much it trembles
        beat: random() * 9, // its own rhythm
        page: i % 3 === 2 ? 1 : 0,
        fold: 0.35 + random() * 0.65,
        hasMoved: true,
      });
      i++;
    }
  }

  isFree(x, z) {
    const { def, inside, obstacles } = this.city;
    const isOnThing = (o) =>
      o.kind !== 'wall' && Math.hypot(o.x - x, o.z - z) < Math.hypot(o.hx, o.hz) + 0.5;
    return (
      !AROUND.some(([right, back]) => inside(x + right, z + back)) &&
      !obstacles.some(isOnThing) &&
      !(def.bay && Math.hypot(def.bay.x - x, def.bay.z - z) < 5) &&
      this.list.every((other) => Math.hypot(other.x - x, other.z - z) > 5)
    );
  }

  /** Each car is { x, z, vx, vz, hx, hz }: where it is, how fast, and half its size. */
  step(dt, cars) {
    this.time += dt;
    for (const sheet of this.list) {
      const wind = this.windOn(sheet, cars, dt);
      sheet.stir += (wind.stir - sheet.stir) * Math.min(1, dt * 6);
      const height = sheet.y - this.city.ground(sheet.x, sheet.z);
      if (height > 0.02 || wind.up > 0.9) {
        this.fly(sheet, wind, height, dt);
      } else {
        this.settle(sheet, dt);
      }
    }
  }

  /** The air that all cars together move at a sheet. */
  windOn(sheet, cars, dt) {
    const wind = { x: 0, z: 0, up: 0, stir: 0 };
    for (const car of cars) {
      const x = sheet.x - car.x;
      const z = sheet.z - car.z;
      if (Math.abs(x) <= FAR && Math.abs(z) <= FAR) {
        this.addWindOf(car, sheet, x, z, wind, dt);
      }
    }

    if (this.isWet) {
      return { x: 0, z: 0, up: 0, stir: wind.stir * 0.15 }; // soaked, it sticks to the stones
    }

    return wind;
  }

  addWindOf(car, sheet, x, z, wind, dt) {
    const speed = Math.hypot(car.vx, car.vz);
    if (speed < 0.5) {
      return;
    }

    const aheadX = car.vx / speed;
    const aheadZ = car.vz / speed;
    const along = x * aheadX + z * aheadZ;
    const beside = x * -aheadZ + z * aheadX;
    const behind = Math.max(0, -along - car.hz);
    const inFront = Math.max(0, along - car.hz);
    const out = Math.max(0, Math.abs(beside) - car.hx);
    const felt =
      Math.exp((-out / REACH) * 2.4) * Math.exp(-inFront / 0.5) * Math.exp(-behind / 3.2);
    if (felt < 0.02) {
      return;
    }

    const side = Math.sign(beside || 1);
    const gust = Math.max(0, speed - CALM) * felt * 1.25;
    const aside = behind > 0.3 ? -0.22 : 0.3; // pushed aside by the nose, drawn in behind
    wind.stir = Math.max(wind.stir, felt * Math.min(1, speed / 6));
    wind.x += aheadX * gust * 0.85 - aheadZ * side * gust * aside;
    wind.z += aheadZ * gust * 0.85 + aheadX * side * gust * aside;
    wind.up += gust * (0.5 + 0.25 * Math.sin(this.time * 9 + sheet.beat));
    const height = sheet.y - this.city.smooth(sheet.x, sheet.z);
    if (height > 0.3 && height < 1.2 && Math.abs(along) < car.hz && out === 0) {
      // not through the car: up and over, or off to the side
      sheet.x -= aheadZ * side * dt * 4;
      sheet.z += aheadX * side * dt * 4;
      sheet.vy += dt * 12;
    }
  }

  /** On the ground it slides on for a moment. */
  settle(sheet, dt) {
    if (sheet.air > 0 || sheet.vx || sheet.vz) {
      const kept = Math.exp(-dt * 7);
      sheet.hasMoved = true;
      sheet.air = Math.max(0, sheet.air - dt * 4);
      sheet.vx = Math.hypot(sheet.vx, sheet.vz) < 0.05 ? 0 : sheet.vx * kept;
      sheet.vz = sheet.vx ? sheet.vz * kept : 0;
      sheet.x += sheet.vx * dt;
      sheet.z += sheet.vz * dt;
    }

    sheet.y = this.city.ground(sheet.x, sheet.z);
    sheet.vy = 0;
    if (sheet.stir > 0.02) {
      sheet.hasMoved = true;
    }
  }

  fly(sheet, wind, height, dt) {
    const { city, time } = this;
    sheet.hasMoved = true;
    sheet.air = Math.min(1, sheet.air + dt * 5);
    const sway = Math.sin(time * 3.1 + sheet.beat) * sheet.air;
    const pull = Math.min(1, dt * 3.2);
    const lift = height < 1.8 ? wind.up * 1.05 : 0;
    const flutter = 0.25 * Math.cos(time * 6.2 + sheet.beat * 2);
    const twist = Math.hypot(wind.x, wind.z) * Math.sin(sheet.beat * 5) * 0.8;
    sheet.vx += (wind.x + Math.cos(sheet.turn) * sway * 0.7 - sheet.vx) * pull;
    sheet.vz += (wind.z + Math.sin(sheet.turn) * sway * 0.7 - sheet.vz) * pull;
    sheet.vy += (lift - 0.85 - flutter - sheet.vy) * Math.min(1, dt * 5);
    sheet.spin += (twist - sheet.spin) * Math.min(1, dt * 2);
    sheet.turn += sheet.spin * dt;
    const x = sheet.x + sheet.vx * dt;
    const z = sheet.z + sheet.vz * dt;
    if (city.inside(x + Math.sign(sheet.vx) * 0.25, sheet.z)) {
      sheet.vx *= -0.3; // off a wall
    } else {
      sheet.x = x;
    }

    if (city.inside(sheet.x, z + Math.sign(sheet.vz) * 0.25)) {
      sheet.vz *= -0.3;
    } else {
      sheet.z = z;
    }

    sheet.y = Math.max(city.ground(sheet.x, sheet.z), sheet.y + sheet.vy * dt);
  }
}

export { Sheets };
