import {local as L} from '../ui/preferences.mjs';
import {smallSample, zenithCuts} from './statistics.mjs';
import {fmt, percent, pFormat, lineChart, polarChart, heatmap} from './charts.mjs';

export const $ = id => document.getElementById(id);
export const sourceLabel = kind => kind === 'experimental'
  ? L('Experimental data · local', 'Экспериментальные данные · локально')
  : L('Demonstration data', 'Демонстрационные данные');
export const modelLabel = () => L('Monte Carlo simulation', 'Моделирование Монте-Карло');
const eventsLabel = () => L('Events', 'События');
const amplitudeLabel = () => L('Amplitude, %', 'Амплитуда, %');
const phaseLabel = () => L('Phase, °', 'Фаза, °');
const powerLabel = () => L('Detection power, %', 'Мощность обнаружения, %');
const energyLabel = () => L('Energy, EeV', 'Энергия, ЭэВ');
const alphaLabel = () => L('Right ascension α, °', 'Прямое восхождение α, °');
const nominalLabel = () => L('Nominal p', 'Номинальное p');
const empiricalLabel = () => L('Empirical p', 'Эмпирическое p');
const nLabel = () => L('Count, events', 'Число событий');
const zenithLabel = () => L('Zenith cut, °', 'Предельный зенитный угол, °');
const scannedLabel = () => L('Energy threshold, EeV', 'Порог энергии, ЭэВ');
const pLabel = '−log₁₀ p';
const scaled = value => value === null || value === undefined ? null : value * 100;
const centers = hist => hist.counts.map((_, i) => (hist.edges[i] + hist.edges[i + 1]) / 2);
const blank = '—';

function cell(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function table(target, caption, headers, rows) {
  const root = $(target);
  root.replaceChildren();
  if (!rows.length) return;
  const element = document.createElement('table');
  element.append(cell('caption', caption));
  const head = element.createTHead().insertRow();
  for (const header of headers) {
    const th = cell('th', header);
    th.scope = 'col';
    head.append(th);
  }
  const body = element.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const val of values) row.append(cell('td', val));
    if (values[0].includes('†')) row.dataset.small = '';
  }
  root.append(element);
}

function kpis(target, values) {
  const root = $(target);
  root.replaceChildren();
  for (const [label, value] of values) {
    const block = document.createElement('div');
    block.className = 'study-kpi';
    block.append(cell('span', label), cell('strong', value));
    root.append(block);
  }
}

function cutName(row) {
  return row.hi === null ? 'E > ' + fmt(row.lo) : fmt(row.lo) + ' < E ≤ ' + fmt(row.hi);
}

function countsView(id, hist, context, title, xLabel) {
  const titleCounts = hist.under || hist.over ? title + ' · ' + L('outside bins ', 'вне интервалов ') +
    hist.under + '/' + hist.over : title;
  lineChart($(id), {title: titleCounts, context, xs: centers(hist).map(x => fmt(x)), xLabel, yLabel: nLabel(),
    series: [{label: eventsLabel(), ys: hist.counts}], bars: true});
}

