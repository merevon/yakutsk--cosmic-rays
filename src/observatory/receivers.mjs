import { S, t, $, btn, deg, num, define, modal, table, ion } from './controls.mjs';
import { status } from './sites.mjs';
import { estimators } from './network.mjs';

const names = {
  all: 'Compare all four|Сравнить все четыре',
  ls: 'Plane · LS|Плоскость · МНК',
  wls: 'Plane · WLS (χ²)|Плоскость · ВМНК (χ²)',
  sphere: 'Sphere · Gauss–Newton|Сфера · Гаусс — Ньютон',
  grid: 'Sphere · grid search|Сфера · поиск по сетке',
};
const tips = {
  ls: 'Equal weight for each clock|Равный вес всех станций',
  wls: 'Weight by time precision|Веса по точности времени',
  sphere: 'Iterative angle refinement|Уточнение углов итерациями',
  grid: 'Scan trial directions|Перебор направлений',
};
define({
  journeyMethod: [
    'all',
    'Journey fit|Метод в полёте',
    'Use the same station times for all fits.|Одни и те же времена для всех методов.',
    names,
  ],
});
export const siteName = (e) => t(e.site.short.join('|'));
const angle = (x) => (Number.isFinite(x) ? deg(x) : '—');
const ready = (e) => e.accessible && e.hits >= S.minimum;
const solved = (e) => e.fits?.some((f) => f.fit);
export function reason(e) {
  if (!e.accessible) return t(status(e.site, e.dir));
  if (!ready(e)) return t('Too few stations|Мало станций') + ' · ' + e.hits + '/' + S.minimum;
  if (e.fits && !solved(e)) return t('Fit failed|Нет решения');
  return e.hits + ' / ' + e.site.count + ' ' + t('triggered|сработало');
}
const scope =
  'Same arrival direction and UTC. Each site simulates its own shower.|Направление и UTC общие. На каждой площадке моделируется отдельный ливень.';
export function coverage(network, active) {
  return (
    '<div class="coverage">' +
    network
      .map(
        (e) =>
          `<div data-receiver="${e.site.id}" class="${e === active && ready(e) ? 'active' : ''}"><b>${siteName(e)}</b><span>θ ${angle(e.dir?.theta)}</span><small class="${ready(e) && (!e.fits || solved(e)) ? 'accent' : ''}">${reason(e)}</small></div>`
      )
      .join('') +
    '</div>'
  );
}

