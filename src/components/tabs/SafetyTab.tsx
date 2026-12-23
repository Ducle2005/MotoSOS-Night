import { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown, ChevronUp, Fuel, MapPin, Navigation, Shield, ShieldAlert, ShieldCheck, Store,
} from 'lucide-react';
import { GRAB_SPRING, ShimmerOverlay, SILK_EASE } from '../motion/MotionPrimitives';
import type { ActiveLocation, GasStation, PoliceStation, SafeStation } from '../../types/rescue';
import { cleanSafetyAddress, deduplicateShelterItems, type ShelterItem } from '../../utils/placeDeduplication';
import { SOSModal } from '../modals/SOSModal';
import { EmergencyHotlineGrid } from '../safety/EmergencyHotlineGrid';
import { SafetyGuidelinesAccordion } from '../safety/SafetyGuidelinesAccordion';
import { TrustedContactCard } from '../safety/TrustedContactCard';

interface SafetyTabProps {
  activeLocation: ActiveLocation;
  stations: SafeStation[];
  gasStations: GasStation[];
  policeStations: PoliceStation[];
  onRouteToStation: (station: SafeStation) => void;
  onRouteToGasStation: (gas: GasStation) => void;
  onRouteToPoliceStation: (pol: PoliceStation) => void;
  onPickStationForRescue: (station: SafeStation) => void;
  onPickGasForRescue: (gas: GasStation) => void;
  onTriggerSos: () => void;
}

type ShelterFilter = 'all' | 'convenience' | 'police' | 'gas_station';

const TABS: Array<{ id: ShelterFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'convenience', label: 'Cửa hàng 24/7' },
  { id: 'police', label: 'Công an' },
  { id: 'gas_station', label: 'Cây xăng' },
];

