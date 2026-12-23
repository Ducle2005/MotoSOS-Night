import { AlertTriangle, Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { createPortal } from 'react-dom';

export interface SecurityShieldModalProps {
  isOpen: boolean;
  title?: string;
  reasons: string[];
  isChecking?: boolean;
  onRetry: () => void;
  onDisableStrictMode?: () => void;
}

export function SecurityShieldModal({
  isOpen,
  title = 'Phát hiện phần mềm giả lập vị trí (Fake GPS)',
  reasons,
  isChecking = false,
  onRetry,
  onDisableStrictMode,
}: SecurityShieldModalProps) {
  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="security-shield-title"
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="w-full max-w-[390px] overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-2xl animate-in zoom-in-95 duration-200">
        {/* Grab Security Header */}
        <div className="bg-gradient-to-b from-rose-50/90 via-amber-50/40 to-white px-6 pt-6 pb-3 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200/80 bg-white text-rose-600 shadow-sm">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
            MotoSOS Security Alert
          </span>
          <h2
            id="security-shield-title"
            className="mt-2.5 text-[17px] font-extrabold leading-snug text-slate-950"
          >
            {title}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Vui lòng tắt VPN, ứng dụng giả lập GPS hoặc sử dụng thiết bị thật để đảm bảo điều phối cứu hộ chính xác.
          </p>
        </div>

        {/* Detected Reasons */}
        <div className="px-6 py-2">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5 space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
              Dấu hiệu phát hiện:
            </p>
            <ul className="space-y-1.5">
              {(reasons.length > 0 ? reasons : ['Tín hiệu vị trí hoặc môi trường thiết bị không hợp lệ']).map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs font-semibold text-slate-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Actions */}
        <div className="px-6 pt-3 pb-5 space-y-2.5">
          <button
            type="button"
            disabled={isChecking}
            onClick={onRetry}
            data-testid="security-shield-retry-btn"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#13693E] px-4 text-[13.5px] font-extrabold text-white shadow-md shadow-emerald-900/15 transition-all hover:bg-[#0F5C36] disabled:opacity-70 active:scale-[0.99] cursor-pointer"
          >
            {isChecking ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang kiểm tra thiết bị...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Kiểm tra lại thiết bị &amp; GPS</span>
              </>
            )}
          </button>

          {onDisableStrictMode && (
            <button
              type="button"
              onClick={onDisableStrictMode}
              className="w-full py-1.5 text-center text-[11px] font-semibold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              Tắt chế độ bảo vệ nghiêm ngặt (chỉ dùng khi test)
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
export default SecurityShieldModal;
