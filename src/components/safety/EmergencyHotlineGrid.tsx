import { Flame, Headphones, Plus, Shield } from 'lucide-react';

const HOTLINES = [
  { id: 'motosos', label: 'Tổng đài', phone: '1900 636812', tel: '1900636812', icon: Headphones, color: 'text-[#13693E]', tone: 'bg-[#E6F4EC]' },
  { id: 'police', label: 'Cảnh sát', phone: '113', tel: '113', icon: Shield, color: 'text-indigo-600', tone: 'bg-indigo-50' },
  { id: 'ambulance', label: 'Cấp cứu', phone: '115', tel: '115', icon: Plus, color: 'text-rose-600', tone: 'bg-rose-50' },
  { id: 'fire', label: 'Cứu nạn', phone: '114', tel: '114', icon: Flame, color: 'text-amber-600', tone: 'bg-amber-50' },
];

export function EmergencyHotlineGrid() {
  return (
    <div className="mt-3 grid grid-cols-4 gap-2 px-4">
      {HOTLINES.map((h) => {
        const Icon = h.icon;
        return (
          <a
            key={h.id}
            href={`tel:${h.tel}`}
            data-testid={`hotline-${h.id}`}
            className="group flex flex-col items-center rounded-2xl border border-slate-200/70 bg-white px-1 py-2.5 text-center shadow-[0_4px_12px_-10px_rgba(15,23,42,0.45)] transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_8px_18px_-12px_rgba(15,23,42,0.5)] active:scale-95"
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${h.tone}`}>
              <Icon className={`h-4 w-4 ${h.color}`} aria-hidden="true" />
            </span>
            <span className="mt-1.5 text-[10.5px] font-extrabold tracking-tight text-slate-950 whitespace-nowrap">
              {h.phone}
            </span>
            <span className="text-[10px] text-slate-500">{h.label}</span>
          </a>
        );
      })}
    </div>
  );
}
