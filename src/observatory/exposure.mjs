import { R, clamp, sidereal, localAt, accepts, centerOf } from './geometry.mjs';
import { wrapDegrees as wrap, inverseHammer } from '../sky/coordinates.mjs';
import { geometricExposure } from '../lab/maps.mjs';
import { geographicBasis } from '../particle/observatories.mjs';
export const cap = (r) => 2 * Math.PI * (1 - Math.cos(r * R));
export function bounds(o) {
  const lo = Math.max(-90, o.latitude - o.zenith, o.min ? o.min - 180 - o.latitude : -90);
  const hi = Math.min(90, o.latitude + o.zenith, o.min ? 180 - o.min - o.latitude : 90);
  return {
    lo,
    hi,
    daily: 2 * Math.PI * (Math.sin(R * hi) - Math.sin(R * lo)),
    instant: cap(o.zenith) - cap(o.min || 0),
    aperture: o.area * Math.PI * (Math.sin(o.zenith * R) ** 2 - Math.sin((o.min || 0) * R) ** 2),
  };
}
function edge(o, dec, cut) {
  const a = R * o.latitude,
    b = R * dec,
    k = Math.cos(a) * Math.cos(b),
    v = Math.cos(cut * R) - Math.sin(a) * Math.sin(b);
  return k < 1e-14 ? (v < 1e-14 ? 180 : 0) : Math.acos(clamp(v / k)) / R;
}
export function daily(o, dec) {
  const outer = edge(o, dec, o.zenith),
    inner = o.min ? edge(o, dec, o.min) : 0;
  const exposure =
    geometricExposure(dec, o.latitude, o.zenith) - (o.min ? geometricExposure(dec, o.latitude, o.min) : 0);
  return { hours: ((outer - inner) * 2) / 15, outer, inner, weight: Math.max(0, exposure / Math.PI) };
}
export function intervals(o, utc, ra, dec) {
  const transit = wrap(ra - sidereal(utc, o.longitude)) / 15;
  const { outer, inner } = daily(o, dec);
  const pieces = inner
    ? [
        [-outer, -inner],
        [inner, outer],
      ]
    : [[-outer, outer]];
  const ranges = [];
  for (const shift of [-24, 0, 24])
    for (const [a, b] of pieces) {
      const start = Math.max(0, transit + shift + a / 15),
        end = Math.min(24, transit + shift + b / 15);
      if (end - start > 1e-10) {
        if (ranges.length && Math.abs(start - ranges.at(-1)[1]) < 1e-10) ranges.at(-1)[1] = end;
        else ranges.push([start, end]);
      }
    }
  return ranges;
}
export function intersect(a, b) {
  return a.flatMap(([l, r]) => b.map(([x, y]) => [Math.max(l, x), Math.min(r, y)]).filter(([u, v]) => v > u));
}
export function windowWeight(o, utc, ra, dec, duration) {
  const p = o.latitude * R,
    d = dec * R,
    H = (sidereal(utc, o.longitude) - ra) * R;
  const K = Math.PI / 12;
  const primitive = (h) =>
    h * Math.sin(p) * Math.sin(d) + (Math.cos(p) * Math.cos(d) * Math.sin(H + h * K)) / K;
  return (
    intersect(intervals(o, utc, ra, dec), [[0, duration]]).reduce(
      (sum, [a, b]) => sum + primitive(b) - primitive(a),
      0
    ) / duration
  );
}
export function region(sites, utc, ra, dec, radius, n = 4096) {
  const { up, east, north } = geographicBasis(dec, ra),
    counts = [new Uint32Array(1 << sites.length), new Uint32Array(1 << sites.length)];
  const stations = sites.map((o) => ({
    o,
    v: centerOf(sidereal(utc, o.longitude), o.latitude),
    ...bounds(o),
  }));
  for (let i = 0; i < n; i++) {
    const c = 1 - ((i + 0.5) / n) * (1 - Math.cos(radius * R)),
      s = Math.sqrt(1 - c * c),
      a = i * Math.PI * (3 - Math.sqrt(5));
    const vec = up.map((u, j) => c * u + s * (Math.cos(a) * east[j] + Math.sin(a) * north[j]));
    const lat = Math.asin(clamp(vec[2])) / R;
    let now = 0,
      day = 0;
    stations.forEach(({ o, v, lo, hi }, j) => {
      if (accepts(o, Math.acos(clamp(v[0] * vec[0] + v[1] * vec[1] + v[2] * vec[2])) / R)) now |= 1 << j;
      if (lat >= lo && lat <= hi) day |= 1 << j;
    });
    counts[0][now]++;
    counts[1][day]++;
  }
  const fraction = (mask, which = 0) =>
    counts[which].reduce((sum, v, i) => sum + ((i & mask) === mask ? v : 0), 0) / n;
  const results = sites.map((o, j) => {
    const d = localAt(o, utc, ra, dec);
    return {
      ...d,
      ...bounds(o),
      ...daily(o, dec),
      maxAlt: 90 - Math.abs(o.latitude - dec),
      ranges: intervals(o, utc, ra, dec),
      fraction: fraction(1 << j),
      dayFraction: fraction(1 << j, 1),
      omega: fraction(1 << j) * cap(radius),
      projected: accepts(o, d.theta) ? o.area * Math.cos(R * d.theta) : 0,
    };
  });
  return { results, fraction, omega: cap(radius) };
}
export function inverse(x, y, projection, center, tilt = 0) {
  if (x * x + y * y > 1) return null;
  if (projection === 'hammer') return inverseHammer(2 * Math.SQRT2 * x, Math.SQRT2 * y, center);
  if (projection === 'globe') {
    const { up, east, north } = geographicBasis(tilt, center);
    const v = up.map((u, i) => u * Math.sqrt(Math.max(0, 1 - x * x - y * y)) - east[i] * x + north[i] * y);
    return { longitude: wrap(Math.atan2(v[1], v[0]) / R), latitude: Math.asin(clamp(v[2])) / R };
  }
  const a = Math.asin(y);
  return {
    longitude: wrap(center - (180 * x) / Math.max(1e-12, Math.cos(a))),
    latitude: Math.asin(clamp((2 * a + Math.sin(2 * a)) / Math.PI)) / R,
  };
}
