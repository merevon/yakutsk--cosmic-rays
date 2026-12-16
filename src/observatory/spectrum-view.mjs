import { S, define, fields, pair, t, num, note, table } from './controls.mjs';
import { label, line } from './render.mjs';
import { sourceSpectrum, spectrumThresholds } from './source-spectrum.mjs';

export const sourceViews = {
  hillas: 'Hillas criterion|Критерий Хилласа',
  spectrum: 'Source spectrum|Спектр источника',
};
const power = 'Power law|Степенной';
const cutoff = 'Exponential cutoff|С обрезанием';
const limitsMessage =
  'The lower energy must be smaller than the upper energy.|Нижняя граница энергии должна быть меньше верхней.';
const colors = { power: '#71c9fc', cutoff: '#66e4bf', hillas: '#ffc77f' };

define({
  sourceView: [
    'hillas',
    'Source experiment|Опыт с источником',
    'Switch between confinement and emission.|Переключение между расчётом удержания и спектром излучения.',
    sourceViews,
  ],
  injectionIndex: [
    2,
    'Spectral index γ|Индекс спектра γ',
    'Both spectra have the same low-energy power-law index.|У обоих спектров одинаковый показатель степени при низких энергиях.',
    0,
    5,
  ],
  injectionCutoff: [
    100,
    'Cutoff Ecut · EeV|Обрезание Ecut · ЭэВ',
    'Characteristic energy of the exponential suppression.|Характерная энергия экспоненциального подавления.',
    0.1,
    1000,
  ],
  injectionMin: [
    1,
    'E min · EeV|E мин · ЭэВ',
    'Lower bound of the normalization and plotted range.|Нижняя граница диапазона графика и нормировки.',
    0.1,
    1000,
  ],
  injectionMax: [
    1000,
    'E max · EeV|E макс · ЭэВ',
    'Upper bound of the normalization and plotted range.|Верхняя граница диапазона графика и нормировки.',
    0.1,
    1000,
  ],
});

export function spectrumFields() {
  return (
    '<h3>' +
    t('Emission spectrum|Спектр излучения') +
    '</h3>' +
    fields('injectionIndex', 'injectionCutoff') +
    pair('injectionMin', 'injectionMax')
  );
}

function energyLabel(value) {
  return value >= 0.01 && value < 1e5 ? num(value, 3) : value.toExponential(3);
}

const percent = (fraction) =>
  fraction > 0 && fraction < 0.001 ? (fraction * 100).toExponential(2) + '%' : num(fraction * 100, 2) + '%';

const powerLabel = (exponent) =>
  '10' + String(exponent).replace(/./g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]);

export function spectrumView(hillasEnergy, source) {
  const params = {
    min: S.injectionMin,
    max: S.injectionMax,
    index: S.injectionIndex,
    cutoff: S.injectionCutoff,
  };
  const spectrum = sourceSpectrum(params);
  const markerInRange = hillasEnergy >= params.min && hillasEnergy <= params.max;

  return {
    legend:
      '<div class="hillas-key spectrum-key">' +
      '<span class="spectrum-power">' +
      t(power) +
      '</span>' +
      '<span>' +
      t(cutoff) +
      '</span>' +
      '<span class="hillas-confinement">' +
      t('Hillas estimate|Оценка Хилласа') +
      ' · ' +
      energyLabel(hillasEnergy) +
      ' ' +
      t('EeV|ЭэВ') +
      (markerInRange ? '' : ' · ' + t('outside the range|вне диапазона')) +
      '</span></div>',
    summary: spectrum
      ? '<section class="card spectrum-summary" aria-live="polite"><h2>' +
        t('Fraction above an energy threshold|Доля частиц выше порога энергии') +
        '</h2>' +
        table(
          ['Threshold · EeV|Порог · ЭэВ', power, cutoff],
          spectrumThresholds.map((energy, i) => ['&gt; ' + energy, ...spectrum.fractions[i].map(percent)])
        ) +
        '<small>' +
        t('Each curve integrates to 1 from|Интеграл каждой кривой равен 1 в диапазоне') +
        ' ' +
        num(params.min) +
        '–' +
        num(params.max) +
        ' ' +
        t('EeV.|ЭэВ.') +
        '</small>' +
        note(
          'These are spectra emitted at the source. The chosen Ecut controls the exponential suppression. The Hillas estimate is a reference for the current B, R, Z and β.|Это спектры на выходе из источника. Заданное Ecut определяет экспоненциальное подавление. Оценка Хилласа служит ориентиром для текущих B, R, Z и β.'
        ) +
        '</section>'
      : '<section class="card" role="status">' + note(limitsMessage) + '</section>',
    draw(frame) {
      if (spectrum) drawSpectrum(frame, spectrum.points, markerInRange ? hillasEnergy : null);
      else {
        const { ctx, width, height } = frame;
        ctx.fillStyle = '#091524';
        ctx.fillRect(0, 0, width, height);
        label(ctx, t('Check the energy bounds|Проверьте границы энергии'), width / 2, height / 2, '#ffc77f');
      }
    },
    data() {
      if (!spectrum) return [];
      const [above8, above50] = spectrum.fractions;
      return [
        [
          'source',
          'energy_EeV',
          'power_density_per_EeV',
          'cutoff_density_per_EeV',
          'log10_power_density_per_EeV',
          'log10_cutoff_density_per_EeV',
          'gamma',
          'cutoff_EeV',
          'min_EeV',
          'max_EeV',
          'hillas_EeV',
          'power_fraction_above_8',
          'cutoff_fraction_above_8',
          'power_fraction_above_50',
          'cutoff_fraction_above_50',
        ],
        ...spectrum.points.map(([energy, p, q]) => [
          source,
          energy,
          10 ** p,
          10 ** q,
          p,
          q,
          params.index,
          params.cutoff,
          params.min,
          params.max,
          hillasEnergy,
          ...above8,
          ...above50,
        ]),
      ];
    },
  };
}

