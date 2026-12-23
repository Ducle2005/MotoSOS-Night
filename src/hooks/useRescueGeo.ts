import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_HCMC_COORD, MOCK_SAFE_STATIONS } from '../data/mockRescueData';
import { getAccurateDevicePosition, reverseGeocodeVN } from '../services/locationService';
import type {
  ActiveLocation,
  GeoCoord,
  GeoJsonLineString,
  LocationSuggestion,
  PickupMode,
  RescueStep,
  SafeStation,
  UserLocation,
} from '../types/rescue';
import { fetchNearbySafeStations, fetchWalkingRoute } from '../utils/mapApi';
import { getNearestSafeStation } from '../utils/rescueLogic';

/** Địa chỉ tạm khi đang đo GPS — tuyệt đối không dùng địa chỉ giả cố định. */
export const LOCATING_ADDRESS_LABEL = 'Đang xác định vị trí GPS chính xác...';
export const UNKNOWN_ADDRESS_LABEL = 'Chưa xác định được vị trí GPS';

export interface MapFocusTarget {
  lat: number;
  lng: number;
  zoom: number;
  seq: number;
}

export interface ResolvedLocation {
  lat: number;
  lng: number;
  address: string;
}

interface RefreshLocationOptions {
  /** Bỏ qua bộ đệm 20s và đo tươi ngay (dùng khi người dùng bấm nút GPS). */
  forceRefresh?: boolean;
  /** Đưa tâm bản đồ tới toạ độ vừa đo. */
  focus?: boolean;
  zoom?: number;
}

interface CachedFix extends ResolvedLocation {
  accuracy: number;
  at: number;
}

const FIX_CACHE_TTL_MS = 20_000;

