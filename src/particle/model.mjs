import {randomGenerator} from '../random.mjs';
import {surfaceLayout, withinAcceptance} from './observatories.mjs';

export const nuclei = {
  proton: {name: 'Протон', symbol: 'p', a: 1, z: 1},
  helium: {name: 'Гелий', symbol: 'He', a: 4, z: 2},
  carbon: {name: "Углерод", symbol: "C", a: 12, z: 6},
  oxygen: {name: "Кислород", symbol: "O", a: 16, z: 8},
  silicon: {name: "Кремний", symbol: "Si", a: 28, z: 14},
  nitrogen: {name: 'Азот', symbol: 'N', a: 14, z: 7},
  iron: {name: 'Железо', symbol: 'Fe', a: 56, z: 26},
};

export const defaults = {
  nucleus: nuclei.proton, energy: 50, distance: 45, angle: 28, height: 1.4, seed: 42,
  sourceRa: 125, sourceDec: 45,
  intergalactic: true, galaxy: true, host: false, extraField: 1, coherence: 0.5,
  galacticField: 2, area: 10, threshold: 8,
};

const earthRadius = 6371;
const atmosphereTop = 112.8292;
const radians = Math.PI / 180;
const layers = [
  [4, 1222.6562, 9.9418638],
  [10, 1144.9069, 8.7815355],
  [40, 1305.5948, 6.3614304],
  [100, 540.1778, 7.7217016],
];

