// Small sums that are needed everywhere.

/** The value, or the nearest limit when it is outside. */
export const clamp = (value, least, most) => (value < least ? least : value > most ? most : value);

/** The same angle, between half a turn to the left and half a turn to the right. */
export const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** From 0 to 1 with a gentle start and a gentle end. */
export function ease(part) {
  const t = clamp(part, 0, 1);
  return t * t * (3 - 2 * t);
}
