import {local} from '../ui/preferences.mjs';
import {acceptanceRim, dot3, entryDirection, geographicBasis, observatories, withinAcceptance} from './observatories.mjs';

const pixels = 300;
const textureSize = 1024;
const textureHeight = 512;

function stroke(ctx, points, color, width = 1) {
  if (points.length < 2) return;
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function surfacePixels() {
  const values = [];
  for (let j = 0; j < pixels; j++) {
    for (let i = 0; i < pixels; i++) {
      const x = 2 * (i + .5) / pixels - 1;
      const y = 1 - 2 * (j + .5) / pixels;
      if (x * x + y * y > 1) continue;
      const z = Math.sqrt(1 - x * x - y * y);
      const light = .51 + .49 * Math.max(0, -.5 * x + .56 * y + .66 * z);
      values.push({x, y, z, light, index: 4 * (j * pixels + i)});
    }
  }
  return values;
}

export function createEarthView(onTextureReady) {
  const image = new Image();
  const surface = document.createElement('canvas');
  surface.width = surface.height = pixels;
  const surfaceContext = surface.getContext('2d');
  const texture = document.createElement('canvas');
  texture.width = textureSize;
  texture.height = textureHeight;
  const screenPixels = surfacePixels();
  let coast = null;
  let previousBasis;
  let visibleSites = [];

  image.addEventListener('load', () => {
    const tc = texture.getContext('2d');
    tc.drawImage(image, 0, 0);
    coast = tc.getImageData(0, 0, textureSize, textureHeight).data;
    previousBasis = null;
    onTextureReady();
  });
  image.src = new URL('../../assets/earth-land.png', import.meta.url);

  function earthTexture({up, east, north}, key) {
    if (key === previousBasis) return surface;
    const frame = surfaceContext.createImageData(pixels, pixels);
    for (const {x, y, z, light, index} of screenPixels) {
      const gx = x * east[0] + y * north[0] + z * up[0];
      const gy = x * east[1] + y * north[1] + z * up[1];
      const gz = x * east[2] + y * north[2] + z * up[2];
      const row = Math.min(textureHeight - 1, Math.floor((.5 - Math.asin(Math.max(-1, Math.min(1, gz))) / Math.PI) * textureHeight));
      const col = Math.min(textureSize - 1, Math.floor((.5 + Math.atan2(gy, gx) / (2 * Math.PI)) * textureSize));
      const land = coast && coast[4 * (row * textureSize + col)] > 127;
      const polar = Math.max(0, (Math.abs(gz) - .85) * 4);
      const color = land ? [47 + 75 * polar, 107 + 51 * polar, 91 + 83 * polar] : [15, 58, 105];
      const rim = (1 - z) ** 3;
      frame.data[index] = color[0] * light + 18 * rim;
      frame.data[index + 1] = color[1] * light + 49 * rim;
      frame.data[index + 2] = color[2] * light + 77 * rim;
      frame.data[index + 3] = 255;
    }
    surfaceContext.putImageData(frame, 0, 0);
    previousBasis = key;
    return surface;
  }

  function draw({ctx, width, height}, camera, selected, zenith) {
    const cx = width / 2, cy = height * .53;
    const radius = Math.min(width, height) * .355 * camera.zoom;
    const basis = geographicBasis(camera.latitude, camera.longitude);
    const project = p => [cx + radius * dot3(p, basis.east), cy - radius * dot3(p, basis.north), dot3(p, basis.up)];
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0f1d33');
    bg.addColorStop(1, '#080f1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 80; i++) {
      disc(ctx, ((i * 193.7) % 409) / 409 * width, ((i * 101.9) % 293) / 293 * height,
        i % 7 === 0 ? 1 : .55, i % 7 === 0 ? '#99b9d778' : '#5280a748');
    }
    const halo = ctx.createRadialGradient(cx, cy, radius * .9, cx, cy, radius * 1.18);
    halo.addColorStop(0, '#305d9e');
    halo.addColorStop(.4, '#38a8dd55');
    halo.addColorStop(1, '#3f9fcd00');
    disc(ctx, cx, cy, radius * 1.18, halo);
    ctx.drawImage(earthTexture(basis, camera.latitude + ':' + camera.longitude), cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.strokeStyle = '#9ccef185';
    ctx.stroke();

    visibleSites = [];
    for (const site of observatories) {
      const {up} = geographicBasis(site.latitude, site.longitude);
      const marker = project(up);
      if (marker[2] < 0) continue;
      visibleSites.push({site, marker});
      const active = site.id === selected.id;
      const rim = acceptanceRim(site, active ? .16 : .105).map(project);
      const color = active ? '#86eee1' : '#8dbce3';
      ctx.beginPath();
      rim.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = active ? '#76eedb26' : '#8dbce312';
      ctx.fill();
      stroke(ctx, [...rim, rim[0]], color, active ? 1.5 : .8);
      for (let i = 0; i < rim.length; i += 12) stroke(ctx, [marker, rim[i]], color, .8);
      if (active) {
        const direction = entryDirection(site, zenith);
        const point = project(up.map((value, i) => value + .48 * direction[i]));
        const lineColor = withinAcceptance(site, zenith) ? '#ffd486' : '#ffa6a1';
        ctx.setLineDash([5, 4]);
        stroke(ctx, [point, marker], lineColor, 2);
        ctx.setLineDash([]);
        disc(ctx, point[0], point[1], 9, lineColor + '39');
        disc(ctx, point[0], point[1], 3.8, lineColor);
      }
    }

    ctx.font = '650 12px system-ui, sans-serif';
    for (const {site, marker: [x, y]} of visibleSites) {
      const active = site.id === selected.id;
      disc(ctx, x, y, active ? 6.5 : 4.5, '#071827');
      disc(ctx, x, y, active ? 4.4 : 3.2, active ? '#96ffea' : '#a9d2fa');
      const name = local(...site.short);
      const w = ctx.measureText(name).width + 13;
      const start = Math.min(width - w - 5, Math.max(5, active ? x - w / 2 : x + 10));
      const baseline = active ? y + 22 : y + 4;
      ctx.fillStyle = '#0b1c2fe8';
      ctx.fillRect(start, baseline - 14, w, 20);
      ctx.fillStyle = '#e9f5ff';
      ctx.fillText(name, start + 6, baseline);
    }
  }

  function siteAt(x, y) {
    return visibleSites.find(({marker}) => Math.hypot(x - marker[0], y - marker[1]) <= 18)?.site;
  }

  return {draw, siteAt};
}
