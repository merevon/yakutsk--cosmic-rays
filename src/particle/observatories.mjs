const radians = Math.PI / 180;
const halfRoot3 = Math.sqrt(3) / 2;

export const observatories = [
  {
    id: 'yakutsk', name: ['Yakutsk EAS Array', 'Якутская ШАЛ'], short: ['Yakutsk', 'Якутск'],
    region: ['Yakutia, Russia', 'Якутия, Россия'], latitude: 61.7, longitude: 129.4, altitude: 0.1,
    count: 58, area: 10, year: 2009, zenith: 60, spacing: .55,
    technology: ['Surface scintillation stations', 'Наземные сцинтилляционные станции'],
    layout: ['Approximate triangular footprint with a denser core', 'Приближённая треугольная сеть с более плотным центром'],
    source: 'https://arxiv.org/abs/0903.0532',
  },
  {
    id: 'auger', name: ['Pierre Auger Observatory', 'Обсерватория Пьера Оже'], short: ['Pierre Auger', 'Пьер Оже'],
    region: ['Mendoza, Argentina', 'Мендоса, Аргентина'], latitude: -35.2, longitude: -69.3, altitude: 1.4,
    count: 1660, area: 3000, year: 2015, zenith: 60, spacing: 1.5,
    technology: ['Water-Cherenkov stations', 'Водные черенковские станции'],
    layout: ['Triangular grid, 1.5 km nominal pitch', 'Треугольная сеть, номинальный шаг 1,5 км'],
    source: 'https://arxiv.org/abs/1502.01323',
  },
  {
    id: 'ta', name: ['Telescope Array', 'Telescope Array'], short: ['Telescope Array', 'Telescope Array'],
    region: ['Utah, United States', 'Юта, США'], latitude: 39.3, longitude: -112.9, altitude: 1.4,
    count: 507, area: 700, year: 2012, zenith: 45, spacing: 1.2,
    technology: ['Plastic scintillation stations', 'Станции с пластиковыми сцинтилляторами'],
    layout: ['Square grid, 1.2 km nominal pitch', 'Квадратная сеть, номинальный шаг 1,2 км'],
    source: 'https://arxiv.org/abs/1201.4964',
  },
];

export function withinAcceptance(site, zenith) {
  return zenith >= 0 && zenith <= site.zenith + 1e-9 && (!site.min || zenith > site.min + 1e-9);
}

const layouts = new Map();

function lattice(radius, spacing, triangular) {
  const points = [];
  for (let j = -radius; j <= radius; j++) {
    for (let i = -radius; i <= radius; i++) {
      const rowOffset = triangular && Math.abs(j) % 2 ? .5 : 0;
      points.push({x: (i + rowOffset) * spacing, y: j * spacing * (triangular ? halfRoot3 : 1)});
    }
  }
  return points;
}

const byRadius = (left, right) => Math.hypot(left.x, left.y) - Math.hypot(right.x, right.y);

export function surfaceLayout(site) {
  if (layouts.has(site.id)) return layouts.get(site.id);
  let stations;
  if (site.id === 'yakutsk') {
    const core = lattice(4, .25, true).sort(byRadius).slice(0, 19);
    const outer = lattice(7, site.spacing, true).filter(point => Math.hypot(point.x, point.y) >= .9);
    stations = [...core, ...outer.sort(byRadius).slice(0, site.count - core.length)];
  } else {
    const triangular = site.id === 'auger';
    const latticeRadius = Math.ceil(Math.sqrt(site.count));
    const grid = lattice(latticeRadius, site.spacing, triangular);
    // Keep an irregular boundary around the published lattice. No station coordinates are inferred.
    function envelope({x, y}) {
      const east = x * .91 + y * .21;
      const north = y * 1.09 - x * .10;
      return Math.hypot(east, north) *
        (1 + .09 * Math.cos(3 * Math.atan2(north, east) + .4) + .05 * Math.sin(5 * Math.atan2(north, east)));
    }
    const scored = grid.map(point => ({point, score: envelope(point)}));
    scored.sort((left, right) => left.score - right.score);
    stations = scored.slice(0, site.count).map(({point}) => point).sort(byRadius);
  }
  layouts.set(site.id, stations);
  return stations;
}

export function geographicBasis(latitude, longitude) {
  const lat = latitude * radians;
  const lon = longitude * radians;
  const cosLat = Math.cos(lat), sinLat = Math.sin(lat), cosLon = Math.cos(lon), sinLon = Math.sin(lon);
  return {
    up: [cosLat * cosLon, cosLat * sinLon, sinLat],
    east: [-sinLon, cosLon, 0],
    north: [-sinLat * cosLon, -sinLat * sinLon, cosLat],
  };
}

export const dot3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];

export function entryDirection(site, zenith, azimuth = 90) {
  const {up, east, north} = geographicBasis(site.latitude, site.longitude);
  const angle = zenith * radians;
  const az = azimuth * radians;
  return up.map((value, i) => value * Math.cos(angle) + (east[i]*Math.sin(az)+north[i]*Math.cos(az))*Math.sin(angle));
}

export function acceptanceRim(site, height, samples = 48) {
  const {up, east, north} = geographicBasis(site.latitude, site.longitude);
  const spread = height * Math.tan(site.zenith * radians);
  return Array.from({length: samples}, (_, i) => {
    const angle = 2 * Math.PI * i / samples;
    return up.map((value, axis) => value * (1 + height) +
      spread * (east[axis] * Math.cos(angle) + north[axis] * Math.sin(angle)));
  });
}
