import {
  $,
  S,
  btn,
  canvas,
  define,
  deg,
  fields,
  icon,
  note,
  num,
  pair,
  stats,
  t,
  table,
} from './controls.mjs';
import { equatorialToGalactic } from '../sky/coordinates.mjs';
import { galacticFrame } from './epoch.mjs';
import { circle, label, line } from './render.mjs';
import { atnfPaper, hillasPaper, sources } from './source-catalogue.mjs';
import { diagonal, eeVPerMicrogaussKpc, hillas } from './hillas.mjs';
import { sourceViews, spectrumFields, spectrumView } from './spectrum-view.mjs';
import journey from './journey.mjs';

const customName = 'Hypothetical source|Гипотетический источник';
define({
  astroSource: [
    'm82',
    'Object|Объект',
    'Published coordinates and distance, or a hypothetical object.|Опубликованные координаты и расстояние либо гипотетический объект.',
    { ...Object.fromEntries(Object.entries(sources).map(([id, s]) => [id, s.name])), custom: customName },
  ],
  customSourceRa: [
    125,
    'RA J2000 · °',
    'Right ascension of the hypothetical source.|Прямое восхождение гипотетического источника.',
    0,
    360,
  ],
  customSourceDec: [
    45,
    'Dec J2000 · °',
    'Declination of the hypothetical source.|Склонение гипотетического источника.',
    -90,
    90,
  ],
  customSourceKpc: [
    1000,
    'Distance · kpc|Расстояние · кпк',
    'Distance used when transferring the source to the flight.|Расстояние при переносе источника в модель полёта.',
    0.000001,
    500000,
  ],
  hillasField: [
    100,
    'Field B · μG|Поле B · мкГс',
    'Characteristic field perpendicular to the orbit.|Характерное поле, перпендикулярное движению.',
    0.000001,
    1e15,
  ],
  hillasRadius: [
    1,
    'Region size R · kpc|Размер области R · кпк',
    'Characteristic size of the acceleration zone.|Характерный размер области ускорения.',
    1e-16,
    1000,
  ],
  hillasCharge: [
    1,
    'Charge Z|Заряд Z',
    'Nuclear charge in elementary charges.|Заряд ядра в единицах элементарного заряда.',
    1,
    118,
    1,
  ],
  hillasBeta: [
    0.1,
    'Process speed β = v/c|Скорость процесса β = v/c',
    'Here β describes the accelerator, such as a shock.|Здесь β характеризует ускоритель, например скорость ударной волны.',
    0.0001,
    1,
  ],
  hillasEnergy: [
    50,
    'Test energy · EeV|Проверяемая энергия · ЭэВ',
    'Compare this energy with the confinement and acceleration scales.|Сравнить эту энергию с оценками удержания и ускорения.',
    0.000001,
    1000,
  ],
});

const modelLevel = 'Level 1 · analytical model|Уровень 1 · аналитическая модель';
const scenarioNote =
  'B, R and β are scenario inputs for any object. The Hillas estimate assumes an ultrarelativistic nucleus. Geometric confinement is required for this type of acceleration. Reaching the estimated energy also depends on the acceleration time and losses.|B, R и β задаются пользователем для любого объекта. Оценка Хилласа предполагает ультрарелятивистское ядро. Для такого ускорения необходимо удержание частицы. Достижимая энергия также зависит от времени ускорения и потерь.';
const tickLabel = (exponent) =>
  '10' + String(exponent).replace(/./g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]);
const chartColors = { confinement: '#ffbf78', acceleration: '#5ce3ca', point: '#f1f6fc' };

function getSource() {
  if (S.astroSource !== 'custom') return sources[S.astroSource];
  return {
    name: t(customName),
    ra: S.customSourceRa,
    dec: S.customSourceDec,
    distanceKpc: S.customSourceKpc,
  };
}

function quantity(value) {
  return value >= 0.001 && value < 1e5 ? num(value, 3) : value.toExponential(3);
}

function distance(value) {
  return value >= 1000 ? num(value / 1000, 3) + t(' Mpc| Мпк') : quantity(value) + t(' kpc| кпк');
}

