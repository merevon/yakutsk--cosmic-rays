import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galacticFrame } from '../src/observatory/epoch.mjs';
import { partitionEvents } from '../src/lab/catalogue.mjs';
import { lesson } from '../src/observatory/learn.mjs';
import { arrays } from '../src/observatory/geometry.mjs';
import { sampleAt } from '../src/observatory/shower.mjs';
import { defaults } from '../src/particle/model.mjs';
test('Galactic display frame includes reversible precession', () => {
  const frame = galacticFrame('2025-01-01T17:00');
  const pt = { longitude: 125, latitude: 30 },
    b = frame.fromGal(frame.toGal(pt));
  assert.ok(Math.abs(b.longitude - 125) < 1e-10 && Math.abs(b.latitude - 30) < 1e-10);
});
test('holdout partition is disjoint, complete, seeded and preserves input order', () => {
  const data = Array.from({ length: 200 }, (_, i) => i),
    old = data.slice();
  const a = partitionEvents(data, 'explore', 42),
    b = partitionEvents(data, 'holdout', 42);
  assert.ok(a.length && b.length);
  assert.deepEqual(a, partitionEvents(data, 'explore', 42));
  assert.equal(a.length + b.length, data.length);
  assert.ok(!a.some((v) => b.includes(v)));
  assert.deepEqual(old, data);
});
test('inclination changes the ground signals and the path, not injected Xmax', () => {
  const o = arrays('combined')[1],
    a = sampleAt(o, defaults, 0).row,
    b = sampleAt(o, defaults, 75).row;
  assert.equal(a[3], b[3]);
  assert.ok(b[2] > a[2] && b[6] < b[7] && b[5] > 3.8);
  assert.ok(Math.abs(b[2] - a[2] / Math.cos((75 * Math.PI) / 180)) > 10);
});
test('all guided examples have finite, reproducible measurements', () => {
  for (let k = 1; k <= 10; k++) {
    const a = lesson(k, 42);
    assert.ok(a.values.every(Number.isFinite));
    assert.deepEqual(a, lesson(k, 42));
  }
});
