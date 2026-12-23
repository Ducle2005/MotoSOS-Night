import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCATION_PERMISSION_MESSAGE,
  buildPlaceSearchUrl,
  checkLocationPermissionState,
  formatGeoapifyReverseAddress,
  formatNominatimReverseAddress,
  getAccurateDevicePosition,
  reverseGeocodeVN,
  searchPlacesVN,
  subscribeLocationPermissionChange,
} from './locationService';

const GEOAPIFY_KEY_ENV = 'VITE_GEOAPIFY_API_KEY';

function withGeoapifyKey<T>(run: () => Promise<T>): Promise<T> {
  const previous = process.env[GEOAPIFY_KEY_ENV];
  process.env[GEOAPIFY_KEY_ENV] = 'test-geoapify-key';
  return run().finally(() => {
    if (previous === undefined) delete process.env[GEOAPIFY_KEY_ENV];
    else process.env[GEOAPIFY_KEY_ENV] = previous;
  });
}

function stubGeolocation(
  impl: (ok: PositionCallback, fail?: PositionErrorCallback | null, options?: PositionOptions) => void,
): () => void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: { geolocation: { getCurrentPosition: impl } },
  });
  return () => {
    if (previous) Object.defineProperty(globalThis, 'navigator', previous);
    else delete (globalThis as { navigator?: unknown }).navigator;
  };
}

type JsonHandler = (url: string) => unknown | null;

function stubFetch(handler: JsonHandler): { calls: string[]; restore: () => void } {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const body = handler(url);
    if (body === null) return new Response('', { status: 500 });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

const positionOf = (latitude: number, longitude: number, accuracy: number): GeolocationPosition =>
  ({ coords: { latitude, longitude, accuracy } }) as unknown as GeolocationPosition;

test('getAccurateDevicePosition ưu tiên tầng GPS chính xác cao và làm tròn sai số', async () => {
  const seen: PositionOptions[] = [];
  const restore = stubGeolocation((ok, _fail, options) => {
    seen.push(options as PositionOptions);
    ok(positionOf(10.80165, 106.71234, 12.4));
  });
  try {
    const fix = await getAccurateDevicePosition();
    assert.deepEqual(fix, { lat: 10.80165, lng: 106.71234, accuracy: 12 });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].enableHighAccuracy, true);
    assert.equal(seen[0].timeout, 7000);
  } finally {
    restore();
  }
});

test('getAccurateDevicePosition chỉ ném lỗi khi người dùng chặn quyền Vị trí', async () => {
  const restore = stubGeolocation((_ok, fail) => {
    fail?.({ code: 1, message: 'User denied Geolocation' } as GeolocationPositionError);
  });
  try {
    await assert.rejects(getAccurateDevicePosition(), (error: Error & { code?: string }) => {
      assert.equal(error.message, LOCATION_PERMISSION_MESSAGE);
      assert.equal(error.code, 'PERMISSION_DENIED');
      return true;
    });
  } finally {
    restore();
  }
});

test('getAccurateDevicePosition trả mã POSITION_UNAVAILABLE khi cả 2 tầng đều không có vị trí', async () => {
  const restore = stubGeolocation((_ok, fail) => {
    fail?.({ code: 3, message: 'Timeout expired' } as GeolocationPositionError);
  });
  try {
    await assert.rejects(getAccurateDevicePosition(), (error: Error & { code?: string }) => {
      assert.equal(error.code, 'POSITION_UNAVAILABLE');
      return true;
    });
  } finally {
    restore();
  }
});

test('getAccurateDevicePosition tự hạ xuống Wi-Fi/mạng di động khi tầng GPS timeout', async () => {
  const seen: PositionOptions[] = [];
  const restore = stubGeolocation((ok, fail, options) => {
    seen.push(options as PositionOptions);
    if (seen.length === 1) fail?.({ code: 3, message: 'Timeout' } as GeolocationPositionError);
    else ok(positionOf(21.02851, 105.85421, 0));
  });
  try {
    const fix = await getAccurateDevicePosition();
    assert.deepEqual(fix, { lat: 21.02851, lng: 105.85421, accuracy: 0 });
    assert.equal(seen.length, 2);
    assert.equal(seen[1].enableHighAccuracy, false);
    assert.equal(seen[1].timeout, 10000);
    assert.equal(seen[1].maximumAge, 30000);
  } finally {
    restore();
  }
});

test('formatGeoapifyReverseAddress ghép tên đường + phường/xã + thành phố', () => {
  assert.equal(
    formatGeoapifyReverseAddress({
      address_line1: '182 Điện Biên Phủ',
      suburb: 'Phường 15',
      city: 'TP. Hồ Chí Minh',
    }),
    '182 Điện Biên Phủ, Phường 15, TP. Hồ Chí Minh',
  );
  assert.equal(formatGeoapifyReverseAddress({}), '');
});

test('formatNominatimReverseAddress ghép địa chỉ tiếng Việt và bỏ hậu tố quốc gia', () => {
  const composed = formatNominatimReverseAddress({
    address: { house_number: '12', road: 'Nguyễn Huệ', suburb: 'Phường Sài Gòn', city: 'TP. Hồ Chí Minh' },
  });
  assert.equal(composed, '12 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh');
  assert.equal(
    formatNominatimReverseAddress({ display_name: 'Hồ Hoàn Kiếm, Hà Nội, Việt Nam' }),
    'Hồ Hoàn Kiếm, Hà Nội',
  );
});

