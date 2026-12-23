import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AiMechanicChatModal } from './components/AiMechanicChatModal';
import { TabSceneTransition } from './components/motion/MotionPrimitives';
import { AuthScreen } from './components/auth/AuthScreen';
import { SplashScreen } from './components/SplashScreen';
import { BottomNavBar } from './components/BottomNavBar';
import { LocationPermissionModal } from './components/LocationPermissionModal';
import { MechanicDriverModal } from './components/MechanicDriverModal';
import { SecurityShieldModal } from './components/SecurityShieldModal';
import { LocationSearchModal } from './components/modals/LocationSearchModal';
import { FloatingPushBanner } from './components/notifications/FloatingPushBanner';
import { NotificationCenterModal } from './components/notifications/NotificationCenterModal';
import { ActivityTab } from './components/tabs/ActivityTab';
import { HomeTab } from './components/tabs/HomeTab';
import { MapTabView } from './components/tabs/MapTabView';
import { AccountTab } from './components/tabs/AccountTab';
import { SafetyTab } from './components/tabs/SafetyTab';
import { useNotifications } from './context/NotificationContext';
import { MOCK_MECHANIC } from './data/mockRescueData';
import { useAutoDispatchQueue } from './hooks/useAutoDispatchQueue';
import { useLiveDispatch } from './hooks/useLiveDispatch';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import { useRescueOrderState } from './hooks/useRescueOrderState';
import type { DispatchCandidate } from './services/autoDispatchService';
import {
  getCurrentUser,
  subscribeSupabaseAuth,
  syncSupabaseGoogleSession,
  type AuthUser,
} from './services/authService';
import { type DiagnosticServiceId, mapDiagnosticToIssueType } from './services/geminiMechanicService';
import { generateMechanicAiReply } from './services/mechanicChatAiService';
import {
  checkLocationPermissionState,
  subscribeLocationPermissionChange,
  type LocationPermissionState,
} from './services/locationService';
import { fetchLiveMessages } from './services/liveDispatchEngine';
import { buildStraightLine, fetchMotorbikeRoute } from './services/routingService';
import {
  ANTI_CHEAT_EVENT,
  detectEmulatorEnvironment,
  gpsIntegrityGuard,
  isAntiCheatEnabled,
  setAntiCheatEnabled,
} from './utils/securityIntegrity';
import type { AppNotification } from './types/notification';
import type { ActiveRescueInfo, ChatMessage, GeoCoord, GeoJsonLineString } from './types/rescue';

