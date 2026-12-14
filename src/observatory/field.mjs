import {
  S,
  t,
  $,
  icon,
  primary,
  fields,
  advanced,
  pair,
  stats,
  note,
  canvas,
  num,
  deg,
  define,
  ion,
} from './controls.mjs';
import { transport, larmor } from './transport.mjs';
import { defaults } from '../particle/model.mjs';
import { line, label, circle } from './render.mjs';
define({
  trace: [
    'basic',
    'Mode|Режим',
    'Basic targets Earth. Forward and back integrate a free initial-value problem.|Базовая модель нацелена на Землю. Прямой и обратный расчёты свободные.',
    {
      basic: 'Basic · conditional|Базовый · условный',
      forward: 'Boris · forward|Борис · прямой',
      back: 'Boris · backtrack|Борис · обратный',
    },
  ],
  hostField: [
    0,
    'Source galaxy · μG|Поле источника · мкГс',
    'Basic RMS over the first 8 kpc or less. Zero disables it.|Базовое среднеквадратичное поле на первых 8 кпк или менее. Ноль отключает.',
    0,
    20,
  ],
  bx: [0, 'Bₓ · nG', 'Static field toward RA 0°, Dec 0°.|Постоянное поле к RA 0°, Dec 0°.', -100, 100],
  by: [0, 'Bᵧ · nG', 'Static field toward RA 90°, Dec 0°.|Постоянное поле к RA 90°, Dec 0°.', -100, 100],
  bz: [
    1,
    'B𝓏 · nG',
    'Static field toward the north celestial pole.|Постоянное поле к северному полюсу мира.',
    -100,
    100,
  ],
  turb: [
    0,
    'Cell field · nG|Ячейки · нГс',
    'Random fixed-amplitude addition in cubic domains, a schematic field.|Случайная добавка фиксированной амплитуды в кубических областях. Схема поля.',
    0,
    100,
  ],
  step: [
    0.01,
    'Max step · Mpc|Макс. шаг · Мпк',
    'Upper step bound. Limited to 0.04 gyroradii and 1/8 random cell.|Ограничен 0,04 радиуса и 1/8 случайной ячейки.',
    0.00001,
    10,
  ],
  plane: [
    'xy',
    'Display axes|Оси проекции',
    'Basic uses longitudinal and transverse axes. Boris uses equatorial Cartesian axes.|В базовом режиме оси продольная и поперечные, у Бориса — экваториальные декартовы.',
    { xy: 'XY', xz: 'XZ', yz: 'YZ' },
  ],
});
function mount() {
  const basic = S.trace === 'basic',
    n = ion(),
    r = transport({ ...defaults, ...S, nucleus: n });
  const radius = larmor(S.energy, n.z, basic ? S.extraField : Math.hypot(S.bx, S.by, S.bz));
  $('controls').innerHTML =
    '<h2>' +
    icon('settings') +
    t('Propagation|Распространение') +
    '</h2>' +
    fields('trace') +
    primary() +
    fields('distance') +
    (S.trace === 'back' ? pair('ra', 'dec') : pair('sourceRa', 'sourceDec')) +
    (basic ? fields('hostField', 'extraField', 'galacticField') : fields('bx', 'by', 'bz', 'turb', 'step')) +
    fields('coherence', 'plane') +
    advanced(fields('seed'));
  if (!basic) $('f-distance').labels[0].textContent = t('Arc length · Mpc|Длина пути · Мпк');
  $('stage').innerHTML =
    canvas('Trajectory|Траектория') +
    '<div class="transport">' +
    note(
      basic
        ? 'Small-angle path conditioned on Earth. X is longitudinal, Y and Z transverse. RMS limit 0.35 rad.|Условие прихода на Землю. X вдоль пути, Y и Z поперёк. Предел RMS 0,35 рад.'
        : S.trace === 'back'
          ? 'Reversed velocity and charge from Earth. Endpoint is not a source identification.|От Земли с обращёнными скоростью и зарядом. Конец пути не идентифицирует источник.'
          : 'Free flight from source. No Earth interception condition. Delay is relative to the endpoint chord.|Свободный полёт от источника без требования попадания на Землю. Задержка измерена относительно хорды.'
    ) +
    '</div>';
  $('read').innerHTML =
    '<h2>' +
    icon('read') +
    t('Transport|Перенос') +
    '</h2>' +
    stats([
      ['A / Z', n.a + ' / ' + n.z],
      ['mc² ≈', num(n.a * 0.931494, 3) + ' GeV'],
      ['E / Z', num(S.energy / n.z) + ' EV'],
      ['rᴸ · ' + (basic ? 'IGM' : 'B reg'), radius === Infinity ? '∞' : num(radius, 4) + ' Mpc'],
      ['Δψ', deg(r.angle)],
      ['L', num(r.length, 6) + ' Mpc'],
      ['Chord|Хорда', num(r.chord, 6) + ' Mpc'],
      ['t', num(r.time / 1e6, 4) + ' Myr'],
      ['Δt', num(r.delay, 2) + ' yr'],
      ...(basic
        ? [['RMS', num(r.rms, 4) + ' rad']]
        : [
            ['Steps|Шаги', num(r.steps)],
            ['max δp/p', r.drift?.toExponential(2) ?? '—'],
          ]),
    ]) +
    note(
      'Static field, E ≫ mc². No energy losses. rᴸ uses the full field magnitude for perpendicular motion.|Статическое поле, E ≫ mc². Потерь нет. rᴸ для движения поперёк поля.'
    );
  return {
    draw({ ctx: g, width: w, height: h }) {
      if (r.invalid) {
        label(
          g,
          t(r.invalid === 'rms' ? 'RMS > 0.35 rad|RMS > 0,35 рад' : 'Over 150 000 steps|Более 150 000 шагов'),
          w / 2,
          h / 2,
          '#ffc471'
        );
        return;
      }
      const [i, j] = S.plane.split('').map((k) => 'xyz'.indexOf(k)),
        xs = r.path.map((p) => p[i]),
        ys = r.path.map((p) => p[j]);
      const x0 = Math.min(...xs),
        x1 = Math.max(...xs),
        y0 = Math.min(...ys),
        y1 = Math.max(...ys);
      const scale = Math.min((w - 70) / Math.max(x1 - x0, 1e-9), (h - 100) / Math.max(y1 - y0, 1e-9));
      const path = r.path.map((p) => [
        w / 2 + (p[i] - (x0 + x1) / 2) * scale,
        h / 2 - (p[j] - (y0 + y1) / 2) * scale,
      ]);
      for (let l = -4; l <= 4; l++) {
        line(
          g,
          [
            [w / 2 + l * 50, 40],
            [w / 2 + l * 50, h - 40],
          ],
          '#20344d'
        );
        line(
          g,
          [
            [15, h / 2 + l * 50],
            [w - 15, h / 2 + l * 50],
          ],
          '#20344d'
        );
      }
      line(g, [path[0], path.at(-1)], '#efbe78', 1, [6, 3]);
      line(g, path, '#5ff1cd', 2);
      circle(g, ...path[0], 5, '#ffb665');
      circle(g, ...path.at(-1), 5, '#fff');
      label(g, S.plane.toUpperCase() + ' · ' + num(50 / scale, 6) + ' Mpc / ' + t('cell|дел.'), w / 2, 24);
      label(g, t('Gold = start · white = end|Золотой — начало · белый — конец'), w / 2, h - 21);
    },
    data: () => [['x_Mpc', 'y_Mpc', 'z_Mpc'], ...(r.path || [])],
  };
}
export default {
  title: 'Magnetic propagation|Магнитное распространение',
  nav: 'Fields|Поля',
  desc: 'Compare a conditioned trajectory with free relativistic motion in a static field.|Сравните условную траекторию и свободное движение в статическом поле.',
  mount,
  level: 'Numerical · Boris / analytical RMS|Интегратор Бориса / аналитическое RMS',
};
