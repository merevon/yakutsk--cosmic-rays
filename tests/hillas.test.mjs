import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diagonal, hillas } from '../src/observatory/hillas.mjs';

test('confinement scale uses SI units and differs from the beta-scaled estimate', () => {
  const values = { field: 100, radius: 1, charge: 1, beta: 0.1, energy: 50 };
  const result = hillas(values);
  assert.ok(Math.abs(result.confinement - 92.50628667) < 1e-6);
  assert.ok(Math.abs(result.estimate - 9.250628667) < 1e-7);
  assert.ok(Math.abs(result.gyroradius - 0.5405038053) < 1e-8);
  assert.equal(result.confined, true);
  assert.equal(result.withinEstimate, false);
  assert.equal(hillas({ ...values, beta: 1 }).withinEstimate, true);
  assert.equal(hillas({ ...values, field: 1 }).confined, false);
  assert.equal(hillas({ ...values, charge: 26 }).estimate, result.estimate * 26);
});

test('both chart contours clip at the plot boundaries', () => {
  assert.deepEqual(diagonal(2, 0, 3, 0, 1), [
    [1, 1],
    [2, 0],
  ]);
  assert.deepEqual(diagonal(2, 0, 1, 0, 5), [
    [0, 2],
    [1, 1],
  ]);
  assert.deepEqual(diagonal(8, 0, 3, 0, 1), []);
});
