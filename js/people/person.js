// What the game remembers about somebody on foot. Everything that has to do with people adds to
// this one object:
//
//   x, z, face      where they are and which way they look; "floor" is the height of the floor when
//                   they are indoors or up on a scaffold, otherwise empty
//   cap, tool       what they wear and hold at work, see belongings.js
//   look            which figure they are (clothes, hair, voice), see crowd.js
//   size            how tall, compared with the average
//   state           stay, walk, wait, down (fallen), ride (in a saddle)
//   pose, act       how they stand or sit, and what the hands do, see standing.js
//   pace, speed     how fast they walk now, and usually; "step" is how fast the feet go
//   phase           where the feet are within a stride
//   clock           seconds, for small movements like breathing
//   line, along, direction   a path they walk to and fro on, how far along it, and which way
//   routine         what they do all day at one place, see routine.js
//   plan            where they are going, see errands.js
//   round           their home and their day, see town-rounds.js; "isNeighbour": they begin it at home
//   quick, wits     how fast they move and notice things, compared with the average
//   notice, saw, react       how aware they are of the car, see reactions.js
//   doll            the rag doll, while they tumble
//   sore            1 after a fall; wears off while they walk
//   wary            the car is near and on their mind, see making-room.js. "drift" is the direction
//                   they then walk in, seen from where they face, with steps "shortened" that much
//   dismay          they saw the player crash, see disbelief.js
//   postman, ride, hasDelivered   for a postman: their van, and whether the mail of this stop is
//                   brought, see postman.js
//   traveller       they take the tram, see travellers.js for what "ride", "stop",
//                   "goal" and "hasDelivered" are for them
//   visitor         they came by car, see visitor.js for what "ride" and "hasDelivered" are for them
//   struck          they were hit (counts once)

const SIZES = [0.99, 1.03, 0.94, 1.01, 0.93, 1.05, 0.9, 1.02, 1, 0.95]; // by "look"

const sizeOf = (look) => SIZES[look % 10];

/** Somebody new. What isn't given in "known" is left to chance. */
function newPerson(known, random) {
  return {
    pace: 0,
    phase: 0,
    clock: random() * 9,
    size: sizeOf(known.look) * (known.officer ? 1.03 : 1),
    quick: 0.85 + random() * 0.3,
    wits: 0.35 + random() * 1.1,
    notice: 0,
    saw: false,
    react: 0,
    ...known,
  };
}

export { newPerson, sizeOf };
