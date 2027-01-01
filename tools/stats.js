// Writes docs/STATS.md, the town in numbers, counted in the same data the game is built from.
//
//     node tools/stats.js        needs "npm install" once: the colors of the houses use three.js

import fs from 'node:fs';
import * as THREE from 'three';
import { CARS, WEATHER } from '../js/driving/cars.js';
import { clamp, dice } from '../js/numbers.js';
import { listBarredWindows } from '../js/town/barred-windows.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { howFarAlong, lengthOf, partOf } from '../js/town/curves.js';
import { CHANCE, places, TRUCKS } from '../js/town/deliveries.js';
import { listDoors } from '../js/town/doors.js';
import { NARROW, groundFloor, listHouses } from '../js/town/house-fronts.js';
import { moreParked } from '../js/town/more-parked-cars.js';
import { isOpenAtNight } from '../js/town/opening-hours.js';
import { groups as backgroundTrees } from '../js/town/background-trees.js';
import { services } from '../js/town/street-services.js';
import { bow, path, squares, ways } from '../js/town/street-plan.js';
import { TRAVELLERS } from '../js/traffic/loop-tram.js';
import { Traffic } from '../js/traffic/traffic.js';

globalThis.THREE = THREE;
const { HouseDice } = await import('../js/scenery/houses/house-dice.js');
const { NEIGHBOURS } = await import('../js/people/town-rounds.js');
const { customersOf } = await import('../js/scenery/shops/shop-customers.js');
const { sharedLook } = await import('../js/scenery/houses/house-look.js');
const { findTenementLots } = await import('../js/scenery/houses/tenement-lots.js');

const HOME_FRONT = 8; // metres of house front for each home on a floor
const SAME_CORNER = 9; // metres: streets that come this close to each other meet

// What each kind of shop is called, and its sign. A new kind needs a line here.
const BUSINESSES = {
  bar: ['Café', 'Bar'],
  alimentari: ['Grocer', 'Alimentari'],
  spaccio: ['Bread and pasta shop', 'Pane e pasta'],
  forno: ['Bakery', 'Forno'],
  trattoria: ['Trattoria', 'Trattoria'],
  osteria: ['Tavern', 'Osteria'],
  friggitoria: ['Fry shop', 'Friggitoria'],
  frutta: ['Fruit and vegetables', 'Frutta e verdura'],
  pesce: ['Fishmonger', 'Pescheria'],
  macelleria: ['Butcher', 'Macelleria'],
  norcineria: ['Butcher', 'Macelleria'],
  vino: ['Wine and oil', 'Vino e olio'],
  cantina: ['Winery', 'Cantina'],
  romazza: ['Coffee shop', 'Romazza'],
  daggia: ['Coffee machine shop', 'Daggia'],
  fiori: ['Florist', 'Fiori'],
  sartoria: ['Tailor', 'Sartoria'],
  salone: ['Barber', 'Barbiere'],
  barbiere: ['Barber', 'Barbiere'],
  scarpe: ['Shoe shop', 'Calzature'],
  libri: ['Bookshop', 'Libri'],
  officina: ['Car workshop', 'Officina'],
  garage: ['Garage', 'Garage'],
  gommista: ['Tire shop', 'Gommista'],
  falegname: ['Carpenter', 'Falegname'],
  fabbro: ['Blacksmith', 'Fabbro'],
  gelateria: ['Ice cream parlor', 'Gelateria'],
  posta: ['Post office', 'Poste e Telegrafi'],
  farmacia: ['Pharmacy', 'Farmacia'],
  tabacchi: ['Tobacconist', 'Tabacchi'],
  drogheria: ['Dry goods', 'Drogheria'],
  ferramenta: ['Hardware store', 'Ferramenta'],
  elettrodomestici: ['Appliances and repair', 'Elettrodomestici'],
  calzolaio: ['Shoe repair', 'Calzolaio'],
  abiti: ['Suit shop', 'Abiti'],
  orologeria: ['Watchmaker', 'Orologeria'],
  biciclette: ['Bicycle workshop', 'Biciclette'],
  tappezziere: ['Upholsterer', 'Tappezziere'],
  cartoleria: ['Stationery', 'Cartoleria'],
  giocattoli: ['Toy shop', 'Giocattoli'],
};

