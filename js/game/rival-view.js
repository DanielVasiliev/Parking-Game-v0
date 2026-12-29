// What you see of the other player's car in an online match. The two cars pass through each other,
// so where they overlap it fades: otherwise you would look at the inside of its bodywork.

import { ToldDamage } from '../driving/damage-report.js';
import { Temper } from '../people/driver-gestures.js';
import { PlayerCar } from '../picture/cars/player-car.js';
import * as Sound from '../sound/sound.js';

const PAINT = '#6f93a8'; // so that nobody mixes them up
const FAINT = 0.28;
const TOUCHING = 2.6; // metres between the middles of the cars
const CLEAR = 4.2;
const LOOK = 4; // who drives, see people/looks.js
const PLATE = 8;

class RivalView {
  /** "car" is a RivalCar. */
  constructor(car, { isDry, hasLightsOn }) {
    this.car = car;
    this.damage = new ToldDamage();
    this.gestures = new Temper(isDry);
    this.model = new PlayerCar(car.spec, { paint: PAINT, look: LOOK, plate: PLATE });
    this.model.hasLightsOn = hasLightsOn;
    if (hasLightsOn) {
      this.model.materials.head.emissiveIntensity = 2.2;
    }

    // Made ready to fade from the start: changing that later would stop the picture for a moment.
    this.bodywork = Object.values(this.model.materials).map((material) => {
      material.transparent = true;
      return { material, opacity: material.opacity };
    });
    const own = new Set(this.bodywork.map(({ material }) => material));
    // Everything else is shared with the player's car, so it can only be hidden.
    const rest = this.model.body.children.filter((part) => !own.has(part.material));
    this.others = rest.filter((part) => !part.isSprite);
    this.glows = rest.filter((part) => part.isSprite); // around the lamps
    this.strength = 1;
    this.lastHidden = null;
  }

  get root() {
    return this.model.root;
  }

  update(dt, eye) {
    const { car, model } = this;
    model.update(car, dt, car.direction < 0 ? 'R' : 'D', this.gestures);
    this.damage.step();
    const splinters = model.damage.follow(this.damage, car, dt);
    const [x, y, z] = car.position;
    if (splinters) {
      Sound.shatter({ x, z }, splinters);
    }

    const [ownX, , ownZ] = eye;
    const distance = Math.hypot(x - ownX, z - ownZ, y - eye[1]);
    const part = Math.min(1, Math.max(0, (distance - TOUCHING) / (CLEAR - TOUCHING)));
    const goal = isBeside(car, eye) ? 1 : FAINT + (1 - FAINT) * part;
    this.strength += (goal - this.strength) * Math.min(1, dt * 8);
    this.fade();
  }

  fade() {
    const { strength } = this;
    for (const { material, opacity } of this.bodywork) {
      material.opacity = opacity * strength;
    }

    const isHidden = strength < 0.75;
    for (const glow of this.glows) {
      glow.visible &&= !isHidden; // the lamps switch it on again for each picture
    }

    if (isHidden !== this.lastHidden) {
      this.lastHidden = isHidden;
      for (const part of this.others) {
        part.visible = !isHidden && part !== this.model.lining;
      }
    }
  }
}

/** Next to it and not in it: then there is nothing to fade. */
function isBeside({ heading, position, spec }, [x, , z]) {
  const right = (x - position[0]) * Math.cos(heading) + (z - position[2]) * Math.sin(heading);
  return Math.abs(right) > spec.width + 0.1;
}

export { RivalView };
