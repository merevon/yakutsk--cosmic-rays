import {canvasContext} from '../particle/views.mjs';
import {galacticToEquatorial, hammer, inverseHammer, wrapDegrees} from '../sky/coordinates.mjs';
import {angleToPixel} from './healpix.mjs';

const rasterWidth = 480;
const rasterHeight = 240;
const sequential = [[15, 29, 55], [25, 106, 132], [124, 226, 198], [255, 229, 157]];
const diverging = [[59, 104, 174], [32, 63, 85], [240, 235, 219], [231, 138, 83], [170, 61, 61]];
const rasterIndices = new Map();

function interpolate(colors, t) {
  const x = Math.max(0, Math.min(1, t)) * (colors.length - 1);
  const low = Math.min(colors.length - 2, Math.floor(x));
  return colors[low].map((value, i) => value + (colors[low + 1][i] - value) * (x - low));
}

function equatorialAt(x, y, frame) {
  const point = inverseHammer(x, y, frame === 'galactic' ? 0 : 180);
  return point && frame === 'galactic' ? galacticToEquatorial(point) : point;
}

function rasterLookup(nside, frame) {
  const key = nside + ':' + frame;
  if (rasterIndices.has(key)) return rasterIndices.get(key);
  const result = new Int32Array(rasterWidth * rasterHeight).fill(-1);
  for (let j = 0; j < rasterHeight; j++) {
    for (let i = 0; i < rasterWidth; i++) {
      const x = ((i + 0.5) / rasterWidth * 2 - 1) * 2 * Math.SQRT2;
      const y = (1 - (j + 0.5) / rasterHeight * 2) * Math.SQRT2;
      const point = equatorialAt(x, y, frame);
      if (point) result[j * rasterWidth + i] = angleToPixel(nside, point.longitude, point.latitude);
    }
  }
  rasterIndices.set(key, result);
  return result;
}

function limits(layer, values) {
  if (layer === 'flux') return {low: 0, mid: 1, high: 2, diverges: true};
  if (layer === 'significance') return {low: -5, mid: 0, high: 5, diverges: true};
  let maximum = 0;
  for (const value of values) if (value > maximum) maximum = value;
  return {low: 0, mid: maximum / 2, high: maximum, diverges: false};
}

function plotBox(width, height) {
  const w = Math.min(width - 22, 2 * (height - 29));
  const h = w / 2;
  return {left: (width - w) / 2, top: (height - 22 - h) / 2, width: w, height: h};
}

export function paintSurveyMap(canvas, nside, frame, layer, values, arrival) {
  const domain = limits(layer, values);
  const surface = canvasContext(canvas);
  if (!surface) return domain;
  const {ctx, width, height} = surface;
  ctx.clearRect(0, 0, width, height);
  const box = plotBox(width, height);
  const lookup = rasterLookup(nside, frame);
  const raster = document.createElement('canvas');
  raster.width = rasterWidth;
  raster.height = rasterHeight;
  const offscreen = raster.getContext('2d');
  const image = offscreen.createImageData(rasterWidth, rasterHeight);
  const palette = domain.diverges ? diverging : sequential;
  const span = domain.high - domain.low || 1;
  for (let i = 0; i < lookup.length; i++) {
    if (lookup[i] < 0) continue;
    const value = values[lookup[i]];
    const color = Number.isFinite(value) ? interpolate(palette, (value - domain.low) / span) : [69, 84, 105];
    const index = i * 4;
    image.data[index] = color[0];
    image.data[index + 1] = color[1];
    image.data[index + 2] = color[2];
    image.data[index + 3] = 255;
  }
  offscreen.putImageData(image, 0, 0);
  ctx.drawImage(raster, box.left, box.top, box.width, box.height);

  const center = frame === 'galactic' ? 0 : 180;
  function screenPoint(lon, lat) {
    const {x, y} = hammer(lon, lat, center);
    return [
      box.left + box.width / 2 + x / (4 * Math.SQRT2) * box.width,
      box.top + box.height / 2 - y / (2 * Math.SQRT2) * box.height,
    ];
  }
  function line(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }
  ctx.strokeStyle = '#d8eaf073';
  ctx.lineWidth = 0.75;
  for (const latitude of [-60, -30, 0, 30, 60]) {
    line(Array.from({length: 73}, (_, i) => screenPoint(center - 180 + i * 5, latitude)));
  }
  for (const offset of [-120, -60, 0, 60, 120]) {
    line(Array.from({length: 37}, (_, i) => screenPoint(center + offset, -90 + i * 5)));
    const [x] = screenPoint(center + offset, 0);
    ctx.fillStyle = '#d6e5f4';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(((center + offset + 360) % 360) + '°', x, box.top + box.height + 16);
  }
  if (arrival) {
    const longitude = center + wrapDegrees(arrival.longitude - center + 180) - 180;
    const [x, y] = screenPoint(longitude, arrival.latitude);
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff19d';
    ctx.fill();
    ctx.strokeStyle = '#0b2031';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  return domain;
}

export function addSurveyScale(ctx, domain, width, top, labels) {
  const palette = domain.diverges ? diverging : sequential;
  const left = 12;
  const length = width - 2 * left;
  const ramp = ctx.createLinearGradient(left, top, left + length, top);
  palette.forEach((color, i) => ramp.addColorStop(i / (palette.length - 1), `rgb(${color.join(',')})`));
  ctx.fillStyle = ramp;
  ctx.fillRect(left, top, length, 8);
  ctx.fillStyle = '#e4effa';
  labels.forEach((label, i) => {
    ctx.textAlign = ['left', 'center', 'right'][i];
    ctx.fillText(label, left + length * i / 2, top + 23);
  });
}

export function pixelAtPointer(canvas, nside, frame, event) {
  const rect = canvas.getBoundingClientRect();
  const box = plotBox(rect.width, rect.height);
  const x = ((event.clientX - rect.left - box.left) / box.width * 2 - 1) * 2 * Math.SQRT2;
  const y = (1 - (event.clientY - rect.top - box.top) / box.height * 2) * Math.SQRT2;
  const point = equatorialAt(x, y, frame);
  return point ? angleToPixel(nside, point.longitude, point.latitude) : null;
}
