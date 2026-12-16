import { local, locale } from '../ui/preferences.mjs';
import { observatories } from '../particle/observatories.mjs';
import { nuclei } from '../particle/model.mjs';
export const t = (s) => (s.includes('|') ? local(...s.split('|')) : s),
  $ = (id) => document.getElementById(id);
export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const num = (x, d = 2) =>
  Number.isFinite(x) ? x.toLocaleString(locale(), { maximumFractionDigits: d }) : '—';
export const deg = (x) => num(x) + '°';
export const S = {},
  schema = {};
export function define(fields) {
  for (const [key, [val, label, hint, options, max, step]] of Object.entries(fields)) {
    S[key] = val;
    schema[key] = { val, label, hint, options, max, step };
  }
}
define({
  nucleus: [
    'proton',
    'Primary nucleus|Первичное ядро',
    'Charge Z sets the rigidity. Mass number A affects shower development.|Заряд Z задаёт жёсткость. Массовое число A влияет на развитие ливня.',
    {
      proton: 'Proton · p|Протон · p',
      helium: 'Helium · He|Гелий · He',
      carbon: 'Carbon · C|Углерод · C',
      nitrogen: 'Nitrogen · N|Азот · N',
      oxygen: 'Oxygen · O|Кислород · O',
      silicon: 'Silicon · Si|Кремний · Si',
      iron: 'Iron · Fe|Железо · Fe',
      custom: 'Custom A, Z|Задать A, Z',
    },
  ],
  a: [56, 'A', 'Nucleon count, A ≥ Z.|Число нуклонов, A ≥ Z.', 1, 300, 1],
  z: [
    26,
    'Z',
    'Charge in units of e. Only positive ions.|Заряд в единицах e. Только положительные ионы.',
    1,
    118,
    1,
  ],
  energy: [
    50,
    'Energy · EeV|Энергия · ЭэВ',
    'Total nuclear energy. Higher energy reduces bending and increases model signals.|Полная энергия ядра. При росте энергии уменьшается отклонение и растёт сигнал.',
    1,
    1000,
  ],
  distance: [
    45,
    'Source distance · Mpc|До источника · Мпк',
    'Longer paths accumulate more magnetic scattering.|Чем длиннее путь, тем больше магнитное рассеяние.',
    0.01,
    500,
  ],
  sourceRa: [
    125,
    'RA · °',
    'Source right ascension, eastwards.|Прямое восхождение источника, к востоку.',
    0,
    360,
  ],
  sourceDec: [
    45,
    'Dec · °',
    'Source declination controls daily visibility.|Склонение источника влияет на время видимости.',
    -90,
    90,
  ],
  site: [
    'yakutsk',
    'Observatory|Установка',
    'Site coordinates set the local sky and surface layout.|Координаты площадки задают видимое небо и сеть станций.',
    Object.fromEntries(observatories.map((o) => [o.id, o.short.join('|')])),
  ],
  seed: [
    42,
    'Random seed|Зерно генератора',
    'Integer for reproducible random sequences.|Целое число для повторения случайных последовательностей.',
    0,
    4294967295,
    1,
  ],
  extraField: [
    1,
    'IGM · nG|Межгал. поле · нГс',
    'RMS intergalactic field. Zero removes scattering.|Среднеквадратичное поле между галактиками. Ноль отключает рассеяние.',
    0,
    100,
  ],
  galacticField: [
    2,
    'Milky Way · μG|Млечный Путь · мкГс',
    'RMS field over the last 8 kpc or less.|Среднеквадратичное поле на последних 8 кпк или менее.',
    0,
    20,
  ],
  coherence: [
    0.5,
    'Coherence · Mpc|Когерентность · Мпк',
    'Size of an independent intergalactic domain. Larger domains increase deflection.|Размер независимой области поля. Крупные области усиливают отклонение.',
    0.001,
    10,
  ],
  threshold: [
    3,
    'Signal threshold · counts|Порог · отсчёты',
    'Model station count required to trigger.|Минимальное число модельных отсчётов для срабатывания.',
    1,
    10000,
    1,
  ],
  angle: [
    28,
    'Zenith · °|Зенит · °',
    'Angle from the local vertical. Increases slant depth.|Угол от местной вертикали. Увеличивает наклонную глубину.',
    0,
    80,
  ],
  az: [
    90,
    'Azimuth · °|Азимут · °',
    'Arrival bearing measured east from north.|Направление прихода от севера к востоку.',
    0,
    360,
  ],
  lite: [
    'no',
    'Rendering|Графика',
    'Lower the texture resolution for slower devices.|Снизить разрешение текстуры для слабых устройств.',
    { no: 'Full|Полная', yes: 'Lightweight|Облегчённая' },
  ],
});
export const ion = () => nuclei[S.nucleus] || { a: S.a, z: S.z, symbol: 'A' + S.a + ' Z' + S.z };
export const site = () => observatories.find((o) => o.id === S.site);
export function valid(k, v) {
  const f = schema[k];
  if (!f) return false;
  if (typeof f.options === 'object') return typeof v === 'string' && Object.hasOwn(f.options, v);
  if (typeof f.val === 'number')
    return Number.isFinite(v) && v >= f.options && v <= f.max && (f.step !== 1 || Number.isInteger(v));
  if (f.options === 'datetime-local')
    return (
      typeof v === 'string' &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v) &&
      v >= '1900' &&
      v < '2101' &&
      Number.isFinite(Date.parse(v + 'Z')) &&
      new Date(v + 'Z').toISOString().slice(0, 16) === v
    );
  return typeof v === 'string' && v.length <= 12000;
}
export function field(k) {
  const { label, options: o, max, step } = schema[k],
    v = S[k],
    attr = `id="f-${k}" data-param="${k}" aria-label="${t(label)}"`;
  const input =
    typeof o === 'object'
      ? `<select ${attr}>${Object.entries(o)
          .map(([a, b]) => `<option value="${esc(a)}" ${v === a ? 'selected' : ''}>${t(b)}</option>`)
          .join('')}</select>`
      : o === 'text'
        ? `<textarea ${attr} maxlength="12000">${esc(v)}</textarea>`
        : `<input ${attr} type="${typeof o === 'number' ? 'number' : o}" required value="${esc(v)}" ${typeof o === 'number' ? `min="${o}" max="${max}" step="${step || 'any'}"` : 'min="1900-01-01T00:00" max="2100-12-31T23:59"'}>`;
  return `<div class="field"><span><label for="f-${k}">${t(label)}</label><button class="help" data-help="${k}" aria-label="${t('Explain|Пояснить')} ${t(label)}" title="${help(k)}">?</button></span>${input}</div>`;
}
export const help = (k) => {
  const f = schema[k];
  return (
    t(f.hint) +
    (typeof f.val === 'number'
      ? ` [${f.options} … ${f.max}]`
      : f.options === 'datetime-local'
        ? ' [1900–2100 UTC]'
        : '')
  );
};
export const fields = (...ks) => ks.filter(Boolean).map(field).join(''),
  pair = (k, l) => '<div class="pair">' + fields(k, l) + '</div>';
