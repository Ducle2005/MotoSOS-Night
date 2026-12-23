import { useMemo, useState, useEffect } from 'react';
import { ArrowRight, ChevronRight, Fuel, ShieldCheck, Store, Wrench } from 'lucide-react';
import { MOCK_REPAIR_SHOPS_SEED } from '../../data/mockRepairShops';
import { MOCK_SAFE_STATIONS } from '../../data/mockRescueData';
import { useSmoothHorizontalWheel } from '../../hooks/useSmoothHorizontalWheel';
import type { GasStation, GeoCoord, PoliceStation, RepairShop, SafeStation } from '../../types/rescue';
import { buildFallbackGasStations } from '../../utils/gasStationApi';
import { isSameOrNearbyPlace } from '../../utils/placeDeduplication';
import { buildFallbackPoliceStations } from '../../utils/policeStationApi';
import { computeHaversineMeters } from '../../utils/rescueLogic';

interface Props {
  originCoord: GeoCoord;
  activeAddress?: string;
  stations?: SafeStation[];
  policeStations?: PoliceStation[];
  gasStations?: GasStation[];
  openRepairShops?: RepairShop[];
  onOpenTrackingMap?: () => void;
  onSelectStationCard: (stationId: string) => void;
  onRouteToPoliceStation?: (station: PoliceStation) => void;
  onRouteToGasStation?: (gas: GasStation) => void;
  onRouteToRepairShop?: (shop: RepairShop) => void;
}

type FilterChip = 'all' | 'safe' | 'police' | 'fuel_repair';

interface SupportPlaceItem {
  id: string;
  name: string;
  kind: 'safe' | 'police' | 'fuel' | 'repair';
  dist: number;
  label: string;
  coord: GeoCoord;
  onAction: () => void;
}

const CHIPS: Array<{ id: FilterChip; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'safe', label: 'Trạm 24/7' },
  { id: 'police', label: 'Công an' },
  { id: 'fuel_repair', label: 'Cây xăng & Sửa xe' },
];

