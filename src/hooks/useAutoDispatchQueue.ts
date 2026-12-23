import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import {
  advanceDispatchQueue,
  fetchRankedMechanics,
  OFFER_TIMEOUT_SECONDS,
  type DispatchCandidate,
} from '../services/autoDispatchService';
import type { GeoCoord, IssueType } from '../types/rescue';

interface UseAutoDispatchQueueArgs {
  isSearching: boolean;
  pickupCoord: GeoCoord;
  issueType: IssueType | null;
  isLiveMode: boolean;
  liveOrderId: string | null;
  onMatched: (candidate: DispatchCandidate) => void;
}

export function useAutoDispatchQueue({
  isSearching,
  pickupCoord,
  issueType,
  isLiveMode,
  liveOrderId,
  onMatched,
}: UseAutoDispatchQueueArgs) {
  const [candidates, setCandidates] = useState<DispatchCandidate[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(OFFER_TIMEOUT_SECONDS);
  const [queueStatus, setQueueStatus] = useState<'idle' | 'offering' | 'matched' | 'exhausted'>('idle');

  const onMatchedRef = useRef(onMatched);
  onMatchedRef.current = onMatched;
  const candidatesRef = useRef(candidates);
  candidatesRef.current = candidates;
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const poolChannelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);

  const broadcastOffer = useCallback(
    (candidate: DispatchCandidate | undefined) => {
      if (!isLiveMode || !liveOrderId || !candidate || !poolChannelRef.current) return;
      poolChannelRef.current.send({
        type: 'broadcast',
        event: 'auto_dispatch_offer',
        payload: {
          orderId: liveOrderId,
          mechanicId: candidate.mechanicId,
          expiresAt: Date.now() + OFFER_TIMEOUT_SECONDS * 1000,
        },
      });
    },
    [isLiveMode, liveOrderId],
  );

  const rotateQueue = useCallback(
    (outcome: 'accepted' | 'declined' | 'timeout') => {
      const res = advanceDispatchQueue(candidatesRef.current, activeIndexRef.current, outcome);
      setCandidates(res.candidates);
      setActiveIndex(res.activeIndex);
      setQueueStatus(res.queueStatus);
      if (res.queueStatus === 'matched' && res.activeIndex >= 0) {
        onMatchedRef.current(res.candidates[res.activeIndex]);
        return;
      }
      if (res.queueStatus === 'offering' && res.activeIndex >= 0) {
        setRemainingSeconds(OFFER_TIMEOUT_SECONDS);
        broadcastOffer(res.candidates[res.activeIndex]);
      }
    },
    [broadcastOffer],
  );

  const startQueue = useCallback(async () => {
    const list = await fetchRankedMechanics(pickupCoord, issueType);
    if (list.length === 0) {
      setCandidates([]);
      setActiveIndex(-1);
      setQueueStatus('exhausted');
      return;
    }
    const initialized = list.map((c, i) => ({
      ...c,
      offerStatus: i === 0 ? ('offering' as const) : ('waiting' as const),
    }));
    setCandidates(initialized);
    setActiveIndex(0);
    setRemainingSeconds(OFFER_TIMEOUT_SECONDS);
    setQueueStatus('offering');
    broadcastOffer(initialized[0]);
  }, [pickupCoord.lat, pickupCoord.lng, issueType, broadcastOffer]);

  // Khởi tạo hàng đợi khi bước vào trạng thái searching
  useEffect(() => {
    if (!isSearching) {
      setCandidates([]);
      setActiveIndex(-1);
      setQueueStatus('idle');
      setRemainingSeconds(OFFER_TIMEOUT_SECONDS);
      return;
    }
    let cancelled = false;
    void startQueue().then(() => {
      if (cancelled) return;
    });
    return () => {
      cancelled = true;
    };
  }, [isSearching, startQueue]);

  // Kết nối Supabase Broadcast cho Live Dispatch Offer / Decline
  useEffect(() => {
    if (!isSearching || !isLiveMode || !liveOrderId || !supabase) return;
    const client = supabase;
    const ch = client
      .channel('motosos-dispatch-pool')
      .on('broadcast', { event: 'auto_dispatch_decline' }, ({ payload }) => {
        const p = payload as { orderId?: string; mechanicId?: string };
        const current = candidatesRef.current[activeIndexRef.current];
        if (p?.orderId === liveOrderId && current && p?.mechanicId === current.mechanicId) {
          rotateQueue('declined');
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          const current = candidatesRef.current[activeIndexRef.current];
          if (current) broadcastOffer(current);
        }
      });
    poolChannelRef.current = ch;
    return () => {
      poolChannelRef.current = null;
      client.removeChannel(ch);
    };
  }, [isSearching, isLiveMode, liveOrderId, rotateQueue, broadcastOffer]);

  // Đồng hồ đếm ngược 15s + tự động luân chuyển hàng đợi
  useEffect(() => {
    if (!isSearching || queueStatus !== 'offering' || activeIndex < 0) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = prev - 1;
        // Ở chế độ Demo đơn máy: mô phỏng Thợ 1 bận sau 4s → tự chuyển sang Thợ 2 nhận đơn sau 4s
        if (!isLiveMode && next === OFFER_TIMEOUT_SECONDS - 4) {
          if (activeIndexRef.current === 0 && candidatesRef.current.length > 1) {
            window.setTimeout(() => rotateQueue('declined'), 0);
            return OFFER_TIMEOUT_SECONDS;
          }
          window.setTimeout(() => rotateQueue('accepted'), 0);
          return 0;
        }
        if (next <= 0) {
          window.setTimeout(() => rotateQueue('timeout'), 0);
          return OFFER_TIMEOUT_SECONDS;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSearching, queueStatus, activeIndex, isLiveMode, rotateQueue]);

  return {
    candidates,
    activeIndex,
    activeCandidate: activeIndex >= 0 ? candidates[activeIndex] ?? null : null,
    remainingSeconds,
    queueStatus,
    retryQueue: () => void startQueue(),
    forceAcceptCurrent: () => rotateQueue('accepted'),
  };
}
