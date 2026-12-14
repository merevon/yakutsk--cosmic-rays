import { wrapDegrees as wrap } from '../sky/coordinates.mjs';
import { observatories } from '../particle/observatories.mjs';
export const R = Math.PI / 180;
export const clamp = (x) => Math.min(1, Math.max(-1, x));
export function sidereal(utc, longitude = 0) {
  const d = (Date.parse(utc + 'Z') - Date.UTC(2000, 0, 1, 12)) / 86400000,
    t = d / 36525;
  return wrap(280.46061837 + 360.98564736629 * d + 0.000387933 * t * t - (t * t * t) / 38710000 + longitude);
}
export function localAt(site, utc, ra, dec) {
  const lst = sidereal(utc, site.longitude),
    hour = wrap(lst - ra + 180) - 180;
  const d = dec * R,
    p = site.latitude * R,
    H = hour * R;
  const east = -Math.cos(d) * Math.sin(H),
    north = Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(H);
  const up = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H);
  const theta = Math.atan2(Math.hypot(east, north), up) / R;
  return {
    ra,
    dec,
    lst,
    hour,
    theta,
    alt: 90 - theta,
    az: Math.hypot(east, north) < 1e-12 ? null : wrap(Math.atan2(east, north) / R),
  };
}
export function celestial(site, utc, theta, az) {
  const p = site.latitude * R,
    a = az * R,
    z = theta * R;
  const east = Math.sin(z) * Math.sin(a),
    north = Math.sin(z) * Math.cos(a),
    up = Math.cos(z);
  const hour = Math.atan2(-east, Math.cos(p) * up - Math.sin(p) * north) / R;
  return {
    ra: wrap(sidereal(utc, site.longitude) - hour),
    dec: Math.asin(clamp(Math.sin(p) * up + Math.cos(p) * north)) / R,
  };
}
export const arrays = (sample) =>
  observatories.map((o) =>
    o.id !== 'auger'
      ? o
      : { ...o, zenith: sample === 'vertical' ? 60 : 80, min: sample === 'inclined' ? 60 : 0 }
  );
export const accepts = (o, theta) =>
  theta <= o.zenith + 1e-9 && theta >= 0 && (!o.min || theta > o.min + 1e-9);
export const centerOf = (ra, dec) => [
  Math.cos(dec * R) * Math.cos(ra * R),
  Math.cos(dec * R) * Math.sin(ra * R),
  Math.sin(dec * R),
];
export function angular(a, b) {
  return (2 * Math.asin(clamp(Math.hypot(...a.map((x, i) => x - b[i])) / 2))) / R;
}
