import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  advanceDispatchQueue,
  rankDispatchCandidates,
  type RawMechanicRecord,
} from './autoDispatchService.ts';

describe('autoDispatchService', () => {
  const pickup = { lat: 10.7769, lng: 106.7009 };

  it('rankDispatchCandidates uu tien khoang cach gan, rating cao va dung chuyen mon', () => {
    const raw: RawMechanicRecord[] = [
      {
        mechanicId: 'far-high',
        name: 'Tho Xa',
        plateNumber: '59-A1 111.11',
        rating: 5.0,
        specialty: 'Cứu hộ tổng hợp',
        lat: 10.81,
        lng: 106.74,
      },
      {
        mechanicId: 'near-match',
        name: 'Tho Gan Chuyen Lop',
        plateNumber: '59-P2 222.22',
        rating: 4.9,
        specialty: 'Vá lốp & thay săm chuyên sâu',
        lat: 10.78,
        lng: 106.703,
      },
      {
        mechanicId: 'near-mismatch',
        name: 'Tho Gan Khac Mon',
        plateNumber: '59-S3 333.33',
        rating: 4.6,
        specialty: 'Kích bình ắc quy',
        lat: 10.781,
        lng: 106.704,
      },
    ];

    const ranked = rankDispatchCandidates(raw, pickup, 'flat_tire');
    assert.equal(ranked.length, 3);
    assert.equal(ranked[0].mechanicId, 'near-match');
    assert.equal(ranked[0].offerStatus, 'waiting');
    assert.equal(ranked[1].offerStatus, 'waiting');
    assert.equal(ranked[2].mechanicId, 'far-high');
    assert.ok(ranked[0].score > ranked[1].score);
    assert.ok(ranked[1].score > ranked[2].score);
  });

  it('advanceDispatchQueue chuyen sang tho tiep theo khi tu choi hoac het gio', () => {
    const raw: RawMechanicRecord[] = [
      { mechanicId: 'm1', name: 'Tho 1', plateNumber: '59-01', rating: 4.9, specialty: 'Vá lốp', lat: 10.779, lng: 106.702 },
      { mechanicId: 'm2', name: 'Tho 2', plateNumber: '59-02', rating: 4.8, specialty: 'Cứu hộ', lat: 10.782, lng: 106.705 },
    ];
    const ranked = rankDispatchCandidates(raw, pickup, 'flat_tire');

    const step1 = advanceDispatchQueue(ranked, 0, 'declined');
    assert.equal(step1.queueStatus, 'offering');
    assert.equal(step1.activeIndex, 1);
    assert.equal(step1.candidates[0].offerStatus, 'declined');
    assert.equal(step1.candidates[1].offerStatus, 'offering');

    const step2 = advanceDispatchQueue(step1.candidates, 1, 'timeout');
    assert.equal(step2.queueStatus, 'exhausted');
    assert.equal(step2.candidates[1].offerStatus, 'timeout');
    assert.equal(step2.activeIndex, -1);
  });

  it('advanceDispatchQueue chot don dung tho khi accepted', () => {
    const raw: RawMechanicRecord[] = [
      { mechanicId: 'm1', name: 'Tho 1', plateNumber: '59-01', rating: 4.9, specialty: 'Vá lốp', lat: 10.779, lng: 106.702 },
      { mechanicId: 'm2', name: 'Tho 2', plateNumber: '59-02', rating: 4.8, specialty: 'Cứu hộ', lat: 10.782, lng: 106.705 },
    ];
    const ranked = rankDispatchCandidates(raw, pickup, 'flat_tire');

    const matched = advanceDispatchQueue(ranked, 0, 'accepted');
    assert.equal(matched.queueStatus, 'matched');
    assert.equal(matched.activeIndex, 0);
    assert.equal(matched.candidates[0].offerStatus, 'accepted');
  });
});