function drawSpectrum({ ctx, width, height }, points, marker) {
  const min = points[0][0],
    max = points.at(-1)[0];
  const relativeLog = (energy) => Math.log1p((energy - min) / min);
  const span = relativeLog(max);
  const upper = Math.ceil(Math.max(...points.flatMap((row) => row.slice(1))));
  const lower = Math.max(upper - 12, Math.floor(Math.min(...points.flatMap((row) => row.slice(1)))), -320);
  const bottomValue = Math.min(upper - 1, lower);
  const left = 58,
    right = width - 18,
    top = 58,
    bottom = height - 55;
  const x = (energy) => left + (right - left) * (relativeLog(energy) / span);
  const y = (value) => bottom - (bottom - top) * ((value - bottomValue) / (upper - bottomValue));
  ctx.fillStyle = '#091524';
  ctx.fillRect(0, 0, width, height);
  label(ctx, t('Source injection spectrum|Спектр излучения источника'), 16, 22, '#eff5ff', 'left', 15);
  label(ctx, t('Density per EeV|Плотность, 1/ЭэВ'), 16, 44, '#a3b4ca', 'left', 11);

  const step = Math.max(1, Math.ceil((upper - bottomValue) / 6));
  for (let tick = upper; tick >= bottomValue; tick -= step) {
    line(
      ctx,
      [
        [left, y(tick)],
        [right, y(tick)],
      ],
      '#2b3c52'
    );
    label(ctx, powerLabel(tick), left - 7, y(tick), '#bccee1', 'right', 11);
  }
  const decLo = Math.log10(points[0][0]);
  const decHi = Math.log10(points.at(-1)[0]);
  const ticks = [];
  for (let exponent = Math.ceil(decLo); exponent <= Math.floor(decHi); exponent++) ticks.push(10 ** exponent);
  if (ticks.length < 2) {
    ticks.splice(0, ticks.length, points[0][0], points.at(-1)[0]);
  }
  for (const tick of ticks) {
    line(
      ctx,
      [
        [x(tick), top],
        [x(tick), bottom],
      ],
      '#2b3c52'
    );
    // Keep distinct labels even for tightly spaced input limits on the energy axis.
    let text = num(tick, 6);
    if (ticks.some((other) => tick !== other && num(other, 6) === text)) text = String(tick);
    const align = tick === min ? 'left' : tick === max ? 'right' : 'center';
    label(ctx, text, x(tick), bottom + 16, '#bccee1', align, 11);
  }
  line(
    ctx,
    [
      [left, top],
      [left, bottom],
      [right, bottom],
    ],
    '#758fa9'
  );
  label(ctx, t('Energy, EeV|Энергия, ЭэВ'), (left + right) / 2, height - 15, '#e1edf9');

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  if (marker)
    line(
      ctx,
      [
        [x(marker), top],
        [x(marker), bottom],
      ],
      colors.hillas,
      2,
      [6, 4]
    );
  line(
    ctx,
    points.map(([energy, p]) => [x(energy), y(p)]),
    colors.power,
    2,
    [5, 3]
  );
  line(
    ctx,
    points.map(([energy, , q]) => [x(energy), y(q)]),
    colors.cutoff,
    2
  );
  ctx.restore();
}
