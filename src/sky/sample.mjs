import {randomGenerator} from '../random.mjs';
import {wrapDegrees} from './coordinates.mjs';

const radians = Math.PI / 180;
const turn = 2 * Math.PI;
const bins = 12;

/** A single synthetic sample from [1 + A cos(alpha - phase)] / (2 pi). */
export function syntheticSample(size, amplitudePercent, phase, seed = 20261207) {
  const random = randomGenerator(seed);
  const amplitude = amplitudePercent / 100;
  const phaseRadians = phase * radians;
  const step = turn / bins;
  const counts = Array(bins).fill(0);
  let c = 0;
  let s = 0;

  for (let i = 0; i < size; i++) {
    let relative;
    do {
      relative = random() * turn;
    } while (random() * (1 + amplitude) >= 1 + amplitude * Math.cos(relative));

    const alpha = wrapDegrees((relative + phaseRadians) / radians) * radians;
    counts[Math.min(bins - 1, Math.floor(alpha / step))]++;
    c += Math.cos(alpha);
    s += Math.sin(alpha);
  }

  const expected = counts.map((_, i) => {
    const low = i * step - phaseRadians;
    const high = low + step;
    return size * (step + amplitude * (Math.sin(high) - Math.sin(low))) / turn;
  });

  return {
    counts,
    expected,
    amplitude: 200 * Math.hypot(c, s) / size,
    p: Math.exp(-(c * c + s * s) / size),
  };
}
