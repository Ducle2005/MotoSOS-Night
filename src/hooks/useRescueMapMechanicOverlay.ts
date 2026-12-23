import { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import {
  fitMapBoundsSafely,
  ensureRouteLayers,
  ROUTE_SOURCE_ID,
  setRouteSourceGeometry,
} from '../components/map/mapLayers';
import {
  createMechanicMarkerElement,
  updateMechanicMarkerElement,
} from '../components/map/mapMarkers';
import { buildStraightLine, fetchMotorbikeRoute, trimRouteAhead } from '../services/routingService';
import type {
  GeoCoord,
  GeoJsonLineString,
  RescueStep,
  TrackingStatus,
} from '../types/rescue';
import { buildMechanicApproachCoord, computeBoundsBox, computeHaversineMeters } from '../utils/rescueLogic';
import {
  computeBearing,
  interpolateAlongLineString,
  type InterpolatedLineStringResult,
} from '../utils/routeAnimationMath';

export { computeBearing, interpolateAlongLineString, type InterpolatedLineStringResult };

interface UseRescueMapMechanicOverlayArgs {
  mapRef: React.MutableRefObject<MapLibreMap | null>;
  containerRef: React.MutableRefObject<HTMLDivElement | null>;
  mapReady: boolean;
  step: RescueStep;
  trackingStatus: TrackingStatus;
  mechanicRoute: GeoJsonLineString | null;
  routeStartTimeMs: number | null;
  initialEtaMinutes: number;
  lockedTripSeconds?: number;
  pickupCoord: GeoCoord;
  mechanicName: string;
  /** Toạ độ GPS thật của thợ (Live Dispatch). Null khi chưa nhận được gói telemetry đầu tiên. */
  liveCoord?: GeoCoord | null;
  isLiveMode?: boolean;
  /** ETA thật do thợ phát lên; dùng để hiển thị nhãn marker ở Live Mode. */
  liveEtaMinutes?: number;
  liveEtaSeconds?: number | null;
  onEtaMinuteChange: (etaMinutes: number) => void;
  onMechanicApproaching?: () => void;
  onMechanicArrived: () => void;
}

export function useRescueMapMechanicOverlay({
  mapRef,
  containerRef,
  mapReady,
  step,
  trackingStatus,
  mechanicRoute,
  routeStartTimeMs,
  initialEtaMinutes,
  lockedTripSeconds,
  pickupCoord,
  mechanicName,
  liveCoord = null,
  isLiveMode = false,
  liveEtaMinutes,
  liveEtaSeconds = null,
  onEtaMinuteChange,
  onMechanicApproaching,
  onMechanicArrived,
}: UseRescueMapMechanicOverlayArgs) {
  const mechanicMarkerRef = useRef<Marker | null>(null);
  const fittedRouteRef = useRef<GeoJsonLineString | null>(null);
  const routedCoordsRef = useRef<[number, number][] | null>(null);
  const routeFetchRef = useRef<{ at: number; lat: number; lng: number } | null>(null);
  const routeTokenRef = useRef(0);
  const hasFittedRef = useRef(false);

  // Single Master Clock: 1 mốc thời gian gốc duy nhất + tổng giây cố định cho mỗi chuyến
  const tripStartMsRef = useRef<number | null>(null);
  const totalTripSecondsRef = useRef<number>(Math.max(60, initialEtaMinutes * 60));
  const lastRenderedCoordRef = useRef<[number, number] | null>(null);
  const lastNotifiedEtaRef = useRef<number | null>(null);
  const approachingNotifiedRef = useRef(false);
  const arrivalNotifiedRef = useRef(false);

  const approachingCbRef = useRef(onMechanicApproaching);
  approachingCbRef.current = onMechanicApproaching;
  const arrivedCbRef = useRef(onMechanicArrived);
  arrivedCbRef.current = onMechanicArrived;
  const etaChangeCbRef = useRef(onEtaMinuteChange);
  etaChangeCbRef.current = onEtaMinuteChange;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const showMechanicPhase =
      step === 'tracking' &&
      (trackingStatus === 'accepted' ||
        trackingStatus === 'arrived' ||
        trackingStatus === 'completed');

    if (!showMechanicPhase) {
      mechanicMarkerRef.current?.remove();
      mechanicMarkerRef.current = null;
      setRouteSourceGeometry(map, ROUTE_SOURCE_ID, null);
      fittedRouteRef.current = null;
      routedCoordsRef.current = null;
      routeFetchRef.current = null;
      hasFittedRef.current = false;
      tripStartMsRef.current = null;
      totalTripSecondsRef.current = 300;
      lastRenderedCoordRef.current = null;
      lastNotifiedEtaRef.current = null;
      approachingNotifiedRef.current = false;
      arrivalNotifiedRef.current = false;
      return;
    }

    // Layer tuyến đường phải tồn tại trước khi vẽ
    ensureRouteLayers(map);

    const applyRouteGeometry = (coordinates: [number, number][] | null) => {
      setRouteSourceGeometry(
        map,
        ROUTE_SOURCE_ID,
        coordinates && coordinates.length >= 2 ? { type: 'LineString', coordinates } : null,
      );
    };

    /** Căn khung nhìn trọn vẹn Thợ ↔ Khách — mỗi ca theo dõi chỉ căn 1 lần */
    const fitBothPointsOnce = (origin: GeoCoord) => {
      if (hasFittedRef.current) return;
      hasFittedRef.current = true;
      const bounds = computeBoundsBox([
        [origin.lng, origin.lat],
        [pickupCoord.lng, pickupCoord.lat],
      ]);
      if (bounds) fitMapBoundsSafely(map, containerRef.current, bounds, 16, 550);
    };

    /** Gọi routing xe máy thật khi thợ di chuyển lệch > 30m hoặc qua 10s */
    const refreshRoutedGeometry = (origin: GeoCoord, dest: GeoCoord) => {
      const last = routeFetchRef.current;
      const moved = last ? computeHaversineMeters(origin, { lat: last.lat, lng: last.lng }) : Number.POSITIVE_INFINITY;
      const elapsed = last ? Date.now() - last.at : Number.POSITIVE_INFINITY;
      if (moved < 30 && elapsed < 10_000) return;
      routeFetchRef.current = { at: Date.now(), lat: origin.lat, lng: origin.lng };
      const token = routeTokenRef.current + 1;
      routeTokenRef.current = token;
      void fetchMotorbikeRoute(origin, dest)
        .then((route) => {
          if (token !== routeTokenRef.current) return;
          routedCoordsRef.current = route.geometry.coordinates;
          if (isLiveMode) applyRouteGeometry(trimRouteAhead(route.geometry.coordinates, origin));
        })
        .catch(() => {});
    };

    const ensureMarkerAt = (
      lngLat: [number, number],
      eta: number,
      done: boolean,
      bearing?: number,
    ) => {
      if (!mechanicMarkerRef.current) {
        const el = createMechanicMarkerElement(mechanicName, eta, done);
        mechanicMarkerRef.current = new Marker({ element: el, anchor: 'center' })
          .setLngLat(lngLat)
          .addTo(map);
      } else {
        mechanicMarkerRef.current.setLngLat(lngLat);
      }
      updateMechanicMarkerElement(
        mechanicMarkerRef.current.getElement(),
        mechanicName,
        eta,
        done,
        bearing,
      );
    };

    const isFinished = trackingStatus === 'arrived' || trackingStatus === 'completed';

    // Khi thợ đã tới nơi hoặc đơn hoàn tất: định vị xe thợ tại điểm đón và xóa đường
    if (isFinished) {
      const endPos: [number, number] = [pickupCoord.lng, pickupCoord.lat];
      lastRenderedCoordRef.current = endPos;
      applyRouteGeometry(null);
      ensureMarkerAt(endPos, 0, true);
      if (lastNotifiedEtaRef.current !== 0) {
        lastNotifiedEtaRef.current = 0;
        etaChangeCbRef.current(0);
      }
      return;
    }

    // Khởi tạo mốc thời gian bắt đầu di chuyển 1 LẦN DUY NHẤT khi bước vào trạng thái accepted
    if (tripStartMsRef.current === null) {
      tripStartMsRef.current = routeStartTimeMs ?? performance.now();
    }
    totalTripSecondsRef.current =
      lockedTripSeconds && lockedTripSeconds > 0
        ? lockedTripSeconds
        : Math.max(60, initialEtaMinutes * 60);

    // =========================================================================
    // 2. CHẾ ĐỘ LIVE DISPATCH THẬT (có liveOrderId và nhận toạ độ liveCoord)
    // =========================================================================
    if (isLiveMode && liveCoord) {
      const targetCoord: [number, number] = [liveCoord.lng, liveCoord.lat];
      const startCoord: [number, number] = lastRenderedCoordRef.current ?? targetCoord;
      const animStartTime = performance.now();
      const animDuration = 3000; // Nội suy mượt đúng nhịp 3000ms giữa 2 gói telemetry 3s
      const displayEta =
        typeof liveEtaSeconds === 'number'
          ? (liveEtaSeconds <= 0 ? 0 : Math.ceil(liveEtaSeconds / 60))
          : (typeof liveEtaMinutes === 'number' ? liveEtaMinutes : initialEtaMinutes);
      if (displayEta !== lastNotifiedEtaRef.current) {
        lastNotifiedEtaRef.current = displayEta;
        etaChangeCbRef.current(displayEta);
      }
      const bearing = computeBearing(startCoord, targetCoord);

      ensureMarkerAt(startCoord, displayEta, false, bearing);

      const origin: GeoCoord = { lat: liveCoord.lat, lng: liveCoord.lng };
      const destination: GeoCoord = { lat: pickupCoord.lat, lng: pickupCoord.lng };
      fitBothPointsOnce(origin);
      refreshRoutedGeometry(origin, destination);

      let rafId = 0;
      const liveFrame = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - animStartTime) / animDuration));
        const curLng = startCoord[0] + (targetCoord[0] - startCoord[0]) * p;
        const curLat = startCoord[1] + (targetCoord[1] - startCoord[1]) * p;
        const curCoord: [number, number] = [curLng, curLat];
        lastRenderedCoordRef.current = curCoord;

        if (mechanicMarkerRef.current) {
          mechanicMarkerRef.current.setLngLat(curCoord);
          updateMechanicMarkerElement(
            mechanicMarkerRef.current.getElement(),
            mechanicName,
            displayEta,
            displayEta <= 0,
            bearing,
          );
        }

        // Cắt phần đường phía sau vị trí hiện tại của thợ
        const currentRoute = routedCoordsRef.current ?? mechanicRoute?.coordinates;
        if (currentRoute && currentRoute.length >= 2) {
          const trimmed = trimRouteAhead(currentRoute, { lat: curLat, lng: curLng });
          applyRouteGeometry(trimmed.length >= 2 ? trimmed : null);
        }

        if (p < 1) {
          rafId = window.requestAnimationFrame(liveFrame);
        }
      };

      rafId = window.requestAnimationFrame(liveFrame);
      return () => window.cancelAnimationFrame(rafId);
    }

    // =========================================================================
    // 1. CHẾ ĐỘ MÔ PHỎNG / DEMO (Single Master Clock: Vị trí = Đường = Số phút ETA)
    // =========================================================================
    const fallbackOrigin = buildMechanicApproachCoord(pickupCoord);
    const destination: GeoCoord = { lat: pickupCoord.lat, lng: pickupCoord.lng };
    const coords: [number, number][] =
      mechanicRoute && mechanicRoute.coordinates.length >= 2
        ? mechanicRoute.coordinates
        : [[fallbackOrigin.lng, fallbackOrigin.lat], [destination.lng, destination.lat]];

    fitBothPointsOnce({ lat: coords[0][1], lng: coords[0][0] });

    if (mechanicRoute && fittedRouteRef.current !== mechanicRoute) {
      fittedRouteRef.current = mechanicRoute;
      const bounds = computeBoundsBox(coords);
      if (bounds) fitMapBoundsSafely(map, containerRef.current, bounds, 16.2, 550);
    }

    let rafId = 0;

    const simFrame = (now: number) => {
      if (tripStartMsRef.current === null) {
        tripStartMsRef.current = now;
      }
      const elapsedSeconds = Math.max(0, (now - tripStartMsRef.current) / 1000);
      const totalSeconds = Math.max(60, totalTripSecondsRef.current);
      const progress = Math.min(1, Math.max(0, elapsedSeconds / totalSeconds));
      const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);
      const sample = interpolateAlongLineString(coords, progress);

      const nextEta = remainingSeconds <= 0 ? 0 : Math.ceil(remainingSeconds / 60);

      lastRenderedCoordRef.current = sample.coord;
      ensureMarkerAt(sample.coord, nextEta, remainingSeconds <= 0, sample.bearing);

      // Cập nhật lại GeoJSON của motosos-route-source để vệt đường xanh rút ngắn dần phía sau bánh xe thợ
      applyRouteGeometry(sample.remainingCoords.length >= 2 ? sample.remainingCoords : null);

      if (nextEta !== lastNotifiedEtaRef.current) {
        lastNotifiedEtaRef.current = nextEta;
        etaChangeCbRef.current(nextEta);
      }

      if (!approachingNotifiedRef.current && progress >= 0.75 && progress < 1) {
        approachingNotifiedRef.current = true;
        approachingCbRef.current?.();
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(simFrame);
      } else if (!arrivalNotifiedRef.current) {
        arrivalNotifiedRef.current = true;
        applyRouteGeometry(null);
        if (mechanicMarkerRef.current) {
          updateMechanicMarkerElement(
            mechanicMarkerRef.current.getElement(),
            mechanicName,
            0,
            true,
          );
        }
        etaChangeCbRef.current(0);
        arrivedCbRef.current();
      }
    };

    rafId = window.requestAnimationFrame(simFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    step,
    trackingStatus,
    mechanicRoute,
    routeStartTimeMs,
    initialEtaMinutes,
    lockedTripSeconds,
    pickupCoord.lat,
    pickupCoord.lng,
    mechanicName,
    mapReady,
    isLiveMode,
    liveCoord?.lat,
    liveCoord?.lng,
    liveEtaMinutes,
    liveEtaSeconds,
  ]);

  return mechanicMarkerRef;
}