export function renderQuality(data, kind) {
  const {quality: q} = data;
  const label = sourceLabel(kind);
  const years = Object.keys(q.years);
  kpis('quality-summary', [
    [L('Rows', 'Строки'), fmt(q.rows)],
    [L('Exact duplicates', 'Точные дубликаты'), fmt(q.duplicates)],
    [L('Invalid unique rows', 'Некорректные уникальные строки'), fmt(q.rejected)],
    [L('Dated valid events', 'Корректные события с датой'), fmt(q.dated)],
    [L('Date range, years', 'Диапазон дат, годы'), years.length ? years[0] + '–' + years.at(-1) : blank],
    [L('ICRS ↔ Galactic residual, ° (median)', 'ICRS ↔ галактические, ° (медиана)'), fmt(q.galactic.median, 4)],
    [L('Coordinate pairs > 1° / checked', 'Расхождения > 1° / проверено'), q.galactic.overOneDegree + ' / ' + q.galactic.n],
  ]);
  table('quality-table', L('Column checks', 'Проверка столбцов'), [
    L('Field', 'Поле'), L('Missing', 'Пропуски'), L('Invalid', 'Некорректные'), L('Numeric zeros', 'Числовые нули'), L('Flag', 'Примечание'),
  ], Object.entries(q.columns).map(([field, entry]) => [
    field, fmt(entry.missing), fmt(entry.invalid), fmt(entry.zeros),
    entry.zeros > 0 && entry.zeros === q.rows - entry.missing ? L('All present values are zero', 'Все заполненные значения нулевые') : blank,
  ]));
  const stage = {
    rows: L('Catalogue rows', 'Строки каталога'), unique: L('After exact deduplication', 'После удаления точных дублей'),
    valid: L('Valid energy and directions', 'Корректные энергия и углы'), zenith: 'θ ≤ 60°', above2: 'θ ≤ 60° · E > 2',
    above4: 'θ ≤ 60° · E > 4', '4to8': 'θ ≤ 60° · 4 < E ≤ 8', above8: 'θ ≤ 60° · E > 8',
  };
  table('cut-table', L('Selection flow · E in EeV', 'Последовательность отбора · E в ЭэВ'), [L('Selection', 'Отбор'), eventsLabel()],
    q.stages.map(([id, n]) => [stage[id], fmt(n)]));
  const view = $('quality-view').value;
  if (view === 'energy') countsView('quality-chart', q.energy, label, L('Catalogue energy', 'Энергия в каталоге'), energyLabel());
  else if (view === 'zenith') countsView('quality-chart', q.zenith, label, L('Zenith angles', 'Зенитные углы'), L('Zenith angle, °', 'Зенитный угол, °'));
  else countsByDate('quality-chart', q, view, label);
}

function phaseText(row) {
  if (row.phase === null) return blank;
  return fmt(row.phase) + '°' + (row.phaseError === null ? ' · ' + L('unconstrained', 'не ограничена') : ' ± ' + fmt(row.phaseError) + '°');
}

function intervalText(row) {
  return row.lower === null ? blank : fmt(100 * row.lower) + '–' + fmt(100 * row.upper) + ' %';
}

function rowLabel(value, n) {
  return value + (n > 0 && n < smallSample ? ' †' : '');
}

export function renderHarmonics(study, calibration, context) {
  const formats = [L('Harmonic', 'Гармоника'), eventsLabel(), 'aₖ, %', 'bₖ, %', amplitudeLabel(), phaseLabel(),
    L('95% interval', '95%-й интервал'), L('95% upper limit', '95%-й верхний предел'), nominalLabel(), empiricalLabel()];
  table('harmonic-table', L('Primary selection · unbinned harmonics', 'Основная выборка · небинированные гармоники'),
    formats, study.orders.map((r, i) => [
      rowLabel('k = ' + r.order, r.n), fmt(r.n),
      r.a === null ? blank : fmt(100 * r.a) + (r.seA === null ? '' : ' ± ' + fmt(100 * r.seA)),
      r.b === null ? blank : fmt(100 * r.b) + (r.seB === null ? '' : ' ± ' + fmt(100 * r.seB)),
      percent(r.amplitude), phaseText(r), intervalText(r), percent(r.upper), pFormat(r.p),
      pFormat(i ? calibration?.second : calibration?.rows.main),
    ]));
  const rows = study.rows.filter(row => row.family === 'reference');
  table('notebook-table', L('Notebook cuts · current data source', 'Отборы из ноутбука · текущий источник'),
    [energyLabel(), eventsLabel(), amplitudeLabel(), phaseLabel(), nominalLabel(), empiricalLabel()],
    rows.map(row => [cutName(row), fmt(row.harmonic.n), percent(row.harmonic.amplitude), phaseText(row.harmonic),
      pFormat(row.harmonic.p), pFormat(calibration?.rows[row.id])]));
  const hist = study.rightAscension;
  const r = Math.PI / 180;
  const harmonicExpectation = orders => hist.counts.map((_, i) => {
    const left = hist.edges[i] * r, right = hist.edges[i + 1] * r;
    let area = right - left;
    for (const {a, b, order} of orders) {
      area += a * (Math.sin(order * right) - Math.sin(order * left)) / order;
      area += b * (Math.cos(order * left) - Math.cos(order * right)) / order;
    }
    return area * study.orders[0].n / (2 * Math.PI);
  });
  lineChart($('ra-chart'), {context, title: L('Right ascension distribution', 'Распределение прямого восхождения'),
    xs: centers(hist), xLabel: alphaLabel(), yLabel: L('Events per 20° bin', 'Событий на 20°'),
    series: [
      {label: L('Counts', 'События'), ys: hist.counts, kind: 'bar'},
      {label: 'k = 1', ys: harmonicExpectation(study.orders.slice(0, 1))},
      {label: 'k = 1 + 2', ys: harmonicExpectation(study.orders)},
    ]});
  polarChart($('polar-chart'), {context, orders: study.orders});
}