// The landmarks and public buildings that have a name on the town map.
const LANDMARKS = {
  church: 'church',
  convent: 'monastery',
  office: 'tax office',
  bank: 'bank',
  theatre: 'theatre',
  station: 'railway station',
  mostra: 'wall fountain',
};
const PUBLIC_BUILDINGS = {
  police: 'police station',
  fire: 'fire station',
  clinic: 'medical center',
  school: 'elementary school',
  middleSchool: 'middle school',
  nursery: 'nursery',
  kindergarten: 'kindergarten',
};

const THINGS = [
  ['pot', 'Potted plants'],
  ['line', 'Washing lines across streets and yards'],
  ['chair', 'Café and trattoria chairs outside'],
  ['table', 'Tables outside'],
  ['bin', 'Trash cans'],
  ['bench', 'Benches'],
  ['crate', 'Crates'],
  ['tree', 'Trees on the squares and by the station'],
  ['bollard', 'Bollards'],
  ['drum', 'Oil drums'],
  ['cat', 'Cats'],
];

const SERVICES = [
  ['hydrant', 'Fire hydrants'],
  ['mailbox', 'Mailboxes'],
  ['booth', 'Phone booths'],
];

const { city: town } = SCENARIOS[0];
const city = makeCity(town, WEATHER.clear);
const houses = listHouses(city);

const apart = ([x1, z1], [x2, z2]) => Math.hypot(x1 - x2, z1 - z2);
const sum = (list, valueOf) => list.reduce((total, one) => total + valueOf(one), 0);
const count = (list, isCounted) => list.filter(isCounted).length;
const ofType = (list, ...types) => count(list, ({ type }) => types.includes(type));
const number = (value) => Math.round(value).toLocaleString('en-US');
const kilometres = (metres) => `${(metres / 1000).toFixed(2)} km`;

/** A table in Markdown with its last column on the right. */
const table = (headings, rows) =>
  [
    `| ${headings.join(' | ')} |`,
    `|${headings.map((_, i) => (i === headings.length - 1 ? '---:' : '---')).join('|')}|`,
    ...rows.map((row) => `| ${row.join(' | ')} |`),
  ].join('\n');

// ---------- streets

const isForCars = (way) => !ways[way].foot;
const carWays = Object.keys(path).filter(isForCars);
const footWays = Object.keys(path).filter((way) => !isForCars(way));
const roadLength = sum(carWays, (way) => lengthOf(path[way])) + lengthOf(bow);
const footLength = sum(footWays, (way) => lengthOf(path[way]));
const mainStreet =
  sum(['ponente', 'corso', 'est', 'levante'], (way) => lengthOf(path[way])) + lengthOf(bow);

function distanceToOutline(outline, [x, z]) {
  const distances = outline.map(([x1, z1], i) => {
    const [x2, z2] = outline[(i + 1) % outline.length];
    const [dx, dz] = [x2 - x1, z2 - z1];
    const part = clamp(((x - x1) * dx + (z - z1) * dz) / (dx ** 2 + dz ** 2), 0, 1);
    return Math.hypot(x - x1 - dx * part, z - z1 - dz * part);
  });
  return Math.min(...distances);
}

/** How many ways lead off from a place along one street: 2 in the middle of it, 1 at an end. */
function armsAt(place, line) {
  const along = howFarAlong(line, place);
  if (apart(partOf(line, along, along + 0.1)[0], place) > SAME_CORNER) {
    return 0;
  }

  return along < SAME_CORNER || along > lengthOf(line) - SAME_CORNER ? 1 : 2;
}

/** Where two streets cross, neither of them ending there. */
function crossingsOf(line, other) {
  return line.filter((point) => {
    const along = howFarAlong(other, point);
    return apart(partOf(other, along, along + 0.1)[0], point) < 3;
  });
}

/** Corners where three or more streets for cars meet, as [x, z, streets]. */
function findCorners() {
  const lines = carWays.map((way) => path[way]);
  const places = [
    ...lines.flatMap((line) => [line[0], line.at(-1)]),
    ...lines.flatMap((line, i) => lines.slice(i + 1).flatMap((other) => crossingsOf(line, other))),
  ];
  const corners = [];
  for (const place of places) {
    const arms = sum(lines, (line) => armsAt(place, line));
    if (arms > 2 && corners.every((corner) => apart(corner, place) > 2 * SAME_CORNER)) {
      corners.push([...place, arms]);
    }
  }

  return corners;
}

