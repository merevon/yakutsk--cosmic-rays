import { local } from '../ui/preferences.mjs';
import { apparentArrival } from '../sky/coordinates.mjs';
import { entryDirection } from '../particle/observatories.mjs';
import { simulateSpace, simulateAtObservatory, defaults } from '../particle/model.mjs';
import {
  S,
  t,
  $,
  btn,
  icon,
  primary,
  field,
  fields,
  advanced,
  pair,
  stats,
  note,
  canvas,
  num,
  deg,
  site,
  ion,
  define,
} from './controls.mjs';
import { planar } from './timing.mjs';
import { globe } from './render.mjs';
import { arrays, accepts, localAt, celestial, sidereal } from './geometry.mjs';
define({
  utc: [
    '2025-01-01T17:00',
    'Date and time · UTC|Дата и время · UTC',
    'UTC determines the local sidereal angle. No refraction.|UTC задаёт местный звёздный угол. Без рефракции.',
    'datetime-local',
  ],
  ra: [
    125,
    'RA · °',
    'Equatorial arrival longitude of date.|Прямое восхождение направления прихода на дату.',
    0,
    360,
  ],
  dec: [
    30,
    'Dec · °',
    'Equatorial arrival latitude of date.|Склонение направления прихода на дату.',
    -90,
    90,
  ],
  frame: [
    'source',
    'Direction input|Ввод направления',
    'Fix only one direction. Local and celestial coordinates transform with time.|Задаётся одно направление. Пересчёт выполняется с учётом времени.',
    {
      source: 'Source → arrival|Источник → приход',
      sky: 'Celestial arrival|Приход на небе',
      local: 'Local shower|Местный ливень',
    },
  ],
  sample: [
    'vertical',
    'Auger selection|Отбор Оже',
    '60° belongs to the lower bin only. No expansion at other arrays.|60° принадлежит нижнему интервалу. Другие установки не меняются.',
    { vertical: '0° ≤ θ ≤ 60°', inclined: '60° < θ ≤ 80°', combined: '0° ≤ θ ≤ 80°' },
  ],
  comparison: [
    'coverage',
    'Comparison|Сравнение',
    'A fixes local angles. B resamples the same source. C compares one direction.|A фиксирует локальные углы. B повторяет источник. C сравнивает одно направление.',
    {
      conditions: 'A · Same geometry|A · Одна геометрия',
      source: 'B · Same source|B · Один источник',
      coverage: 'C · Shared sky|C · Общее небо',
    },
  ],
  pace: [
    15,
    'UTC min / s|Минут UTC за с',
    'Accelerated clock, minutes per real second.|Ускоренное время, минут за реальную секунду.',
    1,
    240,
    1,
  ],
});
export const selected = () => arrays(S.sample).find((o) => o.id === S.site);
export function sourceDirection(space) {
  if (!space.arrivalSlope) return null;
  const pt = apparentArrival({ longitude: S.sourceRa, latitude: S.sourceDec }, space.arrivalSlope);
  return { ra: pt.longitude, dec: pt.latitude };
}
export function target(mode = S.frame, space = simulateSpace({ ...defaults, ...S, nucleus: ion() })) {
  return mode === 'local'
    ? celestial(site(), S.utc, S.angle, S.az)
    : mode === 'sky'
      ? { ra: S.ra, dec: S.dec }
      : sourceDirection(space);
}
export const inputs = (mode = S.frame) =>
  mode === 'local' ? pair('angle', 'az') : mode === 'sky' ? pair('ra', 'dec') : pair('sourceRa', 'sourceDec');
