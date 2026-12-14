import { randomGenerator } from '../random.mjs';
import { geographicBasis, dot3, acceptanceRim } from '../particle/observatories.mjs';
import { local } from '../ui/preferences.mjs';
import { t } from './controls.mjs';
export function line(ctx, points, color, width = 1, dash = []) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}
export function circle(c, x, y, r, color, outline = false) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (outline) {
    c.strokeStyle = color;
    c.lineWidth = 1.2;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
export function label(c, text, x, y, color = '#dbeaff', align = 'center', size = 13) {
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = `550 ${size}px system-ui`;
  c.lineWidth = 3;
  c.strokeStyle = '#050e1fcc';
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  circle(c, x, y, r, g);
}
const image = globalThis.Image ? new Image() : {},
  surface = globalThis.document?.createElement('canvas'),
  g = surface?.getContext('2d');
let texture, cacheKey;
image.onload = () => {
  surface.width = image.width;
  surface.height = image.height;
  g.drawImage(image, 0, 0);
  texture = g.getImageData(0, 0, image.width, image.height).data;
  window.dispatchEvent(new Event('globe'));
};
image.src = new URL('../../assets/earth-day.jpg', import.meta.url);
function renderGlobe(basis, n) {
  surface.width = surface.height = n;
  const frame = g.createImageData(n, n),
    d = frame.data;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * 2) / n - 1,
        y = 1 - ((j + 0.5) * 2) / n,
        q = 1 - x * x - y * y;
      if (q < 0) continue;
      const z = Math.sqrt(q),
        v = basis.up.map((u, k) => x * basis.east[k] + y * basis.north[k] + z * u);
      const lat = Math.asin(Math.min(1, Math.max(-1, v[2]))),
        lon = Math.atan2(v[1], v[0]);
      const a = Math.min(image.width - 1, Math.floor((0.5 + lon / (2 * Math.PI)) * image.width)),
        b = Math.min(image.height - 1, Math.floor((0.5 - lat / Math.PI) * image.height));
      const src = 4 * (b * image.width + a),
        dst = 4 * (j * n + i),
        sun = Math.max(0, Math.min(1, -0.72 * x + 0.64 * y + 0.26 * z)),
        light = 0.105 + sun,
        edge = (1 - z) ** 3.6;
      const rgb = [0.92, 0.98, 1.14];
      for (let k = 0; k < 3; k++)
        d[dst + k] =
          (texture[src + k] * rgb[k] + [2, 16, 36][k]) * light +
          [3, 9, 21][k] +
          (edge * (0.5 + sun) + 0.12 * (1 - z)) * [55, 159, 255][k];
      d[dst + 3] = 255;
    }
  g.putImageData(frame, 0, 0);
}
let sky, skyKey;
function stars(c, w, h, lite) {
  const k = [w, h, lite].join();
  if (k !== skyKey) {
    skyKey = k;
    sky = document.createElement('canvas');
    sky.width = w;
    sky.height = h;
    const s = sky.getContext('2d'),
      rng = randomGenerator(673);
    s.fillStyle = '#030814';
    s.fillRect(0, 0, w, h);
    glow(s, w * 0.6, h * 0.9, w * 0.75, '#103366a1');
    for (let i = 0; i < (lite ? 3 : 80); i++) {
      const a = rng();
      glow(
        s,
        w * a,
        h * (0.92 - a * 0.92 + 0.3 * (rng() - 0.5)),
        w * (0.04 + rng() * 0.16),
        i % 3 ? '#3254a212' : '#61407a18'
      );
    }
    for (let i = 0; i < (w * h) / (lite ? 700 : 153); i++) {
      const x = rng() * w,
        y = rng() * h,
        r = rng() ** 8;
      if (r > 0.94) glow(s, x, y, 6, '#7dbbff6b');
      circle(s, x, y, 0.25 + 0.85 * r, r > 0.5 ? '#dbedffd4' : '#c3d7ff77');
    }
  }
  c.drawImage(sky, 0, 0, w, h);
}
export function globe(
  { ctx: c, width: w, height: h },
  cam,
  sites,
  active,
  hero = false,
  p = 0.65,
  direction = null
) {
  const lite = cam.lite,
    basis = geographicBasis(cam.lat, cam.lon),
    n = lite ? 212 : Math.min(920, Math.ceil(Math.min(w, h) * 1.5));
  const cx = w * (hero ? 0.74 : 0.5),
    cy = h * (hero ? 0.68 : 0.53),
    r = Math.min(w * (hero ? 0.328 : 0.4), h * (hero ? 0.48 : 0.36)) * cam.zoom;
  const xy = (v) => [cx + r * dot3(v, basis.east), cy - r * dot3(v, basis.north), dot3(v, basis.up)];
  const key = [cam.lat, cam.lon, n].join();
  stars(c, w, h, lite);
  const glow = c.createRadialGradient(cx, cy, r * 0.95, cx, cy, r * 1.35);
  glow.addColorStop(0, '#7be2ff');
  glow.addColorStop(0.15, '#2087ff75');
  glow.addColorStop(0.38, '#1c6fff28');
  glow.addColorStop(1, '#174bd000');
  circle(c, cx, cy, r * 1.35, glow);
  if (texture) {
    if (cacheKey !== key) {
      renderGlobe(basis, n);
      cacheKey = key;
    }
    c.drawImage(surface, cx - r, cy - r, 2 * r, 2 * r);
  } else circle(c, cx, cy, r, '#123254');
  circle(c, cx, cy, r, '#8bdcffbf', true);
  const hits = [];
  for (const site of sites) {
    const { up } = geographicBasis(site.latitude, site.longitude),
      pos = xy(up),
      [x, y, z] = pos;
    if (z < 0) continue;
    const main = site.id === active.id,
      color = main ? '#62ffe2' : '#b2d8ff';
    if (!hero) {
      const rim = acceptanceRim(site, Math.min(0.16, 0.42 / Math.tan((site.zenith * Math.PI) / 180))).map(xy);
      line(c, [...rim, rim[0]], color);
      c.fillStyle = color + '28';
      c.fill();
      rim.filter((_, i) => !(i % 8)).forEach((v) => line(c, [v, pos], color + '90'));
    }
    if (main && direction) {
      const end = xy(up.map((u, i) => u + direction[i] * 1.3));
      line(c, [end, pos], '#ffc981', 2.4, [6, 4]);
      circle(c, ...end.slice(0, 2), 4, '#ffe7bc');
    }
    if (main && hero) {
      const start = [w * 0.055, h * 0.32],
        curve = Array.from({ length: 121 }, (_, i) => {
          const a = i / 120;
          return [start[0] * (1 - a) + x * a, start[1] * (1 - a) + y * a - 4 * a * (1 - a) * h * 0.068];
        });
      line(c, curve, '#ffb258a6', 1.5, [5, 6]);
      const part = curve.slice(0, 1 + Math.round(120 * p)),
        [xx, yy] = part.at(-1);
      c.save();
      c.shadowBlur = 14;
      c.shadowColor = '#ff9933';
      line(c, part, '#ffad4890', 5);
      line(c, part, '#ffdf95', 2);
      circle(c, xx, yy, 5, '#fff7dd');
      c.restore();
      circle(c, xx, yy, 10, '#ffce83', true);
      label(c, cam.symbol, xx, yy - 22, '#ffdda0');
    }
    hits.push({ x, y, site });
    circle(c, x, y, 12, color + '40');
    circle(c, x, y, 8, color, true);
    circle(c, x, y, 4, color);
    const text = local(...site.short),
      tx = Math.max(64, Math.min(w - 65, x)),
      ty = y > h * 0.75 ? y - 24 : y + 26;
    label(c, text, tx, ty, '#ecffff', 'center', 14);
  }
  if (!hits.length) label(c, t('Rotate to locate the array|Поверните Землю к установке'), w / 2, h * 0.85);
  return hits;
}