/** Squares that three or more streets for cars open onto, apart from those corners. */
function findOpenSquares(corners) {
  const ends = carWays
    .flatMap((way) => [path[way][0], path[way].at(-1)])
    .filter((end) => corners.every((corner) => apart(corner, end) > SAME_CORNER));
  return Object.keys(squares).filter(
    (name) => count(ends, (end) => distanceToOutline(squares[name], end) < SAME_CORNER) > 2,
  );
}

const corners = findCorners();
const openSquares = findOpenSquares(corners);
const withLights = count(corners, (corner) =>
  town.signals.some(({ x, z }) => apart(corner, [x, z]) < 2 * SAME_CORNER),
);
const heights = Object.values(path)
  .flat()
  .map((point) => city.smooth(...point));

// ---------- houses

const homes = houses
  .filter((house) => !house.publicKind)
  .map((house) => {
    const { floors, style } = sharedLook(city, house, new HouseDice(house));
    const { columns, openings } = groundFloor(city, house);
    const width = house.to - house.from;
    return { ...house, floors, isHut: !!style.isHut, columns, openings, width };
  });
const isShack = ({ isHut, openings, own }) =>
  isHut && !own.length && openings.some((opening) => opening?.kind === 'door');
const shacks = count(homes, isShack);
const flats = sum(homes, ({ floors, width }) => floors * width) / HOME_FRONT;
const tenements = findTenementLots(city);
const tenementFlats = sum(tenements, ({ floors, w }) => floors * w) / HOME_FRONT;
const windows = sum(
  homes.filter(({ width }) => width >= NARROW),
  ({ columns, floors, openings }) =>
    floors * columns + count(openings, (opening) => opening?.kind === 'window'),
);
const doors = listDoors(city);

// ---------- people and vehicles

const newTraffic = () => {
  const made = new Traffic(makeCity(town, WEATHER.clear), CARS, dice(town.seed));
  made.addMoreCars();
  made.addVisitors();
  return made;
};

const traffic = newTraffic();
const night = newTraffic();
night.startNight(true);

const CAR_NAMES = { city65: 'small runabouts', saloon66: 'saloons', truck64: 'pickups' };
const isCar = ({ type }) => type in CAR_NAMES;
const drivers = traffic.riders.filter(isCar);
const officers = count(traffic.riders, ({ duty }) => duty);
const byModel = (cars) =>
  Object.keys(CAR_NAMES)
    .map((type) => [ofType(cars, type), CAR_NAMES[type]])
    .filter(([cars]) => cars)
    .map((words) => words.join(' '))
    .join(', ');

const PEOPLE_IN_TRAM = 7; // see js/scenery/tram/tram-car.js
// Everybody belongs to the first group that fits.
const GROUPS = [
  ['Gas station workers', ({ routine }) => routine],
  ['Protesters in front of the bank', ({ holds }) => holds],
  ['Passengers and the guard at the station', ({ rail }) => rail],
  ['Guests at tables outside', ({ pose }) => pose === 'sit'],
  ['Market sellers', ({ sells }) => sells],
  ['Masons and road workers', ({ act, day }) => day || ['dig', 'lean', 'trowel'].includes(act)],
  ['People walking or standing in the streets', () => true],
];
const groups = GROUPS.map(([name, fits], i) => [
  name,
  count(
    traffic.people.filter(({ visitor }) => !visitor), // they count as drivers
    (person) => fits(person) && !GROUPS.slice(0, i).some(([, fitsBefore]) => fitsBefore(person)),
  ),
]).reverse();
const customersIn = ({ kind, w: width, x, z }) =>
  customersOf({ kind, width, place: [x, z] }).length;