test('reverseGeocodeVN ưu tiên Geoapify và trả về địa chỉ thật', async () => {
  await withGeoapifyKey(async () => {
    const fetchStub = stubFetch((url) => (
      url.includes('geoapify') ? { features: [{ properties: { address_line1: '1 Nguyễn Du', suburb: 'Phường Bến Nghé', city: 'TP. Hồ Chí Minh' } }] } : null
    ));
    try {
      const address = await reverseGeocodeVN(10.7769, 106.7009);
      assert.equal(address, '1 Nguyễn Du, Phường Bến Nghé, TP. Hồ Chí Minh');
      assert.ok(fetchStub.calls[0].includes('lang=vi'));
    } finally {
      fetchStub.restore();
    }
  });
});

test('reverseGeocodeVN dự phòng sang OSM Nominatim khi Geoapify lỗi', async () => {
  await withGeoapifyKey(async () => {
    const fetchStub = stubFetch((url) => (
      url.includes('nominatim')
        ? { address: { house_number: '88', road: 'Lê Thánh Tôn', suburb: 'Phường Bến Thành', city: 'TP. Hồ Chí Minh' } }
        : null
    ));
    try {
      const address = await reverseGeocodeVN(10.77165, 106.69784);
      assert.equal(address, '88 Lê Thánh Tôn, Phường Bến Thành, TP. Hồ Chí Minh');
      assert.ok(fetchStub.calls.some((url) => url.includes('nominatim.openstreetmap.org/reverse')));
      assert.ok(fetchStub.calls.some((url) => url.includes('accept-language=vi')));
    } finally {
      fetchStub.restore();
    }
  });
});

test('reverseGeocodeVN trả về toạ độ thật khi cả 2 API đều mất kết nối', async () => {
  await withGeoapifyKey(async () => {
    const fetchStub = stubFetch(() => null);
    try {
      const address = await reverseGeocodeVN(10.7769, 106.7009);
      assert.equal(address, 'Vị trí GPS (10.77690, 106.70090)');
      assert.ok(!address.includes('Lý Tự Trọng'));
    } finally {
      fetchStub.restore();
    }
  });
});

test('searchPlacesVN gọi Geoapify Autocomplete giới hạn Việt Nam + bias quanh vị trí thật', async () => {
  await withGeoapifyKey(async () => {
    const fetchStub = stubFetch((url) => (
      url.includes('/geocode/autocomplete')
        ? { features: [{ geometry: { coordinates: [106.7001, 10.7751] }, properties: { place_id: 'p1', address_line1: 'Chợ Bến Thành', address_line2: 'Lê Lợi, Quận 1' } }] }
        : null
    ));
    try {
      const items = await searchPlacesVN('Chợ Bến Thành', { lat: 10.7769, lng: 106.7009 });
      assert.equal(items.length, 1);
      assert.equal(items[0].addressLine1, 'Chợ Bến Thành');
      assert.ok(items[0].distanceMeters > 0);
      const url = buildPlaceSearchUrl('Chợ Bến Thành', { lat: 10.7769, lng: 106.7009 }, 'k');
      assert.ok(url.includes('filter=countrycode:vn'));
      assert.ok(url.includes('lang=vi'));
      assert.ok(url.includes('bias=proximity:106.7009,10.7769'));
    } finally {
      fetchStub.restore();
    }
  });
});

test('searchPlacesVN bỏ qua truy vấn quá ngắn hoặc thiếu API key', async () => {
  assert.deepEqual(await searchPlacesVN('a'), []);
  const previous = process.env[GEOAPIFY_KEY_ENV];
  delete process.env[GEOAPIFY_KEY_ENV];
  try {
    assert.deepEqual(await searchPlacesVN('Chợ Bến Thành'), []);
  } finally {
    if (previous !== undefined) process.env[GEOAPIFY_KEY_ENV] = previous;
  }
});

interface FakePermissionStatus { state: PermissionState; onchange: (() => void) | null }

function stubPermissions(initial: PermissionState): { setState: (next: PermissionState) => void; restore: () => void } {
  const status: FakePermissionStatus = { state: initial, onchange: null };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: { permissions: { query: async () => status } },
  });
  return {
    setState: (next) => { status.state = next; status.onchange?.(); },
    restore: () => {
      if (previous) Object.defineProperty(globalThis, 'navigator', previous);
      else delete (globalThis as { navigator?: unknown }).navigator;
    },
  };
}

test('checkLocationPermissionState đọc đúng trạng thái Permissions API', async () => {
  for (const state of ['granted', 'denied', 'prompt'] as const) {
    const stub = stubPermissions(state);
    try {
      assert.equal(await checkLocationPermissionState(), state);
    } finally {
      stub.restore();
    }
  }
});

test('checkLocationPermissionState trả prompt khi trình duyệt không hỗ trợ Permissions API', async () => {
  const restore = stubGeolocation(() => {});
  try {
    assert.equal(await checkLocationPermissionState(), 'prompt');
  } finally {
    restore();
  }
});

test('subscribeLocationPermissionChange gọi onGranted ngay khi quyền chuyển sang granted', async () => {
  const stub = stubPermissions('prompt');
  let grantedCount = 0;
  const unsubscribe = subscribeLocationPermissionChange(() => { grantedCount += 1; });
  await new Promise((resolve) => setTimeout(resolve, 0));
  stub.setState('denied');
  assert.equal(grantedCount, 0);
  stub.setState('granted');
  assert.equal(grantedCount, 1);
  unsubscribe();
  stub.setState('granted');
  assert.equal(grantedCount, 1);
  stub.restore();
});
