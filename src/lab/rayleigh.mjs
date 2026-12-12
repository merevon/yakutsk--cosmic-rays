import {randomGenerator} from '../random.mjs';
import {wrapDegrees} from '../sky/coordinates.mjs';

const radians = Math.PI / 180;
const turn = 2 * Math.PI;

export function harmonic(angles, order = 1) {
  const n = angles.length;
  let c = 0;
  let s = 0;
  for (const angle of angles) {
    c += Math.cos(order * angle * radians);
    s += Math.sin(order * angle * radians);
  }
  return harmonicFromSums(n, c, s, order);
}

export function harmonicFromSums(n, c, s, order = 1) {
  if (!n) return {n, a: null, b: null, amplitude: null, phase: null, p: null, z: null};
  const amplitude = 2 * Math.hypot(c, s) / n;
  const z = (c * c + s * s) / n;
  return {
    n, a: 2 * c / n, b: 2 * s / n, amplitude,
    phase: amplitude < 1e-14 ? null : wrapDegrees(Math.atan2(s, c) / radians) / order,
    p: Math.exp(-z), z,
  };
}

export function rayleigh(angles) {
  const {n, amplitude, phase, p, z} = harmonic(angles);
  return {n, amplitude, phase, p, z};
}

/** Large-N approximation: chi-square(2, nA²/2) survival at -2 ln(alpha). */
export function approximatePower(size, amplitude, alpha = 0.05) {
  const mean = size * amplitude ** 2 / 4;
  const threshold = -Math.log(alpha);
  if (mean > 700) return 1;
  let poisson = Math.exp(-mean);
  let gammaTerm = Math.exp(-threshold);
  let gammaTail = gammaTerm;
  let survival = poisson * gammaTail;
  const steps = Math.ceil(mean + 13 * Math.sqrt(mean + 1));
  for (let k = 1; k <= steps; k++) {
    poisson *= mean / k;
    gammaTerm *= threshold / k;
    gammaTail += gammaTerm;
    survival += poisson * gammaTail;
  }
  return Math.min(1, survival);
}

export function sampleAngle(amplitude, random) {
  let angle;
  do {
    angle = turn * random();
  } while (amplitude && (1 + amplitude) * random() >= 1 + amplitude * Math.cos(angle));
  return angle;
}

export function sampleSums(n, amplitude, random) {
  let c = 0;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const angle = sampleAngle(amplitude, random);
    c += Math.cos(angle);
    s += Math.sin(angle);
  }
  return [c, s];
}

function powerStatistic(n, amplitude, random) {
  const [c, s] = sampleSums(n, amplitude, random);
  return (c * c + s * s) / n;
}

export function calibrateRayleigh({n, amplitude, trials, seed, observedZ, alpha = 0.05}) {
  if (!Number.isInteger(n) || n < 1 || n > 10000 || !Number.isInteger(trials) || trials < 1 || trials > 10000
    || amplitude < 0 || amplitude > 1 || !Number.isFinite(amplitude) || !Number.isFinite(observedZ)
    || !Number.isInteger(seed) || seed < 0 || seed > 4294967295 || alpha <= 0 || alpha >= 1) {
    throw new Error('Invalid Monte Carlo parameters.');
  }
  const nullRandom = randomGenerator(seed);
  const signalRandom = randomGenerator(seed ^ 0x68b4df01);
  const cutoff = -Math.log(alpha);
  let powerHits = 0;
  let nullHits = 0;
  let exceedances = 0;
  for (let i = 0; i < trials; i++) {
    const nullZ = powerStatistic(n, 0, nullRandom);
    nullHits += Number(nullZ > cutoff);
    exceedances += Number(nullZ >= observedZ);
    powerHits += Number(powerStatistic(n, amplitude, signalRandom) > cutoff);
  }
  const power = powerHits / trials;
  const falseAlarm = nullHits / trials;
  return {
    n, amplitude, trials, seed, power, falseAlarm, pMonteCarlo: (exceedances + 1) / (trials + 1),
    powerError: Math.sqrt(power * (1 - power) / trials),
    analyticPower: approximatePower(n, amplitude, alpha),
  };
}
