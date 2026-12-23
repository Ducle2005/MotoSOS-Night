import {
  Award,
  CheckCircle2,
  Database,
  Eye,
  FileText,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export type LegalTab = 'terms' | 'privacy';

interface TermsOfServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: LegalTab;
}

export function TermsOfServiceModal({
  isOpen,
  onClose,
  initialTab = 'terms',
}: TermsOfServiceModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isTerms = activeTab === 'terms';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
      data-testid="terms-of-service-modal"
      className="fixed inset-0 z-[999] bg-slate-950/45 flex items-end sm:items-center justify-center animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] max-h-[88vh] bg-white rounded-t-[24px] sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* 1. Header Trắng Tinh Gọn */}
        <div className="w-9 h-1 rounded-full bg-slate-200 mx-auto mt-2.5 mb-1 shrink-0" aria-hidden="true" />

        <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 id="terms-modal-title" className="text-[17.5px] font-extrabold text-slate-950 tracking-tight truncate">
              {isTerms ? 'Điều khoản sử dụng' : 'Chính sách bảo mật'}
            </h2>
            <span className="bg-[#E6F4EC] text-[#13693E] text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0">
              Cập nhật 2026
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng điều khoản"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1b. Thanh chuyển tab Terms of Use / Privacy Policy */}
        <div className="px-4 pt-3 shrink-0">
          <div
            role="tablist"
            aria-label="Chọn chính sách pháp lý"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isTerms}
              data-testid="legal-tab-terms"
              onClick={() => setActiveTab('terms')}
              className={`py-2 px-2 rounded-lg text-[12px] font-bold transition-all cursor-pointer ${
                isTerms
                  ? 'bg-white text-[#13693E] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Điều khoản sử dụng
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isTerms}
              data-testid="legal-tab-privacy"
              onClick={() => setActiveTab('privacy')}
              className={`py-2 px-2 rounded-lg text-[12px] font-bold transition-all cursor-pointer ${
                !isTerms
                  ? 'bg-white text-[#13693E] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Chính sách bảo mật
            </button>
          </div>
        </div>

        {/* 2. Dải 3 Điểm Cốt Lõi Đọc Nhanh */}
        {isTerms ? (
          <div className="mx-4 mt-3 p-2.5 rounded-2xl bg-[#F4F8F6] border border-emerald-600/10 grid grid-cols-3 gap-1.5 text-center shrink-0">
            <div className="px-1">
              <p className="text-[12px] font-extrabold text-[#13693E]">OTP 4 số</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Chống thợ giả</p>
            </div>
            <div className="border-x border-emerald-600/10 px-1">
              <p className="text-[12px] font-extrabold text-[#13693E]">Miễn phí 3p</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Hủy chuyến đầu</p>
            </div>
            <div className="px-1">
              <p className="text-[12px] font-extrabold text-[#13693E]">50.000.000đ</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Bảo hiểm sự cố</p>
            </div>
          </div>
        ) : (
          <div className="mx-4 mt-3 p-2.5 rounded-2xl bg-[#F4F8F6] border border-emerald-600/10 grid grid-cols-3 gap-1.5 text-center shrink-0">
            <div className="px-1">
              <p className="text-[12px] font-extrabold text-[#13693E]">MS_SEC_V1</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Mã hóa cục bộ</p>
            </div>
            <div className="border-x border-emerald-600/10 px-1">
              <p className="text-[12px] font-extrabold text-[#13693E]">GPS tức thời</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Chỉ khi gọi SOS</p>
            </div>
            <div className="px-1">
              <p className="text-[12px] font-extrabold text-[#13693E]">Không bán</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Dữ liệu cá nhân</p>
            </div>
          </div>
        )}

        {/* 3. Nội dung chi tiết theo tab */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 divide-y divide-slate-100 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {isTerms ? (
            <>
              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    1. Phạm vi dịch vụ &amp; Chấp nhận điều khoản
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Khi đăng nhập hoặc sử dụng MotoSOS 24/7 để gọi cứu hộ xe máy, tìm Trạm An Toàn hoặc quản lý gói hội viên, bạn đồng ý tuân thủ đầy đủ <strong className="font-semibold text-slate-900">Điều khoản sử dụng</strong> và <strong className="font-semibold text-slate-900">Chính sách bảo mật</strong> này.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    2. Quy trình cứu hộ &amp; Xác thực OTP 4 số
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Đối soát trực tiếp <strong className="font-semibold text-slate-900">mã PIN OTP 4 số</strong> trước khi giao xe. Tuyệt đối không giao chìa khóa nếu thợ không đọc đúng mã để phòng tránh giả danh.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    3. Minh bạch giá &amp; Chính sách hủy chuyến
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Giá niêm yết trọn gói; phụ phí đêm khuya <strong className="font-semibold text-slate-900">+20.000đ</strong> (22h – 05h). <strong className="font-semibold text-slate-900">Hủy miễn phí trong 3 phút đầu</strong>; sau 3 phút khi thợ đã di chuyển áp dụng phí xăng <strong className="font-semibold text-slate-900">30.000đ</strong>.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <Award className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    4. Bảo hành điện tử 7 ngày &amp; Bảo hiểm 50.000.000đ
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Linh kiện và kỹ thuật được <strong className="font-semibold text-slate-900">bảo hành 7 ngày</strong> tại 30+ Trạm An Toàn TP.HCM, kèm gói <strong className="font-semibold text-slate-900">Bảo hiểm Trách nhiệm Dân sự 50.000.000đ</strong> cho mỗi ca hợp lệ.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    5. An toàn chống gian lận &amp; Hành vi bị cấm
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Nghiêm cấm sử dụng <strong className="font-semibold text-slate-900">Fake GPS</strong>, trình giả lập/máy ảo, đặt ca cứu hộ giả hoặc cung cấp thông tin sai lệch. Hệ thống có quyền tạm ngưng điều phối khi phát hiện dấu hiệu vi phạm để bảo vệ cộng đồng.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    6. Trách nhiệm &amp; Cập nhật điều khoản
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    MotoSOS có thể cập nhật điều khoản để phù hợp với quy định pháp luật và tính năng mới. Phiên bản có hiệu lực năm <strong className="font-semibold text-slate-900">2026</strong> sẽ luôn hiển thị rõ ngay trong mục Tài khoản.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <Database className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    1. Dữ liệu chúng tôi thu thập
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Ứng dụng chỉ thu thập thông tin cần thiết gồm: họ tên, số điện thoại/email (nếu đăng nhập Google), thông tin xe máy, địa chỉ đã lưu, số liên hệ khẩn cấp và lịch sử cứu hộ của bạn.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    2. Cách sử dụng vị trí GPS
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Tọa độ GPS <strong className="font-semibold text-slate-900">chỉ được sử dụng tức thời</strong> để định vị điểm gặp sự cố, tìm Trạm An Toàn gần nhất, tính quãng đường cứu hộ và gửi vị trí cho người thân khi bạn chủ động bật SOS.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    3. Mã hóa &amp; Lưu trữ an toàn (MS_SEC_V1)
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Hồ sơ cá nhân và nhật ký cứu hộ trên thiết bị được <strong className="font-semibold text-slate-900">mã hóa cục bộ (MS_SEC_V1)</strong>. Nếu đăng nhập bằng tài khoản được kết nối máy chủ, dữ liệu xác thực được quản lý theo tiêu chuẩn bảo mật của Supabase.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    4. Chia sẻ dữ liệu với bên thứ ba
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    MotoSOS <strong className="font-semibold text-slate-900">không bán dữ liệu cá nhân</strong>. Thông tin tối thiểu chỉ được chia sẻ cho kỹ thuật viên tiếp nhận ca, dịch vụ bản đồ/dẫn đường (khi bạn tìm đường) và số điện thoại người thân khẩn cấp do bạn tự thiết lập.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <Eye className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    5. Bảo mật PIN &amp; Sinh trắc học
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Cài đặt khóa <strong className="font-semibold text-slate-900">mã PIN 6 số</strong>, Face ID và chế độ chống Fake GPS được kiểm tra cục bộ ngay trên thiết bị nhằm bảo vệ quyền truy cập tài khoản và giao dịch gói hội viên.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F4EC] text-[#13693E] flex items-center justify-center shrink-0 mt-0.5">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13.5px] font-bold text-slate-950 leading-snug">
                    6. Quyền kiểm soát của bạn
                  </h3>
                  <p className="text-[12.5px] text-slate-600 leading-[1.55] mt-1">
                    Bạn có toàn quyền xem, chỉnh sửa hồ sơ, địa chỉ đã lưu, tắt tự động gửi GPS, dọn bộ nhớ đệm (Clear Cache) trong phần <strong className="font-semibold text-slate-900">Cài đặt</strong> hoặc đăng xuất bất kỳ lúc nào.
                  </p>
                </div>
              </div>
            </>
          )}

          <p className="py-3 text-center text-[11px] text-slate-400">
            Phiên bản pháp lý MotoSOS 24/7 • Hiệu lực năm 2026
          </p>
        </div>

        {/* 4. Chân Trang Trắng & Nút Xác Nhận Xanh Ngọc Chuẩn Grab */}
        <div className="p-4 bg-white border-t border-slate-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            data-testid="terms-agree-btn"
            className="w-full py-3 rounded-xl bg-[#13693E] hover:bg-[#0F5C36] text-white font-extrabold text-[13.5px] flex items-center justify-center gap-2 transition-colors active:scale-[0.99] shadow-sm cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Đã hiểu &amp; Đồng ý</span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
