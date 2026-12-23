import { ChevronDown, LocateFixed } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useDraggableBottomSheet } from '../hooks/useDraggableBottomSheet';

/** Chiều cao tối thiểu khi thu gọn — đủ chỗ cho tiêu đề + tên sự cố & giá + nút tiếp tục. */
export const ISSUE_SHEET_MIN_HEIGHT = 116;

interface IssueSheetShellProps {
  children: ReactNode;
  onRecenter: () => void;
  floatingTopSlot?: ReactNode;
  /** Tên sự cố đang chọn, hiển thị gọn khi thu (vd. "Lủng lốp"). */
  summaryLabel: string;
  /** Giá niêm yết của sự cố đang chọn (vd. "85.000đ"). */
  summaryPriceText: string | null;
  canContinue: boolean;
  onContinue: () => void;
  /** Đổi giá trị khi nội dung thay đổi (vd. chọn "Sự cố khác" làm hiện ô ghi chú). */
  measureKey?: string;
}

/**
 * Bottom sheet "Xe bạn đang gặp sự cố gì?" — hỗ trợ 2 cách điều khiển chiều cao:
 * kéo tự do dừng ở bất kỳ mức nào, và vuốt nhanh / bấm mũi tên để thu gọn – mở rộng.
 */
export function IssueSheetShell({
  children,
  onRecenter,
  floatingTopSlot,
  summaryLabel,
  summaryPriceText,
  canContinue,
  onContinue,
  measureKey,
}: IssueSheetShellProps) {
  const headerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<() => void>(() => {});
  const [maxHeight, setMaxHeight] = useState(ISSUE_SHEET_MIN_HEIGHT);
  const [hasMeasured, setHasMeasured] = useState(false);

  const sheet = useDraggableBottomSheet({
    minHeight: ISSUE_SHEET_MIN_HEIGHT,
    maxHeight,
    onTap: (target) => {
      const element = target as HTMLElement | null;
      if (element?.closest?.('[data-sheet-handle]')) toggleRef.current();
    },
  });
  toggleRef.current = sheet.toggleCollapse;
  const { isCollapsed, isDragging, heightPx, dragHandlers, toggleCollapse } = sheet;

  /** Chiều cao tự nhiên = header + nội dung cuộn + thanh hành động, chặn trần 84dvh. */
  const measure = useCallback(() => {
    const headerHeight = headerRef.current?.offsetHeight ?? 0;
    const scrollArea = contentRef.current?.querySelector<HTMLElement>('[data-sheet-scroll]');
    const footer = contentRef.current?.querySelector<HTMLElement>('[data-sheet-footer]');
    if (!scrollArea || !footer || scrollArea.offsetParent === null) return;
    const cap = Math.round(window.innerHeight * 0.84);
    const natural = headerHeight + scrollArea.scrollHeight + footer.offsetHeight;
    setMaxHeight(Math.max(ISSUE_SHEET_MIN_HEIGHT, Math.min(natural, cap)));
    setHasMeasured(true);
  }, []);

  useLayoutEffect(() => {
    if (!isCollapsed || !hasMeasured) measure();
  }, [measure, measureKey, isCollapsed, hasMeasured]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure]);

  const transitionClass = isDragging
    ? 'transition-none'
    : 'transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';
  /** Cụm nút nổi đi theo mép trên của sheet, không bị khung overflow-hidden cắt. */
  const floatingTransitionClass = isDragging
    ? 'transition-none'
    : 'transition-[bottom] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end">
      {/* Nút về vị trí + banner tuyến đường phía trên sheet */}
      <div
        style={{ bottom: heightPx }}
        data-sheet-floating
        className={`pointer-events-none absolute inset-x-0 z-30 flex flex-col ${floatingTransitionClass}`}
      >
        <div className="mb-2 flex justify-end px-4">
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

      <aside
        aria-label="Chọn sự cố xe máy"
        style={{ height: `${heightPx}px` }}
        className={`pointer-events-auto relative w-full overflow-hidden flex flex-col rounded-t-3xl border-t border-slate-100 bg-white shadow-[0_-8px_30px_rgba(0,0,0,0.08)] ${transitionClass}`}
      >
        {/* Vùng nhận thao tác kéo: thanh gạch ngang + tiêu đề + dải tiến trình */}
        <div
          {...dragHandlers}
          data-testid="issue-sheet-drag-zone"
          className="shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="flex justify-center pt-2 pb-1" data-sheet-handle>
            <span
              className={`h-1 w-10 rounded-full transition-colors ${
                isDragging ? 'bg-emerald-500/80' : 'bg-slate-300'
              }`}
              aria-hidden="true"
            />
          </div>

          <div ref={headerRef} className="px-4 pb-1">
            <div className="flex items-center justify-between gap-2">
              <h1 className="min-w-0 truncate text-[17px] font-extrabold tracking-tight text-slate-950">
                Xe bạn đang gặp sự cố gì?
              </h1>
              <button
                type="button"
                data-testid="toggle-sheet-btn"
                aria-expanded={!isCollapsed}
                aria-label={isCollapsed ? 'Mở rộng bảng chọn sự cố' : 'Thu gọn bảng chọn sự cố'}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => toggleCollapse()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-300 ${isCollapsed ? 'rotate-180' : 'rotate-0'}`}
                  aria-hidden="true"
                />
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
        </div>

        {/* Mức thu gọn: vẫn thấy sự cố đang chọn, giá tiền và nút tiếp tục */}
        {isCollapsed && (
          <div className="flex items-center justify-between gap-2 px-4 pb-1">
            <p className="min-w-0 truncate text-[12px] font-bold text-slate-900">
              {summaryLabel}
              {summaryPriceText && (
                <span className="font-sans font-extrabold text-emerald-700"> • {summaryPriceText}</span>
              )}
            </p>
            <button
              type="button"
              disabled={!canContinue}
              onClick={onContinue}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition-all ${
                canContinue
                  ? 'bg-[#13693E] text-white shadow-[0_8px_18px_-10px_rgba(16,105,62,0.9)] active:scale-95'
                  : 'cursor-not-allowed bg-slate-100 text-slate-400'
              }`}
            >
              Chọn điểm chờ thợ
            </button>
          </div>
        )}

        {/* Nội dung sheet: cuộn nội bộ, không xung đột thao tác kéo */}
        <div
          ref={contentRef}
          style={{ display: isCollapsed && hasMeasured ? 'none' : 'flex' }}
          className="min-h-0 flex-1 flex-col overflow-hidden"
        >
          {children}
        </div>
      </aside>
    </div>
  );
}
