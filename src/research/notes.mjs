import {local as L} from '../ui/preferences.mjs';

const labels = [
  ['Research question', 'Научный вопрос'], ['Method', 'Метод'], ['Result', 'Результат'],
  ['Physical interpretation', 'Физическая интерпретация'], ['Limitations', 'Ограничения'],
];

const notes = {
  data: [
    ['Which events enter the analysis?', 'Какие события входят в анализ?'],
    ['Check numerical ranges, count exact duplicate rows, and compare supplied Galactic positions to the ICRS rotation. For notebook energy, use log₁₀(E/eV) at the cut boundary.',
      'Проверяем числовые диапазоны, точные дубликаты и согласие галактических координат с поворотом из ICRS. Для энергии из ноутбука сравниваем log₁₀(E/eV) непосредственно на границе отбора.'],
    ['The audit reports missing fields, invalid core measurements, zero-filled fields and counts after each cut.',
      'Аудит показывает пропуски, некорректные основные измерения, нулевые поля и число событий после фильтров.'],
    ['The angular cut follows the analysis convention. Geometric acceptance and detector efficiency may vary with energy.',
      'Зенитное ограничение следует методике анализа. Геометрический аксептанс и эффективность зависят от энергии.'],
    ['The units of gpstime and the meanings of sd_exposure and sd_particle require documentation from the array.',
      'Единицы gpstime и назначение полей sd_exposure и sd_particle требуют документации установки.'],
  ],
  harmonics: [
    ['How large are the first two modulations in right ascension?', 'Каковы первые две модуляции по прямому восхождению?'],
    ['For k = 1 and 2, average 2 cos(kα) and 2 sin(kα) across individual events. The phase is atan2(bₖ,aₖ)/k modulo 360°/k. Use the empirical coefficient covariance for a joint 95% region. With N < 30 use a conservative bounded-variable confidence circle.',
      'Для k = 1 и 2 усредняем 2 cos(kα) и 2 sin(kα) по отдельным событиям. Фаза atan2(bₖ,aₖ)/k берётся по модулю 360°/k. Совместную 95%-ю область оцениваем по ковариации коэффициентов. Для N < 30 используем консервативную область для ограниченных величин.'],
    ['The table reports amplitude, phase, nominal exp(−Nr²/4), empirical isotropic p and the projection of the confidence region onto amplitude.',
      'В таблице амплитуда, фаза, номинальное exp(−Nr²/4), эмпирическое p при изотропии и проекция доверительной области на амплитуду.'],
    ['A measured coefficient vector indicates a modulation in detected right ascension. Finite isotropic samples typically have positive fitted amplitude.',
      'Измеренный вектор описывает модуляцию зарегистрированного прямого восхождения. Даже в конечной изотропной выборке оценка амплитуды обычно положительна.'],
    ['If the confidence region reaches the origin, the phase is unconstrained at this level. The plotted harmonic sum is a truncated expansion and can fall below zero in sparse samples. The null assumes uniform right-ascension exposure.',
      'Если доверительная область включает начало координат, фаза на этом уровне не ограничивается. Усечённый гармонический ряд на графике может стать отрицательным при малой статистике. Нулевая модель предполагает равномерную экспозицию по прямому восхождению.'],
  ],
  energy: [
    ['Does the modulation persist across energies?', 'Сохраняется ли модуляция при изменении энергии?'],
    ['Compare disjoint intervals and nested thresholds using the same angular cut. Calibrate the minimum nominal p by rerunning the entire scan on each isotropic draw.',
      'Сравниваем непересекающиеся интервалы и вложенные пороги при одном зенитном отборе. Минимальное номинальное p калибруем повторением всего сканирования на каждой изотропной реализации.'],
    ['The table gives sample sizes, energy summaries, coefficient-derived intervals, p-values and analytic detection power.',
      'Таблица показывает объёмы выборок, средние и медианные энергии, интервалы оценки, p и аналитическую мощность.'],
    ['Equal adjacent thresholds can produce identical event sets. Phase uncertainty often increases as events are removed.',
      'Соседние пороги могут давать одинаковые наборы событий. При уменьшении выборки неопределённость фазы часто растёт.'],
    ['Efficiency across energy bins requires detector calibration. The power is an approximation for the stated injected amplitude and significance level.',
      'Для эффективности в разных энергетических интервалах нужна калибровка установки. Мощность приближённая и относится к заданной амплитуде и уровню значимости.'],
  ],
  zenith: [
    ['How sensitive are the results to the angular cut?', 'Насколько результат чувствителен к зенитному отбору?'],
    ['Evaluate six zenith limits and the specified energy thresholds. Reuse an isotropic RA draw for a given event wherever it appears in the scan.',
      'Используем шесть зенитных границ и заданные пороги энергии. В каждом испытании одно изотропное прямое восхождение события сохраняется во всех отборах, где оно участвует.'],
    ['The heatmap can show counts, amplitude, phase, nominal significance or detection power. The scan table gives the calibrated global p.',
      'На тепловой карте доступны число событий, амплитуда, фаза, номинальная значимость и мощность. В таблице приведено калиброванное глобальное p.'],
    ['A local minimum of p can occur through fluctuations when many cut combinations are inspected.',
      'Локальный минимум p может возникнуть из-за флуктуаций при просмотре многих комбинаций.'],
    ['The joint result covers the four stated scans for the current configuration. Further choices made after inspection add trials.',
      'Совместная поправка охватывает четыре указанных сканирования при текущих настройках. Дополнительный подбор после просмотра результатов увеличивает число проверок.'],
  ],
  temporal: [
    ['Is the harmonic sensitive to a year or a single event?', 'Чувствительна ли гармоника к одному году или событию?'],
    ['Compute cumulative and individual-year coefficients on dated events. Subtract each year or event from the corresponding full trigonometric sums.',
      'По событиям с датами считаем накопительные и годовые коэффициенты. Для исключения года или события вычитаем его вклад из соответствующих полных тригонометрических сумм.'],
    ['The annual omission table and the event-omission histogram summarize leverage.',
      'Таблица по годам и гистограмма исключения событий показывают величину влияния.'],
    ['Calendar counts depend on operation and selection. Interpreting them as rates requires live time.',
      'Календарные числа зависят от работы установки и отбора. Для интерпретации темпа требуется живое время.'],
    ['Verified time units, time standard, longitude and exposure records are required for solar, sidereal and anti-sidereal tests.',
      'Для солнечного, звёздного и антизвёздного тестов нужны проверенные единицы времени, шкала времени, долгота и журнал экспозиции.'],
  ],
  mc: [
    ['How often does the test recover a known first harmonic?', 'Как часто тест обнаруживает заданную первую гармонику?'],
    ['Rejection sample f(α) = [1 + A cos(α − α₀)]/(2π). Compare empirical rejection frequencies with the noncentral χ²₂ approximation at λ = NA²/2.',
      'Генерируем f(α) = [1 + A cos(α − α₀)]/(2π) методом принятия–отбрасывания. Сравниваем частоты отклонения с нецентральным χ²₂ при λ = NA²/2.'],
    ['Estimate false alarms, power, amplitude bias, circular phase RMS and the sample size required for four target powers.',
      'Оцениваем ложные срабатывания, мощность, смещение амплитуды, круговое СКО фазы и требуемое N для четырёх уровней мощности.'],
    ['Amplitude bias and broad phase errors are expected when signal strength is low compared with sampling noise.',
      'При сигнале, малом по сравнению со статистическими флуктуациями, ожидаются смещение амплитуды и большая ошибка фазы.'],
    ['Wilson intervals describe Monte Carlo precision. The analytic approximation ignores the change in coefficient variance at large A. Larger runs are available in Python.',
      'Интервалы Уилсона отражают точность Монте-Карло. Аналитическое приближение опускает изменение дисперсии коэффициентов при больших A. Тяжёлые расчёты доступны в Python.'],
  ],
  systematics: [
    ['Can detector-like acceptance create apparent anisotropy?', 'Может ли модельный аксептанс создать кажущуюся анизотропию?'],
    ['Perturb RA acceptance, registration by season with a rotating directional response, the energy cut, reconstructed energy, direction, sample size and a small cluster of added events.',
      'Возмущаем аксептанс по α, сезон регистрации с поворачивающейся направленной чувствительностью, порог, энергию, направление, число событий и добавляем небольшую группу событий.'],
    ['The ensemble reports mean coefficients, amplitude scatter, selected counts and the nominal rejection rate.',
      'Ансамбль даёт средние коэффициенты, разброс амплитуды, число отобранных событий и номинальную долю отклонений.'],
    ['A sidereal acceptance harmonic can mimic a sky harmonic. Seasonal changes can couple to it when the directional response also changes.',
      'Гармоника звёздного аксептанса может имитировать небесную. Сезонность может влиять на неё при изменении направленного отклика.'],
    ['All perturbations here are user-defined model parameters. Sommers geometric exposure and actual temporal exposure describe different inputs.',
      'Все возмущения здесь заданы как модельные параметры. Геометрическая экспозиция Соммерса и реальная временная экспозиция задаются разными данными.'],
  ],
};

export function renderNotes() {
  for (const element of document.querySelectorAll('[data-method]')) {
    const summary = document.createElement('summary');
    summary.textContent = L('Research question and method', 'Научный вопрос и метод');
    const dl = document.createElement('dl');
    notes[element.dataset.method].forEach((value, i) => {
      const dt = document.createElement('dt');
      dt.textContent = L(...labels[i]);
      const dd = document.createElement('dd');
      dd.textContent = L(...value);
      dl.append(dt, dd);
    });
    element.replaceChildren(summary, dl);
  }
}
