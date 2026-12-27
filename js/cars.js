// Each car: what the physics needs, and "look" for the 3D model.
(function (root) {
root.CARS = {
  city65: {
    name: 'Small runabout', note: 'Tiny and light, two-cylinder engine in the back, thin tyres', drive: 'rear',
    mass: 590, length: 2.97, width: 1.32, height: 1.33, wheelbase: 1.84, track: 1.13, cgHeight: .5, frontWeight: .42, radius: .26,
    rideHz: 1.55, damping: .24, travel: .075, antiRoll: .1, maxSteer: .56, lockTurns: 270, tyreGrip: .84, cornering: 20,
    brakeForce: 4700, brakeBias: .56, dragArea: .65,
    engine: { idle: 850, stall: 1900, redline: 4900, curve: [[800,20],[1800,28],[3000,31],[4000,29],[4900,23]], gears: [3.7,2.07,1.3,.88], reverse: 4.2, final: 5.1, multiply: 1.3, creep: 5, drag: 7, inertia: .06, shiftUp: [2500,4500], shiftDown: [1300,2300], shiftTime: .42, cylinders: 2 },
    look: { model: 'fiat500', paint: '#dcdccd', nose: .62, hood: .8, deck: .84, tail: .66, ws: [-.62,-.2], rw: [.55,1.12], roof: 1.31, chrome: true, lamps: 'round', square: 0 }
  },
  saloon66: {
    name: 'Family saloon', note: 'Longer and wider, more power, soft springs that lean', drive: 'rear',
    mass: 1000, length: 4.05, width: 1.56, height: 1.42, wheelbase: 2.42, track: 1.29, cgHeight: .55, frontWeight: .54, radius: .3,
    rideHz: 1.25, damping: .26, travel: .085, antiRoll: .35, maxSteer: .6, lockTurns: 290, tyreGrip: .87, cornering: 22,
    brakeForce: 8000, brakeBias: .6, dragArea: .8,
    engine: { idle: 750, stall: 1900, redline: 5600, curve: [[700,68],[1800,92],[3000,106],[4400,98],[5600,76]], gears: [3.75,2.3,1.49,1], reverse: 3.9, final: 4.1, multiply: 1.3, creep: 12, drag: 18, inertia: .12, shiftUp: [2300,5000], shiftDown: [1200,2500], shiftTime: .4, cylinders: 4 },
    look: { paint: '#b9c49c', nose: .8, hood: .88, deck: .9, tail: .84, ws: [-.72,-.3], rw: [.78,1.2], roof: 1.39, chrome: true, lamps: 'round', square: .8, model: 'saloon' }
  },
  truck64: {
    name: 'Three-wheeled pickup', note: 'One wheel in front, handlebars, boxes loose in the back. It leans, so take bends gently', drive: 'rear', single: true,
    mass: 540, length: 2.92, width: 1.27, height: 1.555, centre: -.26, wheelbase: 1.95, track: 1.06, cgHeight: .40, frontWeight: .36, radius: .225,
    rideHz: 1.75, damping: .27, travel: .07, antiRoll: .3, maxSteer: .56, lockTurns: 240, tyreGrip: .8, cornering: 19,
    brakeForce: 4300, brakeBias: .4, dragArea: .95,
    engine: { idle: 900, stall: 2200, redline: 5400, curve: [[800,15],[1800,21],[3000,25],[4200,23],[5400,17]], gears: [4.4,2.55,1.6,1.08], reverse: 4.9, final: 4.9, multiply: 1.3, creep: 4, drag: 5, inertia: .04, shiftUp: [2700,4900], shiftDown: [1400,2500], shiftTime: .4, cylinders: 2 },
    look: { model: 'truck', paint: '#8fa596', hood: 1, ws: [-1.4,-1.1], rw: [-.6,-.35], roof: 1.555, bars: true, pipe: [.24, .24, 1.18], words: ['F.lli Conti', 'GENERI ALIMENTARI'] }
  },
  coupe68: {
    name: 'Big coupe', note: 'Heavy, soft springs, V8, drum brakes', drive: 'rear',
    mass: 1480, length: 4.75, width: 1.82, height: 1.36, wheelbase: 2.77, track: 1.48, cgHeight: .56, frontWeight: .55, radius: .335,
    rideHz: 1.2, damping: .26, travel: .085, antiRoll: .25, maxSteer: .56, lockTurns: 300, tyreGrip: .86, cornering: 22,
    brakeForce: 11500, brakeBias: .6, dragArea: .85,
    engine: { idle: 650, stall: 1700, redline: 4900, curve: [[600,250],[1500,330],[2600,365],[3800,330],[4900,250]], gears: [2.46,1.46,1], reverse: 2.2, final: 3, multiply: 1.9, creep: 38, drag: 55, inertia: .22, shiftUp: [1900,4400], shiftDown: [900,2100], shiftTime: .4, cylinders: 8 },
    look: { paint: '#9c2f2a', nose: .86, hood: .93, deck: .95, tail: .9, ws: [-.62,.0], rw: [.98,1.72], roof: 1.33, chrome: true, lamps: 'round', square: 1 }
  },
  hatch94: {
    name: 'Family hatch', note: 'Light, front-wheel drive, small engine', drive: 'front',
    mass: 1040, length: 3.95, width: 1.68, height: 1.4, wheelbase: 2.45, track: 1.43, cgHeight: .53, frontWeight: .62, radius: .29,
    rideHz: 1.5, damping: .32, travel: .075, antiRoll: .3, maxSteer: .62, lockTurns: 270, tyreGrip: .96, cornering: 27,
    brakeForce: 10200, brakeBias: .68, dragArea: .65,
    engine: { idle: 820, stall: 1900, redline: 6400, curve: [[800,95],[2000,128],[3800,146],[5400,134],[6400,105]], gears: [3.45,1.95,1.36,1.03,.82], reverse: 3.2, final: 3.9, multiply: 1.25, creep: 16, drag: 26, inertia: .11, shiftUp: [2300,5900], shiftDown: [1200,2900], shiftTime: .28, cylinders: 4 },
    look: { paint: '#2f73a8', nose: .7, hood: .92, deck: .98, tail: .95, ws: [-.95,-.2], rw: [1.35,1.85], roof: 1.38, lamps: 'box', square: .6 }
  },
  ev23: {
    name: 'Electric', note: 'Very heavy but low, instant torque, traction control', drive: 'rear',
    mass: 1920, length: 4.65, width: 1.86, height: 1.46, wheelbase: 2.88, track: 1.6, cgHeight: .46, frontWeight: .48, radius: .345,
    rideHz: 1.65, damping: .38, travel: .075, antiRoll: .5, maxSteer: .6, lockTurns: 240, tyreGrip: 1.05, cornering: 31, abs: true, traction: true,
    brakeForce: 21000, brakeBias: .6, dragArea: .55,
    engine: { electric: true, idle: 0, torque: 400, power: 200000, final: 9, creep: 260, regen: 900, inertia: .03 },
    look: { paint: '#dfe5e8', nose: .72, hood: .95, deck: 1.05, tail: .98, ws: [-1.05,-.05], rw: [.95,1.95], roof: 1.45, lamps: 'slim', square: .4 }
  }
};
// Grip by road surface; it multiplies the tyre's own grip.
root.WEATHER = {
  clear: { name: 'Clear', grip: { asphalt: 1, cobble: .92, pavement: .95, gravel: .6, iron: .7 }, fog: .002, note: 'Dry stones, good grip' },
  fog: { name: 'Fog', grip: { asphalt: .9, cobble: .78, pavement: .8, gravel: .58, iron: .5 }, fog: .034, note: 'Damp stones, short view' },
  rain: { name: 'Rain', grip: { asphalt: .72, cobble: .56, pavement: .6, gravel: .52, iron: .3 }, fog: .01, note: 'Polished wet stones, long braking' },
  snow: { name: 'Snow', grip: { asphalt: .5, cobble: .48, pavement: .48, gravel: .46, iron: .25 }, fog: .02, note: 'Very little grip' }
};
root.TIMES = {
  sunrise: { name: 'Sunrise', sun: [.85,.3,-.35], light: '#ffdcbc', power: 4.4, sky: '#7ba8cf', low: '#f6e9da', ambient: 2.1, ground: '#847b72' },
  noon: { name: 'Noon', sun: [.35,.9,.4], light: '#fff1d8', power: 5, sky: '#659fd0', low: '#e8f0f0', ambient: 2.1, ground: '#8a8378' },
  sunset: { name: 'Sunset', sun: [-.5,.5,.55], light: '#ffe0be', power: 4.7, sky: '#6f9fc8', low: '#f3ece0', ambient: 2.2, ground: '#8a7d6e' },
  night: { name: 'Night', sun: [-.4,.7,.4], light: '#9db7ff', power: .35, sky: '#0a1026', low: '#26304f', ambient: .5, ground: '#1c2030', dark: true }
};
})(typeof module === 'undefined' ? window : module.exports);
