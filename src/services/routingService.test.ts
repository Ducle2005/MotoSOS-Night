import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeoapifyRoutingUrl,
  buildOsrmRouteUrl,
  buildStraightLine,
  fetchMotorbikeRoute,
  flattenRouteGeometry,
  trimRouteAhead,
} from './routingService';

const KEY_ENV = 'VITE_GEOAPIFY_API_KEY';

function withApiKey<T>(run: () => Promise<T>, key = 'routing-test-key'): Promise<T> {
  const previous = process.env[KEY_ENV];
  process.env[KEY_ENV] = key;
  return run().finally(() => {
    if (previous === undefined) delete process.env[KEY_ENV];
    else process.env[KEY_ENV] = previous;
  });
}

function stubFetch(handler: (url: string) => unknown | null): { calls: string[]; restore: () => void } {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const body = handler(url);
    if (body === null) return new Response('', { status: 500 });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

const START = { lat: 21.02867, lng: 105.85417 };
const END = { lat: 21.03261, lng: 105.85018 };

test('flattenRouteGeometry gộp MultiLineString thành một LineString liên tục', () => {
  const flat = flattenRouteGeometry({
    type: 'MultiLineString',
    coordinates: [
      [[105.85, 21.02], [105.851, 21.021]],
      [[105.852, 21.022], [105.853, 21.023]],
    ],
  });
  assert.deepEqual(flat, [[105.85, 21.02], [105.851, 21.021], [105.852, 21.022], [105.853, 21.023]]);
  assert.deepEqual(
    flattenRouteGeometry({ type: 'LineString', coordinates: [[105.85, 21.02], [105.851, 21.021]] }),
    [[105.85, 21.02], [105.851, 21.021]],
  );
  assert.deepEqual(flattenRouteGeometry({ type: 'Point', coordinates: [105.85, 21.02] }), []);
  assert.deepEqual(flattenRouteGeometry(null), []);
});

test('buildStraightLine và URL 2 tầng đúng đặc tả', () => {
  assert.deepEqual(buildStraightLine(START, END), {
    type: 'LineString',
    coordinates: [[105.85417, 21.02867], [105.85018, 21.03261]],
  });
  const geoapify = buildGeoapifyRoutingUrl(START, END, 'abc 123');
  assert.ok(geoapify.startsWith('https://api.geoapify.com/v1/routing?waypoints=21.02867,105.85417|21.03261,105.85018'));
  assert.ok(geoapify.includes('mode=motorcycle'));
  assert.ok(geoapify.includes('apiKey=abc%20123'));
  assert.ok(buildOsrmRouteUrl(START, END).includes('/105.85417,21.02867;105.85018,21.03261?overview=full&geometries=geojson'));
});

test('fetchMotorbikeRoute ưu tiên Geoapify Routing mode=motorcycle', async () => {
  await withApiKey(async () => {
    const stub = stubFetch((url) => (url.includes('geoapify.com/v1/routing')
      ? {
          features: [{
            properties: { distance: 1500, time: 280 },
            geometry: { type: 'MultiLineString', coordinates: [[[105.85, 21.02], [105.851, 21.021]], [[105.852, 21.022], [105.853, 21.023]]] },
          }],
        }
      : null));
    try {
      const route = await fetchMotorbikeRoute(START, END);
      assert.equal(route.geometry.type, 'LineString');
      assert.equal(route.geometry.coordinates.length, 4);
      assert.equal(route.distanceMeters, 1500);
      assert.equal(route.durationSeconds, 280);
      assert.equal(route.initialEtaMinutes, 5);
      assert.equal(route.lockedTripSeconds, 300);
      assert.ok(stub.calls[0].includes('mode=motorcycle'));
      assert.ok(!stub.calls.some((url) => url.includes('osrm')));
    } finally {
      stub.restore();
    }
  });
});

test('fetchMotorbikeRoute dự phòng OSRM khi Geoapify lỗi', async () => {
  await withApiKey(async () => {
    const stub = stubFetch((url) => (url.includes('project-osrm.org')
      ? { routes: [{ distance: 1200, duration: 185, geometry: { type: 'LineString', coordinates: [[105.85, 21.02], [105.855, 21.025], [105.86, 21.03]] } }] }
      : null));
    try {
      const route = await fetchMotorbikeRoute(START, END);
      assert.deepEqual(route.geometry.coordinates, [[105.85, 21.02], [105.855, 21.025], [105.86, 21.03]]);
      assert.equal(route.distanceMeters, 1200);
      assert.equal(route.durationSeconds, 185);
      assert.equal(route.initialEtaMinutes, 3);
      assert.equal(route.lockedTripSeconds, 180);
      assert.ok(stub.calls.some((url) => url.includes('project-osrm.org/route/v1/driving')));
    } finally {
      stub.restore();
    }
  });
});

test('fetchMotorbikeRoute không bao giờ rỗng: cả 2 API lỗi → nối thẳng 2 điểm + tính vận tốc 30km/h', async () => {
  await withApiKey(async () => {
    const stub = stubFetch(() => null);
    try {
      const route = await fetchMotorbikeRoute(START, END);
      assert.deepEqual(route.geometry, buildStraightLine(START, END));
      assert.ok(route.distanceMeters > 400);
      assert.ok(route.durationSeconds >= 60);
      assert.equal(route.lockedTripSeconds, route.initialEtaMinutes * 60);
    } finally {
      stub.restore();
    }
  });
  // Không có API key vẫn thử OSRM; nếu mạng lỗi thì trả về đường nối trực tiếp.
  const previous = process.env[KEY_ENV];
  delete process.env[KEY_ENV];
  const offline = stubFetch(() => null);
  try {
    const route = await fetchMotorbikeRoute(START, END);
    assert.deepEqual(route.geometry, buildStraightLine(START, END));
    assert.ok(!offline.calls.some((url) => url.includes('geoapify.com/v1/routing')));
  } finally {
    offline.restore();
    if (previous !== undefined) process.env[KEY_ENV] = previous;
  }
});

test('trimRouteAhead cắt phần đường phía sau và ghim đầu tuyến vào vị trí thợ', () => {
  const coordinates: [number, number][] = [
    [105.8500, 21.0200],
    [105.8510, 21.0210],
    [105.8520, 21.0220],
    [105.8530, 21.0230],
    [105.8540, 21.0240],
  ];
  const trimmed = trimRouteAhead(coordinates, { lat: 21.0220, lng: 105.8520 });
  assert.equal(trimmed.length, 4);
  assert.deepEqual(trimmed[0], [105.8520, 21.0220]);

  // Thợ ở quá xa tuyến (> 120m) → giữ nguyên toàn bộ tuyến.
  assert.equal(trimRouteAhead(coordinates, { lat: 21.1, lng: 105.95 }).length, 5);
});
