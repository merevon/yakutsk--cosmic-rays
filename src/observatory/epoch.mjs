import { galacticToEquatorial, equatorialToGalactic, wrapDegrees } from '../sky/coordinates.mjs';
import { R, centerOf } from './geometry.mjs';
// IAU 1976 precession, J2000 to mean equator of date. Neglect the FK5–ICRS frame bias.
export function galacticFrame(utc) {
  const T = (Date.parse(utc + 'Z') - Date.UTC(2000, 0, 1, 12)) / (36525 * 86400000);
  const zeta = ((2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * R) / 3600;
  const z = ((2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * R) / 3600;
  const theta = ((2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * R) / 3600;
  const spin = ([x, y, w], a) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y, w];
  const tilt = ([x, y, w], a) => [Math.cos(a) * x - Math.sin(a) * w, y, Math.sin(a) * x + Math.cos(a) * w];
  const vector = (p) => centerOf(p.longitude, p.latitude);
  const angles = ([x, y, w]) => ({
    longitude: wrapDegrees(Math.atan2(y, x) / R),
    latitude: Math.atan2(w, Math.hypot(x, y)) / R,
  });
  return {
    fromGal: (p) => angles(spin(tilt(spin(vector(galacticToEquatorial(p)), zeta), theta), z)),
    toGal: (p) => equatorialToGalactic(angles(spin(tilt(spin(vector(p), -z), -theta), -zeta))),
  };
}
