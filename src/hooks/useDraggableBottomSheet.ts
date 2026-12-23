import { useCallback, useEffect, useRef, useState } from 'react';

/** Khoảng cách nhận biết "đã thu gọn" so với chiều cao tối thiểu. */
export const SHEET_COLLAPSE_THRESHOLD = 16;

/** Ngưỡng vuốt nhanh (px/ms). Chậm hơn ngưỡng này = thả tự do tại chỗ. */
export const SHEET_VELOCITY_THRESHOLD = 0.55;

export interface UseDraggableBottomSheetOptions {
  /** Chiều cao tối thiểu khi thu gọn (vd. 116px). */
  minHeight: number;
  /** Chiều cao tự nhiên của nội dung, đã chặn trần 84dvh. */
  maxHeight: number;
  initialHeight?: number;
  /** Tự mở rộng khi đo xong chiều cao nội dung (chưa có thao tác của người dùng). */
  expandWhenReady?: boolean;
  onTap?: (target: EventTarget | null) => void;
}

interface DragState {
  startY: number;
  startHeight: number;
  lastY: number;
  lastTime: number;
  velocity: number;
  downTarget: EventTarget | null;
}

/**
 * Kéo thả bottom sheet đa mức bằng Pointer Events (chạy cho cả cảm ứng lẫn chuột):
 * - Kéo nhẹ rồi thả ở bất kỳ đâu → giữ nguyên đúng độ cao vừa thả (free-height stop).
 * - Vuốt nhanh xuống → thu gọn về minHeight; vuốt nhanh lên → mở rộng về maxHeight.
 * - toggleCollapse() để nút mũi tên / chạm thanh gạch ngang chuyển đổi 2 mức.
 */
export function useDraggableBottomSheet({
  minHeight,
  maxHeight,
  initialHeight,
  expandWhenReady = true,
  onTap,
}: UseDraggableBottomSheetOptions) {
  const upperBound = Math.max(minHeight, maxHeight);
  const clamp = useCallback(
    (height: number) => Math.min(upperBound, Math.max(minHeight, Math.round(height))),
    [minHeight, upperBound],
  );

  const [heightPx, setHeightPx] = useState(() => clamp(initialHeight ?? minHeight));
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const hasInteractedRef = useRef(false);
  /** true nếu lần chạm vừa rồi có di chuyển — dùng để phân biệt "chạm" với "kéo". */
  const dragMovedRef = useRef(false);
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  // Nội dung đo xong (hoặc đổi kích thước) → cập nhật/mở rộng nếu người dùng chưa can thiệp.
  useEffect(() => {
    setHeightPx((prev) => {
      if (expandWhenReady && !hasInteractedRef.current && upperBound > minHeight) return upperBound;
      return clamp(prev);
    });
  }, [upperBound, minHeight, expandWhenReady, clamp]);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      // Nút bấm nằm trong vùng kéo (vd. nút mũi tên thu gọn/mở rộng) → không bắt đầu kéo
      // và tuyệt đối không setPointerCapture. Nếu capture vùng kéo, sự kiện pointerup sẽ bị
      // chuyển sang vùng kéo và trình duyệt không phát sinh `click` cho nút → nút "bấm không ăn".
      if ((event.target as HTMLElement).closest('button')) return;

      dragRef.current = {
        startY: event.clientY,
        startHeight: heightPx,
        lastY: event.clientY,
        lastTime: performance.now(),
        velocity: 0,
        downTarget: event.target,
      };
      dragMovedRef.current = false;
      setIsDragging(true);
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // Trình duyệt có thể từ chối capture (pointer đã kết thúc) — vẫn kéo được bằng pointermove.
      }
    },
    [heightPx],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      const now = performance.now();
      const elapsed = Math.max(1, now - drag.lastTime);
      drag.velocity = (event.clientY - drag.lastY) / elapsed;
      drag.lastY = event.clientY;
      drag.lastTime = now;
      const nextHeight = drag.startHeight + (drag.startY - event.clientY);
      if (Math.abs(nextHeight - drag.startHeight) > 4) dragMovedRef.current = true;
      setHeightPx(clamp(nextHeight));
    },
    [clamp],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      setIsDragging(false);
      hasInteractedRef.current = true;
      try {
        event.currentTarget.releasePointerCapture?.(event.pointerId);
      } catch {}
      if (drag.velocity > SHEET_VELOCITY_THRESHOLD) {
        setHeightPx(minHeight);
        return;
      }
      if (drag.velocity < -SHEET_VELOCITY_THRESHOLD) {
        setHeightPx(upperBound);
      }
      // Vuốt nhẹ (|velocity| <= ngưỡng): giữ nguyên đúng độ cao người dùng vừa thả.
      if (!dragMovedRef.current) onTapRef.current?.(drag.downTarget);
    },
    [minHeight, upperBound],
  );

  const toggleCollapse = useCallback(() => {
    hasInteractedRef.current = true;
    dragMovedRef.current = false;
    setHeightPx((prev) => (prev <= minHeight + SHEET_COLLAPSE_THRESHOLD ? upperBound : minHeight));
  }, [minHeight, upperBound]);

  return {
    heightPx,
    isDragging,
    isCollapsed: heightPx <= minHeight + SHEET_COLLAPSE_THRESHOLD,
    toggleCollapse,
    dragMovedRef,
    dragHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
    },
  };
}
