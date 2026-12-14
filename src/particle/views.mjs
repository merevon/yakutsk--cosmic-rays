import {tr, locale} from '../ui/preferences.mjs';
import {pointAt, showerProfile} from './model.mjs';

export const colors = {
  primary: '#ffcf7e', em: '#73eedd', muon: '#86aaff', hadron: '#e49ac8',
  muted: '#a2b5cd', grid: '#345073', dark: '#091322',
};

const stars = Array.from({length: 120}, (_, i) => {
  const pattern = (n, factor) => Math.abs(Math.sin(n * factor) * 43758.5453) % 1;
  return {x: pattern(i + 1, 12.9898), y: pattern(i + 1, 78.233), light: pattern(i + 1, 37.719)};
});

export function canvasContext(canvas) {
  const {width, height} = canvas.getBoundingClientRect();
  if (width < 1 || height < 1) return null;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  const wp = Math.round(width * scale);
  const hp = Math.round(height * scale);
  if (canvas.width !== wp || canvas.height !== hp) {
    canvas.width = wp;
    canvas.height = hp;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return {ctx, width, height};
}

function line(ctx, points, color, width = 1, dash = []) {
  if (points.length < 2) return;
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function text(ctx, value, x, y, color = colors.muted, size = 11, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `500 ${size}px "Segoe UI", "DejaVu Sans", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function ring(ctx, x, y, radius, color, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, '#00000000');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function background(ctx, width, height, bottomColor, starHeight = 1) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#070d1a');
  gradient.addColorStop(0.6, '#101f39');
  gradient.addColorStop(1, bottomColor);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const count = width < 500 ? 72 : stars.length;
  stars.slice(0, count).forEach(star => dot(ctx, star.x * width, star.y * height * starHeight,
    star.light > 0.94 ? 1.15 : 0.55, star.light > 0.94 ? '#c1e6f5a8' : '#9db9dd52'));
}

function label(ctx, value, x, y, color, width) {
  ctx.font = '500 11px "Segoe UI", "DejaVu Sans", sans-serif';
  const w = ctx.measureText(value).width + 14;
  const left = Math.max(5, Math.min(width - w - 5, x));
  ctx.fillStyle = '#0a1424ed';
  ctx.beginPath();
  ctx.roundRect(left, y - 10, w, 20, 4);
  ctx.fill();
  text(ctx, value, left + 7, y, color);
}

export function drawSpace({ctx, width, height}, result, progress, roll = 0) {
  background(ctx, width, height, '#17243d');
  const left = 51;
  const right = width - 27;
  const center = height * 0.52;
  const top = 45;
  const bottom = height - 43;
  const {path, valid} = result.space;
  const distance = result.config.distance;
  const phi = roll * Math.PI / 180;
  const transverse = point => point.x * Math.cos(phi) + point.y * Math.sin(phi);
  const rawScale = Math.max(0.01, ...path.map(point => Math.hypot(point.x, point.y)));
  const scale = Number(rawScale.toPrecision(1)) < rawScale ? rawScale * 1.15 : rawScale * 1.08;
  const mapX = s => left + (s / distance) * (right - left);
  const mapY = x => center - (x / scale) * (center - top - 8);
  text(ctx, tr('Поперечное отклонение, Мпк'), 12, 19, colors.muted, 10);
  [0, 0.25, 0.5, 0.75, 1].forEach(t => {
    const x = mapX(distance * t);
    line(ctx, [[x, top], [x, bottom]], '#6686b036');
    text(ctx, (distance * t).toLocaleString(locale(), {maximumFractionDigits: 2}), x, bottom + 15, colors.muted, 10, 'center');
  });
  [-0.75, 0, 0.75].forEach(t => {
    const y = mapY(scale * t);
    line(ctx, [[left, y], [right, y]], t === 0 ? '#7297bd75' : '#6686b033', 1, [3, 5]);
    const n = (scale * t).toLocaleString(locale(), {maximumFractionDigits: 3});
    if (valid) text(ctx, n, left - 7, y, colors.muted, 10, 'right');
  });
  text(ctx, tr('Расстояние от источника, Мпк'), (left + right) / 2, height - 12, colors.muted, 10, 'center');
  if (valid) {
    line(ctx, path.map(p => [mapX(p.s), mapY(transverse(p))]), '#76eedb35', 1.3);
    const s = path.at(-1).s * progress;
    const end = pointAt(path, 's', s);
    const visible = path.filter(point => point.s < s);
    visible.push(end);
    const plotted = visible.map(p => [mapX(p.s), mapY(transverse(p))]);
    line(ctx, plotted, '#76eedb26', 8);
    line(ctx, plotted, colors.em, 2.2);
    glow(ctx, mapX(end.s), mapY(transverse(end)), 21, '#9effec80');
    dot(ctx, mapX(end.s), mapY(transverse(end)), 3.4, '#e1fff6');
  }
  glow(ctx, left, center, 26, '#ffb95c70');
  dot(ctx, left, center, 5.2, colors.primary);
  glow(ctx, right, center, 22, '#67bcff6a');
  dot(ctx, right, center, 5.5, '#8bc8ff');
  ring(ctx, right, center, 8, '#b8e4ff80');
  label(ctx, tr('Источник'), left - 17, center + 22, colors.primary, width);
  label(ctx, tr('Земля'), right - 29, center + 22, '#a5dcff', width);
}

export function drawAtmosphere({ctx, width, height}, result, progress) {
  background(ctx, width, height, '#16394f', 0.69);
  const {shower} = result;
  const end = pointAt(shower.path, 's', shower.length * progress);
  const left = 47;
  const right = width - 17;
  const plotWidth = right - left;
  const bottom = height - 27;
  const surface = result.config.height;
  const mapY = h => bottom - (bottom - 26) * Math.log1p(Math.max(0, h - surface) / 9)
    / Math.log1p((shower.path[0].h - surface) / 9);
  const span = shower.path.at(-1).x;
  const spread = Math.sin(result.config.angle * Math.PI / 180);
  const mapX = (p, off = 0) => {
    const offset = (span === 0 ? 0 : p.x / span - 0.5) * 0.59 * spread;
    return left + plotWidth * (0.50 + offset + off);
  };

  const haze = ctx.createLinearGradient(0, bottom - 65, 0, bottom + 25);
  haze.addColorStop(0, '#5ccbd400');
  haze.addColorStop(0.64, '#55b6bd20');
  haze.addColorStop(1, '#07171ded');
  ctx.fillStyle = haze;
  ctx.fillRect(0, bottom - 65, width, 90);
  text(ctx, tr('Высота, км · нелинейная шкала'), 10, 14, colors.muted, 10);
  [100, 80, 60, 40, 20, 10].forEach(value => {
    const y = mapY(value);
    line(ctx, [[left, y], [right, y]], '#7591b943', 1, [3, 5]);
    text(ctx, String(value), left - 8, y, colors.muted, 10, 'right');
  });
  line(ctx, [[left, 24], [left, bottom]], '#6383a263');
  ctx.fillStyle = '#0b202b';
  ctx.fillRect(0, bottom, width, height - bottom);
  line(ctx, [[left, bottom], [right, bottom]], '#77ccc0a0');
  text(ctx, `${tr('Площадка')} · ${surface.toLocaleString(locale())} ${tr('км')}`, left + 6, height - 12, '#a6d9d3', 10);
  if (width > 520) text(ctx, tr('Поперечный масштаб условный'), right, height - 12, colors.muted, 10, 'right');

  const axis = Array.from({length: 22}, (_, i) => pointAt(shower.path, 's', shower.length * i / 21));
  line(ctx, axis.map(p => [mapX(p), mapY(p.h)]), '#c3d6e157', 1, [3, 5]);
  const primaryEnd = shower.first && end.depth >= shower.first.depth ? shower.first : end;
  const primary = Array.from({length: 15}, (_, i) => pointAt(shower.path, 's', primaryEnd.s * i / 14));
  const beam = primary.map(p => [mapX(p), mapY(p.h)]);
  line(ctx, beam, '#ffb95b40', 8);
  line(ctx, beam, colors.primary, 2.1);
  if (!shower.first || end.depth <= shower.first.depth) {
    glow(ctx, mapX(primaryEnd), mapY(primaryEnd.h), 18, '#ffb85b80');
    dot(ctx, mapX(primaryEnd), mapY(primaryEnd.h), 3.4, '#fff0d3');
  }
  if (!shower.first || end.depth < shower.first.depth) return;

  for (const branch of shower.branches) {
    if (branch.start >= end.depth) continue;
    const length = Math.min(branch.end, end.depth) - branch.start;
    const points = Array.from({length: 7}, (_, i) => {
      const depth = branch.start + length * i / 6;
      const t = (depth - branch.start) / (branch.end - branch.start);
      const offset = branch.initial + (branch.offset - branch.initial) * (t ** 1.32);
      const p = pointAt(shower.path, 'depth', depth);
      return [mapX(p, offset), mapY(p.h)];
    });
    ctx.globalAlpha = branch.type === 'em' ? 0.32 : 0.62;
    line(ctx, points, colors[branch.type], branch.type === 'muon' ? 1.25 : 0.85);
    ctx.globalAlpha = 1;
    if (branch.end > end.depth && branch.type !== 'em') {
      dot(ctx, ...points.at(-1), 1.45, colors[branch.type]);
    }
  }

  const x = mapX(shower.first);
  const y = mapY(shower.first.h);
  glow(ctx, x, y, 41, '#ffb86873');
  ring(ctx, x, y, 8.5, '#ffcf7eae');
  dot(ctx, x, y, 4, '#fff1cf');
  label(ctx, tr('Первое столкновение'), x + 13, Math.max(23, y - 12), colors.primary, width);
  if (shower.peak && end.depth >= shower.maximum) {
    const peakX = mapX(shower.peak);
    const peakY = mapY(shower.peak.h);
    ring(ctx, peakX, peakY, 8, '#80ffeee0');
    dot(ctx, peakX, peakY, 2.4, '#c6fff5');
    label(ctx, tr('Максимум Xₘₐₓ'), peakX + 13, Math.min(bottom - 14, peakY + 10), colors.em, width);
  }
}

export function stationLocation(width, height, point, detector, focus = false) {
  const radius = detector?.radius;
  const span = focus && radius ? Math.min(radius, 3.8) : radius;
  const scale = span ? Math.min(width - 33, height - 46) / (2.18 * span)
    : Math.min((width - 65) / 7.3, (height - 46) / 6.3);
  const center = focus && radius ? detector.core : {x: 0, y: 0};
  return [width / 2 + scale * (point.x - center.x), height * 0.51 - scale * (point.y - center.y), scale];
}

export function drawDetectors({ctx, width, height}, result, progress, selected, focus = false) {
  const {detector, config} = result;
  background(ctx, width, height, '#13353c', 0);
  const place = point => stationLocation(width, height, point, detector, focus);
  const [cx, cy, scale] = place({x: 0, y: 0});
  const [coreX, coreY] = place(detector.core);
  const gridStep = focus ? 1 : detector.radius > 24 ? 10 : detector.radius > 7 ? 5 : 1;
  const elapsed = progress * detector.window;
  const rim = Math.min(width, height) * 0.5;
  glow(ctx, coreX, coreY, rim * 0.75, '#46d6bb35');
  for (let i = -4; i <= 4; i++) {
    line(ctx, [[cx + i * gridStep * scale, 0], [cx + i * gridStep * scale, height]], '#80bfc229');
    line(ctx, [[0, cy + i * gridStep * scale], [width, cy + i * gridStep * scale]], '#80bfc229');
  }
  [1, 2, 3].forEach(k => ring(ctx, coreX, coreY, k * scale, '#77dbd238'));
  const ready = progress > 0 && result.shower.first;
  if (ready) {
    line(ctx, [[coreX - 7, coreY], [coreX + 7, coreY]], colors.em, 1.6);
    line(ctx, [[coreX, coreY - 7], [coreX, coreY + 7]], colors.em, 1.6);
    label(ctx, tr('Ось ливня'), coreX + 13, coreY + 13, colors.em, width);
  }
  detector.stations.forEach(station => {
    const [x, y] = place(station);
    if (x < -14 || x > width + 14 || y < -14 || y > height + 14) return;
    const arrived = ready && station.delay <= elapsed;
    const active = arrived && station.triggered;
    const dotSize = detector.site ? Math.max(1.05, Math.min(5, scale * detector.site.spacing * .21)) : 5;
    const radius = active ? Math.min(13, dotSize + Math.sqrt(station.total) * 0.84) : dotSize;
    if (active) glow(ctx, x, y, radius * 2.7, '#ffd88e70');
    dot(ctx, x, y, radius, active ? colors.primary : '#253c57');
    ring(ctx, x, y, radius, active ? '#fff1d2' : '#7b97b9');
    if (station.id === selected) {
      ring(ctx, x, y, radius + 5, colors.em, 1.4);
      const count = arrived ? ` · ${station.total} ${tr('част.')}` : '';
      label(ctx, `${tr('Станция')} ${String(station.id).padStart(2, '0')}${count}`, x + 11, y - 15, colors.em, width);
    }
  });
  text(ctx, `${tr('Массив сверху · порог')} ${config.threshold}`, 13, 15, colors.muted, 10);
  line(ctx, [[14, height - 14], [14 + gridStep * scale, height - 14]], '#bdd0e2', 2);
  text(ctx, gridStep.toLocaleString(locale()) + ' ' + tr('км'), 21 + gridStep * scale, height - 14, colors.muted, 10);
}

export function drawProfile(canvas, shower, fraction) {
  const frame = canvasContext(canvas);
  if (!frame) return;
  const {ctx, width, height} = frame;
  const left = 39;
  const right = width - 11;
  const bottom = height - 28;
  const top = 10;
  const x = depth => left + depth / shower.depth * (right - left);
  const y = value => bottom - value * (bottom - top);
  ctx.clearRect(0, 0, width, height);
  [0, 0.5, 1].forEach(value => {
    line(ctx, [[left, y(value)], [right, y(value)]], '#4055768b', 1, [3, 4]);
    text(ctx, value.toLocaleString(locale()), left - 6, y(value), colors.muted, 10, 'right');
  });
  const inc = shower.depth > 2200 ? 1000 : shower.depth > 1250 ? 500 : 250;
  for (let depth = 0; depth <= shower.depth; depth += inc) {
    line(ctx, [[x(depth), top], [x(depth), bottom]], '#40557663');
    text(ctx, String(depth), x(depth), bottom + 9, colors.muted, 10, 'center');
  }
  text(ctx, tr('Наклонная глубина, г/см²'), (left + right) / 2, height - 5, colors.muted, 10, 'center');
  const coordinates = depth => [x(depth), y(showerProfile(depth, shower))];
  const cut = pointAt(shower.path, 's', shower.length * fraction).depth;
  const full = Array.from({length: 141}, (_, i) => coordinates(shower.depth * i / 140));
  line(ctx, full, '#77eadb47', 1.3);
  const visible = Array.from({length: 141}, (_, i) => coordinates(cut * i / 140));
  ctx.beginPath();
  ctx.moveTo(x(0), bottom);
  visible.forEach(point => ctx.lineTo(...point));
  ctx.lineTo(x(cut), bottom);
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, top, 0, bottom);
  fill.addColorStop(0, '#75eedb60');
  fill.addColorStop(1, '#75eedb07');
  ctx.fillStyle = fill;
  ctx.fill();
  line(ctx, visible, colors.em, 2);
  if (cut > 0) dot(ctx, ...visible.at(-1), 2.6, '#cafff3');
}
