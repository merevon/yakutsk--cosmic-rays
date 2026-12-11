const radians = Math.PI / 180;
const quarterTurn = Math.PI / 2;

function positiveModulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

/** RING index for longitude and latitude in degrees. */
export function angleToPixel(nside, longitude, latitude) {
  const z = Math.sin(latitude * radians);
  const absZ = Math.abs(z);
  const longitudeQuarter = positiveModulo(longitude, 360) / 90;
  const ringWidth = 4 * nside;
  const polarCount = 2 * nside * (nside - 1);

  if (absZ <= 2 / 3) {
    const t = nside * (0.5 + longitudeQuarter);
    const u = nside * 0.75 * z;
    const ascending = Math.floor(t - u);
    const descending = Math.floor(t + u);
    const ring = nside + 1 + ascending - descending;
    const shift = 1 - (ring & 1);
    const pixel = Math.floor((ascending + descending - nside + shift + 1) / 2);
    return polarCount + (ring - 1) * ringWidth + positiveModulo(pixel, ringWidth);
  }

  const offset = longitudeQuarter % 1;
  const t = nside * Math.sqrt(3 * (1 - absZ));
  const ring = Math.floor(offset * t) + Math.floor((1 - offset) * t) + 1;
  const index = Math.floor(longitudeQuarter * ring);
  return z > 0
    ? 2 * ring * (ring - 1) + index
    : 12 * nside ** 2 - 2 * ring * (ring + 1) + index;
}

/** Cartesian direction and coordinates of a HEALPix RING pixel centre. */
export function pixelCenter(nside, pixel) {
  const count = 12 * nside ** 2;
  const polarCount = 2 * nside * (nside - 1);
  let z;
  let phi;
  if (pixel < polarCount) {
    const ring = Math.floor((1 + Math.sqrt(1 + 2 * pixel)) / 2);
    const offset = pixel + 1 - 2 * ring * (ring - 1);
    z = 1 - (ring / nside) ** 2 / 3;
    phi = (offset - 0.5) * quarterTurn / ring;
  } else if (pixel < count - polarCount) {
    const ring = Math.floor((pixel - polarCount) / (4 * nside)) + nside;
    const offset = (pixel - polarCount) % (4 * nside) + 1;
    const shift = ((ring + nside) & 1) ? 1 : 0.5;
    z = (2 * nside - ring) * 2 / (3 * nside);
    phi = (offset - shift) * quarterTurn / nside;
  } else {
    const reverse = count - pixel;
    const ring = Math.floor((1 + Math.sqrt(2 * reverse - 1)) / 2);
    const offset = 4 * ring + 1 - (reverse - 2 * ring * (ring - 1));
    z = -1 + (ring / nside) ** 2 / 3;
    phi = (offset - 0.5) * quarterTurn / ring;
  }
  const transverse = Math.sqrt(Math.max(0, 1 - z * z));
  return {
    longitude: phi / radians, latitude: Math.asin(z) / radians,
    x: transverse * Math.cos(phi), y: transverse * Math.sin(phi), z,
  };
}
