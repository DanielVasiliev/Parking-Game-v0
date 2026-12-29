// How people walk. Each foot lands on its heel, stays put while the body passes over it, rolls
// off its toes and swings through. Everybody has a walk of their own.

import { clamp, ease } from '../numbers.js';
import { reachWithLeg, turnsOf } from './skeleton.js';
import { combine, facing, turnBy } from './turns.js';

const RUNNING = 1.7; // metres per second: faster than this, people run
const TOE_OFF = 0.72; // how far the foot tips when it leaves the ground, in radians

/** How far one full cycle (two steps) carries somebody at this speed, in metres. */
const stride = (speed, size = 1) =>
  (speed < RUNNING ? 0.46 + 0.57 * speed : Math.min(1.75, 1.43 + 0.2 * (speed - RUNNING))) * size;

/** What is special about somebody's walk: a number from -0.5 to 0.5 for each trait. */
function traitOf(person, trait) {
  const number = Math.sin(((person.look || 0) + 1) * (trait + 1) * 12.9898) * 43758.5;
  return number - Math.floor(number) - 0.5;
}

/** Everything about this moment of the walk that arms, legs and body share. */
function momentOf(person, speed) {
  const cycle = (person.phase || 0) / (2 * Math.PI);
  const isWalking = speed < RUNNING;
  const drift = person.drift || 0;
  const length = stride(speed) * (drift ? (person.shortened ?? 1) : 1);
  const onGround = isWalking ? 0.6 : 0.5; // the part of the cycle that a foot stays put
  const halfStep = (length * onGround) / 2;
  return {
    cycle,
    speed,
    isWalking,
    onGround,
    halfStep,
    briskness: clamp(speed / 1.3, 0.3, 1.25),
    wave: Math.cos(cycle * 2 * Math.PI),
    straightOn: Math.cos(drift),
    sideways: Math.sin(drift),
    toSide: Math.sin(2 * Math.PI * (cycle - 0.06)), // over which leg the weight is
  };
}

function hipHeight({ cycle, halfStep, isWalking }) {
  const bob =
    0.026 * Math.min(1.6, (halfStep / 0.4) ** 2) * (1 + Math.cos(4 * Math.PI * (cycle - 0.03)));
  return (isWalking ? 0.822 : 0.797) - bob;
}

/** Hip, knee and ankle of one leg. "start" is where in the cycle its heel lands. */
function legAngles(moment, start) {
  const { briskness, cycle, halfStep, onGround, sideways, straightOn } = moment;
  const rolling = Math.max(0.25, straightOn); // going backwards or sideways the foot stays flat
  const at = cycle + start - Math.floor(cycle + start);
  const front = halfStep * 0.76;
  const back = halfStep * 1.24;
  let ahead; // of the hip, metres
  let above = 0; // the ground, metres
  let tip; // of the foot
  if (at < onGround) {
    const part = at / onGround;
    const roll = clamp((part - 0.6) / 0.4, 0, 1) ** 1.5;
    ahead = front - 2 * halfStep * part + 0.045 * roll;
    tip = part < 0.16 ? 0.3 * briskness * (1 - part / 0.16) : -TOE_OFF * briskness * roll;
    tip *= rolling;
    above = 0.15 * Math.sin(Math.max(0, -tip));
  } else {
    const part = (at - onGround) / (1 - onGround);
    const swing = part - (Math.sin(2 * Math.PI * part) / (2 * Math.PI)) * 0.55;
    ahead = 0.045 - back + (2 * halfStep - 0.045) * swing;
    tip = (-TOE_OFF * briskness + 1.02 * briskness * ease(part * 1.35)) * rolling;
    above =
      0.15 * Math.sin(TOE_OFF * briskness) * (1 - part) ** 1.6 +
      (0.05 + 0.035 * briskness) * Math.sin(Math.PI * part);
  }

  const hip = hipHeight(moment);
  const [thigh, calf] = reachWithLeg(ahead * straightOn, hip - above);
  const out = sideways ? Math.atan((ahead * sideways) / hip) : 0;
  return { thigh, calf, foot: tip - thigh - calf, out };
}

/** The arms swing against the legs, unless they carry something. */
function armAngles(person, { briskness, cycle }) {
  const { bag } = person;
  const swing = (0.16 + 0.3 * Math.min(1.2, briskness)) * (1 + traitOf(person, 1) * 0.5);
  const wave = Math.cos(cycle * 2 * Math.PI - 0.3);
  const elbow = 0.22 + 0.2 * briskness + traitOf(person, 4) * 0.18;
  const isInArm = bag === 'bread' || bag === 'flowers';
  const bagArm = isInArm ? 1.55 : 0.16;
  return {
    leftArm: [-swing * wave + 0.02, 0, -0.055 - traitOf(person, 5) * 0.05],
    leftForearm: elbow + swing * 0.55 * Math.max(0, -wave),
    rightArm: [swing * wave * (bag ? 0.3 : 1) + 0.02, 0, 0.055 + traitOf(person, 5) * 0.05],
    rightForearm: bag ? bagArm : elbow + swing * 0.55 * Math.max(0, wave),
  };
}

/** The turns of all limbs, and how far the body is over to the right, in metres. */
function walking(person, speed) {
  const moment = momentOf(person, speed);
  const { briskness, cycle, toSide, wave } = moment;
  const left = legAngles(moment, 0);
  const right = legAngles(moment, 0.5);
  const twist = 0.075 * briskness;
  const roll = 0.04 * briskness * (1 + traitOf(person, 2));
  const stoop = traitOf(person, 3) * 0.07;
  const turnRate = person.turnRate || 0;
  const intoBend = clamp(turnRate * speed, -2, 2);
  const glance = clamp((person.glance || 0) - turnRate * 0.28 - (person.peek || 0), -1.2, 1.2);
  const pelvis = combine(facing(person.face), turnBy(-0.025 * speed, -wave * twist, toSide * roll));
  const turns = turnsOf(pelvis, {
    ...armAngles(person, moment),
    chest: [
      -0.02 - 0.022 * speed - stoop,
      wave * twist * 2.1,
      -toSide * roll * 1.35 - intoBend * 0.035,
    ],
    head: [
      0.03 + 0.022 * speed + stoop * 0.8 + Math.cos(4 * Math.PI * (cycle - 0.02)) * 0.012,
      glance - wave * twist * 1.1,
      toSide * roll * 0.35 + intoBend * 0.03,
    ],
    leftThigh: [left.thigh + 0.025 * speed, wave * twist, 0.035 + left.out],
    leftCalf: left.calf,
    leftFoot: left.foot,
    rightThigh: [right.thigh + 0.025 * speed, wave * twist, -0.035 + right.out],
    rightCalf: right.calf,
    rightFoot: right.foot,
  });
  return { turns, shift: -Math.cos(2 * Math.PI * (cycle - 0.31)) * 0.016 * briskness };
}

export { stride, walking };
