import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSmartFallbackReply,
  generateMechanicAiReply,
  type MechanicChatAiParams,
} from './mechanicChatAiService';

test('buildSmartFallbackReply - handles Safe Station cue accurately based on ETA', () => {
  const paramsClose: MechanicChatAiParams = {
    mechanicName: 'Nguyễn Minh Tuấn',
    plateNumber: '59-P2 842.19',
    issueTitle: 'Lủng lốp',
    etaMinutes: 1,
    latestCustomerMessage: 'Mình đang đứng ở Trạm An Toàn sáng đèn',
  };
  const replyClose = buildSmartFallbackReply(paramsClose);
  assert.ok(replyClose.includes('Trạm An Toàn sáng đèn'));
  assert.ok(replyClose.includes('1 phút'));
  assert.ok(replyClose.includes('tấp vào ngay'));

  const paramsFar: MechanicChatAiParams = {
    ...paramsClose,
    etaMinutes: 4,
  };
  const replyFar = buildSmartFallbackReply(paramsFar);
  assert.ok(replyFar.includes('Trạm An Toàn sáng đèn'));
  assert.ok(replyFar.includes('4 phút'));
});

test('buildSmartFallbackReply - handles waiting in front of door cue', () => {
  const params: MechanicChatAiParams = {
    mechanicName: 'Nguyễn Minh Tuấn',
    latestCustomerMessage: 'Xe mình dựng ngay trước cửa',
    etaMinutes: 2,
  };
  const reply = buildSmartFallbackReply(params);
  assert.ok(reply.includes('trước cửa'));
  assert.ok(reply.includes('2 phút'));
});

test('buildSmartFallbackReply - handles proximity and ETA inquiries', () => {
  const paramsArriving: MechanicChatAiParams = {
    latestCustomerMessage: 'Bạn chạy tới gần chưa?',
    etaMinutes: 1,
  };
  const replyArriving = buildSmartFallbackReply(paramsArriving);
  assert.ok(replyArriving.includes('đầu hẻm') || replyArriving.includes('gần chỗ em'));

  const paramsEnRoute: MechanicChatAiParams = {
    latestCustomerMessage: 'Bạn còn bao lâu nữa tới?',
    etaMinutes: 5,
  };
  const replyEnRoute = buildSmartFallbackReply(paramsEnRoute);
  assert.ok(replyEnRoute.includes('5 phút'));
});

test('buildSmartFallbackReply - handles urgent rescue requests', () => {
  const paramsUrgent: MechanicChatAiParams = {
    issueTitle: 'Hết bình ắc quy',
    latestCustomerMessage: 'Anh tới nhanh giúp em với',
    etaMinutes: 3,
  };
  const replyUrgent = buildSmartFallbackReply(paramsUrgent);
  assert.ok(replyUrgent.includes('tốc lực') || replyUrgent.includes('nhanh'));
  assert.ok(replyUrgent.includes('Hết bình ắc quy'));
});

test('buildSmartFallbackReply - handles pricing questions transparently', () => {
  const paramsPrice: MechanicChatAiParams = {
    latestCustomerMessage: 'Chi phí sửa hết bao nhiêu tiền vậy anh?',
  };
  const replyPrice = buildSmartFallbackReply(paramsPrice);
  assert.ok(replyPrice.includes('niêm yết'));
  assert.ok(replyPrice.includes('kiểm tra'));
});

test('generateMechanicAiReply - falls back seamlessly when offline or without API key', async () => {
  const params: MechanicChatAiParams = {
    mechanicName: 'Nguyễn Minh Tuấn',
    plateNumber: '59-P2 842.19',
    issueTitle: 'Chết máy',
    etaMinutes: 2,
    latestCustomerMessage: 'Bạn chạy tới gần chưa?',
  };
  const reply = await generateMechanicAiReply(params);
  assert.ok(typeof reply === 'string');
  assert.ok(reply.length > 5);
  assert.ok(reply.includes('gần tới') || reply.includes('tới'));
});