export function status(o, dir) {
  return !dir
    ? 'Outside model range|Вне границ модели'
    : dir.theta > 90
      ? 'Below horizon|Под горизонтом'
      : accepts(o, dir.theta)
        ? 'Geometrically accessible|Геометрически доступно'
        : 'Outside zenith cut|Вне углового отбора';
}
export function skyStats(o, d) {
  return d
    ? stats([
        ['RA / Dec', deg(d.ra) + ' / ' + deg(d.dec)],
        ['LST', num(d.lst / 15) + ' h'],
        ['H', deg(d.hour)],
        ['θ / Az', deg(d.theta) + ' / ' + (d.az == null ? '—' : deg(d.az))],
        ['Altitude|Высота', deg(d.alt)],
      ]) + note(status(o, d))
    : note(status(o, d));
}
const efficiency = [
  'E > 40 EeV, θ < 60° · efficiency unknown|E > 40 ЭэВ, θ < 60° · эффективность неизвестна',
  'SD ≈ 100% above 3 EeV (<60°), 4 EeV (<80°, 2017 selection)|SD ≈ 100% выше 3 ЭэВ (<60°), 4 ЭэВ (<80°, отбор 2017 г.)',
  '≈ 100% above 10 EeV, θ < 45°|≈ 100% выше 10 ЭэВ, θ < 45°',
];
function mount({ paint, render }) {
  const mode = S.comparison === 'conditions' ? 'local' : S.comparison === 'source' ? 'source' : S.frame;
  const o = selected(),
    all = arrays(S.sample),
    cam = { lat: o.latitude * 0.74, lon: o.longitude - 36, zoom: 1, lite: S.lite === 'yes' };
  let hits = [],
    rows = [],
    timer,
    prev = sidereal(S.utc);
  $('controls').innerHTML =
    '<h2>' +
    icon('settings') +
    t('Observer|Наблюдатель') +
    '</h2>' +
    fields('comparison', 'site', 'utc') +
    (S.comparison === 'coverage' ? field('frame') : '') +
    inputs(mode) +
    field('sample') +
    advanced(primary() + fields('pace', 'seed', 'threshold', 'extraField', 'galacticField'));
  $('stage').innerHTML =
    canvas('Earth and acceptance cones|Земля и конусы приёма') +
    '<div class="transport"><div class="row wrap"><span id="clock"></span>' +
    btn('clock', 'Run clock|Пуск часов', 'play', 'primary') +
    '</div><small>' +
    t(
      'Drag to rotate. Cone heights are exaggerated. East longitude is positive. Azimuth runs north through east.|Вращайте глобус. Высота конусов увеличена. Долгота положительна к востоку. Азимут от севера к востоку.'
    ) +
    '</small></div>';
  $('middle').innerHTML = note(
    'Each site is a separate trial. Coverage alone does not establish a trigger. The experiment-specific efficiency is not applied.|Для каждой установки проводится отдельный опыт. Видимость не гарантирует срабатывание. Экспериментальная эффективность не применяется.'
  );
  function update() {
    rows = all.map((s, i) => {
      const seed = mode === 'source' && S.comparison === 'source' ? (S.seed + i * 1009) >>> 0 : S.seed;
      const config = { ...defaults, ...S, seed, nucleus: ion() },
        space = simulateSpace(config);
      const pt =
        mode === 'local' && S.comparison === 'conditions'
          ? celestial(s, S.utc, S.angle, S.az)
          : target(mode, space);
      const d = pt && localAt(s, S.utc, pt.ra, pt.dec);
      const trial =
        d && accepts(s, d.theta) && S.comparison !== 'coverage'
          ? simulateAtObservatory({ config: { ...config, az: d.az ?? 0 }, space }, s, d.theta)
          : null;
      const triggers = trial?.detector.stations.filter((st) => st.triggered);
      const fit =
        triggers &&
        planar(triggers.map(({ x, y, delay }) => ({ x: x * 1000, y: y * 1000, time: 1000 * delay })));
      return { s, d, n: triggers?.length, fit };
    });
    const active = rows.find((r) => r.s.id === o.id);
    $('clock').textContent = S.utc.replace('T', ' ') + ' UTC';
    $('read').innerHTML =
      '<h2>' +
      icon('read') +
      local(...o.short) +
      '</h2>' +
      skyStats(o, active.d) +
      note('Mean equator of date · UTC ≈ UT1|Средний экватор даты · UTC ≈ UT1');
    $('extra').innerHTML =
      '<div class="cards">' +
      rows
        .map(
          ({ s, d, n, fit }, i) =>
            `<article class="card"><h2>${local(...s.short)}</h2>${skyStats(s, d)}${
              n !== undefined
                ? stats([
                    ['Simulated triggers|Модельные срабатывания', n],
                    ['Reconstructed θ|Восстановлено θ', deg(fit?.theta)],
                  ])
                : ''
            }<p>${local(...s.region)} · ${s.latitude}°, ${s.longitude}° · ${s.altitude * 1000} m</p><p>${local(...s.technology)} · ${s.count} · ~${s.area} km² · ${i ? s.spacing + ' km' : t('0.25 / 0.55 km (model)|0,25 / 0,55 км (модель)')}</p><p>${s.min ? '60° < ' : ''}θ ≤ ${s.zenith}° · ${t(efficiency[i])}</p><a href="${s.source}">${t('Configuration|Конфигурация')} · ${s.year} ↗</a></article>`
        )
        .join('') +
      '</div>';
  }
  update();
  return {
    draw(f) {
      const d = rows.find((r) => r.s.id === o.id).d;
      hits = globe(
        f,
        cam,
        all,
        o,
        false,
        1,
        d && d.theta <= 90 ? entryDirection(o, d.theta, d.az ?? 0) : null
      );
    },
    drag(x, y) {
      cam.lon -= x * 0.5;
      cam.lat = Math.max(-89, Math.min(89, cam.lat + 0.4 * y));
      paint();
    },
    click(x, y) {
      const a = hits.find((v) => Math.hypot(v.x - x, v.y - y) < 20);
      if (a) {
        S.site = a.site.id;
        render();
      }
    },
    act(k) {
      if (k !== 'clock') return;
      if (timer) {
        render();
        return;
      }
      document.querySelector('[data-do=clock]').textContent = t('Pause|Пауза');
      timer = setInterval(() => {
        const utc = new Date(Date.parse(S.utc + 'Z') + S.pace * 60000).toISOString().slice(0, 16);
        if (utc >= '2101') {
          render();
          return;
        }
        S.utc = utc;
        $('f-utc').value = utc;
        const angle = sidereal(utc);
        cam.lon += prev - angle;
        prev = angle;
        update();
        paint();
      }, 1000);
    },
    stop() {
      clearInterval(timer);
    },
    data: () => [
      ['site', 'utc', 'ra_deg', 'dec_deg', 'zenith_deg', 'azimuth_deg', 'model_triggers'],
      ...rows.map(({ s, d, n }) => [s.id, S.utc, d?.ra, d?.dec, d?.theta, d?.az, n]),
    ],
  };
}
export default {
  title: 'Observatories|Установки',
  desc: 'Track an arrival as Earth rotates, or run independent showers over three arrays.|Следите за направлением при вращении Земли или сравните независимые ливни.',
  level: 'Analytical geometry · model triggers|Аналитическая геометрия · модельные сигналы',
  mount,
};
