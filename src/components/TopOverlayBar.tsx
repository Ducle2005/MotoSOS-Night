import { ArrowLeft, RotateCcw, ShieldCheck, Zap } from 'lucide-react';
import type { RescueStep, TrackingStatus } from '../types/rescue';

interface TopOverlayBarProps {
  step: RescueStep;
  trackingStatus: TrackingStatus;
  etaMinutes?: number;
  isOffline?: boolean;
  onToggleOffline?: () => void;
  onBackToHome: () => void;
  onDemoAdvance: () => void;
  onOpenScopeApproval?: () => void;
}

export function TopOverlayBar({
  step,
  trackingStatus,
  etaMinutes = 0,
  isOffline = false,
  onToggleOffline,
  onBackToHome,
  onDemoAdvance,
  onOpenScopeApproval,
}: TopOverlayBarProps) {
  const getDemoLabel = (): string => {
    if (step === 'tracking') {
      if (trackingStatus === 'searching') return 'Giả lập thợ';
      if (trackingStatus === 'accepted' || trackingStatus === 'arrived') return 'Xong ca';
      if (trackingStatus === 'completed') return 'Thử lại';
    }
    return 'Test thợ';
  };

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3 pt-3 pb-2">
      <div className="pointer-events-auto flex items-center gap-2">
        <div className="flex h-9 items-center gap-1 rounded-full border border-slate-200/80 bg-white/95 pl-1 pr-2.5 shadow-[0_6px_16px_-10px_rgba(15,23,42,0.5)] backdrop-blur">
          <button
            type="button"
            onClick={onBackToHome}
            aria-label="Quay về Trang chủ"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <p className="text-[12px] font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
            {step === 'tracking' && (trackingStatus === 'accepted' || trackingStatus === 'arrived')
              ? (etaMinutes <= 0 || trackingStatus === 'arrived'
                  ? 'Thợ đã tới điểm hẹn'
                  : `Thợ đang tới • ${etaMinutes} phút`)
              : 'MotoSOS'}
          </p>
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5">
        {onToggleOffline && (
          <button
            type="button"
            onClick={onToggleOffline}
            data-testid="network-status-btn"
            aria-label={isOffline ? 'Chế độ Offline (bấm để kết nối lại)' : 'Đang có mạng 4G (bấm để thử giả lập Offline)'}
            className={`flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold shadow-[0_6px_16px_-10px_rgba(15,23,42,0.5)] transition-all active:scale-95 ${
              isOffline
                ? 'border-amber-300/70 bg-amber-50 text-amber-700'
                : 'border-slate-200/80 bg-white/95 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              {isOffline && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${isOffline ? 'bg-amber-400' : 'bg-emerald-500'}`} />
            </span>
            <span>{isOffline ? 'Offline' : '4G'}</span>
          </button>
        )}

        {step === 'tracking' && trackingStatus !== 'completed' && onOpenScopeApproval && (
          <button
            type="button"
            onClick={onOpenScopeApproval}
            data-testid="test-scope-approval-btn"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-700 shadow-[0_6px_16px_-10px_rgba(15,23,42,0.5)] transition-colors hover:bg-amber-100 active:scale-95 whitespace-nowrap"
          >
            <span>+ Báo phát sinh</span>
          </button>
        )}

        <button
          type="button"
          onClick={onDemoAdvance}
          aria-label={getDemoLabel()}
          title={getDemoLabel()}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-slate-200/80 bg-white/95 px-2.5 text-[11px] font-semibold text-slate-600 shadow-[0_6px_16px_-10px_rgba(15,23,42,0.5)] transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-95 whitespace-nowrap"
        >
          {step === 'tracking' && trackingStatus === 'completed' ? (
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          ) : (
            <Zap className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          )}
          <span>{getDemoLabel()}</span>
        </button>
      </div>
    </header>
  );
}
