import {passesCuts} from '../lab/catalogue.mjs';
import {approximatePower, harmonicFromSums} from '../lab/rayleigh.mjs';
import {randomGenerator} from '../random.mjs';
import {dateCounts, energyStats, histogram} from './data.mjs';

const radians = Math.PI / 180;
export const energyEdges = [2, 4, 8, 16, 32];
export const energyThresholds = [2, 4, 6, 8, 10, 12, 16, 20, 32];
export const zenithCuts = [30, 40, 45, 50, 55, 60];
export const smallSample = 30;

function confidence(n, a, b, cc, ss, cs) {
  const varianceCos = n < 2 ? null : Math.max(0, (4 * cc - n * a ** 2) / (n - 1));
  const varianceSin = n < 2 ? null : Math.max(0, (4 * ss - n * b ** 2) / (n - 1));
  const covariance = n < 2 ? 0 : (4 * cs - n * a * b) / (n - 1);
  const largest = n < 2 ? 0 : (varianceCos + varianceSin + Math.hypot(varianceCos - varianceSin, 2 * covariance)) / 2;
  const approximate = n >= smallSample;
  const radius = approximate ? Math.sqrt(-2 * Math.log(0.05) * largest / n) : 4 * Math.sqrt(Math.log(80) / n);
  return {radius, approximate, seA: n < 2 ? null : Math.sqrt(varianceCos / n), seB: n < 2 ? null : Math.sqrt(varianceSin / n)};
}

export function estimate(angles, order = 1) {
  const n = angles.length;
  let c = 0, s = 0, cc = 0, ss = 0, cs = 0;
  for (const angle of angles) {
    const x = Math.cos(order * angle * radians);
    const y = Math.sin(order * angle * radians);
    c += x; s += y; cc += x * x; ss += y * y; cs += x * y;
  }
  const estimate = harmonicFromSums(n, c, s, order);
  if (!n) return {...estimate, order, lower: null, upper: null, phaseError: null, seA: null, seB: null, radius: null};
  const {radius, approximate, seA, seB} = confidence(n, estimate.a, estimate.b, cc, ss, cs);
  return {
    ...estimate, order, seA, seB, radius, approximate,
    lower: Math.max(0, estimate.amplitude - radius),
    upper: Math.min(2, estimate.amplitude + radius),
    phaseError: radius < estimate.amplitude ? Math.asin(radius / estimate.amplitude) / (order * radians) : null,
  };
}

function selection(events, lo, hi, zenith) {
  return events.flatMap((event, i) => passesCuts(event, lo, hi, zenith) ? [i] : []);
}

export function catalogueStudy(events, settings) {
  const {mainEnergy, mainZenith, edges, thresholds, injection, alpha} = settings;
  const specs = [
    {id: 'main', family: 'main', lo: mainEnergy, hi: Infinity, zenith: mainZenith},
    {id: 'low', family: 'reference', lo: 4, hi: 8, zenith: 60},
    {id: 'high', family: 'reference', lo: 8, hi: Infinity, zenith: 60},
    ...edges.map((lo, i) => ({id: 'interval-' + i, family: 'interval', lo, hi: edges[i + 1] ?? Infinity, zenith: mainZenith})),
    ...thresholds.map((lo, i) => ({id: 'threshold-' + i, family: 'threshold', lo, hi: Infinity, zenith: mainZenith})),
    ...zenithCuts.map((zenith, i) => ({id: 'zenith-' + i, family: 'zenith', lo: mainEnergy, hi: Infinity, zenith})),
    ...thresholds.flatMap((lo, i) => zenithCuts.map((zenith, j) => ({
      id: 'grid-' + i + '-' + j, family: 'grid', lo, hi: Infinity, zenith,
    }))),
  ];
  const indices = specs.map(spec => selection(events, spec.lo, spec.hi, spec.zenith));
  const summaries = specs.map(({hi, ...spec}, i) => {
    const selected = indices[i].map(index => events[index]);
    const angles = selected.map(event => event.ra);
    return {
      ...spec, hi: Number.isFinite(hi) ? hi : null,
      ...energyStats(selected), harmonic: estimate(angles),
      power: angles.length ? approximatePower(angles.length, injection, alpha) : null,
    };
  });
  const primary = indices[0].map(index => events[index]);
  const angles = primary.map(event => event.ra);
  const orders = [summaries[0].harmonic, estimate(angles, 2)];
  return {
    study: {
      rows: summaries, orders,
      rightAscension: histogram(angles, Array.from({length: 19}, (_, i) => i * 20)),
      temporal: temporal(primary), influence: influence(primary, orders[0]),
    },
    indices,
  };
}

