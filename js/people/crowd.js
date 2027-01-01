// Draws everybody in the streets with what they carry, and the bicycles, scooters and cars they
// ride. figure.js draws one person; standing.js, in-vehicles.js and falling.js say how they stand,
// sit and fall.

import { MailVan } from '../picture/cars/mail-van.js';
import { TrafficCar } from '../picture/cars/traffic-car.js';
import { VisitorCar } from '../picture/cars/visitor-car.js';
import { Shapes } from '../picture/shapes.js';
import { contactShadows } from '../picture/contact-shadows.js';
import { gloss } from '../picture/gloss.js';
import { skipHidden } from '../picture/skip-hidden.js';
import { withSurface } from '../picture/surfaces.js';
import { scooter } from '../scenery/street-furniture.js';
import { signalAtStop } from '../traffic/mail-van.js';
import { signalAt } from '../traffic/turn-signals.js';
import { BROOM, belongingsOf, makeBroom, makeGlass, makeShovel, thing } from './belongings.js';
import { bicycleShape } from './bicycle.js';
import { Figure, HAND } from './figure.js';
import { riding } from './in-vehicles.js';
import { HandsOnDoors } from './hands-on-doors.js';
import { areLoaded } from './looks.js';
import { RallyThings } from './rally-things.js';
import { LIMB } from './skeleton.js';
import { standing } from './standing.js';
import { TICKET_HANDS } from './ticket-hands.js';
import { writeOnPad } from './ticket-writing.js';

const T = THREE;

// How far off things are still drawn, in metres.
const FARTHEST = 75;
const OUT_OF_REACH = 80; // whoever is farther off needs no pose
const CLOSE_UP = 13; // the detailed figures
const SMALL_THINGS = 32;
const GLASSES = 40;
const HANDS = 45; // on door handles
const MOVING_PARTS = 34; // drivers, wipers and wheels of cars

const SHOVEL_LENGTH = 1.36; // metres, from the hands to the ground when it stands on its blade
const WHEEL_SHADOWS = [
  [0, 0.015, -0.55, 0.17, 0.5],
  [0, 0.015, 0.55, 0.17, 0.5],
  [0, 0.012, 0, 0.6, 1.9],
];

class Crowd {
  /** "doors" are the MovingDoors of the town. */
  constructor(traffic, city, isDark, doors) {
    this.traffic = traffic;
    this.city = city;
    this.root = skipHidden(new T.Group());
    this.ground = (x, z) => city.ground(x, z);
    this.material = withSurface(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      'plain',
    );
    this.enamel = makeEnamel();
    this.vehicles = traffic.riders
      .filter(({ onRails }) => !onRails) // see scenery/tram/tram-car.js
      .map((rider) => (rider.spec ? this.addCar(rider, isDark) : this.addTwoWheels(rider)));
    this.travellers = traffic.riders.flatMap(({ travellers = [] }) => travellers);
    this.figures = new Map(); // these four by person
    this.shovels = new Map();
    this.brooms = new Map();
    this.glasses = new Map();
    this.doors = doors;
    this.handsOnDoors = new HandsOnDoors(doors);
    this.prepareShaders();
    this.rallyThings = new RallyThings(this.root, this.ground, this.material);
  }

  /** Somebody never seen, so that the shaders are ready before the first person is in a doorway. */
  prepareShaders() {
    const view = this.doors.sampleView;
    if (view && areLoaded()) {
      const figure = new Figure(this.root, 0);
      figure.carry([thing('bag', this.material)]);
      figure.seeThrough(view);
      figure.hide();
    }
  }

  addCar(rider, isDark) {
    const car = makeCar(rider, isDark);
    this.root.add(car.group);
    return { rider, car };
  }

  addTwoWheels(rider) {
    const isScooter = rider.type === 'scooter';
    const mesh = isScooter
      ? new T.Mesh(scooterShape(rider), this.enamel)
      : new T.Mesh(bicycleShape(rider.paint), this.material);
    const group = new T.Group();
    mesh.castShadow = true;
    group.add(mesh, contactShadows(WHEEL_SHADOWS, 0.6));
    this.root.add(group);
    return { rider, group };
  }

