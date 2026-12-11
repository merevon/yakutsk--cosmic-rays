import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apparentArrival, equatorialToGalactic, hammer, skyForEvent, wrapDegrees} from '../src/sky/coordinates.mjs';
import {syntheticSample} from '../src/sky/sample.mjs';
import {defaults, nuclei, simulate} from '../src/particle/model.mjs';

test('ICRS Galactic centre and north Galactic pole match reference coordinates', () => {
  const centre = equatorialToGalactic({longitude: 266.4051, latitude: -28.936175});
  assert.ok(Math.min(centre.longitude, 360 - centre.longitude) < 0.0001);
  assert.ok(Math.abs(centre.latitude) < 0.0001);
  const pole = equatorialToGalactic({longitude: 192.85948, latitude: 27.12825});
  assert.ok(Math.abs(pole.latitude - 90) < 0.0001);
});

test('apparent eastward velocity moves the arrival towards lower right ascension', () => {
  const source = {longitude: 0.5, latitude: 0};
  const arrival = apparentArrival(source, {east: Math.tan(Math.PI / 180), north: 0});
  assert.ok(Math.abs(arrival.longitude - 359.5) < 1e-10);
  assert.equal(arrival.latitude, 0);
});

test('source and arrival coincide with fields disabled and both maps handle unavailable arrival', () => {
  const withoutFields = simulate({...defaults, intergalactic: false, galaxy: false, host: false});
  const sky = skyForEvent(withoutFields);
  assert.deepEqual(sky.equatorial.source, sky.equatorial.arrival);
  assert.deepEqual(sky.galactic.source, sky.galactic.arrival);
  const strong = skyForEvent(simulate({...defaults, nucleus: nuclei.iron, energy: 1, extraField: 10}));
  assert.equal(strong.equatorial.arrival, null);
  assert.equal(strong.galactic.arrival, null);
});

test('Hammer projection increases celestial longitude towards the left', () => {
  assert.deepEqual(hammer(180, 0, 180).y, 0);
  assert.ok(hammer(210, 0, 180).x < 0);
  assert.ok(hammer(150, 0, 180).x > 0);
  assert.equal(wrapDegrees(360), 0);
});

test('phase rotates the histogram while preserving the Rayleigh statistic', () => {
  const first = syntheticSample(288, 20, 0);
  const rotated = syntheticSample(288, 20, 120);
  assert.deepEqual(rotated.counts, first.counts.slice(-4).concat(first.counts.slice(0, -4)));
  assert.equal(rotated.counts.reduce((sum, value) => sum + value, 0), 288);
  assert.ok(Math.abs(rotated.expected.reduce((sum, value) => sum + value, 0) - 288) < 1e-9);
  assert.ok(Math.abs(rotated.amplitude - first.amplitude) < 1e-10);
  assert.ok(Math.abs(rotated.p - first.p) < 1e-12);
});
