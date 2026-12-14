import { randomGenerator } from '../random.mjs';
import { centerOf, angular } from './geometry.mjs';
import { simulateSpace } from '../particle/model.mjs';
export const yearsPerMpc = 3.0856775814913673e22 / 299792458 / 31557600;
export const larmor = (energy, z, B) =>
  B ? (1e18 * energy) / (299792458 * z * Math.abs(B) * 1e-13) / 3.0856775814913673e22 : Infinity;
const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u];
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const norm = (v) => Math.hypot(...v);
export function boris(position, initial, length, steps, field, rigidity, sign = 1) {
  const ds = length / steps,
    q = sign / larmor(rigidity, 1, 1);
  let p = position,
    v = initial,
    drift = 0;
  const path = [p],
    stride = Math.ceil(steps / 2500);
  for (let i = 0; i < steps; i++) {
    const mid = add(p, v, ds / 2),
      t = field(mid).map((b) => (q * ds * b) / 2);
    const prime = add(v, cross(v, t));
    v = add(v, cross(prime, t), 2 / (1 + norm(t) ** 2));
    p = add(mid, v, ds / 2);
    drift = Math.max(drift, Math.abs(norm(v) - 1));
    if ((i + 1) % stride === 0 || i === steps - 1) path.push(p);
  }
  const chord = norm(add(p, position, -1));
  return {
    path,
    v,
    p,
    steps,
    drift,
    chord,
    length,
    time: length * yearsPerMpc,
    delay: Math.max(0, length - chord) * yearsPerMpc,
    angle: angular(initial, v),
  };
}
export function transport(s) {
  const z = s.nucleus.z,
    rigidity = s.energy / z,
    L = s.distance;
  if (s.trace === 'basic') {
    const b = simulateSpace(s);
    if (!b.valid) return { invalid: 'rms', rms: b.radians };
    const path = b.path.map(({ s, x, y }) => [s, x, y]);
    const length = path.reduce((sum, p, i) => (i ? sum + norm(add(p, path[i - 1], -1)) : 0), 0);
    return {
      path,
      angle: (b.arrival * 180) / Math.PI,
      chord: L,
      length,
      time: length * yearsPerMpc,
      delay: Math.max(0, length - L) * yearsPerMpc,
      rms: b.radians,
    };
  }
  const back = s.trace === 'back',
    v = centerOf(back ? s.ra : s.sourceRa, back ? s.dec : s.sourceDec).map((x) => (back ? x : -x));
  const minL = larmor(rigidity, 1, Math.hypot(...[s.bx, s.by, s.bz]) + s.turb);
  const steps = Math.max(
    1,
    Math.ceil(L / Math.min(s.step, minL * 0.04, s.turb ? s.coherence / 8 : Infinity))
  );
  if (steps > 150000) return { invalid: 'steps', steps };
  const B = (p) => {
    if (!s.turb) return [s.bx, s.by, s.bz];
    // Seeded stationary cells, independent of step count and traversal order.
    const r = randomGenerator(
      p.reduce((a, x) => Math.imul(a ^ Math.floor(x / s.coherence), 16777619), s.seed)
    );
    const z = 2 * r() - 1,
      a = 2 * Math.PI * r(),
      b = s.turb * Math.sqrt(1 - z * z);
    return [s.bx + b * Math.cos(a), s.by + b * Math.sin(a), s.bz + s.turb * z];
  };
  return boris([0, 0, 0], v, L, steps, B, rigidity, back ? -1 : 1);
}