  /** "sees(x, z)" tells whether a place is in view, see picture/visibility.js. */
  update(dt, eye, sees = () => true) {
    const { city, rallyThings, traffic } = this;
    this.eye = eye;
    this.sees = sees;
    rallyThings.time += dt;
    const passengers = traffic.tram?.passengers || [];
    for (const person of [...traffic.people, ...passengers]) {
      if (this.isOutOfReach(person)) {
        this.figures.get(person)?.hide();
        continue;
      }

      const pose = person.doll ? person.doll.pose : standing(person, city);
      if (person.plan && !person.away && this.distanceTo(person.x, person.z) < HANDS) {
        this.handsOnDoors.update(person, pose, dt);
      }

      this.drawPerson(person, pose, isOffTheirFeet(person));
      const figure = this.figures.get(person);
      if (person.holds && figure) {
        const isSeen = !this.isHidden(person.x, person.z);
        rallyThings.update(person, pose, figure.lift, dt, isSeen);
      }
    }

    for (const person of this.travellers) {
      if (person.state === 'ride') {
        this.figures.get(person)?.hide(); // in the tram
      }
    }

    if (traffic.rally) {
      rallyThings.stretchBanner(traffic.rally.people);
    }

    for (const vehicle of this.vehicles) {
      if (vehicle.car) {
        this.drawCar(vehicle, dt);
      } else {
        this.drawTwoWheels(vehicle);
      }
    }
  }

  distanceTo(x, z) {
    return Math.hypot(x - this.eye.x, z - this.eye.z);
  }

  /** Nobody can see them, and nothing they hold or lost hangs on how they stand. */
  isOutOfReach({ doll, holds, x, z }) {
    return !doll && !holds && this.distanceTo(x, z) > OUT_OF_REACH;
  }

  isHidden(x, z) {
    return this.distanceTo(x, z) > FARTHEST || !this.sees(x, z);
  }

  // ---------- people

  figureOf(person) {
    if (!this.figures.has(person)) {
      this.figures.set(person, new Figure(this.root, person.look));
    }

    return this.figures.get(person);
  }

  drawPerson(person, pose, isSeated) {
    if (!areLoaded()) {
      return;
    }

    const figure = this.figureOf(person);
    const [x, , z] = pose.root;
    if (person.away || this.isHidden(x, z)) {
      figure.hide();
      return;
    }

    const { floor } = person;
    const ground = floor != null ? () => floor : this.ground;
    const isOnFeet = !isSeated && !person.doll;
    const distance = this.distanceTo(x, z);
    if (person.officer && person.act === 'write' && isOnFeet && distance < SMALL_THINGS) {
      writeOnPad(person, pose, figure.joints);
    }

    if (person.officer) {
      figure.shapeHands(isOnFeet && distance < SMALL_THINGS ? TICKET_HANDS[person.act] : null);
    }

    figure.show(pose, distance > CLOSE_UP ? 1 : 0, isOnFeet ? ground : null);
    const names = belongingsOf(person, distance < SMALL_THINGS);
    figure.carry(names.map((name) => thing(name, this.material)));
    figure.seeThrough(this.viewOf(person));
    if (person.act === 'dig' || person.act === 'lean') {
      this.drawShovel(person, figure);
    }

    if (person.tool === 'broom') {
      this.drawBroom(person, figure);
    }

    if (person.toast) {
      this.drawGlass(person, figure, distance < GLASSES);
    }

    figure.castOnGround(person.face || 0, ground, isSeated);
  }

  /** How to show somebody who is behind a house door, or null. */
  viewOf({ floor, plan }) {
    const isIndoors = floor != null && plan?.place?.type === 'home';
    return isIndoors ? this.doors.viewThrough(plan.place) : null;
  }

