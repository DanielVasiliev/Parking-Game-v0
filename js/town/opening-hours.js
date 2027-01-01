// Which shops are open at night: only where people eat and drink. In all others the light is out, the
// door shut and nobody inside. No graphics here.

const OPEN_AT_NIGHT = new Set(['bar', 'gelateria', 'osteria', 'trattoria']);

const isOpenAtNight = (kind) => OPEN_AT_NIGHT.has(kind);

export { isOpenAtNight };