const openAtNight = town.shops.filter(({ kind }) => isOpenAtNight(kind));
const onWheels = traffic.riders.length;
const people = [
  ...groups,
  ['Passengers at the tram stop', traffic.tram.passengers.length],
  ['Drivers, conductors and passengers in both trams', 2 * PEOPLE_IN_TRAM],
  ['People who take the tram between the station and the market', TRAVELLERS],
  ['Shopkeepers, waiters and craftsmen', town.shops.length],
  ['Customers in the shops', sum(town.shops, customersIn)],
  ['Neighbours, most of them at home', NEIGHBOURS.day],
  ['Electricians on the lift truck', town.liftTruck.crew],
  ['Drivers of cars', drivers.length],
  ['People who sit in parked cars', count(moreParked, ({ sits }) => sits !== null)],
  ['Riders of scooters and bicycles', onWheels - drivers.length - officers],
  ['Parking officer', officers],
  ['Postmen in their vans', town.mailRounds.length],
];
const everybody = sum(people, ([, amount]) => amount);
const everybodyAtNight =
  count(night.people, ({ visitor }) => !visitor) +
  traffic.tram.passengers.length +
  2 * PEOPLE_IN_TRAM +
  TRAVELLERS +
  onWheels +
  count(moreParked, ({ sits }) => sits !== null) +
  openAtNight.length +
  sum(openAtNight, customersIn) +
  NEIGHBOURS.night;
const loops = Object.entries(town.traffic.lines).filter(([name]) =>
  town.traffic.riders.some(({ line }) => line === name),
);

// ---------- the page

const unknown = town.shops.map(({ kind }) => kind).filter((kind) => !BUSINESSES[kind]);
if (unknown.length) {
  throw new Error(`Give these shops a name in BUSINESSES: ${unknown.join(', ')}`);
}

// Kinds with the same name, such as the two butchers, share a line.
const byName = Object.groupBy(town.shops, ({ kind }) => BUSINESSES[kind].join('|'));
const businesses = Object.entries(byName)
  .map(([names, shops]) => [...names.split('|'), shops.length])
  .sort((one, other) => other[2] - one[2] || one[0].localeCompare(other[0]));
const stalls = ofType(town.props, 'stall');
const named = (names, list) =>
  Object.keys(names)
    .filter((kind) => list.some((building) => building.kind === kind))
    .map((kind) => names[kind]);
const landmarks = [
  ...named(LANDMARKS, town.landmarks),
  ...(ofType(town.props, 'fountain') ? ['fountain on its square'] : []),
];
const publicBuildings = named(PUBLIC_BUILDINGS, town.publicBuildings);
const steps = sum(city.stairs, ({ starts }) => starts.length);
const bold = (...row) => row.map((cell) => `**${cell}**`);
const [west, north, east, south] = town.bounds;
const allParked = [...town.parked, ...moreParked];
const cars = drivers.length + count(allParked, isCar);
const allHomes = flats + shacks;

