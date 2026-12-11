import {isDarkTheme, tr} from './ui/preferences.mjs';
import {amplitudeAtPower, nearestIndex} from './power-model.mjs';

const palette = [
  [24, 47, 82],
  [39, 87, 123],
  [27, 130, 127],
  [98, 183, 163],
  [245, 214, 134],
];

function colorFor(probability) {
  const position = probability * (palette.length - 1);
  const low = Math.min(Math.floor(position), palette.length - 2);
  const fraction = position - low;
  const rgb = palette[low].map((value, i) => Math.round(value + (palette[low + 1][i] - value) * fraction));
  return 'rgb(' + rgb.join(',') + ')';
}

function cellBoundaries(axis) {
  return [axis[0], ...axis.slice(1).map((value, i) => (axis[i] + value) / 2), axis.at(-1)];
}

function prepareCanvas(canvas) {
  const {width, height} = canvas.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const pixelsWide = Math.round(width * scale);
  const pixelsHigh = Math.round(height * scale);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  const context = canvas.getContext('2d');
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  return {context, width, height};
}

export function plotGeometry(width, height, data) {
  const left = width < 410 ? 44 : 60;
  const right = width - 18;
  const top = 31;
  const bottom = height - 46;
  const amplitudeMin = data.amplitudes[0];
  const amplitudeSpan = data.amplitudes.at(-1) - amplitudeMin;
  const sizeMin = data.sizes[0];
  const sizeSpan = data.sizes.at(-1) - sizeMin;
  return {
    left, right, top, bottom,
    x: amplitude => left + (amplitude - amplitudeMin) / amplitudeSpan * (right - left),
    y: size => bottom - (size - sizeMin) / sizeSpan * (bottom - top),
    amplitudeAt: x => amplitudeMin + (x - left) / (right - left) * amplitudeSpan,
    sizeAt: y => sizeMin + (bottom - y) / (bottom - top) * sizeSpan,
  };
}

export function cellAtPointer(canvas, data, event) {
  const box = canvas.getBoundingClientRect();
  const plot = plotGeometry(box.width, box.height, data);
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  if (x < plot.left || x > plot.right || y < plot.top || y > plot.bottom) return null;
  return {
    row: nearestIndex(data.sizes, plot.sizeAt(y)),
    column: nearestIndex(data.amplitudes, plot.amplitudeAt(x)),
  };
}

function drawPath(context, points, color, width = 1, dashed = []) {
  if (points.length < 2) return;
  context.beginPath();
  points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
  context.strokeStyle = color;
  context.lineWidth = width;
  context.setLineDash(dashed);
  context.stroke();
  context.setLineDash([]);
}

function text(context, label, x, y, {align = 'left', color = isDarkTheme() ? '#c1d5e9' : '#3a5469', size = 11, bold = false} = {}) {
  context.fillStyle = color;
  context.textBaseline = 'middle';
  context.textAlign = align;
  context.font = (bold ? '650 ' : '500 ') + size + 'px system-ui, sans-serif';
  context.fillText(label, x, y);
}

function drawCells(context, plot, data) {
  const edgesX = cellBoundaries(data.amplitudes);
  const edgesY = cellBoundaries(data.sizes);
  data.power.forEach((row, i) => {
    row.forEach((probability, j) => {
      const x = plot.x(edgesX[j]);
      const y = plot.y(edgesY[i + 1]);
      context.fillStyle = colorFor(probability);
      context.fillRect(x, y, plot.x(edgesX[j + 1]) - x + 0.8, plot.y(edgesY[i]) - y + 0.8);
    });
  });
}

function drawReferenceLines(context, plot, data) {
  for (const n of [288, 523]) {
    if (n < data.sizes[0] || n > data.sizes.at(-1)) continue;
    const y = plot.y(n);
    drawPath(context, [[plot.left, y], [plot.right, y]], '#f5ffffaa', 1, [4, 5]);
  }

  const contour = [];
  data.sizes.forEach((size, row) => {
    const amplitude = amplitudeAtPower(data.amplitudes, data.power[row]);
    if (amplitude !== null) contour.push([plot.x(amplitude), plot.y(size)]);
  });
  drawPath(context, contour, '#f3fbfb', 3.5);
  drawPath(context, contour, '#14334b', 1.8, [5, 4]);
}

function drawSelection(context, plot, data, selection) {
  const x = plot.x(data.amplitudes[selection.column]);
  const y = plot.y(data.sizes[selection.row]);
  drawPath(context, [[plot.left, y], [x, y]], '#ffffffb0', 1);
  drawPath(context, [[x, y], [x, plot.bottom]], '#ffffffb0', 1);
  context.beginPath();
  context.arc(x, y, 6, 0, 2 * Math.PI);
  context.fillStyle = '#fff';
  context.fill();
  context.lineWidth = 2;
  context.strokeStyle = '#193b4a';
  context.stroke();
}

function drawAxes(context, plot, width, height, data) {
  text(context, tr('Событий в выборке, N'), plot.left, 13);
  text(context, tr('Амплитуда первой гармоники, %'), (plot.left + plot.right) / 2, height - 10, {align: 'center'});
  const amplitudeTicks = [0, 5, 10, 15, 20, 25, 30].filter(a => a >= data.amplitudes[0] && a <= data.amplitudes.at(-1));
  for (const a of amplitudeTicks) {
    const x = plot.x(a);
    text(context, String(a), x, plot.bottom + 14, {align: 'center'});
    drawPath(context, [[x, plot.bottom], [x, plot.bottom + 4]], '#718da0');
  }
  const sizeTicks = [100, 288, 523, 800, 1000, 1200].filter(n => n >= data.sizes[0] && n <= data.sizes.at(-1));
  for (const n of sizeTicks) {
    const y = plot.y(n);
    text(context, String(n), plot.left - 7, y, {align: 'right', size: width < 410 ? 10 : 11, bold: n === 288 || n === 523});
  }
}

export function drawHeatmap(canvas, data, selection) {
  const {context, width, height} = prepareCanvas(canvas);
  if (width < 125 || height < 120) return;
  const plot = plotGeometry(width, height, data);
  context.save();
  context.beginPath();
  context.rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
  context.clip();
  drawCells(context, plot, data);
  drawReferenceLines(context, plot, data);
  context.restore();
  drawSelection(context, plot, data, selection);
  drawAxes(context, plot, width, height, data);
}
