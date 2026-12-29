// How glossy paint, chrome and glass are, everywhere: 0 is matt (version 67), 1 is freshly
// polished (version 70).
const GLOSS = 0.5;

/** The value in between for something that is this much when matt and that much when polished. */
export const gloss = (matt, polished) => matt + (polished - matt) * GLOSS;

/** The same as text for a shader. */
export const glossText = (matt, polished) => gloss(matt, polished).toFixed(4);
