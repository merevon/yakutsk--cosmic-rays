import { defaults, simulateSpace, pointAt } from '../particle/model.mjs';
import { drawAtmosphere, drawDetectors, stationLocation } from '../particle/views.mjs';
import {
  S,
  t,
  $,
  icon,
  btn,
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
import { observe, reconstruct, receiver } from './network.mjs';
import { siteName, chooseFit, receiverPanel, csv, reason } from './receivers.mjs';
import { globe, line, circle, label } from './render.mjs';
export function config() {
  return { ...defaults, ...S, nucleus: ion(), height: site().altitude };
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
  'Drag to rotate Earth. The flight pauses for a choice of methods.|Вращайте Землю мышью или пальцем. Перед прилётом полёт остановится для выбора метода.',
  'The first interaction is sampled in column depth, not in altitude.|Первое взаимодействие разыгрывается по пройденной толще вещества.',
  'The profile peaks at Xmax. Turquoise branches represent the electromagnetic cascade, blue tracks represent muons.|Максимум профиля соответствует Xmax. Бирюзовые ветви обозначают электромагнитный каскад, синие — мюоны.',
  'Select a station to inspect model counts and relative delay.|Выберите станцию для просмотра модельного сигнала и задержки.',
  'Use relative arrival times at triggered stations to recover the incoming direction.|Время срабатывания станций позволяет оценить направление прихода.',
  'Compare magnetic deflection and the ground response. All signals are illustrative.|Сравните магнитное отклонение и отклик на земле. Сигналы учебные.',
];
export const scale = ['kpc', 'Mpc', 'kpc', 'kpc', 'km', 'km', 'km', 'm', 'm', 'm'];

import { target, inputs, status } from './sites.mjs';
const approach = 4.65;
let network,
  confirmed = false,
  viewing,
  demoPending = false;
function selectReceiver(id) {
  e = network.find((r) => r.site.id === id && r.accessible) ?? receiver(network, S.site, S.minimum);
  if (!e.detector?.stations[selected - 1]) selected = 1;
  center();
}
function resetChoice() {
  confirmed = false;
  viewing = undefined;
  selected = 1;
  if (network) {
    network = network.map(({ fits, ...rest }) => rest);
    selectReceiver();
  }
}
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
    lon: e.site.longitude + 34,
    lat: e.site.latitude - 12,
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
    o = e.site,
    { space, shower, detector } = e;
  $('stage-name').textContent = t(names[i]);
  $('step').textContent = `${String(i + 1).padStart(2, '0')} / 10   ·   ${scale[i]}`;
  $('caption').textContent = t('Schematic scales · Drag to rotate|Масштабы условны · Вращайте мышью');
  $('scrub').value = pos;
  $('steps').value = i;
  $('play').innerHTML =
    icon(playing ? 'pause' : 'play') +
    t(playing ? 'Pause|Пауза' : pos >= 10 ? 'Replay|Повторить' : 'Play|Пуск');
  $('middle').innerHTML = receiverPanel(network, e, i >= 8);
  const st = detector?.stations[selected - 1];
  const clock = e.times?.find((p) => p.id === st?.id);
  $('read').innerHTML =
    '<h2>' +
    icon('read') +
    t('Event data|Данные события') +
    '</h2>' +
    stats([
      ['Viewing|На экране', siteName(e)],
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
      ['Zenith|Зенит', e.dir ? deg(e.dir.theta) : '—'],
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
          ['Clock|Измерено', clock ? num(clock.time) + ' ns' : '—'],
        ])
      : '') +
    (i >= 8 && e.fits?.length
      ? stats(
          e.fits.map(({ method, fit }) => [
            {
              ls: 'Δψ · LS|Δψ · МНК',
              wls: 'Δψ · WLS|Δψ · ВМНК',
              sphere: 'Δψ · Sphere|Δψ · Сфера',
              grid: 'Δψ · Grid|Δψ · Сетка',
            }[method],
            fit ? num(fit.error, 4) + '°' : t('No fit|Нет решения'),
          ])
        )
      : '') +
    note(e.accessible ? reason(e) : status(e.site, e.dir)) +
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
    globe(
      f,
      cam,
      network.map((r) => r.site),
      e.site
    );
    c.fillStyle = '#ffd78d';
    c.textAlign = 'center';
    c.font = '15px system-ui';
    c.fillText(t(status(e.site, e.dir)), w / 2, h * 0.75);
  } else if (view === 3) {
    hits = globe(
      f,
      cam,
      network.map((r) => r.site),
      e.site,
      e.accessible,
      i === 4 ? v : 1
    );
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
function mount({ paint, render }) {
  const c = config(),
    space = simulateSpace(c);
  network = observe(c, space, target(S.frame, space));
  if (confirmed) network = reconstruct(network, S, S.journeyMethod);
  if (!confirmed && pos > approach) pos = approach;
  selectReceiver(viewing);
  $('controls').innerHTML =
    '<h2>' +
    icon('settings') +
    t('Initial conditions|Параметры частицы') +
    '</h2>' +
    primary() +
    fields('distance', 'site') +
    inputs() +
    btn('demo-pair', 'Example · two arrays|Пример · две установки', 'sites') +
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
        'minimum',
        'height',
        'noise',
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
  function play() {
    camera = 'auto';
    $('camera').value = camera;
    playing = true;
    last = performance.now();
    frame = requestAnimationFrame(tick);
    show();
  }
  function ask(destination, continueFlight) {
    pause();
    if (!confirmed) pos = approach;
    show();
    paint();
    chooseFit(network, e, () => {
      network = reconstruct(network, S, S.journeyMethod);
      confirmed = true;
      viewing = undefined;
      selectReceiver();
      pos = destination;
      if (continueFlight) play();
      else show();
      paint();
    });
  }
  function seek(v) {
    pause();
    const next = Math.min(10, Math.max(0, v));
    if (next < approach && confirmed) resetChoice();
    if (next >= approach && !confirmed) return ask(next, false);
    pos = next;
    show();
    paint();
  }
  $('steps').onchange = (ev) => seek(+ev.target.value + 0.55);
  $('scrub').oninput = (ev) => seek(+ev.target.value);
  function tick(now) {
    if ($('dialog').open) {
      last = now;
      frame = requestAnimationFrame(tick);
      return;
    }
    const prev = stage();
    const next = Math.min(10, pos + (Math.min(100, now - last) * speed) / 3600);
    if (!confirmed && next >= approach) return ask(approach, true);
    pos = next;
    last = now;
    if (pos === 10) pause();
    if (prev !== stage() || !playing) show();
    paint();
    if (playing) frame = requestAnimationFrame(tick);
    else if (pos === 10 && $('middle').getBoundingClientRect().top > window.innerHeight * 0.65)
      $('middle').scrollIntoView({ block: 'start' });
  }
  if (demoPending) {
    demoPending = false;
    ask(approach, true);
  } else show();
  return {
    draw,
    view: () => ({ pos, speed, camera, selected, confirmed, viewing }),
    stop: pause,
    before(key) {
      if (key === 'lite') return;
      if (confirmed) {
        confirmed = false;
        pos = 4.52;
      }
      viewing = undefined;
      selected = 1;
    },
    act(k) {
      if (k === 'demo-pair') {
        $('dialog').close();
        Object.assign(S, {
          site: 'auger',
          frame: 'sky',
          ra: 205,
          dec: 65,
          utc: '2025-01-01T17:00',
          seed: 42,
          nucleus: 'proton',
          energy: 50,
          minimum: 4,
          threshold: 3,
          height: 20,
          noise: 10,
          bEast: 0,
          journeyMethod: 'all',
        });
        confirmed = false;
        viewing = undefined;
        selected = 1;
        pos = 4.52;
        camera = 'auto';
        demoPending = true;
        render();
      } else if (k === 'to-results') {
        seek(9.55);
        $('middle').scrollIntoView({ block: 'start' });
      } else if (k === 'choose-fit') {
        ask(confirmed ? pos : approach, playing || !confirmed);
      } else if (k.startsWith('look-')) {
        viewing = k.slice(5);
        selected = 1;
        selectReceiver(viewing);
        show();
        paint();
      } else if (k === 'play') {
        if (playing) {
          pause();
          show();
        } else {
          if (pos >= 10 || pos === 4.52) {
            resetChoice();
            pos = S.frame === 'source' ? 0 : 4;
          }
          play();
        }
      } else if (k === 'back') seek(stage() - 1 + 0.55);
      else if (k === 'next') seek(stage() + 1 + 0.55);
      else if (k === 'reset') {
        resetChoice();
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
      if (hit?.site && network.some((r) => r.site.id === hit.site.id && r.accessible)) {
        this.act('look-' + hit.site.id);
      } else if (hit?.id) {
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
    data: () => csv(network, stage() >= 8),
  };
}
function resume(v) {
  confirmed = v?.confirmed === true;
  viewing = typeof v?.viewing === 'string' ? v.viewing : undefined;
  pos = 4.52;
  if (!v) return;
  if (Number.isFinite(v.pos) && v.pos >= 0 && v.pos <= 10) pos = v.pos;
  if ([0.25, 0.5, 1, 2, 4, 8].includes(v.speed)) speed = v.speed;
  if (['auto', '1', '2', '3', '4', '5', '6'].includes(v.camera)) camera = v.camera;
  if (Number.isInteger(v.selected) && v.selected > 0) selected = v.selected;
}
export default {
  resume,
  title: 'Particle journey|Путь частицы',
  desc: 'Launch a particle, choose a reconstruction method and compare the arrays in view.|Запустите частицу, выберите метод реконструкции и сравните установки в зоне видимости.',
  mount,
};
