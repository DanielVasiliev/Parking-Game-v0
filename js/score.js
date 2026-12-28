// 0-100: parking 40, clean driving 30, time 20, smooth ride 10.
(function (root) {
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function bayError(car, bay) {
    const c = car.corners();
    const cx = (c[0][0] + c[2][0]) / 2;
    const cz = (c[0][1] + c[2][1]) / 2;
    const s = Math.sin(bay.heading);
    const k = Math.cos(bay.heading);
    const dx = cx - bay.x;
    const dz = cz - bay.z;
    let a = car.heading - bay.heading;
    a -= Math.PI * Math.round(a / Math.PI);
    const local = c.map(([x, z]) => [
      (x - bay.x) * k + (z - bay.z) * s,
      (x - bay.x) * s - (z - bay.z) * k,
    ]);
    return {
      side: dx * k + dz * s,
      along: dx * s - dz * k,
      angle: (Math.abs(a) * 180) / Math.PI,
      inside: local.every(
        ([u, f]) => Math.abs(u) <= bay.width / 2 + 0.08 && Math.abs(f) <= bay.length / 2 + 0.08,
      ),
      near: Math.hypot(dx, dz) < 2.2,
    };
  }

  function score(run, car, sc) {
    const e = bayError(car, sc.bay);
    const notes = [];
    let park = 0;
    if (run.finished && e.near) {
      park =
        40 -
        clamp((Math.abs(e.side) - 0.1) * 22, 0, 14) -
        clamp((Math.abs(e.along) - 0.35) * 9, 0, 10) -
        clamp((e.angle - 1.5) * 1.1, 0, 14) -
        (e.inside ? 0 : 6);
      if (!e.inside) {
        notes.push('Part of the car is outside the bay');
      } else if (e.angle > 4) {
        notes.push(`Parked ${e.angle.toFixed(0)} degrees off straight`);
      }
    } else {
      notes.push('The car is not in the bay');
    }

    let clean = 30;
    for (const h of run.hits) {
      clean -= clamp(4 + h.speed * 4, 5, 25);
    }

    if (run.hits.length) {
      notes.push(
        run.hits.length === 1
          ? 'You hit something once'
          : `You hit something ${run.hits.length} times`,
      );
    }

    if (run.redLight) {
      clean -= 15;
      notes.push('You ran the red light');
    }

    if (run.scared) {
      clean -= 20 * run.scared;
      const hit = run.struck || 0;
      const leapt = run.scared - hit;
      if (hit) {
        notes.push(hit === 1 ? 'You knocked someone over' : `You knocked ${hit} people over`);
      }

      if (leapt) {
        notes.push(
          leapt === 1
            ? 'Someone had to jump out of your way'
            : `${leapt} people had to jump out of your way`,
        );
      }
    }

    if (run.lost) {
      clean -= 10;
      notes.push('A box fell off the back');
    }

    if (run.walkTime > 0.15) {
      clean -= clamp(2 + run.walkTime * 3, 0, 12);
      notes.push('A wheel went up on the sidewalk');
    }

    const time = run.finished && park ? 20 * clamp(1 - (run.time - sc.par) / 30, 0, 1) : 0;
    const smooth = run.finished && park ? clamp(10 - run.rough * 2.5, 0, 10) : 0;
    const parts = {
      park: Math.max(0, Math.round(park)),
      clean: park ? Math.max(0, Math.round(clean)) : 0,
      time: Math.round(time),
      smooth: Math.round(smooth),
    };
    return { total: parts.park + parts.clean + parts.time + parts.smooth, parts, notes, error: e };
  }

  root.Score = { score, bayError };
})(typeof module === 'undefined' ? window : module.exports);
