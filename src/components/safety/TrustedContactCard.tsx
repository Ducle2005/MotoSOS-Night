import { useEffect, useState } from 'react';
import { Check, Phone, Send, UserCheck } from 'lucide-react';
import { profileRepo } from '../../repositories/storageRepository';

interface TrustedContactCardProps {
  onOpenSosModal: (phone: string) => void;
}

export function TrustedContactCard({ onOpenSosModal }: TrustedContactCardProps) {
  const [savedPhone, setSavedPhone] = useState('0946499329');
  const [inputPhone, setInputPhone] = useState('0946499329');
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const stored = profileRepo.getEmergencyContact();
    const phone = stored || '0946499329';
    setSavedPhone(phone); setInputPhone(phone);
  }, []);

  const handleSavePhone = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputPhone.trim();
    if (!clean) return;
    profileRepo.saveEmergencyContact(clean);
    setSavedPhone(clean); setIsEditing(false);
  };

  return (
    <div className="mx-4 mt-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_6px_16px_-14px_rgba(15,23,42,0.45)]">
      {!isEditing ? (
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#0068FF] ring-1 ring-blue-100">
              <UserCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Người thân tin cậy
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900"
                >
                  Sửa
                </button>
              </div>
              <p className="truncate text-[13.5px] font-extrabold leading-tight text-slate-950">{savedPhone}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenSosModal(savedPhone)}
            className="flex shrink-0 items-center gap-1 rounded-full bg-[#0068FF] px-3 py-1.5 text-[11px] font-bold text-white shadow-[0_8px_16px_-10px_rgba(0,104,255,0.9)] transition-transform hover:bg-blue-600 active:scale-95"
          >
            <Send className="h-3 w-3" aria-hidden="true" />
            <span>Gửi Zalo</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSavePhone} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Phone className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="tel"
              value={inputPhone}
              onChange={(e) => setInputPhone(e.target.value)}
              placeholder="Nhập SĐT Zalo..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-[#13693E] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!inputPhone.trim()}
            aria-label="Lưu số điện thoại"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#13693E] text-white transition-colors hover:bg-emerald-800 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="rounded-xl px-2 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-600"
          >
            Hủy
          </button>
        </form>
      )}
    </div>
  );
}