function quantity(name) {
  const properties = {
    n: {label: nLabel(), value: row => row.harmonic.n},
    amplitude: {label: amplitudeLabel(), value: row => scaled(row.harmonic.amplitude), errors: row =>
      row.harmonic.lower === null ? null : [scaled(row.harmonic.lower), scaled(row.harmonic.upper)]},
    phase: {label: phaseLabel(), value: row => row.harmonic.phase, errors: row =>
      row.harmonic.phaseError === null ? null : [row.harmonic.phase - row.harmonic.phaseError, row.harmonic.phase + row.harmonic.phaseError], bounds: [0, 360], dots: true},
    power: {label: powerLabel(), value: row => scaled(row.power), bounds: [0, 100]},
    p: {label: pLabel, value: row => row.harmonic.z === null ? null : row.harmonic.z / Math.LN10},
  };
  return properties[name];
}

function cutsTable(id, title, marker, rows, calibration) {
  table(id, title, [L('Cut', 'Отбор'), eventsLabel(), L('Mean E, EeV', 'Средняя E, ЭэВ'), L('Median E, EeV', 'Медиана E, ЭэВ'),
    amplitudeLabel(), L('95% interval', '95%-й интервал'), phaseLabel(), nominalLabel(), empiricalLabel(), powerLabel()],
  rows.map(row => [rowLabel(marker(row), row.harmonic.n), fmt(row.harmonic.n), fmt(row.mean), fmt(row.median),
    percent(row.harmonic.amplitude), intervalText(row.harmonic), phaseText(row.harmonic), pFormat(row.harmonic.p),
    pFormat(calibration?.rows[row.id]), percent(row.power)]));
}

export function renderEnergy(study, calibration, context) {
  const mode = $('energy-mode').value;
  const rows = study.rows.filter(row => row.family === mode);
  const metric = $('energy-metric').value;
  const {label, value, errors, bounds, dots} = quantity(metric);
  const series = [{label: metric === 'p' ? nominalLabel() : label, ys: rows.map(value), errors: errors && rows.map(errors),
    kind: dots ? 'dots' : undefined}];
  if (metric === 'p' && calibration) {
    series.push({label: empiricalLabel(), ys: rows.map(row => row.harmonic.n ? -Math.log10(calibration.rows[row.id]) : null)});
  }
  lineChart($('energy-chart'), {context, title: label + ' · ' + L('energy dependence', 'зависимость от энергии'),
    xs: rows.map(row => fmt(row.lo) + (row.harmonic.n > 0 && row.harmonic.n < smallSample ? '†' : '')),
    xLabel: mode === 'threshold' ? scannedLabel() : L('Lower interval edge, EeV', 'Нижняя граница интервала, ЭэВ'),
    yLabel: label, series, bounds, wrap: dots});
  cutsTable('energy-table', L('Energy scan · † N < 30', 'Сканирование по энергии · † N < 30'), cutName, rows, calibration);
}