const galactic = (source) => equatorialToGalactic({ longitude: source.ra, latitude: source.dec });

function drawHillas({ ctx, width, height }, scenario) {
  const x = Math.log10(scenario.radius);
  const y = Math.log10(scenario.field);
  const bound = Math.log10(scenario.energy / (eeVPerMicrogaussKpc * scenario.charge));
  const betaBound = bound - Math.log10(scenario.beta);
  const xmin = Math.floor(x) - 2;
  const xmax = Math.ceil(x) + 2;
  const ymin = Math.floor(Math.min(bound - x, y)) - 1;
  const ymax = Math.ceil(Math.max(betaBound - x, y)) + 1;
  const left = 57,
    right = width - 18,
    top = 51,
    bottom = height - 57;
  const px = (value) => left + ((value - xmin) / (xmax - xmin)) * (right - left);
  const py = (value) => bottom - ((value - ymin) / (ymax - ymin)) * (bottom - top);
  ctx.fillStyle = '#091524';
  ctx.fillRect(0, 0, width, height);
  label(ctx, t('Hillas diagram|Диаграмма Хилласа'), 16, 22, '#eff5ff', 'left', 16);
  label(ctx, t('B, μG|B, мкГс'), left - 12, 39, '#a3b4ca', 'right', 11);

  const yStep = Math.max(1, Math.ceil((ymax - ymin) / 6));
  for (let tick = Math.ceil(ymin / yStep) * yStep; tick <= ymax; tick += yStep) {
    line(
      ctx,
      [
        [left, py(tick)],
        [right, py(tick)],
      ],
      '#2b3c52'
    );
    label(ctx, tickLabel(tick), left - 7, py(tick), '#bccee1', 'right', 11);
  }
  for (let tick = xmin; tick <= xmax; tick++) {
    line(
      ctx,
      [
        [px(tick), top],
        [px(tick), bottom],
      ],
      '#2b3c52'
    );
    label(ctx, tickLabel(tick), px(tick), bottom + 15, '#bccee1', 'center', 11);
  }
  line(
    ctx,
    [
      [left, top],
      [left, bottom],
      [right, bottom],
    ],
    '#758fa9'
  );
  label(ctx, t('Size R, kpc|Размер области R, кпк'), (left + right) / 2, height - 15, '#e1edf9');

  function threshold(intercept, color, dash = []) {
    const points = diagonal(intercept, xmin, xmax, ymin, ymax);
    if (points.length)
      line(
        ctx,
        points.map(([bx, by]) => [px(bx), py(by)]),
        color,
        2,
        dash
      );
  }
  threshold(betaBound, chartColors.acceleration);
  threshold(bound, chartColors.confinement, [6, 4]);
  circle(ctx, px(x), py(y), 5, chartColors.point);
  circle(ctx, px(x), py(y), 9, chartColors.point, true);
}