export function SafetyTab({
  activeLocation, stations, gasStations, policeStations,
  onRouteToStation, onRouteToGasStation, onRouteToPoliceStation,
  onPickStationForRescue, onPickGasForRescue, onTriggerSos,
}: SafetyTabProps) {
  const [filter, setFilter] = useState<ShelterFilter>('all');
  const [isSosOpen, setIsSosOpen] = useState(false);
  const [sosPhone, setSosPhone] = useState('0946499329');
  const [isExpanded, setIsExpanded] = useState(false);

  const shelterItems = useMemo<ShelterItem[]>(() => {
    const raw: ShelterItem[] = [];
    if (filter === 'all' || filter === 'police') {
      policeStations.forEach((p) => raw.push({ kind: 'police_station', distance: p.distanceMeters, police: p }));
    }
    if (filter === 'all' || filter === 'convenience') {
      stations.forEach((s) => raw.push({ kind: 'safe_station', distance: s.walkingDistanceMeters, station: s }));
    }
    if (filter === 'all' || filter === 'gas_station') {
      gasStations.forEach((g) => raw.push({ kind: 'gas_station', distance: g.walkingDistanceMeters, gas: g }));
    }
    return deduplicateShelterItems(raw);
  }, [filter, stations, policeStations, gasStations]);

  const visibleItems = isExpanded ? shelterItems : shelterItems.slice(0, 5);
  const hiddenCount = Math.max(0, shelterItems.length - 5);

  return (
    <div className="relative flex-1 bg-[#F5F7F6] min-h-full pb-24 overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      {/* 1. Hero Header Xanh Ngọc */}
      <header className="relative shrink-0 overflow-hidden rounded-b-[26px] bg-gradient-to-br from-[#0B5030] via-[#13693E] to-[#1A7A4B] px-4 pb-8 pt-4 text-white shadow-[0_12px_28px_-20px_rgba(9,60,35,0.95)]">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <span className="absolute -right-16 -top-20 h-48 w-48 rounded-full bg-emerald-300/20 blur-2xl animate-motosos-aurora" />
          <span className="absolute -left-12 -bottom-24 h-40 w-40 rounded-full bg-emerald-200/15 blur-2xl animate-motosos-aurora" />
        </div>
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
                <ShieldCheck className="h-5 w-5 text-white" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-emerald-100/80">
                  MotoSOS Safe
                </p>
                <h1 className="truncate text-[19px] font-extrabold tracking-tight text-white">
                  Trung tâm An toàn
                </h1>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-emerald-50/90">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-200" aria-hidden="true" />
              <span className="truncate">{activeLocation.address}</span>
            </div>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-emerald-50 ring-1 ring-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" aria-hidden="true" />
            24/7
          </span>
        </div>
      </header>

      {/* 2. Thẻ SOS Nổi */}
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.38, ease: SILK_EASE }}
        className="relative z-10 mx-4 -mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-[#E11D48] via-[#D91B44] to-[#BE123C] p-3.5 text-white shadow-[0_16px_34px_-18px_rgba(190,18,60,0.85)] ring-1 ring-white/10"
      >
        <ShimmerOverlay subtle />
        <span className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <span className="absolute inset-0 rounded-2xl border border-white/40 animate-ping opacity-40" aria-hidden="true" />
              <ShieldAlert className="relative z-10 h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-extrabold leading-tight">Tín hiệu SOS khẩn cấp</p>
              <p className="mt-0.5 truncate text-[11px] text-rose-50/85">Gửi GPS trực tiếp qua Zalo</p>
            </div>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.93 }}
            transition={GRAB_SPRING}
            onClick={() => setIsSosOpen(true)}
            className="shrink-0 rounded-full bg-white px-3.5 py-2 text-[11.5px] font-extrabold text-[#BE123C] shadow-[0_8px_18px_-8px_rgba(0,0,0,0.45)] hover:bg-rose-50 cursor-pointer"
          >
            GỬI SOS
          </motion.button>
        </div>
      </motion.div>

      {/* 3. Dải 4 Đường Dây Nóng */}
      <EmergencyHotlineGrid />

      {/* 4. Người Thân Tin Cậy */}
      <TrustedContactCard onOpenSosModal={(phone) => { setSosPhone(phone); setIsSosOpen(true); }} />

      {/* 5. Danh Sách Điểm Trú Ẩn */}
      <section className="mt-5">
        <div className="mb-2.5 flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <h2 className="text-[14px] font-extrabold tracking-tight text-slate-950">
              Điểm trú ẩn an toàn
            </h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-500">
            {shelterItems.length} địa điểm
          </span>
        </div>

        {/* Chip lọc */}
        <div
          role="tablist"
          aria-label="Lọc điểm trú ẩn an toàn"
          className="flex items-center gap-2 overflow-x-auto px-4 pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        >
          {TABS.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(t.id)}
                className={`inline-flex h-8 shrink-0 items-center rounded-full px-3 text-[11.5px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 ${
                  active
                    ? 'bg-[#13693E] text-white shadow-[0_6px_14px_-8px_rgba(16,105,62,0.85)]'
                    : 'border border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Danh sách */}
        <div className="mt-2 divide-y divide-slate-100 border-y border-slate-100 bg-white">
          {visibleItems.map((item, idx) => {
            const rawName = item.kind === 'police_station' ? item.police.name : item.kind === 'safe_station' ? item.station.name : item.gas.name;
            const rawAddress = item.kind === 'police_station' ? item.police.address : item.kind === 'safe_station' ? item.station.address : item.gas.address;
            const displayAddress = cleanSafetyAddress(rawAddress);
            const meters = Math.max(0, Math.round(item.kind === 'police_station' ? item.police.distanceMeters : item.kind === 'safe_station' ? item.station.walkingDistanceMeters : item.gas.walkingDistanceMeters));
            const minutes = Math.max(1, Math.round(item.kind === 'police_station' ? item.police.durationMinutes : item.kind === 'safe_station' ? item.station.walkingMinutes : item.gas.walkingMinutes));

            const handleRoute = () => {
              if (item.kind === 'police_station') onRouteToPoliceStation(item.police);
              else if (item.kind === 'gas_station') onRouteToGasStation(item.gas);
              else onRouteToStation(item.station);
            };

            const handlePickRescue = () => {
              if (item.kind === 'safe_station') onPickStationForRescue(item.station);
              else if (item.kind === 'gas_station') onPickGasForRescue(item.gas);
              else onPickStationForRescue({
                id: item.police.id, name: item.police.name, category: 'police', categoryLabel: 'Công an phường',
                address: item.police.address, walkingDistanceMeters: item.police.distanceMeters, walkingMinutes: item.police.durationMinutes,
                openHours: '24/7', amenities: ['police', 'safety'], coord: item.police.coord,
              });
            };

            return (
              <div
                key={item.kind === 'police_station' ? `pol-${item.police.id}` : item.kind === 'safe_station' ? `saf-${item.station.id}` : `gas-${item.gas.id}`}
                className="flex items-center justify-between gap-2.5 px-4 py-3 transition-colors hover:bg-slate-50/70"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                    item.kind === 'safe_station'
                      ? 'bg-[#E6F4EC] text-[#13693E]'
                      : item.kind === 'police_station'
                        ? 'bg-indigo-50 text-indigo-600'
                        : 'bg-amber-50 text-amber-600'
                  }`}>
                    {item.kind === 'safe_station' && <Store className="h-4.5 w-4.5" aria-hidden="true" />}
                    {item.kind === 'police_station' && <Shield className="h-4.5 w-4.5" aria-hidden="true" />}
                    {item.kind === 'gas_station' && <Fuel className="h-4.5 w-4.5" aria-hidden="true" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate text-[13px] font-bold text-slate-950">{rawName}</p>
                      {idx === 0 && (
                        <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-600/10">
                          Gần nhất
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      <strong className="font-bold text-[#13693E]">{meters}m</strong>
                      <span className="text-slate-400"> • {minutes}p đi bộ • </span>
                      {displayAddress}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button" onClick={handleRoute} title="Chỉ đường" aria-label="Chỉ đường"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-all hover:border-emerald-300 hover:text-emerald-600 active:scale-95"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button" onClick={handlePickRescue}
                    className="rounded-full bg-[#13693E] px-2.5 py-1.5 text-[10.5px] font-bold text-white shadow-[0_6px_12px_-8px_rgba(16,105,62,0.9)] transition-all hover:bg-[#0F5C36] active:scale-95 whitespace-nowrap"
                  >
                    Đón −20k
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Xem thêm */}
        {shelterItems.length > 5 && (
          <div className="flex justify-center px-4 py-3">
            <button
              type="button" onClick={() => setIsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#13693E] shadow-[0_4px_10px_-8px_rgba(15,23,42,0.4)] transition-colors hover:bg-emerald-50 active:scale-95"
            >
              <span>{isExpanded ? 'Thu gọn danh sách' : `Xem thêm ${hiddenCount} điểm an toàn`}</span>
              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        )}
      </section>

      {/* 6. Cẩm Nang An Toàn */}
      <SafetyGuidelinesAccordion />

      {/* Modal SOS */}
      <SOSModal isOpen={isSosOpen} activeLocation={activeLocation} savedPhone={sosPhone} onTriggerSos={onTriggerSos} onClose={() => setIsSosOpen(false)} />
    </div>
  );
}
