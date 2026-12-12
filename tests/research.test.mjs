import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDate, demonstration, inspectCatalogue} from '../src/research/data.mjs';
import {estimate, catalogueStudy, calibrateCatalogue, energyEdges, energyThresholds} from '../src/research/statistics.mjs';
import {simulateHarmonic, simulateSystematics, requiredEvents, wilson} from '../src/research/simulations.mjs';
import {approximatePower, harmonic} from '../src/lab/rayleigh.mjs';

const settings = {mainEnergy: 8, mainZenith: 60, edges: energyEdges, thresholds: energyThresholds, injection: .2, alpha: .05};
const close = (actual, expected, tolerance = 1e-10) => assert.ok(
  Math.abs(actual - expected) <= tolerance, String(actual) + ' != ' + expected,
);
const event = (ra, energy, zenith = 30, date = '2000-01-03') => ({ra, energy, zenith, date});

test('second harmonic has 180-degree phase period and undefined phase at zero', () => {
  const values = [20, 200];
  close(harmonic(values, 2).phase, 20);
  close(harmonic(values, 2).amplitude, 2);
  assert.equal(estimate([0, 90, 180, 270], 2).phase, null);
  assert.equal(estimate(values, 2).phaseError, null);
  assert.equal(estimate([], 1).upper, null);
  const clustered = Array.from({length: 100}, (_, i) => (355 + i % 12) % 360);
  assert.ok(estimate(clustered).phaseError < 3);
});

test('catalogue quality counts dates, zeros, duplicate rows, invalid rows and missing fields', () => {
  const input = [
    'sd_energy;sd_ra;sd_dec;sd_theta;event_date;sd_l;sd_b;gpstime;sd_exposure',
    [18 + Math.log10(8), 0, 0, .5, '2000-02-29', 96.337, -60.189, 123, 0].join(';'),
    [18 + Math.log10(8), 0, 0, .5, '2000-02-29', 96.337, -60.189, 123, 0].join(';'),
    '19;361;15;0.8;2001-02-29;0;0;;0',
    '19;10;20;0.499999999;01.03.2001;;;0;0',
    '19;120;45;0.8;;;;;0',
  ].join('\n');
  const {events, quality} = inspectCatalogue('\ufeff' + input);
  assert.equal(quality.rows, 5);
  assert.equal(quality.duplicates, 1);
  assert.equal(quality.rejected, 1);
  assert.equal(quality.columns.sd_exposure.zeros, 5);
  assert.equal(quality.columns.gpstime.missing, 2);
  assert.equal(quality.columns.event_date.invalid, 1);
  assert.equal(quality.dated, 2);
  assert.equal(quality.galactic.n, 1);
  assert.ok(quality.galactic.median < .01);
  assert.equal(Object.fromEntries(quality.stages)['4to8'], 1);
  assert.equal(Object.fromEntries(quality.stages).above8, 1);
  assert.equal(events[2].date, null);
  assert.equal(calendarDate('01/12/2018'), '2018-12-01');
  assert.equal(calendarDate('31.02.2002'), null);
});

test('interval endpoints, zenith inclusion and date-free events are handled explicitly', () => {
  const data = [event(10, 4), event(80, 8, 60), event(150, 8.1), event(205, 20, 31, null), event(240, 33, 60.1)];
  const {study} = catalogueStudy(data, settings);
  const rows = new Map(study.rows.map(row => [row.id, row]));
  assert.equal(rows.get('low').harmonic.n, 1);
  assert.equal(rows.get('high').harmonic.n, 2);
  assert.equal(rows.get('zenith-0').harmonic.n, 1);
  assert.equal(rows.get('interval-4').harmonic.n, 0);
  assert.equal(study.temporal.dated, 1);
  assert.equal(study.temporal.byYear[0].omitted.n, 0);
});

test('subtractive jackknife agrees with brute-force fits', () => {
  const data = [event(5, 9), event(51, 10), event(123, 12, 40, '2002-05-01'), event(321, 17, 30, '2003-01-01')];
  const {study} = catalogueStudy(data, settings);
  const full = study.orders[0];
  const out = data.map((_, i) => estimate(data.filter((_, j) => i !== j).map(row => row.ra)));
  close(study.influence.maxVectorShift, Math.max(...out.map(row => Math.hypot(full.a - row.a, full.b - row.b))));
  close(study.temporal.byYear[0].omitted.amplitude, estimate([123, 321]).amplitude);
  assert.equal(Object.keys(study.influence).length, 5);
});

test('conditional Monte Carlo preserves identical memberships and calibrates the joint scan', () => {
  const data = Array.from({length: 50}, (_, i) => event(i % 2 ? 20 : 100, 9));
  const {study, indices} = catalogueStudy(data, settings);
  const a = calibrateCatalogue(study, indices, 199, 1104);
  assert.deepEqual(a, calibrateCatalogue(study, indices, 199, 1104));
  assert.equal(a.rows['threshold-0'], a.rows['threshold-3']);
  assert.ok(a.families.joint.p >= a.families.threshold.p);
  assert.ok(a.families.joint.p >= 1 / 200);
  assert.equal(a.rows['interval-0'], null);
});

test('full demo is seeded with real calendar dates and a deterministic input harmonic', () => {
  const {events, quality} = demonstration();
  assert.equal(events.length, 2800);
  assert.equal(quality.dated, 2800);
  close(harmonic(events.map(row => row.ra)).amplitude, .18, .05);
});

test('power inversion is minimal and event-level calibration agrees with the isotropic null', () => {
  const n = requiredEvents(.2, .05, .8);
  assert.equal(n, 482);
  assert.ok(approximatePower(n - 1, .2, .05) < .8);
  assert.ok(approximatePower(n, .2, .05) >= .8);
  assert.equal(requiredEvents(0, .05, .8), null);
  assert.ok(wilson(0, 100)[1] > 0);
  const a = simulateHarmonic({n: 288, amplitude: .2, phase: 22, alpha: .05, trials: 3000, seed: 8});
  close(a.falseAlarm, .05, .016);
  close(a.power, .5655, .033);
  assert.ok(a.phaseRMS > 0);
  close(a.recoveredPhase, 22, 3);
  assert.throws(() => simulateHarmonic({n: 30000, amplitude: .3, phase: 20, alpha: .05, trials: 10001, seed: 1}), /size-limit/);
});

test('directional systematics recover injected spurious coefficients', () => {
  const rows = simulateSystematics({n: 600, trials: 800, seed: 9, amplitude: 0, phase: 22, threshold: 4,
    acceptance: .25, season: .5, relativeCut: .2, energyError: .1, directionError: 10, tail: 3});
  const by = new Map(rows.map(row => [row.id, row]));
  close(by.get('baseline').meanA, 0, .026);
  close(by.get('exposure').meanA, .25, .026);
  close(by.get('season').meanA, .5 * .25 / 2, .032);
  assert.ok(by.get('small').meanR > by.get('baseline').meanR);
  assert.ok(by.get('cut').meanN < by.get('baseline').meanN);
});
