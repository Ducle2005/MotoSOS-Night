import { computeHaversineMeters } from './rescueLogic';

export const ANTI_CHEAT_STORAGE_KEY = 'motosos_anti_cheat_enabled';
export const ANTI_CHEAT_EVENT = 'motosos_anti_cheat_violation';

export interface EmulatorCheckResult {
  isEmulator: boolean;
  reasons: string[];
}

export interface GpsSampleRecord {
  lat: number;
  lng: number;
  timestamp: number;
  accuracy: number;
}

export type GpsViolationCode =
  | 'FAKE_GPS_TELEPORT'
  | 'FAKE_GPS_SYNTHETIC'
  | 'FAKE_GPS_TIMEZONE'
  | 'FAKE_GPS_MOCKED';

export interface GpsVerifyResult {
  valid: boolean;
  code?: GpsViolationCode;
  reason?: string;
}

const EMULATOR_GPU_KEYWORDS = [
  'swiftshader',
  'llvmpipe',
  'virtualbox',
  'vmware',
  'svga3d',
  'android emulator',
  'bluestacks',
  'nox',
  'ldplayer',
  'genymotion',
  'qemu',
  'mesa offscreen',
];

export function isAntiCheatEnabled(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  return window.localStorage.getItem(ANTI_CHEAT_STORAGE_KEY) === 'true';
}

export function setAntiCheatEnabled(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(ANTI_CHEAT_STORAGE_KEY, String(enabled));
}

export function emitSecurityViolation(title: string, reasons: string[]): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ANTI_CHEAT_EVENT, { detail: { title, reasons } }));
}

function readWebGlRendererInfo(): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return '';
    const vendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || '');
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return `${vendor} ${renderer}`.toLowerCase();
  } catch {
    return '';
  }
}

export function detectEmulatorEnvironment(): EmulatorCheckResult {
  const reasons: string[] = [];
  if (typeof navigator === 'undefined') return { isEmulator: false, reasons };

  if ((navigator as { webdriver?: boolean }).webdriver === true) {
    reasons.push('Phát hiện trình duyệt tự động hóa / bot (WebDriver)');
  }

  const gpuInfo = readWebGlRendererInfo();
  if (gpuInfo && EMULATOR_GPU_KEYWORDS.some((kw) => gpuInfo.includes(kw))) {
    reasons.push('Phát hiện GPU giả lập / máy ảo');
  }

  const ua = navigator.userAgent || '';
  const claimsMobile = /Android|iPhone|iPad|iPod/i.test(ua);
  const screenWidth = typeof screen !== 'undefined' ? screen.width : 0;
  if (claimsMobile && (navigator.maxTouchPoints === 0 || screenWidth > 1200)) {
    reasons.push('Giả mạo thông số thiết bị di động');
  }

  if (typeof window !== 'undefined' && (window as unknown as { __MOTOSOS_NATIVE_EMULATOR__?: boolean }).__MOTOSOS_NATIVE_EMULATOR__ === true) {
    reasons.push('Phát hiện chạy trên trình giả lập Native');
  }

  return { isEmulator: reasons.length > 0, reasons };
}

export class GpsIntegrityGuard {
  private syntheticStreak = 0;
  private lastSample: GpsSampleRecord | undefined;

  reset(): void {
    this.syntheticStreak = 0;
    this.lastSample = undefined;
  }

  verifyPositionSample(pos: GeolocationPosition, prevSample?: GpsSampleRecord): GpsVerifyResult {
    const { latitude: lat, longitude: lng, accuracy, altitude, heading } = pos.coords;
    const timestamp = Number.isFinite(pos.timestamp) && pos.timestamp > 0 ? pos.timestamp : Date.now();

    if ((pos as unknown as { mocked?: boolean }).mocked === true) {
      return {
        valid: false,
        code: 'FAKE_GPS_MOCKED',
        reason: 'Phát hiện ứng dụng giả lập vị trí (Mock Location)',
      };
    }

    const prev = prevSample ?? this.lastSample;
    if (prev) {
      const dtSeconds = (timestamp - prev.timestamp) / 1000;
      if (dtSeconds > 1) {
        const meters = computeHaversineMeters({ lat: prev.lat, lng: prev.lng }, { lat, lng });
        const speedKmh = (meters / dtSeconds) * 3.6;
        if (speedKmh > 140) {
          return {
            valid: false,
            code: 'FAKE_GPS_TELEPORT',
            reason: 'Phát hiện dịch chuyển tọa độ bất thường (vượt 140 km/h)',
          };
        }
      }
    }

    if (!Number.isFinite(accuracy) || accuracy <= 0) {
      return {
        valid: false,
        code: 'FAKE_GPS_SYNTHETIC',
        reason: 'Chỉ số độ chính xác GPS không hợp lệ (<= 0m)',
      };
    }

    if (Number.isInteger(accuracy) && accuracy <= 3 && altitude === null && heading === null) {
      this.syntheticStreak += 1;
      if (this.syntheticStreak >= 3) {
        return {
          valid: false,
          code: 'FAKE_GPS_SYNTHETIC',
          reason: 'Phát hiện tín hiệu GPS giả lập lặp lại bất thường',
        };
      }
    } else {
      this.syntheticStreak = 0;
    }

    if (lat >= 8 && lat <= 24 && lng >= 102 && lng <= 110) {
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const offsetMinutes = new Date().getTimezoneOffset();
        const isVietnamZone =
          tz === 'Asia/Ho_Chi_Minh' ||
          tz === 'Asia/Saigon' ||
          (tz === 'Asia/Bangkok' && offsetMinutes === -420);
        if (tz && !isVietnamZone) {
          return {
            valid: false,
            code: 'FAKE_GPS_TIMEZONE',
            reason: `Múi giờ thiết bị (${tz}) không khớp với vị trí tại Việt Nam`,
          };
        }
      } catch {}
    }

    this.lastSample = { lat, lng, timestamp, accuracy };
    return { valid: true };
  }
}

export const gpsIntegrityGuard = new GpsIntegrityGuard();
