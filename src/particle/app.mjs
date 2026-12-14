import {tr, local, locale, onLanguageChange} from '../ui/preferences.mjs';
import {mountSkyPanels, publishSky} from '../sky/panels.mjs';
import {defaults, nuclei, simulate, simulateAtObservatory} from './model.mjs';
import {mountEntryControls} from './entry-controls.mjs';
import {canvasContext, colors, drawAtmosphere, drawDetectors, drawProfile, drawSpace, stationLocation} from './views.mjs';

const section = document.getElementById('particle');
const element = id => section.querySelector('#' + id);
const form = element('simulation-form');
const canvas = element('scene-canvas');
const hitbox = element('station-hitbox');
const timeline = element('progress');
const tabs = [...section.querySelectorAll('[data-stage]')];
const stageOrder = tabs.map(tab => tab.dataset.stage);
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const fmt = (n, digits = 1) => n.toLocaleString(locale(), {maximumFractionDigits: digits});
const degrees = radians => fmt(radians * 180 / Math.PI, 2) + '°';

const stages = {
  space: {
    title: 'Путь от источника',
    caption: 'Одна проекция условной траектории, приходящей к Земле.',
    duration: 3300,
    legend: [[colors.em, 'Траектория ядра'], [colors.primary, 'Источник'], ['#8bc8ff', 'Земля']],
  },
  atmosphere: {
    title: 'Атмосферный ливень',
    caption: 'Траектория ядра и развитие каскада вторичных частиц.',
    draw: drawAtmosphere,
    duration: 5100,
    legend: [[colors.primary, 'Первичная частица'], [colors.em, 'Электромагнитная ветвь'], [colors.muon, 'Мюоны'], [colors.hadron, 'Адроны']],
  },
  detector: {
    title: 'Отклик детекторов',
    caption: 'Нажмите на станцию, чтобы увидеть её сигнал.',
    draw: drawDetectors,
    duration: 2200,
    legend: [[colors.primary, 'Станция выше порога'], ['#6c8bac', 'Остальные станции'], [colors.em, 'Ось ливня и выбранная станция']],
  },
};

let result = simulate(defaults);
let stage = 'space';
let progress = 1;
let selectedStation = 1;
let playing = false;
let playAll = false;
let lastFrame = 0;
let animationId = 0;
let earthOpen = false;
let focusCore = false;
const entry = mountEntryControls(section, canvas, redraw, confirmObservatory);

function readConfig() {
  const values = new FormData(form);
  const number = key => Number(values.get(key));
  const nucleusKey = values.get('nucleus');
  const nucleus = nucleusKey === 'custom'
    ? {name: tr('Своё ядро'), symbol: `A=${number('a')}, Z=${number('z')}`, a: number('a'), z: number('z')}
    : nuclei[nucleusKey];
  return {
    nucleus,
    energy: number('energy'),
    distance: number('distance'),
    sourceRa: number('sourceRa'),
    sourceDec: number('sourceDec'),
    angle: number('angle'),
    height: number('height'),
    seed: number('seed'),
    intergalactic: values.has('intergalactic'),
    galaxy: values.has('galaxy'),
    host: values.has('host'),
    extraField: number('extraField'),
    coherence: number('coherence'),
    galacticField: number('galacticField'),
    area: number('area'),
    threshold: number('threshold'),
  };
}

function addMetric(root, name, value) {
  const card = document.createElement('div');
  card.className = 'metric';
  const label = document.createElement('div');
  label.textContent = name;
  const number = document.createElement('strong');
  number.textContent = value;
  card.append(label, number);
  root.append(card);
}

function updateMetrics() {
  const root = element('metrics');
  root.replaceChildren();
  const {config, space, shower, detector} = result;
  const data = {
    space: [
      [tr('Расстояние'), `${fmt(config.distance)} ${tr('Мпк')}`],
      [tr('Разброс магнитного рассеяния'), degrees(space.radians)],
      [tr('Отклонение при приходе'), space.valid ? degrees(space.arrival) : tr('Вне режима')],
    ],
    atmosphere: [
      [tr('Высота первого столкновения'), shower.first ? `${fmt(shower.first.h)} ${tr('км')}` : '—'],
      [tr('Глубина максимума Xₘₐₓ'), shower.peak ? `${fmt(shower.maximum, 0)} ${tr('г/см²')}` : tr('Ниже площадки')],
      [tr('Глубина у площадки'), `${fmt(shower.depth, 0)} ${tr('г/см²')}`],
    ],
    detector: [
      [tr('Станций выше порога'), `${detector.stations.filter(station => station.triggered).length} / ${detector.stations.length}`],
      [tr('Максимальный отсчёт'), fmt(Math.max(...detector.stations.map(station => station.total)), 0)],
      [tr('Порог станции'), `${config.threshold} ${tr('част.')}`],
    ],
  };
  if (!shower.first) data.atmosphere[1][1] = '—';
  data[stage].forEach(([name, value]) => addMetric(root, name, value));
}

