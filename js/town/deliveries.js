// Delivery trucks that stop beside shops. Which of these places have one is different in every
// drive, but the same again in its replay and for both players of an online match. No graphics here:
// js/picture/cars/delivery-trucks.js draws them.
//
// Every place leaves the shop doors, the traffic and both scored routes free, see
// test/deliveries.js.

import { anyOf, dice } from '../numbers.js';
import { isOpenAtNight } from './opening-hours.js';

const CHANCE = 0.35; // that a truck stands at a place
const OWN_DICE = 7919; // keeps these throws apart from those of the traffic

// Lengths in metres, mass in kilograms. Each has a few colours for its cab.
const TRUCKS = {
  bread: {
    name: 'Bread van',
    length: 3.75,
    width: 1.56,
    mass: 1150,
    paints: ['#d9c9a0', '#8fa9a6', '#c7b7a2'],
  },
  produce: {
    name: 'Fruit and vegetable truck',
    length: 4.55,
    width: 1.74,
    mass: 1900,
    paints: ['#5f7a5b', '#a4553a', '#7c8f94'],
  },
  meat: {
    name: 'Meat and fish truck',
    length: 4.6,
    width: 1.78,
    mass: 2100,
    paints: ['#d8d4c6', '#93aeb4', '#b9c4b4'],
  },
  wine: {
    name: 'Wine truck',
    length: 4.5,
    width: 1.74,
    mass: 2200,
    paints: ['#7a2f2b', '#44586b', '#b58a4a'],
  },
  canvas: {
    name: 'Truck with a canvas cover',
    length: 4.65,
    width: 1.78,
    mass: 2000,
    paints: ['#54636b', '#8a5a3c', '#6d7350'],
  },
};

// What is brought to each kind of shop.
const BRINGS = {
  alimentari: ['bread', 'produce', 'wine'],
  bar: ['bread', 'wine'],
  cantina: ['wine'],
  fiori: ['produce'],
  forno: ['bread'],
  friggitoria: ['produce'],
  frutta: ['produce'],
  macelleria: ['meat'],
  pesce: ['meat'],
  spaccio: ['bread', 'meat'],
  trattoria: ['wine', 'meat', 'produce'],
  vino: ['wine'],
};
const OTHERWISE = ['canvas']; // tyres, timber, cloth, books and so on

const beside = (shop, x, z, heading) => ({ shop, x, z, heading });

// Beside which shop, and where the truck stands: with its right side to the houses.
const places = [
  beside('alimentari', 45.4, 193.86, 1.566),
  beside('bar', 101.9, 174.3, -1.795),
  beside('scarpe', 198.3, 174.8, -1.676),
  beside('vino', 176.5, 161.6, -0.111),
  beside('bar', 126, 200.7, 2.897),
  beside('bar', 99, 95.8, 1.539),
  beside('fiori', 81.1, 90, 2.68),
  beside('trattoria', 193.6, 115.4, -0.927),
  beside('forno', 174, 110.8, -2.07),
  beside('forno', 279.7, 162.3, -1.769),
  beside('bar', 314.6, 166.55, -0.114),
  beside('trattoria', 317, 196.25, -0.048),
  beside('pesce', 308.6, 214.2, 1.297),
  beside('macelleria', 284.1, 215.4, 1.615),
  beside('frutta', 276.1, 215, 1.615),
  beside('officina', 98, 264.7, 1.583),
  beside('falegname', 124.6, 265.1, 1.583),
  beside('officina', 96.5, 242.9, -1.355),
  beside('falegname', 120.2, 244.1, -1.649),
  beside('officina', 70.5, 258.9, 0.093),
  beside('libri', 295.6, 254.6, -2.981),
  beside('alimentari', 189.9, 211.7, 0.077),
  beside('friggitoria', 115.9, 301, 1.554),
  beside('spaccio', 54.5, 283.9, 1.721),
];

/**
 * The trucks of one drive: { shop, x, z, heading, type, paint }. "seed" is that of the traffic. At night
 * only the places that are open get something.
 */
function chooseDeliveries(seed, isDark = false) {
  const random = dice(1 + ((seed * OWN_DICE) % 2147483646));
  return places.flatMap((place) => {
    // always the same number of throws, so that one place says nothing about the next
    const isHere = random() < CHANCE;
    const type = anyOf(BRINGS[place.shop] ?? OTHERWISE, random);
    const paint = anyOf(TRUCKS[type].paints, random);
    return isHere && (!isDark || isOpenAtNight(place.shop)) ? [{ ...place, type, paint }] : [];
  });
}

/** To the rest of the town a truck is a heavy parked car. */
function truckObstacle(truck) {
  const { length, mass, width } = TRUCKS[truck.type];
  return {
    x: truck.x,
    z: truck.z,
    hx: width / 2,
    hz: length / 2,
    a: truck.heading,
    kind: 'car',
    parked: truck,
    body: {
      m: mass,
      I: (mass * (length ** 2 + width ** 2)) / 12,
      vx: 0,
      vz: 0,
      w: 0,
      awake: false,
    },
  };
}

/** Puts the trucks of this drive into the town. Call it before the traffic is made. */
function addDeliveries(city, seed, isDark) {
  city.deliveries = chooseDeliveries(seed, isDark).map(truckObstacle);
  city.obstacles.push(...city.deliveries);
}

export { BRINGS, CHANCE, TRUCKS, addDeliveries, chooseDeliveries, places, truckObstacle };
