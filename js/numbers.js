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

/**
 * Dice: a function that gives numbers from 0 to 1 that look like chance but come in the same order
 * each time. Everything new needs dice of its own: one more throw of somebody else's would change
 * everything they do afterwards, and with that the scored drives.
 */
export function dice(seed) {
  let last = seed;
  return () => (last = (last * 16807) % 2147483647) / 2147483647;
}

/** The same gentle change from 0 to 1, while the value goes from "start" to "end". */
export const easeBetween = (value, start, end) => ease((value - start) / (end - start));

/** The number that lies "part" of the way (0 to 1) from one to the other. */
export const between = (from, to, part) => from + (to - from) * part;

/** One of a list by chance. "random" throws the dice. */
export const anyOf = (list, random) => list[Math.floor(random() * list.length)];
