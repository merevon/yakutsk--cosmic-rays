import { randomGenerator } from '../random.mjs';
import { wrapDegrees } from '../sky/coordinates.mjs';
import { galacticFrame } from './epoch.mjs';
import { geographicBasis } from '../particle/observatories.mjs';
import { R, arrays, clamp, accepts, localAt } from './geometry.mjs';
import { direction, separation, c, planar } from './timing.mjs';
export const gaussian = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const uniform = (r) => ({ ra: 360 * r(), dec: Math.asin(2 * r() - 1) / R });
export function catalogue(text, width = 2) {
  const rows = text
    .trim()
    .split(/\n|;/)
    .map((s) =>
      s
        .trim()
        .split(/[,\s]+/)
        .map(Number)
    );
  if (rows.some((row) => row.length !== width || !row.every(Number.isFinite))) throw Error('format');
  return rows;
}
export function generator(s, r) {
  const { skyModel: m, ra, dec, spread } = s;
  const sources =
    m === 'custom'
      ? catalogue(s.sources)
      : [
          [ra, dec],
          [266.4, -28.94],
          [83.63, 22.01],
        ];
  if (sources.some(([a, b]) => a < 0 || a > 360 || Math.abs(b) > 90)) throw Error('source');
  const { fromGal: galacticToEquatorial } = galacticFrame(s.utc);
  const { up, east, north } = geographicBasis(dec, ra);
  return () => {
    if (m === 'iso') return uniform(r);
    if (m === 'point') return { ra, dec };
    if (m === 'multiple' || m === 'custom') {
      const [ra, dec] = sources[Math.floor(r() * sources.length)];
      return { ra, dec };
    }
    if (m === 'gal') {
      const { longitude, latitude } = galacticToEquatorial({
        longitude: 360 * r(),
        latitude: Math.asin((2 * r() - 1) * Math.sin(spread * R)) / R,
      });
      return { ra: longitude, dec: latitude };
    }
    let z;
    if (m === 'dipole') {
      do z = 2 * r() - 1;
      while (r() * (1 + s.dipole) > 1 + s.dipole * z);
    }
    if (m === 'gauss') {
      let d;
      do d = spread * R * Math.sqrt(-2 * Math.log(1 - r()));
      while (d > Math.PI);
      z = Math.cos(d);
    }
    if (m === 'fisher') {
      const k = 1 / (spread * R) ** 2;
      z = 1 + Math.log1p(-r() * -Math.expm1(-2 * k)) / k;
    }
    const a = 2 * Math.PI * r();
    const v = up.map(
      (u, j) => u * z + Math.sqrt(1 - z * z) * (Math.cos(a) * east[j] + Math.sin(a) * north[j])
    );
    return { ra: wrapDegrees(Math.atan2(v[1], v[0]) / R), dec: Math.asin(clamp(v[2])) / R };
  };
}
function sampler(s, r) {
  const list = s.spectrum === 'custom' ? catalogue(s.energies, 1).flat() : [];
  if (list.some((x) => x < 1 || x > 1000)) throw Error('energy');
  const weights = s.mix === 'custom' ? catalogue(s.fractions, 3)[0] : [1, 1, 1];
  const total = weights.reduce((a, b) => a + b);
  if (s.mix === 'custom' && catalogue(s.fractions, 3).length !== 1) throw Error('weights');
  if (weights.some((x) => x < 0) || !(total > 0 && Number.isFinite(total))) throw Error('weights');
  const power = (a, b, p) => (a ** (1 - p) + r() * (b ** (1 - p) - a ** (1 - p))) ** (1 / (1 - p));
  const integral = (a, b, p) => (b ** (1 - p) - a ** (1 - p)) / (1 - p);
  const low = integral(1, s.knee, s.index),
    high = integral(s.knee, 1000, s.index2) * s.knee ** (s.index2 - s.index);
  return () => {
    const E =
      s.spectrum === 'mono'
        ? s.energy
        : s.spectrum === 'custom'
          ? list[Math.floor(r() * list.length)]
          : s.spectrum === 'power'
            ? power(1, 1000, s.index)
            : r() * (low + high) < low
              ? power(1, s.knee, s.index)
              : power(s.knee, 1000, s.index2);
    const x = r() * total;
    const A = { p: 1, he: 4, fe: 56 }[s.mix] ?? (x < weights[0] ? 1 : x < weights[0] + weights[1] ? 4 : 56);
    return { E, A };
  };
}
export const energyEdges = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1001];
export function simulatePopulation(s) {
  const sites = arrays(s.sample);
  const result = sites.map((o, index) => {
    const r = randomGenerator((s.seed + index * 7919) >>> 0),
      sky = generator(s, r),
      particle = sampler(s, r);
    const stages = Array(7).fill(0),
      final = [],
      made = Array(12).fill(0),
      mass = [0, 0, 0];
    const energies = energyEdges.slice(1).map(() => [0, 0, 0, 0]),
      angles = Array.from({ length: 8 }, () => [0, 0]);
    const layout = Array.from({ length: 6 }, (_, j) => ({
      x: o.spacing * 1000 * Math.sin((j * Math.PI) / 3),
      y: o.spacing * 1000 * Math.cos((j * Math.PI) / 3),
    }));
    const n = +s.size;
    for (let i = 0; i < n; i++) {
      const { ra, dec } = sky(),
        { E, A } = particle();
      stages[0]++;
      made[Math.floor(ra / 30) % 12]++;
      mass[[1, 4, 56].indexOf(A)]++;
      const d = localAt(o, s.utc, ra - r() * 360, dec);
      if (!accepts(o, d.theta)) continue;
      stages[1]++;
      const ebin = energies[energyEdges.findIndex((x) => x > E) - 1],
        zbin = angles[Math.min(7, Math.floor(d.theta / 10))];
      ebin[0]++;
      zbin[0]++;
      if (E < s.energyMin) continue;
      stages[2]++;
      // The only projected-area factor. Six equal virtual counters, not a published detector model.
      if (r() > Math.cos(d.theta * R)) continue;
      const obsE = E * Math.exp(s.energyNoise * gaussian(r) - s.energyNoise ** 2 / 2);
      if (obsE < s.triggerEnergy) continue;
      stages[3]++;
      ebin[1]++;
      zbin[1]++;
      const [u, v] = direction(d.theta, d.az);
      const fit = planar(
        layout.map(({ x, y }) => ({ x, y, time: -(x * u + y * v) / c + s.noise * gaussian(r) }))
      );
      if (!fit) continue;
      stages[4]++;
      if (!accepts(o, fit.theta)) continue;
      stages[5]++;
      const error = separation(d, fit);
      ebin[2] += error;
      ebin[3]++;
      final.push({ ra, dec, E, A, obsE, theta: d.theta, fit: fit.theta, error });
    }
    stages[6] = final.length;
    return {
      id: o.id,
      stages,
      made,
      final,
      mass,
      energies,
      angles,
      area: o.area,
      weighted: (final.length * o.area * s.fluence) / n,
    };
  });
  if (s.compare === 'equal') {
    const n = Math.min(...result.map((v) => v.final.length));
    for (const v of result) {
      v.final.length = n;
      v.stages[6] = n;
    }
  }
  return { source: 'simulation', result };
}
