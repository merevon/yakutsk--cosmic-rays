import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {amplitudeAtPower, csvResults, nearestIndex, selectCell, validateData} from '../src/power-model.mjs';
import {plotGeometry} from '../src/heatmap.mjs';

const data = JSON.parse(await readFile(new URL('../data/power-map.json', import.meta.url), 'utf8'));

test('bundled Monte Carlo grid is valid and gives about 5% false positives at A=0', () => {
  assert.equal(validateData(data), data);
  assert.equal(data.sizes.length * data.amplitudes.length, 160);
  assert.ok(data.power.every(row => Math.abs(row[0] - 0.05) < 0.01));
  assert.throws(() => validateData({...data, power: data.power.slice(1)}));
  assert.throws(() => validateData({...data, amplitudes: [0, 3, 2]}));
});

test('selection uses the exact tabulated values at 20% and the two reference sizes', () => {
  const column = data.amplitudes.indexOf(20);
  assert.equal(selectCell(data, data.sizes.indexOf(288), column).power, 0.5705);
  assert.equal(selectCell(data, data.sizes.indexOf(523), column).power, 0.83815);
});

test('80% level is interpolated between successive amplitudes', () => {
  assert.ok(Math.abs(amplitudeAtPower([0, 5, 10], [0.05, 0.7, 0.9]) - 7.5) < 1e-10);
  assert.equal(amplitudeAtPower([0, 5], [0.05, 0.45]), null);
  const largerSample = data.power[data.sizes.indexOf(523)];
  assert.ok(Math.abs(amplitudeAtPower(data.amplitudes, largerSample) - 19.14) < 0.01);
});

test('plot and inverse coordinates identify the selected physical sizes and amplitudes', () => {
  const plot = plotGeometry(700, 440, data);
  assert.equal(nearestIndex(data.sizes, plot.sizeAt(plot.y(523))), data.sizes.indexOf(523));
  assert.equal(nearestIndex(data.amplitudes, plot.amplitudeAt(plot.x(20))), data.amplitudes.indexOf(20));
});

test('CSV export contains one row per scenario with stable column names', () => {
  const lines = csvResults(data).trim().split('\n');
  assert.equal(lines.length, 161);
  assert.equal(lines[0], 'n_events,amplitude_percent,detection_probability,mc_standard_error');
  assert.ok(lines.some(line => line.startsWith('288,20,0.5705,')));
});