export function chooseFit(network, active, apply) {
  const count = network.filter(ready).length;
  const options = ['all', ...estimators]
    .map(
      (k) =>
        `<label class="fit-option"><input type="radio" name="estimator" value="${k}" ${S.journeyMethod === k ? 'checked' : ''}><span><b>${t(names[k])}</b><small>${k === 'all' ? t('Same timestamps for all methods|Один набор времён для всех методов') : t(tips[k])}</small></span></label>`
    )
    .join('');
  modal(
    'Direction reconstruction|Реконструкция направления',
    `<div class="row wrap"><span class="kicker">${t(active.fits ? 'Repeat fit · paused|Повторный расчёт · пауза' : 'Earth approach · paused|Подлёт к Земле · пауза')}</span><small>${S.utc.replace('T', ' ')} UTC</small></div>` +
      coverage(network, active) +
      `<small>${t(scope)}</small>` +
      (count
        ? `<fieldset class="fit-options"><legend>${t('Fit a front to the station times|Модель фронта по временам станций')}</legend>${options}</fieldset>
   <small>${t('Known core · Sphere height|Положение оси задано · Высота центра сферы')} ${num(S.height)} ${t('km|км')} · σ₀ = ${num(S.noise)} ${t('ns|нс')}</small>
   ${btn('confirm-fit', t(active.fits ? 'Recalculate|Пересчитать' : 'Continue|Продолжить') + ' · ' + count + ' ' + t(count === 1 ? 'array|установка' : 'arrays|установки'), 'play', 'primary')}`
        : `<div class="note">${t(network.some((e) => e.accessible) ? 'No array has enough stations. Check the threshold and multiplicity.|Нигде не хватает станций. Проверьте порог и кратность.' : active.dir ? 'No field of view includes this direction. Change UTC or the direction.|Направление вне обзора всех установок. Измените UTC или направление.' : 'Arrival outside the model. Check the field or energy.|Приход за пределами модели. Проверьте поле или энергию.')}</div>${btn('demo-pair', 'Try a two-array example|Пример с двумя установками', 'sites', 'primary')}`)
  );
  const start = $('dialog').querySelector('[data-do="confirm-fit"]');
  $('dialog').scrollTop = 0;
  if (start)
    start.onclick = () => {
      const value = $('dialog').querySelector('input[name=estimator]:checked').value;
      if (!Object.hasOwn(names, value)) return;
      S.journeyMethod = value;
      $('dialog').close();
      apply();
    };
}
export function receiverPanel(network, active, results) {
  const fits = results ? network.filter((e) => e.fits?.length) : [];
  const buttons = network
    .filter((e) => e.accessible)
    .map((e) => `<button data-do="look-${e.site.id}" aria-pressed="${e === active}">${siteName(e)}</button>`)
    .join('');
  const columns = ['Method|Метод', 'θ', 'Az', 'Δψ', 'RA', 'Dec', 'χ²/ν'];
  const blocks = fits
    .map((e) => {
      const rows = e.fits.map(({ method, fit, sky }) => [
        t(names[method]),
        angle(fit?.theta),
        angle(fit?.theta > 1e-8 ? fit.az : null),
        fit ? num(fit.error, 4) + '°' : t('No fit|Нет решения'),
        angle(sky?.ra),
        angle(sky?.dec),
        fit?.ndf && fit.chi2 != null ? num(fit.chi2 / fit.ndf) : '—',
      ]);
      return `<div class="receiver-fit" data-fit="${e.site.id}"><div class="row wrap"><b>${siteName(e)}</b><small>θ ${angle(e.dir.theta)} · Az ${angle(e.dir.az)} · N = ${e.hits}</small></div>
    ${table(
      columns,
      rows.map((row) =>
        row.map((v, i) => (i ? '<span class="compact-label">' + columns[i] + '</span>' + v : v))
      )
    )}</div>`;
    })
    .join('');
  const preferred = network.find((e) => e.site.id === S.site);
  const auto =
    preferred !== active && (!ready(preferred) || (preferred.fits && !solved(preferred))) && ready(active);
  return `<section class="card receivers">
 <div class="row wrap"><h2>${t(results ? 'Reconstruction results|Результаты реконструкции' : 'Observatories|Установки')}</h2>${btn('choose-fit', active.fits ? 'Change method|Изменить метод' : 'Choose method|Выбрать метод', 'fit')}</div>
 ${auto ? `<small class="warn">${siteName(preferred)} — ${reason(preferred)}. ${t('Viewing|На экране')} — ${siteName(active)}.</small>` : ''}
 ${active.fits && !results ? btn('to-results', 'Show results now|Сразу к результатам', 'next') : ''}
 ${blocks}
 ${fits.length ? `<small>${t('Δψ is the angular error. RA and Dec are reconstructed. The simulated front has quadratic curvature. Large χ²/ν indicates a poor fit at the chosen timing precision.|Δψ — угловая ошибка. RA и Dec восстановлены по временам. Задержка зависит от квадрата расстояния до оси. Большое χ²/ν указывает на плохое согласие модели с временами при заданном шуме.')}</small>` : ''}
 ${coverage(network, active)}
 ${network.filter((e) => e.accessible).length > 1 ? `<div class="row wrap"><small>${t('View array|Показать сеть')}</small>${buttons}</div>` : ''}
 <small>${t(scope)}</small></section>`;
}
export function csv(network, results) {
  return [
    [
      'E_EeV',
      'A',
      'Z',
      'theta_deg',
      'Xmax_g_cm2',
      'seed',
      'site',
      'UTC',
      'site_seed',
      'status',
      'triggered',
      'method',
      'fit_theta_deg',
      'fit_az_deg',
      'error_deg',
      'fit_ra_deg',
      'fit_dec_deg',
      'chi2',
      'ndf',
      'height_km',
      'noise_ns',
      'minimum',
      'threshold',
      'true_ra_deg',
      'true_dec_deg',
    ],
    ...network.flatMap((e) =>
      (results && e.fits?.length ? e.fits : [{}]).map(({ method, fit, sky }) => [
        S.energy,
        ion().a,
        ion().z,
        e.dir?.theta,
        e.shower?.maximum,
        S.seed,
        e.site.id,
        S.utc + 'Z',
        e.seed,
        !e.dir
          ? 'invalid'
          : !e.accessible
            ? 'outside'
            : !ready(e)
              ? 'insufficient'
              : !method
                ? 'pending'
                : fit
                  ? 'ok'
                  : 'failed',
        e.accessible ? e.hits : null,
        method,
        fit?.theta,
        fit?.theta > 1e-8 ? fit.az : null,
        fit?.error,
        sky?.ra,
        sky?.dec,
        fit?.chi2,
        fit?.ndf,
        S.height,
        S.noise,
        S.minimum,
        S.threshold,
        e.dir?.ra,
        e.dir?.dec,
      ])
    ),
  ];
}