const page = `# The town in numbers

For nerds. Written by \`node tools/stats.js\`, which counts all of this in the data the game builds the town from. Do not change it
by hand: run the script again after a change to the town.

## At a glance

${table(
  ['What', 'How many'],
  [
    ['Businesses', number(town.shops.length)],
    ['Homes (estimate, [see below](#houses))', `about ${number(Math.round(allHomes / 10) * 10)}`],
    ['People by day (NPCs)', number(everybody)],
    ['Landmarks', landmarks.length],
    ['Roads for cars', `${kilometres(roadLength)}`],
    ['Intersections', corners.length + openSquares.length],
    ['Cars driving', drivers.length],
    ['Cars parked', count(allParked, isCar)],
  ],
)}

## Businesses

${table(
  ['Business', 'On the sign', 'How many'],
  [...businesses, bold(`${businesses.length} kinds`, 'all', town.shops.length)],
)}

On top of that, the market has ${stalls} stalls. At night ${openAtNight.length} businesses stay open: the cafés, the ice cream parlors, the trattorias and the tavern.

## Landmarks and public buildings

${table(
  ['What', 'Which', 'How many'],
  [
    ['Landmarks', landmarks.join(', '), landmarks.length],
    ['Public buildings', publicBuildings.join(', '), publicBuildings.length],
    ['Gas stations', 'on a plot beside the main street', town.gasStation ? 1 : 0],
    ['Football grounds', 'among the shacks in the south', town.trainingGround ? 1 : 0],
  ],
)}

## Streets

${table(
  ['What', 'How much'],
  [
    ['Roads for cars, along the middle', `${kilometres(roadLength)} (${number(roadLength)} m)`],
    ['Main street, from one end to the other', `${number(mainStreet)} m`],
    ['Alleys for people on foot', `${number(footLength)} m`],
    ['Streets for cars', carWays.length],
    ['Alleys for people on foot', footWays.length],
    ['Intersections', corners.length + openSquares.length],
    ['of these, corners where three streets meet', count(corners, ([, , arms]) => arms === 3)],
    ['of these, corners where four or more meet', count(corners, ([, , arms]) => arms > 3)],
    ['of these, squares that three or more streets open onto', openSquares.length],
    ['Intersections with traffic lights', withLights],
    ['Potholes', town.holes.length],
    ['Potholes per kilometer', ((town.holes.length / roadLength) * 1000).toFixed(1)],
    ['Sewer caps', town.drains.length],
    ['Steps on the street of stairs', steps],
    [
      'Highest street above the lowest',
      `${(Math.max(...heights) - Math.min(...heights)).toFixed(1)} m`,
    ],
    ['Size of the map', `${east - west} × ${south - north} m`],
  ],
)}

## Houses

${table(
  ['What', 'How many'],
  [
    ['Homes in the houses along the streets (estimate)', number(flats)],
    ['Shacks along the southern edge', shacks],
    ['Homes in the tenements behind them (estimate, not in the total)', number(tenementFlats)],
    ['House doors', number(count(doors, ({ kind }) => kind === 'door'))],
    ['Gates', number(count(doors, ({ kind }) => kind === 'gate'))],
    ['Courtyards', city.courts.length],
    ['Windows on the streets', number(windows)],
    ['Windows with bars on the ground floor', number(listBarredWindows(city).length)],
    ['Lanterns on the houses', number(count(homes, ({ hasLamp }) => hasLamp))],
    ['Blocks of houses', town.blocks.length],
  ],
)}

The game builds house fronts, not apartments, so homes are an estimate: one for every ${HOME_FRONT} meters of front on every floor above the ground
floor, and one for each shack.

## People

${table(['Who', 'How many'], [...people, bold('Everybody by day', everybody), ['Everybody at night', everybodyAtNight]])}

You are not counted, and neither are the women at the windows and the people who go in and out of house doors: they only turn up near your car.

## Vehicles

${table(
  ['What', 'How many'],
  [
    [`Cars driving (${byModel(drivers)})`, drivers.length],
    [
      'of these, cars that park somewhere, and later drive on',
      count(drivers, ({ visitor }) => visitor),
    ],
    [`Cars parked (${byModel(allParked)})`, count(allParked, isCar)],
    ['of these, police cars', count(town.parked, ({ isPolice }) => isPolice)],
    ['Scooters on the road, with the parking officer', ofType(traffic.riders, 'scooter')],
    ['Kinds of delivery trucks', Object.keys(TRUCKS).length],
    ['Places beside shops where one may stand', places.length],
    ['Trucks there in a drive by day, on average', Math.round(places.length * CHANCE)],
    ['Mail vans, by day', town.mailRounds.length],
    ['Stops where they bring the mail', sum(town.mailRounds, ({ stops }) => stops.length)],
    ['Scooters parked', ofType(town.props, 'scooter')],
    ['Bicycles on the road', ofType(traffic.riders, 'bike')],
    ['Bicycles parked', ofType(town.props, 'bicycle')],
    ['Buses, crashed', ofType(town.shut, 'bus')],
    ['Cars, crashed', ofType(town.shut, 'wreck')],
    ['Railcars', town.station ? 1 : 0],
    ['Trams', 2],
    ['Loops that the traffic drives', loops.length],
    ['Length of all loops', kilometres(sum(loops, ([, line]) => lengthOf(line)))],
  ],
)}

## Things in the street

${table(
  ['What', 'How many'],
  [
    ...THINGS.map(([type, name]) => [name, ofType(town.props, type)]),
    ['Cypresses and pines behind the houses', backgroundTrees.flat().length],
    ...SERVICES.map(([kind, name]) => [name, count(services, (one) => one.kind === kind)]),
  ].sort((a, b) => b[1] - a[1]),
)}

## Useless ratios

${table(
  ['What', 'How many'],
  [
    ['Homes per business', number(allHomes / town.shops.length)],
    ['Homes per car', number(allHomes / cars)],
    ['Meters of road per business', number(roadLength / town.shops.length)],
    ['Meters of road per moving car', number(roadLength / drivers.length)],
    ['Potted plants per cat', number(ofType(town.props, 'pot') / ofType(town.props, 'cat'))],
  ],
)}
`;

fs.writeFileSync(new URL('../docs/STATS.md', import.meta.url), page);
console.log(page);
