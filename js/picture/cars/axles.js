const FRONT = 0;
const REAR = 1;

/** Where the axles are, as [front, rear], in metres behind the centre of gravity. */
const axlesOf = ({ frontWeight, wheelbase }) => [
  -wheelbase * (1 - frontWeight),
  wheelbase * frontWeight,
];

export { FRONT, REAR, axlesOf };
