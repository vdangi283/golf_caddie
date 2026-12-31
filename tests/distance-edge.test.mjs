import assert from 'node:assert/strict';
import {test} from 'node:test';
import {distanceYards} from '../js/distance.js';

test('nearby points across the antimeridian remain nearby', () => {
  const yards = distanceYards({lat: 0, lng: 179.999}, {lat: 0, lng: -179.999});
  assert.ok(Math.abs(yards - 243.2) < 1);
});

test('longitude separation shrinks at higher latitudes', () => {
  const equator = distanceYards({lat: 0, lng: 0}, {lat: 0, lng: 0.001});
  const north = distanceYards({lat: 60, lng: 0}, {lat: 60, lng: 0.001});
  assert.ok(Math.abs(north / equator - 0.5) < 0.00001);
});

test('infinite coordinates are rejected', () => {
  assert.ok(Number.isNaN(distanceYards({lat: 0, lng: 0}, {lat: 0, lng: Infinity})));
});
