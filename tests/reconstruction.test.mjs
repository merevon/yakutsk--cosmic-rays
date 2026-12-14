import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../src/observatory/controls.mjs';
import '../src/observatory/population.mjs';
import '../src/observatory/fit.mjs';
import { trial, generate, fitFront, expected } from '../src/observatory/reconstruction.mjs';
import { planar } from '../src/observatory/timing.mjs';
test('east-facing shower hits east first. Planar and spherical inversions without noise', () => {
  assert.ok(expected(100, 0, S, 'plane') < expected(-100, 0, S, 'plane'));
  for (const front of ['plane', 'sphere'])
    for (const az of [1, 90, 201, 356])
      for (const angle of [0, 20, 55, 78]) {
        const s = {
          ...S,
          front,
          method: front === 'plane' ? 'wls' : 'sphere',
          az,
          angle,
          coreX: 155,
          coreY: -200,
          noise: 0,
          dead: 42,
        };
        const { fit } = trial(s);
        assert.ok(fit && fit.error < 1e-7, JSON.stringify({ angle, az, front, fit }));
        assert.equal(fit.chi2, null);
      }
});
test('grid optimum, translation of the clock origin, finite uncertainty and missing stations', () => {
  const s = { ...S, dead: 30 },
    p = generate(s),
    a = fitFront(p, s);
  assert.ok(a.error < 0.5 && a.uncertainty > 0 && a.chi2 > 0);
  assert.ok(Math.abs(fitFront(p, s, 'grid').error - a.error) < 0.02);
  assert.ok(
    Math.abs(
      fitFront(
        p.map((v) => ({ ...v, time: v.time + 123 })),
        s
      ).error - a.error
    ) < 1e-8
  );
  assert.equal(trial({ ...s, dead: 100 }).fit, null);
});
test('reject collinear arrays and nonphysical plane velocities', () => {
  assert.equal(trial({ ...S, layout: 'custom', stations: '0 0;1 1;2 2;3 3' }).fit, null);
  assert.equal(
    planar([
      { x: 0, y: 0, time: 0 },
      { x: 1, y: 0, time: 1000 },
      { x: 0, y: 1, time: 0 },
    ]),
    null
  );
});
