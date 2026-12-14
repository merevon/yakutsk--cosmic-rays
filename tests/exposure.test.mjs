import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrays, accepts, localAt } from '../src/observatory/geometry.mjs';
import {
  cap,
  bounds,
  daily,
  intervals,
  windowWeight,
  region,
  inverse,
} from '../src/observatory/exposure.mjs';
const utc = '2025-01-01T17:00';
test('daily solid angles, durations, Sommers normalization and finite window', () => {
  const sites = [...arrays('vertical'), arrays('combined')[1], arrays('inclined')[1]];
  for (const [i, o] of sites.entries()) {
    const b = bounds(o),
      d = daily(o, 30);
    if (i < 4) {
      assert.ok(Math.abs((100 * b.daily) / (4 * Math.PI) - [48.5, 71, 54.7, 85.2][i]) < 0.11);
      assert.ok(Math.abs(d.hours - [10.88, 0, 7.25, 6.57][i]) < 0.015);
    }
    let sum = 0;
    for (let j = 0; j < 8000; j++) sum += daily(o, (Math.asin((j + 0.5) / 4000 - 1) * 180) / Math.PI).weight;
    assert.ok(Math.abs((4 * Math.PI * sum) / 8000 - b.aperture / o.area) < 0.0001);
    for (const dec of [-90, -70, -30, 0, 30, 70, 90]) {
      const x = intervals(o, utc, 125, dec);
      assert.ok(Math.abs(x.reduce((s, [a, b]) => s + b - a, 0) - daily(o, dec).hours) < 1e-9);
      assert.ok(Math.abs(windowWeight(o, utc, 125, dec, 24) - daily(o, dec).weight) < 1e-9);
      assert.equal(!!x.find(([l, r]) => l === 0 && r > 0), accepts(o, localAt(o, utc, 125, dec).theta));
    }
  }
});
test('small caps do not disappear between pixels, shared daily and joint now differ', () => {
  const sites = arrays('vertical'),
    r = region(sites, utc, 126, 30, 1);
  assert.equal(r.fraction(1), 1);
  assert.equal(r.fraction(3), 0);
  assert.equal(r.fraction(5, 1), 1);
  assert.ok(Math.abs(cap(90) - 2 * Math.PI) < 1e-12);
  for (const p of ['hammer', 'moll', 'globe']) assert.equal(inverse(0, 0, p, 151).longitude, 151);
});
