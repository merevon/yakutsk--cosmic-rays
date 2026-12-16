import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, simulateSpace } from '../src/particle/model.mjs';
import { localAt } from '../src/observatory/geometry.mjs';
import { observe, reconstruct, receiver, estimators } from '../src/observatory/network.mjs';

const config = {
  ...defaults,
  height: 20,
  utc: '2025-01-01T17:00',
  minimum: 4,
  noise: 10,
  threshold: 3,
  sample: 'vertical',
};
const space = simulateSpace(config);
const both = { ra: 205, dec: 65 };

test('single common arrival, independent arrays, all estimators share station times', () => {
  const net = observe(config, space, both);
  const all = reconstruct(net, config, 'all');
  assert.deepEqual(
    all.map((e) => e.fits.length),
    [4, 0, 4]
  );
  assert.equal(receiver(all, 'ta', 4).site.id, 'ta');
  assert.equal(receiver(all, 'auger', 4).site.id, 'yakutsk');
  assert.notDeepEqual(net[0].detector.core, net[2].detector.core);
  assert.notEqual(net[0].dir.theta, net[2].dir.theta);
  for (const key of estimators) {
    const single = reconstruct(observe(config, space, both), config, key);
    for (const i of [0, 2]) {
      assert.deepEqual(single[i].times, net[i].times);
      assert.deepEqual(single[i].fits, [all[i].fits.find((f) => f.method === key)]);
      const { fit, sky } = single[i].fits[0];
      assert.ok(Number.isFinite(fit.error));
      assert.ok(Math.abs(localAt(net[i].site, config.utc, sky.ra, sky.dec).theta - fit.theta) < 1e-8);
    }
  }
});

test('fallback can be caused by direction, multiplicity or fit failure', () => {
  const only = observe(config, space, { ra: 290, dec: -35 });
  assert.equal(receiver(only, 'yakutsk', 4).site.id, 'auger');
  const net = observe(config, space, both);
  assert.equal(receiver(net, 'ta', 30).site.id, 'yakutsk');
  net[0].times.forEach((t) => {
    t.y = 0;
  });
  const result = reconstruct(net, config, 'sphere');
  assert.equal(result[0].fits[0].fit, null);
  assert.equal(receiver(result, 'yakutsk', 4).site.id, 'ta');
});

test('no fabricated station data for out-of-range arrivals, invisible sky or failed triggers', () => {
  for (const pt of [null, { ra: 45, dec: -30 }]) {
    const net = observe(config, space, pt);
    assert.ok(net.every((e) => !e.accessible && !e.detector));
    assert.ok(reconstruct(net, config, 'all').every((e) => !e.fits.length));
  }
  const net = observe({ ...config, threshold: 10000 }, space, both);
  assert.ok(net.some((e) => e.accessible));
  assert.ok(reconstruct(net, config, 'all').every((e) => !e.fits.length));
});

test('inclined selection only changes Auger and zero noise preserves original times', () => {
  const pt = { ra: 0, dec: 0 };
  assert.ok(observe(config, space, pt).every((e) => !e.accessible));
  assert.deepEqual(
    observe({ ...config, sample: 'inclined' }, space, pt).map((e) => e.accessible),
    [false, true, false]
  );
  const c = { ...config, noise: 0 };
  const net = observe(c, space, both);
  for (const p of net[0].times) assert.equal(p.time, net[0].detector.stations[p.id - 1].delay * 1000);
  assert.equal(reconstruct(net, c, 'wls')[0].fits[0].fit.chi2, null);
});
