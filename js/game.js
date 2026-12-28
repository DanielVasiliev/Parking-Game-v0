(function () {
  'use strict';
  const T = THREE;
  const $ = (i) => document.getElementById(i);
  const { Vehicle, clamp, rot } = Physics;
  const DT = 1 / 300;
  // Each car has a scenario of its own: choosing the car chooses the job, the way there and the
  // bay.
  let sc;
  let path;
  let along;
  const SCENES = City.SCENARIOS;
  const sceneOf = (id) => SCENES.find((s) => s.cars.includes(id));

  function choose(id) {
    const s = sceneOf(id) || SCENES[0];
    if (s === sc) {
      return;
    }

    sc = s;
    path = s.path;
    along = [0];
    for (let i = 1; i < path.length; i++) {
      along.push(
        along[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
      );
    }
  }

  choose();
  // Faded, slightly yellow film look, added to the end of every material.
  T.ShaderChunk.colorspace_pars_fragment += `
    vec3 faded(vec3 c) {
      vec3 k = min(c, 1.);
      float l = dot(k, vec3(.3, .59, .11));
      k = mix(k, vec3(l) * vec3(1.085, .99, .83), .28);
      k = mix(k, k * k * (3. - 2. * k), .22);
      return k * vec3(1.012, .966, .885) * .975 + vec3(.032, .028, .021);
    }
  `;
  T.ShaderChunk.colorspace_fragment += '\ngl_FragColor.rgb = faded(gl_FragColor.rgb);';

  let save = {
    pick: { car: sc.car, weather: sc.weather, time: sc.time },
    bests: {},
    mute: false,
    level: 'auto',
  };
  try {
    const s = JSON.parse(localStorage.getItem('parking-sim') || '{}');
    save = { ...save, ...s, pick: { ...save.pick, ...s.pick } };
  } catch {}

  if (!sceneOf(save.pick.car)) {
    save.pick.car = sc.car;
  }

  choose(save.pick.car);
  const store = () => {
    try {
      localStorage.setItem('parking-sim', JSON.stringify(save));
    } catch {}
  };

  const gl = new T.WebGLRenderer({
    canvas: $('view'),
    antialias: true,
    powerPreference: 'high-performance',
  });
  gl.shadowMap.enabled = true;
  gl.toneMapping = T.CustomToneMapping;
  gl.toneMappingExposure = 1;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  // Graphics levels. "ratio" caps how many real pixels are drawn per screen pixel.
  const LEVELS = {
    auto: {
      name: 'Auto',
      note: 'Sharp, and eases off if your device slows down',
      ratio: 1.75,
      film: true,
      relief: true,
      shadow: 2048,
      sharp: 8,
      eases: true,
    },
    low: {
      name: 'Low',
      note: 'Flat surfaces and simple shadows, for older phones',
      ratio: 1,
      film: false,
      relief: false,
      shadow: 1024,
      sharp: 2,
    },
    medium: {
      name: 'Medium',
      note: 'Cracks and stones catch the light',
      ratio: 1.5,
      film: true,
      relief: true,
      shadow: 2048,
      sharp: 8,
    },
    high: {
      name: 'High',
      note: 'Full screen sharpness and the finest shadows',
      ratio: 3,
      film: true,
      relief: true,
      shadow: 4096,
      sharp: 16,
    },
  };
  let quality;
  let film;
  let tired = false; // tired: Auto has found this device too slow for the full look

  function setLevel() {
    const l = LEVELS[save.level === 'auto' && tired ? 'low' : save.level];
    const { ratio, relief, shadow, sharp } = l;
    film = l.film;
    quality = Math.min(devicePixelRatio || 1, ratio);
    Object.assign(Surface.quality, {
      relief,
      sharp: Math.min(sharp, gl.capabilities.getMaxAnisotropy()),
      shadow: Math.min(shadow, gl.capabilities.maxTextureSize),
    });
  }

  if (!LEVELS[save.level]) {
    save.level = 'auto';
  }

  setLevel();
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.12, 900);
  const pmrem = new T.PMREMGenerator(gl);
  let crunch = 0;
  let rattle = 0;
  let busy = false;
  let world;
  let city;
  let car;
  let model;
  let others;
  let env;
  let run;
  let mode = 'menu';
  let cam = 0;
  let clock = 0;
  let camYaw = 0;
  let shine;
  let camPos = new T.Vector3();
  let built = '';
  let traffic;
  let crowd;
  let smoke;
  let papers;
  let sills;
  let water;
  let guide;
  let temper;
  let habit;
  let peal;
  const skids = (() => {
    const N = 700;
    const g = new T.BufferGeometry();
    const p = new Float32Array(N * 12);
    const i = [];
    for (let k = 0; k < N; k++) {
      i.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2);
    }

    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setIndex(i);
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: '#15120f',
        transparent: true,
        opacity: 0.34,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
    return { N, p, g, at: 0, last: [] };
  })();

  function size() {
    if (busy) {
      return;
    }

    const w = innerWidth;
    const h = innerHeight;
    gl.setPixelRatio(quality);
    gl.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 66 : 50;
    camera.updateProjectionMatrix();
  }

  addEventListener('resize', size);
  size();

  // (Re)builds the street when the conditions change, and puts the car at the light. It can stop
  // between two steps, and then says how far it has come.
  let paint = []; // materials of towns that are gone

  function* rebuild() {
    const p = save.pick;
    const key = p.weather + p.time + save.level + tired;
    choose(p.car);
    city?.loose?.free();
    city = City.makeCity(sc.city, WEATHER[p.weather]);
    if (key !== built || world?.used) {
      if (world) {
        scene.remove(world.root);
        paint.push(world.dispose());
        env?.dispose();
        shine?.dispose();
      }

      world = null;
      built = '';
      yield 0;
      world = yield* World.steps(city, WEATHER[p.weather], TIMES[p.time], p.weather);
      built = key;
      scene.add(world.root);
      yield 0.97;
      scene.fog = new T.FogExp2(world.haze, world.density);
      scene.background = world.haze;
      const sky = new T.Scene();
      const d = new T.Mesh(world.dome.geometry, world.dome.material);
      sky.add(d);
      {
        // what shines also mirrors the street: houses around, stones below
        const wall = new T.CylinderGeometry(10, 10, 9, 24, 3, true);
        const c = [];
        const P = wall.attributes.position;
        const tone = new T.Color();
        for (let i = 0; i < P.count; i++) {
          const k = Math.round(Math.atan2(P.getX(i), P.getZ(i)) * 3.8);
          tone
            .set(['#c79a62', '#b5745c', '#8d7355', '#d6c8a6', '#5d4c3a'][((k % 5) + 5) % 5])
            .multiplyScalar(world.dark ? 0.05 : P.getY(i) < -1 ? 0.28 : 0.5);
          c.push(tone.r, tone.g, tone.b);
        }

        wall.setAttribute('color', new T.Float32BufferAttribute(c, 3));
        const floor = new T.Mesh(
          new T.CircleGeometry(10.5, 24).rotateX(-Math.PI / 2).translate(0, -1.2, 0),
          new T.MeshBasicMaterial({
            color: world.dark ? '#0b0c10' : p.weather === 'snow' ? '#c9ced4' : '#5b564e',
            toneMapped: false,
          }),
        );
        sky.add(
          new T.Mesh(
            wall,
            new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false }),
          ),
          floor,
        );
      }

      shine = Shine.picture(pmrem, {
        dome: world.dome,
        clear: p.weather === 'clear' ? 1 : p.weather === 'snow' ? 0.2 : 0,
        dark: world.dark,
        wet: p.weather === 'rain',
        snow: p.weather === 'snow',
      });
      env = pmrem.fromScene(sky, 0.03, 1, 1000);
      scene.environment = env.texture;
      if (!others) {
        others = CarModel.parked(sc.city.parked, CARS, city);
        scene.add(others);
      }
    }

    if (guide) {
      yield 0.98;
    }

    world.mark(sc.bay);
    Crash.start(city);
    world.renew(city);
    others.follow(city, true);
    others.clear();
    world.entries.close();
    city.doors = world.doors;
    if (crowd) {
      scene.remove(crowd.root);
      crowd.dispose();
    }

    traffic = new Traffic.Traffic(city, CARS);
    if (world.dark) {
      traffic.people = traffic.people.filter((p) => !p.day);
    }

    crowd = Crowd.view(traffic, city, world.dark);
    scene.add(crowd.root);
    sills?.dispose();
    sills = Sills.view(scene, city, world.sills, {
      wet: p.weather === 'rain' || p.weather === 'snow',
      dark: world.dark,
    });
    if (smoke) {
      scene.remove(smoke.points);
      smoke.dispose();
    }

    smoke = Exhaust.make(p.weather, world.haze, world.dark);
    scene.add(smoke.points);
    if (papers) {
      scene.remove(papers.mesh);
      papers.dispose();
    }

    papers = Papers.make(city, sc.path, Object.values(sc.city.traffic.lines), p.weather);
    scene.add(papers.mesh);
    if (water) {
      scene.remove(water.points);
      water.dispose();
    }

    water = Splash.make(world, city);
    scene.add(water.points);
    if (guide) {
      scene.remove(guide.mesh);
      guide.dispose();
    }

    guide = Guide.make(city, sc, along, p.weather === 'snow' ? '#c9771e' : undefined);
    scene.add(guide.mesh);
    if (model) {
      scene.remove(model.root);
    }

    car = new Vehicle(CARS[p.car], city, sc.start.x, sc.start.z, sc.start.heading);
    car.cargo = window.Cargo ? Cargo.make(car.spec) : null;
    model = CarModel.player(CARS[p.car]);
    model.lights = world.dark || p.weather === 'fog' || p.weather === 'rain';
    scene.add(model.root);
    if (model.lights) {
      model.mats.head.emissiveIntensity = 2.2;
      if (world.dark) {
        for (const x of car.spec.single ? [0] : [-1, 1]) {
          const l = new T.SpotLight('#ffe2a8', x ? 60 : 95, 38, x ? 0.5 : 0.58, 0.7, 1.5);
          l.position.set(x * car.spec.width * 0.32, x ? 0.62 : 0.775, x ? -1.1 : -1.75);
          l.target.position.set(x * 0.9, -0.5, -14);
          model.body.add(l, l.target);
        }
      }
    }

    skids.p.fill(0);
    skids.g.attributes.position.needsUpdate = true;
    skids.last = [];
    peal = new Bells.Peal(sc.city);
    if (world.bell) {
      world.bell.quaternion.identity();
    }

    run = {
      time: 0,
      wait: 0,
      green: 4.2 + Math.random() * 1.4,
      scared: 0,
      struck: 0,
      go: false,
      redLight: false,
      hits: [],
      rough: 0,
      walkTime: 0,
      finished: false,
      launched: false,
      lost: false,
    };
    $('tyres').classList.toggle('three', !!car.spec.single);
    input.steer = input.gas = input.brake = 0;
    release();
    gear('D');
    camYaw = car.heading;
    camPos.set(0, 0, 0);
    world.signal('red');
    applyCam();
    habit = new Signals.Habit(
      Object.assign(new Traffic.Line(sc.path), { meets: sc.city.traffic.meets }),
    );
    temper = new Temper(p.weather !== 'rain' && p.weather !== 'snow');
    model.update(car, 0, 'D', temper);
    Shine.reflect(scene, shine.texture);
    hud();
  }

  function setup() {
    for (const _ of rebuild()) {
    }

    for (const drop of paint.splice(0)) {
      drop();
    }
  }

  // The same in small bites with a loading bar, so that the page never stands still. Whoever asks
  // again meanwhile starts it over with the new choice; what was to come next still comes.
  let turn = 0;
  let after = null;
  const pause = () =>
    new Promise((r) => {
      if (document.hidden) {
        return setTimeout(r);
      }

      requestAnimationFrame(() => setTimeout(r));
    });

  async function change(then) {
    after = then;
    busy = true;
    const mine = ++turn;
    const bar = $('busy');
    const fill = bar.querySelector('i');
    let t = performance.now();
    let shown = 0;
    for (const k of rebuild()) {
      if (k !== undefined && performance.now() - t > 28) {
        bar.hidden = false;
        shown = Math.max(shown, k);
        fill.style.transform = `scaleX(${shown * 0.9})`;
        await pause();
        if (mine !== turn) {
          return;
        }

        t = performance.now();
      }
    }

    if (!bar.hidden) {
      fill.style.transform = 'scaleX(.92)';
      await pause();
      if (mine !== turn) {
        return;
      }

      world.update(clock, 0, P, camera.position);
      try {
        await Promise.race([
          gl.compileAsync(scene, camera),
          new Promise((r) => setTimeout(r, 6000)),
        ]);
      } catch (e) {
        console.warn('Shaders come later', e);
      }

      if (mine !== turn) {
        return;
      }

      fill.style.transform = 'scaleX(1)';
    }

    busy = false;
    size();
    const next = after;
    after = null;
    next?.();
    draw(0.001);
    for (const drop of paint.splice(0)) {
      drop();
    }

    frames = 0;
    last = performance.now();
    bar.hidden = true;
  }

  // ---------- controls
  const input = { gas: 0, brake: 0, steer: 0, gear: 'D' };
  const press = { gas: new Map(), brake: new Map() };
  const keys = new Set();
  let grab = null;

  function release() {
    keys.clear();
    hoot(false);
    for (const k in press) {
      press[k].clear();
      $(k).classList.remove('on');
    }

    grab = null;
  }

  for (const id of ['gas', 'brake']) {
    const b = $(id);
    const force = (e) => {
      const r = b.getBoundingClientRect();
      return clamp(1.15 - ((e.clientY - r.top) / r.height) * 0.75, 0.45, 1);
    }; // press higher for more

    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press[id].set(e.pointerId, force(e));
      b.classList.add('on');
    });
    b.addEventListener('pointermove', (e) => {
      if (press[id].has(e.pointerId)) {
        press[id].set(e.pointerId, force(e));
      }
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      b.addEventListener(t, (e) => {
        press[id].delete(e.pointerId);
        if (!press[id].size) {
          b.classList.remove('on');
        }
      });
    }
  }

  const W = $('wheel');
  const angle = (e) => {
    const r = W.getBoundingClientRect();
    return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2);
  };

  W.addEventListener('pointerdown', (e) => {
    if (grab) {
      return;
    }

    e.preventDefault();
    W.setPointerCapture(e.pointerId);
    grab = { id: e.pointerId, a: angle(e) };
  });
  W.addEventListener('pointermove', (e) => {
    if (grab?.id !== e.pointerId) {
      return;
    }

    const a = angle(e);
    let d = a - grab.a;
    d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    grab.a = a;
    input.steer = clamp(input.steer + d / ((car.spec.lockTurns * 0.62 * Math.PI) / 180), -1, 1);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    W.addEventListener(t, (e) => {
      if (grab?.id === e.pointerId) {
        grab = null;
      }
    });
  }

  // The horn sounds while it is held, and the street hears it again every second.
  let horn = 0;
  const hoot = (on) => {
    if (on ? mode !== 'drive' : !horn) {
      return;
    }

    $('horn').classList.toggle('on', on);
    if (on) {
      if (!horn) {
        horn = 1e-6;
        traffic.honk(car);
        Sound.hoot(car.spec.id || save.pick.car);
      }
    } else {
      horn = 0;
      Sound.hoot();
    }
  };

  $('horn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    $('horn').setPointerCapture(e.pointerId);
    hoot(true);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    $('horn').addEventListener(t, () => hoot(false));
  }

  addEventListener('contextmenu', (e) => e.preventDefault());
  const MAP = {
    ArrowUp: 'gas',
    w: 'gas',
    ArrowDown: 'brake',
    s: 'brake',
    ' ': 'brake',
    ArrowLeft: 'l',
    a: 'l',
    ArrowRight: 'r',
    d: 'r',
  };
  const key = (e) => MAP[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  addEventListener('keydown', (e) => {
    if (mode !== 'drive' || e.ctrlKey || e.metaKey) {
      return;
    }

    if (!$('chart').hidden || e.key === 'm') {
      if (!e.repeat && (e.key === 'm' || e.key === 'Escape')) {
        unfold($('chart').hidden);
      }

      return;
    }

    if (key(e)) {
      e.preventDefault();
      keys.add(key(e));
    } else if (!e.repeat) {
      if (e.key === 'r') {
        gear(input.gear === 'R' ? 'D' : 'R');
      }

      if (e.key === 'p') {
        gear('P');
      }

      if (e.key === 'c') {
        nextCam();
      }

      if (e.key === 'g') {
        temper.show(car, traffic);
      }

      if (e.key === 'h') {
        hoot(true);
      }
    }
  });
  addEventListener('keyup', (e) => {
    keys.delete(key(e));
    if (e.key === 'h' || e.key === 'H') {
      hoot(false);
    }
  });
  addEventListener('blur', release);

  function gear(g) {
    if (g === 'P') {
      if (mode !== 'drive') {
        return;
      }

      if (Math.abs(car.speed) > 0.3) {
        toast('Stop first, then choose P');
        return;
      }

      if (!Score.bayError(car, sc.bay).near) {
        toast('You are not in the bay yet');
        return;
      }

      run.finished = true;
      end();
      return;
    }

    if (!car.select(g === 'R' ? -1 : 1)) {
      toast('Slow down to 10 km/h first');
      return;
    }

    input.gear = g;
    for (const b of $('gears').children) {
      b.classList.toggle('on', b.dataset.g === g);
    }
  }

  $('gears').onclick = (e) => {
    const g = e.target.dataset.g;
    if (g) {
      gear(g);
    }
  };

  let toastEnd = 0;

  function toast(t, s = 2.4) {
    $('toast').textContent = t;
    $('toast').hidden = false;
    toastEnd = clock + s;
  }

  const nextCam = () => {
    cam = (cam + 1) % 3;
    applyCam();
  };

  const applyCam = () => {
    model.cockpit(cam === 1);
  };

  $('cam').onclick = nextCam;
  $('hand').onclick = () => {
    if (mode === 'drive') {
      temper.show(car, traffic);
    }
  };

  $('mute').onclick = () => {
    save.mute = !save.mute;
    store();
    mute();
  };

  const mute = () => {
    Sound.on = !save.mute;
    $('wave').style.display = save.mute ? 'none' : '';
  };

  mute();
  // The map: time stands still while it is open.
  const chart = new Chart($('chart').querySelector('canvas'));
  const unfold = (open) => {
    if (open && (mode !== 'drive' || busy)) {
      return;
    }

    $('chart').hidden = !open;
    release();
    if (open) {
      Sound.quiet();
      chart.show(city, sc, car);
    }
  };

  $('map').onclick = () => unfold(true);
  $('chart').querySelector('button').onclick = () => unfold(false);
  addEventListener('resize', () => {
    if (!$('chart').hidden) {
      chart.show(city, sc, car);
    }
  });
  $('menu').onclick = () => {
    if (run.launched) {
      change();
    }

    menu();
  };

  // ---------- one physics step
  const progress = (x, z) => {
    let best = 1e9;
    let s = 0;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1];
      const [c, d] = path[i];
      const l = along[i] - along[i - 1];
      const t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / (l * l), 0, 1);
      const q = Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t);
      if (q < best) {
        best = q;
        s = along[i - 1] + l * t;
      }
    }

    return s;
  };

  function step() {
    const hook = window.game.hook;
    if (hook) {
      hook(car, DT, run);
    } else {
      const max = (m) => (m.size ? Math.max(...m.values()) : 0);
      const g = keys.has('gas') ? 0.85 : max(press.gas);
      const b = keys.has('brake') ? 0.8 : max(press.brake);
      const k = keys.has('r') - keys.has('l');
      input.gas += clamp(g - input.gas, -DT * 7, DT * 3);
      input.brake += clamp(b - input.brake, -DT * 9, DT * 4.5);
      if (k) {
        input.steer = clamp(
          input.steer + k * DT * (1.7 - Math.min(0.9, Math.abs(car.speed) * 0.06)),
          -1,
          1,
        );
      } else if (!grab) {
        input.steer -=
          clamp(input.steer, -1, 1) * Math.min(1, DT * Math.min(4, Math.abs(car.speed) * 0.9));
      } // the wheels straighten as the car rolls

      car.throttle = input.gas;
      car.brake = input.brake;
      car.steer = input.steer;
      if (input.gas > 0.05 && car.hold) {
        car.hold = false;
        run.launched = true;
      }
    }

    const n = car.hits.length;
    const was = Math.abs(car.speed);
    car.step(DT);
    traffic.step(DT, car, run);
    run.scared = traffic.scared;
    if (run.go && traffic.ownGreen !== run.lamp) {
      run.lamp = traffic.ownGreen;
      world.signal(run.lamp ? 'green' : 'red');
    }

    run.struck = traffic.struck;
    temper.honks = horn > 0;
    temper.step(DT, car);
    if (horn && (horn += DT) > 1) {
      horn = 1e-6;
      traffic.honk(car);
    }

    // Scares, knocks and a red light are not announced while driving: they count, and the card at
    // the end tells.
    for (const e of traffic.events.splice(0)) {
      if (e.type === 'horn') {
        Sound.horn(e);
      } else if (e.type === 'yell') {
        Sound.say(e.mood, Crowd.sex(e.look), e);
      } else if (e.type === 'clink') {
        Sound.clink(e);
      } else if (e.type === 'whistle') {
        Sound.whistle(e);
      } else if (e.type === 'railhorn') {
        Sound.railhorn(e);
      } else if (e.type === 'chant') {
        Sound.chant(e, e.many ? null : Crowd.sex(e.look));
      } else if (e.type === 'ticket') {
        others.ticket(e.o);
      } else if (e.type === 'struck') {
        Sound.knock(e.speed * 0.6);
        try {
          navigator.vibrate?.(60);
        } catch {}
      }
    }

    if (car.cargo) {
      if (car.cargo.lost) {
        run.lost = true;
      }

      const k = car.cargo.knock;
      if (k > 0.5 && clock - rattle > 0.14) {
        rattle = clock;
        Sound.bump(Math.min(0.7, k * 0.22), 0);
      }

      if (clock !== rattle) {
        car.cargo.knock *= 0.8;
      }
    }

    if (city.loose?.noise) {
      if (clock - crunch > 0.16) {
        crunch = clock;
        Sound.knock(city.loose.noise.power);
      }

      city.loose.noise = null;
    }

    for (let i = n; i < car.hits.length; i++) {
      const h = car.hits[i];
      const last = run.hits.at(-1);
      Sound.knock(h.speed);
      if (was < 0.4) {
        continue;
      }

      traffic.gasp(car.p[0], car.p[2], h.speed);
      try {
        navigator.vibrate?.(40);
      } catch {}

      if (!last || clock - last.t > 0.7) {
        run.hits.push({ ...h, t: clock });
      } else {
        last.speed = Math.max(last.speed, h.speed);
        last.t = clock;
      }
    }

    if (run.go) {
      run.time += DT;
    }

    if (Math.hypot(car.accel[0], car.accel[2]) > 4.5 && clock - (run.hits.at(-1)?.t ?? -9) > 0.5) {
      run.rough += DT;
    }

    if (!run.go) {
      run.wait += DT;
      if (run.wait > run.green) {
        run.go = true;
        world.signal('green');
        toast('Green. Off you go');
      } else if (!run.redLight && Math.min(...car.corners().map((c) => c[1])) < sc.stopLine - 0.3) {
        run.redLight = true;
      }
    }

    if (car.wheels.some((w) => w.surface === 'pavement')) {
      run.walkTime += DT;
    }

    if (run.time > sc.limit) {
      end();
    }
  }

  function marks() {
    car.wheels.forEach((w, i) => {
      const b = w.ground ? city.bump(w.px, w.pz) : 0;
      const fast = Math.abs(car.speed);
      if (b !== (w.bump || 0) && fast > 0.8) {
        const hard = Math.min(1, fast / 11);
        if (b === 1) {
          Sound.bump(0.12 + 0.3 * hard, i % 2 ? 1 : -1, true);
        } else if (b > 1) {
          Sound.bump(0.1 + 0.35 * hard, i % 2 ? 1 : -1);
        } else if (w.bump > 1) {
          Sound.bump(0.25 + 0.75 * hard, i % 2 ? 1 : -1);
          try {
            navigator.vibrate?.(18);
          } catch {}
        }
      }

      w.bump = b;
      const on = w.ground && w.slip > 1.7 && w.N > 200;
      const s = Math.sin(car.heading);
      const c = Math.cos(car.heading);
      const y = city.smooth(w.px, w.pz) + 0.04;
      const h = car.spec.width * 0.045;
      const now = [w.px - c * h, y, w.pz - s * h, w.px + c * h, y, w.pz + s * h];
      if (on && skids.last[i]) {
        skids.p.set([...skids.last[i], ...now], skids.at * 12);
        skids.at = (skids.at + 1) % skids.N;
        skids.g.attributes.position.needsUpdate = true;
      }

      skids.last[i] = on ? now : null;
    });
  }

  // ---------- camera
  const P = new T.Vector3();
  const Q = new T.Vector3();
  const shake = new T.Vector3();

  function look(dt) {
    const s = car.spec;
    const bay = Score.bayError(car, sc.bay);
    const tall = innerWidth < innerHeight;
    P.set(...car.p);
    if (mode === 'menu') {
      const a = car.heading + 2.62 + Math.sin(clock * 0.12) * 0.16;
      const d = tall ? 5.6 : 5.4;
      camera.position.set(
        P.x + Math.sin(a) * -d * 0.62,
        P.y + 0.75,
        P.z - Math.cos(a) * -d - 9.6 * 0,
      );
      camera.position.set(P.x - 1.9, P.y + 0.55, P.z + 5.3);
      camera.position.x += Math.sin(clock * 0.15) * 0.25;
      camera.lookAt(P.x + (tall ? 0.1 : -1.6), P.y + (tall ? -0.35 : 0.75), P.z - 6);
      return;
    }

    if (cam === 1) {
      // from the driver's seat, moving with the springs
      const q = new T.Quaternion(...car.q);
      const eye = new T.Vector3(model.side, s.height * 0.83 - s.cgHeight, model.eye)
        .add(shake.copy(model.nod || shake.set(0, 0, 0)).multiplyScalar(0.8))
        .applyQuaternion(q);
      camera.position.copy(P).add(eye);
      const back = input.gear === 'R';
      const j = model.jolt;
      Q.set(
        (back ? 0.1 : clamp(car.steer, -1, 1) * 0.55) + j.look.x * 0.6,
        (back ? -0.35 : -0.13) - (j.ahead.x * 0.3 + j.nod.x * 0.45) * (back ? -1 : 1),
        back ? 1 : -1,
      ).applyQuaternion(q);
      camera.up.set(j.side.x * 0.3 + j.tilt.x * 0.4, 1, 0).applyQuaternion(q);
      camera.lookAt(Q.add(camera.position));
      camera.up.set(0, 1, 0);
      return;
    }

    let d = car.heading - camYaw;
    d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    camYaw += d * Math.min(1, dt * (2.2 + Math.abs(car.speed) * 0.35));
    const high = cam === 2;
    const near = bay.near || Math.hypot(P.x - sc.bay.x, P.z - sc.bay.z) < 9;
    const back = high ? 4.4 : tall ? 6 : 5.4;
    const up = high ? 9.5 : near ? 4 : 2.25;
    let dist = back;
    const sx = Math.sin(camYaw);
    const cz = Math.cos(camYaw);
    const blocked = (r) =>
      city.inside(P.x - sx * r + cz * 0.35, P.z + cz * r + sx * 0.35) ||
      city.inside(P.x - sx * r - cz * 0.35, P.z + cz * r - sx * 0.35);
    if (!high) {
      for (let r = 1.6; r <= back; r += 0.25) {
        if (blocked(r)) {
          dist = r - 0.3;
          break;
        }
      }
    }

    const lift = up + (back - dist) * 0.55;
    Q.set(
      P.x - sx * dist,
      Math.max(P.y + lift - s.cgHeight, city.smooth(P.x - sx * dist, P.z + cz * dist) + 1),
      P.z + cz * dist,
    );
    if (!camPos.lengthSq()) {
      camPos.copy(Q);
    }

    camPos.lerp(Q, Math.min(1, dt * 7));
    camera.position.copy(camPos);
    const f = high ? 1.6 : 3.2;
    camera.lookAt(P.x + sx * f, P.y + (high ? 0 : tall ? -0.2 : 0.5), P.z - cz * f);
  }

  // ---------- instruments
  function hud() {
    $('turn').classList.toggle('off', run.go);
    const bay = Score.bayError(car, sc.bay);
    const ready = bay.near && Math.abs(car.speed) < 0.3;
    $('gears').children[0].classList.toggle('call', ready);
    if (ready && !run.told && run.go) {
      run.told = true;
      toast('Tap P when you are happy with it', 4);
    }

    world.bayMat.color.set(bay.inside && bay.angle < 6 ? '#b9f0a0' : '#ffe08a');
    world.fillMat.opacity = 0.12 + 0.06 * Math.sin(clock * 3);
    $('clock').textContent = run.time.toFixed(1);
    $('kmh').textContent = Math.round(Math.abs(car.speed) * 3.6);
    $('gear').textContent = input.gear === 'R' ? 'R' : car.gear + 1;
    $('rev').setAttribute(
      'stroke-dasharray',
      `${clamp((car.rpm / car.spec.engine.redline) * 100, 0, 100).toFixed(0)} 100`,
    );
    car.wheels.forEach((w, i) => {
      const u = clamp(w.used, 0, 1);
      $('tyres').children[i].style.background = !w.ground
        ? '#fff2'
        : u > 0.96
          ? '#e2553b'
          : u > 0.65
            ? '#e9c46a'
            : '#8ba86f';
    });
    $('rim').setAttribute(
      'transform',
      `rotate(${(car.steer * car.spec.lockTurns * 0.62).toFixed(1)})`,
    );
    W.setAttribute('aria-valuenow', Math.round(car.steer * 100));
    if (clock > toastEnd) {
      $('toast').hidden = true;
    }
  }

  // ---------- screens
  const show = (bar, sheet) => {
    $('bar').hidden = $('controls').hidden = !bar;
    $('sheet').hidden = !sheet;
  };

  // Your best run with this car, weather and time of day, and your best of all when that was in
  // other conditions.
  function bests() {
    const p = save.pick;
    const here = Bests.get(save, sc, p);
    const top = Bests.top(save, sc);
    if (!top) {
      return '';
    }

    const run = (r) => `${r.score} in ${r.time.toFixed(1)} s`;
    const t = top.pick;
    const same = t.car === p.car && t.weather === p.weather && t.time === p.time;
    const where =
      CARS[t.car] && WEATHER[t.weather] && TIMES[t.time]
        ? ` (${[CARS[t.car], TIMES[t.time], WEATHER[t.weather]].map((o) => o.name.toLowerCase()).join(', ')})`
        : '';
    return `<p class="note best">${here ? `Your best with this setup: ${run(here)}${same ? ', your best of all' : ''}` : 'No score with this setup yet'}${same ? '' : `<br>Best of all: ${run(top)}${where}`}</p>`;
  }

  function menu() {
    choose(save.pick.car);
    mode = 'menu';
    Sound.quiet();
    show(false, true);
    $('toast').hidden = true;
    const p = { ...save.pick, level: save.level };
    const group = (name, title, all, ids) =>
      `<fieldset><legend>${title}</legend><div class="opts">${ids.map((i) => `<button data-set="${name}" data-v="${i}" class="${p[name] === i ? 'on' : ''}" aria-pressed="${p[name] === i}">${all[i].name}</button>`).join('')}</div>${all[p[name]].note ? `<p class="note">${all[p[name]].note}</p>` : ''}</fieldset>`;
    $('card').innerHTML =
      `<p class="version">Version ${window.VERSION || '?'}${Crash.ready ? '' : ', simple crashes'}</p><h1>${sc.title}</h1><p>${sc.brief}</p>${group(
        'car',
        'Car',
        CARS,
        SCENES.flatMap((s) => s.cars),
      )}${group('time', 'Time of day', TIMES, Object.keys(TIMES))}${group('weather', 'Weather', WEATHER, Object.keys(WEATHER))}${group('level', 'Graphics', LEVELS, Object.keys(LEVELS))}<div class="acts">${Leaderboard.on(sc.id) ? '<button data-do="top">Top 10</button>' : ''}<button class="go" data-do="drive">Drive</button></div>${bests()}<p class="credit">Small car: <a href="https://sketchfab.com/3d-models/fiat-500-1970-model-213cd126fcd744809fb7996eb88366f5" target="_blank" rel="noopener">3D model by Parsa Farvadian</a>, simplified, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Voices: <a href="https://mlcommons.org/en/multilingual-spoken-words" target="_blank" rel="noopener">Multilingual Spoken Words Corpus</a>, MLCommons, cut to single words, CC BY 4.0, and <a href="https://github.com/fredbuhl/emogator" target="_blank" rel="noopener">EmoGator</a> by Fred Buhl, Apache 2.0</p>`;
  }

  function drive() {
    setup();
    go();
  }

  function go() {
    mode = 'drive';
    Leaderboard.start(sc.id);
    Sound.start();
    Sound.learn(city.def.tongue);
    show(true, false);
    toast(
      innerWidth < innerHeight
        ? 'Press higher on a pedal for more'
        : 'Arrow keys drive. R reverse, P park, C camera, M map',
      4,
    );
    $('sheet').hidden = true;
  }

  function end() {
    mode = 'over';
    Sound.quiet();
    $('toast').hidden = true;
    const r = Score.score(run, car, sc);
    const best = Bests.add(save, sc, save.pick, { score: r.total, time: run.time });
    if (best.fresh) {
      store();
    }

    const row = (n, k, m) =>
      `<div class="row"><span>${n}</span><u><i style="width:${(r.parts[k] / m) * 100}%"></i></u><span>${r.parts[k]}/${m}</span></div>`;
    $('card').innerHTML =
      `<div id="total">${r.total}<small> / 100</small></div><p>${run.time > sc.limit ? 'Out of time. ' : ''}${r.notes.length ? r.notes.join('. ') + '.' : 'Clean drive, tidy parking.'}</p><p class="best">${best.overall ? 'Your best of all.' : best.fresh ? 'Your best with this car, time of day and weather.' : best.before ? `Your best with this setup: ${best.before.score} in ${best.before.time.toFixed(1)} s.` : ''}</p>${row('Parking', 'park', 40)}${row('Clean drive', 'clean', 30)}${row('Time', 'time', 20)}${row('Smoothness', 'smooth', 10)}<p class="note">${run.time.toFixed(1)} s from green. Full time points under ${sc.par} s.</p><div class="acts"><button data-do="menu">Change setup</button><button class="go" data-do="drive">Again</button></div>`;
    Leaderboard.offer($('card'), sc.id, {
      total: r.total,
      parts: r.parts,
      time: run.time,
      car: save.pick.car,
      weather: save.pick.weather,
      light: save.pick.time,
    });
    show(false, true);
    window.game.result = r;
  }

  $('card').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) {
      return;
    }

    if (b.dataset.set) {
      if (b.dataset.set === 'level') {
        save.level = b.dataset.v;
        setLevel();
      } else {
        save.pick[b.dataset.set] = b.dataset.v;
      }

      store();
      menu();
      change();
    } else if (b.dataset.do === 'menu') {
      Leaderboard.leave(() => {
        menu();
        change();
      });
    } else if (b.dataset.do === 'top') {
      Leaderboard.show($('card'), sc.id, sc.title);
    } else {
      Sound.start();
      Leaderboard.leave(() => change(go));
    }
  });

  // ---------- main loop
  let last = 0;
  let acc = 0;
  let slow = 0;
  let frames = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    if (window.game.paused || busy || !$('chart').hidden) {
      last = now;
      return;
    } // the old picture stays while the town is being rebuilt

    const real = (now - last) / 1000;
    const dt = Math.min(0.05, real);
    last = now;
    tick(dt);
    draw(dt);
    if (document.visibilityState === 'visible' && ++frames > 20) {
      slow = slow * 0.95 + real * 0.05;
      if (LEVELS[save.level].eases && frames > 90 && slow > 0.027 && !tired) {
        if (quality > 0.8) {
          quality *= 0.82;
        } else {
          tired = true;
          setLevel();
        }

        frames = 0;
        size();
      }
    }
  }

  function tick(dt) {
    clock += dt;
    if (mode === 'drive') {
      acc += dt;
      while (acc >= DT && mode === 'drive') {
        step();
        acc -= DT;
      }

      marks();
      if (mode === 'drive') {
        Sound.listen(camera);
        Sound.update(car, save.pick.weather === 'rain', cam === 1);
        Sound.train(traffic.rail?.heard());
        Sound.bells(peal.step(dt, car.p[0], car.p[2]));
        if (world.bell) {
          world.bell.quaternion.setFromAxisAngle(world.bell.userData.axis, peal.angle);
        }
      }
    }
  }

  // Wheels that go through puddles, the player's and everybody else's.
  function puddles(dt) {
    for (const w of car.wheels) {
      if (w.ground) {
        const hit = water.wheel(
          dt,
          { x: w.px, z: w.pz, vx: car.v[0], vz: car.v[2] },
          (w.water ??= {}),
          clock,
        );
        if (hit) {
          Sound.splash(hit);
        }
      }
    }

    for (const a of traffic.riders) {
      if (a.spec && !a.gone && !a.o.pose && a.v > 0.3) {
        const s = Math.sin(a.o.a);
        const c = Math.cos(a.o.a);
        a.water ??= [{}, {}, {}, {}];
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].forEach(([i, j], k) => {
          const x = (i * a.spec.track) / 2;
          const z = (j * a.spec.wheelbase) / 2;
          water.wheel(
            dt,
            { x: a.o.x + x * c - z * s, z: a.o.z + x * s + z * c, vx: s * a.v, vz: -c * a.v },
            a.water[k],
            clock,
          );
        });
      }
    }

    water.update(dt, gl);
  }

  // Whoever moves the air: cars, not bicycles.
  const windy = () => [
    {
      x: car.p[0],
      z: car.p[2],
      vx: car.v[0],
      vz: car.v[2],
      hx: car.spec.width / 2,
      hz: car.spec.length / 2,
    },
    ...traffic.riders
      .filter((a) => a.spec && !a.gone && a.v > 1)
      .map((a) => ({
        x: a.o.x,
        z: a.o.z,
        vx: Math.sin(a.o.a) * a.v,
        vz: -Math.cos(a.o.a) * a.v,
        hx: a.o.hx,
        hz: a.o.hz,
      })),
  ];

  // Every car with its engine running smokes a little, more when it pulls.
  function fumes() {
    const list = [];
    const add = (s, x, y, z, a, v, work, keep) => {
      const [px, py, pz] = CarModel.pipe(s);
      const n = Math.sin(a);
      const c = Math.cos(a);
      list.push({
        p: [x + px * c - pz * n, y + py, z + px * n + pz * c],
        back: [-n, c],
        v,
        work,
        keep,
      });
    };

    const r = car.p;
    add(
      car.spec,
      r[0],
      city.ground(r[0], r[2]),
      r[2],
      car.heading,
      [car.v[0], car.v[2]],
      Math.min(1, car.throttle * 0.85 + Math.max(0, car.rpm - 1200) / 9000),
      smoke,
    );
    for (const a of traffic.riders) {
      if (a.spec && !a.gone) {
        const w = Math.min(1, Math.max(0, (a.v - (a.smoked ?? a.v)) * 40));
        a.smoked = a.v;
        a.pull = (a.pull || 0) + (w - (a.pull || 0)) * 0.1;
        add(
          a.spec,
          a.o.x,
          city.ground(a.o.x, a.o.z),
          a.o.z,
          a.o.a,
          [Math.sin(a.o.a) * a.v, -Math.cos(a.o.a) * a.v],
          a.pull,
          a,
        );
      }
    }

    return list;
  }

  // Soft leaf edges leave holes in the picture's alpha, through which the page would shine. Close
  // them.
  function solid() {
    const c = gl.getContext();
    c.colorMask(false, false, false, true);
    c.clearColor(0, 0, 0, 1);
    c.clear(c.COLOR_BUFFER_BIT);
    c.colorMask(true, true, true, true);
  }

  function draw(dt) {
    CarModel.tick(dt, save.pick.weather);
    smoke.update(dt, fumes(), camera.position, gl);
    puddles(dt);
    papers.update(dt, windy());
    model.update(car, dt, input.gear, temper);
    if (model.signal(dt, mode === 'drive' ? habit.step(dt, car) : 0)) {
      Sound.relay((model.lamp = !model.lamp));
    }

    others.follow(city);
    others.show(world.sees, camera.position);
    crowd.update(dt, camera.position, world.sees);
    world.entries.update(traffic.errands.places);
    sills.update(dt, car, mode === 'drive');
    look(dt);
    tails();
    world.update(clock, dt, P, camera.position);
    world.rail?.update(traffic.rail, dt, camera.position);
    guide.update(
      dt,
      progress(car.p[0], car.p[2]),
      car.p,
      mode === 'drive',
      world.dark ? 0.52 : 0.72,
    );
    if (mode === 'drive') {
      hud();
    }

    gl.render(scene, camera);
    solid();
    finish();
  }

  // The tail lights of the player's car on wet stones.
  const rear = new T.Vector3();
  const tails = () => {
    const u = Surface.uniforms;
    const on = model.mats.tail.emissiveIntensity;
    const back = rear.set(0, 0, 1).applyQuaternion(model.root.quaternion);
    const seen = Math.max(
      0,
      Math.min(
        1,
        (back.x * (camera.position.x - car.p[0]) + back.z * (camera.position.z - car.p[2])) / 2,
      ),
    );
    rear
      .set(0, 0.55 - car.spec.cgHeight, car.spec.length * 0.42)
      .applyQuaternion(model.root.quaternion)
      .add(model.root.position);
    u.uLamps.value[7].set(
      rear.x,
      rear.y,
      rear.z,
      world.dark && save.pick.weather === 'rain' ? Math.min(0.6, on * 0.35) * seen : 0,
    );
    u.uTint.value[7].setRGB(1, 0.1, 0.05);
  };

  const finish = () => {
    if (film) {
      Film.finish(
        gl,
        ...(world.dark
          ? [0.3, 0.3, 0.76]
          : save.pick.weather === 'snow'
            ? [0.05, 0.03, 0.8]
            : [0.16, 0.1, 0.76]),
      );
    }
  };

  window.game = {
    solid,
    finish,
    get car() {
      return car;
    },
    get run() {
      return run;
    },
    get traffic() {
      return traffic;
    },
    get mode() {
      return mode;
    },
    get temper() {
      return temper;
    },
    get world() {
      return world;
    },
    get papers() {
      return papers;
    },
    get sills() {
      return sills;
    },
    gl,
    save,
    setup,
    change,
    menu,
    drive,
    get busy() {
      return busy;
    },
    end,
    tick,
    draw,
    setCam(i) {
      cam = i;
      applyCam();
    },
    get sc() {
      return sc;
    },
    scene,
    camera,
  };
  const begin = (d) => {
    if (d?.pick && WEATHER[d.pick.weather] && TIMES[d.pick.time] && sceneOf(d.pick.car)) {
      save.pick = d.pick;
    }

    $('load').textContent = 'Building the street';
    change(() => {
      menu();
      requestAnimationFrame((t) => {
        last = t;
        frame(t);
      });
    });
  };

  // The library for crashes. A phone that loses it on the way gets a second chance; without it
  // physics.js moves what is hit in a simpler way, and the start screen says so.
  async function engine() {
    for (const at of ['../lib/rapier.mjs', '../lib/rapier.mjs?again']) {
      try {
        const m = await import(at);
        await m.default.init();
        Crash.use(m.default);
        return;
      } catch (e) {
        console.warn('Crash library not loaded:', e);
      }
    }
  }

  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ pick: save.pick }));
  Surface.load((k) => {
    const e = $('load');
    if (e) {
      e.textContent = `Building the street, ${Math.round(k * 100)}%`;
    }
  })
    .then(() => Promise.all([CarModel.load(), Crowd.load()]))
    .then(() => engine())
    .then(() => (hot?.ready ? hot.ready(begin) : begin(hot?.data)));
})();
