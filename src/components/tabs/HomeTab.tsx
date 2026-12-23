import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Bell, Bike, ChevronRight, Crown, Gift, MapPin, Moon, MoreHorizontal, ScanLine, Search, ShieldCheck, User, Zap } from 'lucide-react';
import {
  FlyInBottomSection,
  FlyInHeader,
  FlyInHeroRight,
  FlyInPromoCard,
  FlyInRowSide,
} from '../home/HomeFlyInChoreography';
import { HoloSheenOverlay, ShimmerOverlay, GRAB_SPRING } from '../motion/MotionPrimitives';
import { useNotifications } from '../../context/NotificationContext';
import type { CampaignBannerItem, PartnerPerkItem } from '../../data/homePromotions';
import { getActiveMembershipId, getActivePurchasedMembership, getMembershipPlan } from '../../data/membershipCatalog';
import { useSmoothHorizontalWheel } from '../../hooks/useSmoothHorizontalWheel';
import { profileRepo } from '../../repositories/storageRepository';
import type {
  ActiveLocation, ActiveRescueInfo, GasStation, IssueType, PoliceStation, RepairShop, SafeStation, SafeStationCategory, UserLocation,
} from '../../types/rescue';
import { ActiveRescueHomeCard } from '../ActiveRescueHomeCard';
import { MembershipHubModal } from '../MembershipHubModal';
import { HomeActionGrid } from './HomeActionGrid';
import { HomeNearbyPlacesSections } from './HomeNearbyPlacesSections';

interface HomeTabProps {
  activeLocation: ActiveLocation; userLocation: UserLocation; stations: SafeStation[]; isLoadingStations: boolean;
  openRepairShops: RepairShop[]; isLoadingShops: boolean; activeRescue?: ActiveRescueInfo | null;
  policeStations?: PoliceStation[]; gasStations?: GasStation[];
  onOpenLocationSearch: () => void; onCallMechanicNow: () => void; onOpenTrackingMap?: () => void; onOpenMechanicChat?: () => void;
  onQuickIssueSelect: (issue: IssueType) => void; onQuickCategorySelect: (category: SafeStationCategory) => void;
  onQuickSosSelect: () => void; onSelectStationCard: (stationId: string) => void; onOpenRepairShopsMap: (shopId?: string) => void;
  onRouteToPoliceStation?: (station: PoliceStation) => void; onRouteToGasStation?: (gas: GasStation) => void; onRouteToRepairShop?: (shop: RepairShop) => void;
  onTriggerDemoMechanic: () => void; onSelectCampaignBanner: (banner: CampaignBannerItem) => void; onSelectPartnerPerk: (perk: PartnerPerkItem) => void;
  onOpenNotifications: () => void; onOpenMechanicDriver?: () => void; onOpenAiChat?: () => void; isOffline?: boolean; onToggleOffline?: () => void;
  onNavigateToProfile?: () => void; onResetGps?: () => void;
}

const DISCOUNT_CARDS = [
  {
    id: 'gas', title: 'Giảm 15K cứu hộ hết xăng', code: 'DEMKHUYA15' as const, badge: 'Đêm khuya',
    Icon: Moon,
    tone: 'bg-gradient-to-br from-[#EAF9F1] via-[#F4FCF8] to-[#DDF3E6] border-emerald-600/20',
    iconColor: 'text-[#0E7A45]',
    codeColor: 'text-[#0E7A45]',
  },
  {
    id: 'new', title: 'Ưu đãi thành viên mới', code: 'BANMOI25' as const, badge: 'Chào bạn mới',
    Icon: Gift,
    tone: 'bg-gradient-to-br from-[#EEF1FF] via-[#F6F7FF] to-[#E3E7FF] border-indigo-500/20',
    iconColor: 'text-indigo-600',
    codeColor: 'text-indigo-700',
  },
  {
    id: 'safe', title: 'Giảm 20K chờ tại Trạm 24/7', code: 'ANTOAN20' as const, badge: 'Trạm an toàn',
    Icon: ShieldCheck,
    tone: 'bg-gradient-to-br from-[#FFF6E8] via-[#FFFBF3] to-[#FCEBCF] border-amber-500/25',
    iconColor: 'text-amber-600',
    codeColor: 'text-amber-700',
  },
];

