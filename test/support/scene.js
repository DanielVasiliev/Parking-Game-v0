// What test/compare.js runs inside the page. Both functions are sent to the browser as text, so
// they can't use anything from outside.

/** Runs before the game loads: chance and time always give the same values, and every sound is written down instead of played. */
function fixChance() {
  let seed = 1;
  window.restartChance = () => {
    seed = 20261228;
    window.now = 0;
    window.soundLog.length = 0;
  };

  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  window.now = null; // seconds; null while loading, which goes by the real clock
  const realTime = performance.now.bind(performance);
  performance.now = () => (window.now === null ? realTime() : window.now * 1000);

  // Without this the start screen would run for as long as the computer takes to load, and its
  // clock with it.
  let game;
  Object.defineProperty(window, 'game', {
    get: () => game,
    set: (value) => (game = Object.assign(value, { paused: true })),
  });

  window.soundLog = [];
  let nodes = 0;
  const write = (...entry) =>
    window.soundLog.push(
      entry.map((value) => (typeof value === 'number' ? +value.toFixed(5) : value)),
    );
  const describe = (value) => {
    if (value === null || typeof value !== 'object') {
      return value;
    }

    return value.logName ?? value.constructor.name;
  };

  // Stands in for a sound node or one of its settings: remembers what is set, and writes down each
  // change and call.
  const recorded = (logName, target = {}) =>
    new Proxy(target, {
      get(_, key) {
        if (key === 'logName') {
          return logName;
        }

        if (typeof key === 'symbol' || key === 'then') {
          return undefined;
        }

        if (key in target) {
          return target[key];
        }

        const isSetting = ['gain', 'frequency', 'Q', 'pan', 'playbackRate', 'detune'].includes(key);
        if (isSetting) {
          return (target[key] = recorded(`${logName}.${key}`, { value: 1 }));
        }

        return (...values) => {
          write(logName, key, ...values.map(describe));
          return values[0]?.logName ? values[0] : undefined;
        };
      },
      set(_, key, value) {
        target[key] = value;
        write(logName, key, describe(value));
        return true;
      },
    });
  const buffer = (channels, length) => {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { logName: `buffer of ${length}`, getChannelData: (i) => data[i] };
  };

  window.AudioContext = class {
    sampleRate = 8000;
    destination = recorded('speaker');
    get currentTime() {
      return window.now ?? 0;
    }

    resume() {}
    createBuffer(channels, length) {
      return buffer(channels, Math.round(length));
    }

    async decodeAudioData(data) {
      return { logName: `recording of ${data.byteLength}` };
    }
  };
  for (const kind of [
    'Gain',
    'BiquadFilter',
    'Oscillator',
    'BufferSource',
    'StereoPanner',
    'Convolver',
  ]) {
    window.AudioContext.prototype[`create${kind}`] = () => recorded(`${kind} ${++nodes}`);
  }
}

