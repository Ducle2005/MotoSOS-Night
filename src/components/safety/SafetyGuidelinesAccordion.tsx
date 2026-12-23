import { ChevronDown, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

export function SafetyGuidelinesAccordion() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mx-4 mt-5 mb-6 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_8px_20px_-18px_rgba(15,23,42,0.4)]">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-2 p-3.5 text-left transition-colors hover:bg-emerald-50/40"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-600/10">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-bold text-slate-900">
              Quy tắc xác minh thợ &amp; An toàn ban đêm
            </h3>
            <p className="text-[10.5px] text-slate-400">Xác minh 3 bước trước khi giao xe</p>
          </div>
        </div>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        >
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </button>

      {isOpen && (
        <div className="space-y-2.5 border-t border-slate-100 p-3.5 pt-3 text-[11.5px]">
          {/* Card 1: 3-step mechanic verification */}
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
            <p className="flex items-center gap-1.5 font-bold text-emerald-800">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[9px] font-black text-white">
                1
              </span>
              Xác minh 3 bước trước khi giao xe
            </p>
            <ul className="mt-1.5 space-y-1 text-slate-600 leading-relaxed">
              <li className="flex items-start gap-1.5">
                <span className="text-emerald-600 font-bold">•</span>
                <span>Kiểm tra ảnh đại diện và tên thợ trùng khớp trên ứng dụng.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-emerald-600 font-bold">•</span>
                <span>Đối chiếu đúng biển số xe cứu hộ hiển thị trên đơn đặt.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-emerald-600 font-bold">•</span>
                <span>Xác nhận đúng mức giá niêm yết cố định hiển thị trên hóa đơn app.</span>
              </li>
            </ul>
          </div>

          {/* Card 2: Night safety rules */}
          <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3">
            <p className="flex items-center gap-1.5 font-bold text-amber-800">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-black text-white">
                2
              </span>
              Nguyên tắc dắt xe an toàn ban đêm
            </p>
            <ul className="mt-1.5 space-y-1 text-slate-600 leading-relaxed">
              <li className="flex items-start gap-1.5">
                <span className="text-amber-600 font-bold">•</span>
                <span>Luôn bật đèn xi-nhan cảnh báo, dắt xe sát lề phải.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-amber-600 font-bold">•</span>
                <span>Ưu tiên di chuyển vào vùng có camera, bảo vệ và đèn sáng (Trạm An Toàn 24/7).</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-amber-600 font-bold">•</span>
                <span>Tuyệt đối không trả thêm phụ phí phát sinh ngoài hóa đơn hiển thị.</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
