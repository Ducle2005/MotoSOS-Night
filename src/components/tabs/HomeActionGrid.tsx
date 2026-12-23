import { useState } from 'react';
import {
  AlertCircle,
  BatteryCharging,
  Bot,
  CircleDot,
  Fuel,
  Shield,
  Store,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { IssueType, SafeStationCategory } from '../../types/rescue';
import { computeFlyInGridSpec, FLY_SPRING } from '../home/HomeFlyInChoreography';

interface HomeActionGridProps {
  onQuickIssueSelect: (issue: IssueType) => void;
  onQuickCategorySelect: (category: SafeStationCategory) => void;
  onQuickSosSelect: () => void;
  onOpenAiChat?: () => void;
  onOpenOffers?: () => void;
}

interface ActionItem {
  id: string;
  label: string;
  icon: typeof CircleDot;
  boxTone: string;
  badge?: { text: string; bg: string };
  action: () => void;
}

export function HomeActionGrid({
  onQuickIssueSelect,
  onQuickCategorySelect,
  onQuickSosSelect,
  onOpenAiChat,
}: HomeActionGridProps) {
  const [settledCount, setSettledCount] = useState(0);
  const allSettled = settledCount >= 8;

  const items: ActionItem[] = [
    {
      id: 'flat_tire', label: 'Lủng lốp', icon: CircleDot,
      boxTone: 'bg-gradient-to-b from-[#EDFAF3] to-[#DCF3E7] text-[#0E7A45]',
      action: () => onQuickIssueSelect('flat_tire'),
    },
    {
      id: 'engine_dead', label: 'Chết máy', icon: Zap,
      boxTone: 'bg-gradient-to-b from-[#FFF6E8] to-[#FCE9CC] text-[#B45309]',
      action: () => onQuickIssueSelect('engine_dead'),
    },
    {
      id: 'out_of_fuel', label: 'Hết xăng', icon: Fuel,
      boxTone: 'bg-gradient-to-b from-[#FFF1E9] to-[#FFE2D3] text-[#C2410C]',
      action: () => onQuickIssueSelect('out_of_fuel'),
    },
    {
      id: 'battery_jump', label: 'Kích bình', icon: BatteryCharging,
      boxTone: 'bg-gradient-to-b from-[#EAF3FF] to-[#DBE9FF] text-[#1D63ED]',
      action: () => onQuickIssueSelect('battery_jump'),
    },
    {
      id: 'ai_chat', label: 'Trợ lý AI', icon: Bot,
      boxTone: 'bg-gradient-to-b from-[#EFEFFF] to-[#E1E3FF] text-[#4F46E5]',
      badge: { text: 'AI', bg: 'bg-orange-500' },
      action: () => onOpenAiChat?.(),
    },
    {
      id: 'convenience', label: 'Trạm 24/7', icon: Store,
      boxTone: 'bg-gradient-to-b from-[#E8F9F5] to-[#D8F2EC] text-[#0F766E]',
      action: () => onQuickCategorySelect('convenience'),
    },
    {
      id: 'police', label: 'Công an', icon: Shield,
      boxTone: 'bg-gradient-to-b from-[#F3F6FB] to-[#E7EDF6] text-[#334155]',
      action: () => onQuickCategorySelect('police'),
    },
    {
      id: 'sos', label: 'Gửi SOS', icon: AlertCircle,
      boxTone: 'bg-gradient-to-b from-[#FFEDEF] to-[#FFDDE2] text-[#E11D48]',
      action: onQuickSosSelect,
    },
  ];

  return (
    <section aria-label="Dịch vụ cứu hộ và Trạm An Toàn" className="w-full">
      <div className="grid grid-cols-4 gap-y-3.5 gap-x-2">
        {items.map((item, index) => {
          const Icon = item.icon;
          const spec = computeFlyInGridSpec(index);

          return (
            <motion.button
              key={item.id}
              type="button"
              initial={spec.initial}
              animate={{ x: 0, y: 0, opacity: 1 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.93 }}
              transition={{ ...FLY_SPRING, delay: spec.delay }}
              onAnimationComplete={() => setSettledCount((c) => (c < 8 ? c + 1 : c))}
              onClick={item.action}
              style={allSettled ? { transform: 'none' } : undefined}
              className="group relative flex flex-col items-center rounded-2xl p-0.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
            >
              <div
                className={`relative w-[52px] h-[52px] overflow-hidden rounded-[18px] mx-auto flex items-center justify-center transition-shadow duration-200 shadow-[0_3px_8px_-3px_rgba(15,23,42,0.22)] ring-1 ring-inset ring-black/[0.04] group-hover:shadow-[0_10px_20px_-10px_rgba(15,23,42,0.35)] ${item.boxTone}`}
              >
                {item.id === 'sos' && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[18px] border border-rose-400/50 animate-ping opacity-35"
                  />
                )}
                <span
                  className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-t-[14px] bg-gradient-to-b from-white/60 to-transparent"
                  aria-hidden="true"
                />
                {item.badge && (
                  <span
                    className={`absolute -top-1 -right-1 rounded-full px-1.5 py-[1px] text-[8px] font-black text-white shadow-xs ring-2 ring-white ${item.badge.bg}`}
                  >
                    {item.badge.text}
                  </span>
                )}
                <Icon className="relative h-[22px] w-[22px]" strokeWidth={2} aria-hidden="true" />
              </div>
              <span className="mt-1.5 text-[12px] font-semibold text-slate-700 text-center leading-tight transition-colors group-hover:text-slate-950">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
