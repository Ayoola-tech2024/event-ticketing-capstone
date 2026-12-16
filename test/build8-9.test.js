import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { signTicketToken, verifyTicketToken } from '../src/lib/ticketToken.js';
import { createCheckinService } from '../src/services/checkinService.js';
import { createRateLimiter } from '../src/lib/rateLimit.js';
import { createClock } from '../src/lib/clock.js';

const TEST_SECRET = 'test-ticket-secret-at-least-16-chars';

describe('ticketToken (Build 9)', () => {
  it('signs and verifies a token containing only ref and iat', () => {
    const token = signTicketToken({ ref: 'BK-ABC123', iat: 1700000000 }, TEST_SECRET);
    const decoded = verifyTicketToken(token, TEST_SECRET);
    assert.deepEqual(decoded, { ref: 'BK-ABC123', iat: 1700000000 });
  });

  it('rejects a forged or tampered token', () => {
    const token = signTicketToken({ ref: 'BK-ABC123', iat: 1700000000 }, TEST_SECRET);
    const tampered = token.slice(0, -4) + 'XXXX';
    assert.throws(
      () => verifyTicketToken(tampered, TEST_SECRET),
      (err) => err.code === 'INVALID_TICKET',
    );
  });
});

describe('checkinService (Build 9)', () => {
  function makeMockRepo(initialBooking) {
    let booking = { ...initialBooking };
    return {
      async findBookingByReference(ref) {
        return booking.reference === ref ? { ...booking } : null;
      },
      async checkInBookingAtomic(id, checkedInAt) {
        if (booking.id !== id || booking.status !== 'paid' || booking.checkedInAt) {
          return null;
        }
        booking = { ...booking, status: 'checked_in', checkedInAt };
        return { ...booking };
      },
      async updateBooking(next) {
        booking = { ...next };
        return { ...booking };
      },
    };
  }

  it('admits a valid paid booking for staff and rejects duplicate scan', async () => {
    const clock = createClock('2026-12-20T10:00:00.000Z');
    const repo = makeMockRepo({
      id: 'b1',
      reference: 'BK-100',
      eventId: 'ev1',
      status: 'paid',
      checkedInAt: null,
    });
    const service = createCheckinService({ repository: repo, now: () => clock.now(), ticketSecret: TEST_SECRET });
    const token = signTicketToken({ ref: 'BK-100', iat: 1700000000 }, TEST_SECRET);

    const checkedIn = await service.scan({ actor: { id: 's1', role: 'staff' }, token, eventId: 'ev1' });
    assert.equal(checkedIn.status, 'checked_in');
    assert.equal(checkedIn.checkedInAt, '2026-12-20T10:00:00.000Z');

    await assert.rejects(
      () => service.scan({ actor: { id: 's1', role: 'staff' }, token, eventId: 'ev1' }),
      (err) => err.code === 'ALREADY_CHECKED_IN',
    );
  });

  it('rejects non-staff with FORBIDDEN', async () => {
    const repo = makeMockRepo({ id: 'b1', reference: 'BK-100', eventId: 'ev1', status: 'paid' });
    const service = createCheckinService({ repository: repo, ticketSecret: TEST_SECRET });
    const token = signTicketToken({ ref: 'BK-100' }, TEST_SECRET);

    await assert.rejects(
      () => service.scan({ actor: { id: 'u1', role: 'attendee' }, token }),
      (err) => err.code === 'FORBIDDEN',
    );
  });

  it('rejects cancelled or refunded bookings', async () => {
    const repo = makeMockRepo({ id: 'b1', reference: 'BK-100', eventId: 'ev1', status: 'refunded' });
    const service = createCheckinService({ repository: repo, ticketSecret: TEST_SECRET });
    const token = signTicketToken({ ref: 'BK-100' }, TEST_SECRET);

    await assert.rejects(
      () => service.scan({ actor: { id: 's1', role: 'staff' }, token }),
      (err) => err.code === 'INVALID_STATE',
    );
  });
});

describe('rateLimiter (Build 9)', () => {
  it('blocks requests exceeding maxRequests within window', () => {
    let t = 1000;
    const limiter = createRateLimiter({ maxRequests: 2, windowMs: 10000, now: () => t });
    limiter.check('127.0.0.1');
    limiter.check('127.0.0.1');
    assert.throws(
      () => limiter.check('127.0.0.1'),
      (err) => err.code === 'RATE_LIMITED',
    );
    t += 11000;
    limiter.check('127.0.0.1');
  });
});
