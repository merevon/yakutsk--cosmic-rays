import { randomGenerator } from '../random.mjs';
import { wrapDegrees } from '../sky/coordinates.mjs';
import { observatories, surfaceLayout } from '../particle/observatories.mjs';
import { R } from './geometry.mjs';
import { direction, separation, c, linear, planar } from './timing.mjs';
import { gaussian, catalogue } from './ensemble.mjs';
export function layout(s) {
  const site = observatories.find((o) => o.id === s.layout);
  if (site) return surfaceLayout(site).map((p) => ({ x: p.x * 1000, y: p.y * 1000 }));
  if (s.layout === 'custom') {
    const points = catalogue(s.stations);
    if (points.length > 250 || points.some((p) => p.some((x) => Math.abs(x) > 50000))) throw Error('layout');
    return points.map(([x, y]) => ({ x, y }));
  }
  const tri = s.layout !== 'square',
    points = [],
    hex = s.layout === 'hex';
  const rows = hex ? 11 : 7,
    cols = hex || s.layout === 'long' ? 11 : 7;
  for (let j = -(rows - 1) / 2; j <= (rows - 1) / 2; j++)
    for (let i = -(cols - 1) / 2; i <= (cols - 1) / 2; i++) {
      points.push({
        x: (i + (tri && j % 2 ? 0.5 : 0)) * s.pitch,
        y: j * s.pitch * (tri ? Math.sqrt(0.75) : 1),
      });
    }
  if (hex) return points.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).slice(0, 40);
  return points;
}
// Coordinates are in metres, time in ns. The apparent source is above the core towards the arrival.
export function expected(x, y, s, model = s.front) {
  const [east, north] = direction(s.angle, s.az),
    h = 1000 * s.height,
    dx = x - s.coreX,
    dy = y - s.coreY;
  if (model === 'plane') return -(dx * east + dy * north) / c;
  const z = Math.cos(s.angle * R);
  return Math.hypot(dx - (h * east) / z, dy - (h * north) / z, h) / c;
}
export function generate(s) {
  const r = randomGenerator(s.seed),
    coords = layout(s),
    [u, v] = direction(s.angle, s.az);
  const ordered = coords.slice().sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  return ordered.slice(0, s.count).map(({ x, y }, i) => {
    const dx = x - s.coreX,
      dy = y - s.coreY;
    const radial2 = Math.max(0, dx * dx + dy * dy - (dx * u + dy * v) ** 2);
    const signal = s.energy / (1 + radial2 / s.width ** 2);
    const sigma = s.noise / Math.sqrt(Math.max(1, signal));
    const dead = r() < s.dead / 100;
    return {
      x,
      y,
      id: i + 1,
      sigma,
      time: expected(x, y, s) + sigma * gaussian(r),
      dead,
      signal,
      on: !dead && signal >= s.threshold,
    };
  });
}
function evaluate(points, model, u, v, s) {
  const h = s.height * 1000;
  const rows = points.map((p) => {
    const x = p.x - s.coreX,
      y = p.y - s.coreY;
    if (model === 'plane') return { x: -x / c, y: -y / c, w: p.w, time: p.time + (x * u + y * v) / c };
    const a = h * u - x,
      b = h * v - y,
      l = Math.hypot(a, b, h);
    return { x: (h * a) / (l * c), y: (h * b) / (l * c), w: p.w, time: p.time - l / c };
  });
  const weight = rows.reduce((z, p) => z + p.w, 0);
  const offset = rows.reduce((z, p) => z + p.w * p.time, 0) / weight;
  const residuals = rows.map((p) => p.time - offset);
  const value = rows.reduce((z, p, i) => z + p.w * residuals[i] ** 2, 0);
  return { value, offset, rows, residuals };
}
function grid(points, s) {
  let best = { value: Infinity },
    step = 1;
  for (let round = 0; round < 10; round++) {
    const x = best.u || 0,
      y = best.v || 0,
      range = round ? 3 : 6;
    for (let i = -range; i <= range; i++)
      for (let j = -range; j <= range; j++) {
        const u = x + i * step,
          v = y + j * step;
        if (Math.hypot(u, v) > Math.tan(85 * R)) continue;
        const { value } = evaluate(points, 'sphere', u, v, s);
        if (value < best.value) best = { u, v, value };
      }
    step /= 3;
  }
  return best;
}
export function fitFront(data, s, method = s.method) {
  const weighted = method !== 'ls';
  const points = data
    .filter((p) => p.on)
    .map((p) => ({ ...p, w: weighted && p.sigma ? 1 / p.sigma ** 2 : 1 }));
  if (points.length < Math.max(3, s.minimum) || !linear(points)) return null;
  const plane = planar(points);
  const model = ['sphere', 'grid'].includes(method) ? 'sphere' : 'plane';
  if (!plane && model === 'plane') return null;
  let u = plane ? -plane.u * c : 0,
    v = plane ? -plane.v * c : 0;
  if (model === 'sphere') {
    if (method === 'grid') ({ u, v } = grid(points, s));
    else {
      const z = Math.sqrt(Math.max(0.01, 1 - u * u - v * v));
      u /= z;
      v /= z;
      for (let i = 0; i < 60; i++) {
        const a = evaluate(points, model, u, v, s),
          delta = linear(a.rows);
        if (!delta) return null;
        if (Math.hypot(delta.u, delta.v) < 1e-10) break;
        let scale = 1;
        while (
          scale > 1e-8 &&
          evaluate(points, model, u + scale * delta.u, v + scale * delta.v, s).value >= a.value
        )
          scale *= 0.5;
        if (scale <= 1e-8) break;
        u += scale * delta.u;
        v += scale * delta.v;
        if (i === 59) return null;
      }
    }
  }
  const r = Math.hypot(u, v);
  const theta = (model === 'plane' ? Math.asin(r) : Math.atan(r)) / R,
    az = r > 1e-11 ? wrapDegrees(Math.atan2(u, v) / R) : 0;
  if (!(theta >= 0 && theta < 89.999) || (method === 'grid' && theta > 84.999)) return null;
  const { residuals, offset, rows } = evaluate(points, model, u, v, s);
  const chi2 = s.noise ? points.reduce((a, p, i) => a + (residuals[i] / p.sigma) ** 2, 0) : null;
  const info = linear(rows.map((q, i) => ({ ...q, w: points[i].sigma ? 1 / points[i].sigma ** 2 : 1 })));
  if (!info) return null;
  const [a, b, d] = info.inv;
  const radial = r > 1e-12 ? (a * u * u + 2 * b * u * v + d * v * v) / (r * r) : a;
  const tangent = Math.max(0, a + d - radial);
  const variance =
    model === 'plane' ? radial / (1 - r * r) + tangent : radial / (1 + r * r) ** 2 + tangent / (1 + r * r);
  const uncertainty = s.noise && weighted ? Math.sqrt(variance) / R : null;
  return {
    theta,
    az,
    offset,
    chi2,
    ndf: points.length - 3,
    uncertainty,
    residuals,
    error: separation({ theta, az }, { theta: s.angle, az: s.az }),
  };
}
export function trial(s) {
  const points = generate(s);
  return { points, fit: fitFront(points, s) };
}
export function sweep(s, key, values, N = 12) {
  return values.map((v) => {
    const errors = [];
    for (let j = 0; j < N; j++) {
      const { fit } = trial({ ...s, [key]: v, seed: (s.seed + j) >>> 0 });
      if (fit) errors.push(fit.error);
    }
    return {
      value: v,
      n: errors.length,
      mean: errors.length ? errors.reduce((a, b) => a + b) / errors.length : null,
    };
  });
}
