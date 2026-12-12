import {isDarkTheme, local as L, locale} from '../ui/preferences.mjs';

export const fmt = (value, digits = 2) => value === null || !Number.isFinite(value)
  ? '—' : value.toLocaleString(locale(), {maximumFractionDigits: digits});
export const percent = value => value === null || !Number.isFinite(value) ? '—' : fmt(100 * value) + ' %';
export const pFormat = p => p === null || p === undefined ? '—' : p < .001 ? p.toExponential(2) : fmt(p, 4);

export function download(name, mime, content) {
  const blob = content instanceof Blob ? content : new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function svgNode(tag, attributes = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) if (value !== undefined) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function ink() {
  return isDarkTheme() ? {
    bg: '#15263a', text: '#edf4fb', muted: '#b3c9df', line: '#4b627b',
    colors: ['#68ddd1', '#ffc87a', '#b8a4ff', '#f695a4', '#98c4ff'],
  } : {
    bg: '#f5f8fa', text: '#173149', muted: '#4c657d', line: '#ccdbe5',
    colors: ['#00776e', '#a44b12', '#604399', '#9d3b64', '#2f5fa1'],
  };
}

function chart(target, {title, context, height = 292}, paint) {
  const width = Math.max(280, Math.min(960, target.clientWidth || 640));
  const palette = ink();
  const figure = document.createElement('figure');
  const svg = svgNode('svg', {viewBox: [0, 0, width, height].join(' '), width, height,
    role: 'img', 'aria-label': title, color: palette.text, 'font-family': 'system-ui, sans-serif', 'font-size': 11});
  svg.append(svgNode('title', {}, title));
  const add = (name, attributes, value) => {
    const node = svgNode(name, attributes, value);
    svg.append(node);
    return node;
  };
  add('rect', {width, height, rx: 5, fill: palette.bg});
  const text = (value, x, y, params = {}) => add('text', {x, y, fill: palette.muted, ...params}, value);
  text(title, 12, 21, {fill: palette.text, 'font-size': 13, 'font-weight': 680, textLength: title.length * 7 > width - 24 ? width - 24 : undefined});
  text(context, 12, 39, {'font-size': 10, textLength: context.length * 6 > width - 24 ? width - 24 : undefined});
  const l = (x1, y1, x2, y2, attributes = {}) => add('line', {x1, y1, x2, y2, stroke: palette.line, ...attributes});
  paint({svg, add, text, l, width, height, palette});
  figure.append(svg);
  const actions = document.createElement('div');
  actions.className = 'study-actions';
  const save = (format, callback) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'outline';
    button.textContent = format;
    button.setAttribute('aria-label', L('Download ', 'Скачать ') + title + ' ' + format);
    button.addEventListener('click', callback);
    actions.append(button);
  };
  const markup = () => new XMLSerializer().serializeToString(svg);
  save('SVG', () => download(target.id + '.svg', 'image/svg+xml;charset=utf-8', markup()));
  save('PNG', () => {
    const url = URL.createObjectURL(new Blob([markup()], {type: 'image/svg+xml;charset=utf-8'}));
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * 3;
      canvas.height = height * 3;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => { if (blob) download(target.id + '.png', 'image/png', blob); });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
  });
  figure.append(actions);
  target.replaceChildren(figure);
}

export function lineChart(target, config) {
  const {title, context, xs, xLabel, yLabel, series, bounds, bars = false, wrap = false} = config;
  const hasLegend = series.length > 1 || series.some(row => row.errors);
  chart(target, {title, context, height: hasLegend ? 314 : 289}, ({add, text, l, width, height, palette}) => {
    const left = 51, right = width - 14, top = 71, end = height - (hasLegend ? 63 : 50);
    const all = series.flatMap(({ys, errors}) => ys.flatMap((y, i) => y === null || !Number.isFinite(y)
      ? [] : errors?.[i] ? [y, ...errors[i]] : [y]));
    const min = bounds?.[0] ?? Math.min(0, ...all);
    const peak = all.length ? Math.max(...all) : 1;
    const max = bounds?.[1] ?? Math.max(min + .01, peak + .07 * (peak - min), peak === 0 ? 1 : 0);
    const y = number => end - (number - min) / (max - min || 1) * (end - top);
    const x = i => left + (i + .5) / Math.max(1, xs.length) * (right - left);
    text(yLabel, left, 59, {fill: palette.text});
    for (let i = 0; i <= 4; i++) {
      const value = min + i * (max - min) / 4;
      l(left, y(value), right, y(value));
      text(fmt(value, Math.abs(max - min) < .02 ? 4 : 2), left - 6, y(value) + 4, {'text-anchor': 'end'});
    }
    const stride = Math.max(1, Math.ceil(xs.length / Math.max(3, Math.floor((right - left) / 48))));
    xs.forEach((value, i) => {
      if (i % stride === 0 || i === xs.length - 1 && xs.length % stride === 0) text(value, x(i), end + 16, {'text-anchor': 'middle'});
    });
    text(xLabel, (left + right) / 2, end + 34, {'text-anchor': 'middle', fill: palette.text});
    if (!all.length) text(L('No values for this selection', 'В текущем отборе нет значений'), (left + right) / 2, (top + end) / 2,
      {'text-anchor': 'middle'});
    series.forEach(({label, ys, errors, kind}, j) => {
      const color = palette.colors[j % palette.colors.length];
      let points = [];
      const flush = () => {
        if (points.length > 1) add('polyline', {points: points.join(' '), fill: 'none', stroke: color,
          'stroke-width': 2, 'stroke-dasharray': j % 2 ? '5 3' : ''});
        points = [];
      };
      ys.forEach((value, i) => {
        if (value === null || !Number.isFinite(value)) { flush(); return; }
        const atX = x(i), atY = y(value);
        if (errors?.[i]) {
          const [low, high] = errors[i];
          const segments = [[Math.max(min, low), Math.min(max, high)]];
          if (wrap && low < min) segments.push([max + low - min, max]);
          if (wrap && high > max) segments.push([min, min + high - max]);
          for (const [from, to] of segments) {
            l(atX, y(from), atX, y(to), {stroke: color});
            for (const at of [from, to]) l(atX - 3, y(at), atX + 3, y(at), {stroke: color});
          }
        }
        let point;
        if (kind === 'bar' || bars) {
          const w = Math.max(1, .72 * (right - left) / Math.max(1, xs.length));
          point = add('rect', {x: atX - w / 2, y: Math.min(atY, y(0)), width: w,
            height: Math.max(0, Math.abs(atY - y(0))), fill: color, opacity: '.55'});
        } else {
          if (kind !== 'dots') points.push(atX + ',' + atY);
          point = add('circle', {cx: atX, cy: atY, r: xs.length > 25 ? 2 : 3.2, fill: color});
        }
        point.append(svgNode('title', {}, xs[i] + ' · ' + label + ' ' + fmt(value, 4)));
      });
      flush();
      if (hasLegend && j < 5) {
        const length = right - left;
        const at = left + (j + .5) * length / series.length;
        text(label, at, height - 11, {fill: color, 'text-anchor': 'middle', 'font-size': width < 415 ? 9 : 11});
      }
    });
  });
}