function stationDetails() {
  const station = result.detector.stations.find(item => item.id === selectedStation);
  if (!station) return;
  const arrived = progress > 0 && progress * result.detector.window >= station.delay;
  element('detail-title').textContent = `${tr('Станция')} ${String(station.id).padStart(2, '0')}`;
  element('detail-description').textContent = !result.detector.inAcceptance
    ? local('Outside the selected zenith cut.', 'Местный угол вне зенитного отбора.') : !arrived
    ? tr('Сигнал ещё не дошёл до станции на шкале воспроизведения.')
    : station.triggered ? tr('Станция достигла заданного порога.') : tr('Отсчёт ниже заданного порога.');
  const group = document.createElement('div');
  group.className = 'station-table';
  const summary = [
    [tr('Мюоны'), station.mu],
    [tr('Электромагн. компонента'), station.em],
    [tr('Всего частиц'), station.total],
    [tr('Задержка'), `${fmt(station.delay, 2)} ${tr('мкс')}`],
  ];
  for (const [name, value] of summary) {
    const data = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = arrived ? value : '—';
    data.append(name, strong);
    group.append(data);
  }
  element('detail-content').replaceChildren(group);
}

function setDetail() {
  const root = element('detail-content');
  root.replaceChildren();
  if (stage === 'atmosphere') {
    element('detail-title').textContent = tr('Продольный профиль ливня');
    element('detail-description').textContent = tr('Относительное энерговыделение вдоль наклонной траектории.');
    const box = document.createElement('div');
    box.className = 'profile';
    const profile = document.createElement('canvas');
    profile.id = 'profile-canvas';
    profile.setAttribute('role', 'img');
    profile.setAttribute('aria-label', tr('График относительного энерговыделения по наклонной атмосферной глубине'));
    box.append(profile);
    root.append(box);
  } else if (stage === 'detector') {
    stationDetails();
  } else {
    element('detail-title').textContent = tr('Магнитные поля на пути');
    element('detail-description').textContent = tr('Поля меняют направление движения заряженного ядра.');
    const {config, space} = result;
    const fieldText = [
      [tr('Галактика источника'), config.host, config.galacticField, tr('мкГс')],
      [tr('Межгалактическая среда'), config.intergalactic, config.extraField, tr('нГс')],
      [tr('Млечный Путь'), config.galaxy, config.galacticField, tr('мкГс')],
    ].map(([name, enabled, strength, units]) => `${name} — ${enabled ? fmt(strength, 3) + ' ' + units : tr('поле выключено')}`);
    const block = document.createElement('p');
    block.className = 'detail-copy';
    block.textContent = fieldText.join(' · ') + (space.valid
      ? tr('. Траектория условно проведена через Землю.')
      : tr('. Угол рассеяния слишком велик для приближения малых углов. Атмосферный этап доступен для введённого угла входа.'));
    root.append(block);
  }
}

function syncStations() {
  const {width, height} = canvas.getBoundingClientRect();
  hitbox.replaceChildren();
  if (stage !== 'detector' || !width || !height || result.detector.stations.length > 70) return;
  for (const station of result.detector.stations) {
    const [x, y] = stationLocation(width, height, station, result.detector, focusCore);
    if (x < 0 || y < 0 || x > width || y > height) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `${tr('Станция')} ${station.id}`);
    button.setAttribute('aria-pressed', String(station.id === selectedStation));
    button.dataset.station = station.id;
    button.style.left = `${x}px`;
    button.style.top = `${y}px`;
    hitbox.append(button);
  }
}

function redraw() {
  const frame = canvasContext(canvas);
  if (frame && earthOpen) entry.draw(frame);
  else if (frame && stage === 'space') drawSpace(frame, result, progress, Number(element('path-roll').value));
  else if (frame) stages[stage].draw(frame, result, progress, selectedStation, focusCore);
  const profile = element('profile-canvas');
  if (profile) drawProfile(profile, result.shower, progress);
  timeline.value = Math.round(progress * 1000);
  element('progress-text').textContent = `${Math.round(progress * 100)}%`;
}

function updatePlay() {
  const play = element('play');
  play.textContent = playing ? 'Ⅱ' : progress >= 1 ? '↻' : '▶';
  play.setAttribute('aria-label', playing ? tr('Пауза') : progress >= 1 ? tr('Повторить этап') : tr('Продолжить этап'));
}

