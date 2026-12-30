// Shows the players on the training ground and their balls. Where everybody is comes from drills.js.
// It is only a picture, behind a fence: nothing in town knows of them.

import { Figure } from '../../people/figure.js';
import { LIMB } from '../../people/skeleton.js';
import { contactShadows } from '../../picture/contact-shadows.js';
import { TEAM, BALL, training } from './drills.js';
import { inKit } from './kit.js';
import { poseOfPlayer } from './player-poses.js';

const T = THREE;
const MOVES_WITHIN = 85; // metres from the camera
const SOFT_SHADOWS_WITHIN = 28;
const CLOSE_UP = 9; // the detailed figures
const LEAVES_HANDS = 0.18; // seconds in which a ball goes from the hands to its own way
const YOUNG = 3; // of LOOKS in js/people/looks.js
const OLDER = 7;
const COACH = 8;
const COACH_SIZE = 1;

// A few jerseys of the club, faded in different ways, and what the others had at home.
const SKIN = ['#c99a78', '#bd8b68', '#d0a482', '#b27f5d'];
const CLUB = { jersey: '#8f3a30', shorts: '#d8d0bc', socks: '#8f3a30' };
const HOME = [
  { jersey: '#d9d3c4', shorts: '#3b4a63', socks: '#c9c2b0' },
  { jersey: '#5f7d8c', shorts: '#cfc6b0', socks: '#3c3a38' },
  { jersey: '#c2a04f', shorts: '#3f3d3a', socks: '#d5ccb8' },
  { jersey: '#d4cbb6', shorts: '#57503f', socks: '#8b8573' },
];
const KEEPER = { jersey: '#3f5a48', shorts: '#2f2d2b', socks: '#2f2d2b' };
const SIZES = [0.9, 0.84, 0.93, 0.95, 0.86, 0.82, 0.8, 0.88, 0.84, 0.83, 0.86];

function clothesOf(role, index) {
  const skin = SKIN[index % SKIN.length];
  if (role === 'keeper') {
    return { ...KEEPER, skin };
  }

  const isInClubColors = index % 2 === 0;
  return { ...(isInClubColors ? CLUB : HOME[(index >> 1) % HOME.length]), skin };
}

/** Old brown leather with dark seams. */
function ballMaterial(isSnowy) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [128, 64];
  const context = canvas.getContext('2d');
  context.fillStyle = isSnowy ? '#8a5a34' : '#9a6a40';
  context.fillRect(0, 0, 128, 64);
  context.strokeStyle = '#43291a';
  context.lineWidth = 2;
  for (let x = 0; x < 128; x += 32) {
    for (let y = 0; y < 64; y += 16) {
      context.strokeRect(x + ((y / 16) % 2) * 16, y, 32, 16);
    }
  }

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map, roughness: 0.75 });
}

class Players {
  /** "root" lies on the ground, see training-ground.js; "heightAt" is that of the ground there. */
  constructor(root, heightAt, { isSnowy }) {
    this.root = root;
    this.heightAt = heightAt;
    this.time = 0; // seconds since the start
    this.members = TEAM.map((role, index) => this.addMember(role, index));
    this.addBalls(training(0).balls.length, isSnowy);
    this.show(FAR_AWAY);
  }

  addMember(role, index) {
    const isCoach = role === 'coach';
    const figureLook = isCoach ? COACH : index % 3 === 1 ? OLDER : YOUNG;
    const clothes = isCoach ? COACH : inKit(figureLook, clothesOf(role, index));
    const group = new T.Group();
    const size = isCoach ? COACH_SIZE : SIZES[index];
    group.scale.setScalar(size);
    this.root.add(group);
    return { figure: new Figure(group, clothes), group, look: figureLook + index * 3, size };
  }

  addBalls(count, isSnowy) {
    const shape = new T.SphereGeometry(BALL, 14, 10);
    const material = ballMaterial(isSnowy);
    this.balls = Array.from({ length: count }, () => {
      const mesh = new T.Mesh(shape, material);
      mesh.castShadow = true;
      this.root.add(mesh);
      return mesh;
    });
    this.ballShadows = this.balls.map(() => {
      const shadow = contactShadows([[0, 0.012, 0, 0.36, 0.36]], 0.75);
      this.root.add(shadow);
      return shadow;
    });
  }

  /** "distance" is how far the camera is from the middle of the pitch. */
  update(dt, distance, eye) {
    if (distance < MOVES_WITHIN) {
      this.time += dt;
      this.show(eye);
    }
  }

  show(eye) {
    const { balls, players } = training(this.time);
    players.forEach((player, i) => this.showMember(this.members[i], player, eye));
    balls.forEach((ball, i) => this.showBall(ball, i));
  }

  showMember({ figure, group, look, size }, player, eye) {
    const { step, x, z } = player;
    const distance = Math.hypot(x - eye.x, z - eye.z);
    group.position.set(x, this.heightAt([x, z]), z);
    const pose = poseOfPlayer({ ...player, step: step / size }, look, this.time + look);
    figure.show(pose, distance < CLOSE_UP ? 0 : 1);
    if (distance < SOFT_SHADOWS_WITHIN) {
      figure.castOnGround(
        player.face,
        () => 0,
        !!player.moves.sit || player.moves.dive?.part > 0.2,
      );
    } else {
      figure.showShadows(false);
    }
  }

  showBall(ball, index) {
    const mesh = this.balls[index];
    const { inHands, sinceHands, x, y, z } = ball;
    const place = new T.Vector3(x, this.heightAt([x, z]) + y, z);
    if (inHands) {
      this.handled = this.betweenHands(this.members[TEAM.indexOf('keeper')]);
    }

    if (this.handled && (inHands || sinceHands < LEAVES_HANDS)) {
      place.lerp(this.handled, inHands ? 1 : 1 - sinceHands / LEAVES_HANDS);
    }

    // it rolls the way it goes
    const way = place.clone().sub(mesh.position).setY(0);
    const length = way.length();
    if (length > 0.001 && length < 1) {
      const axis = new T.Vector3(way.z, 0, -way.x).divideScalar(length);
      mesh.rotateOnWorldAxis(axis.applyQuaternion(this.root.quaternion), length / BALL);
    }

    mesh.position.copy(place);
    this.ballShadows[index].position.set(place.x, this.heightAt([place.x, place.z]), place.z);
    this.ballShadows[index].visible = place.y < 0.5;
  }

  betweenHands({ figure, group, size }) {
    const [left, right] = [LIMB.leftForearm, LIMB.rightForearm].map(
      (limb) => new T.Vector3(...figure.handPlace(limb)),
    );
    return left.lerp(right, 0.5).multiplyScalar(size).add(group.position);
  }

  dispose() {
    this.members.forEach(({ figure }) => figure.dispose());
  }
}

const FAR_AWAY = { x: 0, z: 1000 };

export { Players };
