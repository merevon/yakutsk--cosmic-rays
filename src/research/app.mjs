import {local as L, onLanguageChange, onThemeChange} from '../ui/preferences.mjs';
import {demonstration, inspectCatalogue} from './data.mjs';
import {download, fmt} from './charts.mjs';
import {renderNotes} from './notes.mjs';
import {
  $, sourceLabel, renderQuality, renderHarmonics, renderEnergy, renderZenith,
  renderTime, renderMC, renderSystematics, renderResults,
} from './views.mjs';

const demo = demonstration();
const state = {
  data: demo, kind: 'demonstration', study: null, calibration: null, settings: null,
  monteCarlo: null, systematics: null, systematicsSettings: null, baseline: null,
};
const jobs = new Map();
const messages = new Map();
const navigation = $('study-navigation');
const compactNavigation = window.matchMedia('(max-width: 790px)');
function syncNavigation() { navigation.open = !compactNavigation.matches; }
syncNavigation();
compactNavigation.addEventListener('change', syncNavigation);
navigation.querySelectorAll('nav a').forEach(link => link.addEventListener('click', () => {
  if (compactNavigation.matches) navigation.open = false;
}));
let uploadId = 0;
let uploadMessage = null;

const num = id => Number($(id).value);
function edges(id) {
  const values = $(id).value.trim().split(/[\s,;]+/).map(Number);
  if (!values.length || values.length > 16 || values.some((value, i) =>
    !Number.isFinite(value) || value <= 0 || value > 1000 || i > 0 && value <= values[i - 1])) {
    throw new Error('invalid-edges');
  }
  return values;
}

function status(kind, code, trials) {
  return {
    active: L('Running ensemble…', 'Выполняется моделирование…'),
    done: fmt(trials, 0) + L(' trials completed', ' испытаний завершено'),
    cancelled: L('Calculation cancelled.', 'Расчёт отменён.'),
    'size-limit': L('Reduce the trials for this sample size or use the Python command in the README.',
      'Уменьшите число испытаний для этой выборки или воспользуйтесь Python по инструкции в README.'),
    'invalid-edges': L('Enter up to 16 distinct positive boundaries in ascending order. Use a decimal point.',
      'Укажите до 16 разных положительных границ по возрастанию. Дробная часть отделяется точкой.'),
    fallback: L('The calculation failed.', 'Расчёт завершился ошибкой.'),
  }[code] || L('The calculation failed.', 'Расчёт завершился ошибкой.');
}

function showStatus(name, code, trials = 0) {
  messages.set(name, {code, trials});
  $(name + '-status').textContent = status(name, code, trials);
}

function stop(name, announce = false) {
  const worker = jobs.get(name);
  worker?.terminate();
  jobs.delete(name);
  $(name + '-progress').hidden = true;
  $(name + '-cancel').hidden = true;
  if (announce) showStatus(name, 'cancelled');
}

function launch(kind, payload, onStudy, onResult) {
  stop(kind);
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), {type: 'module'});
  jobs.set(kind, worker);
  const progress = $(kind + '-progress');
  progress.value = 0;
  progress.hidden = false;
  $(kind + '-cancel').hidden = false;
  showStatus(kind, 'active');
  worker.addEventListener('message', ({data}) => {
    if (jobs.get(kind) !== worker) return;
    if (data.fraction !== undefined) {
      progress.value = data.fraction;
      return;
    }
    if (data.study) {
      onStudy(data.study);
      return;
    }
    stop(kind);
    showStatus(kind, data.error || 'done', payload.settings.trials);
    if (!data.error) onResult(data.result);
  });
  worker.addEventListener('error', () => {
    if (jobs.get(kind) !== worker) return;
    stop(kind);
    showStatus(kind, 'fallback');
  });
  worker.postMessage({kind, ...payload});
}

function catalogue() {
  if (!$('study-controls').reportValidity()) return;
  let settings;
  try {
    settings = {
      mainEnergy: num('study-energy'), mainZenith: num('study-zenith'), edges: edges('study-edges'),
      thresholds: edges('study-thresholds'), injection: num('study-injection') / 100,
      alpha: num('study-alpha'), trials: num('study-trials'), seed: num('study-seed'),
    };
  } catch (error) {
    showStatus('catalogue', error.message);
    return;
  }
  launch('catalogue', {events: state.data.events, settings}, study => {
    state.calibration = null;
    state.settings = settings;
    state.study = study;
    renderCatalogue();
  }, calibration => {
    state.calibration = calibration;
    renderCatalogue();
  });
}

function monteCarlo() {
  if (!$('mc-controls').reportValidity()) return;
  const settings = {n: num('mc-n'), amplitude: num('mc-injection') / 100, phase: num('mc-phase'),
    alpha: num('mc-alpha'), trials: num('mc-trials'), seed: num('mc-seed')};
  launch('monte-carlo', {settings}, null, result => {
    state.monteCarlo = result;
    renderMC(result, state.baseline);
  });
}

function systematics() {
  if (!$('systematics-controls').reportValidity()) return;
  const settings = {n: num('sys-n'), trials: num('sys-trials'), seed: num('sys-seed'), amplitude: num('sys-a') / 100,
    acceptance: num('sys-exposure') / 100, season: num('sys-season') / 100, relativeCut: num('sys-cut') / 100,
    energyError: num('sys-energy') / 100, directionError: num('sys-direction'), tail: num('sys-tail'),
    threshold: num('sys-threshold'), phase: 22};
  launch('systematics', {settings}, null, rows => {
    state.systematics = rows;
    state.systematicsSettings = settings;
    renderSystematics(rows);
  });
}