  drawShovel(person, figure) {
    if (!this.shovels.has(person)) {
      const shovel = makeShovel(this.material);
      this.root.add(shovel);
      this.shovels.set(person, shovel);
    }

    if (person.doll) {
      return; // it stays where it was
    }

    const shovel = this.shovels.get(person);
    const right = new T.Vector3(...figure.handPlace(LIMB.rightForearm));
    const left = new T.Vector3(...figure.handPlace(LIMB.leftForearm));
    if (person.act === 'dig') {
      // the shaft runs through both hands
      const shaft = right.clone().sub(left).normalize();
      shovel.position.copy(right);
      shovel.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), shaft);
      shovel.rotateY(-person.face);
    } else {
      // it stands on its blade and they rest on it
      const x = (right.x + left.x) / 2;
      const z = (right.z + left.z) / 2;
      shovel.position.set(x, this.ground(x, z) + SHOVEL_LENGTH, z);
      shovel.rotation.set(0, -person.face + 2.8, 0);
    }
  }

  /** In both hands at work, in one on the way, and on the ground when they have other worries. */
  drawBroom(person, figure) {
    if (!this.brooms.has(person)) {
      const mesh = makeBroom(this.material);
      this.root.add(mesh);
      this.brooms.set(person, { mesh, isDropped: false });
    }

    const broom = this.brooms.get(person);
    const { mesh } = broom;
    const { act, anger, dismay, doll, face, wary } = person;
    if (doll || wary || anger || dismay) {
      if (!broom.isDropped) {
        broom.isDropped = true;
        const { x, z } = mesh.position;
        mesh.position.set(x, this.ground(x, z) + 0.05, z);
        mesh.rotation.set(Math.PI / 2, 0, face, 'XYZ');
      }

      return;
    }

    broom.isDropped = false;
    const right = new T.Vector3(...figure.handPlace(LIMB.rightForearm));
    const left = new T.Vector3(...figure.handPlace(LIMB.leftForearm));
    const up = new T.Vector3(0, 1, 0);
    if (act === 'sweep') {
      // the stick runs through both hands down to the ground
      const stick = right.clone().sub(left).normalize();
      const low = right.y - this.ground(right.x, right.z);
      const below = low / Math.max(0.3, stick.y); // metres from the right hand to the bristles
      mesh.position.copy(right).addScaledVector(stick, BROOM - below);
      mesh.quaternion.setFromUnitVectors(up, stick);
      mesh.rotateY(-face);
    } else {
      const isResting = act === 'rest';
      const hand = isResting ? right.add(left).multiplyScalar(0.5) : right;
      const lift = isResting ? 0 : 0.14;
      mesh.position.set(hand.x, this.ground(hand.x, hand.z) + BROOM + lift, hand.z);
      mesh.rotation.set(0, -face, 0);
    }
  }

  /** The Prosecco glass stays upright whatever the arm does, until it tips at the lips. */
  drawGlass(person, figure, isNear) {
    const isHeld = !!person.party && !person.doll && isNear;
    if (isHeld && !this.glasses.has(person)) {
      const glass = makeGlass();
      this.root.add(glass);
      this.glasses.set(person, glass);
    }

    const glass = this.glasses.get(person);
    if (glass) {
      glass.visible = isHeld;
    }

    if (isHeld) {
      const right = new T.Vector3(Math.cos(person.face), 0, Math.sin(person.face));
      glass.position.set(...figure.handPlace(LIMB.rightForearm, HAND - 0.01, -0.035));
      glass.quaternion.setFromAxisAngle(right, figure.pose.glassTilt || 0);
    }
  }

  // ---------- what they ride

  drawCar({ car, rider }, dt) {
    const { along, gone, line, obstacle, rolled, steer, wait } = rider;
    const { hz, x, z } = obstacle;
    const isSeen = this.sees(x, z);
    const driver = rider.postman ?? rider.visitor;
    if (driver?.state === 'ride') {
      this.figures.get(driver)?.hide(); // now the driver in the van or car is drawn instead
    }

    car.group.visible = isSeen;
    car.update(
      this.city,
      obstacle,
      rolled,
      dt,
      isSeen && this.distanceTo(x, z) < MOVING_PARTS,
      steer,
    );
    const side = (rider.stops && signalAtStop(rider)) || signalAt(line, along, hz);
    car.signal(dt, gone || wait || !isSeen ? 0 : side);
  }

  drawTwoWheels({ group, rider }) {
    const { a: heading, gone, pose, x, z } = rider.obstacle;
    group.visible = this.sees(x, z);
    if (rider.gone && gone) {
      // the machine falls over
      if (pose) {
        group.position.set(...pose.p);
        group.quaternion.set(...pose.q);
      }

      return;
    }

    const sin = Math.sin(heading) * 0.5;
    const cos = Math.cos(heading) * 0.5;
    const behind = this.ground(x - sin, z + cos);
    const inFront = this.ground(x + sin, z - cos);
    group.position.set(x, (behind + inFront) / 2, z);
    group.rotation.set(Math.atan2(inFront - behind, 1), -heading, 0, 'YXZ');
    if (!rider.parked) {
      this.drawPerson(rider.person, riding(rider, this.city), true);
    }
  }

  dispose() {
    this.root.traverse((object) => {
      if (!object.userData.shared) {
        object.geometry?.dispose();
      }
    });
    for (const figure of this.figures.values()) {
      figure.dispose();
    }

    this.material.dispose();
  }
}

/** On a seat, in a saddle or hanging on to a window: the feet need not touch the ground. */
const isOffTheirFeet = ({ mount, pose, sit, state, wary }) =>
  wary?.hang?.up > 0 || (pose === 'sit' && (state === 'stay' || sit > 0.4)) || mount > 0.5;

function makeCar(rider, isDark) {
  if (rider.visitor) {
    return new VisitorCar(rider, isDark);
  }

  return rider.stops
    ? new MailVan(rider, isDark)
    : new TrafficCar(rider.spec, rider.paint, isDark, rider.driver);
}

function scooterShape(rider) {
  const parts = new Shapes();
  scooter(parts, { prop: rider }, 1);
  return parts.geometry();
}

function makeEnamel() {
  const enamel = withSurface(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: gloss(0.34, 0.12),
      metalness: 0.13,
      envMapIntensity: gloss(1, 1.5),
    }),
    'car',
    { settle: true },
  );
  enamel.userData.shiny = true;
  return enamel;
}

export { Crowd };
