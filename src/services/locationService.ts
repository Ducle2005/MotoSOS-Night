import type { GeoCoord, LocationSuggestion } from '../types/rescue';
import { mapAutocompleteFeatures, type GeoapifyGeocodeFeature } from '../utils/geocodeApi';
import { detectEmulatorEnvironment, emitSecurityViolation, gpsIntegrityGuard, isAntiCheatEnabled } from '../utils/securityIntegrity';

/** Định vị GPS thật + dịch địa chỉ thật (Geoapify → Nominatim). Không bao giờ gán địa chỉ mặc định. */
export const LOCATION_PERMISSION_MESSAGE =
  'Vui lòng bật quyền Vị trí (Location) trên trình duyệt để lấy tọa độ chính xác';
export const GPS_UNSUPPORTED_MESSAGE = 'Trình duyệt hoặc thiết bị không hỗ trợ định vị GPS';
export const GPS_FAILED_MESSAGE = 'Không thể lấy vị trí GPS. Vui lòng kiểm tra kết nối mạng và thử lại';

export type LocationPermissionState = 'granted' | 'prompt' | 'denied';
export type LocationErrorCode = 'PERMISSION_DENIED' | 'POSITION_UNAVAILABLE' | 'UNSUPPORTED';
export interface DevicePosition { lat: number; lng: number; accuracy: number }

/** Lỗi định vị có mã máy đọc được để UI quyết định mở hộp thoại xin quyền hay báo lỗi mạng. */
export class LocationError extends Error {
  code: LocationErrorCode;
  constructor(code: LocationErrorCode, message: string) {
    super(message);
    this.name = 'LocationError'; this.code = code;
  }
}

const GEOAPIFY_REVERSE_URL = 'https://api.geoapify.com/v1/geocode/reverse';
const GEOAPIFY_AUTOCOMPLETE_URL = 'https://api.geoapify.com/v1/geocode/autocomplete';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
const REQUEST_TIMEOUT_MS = 4500;

function readEnv(key: string): string {
  const fromMeta = (() => {
    try { return (import.meta as { env?: Record<string, string> }).env?.[key]; } catch { return undefined; }
  })();
  const fromProcess = (() => {
    try { return typeof process !== 'undefined' ? process.env?.[key] : undefined; } catch { return undefined; }
  })();
  return (fromMeta || fromProcess || '').trim();
}

export function getGeoapifyApiKey(): string {
  return readEnv('VITE_GEOAPIFY_API_KEY') || readEnv('NEXT_PUBLIC_GEOAPIFY_KEY') || readEnv('VITE_GEOAPIFY_KEY');
}

function queryGeolocationPermission(): Promise<PermissionStatus | null> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) return Promise.resolve(null);
  try {
    return navigator.permissions.query({ name: 'geolocation' as PermissionName }).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

/** Trạng thái quyền hiện tại; trình duyệt cũ không hỗ trợ Permissions API → 'prompt'. */
export async function checkLocationPermissionState(): Promise<LocationPermissionState> {
  const state = (await queryGeolocationPermission())?.state;
  return state === 'granted' || state === 'denied' ? state : 'prompt';
}

/** Người dùng vừa bấm "Cho phép" (popup trình duyệt hoặc cài đặt máy) → gọi onGranted ngay. */
export function subscribeLocationPermissionChange(onGranted: () => void): () => void {
  let status: PermissionStatus | null = null;
  let active = true;
  void queryGeolocationPermission().then((result) => {
    if (!result || !active) return;
    status = result;
    result.onchange = () => { if (active && result.state === 'granted') onGranted(); };
  });
  return () => { active = false; if (status) status.onchange = null; };
}

async function fetchJson<T>(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Mã lỗi Geolocation chuẩn: 1 = PERMISSION_DENIED, 2/3 = POSITION_UNAVAILABLE. */
function geolocationErrorCode(error: unknown): number | null {
  const candidate = error as { code?: number; name?: string; message?: string } | null;
  if (!candidate) return null;
  if (candidate.code === 1) return 1;
  if (candidate.code === 2 || candidate.code === 3) return candidate.code;
  if (candidate.name === 'PermissionDeniedError' || candidate.name === 'NotAllowedError') return 1;
  if (candidate.name === 'PositionUnavailableError' || candidate.name === 'TimeoutError') return 2;
  return /permission|denied|not allowed/i.test(candidate.message || '') ? 1 : null;
}

function getPositionOnce(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
}

/** Tầng 1 GPS chính xác cao → tầng 2 Wi-Fi/mạng di động. Lỗi: PERMISSION_DENIED | POSITION_UNAVAILABLE. */
export async function getAccurateDevicePosition(): Promise<DevicePosition> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new LocationError('UNSUPPORTED', GPS_UNSUPPORTED_MESSAGE);
  }
  let position: GeolocationPosition;
  try {
    position = await getPositionOnce({ enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 });
  } catch (error) {
    if (geolocationErrorCode(error) === 1) throw new LocationError('PERMISSION_DENIED', LOCATION_PERMISSION_MESSAGE);
    try {
      position = await getPositionOnce({ enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 });
    } catch (fallbackError) {
      if (geolocationErrorCode(fallbackError) === 1) throw new LocationError('PERMISSION_DENIED', LOCATION_PERMISSION_MESSAGE);
      throw new LocationError('POSITION_UNAVAILABLE', GPS_FAILED_MESSAGE);
    }
  }
  const { latitude, longitude, accuracy } = position.coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new LocationError('POSITION_UNAVAILABLE', GPS_FAILED_MESSAGE);
  }
  const gpsCheck = gpsIntegrityGuard.verifyPositionSample(position);
  if (!gpsCheck.valid && isAntiCheatEnabled()) {
    const msg = gpsCheck.reason || 'Phát hiện phần mềm giả lập vị trí (Fake GPS)';
    emitSecurityViolation('Phát hiện phần mềm giả lập vị trí (Fake GPS)', [msg]);
    throw new LocationError('POSITION_UNAVAILABLE', msg);
  }
  if (isAntiCheatEnabled()) {
    const emu = detectEmulatorEnvironment();
    if (emu.isEmulator) emitSecurityViolation('Ứng dụng không hỗ trợ chạy trên trình giả lập / máy ảo', emu.reasons);
  }
  return { lat: latitude, lng: longitude, accuracy: Number.isFinite(accuracy) && accuracy > 0 ? Math.round(accuracy) : 0 };
}

