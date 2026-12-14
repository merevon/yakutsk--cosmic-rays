import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uniform, simulatePopulation, generator } from '../src/observatory/ensemble.mjs';
import { randomGenerator } from '../src/random.mjs';
import { S } from '../src/observatory/controls.mjs';
import '../src/observatory/sites.mjs';
import '../src/observatory/population.mjs';
test('isotropic sine of declination and horizontal projected-area distribution', () => {
  const r = randomGenerator(42);
  let z = 0,
    z2 = 0;
  for (let i = 0; i < 50000; i++) {
    const x = Math.sin((uniform(r).dec * Math.PI) / 180);
    z += x;
    z2 += x * x;
  }
  assert.ok(Math.abs(z / 50000) < 0.01 && Math.abs(z2 / 50000 - 1 / 3) < 0.01);
  const { result } = simulatePopulation({ ...S, size: 30000, noise: 0, energyNoise: 0 });
  for (const a of result) {
    const cut = a.id === 'ta' ? 45 : 60;
    const mean = a.final.reduce((s, v) => s + Math.sin((v.theta * Math.PI) / 180) ** 2, 0) / a.final.length;
    assert.ok(Math.abs(mean - 0.5 * Math.sin((cut * Math.PI) / 180) ** 2) < 0.018);
  }
});
test('seeded independent trials and immutable origin', () => {
  const a = simulatePopulation(S);
  assert.deepEqual(a, simulatePopulation(S));
  assert.equal(a.source, 'simulation');
  for (const v of a.result) assert.ok(v.stages.every((n, i) => !i || n <= v.stages[i - 1]));
  for (const skyModel of Object.keys({
    iso: 1,
    point: 1,
    gauss: 1,
    dipole: 1,
    gal: 1,
    multiple: 1,
    fisher: 1,
    custom: 1,
  })) {
    const pt = generator({ ...S, skyModel }, randomGenerator(75))();
    assert.ok(Number.isFinite(pt.ra) && Math.abs(pt.dec) <= 90);
  }
});
