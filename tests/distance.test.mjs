import assert from 'node:assert/strict';
import {test} from 'node:test';
import {distanceYards, interpolateGeo, elevationPlayingAdjustmentYards} from '../js/distance.js';

const origin = {lat: 0, lng: 0};
test('one degree at the equator is approximately 121600 yards', () => {
  assert.ok(Math.abs(distanceYards(origin, {lat: 0, lng: 1}) - 121600) < 100);
});
test('distance is symmetric and zero at identical points', () => {
  const other = {lat: 41, lng: -88};
  assert.equal(distanceYards(origin, origin), 0);
  assert.equal(distanceYards(origin, other), distanceYards(other, origin));
});
test('invalid coordinates cannot produce usable yardage', () => {
  for (const invalid of [null, {}, {lat: 91, lng: 0}, {lat: 0, lng: -181}, {lat: '0', lng: 0}, {lat: NaN, lng: 0}]) {
    assert.ok(Number.isNaN(distanceYards(origin, invalid)));
    assert.ok(Number.isNaN(distanceYards(invalid, origin)));
  }
});
test('antipodal distance is finite', () => {
  assert.ok(Number.isFinite(distanceYards(origin, {lat: 0, lng: 180})));
});
test('interpolation preserves endpoints and midpoint', () => {
  const end = {lat: 2, lng: 4};
  assert.deepEqual(interpolateGeo(origin, end, 0), origin);
  assert.deepEqual(interpolateGeo(origin, end, 1), end);
  assert.deepEqual(interpolateGeo(origin, end, 0.5), {lat: 1, lng: 2});
});
test('elevation adjustment preserves uphill and downhill signs', () => {
  assert.ok(Math.abs(elevationPlayingAdjustmentYards(10) - 10.936133) < 0.000001);
  assert.equal(elevationPlayingAdjustmentYards(-10), -elevationPlayingAdjustmentYards(10));
});
