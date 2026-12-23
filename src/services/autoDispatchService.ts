import { supabase } from '../lib/supabaseClient';
import type { GeoCoord, IssueType } from '../types/rescue';
import { computeHaversineMeters } from '../utils/rescueLogic';

export interface DispatchCandidate {
  mechanicId: string;
  name: string;
  plateNumber: string;
  rating: number;
  specialty: string;
  lat: number;
  lng: number;
  distanceKm: number;
  etaMinutes: number;
  score: number;
  offerStatus: 'waiting' | 'offering' | 'accepted' | 'declined' | 'timeout';
}

export interface RawMechanicRecord {
  mechanicId: string;
  name: string;
  plateNumber: string;
  rating: number;
  specialty: string;
  lat: number;
  lng: number;
}

export interface QueueAdvanceResult {
  queueStatus: 'offering' | 'matched' | 'exhausted';
  activeIndex: number;
  candidates: DispatchCandidate[];
}

export const OFFER_TIMEOUT_SECONDS = 15;

export function buildDemoMechanicsAround(pickupCoord: GeoCoord): RawMechanicRecord[] {
  return [
    {
      mechanicId: 'mech-01',
      name: 'Nguyễn Minh Tuấn',
      plateNumber: '59-P2 842.19',
      rating: 4.9,
      specialty: 'Vá lốp, Kích bình, Chết máy',
      lat: pickupCoord.lat + 0.006,
      lng: pickupCoord.lng + 0.005,
    },
    {
      mechanicId: 'mech-02',
      name: 'Trần Hoàng Nam',
      plateNumber: '59-S3 519.04',
      rating: 4.8,
      specialty: 'Chết máy, Curoa, Bugi',
      lat: pickupCoord.lat - 0.009,
      lng: pickupCoord.lng + 0.007,
    },
    {
      mechanicId: 'mech-03',
      name: 'Lê Quốc Bảo',
      plateNumber: '59-C1 731.52',
      rating: 4.7,
      specialty: 'Vá lốp ép nấm, Giao xăng',
      lat: pickupCoord.lat + 0.012,
      lng: pickupCoord.lng - 0.008,
    },
    {
      mechanicId: 'mech-04',
      name: 'Phạm Văn Hùng',
      plateNumber: '59-X1 402.88',
      rating: 4.9,
      specialty: 'Cứu hộ 24/7 đa năng',
      lat: pickupCoord.lat - 0.014,
      lng: pickupCoord.lng - 0.011,
    },
  ];
}

function issueSpecialtyKeyword(issueType: IssueType | null): string {
  switch (issueType) {
    case 'flat_tire':
      return 'lốp';
    case 'battery_jump':
      return 'bình';
    case 'engine_dead':
      return 'chết máy';
    case 'out_of_fuel':
      return 'xăng';
    default:
      return '';
  }
}

/**
 * Chấm điểm & xếp hạng danh sách thợ theo:
 * 1) Khoảng cách gần nhất (tối đa 65 điểm)
 * 2) Điểm đánh giá sao (tối đa 25 điểm)
 * 3) Đúng chuyên môn sự cố (10 điểm)
 */
export function rankDispatchCandidates(
  mechanics: RawMechanicRecord[],
  pickupCoord: GeoCoord,
  issueType: IssueType | null = null,
): DispatchCandidate[] {
  const kw = issueSpecialtyKeyword(issueType);
  const scored = mechanics.map((m) => {
    const meters = computeHaversineMeters(pickupCoord, { lat: m.lat, lng: m.lng });
    const distanceKm = Math.round((meters / 1000) * 100) / 100;
    const etaMinutes = Math.max(1, Math.round((distanceKm / 30) * 60));
    const distScore = Math.max(0, 65 - distanceKm * 12);
    const ratingScore = Math.min(25, Math.max(0, (m.rating / 5) * 25));
    const specBonus = kw && m.specialty.toLowerCase().includes(kw) ? 10 : 4;
    const score = Math.round((distScore + ratingScore + specBonus) * 10) / 10;

    return {
      mechanicId: m.mechanicId,
      name: m.name,
      plateNumber: m.plateNumber,
      rating: m.rating,
      specialty: m.specialty,
      lat: m.lat,
      lng: m.lng,
      distanceKm,
      etaMinutes,
      score,
      offerStatus: 'waiting' as const,
    };
  });

  scored.sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm);
  return scored;
}

/** Lấy danh sách thợ trực tuyến từ Supabase (hoặc fallback Demo) rồi xếp hạng. */
export async function fetchRankedMechanics(
  pickupCoord: GeoCoord,
  issueType: IssueType | null = null,
): Promise<DispatchCandidate[]> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('mechanics')
        .select('id, name, license_plate, rating, vehicle_model, current_lat, current_lng')
        .eq('status', 'ONLINE')
        .limit(8);
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped: RawMechanicRecord[] = data.map((row) => ({
          mechanicId: String(row.id),
          name: String(row.name || 'Thợ MotoSOS'),
          plateNumber: String(row.license_plate || '59-P2 842.19'),
          rating: Number(row.rating || 4.9),
          specialty: String(row.vehicle_model || 'Cứu hộ 24/7'),
          lat: Number(row.current_lat || pickupCoord.lat + 0.007),
          lng: Number(row.current_lng || pickupCoord.lng + 0.007),
        }));
        return rankDispatchCandidates(mapped, pickupCoord, issueType);
      }
    } catch {}
  }
  return rankDispatchCandidates(buildDemoMechanicsAround(pickupCoord), pickupCoord, issueType);
}

/**
 * Chuyển trạng thái hàng đợi Auto-Dispatch khi thợ nhận / từ chối / hết 15s timeout.
 */
export function advanceDispatchQueue(
  candidates: DispatchCandidate[],
  currentIndex: number,
  outcome: 'accepted' | 'declined' | 'timeout',
): QueueAdvanceResult {
  if (candidates.length === 0 || currentIndex < 0 || currentIndex >= candidates.length) {
    return { queueStatus: 'exhausted', activeIndex: -1, candidates };
  }

  const next = candidates.map((c, idx) =>
    idx === currentIndex ? { ...c, offerStatus: outcome } : c,
  );

  if (outcome === 'accepted') {
    return { queueStatus: 'matched', activeIndex: currentIndex, candidates: next };
  }

  const nextIndex = next.findIndex((c, idx) => idx > currentIndex && c.offerStatus === 'waiting');
  if (nextIndex === -1) {
    return { queueStatus: 'exhausted', activeIndex: -1, candidates: next };
  }

  next[nextIndex] = { ...next[nextIndex], offerStatus: 'offering' };
  return { queueStatus: 'offering', activeIndex: nextIndex, candidates: next };
}
