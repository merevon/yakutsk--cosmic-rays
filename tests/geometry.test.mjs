import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrays, localAt, celestial, sidereal, accepts } from '../src/observatory/geometry.mjs';
const utc = '2025-01-01T17:00';
test('sidereal meridian, quadrant and inverse ENU coordinates', () => {
  for (const s of arrays('vertical')) {
    assert.ok(localAt(s, utc, sidereal(utc, s.longitude), s.latitude).theta < 1e-10);
    for (const theta of [1, 30, 60, 90, 120])
      for (const az of [1, 90, 180, 270, 359]) {
        const { ra, dec } = celestial(s, utc, theta, az),
          d = localAt(s, utc, ra, dec);
        assert.ok(Math.abs(theta - d.theta) < 1e-9 && Math.abs(az - d.az) < 1e-9);
      }
  }
});
test('Auger bins assign 60 once and never extend other cuts', () => {
  for (const v of [0, 59, 60, 60.1, 80, 81])
    assert.equal(
      +accepts(arrays('vertical')[1], v) + accepts(arrays('inclined')[1], v),
      +accepts(arrays('combined')[1], v)
    );
  assert.deepEqual(
    arrays('combined').map((o) => o.zenith),
    [60, 80, 45]
  );
});