export function HomeTab({
  activeLocation, userLocation, stations, activeRescue, policeStations, gasStations, openRepairShops,
  onOpenLocationSearch, onCallMechanicNow, onOpenTrackingMap, onOpenMechanicChat,
  onQuickIssueSelect, onQuickCategorySelect, onQuickSosSelect, onSelectStationCard,
  onRouteToPoliceStation, onRouteToGasStation, onRouteToRepairShop,
  onTriggerDemoMechanic, onOpenMechanicDriver, onSelectPartnerPerk, onOpenNotifications, onOpenAiChat,
  isOffline = false, onToggleOffline, onNavigateToProfile, onResetGps,
}: HomeTabProps) {
  const { unreadCount } = useNotifications();
  const { containerRef: discountScrollRef, ...discountWheelProps } = useSmoothHorizontalWheel(activeLocation.address);
  const [isMembershipModalOpen, setIsMembershipModalOpen] = useState(false);
  const [membershipModalTab, setMembershipModalTab] = useState<'my_plan' | 'cards' | 'promos'>('my_plan');
  const [membershipId, setMembershipId] = useState(() => getActiveMembershipId());
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [replayKey, setReplayKey] = useState(0);

  const handleReplayChoreography = () => {
    setReplayKey((k) => k + 1);
  };

  useEffect(() => {
    const onMemChanged = () => setMembershipId(getActiveMembershipId());
    window.addEventListener('motosos_membership_changed', onMemChanged);
    window.addEventListener('storage', onMemChanged);
    return () => { window.removeEventListener('motosos_membership_changed', onMemChanged); window.removeEventListener('storage', onMemChanged); };
  }, []);
  const currentPlan = getMembershipPlan(membershipId);
  const activePurchased = getActivePurchasedMembership();

  useEffect(() => { if (discountScrollRef.current) discountScrollRef.current.scrollLeft = 0; }, [discountScrollRef, activeLocation.address]);

  const heroAddressLabel = activeLocation.isCurrentGPS ? (userLocation.address || 'Vị trí hiện tại của bạn') : activeLocation.address;
  const profile = profileRepo.getProfile();
  const emergencyContact = profileRepo.getEmergencyContact();
  const bikeLabel = profile.licensePlate || profile.bikeModel || 'Chưa thêm xe';

  const openMembershipTab = (tab: 'my_plan' | 'cards' | 'promos') => {
    setMembershipModalTab(tab);
    setIsMembershipModalOpen(true);
  };

  return (
    <div
      key={`home-inner-${replayKey}`}
      className="relative flex-1 min-h-full bg-[#F5F7F6] flex flex-col pb-16 overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
    >
      {/* Hàng 1: Header Xanh Ngọc Lục Bảo bay từ mép trên xuống */}
      <FlyInHeader>
      <header className="relative shrink-0 rounded-b-[24px] bg-gradient-to-br from-[#0B5030] via-[#13693E] to-[#1A7A4B] px-4 pt-3 pb-5 text-white shadow-[0_12px_28px_-20px_rgba(9,60,35,0.95)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-b-[26px]" aria-hidden="true">
          <span className="absolute -right-16 -top-24 h-52 w-52 rounded-full bg-emerald-300/20 blur-2xl animate-motosos-aurora" />
          <span className="absolute -left-14 -bottom-24 h-40 w-40 rounded-full bg-emerald-200/15 blur-2xl animate-motosos-aurora" />
        </div>

        <div className="relative z-10">
          {/* Hàng 1: Logo (chạm để phát lại 3D) + Hội viên | Trạng thái + Chuông + Menu */}
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={handleReplayChoreography}
                title="Chạm để phát lại hiệu ứng lắp ráp 3D"
                className="text-[17px] font-black tracking-tight text-white cursor-pointer active:scale-95 transition-transform"
              >
                MotoSOS
              </button>
              <button
                type="button" onClick={() => openMembershipTab('my_plan')} aria-label="Xem thẻ hội viên"
                className="inline-flex items-center gap-1 rounded-full border border-amber-200/40 bg-gradient-to-r from-amber-300/25 to-amber-200/5 px-2 py-0.5 text-[9.5px] font-bold text-amber-100 whitespace-nowrap transition-all hover:border-amber-200/60 hover:bg-amber-300/20 active:scale-95"
              >
                <Crown className="h-2.5 w-2.5 text-amber-200" aria-hidden="true" />
                <span>{currentPlan.name}</span>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {onToggleOffline && (
                <button
                  type="button" onClick={onToggleOffline} data-testid="home-network-status-btn" aria-label={isOffline ? 'Offline' : '4G'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold transition-all active:scale-95 ${isOffline ? 'border border-amber-300/60 bg-amber-400/25 text-amber-100' : 'bg-white/12 text-white hover:bg-white/20'}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${isOffline ? 'animate-ping bg-amber-300' : 'bg-emerald-300'}`} />
                  <span>{isOffline ? 'Offline' : '4G'}</span>
                </button>
              )}
              <button
                type="button" onClick={onOpenNotifications} data-testid="header-bell-btn" aria-label="Mở thông báo"
                className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white transition-all hover:bg-white/20 active:scale-95"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white ring-2 ring-[#13693E]">{unreadCount}</span>
                )}
              </button>
              <button
                type="button" onClick={() => setIsMoreMenuOpen((open) => !open)} aria-label="Thêm tuỳ chọn" aria-haspopup="menu" aria-expanded={isMoreMenuOpen}
                className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white transition-all hover:bg-white/20 active:scale-95"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Hàng 2: Lấy GPS | Thanh Vị trí / Tìm kiếm | Avatar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetGps}
              aria-label="Lấy lại vị trí GPS hiện tại"
              title="Lấy lại GPS hiện tại"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/14 text-white ring-1 ring-white/15 transition-all hover:bg-white/25 active:scale-95 cursor-pointer"
            >
              <ScanLine className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenLocationSearch}
              className="group flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-3.5 text-left shadow-[0_6px_18px_-12px_rgba(0,0,0,0.55)] transition-all hover:bg-slate-50 active:scale-[0.99] cursor-pointer"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[#13693E]" aria-hidden="true" />
              <span className="flex-1 truncate text-[12.5px] font-bold text-slate-800">
                {heroAddressLabel}
              </span>
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[#13693E] transition-colors" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNavigateToProfile}
              aria-label="Tài khoản cá nhân"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#13693E] shadow-[0_6px_18px_-12px_rgba(0,0,0,0.55)] transition-all hover:bg-slate-100 active:scale-95 cursor-pointer"
            >
              <User className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Menu phụ: Test thợ / App Thợ */}
        {isMoreMenuOpen && (
          <>
            <button type="button" aria-label="Đóng menu" onClick={() => setIsMoreMenuOpen(false)} className="fixed inset-0 z-40 cursor-default" />
            <div role="menu" className="absolute right-3 top-12 z-50 w-48 overflow-hidden rounded-2xl border border-white/10 bg-[#0B4A2C]/95 p-1.5 shadow-2xl backdrop-blur-md">
              <button type="button" role="menuitem" data-testid="header-demo-mechanic-btn" onClick={() => { setIsMoreMenuOpen(false); onTriggerDemoMechanic(); }} className="flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/10">
                <Zap className="mt-0.5 h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>
                  <span className="block text-[12px] font-bold text-white">Test thợ</span>
                  <span className="block text-[10px] text-emerald-100/60">Mô phỏng thợ nhận đơn</span>
                </span>
              </button>
              {onOpenMechanicDriver && (
                <button type="button" role="menuitem" data-testid="header-mechanic-driver-btn" onClick={() => { setIsMoreMenuOpen(false); onOpenMechanicDriver(); }} className="flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/10">
                  <Bike className="mt-0.5 h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  <span>
                    <span className="block text-[12px] font-bold text-white">App Thợ</span>
                    <span className="block text-[10px] text-emerald-100/60">Mở ứng dụng thợ trực ban</span>
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </header>
      </FlyInHeader>

      {/* Live Rescue Tracker (Chỉ hiện khi có đơn cứu hộ) */}
      {activeRescue && onOpenTrackingMap && (
        <div className="shrink-0 -mt-2">
          <ActiveRescueHomeCard rescue={activeRescue} onOpenTrackingMap={onOpenTrackingMap} onOpenMechanicChat={onOpenMechanicChat} />
        </div>
      )}

      {/* Khối Trắng 8 Chức Năng Cứu Hộ & Tiện Ích */}
      <div className={`bg-white rounded-t-[22px] pt-3.5 pb-2.5 px-4 shadow-[0_-4px_16px_rgba(0,0,0,0.04)] ${activeRescue ? 'mt-0' : '-mt-3.5'}`}>
        {!activeRescue && (
          <FlyInHeroRight>
          <motion.button
            type="button"
            whileHover={{ y: -1.5, scale: 1.008 }}
            whileTap={{ scale: 0.982 }}
            transition={GRAB_SPRING}
            onClick={onCallMechanicNow}
            data-testid="home-quick-rescue-cta"
            className="relative overflow-hidden mb-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-600/20 bg-emerald-50/75 px-3.5 py-2.5 text-left transition-colors hover:bg-emerald-100/70 cursor-pointer"
          >
            <ShimmerOverlay subtle />
            <div className="relative z-10 flex min-w-0 items-center gap-2.5">
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#13693E] text-white shadow-xs">
                <span className="absolute inset-0 rounded-xl bg-[#13693E]/40 animate-ping" aria-hidden="true" />
                <Zap className="relative z-10 h-4.5 w-4.5 text-amber-300" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span className="block text-[13.5px] font-extrabold tracking-tight text-slate-900">
                  Gọi Thợ Cứu Hộ Ngay
                </span>
                <span className="block truncate text-[11px] font-medium text-emerald-700">
                  Có mặt ~15 phút • Giá niêm yết
                </span>
              </div>
            </div>
            <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#13693E] text-white">
              <ArrowRight className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </motion.button>
          </FlyInHeroRight>
        )}

        <HomeActionGrid
          onQuickIssueSelect={onQuickIssueSelect} onQuickCategorySelect={onQuickCategorySelect}
          onQuickSosSelect={onQuickSosSelect} onOpenAiChat={onOpenAiChat} onOpenOffers={() => onQuickIssueSelect('out_of_fuel')}
        />

        {/* Hàng 5: Thanh Gói Hội Viên GrabUnlimited bay từ mép trái */}
        <FlyInRowSide side="left" delay={0.26}>
        <motion.button
          type="button"
          whileHover={{ y: -1, scale: 1.005 }}
          whileTap={{ scale: 0.985 }}
          transition={GRAB_SPRING}
          onClick={() => openMembershipTab('my_plan')}
          className="relative overflow-hidden group mt-2.5 flex w-full items-center justify-between gap-2 rounded-2xl border border-emerald-600/15 bg-gradient-to-r from-[#F3FBF7] via-[#EDF8F2] to-[#E2F4EA] px-3.5 py-2.5 text-left shadow-[0_6px_18px_-16px_rgba(16,105,62,0.7)] transition-colors duration-200 hover:border-emerald-500/35 hover:shadow-[0_8px_20px_-16px_rgba(16,105,62,0.75)]"
        >
          <HoloSheenOverlay />
          <div className="relative z-10 flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#13693E] ring-1 ring-emerald-600/15 shadow-[0_2px_6px_-4px_rgba(16,105,62,0.4)]">
              <Crown className="h-4 w-4 fill-[#13693E]" />
            </span>
            <div className="min-w-0">
              <span className="block truncate text-[12.5px] font-extrabold text-slate-950">Gói {currentPlan.name}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                <span className="truncate">Còn {activePurchased.record.remainingQuota} lượt giảm {currentPlan.discountPercent}%</span>
              </span>
            </div>
          </div>
          <span className="relative z-10 flex shrink-0 items-center gap-0.5 rounded-full bg-white/80 px-2.5 py-1 text-[10.5px] font-bold text-[#13693E] ring-1 ring-emerald-600/15 transition-transform duration-200 group-hover:translate-x-0.5">
            Quyền lợi <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </span>
        </motion.button>
        </FlyInRowSide>
      </div>

      {/* Thân Trang Tối Giản Thoáng Mắt */}
      <div className="px-4 pt-2.5 space-y-3">
        <FlyInRowSide side="right" delay={0.33}>
        <button
          type="button"
          onClick={onNavigateToProfile}
          className="group flex w-full items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-[0_4px_14px_-12px_rgba(15,23,42,0.4)] transition-all duration-200 hover:border-slate-300/90 hover:bg-slate-50/50 active:scale-[0.99]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500 ring-1 ring-slate-200/70">
            <Bike className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] leading-tight text-slate-400">
              Xe máy của bạn <span className="ml-1 font-extrabold text-slate-900">{bikeLabel}</span>
            </p>
            <p className="mt-0.5 truncate text-[10.5px] leading-tight text-slate-500">
              Khẩn cấp: <span className="font-semibold text-slate-700">{emergencyContact || 'Chưa thiết lập'}</span>
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-slate-50 px-2.5 py-1 text-[10.5px] font-bold text-[#13693E] ring-1 ring-slate-200/70 transition-transform duration-200 group-hover:translate-x-0.5">
            Thiết lập <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </span>
        </button>
        </FlyInRowSide>

        {!activeRescue && (
          <FlyInRowSide side="left" delay={0.4}>
          <div
            onClick={onCallMechanicNow}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onCallMechanicNow();
              }
            }}
            className="group relative flex items-center gap-3 overflow-hidden rounded-[20px] border border-emerald-600/20 bg-gradient-to-br from-white via-[#F2FBF6] to-[#DFF3E7] px-3.5 py-3 shadow-[0_10px_24px_-16px_rgba(16,105,62,0.65)] cursor-pointer transition-all duration-200 hover:border-emerald-500/40 hover:shadow-[0_14px_30px_-18px_rgba(16,105,62,0.7)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            {/* Vệt sáng mềm + hoạ tiết xe máy chìm (trang trí) */}
            <span
              className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-emerald-400/25 blur-2xl"
              aria-hidden="true"
            />
            <svg
              className="pointer-events-none absolute -right-4 -bottom-6 h-[76px] w-[96px] text-[#13693E] opacity-[0.08]"
              viewBox="0 0 80 50"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="18" cy="35" r="11" strokeWidth="4.5" />
              <circle cx="62" cy="35" r="11" strokeWidth="4.5" />
              <path d="M18 35 L38 35 L48 20 L28 20 Z" strokeWidth="4" />
              <path d="M48 20 L58 14 L50 14" strokeWidth="4" />
              <path d="M28 20 L24 14 L32 14" strokeWidth="4" />
              <path d="M48 20 L62 35" strokeWidth="4" />
            </svg>

            {/* Icon xe máy nổi */}
            <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#17A45E] to-[#0E6B3D] text-white shadow-[0_8px_16px_-8px_rgba(16,105,62,0.9)] ring-1 ring-white/40">
              <svg
                className="h-[18px] w-6"
                viewBox="0 0 80 50"
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="18" cy="35" r="11" />
                <circle cx="62" cy="35" r="11" />
                <path d="M18 35 L38 35 L48 20 L28 20 Z" />
                <path d="M48 20 L58 14 L50 14" />
                <path d="M28 20 L24 14 L32 14" />
                <path d="M48 20 L62 35" />
              </svg>
            </span>

            <div className="relative z-10 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-[15.5px] font-extrabold tracking-tight text-slate-950">
                  Gọi thợ ngay
                </span>
                <span className="shrink-0 rounded-full bg-[#13693E]/10 px-2 py-0.5 text-[10px] font-bold text-[#0E6B3D]">
                  5–15 phút
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-slate-600">
                Thợ sửa xe gần bạn, có mặt trong vài phút
              </p>
            </div>

            {/* Nút mũi tên tròn */}
            <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#13693E] text-white shadow-[0_8px_16px_-8px_rgba(16,105,62,0.9)] transition-transform duration-200 group-hover:translate-x-0.5">
              <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            </span>
          </div>
          </FlyInRowSide>
        )}

        {/* Ưu đãi cho bạn */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <h2 className="text-[14px] font-extrabold tracking-tight text-slate-950">Ưu đãi cho bạn</h2>
          </div>
          <button
            type="button"
            onClick={() => openMembershipTab('promos')}
            className="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11.5px] font-bold text-[#13693E] transition-colors hover:text-emerald-800"
          >
            Xem tất cả <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div ref={discountScrollRef} {...discountWheelProps.dragHandlers} className="-mx-4 flex items-stretch justify-start gap-2.5 overflow-x-auto px-4 pb-1 [&::-webkit-scrollbar]:hidden will-change-scroll [contain:paint]">
          {DISCOUNT_CARDS.map((card, idx) => {
            const Icon = card.Icon;
            return (
              <FlyInPromoCard key={card.id} index={idx} className="flex shrink-0">
              <div
                onClick={() => onSelectPartnerPerk({ id: card.id, title: card.title, voucherId: card.code, description: card.title, imageUrl: '', fallbackGradient: '' })}
                className={`group relative flex w-[172px] shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-3 shadow-[0_8px_18px_-14px_rgba(16,105,62,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-16px_rgba(16,105,62,0.65)] active:scale-[0.99] ${card.tone}`}
              >
                <span className="pointer-events-none absolute -right-6 -top-8 h-20 w-20 rounded-full bg-white/40 blur-xl" aria-hidden="true" />
                <div className="relative">
                  <div className="flex items-center justify-between gap-1">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg bg-white/80 ring-1 ring-white/70 ${card.iconColor}`}>
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="whitespace-nowrap rounded-full bg-white/70 px-2 py-0.5 text-[9px] font-bold text-slate-600 ring-1 ring-white/60">
                      {card.badge}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[12.5px] font-bold leading-snug text-slate-900">{card.title}</p>
                </div>
                <div className="relative mt-2 flex items-center justify-between border-t border-slate-900/5 pt-2">
                  <p className={`font-mono text-[10.5px] font-extrabold tracking-wider ${card.codeColor}`}>{card.code}</p>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#13693E] text-white shadow-[0_4px_10px_-6px_rgba(16,105,62,0.9)] transition-transform duration-200 group-hover:translate-x-0.5">
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                </div>
              </div>
              </FlyInPromoCard>
            );
          })}
        </div>

        <FlyInBottomSection>
        <HomeNearbyPlacesSections
          originCoord={{ lat: activeLocation.lat, lng: activeLocation.lng }} activeAddress={activeLocation.address}
          stations={stations} policeStations={policeStations} gasStations={gasStations} openRepairShops={openRepairShops}
          onOpenTrackingMap={onOpenTrackingMap} onSelectStationCard={onSelectStationCard} onRouteToPoliceStation={onRouteToPoliceStation}
          onRouteToGasStation={onRouteToGasStation} onRouteToRepairShop={onRouteToRepairShop}
        />
        </FlyInBottomSection>
      </div>

      <MembershipHubModal
        isOpen={isMembershipModalOpen} initialTab={membershipModalTab}
        onBookNow={onCallMechanicNow} onClose={() => setIsMembershipModalOpen(false)}
      />
    </div>
  );
}
