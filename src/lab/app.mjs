import {inspectCatalogue} from '../research/data.mjs';
import {local, locale, onLanguageChange} from '../ui/preferences.mjs';
import {equatorialToGalactic} from '../sky/coordinates.mjs';
import {observeSky} from '../sky/panels.mjs';
import {makeDemoCatalogue, selectEvents, zenithLimit, partitionEvents} from './catalogue.mjs';
import {analyseMaps, diskKernel, makeSkyGrid} from './maps.mjs';
import {addSurveyScale, paintSurveyMap, pixelAtPointer} from './map-view.mjs';
import {rayleigh} from './rayleigh.mjs';

const element = id => document.getElementById(id);
const grid = makeSkyGrid();
const demo = makeDemoCatalogue();
const canvas = element('catalogue-map');
const inputFile = element('catalogue-file');
const threshold = element('energy-cut');
const cap = element('catalogue-cap');
const radius = element('map-radius');
const frame = element('map-frame');
const layer = element('map-layer');
const showArrival = element('show-arrival');
const mcButton = element('mc-run');
const status = element('mc-status');
const partition = element('partition');
const sampleSeed = element('selection-seed');
const filters = [threshold, cap, radius, partition, sampleSeed];

let catalogue = demo;
let audit = null;
let kind = 'demonstration';
let filtered = [];
let results;
let observed;
let kernel;
let kernelRadius;
let inspected = null;
let applied;
let monteCarlo = null;
let worker = null;
let uploading = 0;
let message = null;
let sky = null;
let mapDomain;