export function useRescueGeo(
  step: RescueStep,
  pickupMode: PickupMode,
  selectedStation: SafeStation | null,
  onStationsReady: (stations: SafeStation[]) => void,
) {
  const [activeLocation, setActiveLocation] = useState<ActiveLocation>({
    lat: DEFAULT_HCMC_COORD.lat,
    lng: DEFAULT_HCMC_COORD.lng,
    address: LOCATING_ADDRESS_LABEL,
    isCurrentGPS: true,
    accuracyMeters: null,
  });
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);
  const [stations, setStations] = useState<SafeStation[]>(MOCK_SAFE_STATIONS);
  const [isLoadingStations, setIsLoadingStations] = useState(false);
  const [walkingRoute, setWalkingRoute] = useState<GeoJsonLineString | null>(null);
  const [routeSummary, setRouteSummary] = useState<{ distanceMeters: number; durationMinutes: number } | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);

  const focusSeqRef = useRef(0);
  const inFlightRef = useRef<Promise<ResolvedLocation | null> | null>(null);
  const lastFixRef = useRef<CachedFix | null>(null);

  const focusOn = useCallback((lat: number, lng: number, zoom = 16.5) => {
    focusSeqRef.current += 1;
    setFocusTarget({ lat, lng, zoom, seq: focusSeqRef.current });
  }, []);

  /**
   * Đo toạ độ thật của thiết bị rồi dịch sang địa chỉ thật.
   * Khi lỗi: KHÔNG gán địa chỉ mặc định, chỉ lưu `locationError` để UI hướng dẫn.
   */
  const refreshDeviceLocation = useCallback(
    async (options: RefreshLocationOptions = {}): Promise<ResolvedLocation | null> => {
      const { forceRefresh = false, focus = false, zoom = 16.5 } = options;
      const cached = lastFixRef.current;
      if (!forceRefresh && cached && Date.now() - cached.at < FIX_CACHE_TTL_MS) {
        if (focus) focusOn(cached.lat, cached.lng, zoom);
        return { lat: cached.lat, lng: cached.lng, address: cached.address };
      }

      // Đang đo dở: dùng chung lượt đo đó thay vì mở thêm một lần xin quyền nữa.
      if (inFlightRef.current) {
        const pendingFix = await inFlightRef.current;
        if (pendingFix && focus) focusOn(pendingFix.lat, pendingFix.lng, zoom);
        return pendingFix;
      }

      const task = (async (): Promise<ResolvedLocation | null> => {
        setIsLocatingGps(true);
        setLocationError(null);
        try {
          const fix = await getAccurateDevicePosition();
          const address = await reverseGeocodeVN(fix.lat, fix.lng);
          lastFixRef.current = { lat: fix.lat, lng: fix.lng, address, accuracy: fix.accuracy, at: Date.now() };
          setActiveLocation({
            lat: fix.lat,
            lng: fix.lng,
            address,
            isCurrentGPS: true,
            accuracyMeters: fix.accuracy > 0 ? fix.accuracy : null,
          });
          return { lat: fix.lat, lng: fix.lng, address };
        } catch (error) {
          setLocationError(
            error instanceof Error && error.message ? error.message : 'Không thể lấy vị trí GPS hiện tại',
          );
          setActiveLocation((prev) =>
            prev.address === LOCATING_ADDRESS_LABEL ? { ...prev, address: UNKNOWN_ADDRESS_LABEL } : prev,
          );
          return null;
        } finally {
          setIsLocatingGps(false);
        }
      })();

      inFlightRef.current = task;
      try {
        const resolved = await task;
        if (resolved && focus) focusOn(resolved.lat, resolved.lng, zoom);
        return resolved;
      } finally {
        inFlightRef.current = null;
      }
    },
    [focusOn],
  );

  /** Bấm nút "Sử dụng vị trí hiện tại": luôn đo tươi, không dùng cache. */
  const useCurrentGpsLocation = useCallback(
    () => refreshDeviceLocation({ forceRefresh: true, focus: true, zoom: 16.5 }),
    [refreshDeviceLocation],
  );

  const selectSearchedLocation = useCallback(
    (item: LocationSuggestion) => {
      lastFixRef.current = null;
      setLocationError(null);
      setActiveLocation({
        lat: item.lat,
        lng: item.lng,
        address: item.fullAddress,
        isCurrentGPS: false,
        accuracyMeters: null,
      });
      focusOn(item.lat, item.lng, 17);
    },
    [focusOn],
  );

  const confirmPinnedLocation = useCallback((coord: GeoCoord, address: string) => {
    lastFixRef.current = null;
    setActiveLocation({
      lat: coord.lat,
      lng: coord.lng,
      address,
      isCurrentGPS: false,
      accuracyMeters: null,
    });
  }, []);

  const userLocation: UserLocation = useMemo(
    () => ({
      address: activeLocation.address,
      district: activeLocation.isCurrentGPS ? 'Vị trí GPS hiện tại' : 'Địa điểm đã chọn',
      coord: { lat: activeLocation.lat, lng: activeLocation.lng },
      source: activeLocation.isCurrentGPS ? 'gps' : 'fallback',
      accuracyMeters: activeLocation.isCurrentGPS ? activeLocation.accuracyMeters : null,
    }),
    [activeLocation],
  );

  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingStations(true);

    fetchNearbySafeStations(
      { lat: activeLocation.lat, lng: activeLocation.lng },
      controller.signal,
    )
      .then(({ stations: nextStations }) => {
        if (controller.signal.aborted) return;
        setStations(nextStations);
        onStationsReady(nextStations);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingStations(false);
        }
      });

    return () => controller.abort();
  }, [activeLocation.lat, activeLocation.lng]);

  useEffect(() => {
    const shouldRoute =
      (step === 'pickup' || step === 'tracking') &&
      pickupMode === 'safe_station' &&
      selectedStation !== null;

    if (!shouldRoute || !selectedStation) {
      setWalkingRoute(null);
      setRouteSummary(null);
      setIsLoadingRoute(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingRoute(true);

    fetchWalkingRoute(
      { lat: activeLocation.lat, lng: activeLocation.lng },
      selectedStation.coord,
      controller.signal,
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setWalkingRoute(res.geometry);
        setRouteSummary({
          distanceMeters: res.distanceMeters,
          durationMinutes: res.durationMinutes,
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingRoute(false);
        }
      });

    return () => controller.abort();
  }, [
    step,
    pickupMode,
    activeLocation.lat,
    activeLocation.lng,
    selectedStation?.id,
  ]);

  const nearestStation = getNearestSafeStation(stations);

  return {
    activeLocation,
    userLocation,
    isLocatingGps,
    locationError,
    focusTarget,
    refreshDeviceLocation,
    selectSearchedLocation,
    confirmPinnedLocation,
    useCurrentGpsLocation,
    stations,
    nearestStation,
    isLoadingStations,
    walkingRoute,
    routeSummary,
    isLoadingRoute,
    clearRoute: () => {
      setWalkingRoute(null);
      setRouteSummary(null);
    },
  };
}
