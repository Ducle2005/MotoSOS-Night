import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRouteCumulativeProfile,
  computeBearing,
  computeRemainingEtaMinutes,
  interpolateAlongLineString,
  MECHANIC_ANIMATION_DURATION_MS,
  sampleRouteAtProgress,
} from './routeAnimationMath';

const SAMPLE_COORDS: [number, number][] = [
  [106.695, 10.781],
  [106.698, 10.781],
  [106.701, 10.777],
];

test('route profile computes exact cumulative Haversine distances', () => {
  const profile = buildRouteCumulativeProfile(SAMPLE_COORDS);
  assert.equal(profile.cumulativeMeters.length, 3);
  assert.equal(profile.cumulativeMeters[0], 0);
  assert.ok(profile.cumulativeMeters[1] > 250);
  assert.ok(profile.totalMeters > 700 && profile.totalMeters < 1000);
  assert.equal(MECHANIC_ANIMATION_DURATION_MS, 50_000);
});

test('sampleRouteAtProgress locks start exactly to coordinates[0] and trims passed segments dynamically', () => {
  const profile = buildRouteCumulativeProfile(SAMPLE_COORDS);

  const atStart = sampleRouteAtProgress(SAMPLE_COORDS, profile, 0);
  assert.deepEqual(atStart.currentPos, SAMPLE_COORDS[0]);
  assert.equal(atStart.remainingCoordinates.length, 3);
  assert.deepEqual(atStart.remainingCoordinates[0], SAMPLE_COORDS[0]);

  const atMid = sampleRouteAtProgress(SAMPLE_COORDS, profile, 0.55);
  assert.equal(atMid.segmentIndex, 1);
  assert.deepEqual(atMid.remainingCoordinates[0], atMid.currentPos);
  assert.deepEqual(atMid.remainingCoordinates[1], SAMPLE_COORDS[2]);
  assert.equal(atMid.remainingCoordinates.length, 2);

  const atEnd = sampleRouteAtProgress(SAMPLE_COORDS, profile, 1);
  assert.deepEqual(atEnd.currentPos, SAMPLE_COORDS[2]);
  assert.deepEqual(atEnd.remainingCoordinates, []);
  assert.equal(atEnd.remainingFraction, 0);
});

test('computeRemainingEtaMinutes counts down proportionally with remaining route fraction', () => {
  assert.equal(computeRemainingEtaMinutes(5, 1), 5);
  assert.equal(computeRemainingEtaMinutes(5, 0.6), 3);
  assert.equal(computeRemainingEtaMinutes(5, 0.25), 2);
  assert.equal(computeRemainingEtaMinutes(5, 0.05), 1);
  assert.equal(computeRemainingEtaMinutes(5, 0), 0);
});

test('computeBearing accurately computes directional heading in degrees 0-360', () => {
  // Due North (lat increases)
  const bearingNorth = computeBearing([106.7, 10.7], [106.7, 10.8]);
  assert.ok(Math.abs(bearingNorth - 0) < 0.5 || Math.abs(bearingNorth - 360) < 0.5);

  // Due East (lng increases)
  const bearingEast = computeBearing([106.7, 10.7], [106.8, 10.7]);
  assert.ok(Math.abs(bearingEast - 90) < 1);

  // Due South (lat decreases)
  const bearingSouth = computeBearing([106.7, 10.8], [106.7, 10.7]);
  assert.ok(Math.abs(bearingSouth - 180) < 1);

  // Due West (lng decreases)
  const bearingWest = computeBearing([106.8, 10.7], [106.7, 10.7]);
  assert.ok(Math.abs(bearingWest - 270) < 1);

  // Identical point
  assert.equal(computeBearing([106.7, 10.7], [106.7, 10.7]), 0);
});

test('interpolateAlongLineString smoothly interpolates position, bearing and remaining route', () => {
  // Progress 0: at coordinates[0]
  const atZero = interpolateAlongLineString(SAMPLE_COORDS, 0);
  assert.deepEqual(atZero.coord, SAMPLE_COORDS[0]);
  assert.ok(atZero.bearing > 80 && atZero.bearing < 100); // Heading East
  assert.equal(atZero.remainingCoords.length, 3);
  assert.deepEqual(atZero.remainingCoords[0], SAMPLE_COORDS[0]);

  // Progress 0.2: on first segment (between coords[0] and coords[1])
  const atMid = interpolateAlongLineString(SAMPLE_COORDS, 0.2);
  assert.ok(atMid.coord[0] > SAMPLE_COORDS[0][0] && atMid.coord[0] <= SAMPLE_COORDS[1][0]);
  assert.deepEqual(atMid.remainingCoords[0], atMid.coord);
  assert.equal(atMid.remainingCoords.length, 3);

  // Progress 0.6: on second segment (between coords[1] and coords[2])
  const atSeg2 = interpolateAlongLineString(SAMPLE_COORDS, 0.6);
  assert.ok(atSeg2.coord[0] > SAMPLE_COORDS[1][0] && atSeg2.coord[0] <= SAMPLE_COORDS[2][0]);
  assert.deepEqual(atSeg2.remainingCoords[0], atSeg2.coord);
  assert.equal(atSeg2.remainingCoords.length, 2);

  // Progress 1.0: reached end
  const atEnd = interpolateAlongLineString(SAMPLE_COORDS, 1);
  assert.deepEqual(atEnd.coord, SAMPLE_COORDS[2]);
  assert.deepEqual(atEnd.remainingCoords, []);

  // Empty coords handling
  const atEmpty = interpolateAlongLineString([], 0.5);
  assert.deepEqual(atEmpty.coord, [0, 0]);
  assert.equal(atEmpty.totalMeters, 0);
});