function renderCatalogue() {
  const label = sourceLabel(state.kind);
  $('study-provenance').textContent = label;
  $('study-provenance').dataset.kind = state.kind;
  renderQuality(state.data, state.kind);
  $('result-csv').disabled = $('result-json').disabled = !state.study;
  if (state.study) {
    renderHarmonics(state.study, state.calibration, label);
    renderEnergy(state.study, state.calibration, label);
    renderZenith(state.study, state.calibration, label, state.settings);
    renderTime(state.study, label);
  } else {
    document.querySelectorAll('#harmonics .study-table, #harmonics .study-chart, #energy .study-table, #energy .study-chart, #zenith .study-table, #zenith .study-chart, #temporal .study-table, #temporal .study-chart, #event-influence')
      .forEach(element => element.replaceChildren());
    $('date-info').textContent = '';
    $('grid-cell').textContent = '';
  }
  renderResults(state);
}

function showUpload(message) {
  uploadMessage = message;
  $('file-status').textContent = message ? L(...message) : '';
}

function setSource(data, kind) {
  stop('catalogue');
  state.data = data;
  state.kind = kind;
  state.study = state.calibration = state.settings = null;
  renderCatalogue();
  catalogue();
}

$('study-file').addEventListener('change', async event => {
  const id = ++uploadId;
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 20_000_000) {
    showUpload(['The CSV limit is 20 MB.', 'Максимальный размер CSV — 20 МБ.']);
    return;
  }
  try {
    const data = inspectCatalogue(await file.text());
    if (id !== uploadId) return;
    showUpload(['Loaded a local catalogue.', 'Открыт локальный каталог.']);
    setSource(data, 'experimental');
  } catch {
    if (id === uploadId) showUpload(['CSV could not be read. Verify the catalogue headers and delimiters.',
      'Не удалось прочитать CSV. Проверьте заголовки и разделители каталога.']);
  } finally {
    if (id === uploadId) event.target.value = '';
  }
});

$('study-demo').addEventListener('click', () => {
  uploadId++;
  showUpload(null);
  setSource(demo, 'demonstration');
});

for (const [id, run, kind] of [['study-controls', catalogue, 'catalogue'], ['mc-controls', monteCarlo, 'monte-carlo'],
  ['systematics-controls', systematics, 'systematics']]) {
  $(id).addEventListener('submit', event => { event.preventDefault(); run(); });
  $(kind + '-cancel').addEventListener('click', () => stop(kind, true));
}
for (const [id, redraw] of [['quality-view', () => renderQuality(state.data, state.kind)], ['energy-mode', renderCatalogue],
  ['energy-metric', renderCatalogue], ['grid-metric', () => { $('grid-cell').textContent = ''; renderCatalogue(); }],
  ['time-metric', renderCatalogue], ['mc-alpha', () => renderMC(state.monteCarlo, state.baseline)]]) {
  $(id).addEventListener('change', redraw);
}

$('study-reset').addEventListener('click', () => {
  for (const id of ['study-controls', 'mc-controls', 'systematics-controls']) $(id).reset();
  for (const id of ['quality-view', 'energy-mode', 'energy-metric', 'grid-metric', 'time-metric']) $(id).selectedIndex = 0;
  $('grid-cell').textContent = '';
  setSource(state.data, state.kind);
  monteCarlo();
  systematics();
});

function resultBundle() {
  return {
    catalogue: {provenance: state.kind, settings: state.settings, quality: state.data.quality,
      study: state.study, calibration: state.calibration},
    monte_carlo: {provenance: 'simulation', result: state.monteCarlo},
    systematics: {provenance: 'model', settings: state.systematicsSettings, result: state.systematics},
  };
}

$('result-json').addEventListener('click', () =>
  download('yakutsk-statistical-anisotropy.json', 'application/json', JSON.stringify(resultBundle(), null, 2) + '\n'));
$('result-csv').addEventListener('click', () => {
  const rows = ['section,provenance,field,value'];
  const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  for (const [section, content] of Object.entries(resultBundle())) {
    function append(value, path) {
      if (value !== null && typeof value === 'object') {
        Object.entries(value).forEach(([key, item]) => append(item, [...path, key]));
      } else {
        rows.push([section, content.provenance, path.join('.'), value].map(quote).join(','));
      }
    }
    for (const [key, value] of Object.entries(content)) if (key !== 'provenance') append(value, [key]);
  }
  download('yakutsk-statistical-anisotropy.csv', 'text/csv;charset=utf-8', rows.join('\n') + '\n');
});

function renderAll() {
  renderCatalogue();
  renderMC(state.monteCarlo, state.baseline);
  renderSystematics(state.systematics);
}
onLanguageChange(() => {
  renderAll();
  renderNotes();
  showUpload(uploadMessage);
  for (const [name, {code, trials}] of messages) showStatus(name, code, trials);
});
onThemeChange(renderAll);
let resize;
window.addEventListener('resize', () => {
  clearTimeout(resize);
  resize = setTimeout(renderAll, 150);
});

renderNotes();
renderCatalogue();
catalogue();
monteCarlo();
systematics();
try {
  const response = await fetch(new URL('../../results/monte-carlo-baseline.json', import.meta.url));
  if (response.ok) {
    state.baseline = await response.json();
    renderMC(state.monteCarlo, state.baseline);
    renderResults(state);
  }
} catch (error) {
  console.error(error);
}
