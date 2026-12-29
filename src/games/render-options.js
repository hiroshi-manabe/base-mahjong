import { throwMs } from '../discard-motion.js';
import { isImage } from './screens.js';

// Input is the rendering section of an already checked game definition.
// Pitch is measured from overhead. Distances are in short tile widths,
// except for the backing canvas limit (pixels) and the focal multiplier.
const defaults = {
  mode: 'classic',
  camera: { pitch: 24, focal: 1, verticalScale: 1 },
  tile: { aspect: 1.34, thickness: .72 },
  material: { back: null, ivory: '#fffaf0', gloss: 1, sideRound: .06, endRound: .08 },
  light: { brightness: 1, shadow: 1 },
  handView: 'solid',
  handTilt: 38,
  placement: 'natural',
  maxWidth: 1024,
  samples: 3,
  motion: { duration: throwMs, lift: .3 },
};

// A theme may replace just one marking, or remove a game override with
// null to restore the built-in engraving (blank for the white dragon).
export function resolveMaterial(material = {}, overrides = {}) {
  const result = { ...defaults.material, ...material, ...overrides };
  for (const key of ['faceTexture', 'backTexture']) if (result[key] === null) delete result[key];
  if (result.markings) {
    const marks = { ...material.markings, ...overrides.markings };
    for (const code of Object.keys(marks)) if (marks[code] === null) delete marks[code];
    if (Object.keys(marks).length) result.markings = Object.freeze(marks);
    else delete result.markings;
  }
  return Object.freeze(result);
}

export function resolveRendering(config = {}) {
  const result = { ...defaults, ...config, material: resolveMaterial(config.material) };
  for (const key of ['camera', 'tile', 'light', 'motion'])
    result[key] = Object.freeze({ ...defaults[key], ...config[key] });
  return Object.freeze(result);
}

const range = (min, max) => value => Number.isFinite(value) && value >= min && value <= max;
const integer = (min, max) => value => Number.isInteger(value) && value >= min && value <= max;
const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const localImage = path => isImage(path) && path.startsWith('./') && !/\/\.|\.\./.test(path);
function surfaceFields(image) {
  const markings = {};
  for (const suit of 'mpsz') {
    for (const rank of suit === 'z' ? '1234567' : '0123456789') markings[suit + rank] = image;
  }
  return { faceTexture: image, backTexture: image, markings, faceGloss: range(0, 2), backGloss: range(0, 2) };
}
const themeMaterial = surfaceFields(path => path === null || localImage(path));
const checks = {
  mode: value => value === 'classic' || value === 'physical',
  camera: { pitch: range(15, 42), focal: range(.7, 2), verticalScale: range(.8, 1) },
  tile: { aspect: range(1.25, 1.45), thickness: range(.55, .8) },
  material: {
    ...surfaceFields(localImage),
    back: value => value === null || color(value), ivory: color, gloss: range(0, 2),
    sideRound: range(.02, .1), endRound: range(.02, .14),
  },
  light: { brightness: range(.65, 1.4), shadow: range(0, 1.5) },
  handView: value => value === 'solid' || value === 'face',
  handTilt: range(0, 55),
  placement: value => value === 'natural' || value === 'aligned',
  maxWidth: integer(320, 2048),
  samples: value => value === 2 || value === 3,
  motion: { duration: integer(80, throwMs), lift: range(.05, .45), callPause: value => typeof value === 'boolean' },
};

function check(value, path, schema, fields, fail) {
  fields(value, path, Object.keys(schema));
  for (const [key, input] of Object.entries(value)) {
    const rule = schema[key], field = path + '.' + key;
    if (typeof rule !== 'function') check(input, field, rule, fields, fail);
    else if (!rule(input)) fail(field);
  }
}

export function validateRendering(rendering, fields, fail) {
  check(rendering, 'table.rendering', checks, fields, fail);
}

export function validateThemeMaterial(material, path, fields, fail) {
  check(material, path, themeMaterial, fields, fail);
}
