import {angleToPixel, pixelCenter} from './healpix.mjs';
import {siteLatitude, zenithLimit} from './catalogue.mjs';

const radians = Math.PI / 180;
export const mapNside = 16;

export function geometricExposure(declination, latitude = siteLatitude, maxZenith = zenithLimit) {
  const dec = declination * radians;
  const site = latitude * radians;
  const projection = Math.cos(site) * Math.cos(dec);
  const constant = Math.sin(site) * Math.sin(dec);
  const edge = (Math.cos(maxZenith * radians) - constant) / projection;
  const hour = Math.acos(Math.max(-1, Math.min(1, edge)));
  return Math.max(0, projection * Math.sin(hour) + hour * constant);
}

export function signedLiMa(on, off, fraction) {
  const total = on + off;
  if (!total || fraction <= 0 || fraction >= 1) return NaN;
  const expected = total * fraction;
  const onTerm = on > 0 ? on * Math.log(on / expected) : 0;
  const offTerm = off > 0 ? off * Math.log(off / (total * (1 - fraction))) : 0;
  return Math.sign(on - expected) * Math.sqrt(Math.max(0, 2 * (onTerm + offTerm)));
}

export function makeSkyGrid(nside = mapNside) {
  const centers = Array.from({length: 12 * nside ** 2}, (_, i) => pixelCenter(nside, i));
  const raw = centers.map(center => geometricExposure(center.latitude));
  const normalisation = raw.reduce((sum, value) => sum + value, 0);
  return {nside, centers, exposure: Float64Array.from(raw, value => value / normalisation)};
}

export function diskKernel(grid, radius) {
  const limit = Math.cos(radius * radians);
  const {centers, exposure} = grid;
  const neighbourhoods = [];
  const fractions = new Float64Array(centers.length);
  for (let i = 0; i < centers.length; i++) {
    const {x, y, z} = centers[i];
    const neighbours = [];
    let fraction = 0;
    for (let j = 0; j < centers.length; j++) {
      const point = centers[j];
      if (x * point.x + y * point.y + z * point.z < limit) continue;
      neighbours.push(j);
      fraction += exposure[j];
    }
    neighbourhoods.push(Uint16Array.from(neighbours));
    fractions[i] = fraction;
  }
  return {neighbourhoods, fractions};
}

export function analyseMaps(events, grid, kernel) {
  const counts = new Uint32Array(grid.centers.length);
  for (const event of events) counts[angleToPixel(grid.nside, event.ra, event.dec)]++;
  const smoothedCounts = new Uint32Array(counts.length);
  const flux = new Float64Array(counts.length).fill(NaN);
  const significance = new Float64Array(counts.length).fill(NaN);
  for (let i = 0; i < counts.length; i++) {
    let count = 0;
    for (const neighbour of kernel.neighbourhoods[i]) count += counts[neighbour];
    smoothedCounts[i] = count;
    const fraction = kernel.fractions[i];
    if (events.length && grid.exposure[i] > 0 && fraction > 0 && fraction < 1) {
      flux[i] = count / (events.length * fraction);
      significance[i] = signedLiMa(count, events.length - count, fraction);
    }
  }
  return {count: smoothedCounts, exposure: kernel.fractions, flux, significance};
}
