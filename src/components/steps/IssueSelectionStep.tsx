import {
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Fuel,
  HelpCircle,
  Zap,
} from 'lucide-react';
import type { IssueOption, IssueType } from '../../types/rescue';
import { formatVnd } from '../../utils/pricingAndSimLogic';

interface IssueSelectionStepProps {
  options: IssueOption[];
  selectedIssue: IssueType | null;
  customNote: string;
  onSelectIssue: (issue: IssueType) => void;
  onChangeNote: (note: string) => void;
  onBack: () => void;
  onContinue: () => void;
  onOpenAiChat?: () => void;
}

function getIssueIcon(id: IssueType) {
  if (id === 'flat_tire') return CircleDot;
  if (id === 'engine_dead') return Zap;
  if (id === 'out_of_fuel') return Fuel;
  if (id === 'battery_jump') return BatteryCharging;
  return HelpCircle;
}

function getIssueTone(id: IssueType): string {
  if (id === 'flat_tire') return 'bg-[#E9F9F1] text-[#0E7A45]';
  if (id === 'engine_dead') return 'bg-[#FFF5E6] text-[#B45309]';
  if (id === 'out_of_fuel') return 'bg-[#FFF1E9] text-[#C2410C]';
  if (id === 'battery_jump') return 'bg-[#EAF3FF] text-[#1D63ED]';
  return 'bg-slate-100 text-slate-600';
}

function getShortSubtitle(option: IssueOption): string {
  if (option.id === 'flat_tire') return 'Vá ép tiêu chuẩn tận nơi';
  if (option.id === 'engine_dead') return 'Kiểm tra bugi, đánh lửa';
  if (option.id === 'out_of_fuel') return 'Công giao + 2L xăng 95';
  if (option.id === 'battery_jump') return 'Kích bình & đo dòng sạc';
  return 'Thợ tới kiểm tra & báo giá tại chỗ';
}

