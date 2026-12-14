import {
  S,
  t,
  $,
  icon,
  fields,
  pair,
  btn,
  advanced,
  stats,
  note,
  canvas,
  num,
  define,
  table,
} from './controls.mjs';
import { energyEdges } from './ensemble.mjs';
import { bars } from './charts.mjs';
import { label, line, circle } from './render.mjs';
define({
  size: [
    '1000',
    'Primaries per site|Частиц на площадку',
    'Independent primary draws per array, before selection.|Независимые частицы на каждую установку до отбора.',
    Object.fromEntries([1, 10, 100, 288, 523, 811, 1000, 10000, 100000].map((i) => [i, String(i)])),
  ],
  skyModel: [
    'iso',
    'Arrival population|Распределение прихода',
    'Incident celestial flux, before any exposure.|Падающий поток на небе до применения экспозиции.',
    {
      iso: 'Isotropic|Изотропное',
      dipole: 'Dipole|Диполь',
      point: 'Point source|Источник',
      multiple: 'Three sources|Три источника',
      gauss: 'Gaussian spread|Гауссов разброс',
      fisher: 'Fisher|Фишер',
      gal: 'Galactic band|Галактический пояс',
      custom: 'Local source list|Список источников',
    },
  ],
  sources: [
    '125 30; 85 12',
    'RA Dec · °',
    'One equal-weight pair per line or separated by semicolons. Omitted from links.|Пары с одинаковыми весами по строкам или через точку с запятой. В ссылку не включаются.',
    'text',
  ],
  spread: [
    10,
    'Width · °|Ширина · °',
    'Tangent-plane σ, Fisher κ = 1/σ² (radians), or Galactic half-width.|σ в касательной плоскости, κ = 1/σ² в радианах или полуширина пояса.',
    0.1,
    90,
  ],
  dipole: [
    0.3,
    'Dipole d|Диполь d',
    'Density proportional to 1 + d cos ψ about the chosen axis.|Плотность пропорциональна 1 + d cos ψ относительно оси.',
    0,
    1,
  ],
  spectrum: [
    'mono',
    'Energy law|Спектр',
    'Power laws are truncated to 1–1000 EeV.|Степенные спектры ограничены 1–1000 ЭэВ.',
    {
      mono: 'Fixed energy|Одна энергия',
      power: 'Power law|Степенной',
      broken: 'Broken power law|С изломом',
      custom: 'Energy list|Список энергий',
    },
  ],
  energies: [
    '4; 10; 50',
    'E · EeV',
    'Equal weight energies, 1–1000 EeV. One per line or use semicolons.|Энергии 1–1000 ЭэВ, по одной в строке или через точку с запятой.',
    'text',
  ],
  index: [
    2.7,
    'γ₁',
    'dN/dE ∝ E⁻ᵞ. Higher values favour lower energies.|Чем больше индекс, тем больше низких энергий.',
    1.1,
    6,
  ],
  index2: [4, 'γ₂', 'Index above the continuous break.|Показатель после непрерывного излома.', 1.1, 6],
  knee: [
    50,
    'Break · EeV|Излом · ЭэВ',
    'Energy where the power index changes.|Энергия изменения показателя.',
    2,
    999,
  ],
  mix: [
    'mixed',
    'Composition|Состав',
    'Mass labels only. The ideal timing response is mass independent.|Масса — метка. Идеализированный временной отклик не зависит от массы.',
    { p: 'p', he: 'He', fe: 'Fe', mixed: 'Equal mixture|Поровну', custom: 'Custom weights|Свои веса' },
  ],
  fractions: [
    '1 1 1',
    'p He Fe',
    'Three non-negative weights with positive sum.|Три неотрицательных веса с положительной суммой.',
    'text',
  ],
  compare: [
    'flux',
    'Comparison|Сравнение',
    'Equalize final counts by truncating independent IID streams, or apply identical time-integrated flux to each site.|Сократить независимые выборки до равного числа или задать общий интеграл потока по времени.',
    { flux: 'Same fluence|Общий флюенс', equal: 'Equal sample sizes|Равный объём' },
  ],
  fluence: [
    1,
    'Fluence · km⁻²|Флюенс · км⁻²',
    'All-sky incident intensity integrated over solid angle and observation period. Scales model expectations.|Интенсивность по всему небу, интегрированная по направлениям и периоду. Масштабирует ожидание.',
    0.001,
    10000,
  ],
  energyMin: [
    4,
    'E min · EeV',
    'Lower cut on generated energy, inclusive.|Включительная нижняя граница истинной энергии.',
    1,
    1000,
  ],
  triggerEnergy: [
    5,
    'Trigger E · EeV|Порог E · ЭэВ',
    'Toy threshold on reconstructed energy after projected area acceptance.|Учебный порог восстановленной энергии после проекции площади.',
    1,
    1000,
  ],
  noise: [
    10,
    'Time σ · ns|Шум σ · нс',
    'Independent Gaussian station time uncertainty.|Независимая гауссова ошибка времени станции.',
    0,
    2000,
  ],
  energyNoise: [
    0.15,
    'σ ln E',
    'Lognormal energy resolution with mean-preserving correction.|Логнормальный разброс энергии с сохранением среднего.',
    0,
    1,
  ],
});
const steps = [
  'Generated|Создано',
  'Geometric|Геометрия',
  'True E cut|Отбор E',
  'Toy trigger|Модельный триггер',
  'Plane fit|Подгонка',
  'Fitted θ cut|Отбор по θ',
  'Final|Итог',
];
function mount({ paint }) {
  const s = S,
    m = s.skyModel,
    k = s.spectrum;
  $('controls').innerHTML =
    '<h2>' +
    icon('settings') +
    t('Population|Популяция') +
    '</h2>' +
    fields('size', 'site', 'skyModel') +
    (!['gal', 'iso', 'custom'].includes(m) ? pair('ra', 'dec') : '') +
    fields(
      m === 'custom' && 'sources',
      m === 'dipole' && 'dipole',
      ['gauss', 'gal', 'fisher'].includes(m) && 'spread',
      'spectrum',
      k === 'mono' ? 'energy' : k === 'custom' ? 'energies' : 'index',
      k === 'broken' && 'knee',
      k === 'broken' && 'index2',
      'mix',
      s.mix === 'custom' && 'fractions',
      'compare',
      s.compare === 'flux' && 'fluence',
      'seed'
    ) +
    advanced(fields('sample', 'utc', 'energyMin', 'triggerEnergy', 'noise', 'energyNoise')) +
    btn('simulate', 'Repeat|Повторить', 'play', 'primary');
  $('stage').innerHTML =
    canvas('Selection by stage|Отбор событий') +
    '<div class="transport"><span id="status" role="status"></span>' +
    note(
      'Independent synthetic samples. Six virtual counters per shower. A projected-area draw and an energy threshold define the toy trigger.|Независимые модельные выборки. Шесть виртуальных счётчиков. Триггер задают проекция площади и порог энергии.'
    ) +
    '</div>';
  let w, result, v, start;
  function run() {
    w?.terminate();
    result = v = null;
    start = performance.now();
    $('status').textContent = t('Computing…|Расчёт…');
    $('read').innerHTML = btn('cancel', 'Cancel|Отменить');
    $('extra').replaceChildren();
    w = new Worker(new URL('./population-worker.mjs', import.meta.url), { type: 'module' });
    w.onerror = () => {
      $('status').textContent = t('Worker error|Ошибка вычисления');
    };
    w.onmessage = ({ data }) => {
      if (data.error) {
        $('status').textContent = t(
          'Check source pairs, energy list or three mass weights.|Проверьте пары координат, энергии и три веса для масс.'
        );
        $('read').replaceChildren();
        return;
      }
      result = data.result;
      v = result.find((x) => x.id === S.site);
      $('status').textContent =
        t('Synthetic · three samples|Модель · три выборки') +
        ' · ' +
        num(performance.now() - start, 0) +
        ' ms';
      $('read').innerHTML =
        '<h2>' +
        icon('read') +
        t('Selection|Отбор') +
        '</h2>' +
        stats(
          steps.map((key, i) => [key, v.stages[i] + ' · ' + num((100 * v.stages[i]) / s.size, 2) + '%'])
        ) +
        note('p / He / Fe · ' + v.mass.join(' / ')) +
        note(
          'Efficiency = triggers / geometric. Zero denominator gives a gap.|Эффективность = триггеры / геометрия. При нулевом знаменателе столбец отсутствует.'
        );
      const bins = v.energies,
        eff = (a) => (a[0] ? (100 * a[1]) / a[0] : null);
      const det = Array(12).fill(0);
      for (const q of v.final) det[Math.floor(q.ra / 30) % 12]++;
      const hist = (edges, key) => {
        const bins = Array(edges.length - 1).fill(0);
        for (const a of v.final) {
          const k = edges.findIndex((v) => v > a[key]);
          bins[Math.max(0, k < 0 ? bins.length - 1 : k - 1)]++;
        }
        return bins;
      };
      const z = Array.from({ length: 10 }, (_, i) => 10 * i),
        e = energyEdges.slice(0, -1);
      $('extra').innerHTML =
        '<div class="card"><h2>' +
        t('Selection counts · before and after matching|Числа событий до и после уравнивания') +
        '</h2>' +
        table(
          ['ID', ...steps, 'N × F A / N₀'],
          result.map((a) => [a.id, ...a.stages, num(a.weighted, 4)])
        ) +
        '<p>' +
        t(
          'Last column uses the pre-matching quality count. Model only. Paired bars show input in teal and final or reconstructed in amber. Labels are lower bin edges. Outer bins include overflow.|Последняя колонка использует число до уравнивания. Только модель. Парные столбцы показывают исходные величины бирюзовым, итоговые или восстановленные — янтарным. Подписи — нижние границы. Крайние столбцы включают выход за диапазон.'
        ) +
        '</p></div><div class="grid">' +
        bars(
          'Generated / final · RA °|До и после · RA °',
          det.map((_, i) => i * 30),
          v.made,
          det
        ) +
        bars(
          'True / fitted θ · °|Истинный / восстановленный θ · °',
          z.slice(0, -1),
          hist(z, 'theta'),
          hist(z, 'fit')
        ) +
        bars(
          'True / reconstructed E · EeV|Истинная и восстановленная E · ЭэВ',
          e,
          hist(energyEdges, 'E'),
          hist(energyEdges, 'obsE')
        ) +
        bars('Trigger % by E · EeV|Триггер % по E · ЭэВ', e, bins.map(eff)) +
        bars('Trigger % by θ · °|Триггер % по θ · °', z.slice(0, 8), v.angles.map(eff)) +
        bars(
          'Mean separation ° by E · EeV|Средняя ошибка ° по E · ЭэВ',
          e,
          bins.map((b) => (b[3] ? b[2] / b[3] : null))
        ) +
        bars(
          s.compare === 'flux' ? 'Expected model events|Ожидание модели' : 'Final counts|Итоговые события',
          result.map((a) => a.id),
          result.map((a) => (s.compare === 'flux' ? a.weighted : a.final.length))
        ) +
        '</div>';
      paint();
    };
    w.postMessage({ ...s });
  }
  run();
  return {
    draw({ ctx: g, width: w, height: h }) {
      if (!v) return;
      const gap = (h - 36) / 7;
      v.stages.forEach((n, j) => {
        const y = 18 + j * gap;
        label(g, t(steps[j]), 17, y + 6, '#dfe8ff', 'left', 14);
        label(g, String(n), w - 18, y + 6, '#7cffe1', 'right', 14);
        g.fillStyle = '#192e44';
        g.fillRect(18, y + 22, w - 36, 10);
        g.fillStyle = j === 6 ? '#ffc271' : '#4fdcca';
        g.fillRect(18, y + 22, ((w - 36) * n) / s.size, 10);
      });
    },
    stop: () => w?.terminate(),
    act(k) {
      if (k === 'simulate') run();
      if (k === 'cancel') {
        w.terminate();
        $('status').textContent = t('Cancelled|Отменено');
        $('read').replaceChildren();
      }
    },
    data: () =>
      v
        ? [
            [
              'origin',
              'site',
              'ra_deg',
              'dec_deg',
              'E_EeV',
              'A',
              'E_rec_EeV',
              'theta_deg',
              'theta_fit_deg',
              'error_deg',
            ],
            ...v.final.map((a) => ['simulation', v.id, ...Object.values(a)]),
          ]
        : [],
  };
}
export default {
  title: 'Population simulation|Моделирование выборки',
  nav: 'Population|Выборка',
  desc: 'Generate a sky, apply a selection and compare independent samples.|Сгенерируйте небо, примените отбор и сравните независимые выборки.',
  mount,
};