function showStage(key, position) {
  stage = key;
  progress = position;
  earthOpen = false;
  renderStage();
}

function renderStage() {
  const current = stages[stage];
  element('stage').setAttribute('aria-labelledby', `tab-${stage}`);
  tabs.forEach(tab => {
    const active = tab.dataset.stage === stage;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  const canvasLabels = {
    space: tr('Проекция траектории ядра от источника до Земли'),
    atmosphere: tr('Высотный разрез траектории первичной частицы и ветвей ливня'),
    detector: tr('Вид сверху на условный массив детекторов'),
  };
  canvas.setAttribute('aria-label', earthOpen ? local('Rotatable globe and observatory cones', 'Вращаемая Земля и конусы установок') : canvasLabels[stage]);
  const site = result.detector.site;
  element('stage-title').textContent = earthOpen ? local('Earth approach', 'Приближение к Земле')
    : tr(current.title) + (site && stage !== 'space' ? ' · ' + local(...site.short) : '');
  element('stage-description').textContent = earthOpen
    ? local('Choose the observatory for the local entry scenario.', 'Выберите установку для моделирования местного входа.') : tr(current.caption);
  element('event-label').textContent = `${result.config.nucleus.symbol} · ${fmt(result.config.energy, 2)} ${tr('ЭэВ')}`;
  const legend = element('legend');
  legend.replaceChildren();
  current.legend.forEach(([color, name]) => {
    const item = document.createElement('span');
    const mark = document.createElement('span');
    item.className = 'legend-key';
    mark.style.backgroundColor = color;
    item.append(mark, tr(name));
    legend.append(item);
  });
  const note = element('scene-note');
  note.hidden = stage !== 'space' || result.space.valid;
  note.textContent = note.hidden ? '' : earthOpen
    ? local('Local entry preview. Interstellar deflection is outside the model range.', 'Показан местный вход. Космическое отклонение вне области модели.')
    : tr('Слишком сильное рассеяние для расчёта траектории в модели малых углов.');
  hitbox.hidden = stage !== 'detector';
  element('scene-tools').hidden = stage !== 'space';
  element('path-view-controls').hidden = earthOpen;
  const globeButton = element('earth-view');
  globeButton.setAttribute('aria-pressed', String(earthOpen));
  globeButton.textContent = earthOpen ? local('Back to trajectory', 'Вернуться к траектории') : local('Earth and arrays', 'Земля и установки');
  element('stage-playback').hidden = earthOpen;
  legend.hidden = earthOpen;
  element('array-tools').hidden = stage !== 'detector';
  element('array-focus').hidden = !site;
  element('metrics').hidden = earthOpen;
  element('detail-card').hidden = earthOpen;
  entry.show(earthOpen);
  if (!earthOpen) {
    setDetail();
    updateMetrics();
  }
  const stationInput = element('station-index');
  stationInput.max = result.detector.stations.length;
  stationInput.value = selectedStation;
  element('array-focus').setAttribute('aria-pressed', String(focusCore));
  syncStations();
  redraw();
  updatePlay();
}

function openEarth() {
  pause();
  entry.prepare(result.config.angle, result.detector.site);
  earthOpen = true;
  renderStage();
}

function confirmObservatory(site, zenith) {
  result = simulateAtObservatory(result, site, zenith);
  element('height').value = site.altitude;
  element('angle').value = zenith;
  element('angle-readout').value = zenith + '°';
  selectedStation = 1;
  focusCore = false;
  playAll = true;
  showStage('atmosphere', motion.matches ? 1 : 0);
  if (!motion.matches) play();
}

function pause() {
  playing = false;
  cancelAnimationFrame(animationId);
  updatePlay();
}

function tick(timestamp) {
  if (!playing) return;
  if (!lastFrame) lastFrame = timestamp;
  const lastProgress = progress;
  progress = Math.min(1, progress + (timestamp - lastFrame) / stages[stage].duration);
  lastFrame = timestamp;
  if (stage === 'detector') {
    const delay = result.detector.stations[selectedStation - 1].delay / result.detector.window;
    if (lastProgress <= delay && progress > delay) stationDetails();
  }
  redraw();
  if (progress === 1) {
    if (stage === 'space' && playAll) {
      openEarth();
      return;
    }
    const next = stageOrder[stageOrder.indexOf(stage) + 1];
    if (!playAll || !next) {
      pause();
      return;
    }
    showStage(next, 0);
  }
  animationId = requestAnimationFrame(tick);
}

function play() {
  playing = true;
  lastFrame = 0;
  updatePlay();
  animationId = requestAnimationFrame(tick);
}

function validateInputs() {
  const charge = element('charge-number');
  const custom = element('nucleus').value === 'custom';
  charge.setCustomValidity(custom && Number(charge.value) > Number(element('mass-number').value)
    ? tr('Заряд Z не может превышать массовое число A.') : '');
  return charge.checkValidity();
}

function start(event) {
  event.preventDefault();
  if (!form.reportValidity() || !validateInputs()) {
    element('charge-number').reportValidity();
    return;
  }
  pause();
  result = simulate(readConfig());
  publishSky(result);
  selectedStation = 1;
  focusCore = false;
  playAll = true;
  showStage('space', motion.matches ? 1 : 0);
  if (motion.matches) openEarth();
  else play();
  if (window.matchMedia('(max-width: 680px)').matches) {
    tabs[0].scrollIntoView({block: 'start', behavior: motion.matches ? 'instant' : 'smooth'});
  }
}

form.addEventListener('submit', start);
for (const id of ['mass-number', 'charge-number']) {
  element(id).addEventListener('input', validateInputs);
}
element('nucleus').addEventListener('change', event => {
  const custom = event.target.value === 'custom';
  element('custom-fields').hidden = !custom;
  for (const id of ['mass-number', 'charge-number']) {
    element(id).disabled = !custom;
    element(id).required = custom;
  }
  validateInputs();
});
element('nucleus').dispatchEvent(new Event('change'));
element('angle').addEventListener('input', event => {
  element('angle-readout').value = `${event.target.value}°`;
});
element('earth-view').addEventListener('click', () => {
  if (earthOpen) {
    earthOpen = false;
    renderStage();
  } else openEarth();
});
element('path-roll').addEventListener('input', event => {
  element('path-roll-value').value = event.target.value + '°';
  redraw();
});
element('new-event').addEventListener('click', () => {
  element('seed').value = crypto.getRandomValues(new Uint32Array(1))[0];
  form.requestSubmit();
});
element('play').addEventListener('click', () => {
  if (playing) {
    pause();
    return;
  }
  if (progress === 1) {
    progress = 0;
    playAll = false;
    redraw();
  }
  if (motion.matches) {
    progress = 1;
    redraw();
    if (stage === 'detector') stationDetails();
    updatePlay();
    return;
  }
  play();
});
timeline.addEventListener('input', () => {
  pause();
  playAll = false;
  progress = Number(timeline.value) / 1000;
  if (stage === 'detector') stationDetails();
  redraw();
  updatePlay();
});
for (const tab of tabs) {
  tab.addEventListener('click', () => {
    pause();
    playAll = false;
    showStage(tab.dataset.stage, 1);
  });
  tab.addEventListener('keydown', event => {
    const i = tabs.indexOf(tab);
    const positions = {ArrowLeft: (i + 2) % 3, ArrowRight: (i + 1) % 3, Home: 0, End: 2};
    const position = positions[event.key];
    if (position === undefined) return;
    event.preventDefault();
    tabs[position].focus();
    tabs[position].click();
  });
}
hitbox.addEventListener('click', event => {
  const button = event.target.closest('[data-station]');
  if (button) selectStation(Number(button.dataset.station));
  else {
    const box = canvas.getBoundingClientRect();
    let best = 15;
    let chosen = null;
    for (const station of result.detector.stations) {
      const [x, y] = stationLocation(box.width, box.height, station, result.detector, focusCore);
      const distance = Math.hypot(x - (event.clientX - box.left), y - (event.clientY - box.top));
      if (distance < best) { best = distance; chosen = station; }
    }
    if (chosen) selectStation(chosen.id);
  }
});

function selectStation(id) {
  selectedStation = id;
  element('station-index').value = id;
  for (const station of hitbox.children) {
    station.setAttribute('aria-pressed', String(Number(station.dataset.station) === id));
  }
  stationDetails();
  redraw();
}
element('station-index').addEventListener('change', event => {
  const id = Number(event.target.value);
  if (Number.isInteger(id) && id >= 1 && id <= result.detector.stations.length) selectStation(id);
  else event.target.value = selectedStation;
});
element('array-focus').addEventListener('click', () => {
  focusCore = !focusCore;
  element('array-focus').setAttribute('aria-pressed', String(focusCore));
  syncStations();
  redraw();
});

new ResizeObserver(() => {
  syncStations();
  redraw();
}).observe(canvas);
showStage('space', 1);
mountSkyPanels();
publishSky(result);

onLanguageChange(renderStage);