export function renderZenith(study, calibration, context, settings) {
  const rows = study.rows.filter(row => row.family === 'zenith');
  const gridRows = study.rows.filter(row => row.family === 'grid');
  const metric = $('grid-metric').value;
  const {label, value} = quantity(metric);
  heatmap($('grid-chart'), {context, edges: settings.thresholds, cuts: zenithCuts, colorMode: metric, unit: label,
    getValue: (i, j) => value(gridRows[i * zenithCuts.length + j]),
    describe: (edge, cut, v) => 'E > ' + fmt(edge) + ' · θ ≤ ' + cut + '° · ' + label + ' ' + fmt(v),
    onSelect: text => { $('grid-cell').textContent = text; },
  });
  for (const [name, id] of [['amplitude', 'zenith-chart'], ['phase', 'zenith-phase']]) {
    const q = quantity(name);
    lineChart($(id), {context, title: q.label + ' · ' + L('zenith dependence', 'зависимость от зенитного угла'),
      xs: rows.map(row => row.zenith), xLabel: zenithLabel(), yLabel: q.label, bounds: q.bounds, wrap: q.dots,
      series: [{label: q.label, ys: rows.map(q.value), errors: rows.map(q.errors), kind: q.dots ? 'dots' : undefined}]});
  }
  cutsTable('zenith-table', L('Zenith cuts at the primary energy threshold · † N < 30', 'Зенитный отбор при основном пороге энергии · † N < 30'),
    row => 'θ ≤ ' + row.zenith + '°', rows, calibration);
  const names = {
    interval: L('Energy intervals', 'Интервалы энергии'), threshold: L('Energy thresholds', 'Пороги энергии'),
    zenith: L('Zenith cuts', 'Зенитные ограничения'), grid: L('Energy × zenith', 'Энергия × зенит'),
    joint: L('All four scans', 'Все четыре сканирования'),
  };
  table('scan-table', L('Look-elsewhere calibration · shared isotropic trials', 'Поправка за перебор · общие изотропные испытания'),
    [L('Scan family', 'Семейство отборов'), L('Nonempty cuts', 'Непустые отборы'), L('Minimum nominal p', 'Минимальное номинальное p'),
      L('Global Monte Carlo p', 'Глобальное p Монте-Карло')],
    Object.entries(calibration?.families || {}).map(([id, result]) => [names[id], fmt(result.cuts), pFormat(result.rawP), pFormat(result.p)]));
}

function countsByDate(id, data, view, context) {
  const byYear = view === 'years';
  const recorded = Object.keys(data.years).map(Number);
  const years = recorded.length ? Array.from({length: recorded.at(-1) - recorded[0] + 1}, (_, i) => i + recorded[0]) : [];
  lineChart($(id), {context, title: byYear ? L('Calendar-year counts', 'Число событий по годам') : L('Calendar-month counts', 'Число событий по месяцам'),
    xs: byYear ? years : data.months.map((_, i) => i + 1), yLabel: nLabel(),
    xLabel: byYear ? L('Calendar year', 'Календарный год') : L('Month (1–12)', 'Месяц (1–12)'),
    series: [{label: eventsLabel(), ys: byYear ? years.map(year => data.years[year] || 0) : data.dated ? data.months : Array(12).fill(null)}], bars: true});
}

