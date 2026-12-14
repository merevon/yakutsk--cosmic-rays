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
  table,
} from './controls.mjs';
import { selected } from './sites.mjs';
import { config } from './journey.mjs';
import { simulateAtObservatory, showerProfile } from '../particle/model.mjs';
import { drawAtmosphere } from '../particle/views.mjs';
import { accepts, R } from './geometry.mjs';
import { circle, line, label } from './render.mjs';
define({
  showerView: [
    'ground',
    'View|Вид',
    'Projected station signals or cascade cross-section.|Проекция сигналов станций или сечение каскада.',
    { ground: 'Footprint|След на земле', cascade: 'Cascade|Каскад' },
  ],
  bEast: [
    0,
    'B east · μT|B восток · мкТл',
    'Optional uniform eastward field for a signed pair of muon tracks. Zero disables it.|Однородное поле на восток для пары мюонов. Ноль отключает.',
    -80,
    80,
  ],
  muP: [
    100,
    'Muon p · GeV/c|Импульс μ · ГэВ/c',
    'Assumed momentum for a small-angle bending estimate. Higher p means less bending.|Заданный импульс для малоугловой оценки. Больший импульс уменьшает изгиб.',
    10,
    1000,
  ],
});
export const angles = [0, 30, 45, 60, 70, 75, 80];
export function sampleAt(o, c, angle) {
  const e = simulateAtObservatory({ config: c, space: null }, o, angle),
    { detector: d, shower: s } = e;
  const sum = (k) => d.stations.reduce((a, b) => a + b[k], 0);
  return {
    e,
    row: [
      angle,
      s.length,
      s.depth,
      s.maximum,
      s.peak?.h,
      1 / Math.cos(angle * R),
      sum('emMean'),
      sum('muMean'),
      d.stations.filter((st) => st.triggered).length,
    ],
  };
}
function mount({ paint }) {
  const o = selected(),
    c = config(),
    list = angles.map((a) => sampleAt(o, c, a)),
    { e, row } = sampleAt(o, c, S.angle),
    { detector: d, shower: s } = e;
  const ok = accepts(o, S.angle);
  $('controls').innerHTML =
    '<h2>' +
    icon('shower') +
    t('Shower geometry|Геометрия ливня') +
    '</h2>' +
    fields('site', S.site === 'auger' && 'sample', 'showerView') +
    pair('angle', 'az') +
    primary() +
    advanced(fields('threshold', 'seed', 'bEast', 'muP'));
  $('stage').innerHTML =
    canvas('Station signals or cascade|Сигналы станций или каскад') +
    '<div class="transport">' +
    t(
      'Teal = electromagnetic, blue = muons, gold ring = simulated trigger. Select a station.|Бирюзовый — электромагнитная часть, синий — мюоны, золотое кольцо — срабатывание. Выберите станцию.'
    ) +
    '<div id="signal"></div></div>';
  $('read').innerHTML =
    '<h2>' +
    icon('read') +
    t('Slant profile|Наклонный профиль') +
    '</h2>' +
    stats([
      ['L', num(row[1]) + ' km'],
      ['X', num(row[2], 1) + ' g/cm²'],
      ['Xₘₐₓ', num(row[3], 1) + ' g/cm²'],
      ['hₘₐₓ', num(row[4]) + ' km'],
      ['Σ EM', num(row[6])],
      ['Σ μ', num(row[7])],
      ['≥ ' + S.threshold, row[8] + ' / ' + o.count],
    ]) +
    note(
      !ok
        ? 'Outside cut. Only hypothetical signals are shown.|Вне отбора. Показаны только гипотетические сигналы.'
        : S.angle > 60
          ? 'Inclined selection. No calibrated muon map or detection probability.|Наклонная выборка. Нет калиброванной карты мюонов или вероятности регистрации.'
          : 'Standard selection. Model counts, no efficiency calibration.|Стандартный отбор. Модельные отсчёты без калибровки эффективности.'
    );
  function signal(st) {
    $('signal').textContent = `#${st.id} · EM ${st.em} · μ ${st.mu} · Δt ${num(st.delay)} μs`;
  }
  signal(d.stations[0]);
  const rows = list.map((x) => x.row);
  $('middle').innerHTML = note(
    'Fixed energy and seed. The depth of maximum is held by the same draw. Its altitude changes. At large angles the electromagnetic component attenuates strongly.|При одной энергии и зерне глубина максимума сохраняется, а его высота меняется. При больших углах электромагнитная компонента сильно ослабляется.'
  );
  $('extra').innerHTML =
    '<div class="card"><h2>' +
    t(
      'Seven inclinations · expected counts and simulated stations|Семь наклонов · ожидаемые отсчёты и сработавшие станции'
    ) +
    '</h2><canvas id="strip"></canvas>' +
    table(
      ['θ', 'L · km', 'X · g/cm²', 'Xₘₐₓ · g/cm²', 'hₘₐₓ · km', 'a/b', 'Σ EM', 'Σ μ', 'N ≥ cut'],
      rows.map((r) => r.map((v, i) => num(v, i === 6 ? 4 : 2)))
    ) +
    '</div>';
  const strip = $('strip');
  strip.style.height = 'auto';
  strip.width = 1400;
  strip.height = 220;
  const g = strip.getContext('2d');
  for (const [j, { e }] of list.entries()) {
    const cx = j * 200 + 100;
    label(g, angles[j] + '°', cx, 22, 'white', 'center', 20);
    g.save();
    g.beginPath();
    g.rect(cx - 97, 40, 194, 180);
    g.clip();
    for (const st of e.detector.stations) {
      const x = cx + st.x * 16,
        y = 130 - st.y * 16;
      circle(
        g,
        x,
        y,
        Math.min(8, 2 + Math.log1p(st.muMean + st.emMean)),
        st.triggered ? '#ffbc74' : st.muMean > st.emMean ? '#678fee' : '#64cbbb'
      );
    }
    g.strokeStyle = '#d3e6fb';
    g.beginPath();
    g.ellipse(
      cx + 16 * d.core.x,
      130 - 16 * d.core.y,
      16 / Math.cos(angles[j] * R),
      16,
      S.az * R - Math.PI / 2,
      0,
      Math.PI * 2
    );
    g.stroke();
    g.restore();
  }
  let hits = [];
  return {
    draw(f) {
      if (S.showerView === 'cascade') {
        drawAtmosphere(f, e, 1);
        return;
      }
      const { ctx: g, width: w, height: h } = f,
        k = Math.min(w, h) / Math.max(9, Math.min(22, d.radius * 2.15)),
        x = w / 2,
        y = h / 2;
      for (let j = -10; j <= 10; j++) {
        line(
          g,
          [
            [x + j * k, 0],
            [x + j * k, h],
          ],
          '#132337'
        );
        line(
          g,
          [
            [0, y + j * k],
            [w, y + j * k],
          ],
          '#132337'
        );
      }
      hits = d.stations.map((st) => {
        const a = x + k * st.x,
          b = y - k * st.y;
        const mu = st.muMean,
          em = st.emMean;
        circle(
          g,
          a,
          b,
          Math.min(14, 3 + Math.log1p(em + mu) * 1.5),
          em + mu < 0.1 ? '#465875' : em > mu ? '#59ddcc' : '#739fff'
        );
        if (st.triggered) circle(g, a, b, Math.min(16, 6 + Math.log1p(em + mu) * 1.5), '#ffc481', true);
        return { x: a, y: b, st };
      });
      const cx = x + d.core.x * k,
        cy = y - d.core.y * k;
      g.strokeStyle = '#ddd';
      g.setLineDash([6, 4]);
      g.beginPath();
      g.ellipse(cx, cy, k / Math.cos(S.angle * R), k, S.az * R - Math.PI / 2, 0, 2 * Math.PI);
      g.stroke();
      g.setLineDash([]);
      circle(g, cx, cy, 4, '#fff');
      label(g, t('N ↑    E →   ·   grid 1 km|С ↑    В →   ·   сетка 1 км'), w / 2, 17);
      label(g, t('1 km shower-plane contour|Контур 1 км в плоскости ливня'), w / 2, h - 17);
    },
    click(x, y) {
      const hit = hits.find((v) => Math.hypot(v.x - x, v.y - y) < 14);
      if (hit) signal(hit.st);
    },
    data: () => [
      [
        'theta_deg',
        'L_km',
        'X_g_cm2',
        'Xmax_g_cm2',
        'hmax_km',
        'axis_ratio',
        'mean_em',
        'mean_mu',
        'triggered',
      ],
      ...rows,
    ],
  };
}
export default {
  title: 'Air showers|Ливни',
  desc: 'Compare atmospheric depth and station signals at seven inclinations.|Сравните глубины атмосферы и сигналы станций при семи углах.',
  mount,
};
