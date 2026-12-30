// Fire hydrants, mailboxes and phone booths along the streets. Where they stand:
// js/town/street-services.js. All of one kind share their shapes and materials.

import { contactShadows } from '../../picture/contact-shadows.js';
import { Shapes } from '../../picture/shapes.js';
import { SIZES, services } from '../../town/street-services.js';
import { roomMaterial } from '../shops/shop-room.js';
import { buildHydrant } from './hydrant.js';
import { buildMailbox, mailboxSign } from './mailbox.js';
import { boothLamp, boothSigns, buildFrame, buildGlass, buildInside } from './phone-booth.js';

const T = THREE;
const SHADOW = { hydrant: 0.62, booth: 1.5 }; // metres across, the dark ground at their foot

function shapeOf(...builders) {
  const shapes = new Shapes();
  builders.forEach((build) => build(shapes));
  return shapes.geometry();
}

class StreetServices {
  constructor(city, { isDark, material }) {
    this.city = city;
    this.isDark = isDark;
    this.material = material;
    const models = {
      hydrant: [this.solid(buildHydrant)],
      mailbox: [this.solid(buildMailbox), mailboxSign(isDark)],
      booth: this.boothParts(),
    };
    // Two groups in each other: visibility.js switches the outer one, show() the inner one.
    this.inner = [];
    this.objects = services.map((service) => this.place(service, models[service.kind]));
  }

  solid(build) {
    const mesh = new T.Mesh(shapeOf(build), this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  boothParts() {
    const { isDark } = this;
    const glass = new T.Mesh(
      shapeOf(buildGlass),
      new T.MeshStandardMaterial({
        color: '#b4c4bf',
        roughness: 0.08,
        metalness: 0.2,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    const inside = new T.Mesh(shapeOf(buildInside), roomMaterial(isDark));
    return [this.solid(buildFrame), inside, boothLamp(isDark), ...boothSigns(isDark), glass];
  }

  place({ heading, kind, x, z }, parts) {
    const inner = new T.Group().add(...parts.map((part) => part.clone()));
    const shadow = this.shadowOf(kind, x, z);
    const outer = new T.Group().add(inner);
    if (shadow) {
      inner.add(shadow);
    }

    outer.position.set(x, this.floorAt(kind, x, z), z);
    outer.rotation.y = Math.PI - heading;
    this.inner.push(inner);
    return outer;
  }

  /** On a slope a booth stands level, as high as the highest ground under it. */
  floorAt(kind, x, z) {
    const reach = kind === 'booth' ? SIZES.booth.halfWidth : 0;
    const corners = [-reach, reach].flatMap((dx) => [-reach, reach].map((dz) => [dx, dz]));
    return Math.max(...corners.map(([dx, dz]) => this.city.ground(x + dx, z + dz)));
  }

  shadowOf(kind, x, z) {
    const across = SHADOW[kind];
    return (
      across &&
      contactShadows(
        [[0, this.city.ground(x, z) - this.floorAt(kind, x, z) + 0.02, 0, across, across]],
        0.55,
      )
    );
  }

  /** In replays of drives from before they came, they are not there. */
  show(areThere) {
    this.inner.forEach((group) => (group.visible = areThere));
  }
}

export { StreetServices };
