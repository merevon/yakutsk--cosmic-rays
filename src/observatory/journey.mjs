import { defaults, simulateSpace, simulateAtObservatory } from '../particle/model.mjs';
import { drawAtmosphere, drawDetectors, stationLocation } from '../particle/views.mjs';
import {
  S,
  t,
  $,
  icon,
  primary,
  fields,
  advanced,
  stats,
  note,
  canvas,
  num,
  deg,
  site,
  ion,
  modal,
} from './controls.mjs';
import { pointAt } from '../particle/model.mjs';
import { globe, line, circle, label } from './render.mjs';
export function config() {
  return { ...defaults, ...S, nucleus: ion(), height: site().altitude };
}
export function event() {
  const c = config(),
    space = simulateSpace(c);
  const pt = target(S.frame, space),
    o = array(),
    dir = pt && localAt(o, S.utc, pt.ra, pt.dec);
  const result = simulateAtObservatory(
    { config: { ...c, az: dir?.az ?? 0 }, space },
    o,
    dir?.theta <= 80.000001 ? dir.theta : 0
  );
  return { ...result, dir, accessible: !!dir && accepts(o, dir.theta) };
}
const names = [
  'Astrophysical source|Астрофизический источник',
  'Extragalactic propagation|Межгалактический путь',
  'Milky Way|Млечный Путь',
  'Solar neighbourhood|Окрестность Солнца',
  'Earth approach|Подлёт к Земле',
  'First interaction|Первое столкновение',
  'Air shower|Атмосферный ливень',
  'Ground stations|Наземные станции',
  'Direction fit|Реконструкция',
  'Event summary|Итог события',
];
const explanations = [
  'An accelerated nucleus leaves its source. Its rigidity controls magnetic bending.|Ускоренное ядро покидает источник. Жёсткость определяет магнитное отклонение.',
  'Independent magnetic domains change the direction. The displayed basic path is conditioned on arrival.|Независимые области поля меняют направление. Базовая траектория построена при условии попадания на Землю.',
  'The final Galactic segment uses a separate field and a 50 pc coherence length.|На последнем галактическом участке заданы отдельное поле и длина когерентности 50 пк.',
  'The last segment is magnified in time. No separate heliospheric field is imposed.|Последний участок замедлен. Отдельное поле гелиосферы не задано.',
  'Drag to rotate Earth. Select a site to inspect the local direction and zenith cut.|Вращайте Землю мышью или пальцем. Выберите установку для проверки направления и зенитного отбора.',
  'The first interaction is sampled in column depth, not in altitude.|Первое взаимодействие разыгрывается по пройденной толще вещества.',
  'The profile peaks at Xmax. Turquoise branches represent the electromagnetic cascade, blue tracks represent muons.|Максимум профиля соответствует Xmax. Бирюзовые ветви обозначают электромагнитный каскад, синие — мюоны.',
  'Select a station to inspect model counts and relative delay.|Выберите станцию для просмотра модельного сигнала и задержки.',
  'Use relative arrival times at triggered stations to recover the incoming direction.|Время срабатывания станций позволяет оценить направление прихода.',
  'Compare magnetic deflection and the ground response. All signals are illustrative.|Сравните магнитное отклонение и отклик на земле. Сигналы учебные.',
];
export const scale = ['kpc', 'Mpc', 'kpc', 'kpc', 'km', 'km', 'km', 'm', 'm', 'm'];
import { planar, separation } from './timing.mjs';
import { target, selected as array, inputs, status } from './sites.mjs';
import { localAt, accepts } from './geometry.mjs';
let e,
  pos = 4.52,
  speed = 1,
  playing = false,
  frame,
  selected = 1,
  cam,
  hits = [],
  camera = 'auto',
  last;
