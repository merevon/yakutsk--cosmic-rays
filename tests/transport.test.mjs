import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boris, larmor, transport } from '../src/observatory/transport.mjs';
import { defaults } from '../src/particle/model.mjs';
test('zero field, static energy invariant, clockwise uniform-field orbit and second order', () => {
  const run = (n, B, L = 1) => boris([0, 0, 0], [1, 0, 0], L, n, () => [0, 0, B], 1);
  assert.deepEqual(run(1, 0).p, [1, 0, 0]);
  const radius = larmor(1, 1, 1);
  function error(n) {
    const r = run(n, 1, (Math.PI * radius) / 2);
    assert.ok(r.drift < 1e-13);
    return Math.hypot(r.p[0] - radius, r.p[1] + radius);
  }
  assert.ok(error(50) / error(100) > 3.99);
  const orbit = run(5000, 1, 2 * Math.PI * radius);
  assert.ok(orbit.chord < 1e-5 && orbit.drift < 1e-12);
});
test('unconstrained integration and opposite-charge reverse tracing in a static field', () => {
  const s = { ...defaults, trace: 'forward', step: 0.01, bx: 0, by: 0, bz: 1, turb: 0 };
  const f = transport(s);
  assert.ok(f.chord < s.distance && f.delay > 0);
  const b = boris(
    f.p,
    f.v.map((x) => -x),
    s.distance,
    f.steps,
    () => [0, 0, 1],
    50,
    -1
  );
  assert.ok(Math.hypot(...b.p) < 1e-10);
  const a = transport({ ...s, turb: 0.4 });
  assert.deepEqual(a, transport({ ...s, turb: 0.4 }));
  assert.ok(a.drift < 1e-12);
  assert.equal(transport({ ...s, step: 0.00001 }).invalid, 'steps');
});