export const primary = () =>
  field('nucleus') + (S.nucleus === 'custom' ? pair('a', 'z') : '') + field('energy');
export const advanced = (body) =>
  `<details id="advanced" ${S.research ? 'open' : ''}><summary>${t('Advanced settings|Дополнительные параметры')}</summary><div>${body}</div></details>`;
export const metric = (label, value) => `<div class="metric"><span>${t(label)}</span><b>${value}</b></div>`;
export const stats = (rows) => '<div>' + rows.map((r) => metric(...r)).join('') + '</div>';
export const note = (text) => `<div class="note">${t(text)}</div>`;
export const table = (labels, rows) =>
  `<div class="scroll"><table><thead><tr>${labels.map((l) => '<th>' + t(l) + '</th>').join('')}</tr></thead><tbody>${rows.map((row) => '<tr>' + row.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
const icons = {
  field: 'M3 5Q12 15 21 5M3 11Q12 21 21 11M3 17Q12 27 21 17',
  journey: 'M3 19 Q8 2 21 5 M15 2 L21 5 L18 11 M5 16 a3 3 0 1 1 -1 0',
  sources: 'M12 2V22M2 12H22M5 5L19 19M19 5L5 19',
  sites: 'M12 2 A10 10 0 1 1 11.99 2 M2 12H22 M12 2Q3 12 12 22Q21 12 12 2',
  sky: 'M12 2V7M12 17V22M2 12H7M17 12H22M12 4A8 8 0 1 1 11.99 4 M12 11V13',
  shower: 'M12 2V8L5 15M12 8L19 15M12 8V21M5 15L2 21M5 15L7 21M19 15L17 21M19 15L22 21',
  population: 'M3 20V14H7V20ZM10 20V4H14V20ZM17 20V9H21V20Z',
  fit: 'M3 19L10 6L20 16Z M3 17V21 M10 4V8 M20 14V18',
  learn: 'M3 4Q8 2 12 6Q16 2 21 4V20Q16 18 12 22Q8 18 3 20Z M12 6V22',
  save: 'M4 3H16L21 8V21H4Z M8 3V10H16V3M8 21V14H16V21',
  export: 'M12 3V16M6 10L12 16L18 10M3 16V21H21V16',
  settings: 'M3 6H7M11 6H21M3 17H13M17 17H21M9 4V8M15 15V19',
  read: 'M2 13H6L10 4L14 20L17 13H22',
  play: 'M6 4L20 12L6 20Z',
  pause: 'M8 5V19M16 5V19',
  next: 'M5 5L15 12L5 19ZM19 5V19',
  back: 'M19 5L9 12L19 19ZM5 5V19',
  reset: 'M4 9A9 9 0 1 1 4 16 M4 3V9H10',
  external: 'M5 19L19 5M8 5H19V16',
};
export const icon = (k) =>
  `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
export const btn = (k, label, i = '', cls = '') =>
  `<button data-do="${k}" class="${cls}">${i ? icon(i) : ''}${t(label)}</button>`;
export const canvas = (label) => `<canvas tabindex="0" id="plot" aria-label="${t(label)}"></canvas>`;
export function modal(title, body) {
  $('dialog').innerHTML =
    `<div class="row"><h2>${t(title)}</h2><button data-do="close" aria-label="${t('Close|Закрыть')}">×</button></div><div class="stack">${body}</div>`;
  $('dialog').showModal();
}
let timer;
export function notify(msg) {
  $('notice').textContent = t(msg);
  clearTimeout(timer);
  timer = setTimeout(() => ($('notice').textContent = ''), 4500);
}
export function download(name, data, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