export function renderTime(study, context) {
  const {temporal, influence} = study;
  $('date-info').textContent = L('Dated events in primary selection ', 'С датой в основной выборке ') + fmt(temporal.dated) + ' / ' +
    fmt(temporal.n) + '. ' + L('Solar, sidereal and anti-sidereal diagnostics require verified event time and live-time records.',
      'Для солнечной, звёздной и антизвёздной диагностики нужны проверенное время событий и журналы работы.');
  const view = $('time-metric').value;
  if (view === 'years' || view === 'months') countsByDate('time-chart', temporal, view, context);
  else if (view === 'periods') {
    const data = temporal.periods;
    lineChart($('time-chart'), {context, title: L('Energy spectra by decade', 'Энергетические распределения по десятилетиям'),
      xs: data.length ? centers(data[0].energy).map(x => fmt(x)) : [], xLabel: energyLabel(), yLabel: nLabel(),
      series: data.map(period => ({label: period.start + '–' + (period.start + 9), ys: period.energy.counts}))});
  } else if (view === 'influence') {
    if (influence.distribution) {
      const hist = {...influence.distribution, edges: influence.distribution.edges.map(x => 100 * x)};
      countsView('time-chart', hist, context, L('Leave-one-event-out influence', 'Влияние исключения одного события'),
        L('Change in coefficient vector, percentage points', 'Сдвиг вектора коэффициентов, п. п.'));
    } else none('time-chart', context);
  } else {
    const years = temporal.byYear;
    const coefficient = view === 'coefficients';
    const cumulative = view === 'cumulative';
    const label = coefficient ? L('Yearly coefficients, %', 'Коэффициенты за год, %') :
      cumulative ? L('Cumulative amplitude, %', 'Накопительная амплитуда, %') : L('Amplitude with year omitted, %', 'Амплитуда при исключении года, %');
    lineChart($('time-chart'), {context, title: label, xs: years.map(row => row.year), xLabel: L('Calendar year', 'Календарный год'), yLabel: label,
      series: coefficient ? ['a', 'b'].map(key => ({label: key, ys: years.map(row => scaled(row[key]))})) :
        [{label: amplitudeLabel(), ys: years.map(row => scaled(row[cumulative ? 'cumulative' : 'omitted'].amplitude))}]});
  }
  table('time-table', L('Leave one year out · dated primary selection', 'Исключение одного года · основная выборка с датами'),
    [L('Year omitted', 'Исключённый год'), L('Events removed', 'Исключено событий'), L('Events retained', 'Осталось событий'),
      amplitudeLabel(), phaseLabel(), nominalLabel()],
    temporal.byYear.map(({year, n, omitted}) => [fmt(year, 0).replace(/[\s,.]/g, ''), fmt(n), fmt(omitted.n), percent(omitted.amplitude),
      omitted.phase === null ? blank : fmt(omitted.phase) + '°', pFormat(omitted.p)]));
  kpis('event-influence', [
    [L('Leave-one-event-out cases', 'Исключено по одному событию'), fmt(influence.n)],
    [L('Largest vector shift, pp', 'Наибольший сдвиг вектора, п. п.'), fmt(scaled(influence.maxVectorShift))],
    [L('Amplitude range after omission', 'Диапазон амплитуд после исключения'),
      influence.n ? percent(influence.minAmplitude) + ' – ' + percent(influence.maxAmplitude) : blank],
  ]);
}

function none(id, context) {
  lineChart($(id), {context, title: L('No results yet', 'Результаты пока отсутствуют'), xs: [], xLabel: '', yLabel: '',
    series: [{label: '', ys: []}]});
}

const ci = interval => interval ? percent(interval[0]) + ' – ' + percent(interval[1]) : blank;

export function renderMC(result, baseline) {
  if (result) {
    kpis('mc-metrics', [
      [powerLabel(), percent(result.power)], [L('Power · Wilson 95%', 'Мощность · 95% Уилсона'), ci(result.powerCI)],
      [L('Analytic power', 'Аналитическая мощность'), percent(result.analyticPower)],
      [L('False positives', 'Ложные срабатывания'), percent(result.falseAlarm)],
      [L('False positives · Wilson 95%', 'Ложные срабатывания · 95% Уилсона'), ci(result.falseAlarmCI)],
      [L('Amplitude bias ± MC SE, pp', 'Смещение амплитуды ± ошибка МК, п. п.'), fmt(100 * result.bias) + ' ± ' + fmt(100 * result.biasSE)],
      [L('Circular phase RMS, °', 'СКО ошибки фазы, °'), fmt(result.phaseRMS)],
      [L('Phase of the mean vector, °', 'Фаза среднего вектора, °'), fmt(result.recoveredPhase)],
    ]);
    const hist = result.nullDistribution;
    const context = modelLabel() + ' · N = ' + fmt(result.n) + ' · ' + fmt(result.trials) + ' ' + L('trials', 'испытаний');
    lineChart($('mc-null-chart'), {context, title: L('Isotropic amplitude distribution', 'Амплитуда при изотропии'),
      xs: centers(hist).map(value => fmt(100 * value, 1)), xLabel: amplitudeLabel(), yLabel: L('Probability per bin, %', 'Вероятность на интервал, %'),
      series: [{label: L('Monte Carlo', 'Монте-Карло'), ys: hist.counts.map(n => 100 * n / result.trials), kind: 'bar'},
        {label: L('Rayleigh', 'Рэлей'), ys: result.analyticBins.map(scaled)}]});
    lineChart($('mc-size-chart'), {context, title: L('Power by sample size', 'Мощность и размер выборки'),
      xs: result.comparison.map(row => fmt(row.n, 0)), xLabel: nLabel(), yLabel: powerLabel(), bounds: [0, 100],
      series: [{label: L('Analytic', 'Аналитически'), ys: result.comparison.map(row => scaled(row.power))}]});
    table('mc-required', L('Required sample size · analytic approximation', 'Необходимый объём выборки · аналитическая оценка'),
      [powerLabel(), eventsLabel()], result.required.map(row => [percent(row.power), fmt(row.n, 0)]));
  } else {
    kpis('mc-metrics', []);
    $('mc-required').replaceChildren();
    $('mc-null-chart').replaceChildren();
    $('mc-size-chart').replaceChildren();
  }
  const alphaIndex = Math.max(0, ['0.05', '0.01', '0.001'].indexOf($('mc-alpha').value));
  table('mc-baseline', L('Offline Python benchmark · N = 288', 'Эталон Python · N = 288'),
    [amplitudeLabel(), L('Trials', 'Испытаний'), L('Power', 'Мощность'), 'Wilson 95%', L('Analytic power', 'Аналитическая мощность'),
      L('Coefficient coverage', 'Покрытие вектора'), L('Upper-limit coverage', 'Покрытие верхнего предела')],
    (baseline?.scenario || []).map(row => [percent(row.amplitude), fmt(row.trials), percent(row.levels[alphaIndex].power),
      ci(row.levels[alphaIndex].powerCI), percent(row.levels[alphaIndex].analyticPower), percent(row.coverage.coverage), percent(row.upperCoverage)]));
}

