// The instruments and the short messages over the picture.

import { clamp } from '../numbers.js';
import { gapText } from './match.js';
import * as Score from './score.js';
import { game } from './state.js';

const $ = (id) => document.getElementById(id);
let messageEnd = 0;

/** A short message that goes away by itself. */
function toast(text, seconds = 2.4) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  messageEnd = game.clock + seconds;
}

function hideToast() {
  $('toast').hidden = true;
}

function updateDashboard() {
  const { car, clock, run } = game;
  $('turn').classList.toggle('off', run.go && !game.rival);
  $('turn').firstChild.textContent = run.go && game.rival ? gapText() : 'Wait for green';
  updateBay();
  $('clock').textContent = run.time.toFixed(1);
  $('kmh').textContent = Math.round(Math.abs(car.speed) * 3.6);
  $('gear').textContent = car.direction < 0 ? 'R' : car.gear + 1;
  const revs = clamp((car.rpm / car.spec.engine.redline) * 100, 0, 100);
  $('rev').setAttribute('stroke-dasharray', `${revs.toFixed(0)} 100`);
  car.wheels.forEach((wheel, i) => {
    $('tyres').children[i].style.background = gripColor(wheel);
  });
  const wheelAngle = car.steer * car.spec.lockTurns * 0.62;
  $('rim').setAttribute('transform', `rotate(${wheelAngle.toFixed(1)})`);
  $('wheel').setAttribute('aria-valuenow', Math.round(car.steer * 100));
  if (clock > messageEnd) {
    hideToast();
  }
}

/** The marked bay turns green when the car is well in it, and the P button lights up. */
function updateBay() {
  const { car, clock, run, scenario, town } = game;
  const error = Score.bayError(car, scenario.bay);
  const canPark = error.near && Math.abs(car.speed) < 0.3;
  $('gears').children[0].classList.toggle('call', canPark);
  if (canPark && !run.toldToPark && run.go) {
    run.toldToPark = true;
    toast('Tap P when you are happy with it', 4);
  }

  town.bay.lineMaterial.color.set(error.inside && error.angle < 6 ? '#b9f0a0' : '#ffe08a');
  town.bay.fillingMaterial.opacity = 0.12 + 0.06 * Math.sin(clock * 3);
}

/** Green, yellow, red: how much of its grip a tyre is using. */
function gripColor(wheel) {
  if (!wheel.ground) {
    return '#fff2';
  }

  const used = clamp(wheel.used, 0, 1);
  if (used > 0.96) {
    return '#e2553b';
  }

  return used > 0.65 ? '#e9c46a' : '#8ba86f';
}

export { hideToast, toast, updateDashboard };
