// The round dial in front of the player, with its red hand and a small green light that blinks
// along with the turn signals.

const T = THREE;
const PALE = '#e6dfc8';
const FONT = 'Georgia, serif';
const LAZINESS = 0.12; // the part of the way the hand goes in one frame

/** The angle of the hand at a speed, when the dial ends at "top". */
const angleOf = (speed, top) => ((-130 + (speed / top) * 260) * Math.PI) / 180;

function drawFace(top) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#1b1d1c';
  context.fillRect(0, 0, 256, 256);
  context.translate(128, 128);
  context.fillStyle = context.strokeStyle = PALE;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `600 25px ${FONT}`;
  for (let speed = 0; speed <= top; speed += 5) {
    const angle = angleOf(speed, top);
    const right = Math.sin(angle);
    const up = Math.cos(angle);
    const hasNumber = speed % 20 === 0;
    const inner = hasNumber ? 98 : 106;
    context.lineWidth = hasNumber ? 5 : 2.4;
    context.beginPath();
    context.moveTo(right * 118, -up * 118);
    context.lineTo(right * inner, -up * inner);
    context.stroke();
    if (hasNumber) {
      context.fillText(speed, right * 76, -up * 76);
    }
  }

  context.font = `15px ${FONT}`;
  context.fillText('km/h', 0, 48);
  return canvas;
}

function faceMaterial(top) {
  const map = new T.CanvasTexture(drawFace(top));
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.5,
    emissive: '#ffffff',
    emissiveMap: map,
    emissiveIntensity: 0.35,
  });
}

const handMaterial = () => new T.MeshBasicMaterial({ color: '#d8502c' });

const signalMaterial = () =>
  new T.MeshStandardMaterial({
    color: '#12331c',
    emissive: '#37d060',
    emissiveIntensity: 0,
    roughness: 0.25,
  });

/** Moves the hand and lights the lamp. */
class Speedometer {
  constructor(top, hand, signalLamp) {
    this.top = top;
    this.hand = hand;
    this.signalLamp = signalLamp;
    this.shown = 0;
  }

  /** From 0 to 1. */
  blink(brightness) {
    this.signalLamp.material.emissiveIntensity = brightness * 1.5;
  }

  /** The speed in km/h. */
  show(speed) {
    this.shown += (speed - this.shown) * LAZINESS;
    this.hand.rotation.z = -angleOf(Math.min(this.top, this.shown), this.top);
  }
}

export { Speedometer, faceMaterial, handMaterial, signalMaterial };