function temporal(events) {
  const dated = events.filter(event => event.date);
  const counts = dateCounts(dated);
  const years = Object.keys(counts.years).map(Number);
  const groups = new Map(years.map(year => [year, []]));
  for (const event of dated) groups.get(Number(event.date.slice(0, 4))).push(event);
  const total = estimate(dated.map(event => event.ra));
  const fullC = total.a * total.n / 2;
  const fullS = total.b * total.n / 2;
  const byYear = [];
  let c = 0, s = 0, n = 0;
  for (const year of years) {
    const selected = groups.get(year);
    const result = estimate(selected.map(event => event.ra));
    const yearC = result.a * result.n / 2;
    const yearS = result.b * result.n / 2;
    c += yearC; s += yearS; n += result.n;
    byYear.push({
      year, n: result.n, a: result.a, b: result.b,
      cumulative: harmonicFromSums(n, c, s),
      omitted: harmonicFromSums(total.n - result.n, fullC - yearC, fullS - yearS),
    });
  }
  const periods = [...new Set(years.map(year => 10 * Math.floor(year / 10)))].map(start => {
    const values = dated.filter(event => Number(event.date.slice(0, 4)) >= start && Number(event.date.slice(0, 4)) < start + 10);
    return {start, n: values.length, ...energyStats(values), energy: histogram(values.map(event => event.energy), [0, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024])};
  });
  return {...counts, n: events.length, byYear, full: total, periods};
}

function influence(events, full) {
  if (events.length < 2) return {n: 0, maxVectorShift: null, minAmplitude: null, maxAmplitude: null, distribution: null};
  const c = full.a * full.n / 2;
  const s = full.b * full.n / 2;
  let maxVectorShift = 0, minAmplitude = 2, maxAmplitude = 0;
  const shifts = [];
  for (const {ra} of events) {
    const omitted = harmonicFromSums(full.n - 1, c - Math.cos(ra * radians), s - Math.sin(ra * radians));
    const delta = Math.hypot(omitted.a - full.a, omitted.b - full.b);
    shifts.push(delta);
    maxVectorShift = Math.max(maxVectorShift, delta);
    minAmplitude = Math.min(minAmplitude, omitted.amplitude);
    maxAmplitude = Math.max(maxAmplitude, omitted.amplitude);
  }
  const edges = Array.from({length: 11}, (_, i) => i * (maxVectorShift || 1) / 10);
  return {n: events.length, maxVectorShift, minAmplitude, maxAmplitude, distribution: histogram(shifts, edges)};
}

/** Simulate one right ascension per event and reuse it across all cuts. */
export function calibrateCatalogue(study, indices, trials, seed, progress = () => {}) {
  const memberships = new Map();
  indices.forEach((cut, i) => cut.forEach(index => {
    if (!memberships.has(index)) memberships.set(index, []);
    memberships.get(index).push(i);
  }));
  const groups = new Map();
  for (const membershipsOfEvent of memberships.values()) {
    const key = membershipsOfEvent.join(',');
    if (!groups.has(key)) groups.set(key, {cut: membershipsOfEvent, n: 0});
    groups.get(key).n++;
  }
  if (memberships.size * trials > 25_000_000) throw new Error('size-limit');
  const z = study.rows.map(row => row.harmonic.z);
  const sizes = indices.map(cut => cut.length);
  const families = ['interval', 'threshold', 'zenith', 'grid', 'joint'].map(name => {
    const rows = study.rows.flatMap((row, i) => z[i] !== null && (row.family === name ||
      (name === 'joint' && ['interval', 'threshold', 'zenith', 'grid'].includes(row.family))) ? [i] : []);
    const best = rows.reduce((previous, i) => previous === null || z[i] > z[previous] ? i : previous, null);
    return {name, rows, best, hits: 0};
  });
  const c = new Float64Array(z.length);
  const s = new Float64Array(z.length);
  const hits = new Uint32Array(z.length);
  const nullValues = new Float64Array(z.length);
  const random = randomGenerator(seed);
  let secondHits = 0;
  for (let trial = 0; trial < trials; trial++) {
    c.fill(0); s.fill(0);
    let c2 = 0, s2 = 0;
    for (const {cut, n} of groups.values()) {
      let x = 0, y = 0;
      const isPrimary = cut[0] === 0;
      for (let j = 0; j < n; j++) {
        const angle = 2 * Math.PI * random();
        const cos = Math.cos(angle), sin = Math.sin(angle);
        x += cos; y += sin;
        if (isPrimary) { c2 += cos * cos - sin * sin; s2 += 2 * sin * cos; }
      }
      for (const i of cut) { c[i] += x; s[i] += y; }
    }
    for (let i = 0; i < sizes.length; i++) {
      if (!sizes[i]) continue;
      nullValues[i] = (c[i] ** 2 + s[i] ** 2) / sizes[i];
      if (nullValues[i] >= z[i] - 1e-12) hits[i]++;
    }
    if (sizes[0] && (c2 ** 2 + s2 ** 2) / sizes[0] >= study.orders[1].z - 1e-12) secondHits++;
    for (const family of families) {
      if (family.best !== null && family.rows.some(i => nullValues[i] >= z[family.best] - 1e-12)) family.hits++;
    }
    if ((trial + 1) % 40 === 0) progress((trial + 1) / trials);
  }
  const p = count => (count + 1) / (trials + 1);
  return {
    trials, seed, second: sizes[0] ? p(secondHits) : null,
    rows: Object.fromEntries(study.rows.map((row, i) => [row.id, sizes[i] ? p(hits[i]) : null])),
    families: Object.fromEntries(families.map(({name, best, hits, rows}) => [name, {
      cuts: rows.length, best: best === null ? null : study.rows[best].id,
      rawP: best === null ? null : study.rows[best].harmonic.p,
      p: best === null ? null : p(hits),
    }])),
  };
}
