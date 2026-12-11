import {onThemeChange, tr, locale, onLanguageChange} from './ui/preferences.mjs';
import {mountHarmonicPanel} from './sky/panels.mjs';
import {amplitudeAtPower, csvResults, nearestIndex, selectCell, validateData} from './power-model.mjs';
import {cellAtPointer, drawHeatmap} from './heatmap.mjs';

const byId = id => document.getElementById(id);
const canvas = byId('heatmap');
const sizeInput = byId('sample-size');
const amplitudeInput = byId('amplitude');
const presets = [...document.querySelectorAll('[data-sample]')];
const formatNumber = {format: number => number.toLocaleString(locale(), {minimumFractionDigits: 1, maximumFractionDigits: 1})};
const formatPercent = value => formatNumber.format(value) + ' %';

function showApp(data) {
  const status = byId('load-status');
  const updateHarmonic = mountHarmonicPanel();
  const selection = {row: nearestIndex(data.sizes, 288), column: nearestIndex(data.amplitudes, 20)};

  function updateView() {
    const {row, column} = selection;
    const cell = selectCell(data, row, column);
    const target = amplitudeAtPower(data.amplitudes, data.power[row]);
    sizeInput.value = String(row);
    amplitudeInput.value = String(column);
    amplitudeInput.setAttribute('aria-valuetext', cell.amplitude + ' %');
    byId('amplitude-value').value = cell.amplitude + ' %';
    byId('compare-amplitude').textContent = '· A = ' + cell.amplitude + ' %';
    byId('power-value').textContent = formatPercent(100 * cell.power);
    byId('power-error').textContent = tr('Стандартная ошибка Монте-Карло ± ') + formatNumber.format(100 * cell.error) + tr(' п. п.');
    byId('target-amplitude').textContent = target === null ? '—' : '≈ ' + formatPercent(target);
    byId('target-detail').textContent = target === null
      ? tr('80 % за пределами исследованного диапазона.')
      : tr('Линейная интерполяция между двумя соседними точками.');

    for (const size of [288, 523]) {
      const i = data.sizes.indexOf(size);
      byId('compare-' + size).textContent = i < 0 ? '—' : formatPercent(100 * data.power[i][column]);
    }
    for (const button of presets) {
      button.setAttribute('aria-pressed', String(cell.size === Number(button.dataset.sample)));
    }
    drawHeatmap(canvas, data, selection);
    updateHarmonic(cell);
  }

  data.sizes.forEach((size, row) => sizeInput.add(new Option(String(size), String(row))));
  amplitudeInput.max = String(data.amplitudes.length - 1);
  byId('amplitude-min').textContent = data.amplitudes[0] + ' %';
  byId('amplitude-max').textContent = data.amplitudes.at(-1) + ' %';
  byId('data-details').textContent = data.trials.toLocaleString(locale()) + tr(' реализаций на амплитуду. Начальное число генератора ') + data.seed + '.';
  sizeInput.disabled = false;
  amplitudeInput.disabled = false;
  byId('download').disabled = false;

  sizeInput.addEventListener('change', () => {
    selection.row = Number(sizeInput.value);
    updateView();
  });
  amplitudeInput.addEventListener('input', () => {
    selection.column = Number(amplitudeInput.value);
    updateView();
  });
  for (const button of presets) {
    const row = data.sizes.indexOf(Number(button.dataset.sample));
    button.disabled = row < 0;
    button.addEventListener('click', () => {
      selection.row = row;
      updateView();
    });
  }
  canvas.addEventListener('click', event => {
    const cell = cellAtPointer(canvas, data, event);
    if (!cell) return;
    Object.assign(selection, cell);
    updateView();
  });
  canvas.addEventListener('keydown', event => {
    const steps = {ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowDown: [-1, 0], ArrowUp: [1, 0]};
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    selection.row = Math.max(0, Math.min(data.sizes.length - 1, selection.row + step[0]));
    selection.column = Math.max(0, Math.min(data.amplitudes.length - 1, selection.column + step[1]));
    updateView();
  });
  byId('download').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([csvResults(data)], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yakutsk-rayleigh-power.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  status.hidden = true;
  document.querySelector('.workbench').removeAttribute('aria-describedby');
  onLanguageChange(updateView);
  onThemeChange(() => drawHeatmap(canvas, data, selection));
  new ResizeObserver(() => drawHeatmap(canvas, data, selection)).observe(canvas);
  updateView();
}

async function start() {
  if (location.hostname.endsWith('.github.io')) {
    const owner = location.hostname.slice(0, -'.github.io'.length);
    const repository = location.pathname.split('/')[1] || location.hostname;
    const github = byId('github-source');
    github.href = `https://github.com/${owner}/${repository}`;
    github.hidden = false;
  }
  const source = byId('source');
  // The download is provided by the preview. A GitHub Pages deployment may omit it.
  fetch(source.href, {method: 'HEAD'}).then(response => {
    source.hidden = !response.ok;
  }).catch(() => { source.hidden = true; });

  try {
    const response = await fetch(new URL('../data/power-map.json', import.meta.url));
    if (!response.ok) throw new Error(tr('Файл данных недоступен.'));
    showApp(validateData(await response.json()));
  } catch (error) {
    byId('load-status').textContent = tr('Не удалось прочитать результаты. Запустите сайт через HTTP-сервер и проверьте data/power-map.json.');
    console.error(error);
  }
}

start();
