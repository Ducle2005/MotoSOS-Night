import {
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  PhoneCall,
  Shield,
} from 'lucide-react';
import type { PoliceStation } from '../../types/rescue';
import {
  buildPoliceGoogleMapsUrl,
  formatPoliceDistanceLabel,
} from '../../utils/policeStationApi';

interface PoliceStationListSheetProps {
  policeStations: PoliceStation[];
  selectedPoliceStationId: string | null;
  hasActivePoliceRoute: boolean;
  isLoadingStations: boolean;
  isLoadingRoute: boolean;
  onDrawRoute: (station: PoliceStation) => void;
}

export function PoliceStationListSheet({
  policeStations,
  selectedPoliceStationId,
  hasActivePoliceRoute,
  isLoadingStations,
  isLoadingRoute,
  onDrawRoute,
}: PoliceStationListSheetProps) {
  return (
    <div
      data-testid="police-station-list-sheet"
      className="flex min-h-0 flex-1 flex-col"
    >
      {/* Banner 113 + nhắc nhở an toàn ban đêm */}
      <div className="mx-4 mb-2.5 flex items-center justify-between gap-2.5 overflow-hidden rounded-2xl border border-rose-200/70 bg-gradient-to-r from-rose-50 via-white to-rose-50/60 px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/10">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="truncate text-[12px] font-extrabold tracking-tight text-slate-900">
              Công an phường/xã gần bạn
            </h2>
            {isLoadingStations ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-indigo-700" aria-hidden="true" />
            ) : (
              <span className="shrink-0 rounded-full bg-indigo-100 px-1.5 py-0.5 font-sans text-[10px] font-bold tabular-nums text-indigo-800">
                {policeStations.length}
              </span>
            )}
          </div>
          <p className="mt-1 line-clamp-1 text-[10.5px] font-medium text-slate-500">
            Ban đêm hãy giữ liên lạc &amp; di chuyển tới nơi sáng đèn gần nhất.
          </p>
        </div>

        <a
          href="tel:113"
          data-testid="emergency-113-btn"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-rose-600 px-3 text-[11px] font-extrabold text-white shadow-[0_8px_18px_-10px_rgba(225,29,72,0.9)] transition-colors hover:bg-rose-700 active:scale-[0.98] whitespace-nowrap"
        >
          <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Gọi khẩn cấp 113</span>
        </a>
      </div>

      {/* Danh sách công an gần nhất */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {policeStations.map((station) => {
          const isSelected = selectedPoliceStationId === station.id;
          const isRoutingThis = isSelected && isLoadingRoute;
          const isRoutedThis = isSelected && hasActivePoliceRoute;
          const mapsUrl = buildPoliceGoogleMapsUrl(station);

          return (
            <article
              key={station.id}
              data-testid={`police-station-item-${station.id}`}
              className={`rounded-2xl border p-3 transition-all ${
                isSelected
                  ? 'border-indigo-400 bg-indigo-50/25 ring-2 ring-indigo-500/15 shadow-[0_10px_22px_-16px_rgba(49,46,129,0.45)]'
                  : 'border-slate-200/80 bg-white shadow-[0_6px_16px_-14px_rgba(15,23,42,0.45)] hover:border-indigo-200 hover:shadow-[0_10px_22px_-16px_rgba(15,23,42,0.5)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/10">
                    <Shield className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <h3 className="truncate text-[13px] font-bold text-slate-950">{station.name}</h3>
                      {station.isNearest && (
                        <span className="shrink-0 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          Gần nhất
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                      <MapPin className="h-3 w-3 shrink-0 text-indigo-500" aria-hidden="true" />
                      <span className="truncate">{station.address}</span>
                    </p>

                    {station.phone && (
                      <p className="mt-0.5 flex items-center gap-1 truncate font-sans text-[11px] font-bold tabular-nums text-indigo-700">
                        <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Trực ban: {station.phone}</span>
                      </p>
                    )}
                  </div>
                </div>

                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-sans text-[10.5px] font-bold tabular-nums text-slate-600 ring-1 ring-slate-200/70 whitespace-nowrap">
                  {formatPoliceDistanceLabel(station.distanceMeters, station.durationMinutes)}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onDrawRoute(station)}
                  disabled={isRoutingThis}
                  className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold text-white transition-all active:scale-[0.98] whitespace-nowrap ${
                    isRoutedThis
                      ? 'bg-indigo-800 shadow-[0_6px_14px_-8px_rgba(49,46,129,0.9)]'
                      : 'bg-indigo-600 shadow-[0_6px_14px_-8px_rgba(79,70,229,0.9)] hover:bg-indigo-700'
                  }`}
                >
                  {isRoutingThis ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>Đường đi</span>
                </button>

                {station.phone ? (
                  <a
                    href={`tel:${station.phone.replace(/\s+/g, '')}`}
                    className="flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-emerald-500 px-2 py-1.5 text-[11px] font-bold text-white shadow-[0_6px_14px_-8px_rgba(16,105,62,0.9)] transition-colors hover:bg-emerald-600 active:scale-[0.98] whitespace-nowrap"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Gọi điện</span>
                  </a>
                ) : (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Mở Google Maps để xem số trực ban"
                    className="flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-emerald-500 px-2 py-1.5 text-[11px] font-bold text-white shadow-[0_6px_14px_-8px_rgba(16,105,62,0.9)] transition-colors hover:bg-emerald-600 active:scale-[0.98] whitespace-nowrap"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Gọi điện</span>
                  </a>
                )}

                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  <span>Google Maps</span>
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
