import type { GeoCoord, GeoJsonLineString } from '../types/rescue';
import { computeHaversineMeters } from '../utils/rescueLogic';

/**
 * Dẫn đường thực tế đa tầng cho xe máy:
 *   1. Geoapify Routing (mode=motorcycle) — ưu tiên vì bám đường một chiều/đường xe máy VN.
 *   2. OSRM driving — dự phòng khi thiếu key hoặc Geoapify lỗi.
 *   3. Đường nối trực tiếp — không bao giờ trả về rỗng để bản đồ luôn có chỉ dẫn.
 */
export const GEOAPIFY_ROUTING_URL = 'https://api.geoapify.com/v1/routing';
export const OSRM_ROUTE_URL = 'https://router.project-osrm.org/route/v1/driving';
const REQUEST_TIMEOUT_MS = 4500;

interface RouteGeometryLike {
  type?: string;
  coordinates?: unknown;
}

function readEnv(key: string): string {
  try {
    const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
    const value = metaEnv?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  } catch {}
  try {
    const value = typeof process !== 'undefined' ? process.env?.[key] : undefined;
    if (typeof value === 'string' && value.trim()) return value.trim();
  } catch {}
  return '';
}

export function getRoutingApiKey(): string {
  return (
    readEnv('VITE_GEOAPIFY_API_KEY') ||
    readEnv('NEXT_PUBLIC_GEOAPIFY_KEY') ||
    readEnv('VITE_GEOAPIFY_KEY')
  );
}

export function buildGeoapifyRoutingUrl(start: GeoCoord, end: GeoCoord, apiKey: string): string {
  return `${GEOAPIFY_ROUTING_URL}?waypoints=${start.lat},${start.lng}|${end.lat},${end.lng}&mode=motorcycle&apiKey=${encodeURIComponent(apiKey)}`;
}

export function buildOsrmRouteUrl(start: GeoCoord, end: GeoCoord): string {
  return `${OSRM_ROUTE_URL}/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`;
}

export function buildStraightLine(start: GeoCoord, end: GeoCoord): GeoJsonLineString {
  return { type: 'LineString', coordinates: [[start.lng, start.lat], [end.lng, end.lat]] };
}

function isValidCoordinate(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    Number.isFinite(Number(value[0])) &&
    Number.isFinite(Number(value[1]))
  );
}

/** Chuẩn hoá LineString / MultiLineString thành một LineString liên tục [lng, lat][]. */
export function flattenRouteGeometry(geometry?: RouteGeometryLike | null): [number, number][] {
  if (!geometry || !Array.isArray(geometry.coordinates)) return [];
  if (geometry.type === 'MultiLineString') {
    return (geometry.coordinates as unknown[])
      .flatMap((line) => (Array.isArray(line) ? line : []))
      .filter(isValidCoordinate)
      .map((pair) => [Number(pair[0]), Number(pair[1])] as [number, number]);
  }
  if (geometry.type === 'LineString') {
    return (geometry.coordinates as unknown[])
      .filter(isValidCoordinate)
      .map((pair) => [Number(pair[0]), Number(pair[1])] as [number, number]);
  }
  return [];
}

