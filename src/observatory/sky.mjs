import { galacticFrame } from './epoch.mjs';
import { local } from '../ui/preferences.mjs';
import { wrapDegrees } from '../sky/coordinates.mjs';
import { angleToPixel, pixelCenter } from '../lab/healpix.mjs';
import { arrays, accepts, localAt, R, centerOf, clamp } from './geometry.mjs';
import { daily, inverse, region, windowWeight, intersect } from './exposure.mjs';
import {
  S,
  t,
  $,
  schema,
  icon,
  fields,
  advanced,
  pair,
  stats,
  note,
  canvas,
  num,
  deg,
  site,
  define,
  table,
} from './controls.mjs';
import { label } from './render.mjs';
define({
  radius: [
    16,
    'ROI radius · °|Радиус области · °',
    'Spherical cap for integration. Independent of display pixels.|Радиус сферической области. Интегрирование независимо от пикселей карты.',
    1,
    90,
  ],
  projection: [
    'moll',
    'Projection|Проекция',
    'Equal area map or orthographic hemisphere. Drag to rotate.|Равновеликая карта или ортографическая полусфера. Для вращения перетащите карту.',
    { moll: 'Mollweide|Мольвейде', hammer: 'Hammer|Хаммер', globe: 'Celestial globe|Небесная сфера' },
  ],
  coords: [
    'eq',
    'Map frame|Система координат',
    'Rotate the display only. RA and Dec stay equatorial.|Меняется только карта. RA и Dec экваториальные.',
    { eq: 'Equatorial|Экваториальная', gal: 'Galactic|Галактическая' },
  ],
  layer: [
    'now',
    'Layer|Слой',
    'Colors mix where arrays overlap. Weights include area projection once.|В пересечениях цвета смешиваются. Проекция площади учтена один раз.',
    {
      now: 'Instantaneous|Сейчас',
      day: 'Daily coverage|Суточный охват',
      weight: 'Sommers · ⟨cos θ⟩',
      time: 'Time window · ⟨cos θ⟩|Интервал · ⟨cos θ⟩',
      shared: 'Shared now|Общая сейчас',
      common: 'Shared daily|Общая за сутки',
      blind: 'Unobservable daily|Недоступно за сутки',
    },
  ],
  duration: [
    6,
    'Window · sidereal h|Окно · звёздные ч',
    'Time from UTC start for the window layer, uniform uptime.|Длительность от UTC для слоя интервала, без перерывов.',
    0.1,
    24,
  ],
  horizon: [
    'yes',
    'Horizon & cuts|Горизонт и отбор',
    'Thin lines show current horizons. Thick lines show zenith boundaries.|Тонкая линия — текущий горизонт, толстая — граница отбора.',
    { yes: 'Show|Показать', no: 'Hide|Скрыть' },
  ],
  center: [
    145,
    'Central meridian · °|Центр карты · °',
    'Central longitude in the selected display frame.|Центральная долгота в выбранных координатах.',
    0,
    360,
  ],
  tilt: [
    15,
    'Globe latitude · °|Широта сферы · °',
    'Rotate globe north and south.|Поворот сферы к северу или югу.',
    -90,
    90,
  ],
});
const colors = [
    [68, 229, 199],
    [255, 166, 81],
    [133, 145, 255],
  ],
  ns = 32;