function mount({ render }) {
  const object = getSource();
  const gal = galactic(object);
  const scenario = {
    field: S.hillasField,
    radius: S.hillasRadius,
    charge: S.hillasCharge,
    beta: S.hillasBeta,
    energy: S.hillasEnergy,
  };
  const result = hillas(scenario);
  const spectrum =
    S.sourceView === 'spectrum'
      ? spectrumView(result.estimate, S.astroSource === 'custom' ? 'custom' : object.name)
      : null;
  const isCustom = S.astroSource === 'custom';
  const canFly = object.distanceKpc >= 10;
  const entries = Object.entries(sources);
  const verdict = !result.confined
    ? 'Gyroradius exceeds R.|Ларморовский радиус превышает R.'
    : !result.withinEstimate
      ? 'Confinement holds. The energy exceeds the β-dependent estimate.|Условие удержания выполнено. Энергия выше оценки с учётом β.'
      : 'Energy is within both bounds.|Энергия находится в пределах обеих оценок.';
  const verdictClass = result.withinEstimate ? 'accent' : 'warn';

  $('controls').innerHTML =
    '<h2>' +
    icon('settings') +
    t('Acceleration scenario|Сценарий ускорения') +
    '</h2>' +
    fields('astroSource') +
    (isCustom ? pair('customSourceRa', 'customSourceDec') + fields('customSourceKpc') : '') +
    (spectrum
      ? spectrumFields()
      : pair('hillasField', 'hillasRadius') + pair('hillasCharge', 'hillasBeta') + fields('hillasEnergy')) +
    btn('check-coverage', 'Check sky coverage|Проверить видимость', 'sky') +
    (canFly ? btn('launch-from', 'Load into particle journey|Задать в «Пути частицы»', 'journey') : '') +
    (!canFly
      ? '<small>' +
        t(
          'Flight model starts at 10 kpc. Sky coverage works at any distance.|Модель полёта начинается с 10 кпк. Видимость можно проверить на любом расстоянии.'
        ) +
        '</small>'
      : '');

  const views = Object.entries(sourceViews)
    .map(
      ([id, name]) =>
        `<button id="source-view-${id}" data-do="source-view-${id}" aria-pressed="${S.sourceView === id}">${t(name)}</button>`
    )
    .join('');
  $('stage').innerHTML =
    `<div class="source-view-controls" role="group" aria-label="${t('Source experiment|Опыт с источником')}">${views}</div>` +
    '<div class="hillas-plot">' +
    canvas(
      spectrum
        ? 'Source spectra on logarithmic axes|Спектры источника в логарифмических координатах'
        : 'Hillas diagram on logarithmic axes|Диаграмма Хилласа в логарифмических координатах'
    ) +
    (spectrum
      ? spectrum.legend
      : '<div class="hillas-key">' +
        '<span class="hillas-confinement">' +
        t('rL = R · confinement|rL = R · удержание') +
        '</span>' +
        '<span class="hillas-acceleration">' +
        t('E = βZeBRc · acceleration scale|E = βZeBRc · оценка энергии') +
        '</span>' +
        '<span class="hillas-point">' +
        t('Current B and R|Текущие B и R') +
        '</span></div>') +
    '</div>';

  $('middle').innerHTML = spectrum
    ? spectrum.summary
    : '<section class="card hillas-interpretation"><h2>' +
      t('Hillas criterion|Критерий Хилласа') +
      '</h2>' +
      '<p class="' +
      verdictClass +
      '" aria-live="polite">' +
      t(verdict) +
      '</p>' +
      stats([
        ['Confinement energy · EeV|Энергия удержания · ЭэВ', quantity(result.confinement)],
        ['Hillas estimate · EeV|Оценка Хилласа · ЭэВ', quantity(result.estimate)],
        [
          'Gyroradius at test energy · kpc|Ларморовский радиус при заданной энергии · кпк',
          quantity(result.gyroradius),
        ],
      ]) +
      note(scenarioNote) +
      '<p><a href="' +
      hillasPaper +
      '">Hillas (1984)</a></p></section>';

  $('read').innerHTML =
    '<h2 id="astro-object">' +
    object.name +
    '</h2>' +
    stats([
      ['Type|Тип', t(object.type ?? customName)],
      ['RA / Dec · J2000', deg(object.ra) + ' / ' + deg(object.dec)],
      ['Galactic l / b|Галактические l / b', deg(gal.longitude) + ' / ' + deg(gal.latitude)],
      ['Distance|Расстояние', distance(object.distanceKpc)],
    ]) +
    (isCustom
      ? note(
          'Coordinates and distance are supplied by the user.|Координаты и расстояние заданы пользователем.'
        )
      : '<strong>' +
        t('Observation|Наблюдения') +
        '</strong>' +
        note(object.observed) +
        '<strong>' +
        t('Acceleration hypothesis|Гипотеза об ускорении') +
        '</strong>' +
        note(object.hypothesis) +
        '<small>' +
        t(
          'The origin of UHECR from this object is unconfirmed.|Происхождение космических лучей сверхвысокой энергии из этого объекта пока не подтверждено.'
        ) +
        '</small>' +
        '<a href="' +
        object.reference +
        '">' +
        t(object.catalogue) +
        '</a>' +
        (object.ned
          ? '<a href="https://ned.ipac.caltech.edu/byname?objname=' +
            object.ned +
            '">' +
            t('NED · redshift and measurements|NED · красное смещение и измерения') +
            '</a>'
          : '<a href="' +
            atnfPaper +
            '">' +
            t('ATNF catalogue description|Описание каталога ATNF') +
            '</a>'));

  $('extra').innerHTML =
    '<section class="card hillas-catalogue"><h2>' +
    t('Catalogue|Каталог объектов') +
    '</h2>' +
    table(
      ['Object|Объект', 'RA · °', 'Dec · °', 'l · °', 'b · °', 'Distance|Расстояние'],
      entries.map(([id, source]) => {
        const p = galactic(source);
        return [
          '<button data-do="astro-' +
            id +
            '" aria-pressed="' +
            (S.astroSource === id) +
            '">' +
            source.name +
            '</button>',
          num(source.ra, 4),
          num(source.dec, 4),
          num(p.longitude),
          num(p.latitude),
          distance(source.distanceKpc),
        ];
      })
    ) +
    '<small>' +
    t(
      'RA and Dec use J2000. l and b are calculated. Galaxy distances are the luminosity distances in the Auger tables. Pulsar distances are adopted ATNF estimates.|RA и Dec приведены для J2000. Координаты l и b рассчитаны. Для галактик взяты расстояния по светимости из таблиц Оже, для пульсаров — оценки из каталога ATNF.'
    ) +
    '</small></section>';

  return {
    draw: spectrum ? spectrum.draw : (frame) => drawHillas(frame, scenario),
    data: spectrum
      ? spectrum.data
      : () => [
          [
            'source',
            'ra_j2000_deg',
            'dec_j2000_deg',
            'gal_l_deg',
            'gal_b_deg',
            'distance_kpc',
            'B_microgauss',
            'R_kpc',
            'Z',
            'beta',
            'test_energy_EeV',
            'confinement_EeV',
            'hillas_EeV',
            'gyroradius_kpc',
            'confined',
            'below_beta_bound',
          ],
          [
            isCustom ? 'custom' : object.name,
            object.ra,
            object.dec,
            gal.longitude,
            gal.latitude,
            object.distanceKpc,
            scenario.field,
            scenario.radius,
            scenario.charge,
            scenario.beta,
            scenario.energy,
            result.confinement,
            result.estimate,
            result.gyroradius,
            result.confined,
            result.withinEstimate,
          ],
        ],
    act(action) {
      if (action.startsWith('source-view-')) {
        const view = action.slice('source-view-'.length);
        if (!Object.hasOwn(sourceViews, view) || S.sourceView === view) return;
        S.sourceView = view;
        render();
        $('source-view-' + view).focus({ preventScroll: true });
      } else if (action.startsWith('astro-') && Object.hasOwn(sources, action.slice(6))) {
        const input = $('f-astroSource');
        input.value = action.slice(6);
        input.dispatchEvent(new Event('change', { bubbles: true }));
        $('f-astroSource').focus();
      } else if (action === 'check-coverage' || (canFly && action === 'launch-from')) {
        // Existing sky and journey settings expect the mean equator of the observation date.
        const { longitude: ra, latitude: dec } = galacticFrame(S.utc).fromGal(gal);
        if (action === 'check-coverage') {
          Object.assign(S, { ra, dec });
          location.hash = 'sky';
        } else {
          Object.assign(S, {
            sourceRa: ra,
            sourceDec: dec,
            distance: object.distanceKpc / 1000,
            frame: 'source',
          });
          journey.resume();
          location.hash = 'journey';
        }
      }
    },
  };
}

export default {
  title: 'Astrophysical sources|Астрофизические источники',
  nav: 'Sources|Источники',
  desc: 'Explore measured source positions and test a hypothetical acceleration region.|Посмотрите координаты объектов и оцените ускорение в заданном магнитном поле.',
  level: modelLevel,
  mount,
};
