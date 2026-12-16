import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sourceSpectrum } from '../src/observatory/source-spectrum.mjs';

test('normalization gives analytic tail probabilities for index one and a flat cutoff spectrum', () => {
  const withLogNorm = sourceSpectrum({ min: 1, max: 1000, index: 1, cutoff: 100 });
  assert.ok(Math.abs(withLogNorm.fractions[0][0] - Math.log(1000 / 8) / Math.log(1000)) < 1e-14);

  const exponential = sourceSpectrum({ min: 1, max: 1000, index: 0, cutoff: 2 });
  for (const [i, threshold] of [8, 50].entries()) {
    const expected =
      (Math.exp(-(threshold - 1) / 2) * -Math.expm1(-(1000 - threshold) / 2)) / -Math.expm1(-(1000 - 1) / 2);
    assert.ok(Math.abs(exponential.fractions[i][1] / expected - 1) < 1e-12);
  }
  assert.ok(exponential.points.every((row) => row.every(Number.isFinite)));
});

test('both probabilities use the selected window and stay finite for strong suppression', () => {
  const values = { min: 8, max: 40, index: 2, cutoff: 0.1 };
  const expected = sourceSpectrum(values);
  assert.deepEqual(expected.fractions, [
    [1, 1],
    [0, 0],
  ]);
  assert.ok(
    sourceSpectrum({ ...values, min: 999, max: 1000 }).points.every((row) => row.every(Number.isFinite))
  );
  assert.equal(sourceSpectrum({ ...values, min: 40 }), null);
});