async function fetchJson(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface MotorbikeRouteResult {
  geometry: GeoJsonLineString;
  distanceMeters: number;
  durationSeconds: number;
  initialEtaMinutes: number;
  lockedTripSeconds: number;
}

function buildRouteResult(
  geometry: GeoJsonLineString,
  rawDistanceMeters?: number,
  rawDurationSeconds?: number,
  start?: GeoCoord,
  end?: GeoCoord,
): MotorbikeRouteResult {
  const fallbackDist =
    start && end && Number.isFinite(start.lat) && Number.isFinite(end.lat)
      ? Math.round(computeHaversineMeters(start, end))
      : 1000;
  const distanceMeters =
    typeof rawDistanceMeters === 'number' && Number.isFinite(rawDistanceMeters) && rawDistanceMeters > 0
      ? Math.round(rawDistanceMeters)
      : Math.max(50, fallbackDist);
  const durationSeconds =
    typeof rawDurationSeconds === 'number' && Number.isFinite(rawDurationSeconds) && rawDurationSeconds > 0
      ? Math.max(30, Math.round(rawDurationSeconds))
      : Math.max(60, Math.round(distanceMeters / 8.33));
  const initialEtaMinutes = Math.max(1, Math.round(durationSeconds / 60));
  const lockedTripSeconds = initialEtaMinutes * 60;
  return { geometry, distanceMeters, durationSeconds, initialEtaMinutes, lockedTripSeconds };
}

/** Tầng 1: Geoapify Routing mode=motorcycle. */
async function fetchGeoapifyRoute(
  start: GeoCoord,
  end: GeoCoord,
): Promise<{ coordinates: [number, number][]; distanceMeters?: number; durationSeconds?: number } | null> {
  const apiKey = getRoutingApiKey();
  if (!apiKey) return null;
  const payload = await fetchJson(buildGeoapifyRoutingUrl(start, end, apiKey));
  const features = (payload?.features as Array<{
    geometry?: RouteGeometryLike;
    properties?: { distance?: number; time?: number };
  }> | undefined) ?? [];
  for (const feature of features) {
    const coordinates = flattenRouteGeometry(feature.geometry);
    if (coordinates.length >= 2) {
      return {
        coordinates,
        distanceMeters: feature.properties?.distance,
        durationSeconds: feature.properties?.time,
      };
    }
  }
  return null;
}

/** Tầng 2: OSRM driving dự phòng. */
async function fetchOsrmRoute(
  start: GeoCoord,
  end: GeoCoord,
): Promise<{ coordinates: [number, number][]; distanceMeters?: number; durationSeconds?: number } | null> {
  const payload = await fetchJson(buildOsrmRouteUrl(start, end));
  const routes = (payload?.routes as Array<{
    geometry?: RouteGeometryLike;
    distance?: number;
    duration?: number;
  }> | undefined) ?? [];
  const first = routes[0];
  const coordinates = flattenRouteGeometry(first?.geometry);
  if (coordinates.length < 2) return null;
  return {
    coordinates,
    distanceMeters: first?.distance,
    durationSeconds: first?.duration,
  };
}

/** Trả về polyline xe máy thật kèm quãng đường & thời lượng chuẩn hóa (Single Master Clock). */
export async function fetchMotorbikeRoute(start: GeoCoord, end: GeoCoord): Promise<MotorbikeRouteResult> {
  if (!Number.isFinite(start.lat) || !Number.isFinite(start.lng) || !Number.isFinite(end.lat) || !Number.isFinite(end.lng)) {
    return buildRouteResult(buildStraightLine(start, end), undefined, undefined, start, end);
  }
  const geoapify = await fetchGeoapifyRoute(start, end);
  if (geoapify) {
    return buildRouteResult(
      { type: 'LineString', coordinates: geoapify.coordinates },
      geoapify.distanceMeters,
      geoapify.durationSeconds,
      start,
      end,
    );
  }
  const osrm = await fetchOsrmRoute(start, end);
  if (osrm) {
    return buildRouteResult(
      { type: 'LineString', coordinates: osrm.coordinates },
      osrm.distanceMeters,
      osrm.durationSeconds,
      start,
      end,
    );
  }
  return buildRouteResult(buildStraightLine(start, end), undefined, undefined, start, end);
}

/** Cắt bỏ phần đường phía sau để đầu tuyến luôn dính vào icon thợ. */
export function trimRouteAhead(coordinates: [number, number][], from: GeoCoord, maxSnapMeters = 120): [number, number][] {
  if (coordinates.length < 3) return coordinates;
  let nearestIndex = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  coordinates.forEach(([lng, lat], index) => {
    const distance = computeHaversineMeters(from, { lat, lng });
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });
  if (nearestDistance > maxSnapMeters || nearestIndex === 0) return coordinates;
  return [[from.lng, from.lat], ...coordinates.slice(nearestIndex)];
}
