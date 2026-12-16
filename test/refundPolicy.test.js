import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateRefund } from '../src/domain/refundPolicy.js';
import { createClock } from '../src/lib/clock.js';

describe('refundPolicy', () => {
  const startsAt = '2026-12-25T12:00:00.000Z';

  it('returns 100% when 7 days or more before start (exact boundary)', () => {
    const now = new Date('2026-12-18T12:00:00.000Z');
    const res = calculateRefund({ amountCents: 5001, startsAt, now });
    assert.deepEqual(res, { refundCents: 5001, percentage: 100 });
  });

  it('returns 50% (floored) when between 2 and 7 days before start (exact 2-day boundary)', () => {
    const now = new Date('2026-12-23T12:00:00.000Z');
    const res = calculateRefund({ amountCents: 5001, startsAt, now });
    assert.deepEqual(res, { refundCents: 2500, percentage: 50 });
  });

  it('returns 0% when under 2 days before start', () => {
    const now = new Date('2026-12-24T12:00:00.000Z');
    const res = calculateRefund({ amountCents: 5001, startsAt, now });
    assert.deepEqual(res, { refundCents: 0, percentage: 0 });
  });

  it('throws EVENT_STARTED when now >= startsAt', () => {
    const clock = createClock('2026-12-25T12:00:00.000Z');
    assert.throws(
      () => calculateRefund({ amountCents: 5000, startsAt, now: clock.now() }),
      (err) => err.code === 'EVENT_STARTED',
    );
  });
});
