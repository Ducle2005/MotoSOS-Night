import { ArrowLeft, ChevronDown, ChevronUp, LocateFixed } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RescueStep } from '../types/rescue';

interface BottomSheetShellProps {
  step: RescueStep;
  isShopDetailOpen?: boolean;
  isGasListOpen?: boolean;
  isPoliceListOpen?: boolean;
  isConvenienceOpen?: boolean;
  floatingTopSlot?: ReactNode;
  onBack?: () => void;
  onRecenter: () => void;
  children: ReactNode;
}

const STEP_INDEX: Record<RescueStep, number> = {
  idle: 0,
  issue: 1,
  pickup: 2,
  tracking: 3,
};

const DRAG_HANDLE_HEIGHT = 28;

export function BottomSheetShell({
  step,
  isShopDetailOpen = false,
  isGasListOpen = false,
  isPoliceListOpen = false,
  isConvenienceOpen = false,
  floatingTopSlot,
  onBack,
  onRecenter,
  children,
}: BottomSheetShellProps) {
  const asideRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{ startY: number; startHeight: number } | null>(null);
  const [sheetHeight, setSheetHeight] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const currentIndex = STEP_INDEX[step];
  const expandedHeightClass =
    step === 'idle'
      ? isConvenienceOpen
        ? 'max-h-[36%]'
        : isGasListOpen || isPoliceListOpen
          ? 'max-h-[42%]'
          : isShopDetailOpen
            ? 'max-h-[38%]'
            : 'max-h-[28%]'
      : step === 'issue'
        ? 'max-h-[50%]'
        : step === 'pickup'
          ? 'max-h-[46%]'
          : 'max-h-[46%]';

  // Chiều cao thu gọn: đủ chỗ cho thanh kéo + nút thu gọn/mở rộng + dải tiến trình,
  // tránh để nội dung tràn xuống dưới mép màn hình.
  const minHeight = step === 'issue' ? 116 : step === 'pickup' ? 116 : 64;
  const isCollapsed = sheetHeight !== null && sheetHeight <= minHeight + 8;
  const heightClass = sheetHeight != null ? '' : expandedHeightClass;

  useEffect(() => {
    setSheetHeight(null);
    setIsDragging(false);
    dragRef.current = null;
  }, [step]);

  const clampSheetHeight = (height: number) => {
    const viewport = typeof window !== 'undefined' ? window.innerHeight : 820;
    const max = Math.round(viewport * 0.88);
    return Math.min(max, Math.max(minHeight, Math.round(height)));
  };

  const getCurrentHeight = () => {
    if (sheetHeight != null) return sheetHeight;
    return asideRef.current?.getBoundingClientRect().height ?? 360;
  };

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    const node = asideRef.current;
    if (!node) return;
    // Bấm vào nút (mũi tên thu gọn/mở rộng, CTA...) trong vùng kéo → không bắt đầu kéo,
    // không setPointerCapture để click của nút không bị nuốt mất.
    if ((event.target as HTMLElement).closest('button')) return;
    dragRef.current = { startY: event.clientY, startHeight: getCurrentHeight() };
    setIsDragging(true);
    setSheetHeight(clampSheetHeight(getCurrentHeight()));
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const handleDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = drag.startY - event.clientY;
    setSheetHeight(clampSheetHeight(drag.startHeight + delta));
  };

  const handleDragEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setIsDragging(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const handleDragKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const next = getCurrentHeight() + (event.key === 'ArrowUp' ? 32 : -32);
    setSheetHeight(clampSheetHeight(next));
  };

  const toggleCollapsed = () => {
    if (sheetHeight === null) {
      setSheetHeight(minHeight);
    } else if (sheetHeight <= minHeight + 8) {
      setSheetHeight(null);
    } else {
      setSheetHeight(minHeight);
    }
  };

  const viewport = typeof window !== 'undefined' ? window.innerHeight : 820;
  const maxHeightPx = Math.round(viewport * 0.88);

  return (
    <aside
      ref={asideRef}
      aria-label="Bảng điều khiển cứu hộ xe máy"
      style={sheetHeight != null ? { height: `${sheetHeight}px` } : undefined}
      className={`pointer-events-auto absolute inset-x-0 bottom-0 z-20 flex ${heightClass} flex-col ${
        isDragging ? '' : 'transition-[height,max-height] duration-200'
      } ${
        step === 'tracking'
          ? 'rounded-t-[32px] bg-[#F8FAFC] shadow-[0_-18px_48px_rgba(9,13,22,0.16)] border-t border-white'
          : isConvenienceOpen
            ? 'rounded-t-[28px] bg-white shadow-[0_-12px_36px_rgba(15,23,42,0.12)] border-t border-slate-100'
            : 'rounded-t-3xl border-t border-slate-100 bg-white shadow-[0_-8px_30px_rgba(0,0,0,0.08)]'
      }`}
    >
      {/* Recenter button & Floating slot (UserSafeRouteBanner) above Bottom Sheet */}
      <div className="pointer-events-none absolute inset-x-0 bottom-full z-30 flex flex-col">
        <div className="flex justify-end px-4 mb-2">
          <button
            type="button"
            onClick={onRecenter}
            aria-label="Về vị trí của tôi"
            title="Về vị trí của tôi"
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-emerald-600 shadow-md transition-all hover:border-emerald-400 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-95"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {floatingTopSlot}
      </div>

      {/* Thanh kéo đổi chiều cao */}
      {step !== 'tracking' && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Kéo để thay đổi chiều cao bảng"
          aria-valuemin={minHeight}
          aria-valuemax={maxHeightPx}
          aria-valuenow={Math.round(getCurrentHeight())}
          tabIndex={0}
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onKeyDown={handleDragKeyDown}
          style={{ height: DRAG_HANDLE_HEIGHT }}
          className={`flex shrink-0 touch-none select-none items-center justify-center rounded-t-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 ${
            isDragging ? 'cursor-grabbing bg-slate-50/70' : 'cursor-grab'
          }`}
        >
          <span
            className={`h-1 w-10 rounded-full transition-colors ${isDragging ? 'bg-emerald-500/80' : 'bg-slate-300'}`}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Header logic */}
      {step === 'issue' ? (
        <div className="shrink-0 px-4 pb-1">
          <div className="flex items-center justify-between gap-2">
            <h1 className="min-w-0 truncate text-[17px] font-extrabold tracking-tight text-slate-950">
              Xe bạn đang gặp sự cố gì?
            </h1>
            <button
              type="button"
              data-testid="toggle-sheet-btn"
              aria-expanded={!isCollapsed}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => toggleCollapsed()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {isCollapsed ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="mt-2 flex items-center gap-2 pb-0.5">
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              Giá niêm yết
            </span>
            <div
              className="flex flex-1 items-center gap-1.5"
              role="progressbar"
              aria-valuenow={1}
              aria-valuemin={1}
              aria-valuemax={3}
              aria-label="Tiến trình đặt cứu hộ"
            >
              <span className="h-1 flex-1 rounded-full bg-emerald-500" />
              <span className="h-1 flex-1 rounded-full bg-slate-100" />
              <span className="h-1 flex-1 rounded-full bg-slate-100" />
            </div>
            <span className="shrink-0 font-sans text-[10.5px] font-bold tabular-nums text-slate-500">
              Bước 1/3
            </span>
          </div>
        </div>
      ) : step !== 'tracking' ? (
        <>
          <div className="flex shrink-0 items-center justify-end px-4 pb-1">
            <button
              type="button"
              data-testid="toggle-sheet-btn"
              aria-expanded={!isCollapsed}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => toggleCollapsed()}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 whitespace-nowrap"
            >
              {isCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mở rộng</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thu gọn</span>
                </>
              )}
            </button>
          </div>

          {/* Step progress indicator during active flow */}
          {currentIndex > 0 && (
            <div className="shrink-0 px-5 pt-0.5 pb-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  {onBack && currentIndex === 2 && (
                    <button
                      type="button"
                      onClick={onBack}
                      aria-label="Quay lại"
                      className="flex h-5 w-5 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-95 transition-colors"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <span className="font-sans font-semibold tabular-nums text-slate-900">
                    Bước {currentIndex} / 3
                  </span>
                </div>
                <span className="font-semibold text-emerald-600">
                  {currentIndex === 1 && 'Chọn sự cố'}
                  {currentIndex === 2 && 'Chọn điểm chờ'}
                  {currentIndex === 3 && 'Theo dõi thợ'}
                </span>
              </div>
              <div
                className="mt-1 grid grid-cols-3 gap-1.5"
                role="progressbar"
                aria-valuenow={currentIndex}
                aria-valuemin={1}
                aria-valuemax={3}
                aria-label="Tiến trình đặt cứu hộ"
              >
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`h-1 rounded-full transition-colors duration-200 ${
                      idx <= currentIndex ? 'bg-emerald-500' : 'bg-slate-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}

      {(!isCollapsed || step === 'tracking') && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-3xl">
          {children}
        </div>
      )}
    </aside>
  );
}