function normal(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function segments(config) {
  const localLength = Math.min(0.008, config.distance / 4);
  const localField = config.galacticField * 1000;
  const localCoherence = 0.00005;
  return [
    {length: localLength, field: config.hostField !== undefined ? config.hostField * 1000 : config.host ? localField : 0, coherence: localCoherence},
    {length: config.distance - 2 * localLength, field: config.intergalactic ? config.extraField : 0, coherence: config.coherence},
    {length: localLength, field: config.galaxy ? localField : 0, coherence: localCoherence},
  ];
}

function magneticVariance(config, segment) {
  const larmor = 1.081 * config.energy / (config.nucleus.z * segment.field);
  const domainLength = Math.min(segment.length, segment.coherence);
  return segment.length * domainLength / (3 * larmor ** 2);
}

export function simulateSpace(config) {
  const random = randomGenerator(config.seed ^ 0x58ab13ce);
  const media = segments(config);
  const variances = media.map(segment => magneticVariance(config, segment));
  const rms = Math.sqrt(2 * variances.reduce((sum, value) => sum + value, 0));
  if (rms > 0.35) {
    return {path: [], radians: rms, arrival: null, arrivalSlope: null, valid: false};
  }

  let s = 0;
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  const unconditioned = [{s, x, y}];
  media.forEach((segment, index) => {
    const count = Math.max(1, Math.min(160, Math.ceil(segment.length / segment.coherence)));
    const step = segment.length / count;
    const kick = Math.sqrt(variances[index] / count);
    for (let i = 0; i < count; i++) {
      const dx = kick * normal(random);
      const dy = kick * normal(random);
      x += step * (vx + dx / 2);
      y += step * (vy + dy / 2);
      vx += dx;
      vy += dy;
      s += step;
      unconditioned.push({s, x, y});
    }
  });

  // Select an initial slope that intersects Earth in this linearised domain model.
  const path = unconditioned.map(point => ({
    s: point.s,
    x: point.x - x * (point.s / s),
    y: point.y - y * (point.s / s),
  }));
  const arrivalSlope = {east: vx - x / s, north: vy - y / s};
  return {
    path,
    radians: rms,
    arrivalSlope,
    arrival: Math.atan(Math.hypot(arrivalSlope.east, arrivalSlope.north)),
    valid: true,
  };
}

export function airDensity(height) {
  if (height >= atmosphereTop) return 0;
  for (const [upper, b, c] of layers) {
    if (height < upper) return (b / (c * 1e5)) * Math.exp(-height / c);
  }
  return 1 / 1e9;
}

export function atmospherePath(angle, height) {
  const theta = angle * radians;
  const radius = earthRadius + height;
  const top = earthRadius + atmosphereTop;
  const length = Math.sqrt(top ** 2 - (radius * Math.sin(theta)) ** 2) - radius * Math.cos(theta);
  const count = Math.ceil(length / 0.16);
  const step = length / count;
  function location(s) {
    const back = length - s;
    return {
      s,
      x: s * Math.sin(theta),
      h: Math.hypot(radius + back * Math.cos(theta), back * Math.sin(theta)) - earthRadius,
    };
  }
  let depth = 0;
  const path = [{...location(0), depth}];
  for (let i = 1; i <= count; i++) {
    depth += airDensity(location((i - 0.5) * step).h) * step * 1e5;
    path.push({...location(i * step), depth});
  }
  return {length, depth, path};
}

export function pointAt(path, key, value) {
  if (value <= path[0][key]) return path[0];
  if (value >= path.at(-1)[key]) return path.at(-1);
  let lower = 0;
  let upper = path.length - 1;
  while (upper - lower > 1) {
    const mid = Math.floor((upper + lower) / 2);
    if (path[mid][key] < value) lower = mid;
    else upper = mid;
  }
  const a = path[lower];
  const b = path[upper];
  const t = (value - a[key]) / (b[key] - a[key]);
  return Object.fromEntries(Object.keys(a).map(name => [name, lerp(a[name], b[name], t)]));
}

export function showerProfile(depth, shower) {
  if (!shower.first || depth <= shower.first.depth) return 0;
  const q = (depth - shower.first.depth) / (shower.maximum - shower.first.depth);
  return Math.exp(((shower.maximum - shower.first.depth) / 72) * (Math.log(q) + 1 - q));
}

function visibleBranches(shower, seed) {
  const random = randomGenerator(seed ^ 0x359a4cd2);
  const branches = [];
  const first = shower.first.depth;
  const span = shower.depth - first;
  for (let i = 0; i < 145; i++) {
    const type = i % 9 === 0 ? 'muon' : i % 11 === 0 ? 'hadron' : 'em';
    const parent = i >= 16 && random() < 0.73 ? branches[Math.floor(random() * branches.length)] : null;
    const start = parent
      ? lerp(parent.start, parent.end, 0.25 + 0.64 * random())
      : first + span * 0.66 * random() ** 2.8;
    const initial = parent
      ? lerp(parent.initial, parent.offset, ((start - parent.start) / (parent.end - parent.start)) ** 1.32)
      : 0;
    const end = type === 'muon'
      ? shower.depth
      : Math.min(shower.depth, start + span * (0.08 + 0.41 * random()));
    const scale = type === 'muon' ? 0.45 : 0.3;
    const offset = initial + (random() - 0.5) * scale * (0.4 + (end - start) / span);
    branches.push({type, start, end, initial, offset});
  }
  return branches;
}

function simulateShower(config) {
  const random = randomGenerator(config.seed);
  const air = atmospherePath(config.angle, config.height);
  const lambda = (48 * config.nucleus.a ** -0.29) * (config.energy / 10) ** -0.045;
  const x1 = -lambda * Math.log(1 - random());
  const first = x1 < air.depth ? pointAt(air.path, 'depth', x1) : null;
  const maximum = x1 + Math.max(350, 770 + 55 * Math.log10(config.energy / 10) - 17 * Math.log(config.nucleus.a))
    + 18 * normal(random);
  const peak = first && maximum <= air.depth ? pointAt(air.path, 'depth', maximum) : null;
  const shower = {...air, lambda, first, maximum, peak};
  return {...shower, branches: first ? visibleBranches(shower, config.seed) : []};
}

function poisson(mean, random) {
  if (mean === 0) return 0;
  if (mean > 45) return Math.max(0, Math.round(mean + Math.sqrt(mean) * normal(random)));
  let product = random();
  let count = 0;
  const stop = Math.exp(-mean);
  while (product > stop) {
    count++;
    product *= random();
  }
  return count;
}

function stationArray() {
  const stations = [];
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 2) continue;
      stations.push({x: 1.5 * (q + r / 2), y: 1.5 * r * Math.sqrt(3) / 2});
    }
  }
  stations.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  return stations;
}

