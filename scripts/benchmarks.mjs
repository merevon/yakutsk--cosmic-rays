/** Public synthetic data only. Reproduces the numeric examples in the handoff. */
import { arrays } from '../src/observatory/geometry.mjs';
import { daily, bounds, region } from '../src/observatory/exposure.mjs';
import { sampleAt, angles } from '../src/observatory/shower.mjs';
import { simulatePopulation } from '../src/observatory/ensemble.mjs';
import { transport, boris, larmor } from '../src/observatory/transport.mjs';
import { lesson, titles } from '../src/observatory/learn.mjs';
import { trial } from '../src/observatory/reconstruction.mjs';
import { S, schema } from '../src/observatory/controls.mjs';
import '../src/observatory/field.mjs';
import '../src/observatory/fit.mjs';
import '../src/observatory/population.mjs';
import '../src/observatory/sky.mjs';
import { config } from '../src/observatory/journey.mjs';

const sites = [...arrays('vertical'), arrays('combined')[1]];
const o = sites[3],
  c = config();
const coverage = sites.map((site) => ({
  site: site.id,
  cut: site.zenith,
  ...bounds(site),
  ...daily(site, 30),
}));
const comparison = region(arrays('vertical'), S.utc, 125, 30, 16);
const showers = angles.map((a) => sampleAt(o, c, a).row);
const lessons = Array.from({ length: 10 }, (_, i) => ({ title: titles[i], ...lesson(i + 1, 42) }));
const population = simulatePopulation({ ...S, size: 100000 }).result.map(({ final, ...x }) => x);
const timing = ['ls', 'wls', 'sphere', 'grid'].map((method) => {
  const { points, fit } = trial({ ...S, method });
  const { residuals, ...out } = fit;
  return { method, triggered: points.filter((x) => x.on).length, ...out };
});
const radius = larmor(1, 1, 1);
const orbit = [25, 50, 100, 200, 400].map((steps) => {
  const f = boris([0, 0, 0], [1, 0, 0], (radius * Math.PI) / 2, steps, () => [0, 0, 1], 1);
  return { steps, drift: f.drift, error_Mpc: Math.hypot(f.p[0] - radius, f.p[1] + radius) };
});
const propagation = ['basic', 'forward', 'back'].map((trace) => {
  const { path, ...r } = transport({ ...c, trace });
  return { trace, ...r };
});
const controls = Object.entries(schema).map(([id, f]) => ({ id, ...f }));
console.log(
  JSON.stringify(
    {
      source: 'simulation',
      parameters: S,
      controls,
      coverage,
      region: comparison.results,
      showers,
      lessons,
      population,
      timing,
      orbit,
      propagation,
    },
    null,
    2
  )
);
