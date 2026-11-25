import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSmartUnit, snapLogValue } from './smartUnit';

test('formatSmartUnit scales lengths, angles, and optical powers cleanly across wide ranges', () => {
  assert.deepEqual(formatSmartUnit(159361, 'mm'), { valueText: '159.4', unit: 'm' });
  assert.deepEqual(formatSmartUnit(2.4e6, 'mm'), { valueText: '2.4', unit: 'km' });
  assert.deepEqual(formatSmartUnit(0.03382, 'mm'), { valueText: '33.82', unit: 'μm' });
  assert.deepEqual(formatSmartUnit(0.83875, 'μm'), { valueText: '838.8', unit: 'nm' });
  assert.deepEqual(formatSmartUnit(1450, 'μm'), { valueText: '1.45', unit: 'mm' });
  assert.deepEqual(formatSmartUnit(532, 'nm'), { valueText: '532', unit: 'nm' });
  assert.deepEqual(formatSmartUnit(0.0042, 'mrad'), { valueText: '4.2', unit: 'μrad' });
  assert.deepEqual(formatSmartUnit(1500, 'mrad'), { valueText: '1.5', unit: 'rad' });
  assert.deepEqual(formatSmartUnit(0.25, 'mW'), { valueText: '250', unit: 'μW' });
  assert.deepEqual(formatSmartUnit(0.0005, 'mW'), { valueText: '500', unit: 'nW' });
  assert.deepEqual(formatSmartUnit(1500, 'mW'), { valueText: '1.5', unit: 'W' });
  assert.deepEqual(formatSmartUnit(0, 'mW'), { valueText: '0', unit: 'mW' });
  assert.deepEqual(formatSmartUnit(Infinity, 'mm'), { valueText: '∞', unit: '' });
  assert.deepEqual(formatSmartUnit(null, 'mm'), { valueText: '—', unit: '' });
});

test('snapLogValue produces clean magnitude-aware increments within bounds', () => {
  assert.equal(snapLogValue(0.46454, 0.01, 20), 0.46);
  assert.equal(snapLogValue(0.03482, 0.01, 20), 0.035);
  assert.equal(snapLogValue(3.437, 0.01, 20), 3.45);
  assert.equal(snapLogValue(12.37, 5, 1000), 12.4);
  assert.equal(snapLogValue(67.34, 5, 1000), 67.5);
  assert.equal(snapLogValue(248.62, 5, 1000), 249);
  assert.equal(snapLogValue(843.2, 5, 2000), 845);
  assert.equal(snapLogValue(0.001, 0.01, 20), 0.01);
  assert.equal(snapLogValue(5000, 0.01, 20), 20);
});
