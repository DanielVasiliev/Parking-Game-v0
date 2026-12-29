// What the cars stir up: exhaust smoke, water from puddles, and wind that moves the newspapers.

import { exhaustPipe } from '../picture/cars/car-parts.js';
import { camera, renderer } from './graphics.js';
import * as Sound from '../sound/sound.js';
import { game } from './state.js';

const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/** Other cars, not bicycles. */
const otherCars = () => game.traffic.riders.filter((rider) => rider.spec && !rider.gone);

/** How another car moves, in metres per second. */
const velocityOf = (rider) => ({
  x: Math.sin(rider.obstacle.a) * rider.pace,
  z: -Math.cos(rider.obstacle.a) * rider.pace,
});

function updateSmoke(dt) {
  const { car, carModel, city, exhaust, traffic } = game;
  const sources = [];
  const addSource = (spec, place, heading, velocity, work, keep, loosePipe) => {
    const [pipeX, pipeY, pipeZ] = exhaustPipe(spec);
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    sources.push({
      pipe: loosePipe ?? [
        place.x + pipeX * cos - pipeZ * sin,
        city.ground(place.x, place.z) + pipeY,
        place.z + pipeX * sin + pipeZ * cos,
      ],
      direction: [-sin, cos],
      velocity: [velocity.x, velocity.z],
      work,
      keep,
    });
  };

  const [x, , z] = car.position;
  const loose = carModel.damage.exhaust;
  const work = Math.min(1, car.throttle * 0.85 + Math.max(0, car.rpm - 1200) / 9000);
  addSource(
    car.spec,
    { x, z },
    car.heading,
    { x: car.velocity[0], z: car.velocity[2] },
    work,
    exhaust,
    loose.hanging ? loose.tip.toArray() : null,
  );
  for (const rider of traffic.riders) {
    if (!rider.spec || rider.gone) {
      continue;
    }

    // Their engines work when they speed up.
    const gain = rider.pace - (rider.smokeSpeed ?? rider.pace);
    const pull = Math.min(1, Math.max(0, gain * 40));
    rider.smokeSpeed = rider.pace;
    rider.pull = (rider.pull || 0) + (pull - (rider.pull || 0)) * 0.1;
    addSource(rider.spec, rider.obstacle, rider.obstacle.a, velocityOf(rider), rider.pull, rider);
  }

  exhaust.update(dt, sources, camera.position, renderer);
}

function updateSplashes(dt) {
  const { car, clock, splashes } = game;
  for (const wheel of car.wheels) {
    if (!wheel.ground) {
      continue;
    }

    wheel.water ??= {};
    const place = { x: wheel.placeX, z: wheel.placeZ, vx: car.velocity[0], vz: car.velocity[2] };
    const splash = splashes.wheel(dt, place, wheel.water, clock);
    if (splash) {
      Sound.splash(splash);
    }
  }

  for (const rider of otherCars()) {
    if (rider.obstacle.pose || rider.pace <= 0.3) {
      continue; // knocked away, or standing
    }

    const { x, z, a: heading } = rider.obstacle;
    const { track, wheelbase } = rider.spec;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const velocity = velocityOf(rider);
    rider.water ??= CORNERS.map(() => ({}));
    CORNERS.forEach(([side, end], i) => {
      const right = (side * track) / 2;
      const back = (end * wheelbase) / 2;
      const place = {
        x: x + right * cos - back * sin,
        z: z + right * sin + back * cos,
        vx: velocity.x,
        vz: velocity.z,
      };
      splashes.wheel(dt, place, rider.water[i], clock);
    });
  }

  splashes.update(dt, renderer);
}

function updateNewspapers(dt) {
  const { car, newspapers } = game;
  const { width, length } = car.spec;
  const movers = [
    {
      x: car.position[0],
      z: car.position[2],
      vx: car.velocity[0],
      vz: car.velocity[2],
      hx: width / 2,
      hz: length / 2,
    },
  ];
  for (const rider of otherCars()) {
    if (rider.pace > 1) {
      const { x, z, hx, hz } = rider.obstacle;
      const velocity = velocityOf(rider);
      movers.push({ x, z, vx: velocity.x, vz: velocity.z, hx, hz });
    }
  }

  newspapers.update(dt, movers);
}

function updateAirAndWater(dt) {
  updateSmoke(dt);
  updateSplashes(dt);
  updateNewspapers(dt);
}

export { updateAirAndWater };
