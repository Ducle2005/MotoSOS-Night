import type { ChatMessage } from '../types/rescue';
import { getStoredGeminiApiKey } from './geminiDiagnosticService';

export interface MechanicChatAiParams {
  mechanicName?: string;
  plateNumber?: string;
  issueTitle?: string;
  customerAddress?: string;
  etaMinutes?: number;
  recentMessages?: ChatMessage[];
  latestCustomerMessage: string;
}

/**
 * Bộ phản hồi dự phòng thông minh theo ngữ cảnh (0ms, chạy ngay khi mất mạng hoặc chưa cấu hình Gemini Key).
 */
export function buildSmartFallbackReply(params: MechanicChatAiParams): string {
  const eta = Math.max(1, Math.round(params.etaMinutes ?? 3));
  const plate = params.plateNumber || '59-P2 842.19';
  const text = (params.latestCustomerMessage || '').toLowerCase();

  if (text.includes('trạm an toàn') || text.includes('sáng đèn')) {
    if (eta <= 2) {
      return `Ok em, anh thấy điểm Trạm An Toàn sáng đèn rồi, tầm ${eta} phút nữa anh tấp vào ngay nhé!`;
    }
    return `Ok em, em cứ đứng chỗ Trạm An Toàn sáng đèn cho an toàn nhé, anh đang chạy qua tầm ${eta} phút nữa tới!`;
  }

  if (text.includes('trước cửa') || text.includes('đứng ở')) {
    return `Anh nhận được vị trí rồi em nhé, em cứ đứng chờ trước cửa, tầm ${eta} phút nữa anh tới liền!`;
  }

  if (text.includes('gần chưa') || text.includes('bao lâu') || text.includes('ở đâu')) {
    if (eta <= 1) {
      return `Anh tới đầu hẻm gần chỗ em rồi nè, đang quan sát tìm em nha!`;
    }
    return `Anh đang chạy gần tới rồi, cách tầm ${eta} phút nữa là tới điểm hẹn em nhé!`;
  }

  if (text.includes('nhanh') || text.includes('gấp')) {
    const issue = params.issueTitle || 'xe';
    return `Anh đang chạy hết tốc lực qua hỗ trợ em đây, tầm ${eta} phút nữa anh có mặt xử lý ${issue} liền nha!`;
  }

  if (text.includes('giá') || text.includes('tiền') || text.includes('chi phí')) {
    return `Giá báo niêm yết chuẩn trên app rồi em nhé, tới nơi anh kiểm tra trước rồi mới báo chi tiết cho em an tâm!`;
  }

  if (eta <= 1) {
    return `Ok em, anh đang tấp vào rồi, em để ý xe máy biển số ${plate} giúp anh nha!`;
  }
  return `Ok em, anh đang chạy xe qua ${params.customerAddress ? 'chỗ em' : 'điểm hẹn'}, tầm ${eta} phút nữa anh có mặt nhé!`;
}

/**
 * Gọi Gemini 2.5 Flash tốc độ cao đóng vai thợ cứu hộ MotoSOS tại TP.HCM (timeout 3.5s).
 */
export async function generateMechanicAiReply(params: MechanicChatAiParams): Promise<string> {
  const fallback = buildSmartFallbackReply(params);
  let key = '';
  try {
    key = getStoredGeminiApiKey();
    if (!key) {
      const env = (import.meta as { env?: Record<string, string> }).env;
      key = env?.VITE_GEMINI_API_KEY || env?.GEMINI_API_KEY || '';
    }
  } catch {}

  if (!key || typeof fetch === 'undefined') return fallback;

  const eta = Math.max(1, Math.round(params.etaMinutes ?? 3));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  const sys = `Bạn là ${params.mechanicName || 'Nguyễn Minh Tuấn'} (biển số ${params.plateNumber || '59-P2 842.19'}), thợ sửa xe máy lưu động MotoSOS tại TP.HCM.
Đang chạy xe tới cứu hộ sự cố "${params.issueTitle || 'hỏng xe'}" tại "${params.customerAddress || 'điểm hẹn'}", còn đúng ${eta} phút nữa tới nơi.
QUY TẮC:
- Xưng "anh" gọi khách là "em" (hoặc "mình"/"bạn"), giọng thân thiện, nhiệt tình chuẩn tài xế Grab TP.HCM.
- Đúng 1-2 câu ngắn, tối đa 35 từ, KHÔNG markdown, KHÔNG gạch đầu dòng, KHÔNG ngoặc kép.
- Phản hồi sát nội dung khách vừa nhắn và đúng số phút ETA hiện tại (${eta} phút).`;

  const contents = [
    ...(params.recentMessages || []).slice(-6).map((m) => ({
      role: m.sender === 'user' ? ('user' as const) : ('model' as const),
      parts: [{ text: m.text }],
    })),
    { role: 'user' as const, parts: [{ text: params.latestCustomerMessage }] },
  ];

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 256,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return fallback;
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (reply) {
      const cleaned = reply.replace(/^["']|["']$/g, '').trim();
      if (cleaned.length >= 8) return cleaned;
    }
    return fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}
