import {isDarkTheme, onThemeChange, tr, locale, onLanguageChange} from '../ui/preferences.mjs';
import {canvasContext} from '../particle/views.mjs';
import {hammer, skyForEvent, wrapDegrees} from './coordinates.mjs';
import {syntheticSample} from './sample.mjs';

const arrivalColor = '#78f0df';
const sourceColor = '#ffd184';
const angle = {format: number => number.toLocaleString(locale(), {minimumFractionDigits: 1, maximumFractionDigits: 1})};
const formatAngle = value => angle.format(value) + '°';
const skyChanges = new EventTarget();
let currentSky = null;

export function publishSky(event) {
  currentSky = skyForEvent(event);
  skyChanges.dispatchEvent(new Event('update'));
}

export function observeSky(callback) {
  const update = () => callback(currentSky);
  skyChanges.addEventListener('update', update);
  update();
}

function drawLine(ctx, points, color, width = 1, dash = []) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function text(ctx, label, x, y, color, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
}

function marker(ctx, point, color, radius, filled) {
  ctx.beginPath();
  ctx.arc(point[0], point[1], radius, 0, 2 * Math.PI);
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.strokeStyle = filled ? '#10263b' : color;
  ctx.lineWidth = filled ? 1.5 : 2;
  ctx.stroke();
}

function drawSky(canvas, coordinates, frame) {
  const surface = canvasContext(canvas);
  if (!surface) return;
  const {ctx, width, height} = surface;
  const center = frame === 'equatorial' ? 180 : 0;
  const scale = Math.min((width - 30) / (4 * Math.SQRT2), (height - 41) / (2 * Math.SQRT2));
  function project(longitude, latitude) {
    const {x, y} = hammer(longitude, latitude, center);
    return [width / 2 + x * scale, (height - 12) / 2 - y * scale];
  }
  function mapPoint({longitude, latitude}) {
    const offset = wrapDegrees(longitude - center + 180) - 180;
    return project(center + offset, latitude);
  }

  ctx.clearRect(0, 0, width, height);
  ctx.beginPath();
  ctx.ellipse(width / 2, (height - 12) / 2, 2 * Math.SQRT2 * scale, Math.SQRT2 * scale, 0, 0, 2 * Math.PI);
  ctx.fillStyle = '#122a41';
  ctx.fill();
  ctx.strokeStyle = '#52728f';
  ctx.lineWidth = 1;
  ctx.stroke();

  for (const latitude of [-60, -30, 0, 30, 60]) {
    const points = Array.from({length: 73}, (_, i) => project(center - 180 + i * 5, latitude));
    drawLine(ctx, points, latitude === 0 ? '#637c91' : '#385873');
  }
  for (let offset = -150; offset <= 150; offset += 30) {
    const points = Array.from({length: 37}, (_, i) => project(center + offset, -90 + i * 5));
    drawLine(ctx, points, offset === 0 ? '#637c91' : '#385873');
  }
  for (const offset of [-120, -60, 0, 60, 120]) {
    const [x] = project(center + offset, 0);
    text(ctx, wrapDegrees(center + offset) + '°', x, height - 10, '#9cb2c9', 'center');
  }

  if (!coordinates) return;
  marker(ctx, mapPoint(coordinates.source), sourceColor, 8, false);
  if (coordinates.arrival) marker(ctx, mapPoint(coordinates.arrival), arrivalColor, 5, true);
}

function coordinateLabel(point, frame) {
  if (!point) return '—';
  const names = frame === 'equatorial' ? ['α', 'δ'] : ['l', 'b'];
  return names[0] + ' ' + formatAngle(point.longitude) + ' · ' + names[1] + ' ' + formatAngle(point.latitude);
}