export function renderSystematics(rows) {
  const labels = {
    baseline: L('Baseline', 'Базовый'), exposure: L('RA exposure', 'Экспозиция α'), season: L('Season', 'Сезонность'),
    cut: L('Energy cut', 'Порог E'), energy: L('Energy error', 'Ошибка E'), direction: L('Angular error', 'Ошибка α'),
    small: L('Small N', 'Малое N'), tail: L('Extreme events', 'Выбросы'), combined: L('Combined', 'Совместный'),
  };
  table('systematics-table', L('Modelled perturbations · nominal threshold 0.05', 'Модельные возмущения · номинальный порог 0,05'),
    [L('Scenario', 'Сценарий'), L('Mean N', 'Среднее N'), '〈a〉, %', '〈b〉, %', L('Mean r, %', 'Средняя r, %'),
      L('SD of r, pp', 'СКО r, п. п.'), phaseLabel(), L('p < 0.05, %', 'p < 0,05, %')],
    (rows || []).map(row => [labels[row.id], fmt(row.meanN), fmt(scaled(row.meanA)), fmt(scaled(row.meanB)),
      percent(row.meanR), fmt(scaled(row.sdR)), fmt(row.phase), percent(row.detection)]));
  if (!rows) { $('systematics-chart').replaceChildren(); return; }
  lineChart($('systematics-chart'), {context: modelLabel(), title: L('Mean recovered coefficients', 'Средние восстановленные коэффициенты'),
    xs: rows.map((_, i) => i + 1), xLabel: L('Scenario in table order', 'Сценарий в порядке строк таблицы'),
    yLabel: L('Coefficient, %', 'Коэффициент, %'), series: [
      {label: 'a₁', ys: rows.map(row => scaled(row.meanA)), kind: 'dots'},
      {label: 'b₁', ys: rows.map(row => scaled(row.meanB)), kind: 'dots'},
    ]});
}

export function renderResults(state) {
  const {study, kind, calibration, baseline} = state;
  $('results-summary').textContent = study ? sourceLabel(kind) + ' · N = ' + fmt(study.orders[0].n) +
    ' · r₁ = ' + percent(study.orders[0].amplitude) + ' · ' + nominalLabel() + ' = ' + pFormat(study.orders[0].p) +
    ' · ' + L('joint scan p', 'глобальное p сканирования') + ' = ' + pFormat(calibration?.families.joint.p) + '.' : '';
  const row = baseline?.scenario.find(entry => Math.abs(entry.amplitude - .2) < 1e-8);
  $('results-model').textContent = row ? modelLabel() + ' · N = ' + row.n + ' · A = 20 % · p < 0.05 · ' + L('detection ', 'обнаружение ') +
    percent(row.levels[0].power) + ' (' + ci(row.levels[0].powerCI) + ').' : '';
}
