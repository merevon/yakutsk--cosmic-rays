import { R, angular, centerOf } from './geometry.mjs';
import { wrapDegrees } from '../sky/coordinates.mjs';
export const c = 0.299792458; // m/ns
export const separation = (a, b) => angular(centerOf(a.az, 90 - a.theta), centerOf(b.az, 90 - b.theta));
export function direction(theta, az) {
  return [Math.sin(theta * R) * Math.sin(az * R), Math.sin(theta * R) * Math.cos(az * R)];
}
// Centering eliminates the unknown clock offset. x and y can also be Jacobian columns.
export function linear(data) {
  let W = 0,
    X = 0,
    Y = 0,
    T = 0;
  for (const { x, y, time, w = 1 } of data) {
    W += w;
    X += w * x;
    Y += w * y;
    T += w * time;
  }
  if (!W || data.length < 3) return null;
  X /= W;
  Y /= W;
  T /= W;
  let a = 0,
    b = 0,
    d = 0,
    f = 0,
    g = 0;
  for (const { x, y, time, w = 1 } of data) {
    a += w * (x - X) ** 2;
    b += w * (x - X) * (y - Y);
    d += w * (y - Y) ** 2;
    f += w * (x - X) * (time - T);
    g += w * (y - Y) * (time - T);
  }
  const det = a * d - b * b;
  if (det <= 1e-12 * (a + d) ** 2) return null;
  const u = (f * d - b * g) / det,
    v = (g * a - b * f) / det;
  return { u, v, offset: T - u * X - v * Y, inv: [d / det, -b / det, a / det] };
}
export function planar(points) {
  const fit = linear(points);
  if (!fit) return null;
  const sin = c * Math.hypot(fit.u, fit.v);
  if (sin >= 1) return null;
  return {
    ...fit,
    theta: Math.asin(sin) / R,
    az: sin < 1e-12 ? 0 : wrapDegrees(Math.atan2(-fit.u, -fit.v) / R),
  };
}