function numeric(number, digits = 2) {
  return number.toLocaleString(locale(), {maximumFractionDigits: digits});
}
function pValue(p) {
  if (p === null) return '—';
  return p < 0.001 ? p.toExponential(2) : numeric(p, 4);
}
function labelData() {
  return (applied?.kind || kind) === 'demonstration'
    ? local('Demonstration catalogue', 'Демонстрационный каталог')
    : local('Local · user-supplied catalogue', 'Локальный каталог пользователя');
}
function download(name, mime, content) {
  const url = URL.createObjectURL(new Blob([content], {type: mime}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mapUnit() {
  const label = {
    count: local('Events within smoothing radius', 'Событий в круге сглаживания'),
    exposure: local('Fraction of total geometric exposure', 'Доля полной геометрической экспозиции'),
    flux: local('Relative flux · isotropy = 1 · clipped to 0–2 on map', 'Относительный поток · изотропия = 1 · шкала 0–2'),
    significance: local('Local significance, σ · clipped to ±5 on map', 'Локальная значимость, σ · шкала ±5'),
  };
  return label[layer.value];
}

function displayPixel() {
  const target = element('pixel-value');
  if (inspected === null) {
    target.textContent = local('Select a pixel to inspect it.', 'Выберите пиксель на карте.');
    return;
  }
  const eq = grid.centers[inspected];
  const value = results[layer.value][inspected];
  const coordinate = frame.value === 'galactic' ? equatorialToGalactic(eq) : eq;
  const longitudeLabel = frame.value === 'galactic' ? 'l' : 'α';
  const latitudeLabel = frame.value === 'galactic' ? 'b' : 'δ';
  const readout = Number.isFinite(value) ? numeric(value, 4) : local('masked', 'маска');
  target.textContent = longitudeLabel + ' ' + numeric(coordinate.longitude, 1) + '°, '
    + latitudeLabel + ' ' + numeric(coordinate.latitude, 1) + '° · ' + readout;
}

function renderMap() {
  if (!results) return;
  const arrival = showArrival.checked ? sky?.[frame.value]?.arrival : null;
  const domain = paintSurveyMap(canvas, grid.nside, frame.value, layer.value, results[layer.value], arrival);
  mapDomain = domain;
  element('map-low').textContent = numeric(domain.low, 3);
  element('map-mid').textContent = numeric(domain.mid, 3);
  element('map-high').textContent = numeric(domain.high, 3);
  element('map-ramp').classList.toggle('diverging', domain.diverges);
  element('map-unit').textContent = mapUnit();
  element('catalogue-provenance').textContent = labelData();
  element('catalogue-selection').textContent = local(
    numeric(filtered.length, 0) + ' selected · θ ≤ 60° · HEALPix Nside 16',
    'Отобрано ' + numeric(filtered.length, 0) + ' · θ ≤ 60° · HEALPix Nside 16',
  );
  if (audit) element('catalogue-selection').textContent += local(' · rows / duplicates / invalid / excluded by cuts and cap ', ' · строк / повторов / ошибок / исключено отбором и лимитом ') + [audit.rows,audit.duplicates,audit.rejected,catalogue.length-filtered.length].join(' / ');
  if (applied) element('catalogue-selection').textContent += local(' · removed by partition / cuts / cap ', ' · исключено разбиением / фильтрами / лимитом ') + Object.values(applied.exclusions).join(' / ');
  canvas.setAttribute('aria-label', mapUnit() + ' · ' + frame.selectedOptions[0].textContent);
  const overlay = element('survey-arrival-status');
  overlay.hidden = !showArrival.checked;
  if (showArrival.checked) {
    overlay.textContent = arrival
      ? '● ' + local('Simulated arrival shown', 'Показан модельный приход')
      : local('No simulated arrival in the model range.', 'Приход вне области применимости модели.');
  }
  displayPixel();
}

function clearMonteCarlo() {
  worker?.terminate();
  worker = null;
  monteCarlo = null;
  message = null;
}
function renderRayleigh() {
  element('rayleigh-provenance').textContent = labelData();
  element('rayleigh-n').textContent = numeric(observed.n, 0);
  element('rayleigh-r').textContent = observed.amplitude === null ? '—' : numeric(100 * observed.amplitude) + ' %';
  element('rayleigh-phase').textContent = observed.phase === null ? '—' : numeric(observed.phase) + '°';
  element('rayleigh-p').textContent = pValue(observed.p);
  element('mc-results').hidden = monteCarlo === null;
  mcButton.disabled = !observed.n || observed.n > 10000 || Boolean(worker);
  if (message) {
    status.textContent = local(...message);
  } else if (observed.n > 10000) {
    status.textContent = local('Set a sample cap of 10,000 or fewer for live Monte Carlo.', 'Для Монте-Карло ограничьте выборку 10 000 событиями.');
  } else if (!observed.n) {
    status.textContent = local('The current selection has no events.', 'Текущая выборка пуста.');
  } else {
    status.textContent = '';
  }
  if (!monteCarlo) return;
  element('mc-power').textContent = numeric(100 * monteCarlo.power) + ' ± ' + numeric(100 * monteCarlo.powerError) + ' %';
  element('mc-analytic').textContent = numeric(100 * monteCarlo.analyticPower) + ' %';
  element('mc-null').textContent = numeric(100 * monteCarlo.falseAlarm) + ' %';
  element('mc-p').textContent = pValue(monteCarlo.pMonteCarlo);
  element('mc-p-analytic').textContent = pValue(observed.p);
}

function refresh() {
  if (!filters.every(input => input.reportValidity())) return;
  const seed=Number(sampleSeed.value);
  const subset=partitionEvents(catalogue,partition.value,seed);
  const energy=Number(threshold.value);
  const eligible=selectEvents(subset, energy).length;
  const next=selectEvents(subset,energy,Number(cap.value),seed);
  if (!observed || next.length !== filtered.length || next.some((event, i) => event !== filtered[i])) clearMonteCarlo();
  filtered = next;
  const nextRadius = Number(radius.value);
  if (nextRadius !== kernelRadius) {
    kernelRadius = nextRadius;
    kernel = diskKernel(grid, kernelRadius);
  }
  applied = {kind, energy, cap: Number(cap.value), seed, partition:partition.value,
    exclusions: {partition:catalogue.length-subset.length, cuts:subset.length-eligible, cap:eligible-next.length}};
  results = analyseMaps(filtered, grid, kernel);
  observed = rayleigh(filtered.map(event => event.ra));
  renderMap();
  renderRayleigh();
}

function setError(text) {
  const target = element('catalogue-error');
  target.textContent = text;
  target.hidden = !text;
}

inputFile.addEventListener('change', async () => {
  const file = inputFile.files[0];
  const version = ++uploading;
  if (!file) return;
  try {
    if (file.size > 20_000_000) throw new Error(local('The CSV limit is 20 MB.', 'Максимальный размер CSV — 20 МБ.'));
    const {events: imported, quality} = inspectCatalogue(await file.text());
    if (!imported.length) throw Error(local('No valid rows.', 'Нет корректных строк.'));
    if (version !== uploading) return;
    catalogue = imported;
    audit = quality;
    kind = 'user-supplied';
    setError('');
    refresh();
  } catch (error) {
    if (version === uploading) setError(local('CSV could not be loaded. ', 'Не удалось прочитать CSV. ') + error.message);
  }
});
element('use-demo').addEventListener('click', () => {
  uploading++;
  inputFile.value = '';
  catalogue = demo; audit = null;
  kind = 'demonstration';
  setError('');
  refresh();
});
for (const input of filters) input.addEventListener('change', refresh);
for (const input of [frame, layer, showArrival]) input.addEventListener('change', renderMap);
observeSky(value => {
  sky = value;
  if (showArrival.checked) renderMap();
});
canvas.addEventListener('click', event => {
  inspected = pixelAtPointer(canvas, grid.nside, frame.value, event);
  displayPixel();
});
new ResizeObserver(renderMap).observe(canvas);

function parameters() {
  return {
    catalogue: applied.kind, audit, excluded_by_cuts_and_cap: catalogue.length-filtered.length, n_events: filtered.length, zenith_max_deg: zenithLimit,
    energy_cut_eev: applied.energy, cap: applied.cap, sampling_seed: applied.seed, partition: applied.partition, exclusions: applied.exclusions,
    radius_deg: kernelRadius, nside: grid.nside,
  };
}
element('map-export').addEventListener('click', () => {
  const run = parameters();
  const header = 'catalogue,n_events,energy_cut_eev,zenith_max_deg,sample_cap,sampling_seed,partition,radius_deg,nside,frame,pixel_ring,longitude_deg,latitude_deg,count_on,exposure_fraction,relative_flux,local_significance_sigma';
  const rows = grid.centers.map((eq, pixel) => {
    const center = frame.value === 'galactic' ? equatorialToGalactic(eq) : eq;
    const values = [results.count[pixel], results.exposure[pixel], results.flux[pixel], results.significance[pixel]];
    return [run.catalogue, run.n_events, run.energy_cut_eev, run.zenith_max_deg, run.cap, run.sampling_seed, run.partition,
      run.radius_deg, run.nside, frame.value, pixel, center.longitude, center.latitude,
      ...values.map(value => Number.isFinite(value) ? value : '')].join(',');
  });
  download('yakutsk-sky-map.csv', 'text/csv;charset=utf-8', [header, ...rows].join('\n') + '\n');
});
element('map-png').addEventListener('click', () => {
  // Include selection provenance and geometry in the exported scientific figure.
  const image = document.createElement('canvas');
  image.width = canvas.width;
  image.height = canvas.height + 100;
  const ctx = image.getContext('2d');
  ctx.fillStyle = '#12263c';
  ctx.fillRect(0, 0, image.width, image.height);
  ctx.drawImage(canvas, 0, 66);
  ctx.fillStyle = '#e4effa';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(labelData() + ' · ' + frame.selectedOptions[0].textContent, 12, 19);
  ctx.fillText(mapUnit(), 12, 34);
  ctx.fillText('N=' + filtered.length + ' · E>' + applied.energy + ' EeV · R=' + kernelRadius + '°', 12, 49);
  if (showArrival.checked && sky?.[frame.value]?.arrival) {
    ctx.fillStyle = '#fff19d';
    ctx.fillText('● ' + local('Simulated arrival', 'Модельный приход'), 12, 63);
  }
  const labels = [mapDomain.low, mapDomain.mid, mapDomain.high].map(value => numeric(value, 3));
  addSurveyScale(ctx, mapDomain, image.width, canvas.height + 72, labels);
  image.toBlob(blob => {
    if (blob) download('yakutsk-sky-map.png', 'image/png', blob);
  });
});

element('rayleigh-export').addEventListener('click', () => {
  download('yakutsk-rayleigh-summary.json', 'application/json', JSON.stringify({
    selection: parameters(), rayleigh: observed, monte_carlo: monteCarlo,
    assumptions: {right_ascension_exposure: 'uniform', statistic: 'unweighted first harmonic'},
  }, null, 2) + '\n');
});

const mcInputs = [element('mc-amplitude'), element('mc-trials'), element('mc-seed')];
for (const input of mcInputs) input.addEventListener('change', () => {
  clearMonteCarlo();
  renderRayleigh();
});
mcButton.addEventListener('click', () => {
  if (!mcInputs.every(input => input.reportValidity())) return;
  clearMonteCarlo();
  worker = new Worker(new URL('./mc-worker.mjs', import.meta.url), {type: 'module'});
  message = ['Simulating both null and signal samples…', 'Моделируются выборки с сигналом и без него…'];
  const current = worker;
  function failed() {
    if (worker !== current) return;
    clearMonteCarlo();
    message = ['The Monte Carlo calculation failed.', 'Расчёт Монте-Карло завершился ошибкой.'];
    renderRayleigh();
  }
  current.addEventListener('error', failed);
  current.addEventListener('message', event => {
    if (worker !== current) return;
    if (event.data.error) {
      failed();
      return;
    }
    const result = event.data.result;
    clearMonteCarlo();
    monteCarlo = result;
    message = ['Completed ' + result.trials + ' trials per model.', 'Выполнено реализаций на модель: ' + result.trials + '.'];
    renderRayleigh();
  });
  const [amplitude, trials, seed] = mcInputs.map(input => Number(input.value));
  current.postMessage({n: observed.n, observedZ: observed.z, amplitude: amplitude / 100, trials, seed});
  renderRayleigh();
});

onLanguageChange(() => {
  renderMap();
  renderRayleigh();
});
refresh();