const pixels = Array.from({ length: 12 * ns * ns }, (_, i) => pixelCenter(ns, i));
const span = (x) => x.map(([l, r]) => num(l) + '–' + num(r)).join(' / ') || '—';
function grid(sites) {
  return pixels.map(({ longitude: ra, latitude: dec }) => {
    const w = sites.map((o) => {
      const d = daily(o, dec),
        theta = localAt(o, S.utc, ra, dec).theta;
      if (S.layer === 'weight') return d.weight;
      if (S.layer === 'time') return windowWeight(o, S.utc, ra, dec, S.duration);
      if (['common', 'day', 'blind'].includes(S.layer)) return +(d.hours > 0);
      return +accepts(o, theta);
    });
    if (S.layer === 'blind') return w.some(Boolean) ? [0, 0, 0] : [186, 139, 220];
    if (['shared', 'common'].includes(S.layer) && w.reduce((a, b) => a + b) < 2) return [0, 0, 0];
    return [0, 1, 2].map((j) => w.reduce((a, b, i) => a + colors[i][j] * b * 0.71, 0));
  });
}
function mount({ paint, render }) {
  const all = arrays(S.sample),
    result = region(all, S.utc, S.ra, S.dec, S.radius),
    { results, fraction, omega } = result;
  const vals = grid(all),
    idx = all.findIndex((o) => o.id === S.site),
    d = results[idx];
  const { fromGal: galacticToEquatorial, toGal: equatorialToGalactic } = galacticFrame(S.utc);
  const eq = { longitude: S.ra, latitude: S.dec },
    gal = equatorialToGalactic(eq);
  $('controls').innerHTML =
    '<h2>' +
    icon('sky') +
    t('Sky region|Область неба') +
    '</h2>' +
    pair('ra', 'dec') +
    fields('radius', 'utc', 'layer', S.layer === 'time' && 'duration', 'sample', 'site') +
    advanced(fields('projection', 'coords', 'center', 'tilt', 'horizon'));
  $('stage').innerHTML =
    canvas('Click to select an arrival, drag to rotate|Нажмите для выбора, перетащите для вращения') +
    '<div class="transport"><div class="row wrap">' +
    all.map((o, i) => `<span><b style="color:rgb(${colors[i]})">●</b> ${local(...o.short)}</span>`).join('') +
    '</div><small>' +
    t(
      'White ring = region. Thin lines = horizons, thick lines = cuts. Click to select, drag to rotate. Longitude increases left.|Белый круг — область. Тонкие линии — горизонты, толстые — границы отбора. Нажмите для выбора, перетащите для вращения. Долгота растёт влево.'
    ) +
    '</small></div>';
  $('read').innerHTML =
    '<h2>' +
    icon('read') +
    local(...site().short) +
    '</h2>' +
    stats([
      ['θ', deg(d.theta)],
      ['Ω ROI', num(omega, 5) + ' sr'],
      ['ROI', num(omega / R ** 2, 2) + ' deg²'],
      ['ROI / 4π', num((100 * omega) / (4 * Math.PI), 4) + '%'],
      ['ROI now|Область сейчас', num(100 * d.fraction) + '%'],
      ['ROI daily|Область за сутки', num(100 * d.dayFraction) + '%'],
      ['Visible|Доступно', num(d.hours) + ' h'],
      ['Ω daily|Ω за сутки', num(d.daily) + ' sr'],
      ['A cos θ · selection|A cos θ · отбор', num(d.projected) + ' km²'],
      ['l / b', deg(gal.longitude) + ' / ' + deg(gal.latitude)],
    ]) +
    note(
      'HEALPix RING Nside 32 · ROI ≈ 4096 equal-area samples. No efficiency correction.|HEALPix RING Nside 32 · область ≈ 4096 равновесных точек. Без поправки на эффективность.'
    );
  const labels = [
    'Array|Установка',
    'θ',
    'ROI %',
    'sr',
    'deg²',
    '% 4π',
    'h',
    'max Alt',
    '⟨cos θ⟩',
    'Ω FOV · sr',
    'Ω day · sr|Ω сут · sr',
    '% day|% сут',
    'km² sr',
  ];
  const rows = results.map((r, i) => [
    all[i].id,
    r.theta,
    r.fraction * 100,
    r.omega,
    r.omega / R ** 2,
    (r.omega * 100) / (4 * Math.PI),
    r.hours,
    r.maxAlt,
    r.weight,
    r.instant,
    r.daily,
    (r.daily * 100) / (4 * Math.PI),
    r.aperture,
  ]);
  const masks = [3, 5, 6, 7],
    sub = masks.map((m) =>
      all
        .map((o, i) => (m & (1 << i) ? o.id : null))
        .filter(Boolean)
        .join(' ∩ ')
    );
  const overlaps = masks.map((m, i) => [
    sub[i],
    num(100 * fraction(m)),
    num(100 * fraction(m, 1)),
    span(
      results
        .filter((_, j) => m & (1 << j))
        .map((r) => r.ranges)
        .reduce(intersect)
    ),
  ]);
  $('middle').innerHTML =
    '<div class="card"><h2>' +
    t('Centre visibility · sidereal h from UTC start|Видимость центра · звёздные ч от начала UTC') +
    '</h2>' +
    table(
      ['Array|Установка', 'Δh'],
      results.map((r, i) => [local(...all[i].short), span(r.ranges)])
    ) +
    '</div>';
  $('extra').innerHTML =
    '<div class="card"><h2>' +
    t('Instantaneous ROI and daily sky coverage|Видимая часть области сейчас и суточный охват неба') +
    '</h2>' +
    table(
      labels,
      rows.map((r) => r.map((v, i) => (i ? num(v, 4) : v)))
    ) +
    '<p>' +
    t(
      'ROI solid angles refer to the accepted part now. Time and maximum altitude refer to the centre. Last column is ideal aperture.|Телесный угол области относится к доступной сейчас части. Время и максимальная высота рассчитаны для центра. Последняя колонка — идеальная апертура.'
    ) +
    '</p></div><div class="card"><h2>' +
    t('Common regions|Общие области') +
    '</h2>' +
    table(
      [
        'Arrays|Установки',
        'ROI now %|Сейчас %',
        'ROI daily %|За сутки %',
        'Centre · simultaneous Δh|Центр · одновременно Δч',
      ],
      overlaps
    ) +
    '</div>';
  let project, redraw;
  function draw({ ctx: c, width: w, height: h }) {
    const globe = S.projection === 'globe',
      a = Math.min((w - 24) / 2, (h - 70) * (globe ? 0.5 : 1)),
      b = globe ? a : a / 2;
    project = (x, y) => {
      const u = inverse((x - w / 2) / a, (h / 2 - y) / b, S.projection, S.center, S.tilt);
      return u && S.coords === 'gal' ? galacticToEquatorial(u) : u;
    };
    const dest = document.createElement('canvas'),
      dc = dest.getContext('2d');
    const W = (dest.width = Math.min(840, Math.ceil(w))),
      H = (dest.height = Math.ceil((W * h) / w)),
      data = dc.createImageData(W, H);
    const ctr = centerOf(S.ra, S.dec);
    const origins = results.map((v, i) => centerOf(v.lst, all[i].latitude));
    for (let i = 0; i < W; i++)
      for (let j = 0; j < H; j++) {
        const x = ((i + 0.5) * w) / W,
          y = ((j + 0.5) * h) / H,
          z = inverse((x - w / 2) / a, (h / 2 - y) / b, S.projection, S.center, S.tilt);
        if (!z) continue;
        const { longitude: ra, latitude: dec } = S.coords === 'gal' ? galacticToEquatorial(z) : z;
        let color = vals[angleToPixel(ns, ra, dec)];
        const v = centerOf(ra, dec),
          dist = (u) => Math.acos(clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) / R;
        const unit = (globe ? 65 : 108) / a;
        let base =
          Math.abs(((z.latitude + 90) % 30) - 15) > 15 - 0.6 * unit ||
          Math.abs((z.longitude % 30) - 15) > 15 - 0.6 * unit
            ? 42
            : 9;
        if (S.horizon === 'yes')
          origins.forEach((u, k) => {
            const theta = dist(u);
            if (Math.abs(theta - 90) < unit * 0.6) color = colors[k].map((n) => n * 0.64);
            if (
              Math.abs(theta - all[k].zenith) < unit * 1.35 ||
              (all[k].min && Math.abs(theta - all[k].min) < unit * 1.35)
            )
              color = colors[k];
          });
        const r = dist(ctr);
        if (Math.abs(r - S.radius) < 1.55 * unit || r < 2 * unit) color = [255, 255, 255];
        else if (r < S.radius) base += 35;
        data.data.set([base + color[0], base + 8 + color[1], base + 24 + color[2], 255], 4 * (W * j + i));
      }
    dc.putImageData(data, 0, 0);
    c.drawImage(dest, 0, 0, w, h);
    label(c, (S.coords === 'gal' ? 'l' : 'RA') + ' ←   ' + deg(S.center), w / 2, h - 18);
    label(c, t(schemaLabel(S.layer)), w / 2, 19, '#9bffea');
  }
  return {
    draw,
    click(x, y) {
      const p = project(x, y);
      if (p) {
        S.ra = +p.longitude.toFixed(5);
        S.dec = +p.latitude.toFixed(5);
        render();
      }
    },
    drag(x, y) {
      S.center = +wrapDegrees(S.center + x * 0.4).toFixed(3);
      if (S.projection === 'globe') S.tilt = Math.max(-90, Math.min(90, S.tilt + y * 0.4));
      $('f-center').value = S.center;
      $('f-tilt').value = S.tilt;
      cancelAnimationFrame(redraw);
      redraw = requestAnimationFrame(paint);
    },
    stop() {
      cancelAnimationFrame(redraw);
    },
    data: () => [
      [
        'array',
        'theta_deg',
        'roi_pct',
        'roi_sr',
        'roi_deg2',
        'roi_sky_pct',
        'sidereal_h',
        'max_alt_deg',
        'weight',
        'fov_sr',
        'daily_sr',
        'daily_pct',
        'ideal_km2_sr',
      ],
      ...rows,
    ],
  };
}

const schemaLabel = (k) => schema.layer.options[k];
export default {
  title: 'Sky exposure|Экспозиция неба',
  desc: 'Compare simultaneous visibility with the sky swept out in one sidereal day.|Сравните одновременную видимость и охват за звёздные сутки.',
  level: 'Analytical geometry · numerical ROI|Геометрия · численная оценка области',
  mount,
};
