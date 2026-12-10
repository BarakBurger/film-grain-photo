/*
 * The pixel maths behind the finish.
 *
 * A rendered or heavily processed picture is too clean to have come out of a
 * camera: perfectly smooth gradients, pixel sharp edges, not one stray photon.
 * These two passes put back what a sensor and a lens always add.
 *
 * Both work in place on an RGBA byte array and use nothing from the browser,
 * so they can be tested in plain Node.
 */

/** Round every channel to the nearest multiple of step. */
export function quantize(data, step) {
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.round(data[i] / step) * step;
    data[i + 1] = Math.round(data[i + 1] / step) * step;
    data[i + 2] = Math.round(data[i + 2] / step) * step;
  }
}

function gauss() { // Box-Muller, mean 0, sd 1
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

/** Same random offset on R, G and B: luminance grain, like sensor noise. */
export function addGrain(data, percent) {
  const sd = (percent / 100) * 255;
  for (let i = 0; i < data.length; i += 4) {
    const g = gauss() * sd;
    data[i] += g; data[i + 1] += g; data[i + 2] += g;
  }
}

/* The choices offered in the interface, and the numbers behind them. */

export const GRAIN_LEVELS = [
  { id: 'none', label: 'None', percent: 0 },
  { id: 'fine', label: 'Fine', percent: 2 },
  { id: 'natural', label: 'Natural', percent: 4 },
  { id: 'heavy', label: 'Heavy', percent: 7 },
];

export const TONE_LEVELS = [
  { id: 'fine', label: 'Fine', step: 2 },
  { id: 'camera', label: 'Camera', step: 4 },
  { id: 'coarse', label: 'Coarse', step: 8 },
];

export const SOFTEN_SCALE = 0.85;
export const JPEG_QUALITY = 0.92;

export const DEFAULTS = { grain: 'natural', tone: 'camera', soften: true };

export function grainPercent(id) {
  return (GRAIN_LEVELS.find((level) => level.id === id) ?? GRAIN_LEVELS[2]).percent;
}

export function toneStep(id) {
  return (TONE_LEVELS.find((level) => level.id === id) ?? TONE_LEVELS[1]).step;
}
