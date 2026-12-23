import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { GeoCoord, GeoJsonLineString } from '../../types/rescue';
import { buildAccuracyCirclePolygon } from '../../utils/gpsWatcher';

export const EMPTY_FEATURE_COLLECTION = {
  type: 'FeatureCollection' as const,
  features: [],
};

export const ROUTE_SOURCE_ID = 'motosos-route-source';
export const ROUTE_CASING_LAYER_ID = 'motosos-route-casing';
export const ROUTE_LINE_LAYER_ID = 'motosos-route-line';

export const SAFETY_ROUTE_SOURCE_ID = 'motosos-safety-route-source';
export const SAFETY_ROUTE_CASING_LAYER_ID = 'motosos-safety-route-casing';
export const SAFETY_ROUTE_LINE_LAYER_ID = 'motosos-safety-route-line';

export const USER_SAFEHAVEN_SOURCE_ID = 'user-safehaven-source';
export const USER_SAFEHAVEN_CASING_LAYER_ID = 'user-safehaven-casing';
export const USER_SAFEHAVEN_LINE_LAYER_ID = 'user-safehaven-line';

/**
 * Tuyến đường chính (Thợ → Khách) chuẩn Grab: viền xanh đậm mờ + lõi xanh ngọc #13693E.
 * Idempotent để có thể gọi lại sau mỗi lần MapLibre nạp lại style.
 */
export function ensureRouteLayers(map: MapLibreMap): void {
  if (!map.getSource(ROUTE_SOURCE_ID)) {
    map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data: EMPTY_FEATURE_COLLECTION });
  }
  if (!map.getLayer(ROUTE_CASING_LAYER_ID)) {
    map.addLayer({
      id: ROUTE_CASING_LAYER_ID, type: 'line', source: ROUTE_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#0B4628', 'line-width': 8, 'line-opacity': 0.25 },
    });
  }
  if (!map.getLayer(ROUTE_LINE_LAYER_ID)) {
    map.addLayer({
      id: ROUTE_LINE_LAYER_ID, type: 'line', source: ROUTE_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#13693E', 'line-width': 5, 'line-opacity': 1 },
    });
  }
}

/** Tuyến "Đường đi" tới Trạm An Toàn: viền xanh navy + lõi xanh dương #2563EB. */
export function ensureSafetyRouteLayers(map: MapLibreMap): void {
  if (!map.getSource(SAFETY_ROUTE_SOURCE_ID)) {
    map.addSource(SAFETY_ROUTE_SOURCE_ID, { type: 'geojson', data: EMPTY_FEATURE_COLLECTION });
  }
  if (!map.getLayer(SAFETY_ROUTE_CASING_LAYER_ID)) {
    map.addLayer({
      id: SAFETY_ROUTE_CASING_LAYER_ID, type: 'line', source: SAFETY_ROUTE_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#1E3A8A', 'line-width': 9, 'line-opacity': 0.3 },
    });
  }
  if (!map.getLayer(SAFETY_ROUTE_LINE_LAYER_ID)) {
    map.addLayer({
      id: SAFETY_ROUTE_LINE_LAYER_ID, type: 'line', source: SAFETY_ROUTE_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#2563EB', 'line-width': 5, 'line-opacity': 1 },
    });
  }
}

/** Khôi phục layer tuyến đường sau khi MapLibre nạp lại style (đổi chế độ bản đồ). */
export function restoreRouteLayers(map: MapLibreMap): void {
  if (!map.isStyleLoaded()) return;
  try {
    ensureRouteLayers(map);
    ensureSafetyRouteLayers(map);
  } catch {
    // Style đang chuyển dở — sự kiện 'styledata' kế tiếp sẽ khôi phục lại.
  }
}

export function setSafetyRouteGeometry(map: MapLibreMap, geometry: GeoJsonLineString | null): void {
  setRouteSourceGeometry(map, SAFETY_ROUTE_SOURCE_ID, geometry);
}

export function ensureRescueRouteLayers(map: MapLibreMap): void {
  if (!map.getSource('gps-accuracy-circle')) {
    map.addSource('gps-accuracy-circle', { type: 'geojson', data: EMPTY_FEATURE_COLLECTION });
  }
  if (!map.getLayer('gps-accuracy-fill')) {
    map.addLayer({
      id: 'gps-accuracy-fill', type: 'fill', source: 'gps-accuracy-circle',
      paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.15 },
    });
  }
  if (!map.getLayer('gps-accuracy-stroke')) {
    map.addLayer({
      id: 'gps-accuracy-stroke', type: 'line', source: 'gps-accuracy-circle',
      paint: { 'line-color': '#60a5fa', 'line-opacity': 0.4, 'line-width': 1.5 },
    });
  }

  // 1. Tuyến đường điều hướng của User tới Trạm An Toàn (Xanh dương nét đứt)
  if (!map.getSource(USER_SAFEHAVEN_SOURCE_ID)) {
    map.addSource(USER_SAFEHAVEN_SOURCE_ID, { type: 'geojson', data: EMPTY_FEATURE_COLLECTION });
  }
  if (!map.getLayer(USER_SAFEHAVEN_CASING_LAYER_ID)) {
    map.addLayer({
      id: USER_SAFEHAVEN_CASING_LAYER_ID, type: 'line', source: USER_SAFEHAVEN_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 5.5, 'line-opacity': 0.95 },
    });
  }
  if (!map.getLayer(USER_SAFEHAVEN_LINE_LAYER_ID)) {
    map.addLayer({
      id: USER_SAFEHAVEN_LINE_LAYER_ID, type: 'line', source: USER_SAFEHAVEN_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#0284C7',
        'line-width': 3.5,
        'line-dasharray': [1.6, 1.3],
        'line-opacity': 1,
      },
    });
  }

  ensureRouteLayers(map);
  ensureSafetyRouteLayers(map);
}

