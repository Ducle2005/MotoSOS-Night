# Hướng dẫn build & đưa MotoSOS lên CH Play (Google Play) và App Store

## 1. Thông tin cấu hình đã thiết lập sẵn
- **App Name:** `MotoSOS`
- **Package Name / Bundle ID:** `vn.motosos.night`
- **Version:** `1.0.0` (`versionCode: 1`)
- **Framework đóng gói:** Capacitor (dùng chung 1 codebase React/Vite cho cả Android & iOS)
- **File cấu hình chính:**
  - `capacitor.config.ts`
  - `public/manifest.webmanifest`
  - `android/` (Android Studio project — đã thêm quyền Internet, Network State, Coarse/Fine Location)
  - `ios/` (Xcode project — đã thêm `NSLocationWhenInUseUsageDescription` tiếng Việt)
- **Chính sách pháp lý trong app:** Đã tách 2 tab **Điều khoản sử dụng** và **Chính sách bảo mật** trong `TermsOfServiceModal.tsx` (mở được từ màn hình Đăng nhập và trang Tài khoản).

---

## 2. Gửi cho anh trai để upload lên Google Play Console (CH Play)

### Cách A — Gửi source code (khuyên dùng)
Nén thư mục `motosos-night/src` (**bỏ `node_modules/`** cho nhẹ) gửi qua Drive/Zalo/Git.

Trên máy có Android Studio (hoặc máy Windows của bạn hiện tại cũng đã có Android Studio + SDK):
1. Giải nén và mở terminal tại thư mục `motosos-night/src`:
   ```bash
   npm install
   npm run cap:android
   ```
   Lệnh này sẽ build web (`dist/`), đồng bộ vào `android/` và mở thẳng Android Studio.
2. Trong **Android Studio**:
   - Đợi Gradle sync xong.
   - Chọn **Build → Generate Signed App Bundle / APK…**
   - Chọn **Android App Bundle** (`.aab`) → **Next**.
   - **Create new…** (nếu chưa có keystore) → lưu file `.jks` ở nơi an toàn (**KHÔNG được làm mất keystore**) → nhập mật khẩu & alias.
   - Chọn build variant **release** → **Finish**.
   - File `.aab` nằm tại: `android/app/release/app-release.aab`.
3. Gửi file `app-release.aab` cho anh bạn upload lên **Google Play Console → Internal testing / Closed testing / Production**.

### Cách B — Build bằng dòng lệnh Gradle (nếu anh bạn muốn dùng keystore cố định)
1. Copy `android/keystore.properties.example` thành `android/keystore.properties` và điền thông tin keystore.
2. Chạy:
   ```bash
   npm run android:sync
   cd android
   ./gradlew bundleRelease
   ```
   File `.aab` sẽ được tạo tại `android/app/build/outputs/bundle/release/app-release.aab`.

> Lưu ý: Không commit hoặc gửi công khai file `keystore.properties` và `*.jks`.

### Checklist bắt buộc trên Google Play Console
- **App icon:** PNG `512 × 512` (không nền trong suốt).
- **Feature graphic:** PNG/JPG `1024 × 500`.
- **Ảnh chụp màn hình điện thoại:** ít nhất 2 ảnh (tỉ lệ 9:16 hoặc 9:20).
- **Privacy Policy URL (bắt buộc):** Google Play yêu cầu 1 **link web công khai** (ví dụ: deploy 1 trang `/privacy` hoặc GitHub Pages / Notion / Vercel) chứa nội dung Chính sách bảo mật khớp với app.
- **Data Safety (An toàn dữ liệu):** khai báo app có sử dụng:
  - *Location (Approximate/Precise):* chỉ dùng để định vị sự cố và tìm Trạm An Toàn.
  - *Personal info (Name, Phone/Email):* dùng cho tài khoản và liên hệ cứu hộ.
- **Xóa tài khoản (Account deletion):** nếu bật tạo tài khoản đăng nhập thật, cần bổ sung đường dẫn/hướng dẫn yêu cầu xóa tài khoản.
- **Kiểm tra API key / `.env`:** trước khi build release, đảm bảo các biến `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GEOAPIFY_KEY` đã có trong `.env` (file `.env` đã được Vite nhúng lúc `vite build`).

---

## 3. Chuẩn bị cho App Store (iOS — làm sau)
Vì đang ở Windows nên chưa chạy được Xcode/CocoaPods. Khi chuyển sang **macOS (Xcode)** hoặc CI (Codemagic / GitHub Actions macOS):
1. Chạy:
   ```bash
   npm install
   npm run cap:ios
   ```
2. Trong Xcode:
   - Chọn **Signing & Capabilities** → đăng nhập Apple Developer Team của bạn.
   - Kiểm tra **Bundle Identifier:** `vn.motosos.night`.
   - Bổ sung App Icon `1024 × 1024` (không alpha).
   - Chọn **Product → Archive → Distribute App → App Store Connect**.
3. Khai báo **Privacy Nutrition Labels** trên App Store Connect (Location When In Use, Contact Info).
