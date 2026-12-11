import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {angleToPixel, pixelCenter} from '../src/lab/healpix.mjs';
import {makeSkyGrid, diskKernel, analyseMaps, signedLiMa} from '../src/lab/maps.mjs';
import {makeDemoCatalogue, parseCatalogue, selectEvents} from '../src/lab/catalogue.mjs';
import {approximatePower, calibrateRayleigh, rayleigh} from '../src/lab/rayleigh.mjs';
import {equatorialToGalactic, galacticToEquatorial, hammer, inverseHammer} from '../src/sky/coordinates.mjs';

const fixture = JSON.parse(await readFile(new URL('./reference.json', import.meta.url), 'utf8'));
const events = fixture.events.map(([ra, dec, energy, zenith]) => ({ra, dec, energy, zenith}));
const selected = selectEvents(events, 4);
const near = (a, b, delta = 1e-10) => assert.ok(Math.abs(a - b) <= delta, a + ' expected near ' + b);

test('notebook selection and Rayleigh values agree with independent Python', () => {
  assert.equal(selected.length, fixture.selected_n);
  const measured = rayleigh(selected.map(event => event.ra));
  [measured.amplitude, measured.phase, measured.p].forEach((value, i) => near(value, fixture.rayleigh[i]));
  assert.equal(rayleigh([0, 90, 180, 270]).phase, null);
  assert.equal(rayleigh([]).p, null);
});

test('both CSV formats are supported and energy and zenith boundaries are explicit', () => {
  const notebook = 'sd_energy;sd_ra;sd_dec;sd_theta\n' + (18 + Math.log10(8)) + ';370;45;0.5\n19;9;45;0.49999';
  assert.equal(selectEvents(parseCatalogue(notebook), 8).length, 0);
  assert.equal(selectEvents(parseCatalogue(notebook), 4)[0].ra, 10);
  const canonical = 'energy_eev,ra_deg,dec_deg,zenith_deg\n"8","-1",20,60\n9,11,30,61';
  assert.equal(selectEvents(parseCatalogue(canonical), 8).length, 0);
  assert.equal(selectEvents(parseCatalogue(canonical), 4)[0].ra, 359);
  assert.throws(() => parseCatalogue('energy_eev,ra_deg,dec_deg,zenith_deg\n8,10,101,25'), /Invalid/);
});

test('demonstration generation and bounded selection are seeded and deterministic', () => {
  const demo = makeDemoCatalogue(100);
  assert.deepEqual(demo, makeDemoCatalogue(100));
  const cap = selectEvents(demo, 4, 15);
  assert.equal(cap.length, 15);
  assert.equal(new Set(cap).size, cap.length);
  assert.deepEqual(cap, selectEvents(demo, 4, 15));
});

test('HEALPix assignment, geometric exposure and map statistics agree with healpy/NumPy', () => {
  const grid = makeSkyGrid(fixture.nside);
  const kernels = diskKernel(grid, fixture.radius_deg);
  const maps = analyseMaps(selected, grid, kernels);
  near(grid.exposure.reduce((sum, value) => sum + value, 0), 1);
  assert.deepEqual(selected.map(event => angleToPixel(grid.nside, event.ra, event.dec)), fixture.event_pixels);
  for (const [i, lon, lat, count, exposure, flux, significance] of fixture.probes) {
    const center = pixelCenter(grid.nside, i);
    near(center.longitude, lon);
    near(center.latitude, lat);
    assert.equal(angleToPixel(grid.nside, lon, lat), i);
    assert.equal(maps.count[i], count);
    near(maps.exposure[i], exposure);
    if (flux === null) {
      assert.ok(Number.isNaN(maps.flux[i]));
      assert.ok(Number.isNaN(maps.significance[i]));
    } else {
      near(maps.flux[i], flux);
      near(maps.significance[i], significance);
    }
  }
  assert.equal(signedLiMa(25, 75, 0.25), 0);
  assert.ok(signedLiMa(0, 100, 0.25) < 0);
  assert.ok(signedLiMa(100, 0, 0.25) > 0);
});

test('noncentral power matches the independent SciPy approximation and simulations are reproducible', () => {
  for (const [n, amplitude, expected] of fixture.analytic_power) near(approximatePower(n, amplitude), expected, 1e-10);
  const scenario = {n: 288, amplitude: 0.2, trials: 3000, seed: 777, observedZ: 3};
  const result = calibrateRayleigh(scenario);
  assert.deepEqual(result, calibrateRayleigh(scenario));
  near(result.falseAlarm, 0.05, 0.015);
  near(result.pMonteCarlo, Math.exp(-3), 0.015);
  near(result.power, result.analyticPower, 0.045);
});

test('both spherical coordinate transformations and the Hammer map round-trip', () => {
  const reference = {longitude: 125, latitude: 45};
  const returned = galacticToEquatorial(equatorialToGalactic(reference));
  near(returned.longitude, reference.longitude);
  near(returned.latitude, reference.latitude);
  const point = hammer(reference.longitude, reference.latitude, 180);
  const restored = inverseHammer(point.x, point.y, 180);
  near(restored.longitude, reference.longitude);
  near(restored.latitude, reference.latitude);
  assert.equal(inverseHammer(3, 0, 0), null);
});