const stage = () => Math.min(9, Math.floor(pos));
const modes = [
  'Automatic|Авто',
  'Follow particle|За частицей',
  'External observer|Со стороны',
  'Earth orbit|Орбита',
  'Ground observer|С поверхности',
  'Detector view|Детекторы',
  'Shower axis|Вдоль оси',
];
function center() {
  cam = {
    zoom: 1,
    lon: site().longitude + 34,
    lat: site().latitude - 12,
    lite: S.lite === 'yes',
    symbol: ion().symbol + ' · ' + num(S.energy) + ' EeV',
  };
}
function pause() {
  playing = false;
  cancelAnimationFrame(frame);
}
function show() {
  const i = stage(),
    o = site(),
    { space, shower, detector } = e;
  $('stage-name').textContent = t(names[i]);
  $('step').textContent = `${String(i + 1).padStart(2, '0')} / 10   ·   ${scale[i]}`;
  $('caption').textContent = t('Schematic scales · Drag to rotate|Масштабы условны · Вращайте мышью');
  $('scrub').value = pos;
  $('steps').value = i;
  $('play').innerHTML = icon(playing ? 'pause' : 'play') + t(playing ? 'Pause|Пауза' : 'Play|Пуск');
  const fitted =
    i >= 8 && e.accessible
      ? planar(
          detector.stations
            .filter((x) => x.triggered)
            .map((x) => ({ x: x.x * 1000, y: x.y * 1000, time: x.delay * 1000 }))
        )
      : null;
  const st = detector.stations[selected - 1] || detector.stations[0];
  $('read').innerHTML =
    '<h2>' +
    icon('read') +
    t('Event data|Данные события') +
    '</h2>' +
    stats([
      ['Rigidity|Жёсткость', num(S.energy / ion().z) + ' EV'],
      ...(S.frame === 'source'
        ? [['Deflection|Отклонение', deg(space.arrival === null ? NaN : (space.arrival * 180) / Math.PI)]]
        : []),
      ...(S.research && e.dir
        ? [
            ['RA / Dec', deg(e.dir.ra) + ' / ' + deg(e.dir.dec)],
            ['Az', deg(e.dir.az)],
            ['LST', num(e.dir.lst / 15) + ' h'],
          ]
        : []),
      ['Zenith|Зенит', deg(e.dir?.theta)],
      ['Xₘₐₓ', e.accessible ? num(shower.maximum, 0) + ' g/cm²' : '—'],
      [
        'Stations ≥ cut|Станции ≥ порога',
        e.accessible ? detector.stations.filter((s) => s.triggered).length + ' / ' + o.count : '—',
      ],
    ]) +
    (e.accessible && i >= 7
      ? stats([
          ['ID', st.id],
          ['μ / EM', st.mu + ' / ' + st.em],
          ['Δt', num(st.delay) + ' μs'],
        ])
      : '') +
    (i >= 8 && e.accessible
      ? fitted
        ? stats([
            ['Plane θ|Плоскость θ', deg(fitted.theta)],
            ['Δψ', deg(separation(fitted, e.dir))],
          ])
        : note('No plane solution|Нет решения для плоскости')
      : '') +
    note(status(array(), e.dir)) +
    note(explanations[i]) +
    (S.frame === 'source' && !space.valid
      ? '<p class="warn">' +
        t(
          'Small-angle limit exceeded. No predicted arrival.|Превышен предел малых углов. Прогноза прихода нет.'
        ) +
        '</p>'
      : '');
}
function segment(f, i, fraction, follow) {
  const { ctx: g, width: w, height: h } = f;
  const { path } = e.space,
    L = S.distance,
    cut = Math.min(0.008, L / 4);
  const [a, b] = [
    [0, cut],
    [cut, L - cut],
    [L - cut, L - cut * 0.1],
    [L - cut * 0.1, L],
  ][i] || [0, L];
  const p = pointAt(path, 's', fraction * L);
  const points = [pointAt(path, 's', a), ...path.filter((q) => q.s > a && q.s < b), pointAt(path, 's', b)];
  const roll = (cam.lon * Math.PI) / 180;
  const disp = (q) => q.x * Math.cos(roll) + q.y * Math.sin(roll);
  const factor = i === 1 || i >= 4 ? 1 : 1000,
    unit = factor === 1 ? 'Mpc' : 'kpc';
  const min = Math.min(...points.map(disp)),
    max = Math.max(...points.map(disp));
  const scale = (h - 140) / Math.max(max - min, 1e-10);
  const xy = (q) => [32 + ((w - 64) * (q.s - a)) / (b - a), h / 2 - (disp(q) - (min + max) / 2) * scale];
  const [x, y] = xy(p);
  g.save();
  if (follow) {
    g.translate(w / 2, h / 2);
    g.scale(1.7, 1.7);
    g.translate(-x, -y);
  }
  for (let j = 0; j <= 4; j++) {
    const x = 32 + ((w - 64) * j) / 4;
    line(
      g,
      [
        [x, 52],
        [x, h - 52],
      ],
      '#30465f'
    );
  }
  line(g, points.map(xy), '#477174', 2);
  line(g, [...points.filter((q) => q.s < p.s), p].map(xy), '#65ffe7', 2);
  circle(g, x, y, 6, '#ffcb78');
  g.restore();
  label(g, 'Δ⊥ ' + num((max - min) * factor, 5) + ' ' + unit, 16, 30, '#a4bddf', 'left', 12);
  label(g, num((p.s - a) * factor, 4) + ' / ' + num((b - a) * factor, 4) + ' ' + unit, w / 2, h - 30);
}
function draw(f) {
  const i = stage(),
    v = pos - i,
    { ctx: c, width: w, height: h } = f;
  const view = camera === 'auto' ? (i < 4 ? 2 : i === 4 ? 3 : i < 7 ? 4 : 5) : +camera;
  hits = [];
  c.save();
  if (view !== 3) {
    c.fillStyle = '#061322';
    c.fillRect(0, 0, w, h);
  }
  if (view >= 4 && !e.accessible) {
    globe(f, cam, [site()], site());
    c.fillStyle = '#ffd78d';
    c.textAlign = 'center';
    c.font = '15px system-ui';
    c.fillText(t(status(array(), e.dir)), w / 2, h * 0.75);
  } else if (view === 3) {
    hits = globe(f, cam, [site()], site(), e.accessible && S.frame === 'source', i === 4 ? v : 1);
  } else {
    c.translate(w / 2, h / 2);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-w / 2, -h / 2);
    if (view === 6) {
      const cos = Math.cos((e.config.angle * Math.PI) / 180),
        a = (e.config.az * Math.PI) / 180;
      const { core, stations } = e.detector,
        k = Math.min(w, h) / 7.6;
      for (let r = 1; r <= 3; r++) circle(c, w / 2, h / 2, r * k, '#213d5e', true);
      hits = stations.map((st) => {
        const dx = st.x - core.x,
          dy = st.y - core.y;
        const x = w / 2 + k * (dx * Math.cos(a) - dy * Math.sin(a)),
          y = h / 2 - k * cos * (dx * Math.sin(a) + dy * Math.cos(a));
        circle(c, x, y, st.id === selected ? 7 : 4, st.triggered ? '#ffcd79' : '#7190b1');
        return { x: w / 2 + (x - w / 2) * cam.zoom, y: h / 2 + (y - h / 2) * cam.zoom, id: st.id };
      });
      circle(c, w / 2, h / 2, 4, '#67f5dd');
      label(c, t('Rings · 1 km|Кольца · 1 км'), 12, 22, '#bbd5e7', 'left');
    } else if (view <= 2) {
      const cut = Math.min(0.008, S.distance / 4) / S.distance;
      const fraction =
        [v * cut, cut + v * (1 - 2 * cut), 1 - cut + 0.9 * v * cut, 1 - cut * 0.1 * (1 - v)][i] ?? 1;
      if (S.frame !== 'source' || !e.space.valid)
        label(c, t('No source trajectory|Траектория не задана'), w / 2, h / 2);
      else segment(f, i, fraction, view === 1);
    } else if (view === 4) {
      const first = (e.shower.first?.s ?? e.shower.length) / e.shower.length;
      drawAtmosphere(f, e, i === 5 ? v * first : i === 6 ? first + (1 - first) * v : 1);
    } else {
      drawDetectors(f, e, i === 7 ? v : 1, selected, view === 6);
      hits = e.detector.stations.map((s) => {
        const [x, y] = stationLocation(w, h, s, e.detector, view === 6);
        return { x: w / 2 + (x - w / 2) * cam.zoom, y: h / 2 + (y - h / 2) * cam.zoom, id: s.id };
      });
    }
  }
  c.restore();
  $('scrub').value = pos;
  $('stage-name').parentElement.style.visibility = view === 3 ? 'visible' : 'hidden';
  $('caption').style.visibility = view === 3 ? 'visible' : 'hidden';
}
function mount({ paint }) {
  e = event();
  center();
  if (selected > e.detector.stations.length) selected = 1;
  $('controls').innerHTML =
    '<h2>' +
    icon('settings') +
    t('Initial conditions|Параметры частицы') +
    '</h2>' +
    primary() +
    fields('distance', 'site') +
    inputs() +
    advanced(
      fields(
        'frame',
        'utc',
        'sample',
        'hostField',
        'extraField',
        'galacticField',
        'coherence',
        'seed',
        'threshold',
        'lite'
      )
    );
  $('stage').innerHTML =
    `<div class="scene">${canvas('Particle journey|Путь частицы')}<div class="floating"><div><small class="kicker" id="step"></small><b id="stage-name"></b></div><select id="camera" aria-label="${t('Camera|Камера')}">${modes.map((k, i) => `<option value="${i || 'auto'}">${t(k)}</option>`).join('')}</select></div><div class="zoom"><button data-do="plus" aria-label="${t('Zoom in|Приблизить')}">+</button><button data-do="minus" aria-label="${t('Zoom out|Отдалить')}">−</button></div><div class="caption" id="caption"></div></div>
 <div class="transport"><input id="scrub" aria-label="${t('Timeline|Шкала времени')}" type="range" min="0" max="10" step=".001"><div class="row"><button id="play" class="primary" data-do="play"></button>${['back', 'next', 'reset'].map((k, i) => `<button data-do="${k}" aria-label="${t(['Previous|Назад', 'Next|Далее', 'Reset|Сброс'][i])}">${icon(k)}</button>`).join('')}<span class="spacer"></span><select id="steps" aria-label="${t('Stage|Этап')}">${names.map((n, i) => `<option value="${i}">${i + 1}. ${t(n)}</option>`).join('')}</select><select id="speed" aria-label="${t('Speed|Скорость')}">${[0.25, 0.5, 1, 2, 4, 8].map((x) => `<option value="${x}">${x}×</option>`).join('')}</select></div></div>`;
  $('camera').value = camera;
  $('speed').value = speed;
  $('speed').onchange = (ev) => (speed = +ev.target.value);
  $('camera').onchange = (ev) => {
    camera = ev.target.value;
    center();
    paint();
  };
  function seek(v) {
    pause();
    pos = Math.min(10, Math.max(0, v));
    show();
    paint();
  }
  $('steps').onchange = (ev) => seek(+ev.target.value + 0.55);
  $('scrub').oninput = (ev) => seek(+ev.target.value);
  function tick(now) {
    const prev = stage();
    pos = Math.min(10, pos + (Math.min(100, now - last) * speed) / 3600);
    last = now;
    if (pos === 10) pause();
    if (prev !== stage() || !playing) show();
    paint();
    if (playing) frame = requestAnimationFrame(tick);
  }
  show();
  return {
    draw,
    view: () => ({ pos, speed, camera, selected }),
    stop: pause,
    act(k) {
      if (k === 'play') {
        if (playing) pause();
        else {
          if (pos >= 10 || pos === 4.52) pos = S.frame === 'source' ? 0 : 4;
          camera = 'auto';
          $('camera').value = camera;
          playing = true;
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
        show();
      } else if (k === 'back') seek(stage() - 1 + 0.55);
      else if (k === 'next') seek(stage() + 1 + 0.55);
      else if (k === 'reset') {
        center();
        camera = 'auto';
        $('camera').value = camera;
        seek(0);
      } else if (['plus', 'minus'].includes(k)) {
        cam.zoom = Math.max(0.75, Math.min(2, cam.zoom * (k === 'plus' ? 1.18 : 1 / 1.18)));
        paint();
      }
    },
    drag(x, y) {
      cam.lon -= x * 0.45;
      cam.lat = Math.max(-89, Math.min(89, cam.lat + y * 0.4));
      paint();
    },
    click(x, y) {
      const hit = hits.find((v) => Math.hypot(x - v.x, y - v.y) < 15);
      if (hit?.id) {
        selected = hit.id;
        show();
        paint();
      } else {
        pause();
        show();
        modal(
          names[stage()],
          note(explanations[stage()]) +
            `<a href="#${stage() >= 7 ? 'fit' : stage() >= 5 ? 'shower' : 'sites'}" data-do="close">${t('Investigate|Исследовать')} →</a>`
        );
      }
    },
    data: () => [
      ['E_EeV', 'A', 'Z', 'theta_deg', 'Xmax_g_cm2', 'seed'],
      [S.energy, ion().a, ion().z, e.dir?.theta, e.accessible ? e.shower.maximum : null, S.seed],
    ],
  };
}
function resume(v) {
  if (!v) return;
  if (Number.isFinite(v.pos) && v.pos >= 0 && v.pos <= 10) pos = v.pos;
  if ([0.25, 0.5, 1, 2, 4, 8].includes(v.speed)) speed = v.speed;
  if (['auto', '1', '2', '3', '4', '5', '6'].includes(v.camera)) camera = v.camera;
  if (Number.isInteger(v.selected) && v.selected > 0) selected = v.selected;
}
export default {
  resume,
  title: 'Particle journey|Путь частицы',
  desc: 'Trace a cosmic ray from its source to an air shower and a detector array.|Проследите путь ядра от источника до ливня и наземных детекторов.',
  mount,
};
