import {local, locale} from '../ui/preferences.mjs';
import {createEarthView} from './earth-view.mjs';
import {observatories, withinAcceptance} from './observatories.mjs';

export function mountEntryControls(section, canvas, redraw, onConfirm) {
  const element = id => section.querySelector('#' + id);
  const panel = element('earth-panel');
  const angle = element('entry-angle');
  const options = element('observatory-options');
  const earth = createEarthView(() => { if (!panel.hidden) redraw(); });
  const camera = {latitude: 61.7, longitude: 129.4, zoom: 1};
  let selected = observatories[0];
  let drag = null;

  function update() {
    const format = new Intl.NumberFormat(locale(), {maximumFractionDigits: 2});
    const zenith = Number(angle.value);
    const inside = withinAcceptance(selected, zenith);
    for (const [i, button] of [...options.children].entries()) {
      const site = observatories[i];
      button.firstChild.textContent = local(...site.short);
      button.lastChild.textContent = format.format(site.count) + local(' stations', ' ст.') + ' · ~' +
        format.format(site.area) + ' ' + local('km²', 'км²');
      button.setAttribute('aria-pressed', String(site === selected));
    }
    element('site-summary').textContent = [
      local(...selected.name), local(...selected.region),
      local(...selected.technology), local(...selected.layout),
      local('Altitude ', 'Высота ') + format.format(1000 * selected.altitude) + local(' m', ' м'),
      local('Configuration ', 'Конфигурация ') + selected.year,
    ].join(' · ');
    element('site-source').href = selected.source;
    element('entry-angle-value').value = zenith + '°';
    const state = element('acceptance-state');
    state.toggleAttribute('data-outside', !inside);
    state.textContent = inside
      ? local('Within the modelled zenith cut ', 'В пределах модельного зенитного отбора ') + 'θ ≤ ' + selected.zenith + '°.'
      : local('Outside the zenith cut. Stations will not trigger in this model.',
        'Угол вне отбора. В этой модели станций, прошедших отбор, не будет.') + ' θ > ' + selected.zenith + '°.';
    options.setAttribute('aria-label', local('Observatories', 'Установки'));
    element('earth-zoom-in').setAttribute('aria-label', local('Zoom in on Earth', 'Приблизить Землю'));
    element('earth-zoom-out').setAttribute('aria-label', local('Zoom out from Earth', 'Отдалить Землю'));
    element('earth-zoom-out').disabled = camera.zoom <= .75;
    element('earth-zoom-in').disabled = camera.zoom >= 1.24;
  }

  function center(overhead = false) {
    camera.latitude = overhead ? selected.latitude : selected.latitude * .72;
    camera.longitude = overhead ? selected.longitude : selected.longitude - 38;
  }

  function choose(site, recenter) {
    selected = site;
    if (recenter) center();
    update();
    redraw();
  }

  for (const site of observatories) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scene-button';
    button.dataset.observatory = site.id;
    button.append(document.createTextNode(''), document.createElement('span'));
    button.addEventListener('click', () => choose(site, true));
    options.append(button);
  }

  function zoom(change) {
    camera.zoom = Math.max(.75, Math.min(1.24, camera.zoom + change));
    update();
    redraw();
  }

  function rotate(dx, dy) {
    camera.longitude = ((camera.longitude + dx + 540) % 360) - 180;
    camera.latitude = Math.max(-89, Math.min(89, camera.latitude + dy));
    redraw();
  }

  element('earth-zoom-in').addEventListener('click', () => zoom(.14));
  element('earth-zoom-out').addEventListener('click', () => zoom(-.14));
  function lookDown() {
    center(true);
    redraw();
  }
  element('earth-center').addEventListener('click', lookDown);
  angle.addEventListener('input', () => { update(); redraw(); });
  element('commit-observatory').addEventListener('click', () => onConfirm(selected, Number(angle.value)));

  canvas.addEventListener('pointerdown', event => {
    if (panel.hidden || !event.isPrimary || event.button !== 0) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, moved: false};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (panel.hidden || drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag = {id: drag.id, x: event.clientX, y: event.clientY, moved: true};
    rotate(-dx * .49, dy * .49);
  });
  canvas.addEventListener('pointerup', event => {
    if (panel.hidden || drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      const box = canvas.getBoundingClientRect();
      const site = earth.siteAt(event.clientX - box.left, event.clientY - box.top);
      if (site) choose(site, false);
    }
    drag = null;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', event => {
    if (panel.hidden) return;
    const moves = {ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12]};
    if (moves[event.key]) rotate(...moves[event.key]);
    else if (['+', '='].includes(event.key)) zoom(.14);
    else if (event.key === '-') zoom(-.14);
    else if (event.key === 'Home') lookDown();
    else return;
    event.preventDefault();
  });

  return {
    prepare(zenith, site) {
      selected = site || selected;
      angle.value = zenith;
      camera.zoom = 1;
      center();
      update();
    },
    show(active) {
      panel.hidden = !active;
      canvas.classList.toggle('earth-orbit', active);
      if (active) canvas.tabIndex = 0;
      else canvas.removeAttribute('tabindex');
      if (active) update();
    },
    draw(frame) { earth.draw(frame, camera, selected, Number(angle.value)); },
  };
}
