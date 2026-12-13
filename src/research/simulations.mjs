import {approximatePower, harmonicFromSums, sampleAngle, sampleSums} from '../lab/rayleigh.mjs';
import {randomGenerator} from '../random.mjs';
import {wrapDegrees} from '../sky/coordinates.mjs';
import {histogram} from './data.mjs';

const radians = Math.PI / 180;
const turn = 2 * Math.PI;
export const sampleSizes = [100, 288, 523, 811, 1000, 2000, 5000, 10000, 30000];
export const powerTargets = [0.5, 0.8, 0.9, 0.95];

export function wilson(hits, n) {
  const critical = 1.959963984540054;
  const p = hits / n;
  const adjustment = critical ** 2 / n;
  const center = (p + adjustment / 2) / (1 + adjustment);
  const half = critical * Math.sqrt(p * (1 - p) / n + adjustment / (4 * n)) / (1 + adjustment);
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

export function requiredEvents(amplitude, alpha, target) {
  if (!amplitude) return null;
  let lower = 0, upper = 1;
  while (approximatePower(upper, amplitude, alpha) < target && upper < 2 ** 50) upper *= 2;
  if (approximatePower(upper, amplitude, alpha) < target) return null;
  while (upper - lower > 1) {
    const n = Math.floor((upper + lower) / 2);
    if (approximatePower(n, amplitude, alpha) >= target) upper = n;
    else lower = n;
  }
  return upper;
}

export function simulateHarmonic({n, amplitude, phase, alpha, trials, seed}, progress = () => {}) {
  if (n * trials > 30_000_000) throw new Error('size-limit');
  if (n < 1 || !Number.isInteger(n) || amplitude < 0 || amplitude > 1 || !(alpha > 0 && alpha < 1) ||
      !Number.isInteger(trials) || trials < 1 || !Number.isInteger(seed)) throw new Error('invalid-simulation');
  const nullRandom = randomGenerator(seed);
  const signalRandom = randomGenerator(seed ^ 0x68b4df01);
  const cutoff = -Math.log(alpha);
  const nullAmplitudes = [];
  let nullHits = 0, signalHits = 0, sumR = 0, sumR2 = 0, phaseSquared = 0, phases = 0;
  let recoveredA = 0, recoveredB = 0;
  const dx = Math.cos(phase * radians), dy = Math.sin(phase * radians);
  for (let trial = 0; trial < trials; trial++) {
    const [nullC, nullS] = sampleSums(n, 0, nullRandom);
    const nullZ = (nullC ** 2 + nullS ** 2) / n;
    nullAmplitudes.push(2 * Math.sqrt(nullZ / n));
    nullHits += Number(nullZ > cutoff);
    const [x, y] = sampleSums(n, amplitude, signalRandom);
    const result = harmonicFromSums(n, x * dx - y * dy, x * dy + y * dx);
    signalHits += Number(result.z > cutoff);
    sumR += result.amplitude;
    sumR2 += result.amplitude ** 2;
    recoveredA += result.a; recoveredB += result.b;
    if (amplitude && result.phase !== null) {
      phaseSquared += (wrapDegrees(result.phase - phase + 180) - 180) ** 2;
      phases++;
    }
    if ((trial + 1) % 40 === 0) progress((trial + 1) / trials);
  }
  const edges = Array.from({length: 25}, (_, i) => i * Math.min(2, 6.5 / Math.sqrt(n)) / 24);
  const mean = sumR / trials;
  const rSE = Math.sqrt(Math.max(0, sumR2 / trials - mean ** 2) / Math.max(1, trials - 1));
  return {
    n, amplitude, phase, alpha, trials, seed,
    power: signalHits / trials, powerCI: wilson(signalHits, trials),
    falseAlarm: nullHits / trials, falseAlarmCI: wilson(nullHits, trials),
    bias: mean - amplitude, biasSE: rSE, phaseRMS: phases ? Math.sqrt(phaseSquared / phases) : null,
    recoveredPhase: amplitude ? wrapDegrees(Math.atan2(recoveredB, recoveredA) / radians) : null,
    analyticPower: approximatePower(n, amplitude, alpha),
    nullDistribution: histogram(nullAmplitudes, edges),
    analyticBins: edges.slice(1).map((right, i) => Math.exp(-n * edges[i] ** 2 / 4) - Math.exp(-n * right ** 2 / 4)),
    comparison: sampleSizes.map(size => ({n: size, power: approximatePower(size, amplitude, alpha)})),
    required: powerTargets.map(power => ({power, n: requiredEvents(amplitude, alpha, power)})),
  };
}

export const scenarioIds = ['baseline', 'exposure', 'season', 'cut', 'energy', 'direction', 'small', 'tail', 'combined'];

function gaussian(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(turn * random());
}

export function simulateSystematics(settings, progress = () => {}) {
  const {n, trials, seed, amplitude, acceptance, season, relativeCut, energyError, directionError, tail, threshold, phase} = settings;
  if (n * trials > 1_500_000) throw new Error('size-limit');
  const random = randomGenerator(seed);
  const sums = scenarioIds.map(id => ({id, totalN: 0, sumA: 0, sumB: 0, sumR: 0, sumR2: 0, hits: 0, valid: 0}));
  const phaseRad = phase * radians;
  for (let trial = 0; trial < trials; trial++) {
    const moments = scenarioIds.map(() => ({n: 0, c: 0, s: 0}));
    for (let i = 0; i < n; i++) {
      const energy = 2 * (1 - random() * (1 - 100 ** -1.7)) ** (-1 / 1.7);
      const ra = sampleAngle(amplitude * (energy > 8 ? 1 : 0.35), random) + phaseRad;
      const measuredEnergy = energy * Math.exp(energyError * gaussian(random));
      const blurred = ra + directionError * radians * gaussian(random);
      let month;
      do { month = Math.floor(12 * random()); }
      while ((1 + season) * random() > 1 + season * Math.cos(turn * month / 12));
      const keepSeason = 1.25 * random() <= 1 + 0.25 * Math.cos(ra - turn * month / 12);
      const keepRA = (1 + acceptance) * random() <= 1 + acceptance * Math.cos(ra);
      const keep = energy > threshold;
      const include = [keep, keep && keepRA, keep && keepSeason, energy > threshold * (1 + relativeCut),
        measuredEnergy > threshold, keep, keep && i % 3 === 0, keep,
        measuredEnergy > threshold * (1 + relativeCut) && keepRA && keepSeason];
      include.forEach((value, j) => {
        if (!value) return;
        const angle = j === 5 || j === 8 ? blurred : ra;
        moments[j].n++;
        moments[j].c += Math.cos(angle);
        moments[j].s += Math.sin(angle);
      });
    }
    for (const index of [7, 8]) {
      moments[index].n += tail;
      moments[index].c += tail * Math.cos(phaseRad + Math.PI / 2);
      moments[index].s += tail * Math.sin(phaseRad + Math.PI / 2);
    }
    moments.forEach(({n, c, s}, j) => {
      const row = sums[j];
      row.totalN += n;
      if (!n) return;
      const fit = harmonicFromSums(n, c, s);
      row.sumA += fit.a; row.sumB += fit.b; row.sumR += fit.amplitude; row.sumR2 += fit.amplitude ** 2;
      row.hits += Number(fit.p < 0.05);
      row.valid++;
    });
    if ((trial + 1) % 10 === 0) progress((trial + 1) / trials);
  }
  return sums.map(({id, totalN, sumA, sumB, sumR, sumR2, hits, valid}) => {
    const meanR = valid ? sumR / valid : null;
    return {
      id, meanN: totalN / trials, meanR, meanA: valid ? sumA / valid : null, meanB: valid ? sumB / valid : null,
      sdR: valid ? Math.sqrt(Math.max(0, sumR2 / valid - meanR ** 2)) : null,
      phase: valid && Math.hypot(sumA, sumB) > 1e-14 ? wrapDegrees(Math.atan2(sumB, sumA) / radians) : null,
      detection: valid ? hits / valid : null, valid,
    };
  });
}
