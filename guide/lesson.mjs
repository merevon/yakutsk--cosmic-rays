import {drawHeatmap} from '../src/heatmap.mjs';
import {nearestIndex, selectCell, validateData} from '../src/power-model.mjs';
import {local, locale, onLanguageChange, onThemeChange} from '../src/ui/preferences.mjs';

const selectSize = document.getElementById('lesson-size');
const selectAmplitude = document.getElementById('lesson-amplitude');
const result = document.getElementById('lesson-result');
const canvas = document.getElementById('lesson-map');

async function loadLesson() {
  const response = await fetch(new URL('../data/power-map.json', import.meta.url));
  if (!response.ok) throw new Error('Sensitivity grid unavailable');
  const data = validateData(await response.json());
  function options(select, values, initial) {
    for (const [index, value] of values.entries()) select.add(new Option(String(value), String(index)));
    select.value = String(nearestIndex(values, initial));
    select.disabled = false;
  }
  options(selectSize, data.sizes, 288);
  options(selectAmplitude, data.amplitudes, 20);

  function render() {
    const row = Number(selectSize.value);
    const column = Number(selectAmplitude.value);
    const cell = selectCell(data, row, column);
    const number = new Intl.NumberFormat(locale(), {maximumFractionDigits: 2});
    const power = number.format(100 * cell.power);
    const error = number.format(100 * cell.error);
    const trials = number.format(data.trials);
    const label = cell.amplitude ? local('Detection probability', 'Вероятность обнаружения') :
      local('False-positive rate', 'Частота ложных срабатываний');
    canvas.setAttribute('aria-label', local('Rayleigh sensitivity map', 'Карта чувствительности Рэлея'));
    result.textContent = label + ' ' + power + '% ± ' + error +
      local(' pp (MC standard error, ', ' п. п. (стандартная ошибка МК, ') + trials +
      local(' trials).', ' испытаний).');
    drawHeatmap(canvas, data, {row, column});
  }

  for (const select of [selectSize, selectAmplitude]) select.addEventListener('change', render);
  new ResizeObserver(render).observe(canvas);
  onLanguageChange(render);
  onThemeChange(render);
  render();
}

loadLesson().catch(() => {
  function showError() {
    result.textContent = local('The sensitivity table could not be loaded.', 'Не удалось прочитать таблицу чувствительности.');
  }
  onLanguageChange(showError);
  showError();
});
