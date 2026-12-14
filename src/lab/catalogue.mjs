import {randomGenerator} from '../random.mjs';
import {wrapDegrees} from '../sky/coordinates.mjs';

export const siteLatitude = 61.7;
export const zenithLimit = 60;
const radians = Math.PI / 180;

export function makeDemoCatalogue(size = 2800, seed = 20261211) {
  const random = randomGenerator(seed);
  const result = [];
  const latitude = siteLatitude * radians;
  while (result.length < size) {
    const ra = random() * 360;
    const acceptance = 1 + 0.18 * Math.cos((ra - 130) * radians);
    if (random() * 1.18 >= acceptance) continue;
    const theta = Math.asin(Math.sin(zenithLimit * radians) * Math.sqrt(random()));
    const azimuth = random() * 2 * Math.PI;
    const dec = Math.asin(Math.sin(latitude) * Math.cos(theta)
      + Math.cos(latitude) * Math.sin(theta) * Math.cos(azimuth)) / radians;
    const energy = 2 * (1 - random() * (1 - 40 ** -1.7)) ** (-1 / 1.7);
    result.push({ra, dec, energy, zenith: theta / radians});
  }
  return result;
}

function readDelimited(line, delimiter) {
  const fields = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const character = line[i];
    if (character === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (character === delimiter && !quoted) {
      fields.push(value.trim());
      value = '';
    } else {
      value += character;
    }
  }
  if (quoted) throw new Error('Unclosed quote in a CSV row.');
  fields.push(value.trim());
  return fields;
}

export function catalogueRows(csv) {
  const rows = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(line => line.trim());
  if (rows.length < 2) throw new Error('The catalogue must contain headers and at least one event.');
  const delimiter = rows[0].includes(';') ? ';' : ',';
  const header = readDelimited(rows[0], delimiter).map(field => field.toLowerCase());
  if (new Set(header).size !== header.length) throw new Error('Duplicate CSV headers.');
  return {header, rows: rows.slice(1).map(line => readDelimited(line, delimiter))};
}

export function catalogueModel(header) {
  const canonical = ['energy_eev', 'ra_deg', 'dec_deg', 'zenith_deg'];
  const notebook = ['sd_energy', 'sd_ra', 'sd_dec', 'sd_theta'];
  const isNotebook = notebook.every(field => header.includes(field)) && !canonical.every(field => header.includes(field));
  const columns = (isNotebook ? notebook : canonical).map(field => header.indexOf(field));
  if (columns.includes(-1)) {
    throw new Error('Expected energy_eev, ra_deg, dec_deg, zenith_deg or sd_energy, sd_ra, sd_dec, sd_theta.');
  }
  return {isNotebook, columns};
}

export function decodeEvent(fields, {isNotebook, columns}) {
  const values = columns.map(column => fields[column]?.length ? Number(fields[column]) : NaN);
  const [energyInput, ra, dec, zenithInput] = values;
  const energy = isNotebook ? 10 ** (energyInput - 18) : energyInput;
  const zenith = isNotebook ? Math.acos(zenithInput) / radians : zenithInput;
  if (!values.every(Number.isFinite) || !Number.isFinite(energy) || energy <= 0
    || !Number.isFinite(zenith) || zenith < 0 || zenith > 180 || Math.abs(dec) > 90) return null;
  return {ra: wrapDegrees(ra), dec, energy, zenith, ...(isNotebook ? {logEnergy: energyInput} : {})};
}

export function parseCatalogue(csv) {
  const {header, rows} = catalogueRows(csv);
  const model = catalogueModel(header);
  return rows.map((fields, i) => {
    const event = decodeEvent(fields, model);
    if (!event) throw new Error('Invalid energy or angle in CSV row ' + (i + 2) + '.');
    return event;
  });
}

export function passesCuts(event, low, high = Infinity, zenith = zenithLimit) {
  const above = bound => event.logEnergy === undefined ? event.energy > bound : event.logEnergy > 18 + Math.log10(bound);
  return event.zenith <= zenith + 1e-10 && above(low) && !above(high);
}

export function selectEvents(events, threshold, maxSize = 0, seed = 20261211) {
  const selected = events.filter(event => passesCuts(event, threshold));
  if (!maxSize || selected.length <= maxSize) return selected;
  const random = randomGenerator(seed);
  for (let i = 0; i < maxSize; i++) {
    const j = i + Math.floor(random() * (selected.length - i));
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }
  return selected.slice(0, maxSize);
}

// Assign each valid unique row before any cuts so that a threshold scan cannot change membership.
export function partitionEvents(events, subset, seed) {
  if (subset === 'all') return events;
  const r = randomGenerator(seed ^ 0xf03c51af);
  return events.filter(() => (r() < .2) === (subset === 'holdout'));
}
