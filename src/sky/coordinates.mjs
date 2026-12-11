const radians = Math.PI / 180;
const sqrt2 = Math.SQRT2;

// ICRS-to-Galactic rotation used by IAU SOFA/ERFA.
const galacticMatrix = [
  [-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
  [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
  [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669],
];

export function wrapDegrees(angle) {
  return ((angle % 360) + 360) % 360;
}

function sphereToVector(longitude, latitude) {
  const phi = longitude * radians;
  const beta = latitude * radians;
  return [Math.cos(beta) * Math.cos(phi), Math.cos(beta) * Math.sin(phi), Math.sin(beta)];
}

function vectorToSphere([x, y, z]) {
  return {
    longitude: wrapDegrees(Math.atan2(y, x) / radians),
    latitude: Math.atan2(z, Math.hypot(x, y)) / radians,
  };
}

export function equatorialToGalactic({longitude, latitude}) {
  const equatorial = sphereToVector(longitude, latitude);
  const galactic = galacticMatrix.map(row => row.reduce((sum, value, i) => sum + value * equatorial[i], 0));
  return vectorToSphere(galactic);
}

export function apparentArrival(source, slope) {
  const ra = source.longitude * radians;
  const dec = source.latitude * radians;
  const axis = sphereToVector(source.longitude, source.latitude);
  const east = [-Math.sin(ra), Math.cos(ra), 0];
  const north = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)];

  // The sky direction points opposite to the particle velocity at Earth.
  const backwards = axis.map((value, i) => value - slope.east * east[i] - slope.north * north[i]);
  return vectorToSphere(backwards);
}

export function skyForEvent(event) {
  const source = {longitude: wrapDegrees(event.config.sourceRa), latitude: event.config.sourceDec};
  const arrival = event.space.arrivalSlope ? apparentArrival(source, event.space.arrivalSlope) : null;
  return {
    equatorial: {source, arrival},
    galactic: {source: equatorialToGalactic(source), arrival: arrival ? equatorialToGalactic(arrival) : null},
  };
}

/** Hammer projection, with celestial longitude increasing to the left. */
export function hammer(longitude, latitude, center) {
  const angle = (longitude - center) * radians / 2;
  const beta = latitude * radians;
  const denominator = Math.sqrt(1 + Math.cos(beta) * Math.cos(angle));
  return {
    x: -2 * sqrt2 * Math.cos(beta) * Math.sin(angle) / denominator,
    y: sqrt2 * Math.sin(beta) / denominator,
  };
}

export function galacticToEquatorial({longitude, latitude}) {
  const galactic = sphereToVector(longitude, latitude);
  const equatorial = [0, 1, 2].map(column => galacticMatrix.reduce(
    (sum, row, i) => sum + row[column] * galactic[i], 0,
  ));
  return vectorToSphere(equatorial);
}

export function inverseHammer(x, y, center) {
  if (x * x / 8 + y * y / 2 > 1) return null;
  const z = Math.sqrt(1 - x * x / 16 - y * y / 4);
  return {
    longitude: wrapDegrees(center + 2 * Math.atan2(-z * x, 2 * (2 * z * z - 1)) / radians),
    latitude: Math.asin(Math.max(-1, Math.min(1, z * y))) / radians,
  };
}