export function HomeNearbyPlacesSections({
  originCoord, activeAddress, stations, policeStations, gasStations, openRepairShops,
  onOpenTrackingMap, onSelectStationCard, onRouteToPoliceStation, onRouteToGasStation, onRouteToRepairShop,
}: Props) {
  const [activeChip, setActiveChip] = useState<FilterChip>('all');
  const { containerRef: listRef, ...wheelProps } = useSmoothHorizontalWheel(`${activeAddress}_${activeChip}`);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollLeft = 0;
  }, [listRef, activeChip, activeAddress]);

  const allPlaces = useMemo(() => {
    const safeSource = stations && stations.length > 0 ? stations : MOCK_SAFE_STATIONS;
    const polSource = policeStations && policeStations.length > 0 ? policeStations : buildFallbackPoliceStations(originCoord);
    const gasSource = gasStations && gasStations.length > 0 ? gasStations : buildFallbackGasStations(originCoord);
    const rawShops: RepairShop[] = openRepairShops && openRepairShops.length > 0 ? openRepairShops : MOCK_REPAIR_SHOPS_SEED.map((s) => {
      const dist = Math.round(computeHaversineMeters(originCoord, s.coord));
      return {
        id: s.id, name: s.name, address: s.address, phone: s.phone, distanceMeters: dist,
        rideMinutes: Math.max(1, Math.round(dist / 400)), openingHoursRaw: s.openingHoursRaw,
        isOpen: true, openStatusLabel: 'Đang mở', hasExplicitHours: true, coord: s.coord,
      };
    });
    const cleanShops = rawShops.filter((s) => !/toyota|hyundai|ford|kia|mazda|mercedes|honda ô tô|ô tô|auto/i.test(s.name));

    const combined: SupportPlaceItem[] = [
      ...safeSource.map((s) => {
        const dist = Math.round(computeHaversineMeters(originCoord, s.coord));
        return {
          id: s.id, name: s.name, kind: 'safe' as const, dist, label: s.categoryLabel || 'Trạm 24/7', coord: s.coord,
          onAction: () => onSelectStationCard(s.id),
        };
      }),
      ...polSource.map((p) => {
        const dist = Math.round(computeHaversineMeters(originCoord, p.coord));
        return {
          id: p.id, name: p.name, kind: 'police' as const, dist, label: 'Đồn công an 24/7', coord: p.coord,
          onAction: () => { if (onRouteToPoliceStation) onRouteToPoliceStation(p); else onSelectStationCard(p.id); },
        };
      }),
      ...gasSource.map((g) => {
        const dist = Math.round(computeHaversineMeters(originCoord, g.coord));
        return {
          id: g.id, name: g.name, kind: 'fuel' as const, dist, label: 'Cây xăng', coord: g.coord,
          onAction: () => { if (onRouteToGasStation) onRouteToGasStation(g); else onSelectStationCard(g.id); },
        };
      }),
      ...cleanShops.map((sh) => {
        const dist = Math.round(computeHaversineMeters(originCoord, sh.coord));
        return {
          id: sh.id, name: sh.name, kind: 'repair' as const, dist, label: 'Tiệm sửa xe', coord: sh.coord,
          onAction: () => { if (onRouteToRepairShop) onRouteToRepairShop(sh); else onSelectStationCard(sh.id); },
        };
      }),
    ];

    const deduplicated: SupportPlaceItem[] = [];
    for (const item of combined) {
      if (!deduplicated.some((u) => isSameOrNearbyPlace(u.coord, u.name, item.coord, item.name, 35))) {
        deduplicated.push(item);
      }
    }
    return deduplicated.sort((a, b) => a.dist - b.dist);
  }, [stations, policeStations, gasStations, openRepairShops, originCoord.lat, originCoord.lng]);

  const filteredPlaces = useMemo(() => {
    if (activeChip === 'all') return allPlaces.slice(0, 10);
    if (activeChip === 'safe') return allPlaces.filter((p) => p.kind === 'safe').slice(0, 8);
    if (activeChip === 'police') return allPlaces.filter((p) => p.kind === 'police').slice(0, 8);
    return allPlaces.filter((p) => p.kind === 'fuel' || p.kind === 'repair').slice(0, 8);
  }, [allPlaces, activeChip]);

  return (
    <div className="space-y-3 pb-20">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
          <h2 className="truncate text-[14px] font-extrabold tracking-tight text-slate-950">
            Điểm hỗ trợ an toàn gần bạn
          </h2>
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
            {filteredPlaces.length}
          </span>
        </div>
        {onOpenTrackingMap && (
          <button
            type="button"
            onClick={onOpenTrackingMap}
            className="flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-[#13693E] transition-colors hover:text-emerald-800"
          >
            Bản đồ <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Chip lọc 4 danh mục */}
      <div className="flex items-center gap-2 overflow-x-auto py-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {CHIPS.map((chip) => {
          const isSelected = activeChip === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setActiveChip(chip.id)}
              className={`inline-flex h-8 shrink-0 items-center rounded-full px-3 text-[11.5px] font-semibold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 active:scale-95 ${
                isSelected
                  ? 'bg-[#13693E] text-white shadow-[0_6px_14px_-8px_rgba(16,105,62,0.85)]'
                  : 'border border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Dải thẻ ngang */}
      <div
        ref={listRef}
        {...wheelProps.dragHandlers}
        className="-mx-4 flex items-center justify-start gap-2.5 overflow-x-auto px-4 pt-1 [&::-webkit-scrollbar]:hidden will-change-scroll [contain:paint]"
      >
        {filteredPlaces.map((item, idx) => (
          <div
            key={item.id}
            className="flex w-[260px] shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-[0_6px_16px_-14px_rgba(15,23,42,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-400/60 hover:shadow-[0_10px_22px_-16px_rgba(15,23,42,0.5)]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                  item.kind === 'safe'
                    ? 'bg-[#E6F4EC] text-[#13693E]'
                    : item.kind === 'police'
                      ? 'bg-indigo-50 text-indigo-600'
                      : item.kind === 'fuel'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-teal-50 text-teal-700'
                }`}
              >
                {item.kind === 'safe' && <Store className="h-4.5 w-4.5" aria-hidden="true" />}
                {item.kind === 'police' && <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />}
                {item.kind === 'fuel' && <Fuel className="h-4.5 w-4.5" aria-hidden="true" />}
                {item.kind === 'repair' && <Wrench className="h-4.5 w-4.5" aria-hidden="true" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <p className="truncate text-[12.5px] font-bold text-slate-950">{item.name}</p>
                  {idx === 0 && (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8.5px] font-bold text-emerald-700 ring-1 ring-emerald-600/10">
                      Gần nhất
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                  <strong className="font-bold text-[#13693E]">{item.dist}m</strong>
                  <span className="text-slate-400"> • </span>
                  {item.label}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={item.onAction}
              className="flex shrink-0 items-center gap-1 rounded-full bg-[#13693E] px-2.5 py-1.5 text-[10.5px] font-bold text-white shadow-[0_6px_12px_-8px_rgba(16,105,62,0.9)] transition-all hover:bg-[#0F5C36] active:scale-95"
            >
              Đi tới <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
