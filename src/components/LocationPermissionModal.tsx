import { ChevronRight, LocateFixed, Lock, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { LocationPermissionState } from '../services/locationService';

interface LocationPermissionModalProps {
  isOpen: boolean;
  permissionState: LocationPermissionState;
  isLocating: boolean;
  errorMessage?: string | null;
  onAllow: () => void | Promise<void>;
  onDismiss: () => void;
}

/**
 * Hộp thoại xin quyền Vị trí chuẩn Grab (portal ở `document.body`, z-[1002]).
 * - `prompt`: người dùng chưa từng cấp quyền → nút "Cho phép truy cập vị trí" mở popup gốc của trình duyệt.
 * - `denied`: trình duyệt đã khóa quyền nên không tự bật popup được → hướng dẫn 2 bước + đo lại ngay.
 */
export function LocationPermissionModal({
  isOpen, permissionState, isLocating, errorMessage, onAllow, onDismiss,
}: LocationPermissionModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onDismiss]);

  if (typeof document === 'undefined') return null;

  const isDenied = permissionState === 'denied';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bật dịch vụ định vị để gọi thợ"
          data-testid="location-permission-modal"
          className="fixed inset-0 z-[1002] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onDismiss}
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            className="relative z-10 w-full max-w-[360px] rounded-3xl bg-white p-5 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.55)]"
          >
            <div className="flex flex-col items-center text-center">
              <div className="relative flex h-16 w-16 items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-emerald-500/10 animate-ping" aria-hidden="true" />
                <span className="absolute inset-1.5 rounded-full border border-emerald-500/25" aria-hidden="true" />
                <span className="absolute inset-3 rounded-full border border-emerald-500/15" aria-hidden="true" />
                <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#13693E] text-white shadow-[0_10px_22px_-10px_rgba(19,105,62,0.9)]">
                  <LocateFixed className="h-6 w-6" aria-hidden="true" />
                </span>
              </div>

              <h2 className="mt-3.5 text-[17px] font-extrabold leading-snug tracking-tight text-slate-950">
                Bật dịch vụ định vị để gọi thợ
              </h2>
              <p className="mt-2 text-[12.5px] font-medium leading-relaxed text-slate-600">
                MotoSOS cần quyền truy cập vị trí hiện tại để xác định chính xác nơi xe gặp sự cố và điều thợ gần nhất
                tới hỗ trợ bạn.
              </p>
            </div>

            {isDenied && (
              <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3.5 text-left">
                <div className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#13693E]/10 text-[10.5px] font-extrabold text-[#13693E]">1</span>
                  <p className="text-[12px] font-semibold leading-relaxed text-slate-700">
                    Bấm biểu tượng ổ khóa{' '}
                    <span className="mx-0.5 inline-flex h-4 w-4 translate-y-[3px] items-center justify-center rounded-[4px] bg-slate-200 align-baseline text-slate-600">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>{' '}
                    (hoặc chữ AA) trên thanh địa chỉ trình duyệt.
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#13693E]/10 text-[10.5px] font-extrabold text-[#13693E]">2</span>
                  <p className="text-[12px] font-semibold leading-relaxed text-slate-700">
                    Chuyển mục Vị trí (Location) sang Cho phép (Allow).
                  </p>
                </div>
              </div>
            )}

            {errorMessage && (
              <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[11.5px] font-semibold leading-snug text-rose-600">
                {errorMessage}
              </p>
            )}

            <button
              type="button"
              data-testid="location-permission-allow"
              onClick={() => void onAllow()}
              disabled={isLocating}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#13693E] px-4 py-3.5 text-[14px] font-extrabold text-white shadow-[0_12px_24px_-14px_rgba(19,105,62,0.95)] transition-all hover:bg-[#0F5C36] active:scale-[0.99] disabled:opacity-70"
            >
              {isLocating ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{isDenied ? 'Đang kiểm tra quyền...' : 'Đang định vị...'}</span>
                </>
              ) : (
                <>
                  <span>{isDenied ? 'Tôi đã bật, định vị ngay' : 'Cho phép truy cập vị trí'}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="location-permission-dismiss"
              onClick={onDismiss}
              className="mt-2 w-full rounded-2xl py-2.5 text-[12px] font-semibold text-slate-500 transition-colors hover:text-slate-800"
            >
              Để sau, tôi sẽ tự chọn trên bản đồ
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export default LocationPermissionModal;
