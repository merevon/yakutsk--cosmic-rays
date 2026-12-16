/** Generate both parameter dictionaries from the same validated UI schema. */
import { writeFile } from 'node:fs/promises';
import { schema } from '../src/observatory/controls.mjs';
import '../src/observatory/journey.mjs';
import '../src/observatory/sources.mjs';
import '../src/observatory/field.mjs';
import '../src/observatory/fit.mjs';
import '../src/observatory/sky.mjs';
import '../src/observatory/shower.mjs';
import '../src/observatory/population.mjs';
import '../src/observatory/learn.mjs';
for (const lang of [0, 1]) {
  const text = (s) => s.split('|')[lang] || s.split('|')[0];
  const rows = [
    text('# Experiment parameters|# Параметры эксперимента'),
    '',
    text(
      'The saved state includes inactive alternatives. For a preset nucleus the A and Z fields are ignored. Height h in reconstruction is independent of site altitude. The timeline and camera change the view, not the physics.|Сохранённое состояние содержит и неактивные варианты. При выборе готового ядра поля A и Z игнорируются. Высота h в реконструкции независима от высоты установки. Шкала времени и камера меняют только представление.'
    ),
    '',
    lang
      ? '| Ключ | Ввод | Исходное значение | Диапазон или варианты | Смысл и влияние |'
      : '| Key | Input | Default | Range or options | Meaning and effect |',
    '|---|---|---|---|---|',
  ];
  for (const [key, f] of Object.entries(schema)) {
    const opts =
      typeof f.options === 'object'
        ? Object.values(f.options).map(text).join(' · ')
        : typeof f.val === 'number'
          ? f.options + ' … ' + f.max
          : f.options === 'text'
            ? text('Local text|Локальный текст')
            : '1900–2100 UTC';
    rows.push('| ' + [key, text(f.label), f.val, opts, text(f.hint)].join(' | ') + ' |');
  }
  rows.push(
    '',
    text(
      'Playback speeds are 0.25, 0.5, 1, 2, 4 and 8 times the illustrative rate. Drag or use arrow keys for the globe. The catalogue subset uses all rows or a seeded 80/20 split before cuts. Its integer seed spans 0…4294967295. See the [data schema](DATA-SCHEMA.md).|Скорость показа 0,25, 0,5, 1, 2, 4 или 8 от условной. Вращение глобуса мышью или стрелками. Каталог использует все строки или воспроизводимое разбиение 80/20 до отбора. Зерно целое от 0 до 4294967295. См. [формат данных](DATA-SCHEMA.md).'
    )
  );
  await writeFile(
    new URL('../docs/PARAMETERS' + (lang ? '_RU' : '') + '.md', import.meta.url),
    rows.join('\n') + '\n'
  );
}
