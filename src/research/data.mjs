import {catalogueModel, catalogueRows, decodeEvent, makeDemoCatalogue, passesCuts} from '../lab/catalogue.mjs';
import {randomGenerator} from '../random.mjs';
import {equatorialToGalactic} from '../sky/coordinates.mjs';

export const demoSeed = 20261212;
const radians = Math.PI / 180;
const extras = ['event_date', 'gpstime', 'sd_l', 'sd_b', 'sd_particle', 'sd_exposure'];

export function calendarDate(input) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  const dayFirst = /^(\d{2})[./](\d{2})[./](\d{4})$/.exec(input);
  if (!iso && !dayFirst) return null;
  const [year, month, day] = (iso ? iso.slice(1) : dayFirst.slice(1).reverse()).map(Number);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 ? date.toISOString().slice(0, 10) : null;
}

function separation(ra, dec, l, b) {
  const expected = equatorialToGalactic({longitude: ra, latitude: dec});
  const sinLat = Math.sin((b - expected.latitude) * radians / 2);
  const sinLon = Math.sin((l - expected.longitude) * radians / 2);
  const h = sinLat ** 2 + Math.cos(b * radians) * Math.cos(expected.latitude * radians) * sinLon ** 2;
  return 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h)))) / radians;
}

export function histogram(values, edges) {
  const counts = Array(edges.length - 1).fill(0);
  let under = 0;
  let over = 0;
  for (const value of values) {
    if (value < edges[0]) { under++; continue; }
    if (value > edges.at(-1)) { over++; continue; }
    const index = edges.findIndex(edge => edge > value);
    counts[index < 0 ? counts.length - 1 : index - 1]++;
  }
  return {edges, counts, under, over};
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (!sorted.length) return null;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function energyStats(events) {
  const energies = events.map(event => event.energy);
  return {
    median: median(energies),
    mean: energies.length ? energies.reduce((sum, value) => sum + value, 0) / energies.length : null,
  };
}

export function dateCounts(events) {
  const years = {};
  const months = Array(12).fill(0);
  for (const {date} of events) {
    if (!date) continue;
    const year = date.slice(0, 4);
    years[year] = (years[year] || 0) + 1;
    months[Number(date.slice(5, 7)) - 1]++;
  }
  return {years, months, dated: months.reduce((a, b) => a + b, 0)};
}

export function qualitySummary(events, counts) {
  return {
    ...counts,
    ...dateCounts(events),
    stages: [
      ['rows', counts.rows], ['unique', counts.rows - counts.duplicates], ['valid', events.length],
      ['zenith', events.filter(event => passesCuts(event, 0)).length],
      ['above2', events.filter(event => passesCuts(event, 2)).length],
      ['above4', events.filter(event => passesCuts(event, 4)).length],
      ['4to8', events.filter(event => passesCuts(event, 4, 8)).length],
      ['above8', events.filter(event => passesCuts(event, 8)).length],
    ],
    energy: histogram(events.map(row => row.energy), [0, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024]),
    zenith: histogram(events.map(row => row.zenith), Array.from({length: 19}, (_, i) => 10 * i)),
  };
}

export function inspectCatalogue(csv) {
  const {header, rows} = catalogueRows(csv);
  const model = catalogueModel(header);
  const fields = [...model.columns.map(i => header[i]), ...extras.filter(name => header.includes(name))];
  const positions = fields.map(name => header.indexOf(name));
  const columns = Object.fromEntries(fields.map(name => [name, {missing: 0, zeros: 0, invalid: 0}]));
  const seen = new Set();
  const events = [];
  const separations = [];
  let duplicates = 0;
  let rejected = 0;
  for (const row of rows) {
    const values = Object.fromEntries(fields.map((name, i) => [name, row[positions[i]] ?? '']));
    for (const name of fields) {
      const field = values[name];
      if (!field) { columns[name].missing++; continue; }
      if (name === 'event_date') {
        if (!calendarDate(field)) columns[name].invalid++;
        continue;
      }
      const number = Number(field);
      if (number === 0) columns[name].zeros++;
      const invalid = !Number.isFinite(number)
        || (['sd_ra', 'ra_deg', 'sd_l'].includes(name) && (number < 0 || number > 360))
        || (['sd_dec', 'dec_deg', 'sd_b'].includes(name) && Math.abs(number) > 90)
        || (name === 'energy_eev' && number <= 0)
        || (name === 'sd_energy' && (!(10 ** (number - 18) > 0) || !Number.isFinite(10 ** (number - 18))))
        || (name === 'sd_theta' && Math.abs(number) > 1)
        || (name === 'zenith_deg' && (number < 0 || number > 180));
      if (invalid) columns[name].invalid++;
    }
    const key = JSON.stringify(row);
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key);
    const event = decodeEvent(row, model);
    const rawRa = Number(row[model.columns[1]]);
    if (row.length !== header.length || !event || rawRa < 0 || rawRa > 360) { rejected++; continue; }
    const date = calendarDate(values.event_date || '');
    events.push({...event, date});
    const l = values.sd_l ? Number(values.sd_l) : NaN;
    const b = values.sd_b ? Number(values.sd_b) : NaN;
    if (l >= 0 && l <= 360 && Math.abs(b) <= 90) separations.push(separation(event.ra, event.dec, l, b));
  }
  return {
    events,
    quality: qualitySummary(events, {
      schema: model.isNotebook ? 'notebook' : 'canonical',
      rows: rows.length, duplicates, rejected, columns,
      galactic: {n: separations.length, median: median(separations), overOneDegree: separations.filter(x => x > 1).length},
    }),
  };
}

export function demonstration() {
  const random = randomGenerator(demoSeed ^ 0x72a479af);
  const dateStart = Date.UTC(1990, 0, 1);
  const dates = 24 * 365;
  const events = makeDemoCatalogue(2800, demoSeed).map(row => ({
    ...row, date: new Date(dateStart + Math.floor(random() * dates) * 86400000).toISOString().slice(0, 10),
  }));
  return {
    events,
    quality: qualitySummary(events, {
      schema: 'synthetic', rows: events.length, duplicates: 0, rejected: 0, columns: {},
      galactic: {n: 0, median: null, overOneDegree: 0},
    }),
  };
}
