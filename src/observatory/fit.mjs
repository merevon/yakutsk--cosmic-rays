import {
  S,
  t,
  $,
  btn,
  icon,
  fields,
  field,
  pair,
  advanced,
  stats,
  note,
  canvas,
  num,
  deg,
  define,
  table,
} from './controls.mjs';
import { circle, line, label } from './render.mjs';
import { bars } from './charts.mjs';
import { fitFront, generate, sweep } from './reconstruction.mjs';
import { separation } from './timing.mjs';
import { catalogue } from './ensemble.mjs';
define({
  layout: [
    'square',
    'Array layout|Сетка',
    'Generated positions in the horizontal plane. Named sites use approximate footprints.|Координаты станций на горизонтальной плоскости. Именные сети приближённые.',
    {
      square: 'Square 7×7|Квадрат 7×7',
      tri: 'Triangular 7×7|Треугольная 7×7',
      hex: 'Hexagonal · 40|Гексагональная · 40',
      long: 'Triangular · 77|Треугольная · 77',
      yakutsk: 'Yakutsk|Якутск',
      auger: 'Pierre Auger',
      ta: 'Telescope Array',
      custom: 'Place stations|Расставить станции',
    },
  ],
  stations: [
    '-500 -500;500 -500;0 500;0 0',
    'East North · m|Восток Север · м',
    'Click to add or remove a station or enter x y pairs. Up to 250, ±50 km. Not included in links.|Нажмите для добавления или удаления станции или введите пары x y. До 250, ±50 км. В ссылку не включаются.',
    'text',
  ],
  front: [
    'sphere',
    'Injected front|Истинный фронт',
    'Origin of generated timestamps. Both models use a common core and a free clock offset.|Задаёт времена прихода. Обе модели используют одно ядро и свободный сдвиг часов.',
    { sphere: 'Spherical|Сферический', plane: 'Planar|Плоский' },
  ],
  method: [
    'sphere',
    'Estimator|Метод',
    'Plane LS, inverse variance WLS (equivalent χ²), or spherical fixed-height fit with profiled offset.|Плоский МНК, веса 1/σ² (эквивалент χ²) или сферическая модель с заданной высотой и подбором сдвига.',
    {
      ls: 'Plane · LS|Плоскость · МНК',
      wls: 'Plane · WLS|Плоскость · ВМНК',
      chi: 'Plane · min χ²|Плоскость · min χ²',
      sphere: 'Spherical fit|Сферическая подгонка',
      grid: 'Spherical grid search|Перебор по сетке',
    },
  ],
  height: [
    20,
    'Height h · km|Высота h · км',
    'Fixed vertical height of curvature centre. Larger h approaches a plane.|Фиксированная вертикальная высота центра кривизны. Чем выше, тем ближе плоскость.',
    1,
    200,
  ],
  coreX: [
    0,
    'x₀ · m|x₀ · м',
    'East coordinate of axis at ground.|Координата оси на поверхности к востоку.',
    -10000,
    10000,
  ],
  coreY: [0, 'y₀ · m|y₀ · м', 'North coordinate of axis at ground.|Координата оси к северу.', -10000, 10000],
  pitch: [
    500,
    'Pitch · m|Шаг · м',
    'Spacing for regular test grids. A longer baseline improves timing leverage.|Шаг регулярных сеток. Длинная база увеличивает разность времён.',
    10,
    3000,
  ],
  count: [
    1660,
    'Station limit|Лимит станций',
    'Use this many nearest to the origin, up to the available layout.|Использовать не более указанного числа ближайших к началу координат.',
    3,
    1660,
    1,
  ],
  dead: [
    0,
    'Offline · %|Отключено · %',
    'Independent failure probability per station.|Вероятность отказа каждой станции.',
    0,
    100,
  ],
  minimum: [
    4,
    'Multiplicity|Кратность',
    'Minimum usable timestamps for a fit.|Минимальное число времён для подгонки.',
    3,
    1660,
    1,
  ],
  width: [
    1000,
    'Signal scale · m|Масштаб сигнала · м',
    'Perpendicular distance for half signal in the exercise.|Расстояние от оси для половины сигнала в упражнении.',
    10,
    10000,
  ],
  guessZ: [
    20,
    'Guess θ · °|Оценка θ · °',
    'Manual reconstruction from station times.|Ваша оценка по временам срабатывания.',
    0,
    90,
  ],
  guessA: [
    80,
    'Guess Az · °|Оценка Az · °',
    'Manual arrival bearing east of north.|Ваша оценка азимута от севера к востоку.',
    0,
    360,
  ],
});
export const sweepKeys = [
  ['count', [4, 7, 12, 19, 30, 40, 49], 'Station limit|Лимит станций'],
  ['layout', ['square', 'tri', 'hex', 'long'], 'Layout|Сетка'],
  ['energy', [4, 8, 16, 32, 64, 100], 'E · EeV'],
  ['noise', [0, 5, 10, 20, 50, 100], 'σ · ns'],
];
function mount({ paint, render }) {
  $('controls').innerHTML =
    '<h2>' +
    icon('settings') +
    t('Detector network|Сеть станций') +
    '</h2>' +
    fields('layout', S.layout === 'custom' && 'stations', 'front', 'method') +
    pair('angle', 'az') +
    fields('height', 'noise', 'dead', 'energy') +
    advanced(pair('coreX', 'coreY') + fields('pitch', 'count', 'threshold', 'minimum', 'width', 'seed'));
  $('stage').innerHTML =
    canvas('Station time map. Select a station.|Карта времён. Выберите станцию.') +
    '<div class="transport"><div id="reading"></div>' +
    note(
      'Blue → gold = earlier → later. Grey = below threshold, red = offline. Choose Place stations to edit.|Синий → золотой от ранних к поздним. Серые — ниже порога, красные отключены. Для правки выберите «Расставить станции».'
    ) +
    '</div>';
  let data;
  try {
    data = generate(S);
  } catch {
    $('read').innerHTML = note('Check x y pairs in metres.|Проверьте пары x y в метрах.');
    return { data: () => [] };
  }
  const accepted = data.filter((p) => p.on),
    out = fitFront(data, S),
    plane = fitFront(data, S, 'wls'),
    sphere = fitFront(data, S, 'sphere');
  const times = accepted.map((a) => a.time),
    min = Math.min(...times),
    max = Math.max(...times);
  const rows = accepted.map((p, i) => [p.id, p.x, p.y, p.time - min, p.sigma, p.signal, out?.residuals[i]]);
  function read(p) {
    $('reading').textContent =
      `#${p.id} · (${num(p.x, 1)}, ${num(p.y, 1)}) m · S ${num(p.signal)} · Δt ${p.on ? num(p.time - min) : '—'} ns`;
  }
  read(accepted[0] || data[0]);
  $('read').innerHTML =
    '<h2>' +
    icon('fit') +
    t('Reconstruction|Реконструкция') +
    '</h2>' +
    stats([
      ['Trigger|Сработало', accepted.length + ' / ' + data.length],
      ['True θ / Az|Задано θ / Az', deg(S.angle) + ' / ' + (S.angle ? deg(S.az) : '—')],
    ]) +
    (out
      ? stats([
          ['Fit θ / Az|Оценка θ / Az', deg(out.theta) + ' / ' + (out.theta > 1e-8 ? deg(out.az) : '—')],
          ['Separation|Расхождение', num(out.error, 5) + '°'],
          ['σ RMS', out.uncertainty === null ? '—' : num(out.uncertainty, 4) + '°'],
          ['χ² / ndf', num(out.chi2) + ' / ' + out.ndf],
          ['Δ plane|Δ плоскость', deg(plane?.error)],
          ['Δ sphere|Δ сфера', deg(sphere?.error)],
        ])
      : note(
          'No physical fit. Check multiplicity, station alignment and timing.|Нет физического решения. Проверьте кратность, расположение и времена.'
        )) +
    note(
      'The core and h are known. σ is a linearised two-dimensional angular RMS for weighted fits.|Положение оси и h известны. σ — линейная оценка двумерного углового разброса для взвешенной подгонки.'
    );
  $('middle').innerHTML =
    '<div class="card"><h2>' +
    t('Your estimate|Ваша оценка') +
    '</h2>' +
    pair('guessZ', 'guessA') +
    '<div class="stack">' +
    btn('manual', 'Check direction|Проверить направление') +
    '<output id="guess"></output></div></div>';
  $('extra').innerHTML =
    '<div class="card"><h2>' +
    t('Measured times and residuals|Времена и невязки') +
    '</h2>' +
    table(
      ['ID', 'x · m', 'y · m', 't − min · ns', 'σ · ns', 'S', 'Δt · ns'],
      rows.map((r) => r.map((v) => num(v, 4)))
    ) +
    '</div>' +
    btn('sweep', 'Compare four error curves · 12 seeds|Сравнить четыре кривые ошибок · 12 опытов', 'read') +
    '<div id="curves" class="grid"></div>';
  let hits, inv;
  return {
    draw({ ctx: g, width: w, height: h }) {
      const scale =
        (Math.min(w, h) * 0.38) /
        Math.max(
          S.layout === 'custom' ? 2000 : 100,
          ...data.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)))
        );
      inv = (x, y) => [Math.round((x - w / 2) / scale), Math.round((h / 2 - y) / scale)];
      line(
        g,
        [
          [0, h / 2],
          [w, h / 2],
        ],
        '#234260'
      );
      line(
        g,
        [
          [w / 2, 0],
          [w / 2, h],
        ],
        '#234260'
      );
      hits = data.map((p) => {
        const x = w / 2 + scale * p.x,
          y = h / 2 - scale * p.y,
          r = (p.time - min) / (max - min || 1);
        circle(
          g,
          x,
          y,
          Math.max(2, Math.min(11, 60 / Math.sqrt(data.length))),
          p.dead ? '#af4144' : !p.on ? '#455670' : `rgb(${70 + 185 * r},${168 + 35 * r},${254 - 175 * r})`
        );
        if (data.length <= 80) label(g, p.id, x, y, 'white', 'center', 11);
        return { x, y, p };
      });
      circle(g, w / 2 + S.coreX * scale, h / 2 - S.coreY * scale, 13, '#67f5dd', true);
      label(
        g,
        t('N ↑    E →|С ↑    В →') + '   ·   ±' + num(Math.min(w, h) / 2 / scale, 0) + ' m',
        w / 2,
        16
      );
      label(g, accepted.length ? `0 — ${num(max - min, 1)} ns` : '—', w / 2, h - 15);
    },
    click(x, y) {
      const hit = hits.find((v) => Math.hypot(v.x - x, v.y - y) < 13);
      if (S.layout === 'custom') {
        const points = catalogue(S.stations);
        if (hit && points.length > 1)
          points.splice(
            points.findIndex((p) => p[0] === hit.p.x && p[1] === hit.p.y),
            1
          );
        else if (!hit && points.length < 250) {
          const pos = inv(x, y);
          if (pos.some((v) => Math.abs(v) > 50000)) return;
          points.push(pos);
        }
        S.stations = points.map((p) => p.join(' ')).join('; ');
        render();
      } else if (hit) read(hit.p);
    },
    act(k) {
      if (k === 'manual')
        $('guess').textContent =
          'Δψ = ' + deg(separation({ theta: S.angle, az: S.az }, { theta: S.guessZ, az: S.guessA }));
      if (k === 'sweep') {
        const method = S.method === 'grid' ? 'sphere' : S.method;
        $('curves').innerHTML = sweepKeys
          .map(([key, vals, title]) => {
            const results = sweep({ ...S, method }, key, vals);
            return (
              '<div>' +
              bars(
                title + '',
                vals,
                results.map((x) => x.mean)
              ) +
              '<p>' +
              t('Mean separation ° · successful fits|Средняя ошибка ° · успешных подгонок') +
              ' ' +
              results.map((x) => x.n).join(', ') +
              ' / 12 · ' +
              method +
              '</p></div>'
            );
          })
          .join('');
      }
    },
    data: () => [['station', 'east_m', 'north_m', 'time_ns', 'sigma_ns', 'signal', 'residual_ns'], ...rows],
  };
}
export default {
  title: 'Reconstruction lab|Реконструкция ШАЛ',
  nav: 'Reconstruction|Реконструкция',
  desc: 'Recover the arrival direction from noisy station times on a horizontal array.|Восстановите направление по временам срабатывания на горизонтальной сети.',
  mount,
};