export function setUserSafehavenRouteGeometry(map: MapLibreMap, geometry: GeoJsonLineString | null): void {
  setRouteSourceGeometry(map, USER_SAFEHAVEN_SOURCE_ID, geometry);
}

export function setUnifiedRouteGeometry(map: MapLibreMap, geometry: GeoJsonLineString | null): void {
  setRouteSourceGeometry(map, ROUTE_SOURCE_ID, geometry);
}

export function setRouteSourceGeometry(map: MapLibreMap, sourceId: string, geometry: GeoJsonLineString | null): void {
  const source = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (!source) return;
  if (!geometry) {
    source.setData(EMPTY_FEATURE_COLLECTION);
    return;
  }
  source.setData({ type: 'Feature', properties: {}, geometry });
}

export function setAccuracyCircleGeoJson(map: MapLibreMap, coord: GeoCoord, accuracyMeters: number | null | undefined): void {
  const source = map.getSource('gps-accuracy-circle') as GeoJSONSource | undefined;
  if (!source) return;
  if (typeof accuracyMeters !== 'number' || !Number.isFinite(accuracyMeters) || accuracyMeters <= 0) {
    source.setData(EMPTY_FEATURE_COLLECTION);
    return;
  }
  source.setData(buildAccuracyCirclePolygon(coord, accuracyMeters));
}

export function fitSafeHavenBounds(
  map: MapLibreMap, userCoord: GeoCoord, destCoord: GeoCoord, duration = 450,
): void {
  map.resize();
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  const minLng = Math.min(userCoord.lng, destCoord.lng);
  const maxLng = Math.max(userCoord.lng, destCoord.lng);
  const minLat = Math.min(userCoord.lat, destCoord.lat);
  const maxLat = Math.max(userCoord.lat, destCoord.lat);
  map.fitBounds(
    [[minLng, minLat], [maxLng, maxLat]],
    { padding: { top: 130, bottom: 310, left: 48, right: 48 }, maxZoom: 16, duration },
  );
}

export function getViewportPadding(container: HTMLDivElement | null, forRoute: boolean) {
  const height = container?.clientHeight ?? window.innerHeight;
  const safeBottom = forRoute
    ? Math.min(Math.round(height * 0.61), Math.max(220, height - 180))
    : Math.min(240, Math.max(160, Math.round(height * 0.34)));
  return { top: forRoute ? 108 : 52, bottom: safeBottom, left: 36, right: 36 };
}

export function fitMapBoundsSafely(
  map: MapLibreMap, container: HTMLDivElement | null, bounds: [[number, number], [number, number]], maxZoom: number, duration = 550,
): void {
  map.resize();
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  map.fitBounds(bounds, { padding: getViewportPadding(container, true), duration, maxZoom });
}

export const POIS_SOURCE_ID = 'pois-source';
export const POIS_CLUSTER_LAYER_ID = 'pois-cluster-layer';
export const POIS_CLUSTER_COUNT_ID = 'pois-cluster-count';
export const POIS_SELECTED_HALO_ID = 'pois-selected-halo';
export const POIS_UNCLUSTERED_LAYER_ID = 'pois-unclustered-layer';
export const POIS_LABEL_LAYER_ID = 'pois-label-layer';

export function ensurePoisLayers(map: MapLibreMap): void {
  if (map.getLayer(POIS_CLUSTER_COUNT_ID)) map.removeLayer(POIS_CLUSTER_COUNT_ID);
  if (map.getLayer(POIS_CLUSTER_LAYER_ID)) map.removeLayer(POIS_CLUSTER_LAYER_ID);
  if (map.getLayer(POIS_LABEL_LAYER_ID)) map.removeLayer(POIS_LABEL_LAYER_ID);

  if (!map.getSource(POIS_SOURCE_ID)) {
    map.addSource(POIS_SOURCE_ID, {
      type: 'geojson',
      data: EMPTY_FEATURE_COLLECTION,
      cluster: false,
    });
  }

  if (!map.getLayer(POIS_SELECTED_HALO_ID)) {
    map.addLayer({
      id: POIS_SELECTED_HALO_ID, type: 'circle', source: POIS_SOURCE_ID,
      filter: ['==', ['get', 'isHighlighted'], true],
      paint: {
        'circle-color': '#10B981',
        'circle-radius': 28,
        'circle-opacity': 0.28,
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#10B981',
        'circle-stroke-opacity': 0.65,
      },
    });
  }

  if (!map.getLayer(POIS_UNCLUSTERED_LAYER_ID)) {
    map.addLayer({
      id: POIS_UNCLUSTERED_LAYER_ID, type: 'symbol', source: POIS_SOURCE_ID,
      layout: {
        'icon-image': [
          'match',
          ['get', 'category'],
          'mechanic', 'pin-mechanic',
          'fuel', 'pin-fuel',
          'police', 'pin-police',
          'pin-store',
        ],
        'icon-anchor': 'center',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-size': [
          'case',
          ['boolean', ['get', 'isHighlighted'], false], 1.16,
          0.92,
        ],
      },
    });
  }
}

export function setPoisGeoJson(map: MapLibreMap, data: unknown): void {
  const source = map.getSource(POIS_SOURCE_ID) as GeoJSONSource | undefined;
  if (source) source.setData(data as Parameters<GeoJSONSource['setData']>[0]);
}
