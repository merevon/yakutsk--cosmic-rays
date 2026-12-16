import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');

await rm(output, { recursive: true, force: true });
await mkdir(output);

const publicFiles = [
  'CITATION.cff',
  ...'PHYSICS RECONSTRUCTION SKY-EXPOSURE INCLINED-SHOWERS SIMULATION-METHODS VALIDATION LIMITATIONS EXPERIMENTS PARAMETERS PARAMETERS_RU AUDIT_V3'
    .split(' ')
    .map((file) => 'docs/' + file + '.md'),
  ...'before-360 before-1366 journey-1366 journey-360 sky-1366 fit-1366'
    .split(' ')
    .map((file) => 'docs/screenshots/' + file + '.png'),
  ...'main.mjs geometry.mjs epoch.mjs learn.mjs field.mjs transport.mjs fit.mjs reconstruction.mjs population.mjs ensemble.mjs population-worker.mjs charts.mjs timing.mjs sites.mjs sky.mjs shower.mjs exposure.mjs shell.css controls.mjs render.mjs journey.mjs network.mjs receivers.mjs sources.mjs source-catalogue.mjs hillas.mjs source-spectrum.mjs spectrum-view.mjs'
    .split(' ')
    .map((file) => 'src/observatory/' + file),
  'index.html',
  'classic.html',
  'assets/earth-day.jpg',
  'styles.css',
  '.nojekyll',
  'guide/index.html',
  'guide/guide.css',
  'guide/lesson.mjs',
  'docs/HOW-IT-WORKS.md',
  'docs/HOW-IT-WORKS_RU.md',
  'src/app.mjs',
  'src/heatmap.mjs',
  'src/power-model.mjs',
  'src/random.mjs',
  'src/ui/preferences.mjs',
  'src/ui/translations.mjs',
  'src/sky/coordinates.mjs',
  'src/sky/panels.mjs',
  'src/sky/sample.mjs',
  'src/particle/app.mjs',
  'src/particle/model.mjs',
  'src/particle/views.mjs',
  'src/particle/styles.css',
  'src/particle/observatories.mjs',
  'src/particle/earth-view.mjs',
  'src/particle/entry-controls.mjs',
  'assets/earth-land.png',
  'docs/OBSERVATORIES.md',
  'src/lab/app.mjs',
  'src/lab/catalogue.mjs',
  'src/lab/healpix.mjs',
  'src/lab/maps.mjs',
  'src/lab/map-view.mjs',
  'src/lab/mc-worker.mjs',
  'src/lab/rayleigh.mjs',
  'data/power-map.json',
  'assets/rayleigh-power-map.pdf',
  'scripts/generate_data.py',
  'docs/PROJECT-ROADMAP.md',
  'docs/SCIENTIFIC-VALIDATION.md',
  'research/index.html',
  'research/research.css',
  'src/research/app.mjs',
  'src/research/charts.mjs',
  'src/research/data.mjs',
  'src/research/notes.mjs',
  'src/research/statistics.mjs',
  'src/research/simulations.mjs',
  'src/research/views.mjs',
  'src/research/worker.mjs',
  'results/monte-carlo-baseline.json',
  'docs/STATISTICAL-METHODS.md',
  'docs/DATA-SCHEMA.md',
  'docs/REFERENCES.md',
];

for (const path of publicFiles) {
  const destination = join(output, path);
  await mkdir(dirname(destination), { recursive: true });
  await cp(join(root, path), destination);
}
for (const name of ['README.md', 'README_RU.md']) {
  const readme = await readFile(join(root, name), 'utf8');
  await writeFile(
    join(output, 'docs', name),
    readme
      .replaceAll('](docs/', '](')
      .replaceAll('](research/', '](../research/')
      .replaceAll('](classic.html', '](../classic.html')
      .replaceAll('](CITATION.cff', '](../CITATION.cff')
      .replaceAll('](guide/', '](../guide/')
      .replaceAll('](notebooks/', '](https://github.com/merevon/yakutsk--cosmic-rays/tree/main/notebooks/')
  );
}
console.log(publicFiles.length + 2 + ' files ready in dist/');
