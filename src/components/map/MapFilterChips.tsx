import { Fuel, Shield, ShieldCheck, Wrench } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useHorizontalDragScroll } from '../../hooks/useHorizontalDragScroll';
import type { MapLayerFilter } from '../../types/rescue';

interface MapFilterChipsProps {
  activeFilter: MapLayerFilter;
  openShopCount: number;
  gasStationCount: number;
  policeStationCount: number;
  stationCount: number;
  onSelectFilter: (filter: MapLayerFilter) => void;
}

const CHIP_BASE =
  'inline-flex h-8 shrink-0 select-none items-center gap-1.5 rounded-full px-3 text-[11.5px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 whitespace-nowrap';
const CHIP_ACTIVE = 'bg-[#13693E] text-white shadow-[0_6px_14px_-8px_rgba(16,105,62,0.85)]';
const CHIP_IDLE =
  'border border-slate-200/80 bg-white/95 text-slate-700 shadow-[0_4px_12px_-8px_rgba(15,23,42,0.5)] hover:border-slate-300';

export function MapFilterChips({
  activeFilter,
  openShopCount,
  gasStationCount,
  policeStationCount,
  stationCount,
  onSelectFilter,
}: MapFilterChipsProps) {
  const { scrollRef, isDragging, dragHandlers } = useHorizontalDragScroll();

  const handleChipClick = (
    filter: MapLayerFilter,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    onSelectFilter(filter);
    event.currentTarget.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  const countClass = (filter: MapLayerFilter) =>
    activeFilter === filter ? 'text-white/70' : 'text-slate-400';

  return (
    <div
      ref={scrollRef}
      role="tablist"
      aria-label="Bộ lọc lớp bản đồ"
      data-testid="map-filter-chips"
      {...dragHandlers}
      className={`pointer-events-auto absolute inset-x-0 top-14 z-30 flex w-full touch-pan-x select-none items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-1.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeFilter === 'all'}
        onClick={(e) => handleChipClick('all', e)}
        className={`${CHIP_BASE} ${activeFilter === 'all' ? CHIP_ACTIVE : CHIP_IDLE}`}
      >
        <span>Tất cả</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeFilter === 'police_stations'}
        aria-label={`Công an (${policeStationCount})`}
        onClick={(e) => handleChipClick('police_stations', e)}
        className={`${CHIP_BASE} ${activeFilter === 'police_stations' ? CHIP_ACTIVE : CHIP_IDLE}`}
      >
        <Shield
          className={`h-3.5 w-3.5 shrink-0 ${activeFilter === 'police_stations' ? 'text-white' : 'text-indigo-600'}`}
          aria-hidden="true"
        />
        <span>Công an</span>
        {policeStationCount > 0 && (
          <span className={`font-sans text-[10px] font-bold tabular-nums ${countClass('police_stations')}`}>
            {policeStationCount}
          </span>
        )}
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeFilter === 'gas_stations'}
        aria-label={`Cây xăng (${gasStationCount})`}
        onClick={(e) => handleChipClick('gas_stations', e)}
        className={`${CHIP_BASE} ${activeFilter === 'gas_stations' ? CHIP_ACTIVE : CHIP_IDLE}`}
      >
        <Fuel
          className={`h-3.5 w-3.5 shrink-0 ${activeFilter === 'gas_stations' ? 'text-white' : 'text-amber-600'}`}
          aria-hidden="true"
        />
        <span>Cây xăng</span>
        {gasStationCount > 0 && (
          <span className={`font-sans text-[10px] font-bold tabular-nums ${countClass('gas_stations')}`}>
            {gasStationCount}
          </span>
        )}
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeFilter === 'repair_shops'}
        aria-label={`Tiệm sửa xe đang mở (${openShopCount})`}
        onClick={(e) => handleChipClick('repair_shops', e)}
        className={`${CHIP_BASE} ${activeFilter === 'repair_shops' ? CHIP_ACTIVE : CHIP_IDLE}`}
      >
        <Wrench
          className={`h-3.5 w-3.5 shrink-0 ${activeFilter === 'repair_shops' ? 'text-white' : 'text-blue-600'}`}
          aria-hidden="true"
        />
        <span>Tiệm sửa xe</span>
        {openShopCount > 0 && (
          <span className={`font-sans text-[10px] font-bold tabular-nums ${countClass('repair_shops')}`}>
            {openShopCount}
          </span>
        )}
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeFilter === 'safe_stations'}
        aria-label={`Trạm An Toàn 24/7 (${stationCount})`}
        onClick={(e) => handleChipClick('safe_stations', e)}
        className={`${CHIP_BASE} ${activeFilter === 'safe_stations' ? CHIP_ACTIVE : CHIP_IDLE}`}
      >
        <ShieldCheck
          className={`h-3.5 w-3.5 shrink-0 ${activeFilter === 'safe_stations' ? 'text-white' : 'text-emerald-600'}`}
          aria-hidden="true"
        />
        <span>Trạm 24/7</span>
        {stationCount > 0 && (
          <span className={`font-sans text-[10px] font-bold tabular-nums ${countClass('safe_stations')}`}>
            {stationCount}
          </span>
        )}
      </button>
    </div>
  );
}