export function mountSkyPanels() {
  const frames = ['equatorial', 'galactic'];
  const element = id => document.getElementById(id);
  const canvases = frames.map(frame => element('sky-' + frame));
  let sky = null;

  function redraw() {
    frames.forEach((frame, i) => drawSky(canvases[i], sky?.[frame], frame));
  }

  function display(next) {
    sky = next;
    for (const frame of frames) {
      const points = sky?.[frame];
      element(frame + '-source').textContent = coordinateLabel(points?.source, frame);
      element(frame + '-arrival').textContent = coordinateLabel(points?.arrival, frame);
    }
    const arrival = sky?.equatorial.arrival;
    element('sky-status').textContent = arrival
      ? tr('Прямое восхождение прихода задаёт фазу α₀ модельной гармоники в разделе Рэлея.')
      : tr('Направление прихода выходит за пределы модели малых углов. На картах показан источник.');
    redraw();
  }
  observeSky(display);
  onLanguageChange(() => display(sky));
  const observer = new ResizeObserver(redraw);
  canvases.forEach(canvas => observer.observe(canvas));
}

function drawSample(canvas, sample, phase) {
  const surface = canvasContext(canvas);
  if (!surface) return;
  const {ctx, width, height} = surface;
  const left = 39;
  const right = width - 12;
  const top = 21;
  const bottom = height - 40;
  const plotInk = isDarkTheme() ? '#bfd1e5' : '#4b6579';
  const upper = Math.ceil(Math.max(...sample.counts, ...sample.expected) / 5) * 5;
  const x = degrees => left + degrees / 360 * (right - left);
  const y = count => bottom - count / upper * (bottom - top);
  ctx.clearRect(0, 0, width, height);
  text(ctx, tr('Событий'), left, 10, plotInk);

  for (const count of [0, Math.round(upper / 2), upper]) {
    const pos = y(count);
    drawLine(ctx, [[left, pos], [right, pos]], isDarkTheme() ? '#3d556f' : '#d7e3ed');
    text(ctx, String(count), left - 6, pos, plotInk, 'right');
  }
  sample.counts.forEach((count, i) => {
    const a = i * 30;
    ctx.fillStyle = '#bbd7e3';
    ctx.fillRect(x(a) + 2, y(count), x(a + 30) - x(a) - 4, bottom - y(count));
  });
  drawLine(ctx, sample.expected.map((value, i) => [x(i * 30 + 15), y(value)]), isDarkTheme() ? '#72e1cb' : '#126755', 2);
  drawLine(ctx, [[x(phase), top], [x(phase), bottom]], '#825b22', 1.5, [3, 5]);
  for (const a of [0, 90, 180, 270, 360]) {
    text(ctx, a + '°', x(a), bottom + 12, plotInk, a === 360 ? 'right' : 'center');
  }
  text(ctx, tr('Прямое восхождение α'), (left + right) / 2, height - 9, plotInk, 'center');
}

export function mountHarmonicPanel() {
  const element = id => document.getElementById(id);
  const canvas = element('harmonic-sample');
  let phase = 0;
  let activeArrival = false;
  let cell = null;
  let sample = null;

  function redraw() {
    if (sample) drawSample(canvas, sample, phase);
  }

  function update() {
    if (!cell) return;
    sample = syntheticSample(cell.size, cell.amplitude, phase);
    element('phase-value').textContent = formatAngle(phase);
    element('phase-source').textContent = activeArrival
      ? tr('Фаза из направления прихода текущей частицы.')
      : tr('Опорная фаза при недоступном направлении прихода.');
    element('sample-amplitude').textContent = angle.format(sample.amplitude) + ' %';
    const pLabel = sample.p < 0.001 ? sample.p.toExponential(2) : sample.p.toPrecision(3);
    element('sample-p').textContent = locale() === 'ru' ? pLabel.replace('.', ',') : pLabel;
    redraw();
  }

  observeSky(sky => {
    const arrival = sky?.equatorial.arrival;
    activeArrival = Boolean(arrival);
    phase = arrival ? arrival.longitude : 0;
    update();
  });
  onLanguageChange(update);
  onThemeChange(redraw);
  new ResizeObserver(redraw).observe(canvas);
  return selected => {
    cell = selected;
    update();
  };
}
