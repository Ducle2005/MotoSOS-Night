import type { GeoCoord } from '../types/rescue';
import { computeHaversineMeters } from './rescueLogic';

export const MECHANIC_ANIMATION_DURATION_MS = 50_000;

export interface RouteCumulativeProfile {
  cumulativeMeters: number[];
  totalMeters: number;
}

export interface RouteProgressSample {
  currentPos: [number, number];
  segmentIndex: number;
  remainingFraction: number;
  remainingCoordinates: [number, number][];
}

export function buildRouteCumulativeProfile(
  coordinates: [number, number][],
): RouteCumulativeProfile {
  if (coordinates.length === 0) {
    return { cumulativeMeters: [], totalMeters: 0 };
  }

  const cumulativeMeters: number[] = [0];
  let totalMeters = 0;

  for (let i = 1; i < coordinates.length; i += 1) {
    const prev: GeoCoord = { lng: coordinates[i - 1][0], lat: coordinates[i - 1][1] };
    const curr: GeoCoord = { lng: coordinates[i][0], lat: coordinates[i][1] };
    totalMeters += computeHaversineMeters(prev, curr);
    cumulativeMeters.push(totalMeters);
  }

  return { cumulativeMeters, totalMeters };
}

export function sampleRouteAtProgress(
  coordinates: [number, number][],
  profile: RouteCumulativeProfile,
  rawProgress: number,
): RouteProgressSample {
  if (coordinates.length === 0) {
    return {
      currentPos: [0, 0],
      segmentIndex: 0,
      remainingFraction: 0,
      remainingCoordinates: [],
    };
  }

  if (coordinates.length === 1) {
    return {
      currentPos: coordinates[0],
      segmentIndex: 0,
      remainingFraction: 0,
      remainingCoordinates: [],
    };
  }

  const progress = Math.min(1, Math.max(0, rawProgress));
  if (progress <= 0 || profile.totalMeters <= 0) {
    return {
      currentPos: coordinates[0],
      segmentIndex: 0,
      remainingFraction: 1,
      remainingCoordinates: [coordinates[0], ...coordinates.slice(1)],
    };
  }

  if (progress >= 1) {
    return {
      currentPos: coordinates[coordinates.length - 1],
      segmentIndex: coordinates.length - 2,
      remainingFraction: 0,
      remainingCoordinates: [],
    };
  }

  const targetMeters = profile.totalMeters * progress;
  let i = 0;
  while (
    i < profile.cumulativeMeters.length - 2 &&
    profile.cumulativeMeters[i + 1] < targetMeters
  ) {
    i += 1;
  }

  const startDist = profile.cumulativeMeters[i];
  const endDist = profile.cumulativeMeters[i + 1];
  const segLen = endDist - startDist;
  const segFraction =
    segLen > 0 ? Math.min(1, Math.max(0, (targetMeters - startDist) / segLen)) : 0;

  const [lng1, lat1] = coordinates[i];
  const [lng2, lat2] = coordinates[i + 1];
  const currentPos: [number, number] = [
    lng1 + (lng2 - lng1) * segFraction,
    lat1 + (lat2 - lat1) * segFraction,
  ];

  return {
    currentPos,
    segmentIndex: i,
    remainingFraction: 1 - progress,
    remainingCoordinates: [currentPos, ...coordinates.slice(i + 1)],
  };
}

export function computeRemainingEtaMinutes(
  initialEtaMinutes: number,
  remainingFraction: number,
): number {
  if (remainingFraction <= 0) return 0;
  return Math.max(1, Math.ceil(initialEtaMinutes * remainingFraction));
}

/**
 * Tính góc xoay hướng di chuyển (bearing tính bằng độ từ 0 đến 360) giữa 2 toạ độ [lng, lat].
 */
export function computeBearing(
  from: [number, number],
  to: [number, number],
): number {
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;
  if (lng1 === lng2 && lat1 === lat2) return 0;
  const radLat1 = (lat1 * Math.PI) / 180;
  const radLat2 = (lat2 * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(radLat2);
  const x =
    Math.cos(radLat1) * Math.sin(radLat2) -
    Math.sin(radLat1) * Math.cos(radLat2) * Math.cos(dLng);
  const theta = Math.atan2(y, x);
  return ((theta * 180) / Math.PI + 360) % 360;
}

export interface InterpolatedLineStringResult {
  coord: [number, number]; // [lng, lat]
  bearing: number; // degrees 0-360
  remainingCoords: [number, number][];
  totalMeters: number;
  segmentIndex: number;
}

/**
 * Nội suy toạ độ theo quãng đường tích luỹ dọc theo LineString [lng, lat][].
 * Trả về toạ độ hiện tại, góc xoay (bearing) và mảng toạ độ phần đường còn lại phía trước.
 */
export function interpolateAlongLineString(
  coords: [number, number][],
  progress: number,
): InterpolatedLineStringResult {
  if (!coords || coords.length === 0) {
    return {
      coord: [0, 0],
      bearing: 0,
      remainingCoords: [],
      totalMeters: 0,
      segmentIndex: 0,
    };
  }

  if (coords.length === 1) {
    return {
      coord: coords[0],
      bearing: 0,
      remainingCoords: [coords[0]],
      totalMeters: 0,
      segmentIndex: 0,
    };
  }

  // Tính độ dài từng đoạn bằng công thức Haversine
  const cumulativeMeters: number[] = [0];
  let totalMeters = 0;
  for (let i = 1; i < coords.length; i += 1) {
    const prev: GeoCoord = { lng: coords[i - 1][0], lat: coords[i - 1][1] };
    const curr: GeoCoord = { lng: coords[i][0], lat: coords[i][1] };
    totalMeters += computeHaversineMeters(prev, curr);
    cumulativeMeters.push(totalMeters);
  }

  const clampedProgress = Math.min(1, Math.max(0, progress));

  if (clampedProgress <= 0 || totalMeters <= 0) {
    const bearing = computeBearing(coords[0], coords[1]);
    return {
      coord: coords[0],
      bearing,
      remainingCoords: [...coords],
      totalMeters,
      segmentIndex: 0,
    };
  }

  if (clampedProgress >= 1) {
    const lastIdx = coords.length - 1;
    const bearing = computeBearing(coords[lastIdx - 1], coords[lastIdx]);
    return {
      coord: coords[lastIdx],
      bearing,
      remainingCoords: [],
      totalMeters,
      segmentIndex: lastIdx - 1,
    };
  }

  const targetMeters = totalMeters * clampedProgress;
  let i = 0;
  while (
    i < cumulativeMeters.length - 2 &&
    cumulativeMeters[i + 1] < targetMeters
  ) {
    i += 1;
  }

  const startDist = cumulativeMeters[i];
  const endDist = cumulativeMeters[i + 1];
  const segLen = endDist - startDist;
  const segFraction =
    segLen > 0 ? Math.min(1, Math.max(0, (targetMeters - startDist) / segLen)) : 0;

  const [lng1, lat1] = coords[i];
  const [lng2, lat2] = coords[i + 1];
  const currentLng = lng1 + (lng2 - lng1) * segFraction;
  const currentLat = lat1 + (lat2 - lat1) * segFraction;
  const currentCoord: [number, number] = [currentLng, currentLat];
  const bearing = computeBearing([lng1, lat1], [lng2, lat2]);

  const remainingCoords: [number, number][] = [currentCoord, ...coords.slice(i + 1)];

  return {
    coord: currentCoord,
    bearing,
    remainingCoords,
    totalMeters,
    segmentIndex: i,
  };
}
