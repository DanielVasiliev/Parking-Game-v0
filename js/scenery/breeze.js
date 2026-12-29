// The clock of everything that moves by itself in the town: washing, flags and water.

const breezeTime = { value: 0 }; // seconds, a uniform for shaders

function moveBreeze(time) {
  breezeTime.value = time;
}

export { breezeTime, moveBreeze };
