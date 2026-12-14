import { S, t, $, btn, icon, fields, note, canvas, num, define, table } from './controls.mjs';
import { simulateSpace, nuclei, defaults, atmospherePath } from '../particle/model.mjs';
import { arrays } from './geometry.mjs';
import { daily, bounds, intervals, intersect } from './exposure.mjs';
import { sweep } from './reconstruction.mjs';
import { approximatePower } from '../lab/rayleigh.mjs';
import { label } from './render.mjs';
import { bars } from './charts.mjs';
export const titles = [
  'Why does iron bend more than a proton?|Почему железо отклоняется сильнее протона?',
  'Why can Auger see more sky?|Почему Оже доступно больше неба?',
  'Can Yakutsk see the Galactic centre?|Виден ли центр Галактики из Якутска?',
  'What changes at 75°?|Что меняется при наклоне 75°?',
  'What if stations fail?|Что меняют отказы станций?',
  'What does timing noise do?|Как влияет временной шум?',
  'Can 288 events reveal a harmonic?|Видна ли гармоника при 288 событиях?',
  'Plane or sphere?|Плоскость или сфера?',
  'When do two arrays overlap?|Когда две установки видят одно направление?',
  'Which layout is more accurate?|Какая сетка точнее?',
];
define({
  lesson: [
    '1',
    'Experiment|Эксперимент',
    'Choose a fixed benchmark. The seed can be changed.|Выберите контрольный сценарий. Зерно можно менять.',
    Object.fromEntries(titles.map((v, i) => [i + 1, i + 1 + '. ' + v.replace('|', '|' + (i + 1) + '. ')])),
  ],
});
export function lesson(k, seed) {
  const sites = arrays('vertical'),
    aug = arrays('combined')[1];
  const fit = {
    angle: 28,
    az: 90,
    front: 'sphere',
    height: 20,
    energy: 50,
    noise: 10,
    dead: 0,
    layout: 'square',
    count: 1660,
    pitch: 500,
    minimum: 4,
    width: 1000,
    threshold: 3,
    coreX: 90,
    coreY: 110,
    method: 'sphere',
    seed,
  };
  const fixed = 'h 20 km · θ 28° · Az 90° · E 50 EeV · x 90 m · y 110 m · σ 10 ns · 500 m';
  function errors(key, labels, why) {
    const a = sweep(fit, key, labels, 24);
    return {
      labels,
      values: a.map((x) => x.mean),
      unit: '⟨Δψ⟩ °',
      setup: fixed + ' · N = ' + a.map((x) => x.n).join('/') + ' / 24',
      why,
    };
  }
  switch (+k) {
    case 1:
      return {
        labels: ['p', 'Fe'],
        values: [nuclei.proton, nuclei.iron].map(
          (nucleus) =>
            (simulateSpace({ ...defaults, nucleus, energy: 100, extraField: 0.1, galacticField: 0.1, seed })
              .arrival *
              180) /
            Math.PI
        ),
        unit: 'Δψ °',
        setup: '100 EeV · 45 Mpc · 0.1 nG · 0.1 μG',
        why: 'At equal energy the rigidity of iron is 26 times smaller. In the small-angle regime the slope scales with Z.|При одинаковой энергии жёсткость железа в 26 раз меньше. В малоугловом режиме наклон пропорционален Z.',
      };
    case 2:
      return {
        labels: ['Yak', 'Auger', 'TA', 'Aug 80'],
        values: [...sites, aug].map((o) => (bounds(o).daily * 25) / Math.PI),
        unit: '% 4π',
        setup: '60° / 60° / 45° / 80°',
        why: 'The declination band depends on latitude and the zenith limit. Widening the cut adds northern sky at Auger.|Полоса склонений зависит от широты и предельного угла. Расширение отбора Оже добавляет северную часть неба.',
      };
    case 3:
      return {
        labels: ['Yak', 'Auger', 'TA'],
        values: sites.map((o) => daily(o, -28.94).hours),
        unit: 'h',
        setup: 'δ = −28.94° · 60° / 60° / 45°',
        why: 'In Yakutsk the minimum zenith angle is 90.64°. The Galactic centre remains below the geometric horizon.|В Якутске минимальный зенитный угол равен 90,64°. Центр Галактики остаётся под геометрическим горизонтом.',
      };
    case 4:
      return {
        labels: ['0°', '60°', '75°'],
        values: [0, 60, 75].map((z) => atmospherePath(z, 1.4).depth),
        unit: 'X · g/cm²',
        setup: 'Auger · 1.4 km',
        why: 'A longer path through dense lower air attenuates the electromagnetic component. The integral includes Earth curvature.|Удлиняется путь в плотном воздухе, ослабляется электромагнитная компонента. Интеграл учитывает кривизну Земли.',
      };
    case 5:
      return errors(
        'dead',
        [0, 30, 60, 85],
        'Offline fraction in %. Fewer independent time measurements usually increase the scatter. Failed fits are excluded and counted.|Доля отключённых станций в %. Меньше независимых времён обычно означает больший разброс. Неудачные решения исключены и учтены.'
      );
    case 6:
      return errors(
        'noise',
        [0, 10, 50, 100],
        'Timing noise in ns changes inferred front slopes. The effect depends on station spacing and signal.|Шум в нс меняет оценку наклонов фронта. Эффект зависит от шага и сигнала.'
      );
    case 7:
      return {
        labels: ['0%', '10%', '20%', '30%'],
        values: [0, 0.1, 0.2, 0.3].map((a) => 100 * approximatePower(288, a, 0.05)),
        unit: 'P · %',
        setup: 'N = 288 · α = 0.05 · A = 0–30%',
        why: 'Approximate power is the chance of rejecting a uniform RA null under the assumed harmonic. It is not evidence of an observed signal.|Приближённая мощность — вероятность отвергнуть равномерность RA при заданной гармонике. По ней нельзя утверждать, что сигнал наблюдался.',
      };
    case 8:
      return errors(
        'method',
        ['wls', 'sphere'],
        'A plane misses curvature. For a known core and h the spherical model matches the generator. Compare the mean error over successful fits.|Плоскость не учитывает кривизну. При известных оси и h сферическая модель совпадает с генератором. Сравните среднюю ошибку успешных решений.'
      );
    case 9: {
      const utc = '2025-01-01T17:00',
        labels = ['Yak', 'TA', 'Both'],
        a = [sites[0], sites[2]].map((o) => intervals(o, utc, 125, 30));
      a.push(intersect(...a));
      return {
        labels,
        values: a.map((q) => q.reduce((s, [x, y]) => s + y - x, 0)),
        unit: 'h',
        setup:
          utc +
          ' UTC · α 125° · δ 30° · Δh ' +
          (a[2].map((p) => p.map((x) => num(x)).join('–')).join(', ') || '∅'),
        why: 'Overlapping declination bands do not require simultaneous visibility. Intersect the actual time intervals.|Общая полоса склонений не гарантирует одновременную видимость. Нужно пересечь сами интервалы времени.',
      };
    }
    case 10:
      return errors(
        'layout',
        ['square', 'tri', 'hex', 'long'],
        'Compare 49, 49, 40 and 77 positions. Both spacing geometry and multiplicity matter. This comparison does not rank real arrays.|Сравниваются 49, 49, 40 и 77 позиций. Важны геометрия и кратность. Такое сравнение не ранжирует реальные установки.'
      );
  }
}
function mount({ paint }) {
  let answer;
  $('controls').innerHTML =
    '<h2>' +
    icon('learn') +
    t('Make a prediction|Ваш прогноз') +
    '</h2>' +
    fields('lesson', 'seed') +
    '<label class="field">' +
    t('What do you expect, and why?|Что произойдёт и почему?') +
    '<textarea id="prediction"></textarea></label>' +
    btn('answer', 'Run experiment|Запустить опыт', 'play', 'primary');
  $('stage').innerHTML =
    canvas('Comparison|Сравнение') +
    '<div class="transport"><h2>' +
    t(titles[+S.lesson - 1]) +
    '</h2><p id="setup"></p></div>';
  $('read').innerHTML = note(
    'Write down your expectation, then run the prepared scenario. Your answer stays on this page.|Запишите предположение и запустите готовый сценарий. Ответ остаётся на странице.'
  );
  return {
    act(k) {
      if (k !== 'answer') return;
      answer = lesson(S.lesson, S.seed);
      $('setup').textContent = answer.setup;
      $('read').innerHTML =
        '<h2>' +
        t('Result|Результат') +
        '</h2>' +
        table(
          ['ID', answer.unit],
          answer.labels.map((v, i) => [v, num(answer.values[i], 5)])
        ) +
        note(answer.why);
      $('middle').innerHTML = bars(answer.unit, answer.labels, answer.values);
      paint();
    },
    draw({ ctx: g, width: w, height: h }) {
      if (!answer) {
        label(g, t('Predict, then run|Сначала сделайте прогноз'), w / 2, h / 2, '#83ecda', 'center', 18);
        return;
      }
      const { labels, values, unit } = answer,
        dx = (w - 20) / labels.length,
        scale = (h - 120) / Math.max(1e-10, ...values);
      label(g, unit, w / 2, 24);
      labels.forEach((v, i) => {
        const x = 10 + dx * (i + 0.5),
          n = values[i],
          y = h - 45 - n * scale;
        g.fillStyle = i % 2 ? '#ffbf74' : '#5ee3d1';
        g.fillRect(x - dx * 0.29, y, dx * 0.58, n * scale);
        label(g, v, x, h - 23);
        label(g, num(n, 4), x, y - 18);
      });
    },
    data: () =>
      answer ? [['scenario', answer.unit], ...answer.labels.map((l, i) => [l, answer.values[i]])] : [],
  };
}
export default {
  title: 'Guided experiments|Учебные эксперименты',
  nav: 'Learn|Практикум',
  desc: 'Predict the outcome, run a benchmark and explain the difference.|Сделайте прогноз, запустите контрольный опыт и объясните разницу.',
  mount,
};
