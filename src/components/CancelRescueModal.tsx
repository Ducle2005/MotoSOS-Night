import { AlertTriangle, Clock, Fuel, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { formatVnd } from '../utils/pricingAndSimLogic';
import { calculateCancelFee } from '../utils/rescueLogic';

interface CancelRescueModalProps {
  isOpen: boolean;
  elapsedSeconds: number;
  mechanicName: string;
  isMechanicArrived?: boolean;
  onConfirmCancel: (reason: string, feeAmount: number) => void;
  onClose: () => void;
}

const REASONS = [
  'Xe đã tự nổ máy',
  'Có người thân tới giúp',
  'Chờ lâu hơn dự kiến',
  'Đặt nhầm vị trí/dịch vụ',
];

export function CancelRescueModal({
  isOpen,
  elapsedSeconds,
  mechanicName,
  isMechanicArrived = false,
  onConfirmCancel,
  onClose,
}: CancelRescueModalProps) {
  const [selectedReason, setSelectedReason] = useState(REASONS[0]);
  const [isTestFastForward, setIsTestFastForward] = useState(false);

  if (!isOpen || typeof document === 'undefined') return null;

  const effectiveSeconds = isTestFastForward ? 210 : elapsedSeconds;
  const { feeAmount, isGracePeriod: isGrace, remainingGraceSeconds: remainingSec } =
    calculateCancelFee(effectiveSeconds);
  const remainingMinText = `${Math.floor(remainingSec / 60)}:${(remainingSec % 60)
    .toString()
    .padStart(2, '0')}`;

  const handleConfirm = () => {
    onConfirmCancel(selectedReason, feeAmount);
    onClose();
  };

  const confirmText =
    feeAmount > 0 ? `Xác nhận hủy (${formatVnd(feeAmount)})` : 'Xác nhận hủy (0đ)';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xác nhận hủy yêu cầu cứu hộ"
      onClick={onClose}
      className="fixed inset-0 z-[999] flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] sm:items-center"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-[380px] max-h-[86dvh] overflow-y-auto rounded-[26px] bg-white shadow-[0_24px_60px_rgba(9,13,22,0.35)] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-2">
          <div className="min-w-0">
            <h2 className="text-[16px] font-extrabold leading-tight tracking-tight text-slate-950">
              Hủy yêu cầu cứu hộ?
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
              Chính sách hỗ trợ thợ cứu hộ đêm khuya
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2.5 px-4 pb-3">
          {/* Cảnh báo đã khóa hủy khi thợ tới nơi */}
          {isMechanicArrived && (
            <div
              data-testid="cancel-modal-arrived-warning"
              className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[10.5px] font-semibold leading-snug text-amber-900"
            >
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
              <span>Thợ đã tới điểm hẹn nên thao tác hủy đã bị khóa.</span>
            </div>
          )}

          {/* Một thẻ trạng thái duy nhất: ân hạn 0đ hoặc phí hỗ trợ xăng xe */}
          {isGrace ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Miễn phí hủy
                </span>
                <span className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-sans text-[11px] font-extrabold tabular-nums text-emerald-700 ring-1 ring-emerald-200">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {remainingMinText}
                </span>
              </div>
              <p className="mt-1 text-[10.5px] leading-snug text-emerald-700">
                Ân hạn 3 phút đầu kể từ khi thợ nhận ca.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-extrabold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Thợ {mechanicName} đã xuất phát</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 font-sans text-[11px] font-extrabold tabular-nums text-rose-600 ring-1 ring-amber-200">
                  <Fuel className="h-3 w-3" aria-hidden="true" />
                  {formatVnd(feeAmount)}
                </span>
              </div>
              <p className="mt-1 text-[10.5px] leading-snug text-amber-800">
                Đã qua 3 phút ân hạn. Phí hỗ trợ xăng xe ghi vào dư nợ lần gọi sau.
              </p>
            </div>
          )}

          {/* Lý do hủy — 2x2 chip gọn */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold text-slate-700">Lý do hủy</p>
            <div className="grid grid-cols-2 gap-1.5">
              {REASONS.map((reason) => {
                const active = selectedReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setSelectedReason(reason)}
                    aria-pressed={active}
                    className={`flex min-h-8 items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-[11px] font-semibold leading-tight transition-all ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        active ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{reason}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chế độ kiểm thử — thu gọn thành một dòng phụ */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5">
            <span className="text-[10.5px] font-medium text-slate-500">Chế độ kiểm thử · tua qua 3 phút</span>
            <button
              type="button"
              role="switch"
              aria-checked={isTestFastForward}
              aria-label="Chế độ kiểm thử tua qua 3 phút"
              onClick={() => setIsTestFastForward((prev) => !prev)}
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
                isTestFastForward ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-sm transition duration-200 ${
                  isTestFastForward ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Footer 2 nút */}
        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-[12.5px] font-extrabold text-slate-950 shadow-sm transition-transform hover:bg-emerald-600 active:scale-[0.98]"
          >
            {isMechanicArrived ? 'Đã hiểu • Gặp thợ ngay' : 'Tiếp tục chờ thợ'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isMechanicArrived}
            className={`flex-1 rounded-xl border py-2.5 text-[12.5px] font-bold transition-all ${
              isMechanicArrived
                ? 'pointer-events-none cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-50'
                : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 active:scale-[0.98]'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
