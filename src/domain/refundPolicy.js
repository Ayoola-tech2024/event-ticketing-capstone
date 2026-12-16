import { DomainError } from './errors.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Calculate refund amount in whole cents based on time remaining before event start.
 * - >= 7 days before start: 100%
 * - >= 2 days before start: 50%
 * - < 2 days before start: 0%
 * - now >= startsAt: throws EVENT_STARTED
 */
export function calculateRefund({ amountCents, startsAt, now = new Date() }) {
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new DomainError('VALIDATION', 'amountCents must be a non-negative integer');
  }

  const startMs = startsAt instanceof Date ? startsAt.getTime() : new Date(startsAt).getTime();
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(nowMs)) {
    throw new DomainError('VALIDATION', 'startsAt and now must be valid dates');
  }

  const diffMs = startMs - nowMs;
  if (diffMs <= 0) {
    throw new DomainError('EVENT_STARTED', 'Cannot refund a booking after the event has started');
  }

  if (diffMs >= 7 * MS_PER_DAY) {
    return { refundCents: amountCents, percentage: 100 };
  }
  if (diffMs >= 2 * MS_PER_DAY) {
    return { refundCents: Math.floor(amountCents * 0.5), percentage: 50 };
  }
  return { refundCents: 0, percentage: 0 };
}