function formatLiveChatTime(createdAt?: string): string {
  if (!createdAt) return 'Vừa xong';
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return 'Vừa xong';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function toLiveChatMessage(msg: {
  id: string;
  senderRole: 'customer' | 'mechanic';
  content: string;
  createdAt: string;
}): ChatMessage {
  return {
    id: msg.id,
    sender: msg.senderRole === 'mechanic' ? 'mechanic' : 'user',
    text: msg.content,
    timestampLabel: formatLiveChatTime(msg.createdAt),
  };
}

/**
 * Gộp tin nhắn realtime vào danh sách chat, chống trùng lặp:
 * - Bỏ qua nếu id đã tồn tại (realtime gửi lại / trùng lịch sử).
 * - Nếu là tin của chính khách (echo từ Supabase), thay thế tin optimistic
 *   "local-*" cùng nội dung thay vì thêm một bản sao thứ hai.
 */
function mergeLiveChat(prev: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  if (prev.some((msg) => msg.id === incoming.id)) return prev;
  for (let i = prev.length - 1; i >= 0; i -= 1) {
    const msg = prev[i];
    if (msg.sender === incoming.sender && msg.id.startsWith('local-') && msg.text === incoming.text) {
      const next = prev.slice();
      next[i] = incoming;
      return next;
    }
  }
  return [...prev, incoming];
}

export default function App() {
  const s = useRescueOrderState();
  const notif = useNotifications();
  const net = useNetworkStatus({ activeLocation: s.geo.userLocation, stations: s.effectiveStations });
  const [showSplash, setShowSplash] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(getCurrentUser);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
  // Chat LIVE thật (Supabase Realtime) — tách hoàn toàn khỏi chat mô phỏng.
  const [liveChatMessages, setLiveChatMessages] = useState<ChatMessage[]>([]);
  // Hiệu ứng thợ đang gõ tin nhắn
  const [isMechanicTyping, setIsMechanicTyping] = useState(false);
  const isSendingChatRef = useRef(false);
  const typingTimerRef = useRef<number | null>(null);
  // Xin quyền Vị trí: trạng thái quyền của trình duyệt + hộp thoại hướng dẫn chuẩn Grab.
  const [locationPermission, setLocationPermission] = useState<LocationPermissionState>('prompt');
  const [isLocationPermissionOpen, setIsLocationPermissionOpen] = useState(false);
  // Tuyến "Đường đi" xanh dương tới Trạm An Toàn đang hiển thị trên bản đồ.
  const [safetyRoute, setSafetyRoute] = useState<GeoJsonLineString | null>(null);
  // Cảnh báo & khóa chống Fake GPS / Máy ảo
  const [securityAlert, setSecurityAlert] = useState<{
    open: boolean; title: string; reasons: string[]; checking: boolean;
  }>({ open: false, title: '', reasons: [], checking: false });

  useEffect(() => {
    const onViolation = (e: Event) => {
      if (!isAntiCheatEnabled()) return;
      const detail = (e as CustomEvent<{ title?: string; reasons?: string[] }>).detail;
      setSecurityAlert({
        open: true,
        title: detail?.title || 'Phát hiện phần mềm giả lập vị trí (Fake GPS)',
        reasons: detail?.reasons || ['Tín hiệu vị trí hoặc thiết bị không hợp lệ'],
        checking: false,
      });
    };
    window.addEventListener(ANTI_CHEAT_EVENT, onViolation);
    return () => window.removeEventListener(ANTI_CHEAT_EVENT, onViolation);
  }, []);

  useEffect(() => {
    const onAuth = () => setCurrentUser(getCurrentUser());
    window.addEventListener('motosos_auth_changed', onAuth);
    window.addEventListener('storage', onAuth);
    void syncSupabaseGoogleSession().then((u) => {
      if (u) setCurrentUser(u);
    });
    const unsubSupabaseAuth = subscribeSupabaseAuth((u) => {
      if (u) setCurrentUser(u);
      else setCurrentUser(getCurrentUser());
    });
    return () => {
      window.removeEventListener('motosos_auth_changed', onAuth);
      window.removeEventListener('storage', onAuth);
      unsubSupabaseAuth();
    };
  }, []);

  // Sau khi qua Splash / Đăng nhập: xin quyền Vị trí ngay; chưa cấp được thì mở hộp thoại chuẩn Grab.
  useEffect(() => {
    if (showSplash || !currentUser) return;
    let cancelled = false;
    void (async () => {
      setLocationPermission(await checkLocationPermissionState());
      const fix = await s.geo.refreshDeviceLocation();
      if (cancelled) return;
      if (fix) {
        setLocationPermission('granted');
        return;
      }
      setLocationPermission(await checkLocationPermissionState());
      if (!cancelled) setIsLocationPermissionOpen(true);
    })();
    return () => { cancelled = true; };
  }, [showSplash, currentUser?.id, s.geo.refreshDeviceLocation]);

  // Lắng nghe realtime: người dùng vừa bấm "Cho phép" là tự tắt hộp thoại và lấy GPS + địa chỉ thật ngay.
  useEffect(
    () => subscribeLocationPermissionChange(() => {
      setLocationPermission('granted');
      setIsLocationPermissionOpen(false);
      void s.geo.refreshDeviceLocation({ forceRefresh: true, focus: true, zoom: 16.5 });
    }),
    [s.geo.refreshDeviceLocation],
  );

  // Mở modal "Chọn vị trí sự cố": đo lại GPS thật khi đã có quyền (không gọi ngầm khi chưa cấp quyền).
  useEffect(() => {
    if (s.isLocationSearchOpen && locationPermission === 'granted') void s.geo.refreshDeviceLocation();
  }, [s.isLocationSearchOpen, locationPermission, s.geo.refreshDeviceLocation]);

  // Nút chính của hộp thoại xin quyền: gọi getAccurateDevicePosition() trong thao tác chạm trực tiếp.
  const handleAllowLocation = useCallback(async () => {
    const fix = await s.geo.refreshDeviceLocation({ forceRefresh: true, focus: true, zoom: 16.5 });
    setLocationPermission(await checkLocationPermissionState());
    if (fix) setIsLocationPermissionOpen(false);
  }, [s.geo.refreshDeviceLocation]);

  // "Để sau, tôi sẽ tự chọn trên bản đồ" → đóng hộp thoại và mở khung tìm kiếm địa chỉ.
  const handleDismissLocationPermission = useCallback(() => {
    setIsLocationPermissionOpen(false);
    s.setIsLocationSearchOpen(true);
  }, [s.setIsLocationSearchOpen]);

  // Bấm "Sử dụng vị trí hiện tại của bạn": mở popup quyền gốc, hoặc hộp thoại nếu trình duyệt đang khóa quyền.
  const handleUseCurrentGps = useCallback(async () => {
    const state = await checkLocationPermissionState();
    setLocationPermission(state);
    if (state === 'denied') {
      setIsLocationPermissionOpen(true);
      return false;
    }
    const resolved = await s.geo.refreshDeviceLocation({ forceRefresh: true, focus: true, zoom: 16.5 });
    if (resolved) return true;
    setLocationPermission(await checkLocationPermissionState());
    setIsLocationPermissionOpen(true);
    return false;
  }, [s.geo.refreshDeviceLocation]);

  // Nút "Đường đi" ở tab An Toàn: vẽ tuyến xe máy thật tới trạm an toàn, căn khung nhìn cả 2 điểm.
  const handleSafetyDirection = useCallback(
    async (destination: GeoCoord) => {
      const origin: GeoCoord = {
        lat: s.geo.userLocation.coord.lat,
        lng: s.geo.userLocation.coord.lng,
      };
      setSafetyRoute(buildStraightLine(origin, destination));
      s.setActiveTab('map');
      const route = await fetchMotorbikeRoute(origin, destination);
      setSafetyRoute(route.geometry);
    },
    [s.geo.userLocation.coord.lat, s.geo.userLocation.coord.lng, s.setActiveTab],
  );

  // Vào luồng đặt cứu hộ thì dọn tuyến an toàn để không lẫn với tuyến Thợ → Khách.
  useEffect(() => {
    if (s.step !== 'idle') setSafetyRoute(null);
  }, [s.step]);

  const loadLiveChatHistory = useCallback(async (orderId: string) => {
    try {
      const history = await fetchLiveMessages(orderId);
      if (!history.length) return;
      setLiveChatMessages((prev) => {
        const existing = new Set(prev.map((msg) => msg.id));
        const older = history.filter((msg) => !existing.has(msg.id)).map(toLiveChatMessage);
        if (!older.length) return prev;
        return [...older, ...prev];
      });
    } catch {
      // Bỏ qua lỗi mạng tạm thời: realtime sẽ tiếp tục đồng bộ tin nhắn mới.
    }
  }, []);

  const live = useLiveDispatch({
    onStatusChange: (st) => s.setTrackingStatus(st),
    onMessageReceived: (msg) => {
      setLiveChatMessages((prev) => mergeLiveChat(prev, toLiveChatMessage(msg)));
    },
    onRehydrate: (d) => {
      if (d.trackingStatus === 'searching') return;
      s.setStep('tracking'); s.setTrackingStatus(d.trackingStatus); if (d.otpCode) s.setRescueOtp(d.otpCode);
      void loadLiveChatHistory(d.orderId);
    },
  });

  const handleSendChatMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      // Ngăn chặn nhấn đúp spam trong vòng 1.5 giây
      if (isSendingChatRef.current) return;
      isSendingChatRef.current = true;
      setTimeout(() => {
        isSendingChatRef.current = false;
      }, 1500);

      const timeLabel = formatLiveChatTime();
      const userOptimisticId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const userMsg: ChatMessage = {
        id: userOptimisticId,
        sender: 'user',
        text,
        timestampLabel: timeLabel,
      };

      // 1. Hiển thị ngay bong bóng tin nhắn của khách bên phải
      if (live.liveOrderId) {
        setLiveChatMessages((prev) => [...prev, userMsg]);
        void live.sendChatMessage(text).catch(() => {});
      } else {
        s.mechanicSim.setChatMessages((prev) => [...prev, userMsg]);
      }

      // 2. Sau 350ms, bật isMechanicTyping = true để hiện hiệu ứng thợ đang gõ tin
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
      typingTimerRef.current = window.setTimeout(() => {
        setIsMechanicTyping(true);
      }, 350);

      // 3. Chuẩn bị ngữ cảnh cho AI mô phỏng thợ trả lời
      const mechanic = live.isLiveMode && live.liveMechanic ? live.liveMechanic : MOCK_MECHANIC;
      const etaMinutes = live.isLiveMode && live.liveEta ? live.liveEta : Math.max(1, s.mechanicSim.liveEtaMinutes);
      const currentList = live.liveOrderId ? liveChatMessages : s.mechanicSim.chatMessages;
      const recentMessages = [...currentList, userMsg].slice(-6);

      const aiPromise = generateMechanicAiReply({
        mechanicName: mechanic.name,
        plateNumber: mechanic.licensePlate,
        issueTitle: s.issueSummary,
        customerAddress: s.pickupTarget.address,
        etaMinutes,
        recentMessages,
        latestCustomerMessage: text,
      });

      // Chờ tối thiểu 1300ms để tạo nhịp gõ phím tự nhiên như người thật
      const delayPromise = new Promise((resolve) => setTimeout(resolve, 1300));

      try {
        const [aiReplyText] = await Promise.all([aiPromise, delayPromise]);

        if (typingTimerRef.current !== null) {
          window.clearTimeout(typingTimerRef.current);
          typingTimerRef.current = null;
        }
        setIsMechanicTyping(false);

        const mechOptimisticId = `local-m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const mechanicMsg: ChatMessage = {
          id: mechOptimisticId,
          sender: 'mechanic',
          text: aiReplyText,
          timestampLabel: formatLiveChatTime(),
        };

        if (live.liveOrderId) {
          setLiveChatMessages((prev) => mergeLiveChat(prev, mechanicMsg));
          void live.sendMechanicReplyMessage(aiReplyText).catch(() => {});
        } else {
          s.mechanicSim.setChatMessages((prev) => [...prev, mechanicMsg]);
        }
      } catch {
        setIsMechanicTyping(false);
      }
    },
    [live, s.mechanicSim, s.issueSummary, s.pickupTarget.address, liveChatMessages],
  );

  // UI khung chat: Live Mode dùng tin nhắn thật từ Supabase, Sim Mode dùng mô phỏng.
  const activeChatMessages = live.liveOrderId ? liveChatMessages : s.mechanicSim.chatMessages;

  // Nguồn thời gian dự kiến chuẩn duy nhất (Single Source of Truth) cho cả 4 vị trí hiển thị
  const [overlayEtaMinutes, setOverlayEtaMinutes] = useState<number | null>(null);
  const [matchedCandidate, setMatchedCandidate] = useState<DispatchCandidate | null>(null);
  useEffect(() => {
    if (s.step !== 'tracking') {
      setOverlayEtaMinutes(null);
      setMatchedCandidate(null);
    }
  }, [s.step]);

  const autoDispatch = useAutoDispatchQueue({
    isSearching: s.step === 'tracking' && s.trackingStatus === 'searching',
    pickupCoord: s.pickupTarget.coord,
    issueType: s.selectedIssue,
    isLiveMode: live.isLiveMode,
    liveOrderId: live.liveOrderId,
    onMatched: (candidate) => {
      setMatchedCandidate(candidate);
      if (!live.isLiveMode) {
        s.setTrackingStatus('accepted');
      }
    },
  });

  const matchedMechanic = useMemo<typeof MOCK_MECHANIC | null>(() => {
    if (!matchedCandidate) return null;
    return {
      ...MOCK_MECHANIC,
      id: matchedCandidate.mechanicId,
      name: matchedCandidate.name,
      rating: matchedCandidate.rating,
      licensePlate: matchedCandidate.plateNumber,
      etaMinutes: matchedCandidate.etaMinutes,
      distanceMeters: Math.round(matchedCandidate.distanceKm * 1000),
      specialty: matchedCandidate.specialty,
    };
  }, [matchedCandidate]);

  const selectedMechanic =
    live.isLiveMode && live.liveMechanic ? live.liveMechanic : (matchedMechanic ?? MOCK_MECHANIC);
  const syncedEtaMinutes = useMemo(() => {
    if (s.trackingStatus === 'arrived' || s.trackingStatus === 'completed' || s.trackingStatus === 'repairing') {
      return 0;
    }
    if (overlayEtaMinutes !== null) return Math.max(0, overlayEtaMinutes);
    if (live.isLiveMode) {
      if (typeof live.liveEtaSeconds === 'number') {
        return live.liveEtaSeconds <= 0 ? 0 : Math.ceil(live.liveEtaSeconds / 60);
      }
      return Math.max(0, live.liveEta);
    }
    if (s.step === 'tracking') return Math.max(0, s.mechanicSim.liveEtaMinutes);
    return selectedMechanic.etaMinutes;
  }, [
    s.trackingStatus,
    s.step,
    overlayEtaMinutes,
    live.isLiveMode,
    live.liveEtaSeconds,
    live.liveEta,
    s.mechanicSim.liveEtaMinutes,
    selectedMechanic.etaMinutes,
  ]);

  const handleSyncedEtaChange = useCallback(
    (newMinutes: number) => {
      setOverlayEtaMinutes(newMinutes);
      s.mechanicSim.setLiveEtaMinutes(newMinutes);
    },
    [s.mechanicSim.setLiveEtaMinutes],
  );

  const activeRescue: ActiveRescueInfo | null = useMemo(() => {
    if (s.step !== 'tracking' || (s.trackingStatus !== 'accepted' && s.trackingStatus !== 'arrived' && s.trackingStatus !== 'repairing')) return null;
    const otpCode = live.isLiveMode && live.liveOtp ? live.liveOtp : s.rescueOtp;
    return {
      status: s.trackingStatus === 'accepted' ? 'en_route' : 'arrived',
      etaMinutes: syncedEtaMinutes,
      mechanic: selectedMechanic,
      otpCode,
      serviceName: s.issueSummary,
      finalPrice: s.pricing.finalPrice,
      pickupAddress: s.pickupTarget.address,
      elapsedSeconds: s.elapsedSeconds,
    };
  }, [s.step, s.trackingStatus, syncedEtaMinutes, selectedMechanic, s.rescueOtp, s.issueSummary, s.pricing.finalPrice, s.pickupTarget.address, s.elapsedSeconds, live.isLiveMode, live.liveOtp]);

  // Single Master Clock được điều phối bởi useRescueMapMechanicOverlay (60fps RAF)
  // đảm bảo vị trí xe thợ + vệt đường + số phút ETA luôn đồng bộ tuyệt đối.

  const handleAiOrderService = (serviceId: DiagnosticServiceId) => {
    s.setSelectedIssue(mapDiagnosticToIssueType(serviceId));
    s.repairShops.selectShop(null); s.setEnteredFromQuickStations(false);
    s.setStep('pickup'); s.setActiveTab('map'); setIsAiChatOpen(false);
  };
  const handleOpenNotificationItem = (item: AppNotification) => {
    notif.markAsRead(item.id); notif.dismissBanner();
    setIsNotificationCenterOpen(false); s.setActiveTab(item.targetTab);
  };
  const handleOrderRescue = () => {
    if (isAntiCheatEnabled()) {
      const emu = detectEmulatorEnvironment();
      if (emu.isEmulator) {
        setSecurityAlert({
          open: true,
          title: 'Ứng dụng không hỗ trợ chạy trên trình giả lập / máy ảo',
          reasons: emu.reasons,
          checking: false,
        });
        return;
      }
    }
    setLiveChatMessages([]);
    if (live.isLiveDispatchEnabled) {
      live.startLiveRescue({
        serviceType: s.selectedIssue || 'other', serviceName: s.issueSummary, basePrice: s.pricing.basePrice,
        finalPrice: s.pricing.finalPrice, pickupAddress: s.pickupTarget.address, pickupLat: s.pickupTarget.coord.lat, pickupLng: s.pickupTarget.coord.lng,
      }).catch(() => {});
    }
    s.handleConfirmRescue();
  };

  const handleRetrySecurityCheck = async () => {
    setSecurityAlert((prev) => ({ ...prev, checking: true }));
    gpsIntegrityGuard.reset();
    const emu = detectEmulatorEnvironment();
    if (emu.isEmulator) {
      setSecurityAlert({
        open: true,
        title: 'Ứng dụng không hỗ trợ chạy trên trình giả lập / máy ảo',
        reasons: emu.reasons,
        checking: false,
      });
      return;
    }
    const fix = await s.geo.refreshDeviceLocation({ forceRefresh: true });
    if (fix || !isAntiCheatEnabled()) {
      setSecurityAlert({ open: false, title: '', reasons: [], checking: false });
    } else {
      setSecurityAlert((prev) => ({ ...prev, checking: false }));
    }
  };
  const handleTriggerDemo = () => { live.setIsLiveMode(false); s.handleDemoAdvance(); };
  const blockCancelIfArrived = () => {
    if (activeRescue?.status === 'arrived' || s.trackingStatus === 'arrived') {
      notif.triggerNotification({ title: 'Không thể hủy đơn', message: 'Không thể hủy vì kỹ thuật viên đã tới điểm hẹn', type: 'rescue', targetTab: 'map' });
      return true;
    }
    return false;
  };

  const handleSplashFinish = useCallback(() => setShowSplash(false), []);
  const [homeEnterCount, setHomeEnterCount] = useState(1);
  const prevActiveTabRef = useRef(s.activeTab);
  useEffect(() => {
    if (s.activeTab === 'home' && prevActiveTabRef.current !== 'home') {
      setHomeEnterCount((c) => c + 1);
    }
    prevActiveTabRef.current = s.activeTab;
  }, [s.activeTab]);

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-slate-900">
      <div className="relative mx-auto flex h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden border-x border-slate-200 bg-[#F8FAFC] shadow-2xl">
        {showSplash ? (
          <SplashScreen onFinish={handleSplashFinish} />
        ) : !currentUser ? (
          <AuthScreen onLoginSuccess={(user) => setCurrentUser(user)} />
        ) : (
          <>
            <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
              {s.activeTab === 'home' && (
                <HomeTab
                  key={`home-screen-${homeEnterCount}`}
                  activeLocation={s.geo.activeLocation} userLocation={s.geo.userLocation} stations={s.geo.stations}
                  isLoadingStations={s.geo.isLoadingStations} openRepairShops={s.repairShops.openRepairShops} isLoadingShops={s.repairShops.isLoadingShops}
                  policeStations={s.policeStations.policeStations} gasStations={s.gasStations.gasStations}
                  activeRescue={activeRescue} onOpenTrackingMap={() => s.setActiveTab('map')} onOpenMechanicChat={() => s.setActiveTab('map')}
                  onOpenLocationSearch={() => s.setIsLocationSearchOpen(true)}
                  onCallMechanicNow={() => { s.repairShops.selectShop(null); s.setEnteredFromQuickStations(false); s.setStep('issue'); s.setActiveTab('map'); }}
                  onQuickIssueSelect={s.handleQuickIssue} onQuickCategorySelect={s.handleQuickCategory} onQuickSosSelect={s.handleQuickSos}
                  onSelectStationCard={s.handleOpenMapWithStation} onOpenRepairShopsMap={s.handleOpenMapWithRepairShop} onTriggerDemoMechanic={handleTriggerDemo}
                  onRouteToPoliceStation={(pol) => { s.activeInspect.inspectAndRoutePlace({ kind: 'police_station', policeStation: pol }); s.setActiveTab('map'); }}
                  onRouteToGasStation={(gas) => { s.activeInspect.inspectAndRoutePlace({ kind: 'gas_station', gasStation: gas }); s.setActiveTab('map'); }}
                  onRouteToRepairShop={(shop) => { s.activeInspect.inspectAndRoutePlace({ kind: 'repair_shop', shop }); s.setActiveTab('map'); }}
                  onOpenMechanicDriver={() => setIsDriverModalOpen(true)}
                  onSelectCampaignBanner={s.handleSelectCampaignBanner} onSelectPartnerPerk={s.handleSelectPartnerPerk}
                  onNavigateToProfile={() => s.setActiveTab('profile')} onResetGps={s.handleResetToGpsLocation}
                  onOpenNotifications={() => setIsNotificationCenterOpen(true)} onOpenAiChat={() => setIsAiChatOpen(true)}
                  isOffline={net.isOffline} onToggleOffline={net.toggleSimulatedOffline}
                />
              )}

              {s.activeTab !== 'map' && s.activeTab !== 'home' && (
                <TabSceneTransition sceneKey={s.activeTab}>

                  {s.activeTab === 'activity' && (
                    <ActivityTab
                      step={s.step} trackingStatus={s.trackingStatus} activeIssueLabel={s.issueSummary} activePickupAddress={s.pickupTarget.address}
                      mechanic={{ ...selectedMechanic, etaMinutes: syncedEtaMinutes }}
                      history={s.activityHistory} onOpenMapTracking={() => s.setActiveTab('map')} onTriggerDemoAdvance={handleTriggerDemo}
                      onStartNewRescue={(issueType) => { if (issueType) s.setSelectedIssue(issueType); s.setStep('issue'); s.setActiveTab('map'); }}
                    />
                  )}

                  {s.activeTab === 'safety' && (
                    <SafetyTab
                      activeLocation={s.geo.activeLocation} stations={s.effectiveStations} gasStations={s.gasStations.gasStations} policeStations={s.policeStations.policeStations}
                      onRouteToStation={(station) => { void handleSafetyDirection(station.coord); }} onRouteToGasStation={(g) => { void handleSafetyDirection(g.coord); }}
                      onRouteToPoliceStation={(p) => { void handleSafetyDirection(p.coord); }}
                      onPickStationForRescue={s.handlePickSafeStationForRescue} onPickGasForRescue={s.handleSelectGasStationForRescue} onTriggerSos={s.handleQuickSos}
                    />
                  )}

                  {s.activeTab === 'profile' && (
                    <AccountTab
                      onNavigateToActivity={() => s.setActiveTab('activity')} onOpenNotifications={() => setIsNotificationCenterOpen(true)}
                      activeLocation={s.geo.activeLocation} activeRescue={activeRescue} onOpenAuth={() => setCurrentUser(null)}
                      onSelectSavedAddressToMap={(addr) => {
                        s.handleSelectSearchLocation({ id: addr.id, addressLine1: addr.label, addressLine2: addr.address, fullAddress: addr.address, lat: addr.lat, lng: addr.lng, distanceMeters: 0 });
                        s.setActiveTab('map');
                      }}
                      onTriggerSos={s.handleQuickSos}
                    />
                  )}
                </TabSceneTransition>
              )}

              <div className={`flex min-h-0 flex-1 flex-col transition-opacity duration-200 ${s.step === 'idle' && !s.activeInspect.inspectedPlace && s.repairShops.mapFilter === 'all' ? 'pb-16' : ''} ${s.activeTab === 'map' ? 'relative z-10 opacity-100 pointer-events-auto visible' : 'absolute inset-0 z-0 opacity-0 pointer-events-none invisible'}`}>
                <MapTabView
                  isMapTabActive={s.activeTab === 'map'} onOpenLocationSearch={() => s.setIsLocationSearchOpen(true)} userLocation={s.geo.userLocation} stations={s.effectiveStations}
                  openRepairShops={s.repairShops.openRepairShops} gasStations={s.gasStations.gasStations} policeStations={s.policeStations.policeStations}
                  selectedDestination={s.activeInspect.selectedDestination} activeRouteGeoJson={s.activeInspect.activeRouteGeoJson} onClearActiveRoute={s.activeInspect.clearActiveRoute}
                  mapFilter={s.repairShops.mapFilter} selectedStationId={s.selectedStationId} selectedPoliceStationId={s.policeStations.selectedPoliceStationId}
                  inspectedPlace={s.activeInspect.inspectedPlace} inspectRoute={s.activeInspect.inspectRoute} inspectRouteSummary={s.activeInspect.inspectRouteSummary}
                  isLoadingInspectRoute={s.activeInspect.isLoadingInspectRoute} selectedGasStationId={s.gasStations.selectedGasStationId}
                  gasRoute={s.gasStations.gasRoute} policeRoute={s.policeStations.policeRoute} isLoadingGasStations={s.gasStations.isLoadingGasStations}
                  isLoadingGasRoute={s.gasStations.isLoadingGasRoute} isLoadingPoliceStations={s.policeStations.isLoadingPoliceStations} isLoadingPoliceRoute={s.policeStations.isLoadingPoliceRoute}
                  pickupMode={s.pickupMode} pickupCoord={s.pickupTarget.coord} pickupTitle={s.pickupTarget.title} pickupAddress={s.pickupTarget.address}
                  walkingRoute={s.geo.walkingRoute} routeSummary={s.geo.routeSummary} isLoadingRoute={s.geo.isLoadingRoute} isSubmitting={s.isSubmitting}
                  step={s.step} trackingStatus={s.trackingStatus} selectedIssue={s.selectedIssue} customNote={s.customNote}
                  issueSummary={s.issueSummary} pricing={s.pricing} selectedVoucherId={s.selectedVoucherId}
                  mechanicRoute={s.mechanicSim.mechanicRoute} routeStartTimeMs={s.mechanicSim.routeStartTimeMs}
                  initialEtaMinutes={s.mechanicSim.initialEtaMinutes} lockedTripSeconds={s.mechanicSim.lockedTripSeconds}
                  etaMinutes={syncedEtaMinutes}
                  liveEtaMinutes={syncedEtaMinutes}
                  liveEtaSeconds={live.liveOrderId ? live.liveEtaSeconds : null}
                  chatMessages={activeChatMessages} isMechanicTyping={isMechanicTyping}
                  mechanic={selectedMechanic} dispatchQueue={autoDispatch}
                  liveCoord={live.liveCoord} isLiveMode={Boolean(live.liveOrderId)}
                  recenterSignal={s.recenterSignal} focusTarget={s.geo.focusTarget} safetyRoute={safetyRoute} enteredFromQuickStations={s.enteredFromQuickStations}
                  simulateNight={s.simulateNight} onToggleNight={s.handleToggleNight}
                  isScopeDrawerOpen={s.isScopeDrawerOpen} pendingScopeItem={s.pendingScopeItem}
                  onOpenScopeApproval={s.handleOpenScopeDrawer} onCloseScopeDrawer={s.handleCloseScopeDrawer}
                  onApproveScope={s.handleApproveScope} onRejectScope={s.handleRejectScope}
                  onSelectStation={s.setSelectedStationId} onInspectPlace={s.activeInspect.inspectAndRoutePlace}
                  onClearInspection={s.activeInspect.clearInspection} onChangeMapFilter={s.handleChangeMapFilter}
                  onSelectGasStation={s.gasStations.setSelectedGasStationId} onDrawGasRoute={(gas) => s.activeInspect.inspectAndRoutePlace({ kind: 'gas_station', gasStation: gas })}
                  onPickGasStationForRescue={s.handleSelectGasStationForRescue} onSelectPoliceStation={s.policeStations.setSelectedPoliceStationId}
                  onDrawPoliceRoute={(pol) => s.activeInspect.inspectAndRoutePlace({ kind: 'police_station', policeStation: pol })} onPickSafeStationForRescue={s.handlePickSafeStationForRescue}
                  onSelectVoucher={s.handleSelectVoucher} onEtaMinuteChange={handleSyncedEtaChange}
                  onMechanicApproaching={s.handleMechanicApproaching} onMechanicArrived={s.handleMechanicArrived}
                  onSendChatMessage={handleSendChatMessage}
                  onBackToHome={() => s.setActiveTab('home')} onDemoAdvance={handleTriggerDemo} onRecenter={s.triggerRecenter}
                  onStartOrder={() => { s.activeInspect.clearInspection(); s.setEnteredFromQuickStations(false); s.setStep('issue'); }}
                  onOpenSafeStations={() => s.handleOpenMapWithStation(s.selectedStationId ?? '')}
                  onSelectIssue={s.setSelectedIssue} onChangeNote={s.setCustomNote} onChangeMode={s.handleChangePickupMode}
                  onSetStep={s.setStep} onConfirmRescue={handleOrderRescue} onCancelOrder={() => { if (blockCancelIfArrived()) return; setIsMechanicTyping(false); if (live.isLiveMode) live.cancelLiveRescue(); if (live.liveOrderId) setLiveChatMessages([]); s.handleResetFlow(false); }}
                  onCompleteOrder={() => { setIsMechanicTyping(false); if (live.isLiveMode) live.completeLiveRescue(); if (live.liveOrderId) setLiveChatMessages([]); s.handleCompleteAndLog(); }}
                  rescueOtp={live.isLiveMode && live.liveOtp ? live.liveOtp : s.rescueOtp} elapsedSeconds={s.elapsedSeconds}
                  onConfirmOtp={() => { if (live.isLiveMode) live.completeLiveRescue(); s.handleConfirmOtp(); }}
                  onConfirmCancelDetailed={(r, f) => { if (blockCancelIfArrived()) return; if (live.isLiveMode) live.cancelLiveRescue(r, f); if (live.liveOrderId) setLiveChatMessages([]); s.handleConfirmCancelDetailed(r, f); }}
                  onOpenAiChat={() => setIsAiChatOpen(true)} isOffline={net.isOffline} onToggleOffline={net.toggleSimulatedOffline}
                  onPickCurrentWithDiscount={s.handlePickCurrentWithDiscount}
                  pinPicker={{
                    isActive: s.pinPicker.isPinPickerMode, isDragging: s.pinPicker.isPinDragging,
                    coord: s.pinPicker.pinnedCoord, address: s.pinPicker.pinnedAddress, isResolving: s.pinPicker.isResolvingPin,
                    onMoveStart: s.pinPicker.handlePinMoveStart, onMoveEnd: s.pinPicker.handlePinMoveEnd,
                    onConfirm: s.handleConfirmMapPinPicker, onCancel: s.pinPicker.cancelPinPicker,
                  }}
                />
              </div>
            </main>

            {(s.activeTab !== 'map' || (s.step === 'idle' && !s.activeInspect.inspectedPlace && s.repairShops.mapFilter === 'all')) && (
              <BottomNavBar activeTab={s.activeTab} hasActiveOrder={s.step !== 'idle'} onSelectTab={s.setActiveTab} />
            )}

            <LocationSearchModal isOpen={s.isLocationSearchOpen} activeLocation={s.geo.activeLocation} isLocatingGps={s.geo.isLocatingGps} locationError={s.geo.locationError} onSelectSuggestion={s.handleSelectSearchLocation} onUseCurrentGps={handleUseCurrentGps} onRequestPermission={() => setIsLocationPermissionOpen(true)} onStartMapPinPicker={s.handleStartMapPinPicker} onClose={() => s.setIsLocationSearchOpen(false)} />
            <FloatingPushBanner banner={notif.activeBanner} isMapTab={s.activeTab === 'map'} isTrackingMechanic={s.step === 'tracking' && s.trackingStatus === 'accepted' && s.activeTab !== 'home'} mechanicEta={syncedEtaMinutes} onDismiss={notif.dismissBanner} onSelect={handleOpenNotificationItem} onOpenTracking={() => s.setActiveTab('map')} />
            <NotificationCenterModal isOpen={isNotificationCenterOpen} notifications={notif.notifications} unreadCount={notif.unreadCount} permission={notif.permission} isDevicePushEnabled={notif.isDevicePushEnabled} onToggleDevicePush={() => void notif.toggleDevicePush()} onMarkAllRead={notif.markAllAsRead} onSelectNotification={handleOpenNotificationItem} onClose={() => setIsNotificationCenterOpen(false)} />
            <AiMechanicChatModal isOpen={isAiChatOpen} onClose={() => setIsAiChatOpen(false)} onSelectServiceAndOrder={handleAiOrderService} />
            <MechanicDriverModal isOpen={isDriverModalOpen} onClose={() => setIsDriverModalOpen(false)} />
            <LocationPermissionModal
              isOpen={isLocationPermissionOpen}
              permissionState={locationPermission}
              isLocating={s.geo.isLocatingGps}
              errorMessage={locationPermission === 'granted' ? s.geo.locationError : null}
              onAllow={handleAllowLocation}
              onDismiss={handleDismissLocationPermission}
            />
            <SecurityShieldModal
              isOpen={securityAlert.open}
              title={securityAlert.title}
              reasons={securityAlert.reasons}
              isChecking={securityAlert.checking}
              onRetry={() => void handleRetrySecurityCheck()}
              onDisableStrictMode={() => {
                setAntiCheatEnabled(false);
                gpsIntegrityGuard.reset();
                setSecurityAlert({ open: false, title: '', reasons: [], checking: false });
              }}
            />
          </>
        )}
      </div>
    </div>
    </MotionConfig>
  );
}