function uniqueParts(parts: Array<string | undefined | null>): string[] {
  const kept: string[] = [];
  for (const part of parts) {
    const value = (part || '').trim();
    if (!value) continue;
    const norm = value.toLowerCase();
    if (kept.some((existing) => {
      const current = existing.toLowerCase();
      return current === norm || current.includes(norm) || norm.includes(current);
    })) continue;
    kept.push(value);
  }
  return kept;
}

export interface GeoapifyReverseProps {
  name?: string; housenumber?: string; street?: string; address_line1?: string;
  suburb?: string; quarter?: string; district?: string; city?: string; state?: string;
}

/** Ghép "tên đường + phường/xã + quận/huyện + tỉnh/thành" từ phản hồi Geoapify. */
export function formatGeoapifyReverseAddress(props?: GeoapifyReverseProps): string {
  if (!props) return '';
  const line1 = props.address_line1?.trim() || [props.housenumber, props.street].filter(Boolean).join(' ').trim() || props.name?.trim() || '';
  const ward = props.suburb?.trim() || props.quarter?.trim() || props.district?.trim() || '';
  const city = props.city?.trim() || props.state?.trim() || '';
  return uniqueParts([line1, ward, city]).join(', ');
}

export interface NominatimReversePayload { display_name?: string; address?: Record<string, string> }

/** Dự phòng: ghép địa chỉ tiếng Việt từ phản hồi OpenStreetMap Nominatim. */
export function formatNominatimReverseAddress(payload?: NominatimReversePayload | null): string {
  if (!payload) return '';
  const address = payload.address || {};
  const line1 = [address.house_number, address.road].filter(Boolean).join(' ').trim() || address.neighbourhood || address.suburb || '';
  const ward = address.suburb || address.quarter || address.city_district || '';
  const city = address.city || address.town || address.village || address.state || '';
  const composed = uniqueParts([line1, ward, city]).join(', ');
  if (composed) return composed;
  return (payload.display_name || '').replace(/,\s*(Việt Nam|Vietnam)$/i, '').trim();
}

/** Dịch toạ độ → địa chỉ tiếng Việt thật, không bao giờ trả về địa chỉ giả. */
export async function reverseGeocodeVN(lat: number, lng: number): Promise<string> {
  const apiKey = getGeoapifyApiKey();
  if (apiKey) {
    const payload = await fetchJson<{ features?: Array<{ properties?: GeoapifyReverseProps }> }>(
      `${GEOAPIFY_REVERSE_URL}?lat=${lat}&lon=${lng}&lang=vi&apiKey=${encodeURIComponent(apiKey)}`,
    );
    const fromGeoapify = formatGeoapifyReverseAddress(payload?.features?.[0]?.properties);
    if (fromGeoapify) return fromGeoapify;
  }
  const nominatim = await fetchJson<NominatimReversePayload>(
    `${NOMINATIM_REVERSE_URL}?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=vi`,
  );
  const fromNominatim = formatNominatimReverseAddress(nominatim);
  if (fromNominatim) return fromNominatim;
  return `Vị trí GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
}

export function buildPlaceSearchUrl(query: string, biasCoord?: GeoCoord, apiKey = ''): string {
  const bias = biasCoord ? `&bias=proximity:${biasCoord.lng},${biasCoord.lat}` : '';
  return `${GEOAPIFY_AUTOCOMPLETE_URL}?text=${encodeURIComponent(query)}&lang=vi&filter=countrycode:vn&limit=6${bias}&apiKey=${encodeURIComponent(apiKey)}`;
}

/** Gợi ý địa chỉ thật tại Việt Nam cho ô "Nhập tên đường, địa điểm, quận...". */
export async function searchPlacesVN(query: string, biasCoord?: GeoCoord): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const apiKey = getGeoapifyApiKey();
  if (!apiKey) return [];
  const payload = await fetchJson<{ features?: GeoapifyGeocodeFeature[] }>(buildPlaceSearchUrl(trimmed, biasCoord, apiKey));
  const features = payload?.features ?? [];
  if (!features.length) return [];
  const suggestions = mapAutocompleteFeatures(features, biasCoord ?? { lat: 0, lng: 0 });
  return biasCoord ? suggestions : suggestions.map((item) => ({ ...item, distanceMeters: 0 }));
}