function simulateDetectors(config, shower, site = null) {
  const random = randomGenerator(config.seed ^ 0xbfb5de39);
  const core = {x: 0.33 + random() * 0.4, y: -0.47 + random() * 0.4};
  const theta = config.angle * radians;
  const cosTheta = Math.cos(theta);
  const emLevel = showerProfile(shower.depth, shower);
  const muLevel = shower.first
    ? (1 - Math.exp(-(shower.depth - shower.first.depth) / 240)) * Math.exp(-Math.max(0, shower.depth - 850) / 1800)
    : 0;
  const inAcceptance = !site || withinAcceptance(site, config.angle);
  const positions = site ? surfaceLayout(site) : stationArray();
  const stations = positions.map((station, i) => {
    const dx = station.x - core.x;
    const dy = station.y - core.y;
    // East and north in km. Positive along points towards the arrival.
    const az = (config.az ?? 90)*radians;
    const along = dx*Math.sin(az)+dy*Math.cos(az);
    const across = dx*Math.cos(az)-dy*Math.sin(az);
    const radius = Math.max(0.1, Math.hypot(along*cosTheta, across));
    // First-order early/late depth difference about the core, bounded at the first interaction.
    const depth = Math.max(0, shower.depth - along*Math.sin(theta)*airDensity(config.height)*1e5);
    const emLocal = config.az == null ? emLevel : showerProfile(depth, shower);
    // Opposite-charge muons of equal momentum, emitted at the profile peak.
    // For B east, horizontal deflection after projection to ground is parallel to (-sin²θ sin A cos A, -cos²θ - sin²θ cos² A).
    const length = shower.peak ? (shower.length-shower.peak.s)*1000 : 0;
    const shift = .299792458*(config.bEast||0)*1e-6*length**2/(2*(config.muP||100)*1000);
    const muDensity = sign => Math.pow(1+Math.max(.1,Math.hypot(
      along*cosTheta+sign*shift*Math.cos(az),across-sign*shift*cosTheta*Math.sin(az)))/.55,-2.35);
    const muShape=(muDensity(1)+muDensity(-1))/2;
    const muMean = config.area * cosTheta * 3.2 * (config.energy / 10) ** 0.90
      * config.nucleus.a ** 0.10 * muLevel * muShape;
    const emMean = config.area * cosTheta * 19 * (config.energy / 10)
      * emLocal * (1 + radius / 0.27) ** -3.2;
    const mu = poisson(muMean, random);
    const em = poisson(emMean, random);
    const total = mu + em;
    const delay = (-along * Math.sin(theta) + radius ** 2 / 30) / 0.299792458;
    return {
      ...station, id: i + 1, mu, em, total, muMean, emMean, delay,
      triggered: inAcceptance && total >= config.threshold,
    };
  });
  const firstTime = Math.min(...stations.map(station => station.delay));
  stations.forEach(station => { station.delay -= firstTime; });
  const radius = site ? Math.max(...positions.map(station => Math.hypot(station.x, station.y))) : null;
  return {core, stations, site, inAcceptance, radius, window: Math.max(1, ...stations.map(station => station.delay))};
}

export function simulate(config) {
  const shower = simulateShower(config);
  return {config, space: simulateSpace(config), shower, detector: simulateDetectors(config, shower)};
}

export function simulateAtObservatory(event, site, zenith) {
  const config = {...event.config, angle: zenith, height: site.altitude};
  const shower = simulateShower(config);
  return {config, space: event.space, shower, detector: simulateDetectors(config, shower, site)};
}