/** Builds the town, plays one scene in it and returns everything there is to compare. */
async function playScene({ pick, controls: wanted }) {
  const { game } = window;
  const STEP = 1 / 300;
  const FRAME = 1 / 30;
  const SECONDS = 30;
  const PICTURES_AT = [0, 6, 13, 22]; // seconds
  const sleep = (time) => new Promise((resolve) => setTimeout(resolve, time));

  const hash = (numbers) => {
    const array = numbers.map((number) => number + 0); // 0 and -0 are the same
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    let h = 2166136261;
    for (let i = 0; i < bytes.length; i++) {
      h = Math.imul(h ^ bytes[i], 16777619);
    }

    return h >>> 0;
  };

  function describeShapes() {
    const shapes = [];
    game.scene.updateMatrixWorld(true);
    game.scene.traverse((object) => {
      const { geometry } = object;
      const entry = {
        type: object.type,
        at: hash(new Float32Array(object.matrixWorld.elements)),
        visible: object.visible,
      };
      if (geometry) {
        entry.parts = Object.entries(geometry.attributes).map(([name, part]) => [
          name,
          part.count,
          hash(part.array),
        ]);
        if (geometry.index) {
          entry.index = hash(geometry.index.array);
        }
      }

      if (object.instanceMatrix) {
        entry.copies = [object.count, hash(object.instanceMatrix.array)];
      }

      if (object.isLight) {
        entry.light = [object.color.getHex(), object.intensity];
      }

      entry.materials = [object.material ?? []]
        .flat()
        .map((material) => [
          material.type,
          material.color?.getHex(),
          material.emissive?.getHex(),
          material.roughness,
          material.metalness,
          material.opacity,
          material.transparent,
          material.side,
          material.map?.image?.width,
        ]);
      shapes.push(entry);
    });
    return shapes;
  }

  function describeMoment() {
    const { car, traffic, run } = game;
    const { position = car.p, velocity = car.v, rotation = car.q } = car; // p, v, q before 93
    const everyone = (list, placeOf) => hash(new Float64Array(list.flatMap(placeOf)));
    return {
      car: [position, velocity, rotation].flat().map((value) => +value.toFixed(9)),
      drivers: everyone(traffic.riders, (rider) => {
        const { x, z, a } = rider.obstacle ?? rider.o; // o before version 94
        return [x, z, a];
      }),
      people: everyone(traffic.people, (person) => [person.x, person.z, person.a ?? 0]),
      obstacles: everyone(car.world.obstacles, (thing) => [thing.x, thing.z, thing.a ?? 0]),
      run: [run.time, run.rough, run.walkTime, run.hits.length, run.struck, run.redLight],
    };
  }

  // From here on only this function moves time forward.
  window.requestAnimationFrame = () => 0;
  Object.assign(game.save.pick, pick);
  game.save.level = 'medium';
  window.restartChance();
  game.setup();
  window.restartChance();
  game.drive();
  for (let i = 0; i < 40; i++) {
    await sleep(50);
  } // the recordings arrive

  const texts = [document.getElementById('card').innerText];

  const pilot = wanted === 'route' ? new window.Pilot(game.sc) : null;
  const controls = Array.isArray(wanted) ? wanted : [];
  let stepNumber = 0;
  game.hook = (car, step, run) => {
    let now = controls[stepNumber];
    if (!now) {
      if (pilot) {
        pilot.update(car, step, 0.5, run.go, game.traffic);
      } else {
        Object.assign(car, {
          throttle: run.go ? 1 : 0,
          brake: run.go ? 0 : 1,
          steer: 0,
          hold: !run.go,
        });
      }

      now = controls[stepNumber] = [car.throttle, car.brake, car.steer, car.hold];
    }

    [car.throttle, car.brake, car.steer, car.hold] = now;
    stepNumber++;
  };

  game.setCam(0);
  const shapes = describeShapes();
  const moments = [];
  const pictures = [];
  const { gl } = game;
  const render = gl.render;
  for (let frame = 0; frame <= SECONDS / FRAME; frame++) {
    const second = frame * FRAME;
    const view = PICTURES_AT.findIndex((time) => Math.abs(time - second) < FRAME / 2);
    window.now = second;
    for (let i = 0; i < Math.round(FRAME / STEP); i++) {
      game.tick(STEP);
    }

    if (view < 0) {
      gl.render = () => {};
    } // drawing is slow without a graphics card

    game.draw(FRAME);
    gl.render = render;
    if (view >= 0) {
      pictures.push(gl.domElement.toDataURL('image/png'));
      game.setCam((view + 1) % 3); // behind the car, at the wheel, from above
    }

    if (frame % 15 === 0) {
      moments.push(describeMoment());
    }
  }

  shapes.push(...describeShapes());
  game.end();
  texts.push(document.getElementById('card').innerText);
  return { shapes, moments, pictures, texts, controls, sounds: window.soundLog };
}

export { fixChance, playScene };