export function polarChart(target, {context, orders}) {
  chart(target, {title: L('Harmonic coefficient plane', 'Плоскость гармонических коэффициентов'), context},
    ({add, text, l, width, height, palette}) => {
      const px = width / 2, py = 159, radius = 88;
      const limit = Math.max(.1, ...orders.map(row => row.amplitude + (row.radius || 0)));
      const scale = radius / (100 * limit);
      for (const ring of [.25, .5, .75, 1]) {
        add('circle', {cx: px, cy: py, r: radius * ring, stroke: palette.line, fill: 'none'});
      }
      l(px - radius, py, px + radius, py); l(px, py - radius, px, py + radius);
      text('aₖ, %', px + radius + 5, py + 4); text('bₖ, %', px + 5, py - radius + 1);
      text(fmt(100 * limit, 1), px + radius, py + 17, {'text-anchor': 'middle'});
      orders.forEach((row, i) => {
        if (!row.n) return;
        const x = px + row.a * 100 * scale, y = py - row.b * 100 * scale;
        add('circle', {cx: x, cy: y, r: row.radius * 100 * scale, fill: palette.colors[i], 'fill-opacity': .12,
          stroke: palette.colors[i], 'stroke-width': 1, 'stroke-dasharray': i ? '4 3' : ''});
        l(px, py, x, y, {stroke: palette.colors[i], 'stroke-width': 2});
        add('circle', {cx: x, cy: y, r: 4, fill: palette.colors[i]});
        text('k = ' + row.order, px - 64 + i * 95, height - 12, {fill: palette.colors[i]});
      });
      text('ψ = kφ', width - 15, height - 12, {'text-anchor': 'end'});
    });
}

export function heatmap(target, {context, edges, cuts, getValue, describe, onSelect, colorMode, unit}) {
  const height = Math.max(285, 111 + 22 * edges.length);
  chart(target, {title: L('Energy threshold × zenith cut', 'Порог энергии × предельный зенитный угол'), context, height},
    ({add, text, width, palette}) => {
      const start = 58, span = width - start - 17, top = 66;
      const cellWidth = span / cuts.length, cellHeight = (height - top - 69) / edges.length;
      const values = edges.flatMap((_, i) => cuts.map((_, j) => getValue(i, j))).filter(Number.isFinite);
      const maximum = colorMode === 'phase' ? 360 : Math.max(1, ...values);
      function color(value) {
        if (!Number.isFinite(value)) return palette.line;
        if (colorMode === 'phase') return 'hsl(' + value + ' 63% 63%)';
        return 'hsl(173 60% ' + (92 - 57 * value / maximum) + '%)';
      }
      text(L('Energy threshold, EeV', 'Порог энергии, ЭэВ'), 12, 57);
      cuts.forEach((cut, j) => text(cut + '°', start + (j + .5) * cellWidth, top + cellHeight * edges.length + 15,
        {'text-anchor': 'middle'}));
      edges.forEach((edge, i) => {
        text(fmt(edge, 2), start - 6, top + (i + .5) * cellHeight + 4, {'text-anchor': 'end'});
        cuts.forEach((cut, j) => {
          const value = getValue(i, j);
          const label = describe(edge, cut, value);
          const group = add('g', {tabindex: 0, role: 'button', 'aria-label': label});
          group.append(svgNode('rect', {
            x: start + j * cellWidth, y: top + i * cellHeight,
            width: cellWidth - 1.5, height: cellHeight - 1.5, rx: 2, fill: color(value),
          }), svgNode('title', {}, label));
          group.addEventListener('click', () => onSelect(label));
          group.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(label); }
          });
        });
      });
      text(L('Zenith cut, °', 'Предельный зенитный угол, °'), start + span / 2, height - 38, {'text-anchor': 'middle'});
      for (let i = 0; i < 12; i++) {
        add('rect', {x: start + span / 12 * i, y: height - 26, width: span / 12 + .1,
          height: 7, fill: color(maximum * i / 11)});
      }
      text('0', start, height - 5);
      text(unit, start + span / 2, height - 5, {'text-anchor': 'middle'});
      text(fmt(maximum), start + span, height - 5, {'text-anchor': 'end'});
    });
}
