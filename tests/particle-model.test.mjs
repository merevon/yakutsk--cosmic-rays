import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atmospherePath, defaults, nuclei, showerProfile, simulate, simulateAtObservatory, simulateSpace} from '../src/particle/model.mjs';
import {acceptanceRim, dot3, entryDirection, geographicBasis, observatories, surfaceLayout, withinAcceptance} from '../src/particle/observatories.mjs';

test('five-layer column gives sea-level overburden and increases towards the horizon', () => {
  const vertical = atmospherePath(0, 0);
  assert.ok(Math.abs(vertical.depth - 1036) < 3);
  assert.ok(atmospherePath(55, 0).depth > vertical.depth);
  assert.ok(atmospherePath(0, 4).depth < vertical.depth);
});

test('with all magnetic fields off the path is straight and starts and ends on the axis', () => {
  const space = simulateSpace({...defaults, intergalactic: false, galaxy: false, host: false});
  assert.equal(space.valid, true);
  assert.equal(space.radians, 0);
  assert.equal(space.arrival, 0);
  assert.ok(space.path.every(point => point.x === 0 && point.y === 0));
  assert.ok(Math.abs(space.path.at(-1).s - defaults.distance) < 1e-8);
});

test('magnetic trajectory hits Earth and rejects a strong-field low-rigidity scenario', () => {
  const space = simulateSpace(defaults);
  assert.ok(space.radians > 0 && space.arrival > 0);
  assert.equal(space.path.at(-1).x, 0);
  assert.equal(space.path.at(-1).y, 0);
  const strong = simulateSpace({...defaults, nucleus: nuclei.iron, energy: 1, extraField: 10});
  assert.equal(strong.valid, false);
  assert.equal(strong.arrival, null);
  assert.equal(strong.path.length, 0);
});

test('the optional host field affects transport and magnetic toggles preserve the fixed shower', () => {
  const base = simulate(defaults);
  const field = simulate({...defaults, host: true});
  assert.ok(field.space.radians > base.space.radians);
  assert.deepEqual(field.shower, base.shower);
  assert.deepEqual(field.detector, base.detector);
});

test('seed reproduces the event and the longitudinal profile peaks at the predicted Xmax', () => {
  const a = simulate(defaults);
  assert.deepEqual(a, simulate(defaults));
  assert.notEqual(a.shower.first.depth, simulate({...defaults, seed: 7777}).shower.first.depth);
  assert.equal(showerProfile(a.shower.first.depth, a.shower), 0);
  assert.equal(showerProfile(a.shower.maximum, a.shower), 1);
  assert.ok(a.shower.maximum > a.shower.first.depth);
  assert.ok(a.shower.first.h > defaults.height);
});

test('all stations report consistent nonnegative counts, timing and thresholds', () => {
  const {detector} = simulate(defaults);
  assert.equal(detector.stations.length, 19);
  assert.equal(Math.min(...detector.stations.map(s => s.delay)), 0);
  assert.ok(detector.stations.some(s => s.triggered));
  for (const station of detector.stations) {
    assert.ok(station.mu >= 0 && station.em >= 0 && station.delay >= 0);
    assert.equal(station.total, station.mu + station.em);
    assert.equal(station.triggered, station.total >= defaults.threshold);
  }
  assert.ok(simulate({...defaults, threshold: 1000}).detector.stations.every(s => !s.triggered));
});

test('named arrays have their documented surface counts and baseline lattice spacing', () => {
  assert.deepEqual(observatories.map(site => surfaceLayout(site).length), [58, 1660, 507]);
  for (const site of observatories) {
    const positions = surfaceLayout(site);
    const unique = new Set(positions.map(({x, y}) => x + ',' + y));
    assert.equal(unique.size, site.count);
    const nearest = Math.min(...positions.slice(1).map(point => Math.hypot(point.x - positions[0].x, point.y - positions[0].y)));
    const spacing = site.id === 'yakutsk' ? .25 : site.spacing;
    assert.ok(Math.abs(nearest - spacing) < 1e-10);
  }
});

test('each cone and local entry ray make the requested angle with the local vertical', () => {
  for (const site of observatories) {
    const {up} = geographicBasis(site.latitude, site.longitude);
    const zenithDot = Math.cos(site.zenith * Math.PI / 180);
    assert.ok(Math.abs(dot3(entryDirection(site, site.zenith), up) - zenithDot) < 1e-12);
    for (const point of acceptanceRim(site, .16)) {
      const direction = point.map((value, i) => value - up[i]);
      assert.ok(Math.abs(dot3(direction, up) / Math.hypot(...direction) - zenithDot) < 1e-12);
    }
    assert.equal(withinAcceptance(site, site.zenith), true);
    assert.equal(withinAcceptance(site, site.zenith + .01), false);
  }
});

test('site selection preserves the space trajectory and gates the local station response', () => {
  const initial = simulate(defaults);
  const [yakutsk, auger, ta] = observatories;
  const north = simulateAtObservatory(initial, yakutsk, 55);
  const south = simulateAtObservatory(initial, auger, 55);
  assert.equal(north.space, initial.space);
  assert.equal(south.space, initial.space);
  assert.ok(north.shower.depth > south.shower.depth);
  assert.equal(south.detector.inAcceptance, true);
  const excluded = simulateAtObservatory(initial, ta, 55);
  assert.equal(excluded.detector.inAcceptance, false);
  assert.ok(excluded.detector.stations.some(station => station.total >= initial.config.threshold));
  assert.ok(excluded.detector.stations.every(station => !station.triggered));
});