export function IssueSelectionStep({
  options,
  selectedIssue,
  customNote,
  onSelectIssue,
  onChangeNote,
  onBack,
  onContinue,
  onOpenAiChat,
}: IssueSelectionStepProps) {
  const mainOptions = options.filter((o) => o.id !== 'other');
  const otherOption = options.find((o) => o.id === 'other');
  const selectedOption = options.find((o) => o.id === selectedIssue);
  const selectedPriceText = selectedOption ? formatVnd(selectedOption.fixedPrice) : '—';

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between">
      {/* Body: AI Banner + Grid 2x2 + Card khác */}
      <div
        data-sheet-scroll
        className="flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {/* 1. Thanh Kỹ Sư AI */}
        {onOpenAiChat && (
          <div
            role="button"
            tabIndex={0}
            onClick={onOpenAiChat}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onOpenAiChat();
            }}
            className="group relative mb-3 flex cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0B3D26] via-[#0F5A36] to-[#13693E] px-3 py-2.5 text-white shadow-[0_10px_24px_-16px_rgba(9,60,35,0.9)] ring-1 ring-emerald-400/20 transition-transform active:scale-[0.99]"
          >
            <span
              className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-emerald-300/20 blur-2xl"
              aria-hidden="true"
            />
            <div className="relative flex min-w-0 items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-400 font-sans text-[9.5px] font-black text-slate-950">
                AI
              </span>
              <span className="truncate text-[12px] font-semibold text-white">
                Chưa rõ xe hỏng gì? Hỏi Kỹ sư AI
              </span>
            </div>
            <span className="relative flex shrink-0 items-center gap-0.5 rounded-full bg-white/10 px-2 py-1 text-[10.5px] font-bold text-emerald-100 ring-1 ring-white/10 transition-transform group-hover:translate-x-0.5">
              Bắt bệnh
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        )}

        {/* 2. Lưới 2x2 cho 4 dịch vụ chính */}
        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label="Loại sự cố xe máy"
        >
          {mainOptions.map((option) => {
            const Icon = getIssueIcon(option.id);
            const active = selectedIssue === option.id;

            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectIssue(option.id)}
                className={`flex flex-col justify-between rounded-2xl border p-2.5 text-left transition-all active:scale-[0.98] focus-visible:outline-none ${
                  active
                    ? 'border-emerald-500 bg-white ring-2 ring-emerald-500/15 shadow-[0_10px_22px_-16px_rgba(16,105,62,0.85)]'
                    : 'border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-[0_8px_18px_-14px_rgba(15,23,42,0.45)]'
                }`}
              >
                {/* Hàng trên: Icon + Giá tiền */}
                <div className="mb-1.5 flex items-start justify-between gap-1">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${getIssueTone(option.id)}`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
                  </span>
                  <span
                    className={`font-sans text-[13.5px] font-extrabold tabular-nums ${
                      active ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {formatVnd(option.fixedPrice)}
                  </span>
                </div>

                {/* Hàng dưới: Tên sự cố + Mô tả ngắn */}
                <div>
                  <p className="flex items-center gap-1 text-[13px] font-bold leading-tight text-slate-950">
                    {option.label}
                    {active && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    )}
                  </p>
                  <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                    {getShortSubtitle(option)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* 3. Thẻ thứ 5 (Sự cố khác) trải ngang toàn chiều rộng */}
        {otherOption && (
          <button
            type="button"
            role="radio"
            aria-checked={selectedIssue === otherOption.id}
            onClick={() => onSelectIssue(otherOption.id)}
            className={`mt-2 flex w-full items-center justify-between gap-2.5 rounded-2xl border p-2.5 text-left transition-all active:scale-[0.98] focus-visible:outline-none ${
              selectedIssue === otherOption.id
                ? 'border-emerald-500 bg-white ring-2 ring-emerald-500/15'
                : 'border-dashed border-slate-300 bg-white hover:border-slate-400'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  selectedIssue === otherOption.id
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <HelpCircle className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-[13px] font-bold leading-tight text-slate-950">
                  {otherOption.label}
                  {selectedIssue === otherOption.id && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  )}
                </p>
                <p className="truncate text-[10.5px] text-slate-500">
                  Thợ tới kiểm tra &amp; báo giá tại chỗ
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 font-sans text-[13.5px] font-extrabold tabular-nums ${
                selectedIssue === otherOption.id ? 'text-emerald-700' : 'text-slate-900'
              }`}
            >
              {formatVnd(otherOption.fixedPrice)}
            </span>
          </button>
        )}

        {/* Ô nhập ghi chú ngắn gọn khi chọn Sự cố khác */}
        {selectedIssue === 'other' && (
          <div className="mt-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2">
            <input
              id="issue-note-input"
              type="text"
              value={customNote}
              onChange={(e) => onChangeNote(e.target.value)}
              placeholder="Mô tả sự cố (ví dụ: đứt sên, kẹt khóa cổ...)"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* 4. Thanh Hành Động Đáy */}
      <div data-sheet-footer className="shrink-0 border-t border-slate-100 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          {/* Nút Quay lại vuông bo góc */}
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Nút chính */}
          <button
            type="button"
            disabled={!selectedIssue}
            onClick={onContinue}
            className={`flex h-11 flex-1 items-center justify-between rounded-xl px-4 text-[13px] font-bold transition-all active:scale-[0.99] ${
              selectedIssue
                ? 'bg-gradient-to-r from-[#13693E] to-[#1A7A4B] text-white shadow-[0_10px_22px_-12px_rgba(16,105,62,0.85)] hover:from-[#0F5C36] hover:to-[#176F44]'
                : 'cursor-not-allowed bg-slate-100 text-slate-400'
            }`}
          >
            <span>Chọn điểm chờ thợ</span>
            {selectedIssue && (
              <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-extrabold tabular-nums text-white">
                {selectedPriceText}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
