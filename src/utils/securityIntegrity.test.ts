import test from 'node:test';
import assert from 'node:assert/strict';
import { detectEmulatorEnvironment, GpsIntegrityGuard } from './securityIntegrity';

function makeGeoPos(
  lat: number,
  lng: number,
  accuracy = 15,
  timestamp = Date.now(),
  opts: { altitude?: number | null; heading?: number | null; mocked?: boolean } = {},
): GeolocationPosition {
  const pos = {
    coords: {
      latitude: lat,
      longitude: lng,
      accuracy,
      altitude: opts.altitude !== undefined ? opts.altitude : 12,
      altitudeAccuracy: 5,
      heading: opts.heading !== undefined ? opts.heading : 90,
      speed: 5,
      toJSON: () => ({}),
    },
    timestamp,
    toJSON: () => ({}),
  } as unknown as GeolocationPosition & { mocked?: boolean };
  if (opts.mocked) pos.mocked = true;
  return pos;
}

test('GpsIntegrityGuard accepts realistic motorbike GPS movement', () => {
  const guard = new GpsIntegrityGuard();
  const t0 = 1_700_000_000_000;
  const p1 = makeGeoPos(10.7769, 106.7009, 15, t0);
  const p2 = makeGeoPos(10.7772, 106.7012, 12, t0 + 5000); // ~47m in 5s ≈ 34 km/h
  assert.equal(guard.verifyPositionSample(p1).valid, true);
  assert.equal(guard.verifyPositionSample(p2).valid, true);
});

test('GpsIntegrityGuard blocks teleportation exceeding 140 km/h', () => {
  const guard = new GpsIntegrityGuard();
  const t0 = 1_700_000_000_000;
  const res = guard.verifyPositionSample(makeGeoPos(10.82, 106.75, 10, t0 + 3000), {
    lat: 10.7769,
    lng: 106.7009,
    timestamp: t0,
    accuracy: 10,
  });
  assert.equal(res.valid, false);
  assert.equal(res.code, 'FAKE_GPS_TELEPORT');
});

test('GpsIntegrityGuard flags synthetic GPS (accuracy <= 0 or 3x repeated integer <= 3m with null altitude/heading)', () => {
  const guard = new GpsIntegrityGuard();
  const badAcc = guard.verifyPositionSample(makeGeoPos(10.7769, 106.7009, 0));
  assert.equal(badAcc.valid, false);
  assert.equal(badAcc.code, 'FAKE_GPS_SYNTHETIC');

  const t0 = 1_700_000_000_000;
  assert.equal(
    guard.verifyPositionSample(makeGeoPos(10.7769, 106.7009, 1, t0, { altitude: null, heading: null })).valid,
    true,
  );
  assert.equal(
    guard.verifyPositionSample(makeGeoPos(10.7770, 106.7010, 2, t0 + 3000, { altitude: null, heading: null })).valid,
    true,
  );
  const third = guard.verifyPositionSample(
    makeGeoPos(10.7771, 106.7011, 1, t0 + 6000, { altitude: null, heading: null }),
  );
  assert.equal(third.valid, false);
  assert.equal(third.code, 'FAKE_GPS_SYNTHETIC');
});

test('GpsIntegrityGuard blocks native mocked flag and detectEmulatorEnvironment runs safely in Node', () => {
  const guard = new GpsIntegrityGuard();
  const mocked = guard.verifyPositionSample(makeGeoPos(10.7769, 106.7009, 10, Date.now(), { mocked: true }));
  assert.equal(mocked.valid, false);
  assert.equal(mocked.code, 'FAKE_GPS_MOCKED');

  const emu = detectEmulatorEnvironment();
  assert.equal(emu.isEmulator, false);
  assert.deepEqual(emu.reasons, []);
});
