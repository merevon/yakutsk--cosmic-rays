import { onLanguageChange, onThemeChange } from '../ui/preferences.mjs';
import { canvasContext } from '../particle/views.mjs';
import { S, t, $, schema, esc, valid, icon, btn, help, modal, notify, download, table } from './controls.mjs';
import journey from './journey.mjs';
import sites from './sites.mjs';
import sky from './sky.mjs';
import shower from './shower.mjs';
import population from './population.mjs';
import fit from './fit.mjs';
import field from './field.mjs';
import learn from './learn.mjs';
import sources from './sources.mjs';
const pages = { journey, sources, sites, sky, shower, population, fit, field, learn };
const links = { 'classic.html#rayleigh': 'Anisotropy|Анизотропия', 'research/': 'Results|Результаты' };
const initial = { ...S };
let current,
  route,
  observer = new ResizeObserver(paint);
function paint() {
  if (!$('plot')) return;
  const frame = canvasContext($('plot'));
  if (frame) {
    frame.ctx.fillStyle = '#040916';
    frame.ctx.fillRect(0, 0, frame.width, frame.height);
    current?.draw?.(frame);
  }
}
function render() {
  const adv = $('advanced')?.open,
    focus = document.activeElement?.id;
  current?.stop?.();
  observer.disconnect();
  const key = location.hash.slice(1).split('?')[0];
  if (
    [
      'particle',
      'sensitivity',
      'catalogue',
      'rayleigh',
      'methodology',
      'about',
      'results',
      'harmonic-panel',
    ].includes(key)
  ) {
    location.replace('classic.html' + location.search + location.hash);
    return;
  }
  const last = route;
  route = Object.hasOwn(pages, key) ? key : 'journey';
  const mod = pages[route];
  $('lab').dataset.section = route;
  $('mode').innerHTML = ['Explore|Обзор', 'Research|Анализ']
    .map(
      (l, i) =>
        `<button data-do="mode${i}" aria-pressed="${Boolean(S.research) === Boolean(i)}">${t(l)}</button>`
    )
    .join('');
  $('tabs').innerHTML =
    Object.entries(pages)
      .map(
        ([k, p]) =>
          `<a href="#${k}" ${k === route ? 'aria-current="page"' : ''}>${icon(k)}${t(p.nav || p.title)}</a>`
      )
      .join('') +
    Object.entries(links)
      .map(([url, l]) => `<a href="${url}">${t(l)} ${icon('external')}</a>`)
      .join('');
  const a = $('tabs').querySelector('[aria-current]');
  $('tabs').scrollLeft = Math.max(0, a.offsetLeft - a.offsetWidth - 60);
  $('title').textContent = t(mod.title);
  $('subtitle').textContent = t(mod.desc);
  $('actions').innerHTML = btn('save', 'Save|Сохранить', 'save') + btn('export', 'Export|Экспорт', 'export');
  for (const id of ['stage', 'read', 'middle', 'controls', 'extra']) $(id).replaceChildren();
  current = mod.mount({ paint, render });
  $('controls').insertAdjacentHTML(
    'beforeend',
    `<small>${t(mod.level || 'Educational approximation|Учебное приближение')}</small>`
  );
  $('controls')
    .querySelectorAll('[data-param]')
    .forEach((el) => {
      el.title = help(el.dataset.param);
    });
  if ($('advanced') && last === route && adv !== undefined && focus !== 'mode')
    $('advanced').open = adv || !!S.research;

  document.querySelector('footer').innerHTML =
    `<span>${t('Independent research project|Независимый исследовательский проект')} · ${t('Model data|Модельные данные')}</span><a href="guide/">${t('Guide|Руководство')}</a><a href="classic.html#catalogue">${t('Catalogue|Каталог')}</a><a href="classic.html">${t('Original simulator|Исходный симулятор')}</a><a href="classic.html#about">${t('About|О проекте')}</a><a href="docs/REFERENCES.md">${t('References|Литература')}</a><a href="https://github.com/merevon/yakutsk--cosmic-rays">GitHub ↗</a>`;
  if ($('plot')) {
    observer.observe($('plot'));
    paint();
  }
  if (last !== route) window.scrollTo(0, 0);
  else if (focus) $(focus)?.focus({ preventScroll: true });
}
window.addEventListener('globe', paint);
window.addEventListener('hashchange', render);
onLanguageChange(render);
onThemeChange(render);
document.addEventListener('change', (ev) => {
  const el = ev.target,
    k = el.dataset.param;
  if (!k) return;
  const v = el.type === 'number' ? el.valueAsNumber : el.value;
  if (!valid(k, v) || (k === 'z' && v > S.a) || (k === 'a' && v < S.z)) {
    el.value = S[k];
    notify('Check the range and A ≥ Z.|Проверьте диапазон и A ≥ Z.');
    return;
  }
  current?.before?.(k, v);
  S[k] = v;
  render();
});
let start;
document.addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'plot') return;
  start = { x: e.clientX, y: e.clientY, moved: false };
  e.target.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (!start || e.target.id !== 'plot') return;
  const dx = e.clientX - start.x,
    dy = e.clientY - start.y;
  if (start.moved || Math.hypot(dx, dy) > 3) {
    start = { x: e.clientX, y: e.clientY, moved: true };
    current.drag?.(dx, dy);
  }
});
document.addEventListener('pointercancel', () => (start = null));
document.addEventListener('pointerup', (e) => {
  if (!start) return;
  const click = !start.moved;
  start = null;
  if (click && e.target.id === 'plot') current.click?.(e.offsetX, e.offsetY);
});
document.addEventListener('keydown', (e) => {
  if (e.target.id !== 'plot') return;
  const delta = { ArrowLeft: [20, 0], ArrowRight: [-20, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key];
  if (delta) {
    e.preventDefault();
    current.drag?.(...delta);
  }
  if (e.key === 'Enter') current.click?.(e.target.clientWidth / 2, e.target.clientHeight / 2);
  if ('+-'.includes(e.key)) current.act?.(e.key === '+' ? 'plus' : 'minus');
});
const storage = 'cosmic-lab-v2';
function snapshot(shared = false) {
  const params = Object.fromEntries(
    Object.keys(schema)
      .filter((k) => !shared || schema[k].options !== 'text')
      .map((k) => [k, S[k]])
  );
  return {
    version: 2,
    route,
    params,
    source: 'simulation',
    research: !!S.research,
    view: current?.view?.(),
    ...(!shared
      ? {
          results: Array.from($('read').querySelectorAll('.metric')).map((el) => [
            el.firstChild.textContent,
            el.lastChild.textContent,
          ]),
        }
      : {}),
  };
}
function restore(v) {
  if (
    Object.getPrototypeOf(v?.params || {}) !== Object.prototype ||
    v?.version !== 2 ||
    v.source !== 'simulation' ||
    !Object.hasOwn(pages, v.route) ||
    !v.params ||
    Object.entries(v.params).some(([k, x]) => !Object.hasOwn(schema, k) || !valid(k, x)) ||
    { ...initial, ...v.params }.z > { ...initial, ...v.params }.a
  )
    throw Error();
  Object.assign(S, initial, v.params, { research: !!v.research });
  if (v.route === 'journey') journey.resume(v.view);
  $('dialog').close();
  if (location.hash !== '#' + v.route) location.hash = v.route;
  else render();
}
function saved() {
  try {
    return JSON.parse(localStorage.getItem(storage) || '[]').filter(
      (v) => Object.hasOwn(pages, v?.route) && v.params
    );
  } catch {
    return [];
  }
}
function saveMenu() {
  const list = saved();
  modal(
    'Local experiments|Локальные эксперименты',
    btn('store', 'Save current scenario|Сохранить текущий сценарий', 'save', 'primary') +
      (list.length
        ? table(
            ['№', 'Experiment|Опыт', 'E · EeV', 'Seed', ''],
            list.map((v, i) => [
              i + 1,
              esc(t(pages[v.route].title)),
              esc(v.params.energy),
              esc(v.params.seed),
              btn('load' + i, 'Open|Открыть'),
            ])
          )
        : '') +
      (list.length > 1
        ? table(
            ['Δ', ...list.map((_, i) => String(i + 1))],
            [
              ...Object.keys(schema)
                .filter((k) => schema[k].options !== 'text' && new Set(list.map((v) => v.params[k])).size > 1)
                .map((k) => [esc(t(schema[k].label)), ...list.map((v) => esc(v.params[k]))]),
              ...Array.from(new Set(list.flatMap((v) => (v.results || []).map((r) => r[0])))).map((k) => [
                esc(k),
                ...list.map((v) => esc((v.results || []).find((r) => r[0] === k)?.[1] ?? '—')),
              ]),
            ]
          )
        : '') +
      '<small>' +
      t(
        'Three most recent runs. Custom text fields are local and excluded from links.|Три последних опыта. Текстовые поля хранятся локально и исключены из ссылок.'
      ) +
      '</small><label>' +
      t('Import JSON|Импорт JSON') +
      ' <input id="import" type="file" accept=".json"></label>'
  );
  $('import').onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (file.size > 100000) throw Error();
      restore(JSON.parse(await file.text()));
    } catch {
      notify('Invalid simulation file|Некорректный файл модели');
    }
  };
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  const k = b.dataset.do,
    h = b.dataset.help;
  if (h) {
    modal(schema[h].label, help(h));
    return;
  }
  if (!k) return;
  if (k === 'close') $('dialog').close();
  else if (k.startsWith('mode')) {
    S.research = k === 'mode1';
    if ($('advanced')) $('advanced').open = S.research;
    render();
  } else if (k === 'save') saveMenu();
  else if (k === 'store') {
    try {
      localStorage.setItem(storage, JSON.stringify([snapshot(), ...saved()].slice(0, 3)));
      saveMenu();
    } catch {
      notify('Use JSON export|Используйте экспорт JSON');
    }
  } else if (k.startsWith('load')) restore(saved()[+k.slice(4)]);
  else if (k === 'svg') {
    const graph = document.querySelector('svg.chart');
    if (graph) download(route + '.svg', new XMLSerializer().serializeToString(graph), 'image/svg+xml');
    else {
      const p = $('plot');
      download(
        route + '.svg',
        `<svg xmlns="http://www.w3.org/2000/svg" width="${p.width}" height="${p.height}"><image width="100%" height="100%" href="${p.toDataURL()}"/></svg>`,
        'image/svg+xml'
      );
    }
  } else if (k === 'html') {
    const body = [
      $('title').textContent,
      $('subtitle').textContent,
      $('read').innerText,
      $('middle').innerText,
      $('extra').innerText,
      JSON.stringify(snapshot(), null, 2),
    ].map((text) => '<pre>' + esc(text) + '</pre>');
    body.splice(2, 0, '<img alt="Simulation" src="' + $('plot').toDataURL() + '">');
    download(
      'report.html',
      '<!doctype html><meta charset="utf-8"><title>Cosmic Ray Observatory Lab</title><style>body{max-width:980px;margin:auto}pre{white-space:pre-wrap;font:16px/1.5 system-ui}img{max-width:100%;background:#040916}</style><h1>Cosmic Ray Observatory Lab</h1>' +
        body.join(''),
      'text/html'
    );
  } else if (k === 'export')
    modal(
      'Export simulation|Экспорт модели',
      btn('json', 'Parameters · JSON|Параметры · JSON') +
        btn('csv', 'Results · CSV|Результаты · CSV') +
        btn('png', 'Plot · PNG|График · PNG') +
        btn(
          'svg',
          document.querySelector('svg.chart')
            ? 'Chart · SVG|Диаграмма · SVG'
            : 'Canvas · SVG + PNG|Холст · SVG + PNG'
        ) +
        btn('html', 'Local report · HTML|Локальный отчёт · HTML') +
        btn('link', 'Share parameters|Ссылка на параметры') +
        btn('report', 'Print report / PDF|Печать отчёта / PDF')
    );
  else if (k === 'json') download('experiment.json', JSON.stringify(snapshot(), null, 2), 'application/json');
  else if (k === 'csv') {
    const data = current.data();
    if (!data.length) {
      modal('Results|Результаты', t('Run the experiment first|Сначала запустите расчёт'));
      return;
    }
    download(route + '.csv', data.map((row) => row.join(',')).join('\n'), 'text/csv');
  } else if (k === 'png') $('plot').toBlob((blob) => download(route + '.png', blob));
  else if (k === 'link') {
    if (
      (route === 'population' && [S.mix, S.spectrum, S.skyModel].includes('custom')) ||
      (route === 'fit' && S.layout === 'custom')
    ) {
      modal(
        'Local only|Только локально',
        t(
          'Custom lists cannot be shared by URL. Use a private JSON export.|Свои списки не передаются по ссылке. Используйте локальный экспорт JSON.'
        )
      );
      return;
    }
    const url =
      location.href.split('#')[0] +
      '#' +
      route +
      '?model=' +
      encodeURIComponent(JSON.stringify(snapshot(true)));
    modal('Model parameters only|Только параметры модели', '<textarea readonly>' + esc(url) + '</textarea>');
    $('dialog').querySelector('textarea').select();
  } else if (k === 'report') {
    $('dialog').close();
    window.print();
  } else current.act?.(k);
});
const model = new URLSearchParams(location.hash.split('?')[1]).get('model');
if (model) {
  try {
    const state = JSON.parse(model);
    history.replaceState(null, '', location.pathname + location.search + '#' + routeName());
    restore(state);
  } catch {
    notify('Invalid link|Некорректная ссылка');
    render();
  }
} else render();
function routeName() {
  return location.hash.slice(1).split('?')[0];
}
