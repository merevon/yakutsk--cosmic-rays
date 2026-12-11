import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');

await rm(output, {recursive: true, force: true});
await mkdir(output);

const publicFiles = [
  'index.html', 'styles.css', '.nojekyll',
  'src/app.mjs', 'src/heatmap.mjs', 'src/power-model.mjs', 'src/random.mjs',
  'src/ui/preferences.mjs', 'src/ui/translations.mjs',
  'src/sky/coordinates.mjs', 'src/sky/panels.mjs', 'src/sky/sample.mjs',
  'src/particle/app.mjs', 'src/particle/model.mjs', 'src/particle/views.mjs', 'src/particle/styles.css',
  'src/lab/app.mjs', 'src/lab/catalogue.mjs', 'src/lab/healpix.mjs', 'src/lab/maps.mjs',
  'src/lab/map-view.mjs', 'src/lab/mc-worker.mjs', 'src/lab/rayleigh.mjs',
  'data/power-map.json', 'assets/rayleigh-power-map.pdf', 'scripts/generate_data.py',
  'docs/PROJECT-ROADMAP.md', 'docs/SCIENTIFIC-VALIDATION.md',
];

for (const path of publicFiles) {
  const destination = join(output, path);
  await mkdir(dirname(destination), {recursive: true});
  await cp(join(root, path), destination);
}
const readme = await readFile(join(root, 'README.md'), 'utf8');
await writeFile(join(output, 'docs/README.md'), readme.replaceAll('](docs/', ']('));
console.log(publicFiles.length + 1 + ' files ready in dist/');
